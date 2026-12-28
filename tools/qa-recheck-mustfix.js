#!/usr/bin/env node
// QA Recheck Must-Fix: idempotent fixes for the 13 species flagged 必须改
// in the latest checker-bot rechecks. Safe to re-run.
// Usage: node tools/qa-recheck-mustfix.js [stack-data.js path]
"use strict";
const fs = require("fs");
const path = require("path");
const kit = require("./fins/fin-kit.js");
const limbKit = require("./limbs/limb-kit.js");
const {
  clamp,
  mixColor: _rawMixColor,
  shadeColor,
  dorsalVentralColor: _rawDVC,
  VoxelCanvas,
  hash3,
} = require("./refurb/art-kit.js");

const REPO = path.resolve(__dirname, "..");

function dorsalVentralColor(b, m, bel, t) {
  return _rawDVC(b, m, bel, Math.round(clamp(t, 0, 1) * 5) / 5);
}
function mixColor(a, b, t) {
  return _rawMixColor(a, b, Math.round(clamp(t, 0, 1) * 5) / 5);
}

// ============================================================================
// Shared voxel helpers (mirrors qa-batch3-fix.js)
// ============================================================================

function toMutSlices(st) {
  return st.slices.map((sl) => sl.map((r) => r.split("")));
}

function commitSlices(st, g) {
  st.layers = g.length;
  st.height = g[0].length;
  st.width = g[0][0].length;
  st.slices = g.map((sl) => sl.map((r) => r.join("")));
}

function setVox(g, x, y, z, ch) {
  x = Math.round(x); y = Math.round(y); z = Math.round(z);
  if (z < 0 || z >= g.length || y < 0 || y >= g[0].length || x < 0 || x >= g[0][0].length) return;
  g[z][y][x] = ch;
}

function fillEllipsoid(g, cx, cy, cz, rx, ry, rz, chFn) {
  const x0 = Math.max(0, Math.floor(cx - rx));
  const x1 = Math.min(g[0][0].length - 1, Math.ceil(cx + rx));
  const y0 = Math.max(0, Math.floor(cy - ry));
  const y1 = Math.min(g[0].length - 1, Math.ceil(cy + ry));
  const z0 = Math.max(0, Math.floor(cz - rz));
  const z1 = Math.min(g.length - 1, Math.ceil(cz + rz));
  for (let z = z0; z <= z1; z++) {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x - cx) / Math.max(0.5, rx);
        const dy = (y - cy) / Math.max(0.5, ry);
        const dz = (z - cz) / Math.max(0.5, rz);
        if (dx * dx + dy * dy + dz * dz <= 1.0) {
          const ch = typeof chFn === "function" ? chFn(x, y, z, dx, dy, dz) : chFn;
          if (ch) g[z][y][x] = ch;
        }
      }
    }
  }
}

function measureSolid(st) {
  const L = st.layers, H = st.height, W = st.width;
  let xMin = W, xMax = -1, yMin = H, yMax = -1, zMin = L, zMax = -1;
  const colZMin = Array(W).fill(L);
  const colZMax = Array(W).fill(-1);
  const colYW = Array(W).fill(0);
  for (let z = 0; z < L; z++) {
    for (let y = 0; y < H; y++) {
      const row = st.slices[z][y];
      for (let x = 0; x < W; x++) {
        if (row[x] === ".") continue;
        if (x < xMin) xMin = x;
        if (x > xMax) xMax = x;
        if (y < yMin) yMin = y;
        if (y > yMax) yMax = y;
        if (z < zMin) zMin = z;
        if (z > zMax) zMax = z;
        if (z < colZMin[x]) colZMin[x] = z;
        if (z > colZMax[x]) colZMax[x] = z;
      }
    }
  }
  for (let x = 0; x < W; x++) {
    let maxW = 0;
    for (let z = 0; z < L; z++) {
      let c = 0;
      for (let y = 0; y < H; y++) if (st.slices[z][y][x] !== ".") c++;
      if (c > maxW) maxW = c;
    }
    colYW[x] = maxW;
  }
  const yCenter = Math.round((yMin + yMax) / 2);
  let pedX = xMin;
  for (let x = xMin; x <= xMax; x++) {
    if (colYW[x] >= 2) { pedX = x; break; }
  }
  return { W, H, L, xMin, xMax, yMin, yMax, zMin, zMax, yCenter, pedX, colZMin, colZMax, colYW };
}

function ensureFinsPalette(st) {
  if (!st.fins) st.fins = { version: 1, palette: {} };
  if (!st.fins.palette) {
    const c = kit.deriveFinColors(st);
    st.fins.palette = { m: c.m, l: c.l, r: c.r, e: c.e };
  }
}

function rowsToFinLayers(pts) {
  const byZ = new Map();
  for (const pt of pts) {
    if (!byZ.has(pt.z)) byZ.set(pt.z, []);
    byZ.get(pt.z).push(pt);
  }
  const layers = [];
  const zs = [...byZ.keys()].sort((a, b) => a - b);
  for (const z of zs) {
    const arr = byZ.get(z);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of arr) {
      if (p.x < x0) x0 = p.x;
      if (p.x > x1) x1 = p.x;
      if (p.y < y0) y0 = p.y;
      if (p.y > y1) y1 = p.y;
    }
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const grid = Array.from({ length: h }, () => Array(w).fill("."));
    for (const p of arr) grid[p.y - y0][p.x - x0] = p.ch;
    layers.push({ z, x0, y0, rows: grid.map((r) => r.join("")) });
  }
  return layers;
}

