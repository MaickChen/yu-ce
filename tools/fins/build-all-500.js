#!/usr/bin/env node
// Phase 2: Biologically accurate, unified semi-transparent pixel fins for ALL 500 species in stack-data.js.
// - Preserves hand-crafted Phase 1 showcase species (lanqijinqiang, jiyu, haima) from orig-3.json
// - Classifies every species by real biological taxonomy & locomotion mode
// - Measures each species' exact 3D voxel geometry so every fin attaches flush with zero clipping
// - Explicitly marks biologically finless invertebrates with mode: "none"
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const kit = require("./fin-kit");

const REPO = path.resolve(__dirname, "../..");
const STACK_PATH = path.join(REPO, "stack-data.js");
const ORIG3_PATH = path.join(__dirname, "orig-3.json");
const BASELINE_500 = path.join(REPO, "tools/refurb/baseline/stacks-500.json");
const ORIG500_BACKUP = path.join(__dirname, "orig-500-slices.json");

function loadAllContext() {
  const ctx = {};
  ctx.window = ctx;
  ctx.globalThis = ctx;
  ctx.self = ctx;
  for (const f of ["species-extra.js", "fish.js", "stack-data.js", "locomotion-overrides.js", "swim-engine.js", "sprite-stack.js"]) {
    vm.runInNewContext(fs.readFileSync(path.join(REPO, f), "utf8"), ctx);
  }
  const spById = {};
  for (const s of [...(ctx.YUCE_SPECIES || []), ...(ctx.YUCE_SPECIES_EXTRA || [])]) spById[s.id] = s;
  return {
    stacks: ctx.YUCE_STACKS,
    byId: ctx.YUCE_STACK_BY_ID,
    spById,
    overrides: ctx.YUCE_LOCOMOTION_OVERRIDES || {},
    Swim: ctx.YuceSwimEngine,
    Stack: ctx.YuceStack,
  };
}

function getCleanSlicesMap(stacks) {
  // Maintain an idempotent backup of original pre-fin slices so re-running build-all-500.js is 100% deterministic
  let orig3 = fs.existsSync(ORIG3_PATH) ? JSON.parse(fs.readFileSync(ORIG3_PATH, "utf8")) : {};
  if (fs.existsSync(ORIG500_BACKUP)) {
    const map = JSON.parse(fs.readFileSync(ORIG500_BACKUP, "utf8"));
    for (const k of Object.keys(orig3)) map[k] = orig3[k];
    return map;
  }
  const map = {};
  for (const st of stacks) {
    map[st.id] = orig3[st.id] || st.slices;
  }
  fs.writeFileSync(ORIG500_BACKUP, JSON.stringify(map));
  return map;
}

function padTopLayers(slices, targetLayers, width, height) {
  const out = slices.slice();
  const capped = Math.min(30, targetLayers);
  const emptyRow = ".".repeat(width);
  while (out.length < capped) out.push(Array(height).fill(emptyRow));
  return out;
}

/**
 * Measure exact 3D voxel geometry of a species' solid body (yWidth >= 2 or full bbox).
 */
function measureBody(slices, W, H) {
  const L = slices.length;
  let xMin = W, xMax = -1, yMin = H, yMax = -1, zMin = L, zMax = -1;
  const col = new Array(W);
  for (let x = 0; x < W; x++) {
    let cZMin = L, cZMax = -1, cYLo = H, cYHi = -1, maxYW = 0;
    let solidZMin = L, solidZMax = -1;
    for (let z = 0; z < L; z++) {
      let yw = 0, yLo = H, yHi = -1;
      const sl = slices[z];
      for (let y = 0; y < H; y++) {
        if (sl[y][x] !== ".") {
          yw++;
          if (y < yLo) yLo = y;
          if (y > yHi) yHi = y;
        }
      }
      if (yw > 0) {
        if (z < cZMin) cZMin = z;
        if (z > cZMax) cZMax = z;
        if (yLo < cYLo) cYLo = yLo;
        if (yHi > cYHi) cYHi = yHi;
        if (yw > maxYW) maxYW = yw;
        if (yw >= 3) {
          if (z < solidZMin) solidZMin = z;
          if (z > solidZMax) solidZMax = z;
        }
      }
    }
    col[x] = { zMin: cZMin, zMax: cZMax, yLo: cYLo, yHi: cYHi, maxYW, solidZMin, solidZMax };
    if (cZMax >= 0) {
      if (x < xMin) xMin = x;
      if (x > xMax) xMax = x;
      if (cYLo < yMin) yMin = cYLo;
      if (cYHi > yMax) yMax = cYHi;
      if (cZMin < zMin) zMin = cZMin;
      if (cZMax > zMax) zMax = cZMax;
    }
  }
  if (xMax < xMin) { xMin = 0; xMax = W - 1; yMin = 0; yMax = H - 1; zMin = 0; zMax = L - 1; }
  const yCenter = Math.round((yMin + yMax) * 0.5);

  // Find solid body start (tail peduncle) where maxYW >= 3
  let solidXMin = xMin, solidXMax = xMax, maxBodyW = 1, widestX = Math.round((xMin + xMax) * 0.5);
  for (let x = xMin; x <= xMax; x++) {
    if (col[x].maxYW >= 3) { solidXMin = x; break; }
  }
  for (let x = xMax; x >= xMin; x--) {
    if (col[x].maxYW >= 3) { solidXMax = x; break; }
  }
  for (let x = xMin; x <= xMax; x++) {
    if (col[x].maxYW > maxBodyW) { maxBodyW = col[x].maxYW; widestX = x; }
  }
  return { W, H, L, xMin, xMax, yMin, yMax, zMin, zMax, yCenter, solidXMin, solidXMax, maxBodyW, widestX, col };
}

/**
 * Classify species into biological fin archetype.
 */
