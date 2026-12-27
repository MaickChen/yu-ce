#!/usr/bin/env node
// QA Turtles Upgrade: True 3D domed carapaces & articulated swimming flippers/legs
// for all 7 turtle/terrapin/softshell species (idempotent).
//   - 4 Sea Turtles (turtle_fly): lvhaigui, daimao, lengpigui, honghaigui
//   - 3 Freshwater Turtles / Softshell (turtle_paddle): caogui, baxigui, zhonghuabie
// Usage: node tools/qa-turtles-upgrade.js [stack-data.js path]
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const finKit = require("./fins/fin-kit.js");
const limbKit = require("./limbs/limb-kit.js");

const REPO = path.resolve(__dirname, "..");

// ============================================================================
// Voxel & Limb Helpers
// ============================================================================

function makeEmptySlices(W, H, L) {
  return Array.from({ length: L }, () =>
    Array.from({ length: H }, () => Array(W).fill("."))
  );
}

function commitSlices(st, g, layerStep) {
  st.layers = g.length;
  st.height = g[0].length;
  st.width = g[0][0].length;
  if (layerStep != null) st.layerStep = layerStep;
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

function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function clearFins(st) {
  st.fins = {
    version: 1,
    meta: { mode: "none", archetype: "turtle" },
    palette: {},
    dorsal: { style: "none", layers: [] },
    caudal: { style: "none", layers: [] },
  };
}

/**
 * Build a swept hydrofoil sea-turtle fore-flipper (2 segments: upper arm + curved tapered blade).
 */
function makeSeaTurtleForeFlipper(side, opts) {
  opts = opts || {};
  const len0 = opts.len0 || 13;
  const len1 = opts.len1 || 15;

  // Segment 0: sturdy muscular shoulder-to-elbow hydrofoil
  const r0a = 3.2, r0b = 2.6, pad = 1;
  const maxR0 = Math.ceil(r0a);
  const w0 = len0 + maxR0 * 2 + pad * 2;
  const h0 = maxR0 * 2 + 1 + pad * 2;
  const pivX0 = maxR0 + pad, pivY0 = maxR0 + pad;
  const tipX0 = pivX0 + len0, tipY0 = pivY0;
  const g0 = limbKit.createGrid(w0, h0);
  limbKit.drawCapsule(g0, pivX0, pivY0, tipX0, tipY0, r0a, r0b, "a", "c");
  // Leading edge highlight & subtle scale dots
  for (let x = pivX0; x <= tipX0; x++) {
    const leadY = pivY0 - side * 2;
    if (leadY >= 0 && leadY < h0 && g0[leadY][x] !== ".") g0[leadY][x] = "b";
    if ((x - pivX0) % 3 === 1 && g0[pivY0][x] !== ".") g0[pivY0][x] = "d";
  }

  // Segment 1: long swept wing blade curving gently backward toward tip
  const sweepDy = -side * 3;
  const r1a = 2.5, r1b = 0.9;
  const maxR1 = Math.ceil(r1a);
  const w1 = len1 + maxR1 * 2 + pad * 2;
  const h1 = maxR1 * 2 + 1 + Math.abs(sweepDy) + pad * 2;
  const pivX1 = maxR1 + pad;
  const pivY1 = maxR1 + pad + (sweepDy < 0 ? -sweepDy : 0);
  const tipX1 = pivX1 + len1;
  const tipY1 = pivY1 + sweepDy;
  const g1 = limbKit.createGrid(w1, h1);
  // Draw slightly curved 2-part blade for authentic swept hydrofoil look
  const midX1 = pivX1 + Math.round(len1 * 0.55);
  const midY1 = pivY1 + Math.round(sweepDy * 0.35);
  limbKit.drawCapsule(g1, pivX1, pivY1, midX1, midY1, r1a, 1.9, "a", "c");
  limbKit.drawCapsule(g1, midX1, midY1, tipX1, tipY1, 1.9, r1b, "a", "c");
  for (let x = pivX1; x <= tipX1; x++) {
    const t = (x - pivX1) / Math.max(1, len1);
    const cy = Math.round(pivY1 + sweepDy * t * t);
    const leadY = cy - side * 1;
    if (leadY >= 0 && leadY < h1 && g1[leadY][x] !== ".") g1[leadY][x] = "b";
    if ((x - pivX1) % 3 === 0 && cy >= 0 && cy < h1 && g1[cy][x] !== ".") g1[cy][x] = "d";
  }

  return [
    {
      width: w0, height: h0, pivotX: pivX0, pivotY: pivY0, tipX: tipX0, tipY: tipY0,
      bendAmp: 0, phaseLag: 0, grid: g0.map((r) => r.join("")),
    },
    {
      width: w1, height: h1, pivotX: pivX1, pivotY: pivY1, tipX: tipX1, tipY: tipY1,
      bendAmp: opts.bendAmp || 0.48, phaseLag: 0.7, grid: g1.map((r) => r.join("")),
    },
  ];
}

/**
 * Build a broad rudder-like sea-turtle hind flipper (1 segment).
 */
function makeSeaTurtleHindFlipper(len) {
  len = len || 10;
  const rRoot = 1.8, rTip = 2.7, pad = 1;
  const maxR = Math.ceil(Math.max(rRoot, rTip));
  const w = len + maxR * 2 + pad * 2;
  const h = maxR * 2 + 1 + pad * 2;
  const pivX = maxR + pad, pivY = maxR + pad;
  const tipX = pivX + len, tipY = pivY;
  const g = limbKit.createGrid(w, h);
  limbKit.drawCapsule(g, pivX, pivY, tipX, tipY, rRoot, rTip, "a", "c");
  limbKit.drawCapsule(g, pivX + 2, pivY, tipX - 1, tipY, 1.0, 1.5, "b", null);
  return [{
    width: w, height: h, pivotX: pivX, pivotY: pivY, tipX, tipY,
    bendAmp: 0, phaseLag: 0, grid: g.map((r) => r.join("")),
  }];
}

/**
 * Build a 2-segment webbed paddling leg for freshwater turtles & softshell turtle.
 */
function makeWebbedTurtleLeg(len0, len1, isHind) {
  const s0 = limbKit.makeCapsuleSeg(len0, isHind ? 2.3 : 2.1, isHind ? 1.8 : 1.7, {
    ch: "a", edgeCh: "c",
  });
  // Segment 1: ankle + flared webbed foot with 3-toe silhouette
  const rRoot = isHind ? 1.7 : 1.5;
  const rFan = isHind ? 2.8 : 2.4;
  const pad = 1;
  const maxR = Math.ceil(rFan);
  const w = len1 + maxR * 2 + pad * 2;
  const h = maxR * 2 + 1 + pad * 2;
  const pivX = maxR + pad, pivY = maxR + pad;
  const tipX = pivX + len1, tipY = pivY;
  const g = limbKit.createGrid(w, h);
  limbKit.drawCapsule(g, pivX, pivY, tipX - 1, tipY, rRoot, rFan * 0.85, "a", "c");
  // Three subtle webbed toes fanning out at tip
  limbKit.drawCapsule(g, pivX + Math.round(len1 * 0.45), pivY, tipX, pivY - 2, 1.0, 0.9, "b", "c");
  limbKit.drawCapsule(g, pivX + Math.round(len1 * 0.45), pivY, tipX + 1, pivY, 1.1, 0.9, "b", "c");
  limbKit.drawCapsule(g, pivX + Math.round(len1 * 0.45), pivY, tipX, pivY + 2, 1.0, 0.9, "b", "c");
  // Tiny pale claw tips
  if (tipY - 2 >= 0 && tipX < w) g[tipY - 2][tipX] = "d";
  if (tipX + 1 < w) g[tipY][tipX + 1] = "d";
  if (tipY + 2 < h && tipX < w) g[tipY + 2][tipX] = "d";

  return [
    s0,
    {
      width: w, height: h, pivotX: pivX, pivotY: pivY, tipX, tipY,
      bendAmp: isHind ? 0.46 : 0.50, phaseLag: 0.55, grid: g.map((r) => r.join("")),
    },
  ];
}

// ============================================================================
// Carapace & Body Sculptors
// ============================================================================

/**
 * Carve a true 3D domed sea turtle body (plastron + arched domed carapace + neck/head + tail),
 * with ZERO static flippers baked into st.slices.
 */
function buildSeaTurtle(st, cfg) {
  const W = cfg.W || 78, H = cfg.H || 54, L = 24;
  const g = makeEmptySlices(W, H, L);
  const cx = cfg.cx || 33, cy = Math.floor(H / 2);
  const rx = cfg.rx || 22, ry = cfg.ry || 17;
  const zPlastron = 2, zRim = 5, zTop = 21; // 20 filled layers (z = 2..21)
  const domeH = zTop - zRim;

  // 1. Flat cream/pale plastron (underbelly, z = 2..4)
  for (let z = zPlastron; z <= zRim - 1; z++) {
    const shrink = z === zPlastron ? 0.78 : z === zPlastron + 1 ? 0.86 : 0.92;
    const prx = rx * shrink * 0.90;
    const pry = ry * shrink * 0.84;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const nx = (x - cx) / prx;
        const ny = (y - cy) / pry;
        if (nx * nx + ny * ny <= 1.0) {
          g[z][y][x] = (Math.abs(ny) < 0.08 && z === zPlastron) ? cfg.plastronSeam : cfg.plastron;
        }
      }
    }
  }

  // 2. Arched 3D Domed Carapace (z = 5..21)
  for (let z = zRim; z <= zTop; z++) {
    const zn = (z - zRim) / domeH; // 0 at rim -> 1 at crown
    // Rich rounded turtle dome profile (smoothly arches inward, never flat pancake or sharp cone)
    const domeFactor = Math.pow(Math.max(0, 1 - Math.pow(zn, 1.9)), 0.56);
    if (domeFactor <= 0.04) continue;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        // Heart-shaped / teardrop longitudinal taper: slightly broader near front-mid, tapering toward rear
        const rawDx = (x - cx) / rx;
        const rawDy = (y - cy) / ry;
        const rearTaper = rawDx < 0 ? (1 + rawDx * (cfg.rearTaper || 0.28)) : (1 - rawDx * 0.08);
        const frontNotch = rawDx > 0.75 && Math.abs(rawDy) < 0.34 ? 0.92 : 1.0;
        let localRx = rx * domeFactor * frontNotch;
        let localRy = ry * domeFactor * Math.max(0.32, rearTaper);

        // Optional serrated rear margin (daimao hawksbill)
        if (cfg.serrated && z <= zRim + 2 && rawDx < -0.15) {
          const ang = Math.atan2(rawDy, rawDx);
          localRy *= 1 + 0.045 * Math.sin(ang * 14);
        }

        const nx = (x - cx) / Math.max(0.5, localRx);
        const ny = (y - cy) / Math.max(0.5, localRy);
        const r2 = nx * nx + ny * ny;

        // Leatherback longitudinal raised ridges (7 keels: center + 3 pairs)
        let ridgeBoost = 0;
        if (cfg.ridges && r2 <= 1.18) {
          const ay = Math.abs(rawDy);
          const ridgePos = [0.0, 0.28, 0.56, 0.82];
          for (const rp of ridgePos) {
            const dist = Math.abs(ay - rp);
            if (dist < 0.065) {
              ridgeBoost = Math.max(ridgeBoost, (1 - dist / 0.065) * 0.14);
            }
          }
        }

        if (r2 <= 1.0 + ridgeBoost) {
          const isRim = r2 > 0.80 || z === zRim;
          const isRidge = ridgeBoost > 0.06;
          g[z][y][x] = cfg.shellColor(x, y, z, rawDx, rawDy, zn, r2, isRim, isRidge);
        }
      }
    }
  }

  // 3. Sculpted Neck & Head (+X front, emerging cleanly from front shell opening)
  const headX = cx + rx + (cfg.headOffsetX || 9);
  const headZ = zRim + 4;
  // Muscular neck bridge
  fillEllipsoid(g, cx + rx + 1, cy, headZ - 1, 7, cfg.neckRy || 4.2, 3.6, (x, y, z, dx, dy, dz) => {
    return dz < -0.25 ? cfg.plastron : dz > 0.3 ? cfg.headDark : cfg.headMain;
  });
  // Head skull + snout/beak
  const hRx = cfg.headRx || 6.5, hRy = cfg.headRy || 4.6, hRz = cfg.headRz || 4.0;
  fillEllipsoid(g, headX, cy, headZ, hRx, hRy, hRz, (x, y, z, dx, dy, dz) => {
    if (dz < -0.35) return cfg.plastron;
    if (cfg.headSpot && dx > -0.2 && dx < 0.3 && Math.abs(dy) < 0.32 && dz > 0.65) return cfg.headSpot;
    if (dz > 0.35 && ((x + y) % 3 === 0)) return cfg.headDark;
    return cfg.headMain;
  });
  // Pointed hawk beak for daimao
  if (cfg.beak) {
    fillEllipsoid(g, headX + hRx - 1, cy, headZ - 1, 3.2, 2.0, 2.0, (x, y, z, dx, dy, dz) =>
      dz < 0 ? cfg.headLight : cfg.headDark
    );
  }
  // Clear eyes on both sides (dark pupil + bright white specular glint)
  const eyeX = Math.round(headX + hRx * 0.25);
  const eyeYOff = Math.round(hRy * 0.86);
  const eyeZ = Math.round(headZ + 1);
  for (const side of [-1, 1]) {
    setVox(g, eyeX, cy + side * eyeYOff, eyeZ, cfg.eyeDark);
    setVox(g, eyeX + 1, cy + side * eyeYOff, eyeZ, cfg.eyeDark);
    setVox(g, eyeX, cy + side * eyeYOff, eyeZ + 1, cfg.eyeLight);
    setVox(g, eyeX + 1, cy + side * eyeYOff, eyeZ + 1, cfg.eyeDark);
  }

  // 4. Short tapered tail (-X rear)
  fillEllipsoid(g, cx - rx - 1, cy, zRim, 5.0, 2.4, 2.0, cfg.headDark);

  st.palette = cfg.palette;
  commitSlices(st, g, 1.0);
  clearFins(st);

  // 5. Articulated wing-like fore-flippers + steering hind-flippers (turtle_fly)
  const anchorForeX = cx + Math.round(rx * 0.62);
  const anchorForeYOff = Math.round(ry * 0.68);
  const anchorHindX = cx - Math.round(rx * 0.64);
  const anchorHindYOff = Math.round(ry * 0.48);

  st.limbs = {
    version: 1,
    mode: "turtle_fly",
    palette: cfg.limbPalette,
    parts: [
      {
        id: "flipper_l",
        kind: "flipper",
        side: -1,
        group: 0,
        anchorX: anchorForeX,
        anchorY: cy - anchorForeYOff,
        anchorZ: zRim,
        restAngle: -1.66,
        sweepAmp: 0.62,
        phaseOffset: 0,
        thickness: 3,
        segments: makeSeaTurtleForeFlipper(-1, { len0: cfg.fLen0 || 13, len1: cfg.fLen1 || 15, bendAmp: 0.48 }),
      },
      {
        id: "flipper_r",
        kind: "flipper",
        side: 1,
        group: 0,
        anchorX: anchorForeX,
        anchorY: cy + anchorForeYOff,
        anchorZ: zRim,
        restAngle: 1.66,
        sweepAmp: 0.62,
        phaseOffset: 0,
        thickness: 3,
        segments: makeSeaTurtleForeFlipper(1, { len0: cfg.fLen0 || 13, len1: cfg.fLen1 || 15, bendAmp: 0.48 }),
      },
      {
        id: "hind_l",
        kind: "hind_flipper",
        side: -1,
        group: 1,
        anchorX: anchorHindX,
        anchorY: cy - anchorHindYOff,
        anchorZ: zRim - 1,
        restAngle: -2.55,
        sweepAmp: 0.24,
        phaseOffset: 0,
        thickness: 2,
        segments: makeSeaTurtleHindFlipper(10),
      },
      {
        id: "hind_r",
        kind: "hind_flipper",
        side: 1,
        group: 1,
        anchorX: anchorHindX,
        anchorY: cy + anchorHindYOff,
        anchorZ: zRim - 1,
        restAngle: 2.55,
        sweepAmp: 0.24,
        phaseOffset: Math.PI,
        thickness: 2,
        segments: makeSeaTurtleHindFlipper(10),
      },
    ],
  };
}

