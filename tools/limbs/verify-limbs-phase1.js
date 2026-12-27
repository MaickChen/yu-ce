#!/usr/bin/env node
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("/home/box/sdk/playwright/node_modules/playwright");

const REPO = path.resolve(__dirname, "../..");
const OUT_DIR = "/workspace/yuce-shots/limbs-phase1";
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

    // 1) Live WebGL ?showcase=limbs overview
    await page.goto(baseUrl + "/aquarium.html?showcase=limbs", { waitUntil: "networkidle" });
    await page.waitForTimeout(1600);
    await page.click("#btnToggleCtrl").catch(() => {});
    await page.waitForTimeout(250);

    const metrics = await page.evaluate(() => new Promise((resolve) => {
      let n = 0, last = null;
      function tick() {
        const qa = window.YuceAquarium;
        if (qa && qa.glStats && qa.engine) {
          last = {
            renderer: qa.renderer,
            fishCount: qa.engine.fish.length,
            drawCalls: qa.glStats.drawCalls,
            quads: qa.glStats.quads,
          };
        }
        if (++n < 20) requestAnimationFrame(tick);
        else resolve(last);
      }
      requestAnimationFrame(tick);
    }));
    console.log("WebGL Limbs Showcase Metrics:", JSON.stringify(metrics));
    await page.screenshot({ path: path.join(OUT_DIR, "limbs-showcase-overview.png") });
    console.log("Saved limbs-showcase-overview.png");

    // 2) Multi-frame 2-phase motion comparison grid (5 columns x 2 rows: Phase A top, Phase B bottom!)
    await page.evaluate(() => {
      const qa = window.YuceAquarium;
      const eng = qa.engine;
      eng.clear();
      const byId = {};
      for (const s of [...(window.YUCE_SPECIES || []), ...(window.YUCE_SPECIES_EXTRA || [])]) byId[s.id] = s;

      const cols = [
        {
          id: "dazhaxie", x: 145, yaw: 1.57, boost: 1.45,
          a: { limbPhase: 1.2 },
          b: { limbPhase: 1.2 + Math.PI },
        },
        {
          id: "qingwa", x: 390, yaw: 0.25, boost: 1.50,
          a: { frogKickTuck: 0.96, frogKickExtend: 0.0, limbPhase: 0.8 },
          b: { frogKickTuck: 0.0, frogKickExtend: 0.96, limbPhase: 2.6 },
        },
        {
          id: "zhenshao", x: 640, yaw: 0.22, boost: 1.38,
          a: { limbJet: 0.02, limbPhase: 0.5 },
          b: { limbJet: 0.95, limbPhase: 2.4 },
        },
        {
          id: "youyu", x: 895, yaw: 0.18, boost: 1.42,
          a: { limbJet: 0.04, limbPhase: 0.4 },
          b: { limbJet: 0.95, limbPhase: 2.2 },
        },
        {
          id: "duixia", x: 1135, yaw: 0.22, boost: 1.45,
          a: { limbJet: 0.0, limbPhase: 0.6, turnBend: -0.6 },
          b: { limbJet: 0.95, limbPhase: 3.1, turnBend: 0.7 },
        },
      ];

      for (const c of cols) {
        const sp = byId[c.id], st = window.YUCE_STACK_BY_ID[c.id];
        for (const [rowIdx, pose] of [[0, c.a], [1, c.b]]) {
          const f = eng.addFish(sp, st);
          f.x = c.x;
          f.y = rowIdx === 0 ? 225 : 490;
          f.z = eng.depth * 0.75;
          f.yaw = c.yaw; f.pitch = 0; f.yawVel = 0; f.speed = 0; f.vx = 0; f.vy = 0; f.vz = 0;
          f.waveAmp = 0; f.turnBend = pose.turnBend || 0;
          f.limbPhase = pose.limbPhase || 0;
          f.limbJet = pose.limbJet || 0;
          f.frogKickTuck = pose.frogKickTuck || 0;
          f.frogKickExtend = pose.frogKickExtend || 0;
          f.profile = Object.assign({}, f.profile, { sizeScale: f.profile.sizeScale * c.boost, isBottomLocked: false });
        }
      }
      eng.step = () => eng.getSnapshot();
    });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, "limbs-motion-strip.png") });
    console.log("Saved limbs-motion-strip.png");

    // 3) Canvas 2D fallback test (?showcase=limbs&renderer=2d)
    await page.goto(baseUrl + "/aquarium.html?showcase=limbs&renderer=2d", { waitUntil: "networkidle" });
    await page.waitForTimeout(700);
    const r2d = await page.evaluate(() => ({
      renderer: window.YuceAquarium && window.YuceAquarium.renderer,
      fishCount: window.YuceAquarium && window.YuceAquarium.engine ? window.YuceAquarium.engine.fish.length : 0,
    }));
    console.log("Canvas 2D Fallback:", JSON.stringify(r2d));

    console.log("Total errors:", errors.length);
    if (errors.length) console.log("Errors:", errors);
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
