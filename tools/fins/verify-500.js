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
  const baseUrl = "http://127.0.0.1:" + port;
  const browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-gpu-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"],
  });

  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));

    // 1) Default random aquarium 12-species spot-check (WebGL)
    await page.goto(baseUrl + "/aquarium.html", { waitUntil: "networkidle" });
    await page.waitForTimeout(1800);
    await page.click("#btnToggleCtrl").catch(() => {});
    await page.waitForTimeout(300);

    const spotMetrics = await page.evaluate(() => new Promise((resolve) => {
      const samples = [];
      let n = 0;
      function tick() {
        const qa = window.YuceAquarium;
        if (qa && qa.glStats && qa.engine) {
          samples.push({
            renderer: qa.renderer,
            fishCount: qa.engine.fish.length,
            drawCalls: qa.glStats.drawCalls,
            quads: qa.glStats.quads,
          });
        }
        n++;
        if (n < 25) requestAnimationFrame(tick);
        else {
          const eng = window.YuceAquarium.engine;
          const species = eng.fish.map((f) => ({
            id: f.speciesId,
            name: f.name,
            finMode: f.finMode,
            state: f.state,
            hasFins: !!(window.YUCE_STACK_BY_ID[f.speciesId] && window.YUCE_STACK_BY_ID[f.speciesId].fins),
          }));
          resolve({ last: samples[samples.length - 1], species });
        }
      }
      requestAnimationFrame(tick);
    }));
    console.log("Random Aquarium Spot-Check:", JSON.stringify(spotMetrics.last));
    console.log("Spawned 12 random species:");
    for (const s of spotMetrics.species) console.log("  -", s.id, s.name, "| finMode:", s.finMode, "| state:", s.state);

    await page.screenshot({ path: path.join(OUT_DIR, "aquarium-spotcheck-10.png") });
    console.log("Saved aquarium-spotcheck-10.png");

    // 2) Special Species Showcase Grid (WebGL): Orca, Ray, Flatfish, Lionfish, Sunfish, Seahorse, Shark, Sailfish
    await page.evaluate(() => {
      const qa = window.YuceAquarium;
      const eng = qa.engine;
      eng.clear();
      const byId = {};
      for (const s of [...(window.YUCE_SPECIES || []), ...(window.YUCE_SPECIES_EXTRA || [])]) byId[s.id] = s;
      const specials = [
        { id: "hujing", x: 210, y: 210, yaw: 0.28, boost: 1.05 },
        { id: "kongyao", x: 520, y: 210, yaw: 0.35, boost: 1.25 },
        { id: "bimu", x: 820, y: 210, yaw: 0.25, boost: 1.35 },
        { id: "shiziyu", x: 1100, y: 210, yaw: 0.32, boost: 1.55 },
        { id: "fancheyu", x: 210, y: 470, yaw: 0.22, boost: 1.10 },
        { id: "haima", x: 500, y: 470, yaw: 0.20, boost: 1.75 },
        { id: "zhousaisha", x: 780, y: 470, yaw: 0.25, boost: 1.15 },
        { id: "taipingyangqiyu", x: 1080, y: 470, yaw: 0.22, boost: 1.05 },
      ];
      for (const cfg of specials) {
        const sp = byId[cfg.id], st = window.YUCE_STACK_BY_ID[cfg.id];
        if (!sp || !st) continue;
        const f = eng.addFish(sp, st);
        f.x = cfg.x; f.y = cfg.y; f.z = eng.depth * 0.72;
        f.yaw = cfg.yaw; f.pitch = 0; f.yawVel = 0; f.speed = 0; f.vx = 0; f.vy = 0; f.vz = 0;
        f.pectoralLeftFlare = 1.08; f.pectoralRightFlare = 1.08;
        f.pectoralLeftAngle = 0.25; f.pectoralRightAngle = -0.10;
        f.profile = Object.assign({}, f.profile, { sizeScale: f.profile.sizeScale * cfg.boost });
      }
      eng.step = () => eng.getSnapshot();
    });
    await page.waitForTimeout(300);
    const spStats = await page.evaluate(() => ({
      drawCalls: window.YuceAquarium.glStats.drawCalls,
      fishCount: window.YuceAquarium.engine.fish.length,
    }));
    console.log("Special Grid WebGL stats:", JSON.stringify(spStats));
    await page.screenshot({ path: path.join(OUT_DIR, "special-species-grid.png") });
    console.log("Saved special-species-grid.png");

    console.log("Total errors:", errors.length);
    if (errors.length) console.log("Errors:", errors);
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
