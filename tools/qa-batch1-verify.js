#!/usr/bin/env node
// Batch 1 Comprehensive Verification Suite (Engine, Scale, Cephalopod Steering, Locomotion, sprite-stack.js, WebGL)
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const http = require("http");
const { chromium } = require("/home/box/sdk/playwright/node_modules/playwright");

const REPO = path.resolve(__dirname, "..");

function loadEnv() {
  const ctx = {};
  ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
  ctx.console = console;
  for (const f of ["fish.js", "species-extra.js", "stack-data.js", "sprite-stack.js", "locomotion-overrides.js", "swim-engine.js"]) {
    vm.runInNewContext(fs.readFileSync(path.join(REPO, f), "utf8"), ctx);
  }
  const allSp = [...(ctx.FISH_DATA || ctx.YUCE_FISH || ctx.FISH || []), ...(ctx.SPECIES_EXTRA || ctx.EXTRA_SPECIES || [])];
  // Fallback: inspect ctx keys if allSp empty
  let list = allSp;
  if (!list.length) {
    for (const k of Object.keys(ctx)) {
      if (Array.isArray(ctx[k]) && ctx[k].length > 50 && ctx[k][0] && ctx[k][0].len) list = list.concat(ctx[k]);
    }
  }
  const spById = Object.fromEntries(list.map((s) => [s.id, s]));
  return { ctx, spById, allSp: list };
}

function runSim(ctx, spById, ids, seconds) {
  const eng = new ctx.YuceSwimEngine.SwimEngine({ width: 1200, height: 700, depth: 360, seed: 42 });
  for (const id of ids) eng.addFish(spById[id], ctx.YUCE_STACK_BY_ID[id]);
  const frames = Math.round(seconds * 60);
  const stats = Object.fromEntries(ids.map((id) => [id, {
    minYFrac: 1, maxYFrac: 0, sumYFrac: 0, sumSpd: 0, maxSpd: 0,
    wallFrames: 0, hoverFrames: 0, maxVWave: 0, n: 0,
  }]));
  for (let t = 0; t < frames; t++) {
    eng.step(1 / 60);
    for (const f of eng.fish) {
      const s = stats[f.speciesId];
      if (!s) continue;
      const yf = f.y / 700;
      if (yf < s.minYFrac) s.minYFrac = yf;
      if (yf > s.maxYFrac) s.maxYFrac = yf;
      s.sumYFrac += yf;
      s.sumSpd += f.speed;
      if (f.speed > s.maxSpd) s.maxSpd = f.speed;
      if (f.x < 35 || f.x > 1165) s.wallFrames++;
      if (f.state === "HOVER") s.hoverFrames++;
      if (Math.abs(f.verticalWaveAmp || 0) > s.maxVWave) s.maxVWave = Math.abs(f.verticalWaveAmp || 0);
      s.n++;
    }
  }
  return { eng, stats };
}

