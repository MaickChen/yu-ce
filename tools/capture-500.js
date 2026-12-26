// 截取 500 种版本 5 张验收图到 /workspace/yuce-shots/stack-500/
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const { chromium } = require("/home/box/sdk/playwright/node_modules/playwright");

const rootDir = path.join(__dirname, "..");
const outDir = "/workspace/yuce-shots/stack-500";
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
  await new Promise((r) => server.listen(18933, "127.0.0.1", r));
  const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  try {
    async function sheet(idsOrGroup, cols, title, outName) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
      await page.goto("http://127.0.0.1:18933/stack-preview.html", { waitUntil: "networkidle" });
      await page.evaluate(({ idsOrGroup, cols, title }) => {
        const Stack = window.YuceStack;
        const all = window.YUCE_STACKS || [];
        const stacks = Array.isArray(idsOrGroup)
          ? idsOrGroup.map(id => window.YUCE_STACK_BY_ID[id]).filter(Boolean)
          : all.filter(s => s.group === idsOrGroup);
        const TOP = new Set([
          "huaxixie","hebang","beijiaobang","hexian","gaojiaoxie","xuerenxie",
          "zhonghuabie","caogui","baxigui","lvhaigui","daimao","lengpigui","honghaigui",
          "niuwa","qingwa","chanchu","dawangjuzuchong"
        ]);
        document.body.innerHTML = "";
        document.body.style.cssText = "margin:0;padding:18px;background:#f4efe6;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;color:#222;";
        const h1 = document.createElement("h1");
        h1.textContent = title + "（" + stacks.length + " 种 · 15–30 层 Sprite Stacking）";
        h1.style.cssText = "margin:0 0 12px;font-size:20px;";
        document.body.appendChild(h1);
        const grid = document.createElement("div");
        grid.style.cssText = "display:grid;grid-template-columns:repeat(" + cols + ",1fr);gap:10px;";
        document.body.appendChild(grid);
        for (const st of stacks) {
          const card = document.createElement("div");
          card.style.cssText = "background:#fffdf8;border:1px solid #dfd7c8;border-radius:10px;padding:6px;text-align:center;";
          const cv = document.createElement("canvas");
          cv.width = 160; cv.height = 128;
          cv.style.cssText = "width:100%;height:110px;image-rendering:pixelated;display:block;";
          Stack.drawFramed(cv, st, { yaw: 24, pitch: TOP.has(st.id) ? 44 : 26 });
          card.appendChild(cv);
          const nm = document.createElement("div");
          nm.textContent = st.name;
          nm.style.cssText = "font-size:13px;font-weight:700;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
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

    await sheet("珊瑚礁", 8, "鱼册 · 珊瑚礁与热带明星鱼", "01-reef-40.png");
    await sheet("深海奇观", 6, "鱼册 · 深海与奇特海洋生物", "02-deepsea-30.png");
    await sheet("海兽海龟", 6, "鱼册 · 海洋哺乳与爬行类（科普观赏·保护物种）", "03-mammals-turtles-30.png");
    await sheet([
      "qingxia","luoshizhaoxia","heikexia","aoxiadanshui","taihubai","huaxixie",
      "tianluo","shiluo","fushouluo","hebang","beijiaobang","hexian",
      "zhonghuabie","caogui","baxigui","niuwa","qingwa","shuizhi","chanchu","rongyuan"
    ], 5, "鱼册 · 淡水非鱼类（虾蟹6 + 贝螺6 + 龟鳖两栖8）", "04-freshwater-nonfish-20.png");

    // 5) Mobile 390x844 main site book /500 & group filters
    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const mErrs = [];
    mobile.on("pageerror", (e) => mErrs.push(e.message));
    await mobile.goto("http://127.0.0.1:18933/", { waitUntil: "networkidle" });
    await mobile.evaluate(() => {
      const now = Date.now();
      const demo = [
        { id: "d1", speciesId: "gongzixiaochou", lenCm: 9, jin: 0.04, at: now - 1000, sample: true },
        { id: "d2", speciesId: "landiao", lenCm: 24, jin: 0.5, at: now - 2000, sample: true },
        { id: "d3", speciesId: "shiziyu", lenCm: 28, jin: 0.8, at: now - 3000, sample: true },
        { id: "d4", speciesId: "haima", lenCm: 14, jin: 0.04, at: now - 4000, sample: true },
        { id: "d5", speciesId: "fancheyu", lenCm: 210, jin: 950, at: now - 5000, sample: true },
        { id: "d6", speciesId: "lanjing", lenCm: 2600, jin: 240000, at: now - 6000, sample: true },
        { id: "d7", speciesId: "hujing", lenCm: 750, jin: 9200, at: now - 7000, sample: true },
        { id: "d8", speciesId: "lvhaigui", lenCm: 110, jin: 240, at: now - 8000, sample: true },
      ];
      localStorage.setItem("yuce.v1", JSON.stringify({ catches: demo }));
    });
    await mobile.reload({ waitUntil: "networkidle" });
    await mobile.click('#tabs button[data-tab="book"]');
    await mobile.waitForTimeout(200);
    await mobile.click('#groupFilters button[data-group="海兽海龟"]');
    await mobile.waitForTimeout(300);
    await mobile.screenshot({ path: path.join(outDir, "05-mobile-book-500.png") });
    console.log("Captured 05-mobile-book-500.png, mobile errs:", mErrs.length);
    await mobile.close();
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
