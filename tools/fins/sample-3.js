#!/usr/bin/env node
// Phase 1: Craft biologically accurate semi-transparent pixel fins for the 3 showcase species:
//   1. 大西洋蓝鳍金枪鱼 (lanqijinqiang) — forked crescent tail + dual dorsal + sickle pectoral + anal/pelvic
//   2. 鲫鱼 (jiyu) — rounded tail + single continuous dorsal + fan pectoral + anal/pelvic
//   3. 线纹海马 (haima) — upright posture + rapidly fluttering fan dorsal + tiny ear-like pectoral
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const kit = require("./fin-kit");

const REPO = path.resolve(__dirname, "../..");
const STACK_PATH = path.join(REPO, "stack-data.js");
const ORIG_BACKUP = path.join(__dirname, "orig-3.json");
const TARGET_IDS = ["lanqijinqiang", "jiyu", "haima"];

function loadStacks() {
  const ctx = {};
  ctx.window = ctx;
  ctx.globalThis = ctx;
  ctx.self = ctx;
  vm.runInNewContext(fs.readFileSync(STACK_PATH, "utf8"), ctx);
  return { list: ctx.YUCE_STACKS, byId: ctx.YUCE_STACK_BY_ID };
}

function getOriginalSlices(byId) {
  if (fs.existsSync(ORIG_BACKUP)) {
    return JSON.parse(fs.readFileSync(ORIG_BACKUP, "utf8"));
  }
  const orig = {};
  for (const id of TARGET_IDS) {
    orig[id] = byId[id].slices;
  }
  fs.writeFileSync(ORIG_BACKUP, JSON.stringify(orig));
  return orig;
}

function padTopLayers(slices, targetLayers, width, height) {
  const out = slices.slice();
  const emptyRow = ".".repeat(width);
  while (out.length < targetLayers) {
    out.push(Array(height).fill(emptyRow));
  }
  return out;
}