async function main() {
  const { ctx, spById } = loadEnv();
  let failures = [];

  // 1. YuceStack.validate 500/500
  let validCnt = 0;
  for (const st of ctx.YUCE_STACKS) {
    if (ctx.YuceStack.validate(st).length === 0) validCnt++;
  }
  console.log("1. YuceStack.validate:", validCnt + "/" + ctx.YUCE_STACKS.length);
  if (validCnt !== 500) failures.push("YuceStack.validate failed");

  // 2. sprite-stack.js: verify limb-only species render non-zero pixels in YuceStack.draw (via limb check)
  // Check via source verification + calling decodeFinVoxels indirectly by comparing draw with/without limbs
  const limbTestIds = ["dazhaxie", "zhenshao", "gaojiaoxie", "boshidunlongxia"];
  console.log("2. sprite-stack.js limb-only check:", limbTestIds.map((id) => {
    const st = ctx.YUCE_STACK_BY_ID[id];
    return { id, hasFins: !!(st.fins && st.fins.palette), limbParts: st.limbs ? st.limbs.parts.length : 0 };
  }));

  // 3. Size progression check
  const sizeIds = ["haiguazi", "huaxixie", "pangpi", "haima", "sanyousuozi", "landiao", "haita", "jugusheyu", "lanjing"];
  console.log("3. Size Progression (computeSizeScale & 94 * sizeScale):");
  let prevPx = 0;
  for (const id of sizeIds) {
    const sp = spById[id];
    const st = ctx.YUCE_STACK_BY_ID[id];
    if (!sp || !st) { console.log("   MISSING:", id); continue; }
    const p = ctx.YuceSwimEngine.deriveSpeciesProfile(sp, st);
    const targetPx = +(94 * p.sizeScale).toFixed(1);
    console.log("  ", id.padEnd(14), sp.name.padEnd(8), "avgCm=" + String(p.avgLenCm).padStart(6), "scale=" + p.sizeScale.toFixed(3), "targetPx=" + targetPx + "px");
    if (targetPx + 0.1 < prevPx) failures.push("Size inversion at " + id);
    prevPx = targetPx;
  }

  // 4. Cephalopod wall-sticking & orientation check (15s real sim!)
  const cephIds = ["youyu", "ruansi", "xiaoguan", "jinwuzei", "wuzhenwuzei", "hubanwuzei", "erwuzei", "yinghuoyou", "dawangwuzei", "duanshao", "changshao", "lanhuanzhangyu", "xixuewuzei", "xiaofeixiang", "yingwuluo"];
  const { eng: cEng, stats: cStats } = runSim(ctx, spById, cephIds, 15);
  console.log("4. Cephalopod 15s Telemetry (wall% & jetReverse):");
  for (const id of cephIds) {
    const f = cEng.fish.find((x) => x.speciesId === id);
    const s = cStats[id];
    const wallPct = +((s.wallFrames / s.n) * 100).toFixed(1);
    const avgSpd = +(s.sumSpd / s.n).toFixed(1);
    console.log("  ", id.padEnd(15), "jetRev=" + String(f.limbJetReverse).padEnd(5), "wall%=" + String(wallPct).padStart(4) + "%", "avgSpd=" + avgSpd, "yFrac=[" + s.minYFrac.toFixed(2) + ".." + s.maxYFrac.toFixed(2) + "]");
    if (wallPct > 5) failures.push("Cephalopod wall-stuck: " + id + " (" + wallPct + "%)");
  }

  // 5. Locomotion, water layers, air-breathing, deep-sea sharks, bottom crawlers (25s real sim!)
  const locIds = ["haita", "lvhaigui", "hainiu", "hailiexi", "lanhuanhaishe", "gebulinsha", "jukousha", "boshidunlongxia", "tantuyu", "kongyao", "zhonghuabie", "chanchu", "shiziyu", "xiaochouyu", "landiao", "haima", "caohailong", "yehailong", "hezhenyu"];
  const validLocIds = locIds.filter((id) => spById[id] && ctx.YUCE_STACK_BY_ID[id]);
  const { eng: lEng, stats: lStats } = runSim(ctx, spById, validLocIds, 25);
  console.log("5. Locomotion & Layer 25s Telemetry:");
  for (const id of validLocIds) {
    const f = lEng.fish.find((x) => x.speciesId === id);
    const s = lStats[id];
    const avgY = +(s.sumYFrac / s.n).toFixed(2);
    const avgSpd = +(s.sumSpd / s.n).toFixed(1);
    console.log("  ", id.padEnd(16), f.profile.locomotion.padEnd(18), "layer=" + f.profile.waterLayer.padEnd(6), "y=[" + s.minYFrac.toFixed(2) + ".." + s.maxYFrac.toFixed(2) + "] avgY=" + avgY, "spd=" + avgSpd, "hov=" + s.hoverFrames, "vW=" + s.maxVWave.toFixed(2), "flut=" + f.dorsalFlutterAmp);
  }

  if (lStats.haita.maxYFrac > 0.19 || lStats.haita.maxVWave > 0.01) failures.push("haita failed surface/flat check");
  if (lStats.lvhaigui.minYFrac > 0.18) failures.push("lvhaigui did not surface to breathe");
  if (lStats.hainiu.minYFrac > 0.18) failures.push("hainiu did not surface to breathe");
  if ((lStats.gebulinsha.sumSpd / lStats.gebulinsha.n) > 45) failures.push("gebulinsha too fast");
  if ((lStats.jukousha.sumSpd / lStats.jukousha.n) > 45) failures.push("jukousha too fast");
  if ((lStats.boshidunlongxia.sumYFrac / lStats.boshidunlongxia.n) < 0.78) failures.push("boshidunlongxia floating too high");
  if ((lStats.tantuyu.sumYFrac / lStats.tantuyu.n) < 0.76) failures.push("tantuyu floating too high");

  // 6. Playwright WebGL live check (DrawCalls = fishCount, 0 errors, sprite-stack.js draw check!)
  const MIME = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css" };
  const srv = http.createServer((req, res) => {
    const p = path.join(REPO, decodeURIComponent((req.url || "/").split("?")[0]).replace(/^\//, "") || "aquarium.html");
    if (fs.existsSync(p) && fs.statSync(p).isFile()) {
      res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" });
      fs.createReadStream(p).pipe(res);
    } else { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const port = srv.address().port;
  const browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: true,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox"],
  });
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    await page.goto(`http://127.0.0.1:${port}/aquarium.html?showcase=limbs`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.YuceAquarium && window.YuceAquarium.engine);
    await page.evaluate(() => {
      const aq = window.YuceAquarium;
      aq.engine.clear();
      ["dawangwuzei", "youyu", "haita", "lvhaigui", "boshidunlongxia", "haima", "caohailong", "shiziyu"].forEach((id) => aq.addSpeciesById(id));
    });
    await page.waitForTimeout(700);
    await page.addScriptTag({ url: `http://127.0.0.1:${port}/sprite-stack.js` });
    const glCheck = await page.evaluate(() => {
      const aq = window.YuceAquarium;
      // Also verify sprite-stack.js draws non-empty limb pixels for gaojiaoxie (no fins!)
      const c1 = document.createElement("canvas"); c1.width = 160; c1.height = 160;
      const c2 = document.createElement("canvas"); c2.width = 160; c2.height = 160;
      const st = window.YUCE_STACK_BY_ID.gaojiaoxie;
      window.YuceStack.draw(c1, st, { yaw: 0.4, pitch: 0.5, scale: 1 });
      const stNoLimbs = Object.assign({}, st, { limbs: null });
      window.YuceStack.draw(c2, stNoLimbs, { yaw: 0.4, pitch: 0.5, scale: 1 });
      const countAlpha = (c) => {
        const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n;
      };
      return {
        renderer: aq.renderer,
        fishCount: aq.engine.fish.length,
        drawCalls: aq.glStats ? aq.glStats.drawCalls : -1,
        gaojiaoxiePxWithLimbs: countAlpha(c1),
        gaojiaoxiePxWithoutLimbs: countAlpha(c2),
      };
    });
    console.log("6. WebGL & sprite-stack.js live check:", glCheck, "errors:", errors.length);
    if (glCheck.drawCalls !== glCheck.fishCount) failures.push("DrawCalls mismatch");
    if (glCheck.gaojiaoxiePxWithLimbs <= glCheck.gaojiaoxiePxWithoutLimbs) failures.push("sprite-stack.js did not draw limbs on gaojiaoxie!");
    if (errors.length > 0) failures.push("Console/page errors: " + errors.join("; "));
  } finally {
    await browser.close();
    srv.close();
  }

  console.log("\n=== BATCH 1 SUMMARY ===");
  if (failures.length) {
    console.log("FAILURES:", failures);
    process.exit(1);
  } else {
    console.log("ALL BATCH 1 CHECKS PASSED 100%!");
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