function buildCustomCaudal(st, style, opts) {
  opts = opts || {};
  ensureFinsPalette(st);
  const g = measureSolid(st);
  const bodyLen = g.xMax - g.xMin + 1;
  const bodyH = g.zMax - g.zMin + 1;
  const pedX = g.pedX;
  const tailLen = opts.tailLen || Math.max(9, Math.min(16, Math.round(bodyLen * (style === "lunate" ? 0.24 : style === "forked" ? 0.23 : 0.19))));
  const xMax = Math.min(g.W - 1, pedX + 1);
  const xMin = Math.max(0, xMax - tailLen + 1);
  const actualLen = xMax - xMin + 1;
  const pedZMin = g.colZMin[pedX] < g.L ? g.colZMin[pedX] : g.zMin;
  const pedZMax = g.colZMax[pedX] >= 0 ? g.colZMax[pedX] : g.zMax;
  const zMid = opts.zMid != null ? opts.zMid : (pedZMin + pedZMax) * 0.5;
  const halfH = opts.halfH || Math.max(
    style === "rounded" ? 4.8 : 6.0,
    Math.min((st.layers - 2) * 0.46, bodyH * (style === "lunate" ? 0.62 : style === "forked" ? 0.56 : 0.48))
  );
  const zLo = Math.max(0, Math.floor(zMid - halfH));
  const zHi = Math.min(st.layers - 1, Math.ceil(zMid + halfH));
  const keys = opts.keys || { m: "m", l: "l", r: "r", e: "e" };
  const pts = [];

  for (let z = zLo; z <= zHi; z++) {
    const dz = Math.abs(z - zMid);
    const v = dz / Math.max(1, halfH);
    if (v > 1.02) continue;
    for (let x = xMin; x <= xMax; x++) {
      const u = (xMax - x) / Math.max(1, actualLen - 1);
      let inside = false;
      let isEdge = false;
      if (style === "forked") {
        const notchU = opts.notchU != null ? opts.notchU : 0.34;
        const outerV = 0.28 + 0.72 * Math.pow(u, 0.78);
        const innerV = u > notchU ? Math.pow((u - notchU) / (1 - notchU), 0.92) * 0.76 : -1;
        if (v <= outerV && v >= innerV) {
          inside = true;
          if (outerV - v < 0.14 || (innerV >= 0 && v - innerV < 0.12) || u > 0.88) isEdge = true;
        }
      } else if (style === "rounded") {
        const pedSpread = opts.pedSpread != null ? opts.pedSpread : 0.38;
        const maxU = Math.sqrt(Math.max(0, 1 - Math.pow(v, 2.05)));
        const topV = pedSpread + (1 - pedSpread) * Math.sin(Math.min(1, u * 1.35) * Math.PI * 0.5);
        if (u <= maxU && v <= topV) {
          inside = true;
          if (maxU - u < 0.14 || topV - v < 0.14) isEdge = true;
        }
      }
      if (inside) {
        let ch = keys.m;
        if (isEdge) ch = keys.e;
        else if (u < 0.32) ch = keys.l;
        else if ((Math.round(dz * 1.4 + u * 2.2) % 3) === 0) ch = keys.r;
        // Thicken at peduncle for attachment (y +/- 1 near root)
        pts.push({ x, y: g.yCenter, z, ch });
        if (u < 0.22) {
          if (g.yCenter - 1 >= 0) pts.push({ x, y: g.yCenter - 1, z, ch: keys.l });
          if (g.yCenter + 1 < g.H) pts.push({ x, y: g.yCenter + 1, z, ch: keys.l });
        }
      }
    }
  }
  st.fins.caudal = {
    style: style === "lunate" ? "forked" : style,
    layers: rowsToFinLayers(pts),
  };
}

// ============================================================================
// 1. Flatfish paired eyes (+ ouzhoudie orange cleanup)
// ============================================================================

