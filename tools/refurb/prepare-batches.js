// 鱼册 · 导出 5 批次物种清单 JSON + 22 张现状高清对照图集（每张最多 25 种，5×5 大格）
// 用法: node tools/refurb/prepare-batches.js
"use strict";

const fs = require("fs");
const path = require("path");
const http = require("http");
const { chromium } = require("/home/box/sdk/playwright/node_modules/playwright");

const rootDir = path.join(__dirname, "..", "..");
const outBaseDir = "/workspace/yuce-shots/refurb-before";

const Stack = require(path.join(rootDir, "sprite-stack.js"));
const stacks = require(path.join(rootDir, "stack-data.js"));
const EngineMod = require(path.join(rootDir, "swim-engine.js"));
const { MARINE_80 } = require(path.join(rootDir, "tools", "marine-80-defs.js"));

// 加载完整 500 种元数据（含补丁）
const win = {};
new Function("window", fs.readFileSync(path.join(rootDir, "species-extra.js"), "utf8"))(win);
new Function("window", fs.readFileSync(path.join(rootDir, "fish.js"), "utf8"))(win);
const speciesList = win.YUCE_SPECIES;
const TOP_PITCH_IDS = win.YUCE_TOP_PITCH_IDS || {};
const stackById = Object.fromEntries(stacks.map((s) => [s.id, s]));

if (speciesList.length !== 500 || stacks.length !== 500) {
  throw new Error(`Expected 500 species & stacks, got ${speciesList.length} / ${stacks.length}`);
}

