#!/usr/bin/env node
// QA Batch 3: Batch Tail-Template Fixes & Signature P0 Species Shape Refurbishment (idempotent).
// Covers all remaining P0 shape/tail items across Freshwater (18), Saltwater (11),
// Coral Reef (8 + haima flutter), and Deep Sea (2) = 40 species total.
// Usage: node tools/qa-batch3-fix.js [stack-data.js path]
"use strict";
const fs = require("fs");
const path = require("path");
const kit = require("./fins/fin-kit.js");

const REPO = path.resolve(__dirname, "..");

// ============================================================================
// Shared Geometry & Voxel Helpers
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

function makeEmptySlices(W, H, L) {
  return Array.from({ length: L }, () =>
    Array.from({ length: H }, () => Array(W).fill("."))
  );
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
  const W = st.width, H = st.height, L = st.slices.length;
  let xMin = W, xMax = -1, yMin = H, yMax = -1, zMin = L, zMax = -1;
  const colZMin = new Int16Array(W).fill(L);
  const colZMax = new Int16Array(W).fill(-1);
  const colYW = new Int16Array(W).fill(0);
  for (let z = 0; z < L; z++) {
    const sl = st.slices[z];
    for (let y = 0; y < H; y++) {
      const row = sl[y];
      for (let x = 0; x < W; x++) {
        if (row[x] !== ".") {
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

function ensureLayers(st, targetL, shiftZ) {
  const L = st.slices.length;
  const target = Math.min(30, Math.max(L, targetL));
  const emptySlice = () => Array.from({ length: st.height }, () => ".".repeat(st.width));
  if (shiftZ && shiftZ !== 0) {
    const out = Array.from({ length: target }, emptySlice);
    for (let z = 0; z < L; z++) {
      const nz = z + shiftZ;
      if (nz >= 0 && nz < target) out[nz] = st.slices[z].slice();
    }
    st.slices = out;
    st.layers = target;
    if (st.fins) {
      for (const pn of ["dorsal", "caudal", "anal", "pelvic"]) {
        const part = st.fins[pn];
        if (!part || !Array.isArray(part.layers)) continue;
        part.layers = part.layers
          .map((fl) => ({ ...fl, z: fl.z + shiftZ }))
          .filter((fl) => fl.z >= 0 && fl.z < target);
      }
      if (st.fins.pectoral && st.fins.pectoral.anchorZ != null) {
        st.fins.pectoral.anchorZ = Math.max(0, Math.min(target - 1, st.fins.pectoral.anchorZ + shiftZ));
      }
    }
  } else if (target > L) {
    while (st.slices.length < target) st.slices.push(emptySlice());
    st.layers = target;
  }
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

// ============================================================================
// 1. Batch Tail-Template Builder (Forked / Lunate / Emarginate / Rounded)
// ============================================================================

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
      } else if (style === "lunate") {
        const notchU = 0.26;
        const outerV = 0.18 + 0.84 * Math.pow(u, 0.65);
        const innerV = u > notchU ? Math.pow((u - notchU) / (1 - notchU), 0.82) * 0.82 : -1;
        if (v <= outerV && v >= innerV) {
          inside = true;
          if (outerV - v < 0.15 || (innerV >= 0 && v - innerV < 0.14) || u > 0.88) isEdge = true;
        }
      } else if (style === "emarginate") {
        const notchU = 0.68;
        const outerV = 0.34 + 0.66 * Math.pow(u, 0.75);
        const innerV = u > notchU ? ((u - notchU) / (1 - notchU)) * 0.55 : -1;
        if (v <= outerV && v >= innerV) {
          inside = true;
          if (outerV - v < 0.15 || u > 0.86) isEdge = true;
        }
      } else if (style === "rounded") {
        const pedSpread = opts.pedSpread != null ? opts.pedSpread : 0.38;
        const maxU = Math.sqrt(Math.max(0, 1 - Math.pow(v, 2.05)));
        const topV = pedSpread + (1 - pedSpread) * Math.sin(Math.min(1, u * 1.35) * Math.PI * 0.5);
        if (u <= maxU && v <= topV) {
          inside = true;
          if (maxU - u < 0.14 || topV - v < 0.14) isEdge = true;
        }
      } else if (style === "rounded_truncate") {
        const maxU = Math.sqrt(Math.max(0, 1 - Math.pow(v, 3.2)));
        const topV = 0.38 + 0.62 * Math.pow(Math.min(1, u * 1.4), 0.65);
        if (u <= maxU && v <= topV) {
          inside = true;
          if (maxU - u < 0.13 || topV - v < 0.14) isEdge = true;
        }
      } else if (style === "lanceolate") {
        const maxU = Math.pow(Math.max(0, 1 - Math.pow(v, 1.55)), 0.75);
        const topV = 0.36 + 0.64 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.5);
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
        pts.push({ x, y: g.yCenter, z, ch });
      }
    }
  }

  st.fins.caudal = {
    style: style === "lunate" ? "forked" : (style === "rounded_truncate" || style === "lanceolate" ? "rounded" : style),
    layers: rowsToFinLayers(pts),
  };
}

function buildElongatedMedianFin(st, partName, opts) {
  ensureFinsPalette(st);
  const g = measureSolid(st);
  const keys = opts.keys || { m: "m", l: "l", r: "r", e: "e" };
  const x0 = Math.max(0, Math.round(g.xMin + (g.xMax - g.xMin) * opts.startFrac));
  const x1 = Math.min(g.W - 1, Math.round(g.xMin + (g.xMax - g.xMin) * opts.endFrac));
  const isDorsal = partName === "dorsal";
  const pts = [];

  for (let x = x0; x <= x1; x++) {
    const t = (x - x0) / Math.max(1, x1 - x0);
    const baseZ = isDorsal
      ? (g.colZMax[x] >= 0 ? g.colZMax[x] : g.zMax)
      : (g.colZMin[x] < g.L ? g.colZMin[x] : g.zMin);
    const hProfile = opts.heightFn ? opts.heightFn(t) : Math.sin(Math.pow(t, 0.8) * Math.PI) * (opts.maxH || 4);
    const h = Math.round(hProfile);
    if (h <= 0) continue;
    for (let dz = 1; dz <= h; dz++) {
      const z = isDorsal ? baseZ + dz : baseZ - dz;
      if (z < 0 || z >= st.layers) continue;
      let ch = keys.m;
      if (dz === h || x === x0 || x === x1) ch = keys.e;
      else if (dz === 1) ch = keys.l;
      else if ((x % 3) === 0) ch = keys.r;
      pts.push({ x, y: g.yCenter, z, ch });
    }
  }
  st.fins[partName] = {
    style: opts.style || (isDorsal ? "single" : "rounded"),
    layers: rowsToFinLayers(pts),
  };
}

// ============================================================================
// 2. Freshwater Species Specific Fixes (18 species)
// ============================================================================

function fixFreshwater(byId, log) {
  buildCustomCaudal(byId.jiyu, "forked", { tailLen: 13, notchU: 0.34, halfH: 9.5 });
  log.push("jiyu:forked-tail");

  buildCustomCaudal(byId.yueli, "rounded", { tailLen: 12, halfH: 6.2 });
  log.push("yueli:rounded-tail");

  buildCustomCaudal(byId.banli, "rounded", { tailLen: 12, halfH: 6.4 });
  buildElongatedMedianFin(byId.banli, "dorsal", {
    startFrac: 0.08, endFrac: 0.72,
    heightFn: (t) => 2.5 + 1.8 * Math.sin(t * Math.PI),
  });
  buildElongatedMedianFin(byId.banli, "anal", {
    startFrac: 0.08, endFrac: 0.56,
    heightFn: (t) => 2.0 + 1.4 * Math.sin(t * Math.PI),
  });
  log.push("banli:rounded-tail+long-dorsal-anal");

  buildCustomCaudal(byId.duoman, "rounded", { tailLen: 13, halfH: 7.0 });
  buildElongatedMedianFin(byId.duoman, "dorsal", {
    startFrac: 0.07, endFrac: 0.74,
    heightFn: (t) => 2.6 + 1.8 * Math.sin(t * Math.PI),
  });
  buildElongatedMedianFin(byId.duoman, "anal", {
    startFrac: 0.07, endFrac: 0.58,
    heightFn: (t) => 2.2 + 1.4 * Math.sin(t * Math.PI),
  });
  log.push("duoman:rounded-tail+long-dorsal-anal");

  buildCustomCaudal(byId.yanjingsheleilong, "rounded", { tailLen: 12, halfH: 6.5 });
  log.push("yanjingsheleilong:rounded-tail");

  for (const id of ["huangsang", "changwenwei", "heisang", "cusun"]) {
    buildCustomCaudal(byId[id], "forked", { tailLen: 13, notchU: 0.30, halfH: 7.6 });
    log.push(id + ":forked-tail");
  }

  buildCustomCaudal(byId.lannianyu, "forked", { tailLen: 15, notchU: 0.26, halfH: 8.6 });
  buildElongatedMedianFin(byId.lannianyu, "anal", {
    startFrac: 0.12, endFrac: 0.58,
    heightFn: (t) => (t < 0.1 ? 2.5 : t > 0.88 ? 2.5 : 4.0),
  });
  log.push("lannianyu:deep-forked-tail+long-anal");

  for (const id of ["shatangli", "tangli"]) {
    buildCustomCaudal(byId[id], "rounded", { tailLen: 11, halfH: 6.2 });
    log.push(id + ":rounded-tail");
  }

  buildCustomCaudal(byId.luohanyu, "rounded", { tailLen: 12, halfH: 9.5, pedSpread: 0.45 });
  buildElongatedMedianFin(byId.luohanyu, "dorsal", {
    startFrac: 0.06, endFrac: 0.72,
    heightFn: (t) => 2.5 + 3.2 * Math.pow(1 - t, 0.7) * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5),
  });
  buildElongatedMedianFin(byId.luohanyu, "anal", {
    startFrac: 0.06, endFrac: 0.52,
    heightFn: (t) => 2.2 + 2.8 * Math.pow(1 - t, 0.65) * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5),
  });
  log.push("luohanyu:broad-rounded-fan");

  buildCustomCaudal(byId.heiboluo, "rounded_truncate", { tailLen: 11, halfH: 8.8 });
  log.push("heiboluo:rounded-truncate-tail");

  {
    const st = byId.hongweinian;
    const g = toMutSlices(st);
    const redChars = new Set(["n", "o", "p", "q", "r", "s", "t", "u", "v", "w", "x", "y"]);
    for (let z = 0; z < g.length; z++) {
      for (let y = 0; y < g[0].length; y++) {
        for (let x = 0; x < g[0][0].length; x++) {
          if (redChars.has(g[z][y][x])) {
            g[z][y][x] = z <= 4 ? "h" : "a";
          }
        }
      }
    }
    commitSlices(st, g);
    ensureFinsPalette(st);
    st.fins.palette.R = "#e84222cc";
    st.fins.palette.L = "#ff6a3cb8";
    st.fins.palette.K = "#c62c16de";
    st.fins.palette.E = "#8e1a0ce8";
    buildCustomCaudal(st, "emarginate", {
      tailLen: 14, halfH: 8.0,
      keys: { m: "R", l: "L", r: "K", e: "E" },
    });
    log.push("hongweinian:orange-red-tail+clean-belly");
  }

  {
    const st = byId.jugusheyu;
    st.palette.R = "#d84a38";
    st.palette.Q = "#b83628";
    const m = measureSolid(st);
    const g = toMutSlices(st);
    const postX = Math.round(m.xMin + (m.xMax - m.xMin) * 0.34);
    for (let z = m.zMin + 2; z <= m.zMax; z++) {
      for (let y = 0; y < st.height; y++) {
        for (let x = m.xMin; x <= postX; x++) {
          if (g[z][y][x] !== ".") {
            const exposed = y === 0 || y === st.height - 1 || g[z][y - 1][x] === "." || g[z][y + 1][x] === ".";
            if (exposed && ((x + z) % 3 === 0)) {
              g[z][y][x] = (x + y) % 2 === 0 ? "R" : "Q";
            }
          }
        }
      }
    }
    commitSlices(st, g);
    buildCustomCaudal(st, "rounded", { tailLen: 11, halfH: 6.4 });
    buildElongatedMedianFin(st, "dorsal", {
      startFrac: 0.04, endFrac: 0.36,
      heightFn: (t) => 2.2 + 2.0 * Math.sin(t * Math.PI),
    });
    buildElongatedMedianFin(st, "anal", {
      startFrac: 0.04, endFrac: 0.36,
      heightFn: (t) => 2.0 + 1.8 * Math.sin(t * Math.PI),
    });
    log.push("jugusheyu:rounded-tail+posterior-dorsal+red-scales");
  }

  buildCustomCaudal(byId.youlinghuojian, "rounded", { tailLen: 11, halfH: 6.2 });
  buildElongatedMedianFin(byId.youlinghuojian, "dorsal", {
    startFrac: 0.06, endFrac: 0.28,
    heightFn: (t) => 2.0 + 2.2 * Math.sin(t * Math.PI),
  });
  log.push("youlinghuojian:rounded-tail+posterior-dorsal");

  {
    const st = byId.tantuyu;
    ensureLayers(st, 26, 0);
    buildCustomCaudal(st, "lanceolate", { tailLen: 12, halfH: 6.0 });
    buildElongatedMedianFin(st, "dorsal", {
      startFrac: 0.14, endFrac: 0.72,
      heightFn: (t) => {
        if (t > 0.44 && t < 0.52) return 0;
        if (t >= 0.52) {
          const u = (t - 0.52) / 0.48;
          return 3.0 + 5.0 * Math.sin(u * Math.PI);
        }
        const u = t / 0.44;
        return 2.0 + 2.4 * Math.sin(u * Math.PI);
      },
    });
    if (st.fins.pectoral) {
      st.fins.pectoral.thickness = 2;
      st.fins.pectoral.restAngle = 0.25;
    }
    log.push("tantuyu:lanceolate-tail+sail-dorsal");
  }
}

