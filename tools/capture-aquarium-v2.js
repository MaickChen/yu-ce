// 无头浏览器真机验收 v2：实测多运动模态渲染效果、FPS、单帧耗时与 2 张高清截图
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const { chromium } = require("/home/box/sdk/playwright/node_modules/playwright");

const rootDir = path.join(__dirname, "..");
const outDir = "/workspace/yuce-shots/aquarium-v2";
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
  await new Promise((r) => server.listen(18937, "127.0.0.1", r));
  const browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    args: ["--no-sandbox", "--disable-gpu-sandbox"],
  });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push("console.error: " + m.text()); });

    await page.goto("http://127.0.0.1:18937/aquarium.html", { waitUntil: "networkidle" });
    await page.waitForTimeout(1000);

    // 1. 截随机生态缸画面
    await page.screenshot({ path: path.join(outDir, "01-mixed-ecosystem.png") });

    // 实测 3.0 秒 rAF FPS 与单帧 JS 渲染耗时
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

    // 2. 放入 10 类典型不同运动模态代表物种同屏验收！
    await page.evaluate(() => {
      const aq = window.YuceAquarium;
      aq.engine.clear();
      const ids = [
        "dazhaxie",       // 中华绒螯蟹 (贴底横行)
        "tianluo",        // 中华圆田螺 (贴底慢爬)
        "qingxia",        // 青虾 (底爬·倒退弹射)
        "haiyueshuimu",   // 海月水母 (伞盖脉动)
        "hujing",         // 虎鲸 (水平尾叶上下打尾)
        "lvhaigui",       // 绿海龟 (刚壳四肢划水)
        "haima",          // 线纹海马 (直立背鳍微振)
        "huayuanman",     // 花园鳗 (半埋沙摇摆)
        "fancheyu",       // 翻车鱼 (刚体划鳍慢游)
        "gongzixiaochou", // 公子小丑鱼 (行波摆尾)
      ];
      for (const id of ids) aq.addSpeciesById(id);
      const pos = [
        [230, 635, 190], // 大闸蟹贴底
        [430, 640, 210], // 田螺贴底
        [610, 585, 175], // 青虾贴近底
        [220, 175, 160], // 海月水母上层
        [870, 195, 150], // 虎鲸上中层
        [520, 280, 185], // 绿海龟中层
        [150, 395, 220], // 海马中层
        [1060, 635, 200],// 花园鳗埋沙
        [980, 415, 170], // 翻车鱼中层
        [720, 330, 230], // 公子小丑鱼
      ];
      aq.engine.fish.forEach((f, i) => {
        f.x = pos[i][0]; f.y = pos[i][1]; f.z = pos[i][2];
      });
    });
    await page.waitForTimeout(900);

    // 点击中华绒螯蟹或海月水母弹出包含「运动方式」的信息浮卡
    const targetPt = await page.evaluate(() => {
      const hbs = window.YuceAquarium.getMetrics().hitBoxes;
      const hb = hbs.find((h) => h.fish.speciesId === "dazhaxie") || hbs[0];
      return hb ? { x: hb.x, y: hb.y, name: hb.fish.name, mode: hb.fish.locomotionLabel } : null;
    });
    if (targetPt) await page.mouse.click(targetPt.x, targetPt.y);
    await page.waitForTimeout(250);

    await page.screenshot({ path: path.join(outDir, "02-locomotion-showcase.png") });

    const cardInfo = await page.evaluate(() => ({
      open: document.getElementById("fishCard").classList.contains("open"),
      name: document.getElementById("cardName").textContent,
      meta: document.getElementById("cardMeta").textContent,
    }));

    console.log("PERF_V2:", JSON.stringify(perf));
    console.log("CARD_V2:", JSON.stringify(cardInfo));
    console.log("ERRORS:", errors.length, errors);
    if (errors.length > 0) process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