function classifySpecies(st, sp, loc) {
  const n = st.name || "";
  const id = st.id || "";

  // 1) Biologically finless invertebrates & non-finned animals
  const finlessLocs = new Set([
    "CRAB_SIDEWAYS", "BIVALVE_REST", "BENTHIC_CRAWL",
    "SHRIMP_CRAWL_DART", "JELLYFISH_PULSE", "SESSILE_SWAY", "OTTER_SURFACE",
  ]);
  if (finlessLocs.has(loc)) {
    return { archetype: "none", reason: loc };
  }
  if (/章鱼|蛸|鹦鹉螺|水蛭|蝾螈|海蛇|海鬣蜥|蛙|蟾蜍|海獭/.test(n) && !/小飞象/.test(n)) {
    return { archetype: "none", reason: "finless_nonfish" };
  }

  // 2) Cephalopods WITH real translucent mantle fins (squid, cuttlefish, dumbo octopus)
  if (loc === "CEPHALOPOD_JET" || /乌贼|鱿鱼|墨鱼|枪乌贼|小飞象/.test(n)) {
    return { archetype: "cephalopod", mode: "cephalopod_fin" };
  }

  // 3) Special species with dedicated morphology & animation
  if (loc === "SEAHORSE_UPRIGHT" || /海马|海龙/.test(n)) {
    return { archetype: "seahorse", mode: "seahorse_dorsal" };
  }
  if (loc === "FLATFISH_UNDULATE" || /比目|牙鲆|鲽|鲆|鳎|龙利|多宝鱼/.test(n)) {
    return { archetype: "flatfish", mode: "flatfish_margin" };
  }
  if (loc === "RAY_FLAP" || /鳐|魟|鲼|蝠鲼/.test(n)) {
    return { archetype: "ray", mode: "ray_wing" };
  }
  if (/翻车鱼/.test(n)) {
    return { archetype: "sunfish", mode: "sunfish_oar" };
  }
  if (loc === "CETACEAN_FLUKE" || /鲸|海豚|江豚|海牛|儒艮/.test(n)) {
    const noDorsal = /白鲸|独角鲸|江豚|露脊鲸|弓头鲸|灰鲸|海牛|儒艮/.test(n);
    const tallDorsal = /虎鲸/.test(n);
    return { archetype: "cetacean", mode: "cetacean_fluke", noDorsal, tallDorsal };
  }
  if (loc === "PINNIPED_SWIM" || /海豹|海狮|海象|海狗/.test(n)) {
    return { archetype: "flipper_animal", mode: "standard", kind: "pinniped" };
  }
  if ((loc === "RIGID_PADDLE" || /海龟|棱皮龟|鳖|龟|^玳瑁$/.test(n)) && !/石斑/.test(n)) {
    const seaTurtle = /海龟|玳瑁|棱皮龟/.test(n);
    return { archetype: "flipper_animal", mode: "standard", kind: seaTurtle ? "seaturtle" : "turtle" };
  }
  if (/鲨/.test(n)) {
    return { archetype: "shark", mode: "standard" };
  }
  if (/狮子鱼|蓑鲉|毒鲉|石头鱼|平鲉|菖鲉|蝎子鱼/.test(n)) {
    return { archetype: "lionfish", mode: "standard", ornate: /狮子鱼|蓑鲉/.test(n) };
  }
  if (/旗鱼|枪鱼|剑鱼/.test(n) && !/金枪鱼/.test(n)) {
    return { archetype: "billfish", mode: "standard", sail: /旗鱼/.test(n) };
  }
  if (loc === "EEL_ANGUILIFORM" || loc === "GARDEN_EEL" || /鳗|鳝|带鱼|泥鳅|副鳅/.test(n)) {
    if (/雀鳝|颚针鱼/.test(n)) {
      // Gar (雀鳝) is a bony fish, not an eel!
      return { archetype: "bony", mode: "standard", dorsalStyle: "single", caudalStyle: "rounded", pecStyle: "fan" };
    }
    return { archetype: "eel", mode: "standard", noPec: /花园鳗|黄鳝|绿海鳝|五彩鳗/.test(n) };
  }

  // 4) Standard bony fish — match dorsal, caudal, and pectoral style to real taxonomy
  let dorsalStyle = "single";
  let caudalStyle = "forked";
  let pecStyle = "fan";

  // Dual dorsal families: tunas, mackerels, jacks, trevallies, barracudas, mullets, bass/perch, croakers, gobies, cod, cobia, salmon
  if (
    loc === "FISH_FAST_CRUISE" ||
    /金枪鱼|鲣|鲅|马鲛|鲐|鲭|竹荚|鲹|鰤|军曹|海狼|梭鱼|鲈|鳜|黄鱼|黄花鱼|鮸|梅童|虾虎|鳕|马鲅|鲻|鯻|狗母|飞鱼|鱵/.test(n)
  ) {
    dorsalStyle = "dual";
  }
  if (/金枪鱼|鲣|鲅|马鲛|鲐|鲭|鲹|鰤|鲯鳅|军曹|飞鱼|虱目鱼/.test(n)) {
    pecStyle = "sickle";
  }

  // Caudal fin shape by biological family
  if (/鲫鱼|金鱼|斗鱼|石斑|东星斑|老鼠斑|龙胆|河豚|刺豚|箱豚|箱鲀|马面鲀|炮弹|鳞鲀|鮟鱇|麒麟|虾虎|黑鱼|乌鳢|黄颡|鲶|鮠|鲿|雀鳝|小丑|隆头|苏眉|神仙|鳜|太阳鱼|罗非|鹦鹉鱼|灯笼鱼|躄鱼/.test(n) || loc === "RIGID_FIN_FISH") {
    caudalStyle = "rounded";
  } else if (/鲷|笛鲷|红杉|金线鱼|黄鱼|黄花鱼|鳕|鲈|鲅|鲻|梭鱼|狗鱼|白斑狗鱼|哲罗|鲑|鳟|三文鱼|香鱼|银鱼|柳叶鱼|秋刀鱼/.test(n)) {
    caudalStyle = /鲑|鳟|三文鱼|秋刀鱼|香鱼|银鱼|鲷|金线/.test(n) ? "forked" : "truncate";
  } else if (/鲟/.test(n)) {
    caudalStyle = "heterocercal";
  } else {
    caudalStyle = "forked";
  }

  return { archetype: "bony", mode: "standard", dorsalStyle, caudalStyle, pecStyle };
}

/**
 * Build a paired articulated pectoral fin sprite (sickle, fan, feather, flipper, ear).
 */
