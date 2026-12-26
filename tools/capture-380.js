// 截取 380 种版本 4 张验收图到 /workspace/yuce-shots/stack-380/
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const { chromium } = require("/home/box/sdk/playwright/node_modules/playwright");

const rootDir = path.join(__dirname, "..");
const outDir = "/workspace/yuce-shots/stack-380";
fs.mkdirSync(outDir, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json",
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  let filePath = path.join(rootDir, urlPath === "/" ? "index.html" : urlPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404); res.end("Not found"); return;
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
});

async function main() {
  await new Promise((r) => server.listen(18932, "127.0.0.1", r));
  const browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    args: ["--no-sandbox"],
  });

  try {
    // Helper: render a clean 40-species contact sheet via stack-preview.html engine
    async function renderContactSheet(groups, title, outName) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
      const errs = [];
      page.on("pageerror", (e) => errs.push(e.message));
      await page.goto("http://127.0.0.1:18932/stack-preview.html", { waitUntil: "networkidle" });
      await page.evaluate(({ groups, title }) => {
        const Stack = window.YuceStack;
        const stacks = (window.YUCE_STACKS || []).filter((s) => groups.includes(s.group));
        const TOP = new Set([
          "sanyousuozi","huaxie","sandianxie","qingxie","dazhaxie","mianbaoxie","diwangxie","xuexie","zhenbaoxie","shitouxie","xuxie","jijuxie","zhaochao",
          "zhenshao","duanshao","changshao","lanhuanzhangyu",
          "baoyu","shenghao","xiayishanbei","zhikongshanbei","haiwanshanbei","huage","wenge","qingge","baige","maohan","xuehan","ziyibei","feicuiyibei","riyuebei","niaoge","tianedan","haiguazi",
          "mafenhaidan","zihaidan","guangjihaidan","haixing","lanhaiyan","haibinggan"
        ]);
        document.body.innerHTML = "";
        document.body.style.cssText = "margin:0;padding:18px;background:#f4efe6;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;color:#222;";
        const h1 = document.createElement("h1");
        h1.textContent = title + "（" + stacks.length + " 种 · 15–26 层 Sprite Stacking）";
        h1.style.cssText = "margin:0 0 12px;font-size:20px;";
        document.body.appendChild(h1);
        const grid = document.createElement("div");
        grid.style.cssText = "display:grid;grid-template-columns:repeat(8,1fr);gap:10px;";
        document.body.appendChild(grid);
        for (const st of stacks) {
          const card = document.createElement("div");
          card.style.cssText = "background:#fffdf8;border:1px solid #dfd7c8;border-radius:10px;padding:6px;text-align:center;";
          const cv = document.createElement("canvas");
          cv.width = 160; cv.height = 128;
          cv.style.cssText = "width:100%;height:110px;image-rendering:pixelated;display:block;";
          Stack.drawFramed(cv, st, { yaw: 24, pitch: TOP.has(st.id) ? 44 : 28 });
          card.appendChild(cv);
          const nm = document.createElement("div");
          nm.textContent = st.name;
          nm.style.cssText = "font-size:13px;font-weight:700;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
          card.appendChild(nm);
          const mt = document.createElement("div");
          mt.textContent = st.group + " · " + st.layers + "层";
          mt.style.cssText = "font-size:11px;color:#746c5c;";
          card.appendChild(mt);
          grid.appendChild(card);
        }
      }, { groups, title });
      await page.screenshot({ path: path.join(outDir, outName), fullPage: true });
      await page.close();
      console.log("Captured", outName, "errs:", errs.length);
      if (errs.length) console.error(errs);
    }

    // 1) 头足 12 + 虾蟹 28 = 40
    await renderContactSheet(["头足", "虾蟹"], "鱼册 · 头足类(12) + 虾蟹甲壳类(28)", "01-cephalopod-crustacean.png");
    // 2) 贝螺 26 + 其它海洋 14 = 40
    await renderContactSheet(["贝螺", "其它海洋"], "鱼册 · 贝螺类(26) + 棘皮与其它海洋(14)", "02-shellfish-other.png");

    // 3) & 4) Mobile 390x844 main site book + catch log
    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const mErrs = [];
    mobile.on("pageerror", (e) => mErrs.push(e.message));
    await mobile.goto("http://127.0.0.1:18932/", { waitUntil: "networkidle" });

    // Seed sample marine catches into localStorage yuce.v1 so book & log showcase lit marine species
    await mobile.evaluate(() => {
      const now = Date.now();
      const demo = [
        { id: "m1", speciesId: "zhenshao", lenCm: 48, jin: 2.1, at: now - 3600000 * 1, sample: true },
        { id: "m2", speciesId: "diwangxie", lenCm: 42, jin: 6.8, at: now - 3600000 * 2, sample: true },
        { id: "m3", speciesId: "boshidunlongxia", lenCm: 38, jin: 2.6, at: now - 3600000 * 3, sample: true },
        { id: "m4", speciesId: "baoyu", lenCm: 9, jin: 0.25, at: now - 3600000 * 4, sample: true },
        { id: "m5", speciesId: "zihaidan", lenCm: 9, jin: 0.22, at: now - 3600000 * 5, sample: true },
        { id: "m6", speciesId: "haiyueshuimu", lenCm: 24, jin: 0.9, at: now - 3600000 * 6, sample: true },
        { id: "m7", speciesId: "lanhuanzhangyu", lenCm: 14, jin: 0.12, at: now - 3600000 * 7, sample: true },
        { id: "m8", speciesId: "huaxie", lenCm: 16, jin: 0.65, at: now - 3600000 * 8, sample: true },
        { id: "m9", speciesId: "maihongluo", lenCm: 12, jin: 0.55, at: now - 3600000 * 9, sample: true },
        { id: "m10", speciesId: "haixing", lenCm: 18, jin: 0.28, at: now - 3600000 * 10, sample: true },
      ];
      localStorage.setItem("yuce.v1", JSON.stringify({ catches: demo }));
    });
    await mobile.reload({ waitUntil: "networkidle" });

    // 3) Book tab: switch to 虾蟹 (or 头足) so /380, group filter bar, and lit marine cards show cleanly
    await mobile.click('#tabs button[data-tab="book"]');
    await mobile.waitForTimeout(200);
    await mobile.click('#groupFilters button[data-group="头足"]');
    await mobile.waitForTimeout(300);
    await mobile.screenshot({ path: path.join(outDir, "03-mobile-book-380.png") });
    console.log("Captured 03-mobile-book-380.png");

    // 4) Log tab: show stacked thumbnails of octopus, king crab, Boston lobster, abalone, urchin, jellyfish
    await mobile.click('#tabs button[data-tab="log"]');
    await mobile.waitForTimeout(300);
    await mobile.screenshot({ path: path.join(outDir, "04-mobile-log-380.png") });
    console.log("Captured 04-mobile-log-380.png, mobile errs:", mErrs.length);
    if (mErrs.length) console.error(mErrs);

    await mobile.close();
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
