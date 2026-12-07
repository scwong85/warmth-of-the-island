// Browser check with Playwright. Plays level 1 with the solver's solution on desktop
// (keyboard + mouse) and on landscape phones (taps only), asserts the UI, and writes
// screenshots to previews/. Usage: npm run screenshot
const { chromium, devices } = require("playwright");
const { execSync } = require("node:child_process");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const PORT = 5199;
// Same sub-path as GitHub Pages (https://<user>.github.io/<repo>/), so a wrong base path shows up here.
const SUBPATH = "/warmth-of-the-island/";
const BASE = `http://localhost:${PORT}${SUBPATH}`;
const PAGE_URL = `${BASE}?test&level=1`; // ?level skips the title and the menu
const TITLE_URL = `${BASE}?test`; // the real first-visit flow
const OUT = path.join(ROOT, "previews");
const LETTER = { 0: "d", 1: "e", 2: "q", 3: "a", 4: "z", 5: "c" };
const problems = [];
const check = (cond, msg) => { if (!cond) problems.push(msg); };
// a tutorial's reading steps show as the centred dialog (#tip); steps that need a move stay in the side card (#coach)
const tutTitle = async (page) => ((await page.isVisible("#tip")) ? page.textContent("#tip-title") : page.textContent("#coach-title"));
// a card that has just opened ignores taps for a moment (so the tap that opened it cannot close it), so wait before pressing it
const tutNext = async (page, tap = false) => { const tip = await page.isVisible("#tip"); const id = tip ? "#tip-ok" : "#coach-next"; if (tip) await page.waitForTimeout(500); await (tap ? page.tap(id) : page.click(id)); };
const tutSkipVisible = async (page) => (await page.isVisible("#tip-skip")) || (await page.isVisible("#coach-skip"));
const tutSkip = async (page) => { const tip = await page.isVisible("#tip-skip"); if (tip) await page.waitForTimeout(500); await page.tap(tip ? "#tip-skip" : "#coach-skip"); };

function solution(file = "levels/level1.json") {
  const out = execSync(`npm run -s solve -- ${file}`, { cwd: ROOT }).toString();
  return out.trim().split("\n").pop().split(" ").map((s) => s.split(":"));
}

async function open(browser, contextOptions, label, url = PAGE_URL, classic = false) {
  const context = await browser.newContext(contextOptions);
  // phones default to tap + hold; the classic Walk/Warmth buttons are an option, which one flow below checks
  if (classic) await context.addInitScript(() => localStorage.setItem("warmth.touchScheme", "buttons"));
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("console", (m) => { if (m.type() === "error") problems.push(`${label} console: ${m.text()}`); });
  page.on("response", (r) => { if (r.status() >= 400) problems.push(`${label} HTTP ${r.status()}: ${r.url()}`); });
  page.on("pageerror", (e) => problems.push(`${label} pageerror: ${e.message}`));
  await page.goto(url);
  await page.waitForFunction(() => window.__game && window.__game.ready(), null, { timeout: 30000 });
  await page.waitForTimeout(800);
  return { context, page };
}

/** The "This is you" card must not hide the keeper it points at. */
async function notCovered(page, label) {
  const me = await page.evaluate(() => window.__game.self());
  const b = await page.locator("#tip").boundingBox();
  check(b && !(me.x > b.x && me.x < b.x + b.width && me.y > b.y - 30 && me.y < b.y + b.height), `${label}: the tutorial card covers the keeper`);
}

/** Keyboard: plain key walks, Shift takes, Alt gives. */
const keyFor = (type, key) => (type === "move" ? key : (type === "take" ? "Shift+" : "Alt+") + key.toUpperCase());
const movesOf = async (page) => Number(await page.textContent("#moves"));

/** Every tile on screen, none under a HUD panel, and a usable tap distance between neighbours. */
async function checkBoard(page, label, vp) {
  const panels = await page.evaluate(() => ["#left", "#controls"].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }));
  const tiles = await page.evaluate(() => window.__game.tiles());
  tiles.forEach((t, i) => {
    check(t.x > 30 && t.x < vp.width - 30 && t.y > 30 && t.y < vp.height - 30, `${label}: tile ${i} is off screen (${Math.round(t.x)},${Math.round(t.y)})`);
    for (const p of panels) check(!(t.x > p.l - 20 && t.x < p.r + 20 && t.y > p.t - 20 && t.y < p.b + 20), `${label}: tile ${i} is covered by a panel`);
  });
  const gap = Math.abs(tiles[0].x - tiles[1].x);
  check(gap >= 44 || Math.abs(tiles[0].y - tiles[1].y) >= 44 || tiles.length < 2, `${label}: tiles are only ${Math.round(gap)}px apart`);
}