function buildPectoralFin(g, style, opts) {
  opts = opts || {};
  const bodyLen = Math.max(12, g.solidXMax - g.solidXMin + 1);
  const bodyH = Math.max(6, g.zMax - g.zMin + 1);
  const halfW = Math.max(2, (g.maxBodyW - 1) * 0.5);

  // Anchor behind gill cover (~68-74% from tail to snout)
  const anchorFrac = opts.anchorFrac != null ? opts.anchorFrac : (style === "flipper" ? 0.66 : 0.72);
  const anchorX = Math.round(g.solidXMin + bodyLen * anchorFrac);
  const col = g.col[Math.max(0, Math.min(g.W - 1, anchorX))] || { maxYW: g.maxBodyW, zMin: g.zMin, zMax: g.zMax };
  const localHalfW = Math.max(1.8, (col.maxYW > 0 ? col.maxYW : g.maxBodyW) * 0.5 - 0.6);
  const offsetY = Math.max(1.8, Math.min(halfW + 0.3, localHalfW));
  const zFrac = opts.zFrac != null ? opts.zFrac : 0.33;
  const anchorZ = Math.max(1, Math.min(g.L - 3, (col.zMin < g.L ? col.zMin : g.zMin) + bodyH * zFrac));

  let pecW, pecH, pivX, pivY = 1, thickness = 2, restAngle = 0.08, maxSweep = 0.52;
  let grid;

  if (style === "sickle") {
    pecW = Math.max(11, Math.min(19, Math.round(bodyLen * 0.30)));
    pecH = Math.max(8, Math.min(14, Math.round(bodyLen * 0.22)));
    pivX = pecW - 3;
    thickness = bodyH >= 14 ? 3 : 2;
    restAngle = 0.05;
    grid = kit.createGrid(pecW, pecH);
    for (let y = 1; y < pecH; y++) {
      const t = y / (pecH - 1);
      const leadX = pivX + 1.5 - Math.pow(t, 1.15) * (pecW - 4.2);
      const trailX = pivX - Math.max(2.6, pecW * 0.24) - Math.pow(t, 0.82) * (pecW * 0.50) + Math.sin(t * Math.PI) * 1.4;
      for (let x = 0; x < pecW; x++) {
        if (x >= trailX && x <= leadX) grid[y][x] = "m";
      }
    }
  } else if (style === "feather") {
    // Ornate wide lionfish pectoral fan!
    pecW = Math.max(14, Math.min(20, Math.round(bodyLen * 0.38)));
    pecH = Math.max(12, Math.min(17, Math.round(bodyLen * 0.32)));
    pivX = Math.round(pecW * 0.72);
    thickness = 2;
    restAngle = 0.14;
    grid = kit.createGrid(pecW, pecH);
    for (let y = 1; y < pecH; y++) {
      for (let x = 0; x < pecW; x++) {
        const dx = x - pivX, dy = y - pivY;
        const r = Math.hypot(dx * 0.85, dy * 0.95);
        const ang = Math.atan2(dy, dx);
        const rayMod = 0.88 + 0.14 * Math.sin(ang * 14);
        const maxR = (pecH - 1.5) * rayMod;
        if (ang >= 0.92 && ang <= 2.82 && r <= maxR && r >= 0.8) grid[y][x] = "m";
      }
    }
  } else if (style === "flipper") {
    // Marine mammal / sea turtle hydrofoil flipper
    const scaleM = opts.longFlipper ? 0.34 : 0.26;
    pecW = Math.max(10, Math.min(20, Math.round(bodyLen * scaleM)));
    pecH = Math.max(7, Math.min(14, Math.round(bodyLen * (opts.longFlipper ? 0.26 : 0.18))));
    pivX = pecW - 3;
    thickness = 2;
    restAngle = 0.04;
    maxSweep = 0.30;
    grid = kit.createGrid(pecW, pecH);
    for (let y = 1; y < pecH; y++) {
      const t = y / (pecH - 1);
      const leadX = pivX + 1.4 - Math.pow(t, 1.08) * (pecW - 4.0);
      const trailX = pivX - Math.max(3.0, pecW * 0.30) - Math.pow(t, 0.78) * (pecW * 0.45);
      for (let x = 0; x < pecW; x++) {
        if (x >= trailX && x <= leadX) grid[y][x] = "m";
      }
    }
  } else if (style === "ear") {
    pecW = 7; pecH = 6; pivX = 5; thickness = 2; restAngle = 0.10;
    grid = kit.createGrid(pecW, pecH);
    for (let y = 1; y < pecH; y++) {
      for (let x = 0; x < pecW; x++) {
        const dx = x - pivX, dy = y - pivY;
        const r = Math.hypot(dx * 0.9, dy * 1.05);
        const ang = Math.atan2(dy, dx);
        if (ang >= 1.1 && ang <= 2.8 && r <= 4.6 && r >= 0.6) grid[y][x] = "m";
      }
    }
  } else {
    // Classic rounded fan pectoral fin
    pecW = Math.max(9, Math.min(16, Math.round(bodyLen * 0.27)));
    pecH = Math.max(7, Math.min(13, Math.round(bodyLen * 0.22)));
    pivX = Math.round(pecW * 0.72);
    thickness = bodyH >= 14 ? 3 : 2;
    restAngle = 0.10;
    grid = kit.createGrid(pecW, pecH);
    for (let y = 1; y < pecH; y++) {
      for (let x = 0; x < pecW; x++) {
        const dx = x - pivX, dy = y - pivY;
        const r = Math.hypot(dx * 0.88, dy * 1.0);
        const ang = Math.atan2(dy, dx);
        const maxR = (pecH - 1.4) - Math.abs(ang - 1.95) * 1.4;
        if (ang >= 1.02 && ang <= 2.75 && r <= maxR && r >= 0.8) grid[y][x] = "m";
      }
    }
  }

  const styled = kit.styleFinGrid(grid, pivX, pivY, {
    rootSide: "top",
    rootHalfW: Math.max(1.8, pecW * 0.18),
    raySpacing: style === "feather" ? 0.18 : 0.25,
    lightDist: Math.max(2.5, pecH * 0.3),
  });

  return {
    style: style === "feather" ? "fan" : style,
    anchorX,
    anchorY: g.yCenter,
    offsetY: Math.round(offsetY * 10) / 10,
    anchorZ: Math.round(anchorZ * 10) / 10,
    pivotX: pivX,
    pivotY: pivY,
    width: pecW,
    height: pecH,
    thickness,
    restAngle,
    maxSweep,
    grid: styled,
  };
}

/**
 * Build biologically matched caudal fin layers (forked, rounded, truncate, heterocercal, fluke_horiz).
 */
