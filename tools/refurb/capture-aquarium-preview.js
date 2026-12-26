// 升级描边光影后的浴缸预览验收图 + 单帧渲染耗时实测
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const { chromium } = require("/home/box/sdk/playwright/node_modules/playwright");

const rootDir = path.join(__dirname, "..", "..");
const outPath = "/workspace/yuce-shots/refurb-before/aquarium-outlined-preview.png";
fs.mkdirSync(path.dirname(outPath), { recursive: true });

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
  const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const errs = [];
    page.on("pageerror", (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${port}/aquarium.html`, { waitUntil: "networkidle" });

    // 放入一组代表性的多形态物种（含高身珊瑚鱼、常规鱼、鲸豚、海马、水母、螃蟹、虾、螺）便于全面检视描边与光影
    await page.evaluate(() => {
      const aq = window.YuceAquarium;
      aq.engine.fish.length = 0;
      const ids = [
        "gongzixiaochou", "landiao", "huangdishenxian", "liyu", "jiyu",
        "guiyu", "hujing", "lvhaigui", "haima", "haiyueshuimu",
        "dazhaxie", "qingxia"
      ];
      for (const id of ids) aq.addSpeciesById(id);
    });

    // 跑 2.2 秒让游动与帧率统计稳定
    await page.waitForTimeout(2200);
    const metrics = await page.evaluate(() => window.YuceAquarium.getMetrics());
    await page.screenshot({ path: outPath });
    console.log("Captured:", outPath);
    console.log("Metrics:", JSON.stringify({
      avgRenderMs: metrics.avgRenderMs,
      fps: metrics.fps,
      fishCount: metrics.fishCount,
      overlapPairs: metrics.overlapPairs,
      pageErrors: errs.length,
    }));
    if (errs.length) throw new Error("Page errors: " + errs.join("; "));
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
