// 3× 近景放大验收 v4：专门针对三点白尾鳍、鲤鱼/鲫鱼背鳍尾鳍、旗鱼、虎鲸、神仙鱼、小丑鱼核查零百叶窗横线、零裂缝！
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const { chromium } = require("/home/box/sdk/playwright/node_modules/playwright");

const rootDir = path.join(__dirname, "..");
const outDir = "/workspace/yuce-shots/aquarium-v4";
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

    // 1. 正常 12 条随机生态缸连续实测 3.0s 性能并拍全景图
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
    await page.screenshot({ path: path.join(outDir, "02-full-tank-v4.png") });

    // 2. 专门放大展示用户反馈的三点白、鲤鱼、鲫鱼、旗鱼、虎鲸、皇帝神仙鱼、公子小丑鱼，肉眼逐像素核查薄鳍完整性！
    await page.evaluate(() => {
      const aq = window.YuceAquarium;
      aq.engine.clear();
      aq.engine.setSpeedScale(0.01);
      const specs = [
        { id: "sandianbai",       x: 240, y: 210, z: 340, yaw: 0.25,  scaleMult: 2.2 }, // 三点白（用户图1）
        { id: "liyu",             x: 640, y: 210, z: 340, yaw: 2.85,  scaleMult: 1.9 }, // 鲤鱼（用户图2）
        { id: "taipingyangqiyu",  x: 1030, y: 210, z: 340, yaw: 2.55, scaleMult: 1.5 }, // 旗鱼
        { id: "huangdishenxian",  x: 250, y: 470, z: 340, yaw: 0.35,  scaleMult: 1.8 }, // 皇帝神仙鱼
        { id: "jiyu",             x: 600, y: 475, z: 340, yaw: -0.4,  scaleMult: 2.0 }, // 鲫鱼
        { id: "hujing",           x: 960, y: 465, z: 340, yaw: 0.45,  scaleMult: 1.35 },// 虎鲸
        { id: "gongzixiaochou",   x: 425, y: 340, z: 340, yaw: 0.15,  scaleMult: 2.1 }, // 公子小丑鱼
      ];
      for (const s of specs) {
        const f = aq.addSpeciesById(s.id);
        if (!f) continue;
        f.x = s.x; f.y = s.y; f.z = s.z;
        f.yaw = s.yaw;
        f.wavePhase = 1.57;
        f.turnBend = 0.65;
        f.profile.sizeScale = Math.min(2.6, f.profile.sizeScale * s.scaleMult);
      }
    });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(outDir, "01-closeup-solid-fins.png") });

    console.log("PERF_V4:", JSON.stringify(perf));
    console.log("ERRORS:", errors.length, errors);
    if (errors.length > 0) process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