async function desktop(browser, steps, steps2) {
  const { context, page } = await open(browser, { viewport: { width: 1100, height: 700 } }, "desktop");
  check((await tutTitle(page)) === "This is you", "desktop: tutorial should start on load");
  await notCovered(page, "desktop");
  check(await page.isVisible(".tag.keeper"), "desktop: the You tag should show");
  check(!(await page.isVisible("#mode")), "desktop: no Walk/Warmth switch with a mouse");
  check(await page.isVisible("#mouse-help"), "desktop: the mouse help should show");
  await page.screenshot({ path: path.join(OUT, "m3-tutorial.png") });
  await checkBoard(page, "desktop level 1", page.viewportSize());

  // the mouse tutorial: left-click to walk, right-click to take and give, no Warmth button step
  const at = async (fn, ...a) => page.evaluate(fn, ...a);
  for (let i = 0; i < 3; i++) await tutNext(page);
  check((await tutTitle(page)) === "Walk", "desktop: tutorial should reach Walk");
  const east = await at(() => window.__game.neighbor(0));
  await page.mouse.click(east.x, east.y, { button: "right" });
  check((await movesOf(page)) === 0, "desktop: right-click should not walk");
  await page.mouse.click(east.x, east.y);
  check((await movesOf(page)) === 1, "desktop: left-click walks in the tutorial");
  check((await tutTitle(page)) === "Take warmth", "desktop: no mode step on a mouse");
  const n2 = await at(() => window.__game.neighbor(2));
  await page.mouse.click(n2.x, n2.y);
  check((await page.textContent("#bubble")).toLowerCase().includes("right-click"), "desktop: left-click on a take step says to right-click");
  check((await movesOf(page)) === 1, "desktop: wrong button should not count");
  await page.mouse.click(n2.x, n2.y, { button: "right" });
  check((await movesOf(page)) === 2, "desktop: right-click takes");
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT, "m3-orb.png") });
  const sw = await at(() => window.__game.neighbor(4));
  await page.mouse.click(sw.x, sw.y, { button: "right" });
  check((await movesOf(page)) === 2, "desktop: right-click must not give");
  await page.mouse.click(sw.x, sw.y, { button: "middle" });
  check((await movesOf(page)) === 3, "desktop: middle-click gives");
  await tutNext(page);
  check((await tutTitle(page)).includes("stove"), "desktop: coach should switch to the goal hint");
  await page.screenshot({ path: path.join(OUT, "m3-start.png") });
  await page.click("#restart");
  check((await movesOf(page)) === 0, "desktop: restart should reset moves");
  check((await page.locator(".chip .k.R").count()) > 0 && (await page.locator(".chip .k.L").count()) > 0, "desktop: chips should show both mouse buttons");

  // tapping your own tile, and pushing the stove north, say why not
  const me = await page.evaluate(() => window.__game.self());
  await page.mouse.click(me.x, me.y);
  check((await page.textContent("#bubble")).includes("standing on"), "desktop: tapping your own tile should say why not");
  await page.keyboard.press("q");
  check((await page.textContent("#bubble")).includes("no ice or land behind"), "desktop: refusal bubble should explain the push");
  check((await movesOf(page)) === 0, "desktop: refused actions should not count");
  await page.screenshot({ path: path.join(OUT, "m3-refusal.png") });

  for (let i = 0; i < steps.length; i++) {
    const [type, dir] = steps[i];
    const key = LETTER[dir];
    await page.keyboard.press(keyFor(type, key));
    await page.waitForTimeout(60);
    if (i === 7) {
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT, "m3-mid.png") });
    }
  }
  await page.waitForTimeout(1000);
  check((await movesOf(page)) === steps.length, `desktop: moves should be ${steps.length}`);
  check(await page.isVisible("#win"), "desktop: win panel should show");
  check(await page.isVisible("#win-next"), "desktop: next level button should show after level 1");
  await page.screenshot({ path: path.join(OUT, "m3-win.png") });

  await page.keyboard.press("u");
  check((await movesOf(page)) === steps.length - 1, "desktop: undo should remove one move");
  check(!(await page.isVisible("#win")), "desktop: win panel should hide after undo");
  await page.keyboard.press("r");
  check((await movesOf(page)) === 0, "desktop: restart should reset moves");

  for (let i = 0; i < 4; i++) await page.keyboard.press("d");
  check((await page.textContent("#coach-text")).length > 10 && (await page.isVisible("#bubble")), "desktop: illegal move should explain itself");
  await page.keyboard.press("r");

  // mouse: right-click takes, left-click walks even with a full stone, a distant click is rejected
  const ne = await at(() => window.__game.neighbor(1));
  await page.mouse.click(ne.x, ne.y, { button: "right" });
  check((await page.textContent("#stone-text")).includes("GIVE"), "desktop: right-click should take warmth");
  check((await page.locator(".orb").count()) > 0, "desktop: taking warmth should show the flying orb");
  // right-button drag: from the keeper onto a tile gives, a tile toward the keeper takes
  const selfAt = await at(() => window.__game.self());
  const sw2 = await at(() => window.__game.neighbor(4));
  const awayX = sw2.x + (sw2.x - selfAt.x) * 0.5;
  const awayY = sw2.y + (sw2.y - selfAt.y) * 0.5;
  await page.mouse.move(selfAt.x, selfAt.y);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(selfAt.x + (sw2.x - selfAt.x) * 0.9, selfAt.y + (sw2.y - selfAt.y) * 0.9, { steps: 6 });
  check(await page.isVisible(".dragpill.show"), "desktop: dragging should show the pill");
  await page.mouse.up({ button: "right" });
  check((await page.textContent("#stone-text")).includes("TAKE"), "desktop: right-drag from the keeper onto a tile should give");
  await page.mouse.move(sw2.x, sw2.y);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(sw2.x - (awayX - sw2.x), sw2.y - (awayY - sw2.y), { steps: 6 });
  await page.mouse.up({ button: "right" });
  check((await page.textContent("#stone-text")).includes("GIVE"), "desktop: right-drag toward should take");
  await page.keyboard.press("u");
  await page.keyboard.press("u");
  check((await movesOf(page)) === 1, "desktop: undo should take the two drags back");
  const mu = await page.locator("#music").boundingBox();
  check(mu && mu.width >= 44 && mu.height >= 44, "desktop: music button too small");
  await page.click("#music");
  check((await page.getAttribute("#music", "aria-pressed")) === "false", "desktop: music button should mute");
  await page.click("#music");
  const east2 = await at(() => window.__game.neighbor(0));
  await page.mouse.click(east2.x, east2.y);
  check((await movesOf(page)) === 2, "desktop: left-click should walk, even with a full stone");
  const far = (await at(() => window.__game.tiles()))[7];
  await page.mouse.click(far.x, far.y);
  check((await page.textContent("#bubble")).includes("Too far"), "desktop: far click should say so");
  check((await movesOf(page)) === 2, "desktop: far click should not count");
  await page.keyboard.press("r");

  // finish level 1 again and go on to level 2 with the win card button
  for (const [type, dir] of steps) await page.keyboard.press(keyFor(type, LETTER[dir]));
  await page.waitForTimeout(1000);
  await page.click("#win-next");
  await page.waitForTimeout(500);
  check((await page.textContent("#lvl-num")) === "Winter 2 of 30", "desktop: next level button should open level 2");
  check((await page.evaluate(() => window.__game.levelId())) === "level2", "desktop: level 2 should be loaded");
  check((await page.textContent("#tip-title")) === "A longer crossing", "desktop: level 2 intro should show");
  check(await page.isVisible("#tip"), "desktop: the intro should be a dialog in the middle");
  const tb = await page.locator("#tip").boundingBox();
  check(Math.abs(tb.x + tb.width / 2 - 550) < 40, "desktop: the intro dialog should be centred");
  await page.keyboard.press("d"); // keys do nothing behind the dialog
  check((await movesOf(page)) === 0, "desktop: nothing acts behind the intro dialog");
  await page.screenshot({ path: path.join(OUT, "m3-level2-intro.png") });
  await page.waitForTimeout(500);
  await page.click("#tip-ok");
  await checkBoard(page, "desktop level 2", page.viewportSize());
  await page.screenshot({ path: path.join(OUT, "m3-level2-start.png") });
  for (let i = 0; i < steps2.length; i++) {
    const [type, dir] = steps2[i];
    await page.keyboard.press(keyFor(type, LETTER[dir]));
    await page.waitForTimeout(50);
    if (i === 12) { await page.waitForTimeout(400); await page.screenshot({ path: path.join(OUT, "m3-level2-mid.png") }); }
  }
  await page.waitForTimeout(1000);
  check((await movesOf(page)) === steps2.length, `desktop: level 2 moves should be ${steps2.length}`);
  check(await page.isVisible("#win"), "desktop: level 2 win panel should show");
  check(await page.isVisible("#win-next"), "desktop: level 3 should follow level 2");
  await page.screenshot({ path: path.join(OUT, "m3-level2-win.png") });
  // progress is remembered: the real first-visit flow shows both levels done, with stars
  await page.goto(TITLE_URL);
  await page.waitForFunction(() => window.__game && window.__game.ready(), null, { timeout: 30000 });
  check((await page.evaluate(() => window.__game.screen())) === "splash", "desktop: the title screen should come first");
  await page.click("#splash-play");
  check((await page.evaluate(() => window.__game.screen())) === "menu", "desktop: Play should open the level menu");
  check((await page.locator(".lvl.star").count()) === 2, "desktop: both levels should show a star after perfect runs");
  const total = await page.locator(".lvl").count();
  check((await page.locator(".lvl:disabled").count()) === total - 3, `desktop: only levels 4 to ${total} should be locked after finishing two`);
  await page.screenshot({ path: path.join(OUT, "m3-menu-done.png") });
  await page.click('.lvl[data-index="1"]');
  await page.waitForTimeout(400);
  check((await page.evaluate(() => window.__game.levelId())) === "level2", "desktop: the level 2 card should open level 2");
  // Escape goes back to the menu, then the options can erase progress
  await page.keyboard.press("Escape");
  check((await page.evaluate(() => window.__game.screen())) === "menu", "desktop: Escape in a level should open the menu");
  await page.click("#menu-options");
  check(await page.isVisible("#options"), "desktop: options should open");
  await page.click("#opt-reset");
  check((await page.textContent("#opt-reset")).includes("again"), "desktop: erasing needs a second tap");
  await page.click("#opt-reset");
  await page.click("#opt-close");
  check(!(await page.isVisible("#options")), "desktop: Done should close the options");
  check((await page.locator(".lvl:disabled").count()) === (await page.locator(".lvl").count()) - 1, "desktop: erasing progress should lock every level but the first again");
  check((await page.locator(".lvl.done").count()) === 0, "desktop: erasing progress should clear the scores");
  await context.close();
}

