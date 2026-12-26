// 严格等比（object-fit: contain）截取 5 张校对验收图到 /workspace/yuce-shots/stack-500-fixed/
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const { chromium } = require("/home/box/sdk/playwright/node_modules/playwright");

const rootDir = path.join(__dirname, "..");
const outDir = "/workspace/yuce-shots/stack-500-fixed";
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
  await new Promise((r) => server.listen(18934, "127.0.0.1", r));
  const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  try {
    async function sheet(idsOrGroup, cols, title, outName) {
      const page = await browser.newPage({ viewport: { width: 1320, height: 1000 } });
      await page.goto("http://127.0.0.1:18934/stack-preview.html", { waitUntil: "networkidle" });
      await page.evaluate(({ idsOrGroup, cols, title }) => {
        const Stack = window.YuceStack;
        const all = window.YUCE_STACKS || [];
        const stacks = Array.isArray(idsOrGroup)
          ? idsOrGroup.map(id => window.YUCE_STACK_BY_ID[id]).filter(Boolean)
          : all.filter(s => s.group === idsOrGroup);
        const TOP = new Set([
          "bimu","yaping","gaoyandie","duobaoyu","banhuasheta","ankang","taipingyangdabimu","ouzhoubimu","daxiyangbimu","ouzhoudie","kongyao","chihong","baowenyao",
          "huaxixie","hebang","beijiaobang","hexian","gaojiaoxie","xuerenxie",
          "zhonghuabie","caogui","baxigui","lvhaigui","daimao","lengpigui","honghaigui",
          "niuwa","qingwa","chanchu","dawangjuzuchong"
        ]);
        document.body.innerHTML = "";
        document.body.style.cssText = "margin:0;padding:18px;background:#f4efe6;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;color:#222;";
        const h1 = document.createElement("h1");
        h1.textContent = title + "（" + stacks.length + " 种 · 严格等比 object-fit:contain）";
        h1.style.cssText = "margin:0 0 12px;font-size:20px;";
        document.body.appendChild(h1);
        const grid = document.createElement("div");
        grid.style.cssText = "display:grid;grid-template-columns:repeat(" + cols + ",1fr);gap:10px;";
        document.body.appendChild(grid);
        for (const st of stacks) {
          const card = document.createElement("div");
          card.style.cssText = "background:#fffdf8;border:1px solid #dfd7c8;border-radius:10px;padding:8px 6px;text-align:center;";
          const cv = document.createElement("canvas");
          // CRITICAL: object-fit: contain preserves true 1:1 pixel aspect ratio without EVER stretching!
          cv.style.cssText = "width:100%;height:118px;object-fit:contain;image-rendering:pixelated;display:block;margin:0 auto;";
          Stack.draw(cv, st, { yaw: 20, pitch: TOP.has(st.id) ? 44 : 24, scale: 3 });
          card.appendChild(cv);
          const nm = document.createElement("div");
          nm.textContent = st.name;
          nm.style.cssText = "font-size:13px;font-weight:700;margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
          card.appendChild(nm);
          const mt = document.createElement("div");
          mt.textContent = (st.conservation ? "科普保护 · " : st.group + " · ") + st.layers + "层";
          mt.style.cssText = "font-size:11px;color:" + (st.conservation ? "#165e4c" : "#746c5c") + ";";
          card.appendChild(mt);
          grid.appendChild(card);
        }
      }, { idsOrGroup, cols, title });
      await page.screenshot({ path: path.join(outDir, outName), fullPage: true });
      await page.close();
      console.log("Captured", outName);
    }

    await sheet("珊瑚礁", 8, "鱼册 · 珊瑚礁与热带明星鱼（校对修复版）", "01-reef-40-fixed.png");
    await sheet("深海奇观", 6, "鱼册 · 深海与奇特海洋生物（校对修复版）", "02-deepsea-30-fixed.png");
    await sheet([
      "jinchang","tuantoufang","sanjiaofang","bianyu","jiyu","shiban","luofei","taiyangyu",
      "zhendiao","heidiao","huangqidiao","lvqimamiantun","hetun","pangpi","douyu","guiyu",
      "bimu","kongyao","chihong","daiyu"
    ], 5, "鱼册 · 原300种高身/圆盘/特型鱼体态全检", "03-tall-fish-audit.png");
    await sheet([
      "lanjing","zuotoujing","moxiangjing","hujing","baijing","dujiaojing",
      "kuanwenhaitun","zhonghuabaihaisun","haixiang","shuqinghaibao","jiazhouhaishi","haita",
      "lvhaigui","daimao","lengpigui","honghaigui","hailiexi","lanhuanhaishe",
      "zhonghuabie","caogui","baxigui","niuwa","qingwa","chanchu",
      "qingxia","luoshizhaoxia","aoxiadanshui","huaxixie","tianluo","hebang"
    ], 6, "鱼册 · 海兽海龟 + 淡水非鱼类代表（校对修复版）", "04-mammals-freshwater-fixed.png");

    // 5) Mobile 390x844 main site book showing lit coral reef tall fish (zero CSS stretch!)
    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const mErrs = [];
    mobile.on("pageerror", (e) => mErrs.push(e.message));
    await mobile.goto("http://127.0.0.1:18934/", { waitUntil: "networkidle" });
    await mobile.evaluate(() => {
      const now = Date.now();
      const ids = ["gongzixiaochou","landiao","huangdishenxian","renzidie","guandaoyu","shiziyu","haima","huangxiangtun","yuanyanyu","fancheyu","hujing","lvhaigui"];
      localStorage.setItem("yuce.v1", JSON.stringify({
        catches: ids.map((id, i) => ({ id: "f" + i, speciesId: id, lenCm: 20, jin: 1, at: now - i * 1000, sample: true }))
      }));
    });
    await mobile.reload({ waitUntil: "networkidle" });
    await mobile.click('#tabs button[data-tab="book"]');
    await mobile.waitForTimeout(200);
    await mobile.click('#groupFilters button[data-group="珊瑚礁"]');
    await mobile.waitForTimeout(300);
    await mobile.screenshot({ path: path.join(outDir, "05-mobile-book-fixed.png") });
    console.log("Captured 05-mobile-book-fixed.png, mobile errs:", mErrs.length);
    await mobile.close();
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