// 1. 大西洋蓝鳍金枪鱼 (lanqijinqiang): W=76, H=22, L=27, centerline y=11
function buildTunaFins(st, origSlices) {
  const trimmed = kit.trimSliceRegions(origSlices, [
    { xMin: 0, xMax: 17, yMin: 0, yMax: 21, zMin: 0, zMax: 24 },
    { xMin: 18, xMax: 58, yMin: 9, yMax: 13, zMin: 19, zMax: 24, maxWidthAtXZ: 3 },
    { xMin: 18, xMax: 58, yMin: 9, yMax: 13, zMin: 0, zMax: 5, maxWidthAtXZ: 3 },
    { xMin: 46, xMax: 58, yMin: 0, yMax: 3, zMin: 0, zMax: 24 },
    { xMin: 46, xMax: 58, yMin: 19, yMax: 21, zMin: 0, zMax: 24 },
  ]);
  st.slices = padTopLayers(trimmed, 27, st.width, st.height);
  st.layers = st.slices.length;

  const colors = kit.deriveFinColors(st, {
    bodyColor: "#4a6c98",
    lighten: 0.38,
    edgeDarken: 0.36,
    accentColor: "#ecc838",
    memAlpha: 0.66,
    lightAlpha: 0.58,
    rayAlpha: 0.80,
    edgeAlpha: 0.88,
  });

  // Prominent swept-back sickle pectoral fin (18x14, pivot at (14, 1), thickness 3)
  const pecW = 18, pecH = 14, pivX = 14, pivY = 1;
  const pecGrid = kit.createGrid(pecW, pecH);
  for (let y = 1; y < pecH; y++) {
    const t = y / (pecH - 1);
    const leadX = pivX + 1.8 - Math.pow(t, 1.15) * 12.6;
    const trailX = pivX - 4.2 - Math.pow(t, 0.82) * 8.8 + Math.sin(t * Math.PI) * 1.6;
    for (let x = 0; x < pecW; x++) {
      if (x >= trailX && x <= leadX) pecGrid[y][x] = "m";
    }
  }
  const pecStyled = kit.styleFinGrid(pecGrid, pivX, pivY, {
    rootSide: "top",
    rootHalfW: 3.2,
    raySpacing: 0.24,
    lightDist: 4.5,
  });

  // Fuller, crisp lunate forked crescent caudal fin (x=1..18, z=0..24, y=11)
  const caudalLayers = kit.buildMedianFinLayers(st, {
    xMin: 1, xMax: 18, zMin: 0, zMax: 24, yCenter: 11, yThickness: 1,
    rayOrigin: [18, 11.5],
    rootFn: (x, z) => x >= 17 && z >= 9 && z <= 14,
    fillFn: (x, z) => {
      const dz = Math.abs(z - 11.5);
      const u = dz / 11.6;
      if (u > 1.02) return ".";
      const leadX = 18.4 - Math.pow(u, 0.88) * 14.8;
      const trailX = 12.0 - Math.pow(u, 1.12) * 11.2;
      if (x >= trailX && x <= leadX) return "m";
      return ".";
    },
  });

  // Tall 1st triangular dorsal + sharp 2nd sickle dorsal + rhythmic gold finlets
  const dorsalLayers = kit.buildMedianFinLayers(st, {
    xMin: 20, xMax: 56, zMin: 14, zMax: 26, yCenter: 11, yThickness: 1,
    rayOrigin: [46, 17],
    rootFn: (x, z) => {
      if (x >= 41 && x <= 56 && z <= 18) return true;
      if (x >= 28 && x <= 39 && z <= 17) return true;
      if (x >= 20 && x <= 27 && z <= 15) return true;
      return false;
    },
    fillFn: (x, z) => {
      // 1st Dorsal: tall swept triangle x=41..55, z=18..26
      if (x >= 41 && x <= 55 && z >= 18) {
        const t = (55 - x) / 14;
        const maxZ = 18.2 + Math.sin(Math.pow(t, 0.52) * Math.PI) * 7.6;
        if (z <= maxZ) return "m";
      }
      // 2nd Dorsal: sharp sickle fin x=29..38, z=17..24
      if (x >= 29 && x <= 38 && z >= 17) {
        const t = (38 - x) / 9;
        const maxZ = 17.0 + Math.sin(Math.pow(t, 0.60) * Math.PI) * 6.8;
        if (z <= maxZ && !(x <= 31 && z >= 18 && z <= 20)) return "m";
      }
      // Dorsal finlets
      if (x >= 20 && x <= 27 && z >= 14 && z <= 17) {
        if ((x === 26 || x === 27) && z >= 15 && z <= 17) return "a";
        if ((x === 23 || x === 24) && z >= 14 && z <= 16) return "a";
        if ((x === 20 || x === 21) && z >= 14 && z <= 15) return "a";
      }
      return ".";
    },
  });

  // Curved anal fin + ventral finlets
  const analLayers = kit.buildMedianFinLayers(st, {
    xMin: 20, xMax: 39, zMin: 0, zMax: 8, yCenter: 11, yThickness: 1,
    rayOrigin: [34, 7],
    rootFn: (x, z) => (x >= 28 && x <= 39 && z >= 6) || (x >= 20 && x <= 27 && z >= 7),
    fillFn: (x, z) => {
      if (x >= 27 && x <= 38 && z <= 6) {
        const t = (38 - x) / 11;
        const minZ = 6.4 - Math.sin(Math.pow(t, 0.58) * Math.PI) * 6.2;
        if (z >= minZ && !(x <= 30 && z >= 2 && z <= 4)) return "m";
      }
      if ((x === 25 || x === 26) && z >= 5 && z <= 7) return "a";
      if ((x === 22 || x === 23) && z >= 6 && z <= 8) return "a";
      return ".";
    },
  });

  // Paired pelvic fins (left y=9, right y=13)
  const pelvicLayers = [];
  for (const py of [9, 13]) {
    const part = kit.buildMedianFinLayers(st, {
      xMin: 43, xMax: 52, zMin: 1, zMax: 5, yCenter: py, yThickness: 1,
      rayOrigin: [51, 5],
      rootFn: (x, z) => z >= 5,
      fillFn: (x, z) => {
        const t = (52 - x) / 9;
        const minZ = 5.3 - Math.sin(Math.pow(t, 0.68) * Math.PI) * 3.8;
        return z >= minZ && z <= 5 ? "m" : ".";
      },
    });
    pelvicLayers.push(...part);
  }

  st.fins = {
    version: 1,
    meta: Object.assign({ mode: "standard" }, colors.meta),
    palette: colors.palette,
    pectoral: {
      style: "sickle",
      anchorX: 53.5,
      anchorY: 11,
      offsetY: 5.8,
      anchorZ: 8.5,
      pivotX: pivX,
      pivotY: pivY,
      width: pecW,
      height: pecH,
      thickness: 3,
      restAngle: 0.06,
      maxSweep: 0.54,
      grid: pecStyled,
    },
    dorsal: { style: "dual", layers: dorsalLayers },
    caudal: { style: "forked", layers: caudalLayers },
    anal: { style: "curved", layers: analLayers },
    pelvic: { style: "paired", layers: pelvicLayers },
  };
}