function fixFlatfishEyes(st, side) {
  const g = toMutSlices(st);
  const L = g.length, H = g[0].length, W = g[0][0].length;
  const m = measureSolid(st);

  st.palette.h = "#12161c";
  st.palette.i = "#f0e2a4";
  st.palette.W = "#ffffff";

  for (let z = Math.max(0, L - 3); z < L; z++) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const ch = g[z][y][x];
        if (ch === "h" || ch === "i" || ch === "W") {
          g[z][y][x] = z === L - 1 ? "." : "e";
        } else if (ch === "g" && st.id === "ouzhoudie") {
          // Clear top-layer orange noise; keep natural spots on lower layers
          const hash = ((x * 73 + y * 137 + z * 31) & 15);
          g[z][y][x] = hash < 3 ? "g" : (hash < 8 ? "d" : "e");
        }
      }
    }
  }

  // For ouzhoudie: also clean orange pixels that sit alone on the extreme Y margins (top-down "edge sparks")
  if (st.id === "ouzhoudie") {
    for (let z = 0; z < L; z++) {
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (g[z][y][x] !== "g") continue;
          const nearMargin = y <= m.yMin + 1 || y >= m.yMax - 1 || x <= m.xMin + 1 || x >= m.xMax - 1;
          if (nearMargin) g[z][y][x] = "d";
        }
      }
    }
    // Repaint a few clean round orange spots on the eyed (top) side mid-body
    const spots = [
      [0.35, 0.42], [0.48, 0.55], [0.62, 0.38], [0.55, 0.68], [0.72, 0.50], [0.40, 0.60],
    ];
    for (const [uf, vf] of spots) {
      const sx = Math.round(m.xMin + (m.xMax - m.xMin) * uf);
      const sy = Math.round(m.yMin + (m.yMax - m.yMin) * vf);
      const sz = L - 3;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > 2) continue;
        if (g[sz] && g[sz][sy + dy] && g[sz][sy + dy][sx + dx] && g[sz][sy + dy][sx + dx] !== ".") {
          g[sz][sy + dy][sx + dx] = (dx === 0 && dy === 0) ? "g" : "d";
        }
      }
    }
  }

  const bodyLen = m.xMax - m.xMin + 1;
  const bodyWid = m.yMax - m.yMin + 1;
  const eyeX1 = Math.round(m.xMin + bodyLen * 0.80);
  const eyeX2 = eyeX1 - 3;
  const cy = m.yCenter;
  const shift = side * Math.max(2, Math.round(bodyWid * 0.08));
  const eyeY1 = cy + shift - 2;
  const eyeY2 = cy + shift + 3;

  const paintEye = (ex, ey) => {
    const zSurf = L - 2;
    const zTop = L - 1;
    for (let dy = -1; dy <= 2; dy++) {
      for (let dx = -1; dx <= 2; dx++) {
        const isCorner = (dx === -1 || dx === 2) && (dy === -1 || dy === 2);
        if (isCorner) continue;
        const isCenter = (dx === 0 || dx === 1) && (dy === 0 || dy === 1);
        setVox(g, ex + dx, ey + dy, zSurf, isCenter ? "h" : "i");
      }
    }
    setVox(g, ex, ey, zTop, "h");
    setVox(g, ex + 1, ey, zTop, "W");
    setVox(g, ex, ey + 1, zTop, "h");
    setVox(g, ex + 1, ey + 1, zTop, "h");
    setVox(g, ex - 1, ey, zTop, "i");
    setVox(g, ex - 1, ey + 1, zTop, "i");
    setVox(g, ex, ey - 1, zTop, "i");
    setVox(g, ex + 1, ey - 1, zTop, "i");
  };

  paintEye(eyeX1, eyeY1);
  paintEye(eyeX2, eyeY2);
  commitSlices(st, g);
}

// ============================================================================
// 2. hongniangyu green pectoral palette
// ============================================================================

function fixHongniangyu(st) {
  // Keep body red-orange; make translucent pectoral fins blue-green fluorescent
  st.fins.palette = {
    m: "#3cb896a6",
    l: "#6ee0c08f",
    r: "#248868c9",
    e: "#186048de",
  };
  // Also tint pectoral grid chars stay m/l/r/e — palette swap is enough
}

// ============================================================================
// 3. Sea lions / fur seal: trim static flippers + articulated turtle_fly limbs
// ============================================================================

function makePinnipedForeFlipper(side, opts) {
  opts = opts || {};
  const len0 = opts.len0 || 11;
  const len1 = opts.len1 || 14;
  const pad = 1;

  // Segment 0: muscular upper arm
  const r0a = 3.4, r0b = 2.8;
  const maxR0 = Math.ceil(r0a);
  const w0 = len0 + maxR0 * 2 + pad * 2;
  const h0 = maxR0 * 2 + 1 + pad * 2;
  const pivX0 = maxR0 + pad, pivY0 = maxR0 + pad;
  const tipX0 = pivX0 + len0, tipY0 = pivY0;
  const g0 = limbKit.createGrid(w0, h0);
  limbKit.drawCapsule(g0, pivX0, pivY0, tipX0, tipY0, r0a, r0b, "a", "c");
  for (let x = pivX0; x <= tipX0; x++) {
    const leadY = pivY0 - side * 2;
    if (leadY >= 0 && leadY < h0 && g0[leadY][x] !== ".") g0[leadY][x] = "b";
  }
  const seg0 = {
    width: w0, height: h0, pivotX: pivX0, pivotY: pivY0, tipX: tipX0, tipY: tipY0,
    bendAmp: 0.22, phaseLag: 0, grid: g0.map((r) => r.join("")),
  };

  // Segment 1: broad tapered paddle blade
  const r1a = 3.6, r1b = 1.2;
  const maxR1 = Math.ceil(r1a);
  const w1 = len1 + maxR1 * 2 + pad * 2;
  const h1 = maxR1 * 2 + 3 + pad * 2;
  const pivX1 = maxR1 + pad, pivY1 = Math.floor(h1 / 2);
  const tipX1 = pivX1 + len1, tipY1 = pivY1 + side * 1;
  const g1 = limbKit.createGrid(w1, h1);
  // Draw a wider foil: two parallel capsules for breadth
  limbKit.drawCapsule(g1, pivX1, pivY1, tipX1, tipY1, r1a, r1b, "a", "c");
  limbKit.drawCapsule(g1, pivX1, pivY1 - side * 1, tipX1 - 2, tipY1 - side * 1, r1a * 0.85, r1b * 0.9, "b", "c");
  for (let x = pivX1; x <= tipX1; x++) {
    const t = (x - pivX1) / Math.max(1, len1);
    const leadY = pivY1 - side * Math.round(2.2 - t);
    if (leadY >= 0 && leadY < h1 && g1[leadY][x] !== ".") g1[leadY][x] = "b";
    if (t > 0.7 && g1[pivY1][x] !== ".") g1[pivY1][x] = "d";
  }
  const seg1 = {
    width: w1, height: h1, pivotX: pivX1, pivotY: pivY1, tipX: tipX1, tipY: tipY1,
    bendAmp: opts.bendAmp || 0.55, phaseLag: 0.18, grid: g1.map((r) => r.join("")),
  };

  return [seg0, seg1];
}