function buildCaudalFin(st, g, style) {
  if (style === "none") return { style: "none", layers: [] };

  // Horizontal whale/dolphin/dugong fluke (extends in ±Y, NOT ±Z!)
  if (style === "fluke_horiz") {
    const tailX = Math.max(1, g.xMin + 2);
    const flukeLen = Math.max(7, Math.min(13, Math.round((g.xMax - g.xMin) * 0.16)));
    const flukeHalfW = Math.max(6, Math.min(10, Math.floor(g.H * 0.45)));
    const x0 = Math.max(0, tailX - flukeLen + 3);
    const x1 = Math.min(g.W - 1, x0 + flukeLen - 1);
    const zMid = Math.round((g.zMin + g.zMax) * 0.46);
    const yLo = Math.max(0, g.yCenter - flukeHalfW);
    const yHi = Math.min(g.H - 1, g.yCenter + flukeHalfW);
    const w = x1 - x0 + 1, h = yHi - yLo + 1;
    const grid = kit.createGrid(w, h);
    for (let yi = 0; yi < h; yi++) {
      const dy = Math.abs((yLo + yi) - g.yCenter);
      const u = dy / Math.max(1, flukeHalfW);
      if (u > 1.02) continue;
      const leadX = (w - 1) - Math.pow(u, 0.92) * (w * 0.72);
      const trailX = (w * 0.34) - Math.pow(u, 1.15) * (w * 0.34) + (dy <= 1 ? 1.2 : 0);
      for (let xi = 0; xi < w; xi++) {
        if (xi >= trailX && xi <= leadX) grid[yi][xi] = "m";
      }
    }
    const styled = kit.styleFinGrid(grid, w - 1, g.yCenter - yLo, { rootSide: "right", raySpacing: 0.30, lightDist: 3.5 });
    const layers = [];
    for (const dz of [0, 1]) {
      const z = zMid + dz;
      if (z >= 0 && z < st.layers) layers.push({ z, x0, y0: yLo, rows: styled });
    }
    return { style: "fluke_horiz", layers };
  }

  const pedX = Math.max(6, Math.min(g.solidXMin + 1, Math.round(g.xMin + (g.xMax - g.xMin) * 0.25)));
  const xMin = Math.max(0, pedX - Math.max(8, Math.min(15, Math.round((g.xMax - g.xMin) * 0.22))));
  const xMax = pedX;
  const tailLen = Math.max(6, xMax - xMin);
  const zMid = (g.zMin + g.zMax) * 0.5;
  const halfH = Math.max(5.5, Math.min((st.layers - 2) * 0.45, (g.zMax - g.zMin) * 0.48));
  const zMin = Math.max(0, Math.floor(zMid - halfH));
  const zMax = Math.min(st.layers - 1, Math.ceil(zMid + halfH));

  const layers = kit.buildMedianFinLayers(st, {
    xMin, xMax, zMin, zMax, yCenter: g.yCenter, yThickness: 1,
    rayOrigin: [xMax + 1, zMid],
    rootFn: (x, z) => x >= xMax - 1 && Math.abs(z - zMid) <= Math.max(2.5, halfH * 0.35),
    fillFn: (x, z) => {
      const dx = xMax - x; // 0 at peduncle, tailLen at tip
      const dz = z - zMid;
      if (dx < 0) return ".";
      if (style === "forked") {
        const u = Math.abs(dz) / Math.max(1, halfH);
        if (u > 1.02) return ".";
        const leadX = xMax + 0.3 - Math.pow(u, 0.88) * (tailLen * 0.86);
        const trailX = (xMax - tailLen * 0.36) - Math.pow(u, 1.12) * (tailLen * 0.64);
        return x >= trailX && x <= leadX ? "m" : ".";
      }
      if (style === "heterocercal") {
        // Shark / sturgeon: upper lobe noticeably longer & taller than lower lobe!
        const isUpper = dz >= 0;
        const lobeH = isUpper ? halfH * 1.12 : halfH * 0.72;
        const lobeLen = isUpper ? tailLen * 1.05 : tailLen * 0.62;
        const u = Math.abs(dz) / Math.max(1, lobeH);
        if (u > 1.02) return ".";
        const leadX = xMax + 0.4 - Math.pow(u, 0.88) * (lobeLen * 0.82);
        const trailX = (xMax - tailLen * 0.35) - Math.pow(u, 1.1) * (lobeLen * 0.65);
        return x >= trailX && x <= leadX ? "m" : ".";
      }
      if (style === "truncate") {
        const curH = Math.max(2.0, halfH * 0.28) + Math.pow(dx / tailLen, 0.75) * (halfH * 0.72);
        const maxDx = tailLen * (0.96 - 0.08 * Math.pow(Math.abs(dz) / Math.max(1, halfH), 2));
        return Math.abs(dz) <= curH && dx <= maxDx ? "m" : ".";
      }
      // rounded
      const curH = Math.max(2.2, halfH * 0.30) + Math.pow(dx / tailLen, 0.72) * (halfH * 0.72);
      const u = dz / Math.max(1, halfH * 1.02);
      const maxDx = tailLen * Math.sqrt(Math.max(0, 1 - u * u * 0.90));
      return Math.abs(dz) <= curH && dx <= maxDx ? "m" : ".";
    },
  });
  return { style, layers };
}

/**
 * Build dorsal fin layers (single, dual, spiny, tall, ribbon, cetacean_curved, cetacean_tall).
 */
