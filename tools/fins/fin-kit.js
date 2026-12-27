// Unified semi-transparent pixel fin generator kit for 鱼册 (yu-ce)
// Shared by Phase 1 (3 showcase samples) and Phase 2 (all 500 species).
"use strict";

function hexToRgb(h) {
  h = String(h).replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function rgbToHex(rgb) {
  return (
    "#" +
    rgb
      .map((c) => clampByte(c).toString(16).padStart(2, "0"))
      .join("")
  );
}

function rgbaHex(rgb, alpha) {
  const a = clampByte(alpha * 255).toString(16).padStart(2, "0");
  return rgbToHex(rgb) + a;
}

function mixRgb(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

/**
 * Derive biologically harmonious fin colors from the species' main body slices:
 * - baseColor: main body tone shifted 1 shade lighter (淡一档)
 * - lightColor: inner translucent highlight
 * - rayColor: subtle fin-ray tone
 * - edgeColor: slightly darker outer rim (边缘略深)
 */
function deriveFinColors(stack, opts) {
  opts = opts || {};
  const counts = new Map();
  const W = stack.width, H = stack.height, L = stack.slices.length;
  const pal = stack.palette;
  const zLo = Math.floor(L * 0.25), zHi = Math.ceil(L * 0.8);
  for (let z = zLo; z < zHi; z++) {
    const sl = stack.slices[z];
    for (let y = 0; y < H; y++) {
      const row = sl[y];
      for (let x = Math.floor(W * 0.2); x < Math.ceil(W * 0.85); x++) {
        const ch = row[x];
        if (ch === "." || !pal[ch]) continue;
        const rgb = hexToRgb(pal[ch]);
        // Skip near-black eye/pupil or pure white specular highlights
        const lum = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
        if (lum < 28 || lum > 242) continue;
        counts.set(ch, (counts.get(ch) || 0) + 1);
      }
    }
  }
  let rSum = 0, gSum = 0, bSum = 0, wSum = 0;
  for (const [ch, cnt] of counts.entries()) {
    const rgb = hexToRgb(pal[ch]);
    rSum += rgb[0] * cnt;
    gSum += rgb[1] * cnt;
    bSum += rgb[2] * cnt;
    wSum += cnt;
  }
  const bodyRgb = opts.bodyColor
    ? hexToRgb(opts.bodyColor)
    : wSum > 0
      ? [rSum / wSum, gSum / wSum, bSum / wSum]
      : [140, 165, 185];

  // Shift 1 shade lighter (淡一档) while keeping species hue
  const baseRgb = mixRgb(bodyRgb, [238, 246, 252], opts.lighten != null ? opts.lighten : 0.34);
  const lightRgb = mixRgb(baseRgb, [248, 252, 255], 0.26);
  const rayRgb = mixRgb(bodyRgb, baseRgb, 0.45);
  // Slightly darker edge (边缘略深)
  const edgeRgb = mixRgb(bodyRgb, [18, 26, 36], opts.edgeDarken != null ? opts.edgeDarken : 0.32);

  const memAlpha = opts.memAlpha != null ? opts.memAlpha : 0.64;
  const lightAlpha = opts.lightAlpha != null ? opts.lightAlpha : 0.56;
  const rayAlpha = opts.rayAlpha != null ? opts.rayAlpha : 0.78;
  const edgeAlpha = opts.edgeAlpha != null ? opts.edgeAlpha : 0.86;

  const palette = {
    m: rgbaHex(baseRgb, memAlpha),
    l: rgbaHex(lightRgb, lightAlpha),
    r: rgbaHex(rayRgb, rayAlpha),
    e: rgbaHex(edgeRgb, edgeAlpha),
  };
  if (opts.accentColor) {
    const accRgb = hexToRgb(opts.accentColor);
    palette.a = rgbaHex(accRgb, 0.78);
    palette.d = rgbaHex(mixRgb(accRgb, [20, 26, 34], 0.35), 0.88);
  }

  return {
    meta: {
      bodyColor: rgbToHex(bodyRgb),
      baseColor: rgbToHex(baseRgb),
      edgeColor: rgbToHex(edgeRgb),
      rayColor: rgbToHex(rayRgb),
    },
    palette,
  };
}

function createGrid(w, h) {
  return Array.from({ length: h }, () => Array(w).fill("."));
}

function gridToStrings(grid) {
  return grid.map((r) => r.join(""));
}

/**
 * Automatically turns outer rim of a filled binary/char grid into darker edge ('e'),
 * keeping root-attached pixels soft, and adds subtle radial fin-rays ('r') + inner light ('l').
 */
function styleFinGrid(grid, pivotX, pivotY, opts) {
  opts = opts || {};
  const h = grid.length;
  const w = grid[0].length;
  const filled = (x, y) => x >= 0 && y >= 0 && x < w && y < h && grid[y][x] !== ".";
  const out = grid.map((r) => r.slice());
  const raySpacing = opts.raySpacing || 0.34;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!filled(x, y)) continue;
      const cur = grid[y][x];
      if (cur !== "m") continue; // keep explicit accents
      const dx = x - pivotX;
      const dy = y - pivotY;
      const dist = Math.hypot(dx, dy);
      const isOuterEdge =
        !filled(x - 1, y) || !filled(x + 1, y) || !filled(x, y - 1) || !filled(x, y + 1);
      // Don't darken the root pixels right at the body attachment
      const isRoot = opts.rootSide === "top"
        ? y <= pivotY + 1 && Math.abs(dx) <= (opts.rootHalfW || 2)
        : opts.rootSide === "right"
          ? x >= pivotX - 1
          : dist < 1.8;

      if (isOuterEdge && !isRoot) {
        out[y][x] = "e";
      } else if (dist > 2.0) {
        const ang = Math.atan2(dy, dx);
        const rayPhase = Math.abs(Math.sin(ang / raySpacing));
        if (rayPhase > 0.88) {
          out[y][x] = "r";
        } else if (dist > (opts.lightDist || 3.5) && (x + y) % 2 === 0) {
          out[y][x] = "l";
        }
      }
    }
  }
  return gridToStrings(out);
}