async function phone(browser, deviceName, steps, steps2, shot) {
  const label = deviceName;
  const { context, page } = await open(browser, { ...devices[deviceName] }, label, PAGE_URL, true);
  const vp = page.viewportSize();
  check(vp.width > vp.height, `${label}: should be landscape`);
  check(!(await page.isVisible("#rotate")), `${label}: rotate prompt must be hidden in landscape`);
  check(await page.evaluate(() => matchMedia("(pointer: coarse)").matches), `${label}: expected a coarse pointer`);
  check(await page.isVisible("#mode"), `${label}: the Walk/Warmth switch should show on touch`);
  check(!(await page.isVisible("#mouse-help")), `${label}: no mouse help on touch`);
  check((await tutTitle(page)) === "This is you", `${label}: tutorial should start`);
  await notCovered(page, label);
  await page.screenshot({ path: path.join(OUT, `m3-${shot}-tutorial.png`) });

  // controls are big enough and on screen
  for (const id of ["#mode-walk", "#mode-warmth", "#undo", "#restart", "#help-btn", "#music", "#tip-ok", "#tip-skip", "#info-btn", "#btn-menu", "#btn-options"]) {
    const b = await page.locator(id).boundingBox();
    check(b && b.height >= 44 && b.width >= 44, `${label}: ${id} is smaller than 44px`);
    check(b && b.x >= 0 && b.y >= 0 && b.x + b.width <= vp.width && b.y + b.height <= vp.height, `${label}: ${id} is off screen`);
  }
  await checkBoard(page, `${label} level 1`, vp);

  // the tutorial, by taps only
  const tapNeighbor = async (d) => { const p = await page.evaluate((x) => window.__game.neighbor(x), d); await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(80); };
  for (let i = 0; i < 3; i++) { await tutNext(page, true); await page.waitForTimeout(60); }
  check((await tutTitle(page)) === "Walk", `${label}: tutorial should reach the Walk step`);
  await tapNeighbor(0);
  check((await movesOf(page)) === 1, `${label}: tutorial walk should count`);
  await page.tap("#mode-warmth");
  await tapNeighbor(2);
  check((await movesOf(page)) === 2, `${label}: tutorial take should count`);
  await page.screenshot({ path: path.join(OUT, `m3-${shot}-give.png`) });
  await tapNeighbor(4);
  check((await movesOf(page)) === 3, `${label}: tutorial give should count`);
  await page.waitForTimeout(300);
  check(await page.isVisible("#tip"), `${label}: the Your turn card must stay open after the tap that opened it`);
  await tutNext(page, true);
  check((await tutTitle(page)).includes("stove"), `${label}: coach should switch to the goal hint`);
  await page.screenshot({ path: path.join(OUT, `m3-${shot}-start.png`) });
  await page.tap("#restart");
  check((await movesOf(page)) === 0, `${label}: restart after the tutorial should work`);

  // play a whole level by tapping only
  const isWarmth = () => page.$eval("#mode-warmth", (b) => b.classList.contains("active"));
  const playByTaps = async (list, name) => {
    for (let i = 0; i < list.length; i++) {
      const [type, dir] = list[i];
      const want = type !== "move";
      if ((await isWarmth()) !== want) await page.tap(want ? "#mode-warmth" : "#mode-walk");
      await tapNeighbor(Number(dir));
      check((await movesOf(page)) === i + 1, `${label}: ${name} tap ${i + 1} (${type}:${dir}) was not accepted`);
      if (problems.length > 20) break;
    }
    await page.waitForTimeout(1000);
  };
  await playByTaps(steps, "level 1");
  check(await page.isVisible("#win"), `${label}: win panel should show after tapping the solution`);
  await page.screenshot({ path: path.join(OUT, `m3-${shot}-win.png`) });
  await page.tap("#win-undo");
  check((await movesOf(page)) === steps.length - 1, `${label}: undo button should work by tap`);
  await page.tap("#restart");
  check((await movesOf(page)) === 0, `${label}: restart button should work by tap`);
  await page.tap("#help-btn");
  check((await tutTitle(page)) === "This is you", `${label}: tutorial button should replay the tutorial`);
  await tutSkip(page);

  // level 2 through the next-level arrow (unlocked by finishing level 1)
  await page.tap("#btn-menu");
  check((await page.evaluate(() => window.__game.screen())) === "menu", `${label}: the menu button should open the level menu`);
  check((await page.$eval('.lvl[data-index="1"]', (b) => !b.disabled)), `${label}: level 2 should be open after finishing level 1`);
  await page.tap('.lvl[data-index="1"]');
  await page.waitForTimeout(500);
  check((await page.textContent("#lvl-num")) === "Winter 2 of 30", `${label}: the level 2 card should open level 2`);
  check((await page.textContent("#tip-title")) === "A longer crossing", `${label}: level 2 intro should show`);
  await page.waitForTimeout(500);
  await page.tap("#tip-ok");
  await checkBoard(page, `${label} level 2`, vp);
  await page.screenshot({ path: path.join(OUT, `m3-${shot}-level2.png`) });
  await playByTaps(steps2, "level 2");
  check(await page.isVisible("#win"), `${label}: level 2 win panel should show`);
  check(await page.isVisible("#win-next"), `${label}: level 3 should follow level 2`);
  await page.screenshot({ path: path.join(OUT, `m3-${shot}-level2-win.png`) });
  await context.close();
}