function makePinnipedHindFlipper(side, len) {
  len = len || 9;
  const pad = 1, r0 = 2.4, r1 = 1.1;
  const maxR = Math.ceil(r0);
  const w = len + maxR * 2 + pad * 2;
  const h = maxR * 2 + 3 + pad * 2;
  const pivX = maxR + pad, pivY = Math.floor(h / 2);
  const tipX = pivX + len, tipY = pivY + side * 1;
  const g = limbKit.createGrid(w, h);
  limbKit.drawCapsule(g, pivX, pivY, tipX, tipY, r0, r1, "a", "c");
  return [{
    width: w, height: h, pivotX: pivX, pivotY: pivY, tipX, tipY,
    bendAmp: 0.28, phaseLag: 0.1, grid: g.map((r) => r.join("")),
  }];
}

function trimSeaLionFlippers(st) {
  // Body core half-width from non-flipper columns; trim lateral sculpted flippers
  const cy = Math.floor(st.height / 2);
  const coreSpans = [];
  for (let x = 0; x < st.width; x++) {
    let yLo = 999, yHi = -1;
    for (let z = 0; z < st.layers; z++) {
      for (let y = 0; y < st.height; y++) {
        if (st.slices[z][y][x] !== ".") {
          yLo = Math.min(yLo, y);
          yHi = Math.max(yHi, y);
        }
      }
    }
    if (yHi < 0) continue;
    const span = yHi - yLo + 1;
    // Non-flipper torso columns are narrow (~8-12)
    if (span <= 14) coreSpans.push(span);
  }
  coreSpans.sort((a, b) => a - b);
  const medianCore = coreSpans.length ? coreSpans[Math.floor(coreSpans.length * 0.5)] : 10;
  const halfKeep = Math.max(5, Math.ceil(medianCore / 2) + 1);

  const g = toMutSlices(st);
  for (let z = 0; z < g.length; z++) {
    for (let y = 0; y < g[0].length; y++) {
      for (let x = 0; x < g[0][0].length; x++) {
        if (g[z][y][x] === ".") continue;
        if (Math.abs(y - cy) > halfKeep) g[z][y][x] = ".";
      }
    }
  }
  commitSlices(st, g);
  return { halfKeep, cy, medianCore };
}

function fixSeaLionLimbs(st) {
  const trim = trimSeaLionFlippers(st);
  const m = measureSolid(st);
  const cx = Math.round((m.xMin + m.xMax) / 2);
  const bodyLen = m.xMax - m.xMin + 1;
  const cy = trim.cy;
  const zMid = Math.round((m.zMin + m.zMax) / 2);

  // Foreflipper anchors: mid-chest, lateral edge of remaining torso
  const anchorForeX = Math.round(m.xMin + bodyLen * 0.58);
  const anchorForeYOff = trim.halfKeep - 1;
  const anchorHindX = Math.round(m.xMin + bodyLen * 0.18);
  const anchorHindYOff = Math.max(2, trim.halfKeep - 2);

  const pal = limbKit.deriveLimbPalette(st, {
    bodyColor: st.palette.a || st.palette.b,
    hiColor: st.palette.f || st.palette.a,
    dkColor: st.palette.e || st.palette.c,
    tipColor: st.palette.d || st.palette.c,
  });

  // Clear any leftover translucent pectoral (idempotent; batch2 already removed)
  if (st.fins && st.fins.pectoral) delete st.fins.pectoral;
  if (!st.fins) st.fins = { version: 1, palette: {}, dorsal: { style: "none", layers: [] }, caudal: { style: "none", layers: [] } };
  st.fins.dorsal = { style: "none", layers: [] };
  st.fins.caudal = { style: "none", layers: [] };

  st.limbs = {
    version: 1,
    mode: "turtle_fly",
    palette: pal,
    parts: [
      {
        id: "flipper_l", kind: "flipper", side: -1, group: 0,
        anchorX: anchorForeX, anchorY: cy - anchorForeYOff, anchorZ: zMid,
        restAngle: -1.55, sweepAmp: 0.72, phaseOffset: 0, thickness: 3,
        segments: makePinnipedForeFlipper(-1, { len0: 10, len1: 13, bendAmp: 0.52 }),
      },
      {
        id: "flipper_r", kind: "flipper", side: 1, group: 0,
        anchorX: anchorForeX, anchorY: cy + anchorForeYOff, anchorZ: zMid,
        restAngle: 1.55, sweepAmp: 0.72, phaseOffset: 0, thickness: 3,
        segments: makePinnipedForeFlipper(1, { len0: 10, len1: 13, bendAmp: 0.52 }),
      },
      {
        id: "hind_l", kind: "hind_flipper", side: -1, group: 1,
        anchorX: anchorHindX, anchorY: cy - anchorHindYOff, anchorZ: zMid - 1,
        restAngle: -1.85, sweepAmp: 0.28, phaseOffset: 0.5, thickness: 2,
        segments: makePinnipedHindFlipper(-1, 8),
      },
      {
        id: "hind_r", kind: "hind_flipper", side: 1, group: 1,
        anchorX: anchorHindX, anchorY: cy + anchorHindYOff, anchorZ: zMid - 1,
        restAngle: 1.85, sweepAmp: 0.28, phaseOffset: 0.5, thickness: 2,
        segments: makePinnipedHindFlipper(1, 8),
      },
    ],
  };
  return trim;
}

// ============================================================================
// 4. banji floating caudal
// ============================================================================

