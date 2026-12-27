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

  // ===== 7. Batch 1.1 hotfix assertions =====
  const sandY = (x, h) => h * 0.895 + Math.sin(x * 0.0045) * 14 + Math.cos(x * 0.011 + 1.2) * 7;
  const wrapA = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  function simStats(ids, seconds, seed, W = 1200, H = 700) {
    const eng = new ctx.YuceSwimEngine.SwimEngine({ width: W, height: H, depth: 360, seed });
    for (const id of ids) eng.addFish(spById[id], ctx.YUCE_STACK_BY_ID[id]);
    const S = {};
    for (const f of eng.fish) S[f.speciesId] = { n: 0, turn: 0, wall: 0, surf: 0, transit: 0, minY: 1, sandSum: 0, sandMax: 0, minX: 1e9, maxX: -1e9, fwd: 0, mv: 0, spd: 0, hover: 0, wingHoverNear: 0, wingHoverNearN: 0, bottom: 0 };
    for (let t = 0; t < Math.round(seconds * 60); t++) {
      eng.step(1 / 60);
      for (const f of eng.fish) {
        const s = S[f.speciesId]; if (!s) continue;
        s.n++;
        if (f.state === "TURN") s.turn++;
        if (f.x < 35 || f.x > W - 35) s.wall++;
        if (f.isSurfacing) s.surf++;
        if (f.isSurfacing || f.breathReturn) s.transit++;
        const yf = f.y / H; s.minY = Math.min(s.minY, yf); if (yf > 0.75) s.bottom++;
        const sd = sandY(f.x, H) - f.y; s.sandSum += sd; s.sandMax = Math.max(s.sandMax, sd);
        s.minX = Math.min(s.minX, f.x); s.maxX = Math.max(s.maxX, f.x);
        s.spd += f.speed;
        if (f.state === "HOVER") { s.hover++; if (sd < 30) { s.wingHoverNear += f.wingAmp; s.wingHoverNearN++; } }
        const v = Math.hypot(f.vx, f.vz);
        if (v > 3) { s.mv++; const rev = f.limbJetReverse ? -1 : 1; if ((Math.cos(f.yaw) * rev * f.vx + Math.sin(f.yaw) * rev * f.vz) / v > 0.5) s.fwd++; }
      }
    }
    return S;
  }
  console.log("\n7. Batch 1.1 Hotfix assertions:");

  // 7a. Cephalopods: solo 15s turn% < 35, wall 0, mantle/shell-first; plus mixed 16-ceph tank wall 0
  const cephAll = ["youyu", "ruansi", "xiaoguan", "jinwuzei", "wuzhenwuzei", "hubanwuzei", "erwuzei", "yinghuoyou", "dawangwuzei", "duanshao", "changshao", "lanhuanzhangyu", "zhenshao", "xixuewuzei", "xiaofeixiang", "yingwuluo"];
  const revIds = cephAll.filter((id) => !["dawangwuzei", "zhenshao"].includes(id));
  for (const id of cephAll) {
    let turn = 0, wall = 0, n = 0, fwd = 0, mv = 0;
    for (const seed of [42, 7, 123, 2026]) {
      const S = simStats([id], 15, seed)[id];
      turn += S.turn; wall += S.wall; n += S.n; fwd += S.fwd; mv += S.mv;
    }
    const turnPct = +(100 * turn / n).toFixed(1), wallPct = +(100 * wall / n).toFixed(1), fwdPct = +(100 * fwd / Math.max(1, mv)).toFixed(1);
    console.log("   solo15", id.padEnd(15), "turn%=" + turnPct, "wall%=" + wallPct, "mantleFirst%=" + fwdPct);
    if (revIds.includes(id) && turnPct >= 35) failures.push("Cephalopod TURN loop: " + id + " turn% " + turnPct);
    if (wallPct > 0) failures.push("Cephalopod wall contact (solo): " + id + " " + wallPct + "%");
    if (fwdPct < 99) failures.push("Cephalopod not mantle/shell-first: " + id + " " + fwdPct + "%");
  }
  const mixSeeds = [42, 7, 123, 2026, 555, 9];
  const mixTurn = {}, mixN = {};
  for (const seed of mixSeeds) {
    const S = simStats(cephAll, 15, seed);
    for (const id of cephAll) {
      const wallPct = +(100 * S[id].wall / S[id].n).toFixed(1);
      const turnPct = +(100 * S[id].turn / S[id].n).toFixed(1);
      mixTurn[id] = (mixTurn[id] || 0) + S[id].turn; mixN[id] = (mixN[id] || 0) + S[id].n;
      if (seed === 42) console.log("   mixed15 seed42", id.padEnd(15), "turn%=" + turnPct, "wall%=" + wallPct);
      if (wallPct > 0) failures.push("Cephalopod wall contact (mixed seed " + seed + "): " + id + " " + wallPct + "%");
    }
  }
  for (const id of revIds) {
    const t = +(100 * mixTurn[id] / mixN[id]).toFixed(1);
    console.log("   mixed15 avg(" + mixSeeds.length + " seeds)", id.padEnd(15), "turn%=" + t);
    if (t >= 35) failures.push("Cephalopod mixed avg turn% >= 35: " + id + " " + t);
  }

  // 7b. xiaofeixiang / xixuewuzei 60s horizontal span > 450
  for (const id of ["xiaofeixiang", "xixuewuzei"]) {
    const spans = [42, 7, 123, 2026].map((seed) => { const S = simStats([id], 60, seed)[id]; return Math.round(S.maxX - S.minX); });
    console.log("   solo60", id.padEnd(15), "xSpan=" + spans.join("/"));
    if (Math.min(...spans) <= 450) failures.push(id + " 60s horizontal span <= 450: " + spans.join("/"));
  }

  // 7c. haima rendered height <= 85 and sizeScale chain monotonic
  function extentOf(st) {
    const W = st.width, Hh = st.height, L = st.layers;
    const ls = typeof st.layerStep === "number" && st.layerStep > 0 ? st.layerStep : 1;
    let minX = W, maxX = -1, minY = Hh, maxY = -1;
    for (let z = 0; z < L; z++) { const sl = st.slices[z]; for (let y = 0; y < Hh; y++) { const row = sl[y]; for (let x = 0; x < W; x++) { const ch = row[x]; if (ch !== "." && st.palette[ch]) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); } } } }
    const fd = st.fins && st.fins.palette ? st.fins : null;
    if (fd) { const flut = !!(fd.dorsal && fd.dorsal.flutter); for (const pn of ["dorsal", "caudal", "anal", "pelvic"]) { if (pn === "dorsal" && flut) continue; const part = fd[pn]; if (!part || !Array.isArray(part.layers)) continue; for (const fl of part.layers) { if (fl.z < 0 || fl.z >= L) continue; for (let ry = 0; ry < fl.rows.length; ry++) { const rs = fl.rows[ry]; for (let rx = 0; rx < rs.length; rx++) { const ch = rs[rx]; if (ch === "." || !fd.palette[ch]) continue; const fx = fl.x0 + rx, fy = fl.y0 + ry; minX = Math.min(minX, fx); maxX = Math.max(maxX, fx); minY = Math.min(minY, fy); maxY = Math.max(maxY, fy); } } } } }
    if (maxX < minX) { minX = 0; maxX = W - 1; minY = 0; maxY = Hh - 1; }
    return { extX: maxX - minX + 1, extY: maxY - minY + 1, vertSpan: L * ls };
  }
  function rendered(id) {
    const st = ctx.YUCE_STACK_BY_ID[id];
    const p = ctx.YuceSwimEngine.deriveSpeciesProfile(spById[id], st);
    const e = extentOf(st);
    const maxSpan = Math.max(e.extX, e.extY * 0.85, e.vertSpan * 0.96, 28);
    const px = (94 * p.sizeScale) / maxSpan;
    return { len: e.extX * px, h: e.vertSpan * px, span: Math.max(e.extX, e.vertSpan) * px, scale: p.sizeScale };
  }
  const hm = rendered("haima"), ld = rendered("landiao");
  console.log("   haima rendered H=" + hm.h.toFixed(1) + "px span=" + hm.span.toFixed(1) + "px | landiao len=" + ld.len.toFixed(1) + "px | caohailong H=" + rendered("caohailong").h.toFixed(1) + " yehailong H=" + rendered("yehailong").h.toFixed(1));
  if (hm.h > 85) failures.push("haima rendered height > 85: " + hm.h.toFixed(1));
  if (hm.span >= ld.len) failures.push("haima not smaller than landiao");
  const chain = ["haiguazi", "huaxixie", "pangpi", "haima", "sanyousuozi", "landiao", "haita", "jugusheyu", "lanjing"];
  let prevScale = 0;
  for (const id of chain) { const r = rendered(id); if (r.scale < prevScale) failures.push("sizeScale inversion at " + id); prevScale = r.scale; }
  console.log("   scale chain 94*sizeScale:", chain.map((id) => id + "=" + (94 * rendered(id).scale).toFixed(1)).join(" "));

  // 7d. 12-fish mixed tank benthic sand gap
  const mix = ["kongyao", "chihong", "baowenyao", "duobaoyu", "daxiyangbimu", "shiban", "landiao", "gongzixiaochou", "haima", "tiyu", "hezhenyu", "lvhaigui"].filter((id) => spById[id] && ctx.YUCE_STACK_BY_ID[id]);
  for (const seed of [42, 7, 123, 2026]) {
    const S = simStats(mix, 60, seed);
    for (const id of ["kongyao", "chihong", "baowenyao", "duobaoyu", "daxiyangbimu", "shiban"]) {
      const avg = S[id].sandSum / S[id].n;
      if (seed === 42) console.log("   mix" + mix.length + " seed42", id.padEnd(14), "sandAvg=" + avg.toFixed(1) + "px", "max=" + S[id].sandMax.toFixed(1) + "px");
      if (avg > 30) failures.push("Mixed benthic lifted off sand: " + id + " seed " + seed + " avg " + avg.toFixed(1));
    }
  }
  for (const id of ["kongyao", "chihong", "baowenyao"]) {
    const S = simStats([id], 120, 42)[id];
    const w = S.wingHoverNear / Math.max(1, S.wingHoverNearN);
    console.log("   ray", id.padEnd(14), "hoverNearSand wingAmp avg=" + w.toFixed(2), "hoverFrames=" + S.hover);
    if (S.wingHoverNearN > 0 && w > 0.35) failures.push(id + " wing not folded on sand hover: " + w.toFixed(2));
  }

  // 7e. air breathers: surfacing fraction < 25%, still reach surface
  for (const id of ["hailiexi", "lvhaigui", "honghaigui", "hainiu", "lanhuanhaishe", "daimao"]) {
    let surf = 0, transit = 0, n = 0, minY = 1, bottom = 0;
    for (const seed of [42, 7, 123]) { const S = simStats([id], 120, seed)[id]; surf += S.surf; transit += S.transit; n += S.n; minY = Math.min(minY, S.minY); bottom += S.bottom; }
    const surfPct = +(100 * surf / n).toFixed(1), trPct = +(100 * transit / n).toFixed(1);
    console.log("   air120", id.padEnd(14), "surfacing%=" + surfPct, "incl.return%=" + trPct, "minY=" + minY.toFixed(3), "bottomLayer%=" + (100 * bottom / n).toFixed(1));
    if (surfPct >= 25) failures.push(id + " surfacing fraction >= 25%: " + surfPct);
    if (minY > 0.16) failures.push(id + " did not reach surface: " + minY.toFixed(3));
  }

  // 7f. strong benthic / eels / schooling / deep-sea overrides
  for (const id of ["huangsang", "qingshiyu", "shiyouyu", "shatangli", "banweixiahu", "nianyu", "qingdaofu", "zhonghuabie", "chanchu", "niqiu", "huangshan", "ribenmanli", "hongweishao"]) {
    const S = simStats([id], 60, 42)[id];
    const avg = S.sandSum / S.n;
    console.log("   benthic60", id.padEnd(14), "sandAvg=" + avg.toFixed(1) + "px", "hover%=" + (100 * S.hover / S.n).toFixed(1));
    if (avg >= 22) failures.push(id + " avg sandDelta >= 22: " + avg.toFixed(1));
  }
  for (const id of ["feiyu", "qiudaoyu", "shadingyu", "tiyu", "leiyu", "sishishen", "jinchang", "wuchang", "xukechang"]) {
    const p = ctx.YuceSwimEngine.deriveSpeciesProfile(spById[id], ctx.YUCE_STACK_BY_ID[id]);
    const S = simStats([id], 60, 42)[id];
    if (p.locomotion !== "FISH_FAST_CRUISE") failures.push(id + " not FISH_FAST_CRUISE");
    if (S.hover > 0) failures.push(id + " still hovers");
  }
  console.log("   schooling pelagics: all FISH_FAST_CRUISE, hover frames 0 checked");
  for (const id of ["yingwuluo", "tongyanyu", "yinfuyu", "jianyayu", "shenhaikuiyu", "heijukouyu", "sengmaoshuimu"]) {
    const S = simStats([id], 60, 42)[id];
    console.log("   deep60", id.padEnd(14), "avgSpd=" + (S.spd / S.n).toFixed(1), "minY=" + S.minY.toFixed(3));
    if (id !== "sengmaoshuimu" && S.spd / S.n > 30) failures.push(id + " too fast");
  }
  {
    const S = simStats(["sengmaoshuimu"], 60, 42).sengmaoshuimu;
    const eng = new ctx.YuceSwimEngine.SwimEngine({ width: 1200, height: 700, depth: 360, seed: 42 });
    eng.addFish(spById.sengmaoshuimu, ctx.YUCE_STACK_BY_ID.sengmaoshuimu);
    let sum = 0; for (let t = 0; t < 3600; t++) { eng.step(1 / 60); sum += eng.fish[0].y / 700; }
    console.log("   sengmaoshuimu avgY=" + (sum / 3600).toFixed(3));
    if (sum / 3600 > 0.19) failures.push("sengmaoshuimu not at surface");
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