function buildDorsalFin(st, g, style) {
  if (style === "none") return { style: "none", layers: [] };
  const bodyLen = Math.max(10, g.solidXMax - g.solidXMin + 1);
  const topZAt = (x) => {
    const c = g.col[Math.max(0, Math.min(g.W - 1, Math.round(x)))];
    return c && c.solidZMax >= 0 ? c.solidZMax : (c && c.zMax >= 0 ? c.zMax : Math.round(g.zMax * 0.85));
  };

  const xStart = Math.round(g.solidXMin + bodyLen * (style === "ribbon" ? 0.06 : 0.16));
  const xEnd = Math.round(g.solidXMin + bodyLen * (style === "ribbon" ? 0.84 : style === "tall" ? 0.78 : 0.72));
  let maxBodyTop = 0;
  for (let x = xStart; x <= xEnd; x++) maxBodyTop = Math.max(maxBodyTop, topZAt(x));
  const finH = style === "tall" ? 8 : style === "spiny" ? 7 : style === "ribbon" ? 3 : 5;
  const zMin = Math.max(1, maxBodyTop - 5);
  const zMax = Math.min(st.layers - 1, maxBodyTop + finH);

  const layers = kit.buildMedianFinLayers(st, {
    xMin: xStart, xMax: xEnd, zMin, zMax, yCenter: g.yCenter, yThickness: 1,
    rayOrigin: [(xStart + xEnd) * 0.5, zMin],
    rootFn: (x, z) => z <= topZAt(x) + 1,
    fillFn: (x, z) => {
      const base = topZAt(x);
      if (z < base) return ".";
      const t = (xEnd - x) / Math.max(1, xEnd - xStart); // 0 at front, 1 at rear
      if (style === "dual") {
        // 1st dorsal: t in [0.02, 0.48], 2nd dorsal: t in [0.58, 0.96]
        if (t >= 0.02 && t <= 0.48) {
          const u = (t - 0.02) / 0.46;
          const h = Math.sin(Math.pow(u, 0.55) * Math.PI) * Math.min(finH + 1.2, st.layers - 1 - base);
          return z <= base + h ? "m" : ".";
        }
        if (t >= 0.58 && t <= 0.96) {
          const u = (t - 0.58) / 0.38;
          const h = Math.sin(Math.pow(u, 0.62) * Math.PI) * Math.min(finH * 0.82, st.layers - 1 - base);
          return z <= base + h ? "m" : ".";
        }
        return ".";
      }
      if (style === "spiny") {
        // Dramatic lionfish venomous dorsal spines!
        const env = Math.sin(Math.pow(t, 0.58) * Math.PI);
        const spine = (x % 3 === 0) ? 1.0 : (x % 3 === 1 ? 0.62 : 0.42);
        const h = env * spine * Math.min(finH + 1, st.layers - 1 - base);
        return z <= base + h ? "m" : ".";
      }
      if (style === "tall") {
        // Sailfish / tall fin
        const h = Math.sin(Math.pow(t, 0.48) * Math.PI) * Math.min(finH, st.layers - 1 - base);
        return z <= base + h ? "m" : ".";
      }
      if (style === "cetacean_tall" || style === "cetacean_curved") {
        // Orca tall dorsal or dolphin/whale curved dorsal near mid-back
        if (t < 0.28 || t > 0.62) return ".";
        const u = (t - 0.28) / 0.34;
        const peak = style === "cetacean_tall" ? 7.5 : 4.2;
        const h = Math.sin(Math.pow(u, 0.52) * Math.PI) * Math.min(peak, st.layers - 1 - base);
        return z <= base + h ? "m" : ".";
      }
      if (style === "ribbon") {
        const h = (0.45 + 0.55 * Math.sin(t * Math.PI)) * Math.min(finH, st.layers - 1 - base);
        return z <= base + h ? "m" : ".";
      }
      // single continuous arched dorsal fin
      const h = Math.sin(Math.pow(t, 0.62) * Math.PI) * Math.min(finH, st.layers - 1 - base);
      return z <= base + h ? "m" : ".";
    },
  });
  return { style: style.startsWith("cetacean") ? "single" : style, layers };
}

/**
 * Build proportional anal & paired pelvic fins.
 */
function buildVentralFins(st, g, includePelvic) {
  const bodyLen = Math.max(10, g.solidXMax - g.solidXMin + 1);
  const botZAt = (x) => {
    const c = g.col[Math.max(0, Math.min(g.W - 1, Math.round(x)))];
    return c && c.solidZMin < g.L ? c.solidZMin : (c && c.zMin < g.L ? c.zMin : g.zMin);
  };

  // Anal fin
  const aStart = Math.round(g.solidXMin + bodyLen * 0.14);
  const aEnd = Math.round(g.solidXMin + bodyLen * 0.38);
  const analLayers = kit.buildMedianFinLayers(st, {
    xMin: aStart, xMax: aEnd, zMin: 0, zMax: Math.min(st.layers - 1, g.zMin + 7), yCenter: g.yCenter, yThickness: 1,
    rayOrigin: [(aStart + aEnd) * 0.5, g.zMin + 5],
    rootFn: (x, z) => z >= botZAt(x) - 1,
    fillFn: (x, z) => {
      const base = botZAt(x);
      if (z > base) return ".";
      const t = (aEnd - x) / Math.max(1, aEnd - aStart);
      const h = Math.sin(Math.pow(t, 0.65) * Math.PI) * Math.min(4.2, base);
      return z >= base - h ? "m" : ".";
    },
  });

  // Paired pelvic fins
  const pelvicLayers = [];
  if (includePelvic) {
    const pStart = Math.round(g.solidXMin + bodyLen * 0.48);
    const pEnd = Math.round(g.solidXMin + bodyLen * 0.64);
    const yOff = Math.max(1, Math.min(2, Math.floor(g.maxBodyW * 0.22)));
    for (const py of [g.yCenter - yOff, g.yCenter + yOff]) {
      if (py < 0 || py >= g.H) continue;
      pelvicLayers.push(...kit.buildMedianFinLayers(st, {
        xMin: pStart, xMax: pEnd, zMin: 0, zMax: Math.min(st.layers - 1, g.zMin + 6), yCenter: py, yThickness: 1,
        rayOrigin: [pEnd, g.zMin + 4],
        rootFn: (x, z) => z >= botZAt(x) - 1,
        fillFn: (x, z) => {
          const base = botZAt(x);
          if (z > base) return ".";
          const t = (pEnd - x) / Math.max(1, pEnd - pStart);
          const h = Math.sin(Math.pow(t, 0.7) * Math.PI) * Math.min(3.2, base);
          return z >= base - h ? "m" : ".";
        },
      }));
    }
  }
  return {
    anal: { style: "rounded", layers: analLayers },
    pelvic: { style: "paired", layers: pelvicLayers },
  };
}

/**
 * Special builder: Flatfish continuous marginal undulating fins around the flat body rim.
 */