function fixBanji(st) {
  // Extend peduncle slightly toward tail so caudal can seat, then rebuild forked caudal
  const g = toMutSlices(st);
  const m = measureSolid(st);
  const cy = m.yCenter;
  const zMid = Math.round((m.zMin + m.zMax) / 2);
  const halfZ = Math.max(2, Math.round((m.zMax - m.zMin) * 0.22));
  // Grow 2 columns toward tail (lower x)
  for (let dx = 1; dx <= 2; dx++) {
    const x = m.xMin - dx;
    if (x < 0) continue;
    for (let z = zMid - halfZ; z <= zMid + halfZ; z++) {
      const t = Math.abs(z - zMid) / Math.max(1, halfZ);
      const hy = Math.max(1, Math.round((1 - t * 0.6) * 2));
      for (let dy = -hy; dy <= hy; dy++) {
        const y = cy + dy;
        if (z >= 0 && z < g.length && y >= 0 && y < g[0].length) {
          if (g[z][y][x] === ".") g[z][y][x] = t > 0.7 ? "f" : "d";
        }
      }
    }
  }
  commitSlices(st, g);
  buildCustomCaudal(st, "forked", { tailLen: 13, halfH: 8.0, notchU: 0.30 });
}

// ============================================================================
// 5. yanli — reshape to carp-like proportions (LH ~2.4)
// ============================================================================

function fixYanli(st) {
  // Rebuild as elongated carp-like body keeping blue-gray palette family
  const W = 66, H = 18, L = 26;
  const vc = new VoxelCanvas(W, H, L, { layerStep: st.layerStep || 1.15 });
  const cy = (H - 1) / 2;
  const xPed = 8, xNose = W - 5;
  const czMid = (L - 1) * 0.48;
  const maxHalfZ = 9.0; // carp-like depth → LH ~2.4-2.8
  const maxHalfY = 5.2;

  for (let x = xPed; x <= xNose; x++) {
    const u = (x - xPed) / Math.max(1, xNose - xPed);
    let profZ = Math.pow(Math.sin(Math.pow(u, 0.78) * Math.PI), 0.55);
    // Mild nuchal hump near mid-back (carp-like)
    if (u > 0.45 && u < 0.72) profZ *= 1.08;
    if (u > 0.82) profZ *= 1 - (u - 0.82) / 0.18 * 0.45;
    const hz = Math.max(1.4, maxHalfZ * profZ);
    const hy = Math.max(1.2, maxHalfY * Math.pow(Math.sin(Math.pow(u, 0.7) * Math.PI), 0.55));
    const z0 = Math.max(1, Math.floor(czMid - hz));
    const z1 = Math.min(L - 2, Math.ceil(czMid + hz));
    for (let z = z0; z <= z1; z++) {
      const nz = (z - czMid) / Math.max(0.5, hz);
      if (Math.abs(nz) > 1) continue;
      const ySpan = hy * Math.sqrt(Math.max(0, 1 - nz * nz));
      const y0 = Math.max(1, Math.floor(cy - ySpan));
      const y1 = Math.min(H - 2, Math.ceil(cy + ySpan));
      const zNorm = clamp((nz + 1) * 0.5, 0, 1);
      for (let y = y0; y <= y1; y++) {
        // Blue-gray carp: dark back → slate mid → pale belly
        let col = dorsalVentralColor("#2a3440", "#5a6a7c", "#c8d0d8", zNorm);
        // Subtle scale hatch
        if (hash3(x, y, z, 7) < 0.08) col = mixColor(col, "#1a222c", 0.35);
        // Soft lateral line
        if (Math.abs(zNorm - 0.48) < 0.04 && hash3(x, 0, z, 3) < 0.55) col = mixColor(col, "#8898a8", 0.4);
        vc.set(x, y, z, col);
      }
    }
  }

  // Forked caudal as body voxels near peduncle tip + translucent fin rebuilt after
  const eyeX = Math.round(xPed + (xNose - xPed) * 0.86);
  const eyeZ = Math.round(czMid + maxHalfZ * 0.22);
  vc.drawEye(eyeX, eyeZ, { pupilHex: "#14191f", irisHex: "#b8b9b4", glintHex: "#eef5f8" });

  const rebuilt = vc.toStack({
    id: st.id,
    name: st.name,
    category: st.category,
    region: st.region,
    group: st.group,
  });
  st.width = rebuilt.width;
  st.height = rebuilt.height;
  st.layers = rebuilt.layers;
  st.palette = rebuilt.palette;
  st.slices = rebuilt.slices;
  if (rebuilt.layerStep != null) st.layerStep = rebuilt.layerStep;

  // Rebuild fins with slate palette
  const finC = kit.deriveFinColors(st, { bodyColor: "#5a6a7c" });
  st.fins = {
    version: 1,
    meta: { mode: "standard", bodyColor: "#5a6a7c" },
    palette: { m: finC.m, l: finC.l, r: finC.r, e: finC.e },
    dorsal: { style: "single", layers: [] },
    anal: { style: "single", layers: [] },
    caudal: { style: "forked", layers: [] },
    pectoral: st.fins && st.fins.pectoral ? st.fins.pectoral : undefined,
  };
  // Dorsal fin
  const m = measureSolid(st);
  const dPts = [];
  const aPts = [];
  for (let x = Math.round(m.xMin + (m.xMax - m.xMin) * 0.32); x <= Math.round(m.xMin + (m.xMax - m.xMin) * 0.72); x++) {
    const t = (x - m.xMin) / Math.max(1, m.xMax - m.xMin);
    const topZ = m.colZMax[x] >= 0 ? m.colZMax[x] : m.zMax;
    const botZ = m.colZMin[x] < m.L ? m.colZMin[x] : m.zMin;
    const dh = t < 0.5 ? 5 : 3;
    for (let dz = 1; dz <= dh; dz++) {
      if (topZ + dz < st.layers) dPts.push({ x, y: m.yCenter, z: topZ + dz, ch: dz === dh ? "e" : "m" });
    }
    const ah = 3;
    for (let dz = 1; dz <= ah; dz++) {
      if (botZ - dz >= 0) aPts.push({ x, y: m.yCenter, z: botZ - dz, ch: dz === ah ? "e" : "m" });
    }
  }
  st.fins.dorsal = { style: "single", layers: rowsToFinLayers(dPts) };
  st.fins.anal = { style: "single", layers: rowsToFinLayers(aPts) };
  buildCustomCaudal(st, "forked", { tailLen: 11, halfH: 6.5, notchU: 0.3 });

  // Simple fan pectoral if missing
  if (!st.fins.pectoral) {
    const pecW = 8, pecH = 6;
    const grid = kit.createGrid(pecW, pecH);
    for (let y = 0; y < pecH; y++) {
      for (let x = 0; x < pecW; x++) {
        const u = x / (pecW - 1), v = Math.abs(y - (pecH - 1) / 2) / ((pecH - 1) / 2);
        if (u * u + v * v * 0.7 <= 1) grid[y][x] = v > 0.7 || u > 0.85 ? "e" : "m";
      }
    }
    st.fins.pectoral = {
      style: "fan",
      anchorX: Math.round(m.xMin + (m.xMax - m.xMin) * 0.68),
      anchorY: m.yCenter,
      offsetY: 1,
      anchorZ: Math.round((m.zMin + m.zMax) * 0.45),
      pivotX: pecW - 1,
      pivotY: Math.floor(pecH / 2),
      width: pecW,
      height: pecH,
      thickness: 1,
      restAngle: 0.35,
      maxSweep: 0.45,
      grid: grid.map((r) => r.join("")),
    };
  }
}