// ============================================================================
// 3. Saltwater Species Fixes (11 species)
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
        } else if (ch === "g") {
          const hash = ((x * 73 + y * 137 + z * 31) & 15);
          g[z][y][x] = hash === 0 ? "g" : (hash < 6 ? "d" : (hash < 11 ? "e" : "f"));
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

function fixSaltwater(byId, log) {
  fixFlatfishEyes(byId.bimu, -1); log.push("bimu:paired-eyes");
  fixFlatfishEyes(byId.yaping, -1); log.push("yaping:paired-eyes");
  fixFlatfishEyes(byId.gaoyandie, 1); log.push("gaoyandie:paired-eyes");
  fixFlatfishEyes(byId.duobaoyu, -1); log.push("duobaoyu:paired-eyes");

  for (const id of ["bayu", "ciba"]) {
    const st = byId[id];
    buildCustomCaudal(st, "lunate", { tailLen: 14, halfH: 8.5 });
    const g = measureSolid(st);
    const finletStart = g.pedX + 2;
    const finletEnd = Math.round(g.xMin + (g.xMax - g.xMin) * 0.34);
    const dPts = [];
    const aPts = [];
    for (let x = finletStart; x <= finletEnd; x += 3) {
      const topZ = g.colZMax[x] >= 0 ? g.colZMax[x] : g.zMax;
      const botZ = g.colZMin[x] < g.L ? g.colZMin[x] : g.zMin;
      if (topZ + 1 < st.layers) dPts.push({ x, y: g.yCenter, z: topZ + 1, ch: "e" });
      if (botZ - 1 >= 0) aPts.push({ x, y: g.yCenter, z: botZ - 1, ch: "e" });
    }
    if (!st.fins._b3Finlets) {
      if (st.fins.dorsal && Array.isArray(st.fins.dorsal.layers)) st.fins.dorsal.layers = st.fins.dorsal.layers.concat(rowsToFinLayers(dPts));
      if (st.fins.anal && Array.isArray(st.fins.anal.layers)) st.fins.anal.layers = st.fins.anal.layers.concat(rowsToFinLayers(aPts));
      st.fins._b3Finlets = true;
    }
    log.push(id + ":lunate-tail+finlets");
  }

  {
    const st = byId.changqijinqiang;
    const g = measureSolid(st);
    const pecW = 28, pecH = 12;
    const pivX = pecW - 3, pivY = 1;
    const grid = kit.createGrid(pecW, pecH);
    for (let x = 0; x < pecW; x++) {
      const t = (pivX - x) / Math.max(1, pivX);
      if (t < -0.08 || t > 1.0) continue;
      const u = Math.max(0, t);
      const yc = pivY + Math.pow(u, 0.72) * (pecH - 3.2);
      const halfThick = Math.max(0.6, (1 - u * 0.78) * 2.1);
      for (let y = 0; y < pecH; y++) {
        if (Math.abs(y - yc) <= halfThick) grid[y][x] = "m";
      }
    }
    const styled = kit.styleFinGrid(grid, pivX, pivY, {
      rootSide: "right",
      rootHalfW: 2.2,
      raySpacing: 0.25,
      lightDist: 4.0,
    });
    st.fins.pectoral = {
      style: "scythe",
      anchorX: Math.round(g.xMin + (g.xMax - g.xMin) * 0.72),
      anchorY: g.yCenter,
      offsetY: Math.round((g.yMax - g.yCenter + 0.5) * 10) / 10,
      anchorZ: Math.round((g.zMin + (g.zMax - g.zMin) * 0.42) * 10) / 10,
      pivotX: pivX,
      pivotY: pivY,
      width: pecW,
      height: pecH,
      thickness: 1,
      restAngle: 0.08,
      maxSweep: 0.24,
      grid: styled,
    };
    log.push("changqijinqiang:long-scythe-pectoral");
  }

  {
    const st = byId.ankang;
    ensureLayers(st, 22, 0);
    const m = measureSolid(st);
    const g = toMutSlices(st);
    st.palette.L = "#fff4a8";
    st.palette.G = "#ffd458";
    st.palette.S = "#5a4e3e";
    const cy = m.yCenter;
    const rodPts = [
      [54, 11], [55, 12], [56, 13], [57, 14], [58, 15], [59, 16],
      [60, 17], [61, 17], [62, 18], [63, 18], [64, 18], [65, 18],
      [66, 17], [67, 17], [68, 16], [69, 15], [69, 14],
    ];
    for (const [rx, rz] of rodPts) setVox(g, rx, cy, rz, "S");
    fillEllipsoid(g, 70, cy, 13, 1.8, 1.6, 1.8, (x, y, z, dx, dy, dz) =>
      (dx * dx + dy * dy + dz * dz < 0.45) ? "L" : "G"
    );
    commitSlices(st, g);
    log.push("ankang:illicium+lure");
  }

  {
    const st = byId.sishishen;
    ensureFinsPalette(st);
    const m = measureSolid(st);
    const cy = m.yCenter;
    st.fins.palette.F = "#eef6ffd8";
    st.fins.palette.G = "#c8dff0b8";

    const dPts = [];
    const dFilaments = [
      { sx: 36, sz: 22, ex: 1, ez: 29, arch: 4.5 },
      { sx: 33, sz: 22, ex: 0, ez: 27, arch: 3.8 },
      { sx: 30, sz: 21, ex: 2, ez: 25, arch: 3.0 },
      { sx: 27, sz: 20, ex: 4, ez: 23, arch: 2.2 },
    ];
    for (const f of dFilaments) {
      const steps = Math.abs(f.sx - f.ex) * 2;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = Math.round(f.sx + (f.ex - f.sx) * t);
        const z = Math.round(f.sz + (f.ez - f.sz) * t + Math.sin(t * Math.PI) * f.arch);
        if (x >= 0 && x < st.width && z >= 0 && z < st.layers) {
          dPts.push({ x, y: cy, z, ch: t < 0.3 ? "F" : "G" });
        }
      }
    }
    if (!st.fins._b3Filaments && st.fins.dorsal && Array.isArray(st.fins.dorsal.layers)) {
      st.fins.dorsal.layers = st.fins.dorsal.layers.concat(rowsToFinLayers(dPts));
    }

    const aPts = [];
    const aFilaments = [
      { sx: 34, sz: 4, ex: 2, ez: 0, arch: -2.2 },
      { sx: 31, sz: 4, ex: 1, ez: 1, arch: -1.8 },
      { sx: 28, sz: 5, ex: 4, ez: 2, arch: -1.4 },
    ];
    for (const f of aFilaments) {
      const steps = Math.abs(f.sx - f.ex) * 2;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = Math.round(f.sx + (f.ex - f.sx) * t);
        const z = Math.round(f.sz + (f.ez - f.sz) * t + Math.sin(t * Math.PI) * f.arch);
        if (x >= 0 && x < st.width && z >= 0 && z < st.layers) {
          aPts.push({ x, y: cy, z, ch: t < 0.3 ? "F" : "G" });
        }
      }
    }
    if (!st.fins._b3Filaments && st.fins.anal && Array.isArray(st.fins.anal.layers)) {
      st.fins.anal.layers = st.fins.anal.layers.concat(rowsToFinLayers(aPts));
    }
    st.fins._b3Filaments = true;
    log.push("sishishen:trailing-filaments");
  }

  {
    const st = byId.daiyu;
    const m = measureSolid(st);
    const g = toMutSlices(st);
    const W = st.width, H = st.height, L = st.layers;
    const cy = m.yCenter;
    const zMid = Math.round((m.zMin + m.zMax) * 0.5);
    const taperEndX = Math.round(W * 0.42);

    for (let z = 0; z < L; z++) {
      for (let y = 0; y < H; y++) {
        for (let x = 0; x <= taperEndX; x++) {
          g[z][y][x] = ".";
        }
      }
    }
    const maxHalfZ = (m.zMax - m.zMin) * 0.5;
    for (let x = 1; x <= taperEndX; x++) {
      const t = (x - 1) / Math.max(1, taperEndX - 1);
      const hz = Math.max(0.4, Math.pow(t, 0.85) * maxHalfZ);
      const hy = t < 0.25 ? 0 : (t < 0.65 ? 1 : 2);
      for (let z = Math.floor(zMid - hz); z <= Math.ceil(zMid + hz); z++) {
        if (z < 0 || z >= L) continue;
        const zn = (z - (zMid - hz)) / Math.max(0.5, 2 * hz);
        for (let dy = -hy; dy <= hy; dy++) {
          const y = cy + dy;
          if (y < 0 || y >= H) continue;
          let ch = "a";
          if (zn > 0.78) ch = "f";
          else if (zn > 0.6) ch = "c";
          else if (zn > 0.35) ch = "m";
          else ch = "b";
          g[z][y][x] = ch;
        }
      }
    }
    for (let x = taperEndX + 1; x < W - 12; x++) {
      for (let z = zMid - 1; z <= zMid + 1; z++) {
        for (let y = 0; y < H; y++) {
          if (g[z][y][x] !== "." && g[z][y][x] !== "n" && g[z][y][x] !== "o") {
            const edge = y === 0 || y === H - 1 || g[z][y - 1][x] === "." || g[z][y + 1][x] === ".";
            if (edge && z === zMid) g[z][y][x] = "a";
          }
        }
      }
    }
    commitSlices(st, g);
    buildElongatedMedianFin(st, "dorsal", {
      startFrac: 0.06, endFrac: 0.84,
      style: "ribbon",
      heightFn: (t) => Math.max(1, Math.round(1.2 + 2.2 * Math.pow(t, 0.5))),
    });
    st.fins.anal = { style: "none", layers: [] };
    st.fins.caudal = { style: "none", layers: [] };
    log.push("daiyu:hair-whip-tail+silver-ribbon");
  }

  {
    const st = byId.erchangjidi;
    const g = toMutSlices(st);
    const L = st.layers, H = st.height, W = st.width;
    for (let z = 21; z < L; z++) {
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          g[z][y][x] = ".";
        }
      }
    }
    commitSlices(st, g);
    const m = measureSolid(st);
    const cy = m.yCenter;
    ensureFinsPalette(st);
    st.fins.palette.S = "#d84c58e6";
    st.fins.palette.T = "#f28e96d4";

    const pts = [];
    for (let x = 18; x <= 44; x++) {
      const topZ = m.colZMax[x] >= 0 ? m.colZMax[x] : 19;
      const t = (x - 18) / 26;
      const h = Math.round(2.2 + 2.2 * Math.sin(t * Math.PI));
      for (let dz = 1; dz <= h; dz++) {
        const z = topZ + dz;
        if (z < L) pts.push({ x, y: cy, z, ch: dz === h ? "e" : (dz === 1 ? "l" : "m") });
      }
    }
    const spines = [
      { sx: 39, sz: 20, ex: 20, ez: 29, arch: 2.4 },
      { sx: 36, sz: 20, ex: 22, ez: 28, arch: 2.0 },
    ];
    for (const sp of spines) {
      const steps = 40;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = Math.round(sp.sx + (sp.ex - sp.sx) * t);
        const z = Math.round(sp.sz + (sp.ez - sp.sz) * t + Math.sin(t * Math.PI) * sp.arch);
        if (x >= 0 && x < W && z >= 0 && z < L) {
          pts.push({ x, y: cy, z, ch: t < 0.65 ? "S" : "T" });
        }
      }
    }
    st.fins.dorsal = { style: "single", layers: rowsToFinLayers(pts) };
    log.push("erchangjidi:continuous-long-spines");
  }
}