/**
 * Carve a high-domed freshwater terrapin (caogui / baxigui), with ZERO static legs in slices.
 */
function buildFreshwaterTurtle(st, cfg) {
  const W = 68, H = 50, L = 24;
  const g = makeEmptySlices(W, H, L);
  const cx = 30, cy = Math.floor(H / 2);
  const rx = 18, ry = 15;
  const zPlastron = 2, zRim = 5, zTop = 22; // 21 filled layers (z = 2..22)!
  const domeH = zTop - zRim;

  // 1. Flat yellowish plastron (z = 2..4)
  for (let z = zPlastron; z <= zRim - 1; z++) {
    const shrink = z === zPlastron ? 0.80 : z === zPlastron + 1 ? 0.88 : 0.94;
    const prx = rx * shrink * 0.90;
    const pry = ry * shrink * 0.84;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const nx = (x - cx) / prx;
        const ny = (y - cy) / pry;
        if (nx * nx + ny * ny <= 1.0) {
          const seam = (Math.abs(ny) < 0.08 || Math.abs(nx) < 0.08) && z === zPlastron;
          g[z][y][x] = seam ? cfg.seam : cfg.plastron;
        }
      }
    }
  }

  // 2. Classic High-Domed Carapace (z = 5..22)
  for (let z = zRim; z <= zTop; z++) {
    const zn = (z - zRim) / domeH;
    // Plump high-domed hemisphere-like terrapin arch
    const domeFactor = Math.pow(Math.max(0, 1 - Math.pow(zn, 2.05)), 0.52);
    if (domeFactor <= 0.04) continue;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const rawDx = (x - cx) / rx;
        const rawDy = (y - cy) / ry;
        const localRx = rx * domeFactor;
        const localRy = ry * domeFactor * (1 - 0.06 * rawDx * rawDx);
        const nx = (x - cx) / Math.max(0.5, localRx);
        const ny = (y - cy) / Math.max(0.5, localRy);
        const r2 = nx * nx + ny * ny;

        // Subtle 3 longitudinal keels on caogui
        let keelBoost = 0;
        if (cfg.threeKeels && r2 <= 1.10) {
          const ay = Math.abs(rawDy);
          if (ay < 0.08 || Math.abs(ay - 0.38) < 0.07) keelBoost = 0.07;
        }

        if (r2 <= 1.0 + keelBoost) {
          const isRim = r2 > 0.80 || z === zRim;
          g[z][y][x] = cfg.shellColor(x, y, z, rawDx, rawDy, zn, r2, isRim, keelBoost > 0);
        }
      }
    }
  }

  // 3. Sculpted Neck & Head (+X front)
  const headX = cx + rx + 8;
  const headZ = zRim + 4;
  fillEllipsoid(g, cx + rx + 1, cy, headZ - 1, 6.2, 3.3, 3.0, (x, y, z, dx, dy, dz) => {
    if (dz < -0.3) return cfg.neckLight;
    if (Math.abs(dy) > 0.55 && z === headZ - 1) return cfg.neckStripe;
    return cfg.headMain;
  });
  fillEllipsoid(g, headX, cy, headZ, 5.4, 3.6, 3.3, (x, y, z, dx, dy, dz) => {
    if (dz < -0.35) return cfg.neckLight;
    if (dz > 0.45) return cfg.headDark;
    return cfg.headMain;
  });

  // Unmistakable red-orange ear stripes for baxigui (red-eared slider)
  if (cfg.redEars) {
    for (const side of [-1, 1]) {
      for (let z = headZ - 1; z <= headZ + 2; z++) {
        for (let dx = -3; dx <= 0; dx++) {
          const ey = cy + side * 3;
          setVox(g, headX + dx, ey, z, dx === -1 && z === headZ + 1 ? cfg.earBright : cfg.earRed);
          // Slightly thicker outward pixel so ear stripe pops clearly from side & 3/4 views
          if (dx >= -2 && z >= headZ && z <= headZ + 1) {
            setVox(g, headX + dx, cy + side * 4, z, cfg.earRed);
          }
        }
      }
    }
  } else if (cfg.cheekStripes) {
    for (const side of [-1, 1]) {
      for (let dx = -3; dx <= 1; dx++) {
        setVox(g, headX + dx, cy + side * 3, headZ - 1, cfg.neckStripe);
      }
    }
  }

  // Crisp eyes on both sides
  const eyeX = headX + 2;
  for (const side of [-1, 1]) {
    setVox(g, eyeX, cy + side * 3, headZ + 1, cfg.eyeDark);
    setVox(g, eyeX + 1, cy + side * 3, headZ + 1, cfg.eyeDark);
    setVox(g, eyeX, cy + side * 3, headZ + 2, cfg.eyeLight);
  }

  // 4. Pointed short tail (-X rear)
  fillEllipsoid(g, cx - rx - 2, cy, zRim, 4.8, 1.8, 1.6, cfg.headDark);

  st.palette = cfg.palette;
  commitSlices(st, g, 1.0);
  clearFins(st);

  // 5. 4 articulated webbed paddling legs (turtle_paddle: diagonal fl+br vs fr+bl)
  st.limbs = {
    version: 1,
    mode: "turtle_paddle",
    palette: cfg.limbPalette,
    parts: [
      {
        id: "leg_fl", kind: "foreleg", side: -1, group: 0,
        anchorX: cx + 11, anchorY: cy - 11, anchorZ: zRim - 1,
        restAngle: -1.15, sweepAmp: 0.62, phaseOffset: 0, thickness: 3,
        segments: makeWebbedTurtleLeg(6, 7, false),
      },
      {
        id: "leg_fr", kind: "foreleg", side: 1, group: 1,
        anchorX: cx + 11, anchorY: cy + 11, anchorZ: zRim - 1,
        restAngle: 1.15, sweepAmp: 0.62, phaseOffset: 0, thickness: 3,
        segments: makeWebbedTurtleLeg(6, 7, false),
      },
      {
        id: "leg_bl", kind: "hindleg", side: -1, group: 1,
        anchorX: cx - 11, anchorY: cy - 10, anchorZ: zRim - 1,
        restAngle: -2.15, sweepAmp: 0.60, phaseOffset: 0.15, thickness: 3,
        segments: makeWebbedTurtleLeg(7, 8, true),
      },
      {
        id: "leg_br", kind: "hindleg", side: 1, group: 0,
        anchorX: cx - 11, anchorY: cy + 10, anchorZ: zRim - 1,
        restAngle: 2.15, sweepAmp: 0.60, phaseOffset: 0.15, thickness: 3,
        segments: makeWebbedTurtleLeg(7, 8, true),
      },
    ],
  };
}

