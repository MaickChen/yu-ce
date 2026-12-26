// 仅在内存中叠加 batch-3-overrides.js，校验 100 种并渲染 /workspace/yuce-shots/refurb-after/batch-3/sheet-01..04.png
// 绝不修改共享主数据 stack-data.js / species-extra.js / locomotion-overrides.js
"use strict";

const fs = require("fs");
const path = require("path");
const http = require("http");
const { chromium } = require("/home/box/sdk/playwright/node_modules/playwright");

const rootDir = path.join(__dirname, "..", "..");
const outDir = "/workspace/yuce-shots/refurb-after/batch-3";
fs.mkdirSync(outDir, { recursive: true });

const Stack = require(path.join(rootDir, "sprite-stack.js"));
const EngineMod = require(path.join(rootDir, "swim-engine.js"));
const batch3 = require(path.join(__dirname, "batch-3.json"));
const { metaOverrides, stackOverrides, locomotionOverrides } = require(path.join(__dirname, "batch-3-overrides.js"));

// 1) 严格校验 100 种
let valErrs = 0;
let clipWarnings = [];
let metaChanged = 0, locoChanged = 0;

for (const sp of batch3.species) {
  const st = stackOverrides[sp.id];
  if (!st) throw new Error("Missing stackOverride: " + sp.id);
  const errs = Stack.validate(st);
  if (errs.length) {
    valErrs++;
    console.error("VALIDATE ERR", sp.id, errs.slice(0, 3));
  }
  if (st.layers < 15 || st.layers > 30) {
    valErrs++;
    console.error("LAYERS ERR", sp.id, st.layers);
  }
  // 检查边界裁切（是否有像素紧贴画布最外缘 x=0 / x=W-1 / y=0 / y=H-1）
  let hitEdge = [];
  for (let z = 0; z < st.layers; z++) {
    for (let y = 0; y < st.height; y++) {
      const row = st.slices[z][y];
      if (row[0] !== ".") hitEdge.push("x=0");
      if (row[st.width - 1] !== ".") hitEdge.push("x=W-1");
      if (y === 0 && /[^.]/.test(row)) hitEdge.push("y=0");
      if (y === st.height - 1 && /[^.]/.test(row)) hitEdge.push("y=H-1");
    }
  }
  if (hitEdge.length) {
    clipWarnings.push(sp.id + "(" + [...new Set(hitEdge)].join(",") + ")");
  }

  const m = metaOverrides[sp.id];
  if (m && m.lenCm && (m.lenCm[0] !== sp.lenCm[0] || m.lenCm[1] !== sp.lenCm[1])) metaChanged++;
  const l = locomotionOverrides[sp.id];
  if (l && (l.locomotion !== sp.locomotion || l.waterLayer !== sp.waterLayer)) locoChanged++;
}

console.log("=== BATCH 3 VALIDATION ===");
console.log("Total species:", batch3.species.length);
console.log("stackOverrides:", Object.keys(stackOverrides).length, "valErrs:", valErrs);
console.log("metaOverrides:", Object.keys(metaOverrides).length, "(changed vs baseline:", metaChanged + ")");
console.log("locomotionOverrides:", Object.keys(locomotionOverrides).length, "(changed vs baseline:", locoChanged + ")");
console.log("Edge-clip warnings:", clipWarnings.length ? clipWarnings.join(", ") : "NONE (0 clipping!)");
if (valErrs > 0) process.exit(1);

// 计算正侧视 H/W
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
  return +((Math.max(1, maxY - minY + 1)) / Math.max(1, maxX - minX + 1)).toFixed(3);
}

const LOCO_LABELS = EngineMod.LOCOMOTION_LABELS || {};
const enriched = batch3.species.map((sp) => {
  const st = stackOverrides[sp.id];
  const m = metaOverrides[sp.id] || {};
  const l = locomotionOverrides[sp.id] || {};
  const loco = l.locomotion || sp.locomotion;
  return {
    id: sp.id,
    name: sp.name,
    water: sp.water,
    lenCm: m.lenCm || sp.lenCm,
    locomotion: loco,
    locomotionLabel: LOCO_LABELS[loco] || sp.locomotionLabel || loco,
    waterLayer: l.waterLayer || sp.waterLayer,
    layers: st.layers,
    sideHW: computeSideHW(st),
    isTop: !!(st.layerStep && st.layerStep <= 0.6),
  };
});

// 2) 启动本地只读静态服务，内存注入 stackOverrides 渲染 4 张 5×5 高清图
const MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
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

    for (let sIdx = 0; sIdx < 4; sIdx++) {
      const chunk = enriched.slice(sIdx * 25, (sIdx + 1) * 25);
      const chunkStacks = Object.fromEntries(chunk.map((c) => [c.id, stackOverrides[c.id]]));
      const sheetTitle = `批次 3 · 全球热门淡水/海钓鱼(100) · 精修后 第 ${sIdx + 1}/4 页 (${sIdx * 25 + 1}–${sIdx * 25 + chunk.length} / 100)`;
      const outFile = path.join(outDir, `sheet-0${sIdx + 1}.png`);

      await page.evaluate(({ chunk, chunkStacks, sheetTitle }) => {
        document.body.innerHTML = "";
        document.body.style.cssText = "margin:0;padding:18px 20px 24px;background:#eef5f7;color:#142830;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Noto Sans SC',sans-serif;";
        const h = document.createElement("div");
        h.style.cssText = "font-size:20px;font-weight:700;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;";
        h.innerHTML = `<span>${sheetTitle}</span><span style="font-size:13px;font-weight:500;color:#2c6b4f;">精修后对照图集 · 严格等比 object-fit:contain · 5×5 大格</span>`;
        document.body.appendChild(h);

        const grid = document.createElement("div");
        grid.style.cssText = "display:grid;grid-template-columns:repeat(5,1fr);gap:12px;";
        document.body.appendChild(grid);

        for (const item of chunk) {
          const st = chunkStacks[item.id];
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
          window.YuceStack.draw(cv, st, {
            yaw: item.isTop ? -18 : -26,
            pitch: item.isTop ? 58 : 26,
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
      }, { chunk, chunkStacks, sheetTitle });

      await page.waitForTimeout(40);
      await page.screenshot({ path: outFile, fullPage: true });
      console.log("Rendered:", outFile);
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