// ============================================================================
// 4. Coral Reef Signature P0 Species (8 species + haima dorsalFlutter)
// ============================================================================

function fixCoralReef(byId, log) {
  {
    const st = byId.guandaoyu;
    const m0 = measureSolid(st);
    if (m0.zMin > 0) ensureLayers(st, 30, -m0.zMin);
    const m = measureSolid(st);
    const g = toMutSlices(st);
    const cy = m.yCenter;
    const snoutZ = Math.round((m.zMin + m.zMax) * 0.45);
    if (!st.fins || !st.fins._b3Snout) for (let dx = 1; dx <= 2; dx++) {
      setVox(g, m.xMax + dx, cy, snoutZ, "a");
      setVox(g, m.xMax + dx, cy, snoutZ + 1, "g");
    }
    commitSlices(st, g);

    ensureFinsPalette(st);
    st.fins.palette.W = "#fffffff2";
    st.fins.palette.V = "#e8f0f8dc";
    st.fins.palette.Y = "#f8d428d8";

    const pts = [];
    for (let x = 12; x <= 26; x++) {
      const topZ = m.colZMax[x] >= 0 ? m.colZMax[x] : 22;
      const t = (x - 12) / 14;
      const h = Math.round(1.5 + 2.0 * Math.sin(t * Math.PI));
      for (let dz = 1; dz <= h; dz++) {
        if (topZ + dz < st.layers) pts.push({ x, y: cy, z: topZ + dz, ch: "Y" });
      }
    }
    const rootX = Math.round(m.xMin + (m.xMax - m.xMin) * 0.56);
    const rootZ = Math.min(22, (m.colZMax[rootX] >= 0 ? m.colZMax[rootX] : 20));
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = Math.round(rootX - t * (rootX - 1));
      const z = Math.round(rootZ + Math.pow(t, 0.42) * (st.layers - 1 - rootZ) - Math.pow(Math.max(0, t - 0.65), 1.6) * 4.0);
      const thick = t < 0.25 ? 2 : (t < 0.65 ? 1 : 0);
      for (let dx = 0; dx <= thick; dx++) {
        const px = Math.min(st.width - 1, x + dx);
        if (px >= 0 && z >= 0 && z < st.layers) {
          pts.push({ x: px, y: cy, z, ch: dx === 0 ? "W" : "V" });
        }
      }
    }
    st.fins.dorsal = { style: "single", layers: rowsToFinLayers(pts) };
    st.fins._b3Snout = true;
    log.push("guandaoyu:white-pennant+snout");
  }

  {
    const st = byId.lianyu2;
    const m0 = measureSolid(st);
    if (m0.zMin > 0) ensureLayers(st, 30, -m0.zMin);
    const m = measureSolid(st);
    const g = toMutSlices(st);
    const cy = m.yCenter;
    const snoutZ = Math.round((m.zMin + m.zMax) * 0.44);
    if (!st.fins || !st.fins._b3Snout) for (let dx = 1; dx <= 3; dx++) {
      const x = Math.min(st.width - 1, m.xMax + dx);
      setVox(g, x, cy, snoutZ, "a");
      setVox(g, x, cy, snoutZ + 1, dx <= 2 ? "e" : "a");
      if (dx <= 2) {
        setVox(g, x, cy - 1, snoutZ, "g");
        setVox(g, x, cy + 1, snoutZ, "g");
        setVox(g, x, cy - 1, snoutZ + 1, "e");
        setVox(g, x, cy + 1, snoutZ + 1, "e");
      }
    }
    setVox(g, m.xMax, cy, snoutZ + 2, "e");
    setVox(g, m.xMax - 1, cy, snoutZ + 2, "e");
    commitSlices(st, g);

    ensureFinsPalette(st);
    st.fins.palette.W = "#fffffff2";
    st.fins.palette.V = "#e2ecf6dc";
    st.fins.palette.B = "#181a22ec";
    st.fins.palette.D = "#282c38dc";
    st.fins.palette.K = "#0c0e14f5";
    // Batch 3.1: crescent tail edge must be jet black, not pale blue-white.
    st.fins.palette.E = "#121418f5";
    st.fins.palette.B = "#121418f5";
    st.fins.palette.D = "#1c2026f2";
    st.fins.palette.K = "#0a0c10f8";

    buildCustomCaudal(st, "lunate", {
      tailLen: 11, halfH: 9.2,
      keys: { m: "B", l: "D", r: "K", e: "E" },
    });

    const pts = [];
    const rootX = Math.round(m.xMin + (m.xMax - m.xMin) * 0.58);
    const rootZ = Math.min(22, (m.colZMax[rootX] >= 0 ? m.colZMax[rootX] : 20));
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = Math.round(rootX - t * (rootX - 0));
      const z = Math.round(rootZ + Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5) * (st.layers - 1 - rootZ));
      const thick = t < 0.30 ? 2 : (t < 0.72 ? 1 : 0);
      for (let dx = 0; dx <= thick; dx++) {
        const px = Math.min(st.width - 1, x + dx);
        if (px >= 0 && z >= 0 && z < st.layers) {
          pts.push({ x: px, y: cy, z, ch: dx === 0 ? "W" : "V" });
        }
      }
    }
    st.fins.dorsal = { style: "single", layers: rowsToFinLayers(pts) };
    st.fins._b3Snout = true;
    log.push("lianyu2:black-tail+orange-snout+white-sickle");
  }

  {
    const st = byId.shiziyu;
    const m0 = measureSolid(st);
    const g = toMutSlices(st);
    const cy = m0.yCenter;
    const maxKeepHalfY = 4; // Batch 3.1: slightly slimmer trunk
    for (let z = 0; z < st.layers; z++) {
      for (let y = 0; y < st.height; y++) {
        if (Math.abs(y - cy) > maxKeepHalfY) {
          for (let x = 0; x < st.width; x++) g[z][y][x] = ".";
        }
      }
    }
    for (let z = 19; z < st.layers; z++) {
      for (let y = 0; y < st.height; y++) {
        for (let x = 0; x < st.width; x++) g[z][y][x] = ".";
      }
    }
    commitSlices(st, g);

    const m = measureSolid(st);
    ensureFinsPalette(st);
    st.fins.palette.R = "#b82e24e8";
    st.fins.palette.W = "#faf4e8e2";
    st.fins.palette.K = "#6e1614f0";
    st.fins.palette.M = "#f0dcd466";

    const dPts = [];
    const spineXs = [45, 41, 37, 33, 29, 25, 21, 17];
    for (let si = 0; si < spineXs.length; si++) {
      const sx = spineXs[si];
      const baseZ = Math.max(15, m.colZMax[sx] >= 0 ? m.colZMax[sx] : 16);
      const len = 11 + (si >= 1 && si <= 4 ? 2 : 0);
      const tiltBack = 0.28 + si * 0.05;
      for (let step = 1; step <= len; step++) {
        const px = Math.round(sx - step * tiltBack);
        const pz = baseZ + step;
        if (px < 0 || px >= st.width || pz >= st.layers) continue;
        const ch = (step % 3 === 0) ? "W" : (step % 3 === 1 ? "R" : "K");
        dPts.push({ x: px, y: cy, z: pz, ch });
        if (step <= 2 && px + 1 < st.width) {
          dPts.push({ x: px + 1, y: cy, z: pz, ch: "M" });
        }
      }
    }
    st.fins.dorsal = { style: "spiny", layers: rowsToFinLayers(dPts) };

    // Batch 3.1: 6 separated radiating peacock rays, 1 voxel wide, with '.' gaps.
    const pecW = 28, pecH = 22;
    const pivX = 20, pivY = 1;
    const grid = kit.createGrid(pecW, pecH);
    const rayAngles = [0.55, 1.02, 1.48, 1.94, 2.40, 2.86];
    const rayLens = [16.0, 18.5, 20.0, 20.0, 18.5, 16.0];
    const line = (x0, y0, x1, y1) => {
      const pts = [];
      let x = Math.round(x0), y = Math.round(y0);
      const xe = Math.round(x1), ye = Math.round(y1);
      const dx = Math.abs(xe - x), dy = Math.abs(ye - y);
      const sx = x < xe ? 1 : -1, sy = y < ye ? 1 : -1;
      let err = dx - dy;
      for (let guard = 0; guard < 80; guard++) {
        pts.push([x, y]);
        if (x === xe && y === ye) break;
        const e2 = 2 * err;
        if (e2 > -dy) { err -= dy; x += sx; }
        if (e2 < dx) { err += dx; y += sy; }
      }
      return pts;
    };
    for (let ri = 0; ri < rayAngles.length; ri++) {
      const ang = rayAngles[ri];
      const pts = line(pivX, pivY, pivX + Math.cos(ang) * rayLens[ri], pivY + Math.sin(ang) * rayLens[ri]);
      for (let i = 0; i < pts.length; i++) {
        const [x, y] = pts[i];
        if (x < 0 || x >= pecW || y < 0 || y >= pecH) continue;
        const band = Math.floor(i / 3) % 2;
        grid[y][x] = band === 0 ? "R" : "W";
      }
    }
    // Open a gap wherever two rays became 8-connected away from the shared root.
    const rayOf = Array.from({ length: pecH }, () => Array(pecW).fill(-1));
    for (let ri = 0; ri < rayAngles.length; ri++) {
      const ang = rayAngles[ri];
      const pts = line(pivX, pivY, pivX + Math.cos(ang) * rayLens[ri], pivY + Math.sin(ang) * rayLens[ri]);
      for (const [x, y] of pts) {
        if (x < 0 || x >= pecW || y < 0 || y >= pecH) continue;
        if (rayOf[y][x] < 0) rayOf[y][x] = ri;
      }
    }
    for (let y = 0; y < pecH; y++) {
      for (let x = 0; x < pecW; x++) {
        const mine = rayOf[y][x];
        if (mine < 0) continue;
        if (Math.hypot(x - pivX, y - pivY) < 3.2) continue;
        let clash = false;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          if (!ox && !oy) continue;
          const nx = x + ox, ny = y + oy;
          if (nx < 0 || ny < 0 || nx >= pecW || ny >= pecH) continue;
          const other = rayOf[ny][nx];
          if (other >= 0 && other !== mine && other < mine) clash = true;
        }
        if (clash) { grid[y][x] = "."; rayOf[y][x] = -1; }
      }
    }

    st.fins.pectoral = {
      style: "fan",
      anchorX: Math.round(m.xMin + (m.xMax - m.xMin) * 0.68),
      anchorY: cy,
      offsetY: 4.5,
      anchorZ: Math.round((m.zMin + m.zMax) * 0.52),
      pivotX: pivX,
      pivotY: pivY,
      width: pecW,
      height: pecH,
      thickness: 1,
      restAngle: 0.22,
      maxSweep: 0.34,
      grid: kit.gridToStrings(grid),
    };
    log.push("shiziyu:separated-dorsal-spines+peacock-pectoral");
  }

  {
    const st = byId.zileida;
    ensureLayers(st, 30, 0);
    const m0 = measureSolid(st);
    const g = toMutSlices(st);
    if (m0.zMax - m0.zMin > 12) {
      for (let y = 0; y < st.height; y++) {
        for (let x = 0; x < st.width; x++) g[m0.zMax][y][x] = ".";
      }
      commitSlices(st, g);
    }
    const m = measureSolid(st);
    const cy = m.yCenter;
    ensureFinsPalette(st);
    st.fins.palette.A = "#e02868ee";
    st.fins.palette.B = "#a82498e2";
    st.fins.palette.C = "#f8e8fce6";

    const pts = [];
    for (let x = 16; x <= 33; x++) {
      const topZ = m.colZMax[x] >= 0 ? m.colZMax[x] : m.zMax;
      const t = (x - 16) / 17;
      const h = Math.round(2.0 + 1.8 * Math.sin(t * Math.PI));
      for (let dz = 1; dz <= h; dz++) {
        if (topZ + dz < st.layers) pts.push({ x, y: cy, z: topZ + dz, ch: dz === h ? "A" : "B" });
      }
    }
    const sx = Math.round(m.xMin + (m.xMax - m.xMin) * 0.64);
    const sz = (m.colZMax[sx] >= 0 ? m.colZMax[sx] : m.zMax);
    const topTarget = st.layers - 1;
    const hAnt = topTarget - sz;
    for (let step = 1; step <= hAnt; step++) {
      const t = step / hAnt;
      const x = Math.round(sx - t * 6.5);
      const z = sz + step;
      if (x >= 0 && x < st.width && z < st.layers) {
        pts.push({ x, y: cy, z, ch: t > 0.7 ? "C" : "A" });
        if (t < 0.45 && x - 1 >= 0) pts.push({ x: x - 1, y: cy, z, ch: "B" });
      }
    }
    st.fins.dorsal = { style: "single", layers: rowsToFinLayers(pts) };
    log.push("zileida:tall-antenna-dorsal+slim-body");
  }

  {
    const st = byId.shimeiren;
    const m = measureSolid(st);
    const g = toMutSlices(st);
    const splitX = Math.round(m.xMin + (m.xMax - m.xMin) * 0.50);
    const eyeChars = new Set(["x", "y", "z"]);
    let eyeX = -1, eyeZ = -1;
    for (let z = 0; z < st.layers; z++) {
      for (let y = 0; y < st.height; y++) {
        for (let x = 0; x < st.width; x++) {
          if (g[z][y][x] === "x") { eyeX = x; eyeZ = z; }
        }
      }
    }
    for (let z = 0; z < st.layers; z++) {
      const zn = (z - m.zMin) / Math.max(1, m.zMax - m.zMin);
      for (let y = 0; y < st.height; y++) {
        for (let x = 0; x < st.width; x++) {
          const ch = g[z][y][x];
          if (ch === "." || eyeChars.has(ch)) continue;
          if (x >= splitX) {
            if (eyeX >= 0 && Math.abs(x - eyeX) <= 2 && z > eyeZ + 1 && z <= eyeZ + 5) {
              g[z][y][x] = "b";
            } else {
              g[z][y][x] = zn > 0.7 ? "g" : (zn > 0.4 ? "h" : (zn > 0.18 ? "i" : "j"));
            }
          } else {
            g[z][y][x] = zn > 0.7 ? "a" : (zn > 0.4 ? "b" : (zn > 0.18 ? "e" : "c"));
          }
        }
      }
    }
    commitSlices(st, g);
    ensureFinsPalette(st);
    st.fins.palette.Y = "#ffe638d8";
    st.fins.palette.L = "#fff478c0";
    st.fins.palette.R = "#f0c418e0";
    st.fins.palette.E = "#c8960ce8";
    buildCustomCaudal(st, "rounded_truncate", {
      tailLen: 9, halfH: 7.5,
      keys: { m: "Y", l: "L", r: "R", e: "E" },
    });
    log.push("shimeiren:knife-edge-bicolor+yellow-tail");
  }

  {
    const st = byId.honghuoyu;
    const m = measureSolid(st);
    const g = toMutSlices(st);
    const splitX = Math.round(m.xMin + (m.xMax - m.xMin) * 0.50);
    const eyeChars = new Set(["L", "O", "P", "Q"]);
    for (let z = 0; z < st.layers; z++) {
      const zn = (z - m.zMin) / Math.max(1, m.zMax - m.zMin);
      for (let y = 0; y < st.height; y++) {
        for (let x = 0; x < st.width; x++) {
          const ch = g[z][y][x];
          if (ch === "." || eyeChars.has(ch)) continue;
          if (x >= splitX) {
            g[z][y][x] = zn > 0.7 ? "y" : (zn > 0.45 ? "z" : (zn > 0.2 ? "A" : "B"));
          } else {
            g[z][y][x] = zn > 0.7 ? "a" : (zn > 0.45 ? "d" : (zn > 0.2 ? "b" : "c"));
          }
        }
      }
    }
    commitSlices(st, g);
    ensureFinsPalette(st);
    st.fins.palette.Y = "#ffdd30d8";
    st.fins.palette.L = "#fff070c0";
    st.fins.palette.R = "#e8b814e0";
    st.fins.palette.E = "#b8880ce8";
    st.fins.palette.P = "#d830a0d8";
    st.fins.palette.K = "#14161cf0";
    buildCustomCaudal(st, "rounded", {
      tailLen: 9, halfH: 5.5,
      keys: { m: "Y", l: "L", r: "R", e: "E" },
    });
    if (st.fins.dorsal && Array.isArray(st.fins.dorsal.layers)) {
      for (const fl of st.fins.dorsal.layers) {
        fl.rows = fl.rows.map((row) =>
          row.split("").map((ch, rx) => {
            if (ch === ".") return ".";
            const gx = fl.x0 + rx;
            if (gx >= splitX + 6 && gx <= splitX + 9 && fl.z >= m.zMax + 1) return "K";
            return gx >= splitX ? "P" : "Y";
          }).join("")
        );
      }
    }
    log.push("honghuoyu:purple-front+gold-rear-tail");
  }

  buildHorizontalSeadragon(byId.caohailong, "weedy");
  log.push("caohailong:horizontal-seadragon+flutter");

  buildHorizontalSeadragon(byId.yehailong, "leafy");
  log.push("yehailong:horizontal-seadragon+flutter");

  if (byId.haima && byId.haima.fins && byId.haima.fins.dorsal) {
    byId.haima.fins.dorsal.flutter = { freqHz: 20, waveAmpVox: 1.8, waveK: 3.8 };
    log.push("haima:dorsal-flutter");
  }
}