// ============================================================================
// 6. jiguanyu — add forehead cockscomb crest
// ============================================================================

function fixJiguanyu(st) {
  const g = toMutSlices(st);
  const m = measureSolid(st);
  const headX = Math.round(m.xMin + (m.xMax - m.xMin) * 0.82);
  const cy = m.yCenter;
  // Find local top of head
  let headTopZ = m.zMin;
  for (let x = headX - 4; x <= headX + 2; x++) {
    if (x >= 0 && m.colZMax[x] > headTopZ) headTopZ = m.colZMax[x];
  }
  // Ensure palette has crest colors
  st.palette.C = st.palette.C || "#5a8a82"; // crest mid
  st.palette.D = st.palette.D || "#3e6862"; // crest dark
  st.palette.E = st.palette.E || "#9ec4bc"; // crest highlight
  st.palette.F = st.palette.F || "#2a4844"; // crest edge

  // Build a raised nuchal / forehead comb: several layers above head, tapering forward
  const crestH = 5;
  for (let dz = 1; dz <= crestH; dz++) {
    const z = headTopZ + dz;
    if (z >= g.length) {
      // grow layers if needed
      while (g.length <= z) {
        g.push(Array.from({ length: g[0].length }, () => Array(g[0][0].length).fill(".")));
      }
    }
    const t = dz / crestH;
    const halfLen = Math.max(1.2, 4.2 * (1 - t * 0.55));
    const halfY = Math.max(0.6, 2.2 * (1 - t * 0.7));
    const cx = headX - Math.round(t * 1.5); // lean slightly back
    for (let dx = -Math.ceil(halfLen); dx <= Math.ceil(halfLen); dx++) {
      for (let dy = -Math.ceil(halfY); dy <= Math.ceil(halfY); dy++) {
        const nx = dx / halfLen, ny = dy / Math.max(0.5, halfY);
        if (nx * nx + ny * ny > 1) continue;
        let ch = "C";
        if (t > 0.75) ch = "E";
        else if (Math.abs(ny) > 0.65 || Math.abs(nx) > 0.8) ch = "F";
        else if ((dx + dy + dz) % 3 === 0) ch = "D";
        setVox(g, cx + dx, cy + dy, z, ch);
      }
    }
  }
  // Small forward tip of comb
  for (let i = 0; i < 3; i++) {
    setVox(g, headX + 2 + i, cy, headTopZ + 2 - i, i === 2 ? "E" : "C");
    setVox(g, headX + 2 + i, cy, headTopZ + 1 - Math.min(i, 1), "D");
  }
  commitSlices(st, g);
}

// ============================================================================
// 7. huanghoushenxian — rebuild with true bright-blue body + yellow tail + blue crown
// ============================================================================