/** Title screen, level menu and options on a phone: loading bar, big buttons, everything inside the screen. */
/** Tap and hold on a phone: real touch events, no Walk/Warmth buttons. */
/** Real touch events through CDP: tap a neighbour, or drag it toward (in) or away from (out) the keeper. */
function touchTools(client, page) {
  const send = (type, p) => client.send("Input.dispatchTouchEvent", { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
  const at = (d) => page.evaluate((x) => window.__game.neighbor(x), d);
  const tap = async (d) => { await send("touchStart", await at(d)); await page.waitForTimeout(60); await send("touchEnd"); await page.waitForTimeout(150); };
  const drag = async (d, away, label) => {
    const me = await page.evaluate(() => window.__game.self());
    const p = await at(d);
    // away = give: press yourself and drag onto the tile. Otherwise: press the tile and drag it toward yourself (take).
    const from = away ? me : p;
    const k = away ? 1 : -1;
    await send("touchStart", from);
    for (let i = 1; i <= 6; i++) { await send("touchMove", { x: from.x + k * (p.x - me.x) * 0.15 * i, y: from.y + k * (p.y - me.y) * 0.15 * i }); await page.waitForTimeout(16); }
    if (label) check(await page.isVisible(".dragpill.show"), `${label}: dragging should show the pill`);
    await send("touchEnd");
    await page.waitForTimeout(200);
  };
  return { send, at, tap, drag };
}

async function holdPhone(browser, steps) {
  const label = "iPhone 13 landscape (tap + drag)";
  const { context, page } = await open(browser, { ...devices["iPhone 13 landscape"] }, label);
  const client = await context.newCDPSession(page);
  const { send, at, tap, drag } = touchTools(client, page);
  check(!(await page.isVisible("#mode")), `${label}: no Walk/Warmth switch with tap + drag`);
  check(await page.isVisible("#mouse-help"), `${label}: the tap/drag help should show`);
  check((await page.textContent("#mh-r-key")) === "in", `${label}: help should name the drag-in gesture`);
  check((await tutTitle(page)) === "This is you", `${label}: tutorial should start`);
  for (let i = 0; i < 3; i++) { await tutNext(page, true); await page.waitForTimeout(60); }
  check((await tutTitle(page)) === "Walk", `${label}: tutorial should reach Walk (no mode step)`);
  await tap(0);
  check((await movesOf(page)) === 1, `${label}: a tap should walk`);
  check((await tutTitle(page)) === "Take warmth", `${label}: next step should be Take warmth`);
  await tap(2); // a tap is not a take
  check((await movesOf(page)) === 1, `${label}: a tap must not take warmth`);
  await send("touchStart", await at(2)); // pressing and holding does nothing either
  await page.waitForTimeout(1200);
  await send("touchEnd");
  await page.waitForTimeout(150);
  check((await movesOf(page)) === 1, `${label}: holding must not take warmth any more`);
  await drag(2, false, label); // drag toward the keeper: take
  check((await movesOf(page)) === 2, `${label}: dragging toward the keeper should take warmth`);
  await drag(4, false); // wrong way for a give: still the take step is over, so this is a refused take (stone full)
  check((await movesOf(page)) === 2, `${label}: dragging toward with a full stone should be refused`);
  await drag(4, true); // drag away: give
  check((await movesOf(page)) === 3, `${label}: dragging away should give warmth`);
  await tutNext(page, true);
  await page.tap("#restart");
  // the whole level with taps and drags, no switching
  for (let i = 0; i < steps.length; i++) {
    const [type, dir] = steps[i];
    if (type === "move") await tap(Number(dir));
    else await drag(Number(dir), type === "give");
    check((await movesOf(page)) === i + 1, `${label}: step ${i + 1} (${type}:${dir}) was not accepted`);
    if (problems.length > 20) break;
  }
  await page.waitForTimeout(1000);
  check(await page.isVisible("#win"), `${label}: the win panel should show after taps and drags`);
  await page.screenshot({ path: path.join(OUT, "m3-hold-win.png") });
  await context.close();
}

/** A warmstone of two (?capacity=2, test only): drag a tile toward you takes, drag from you onto a tile gives, a partial give keeps one unit. */
async function multiPhone(browser) {
  const label = "iPhone 13 landscape (two-warmth stone)";
  const { context, page } = await open(browser, { ...devices["iPhone 13 landscape"] }, label, PAGE_URL.replace("?test", "?test&capacity=2"));
  const client = await context.newCDPSession(page);
  const { tap, drag } = touchTools(client, page);
  const stone = () => page.textContent("#stone-text");
  await tutSkip(page);
  for (let i = 0; i < 3 && (await tutSkipVisible(page)); i++) await tutSkip(page);
  await page.waitForTimeout(200);
  await tap(0);
  check((await movesOf(page)) === 1, `${label}: tap walks`);
  await drag(2, false, label);
  check((await movesOf(page)) === 2 && (await stone()).includes("1 of 2"), `${label}: dragging toward takes one unit (${await stone()})`);
  await drag(4, false);
  check((await movesOf(page)) === 3 && (await stone()).includes("full"), `${label}: a second take fills the stone (${await stone()})`);
  await page.screenshot({ path: path.join(OUT, "m3-hold-give.png") });
  await drag(4, true);
  check((await movesOf(page)) === 4 && (await stone()).includes("1 of 2"), `${label}: dragging away gives one and keeps one (${await stone()})`);
  await drag(4, true);
  check((await movesOf(page)) === 5 && (await stone()).includes("empty"), `${label}: dragging away again empties the stone (${await stone()})`);
  await context.close();
}

/** Level 15 (A Bigger Stone, id level11) on a phone: the guided tutorial, then the rest of the shortest solution by taps. */
async function level11Phone(browser) {
  const label = "iPhone 13 landscape (level 15, a bigger stone)";
  const { context, page } = await open(browser, { ...devices["iPhone 13 landscape"] }, label, PAGE_URL.replace("level=1", "level=15"));
  const client = await context.newCDPSession(page);
  const send = (type, p) => client.send("Input.dispatchTouchEvent", { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
  const at = (d) => page.evaluate((x) => window.__game.neighbor(x), d);
  const tap = async (d) => { await send("touchStart", await at(d)); await page.waitForTimeout(60); await send("touchEnd"); await page.waitForTimeout(150); };
  const dragIn = async (d) => {
    const me = await page.evaluate(() => window.__game.self());
    const p = await at(d);
    await send("touchStart", p);
    for (let i = 1; i <= 6; i++) { await send("touchMove", { x: p.x - (p.x - me.x) * 0.15 * i, y: p.y - (p.y - me.y) * 0.15 * i }); await page.waitForTimeout(16); }
    await send("touchEnd");
    await page.waitForTimeout(200);
  };
  check((await tutTitle(page)) === "A bigger stone", `${label}: intro should show`);
  await tutNext(page, true);
  await tap(5); await tap(0); await tap(1);
  check((await tutTitle(page)) === "Take warmth", `${label}: should reach the take step (${await tutTitle(page)})`);
  await dragIn(0);
  await tap(0);
  await dragIn(0);
  check((await page.textContent("#stone-text")).includes("full"), `${label}: the stone should be full (${await page.textContent("#stone-text")})`);
  await page.screenshot({ path: path.join(OUT, "m3-level11.png") });
  await tutNext(page, true);
  for (const d of [3, 4, 3, 2, 0, 0, 0, 0, 0]) await tap(d);
  await page.waitForTimeout(1000);
  check(await page.isVisible("#win"), `${label}: the win panel should show`);
  check((await movesOf(page)) === 15, `${label}: 15 moves expected, got ${await movesOf(page)}`);
  await context.close();
}

/** Level 17 (The Cold Hearth, id level14) on desktop with keys: the hearth must be lit with a give before the gate lets the stove through. */
async function hearthLevel(browser, steps) {
  const label = "desktop (level 17, hearth)";
  const { context, page } = await open(browser, { viewport: { width: 1100, height: 700 } }, label, PAGE_URL.replace("level=1", "level=17"));
  check((await page.textContent("#tip-title")) === "A cold hearth", `${label}: intro should show`);
  await page.waitForTimeout(500);
  await page.click("#tip-ok");
  await page.screenshot({ path: path.join(OUT, "m3-hearth-cold.png") });
  await page.keyboard.press("Alt+D"); // nothing to give yet: refused with a reason
  check((await movesOf(page)) === 0, `${label}: an empty stone cannot give`);
  let lit = false;
  for (let i = 0; i < steps.length; i++) {
    const [type, dir] = steps[i];
    await page.keyboard.press(keyFor(type, LETTER[dir]));
    await page.waitForTimeout(60);
    if (type === "give" && !lit) { lit = true; await page.waitForTimeout(400); await page.screenshot({ path: path.join(OUT, "m3-hearth-lit.png") }); }
  }
  await page.waitForTimeout(1000);
  check((await movesOf(page)) === steps.length, `${label}: moves should be ${steps.length}, got ${await movesOf(page)}`);
  check(await page.isVisible("#win"), `${label}: win panel should show`);
  await context.close();
}

/** Level 11 (id level31) on desktop with keys: a push onto slick ice slides the stove on its own. */
async function slideLevel(browser, steps, n = 11, title = "Slick ice", shot = "m3-slide.png") {
  const label = `desktop (level ${n}, ${title})`;
  const { context, page } = await open(browser, { viewport: { width: 1100, height: 700 } }, label, PAGE_URL.replace("level=1", `level=${n}`));
  check((await page.textContent("#tip-title")) === title, `${label}: intro should show`);
  await page.waitForTimeout(500);
  await page.click("#tip-ok");
  await page.screenshot({ path: path.join(OUT, shot) });
  for (const [type, dir] of steps) { await page.keyboard.press(keyFor(type, LETTER[dir])); await page.waitForTimeout(60); }
  await page.waitForTimeout(1000);
  check((await movesOf(page)) === steps.length, `${label}: moves should be ${steps.length}, got ${await movesOf(page)}`);
  check(await page.isVisible("#win"), `${label}: win panel should show`);
  await context.close();
}

/** The boards new in the winter redesign, on desktop: each fits clear of the panels; a screenshot for review. */
async function deepBoards(browser) {
  for (const n of [5, 6, 12, 13, 14, 20, 21, 22, 25, 26, 27, 28, 29, 30]) {
    const label = `desktop (level ${n})`;
    const vp = { width: 1100, height: 700 };
    const { context, page } = await open(browser, { viewport: vp }, label, PAGE_URL.replace("level=1", `level=${n}`));
    await checkBoard(page, label, vp);
    await page.screenshot({ path: path.join(OUT, `m3-board${n}.png`) });
    await context.close();
  }
}

/** Spring 1 (Snowbanks, slot 31) on desktop with keys: the snowbank tutorial, then the rest of the shortest solution; the other spring boards fit. */
async function springLevels(browser, steps) {
  const label = "desktop (spring 1, snowbanks)";
  const vp = { width: 1100, height: 700 };
  const { context, page } = await open(browser, { viewport: vp }, label, PAGE_URL.replace("level=1", "level=31"));
  check((await tutTitle(page)) === "Spring is coming" && (await page.isVisible("#tip")), `${label}: the spring tutorial should open as a centred card (${await tutTitle(page)})`);
  await checkBoard(page, label, vp);
  await page.screenshot({ path: path.join(OUT, "m3-spring1.png") });
  for (let i = 0; i < 2; i++) await tutNext(page);
  for (let i = 0; i < 6; i++) {
    const [type, dir] = steps[i];
    await page.keyboard.press(keyFor(type, LETTER[dir]));
    await page.waitForTimeout(80);
  }
  check((await tutTitle(page)) === "Your turn", `${label}: the tutorial should reach Your turn (${await tutTitle(page)})`);
  check((await movesOf(page)) === 6, `${label}: 6 guided moves expected, got ${await movesOf(page)}`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, "m3-spring1-slush.png") });
  await tutNext(page);
  for (const [type, dir] of steps.slice(6)) { await page.keyboard.press(keyFor(type, LETTER[dir])); await page.waitForTimeout(60); }
  await page.waitForTimeout(1000);
  check((await movesOf(page)) === steps.length, `${label}: moves should be ${steps.length}, got ${await movesOf(page)}`);
  check(await page.isVisible("#win"), `${label}: win panel should show`);
  await page.click("#win-restart");
  await page.click("#info-btn");
  check(!(await page.isVisible("#coach")) && !(await page.isVisible("#mouse-help")) && !(await page.isVisible("#stone")), `${label}: Hide info should hide the info panels`);
  check((await page.isVisible("#undo")) && (await page.isVisible("#btn-menu")) && (await page.isVisible("#info-btn")), `${label}: Hide info keeps the buttons`);
  await page.screenshot({ path: path.join(OUT, "m3-noinfo.png") });
  await page.click("#help-btn");
  check(await page.isVisible("#tip"), `${label}: a tutorial still shows with the info hidden`);
  await page.keyboard.press("Escape");
  check(!(await page.isVisible("#tip")), `${label}: Escape dismisses the tutorial card`);
  await page.click("#info-btn");
  check((await page.isVisible("#coach")) && (await page.isVisible("#mouse-help")), `${label}: Show info brings the panels back`);
  await context.close();
  for (let n = 32; n <= 38; n++) {
    const l = `desktop (level ${n}, spring)`;
    const o = await open(browser, { viewport: vp }, l, PAGE_URL.replace("level=1", `level=${n}`));
    await checkBoard(o.page, l, vp);
    await o.page.screenshot({ path: path.join(OUT, `m3-spring${n - 30}.png`) });
    await o.context.close();
  }
}

/** Spring act 2: the driftwood tutorial (push the log in, step onto it), then every act 2 board, and a river level played to the end. */
async function springAct2(browser, steps9, river) {
  const label = "desktop (spring 9, driftwood)";
  const vp = { width: 1100, height: 700 };
  const { context, page } = await open(browser, { viewport: vp }, label, PAGE_URL.replace("level=1", "level=39"));
  check((await tutTitle(page)) === "Driftwood" && (await page.isVisible("#tip")), `${label}: the driftwood card should open centred (${await tutTitle(page)})`);
  check((await page.textContent(".tag.stove")) === "Crate", `${label}: the load tag should name the crate`);
  await tutNext(page);
  for (let i = 0; i < 8; i++) {
    const [type, dir] = steps9[i];
    await page.keyboard.press(keyFor(type, LETTER[dir]));
    await page.waitForTimeout(80);
  }
  check((await tutTitle(page)) === "Your turn", `${label}: the tutorial should reach Your turn (${await tutTitle(page)})`);
  check(await page.evaluate(() => window.__game.onLog()), `${label}: the keeper should be standing on the floating log`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, "m3-spring9-onlog.png") });
  await tutNext(page);
  for (const [type, dir] of steps9.slice(8)) { await page.keyboard.press(keyFor(type, LETTER[dir])); await page.waitForTimeout(60); }
  await page.waitForTimeout(1000);
  check(await page.isVisible("#win"), `${label}: win panel should show`);
  await context.close();

  const rl = `desktop (${river.id}, river drift)`;
  const o = await open(browser, { viewport: vp }, rl, PAGE_URL.replace("level=1", `level=${river.slot}`));
  if (await o.page.isVisible("#tip")) await tutNext(o.page); // the river's intro card
  for (const [type, dir] of river.steps) { await o.page.keyboard.press(keyFor(type, LETTER[dir])); await o.page.waitForTimeout(90); }
  await o.page.waitForTimeout(1500);
  check(await o.page.isVisible("#win"), `${rl}: the river level should be won by its solution, drift included`);
  await o.context.close();

  for (let n = 40; n <= 45; n++) {
    const l = `desktop (level ${n}, spring act 2)`;
    const p = await open(browser, { viewport: vp }, l, PAGE_URL.replace("level=1", `level=${n}`));
    await checkBoard(p.page, l, vp);
    await p.page.screenshot({ path: path.join(OUT, `m3-spring${n - 30}.png`) });
    await p.context.close();
  }
  for (let n = 46; n <= 53; n++) {
    const l = `desktop (level ${n}, spring act ${n <= 51 ? 3 : 4})`;
    const p = await open(browser, { viewport: vp }, l, PAGE_URL.replace("level=1", `level=${n}`));
    await checkBoard(p.page, l, vp);
    await p.page.screenshot({ path: path.join(OUT, `m3-spring${n - 30}.png`) });
    await p.context.close();
  }
}

