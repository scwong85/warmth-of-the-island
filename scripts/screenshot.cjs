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

function solution() {
  const out = execSync("npm run -s solve -- levels/level1.json", { cwd: ROOT }).toString();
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

async function desktop(browser, steps) {
  const { context, page } = await open(browser, { viewport: { width: 1100, height: 700 } }, "desktop");
  check(await page.isVisible("#intro"), "desktop: intro card should show on load");
  await page.screenshot({ path: path.join(OUT, "m2-intro.png") });
  await page.click("#intro-ok");
  check(!(await page.isVisible("#intro")), "desktop: intro should close");
  await page.screenshot({ path: path.join(OUT, "m2-start.png") });
  check((await movesOf(page)) === 0, "desktop: moves should start at 0");

  for (let i = 0; i < steps.length; i++) {
    const [type, dir] = steps[i];
    const key = LETTER[dir];
    await page.keyboard.press(type === "move" ? key : "Shift+" + key.toUpperCase());
    await page.waitForTimeout(60);
    if (i === 7) {
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT, "m2-mid.png") });
    }
  }
  await page.waitForTimeout(600);
  check((await movesOf(page)) === steps.length, `desktop: moves should be ${steps.length}`);
  check(await page.isVisible("#win"), "desktop: win panel should show");
  await page.screenshot({ path: path.join(OUT, "m2-win.png") });

  await page.keyboard.press("u");
  check((await movesOf(page)) === steps.length - 1, "desktop: undo should remove one move");
  check(!(await page.isVisible("#win")), "desktop: win panel should hide after undo");
  await page.keyboard.press("r");
  check((await movesOf(page)) === 0, "desktop: restart should reset moves");

  for (let i = 0; i < 4; i++) await page.keyboard.press("d");
  check((await page.textContent("#status")).includes("Can't"), "desktop: illegal move should show a message");
  await page.keyboard.press("r");

  // mouse: right-click takes, left-click walks, a distant click is rejected
  const at = async (fn) => page.evaluate(fn);
  const ne = await at(() => window.__game.neighbor(1));
  await page.mouse.click(ne.x, ne.y, { button: "right" });
  check((await page.textContent("#stone-text")).includes("full"), "desktop: right-click should take warmth");
  const east = await at(() => window.__game.neighbor(0));
  await page.mouse.click(east.x, east.y);
  check((await movesOf(page)) === 2, "desktop: left-click should walk");
  const far = (await at(() => window.__game.tiles()))[7];
  await page.mouse.click(far.x, far.y);
  check((await page.textContent("#status")).includes("far"), "desktop: far click should say so");
  check((await movesOf(page)) === 2, "desktop: far click should not count");
  await context.close();
}

async function phone(browser, deviceName, steps, shot) {
  const label = deviceName;
  const { context, page } = await open(browser, { ...devices[deviceName] }, label);
  const vp = page.viewportSize();
  check(vp.width > vp.height, `${label}: should be landscape`);
  check(!(await page.isVisible("#rotate")), `${label}: rotate prompt must be hidden in landscape`);
  check(await page.isVisible("#intro"), `${label}: intro card should show`);
  check(await page.evaluate(() => matchMedia("(pointer: coarse)").matches), `${label}: expected a coarse pointer`);
  check(await page.isVisible(".touch-only"), `${label}: touch wording should show`);
  await page.screenshot({ path: path.join(OUT, `m2-${shot}-intro.png`) });
  await page.tap("#intro-ok");
  check(!(await page.isVisible("#intro")), `${label}: intro should close on tap`);

  // controls are big enough and on screen
  for (const id of ["#mode", "#undo", "#restart", "#help-btn"]) {
    const b = await page.locator(id).boundingBox();
    check(b && b.height >= 44 && b.width >= 44, `${label}: ${id} is smaller than 44px`);
    check(b && b.x >= 0 && b.y >= 0 && b.x + b.width <= vp.width && b.y + b.height <= vp.height, `${label}: ${id} is off screen`);
  }
  // every tile is on screen and not under a HUD panel
  const panels = await page.evaluate(() => ["#top", "#controls"].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }));
  const tiles = await page.evaluate(() => window.__game.tiles());
  tiles.forEach((t, i) => {
    check(t.x > 30 && t.x < vp.width - 30 && t.y > 30 && t.y < vp.height - 30, `${label}: tile ${i} is off screen (${Math.round(t.x)},${Math.round(t.y)})`);
    for (const p of panels) check(!(t.x > p.l - 20 && t.x < p.r + 20 && t.y > p.t - 20 && t.y < p.b + 20), `${label}: tile ${i} is covered by a panel`);
  });
  // tile spacing gives a usable tap target (flat width of a hex in px)
  const gap = Math.abs(tiles[0].x - tiles[1].x) - 0; // tiles 0 and 1 are neighbours in a row
  check(gap >= 44, `${label}: tiles are only ${Math.round(gap)}px apart`);
  await page.screenshot({ path: path.join(OUT, `m2-${shot}-start.png`) });

  // play the whole level by tapping only
  const isWarmth = () => page.$eval("#mode", (b) => b.classList.contains("warmth"));
  for (let i = 0; i < steps.length; i++) {
    const [type, dir] = steps[i];
    const want = type === "move" ? false : true;
    if ((await isWarmth()) !== want) await page.tap("#mode");
    const p = await page.evaluate((d) => window.__game.neighbor(d), Number(dir));
    await page.touchscreen.tap(p.x, p.y);
    await page.waitForTimeout(60);
    check((await movesOf(page)) === i + 1, `${label}: tap ${i + 1} (${type}:${dir}) was not accepted`);
    if (problems.length > 20) break;
  }
  await page.waitForTimeout(600);
  check(await page.isVisible("#win"), `${label}: win panel should show after tapping the solution`);
  await page.screenshot({ path: path.join(OUT, `m2-${shot}-win.png`) });
  await page.tap("#win-undo");
  check((await movesOf(page)) === steps.length - 1, `${label}: undo button should work by tap`);
  await page.tap("#restart");
  check((await movesOf(page)) === 0, `${label}: restart button should work by tap`);
  await page.tap("#help-btn");
  check(await page.isVisible("#intro"), `${label}: help button should reopen the intro`);
  await context.close();
}

async function portrait(browser) {
  const { context, page } = await open(browser, { ...devices["iPhone 13"] }, "portrait");
  check(await page.isVisible("#rotate"), "portrait: rotate prompt should show");
  await page.screenshot({ path: path.join(OUT, "m2-phone-portrait.png") });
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
    await desktop(browser, steps);
    await phone(browser, "iPhone 13 landscape", steps, "phone");
    await phone(browser, "Pixel 7 landscape", steps, "pixel");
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