// 计算正侧视长高比 sideHW = height / width（pitch=0, yaw=0）
function computeSideHW(st) {
  const img = Stack.renderImage(st, { yaw: 0, pitch: 0, outline: false });
  let minX = img.w, maxX = -1, minY = img.h, maxY = -1;
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      if (img.rgba[(y * img.w + x) * 4 + 3] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const bw = Math.max(1, maxX - minX + 1);
  const bh = Math.max(1, maxY - minY + 1);
  return +(bh / bw).toFixed(3);
}

// 构建丰富元数据记录
const records = speciesList.map((sp) => {
  const st = stackById[sp.id];
  const prof = EngineMod.deriveSpeciesProfile(sp, st);
  return {
    id: sp.id,
    name: sp.name,
    group: sp.group || st.group || "鱼类",
    region: sp.region || st.region || "china",
    category: st.category || sp.water || "淡水",
    water: sp.water || st.category || "淡水",
    lenCm: Array.isArray(sp.len) ? sp.len.slice(0, 2) : [15, 30],
    locomotion: prof.locomotion,
    locomotionLabel: prof.locomotionLabel,
    waterLayer: prof.waterLayer,
    width: st.width,
    height: st.height,
    layers: st.layers,
    layerStep: st.layerStep != null ? st.layerStep : 1.0,
    sideHW: computeSideHW(st),
    conservation: !!sp.conservation,
    hint: sp.hint || "",
  };
});

// 严格按 5 批次切分：113 + 107 + 100 + 80 + 100 = 500
const marine80Set = new Set(MARINE_80.map((x) => x.id));
const b4 = records.filter((r) => marine80Set.has(r.id));
const b5 = records.filter((r) => ["珊瑚礁", "深海奇观", "海兽海龟"].includes(r.group) && !marine80Set.has(r.id));
const b2 = records.filter((r) => r.region === "china" && r.group === "鱼类" && r.water !== "淡水" && !marine80Set.has(r.id));
const b3 = records.filter((r) => r.region === "global" && r.group === "鱼类" && !marine80Set.has(r.id));
const used = new Set([...b2, ...b3, ...b4, ...b5].map((r) => r.id));
const b1 = records.filter((r) => !used.has(r.id));

const batches = [
  { id: 1, title: "批次 1 · 国内淡水鱼(93) + 淡水非鱼(20)", items: b1 },
  { id: 2, title: "批次 2 · 国内河口/近海/远海鱼(107)", items: b2 },
  { id: 3, title: "批次 3 · 全球热门淡水/海钓鱼(100)", items: b3 },
  { id: 4, title: "批次 4 · 非鱼类海洋生物(80)", items: b4 },
  { id: 5, title: "批次 5 · 珊瑚礁(40) + 深海奇观(30) + 海兽海龟(30)", items: b5 },
];

// 严格校验 500 种 0 遗漏 0 重复
const seen = new Set();
let sum = 0;
for (const b of batches) {
  sum += b.items.length;
  for (const r of b.items) {
    if (seen.has(r.id)) throw new Error("Duplicate across batches: " + r.id);
    seen.add(r.id);
  }
  const jsonPath = path.join(__dirname, `batch-${b.id}.json`);
  fs.writeFileSync(jsonPath, JSON.stringify({ batch: b.id, title: b.title, count: b.items.length, species: b.items }, null, 2));
}
if (sum !== 500 || seen.size !== 500) {
  throw new Error(`Batch split mismatch: sum=${sum}, unique=${seen.size}`);
}
console.log("Wrote batch-1.json .. batch-5.json:", batches.map((b) => `B${b.id}=${b.items.length}`).join(", "), "Total=500");

// 启动本地静态服务并用 Playwright 渲染 22 张现状高清对照图集（每张最多 25 种，5×5 大格）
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
    const page = await browser.newPage({ viewport: { width: 1760, height: 1120 }, deviceScaleFactor: 1 });
    await page.goto(`http://127.0.0.1:${port}/stack-preview.html`, { waitUntil: "networkidle" });

    let totalSheets = 0;
    const summary = [];

    for (const b of batches) {
      const batchOutDir = path.join(outBaseDir, `batch-${b.id}`);
      fs.mkdirSync(batchOutDir, { recursive: true });
      const perSheet = 25;
      const numSheets = Math.ceil(b.items.length / perSheet);
      const sheetPaths = [];

      for (let sIdx = 0; sIdx < numSheets; sIdx++) {
        const chunk = b.items.slice(sIdx * perSheet, (sIdx + 1) * perSheet);
        const sheetTitle = `${b.title} · 第 ${sIdx + 1}/${numSheets} 页 (${sIdx * perSheet + 1}–${sIdx * perSheet + chunk.length} / ${b.items.length})`;
        const outFile = path.join(batchOutDir, `sheet-${String(sIdx + 1).padStart(2, "0")}.png`);

        await page.evaluate(({ chunk, sheetTitle, topPitchIds }) => {
          document.body.innerHTML = "";
          document.body.style.cssText = "margin:0;padding:18px 20px 24px;background:#eef5f7;color:#142830;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Noto Sans SC',sans-serif;";
          const h = document.createElement("div");
          h.style.cssText = "font-size:20px;font-weight:700;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;";
          h.innerHTML = `<span>${sheetTitle}</span><span style="font-size:13px;font-weight:500;color:#466570;">现状基线图集 · 严格等比 object-fit:contain · 5×5 大格</span>`;
          document.body.appendChild(h);

          const grid = document.createElement("div");
          grid.style.cssText = "display:grid;grid-template-columns:repeat(5,1fr);gap:12px;";
          document.body.appendChild(grid);

          for (const item of chunk) {
            const st = window.YUCE_STACK_BY_ID[item.id];
            const card = document.createElement("div");
            card.style.cssText = "background:#ffffff;border:1px solid #cddde3;border-radius:10px;padding:10px 10px 8px;display:flex;flex-direction:column;align-items:center;box-shadow:0 1px 3px rgba(16,42,54,0.06);";

            const head = document.createElement("div");
            head.style.cssText = "width:100%;display:flex;justify-content:space-between;align-items:baseline;gap:6px;margin-bottom:6px;";
            head.innerHTML = `<span style="font-size:15px;font-weight:700;color:#102a36;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${item.name}</span><span style="font-size:11px;font-family:monospace;color:#5a7a86;">${item.id}</span>`;
            card.appendChild(head);

            const stage = document.createElement("div");
            stage.style.cssText = "width:100%;height:164px;display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg,#e4f4f9 0%,#cde8f2 100%);border-radius:7px;overflow:hidden;padding:6px;box-sizing:border-box;";
            const cv = document.createElement("canvas");
            cv.style.cssText = "max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain;image-rendering:pixelated;";
            const isTop = !!topPitchIds[item.id] || (st.layerStep && st.layerStep <= 0.6);
            window.YuceStack.draw(cv, st, {
              yaw: isTop ? -18 : -26,
              pitch: isTop ? 58 : 26,
              scale: 4,
              outline: true,
            });
            stage.appendChild(cv);
            card.appendChild(stage);

            const meta1 = document.createElement("div");
            meta1.style.cssText = "width:100%;display:flex;justify-content:space-between;font-size:12px;color:#284856;margin-top:7px;";
            meta1.innerHTML = `<span>体长 <b>${item.lenCm[0]}–${item.lenCm[1]} cm</b></span><span>${item.layers}层 · H/W ${item.sideHW}</span>`;
            card.appendChild(meta1);

            const meta2 = document.createElement("div");
            meta2.style.cssText = "width:100%;display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#3f6370;margin-top:3px;";
            meta2.innerHTML = `<span style="background:#e6f2f6;padding:1px 6px;border-radius:4px;">${item.locomotionLabel}</span><span>${item.water} · ${item.waterLayer}</span>`;
            card.appendChild(meta2);

            grid.appendChild(card);
          }
        }, { chunk, sheetTitle, topPitchIds: TOP_PITCH_IDS });

        await page.waitForTimeout(40);
        await page.screenshot({ path: outFile, fullPage: true });
        sheetPaths.push(outFile);
        totalSheets++;
      }
      summary.push({ batch: b.id, count: b.items.length, sheets: sheetPaths.length, dir: batchOutDir });
      console.log(`Batch ${b.id}: ${b.items.length} species -> ${sheetPaths.length} sheets in ${batchOutDir}`);
    }
    console.log("Total reference sheets generated:", totalSheets);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