/** Every spring level with a card (slots 1, 2, 3, 9, 11, 12, 16, 18): the card opens as the centred dialog, fully on screen, with tappable buttons, and Next, Skip and (desktop) Escape all dismiss it. */
async function springDialogs(browser) {
  const cards = [[31, "spring 1", "Spring is coming"], [32, "spring 2", null], [33, "spring 3", null], [39, "spring 9", "Driftwood"], [41, "spring 11", "The river"], [42, "spring 12", "Ride the log"], [46, "spring 16", "The seed"], [48, "spring 18", "Soft mud"], [52, "spring 22", "The seal pup"]];
  const setups = [
    ["desktop", { viewport: { width: 1100, height: 700 } }, false],
    ["iPhone 13 landscape", { ...devices["iPhone 13 landscape"] }, true],
    ["Pixel 7 landscape", { ...devices["Pixel 7 landscape"] }, true],
  ];
  for (const [dev, options, touch] of setups) {
    for (const [slot, name, title] of cards) {
      const label = `${dev} (${name} dialog)`;
      for (const how of touch ? ["next", "skip"] : ["next", "skip", "escape"]) {
        const { context, page } = await open(browser, options, `${label} ${how}`, PAGE_URL.replace("level=1", `level=${slot}`));
        const vp = page.viewportSize();
        check(await page.isVisible("#tip"), `${label}: the card should open as the centred dialog, not the side card`);
        if (title) check((await page.textContent("#tip-title")) === title, `${label}: first card should be "${title}", got "${await page.textContent("#tip-title")}"`);
        const b = await page.locator("#tip").boundingBox();
        check(b && b.x >= 0 && b.y >= 0 && b.x + b.width <= vp.width && b.y + b.height <= vp.height, `${label}: the dialog is not fully on screen`);
        check(b && Math.abs(b.x + b.width / 2 - vp.width / 2) < 40, `${label}: the dialog is not centred across (box ${JSON.stringify(b)}, viewport ${vp.width}x${vp.height})`);
        check(b && Math.abs(b.y + b.height / 2 - vp.height / 2) < vp.height * 0.3, `${label}: the dialog is not centred down (box ${JSON.stringify(b)}, viewport ${vp.width}x${vp.height})`);
        for (const id of ["#tip-ok", "#tip-skip"]) {
          if (!(await page.isVisible(id))) continue;
          const t = await page.locator(id).boundingBox();
          check(t && t.height >= 44 && t.width >= 44 && t.x >= 0 && t.y >= 0 && t.x + t.width <= vp.width && t.y + t.height <= vp.height, `${label}: ${id} is under 44px or off screen`);
        }
        await page.waitForTimeout(500); // a card that has just opened ignores taps for 450 ms
        if (how === "next" && slot === 41 && dev !== "desktop") await page.screenshot({ path: path.join(OUT, "m3-spring-dialog-phone.png") });
        if (how === "next" && slot === 41 && dev === "desktop") await page.screenshot({ path: path.join(OUT, "m3-spring-dialog.png") });
        if (!(await page.isVisible("#tip-ok"))) { problems.push(`${label} ${how}: the dialog has no visible Next or Got it button`); await context.close(); continue; }
        if (how === "escape") await page.keyboard.press("Escape");
        else if (how === "skip" && (await page.isVisible("#tip-skip"))) await (touch ? page.tap("#tip-skip") : page.click("#tip-skip"));
        else await (touch ? page.tap("#tip-ok") : page.click("#tip-ok"));
        // reading cards may chain (tutorials): keep dismissing until none is left, at most 6
        for (let i = 0; i < 6 && (await page.isVisible("#tip")); i++) { await page.waitForTimeout(500); if (how === "escape") await page.keyboard.press("Escape"); else await (touch ? page.tap("#tip-ok") : page.click("#tip-ok")); }
        await page.waitForTimeout(200);
        check(!(await page.isVisible("#tip")), `${label}: the dialog could not be dismissed with ${how}`);
        await context.close();
      }
    }
  }
}