function buildFlatfishFins(st, g, colors) {
  const zMid = Math.round((g.zMin + g.zMax) * 0.5);
  const marginLayers = [];
  // Wrap translucent marginal fin 2-3 voxels outside the outer ±Y rim of the flat body
  const x0 = Math.max(1, g.xMin + 2), x1 = Math.min(g.W - 2, g.xMax - 3);
  const w = x1 - x0 + 1;
  const grid = kit.createGrid(w, g.H);
  for (let x = x0; x <= x1; x++) {
    const c = g.col[x];
    if (!c || c.yHi < c.yLo) continue;
    const t = (x - x0) / Math.max(1, w - 1);
    const rim = Math.max(1, Math.round(2.4 * Math.sin(t * Math.PI)));
    for (let d = 1; d <= rim; d++) {
      if (c.yLo - d >= 0) grid[c.yLo - d][x - x0] = d === rim ? "e" : "m";
      if (c.yHi + d < g.H) grid[c.yHi + d][x - x0] = d === rim ? "e" : "m";
    }
  }
  const rows = kit.gridToStrings(grid);
  for (const dz of [0, 1]) {
    const z = zMid + dz;
    if (z >= 0 && z < st.layers) marginLayers.push({ z, x0, y0: 0, rows });
  }
  const caudal = buildCaudalFin(st, g, "rounded");
  const pec = buildPectoralFin(g, "fan", { anchorFrac: 0.68, zFrac: 0.55 });
  st.fins = {
    version: 1,
    meta: Object.assign({ mode: "flatfish_margin" }, colors.meta),
    palette: colors.palette,
    pectoral: pec,
    dorsal: { style: "ribbon", layers: marginLayers },
    caudal,
  };
}

/**
 * Special builder: Rays & stingrays — broad translucent wing pectoral margins + pelvic lobes.
 */
function buildRayFins(st, g, colors) {
  const zMid = Math.round((g.zMin + g.zMax) * 0.5);
  const x0 = Math.max(1, Math.round(g.xMin + (g.xMax - g.xMin) * 0.28));
  const x1 = Math.min(g.W - 2, g.xMax - 2);
  const w = x1 - x0 + 1;
  const grid = kit.createGrid(w, g.H);
  for (let x = x0; x <= x1; x++) {
    const c = g.col[x];
    if (!c || c.yHi < c.yLo) continue;
    const t = (x - x0) / Math.max(1, w - 1);
    const rim = Math.max(1, Math.round(2.6 * Math.sin(t * Math.PI)));
    for (let d = 1; d <= rim; d++) {
      if (c.yLo - d >= 0) grid[c.yLo - d][x - x0] = d === rim ? "e" : "m";
      if (c.yHi + d < g.H) grid[c.yHi + d][x - x0] = d === rim ? "e" : "m";
    }
  }
  const wingLayers = [];
  const rows = kit.gridToStrings(grid);
  for (const dz of [0, 1]) {
    const z = zMid + dz;
    if (z >= 0 && z < st.layers) wingLayers.push({ z, x0, y0: 0, rows });
  }
  st.fins = {
    version: 1,
    meta: Object.assign({ mode: "ray_wing" }, colors.meta),
    palette: colors.palette,
    dorsal: { style: "ribbon", layers: wingLayers },
    caudal: { style: "none", layers: [] },
  };
}

/**
 * Special builder: Sunfish (翻车鱼) — iconic tall upper dorsal & lower anal rowing paddles!
 */
function buildSunfishFins(st, g, colors) {
  const xStart = Math.round(g.solidXMin + (g.solidXMax - g.solidXMin) * 0.14);
  const xEnd = Math.round(g.solidXMin + (g.solidXMax - g.solidXMin) * 0.44);
  const dorsal = kit.buildMedianFinLayers(st, {
    xMin: xStart, xMax: xEnd, zMin: Math.max(0, g.zMax - 6), zMax: st.layers - 1, yCenter: g.yCenter, yThickness: 1,
    rayOrigin: [(xStart + xEnd) * 0.5, g.zMax - 4],
    rootFn: (x, z) => z <= g.zMax - 2,
    fillFn: (x, z) => {
      const t = (xEnd - x) / Math.max(1, xEnd - xStart);
      const maxZ = (g.zMax - 2) + Math.sin(Math.pow(t, 0.55) * Math.PI) * (st.layers - g.zMax + 1.5);
      return z >= g.zMax - 3 && z <= maxZ ? "m" : ".";
    },
  });
  const anal = kit.buildMedianFinLayers(st, {
    xMin: xStart, xMax: xEnd, zMin: 0, zMax: Math.min(st.layers - 1, g.zMin + 6), yCenter: g.yCenter, yThickness: 1,
    rayOrigin: [(xStart + xEnd) * 0.5, g.zMin + 4],
    rootFn: (x, z) => z >= g.zMin + 2,
    fillFn: (x, z) => {
      const t = (xEnd - x) / Math.max(1, xEnd - xStart);
      const minZ = (g.zMin + 2) - Math.sin(Math.pow(t, 0.55) * Math.PI) * (g.zMin + 2.5);
      return z <= g.zMin + 3 && z >= minZ ? "m" : ".";
    },
  });
  const pec = buildPectoralFin(g, "fan", { anchorFrac: 0.62, zFrac: 0.45 });
  st.fins = {
    version: 1,
    meta: Object.assign({ mode: "sunfish_oar" }, colors.meta),
    palette: colors.palette,
    pectoral: pec,
    dorsal: { style: "tall", layers: dorsal },
    caudal: { style: "none", layers: [] },
    anal: { style: "tall", layers: anal },
  };
}

/**
 * Special builder: Cephalopods (squid/cuttlefish/dumbo octopus) — translucent lateral mantle fins!
 */
function buildCephalopodFins(st, g, colors) {
  const zMid = Math.round((g.zMin + g.zMax) * 0.5);
  const bodyLen = Math.max(8, g.xMax - g.xMin + 1);
  // Mantle fins sit toward the rear mantle (low x) or sides
  const x0 = Math.max(1, g.xMin + 1);
  const x1 = Math.min(g.W - 2, Math.round(g.xMin + bodyLen * 0.55));
  const w = Math.max(2, x1 - x0 + 1);
  const grid = kit.createGrid(w, g.H);
  for (let x = x0; x <= x1; x++) {
    const c = g.col[x];
    if (!c || c.yHi < c.yLo) continue;
    const t = (x - x0) / Math.max(1, w - 1);
    const rim = Math.max(1, Math.round(3.0 * Math.sin(t * Math.PI)));
    for (let d = 1; d <= rim; d++) {
      if (c.yLo - d >= 0) grid[c.yLo - d][x - x0] = d === rim ? "e" : "m";
      if (c.yHi + d < g.H) grid[c.yHi + d][x - x0] = d === rim ? "e" : "m";
    }
  }
  const rows = kit.gridToStrings(grid);
  const layers = [];
  for (const dz of [0, 1]) {
    const z = zMid + dz;
    if (z >= 0 && z < st.layers) layers.push({ z, x0, y0: 0, rows });
  }
  st.fins = {
    version: 1,
    meta: Object.assign({ mode: "cephalopod_fin" }, colors.meta),
    palette: colors.palette,
    dorsal: { style: "ribbon", layers },
    caudal: { style: "none", layers: [] },
  };
}