function buildHorizontalSeadragon(st, kind) {
  const isWeedy = kind === "weedy";
  const W = 68, H = 22, L = 22;
  const g = makeEmptySlices(W, H, L);
  const cy = Math.floor(H / 2);

  st.layerStep = 0.92;
  if (isWeedy) {
    st.palette = {
      a: "#8c2462", b: "#b03258", c: "#d44834", d: "#e66e2c", e: "#f09438",
      f: "#f8d840", g: "#681c5c", h: "#9e2e74", i: "#c64690",
      k: "#141418", w: "#ffffff",
    };
  } else {
    st.palette = {
      a: "#587822", b: "#70942c", c: "#8cb036", d: "#a8ca44", e: "#c8dc54",
      f: "#e4e86c", g: "#42641a", h: "#9ec43c", i: "#bedc52",
      k: "#141418", w: "#ffffff",
    };
  }

  const centerZ = (x) => {
    if (x >= 52) return 11 - (x - 52) * 0.14;
    if (x >= 44) return 11 + Math.sin(((x - 44) / 8) * Math.PI) * 1.4;
    if (x >= 20) return 10.5 + Math.sin(((x - 20) / 24) * Math.PI) * 2.2;
    return 10.5 - Math.sin(((20 - x) / 18) * Math.PI * 0.65) * 1.8;
  };

  for (let x = 2; x <= 65; x++) {
    const cz = centerZ(x);
    let rz, ry;
    if (x >= 53) { rz = 1.05; ry = 1.0; }
    else if (x >= 46) { rz = 2.4; ry = 2.1; }
    else if (x >= 41) { rz = 1.7; ry = 1.5; }
    else if (x >= 22) {
      const u = (x - 22) / 19;
      rz = 2.4 + Math.sin(u * Math.PI) * 1.8;
      ry = 2.0 + Math.sin(u * Math.PI) * 1.2;
    } else {
      const u = (x - 2) / 20;
      rz = 0.75 + u * 1.55;
      ry = 0.7 + u * 1.2;
    }
    fillEllipsoid(g, x, cy, cz, 0.85, ry, rz, (vx, vy, vz, dx, dy, dz) => {
      if (isWeedy) {
        if (vx >= 24 && vx <= 40 && Math.abs(dy) > 0.6 && ((vx + vz) % 4 === 0)) return "f";
        if (dz > 0.35) return "b";
        if (dz > -0.25) return "c";
        return "d";
      } else {
        if (vx >= 24 && vx <= 42 && ((vx % 4 === 0) && Math.abs(dy) > 0.5)) return "f";
        if (dz > 0.35) return "b";
        if (dz > -0.25) return "c";
        return "d";
      }
    });
  }

  for (const s of [-1, 1]) {
    setVox(g, 49, cy + s * 2, 12, "k");
    setVox(g, 50, cy + s * 2, 12, "w");
    setVox(g, 49, cy + s * 2, 13, "f");
  }

  const drawFrond = (sx, sz, dx, dz, len, leafR, chStem, chLeaf) => {
    for (let i = 1; i <= len; i++) {
      const px = Math.round(sx + dx * i);
      const pz = Math.round(sz + dz * i);
      setVox(g, px, cy, pz, chStem);
      if (i >= len - 2) {
        fillEllipsoid(g, px, cy, pz, leafR, isWeedy ? 1.0 : 2.2, leafR * 0.85, chLeaf);
      }
    }
  };

  if (isWeedy) {
    drawFrond(48, 14, -0.35, 1.0, 5, 1.4, "g", "i");
    drawFrond(39, 15, -0.45, 0.9, 6, 1.6, "g", "h");
    drawFrond(31, 16, -0.50, 0.85, 6, 1.7, "g", "i");
    drawFrond(22, 13, -0.55, 0.85, 5, 1.5, "g", "h");
    drawFrond(12, 11, -0.55, 0.8, 5, 1.4, "g", "i");
    drawFrond(36, 9, -0.4, -0.9, 6, 1.6, "g", "i");
    drawFrond(27, 8, -0.45, -0.9, 6, 1.6, "g", "h");
    drawFrond(16, 8, -0.5, -0.8, 5, 1.4, "g", "i");
  } else {
    drawFrond(50, 14, -0.25, 1.0, 6, 2.2, "g", "h");
    drawFrond(43, 14, -0.40, 0.95, 7, 2.6, "g", "i");
    drawFrond(35, 16, -0.45, 0.90, 7, 2.8, "a", "e");
    drawFrond(27, 15, -0.50, 0.90, 7, 2.6, "g", "h");
    drawFrond(18, 13, -0.55, 0.85, 6, 2.4, "a", "i");
    drawFrond(10, 11, -0.55, 0.85, 5, 2.1, "g", "e");
    drawFrond(40, 9, -0.35, -0.95, 6, 2.4, "g", "h");
    drawFrond(31, 8, -0.45, -0.95, 7, 2.7, "a", "i");
    drawFrond(22, 8, -0.50, -0.90, 6, 2.4, "g", "e");
    drawFrond(13, 8, -0.55, -0.85, 5, 2.0, "a", "h");
  }

  commitSlices(st, g);

  st.fins = {
    version: 1,
    palette: isWeedy
      ? { m: "#f0b8a098", l: "#fce0d080", r: "#d88878b8", e: "#a85458cc" }
      : { m: "#e2f0a898", l: "#f4fad080", r: "#b8d068b8", e: "#80a040cc" },
    caudal: { style: "none", layers: [] },
    anal: { style: "none", layers: [] },
  };
  const dPts = [];
  for (let x = 23; x <= 33; x++) {
    const baseZ = Math.round(centerZ(x) + 3);
    for (let dz = 1; dz <= 3; dz++) {
      if (baseZ + dz < L) dPts.push({ x, y: cy, z: baseZ + dz, ch: dz === 3 ? "e" : (dz === 1 ? "l" : "m") });
    }
  }
  st.fins.dorsal = {
    style: "flutter",
    flutter: { freqHz: 18, waveAmpVox: 1.8, waveK: 3.8 },
    layers: rowsToFinLayers(dPts),
  };
  st.fins.meta = { ...(st.fins.meta || {}), mode: "seahorse_dorsal" };
  st.fins.pectoral = {
    style: "fan",
    anchorX: 44,
    anchorY: cy,
    offsetY: 2.2,
    anchorZ: 11.5,
    pivotX: 3,
    pivotY: 0,
    width: 6,
    height: 4,
    thickness: 1,
    restAngle: 0.25,
    maxSweep: 0.45,
    grid: ["..mm..", ".mlmm.", ".mrmm.", "..ee.."],
  };
}

