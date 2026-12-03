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
const PAGE_URL = `http://localhost:${PORT}${SUBPATH}?test`;
const OUT = path.join(ROOT, "previews");
const LETTER = { 0: "d", 1: "e", 2: "q", 3: "a", 4: "z", 5: "c" };
const problems = [];
const check = (cond, msg) => { if (!cond) problems.push(msg); };

function solution(file = "levels/level1.json") {
  const out = execSync(`npm run -s solve -- ${file}`, { cwd: ROOT }).toString();
  return out.trim().split("\n").pop().split(" ").map((s) => s.split(":"));
}

async function open(browser, contextOptions, label) {
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  page.on("console", (m) => { if (m.type() === "error") problems.push(`${label} console: ${m.text()}`); });
  page.on("response", (r) => { if (r.status() >= 400) problems.push(`${label} HTTP ${r.status()}: ${r.url()}`); });
  page.on("pageerror", (e) => problems.push(`${label} pageerror: ${e.message}`));
  await page.goto(PAGE_URL);
  await page.waitForFunction(() => window.__game, null, { timeout: 30000 });
  await page.waitForTimeout(800);
  return { context, page };
}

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
  check((await page.textContent("#coach-title")) === "This is you", "desktop: tutorial should start on load");
  check(await page.isVisible(".tag.keeper"), "desktop: the You tag should show");
  check(!(await page.isVisible("#mode")), "desktop: no Walk/Warmth switch with a mouse");
  check(await page.isVisible("#mouse-help"), "desktop: the mouse help should show");
  await page.screenshot({ path: path.join(OUT, "m3-tutorial.png") });
  await checkBoard(page, "desktop level 1", page.viewportSize());

  // the mouse tutorial: left-click to walk, right-click to take and give, no Warmth button step
  const at = async (fn, ...a) => page.evaluate(fn, ...a);
  for (let i = 0; i < 3; i++) await page.click("#coach-next");
  check((await page.textContent("#coach-title")) === "Walk", "desktop: tutorial should reach Walk");
  const east = await at(() => window.__game.neighbor(0));
  await page.mouse.click(east.x, east.y, { button: "right" });
  check((await movesOf(page)) === 0, "desktop: right-click should not walk");
  await page.mouse.click(east.x, east.y);
  check((await movesOf(page)) === 1, "desktop: left-click walks in the tutorial");
  check((await page.textContent("#coach-title")) === "Take warmth", "desktop: no mode step on a mouse");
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
  check((await movesOf(page)) === 3, "desktop: right-click gives");
  await page.click("#coach-next");
  check((await page.textContent("#coach-title")).includes("stove"), "desktop: coach should switch to the goal hint");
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
    await page.keyboard.press(type === "move" ? key : "Shift+" + key.toUpperCase());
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
  for (const [type, dir] of steps) await page.keyboard.press(type === "move" ? LETTER[dir] : "Shift+" + LETTER[dir].toUpperCase());
  await page.waitForTimeout(1000);
  await page.click("#win-next");
  await page.waitForTimeout(500);
  check((await page.textContent("#lvl-num")) === "Level 2 of 2", "desktop: next level button should open level 2");
  check((await page.evaluate(() => window.__game.levelId())) === "level2", "desktop: level 2 should be loaded");
  check((await page.textContent("#coach-title")) === "A longer crossing", "desktop: level 2 intro should show");
  await page.screenshot({ path: path.join(OUT, "m3-level2-intro.png") });
  await page.click("#coach-next");
  await checkBoard(page, "desktop level 2", page.viewportSize());
  await page.screenshot({ path: path.join(OUT, "m3-level2-start.png") });
  for (let i = 0; i < steps2.length; i++) {
    const [type, dir] = steps2[i];
    await page.keyboard.press(type === "move" ? LETTER[dir] : "Shift+" + LETTER[dir].toUpperCase());
    await page.waitForTimeout(50);
    if (i === 12) { await page.waitForTimeout(400); await page.screenshot({ path: path.join(OUT, "m3-level2-mid.png") }); }
  }
  await page.waitForTimeout(1000);
  check((await movesOf(page)) === steps2.length, `desktop: level 2 moves should be ${steps2.length}`);
  check(await page.isVisible("#win"), "desktop: level 2 win panel should show");
  check(!(await page.isVisible("#win-next")), "desktop: no next level after the last level");
  check((await page.textContent("#win-title")).includes("Every stove"), "desktop: final win message");
  await page.screenshot({ path: path.join(OUT, "m3-level2-win.png") });
  // progress is remembered: reload lands on level 2, and the arrows move between levels
  await page.goto(PAGE_URL);
  await page.waitForFunction(() => window.__game, null, { timeout: 30000 });
  check((await page.evaluate(() => window.__game.levelId())) === "level2", "desktop: reload should resume on level 2");
  await page.click("#lvl-prev");
  await page.waitForTimeout(300);
  check((await page.evaluate(() => window.__game.levelId())) === "level1", "desktop: the previous-level arrow should go to level 1");
  await context.close();
}