/**
 * Special builder: Other seahorses / seadragons (caohailong, yehailong).
 */
function buildSeahorseLikeFins(st, g, colors) {
  const zMin = Math.max(1, Math.round(g.zMin + (g.zMax - g.zMin) * 0.38));
  const zMax = Math.min(st.layers - 1, Math.round(g.zMin + (g.zMax - g.zMin) * 0.68));
  const xBack = Math.max(5, g.solidXMin);
  const dorsalLayers = kit.buildMedianFinLayers(st, {
    xMin: Math.max(0, xBack - 7), xMax: xBack + 1, zMin, zMax, yCenter: g.yCenter, yThickness: 1,
    rayOrigin: [xBack + 1, (zMin + zMax) * 0.5],
    rootFn: (x) => x >= xBack,
    fillFn: (x, z) => {
      const dx = (xBack + 1) - x;
      const u = (z - (zMin + zMax) * 0.5) / Math.max(1, (zMax - zMin) * 0.52);
      if (Math.abs(u) > 1) return ".";
      const maxDx = 7.2 * Math.sqrt(Math.max(0, 1 - u * u * 0.78));
      return dx >= 0.4 && dx <= maxDx ? "m" : ".";
    },
  });
  const pec = buildPectoralFin(g, "ear", { anchorFrac: 0.55, zFrac: 0.78 });
  st.fins = {
    version: 1,
    meta: Object.assign({ mode: "seahorse_dorsal" }, colors.meta),
    palette: colors.palette,
    pectoral: pec,
    dorsal: {
      style: "flutter",
      flutter: { freqHz: 14, waveAmpVox: 1.8, waveK: 3.6, zMin, zMax },
      layers: dorsalLayers,
    },
    caudal: { style: "none", layers: [] },
  };
}