function fixHuanghoushenxian(st) {
  const W = 48, H = 18, L = 28;
  const vc = new VoxelCanvas(W, H, L, { layerStep: st.layerStep || 1.42 });
  const cy = (H - 1) / 2;
  const xTail = 3, xPed = Math.round(W * 0.25), xNose = W - 4;
  const czMid = (L - 1) * 0.48;
  const maxHalfZ = 11.2;
  const maxHalfY = (H - 4) * 0.36;

  for (let x = xPed; x <= xNose; x++) {
    const u = (x - xPed) / Math.max(1, xNose - xPed);
    let profZ = Math.pow(Math.sin(Math.pow(u, 0.78) * Math.PI), 0.46);
    const hz = Math.max(1.2, maxHalfZ * profZ);
    const hy = Math.max(1.1, maxHalfY * Math.pow(Math.sin(Math.pow(u, 0.72) * Math.PI), 0.55));
    const z0 = Math.max(1, Math.floor(czMid - hz));
    const z1 = Math.min(L - 2, Math.ceil(czMid + hz));
    for (let z = z0; z <= z1; z++) {
      const nz = (z - czMid) / Math.max(0.5, hz);
      if (Math.abs(nz) > 1) continue;
      const ySpan = hy * Math.sqrt(Math.max(0, 1 - nz * nz));
      const y0 = Math.max(1, Math.floor(cy - ySpan));
      const y1 = Math.min(H - 2, Math.ceil(cy + ySpan));
      const zNorm = clamp((nz + 1) * 0.5, 0, 1);
      for (let y = y0; y <= y1; y++) {
        // Crown ring on forehead
        const crownD = Math.hypot((u - 0.76) * 2.2, (zNorm - 0.84) * 2.2);
        let col;
        if (crownD < 0.16) col = "#142444";
        else if (crownD < 0.28) col = "#28a8ff";
        else {
          // Bright blue body family (NO yellow belly blend → avoids olive)
          col = dorsalVentralColor("#1560c8", "#2a9ae8", "#7ec8f0", zNorm);
          // Sparse gold speckles (not 26%)
          if (hash3(Math.round(u * 40), y, Math.round(zNorm * 24), 19) < 0.10) {
            col = mixColor(col, "#f8d840", 0.45);
          }
        }
        vc.set(x, y, z, col);
      }
    }
  }

  // Yellow rounded tail
  const tailTop = 7.2;
  for (let x = xTail; x <= xPed + 1; x++) {
    const tu = (xPed + 1 - x) / Math.max(1, xPed + 1 - xTail);
    const span = 1.6 + (tailTop - 1.6) * Math.pow(tu, 0.7);
    const z0 = Math.max(1, Math.round(czMid - span));
    const z1 = Math.min(L - 2, Math.round(czMid + span));
    for (let z = z0; z <= z1; z++) {
      const rel = Math.abs(z - czMid) / Math.max(1, span);
      if (tu > 0.72 && rel > Math.sqrt(Math.max(0, 1 - Math.pow((tu - 0.72) / 0.32, 2)))) continue;
      const col = mixColor("#f0be20", "#ffe858", tu);
      vc.set(x, Math.round(cy), z, col);
      if (tu < 0.3) {
        vc.set(x, Math.round(cy) - 1, z, col);
        vc.set(x, Math.round(cy) + 1, z, col);
      }
    }
  }

  // Dorsal: yellow with blue tips
  for (let x = xPed; x <= xNose - 2; x++) {
    const u = (x - xPed) / Math.max(1, xNose - xPed);
    if (u < 0.06 || u > 0.76) continue;
    const h = u < 0.28 ? 5.5 : 4.0;
    const za = 22, zb = Math.min(L - 1, Math.round(22 + h));
    for (let z = za; z <= zb; z++) {
      const ft = (z - za) / Math.max(1, zb - za);
      vc.set(x, Math.round(cy), z, ft > 0.72 ? "#28a8ff" : "#e8b428");
    }
  }
  // Anal
  for (let x = xPed; x <= xNose - 2; x++) {
    const u = (x - xPed) / Math.max(1, xNose - xPed);
    if (u <= 0.08 || u >= 0.64) continue;
    for (let z = 0; z <= 5; z++) {
      const ft = (5 - z) / 5;
      vc.set(x, Math.round(cy), z, ft > 0.7 ? "#28a8ff" : "#e89828");
    }
  }
  // Yellow pectoral stubs (will also set translucent pec below)
  const px = Math.round(xPed + (xNose - xPed) * 0.64);
  const pz = Math.round(czMid - maxHalfZ * 0.18);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const fx = Math.round(px - i * 0.85);
      const fy = Math.round(cy + side * (maxHalfY * 0.62 + i * 0.75));
      const fz = Math.round(pz - i * 0.25);
      const c = t > 0.7 ? "#d49818" : "#f8d030";
      vc.set(fx, fy, fz, c);
      vc.set(fx, fy, fz + 1, c);
    }
  }

  const eyeX = Math.round(xPed + (xNose - xPed) * 0.84);
  const eyeZ = Math.round(czMid + maxHalfZ * 0.22);
  vc.drawEye(eyeX, eyeZ, { pupilHex: "#14181e", irisHex: "#d8c898", glintHex: "#f4f8fc" });

  const rebuilt = vc.toStack({
    id: st.id,
    name: st.name,
    category: st.category || "近海",
    region: st.region || "global",
    group: st.group || "珊瑚礁",
  });
  st.width = rebuilt.width;
  st.height = rebuilt.height;
  st.layers = rebuilt.layers;
  st.palette = rebuilt.palette;
  st.slices = rebuilt.slices;
  st.layerStep = rebuilt.layerStep || 1.42;

  // Translucent fins — yellow caudal / yellow-blue median, yellow pec
  st.fins = {
    version: 1,
    meta: { mode: "standard", bodyColor: "#2a9ae8" },
    palette: {
      m: "#f0be20a6",
      l: "#ffe8588f",
      r: "#28a8ffc9",
      e: "#d49818de",
    },
    dorsal: { style: "single", layers: [] },
    anal: { style: "single", layers: [] },
    caudal: { style: "rounded", layers: [] },
  };
  buildCustomCaudal(st, "rounded", { tailLen: 10, halfH: 7.0, pedSpread: 0.42 });
  const m = measureSolid(st);
  const dPts = [], aPts = [];
  for (let x = Math.round(m.xMin + (m.xMax - m.xMin) * 0.12); x <= Math.round(m.xMin + (m.xMax - m.xMin) * 0.72); x++) {
    const topZ = m.colZMax[x] >= 0 ? m.colZMax[x] : m.zMax;
    const botZ = m.colZMin[x] < m.L ? m.colZMin[x] : m.zMin;
    for (let dz = 1; dz <= 4; dz++) {
      if (topZ + dz < st.layers) dPts.push({ x, y: m.yCenter, z: topZ + dz, ch: dz === 4 ? "r" : "m" });
      if (botZ - dz >= 0) aPts.push({ x, y: m.yCenter, z: botZ - dz, ch: dz === 4 ? "r" : "m" });
    }
  }
  st.fins.dorsal = { style: "single", layers: rowsToFinLayers(dPts) };
  st.fins.anal = { style: "single", layers: rowsToFinLayers(aPts) };

  const pecW = 9, pecH = 7;
  const grid = kit.createGrid(pecW, pecH);
  for (let y = 0; y < pecH; y++) {
    for (let x = 0; x < pecW; x++) {
      const u = x / (pecW - 1), v = Math.abs(y - (pecH - 1) / 2) / ((pecH - 1) / 2);
      if (u * 0.9 + v * 0.7 <= 1) grid[y][x] = v > 0.65 || u > 0.85 ? "e" : "m";
    }
  }
  st.fins.pectoral = {
    style: "fan",
    anchorX: Math.round(m.xMin + (m.xMax - m.xMin) * 0.64),
    anchorY: m.yCenter,
    offsetY: 1,
    anchorZ: Math.round((m.zMin + m.zMax) * 0.42),
    pivotX: pecW - 1,
    pivotY: Math.floor(pecH / 2),
    width: pecW,
    height: pecH,
    thickness: 1,
    restAngle: 0.4,
    maxSweep: 0.5,
    grid: grid.map((r) => r.join("")),
  };
}