// 2. 鲫鱼 (jiyu): W=60, H=20, L=28, centerline y=10
function buildCrucianFins(st, origSlices) {
  const trimmed = kit.trimSliceRegions(origSlices, [
    { xMin: 0, xMax: 13, yMin: 0, yMax: 19, zMin: 0, zMax: 23 },
    { xMin: 20, xMax: 45, yMin: 8, yMax: 12, zMin: 21, zMax: 23, maxWidthAtXZ: 3 },
    { xMin: 16, xMax: 42, yMin: 8, yMax: 12, zMin: 0, zMax: 3, maxWidthAtXZ: 3 },
    { xMin: 35, xMax: 48, yMin: 0, yMax: 2, zMin: 0, zMax: 23 },
    { xMin: 35, xMax: 48, yMin: 17, yMax: 19, zMin: 0, zMax: 23 },
  ]);
  st.slices = padTopLayers(trimmed, 28, st.width, st.height);
  st.layers = st.slices.length;

  const colors = kit.deriveFinColors(st, {
    bodyColor: "#9aa9a4",
    lighten: 0.36,
    edgeDarken: 0.40,
    memAlpha: 0.66,
    lightAlpha: 0.56,
    rayAlpha: 0.80,
    edgeAlpha: 0.88,
  });

  // Prominent rounded fan-shaped pectoral fin (16x13, pivot at (11, 1), thickness 3)
  const pecW = 16, pecH = 13, pivX = 11, pivY = 1;
  const pecGrid = kit.createGrid(pecW, pecH);
  for (let y = 1; y < pecH; y++) {
    for (let x = 0; x < pecW; x++) {
      const dx = x - pivX;
      const dy = y - pivY;
      const r = Math.hypot(dx * 0.88, dy * 1.0);
      const ang = Math.atan2(dy, dx);
      const maxR = 11.2 - Math.abs(ang - 1.95) * 1.7;
      if (ang >= 1.02 && ang <= 2.75 && r <= maxR && r >= 0.8) {
        pecGrid[y][x] = "m";
      }
    }
  }
  const pecStyled = kit.styleFinGrid(pecGrid, pivX, pivY, {
    rootSide: "top",
    rootHalfW: 3.0,
    raySpacing: 0.24,
    lightDist: 3.8,
  });

  // Classic rounded caudal fin (圆尾! Soft convex fan-shaped rounded tail, x=0..14, z=2..22, y=10)
  const caudalLayers = kit.buildMedianFinLayers(st, {
    xMin: 0, xMax: 14, zMin: 2, zMax: 22, yCenter: 10, yThickness: 1,
    rayOrigin: [15, 11.5],
    rootFn: (x, z) => x >= 13 && z >= 8 && z <= 15,
    fillFn: (x, z) => {
      const dx = 14.5 - x;
      const dz = z - 11.5;
      if (dx < 0) return ".";
      const halfH = 3.2 + Math.pow(dx / 14.2, 0.72) * 6.8;
      const u = dz / 9.8;
      const maxDx = 14.0 * Math.sqrt(Math.max(0, 1 - u * u * 0.90));
      if (Math.abs(dz) <= halfH && dx <= maxDx) return "m";
      return ".";
    },
  });

  // Unmistakable tall single long continuous dorsal fin (单片长背鳍, x=20..44, z=18..27, y=10)
  const dorsalLayers = kit.buildMedianFinLayers(st, {
    xMin: 20, xMax: 44, zMin: 18, zMax: 27, yCenter: 10, yThickness: 1,
    rayOrigin: [34, 18],
    rootFn: (x, z) => z <= 20,
    fillFn: (x, z) => {
      const t = (44 - x) / 24; // 0 at front, 1 at rear
      // High gracefully arched continuous crucian carp dorsal fin (tallest slightly front-of-center)
      const maxZ = 19.8 + Math.sin(Math.pow(t, 0.62) * Math.PI) * 7.4;
      const minZ = x >= 26 && x <= 38 ? 20 : 18;
      return z >= minZ && z <= maxZ ? "m" : ".";
    },
  });

  // Clear rounded translucent anal fin (x=17..26, z=0..6, y=10)
  const analLayers = kit.buildMedianFinLayers(st, {
    xMin: 17, xMax: 26, zMin: 0, zMax: 6, yCenter: 10, yThickness: 1,
    rayOrigin: [23, 6],
    rootFn: (x, z) => z >= 5,
    fillFn: (x, z) => {
      const t = (26 - x) / 9;
      const minZ = 5.6 - Math.sin(Math.pow(t, 0.68) * Math.PI) * 5.2;
      return z >= minZ && z <= 6 ? "m" : ".";
    },
  });

  // Paired translucent pelvic fins (left y=8, right y=12)
  const pelvicLayers = [];
  for (const py of [8, 12]) {
    const part = kit.buildMedianFinLayers(st, {
      xMin: 30, xMax: 39, zMin: 0, zMax: 5, yCenter: py, yThickness: 1,
      rayOrigin: [37, 5],
      rootFn: (x, z) => z >= 4,
      fillFn: (x, z) => {
        const t = (39 - x) / 9;
        const minZ = 4.8 - Math.sin(Math.pow(t, 0.68) * Math.PI) * 4.2;
        return z >= minZ && z <= 5 ? "m" : ".";
      },
    });
    pelvicLayers.push(...part);
  }

  st.fins = {
    version: 1,
    meta: Object.assign({ mode: "standard" }, colors.meta),
    palette: colors.palette,
    pectoral: {
      style: "fan",
      anchorX: 43.0,
      anchorY: 10,
      offsetY: 5.2,
      anchorZ: 7.2,
      pivotX: pivX,
      pivotY: pivY,
      width: pecW,
      height: pecH,
      thickness: 3,
      restAngle: 0.12,
      maxSweep: 0.58,
      grid: pecStyled,
    },
    dorsal: { style: "single", layers: dorsalLayers },
    caudal: { style: "rounded", layers: caudalLayers },
    anal: { style: "rounded", layers: analLayers },
    pelvic: { style: "paired", layers: pelvicLayers },
  };
}