/**
 * Convert a 2D side-profile (x vs z) fin mask into sparse z-indexed layers centered at yCenter.
 * profileFn(x, z) -> char ('.' for empty, 'm'/'a' for filled).
 * Automatically adds darker edge ('e') on outer perimeter (not where touching body) and subtle rays ('r').
 */
function buildMedianFinLayers(stack, spec) {
  const { xMin, xMax, zMin, zMax, yCenter, yThickness, fillFn, rootFn, rayOrigin } = spec;
  const w = xMax - xMin + 1;
  const h = zMax - zMin + 1;
  const grid = createGrid(w, h);
  for (let zi = 0; zi < h; zi++) {
    const z = zMin + zi;
    for (let xi = 0; xi < w; xi++) {
      const x = xMin + xi;
      const ch = fillFn(x, z);
      if (ch && ch !== ".") grid[zi][xi] = ch;
    }
  }
  const filled = (xi, zi) => xi >= 0 && zi >= 0 && xi < w && zi < h && grid[zi][xi] !== ".";
  const styled = grid.map((r) => r.slice());
  const ox = rayOrigin ? rayOrigin[0] : (xMin + xMax) * 0.5;
  const oz = rayOrigin ? rayOrigin[1] : (zMin + zMax) * 0.5;

  for (let zi = 0; zi < h; zi++) {
    const z = zMin + zi;
    for (let xi = 0; xi < w; xi++) {
      if (!filled(xi, zi)) continue;
      const x = xMin + xi;
      const cur = grid[zi][xi];
      const isEdge =
        !filled(xi - 1, zi) || !filled(xi + 1, zi) || !filled(xi, zi - 1) || !filled(xi, zi + 1);
      const isRoot = rootFn ? rootFn(x, z) : false;
      if (isEdge && !isRoot) {
        styled[zi][xi] = cur === "a" ? "d" : "e";
      } else if (cur === "m") {
        const ang = Math.atan2(z - oz, x - ox);
        const dist = Math.hypot(x - ox, z - oz);
        if (dist > 2.2 && Math.abs(Math.sin(ang * 5.5)) > 0.88) {
          styled[zi][xi] = "r";
        } else if (dist > 4.0 && (xi + zi) % 2 === 0) {
          styled[zi][xi] = "l";
        }
      }
    }
  }

  const thick = yThickness || 1;
  const y0 = Math.round(yCenter - (thick - 1) * 0.5);
  const layers = [];
  for (let zi = 0; zi < h; zi++) {
    const z = zMin + zi;
    if (z < 0 || z >= stack.layers) continue;
    // Find tight x bounds on this z row
    let lx = w, rx = -1;
    for (let xi = 0; xi < w; xi++) {
      if (styled[zi][xi] !== ".") {
        if (xi < lx) lx = xi;
        if (xi > rx) rx = xi;
      }
    }
    if (rx < lx) continue;
    const rowStr = styled[zi].slice(lx, rx + 1).join("");
    const rows = [];
    for (let t = 0; t < thick; t++) rows.push(rowStr);
    layers.push({ z, x0: xMin + lx, y0, rows });
  }
  return layers;
}

