// Renders public/icons/icon.svg to the PNG sizes the web app manifest needs. Run: node scripts/make-icons.cjs
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const dir = path.join(__dirname, "..", "public", "icons");
const svg = fs.readFileSync(path.join(dir, "icon.svg"), "utf8");
(async () => {
  const b = await chromium.launch();
  const jobs = [["icon-192.png", 192, 1], ["icon-512.png", 512, 1], ["apple-touch-icon.png", 180, 1], ["maskable-512.png", 512, 0.78]];
  for (const [file, size, inner] of jobs) {
    const page = await b.newPage({ viewport: { width: size, height: size } });
    // maskable icons keep the art inside the safe zone (the middle 80%) on a full-bleed background
    const art = inner === 1
      ? svg
      : svg.replace("<rect width=\"512\" height=\"512\" fill=\"url(#bg)\"/>", `<rect width="512" height="512" fill="url(#bg)"/><g transform="translate(256 256) scale(${inner}) translate(-256 -256)">`).replace("</svg>", "</g></svg>");
    await page.setContent(`<body style="margin:0;background:#1f3347">${art.replace("<svg ", '<svg style="width:100%;height:100%;display:block" ')}</body>`);
    await page.screenshot({ path: path.join(dir, file) });
    await page.close();
  }
  await b.close();
})();
