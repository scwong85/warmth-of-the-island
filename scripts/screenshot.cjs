// Plays level 1 in a headless browser using the solver's solution, checks the UI,
// and saves screenshots to previews/. Usage: npm run screenshot
const { chromium } = require("playwright");
const { spawn, execSync } = require("node:child_process");
const path = require("node:path");

const PORT = 5199;
const OUT = path.join(__dirname, "..", "previews");
const LETTER = { 0: "d", 1: "e", 2: "q", 3: "a", 4: "z", 5: "c" };

function solution() {
  const out = execSync("npm run -s solve -- levels/level1.json", { cwd: path.join(__dirname, "..") }).toString();
  return out.trim().split("\n").pop().split(" ").map((s) => s.split(":"));
}

async function main() {
  const server = spawn(process.execPath, [path.join(__dirname, "..", "node_modules", "vite", "bin", "vite.js"), "--port", String(PORT), "--strictPort"], {
    cwd: path.join(__dirname, ".."),
    stdio: "pipe",
  });
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("vite did not start")), 30000);
    server.stdout.on("data", (d) => {
      if (String(d).includes("Local")) { clearTimeout(t); resolve(); }
    });
  });

  const browser = await chromium.launch({
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  const problems = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 700 }, deviceScaleFactor: 1 });
    page.on("console", (m) => { if (m.type() === "error") problems.push("console: " + m.text()); });
    page.on("pageerror", (e) => problems.push("pageerror: " + e.message));
    await page.goto(`http://localhost:${PORT}/`);
    await page.waitForTimeout(800);
    const moves = async () => Number(await page.textContent("#moves"));
    const check = (cond, msg) => { if (!cond) problems.push(msg); };

    await page.screenshot({ path: path.join(OUT, "m2-start.png") });
    check((await moves()) === 0, "moves should start at 0");

    const steps = solution();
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
    check((await moves()) === steps.length, `moves should be ${steps.length}, got ${await moves()}`);
    check(await page.isVisible("#win"), "win overlay should be visible");
    await page.screenshot({ path: path.join(OUT, "m2-win.png") });

    // undo from the win screen, then restart
    await page.keyboard.press("u");
    check((await moves()) === steps.length - 1, "undo should remove one move");
    check(!(await page.isVisible("#win")), "win overlay should hide after undo");
    await page.keyboard.press("r");
    check((await moves()) === 0, "restart should reset moves");

    // refused action shows a message and does not count
    await page.keyboard.press("d"); // east of start: legal (thin ice) - then walk into the void
    await page.keyboard.press("d");
    await page.keyboard.press("d");
    await page.keyboard.press("d");
    check((await page.textContent("#status")).includes("Can't"), "illegal move should show a message");

    // mouse (positions measured from the start screenshot at 1100x700)
    await page.keyboard.press("r");
    await page.mouse.click(481, 245, { button: "right" }); // strait tile NE of the player: take
    await page.waitForTimeout(100);
    check((await page.textContent("#stone-text")).includes("full"), "right-click should take warmth");
    check((await moves()) === 1, "right-click take should count one move");
    await page.mouse.click(550, 340); // thin-ice bay tile east of the player: move onto it
    await page.waitForTimeout(100);
    check((await moves()) === 2, "left-click should walk onto the neighbouring tile");
    await page.mouse.click(890, 240); // far shore: not adjacent
    await page.waitForTimeout(100);
    check((await page.textContent("#status")).includes("far"), "clicking a distant tile should say so");
    check((await moves()) === 2, "distant click should not count as a move");
  } finally {
    await browser.close();
    server.kill();
    server.stdout.destroy();
    server.stderr.destroy();
  }
  if (problems.length) {
    console.error("PROBLEMS:\n" + problems.join("\n"));
    process.exit(1);
  }
  console.log("ok: played the solution, win overlay, undo and restart verified. Screenshots in previews/");
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