function main() {
  const { stacks, byId, spById, overrides, Swim, Stack } = loadAllContext();
  const cleanSlices = getCleanSlicesMap(stacks);

  // First restore clean slices on all 500, then run sample-3 builders for the 3 showcase species
  const stats = {
    total: stacks.length,
    finned: 0,
    finless: 0,
    byArchetype: {},
    byCaudal: {},
    byDorsal: {},
    specials: [],
  };

  const HANDCRAFTED = new Set(["lanqijinqiang", "jiyu", "haima"]);

  for (const st of stacks) {
    if (HANDCRAFTED.has(st.id)) {
      // Keep the already-verified Phase 1 hand-crafted fins & slices!
      stats.finned++;
      const arch = st.id === "haima" ? "seahorse" : "bony";
      stats.byArchetype[arch] = (stats.byArchetype[arch] || 0) + 1;
      const cs = (st.fins && st.fins.caudal && st.fins.caudal.style) || "none";
      const ds = (st.fins && st.fins.dorsal && st.fins.dorsal.style) || "none";
      stats.byCaudal[cs] = (stats.byCaudal[cs] || 0) + 1;
      stats.byDorsal[ds] = (stats.byDorsal[ds] || 0) + 1;
      if (st.id === "haima") stats.specials.push(st.id + ":" + st.name + "(seahorse_dorsal)");
      continue;
    }

    // Restore original pre-fin slices cleanly
    const origSl = cleanSlices[st.id];
    st.slices = origSl.map((sl) => sl.slice());
    st.layers = st.slices.length;

    const sp = spById[st.id] || { id: st.id, name: st.name, group: st.group };
    const prof = Swim.deriveSpeciesProfile(sp, st);
    const loc = (overrides[st.id] && overrides[st.id].locomotion) || prof.locomotion;
    const cls = classifySpecies(st, sp, loc);

    stats.byArchetype[cls.archetype] = (stats.byArchetype[cls.archetype] || 0) + 1;

    if (cls.archetype === "none") {
      st.fins = { version: 1, meta: { mode: "none", reason: cls.reason } };
      stats.finless++;
      continue;
    }

    stats.finned++;
    const g0 = measureBody(st.slices, st.width, st.height);
    const colors = kit.deriveFinColors(st, {
      lighten: 0.36,
      edgeDarken: 0.36,
      memAlpha: 0.65,
      lightAlpha: 0.56,
      rayAlpha: 0.79,
      edgeAlpha: 0.87,
    });

    if (cls.archetype === "seahorse") {
      buildSeahorseLikeFins(st, g0, colors);
      stats.specials.push(st.id + ":" + st.name + "(seahorse_dorsal)");
    } else if (cls.archetype === "flatfish") {
      buildFlatfishFins(st, g0, colors);
      stats.specials.push(st.id + ":" + st.name + "(flatfish_margin)");
    } else if (cls.archetype === "ray") {
      buildRayFins(st, g0, colors);
      stats.specials.push(st.id + ":" + st.name + "(ray_wing)");
    } else if (cls.archetype === "sunfish") {
      if (st.layers < 28) {
        st.slices = padTopLayers(st.slices, 28, st.width, st.height);
        st.layers = st.slices.length;
      }
      buildSunfishFins(st, measureBody(st.slices, st.width, st.height), colors);
      stats.specials.push(st.id + ":" + st.name + "(sunfish_oar)");
    } else if (cls.archetype === "cephalopod") {
      buildCephalopodFins(st, g0, colors);
      stats.specials.push(st.id + ":" + st.name + "(cephalopod_fin)");
    } else if (cls.archetype === "cetacean") {
      if (!cls.noDorsal && g0.zMax >= st.layers - 3 && st.layers < 28) {
        st.slices = padTopLayers(st.slices, Math.min(30, st.layers + 3), st.width, st.height);
        st.layers = st.slices.length;
      }
      const g = measureBody(st.slices, st.width, st.height);
      const pec = buildPectoralFin(g, "flipper", { anchorFrac: 0.68, zFrac: 0.30, longFlipper: /座头鲸/.test(st.name) });
      const caudal = buildCaudalFin(st, g, "fluke_horiz");
      const dorsal = cls.noDorsal
        ? { style: "none", layers: [] }
        : buildDorsalFin(st, g, cls.tallDorsal ? "cetacean_tall" : "cetacean_curved");
      st.fins = {
        version: 1,
        meta: Object.assign({ mode: "cetacean_fluke" }, colors.meta),
        palette: colors.palette,
        pectoral: pec,
        dorsal,
        caudal,
      };
      stats.specials.push(st.id + ":" + st.name + "(cetacean_fluke" + (cls.noDorsal ? ",noDorsal" : "") + ")");
    } else if (cls.archetype === "flipper_animal") {
      const pec = buildPectoralFin(g0, "flipper", {
        anchorFrac: cls.kind === "seaturtle" ? 0.64 : 0.66,
        zFrac: 0.32,
        longFlipper: cls.kind === "seaturtle",
      });
      st.fins = {
        version: 1,
        meta: Object.assign({ mode: "standard" }, colors.meta),
        palette: colors.palette,
        pectoral: pec,
        dorsal: { style: "none", layers: [] },
        caudal: { style: "none", layers: [] },
      };
      stats.specials.push(st.id + ":" + st.name + "(" + cls.kind + "_flipper)");
    } else if (cls.archetype === "eel") {
      if (g0.zMax >= st.layers - 2 && st.layers < 28) {
        st.slices = padTopLayers(st.slices, Math.min(30, st.layers + 2), st.width, st.height);
        st.layers = st.slices.length;
      }
      const g = measureBody(st.slices, st.width, st.height);
      const dorsal = buildDorsalFin(st, g, "ribbon");
      const ventral = buildVentralFins(st, g, false);
      st.fins = {
        version: 1,
        meta: Object.assign({ mode: "standard" }, colors.meta),
        palette: colors.palette,
        dorsal,
        caudal: { style: "none", layers: [] },
        anal: ventral.anal,
      };
      if (!cls.noPec) st.fins.pectoral = buildPectoralFin(g, "ear", { anchorFrac: 0.78, zFrac: 0.40 });
      stats.specials.push(st.id + ":" + st.name + "(eel_ribbon)");
    } else {
      // Standard bony fish, sharks, lionfish, billfish
      const dorsalStyle =
        cls.archetype === "shark" ? "dual" :
        cls.archetype === "lionfish" ? "spiny" :
        cls.archetype === "billfish" ? (cls.sail ? "tall" : "dual") :
        cls.dorsalStyle;
      const caudalStyle =
        cls.archetype === "shark" ? "heterocercal" :
        cls.archetype === "lionfish" ? "rounded" :
        cls.archetype === "billfish" ? "forked" :
        cls.caudalStyle;
      const pecStyle =
        cls.archetype === "shark" ? "sickle" :
        cls.archetype === "lionfish" ? (cls.ornate ? "feather" : "fan") :
        cls.archetype === "billfish" ? "sickle" :
        cls.pecStyle;

      // Safely trim ONLY thin 1-2px legacy opaque tail & top-dorsal spine pixels on bony fish/sharks
      // so the new translucent dorsal/caudal fins shine cleanly without opaque overlap!
      const trimRegs = [];
      if (g0.solidXMin > g0.xMin + 2) {
        trimRegs.push({ xMin: 0, xMax: g0.solidXMin - 1, yMin: 0, yMax: st.height - 1, zMin: 0, zMax: st.layers - 1 });
      }
      if (g0.zMax >= 5) {
        trimRegs.push({
          xMin: g0.solidXMin, xMax: g0.solidXMax,
          yMin: Math.max(0, g0.yCenter - 1), yMax: Math.min(st.height - 1, g0.yCenter + 1),
          zMin: Math.max(0, g0.zMax - 3), zMax: st.layers - 1, maxWidthAtXZ: 2,
        });
      }
      if (trimRegs.length) {
        st.slices = kit.trimSliceRegions(st.slices, trimRegs);
      }

      // Add 3-4 headroom layers at top if body reaches near top of stack so dorsal fin is clearly visible
      const gPre = measureBody(st.slices, st.width, st.height);
      const neededTop = (dorsalStyle === "tall" || dorsalStyle === "spiny") ? 6 : 4;
      if (gPre.zMax + neededTop >= st.layers && st.layers < 30) {
        st.slices = padTopLayers(st.slices, Math.min(30, gPre.zMax + neededTop + 1), st.width, st.height);
        st.layers = st.slices.length;
      }

      const g = measureBody(st.slices, st.width, st.height);
      const pec = buildPectoralFin(g, pecStyle);
      const dorsal = buildDorsalFin(st, g, dorsalStyle);
      const caudal = buildCaudalFin(st, g, caudalStyle);
      const ventral = buildVentralFins(st, g, true);

      st.fins = {
        version: 1,
        meta: Object.assign({ mode: "standard" }, colors.meta),
        palette: colors.palette,
        pectoral: pec,
        dorsal,
        caudal,
        anal: ventral.anal,
        pelvic: ventral.pelvic,
      };
      if (cls.archetype !== "bony") {
        stats.specials.push(st.id + ":" + st.name + "(" + cls.archetype + ")");
      }
    }

    const cs = (st.fins && st.fins.caudal && st.fins.caudal.style) || "none";
    const ds = (st.fins && st.fins.dorsal && st.fins.dorsal.style) || "none";
    stats.byCaudal[cs] = (stats.byCaudal[cs] || 0) + 1;
    stats.byDorsal[ds] = (stats.byDorsal[ds] || 0) + 1;
  }

  // Validate all 500 before writing!
  let invalid = 0;
  for (const st of stacks) {
    const errs = Stack.validate(st);
    if (errs.length) {
      invalid++;
      console.error("INVALID:", st.id, errs.slice(0, 3));
    }
  }
  if (invalid > 0) throw new Error("Validation failed on " + invalid + " species!");

  // QA Batch 2 cleanup (duplicate pectoral overlays, sperm whale dorsal, static crustacean remnants)
  require("../qa-batch2-fix.js").applyBatch2(stacks);
  require("../qa-batch3-fix.js").applyBatch3(stacks);
  require("../qa-turtles-upgrade.js").applyTurtlesUpgrade(stacks);
  kit.writeCompactStackData(STACK_PATH, stacks);

  console.log("=== ALL 500 SPECIES FIN BUILD COMPLETE ===");
  console.log("Total:", stats.total, "| Finned:", stats.finned, "| Biologically finless (mode:none):", stats.finless, "| Invalid:", invalid);
  console.log("By archetype:", JSON.stringify(stats.byArchetype));
  console.log("By caudal style:", JSON.stringify(stats.byCaudal));
  console.log("By dorsal style:", JSON.stringify(stats.byDorsal));
  console.log("Special species handled individually (" + stats.specials.length + "):");
  console.log(stats.specials.join(", "));
}

main();