// ============================================================================
// Locomotion overrides: reduce vertical body wave for otariid foreflipper propulsion
// ============================================================================

function updateLocomotionOverrides(filePath) {
  delete require.cache[require.resolve(filePath)];
  const OVERRIDES = require(filePath);
  for (const id of ["jiazhouhaishi", "beihaishi", "haigou"]) {
    OVERRIDES[id] = Object.assign({}, OVERRIDES[id] || {}, {
      locomotion: "PINNIPED_SWIM",
      waterLayer: "top",
      verticalWaveAmp: 0.12,
      waveAmp: 0,
      pectoralFreq: 2.8,
    });
  }
  const nl = String.fromCharCode(10);
  const q = String.fromCharCode(34);
  const body = [
    "// 鱼册 · 物种级运动模态与水层精细覆盖（供 swim-engine.js 读取）",
    "(function (root) {",
    "  " + q + "use strict" + q + ";",
    "  const OVERRIDES = " + JSON.stringify(OVERRIDES, null, 2) + ";",
    "  root.YUCE_LOCOMOTION_OVERRIDES = OVERRIDES;",
    "  if (typeof module !== " + q + "undefined" + q + " && module.exports) module.exports = OVERRIDES;",
    "})(typeof window !== " + q + "undefined" + q + " ? window : globalThis);",
    "",
  ].join(nl);
  fs.writeFileSync(filePath, body, "utf8");
}

// ============================================================================

function applyRecheckMustFix(stacks) {
  const byId = Object.fromEntries(stacks.map((s) => [s.id, s]));
  const log = [];

  // Flatfish eyes (right-eyed / left-eyed). Most Pacific/Atlantic/European flounders are right-eyed (-1).
  const flatfish = [
    ["taipingyangdabimu", -1],
    ["ouzhoubimu", -1],
    ["ouzhoudie", -1],
    ["daxiyangbimu", -1],
    ["banhuasheta", -1],
  ];
  for (const [id, side] of flatfish) {
    if (!byId[id]) throw new Error("missing " + id);
    fixFlatfishEyes(byId[id], side);
    log.push(id + ":paired-eyes" + (id === "ouzhoudie" ? "+orange-cleanup" : ""));
  }

  fixHongniangyu(byId.hongniangyu);
  log.push("hongniangyu:green-pectoral-palette");

  for (const id of ["jiazhouhaishi", "beihaishi", "haigou"]) {
    fixSeaLionLimbs(byId[id]);
    log.push(id + ":articulated-foreflippers+trim-static");
  }

  fixBanji(byId.banji);
  log.push("banji:reattach-forked-caudal");

  fixYanli(byId.yanli);
  log.push("yanli:carp-proportions");

  fixJiguanyu(byId.jiguanyu);
  log.push("jiguanyu:forehead-crest");

  fixHuanghoushenxian(byId.huanghoushenxian);
  log.push("huanghoushenxian:blue-body-yellow-tail-crown");

  return log;
}

module.exports = { applyRecheckMustFix };

if (require.main === module) {
  const file = process.argv[2] ? path.resolve(process.argv[2]) : path.join(REPO, "stack-data.js");
  const locoFile = path.join(REPO, "locomotion-overrides.js");
  delete require.cache[require.resolve(file)];
  const stacks = require(file);
  if (stacks.length !== 500) throw new Error("Expected 500 stacks, got " + stacks.length);
  const log = applyRecheckMustFix(stacks);
  kit.writeCompactStackData(file, stacks);
  updateLocomotionOverrides(locoFile);
  console.log("Recheck must-fix applied (" + log.length + "):");
  for (const line of log) console.log(" - " + line);
  console.log("Wrote", file);
  console.log("Updated locomotion overrides for jiazhouhaishi/beihaishi/haigou (verticalWaveAmp=0.12)");
}
