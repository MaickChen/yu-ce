// Unified articulated limb & flexible tentacle builder kit for 鱼册 (yu-ce)
// Shared by Phase 1 (5 showcase species) and Phase 2 (all multi-limb species).
"use strict";

const finKit = require("../fins/fin-kit");

function createGrid(w, h) {
  return Array.from({ length: h }, () => Array(w).fill("."));
}

function drawCapsule(grid, x0, y0, x1, y1, r0, r1, ch, shadeCh) {
  const h = grid.length, w = grid[0].length;
  const dx = x1 - x0, dy = y1 - y0;
  const len2 = Math.max(0.001, dx * dx + dy * dy);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / len2));
      const px = x0 + dx * t, py = y0 + dy * t;
      const r = r0 + (r1 - r0) * t;
      const d = Math.hypot(x - px, y - py);
      if (d <= r) {
        grid[y][x] = (shadeCh && d > r * 0.62) ? shadeCh : ch;
      }
    }
  }
}

/**
 * Derive a clean 4-tone limb palette from the species' main body slices
 * (a: main body tone, b: highlight/joint, c: darker underside/edge, d: tip/accent).
 */
function deriveLimbPalette(stack, overrides) {
  overrides = overrides || {};
  const c = finKit.deriveFinColors(stack, {
    bodyColor: overrides.bodyColor,
    lighten: 0.22,
    edgeDarken: 0.34,
  });
  const mainRgb = finKit.hexToRgb(overrides.bodyColor || c.meta.bodyColor);
  const hiRgb = overrides.hiColor ? finKit.hexToRgb(overrides.hiColor) : finKit.mixRgb(mainRgb, [245, 248, 250], 0.26);
  const dkRgb = overrides.dkColor ? finKit.hexToRgb(overrides.dkColor) : finKit.mixRgb(mainRgb, [18, 22, 28], 0.32);
  const tipRgb = overrides.tipColor ? finKit.hexToRgb(overrides.tipColor) : finKit.mixRgb(mainRgb, [230, 190, 140], 0.25);
  return {
    a: finKit.rgbToHex(mainRgb),
    b: finKit.rgbToHex(hiRgb),
    c: finKit.rgbToHex(dkRgb),
    d: finKit.rgbToHex(tipRgb),
  };
}

/**
 * Keep ONLY pixels inside a predicate keepFn(x, y, z), clearing everything outside to '.'.
 */
function filterSlices(slices, keepFn) {
  const L = slices.length;
  return slices.map((sl, z) =>
    sl.map((row, y) => {
      let out = "";
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        out += ch !== "." && keepFn(x, y, z) ? ch : ".";
      }
      return out;
    })
  );
}

/**
 * Build a horizontal capsule segment oriented along +X from pivot (pivX, pivY) to tip (tipX, pivY).
 */
function makeCapsuleSeg(len, rRoot, rTip, opts) {
  opts = opts || {};
  const pad = 1;
  const maxR = Math.ceil(Math.max(rRoot, rTip));
  const w = Math.ceil(len) + maxR * 2 + pad * 2;
  const h = maxR * 2 + 1 + pad * 2;
  const pivX = maxR + pad;
  const pivY = maxR + pad;
  const tipX = pivX + Math.round(len);
  const tipY = pivY + (opts.tipDy || 0);
  const g = createGrid(w, h);
  drawCapsule(g, pivX, pivY, tipX, tipY, rRoot, rTip, opts.ch || "a", opts.edgeCh || "c");
  if (opts.tipDot) {
    drawCapsule(g, tipX, tipY, tipX, tipY, Math.max(0.7, rTip), Math.max(0.7, rTip), opts.tipDot, null);
  }
  return {
    width: w,
    height: h,
    pivotX: pivX,
    pivotY: pivY,
    tipX,
    tipY,
    bendAmp: opts.bendAmp || 0,
    phaseLag: opts.phaseLag || 0,
    grid: g.map((r) => r.join("")),
  };
}

module.exports = {
  createGrid,
  drawCapsule,
  deriveLimbPalette,
  filterSlices,
  makeCapsuleSeg,
  writeCompactStackData: finKit.writeCompactStackData,
};
