#!/usr/bin/env node
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("/home/box/sdk/playwright/node_modules/playwright");

const REPO = path.resolve(__dirname, "../..");
const OUT_DIR = "/workspace/yuce-shots/fins-500";
fs.mkdirSync(OUT_DIR, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
};

function startServer() {
  return new Promise((resolve) => {
    const s = http.createServer((req, res) => {
      const p = path.join(REPO, (req.url || "/").split("?")[0]);
      if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" });
      fs.createReadStream(p).pipe(res);
    });
    s.listen(0, "127.0.0.1", () => resolve({ server: s, port: s.address().port }));
  });
}

async function main() {
  const { server, port } = await startServer();
  const browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-gpu-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"],
  });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto("http://127.0.0.1:" + port + "/aquarium.html?showcase=fins", { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    await page.click("#btnToggleCtrl").catch(() => {});

    // Arrange 6 fish in a clean grid showing 0°, 45°, 90° (head-on!), 180°, 270° (tail-on!) for tuna, crucian, seahorse
    await page.evaluate(() => {
      const qa = window.YuceAquarium;
      const eng = qa.engine;
      // Pause engine movement by setting speedScale=0 after placing our 8-angle showcase!
      eng.clear();
      const specs = [
        // Row 1: Tuna at 0°, 45°, 90° (head-on), 270° (tail-on!)
        { id: "lanqijinqiang", x: 200, y: 200, yaw: 0, boost: 1.25 },
        { id: "lanqijinqiang", x: 500, y: 200, yaw: Math.PI * 0.25, boost: 1.25 },
        { id: "lanqijinqiang", x: 800, y: 200, yaw: Math.PI * 0.5, boost: 1.25 },
        { id: "lanqijinqiang", x: 1080, y: 200, yaw: -Math.PI * 0.5, boost: 1.25 },
        // Row 2: Crucian at 0°, 90°, 270° + Seahorse at 20°, 90°, 270°
        { id: "jiyu", x: 180, y: 460, yaw: 0.15, boost: 1.45 },
        { id: "jiyu", x: 430, y: 460, yaw: Math.PI * 0.5, boost: 1.45 },
        { id: "jiyu", x: 660, y: 460, yaw: -Math.PI * 0.5, boost: 1.45 },
        { id: "haima", x: 860, y: 460, yaw: 0.15, boost: 1.7 },
        { id: "haima", x: 1010, y: 460, yaw: Math.PI * 0.5, boost: 1.7 },
        { id: "haima", x: 1150, y: 460, yaw: -Math.PI * 0.5, boost: 1.7 },
      ];
      const byId = {};
      for (const s of [...(window.YUCE_SPECIES || []), ...(window.YUCE_SPECIES_EXTRA || [])]) byId[s.id] = s;
      for (const cfg of specs) {
        const sp = byId[cfg.id], st = window.YUCE_STACK_BY_ID[cfg.id];
        const f = eng.addFish(sp, st);
        f.x = cfg.x; f.y = cfg.y; f.z = eng.depth * 0.72;
        f.yaw = cfg.yaw; f.pitch = 0; f.yawVel = 0; f.speed = 0; f.vx = 0; f.vy = 0; f.vz = 0;
        f.pectoralLeftFlare = 1.05; f.pectoralRightFlare = 1.05;
        f.pectoralLeftAngle = 0.22; f.pectoralRightAngle = -0.10;
        f.profile = Object.assign({}, f.profile, { sizeScale: f.profile.sizeScale * cfg.boost });
      }
      // Freeze positions during next frame so exact angles are captured
      const origStep = eng.step.bind(eng);
      eng.step = () => eng.getSnapshot();
    });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, "angle-360-fix.png") });
    console.log("Saved angle-360-fix.png");
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
