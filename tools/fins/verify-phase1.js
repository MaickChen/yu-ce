#!/usr/bin/env node
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("/home/box/sdk/playwright/node_modules/playwright");

const REPO = path.resolve(__dirname, "../..");
const OUT_DIR = "/workspace/yuce-shots/fins-phase1";
fs.mkdirSync(OUT_DIR, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".json": "application/json",
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || "/").split("?")[0];
      const filePath = path.join(REPO, urlPath === "/" ? "index.html" : urlPath);
      if (!filePath.startsWith(REPO) || !fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      resolve({ server, port: server.address().port });
    });
  });
}

async function main() {
  const { server, port } = await startServer();
  const baseUrl = "http://127.0.0.1:" + port;
  const browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-gpu-sandbox",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-webgl",
      "--ignore-gpu-blocklist",
    ],
  });

  const errors = [];
  try {
    // 1) WebGL showcase test
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));

    await page.goto(baseUrl + "/aquarium.html?showcase=fins", { waitUntil: "networkidle" });
    await page.waitForTimeout(1600);

    // Measure WebGL stats over 40 frames
    const metrics = await page.evaluate(() => new Promise((resolve) => {
      const samples = [];
      let n = 0;
      function tick() {
        const qa = window.YuceAquarium;
        if (qa && qa.glStats) {
          samples.push({
            renderer: qa.renderer,
            drawCalls: qa.glStats.drawCalls,
            quads: qa.glStats.quads,
            fishCount: qa.engine ? qa.engine.fish.length : 0,
          });
        }
        n++;
        if (n < 30) requestAnimationFrame(tick);
        else resolve(samples);
      }
      requestAnimationFrame(tick);
    }));
    const lastM = metrics[metrics.length - 1] || {};
    console.log("WebGL Showcase Metrics:", JSON.stringify(lastM));

    // Collapse controls so overview is super clean
    await page.click("#btnToggleCtrl").catch(() => {});
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, "showcase-overview.png") });
    console.log("Saved showcase-overview.png");

    // Capture zoomed-in close-ups of each species by positioning a clean fish in the center of the tank at flattering angles!
    const closeups = [
      { id: "lanqijinqiang", file: "tuna-closeup.png", label: "大西洋蓝鳍金枪鱼", yaw: 0.28, yawVel: 0.9, state: "TURN", sizeBoost: 1.55 },
      { id: "jiyu", file: "crucian-closeup.png", label: "鲫鱼", yaw: 0.34, yawVel: -0.7, state: "HOVER", sizeBoost: 1.75 },
      { id: "haima", file: "seahorse-closeup.png", label: "线纹海马", yaw: 0.22, yawVel: 0, state: "CRUISE", sizeBoost: 2.15 },
    ];

    for (const c of closeups) {
      // Position one instance cleanly near center-mid at a 3/4 angle so ALL fins (both pectorals, dorsal, caudal, anal/pelvic) are crisp and unobstructed
      const box = await page.evaluate((cfg) => {
        const qa = window.YuceAquarium;
        const eng = qa.engine;
        const W = eng.width, H = eng.height;
        // Move other fish out of the center box
        let target = null;
        for (const f of eng.fish) {
          if (f.speciesId === cfg.id && !target) {
            target = f;
          } else {
            f.x = 60;
            f.y = 60;
            f.z = 20;
          }
        }
        if (!target) return null;
        target.x = W * 0.5;
        target.y = H * 0.52;
        target.z = eng.depth * 0.72;
        target.yaw = cfg.yaw;
        target.yawVel = cfg.yawVel;
        target.pitch = 0;
        target.state = cfg.state;
        target.stateTimer = 5;
        target.pectoralLeftFlare = 1.15;
        target.pectoralRightFlare = 1.15;
        target.pectoralLeftAngle = 0.35;
        target.pectoralRightAngle = -0.18;
        target.dorsalFlutterAmp = 1.0;
        target.profile = Object.assign({}, target.profile, { sizeScale: target.profile.sizeScale * cfg.sizeBoost });
        return { cx: target.x, cy: target.y };
      }, c);
      await page.waitForTimeout(180);
      if (box) {
        const cw = 460, ch = 320;
        await page.screenshot({
          path: path.join(OUT_DIR, c.file),
          clip: {
            x: Math.max(0, Math.round(box.cx - cw / 2)),
            y: Math.max(0, Math.round(box.cy - ch / 2)),
            width: cw,
            height: ch,
          },
        });
        console.log("Saved", c.file);
      }
    }

    // 2) Canvas 2D fallback test (?showcase=fins&renderer=2d)
    await page.goto(baseUrl + "/aquarium.html?showcase=fins&renderer=2d", { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    const r2d = await page.evaluate(() => ({
      renderer: window.YuceAquarium && window.YuceAquarium.renderer,
      fishCount: window.YuceAquarium && window.YuceAquarium.engine ? window.YuceAquarium.engine.fish.length : 0,
    }));
    console.log("Canvas 2D Fallback:", JSON.stringify(r2d));

    // 3) 3D stack-preview multi-angle collage of all 3 showcase species (using sprite-stack.js)
    const p2 = await ctx.newPage();
    p2.on("pageerror", (e) => errors.push("preview pageerror: " + e.message));
    await p2.goto(baseUrl + "/stack-preview.html", { waitUntil: "networkidle" });
    await p2.evaluate(() => {
      document.body.innerHTML = "";
      document.body.style.background = "#0d2538";
      document.body.style.margin = "0";
      document.body.style.padding = "20px";
      document.body.style.fontFamily = "system-ui, sans-serif";
      document.body.style.color = "#e8f6ff";
      const grid = document.createElement("div");
      grid.style.display = "grid";
      grid.style.gridTemplateColumns = "repeat(3, 1fr)";
      grid.style.gap = "16px";
      const ids = ["lanqijinqiang", "jiyu", "haima"];
      const angles = [20, 60, 145];
      for (const id of ids) {
        const st = window.YUCE_STACK_BY_ID[id];
        for (const yaw of angles) {
          const card = document.createElement("div");
          card.style.background = "rgba(255,255,255,0.06)";
          card.style.borderRadius = "12px";
          card.style.padding = "12px";
          card.style.textAlign = "center";
          const title = document.createElement("div");
          title.textContent = st.name + " · yaw " + yaw + "°";
          title.style.fontSize = "14px";
          title.style.marginBottom = "8px";
          const c = document.createElement("canvas");
          window.YuceStack.drawFramed(c, st, { yaw, pitch: 26, scale: 3 });
          c.style.maxWidth = "100%";
          c.style.height = "auto";
          c.style.imageRendering = "pixelated";
          card.appendChild(title);
          card.appendChild(c);
          grid.appendChild(card);
        }
      }
      document.body.appendChild(grid);
    });
    await p2.waitForTimeout(300);
    await p2.screenshot({ path: path.join(OUT_DIR, "stack-preview-samples.png"), fullPage: true });
    console.log("Saved stack-preview-samples.png");

    console.log("Total errors:", errors.length);
    if (errors.length) console.log("Errors:", errors);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
