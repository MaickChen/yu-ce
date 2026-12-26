// 无头浏览器真机验收：实测 FPS、单帧渲染耗时、防穿模与 3 张高清截图
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const { chromium } = require("/home/box/sdk/playwright/node_modules/playwright");

const rootDir = path.join(__dirname, "..");
const outDir = "/workspace/yuce-shots/aquarium";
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
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404); res.end("Not found"); return;
  }
  res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
});

async function main() {
  await new Promise((r) => server.listen(18936, "127.0.0.1", r));
  const browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    args: ["--no-sandbox", "--disable-gpu-sandbox"],
  });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push("console.error: " + m.text()); });

    await page.goto("http://127.0.0.1:18936/aquarium.html", { waitUntil: "networkidle" });
    await page.waitForTimeout(800);

    // 1. 截第一帧
    await page.screenshot({ path: path.join(outDir, "01-aquarium-frame1.png") });
    const snap1 = await page.evaluate(() => {
      const m = window.YuceAquarium.getMetrics();
      const fish = window.YuceAquarium.engine.getSnapshot().map((f) => ({
        id: f.id, name: f.name, x: +f.x.toFixed(1), y: +f.y.toFixed(1), yaw: +f.yaw.toFixed(2), state: f.state, layer: f.waterLayer, scale: f.sizeScale
      }));
      return { m, fish };
    });

    // 2. 连续实测 3.2 秒真实 rAF 帧率与单帧渲染耗时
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
        if (now - start >= 3200) {
          const totalMs = now - start;
          const sorted = deltas.slice().sort((a, b) => a - b);
          const avgDt = deltas.reduce((s, v) => s + v, 0) / deltas.length;
          const p95 = sorted[Math.floor(sorted.length * 0.95)] || avgDt;
          resolve({
            frames: deltas.length,
            totalMs: +totalMs.toFixed(1),
            avgFps: +(1000 / avgDt).toFixed(1),
            avgFrameMs: +avgDt.toFixed(2),
            p95FrameMs: +p95.toFixed(2),
            avgRenderMs: m.avgRenderMs,
            hudFps: m.fps,
            maxOverlap,
          });
        } else {
          requestAnimationFrame(tick);
        }
      }
      requestAnimationFrame(tick);
    }));

    // 截第二帧（已连续运行 ~3.2s，观察平滑游动、转向、气泡与水草动态）
    await page.screenshot({ path: path.join(outDir, "02-aquarium-frame2.png") });

    // 3. 展示高身/立姿/标志物种：清空后加入 海马、翻车鱼、蓝吊×2(看聚群)、公子小丑鱼、皇帝神仙鱼、比目鱼、鲫鱼
    await page.evaluate(() => {
      const aq = window.YuceAquarium;
      aq.engine.clear();
      const ids = ["haima", "fancheyu", "landiao", "landiao", "gongzixiaochou", "huangdishenxian", "bimu", "jiyu", "dazhaxie", "lanjing"];
      for (const id of ids) aq.addSpeciesById(id);
      // 给各鱼留出清晰展示间距，避免刚出生重叠
      const xs = [260, 520, 740, 860, 400, 990, 320, 640, 920, 640];
      const ys = [300, 340, 210, 240, 195, 430, 575, 455, 600, 185];
      aq.engine.fish.forEach((f, i) => {
        f.x = xs[i] || f.x;
        f.y = ys[i] || f.y;
        f.z = 120 + (i % 5) * 45;
      });
    });
    await page.waitForTimeout(1200);

    // 真实点击翻车鱼（按当前命中盒坐标点击）
    const targetPt = await page.evaluate(() => {
      const hbs = window.YuceAquarium.getMetrics().hitBoxes;
      const hb = hbs.find((h) => h.fish.speciesId === "fancheyu") || hbs[0];
      return hb ? { x: hb.x, y: hb.y, name: hb.fish.name } : null;
    });
    if (targetPt) {
      await page.mouse.click(targetPt.x, targetPt.y);
    }
    await page.waitForTimeout(250);

    // 打开指定鱼种搜索框输入 "海马" 展示搜索下拉
    await page.click("#speciesSearch");
    await page.fill("#speciesSearch", "海马");
    await page.waitForTimeout(200);

    await page.screenshot({ path: path.join(outDir, "03-aquarium-clicked-fish.png") });

    const cardVisible = await page.evaluate(() => ({
      open: document.getElementById("fishCard").classList.contains("open"),
      name: document.getElementById("cardName").textContent,
      tags: document.getElementById("cardTags").textContent,
      dropdownItems: document.querySelectorAll("#searchDropdown .search-item").length,
    }));

    console.log("PERF:", JSON.stringify(perf));
    console.log("SNAP1_COUNT:", snap1.fish.length, "SAMPLE:", JSON.stringify(snap1.fish.slice(0, 5)));
    console.log("CLICKED_CARD:", JSON.stringify(cardVisible));
    console.log("ERRORS:", errors.length, errors);
    if (errors.length > 0) process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