async function screens(browser) {
  const label = "screens";
  const context = await browser.newContext({ ...devices["iPhone 13 landscape"] });
  const page = await context.newPage();
  page.on("console", (m) => { if (m.type() === "error") problems.push(`${label} console: ${m.text()}`); });
  page.on("response", (r) => { if (r.status() >= 400) problems.push(`${label} HTTP ${r.status()}: ${r.url()}`); });
  page.on("pageerror", (e) => problems.push(`${label} pageerror: ${e.message}`));
  await page.goto(TITLE_URL);
  await page.waitForFunction(() => window.__game && window.__game.ready(), null, { timeout: 30000 });
  const vp = page.viewportSize();
  const inside = async (sel, name) => {
    const b = await page.locator(sel).boundingBox();
    check(b && b.height >= 44 && b.width >= 44, `${label}: ${name} is smaller than 44px`);
    check(b && b.x >= 0 && b.y >= 0 && b.x + b.width <= vp.width && b.y + b.height <= vp.height, `${label}: ${name} is off screen`);
  };
  check((await page.evaluate(() => window.__game.screen())) === "splash", `${label}: title first`);
  check(!(await page.$eval("#splash-play", (b) => b.disabled)), `${label}: Play should be enabled once loaded`);
  check((await page.textContent("#splash-status")) === "Ready", `${label}: status should say Ready`);
  check((await page.getAttribute("#bar", "aria-valuenow")) === "100", `${label}: the loading bar should be full`);
  await inside("#splash-play", "Play");
  await inside("#splash-options", "Options");
  await page.screenshot({ path: path.join(OUT, "m3-splash.png") });
  await page.tap("#splash-options");
  check(await page.isVisible("#options"), `${label}: options open from the title`);
  await inside("#opt-close", "Done");
  await inside("#opt-music", "music toggle");
  await inside("#opt-volume", "volume");
  await inside("#opt-tutorials", "tutorials");
  await inside("#opt-reset", "erase");
  await page.screenshot({ path: path.join(OUT, "m3-options.png") });
  const box = await page.locator("#options .card").boundingBox();
  check(box && box.y >= 0 && box.y + box.height <= vp.height, `${label}: the options card should fit the screen`);
  await page.tap("#opt-music");
  check((await page.textContent("#opt-music")) === "Off", `${label}: the music toggle should switch off`);
  await page.tap("#opt-music");
  await page.tap("#opt-close");
  await page.tap("#splash-play");
  check((await page.evaluate(() => window.__game.screen())) === "menu", `${label}: Play opens the menu`);
  await inside("#menu-back", "back");
  await inside("#menu-options", "menu options");
  await inside('.lvl[data-index="0"]', "level 1 card");
  check(await page.$eval('.lvl[data-index="1"]', (b) => b.disabled), `${label}: level 2 starts locked`);
  check((await page.textContent(".chapter.soon h3")).includes("coming soon"), `${label}: the summer chapter should say coming soon`);
  await page.screenshot({ path: path.join(OUT, "m3-menu.png") });
  await page.tap('.lvl[data-index="0"]');
  await page.waitForTimeout(500);
  check((await page.evaluate(() => window.__game.screen())) === "game", `${label}: the level 1 card starts the game`);
  check((await tutTitle(page)) === "This is you", `${label}: first visit shows the tutorial`);
  await context.close();
}