async function phone(browser, deviceName, steps, steps2, shot) {
  const label = deviceName;
  const { context, page } = await open(browser, { ...devices[deviceName] }, label);
  const vp = page.viewportSize();
  check(vp.width > vp.height, `${label}: should be landscape`);
  check(!(await page.isVisible("#rotate")), `${label}: rotate prompt must be hidden in landscape`);
  check(await page.evaluate(() => matchMedia("(pointer: coarse)").matches), `${label}: expected a coarse pointer`);
  check(await page.isVisible("#mode"), `${label}: the Walk/Warmth switch should show on touch`);
  check(!(await page.isVisible("#mouse-help")), `${label}: no mouse help on touch`);
  check((await page.textContent("#coach-title")) === "This is you", `${label}: tutorial should start`);
  await page.screenshot({ path: path.join(OUT, `m3-${shot}-tutorial.png`) });

  // controls are big enough and on screen
  for (const id of ["#mode-walk", "#mode-warmth", "#undo", "#restart", "#help-btn", "#music", "#coach-next", "#coach-skip", "#lvl-prev", "#lvl-next"]) {
    const b = await page.locator(id).boundingBox();
    check(b && b.height >= 44 && b.width >= 44, `${label}: ${id} is smaller than 44px`);
    check(b && b.x >= 0 && b.y >= 0 && b.x + b.width <= vp.width && b.y + b.height <= vp.height, `${label}: ${id} is off screen`);
  }
  await checkBoard(page, `${label} level 1`, vp);

  // the tutorial, by taps only
  const tapNeighbor = async (d) => { const p = await page.evaluate((x) => window.__game.neighbor(x), d); await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(80); };
  for (let i = 0; i < 3; i++) { await page.tap("#coach-next"); await page.waitForTimeout(60); }
  check((await page.textContent("#coach-title")) === "Walk", `${label}: tutorial should reach the Walk step`);
  await tapNeighbor(0);
  check((await movesOf(page)) === 1, `${label}: tutorial walk should count`);
  await page.tap("#mode-warmth");
  await tapNeighbor(2);
  check((await movesOf(page)) === 2, `${label}: tutorial take should count`);
  await page.screenshot({ path: path.join(OUT, `m3-${shot}-give.png`) });
  await tapNeighbor(4);
  check((await movesOf(page)) === 3, `${label}: tutorial give should count`);
  await page.tap("#coach-next");
  check((await page.textContent("#coach-title")).includes("stove"), `${label}: coach should switch to the goal hint`);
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
  check((await page.textContent("#coach-title")) === "This is you", `${label}: tutorial button should replay the tutorial`);
  await page.tap("#coach-skip");

  // level 2 through the next-level arrow (unlocked by finishing level 1)
  check(!(await page.$eval("#lvl-next", (b) => b.disabled)), `${label}: next-level arrow should be enabled after a win`);
  await page.tap("#lvl-next");
  await page.waitForTimeout(500);
  check((await page.textContent("#lvl-num")) === "Level 2 of 2", `${label}: arrow should open level 2`);
  check((await page.textContent("#coach-title")) === "A longer crossing", `${label}: level 2 intro should show`);
  await page.tap("#coach-next");
  await checkBoard(page, `${label} level 2`, vp);
  await page.screenshot({ path: path.join(OUT, `m3-${shot}-level2.png`) });
  await playByTaps(steps2, "level 2");
  check(await page.isVisible("#win"), `${label}: level 2 win panel should show`);
  check(!(await page.isVisible("#win-next")), `${label}: no next level after the last level`);
  await page.screenshot({ path: path.join(OUT, `m3-${shot}-level2-win.png`) });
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
