// 严苛近景放大防碎裂验收 v3：专门测试旗鱼、虎鲸、海牛、海鳗、雀鳝、鲫鱼、鳜鱼在最大弯曲波峰 + 斜视角下的连续性
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const { chromium } = require("/home/box/sdk/playwright/node_modules/playwright");

const rootDir = path.join(__dirname, "..");
const outDir = "/workspace/yuce-shots/aquarium-v3";
fs.mkdirSync(outDir, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  const filePath = path.join(rootDir, urlPath === "/" ? "index.html" : urlPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
});

async function main() {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  const browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    args: ["--no-sandbox", "--disable-gpu-sandbox"],
  });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push("console.error: " + m.text()); });

    await page.goto("http://127.0.0.1:" + port + "/aquarium.html", { waitUntil: "networkidle" });
    await page.waitForTimeout(800);

    // 1. 先在正常 12 条随机生态缸下连续实测 3.0s 性能并拍全景图 02-full-tank-v3.png
    const perf = await page.evaluate(() => new Promise((resolve) => {
      const deltas = [];
      let prev = performance.now();
      const start = prev;
      let maxOverlap = 0;
      function tick(now) {
        const dt = now - prev;
        prev = now;
        if (dt > 0 && dt < 500) deltas.push(dt);
        const m = window.YuceAquarium.getMetrics();
        if (m.overlapPairs > maxOverlap) maxOverlap = m.overlapPairs;
        if (now - start >= 3000) {
          const avgDt = deltas.reduce((s, v) => s + v, 0) / deltas.length;
          resolve({
            frames: deltas.length,
            avgFps: +(1000 / avgDt).toFixed(1),
            avgRenderMs: m.avgRenderMs,
            maxOverlap,
          });
        } else {
          requestAnimationFrame(tick);
        }
      }
      requestAnimationFrame(tick);
    }));
    await page.screenshot({ path: path.join(outDir, "02-full-tank-v3.png") });

    // 2. 专门构造最容易碎裂的 7 种鱼（旗鱼、虎鲸、海牛、海鳗、雀鳝、鲫鱼、鳜鱼），强制最大波峰 + 斜向转向视角近景验收！
    await page.evaluate(() => {
      const aq = window.YuceAquarium;
      aq.engine.clear();
      // 暂停速度为极慢（便于在最大弯曲斜视角瞬间精准定格检查）
      aq.engine.setSpeedScale(0.01);
      const specs = [
        { id: "taipingyangqiyu", x: 300, y: 200, z: 330, yaw: 2.45, bend: 1.15, phase: 1.57, vphase: 1.57 },  // 旗鱼斜视角大幅弯曲
        { id: "hujing",          x: 680, y: 195, z: 330, yaw: 0.55, bend: 0.0,  phase: 1.57, vphase: 1.57 },  // 虎鲸斜视角上下打尾波峰
        { id: "hainiu",          x: 1030, y: 215, z: 330, yaw: 2.85, bend: 0.0,  phase: 1.57, vphase: 1.57 },  // 海牛侧面上下打尾波峰
        { id: "haiman",          x: 280, y: 455, z: 330, yaw: 0.35, bend: 1.15, phase: 1.57, vphase: 1.57 },  // 海鳗蛇形最大弯曲
        { id: "queshan",         x: 650, y: 425, z: 330, yaw: -0.78, bend: -1.15, phase: 1.57, vphase: 1.57 }, // 雀鳝斜视角大弯
        { id: "jiyu",            x: 920, y: 445, z: 330, yaw: 1.15, bend: 1.15, phase: 1.57, vphase: 1.57 },  // 鲫鱼近正面斜视角大弯
        { id: "guiyu",           x: 1110, y: 455, z: 330, yaw: -2.45, bend: -1.15, phase: 1.57, vphase: 1.57 }, // 鳜鱼斜视角大弯
      ];
      for (const s of specs) {
        const f = aq.addSpeciesById(s.id);
        if (!f) continue;
        f.x = s.x; f.y = s.y; f.z = s.z;
        f.yaw = s.yaw;
        f.turnBend = s.bend;
        f.wavePhase = s.phase;
        f.verticalWavePhase = s.vphase;
        f.waveAmp = f.profile.waveAmp * 1.45;
        f.verticalWaveAmp = f.profile.verticalWaveAmp * 1.3;
        f.profile.sizeScale = Math.min(2.15, f.profile.sizeScale * 1.35);
      }
    });
    await page.waitForTimeout(180);
    await page.screenshot({ path: path.join(outDir, "01-closeup-bend-test.png") });

    console.log("PERF_V3:", JSON.stringify(perf));
    console.log("ERRORS:", errors.length, errors);
    if (errors.length > 0) process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