async function portrait(browser) {
  const { context, page } = await open(browser, { ...devices["iPhone 13"] }, "portrait");
  check(await page.isVisible("#rotate"), "portrait: rotate prompt should show");
  await page.screenshot({ path: path.join(OUT, "m3-phone-portrait.png") });
  await context.close();
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".glb": "model/gltf-binary", ".json": "application/json", ".png": "image/png" };

/** Serve dist/ at SUBPATH only, like GitHub Pages does. Anything else is a 404. */
function serveDist() {
  const dist = path.join(ROOT, "dist");
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    if (!url.pathname.startsWith(SUBPATH)) { res.writeHead(404).end("not found"); return; }
    let rel = decodeURIComponent(url.pathname.slice(SUBPATH.length)) || "index.html";
    const file = path.join(dist, rel);
    if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end("not found"); return; }
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(PORT, () => resolve(server)));
}

async function main() {
  execSync("npm run -s build", { cwd: ROOT, stdio: "pipe" }); // test what gets deployed, not the dev server
  const server = await serveDist();
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  try {
    const steps = solution();
    const steps2 = solution("levels/level2.json");
    await desktop(browser, steps, steps2);
    await phone(browser, "iPhone 13 landscape", steps, steps2, "phone");
    await phone(browser, "Pixel 7 landscape", steps, steps2, "pixel");
    await holdPhone(browser, steps);
    await multiPhone(browser);
    await level11Phone(browser);
    await hearthLevel(browser, solution("levels/level14.json"));
    await slideLevel(browser, solution("levels/level31.json"));
    await slideLevel(browser, solution("levels/level26.json"), 23, "Deep pond", "m3-deep.png");
    await deepBoards(browser);
    await springLevels(browser, solution("levels/spring1.json"));
    await springDialogs(browser);
    await springAct2(browser, solution("levels/spring9.json"), { id: "spring11", slot: 41, steps: solution("levels/spring11.json") });
    await screens(browser);
    await portrait(browser);
  } finally {
    await browser.close();
    server.close();
  }
  if (problems.length) {
    console.error("PROBLEMS:\n" + problems.join("\n"));
    process.exit(1);
  }
  console.log("ok: production build, served under the Pages sub-path: desktop keyboard+mouse and landscape-phone tap playthroughs pass. Screenshots in previews/");
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