// ============================================================================
// 5. Deep Sea Signature Species ('kuanyanyu' & 'huangdaiyu')
// ============================================================================

function fixDeepSea(byId, log) {
  {
    const st = byId.kuanyanyu;
    const W = 92, H = 22, L = 26;
    const g = makeEmptySlices(W, H, L);
    const cy = Math.floor(H / 2);
    st.layerStep = 0.85;
    st.palette = {
      a: "#383a4c", b: "#242634", c: "#2c2e3e", d: "#161822", e: "#4c5068",
      f: "#6e2230", m: "#481420", g: "#ff4888", p: "#ffb8d8",
      h: "#0a0a0e", i: "#b8c8d8", j: "#ffffff",
    };

    for (let x = 64; x <= 89; x++) {
      const u = (x - 64) / 25;
      const cz = 18.5 + Math.sin(u * Math.PI) * 1.6;
      const rz = 2.4 * (1 - u * 0.42);
      const ry = 4.6 * Math.sin(Math.pow(1 - u * 0.82, 0.55) * Math.PI * 0.5) + 1.2;
      fillEllipsoid(g, x, cy, cz, 0.9, ry, rz, (vx, vy, vz, dx, dy, dz) =>
        dz > 0.35 ? "e" : (dz > -0.2 ? "a" : "c")
      );
    }
    for (let x = 62; x <= 88; x++) {
      const u = (x - 62) / 26;
      const pouchDrop = Math.sin(Math.pow(u, 0.68) * Math.PI) * 12.0;
      const botZ = Math.round(14.5 - pouchDrop);
      const topZ = Math.round(15.0 + (u > 0.75 ? (u - 0.75) * 6 : 0));
      const ry = 1.6 + Math.sin(u * Math.PI) * 4.4;
      for (let z = botZ; z <= topZ; z++) {
        const zn = (z - botZ) / Math.max(1, topZ - botZ);
        const curRy = ry * (0.55 + 0.45 * Math.sin(zn * Math.PI));
        for (let y = Math.round(cy - curRy); y <= Math.round(cy + curRy); y++) {
          if (y < 0 || y >= H || z < 0 || z >= L) continue;
          const isOuter = Math.abs(y - cy) >= curRy - 1.1 || z <= botZ + 1;
          if (!isOuter && z >= botZ + 3 && u > 0.18 && u < 0.92) {
            g[z][y][x] = z > botZ + 5 ? "f" : "m";
          } else {
            g[z][y][x] = z <= botZ + 1 ? "d" : (zn > 0.65 ? "b" : "c");
          }
        }
      }
    }
    for (const s of [-1, 1]) {
      setVox(g, 84, cy + s * 3, 20, "i");
      setVox(g, 85, cy + s * 3, 20, "j");
      setVox(g, 84, cy + s * 3, 19, "h");
    }

    for (let x = 3; x <= 63; x++) {
      const t = (x - 3) / 60;
      const cz = 14.5 + Math.sin(t * Math.PI * 2.2) * 1.4;
      const rz = 0.6 + Math.pow(t, 1.35) * 2.4;
      const ry = 0.6 + Math.pow(t, 1.35) * 2.2;
      fillEllipsoid(g, x, cy, cz, 0.85, ry, rz, (vx, vy, vz, dx, dy, dz) =>
        dz > 0.3 ? "a" : (dz > -0.3 ? "c" : "d")
      );
    }

    fillEllipsoid(g, 2, cy, 14.5, 1.8, 1.4, 1.6, (x, y, z, dx, dy, dz) =>
      (dx * dx + dy * dy + dz * dz < 0.4) ? "p" : "g"
    );

    commitSlices(st, g);
    st.fins = {
      version: 1,
      palette: { m: "#28283888", l: "#3a3a4e70", r: "#1e1e2ca8", e: "#14141ec8" },
      dorsal: { style: "none", layers: [] },
      caudal: { style: "none", layers: [] },
      anal: { style: "none", layers: [] },
    };
    log.push("kuanyanyu:pelican-pouch-jaw+whip-tail+photophore");
  }

  {
    const st = byId.huangdaiyu;
    const W = 94, H = 16, L = 30;
    const g = makeEmptySlices(W, H, L);
    const cy = Math.floor(H / 2);
    st.layerStep = 0.85;
    st.palette = {
      a: "#eef4fa", b: "#dfe8f2", c: "#cbd8e6", d: "#7c94ae", e: "#ffffff",
      f: "#a4b6c8", g: "#b8c8d8",
      h: "#dc1e1a", i: "#ff3c28", j: "#b41816",
      k: "#101418", l: "#f4e6a8", m: "#ffffff",
    };

    for (let x = 2; x <= 90; x++) {
      const t = (x - 2) / 88;
      const zCenter = 12.5 + Math.sin(t * Math.PI * 1.5) * 0.8;
      let halfZ, halfY;
      if (t > 0.90) {
        const u = (t - 0.90) / 0.10;
        halfZ = 4.6 * Math.sqrt(Math.max(0.05, 1 - u * u * 0.88));
        halfY = 2.1 * (1 - u * 0.45);
      } else if (t > 0.18) {
        halfZ = 3.2 + Math.pow((t - 0.18) / 0.72, 0.5) * 1.6;
        halfY = 1.6 + Math.pow((t - 0.18) / 0.72, 0.5) * 0.8;
      } else {
        const u = t / 0.18;
        halfZ = 0.6 + u * 2.6;
        halfY = 0.6 + u * 1.0;
      }
      for (let z = Math.floor(zCenter - halfZ); z <= Math.ceil(zCenter + halfZ); z++) {
        if (z < 0 || z >= L) continue;
        const zn = (z - (zCenter - halfZ)) / Math.max(0.5, 2 * halfZ);
        const curHY = Math.max(0.6, halfY * Math.sin(Math.min(1, Math.max(0.05, zn)) * Math.PI));
        for (let y = Math.round(cy - curHY); y <= Math.round(cy + curHY); y++) {
          if (y < 0 || y >= H) continue;
          let ch = "a";
          if (zn > 0.82) ch = "d";
          else if (zn > 0.66) ch = "f";
          else if (zn > 0.35) ch = ((x % 7 === 0) && Math.abs(zn - 0.52) < 0.14) ? "g" : "e";
          else ch = "b";
          g[z][y][x] = ch;
        }
      }
    }

    for (const s of [-1, 1]) {
      setVox(g, 85, cy + s * 2, 14, "k");
      setVox(g, 86, cy + s * 2, 14, "m");
      setVox(g, 85, cy + s * 2, 15, "l");
      setVox(g, 85, cy + s * 2, 13, "l");
    }

    commitSlices(st, g);

    st.fins = {
      version: 1,
      palette: { R: "#e6241ee8", L: "#ff4834dc", D: "#b21614f0", W: "#ff7860c8" },
      caudal: { style: "none", layers: [] },
      anal: { style: "none", layers: [] },
    };

    const m = measureSolid(st);
    const dPts = [];
    for (let x = 8; x <= 82; x++) {
      const topZ = m.colZMax[x] >= 0 ? m.colZMax[x] : 17;
      const h = x < 20 ? 2 : 3;
      for (let dz = 1; dz <= h; dz++) {
        if (topZ + dz < L) dPts.push({ x, y: cy, z: topZ + dz, ch: dz === h ? "L" : (x % 3 === 0 ? "D" : "R") });
      }
    }
    const plumes = [
      { sx: 86, sz: 17, ex: 75, ez: 29, arch: 2.0 },
      { sx: 84, sz: 17, ex: 71, ez: 29, arch: 2.2 },
      { sx: 82, sz: 18, ex: 68, ez: 28, arch: 1.8 },
      { sx: 80, sz: 18, ex: 66, ez: 26, arch: 1.5 },
      { sx: 78, sz: 18, ex: 65, ez: 24, arch: 1.2 },
    ];
    for (const pl of plumes) {
      const steps = 32;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = Math.round(pl.sx + (pl.ex - pl.sx) * t);
        const z = Math.round(pl.sz + (pl.ez - pl.sz) * t + Math.sin(t * Math.PI) * pl.arch);
        if (x >= 0 && x < W && z >= 0 && z < L) {
          dPts.push({ x, y: cy, z, ch: t > 0.75 ? "W" : (t > 0.35 ? "L" : "R") });
        }
      }
    }
    st.fins.dorsal = { style: "ribbon", layers: rowsToFinLayers(dPts) };

    const pPts = [];
    for (const side of [-1, 1]) {
      const steps = 36;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = Math.round(80 - t * 26);
        const z = Math.round(8 - Math.pow(t, 0.75) * 7.5);
        const y = Math.round(cy + side * (1 + t * 1.5));
        if (x >= 0 && x < W && z >= 0 && z < L && y >= 0 && y < H) {
          pPts.push({ x, y, z, ch: t > 0.8 ? "W" : "R" });
          if (t > 0.85 && z + 1 < L) pPts.push({ x, y, z: z + 1, ch: "L" });
        }
      }
    }
    st.fins.pelvic = { style: "ribbon", layers: rowsToFinLayers(pPts) };
    log.push("huangdaiyu:silver-ribbon+crimson-crest+pelvic-ribbons");
  }
}

// ============================================================================
// Main Entrypoint
// ============================================================================

function applyBatch3(stacks) {
  const byId = Object.fromEntries(stacks.map((s) => [s.id, s]));
  const log = [];
  fixFreshwater(byId, log);
  fixSaltwater(byId, log);
  fixCoralReef(byId, log);
  fixDeepSea(byId, log);
  return log;
}

module.exports = { applyBatch3 };

if (require.main === module) {
  const file = process.argv[2] ? path.resolve(process.argv[2]) : path.join(REPO, "stack-data.js");
  delete require.cache[require.resolve(file)];
  const stacks = require(file);
  const log = applyBatch3(stacks);
  kit.writeCompactStackData(file, stacks);
  console.log("Batch 3 fixes applied (" + log.length + "):", log.join(", "));
}