/**
 * Carve the Chinese Softshell Turtle (zhonghuabie):
 * Biologically flatter than hard-shell terrapins yet clearly 3D rounded leathery dome
 * with soft fleshy skirt rim + unmistakable long pointed snorkel snout/neck.
 */
function buildSoftshellTurtle(st) {
  const W = 72, H = 50, L = 18;
  const g = makeEmptySlices(W, H, L);
  const cx = 29, cy = Math.floor(H / 2);
  const rx = 19, ry = 16;
  const zPlastron = 2, zSkirt = 4, zTop = 14; // 13 filled layers (z = 2..14), layerStep 0.9 => 11.7 effective height!
  const domeH = zTop - zSkirt;

  // 1. Pale ivory plastron (z = 2..3)
  for (let z = zPlastron; z <= zSkirt - 1; z++) {
    const shrink = z === zPlastron ? 0.78 : 0.90;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const nx = (x - cx) / (rx * shrink);
        const ny = (y - cy) / (ry * shrink);
        if (nx * nx + ny * ny <= 1.0) g[z][y][x] = "f";
      }
    }
  }

  // 2. Soft fleshy skirt rim (z = 4..5) + smooth rounded leathery 3D dome (z = 5..14)
  for (let z = zSkirt; z <= zTop; z++) {
    const zn = (z - zSkirt) / domeH;
    // Soft flared fleshy skirt at bottom 2 layers, then smooth convex rounded oval dome
    const skirtBoost = z === zSkirt ? 1.08 : z === zSkirt + 1 ? 1.02 : 1.0;
    const domeFactor = Math.pow(Math.max(0, 1 - Math.pow(zn, 1.85)), 0.54) * skirtBoost;
    if (domeFactor <= 0.05) continue;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const nx = (x - cx) / Math.max(0.5, rx * domeFactor);
        const ny = (y - cy) / Math.max(0.5, ry * domeFactor);
        const r2 = nx * nx + ny * ny;
        if (r2 <= 1.0) {
          const isSkirt = z <= zSkirt + 1 && r2 > 0.72;
          const h = hash2(x, y);
          if (isSkirt) {
            g[z][y][x] = h > 0.55 ? "a" : "b";
          } else if (Math.abs(ny) < 0.08 && zn > 0.5) {
            g[z][y][x] = "e"; // subtle dorsal midline ridge
          } else if (h > 0.86) {
            g[z][y][x] = "g"; // dark leathery speckle
          } else if (h > 0.68) {
            g[z][y][x] = "c";
          } else if (zn > 0.72) {
            g[z][y][x] = "a"; // warm sunlit olive-ochre crown
          } else if (zn > 0.35) {
            g[z][y][x] = "b";
          } else {
            g[z][y][x] = "d";
          }
        }
      }
    }
  }

  // 3. Long extended neck + unmistakable pointed tubular snorkel snout (+X front)
  const neckBaseX = cx + rx - 1;
  fillEllipsoid(g, neckBaseX + 4, cy, zSkirt + 2, 7.5, 3.1, 2.5, (x, y, z, dx, dy, dz) =>
    dz < -0.35 ? "f" : dz > 0.35 ? "d" : "h"
  );
  // Head behind snout
  const headX = neckBaseX + 11;
  fillEllipsoid(g, headX, cy, zSkirt + 3, 4.6, 3.0, 2.5, (x, y, z, dx, dy, dz) =>
    dz < -0.35 ? "f" : dz > 0.3 ? "e" : "h"
  );
  // Pointed tubular snorkel snout extending forward!
  fillEllipsoid(g, headX + 5, cy, zSkirt + 3, 4.2, 1.4, 1.3, (x, y, z, dx) =>
    dx > 0.5 ? "a" : "b"
  );
  // Raised eyes near snout base
  for (const side of [-1, 1]) {
    setVox(g, headX + 2, cy + side * 2, zSkirt + 5, "j");
    setVox(g, headX + 3, cy + side * 2, zSkirt + 5, "j");
    setVox(g, headX + 2, cy + side * 2, zSkirt + 6, "k");
  }

  // 4. Short fleshy tail (-X rear)
  fillEllipsoid(g, cx - rx - 1, cy, zSkirt, 3.5, 1.8, 1.4, "d");

  st.palette = {
    a: "#8fa27e",
    b: "#748866",
    c: "#5e7254",
    d: "#4c5e44",
    e: "#3c4c36",
    f: "#dcdbc2",
    g: "#2c3828",
    h: "#5c6c52",
    i: "#404c3a",
    j: "#12161a",
    k: "#ffffff",
  };
  commitSlices(st, g, 0.9);
  clearFins(st);

  // 5. 4 articulated webbed paddling legs (turtle_paddle)
  st.limbs = {
    version: 1,
    mode: "turtle_paddle",
    palette: { a: "#697c5e", b: "#8ea07e", c: "#3c4a36", d: "#dcdbc2" },
    parts: [
      {
        id: "leg_fl", kind: "foreleg", side: -1, group: 0,
        anchorX: cx + 11, anchorY: cy - 12, anchorZ: zSkirt - 1,
        restAngle: -1.12, sweepAmp: 0.62, phaseOffset: 0, thickness: 3,
        segments: makeWebbedTurtleLeg(6, 7, false),
      },
      {
        id: "leg_fr", kind: "foreleg", side: 1, group: 1,
        anchorX: cx + 11, anchorY: cy + 12, anchorZ: zSkirt - 1,
        restAngle: 1.12, sweepAmp: 0.62, phaseOffset: 0, thickness: 3,
        segments: makeWebbedTurtleLeg(6, 7, false),
      },
      {
        id: "leg_bl", kind: "hindleg", side: -1, group: 1,
        anchorX: cx - 11, anchorY: cy - 11, anchorZ: zSkirt - 1,
        restAngle: -2.18, sweepAmp: 0.60, phaseOffset: 0.15, thickness: 3,
        segments: makeWebbedTurtleLeg(7, 8, true),
      },
      {
        id: "leg_br", kind: "hindleg", side: 1, group: 0,
        anchorX: cx - 11, anchorY: cy + 11, anchorZ: zSkirt - 1,
        restAngle: 2.18, sweepAmp: 0.60, phaseOffset: 0.15, thickness: 3,
        segments: makeWebbedTurtleLeg(7, 8, true),
      },
    ],
  };
}