/**
 * Trim legacy thin opaque fin pixels from stack.slices in specified regions
 * so the new semi-transparent fin layers don't get covered by old opaque blocks.
 */
function trimSliceRegions(slices, regions) {
  const out = slices.map((sl) => sl.map((row) => row.split("")));
  for (const reg of regions) {
    const { xMin, xMax, yMin, yMax, zMin, zMax, maxWidthAtXZ } = reg;
    for (let z = Math.max(0, zMin); z <= Math.min(out.length - 1, zMax); z++) {
      for (let x = Math.max(0, xMin); x <= Math.min(out[z][0].length - 1, xMax); x++) {
        if (maxWidthAtXZ != null) {
          let cnt = 0;
          for (let y = 0; y < out[z].length; y++) {
            if (out[z][y][x] !== ".") cnt++;
          }
          if (cnt > maxWidthAtXZ) continue;
        }
        for (let y = Math.max(0, yMin); y <= Math.min(out[z].length - 1, yMax); y++) {
          out[z][y][x] = ".";
        }
      }
    }
  }
  return out.map((sl) => sl.map((row) => row.join("")));
}


function encodeRow(row) {
  let out = "", i = 0;
  while (i < row.length) {
    const ch = row[i];
    let j = i + 1;
    while (j < row.length && row[j] === ch) j++;
    const n = j - i;
    out += (n > 1 ? String(n) : "") + ch;
    i = j;
  }
  return out;
}

function writeCompactStackData(filePath, stacks) {
  const fs = require("fs");
  const packed = stacks.map((st) => {
    const o = {
      id: st.id,
      name: st.name,
      category: st.category,
      region: st.region || "china",
      group: st.group || "鱼类",
      layers: st.layers,
      width: st.width,
      height: st.height,
      palette: st.palette,
      rle: st.slices.map((sl) => sl.map(encodeRow)),
    };
    if (st.conservation) o.conservation = true;
    if (st.layerStep != null) o.layerStep = st.layerStep;
    if (st.fins) o.fins = st.fins;
    if (st.limbs) o.limbs = st.limbs;
    return o;
  });

  const lines = [
    "// 鱼册 · 全部 500 种全水生生物 Sprite Stacking 切片数据（每种 15–30 层）",
    "// 含统一半透明像素鱼鳍数据 (fins)；加载时将紧凑 RLE 还原为标准 yuce-sprite-stack slices 数组。",
    "(function (root) {",
    '  "use strict";',
    "  function decRow(s) {",
    '    var out = "", n = 0;',
    "    for (var i = 0; i < s.length; i++) {",
    "      var c = s.charCodeAt(i);",
    "      if (c >= 48 && c <= 57) { n = n * 10 + (c - 48); }",
    "      else { out += n ? s[i].repeat(n) : s[i]; n = 0; }",
    "    }",
    "    return out;",
    "  }",
    "  var RAW = " + JSON.stringify(packed) + ";",
    "  var STACKS = RAW.map(function (o) {",
    "    var st = {",
    '      format: "yuce-sprite-stack",',
    "      id: o.id,",
    "      name: o.name,",
    "      category: o.category,",
    '      region: o.region || "china",',
    '      group: o.group || "鱼类",',
    "      layers: o.layers,",
    "      width: o.width,",
    "      height: o.height,",
    "      palette: o.palette,",
    "      slices: o.rle.map(function (sl) { return sl.map(decRow); }),",
    "    };",
    "    if (o.conservation) st.conservation = true;",
    "    if (o.layerStep != null) st.layerStep = o.layerStep;",
    "    if (o.fins) st.fins = o.fins;",
    "    if (o.limbs) st.limbs = o.limbs;",
    "    return st;",
    "  });",
    "  var BY_ID = {};",
    "  STACKS.forEach(function (s) { BY_ID[s.id] = s; });",
    "  root.YUCE_STACKS = STACKS;",
    "  root.YUCE_STACK_BY_ID = BY_ID;",
    '  if (typeof module !== "undefined" && module.exports) module.exports = STACKS;',
    '})(typeof window !== "undefined" ? window : globalThis);',
    "",
  ];
  fs.writeFileSync(filePath, lines.join("\n"), "utf8");
}

module.exports = {
  encodeRow,
  writeCompactStackData,
  hexToRgb,
  rgbToHex,
  rgbaHex,
  mixRgb,
  deriveFinColors,
  createGrid,
  gridToStrings,
  styleFinGrid,
  buildMedianFinLayers,
  trimSliceRegions,
};