// 3. 线纹海马 (haima): W=34, H=20, L=30, layerStep=1.48, centerline y=9.5, upright posture!
function buildSeahorseFins(st, origSlices) {
  st.slices = kit.trimSliceRegions(origSlices, [
    { xMin: 9, xMax: 13, yMin: 8, yMax: 11, zMin: 13, zMax: 20, maxWidthAtXZ: 2 },
  ]);
  st.layers = st.slices.length;

  const colors = kit.deriveFinColors(st, {
    bodyColor: "#e4af45",
    lighten: 0.42,
    edgeDarken: 0.36,
    memAlpha: 0.66,
    lightAlpha: 0.56,
    rayAlpha: 0.80,
    edgeAlpha: 0.88,
  });

  // Silky fan-shaped rapidly fluttering dorsal fin on the middle of the back (x=5..14, z=13..20)
  const dorsalLayers = kit.buildMedianFinLayers(st, {
    xMin: 5, xMax: 14, zMin: 13, zMax: 20, yCenter: 9.5, yThickness: 1,
    rayOrigin: [14.5, 16.5],
    rootFn: (x, z) => x >= 13,
    fillFn: (x, z) => {
      const dx = 14.5 - x;
      const dz = z - 16.5;
      const u = dz / 3.9;
      if (Math.abs(u) > 1.0) return ".";
      const maxDx = 9.2 * Math.sqrt(Math.max(0, 1 - u * u * 0.76));
      return dx >= 0.4 && dx <= maxDx ? "m" : ".";
    },
  });

  // Clear tiny translucent ear-like pectoral fins on the sides of the head (8x7, pivot at (6, 1), thickness 2)
  const pecW = 8, pecH = 7, pivX = 6, pivY = 1;
  const pecGrid = kit.createGrid(pecW, pecH);
  for (let y = 1; y < pecH; y++) {
    for (let x = 0; x < pecW; x++) {
      const dx = x - pivX;
      const dy = y - pivY;
      const r = Math.hypot(dx * 0.88, dy * 1.05);
      const ang = Math.atan2(dy, dx);
      if (ang >= 1.1 && ang <= 2.8 && r <= 5.4 && r >= 0.6) {
        pecGrid[y][x] = "m";
      }
    }
  }
  const pecStyled = kit.styleFinGrid(pecGrid, pivX, pivY, {
    rootSide: "top",
    rootHalfW: 1.8,
    raySpacing: 0.34,
    lightDist: 2.5,
  });

  st.fins = {
    version: 1,
    meta: Object.assign({ mode: "seahorse_dorsal" }, colors.meta),
    palette: colors.palette,
    pectoral: {
      style: "ear",
      anchorX: 19.5,
      anchorY: 9.5,
      offsetY: 2.3,
      anchorZ: 24.5,
      pivotX: pivX,
      pivotY: pivY,
      width: pecW,
      height: pecH,
      thickness: 2,
      restAngle: 0.10,
      maxSweep: 0.55,
      grid: pecStyled,
    },
    dorsal: {
      style: "flutter",
      flutter: {
        freqHz: 14,
        waveAmpVox: 2.0,
        waveK: 3.6,
        zMin: 13,
        zMax: 20,
      },
      layers: dorsalLayers,
    },
    caudal: { style: "none", layers: [] },
  };
}

function main() {
  const { list, byId } = loadStacks();
  const orig = getOriginalSlices(byId);

  buildTunaFins(byId.lanqijinqiang, orig.lanqijinqiang);
  buildCrucianFins(byId.jiyu, orig.jiyu);
  buildSeahorseFins(byId.haima, orig.haima);

  kit.writeCompactStackData(STACK_PATH, list);

  for (const id of TARGET_IDS) {
    const st = byId[id];
    console.log(
      id,
      st.name,
      "| L=" + st.layers,
      "| mode:", st.fins.meta.mode,
      "| pec:", st.fins.pectoral ? st.fins.pectoral.width + "x" + st.fins.pectoral.height + "x" + st.fins.pectoral.thickness : "none",
      "| dorsal:", st.fins.dorsal.layers.length,
      "| caudal:", st.fins.caudal.layers.length
    );
  }
}

main();