// ============================================================================
// Apply Upgrade to All 7 Species
// ============================================================================

function scuteSeam(rawDx, rawDy) {
  // Natural polygonal vertebral + costal scute layout
  const ay = Math.abs(rawDy);
  const vSeam = Math.abs(ay - 0.28) < 0.045;
  const ringSeam = Math.abs(ay - 0.72) < 0.045;
  const xBand = Math.abs(((rawDx + 1.0) * 2.5) % 1.0 - 0.5) > 0.44;
  return vSeam || ringSeam || (xBand && ay < 0.75);
}

function applyTurtlesUpgrade(stacks) {
  const byId = Object.create(null);
  for (const st of stacks) byId[st.id] = st;

  // 1. lvhaigui (绿海龟)
  if (byId.lvhaigui) {
    buildSeaTurtle(byId.lvhaigui, {
      W: 78, H: 54, cx: 33, rx: 22, ry: 17, rearTaper: 0.30,
      headRx: 6.4, headRy: 4.5, headRz: 3.9, headOffsetX: 8,
      plastron: "a", plastronSeam: "h",
      headMain: "k", headDark: "d", headLight: "j", eyeDark: "o", eyeLight: "q",
      palette: {
        a: "#e8dfa8", b: "#9ca468", c: "#648539", d: "#3e5226", e: "#557731",
        f: "#49682a", g: "#3e5c24", h: "#c8cc88", i: "#4a622e", j: "#afbb74",
        k: "#8ea15a", l: "#7a944a", m: "#6e8644", n: "#5c7438", o: "#101418",
        p: "#d8c898", q: "#ffffff",
      },
      limbPalette: { a: "#688240", b: "#a4b46c", c: "#3a4e24", d: "#d8d69a" },
      shellColor(x, y, z, rawDx, rawDy, zn, r2, isRim) {
        if (isRim) return (Math.round(x / 4) % 2 === 0) ? "b" : "h";
        if (scuteSeam(rawDx, rawDy)) return "d";
        if (zn > 0.58) return ((x + y) % 4 === 0) ? "l" : "c";
        if (zn > 0.30) return ((x + y) % 5 === 0) ? "c" : "e";
        return "f";
      },
    });
  }

  // 2. daimao (玳瑁 / Hawksbill)
  if (byId.daimao) {
    buildSeaTurtle(byId.daimao, {
      W: 78, H: 54, cx: 33, rx: 22, ry: 16, rearTaper: 0.34, serrated: true, beak: true,
      headRx: 6.2, headRy: 3.9, headRz: 3.7, headOffsetX: 8,
      plastron: "a", plastronSeam: "f",
      headMain: "h", headDark: "d", headLight: "f", eyeDark: "m", eyeLight: "o",
      palette: {
        a: "#f0dc98", b: "#b8681c", c: "#e8b438", d: "#4a220c", e: "#6c3614",
        f: "#f0cc78", g: "#e1b462", h: "#d4a04f", i: "#c28a3d", j: "#ae7630",
        k: "#9c6424", l: "#c89030", m: "#101418", n: "#d8c898", o: "#ffffff",
      },
      limbPalette: { a: "#b87428", b: "#e8b848", c: "#4a220c", d: "#f0dc98" },
      shellColor(x, y, z, rawDx, rawDy, zn, r2, isRim) {
        if (isRim) return ((x + y) % 4 < 2) ? "c" : "e";
        if (scuteSeam(rawDx, rawDy)) return "d";
        // Classic radiating tortoiseshell amber/chocolate streaks
        const streak = Math.sin((rawDx * 11 + rawDy * 15) + zn * 4);
        if (streak > 0.45) return zn > 0.55 ? "f" : "c";
        if (streak > -0.15) return "b";
        if (streak > -0.6) return "e";
        return "d";
      },
    });
  }

  // 3. lengpigui (棱皮龟 / Leatherback)
  if (byId.lengpigui) {
    buildSeaTurtle(byId.lengpigui, {
      W: 80, H: 54, cx: 34, rx: 25, ry: 17, rearTaper: 0.42, ridges: true,
      fLen0: 15, fLen1: 17,
      headRx: 6.8, headRy: 4.9, headRz: 4.1, headOffsetX: 7,
      plastron: "a", plastronSeam: "e",
      headMain: "b", headDark: "g", headLight: "e", headSpot: "o", eyeDark: "n", eyeLight: "p",
      palette: {
        a: "#d8dce4", b: "#262d39", c: "#c8d4e0", d: "#1f2530", e: "#566272",
        f: "#191e27", g: "#141820", h: "#485262", i: "#3a4452", j: "#2f3744",
        k: "#242b36", l: "#1d222c", m: "#161a22", n: "#0c0f14", o: "#e0c8b8", p: "#ffffff",
      },
      limbPalette: { a: "#232a36", b: "#586678", c: "#11151d", d: "#c8d4e0" },
      shellColor(x, y, z, rawDx, rawDy, zn, r2, isRim, isRidge) {
        if (isRidge) return (hash2(x, y) > 0.72) ? "c" : "e";
        if (isRim) return "h";
        const h = hash2(x, y);
        if (h > 0.90) return "c"; // pale white-blue leatherback flecks
        if (zn > 0.65) return "j";
        return h > 0.45 ? "b" : "f";
      },
    });
  }

  // 4. honghaigui (红海龟 / Loggerhead - noticeably bigger broader head!)
  if (byId.honghaigui) {
    buildSeaTurtle(byId.honghaigui, {
      W: 78, H: 54, cx: 32, rx: 21, ry: 17, rearTaper: 0.32,
      headRx: 8.0, headRy: 5.8, headRz: 4.7, neckRy: 5.0, headOffsetX: 9,
      plastron: "a", plastronSeam: "h",
      headMain: "j", headDark: "e", headLight: "h", eyeDark: "n", eyeLight: "p",
      palette: {
        a: "#f0dc9c", b: "#bc6134", c: "#5c2614", d: "#a7502a", e: "#8f4121",
        f: "#7a341a", g: "#8c4220", h: "#f0cc8c", i: "#e4b676", j: "#d89c5a",
        k: "#ca8d50", l: "#b87740", m: "#a86432", n: "#101418", o: "#d8c898", p: "#ffffff",
      },
      limbPalette: { a: "#b8683a", b: "#e4b676", c: "#5c2614", d: "#f0dc9c" },
      shellColor(x, y, z, rawDx, rawDy, zn, r2, isRim) {
        if (isRim) return "j";
        if (scuteSeam(rawDx, rawDy)) return "c";
        if (zn > 0.55) return ((x + y) % 4 === 0) ? "b" : "d";
        if (zn > 0.28) return ((x + y) % 5 === 0) ? "d" : "e";
        return "f";
      },
    });
  }

  // 5. caogui (中华草龟 / Chinese Pond Turtle)
  if (byId.caogui) {
    buildFreshwaterTurtle(byId.caogui, {
      threeKeels: true, cheekStripes: true,
      plastron: "j", seam: "g",
      headMain: "h", headDark: "i", neckLight: "j", neckStripe: "j",
      eyeDark: "k", eyeLight: "l",
      palette: {
        a: "#a6845e", b: "#8c6c4b", c: "#76583b", d: "#60462e", e: "#4e3824",
        f: "#8e724e", g: "#362416", h: "#525c44", i: "#3b4330", j: "#dcd286",
        k: "#14191e", l: "#ffffff",
      },
      limbPalette: { a: "#545e46", b: "#7a8466", c: "#343b2a", d: "#dcd286" },
      shellColor(x, y, z, rawDx, rawDy, zn, r2, isRim, isKeel) {
        if (isRim) return "a";
        if (isKeel && zn > 0.35) return "f";
        if (scuteSeam(rawDx, rawDy)) return "g";
        if (zn > 0.70) return "b";
        if (zn > 0.38) return "c";
        return "d";
      },
    });
  }

  // 6. baxigui (巴西红耳龟 / Red-Eared Slider)
  if (byId.baxigui) {
    buildFreshwaterTurtle(byId.baxigui, {
      redEars: true,
      plastron: "j", seam: "e",
      headMain: "h", headDark: "i", neckLight: "j", neckStripe: "g",
      earRed: "l", earBright: "m",
      eyeDark: "k", eyeLight: "n",
      palette: {
        a: "#8ec472", b: "#6aa861", c: "#4a9053", d: "#397844", e: "#265630",
        f: "#9ec468", g: "#c8d664", h: "#467a44", i: "#2e542e", j: "#e0e478",
        k: "#14191e", l: "#e83022", m: "#ff5c3a", n: "#ffffff",
      },
      limbPalette: { a: "#4a8248", b: "#8cc06c", c: "#2a4e2a", d: "#d6dc6c" },
      shellColor(x, y, z, rawDx, rawDy, zn, r2, isRim) {
        if (isRim) return "g";
        if (scuteSeam(rawDx, rawDy)) return "e";
        if (zn > 0.55) return ((x + y) % 4 === 0) ? "a" : "b";
        if (zn > 0.28) return "c";
        return "d";
      },
    });
  }

  // 7. zhonghuabie (中华鳖 / Chinese Softshell Turtle)
  if (byId.zhonghuabie) {
    buildSoftshellTurtle(byId.zhonghuabie);
  }
}

module.exports = { applyTurtlesUpgrade };

if (require.main === module) {
  const stackPath = process.argv[2] || path.join(REPO, "stack-data.js");
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(stackPath, "utf8"), ctx);
  const stacks = ctx.window.YUCE_STACKS;
  applyTurtlesUpgrade(stacks);

  // Validate all 500
  const Stack = require(path.join(REPO, "sprite-stack.js"));
  let invalid = 0;
  for (const st of stacks) {
    const errs = Stack.validate(st);
    if (errs.length) {
      invalid++;
      console.error("INVALID:", st.id, errs.slice(0, 3));
    }
  }
  if (invalid > 0) throw new Error("Validation failed on " + invalid + " species!");

  finKit.writeCompactStackData(stackPath, stacks);
  console.log("QA Turtles Upgrade applied cleanly! 500/500 valid.");
}
