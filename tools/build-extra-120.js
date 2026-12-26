// 新增 120 种水生生物专属 3D 截面 Sprite Stacking 构建器（15–30 层）
"use strict";
const { buildMarineSpecies } = require("./build-marine-80.js");

function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r, g, b) {
  const c = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return "#" + c(r) + c(g) + c(b);
}
function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
function shadeHex(h, f) {
  const [r, g, b] = hexToRgb(h);
  return rgbToHex(r * f, g * f, b * f);
}
function hash(x, y, z) {
  let n = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

class Vol {
  constructor(W, H, L) {
    this.W = W; this.H = H; this.L = L;
    this.g = Array.from({ length: L }, () => Array.from({ length: H }, () => new Array(W).fill(".")));
  }
  set(x, y, z, ch) {
    x = Math.round(x); y = Math.round(y); z = Math.round(z);
    if (x >= 0 && x < this.W && y >= 0 && y < this.H && z >= 0 && z < this.L) this.g[z][y][x] = ch;
  }
  ball(cx, cy, cz, rx, ry, rz, ch, onlyEmpty) {
    const x0 = Math.max(0, Math.floor(cx - rx)), x1 = Math.min(this.W - 1, Math.ceil(cx + rx));
    const y0 = Math.max(0, Math.floor(cy - ry)), y1 = Math.min(this.H - 1, Math.ceil(cy + ry));
    const z0 = Math.max(0, Math.floor(cz - rz)), z1 = Math.min(this.L - 1, Math.ceil(cz + rz));
    for (let z = z0; z <= z1; z++) {
      const dz = rz > 0 ? (z - cz) / rz : 0;
      for (let y = y0; y <= y1; y++) {
        const dy = ry > 0 ? (y - cy) / ry : 0;
        for (let x = x0; x <= x1; x++) {
          const dx = rx > 0 ? (x - cx) / rx : 0;
          if (dx * dx + dy * dy + dz * dz <= 1) {
            if (!onlyEmpty || this.g[z][y][x] === ".") this.g[z][y][x] = ch;
          }
        }
      }
    }
  }
  seg(x0, y0, z0, x1, y1, z1, r0, r1, ch, onlyEmpty) {
    const steps = Math.max(4, Math.ceil(Math.hypot(x1 - x0, y1 - y0, (z1 - z0) * 1.4) * 2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const r = r0 + (r1 - r0) * t;
      this.ball(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t, r, r, Math.max(0.85, r * 0.8), ch, onlyEmpty);
    }
  }
}

function makePal(d) {
  return {
    "D": shadeHex(d.back, 0.72),
    "B": d.back,
    "L": mixHex(d.back, d.mid, 0.5),
    "M": d.mid,
    "H": mixHex(d.mid, d.belly, 0.52),
    "W": d.belly,
    "U": shadeHex(d.belly, 0.84),
    "P": d.mark || shadeHex(d.back, 0.55),
    "F": d.fin || mixHex(d.mid, d.back, 0.25),
    "f": mixHex(d.fin || d.mid, d.belly, 0.35),
    "R": "#e44834",
    "Y": "#f8d428",
    "E": "#12141a",
    "e": "#f8fafc",
  };
}

function finStack(d, v, pal, layerStep) {
  // Ensure bottom & top layers aren't completely empty by trimming or filling
  const slices = v.g.map(rows => rows.map(r => r.join("")));
  const out = {
    format: "yuce-sprite-stack",
    id: d.id,
    name: d.name,
    category: d.water,
    region: d.region,
    group: d.group,
    layers: v.L,
    width: v.W,
    height: v.H,
    palette: pal,
    slices,
  };
  if (d.conservation) out.conservation = true;
  if (layerStep && layerStep !== 1) out.layerStep = layerStep;
  return out;
}

// 1. 鲸豚模板（真实纺锤体 + 水平展开宽尾叶 + 胸鳍 + 专属背鳍/方头/独角）
function buildWhale(d) {
  const sh = d.shape || "blue";
  const isOrca = sh === "orca";
  const isSperm = sh === "sperm";
  const isNarwhal = sh === "narwhal";
  const isBeluga = sh === "beluga";
  const isHump = sh === "humpback";
  const isDolphin = sh === "dolphin";
  const isPorp = sh === "porpoise";
  const isRight = sh === "right";

  const W = isNarwhal ? 94 : 88;
  const H = 44;
  const L = isOrca ? 28 : 22;
  const v = new Vol(W, H, L);
  const cy = (H - 1) / 2;
  const zc = isOrca ? 8.5 : 9.0;

  const xTail = 14;
  const xHead = isNarwhal ? 70 : (isDolphin ? 72 : 78);

  // Horizontal tail flukes (wide along y, thin along z — unmistakable cetacean feature!)
  for (let x = 3; x <= xTail + 2; x++) {
    const t = (x - 3) / (xTail - 1); // 0 tip .. 1 peduncle
    const span = (isDolphin || isPorp ? 12.5 : 16.5) * (1 - t * 0.72);
    const notch = t < 0.25 ? (1 - t / 0.25) * 3.5 : 0;
    for (let y = Math.floor(cy - span); y <= Math.ceil(cy + span); y++) {
      if (Math.abs(y - cy) < notch) continue;
      v.set(x, y, zc, "B");
      v.set(x, y, zc - 1, "L");
      if (t > 0.45) v.set(x, y, zc + 1, "B");
    }
  }

  // Fusiform torso
  for (let x = xTail; x <= xHead; x++) {
    const t = (x - xTail) / (xHead - xTail); // 0 tail .. 1 snout
    let prof;
    if (isSperm) {
      // Huge boxy square head occupying front 38%
      prof = t > 0.62 ? (0.92 - Math.pow((t - 0.62) / 0.38, 4) * 0.25) : Math.pow(Math.sin(t * Math.PI * 0.8), 0.65);
    } else if (isRight) {
      prof = Math.pow(Math.sin(t * Math.PI * 0.92 + 0.08), 0.62) * 1.15;
    } else if (isBeluga || isPorp) {
      prof = Math.pow(Math.sin(t * Math.PI * 0.94 + 0.06), 0.66);
    } else {
      prof = Math.pow(Math.sin(Math.pow(t, 0.78) * Math.PI * 0.94 + 0.06), 0.72);
    }
    const ry = Math.max(1.8, (isDolphin ? 6.8 : (isRight ? 10.2 : 8.5)) * prof);
    const rz = Math.max(1.8, (isSperm && t > 0.65 ? 8.2 : (isDolphin ? 5.6 : 7.0)) * prof);

    for (let z = 0; z < L; z++) {
      const dz = (z - zc) / rz;
      if (Math.abs(dz) > 1) continue;
      const ySpan = ry * Math.sqrt(Math.max(0, 1 - dz * dz));
      for (let y = Math.floor(cy - ySpan); y <= Math.ceil(cy + ySpan); y++) {
        const zn = (z - (zc - rz)) / (2 * rz);
        let ch = zn > 0.65 ? "B" : zn > 0.38 ? "L" : zn > 0.22 ? "M" : "W";
        if (isOrca) {
          ch = zn > 0.28 ? "B" : "W";
          // Iconic white eye patch & flank patch
          if (t > 0.74 && t < 0.86 && zn > 0.45 && zn < 0.72) ch = "W";
          if (t > 0.24 && t < 0.44 && zn > 0.22 && zn < 0.56) ch = "W";
        } else if (d.spots && zn > 0.45 && hash(x, y, z) > 0.86) {
          ch = "P";
        } else if (isRight && t > 0.82 && zn > 0.52 && hash(x, y, z) > 0.7) {
          ch = "P"; // white callosities
        }
        v.set(x, y, z, ch);
      }
    }
  }

  // Dolphin rostrum / beak
  if (isDolphin) {
    v.seg(xHead - 2, cy, zc - 0.5, xHead + 9, cy, zc - 1.2, 3.0, 1.3, "L");
  }
  // Beluga bulbous melon
  if (isBeluga) {
    v.ball(xHead - 2, cy, zc + 2.5, 5.2, 5.5, 4.5, "W");
  }
  // Narwhal iconic long ivory spiral tusk!
  if (isNarwhal) {
    v.seg(xHead - 1, cy, zc + 0.5, W - 2, cy, zc + 1.2, 1.4, 0.5, "P");
  }

  // Swept pectoral flippers (extra-long white for humpback!)
  const flipX = xTail + (xHead - xTail) * 0.62;
  const flipLen = isHump ? 19 : (isOrca ? 12 : 10);
  for (const side of [-1, 1]) {
    v.seg(flipX, cy + side * 6, zc - 2.5, flipX - flipLen * 0.55, cy + side * (6 + flipLen), zc - 4.0, isHump ? 2.4 : 2.1, 0.9, isHump ? "W" : "B");
  }

  // Dorsal fin
  if (isOrca) {
    // Dramatic tall black dorsal fin
    for (let z = Math.round(zc + 4); z < L; z++) {
      const f = (z - (zc + 4)) / (L - 1 - (zc + 4));
      const dx = 5.5 * (1 - f * 0.75);
      const bx = 46 - f * 4.5;
      for (let x = Math.floor(bx - dx); x <= Math.ceil(bx + dx); x++) {
        v.set(x, cy, z, "B");
        if (f < 0.5) { v.set(x, cy - 1, z, "B"); v.set(x, cy + 1, z, "B"); }
      }
    }
  } else if (isDolphin || sh === "blue" || isHump) {
    const dfH = isDolphin ? 6.5 : 4.2;
    const dfX = isDolphin ? 44 : 36;
    for (let h = 0; h <= dfH; h++) {
      const f = h / dfH;
      const bx = dfX - f * 4.5;
      const w = (1 - f * 0.7) * 3.8;
      for (let x = Math.floor(bx - w); x <= Math.ceil(bx + w); x++) {
        v.set(x, cy, zc + 5 + h, "B");
      }
    }
  }

  // Eyes
  const ex = isDolphin ? xHead - 3 : xHead - 7;
  for (const side of [-1, 1]) {
    v.ball(ex, cy + side * 5.8, zc + 0.5, 1.3, 1.2, 1.2, "E");
  }

  return finStack(d, v, makePal(d), isOrca ? 1.28 : 1.15);
}

// 2. 海牛 / 儒艮模板
function buildManatee(d) {
  const W = 82, H = 38, L = 18;
  const v = new Vol(W, H, L);
  const cy = 19, zc = 8.5;

  // Tail: round paddle (manatee) vs forked horizontal fluke (dugong)
  if (d.dugong) {
    for (let x = 4; x <= 18; x++) {
      const t = (x - 4) / 14;
      const span = 14 * (1 - t * 0.7);
      const notch = t < 0.28 ? (1 - t / 0.28) * 4 : 0;
      for (let y = Math.floor(cy - span); y <= Math.ceil(cy + span); y++) {
        if (Math.abs(y - cy) < notch) continue;
        v.set(x, y, zc, "B"); v.set(x, y, zc - 1, "L");
      }
    }
  } else {
    v.ball(12, cy, zc, 9.5, 10.5, 1.6, "L");
  }

  // Plump rounded body
  for (let x = 18; x <= 72; x++) {
    const t = (x - 18) / 54;
    const prof = Math.pow(Math.sin(t * Math.PI * 0.92 + 0.08), 0.55);
    const ry = 9.5 * prof, rz = 7.4 * prof;
    for (let z = 0; z < L; z++) {
      const dz = (z - zc) / Math.max(1.5, rz);
      if (Math.abs(dz) > 1) continue;
      const ySpan = ry * Math.sqrt(Math.max(0, 1 - dz * dz));
      for (let y = Math.floor(cy - ySpan); y <= Math.ceil(cy + ySpan); y++) {
        const zn = (z - (zc - rz)) / (2 * rz);
        v.set(x, y, z, zn > 0.65 ? "B" : zn > 0.3 ? "M" : "W");
      }
    }
  }
  // Cute blunt whiskered muzzle + front flippers
  v.ball(73, cy, zc - 1.2, 4.5, 5.2, 4.0, "M");
  for (const side of [-1, 1]) {
    v.seg(56, cy + side * 7, zc - 2.5, 51, cy + side * 14, zc - 4.5, 2.5, 1.4, "L");
    v.ball(68, cy + side * 4.5, zc + 1.0, 1.2, 1.2, 1.2, "E");
  }
  return finStack(d, v, makePal(d), 1.12);
}

// 3. 海豹 / 海狮 / 海象模板
function buildPinniped(d) {
  const sh = d.shape || "seal";
  const isLion = sh === "sealion";
  const isWalrus = sh === "walrus";
  const isEleph = sh === "elephant";
  const W = 82, H = 40, L = isLion ? 24 : 20;
  const v = new Vol(W, H, L);
  const cy = 20;

  // Rear hind flippers
  for (const side of [-1, 1]) {
    v.seg(16, cy + side * 3, 4.0, 5, cy + side * 9.5, 2.2, 2.6, 1.2, "D");
  }

  // Body
  for (let x = 14; x <= 62; x++) {
    const t = (x - 14) / 48;
    const prof = Math.pow(Math.sin(t * Math.PI * 0.9 + 0.1), 0.6);
    const ry = (isWalrus || isEleph ? 10.5 : 8.5) * prof;
    const rz = (isWalrus || isEleph ? 7.8 : 6.4) * prof;
    const zc = 6.5 + (isLion ? Math.pow(t, 1.8) * 6.5 : t * 1.5);
    for (let z = 0; z < L; z++) {
      const dz = (z - zc) / Math.max(1.5, rz);
      if (Math.abs(dz) > 1) continue;
      const ySpan = ry * Math.sqrt(Math.max(0, 1 - dz * dz));
      for (let y = Math.floor(cy - ySpan); y <= Math.ceil(cy + ySpan); y++) {
        const zn = (z - (zc - rz)) / (2 * rz);
        let ch = zn > 0.65 ? "B" : zn > 0.3 ? "M" : "W";
        if (d.spots && zn > 0.35 && hash(x, y, z) > 0.85) ch = "P";
        if (d.harp && t > 0.25 && t < 0.72 && Math.abs(Math.abs(y - cy) - 5.5) < 2.2 && zn > 0.45) ch = "P";
        v.set(x, y, z, ch);
      }
    }
  }

  // Front flippers
  for (const side of [-1, 1]) {
    if (isLion) {
      v.seg(52, cy + side * 6, 8.5, 58, cy + side * 16, 1.8, 2.6, 1.3, "D");
    } else {
      v.seg(50, cy + side * 7, 5.5, 44, cy + side * 15, 2.2, 2.5, 1.3, "D");
    }
  }

  // Neck & Head
  const hx = isLion ? 65 : 67;
  const hz = isLion ? 18.5 : 10.5;
  if (isLion) {
    v.seg(56, cy, 12.5, hx, cy, hz - 1.5, 5.8, 4.4, "B");
  }
  const headCh = d.harp ? "P" : "B";
  v.ball(hx, cy, hz, 5.6, 5.2, 4.8, headCh);
  // Muzzle
  v.ball(hx + 4.5, cy, hz - 1.2, 3.6, 3.5, 2.8, isWalrus ? "M" : headCh);
  // Eyes
  for (const side of [-1, 1]) {
    v.ball(hx + 2.2, cy + side * 4.2, hz + 1.2, 1.4, 1.3, 1.3, "E");
    v.set(hx + 2.8, cy + side * 4.8, hz + 2.0, "e");
  }
  // Walrus iconic twin long white downward tusks!
  if (isWalrus) {
    for (const side of [-1, 1]) {
      v.seg(hx + 6.5, cy + side * 2.4, hz - 2.0, hx + 7.2, cy + side * 2.6, 1.5, 1.2, 0.55, "P");
    }
  }
  // Elephant seal drooping proboscis
  if (isEleph) {
    v.seg(hx + 5.5, cy, hz + 0.5, hx + 11.5, cy, hz - 4.5, 2.4, 1.6, "B");
  }

  return finStack(d, v, makePal(d), isLion ? 1.28 : 1.15);
}

// 4. 海獭模板（仰浮水面抱贝壳萌态）
function buildOtter(d) {
  const W = 76, H = 36, L = 18;
  const v = new Vol(W, H, L);
  const cy = 18, zc = 7.5;
  // Tail + hind webbed feet (left)
  v.seg(18, cy, zc, 4, cy, zc - 1.2, 3.2, 1.6, "D");
  for (const side of [-1, 1]) v.ball(17, cy + side * 6.5, zc + 1, 4.2, 2.8, 1.8, "D");
  // Fluffy torso
  v.ball(40, cy, zc, 22, 8.8, 6.2, "B");
  v.ball(42, cy, zc + 2.5, 18, 7.2, 4.2, "M");
  // Creamy white round face
  v.ball(62, cy, zc + 2.5, 6.5, 6.8, 5.5, "W");
  v.ball(65, cy, zc + 5.5, 2.0, 2.4, 1.5, "E"); // cute nose
  for (const side of [-1, 1]) {
    v.ball(63, cy + side * 3.5, zc + 6.5, 1.2, 1.2, 1.2, "E");
    v.ball(58, cy + side * 6.5, zc + 3.5, 1.8, 1.8, 1.6, "B"); // round ears
    // Paws holding a shell on chest
    v.seg(52, cy + side * 7, zc + 2, 48, cy + side * 3, zc + 7.2, 2.2, 1.8, "D");
  }
  v.ball(47, cy, zc + 7.5, 3.8, 4.2, 2.2, "Y"); // golden clam shell on tummy!
  return finStack(d, v, makePal(d), 1.08);
}

// 5. 海龟 / 龟鳖模板（不等高穹顶龟甲 + 四肢桨足/蹼足 + 前伸龟头）
function buildTurtle(d) {
  const sh = d.shape || "sea";
  const isSea = sh === "sea" || sh === "leather";
  const isSoft = sh === "softshell";
  const W = 74, H = 64, L = 18;
  const v = new Vol(W, H, L);
  const cx = 36, cy = 32;

  // 4 Limbs (z = 2..5)
  for (const side of [-1, 1]) {
    if (isSea) {
      // Long graceful swept swimming front flippers + rear paddles
      v.seg(cx + 8, cy + side * 11, 4.5, cx + 16, cy + side * 26, 3.2, 3.2, 1.4, "L");
      v.seg(cx + 16, cy + side * 26, 3.2, cx + 4, cy + side * 29, 2.2, 1.6, 1.0, "M");
      v.seg(cx - 14, cy + side * 9, 3.8, cx - 26, cy + side * 15, 2.2, 2.5, 1.2, "L");
    } else {
      // Pond / softshell clawed legs
      v.seg(cx + 10, cy + side * 11, 3.5, cx + 19, cy + side * 19, 2.0, 2.6, 1.6, "L");
      v.seg(cx - 11, cy + side * 11, 3.5, cx - 20, cy + side * 19, 2.0, 2.6, 1.6, "L");
    }
  }
  // Small tail
  v.seg(cx - 17, cy, 4.0, cx - 25, cy, 3.0, 2.0, 0.8, "L");

  // Protruding head & neck
  v.seg(cx + 14, cy, 5.2, cx + 25, cy, 6.8, 3.6, 3.4, "L");
  v.ball(cx + 27, cy, 7.2, 4.4, 3.8, 3.4, "M");
  if (isSoft) {
    // Softshell pointed snorkel snout
    v.seg(cx + 30, cy, 7.2, cx + 35, cy, 7.6, 1.6, 0.7, "M");
  }
  for (const side of [-1, 1]) {
    v.ball(cx + 28, cy + side * 2.8, 8.6, 1.2, 1.2, 1.2, "E");
    if (d.redEar) v.ball(cx + 24.5, cy + side * 3.4, 7.8, 2.2, 1.2, 1.4, "P");
  }

  // Non-uniform domed carapace z = 1..17
  const rxBase = isSoft ? 21 : 20;
  const ryBase = isSoft ? 18 : 16.5;
  const maxZ = isSoft ? 13 : 17;
  for (let z = 1; z <= maxZ; z++) {
    const zn = (z - 1) / (maxZ - 1);
    const dome = z <= 3 ? (0.88 + (z - 1) * 0.06) : Math.sqrt(Math.max(0, 1 - Math.pow((zn - 0.15) / 0.88, 2)));
    if (dome <= 0.08) continue;
    const rx = rxBase * dome, ry = ryBase * dome;
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const nx = (x - cx) / rx, ny = (y - cy) / ry;
        if (nx * nx + ny * ny > 1) continue;
        let ch = z <= 2 ? "W" : (zn > 0.72 ? "B" : zn > 0.42 ? "L" : "M");
        if (z > 3) {
          if (sh === "leather") {
            // 7 bright longitudinal ridges
            if (Math.abs(Math.sin((y - cy) * 0.72)) > 0.88) ch = "P";
          } else if (isSoft) {
            if (nx * nx + ny * ny > 0.74 && z <= 5) ch = "M"; // soft skirt margin
          } else if (d.spots) {
            if ((Math.sin(x * 0.55) * Math.cos(y * 0.55)) > 0.3) ch = "P";
          } else {
            // Hexagonal scute grid lines
            if ((Math.abs((x - cx) % 7) === 0 || Math.abs((y - cy) % 7) === 0) && zn > 0.25) ch = "D";
          }
        }
        v.set(x, y, z, ch);
      }
    }
  }
  return finStack(d, v, makePal(d), 0.66);
}

// 6. 蛙类模板（牛蛙/青蛙/中华大蟾蜍：蹲伏宽背 + 折叠粗后腿 + 头顶大眼）
function buildFrog(d) {
  const W = 62, H = 58, L = 18;
  const v = new Vol(W, H, L);
  const cx = 31, cy = 29;

  // Folded muscular hind legs (left/rear)
  for (const side of [-1, 1]) {
    v.seg(cx - 10, cy + side * 7, 4.5, cx - 2, cy + side * 19, 6.2, 4.2, 3.6, "B");
    v.seg(cx - 2, cy + side * 19, 6.2, cx - 16, cy + side * 17, 2.2, 3.0, 1.8, "L");
    v.ball(cx - 19, cy + side * 21, 1.5, 4.2, 3.4, 1.0, "M"); // webbed hind foot
    // Forelegs braced in front
    v.seg(cx + 10, cy + side * 8, 5.2, cx + 19, cy + side * 14, 1.8, 2.4, 1.5, "L");
  }

  // Plump sloped crouching back (rises toward front head)
  for (let x = cx - 14; x <= cx + 20; x++) {
    const t = (x - (cx - 14)) / 34; // 0 rear .. 1 snout
    const prof = Math.pow(Math.sin(t * Math.PI * 0.92 + 0.08), 0.58);
    const ry = (d.toad ? 14.0 : 12.0) * prof;
    const rz = 6.2 * prof;
    const zc = 5.5 + t * 4.2;
    for (let z = 0; z < L; z++) {
      const dz = (z - zc) / Math.max(1.5, rz);
      if (Math.abs(dz) > 1) continue;
      const ySpan = ry * Math.sqrt(Math.max(0, 1 - dz * dz));
      for (let y = Math.floor(cy - ySpan); y <= Math.ceil(cy + ySpan); y++) {
        const zn = (z - (zc - rz)) / (2 * rz);
        let ch = zn < 0.22 ? "W" : (zn > 0.65 ? "B" : "M");
        if (d.toad && zn > 0.55 && hash(x, y, z) > 0.84) ch = "P";
        else if (!d.toad && zn > 0.55 && (Math.sin(x * 0.5) * Math.cos(y * 0.5) > 0.45)) ch = "P";
        v.set(x, y, z, ch);
      }
    }
  }
  // Bulging top eyes
  for (const side of [-1, 1]) {
    v.ball(cx + 12, cy + side * 6.2, 14.2, 2.6, 2.5, 2.4, "B");
    v.ball(cx + 13.5, cy + side * 6.8, 15.0, 1.5, 1.4, 1.4, "E");
    v.set(cx + 14.2, cy + side * 7.0, 16.0, "e");
  }
  return finStack(d, v, makePal(d), 0.72);
}

// 7. 东方蝾螈 / 海鬣蜥模板
function buildNewtOrIguana(d, isIguana) {
  const W = 86, H = 36, L = 18;
  const v = new Vol(W, H, L);
  const cy = 18;
  for (let x = 4; x <= 74; x++) {
    const t = (x - 4) / 70;
    const yOff = Math.sin(t * Math.PI * 2.0) * 4.2;
    const r = t < 0.45 ? (1.2 + t * 7.5) : (t < 0.85 ? 4.6 : 4.6 * (1 - (t - 0.85) / 0.15 * 0.4));
    const zc = 5.5 + (isIguana && t > 0.78 ? (t - 0.78) * 16 : 0);
    for (let z = Math.floor(zc - r); z <= Math.ceil(zc + r); z++) {
      for (let y = Math.floor(cy + yOff - r); y <= Math.ceil(cy + yOff + r); y++) {
        if (((y - (cy + yOff)) / r) ** 2 + ((z - zc) / r) ** 2 <= 1) {
          const zn = (z - (zc - r)) / (2 * r);
          v.set(x, y, z, zn < 0.25 ? "W" : (zn > 0.6 ? "B" : "M"));
        }
      }
    }
    // Iguana spiny dorsal crest
    if (isIguana && t > 0.25 && t < 0.86 && x % 3 === 0) {
      v.seg(x, cy + yOff, zc + r, x - 0.5, cy + yOff, Math.min(L - 1, zc + r + 3.5), 1.0, 0.5, "P");
    }
  }
  // 4 legs
  for (const lx of [42, 60]) {
    const t = (lx - 4) / 70;
    const yOff = Math.sin(t * Math.PI * 2.0) * 4.2;
    for (const side of [-1, 1]) {
      v.seg(lx, cy + yOff + side * 4, 4.5, lx + 2, cy + yOff + side * 12, 1.5, 1.8, 1.1, "B");
    }
  }
  for (const side of [-1, 1]) v.ball(71, cy + side * 3.5, isIguana ? 10.5 : 7.0, 1.2, 1.2, 1.2, "E");
  return finStack(d, v, makePal(d), 0.74);
}

// 8. 珊瑚礁明星鱼通用 3D 构建器（含关刀/蝙蝠鱼/神仙/蝴蝶/吊类/炮弹/麒麟鱼）
function buildReef(d) {
  const sh = d.shape || "oval";
  const isBanner = sh === "banner";
  const isBat = sh === "batfish";
  const isAngel = sh === "angel" || sh === "butterfly";
  const isSlim = sh === "slim" || sh === "dart" || sh === "mandarin";
  const W = isSlim ? 62 : (isBanner || isBat || isAngel ? 50 : 54);
  const H = 18;
  const L = isBanner || isBat ? 30 : (isAngel ? 28 : (isSlim ? 18 : 24));
  const v = new Vol(W, H, L);
  const cy = (H - 1) / 2;
  const zc = (L - 1) / 2;

  const x0 = 13, x1 = W - 4;
  const maxRz = isBat ? 10.5 : (isBanner || isAngel ? 10.2 : (isSlim ? 5.2 : 8.8));
  const maxRy = isSlim ? 4.0 : 4.4;

  // Body with iconic reef patterns
  for (let x = x0; x <= x1; x++) {
    const t = (x - x0) / (x1 - x0); // 0 tail .. 1 mouth
    const prof = sh === "trigger"
      ? (1 - Math.abs(t - 0.5) * 1.72)
      : Math.pow(Math.sin(Math.pow(t, 0.8) * Math.PI * 0.94 + 0.06), isBat ? 0.52 : 0.68);
    const rz = Math.max(1.5, maxRz * prof);
    const ry = Math.max(1.2, maxRy * prof);
    for (let z = 0; z < L; z++) {
      const dz = (z - zc) / rz;
      if (Math.abs(dz) > 1) continue;
      const ySpan = ry * Math.sqrt(Math.max(0, 1 - dz * dz));
      for (let y = Math.floor(cy - ySpan); y <= Math.ceil(cy + ySpan); y++) {
        const zn = (z - (zc - rz)) / (2 * rz);
        let ch = zn > 0.72 ? "B" : zn > 0.3 ? "M" : "W";
        const pat = d.pat;
        if (pat === "clown") {
          if (Math.abs(t - 0.14) < 0.06 || Math.abs(t - 0.50) < 0.08 || Math.abs(t - 0.80) < 0.07) ch = "P";
          else if (Math.abs(t - 0.14) < 0.08 || Math.abs(t - 0.50) < 0.10 || Math.abs(t - 0.80) < 0.09) ch = "F";
        } else if (pat === "twoband") {
          if (Math.abs(t - 0.36) < 0.11 || Math.abs(t - 0.78) < 0.10) ch = "P";
        } else if (pat === "regal") {
          // Iconic Blue Tang black palette + yellow tail
          if (t > 0.25 && t < 0.78 && zn > 0.45 && Math.hypot((t - 0.52) * 3.5, (zn - 0.68) * 3.0) > 0.48) ch = "P";
          if (t < 0.12) ch = "F";
        } else if (pat === "powder") {
          if (t > 0.76 && zn > 0.35) ch = "P";
          if (zn > 0.84) ch = "F";
        } else if (pat === "hstripes") {
          if (Math.floor(z) % 3 === 0) ch = "P";
        } else if (pat === "vbars") {
          if (Math.floor(x / 3) % 2 === 0 && t > 0.15 && t < 0.85) ch = "P";
        } else if (pat === "bicolor") {
          ch = t < 0.48 ? "B" : "M";
        } else if (pat === "chevron") {
          if (t < 0.38 && zn > 0.45) ch = "B";
          else if (t > 0.76) ch = "P";
          else if ((x + z) % 5 === 0) ch = "P";
        } else if (pat === "eyeband" || pat === "fox") {
          if (t > 0.72 && (zn > 0.35 || pat === "fox")) ch = "P";
          if (pat === "fox" && t > 0.62 && t <= 0.72) ch = "W";
        } else if (pat === "idol") {
          if (t > 0.68 || (t > 0.22 && t < 0.44)) ch = "P";
          else if (t <= 0.22) ch = "W";
        } else if (pat === "psychedelic") {
          const w = Math.sin(x * 0.45 + Math.sin(z * 0.6) * 2);
          ch = w > 0.45 ? "B" : (w < -0.45 ? "W" : "M");
        } else if (pat === "threespot") {
          if ((Math.hypot(x - 36, z - (zc + 2)) < 3.2) || (t > 0.82 && zn > 0.65)) ch = "P";
        } else if (pat === "cleaner") {
          if (Math.abs(zn - 0.5) < 0.18) ch = "P";
        } else if (pat === "picasso") {
          if (t < 0.35 && zn < 0.55) ch = "P";
          else if (t > 0.65 && zn > 0.55) ch = "F";
        } else if (pat === "clowntrigger") {
          if (zn < 0.48 && ((x % 6 < 3 && z % 5 < 3))) ch = "P";
          if (t > 0.86) ch = "F";
        } else if (pat === "rainbow") {
          ch = zn > 0.68 ? "B" : zn > 0.38 ? "M" : "W";
          if (x % 5 === 0 && zn > 0.35) ch = "P";
        } else if (pat === "crown" && t > 0.72 && zn > 0.72) {
          ch = "P";
        } else if (pat === "mask" && t > 0.72) {
          ch = (x + z) % 2 === 0 ? "B" : "P";
        }
        v.set(x, y, z, ch);
      }
    }
  }

  // Tail fin
  for (let x = 3; x <= x0 + 1; x++) {
    const t = (x0 + 1 - x) / (x0 - 2);
    const span = 2.2 + t * (isSlim ? 4.2 : 6.2);
    for (let z = Math.floor(zc - span); z <= Math.ceil(zc + span); z++) {
      if (sh === "tang" && t > 0.55 && Math.abs(z - zc) < span * 0.35) continue; // forked tang tail
      v.set(x, cy, z, "F");
    }
  }

  // Dorsal & Anal fins
  if (isBanner) {
    // Ultra-long sweeping white banner filament!
    v.seg(x0 + 26, cy, zc + 7, 10, cy, L - 1.5, 2.6, 1.0, "W");
    for (let x = x0 + 4; x <= x0 + 22; x++) {
      for (let z = zc - 12; z <= zc - 5; z++) v.set(x, cy, z, "F");
    }
  } else if (isBat) {
    // Dramatic tall sail dorsal & anal fins
    for (let x = x0 + 6; x <= x0 + 28; x++) {
      const u = (x - (x0 + 6)) / 22;
      const fh = Math.round(Math.sin(u * Math.PI) * 7);
      for (let h = 0; h <= fh; h++) {
        v.set(x, cy, Math.min(L - 1, zc + 8 + h), "F");
        v.set(x, cy, Math.max(0, zc - 8 - h), "F");
      }
    }
  } else {
    const dH = sh === "dart" ? 6 : (isAngel ? 5.5 : 3.8);
    for (let x = x0 + 5; x <= x1 - 10; x++) {
      const u = (x - (x0 + 5)) / Math.max(1, (x1 - 10) - (x0 + 5));
      const fh = Math.round(dH * Math.sin(u * Math.PI));
      for (let h = 0; h <= fh; h++) {
        v.set(x, cy, Math.min(L - 1, Math.round(zc + maxRz * 0.72 + h)), "F");
        if (u < 0.75) v.set(x, cy, Math.max(0, Math.round(zc - maxRz * 0.72 - h * 0.8)), "F");
      }
    }
  }

  // Side pectorals + Eyes
  for (const side of [-1, 1]) {
    v.seg(x1 - 12, cy + side * 3.5, zc - 1, x1 - 17, cy + side * 7.2, zc - 2, 1.3, 0.8, "f");
    v.ball(x1 - 6, cy + side * 3.0, zc + 1.5, 1.5, 1.3, 1.5, "E");
    v.set(x1 - 5.5, cy + side * 3.8, zc + 2.3, "e");
  }

  return finStack(d, v, makePal(d), isBanner || isBat ? 1.45 : (isAngel ? 1.38 : (isSlim ? 1.05 : 1.28)));
}

// 9. 狮子鱼模板（红白黑斑马体 + 华丽放射长背棘与孔雀扇形胸鳍）
function buildLionfish(d) {
  const W = 66, H = 34, L = 30;
  const v = new Vol(W, H, L);
  const cy = 17, zc = 12;
  // Striped body
  for (let x = 16; x <= 62; x++) {
    const t = (x - 16) / 46;
    const prof = Math.pow(Math.sin(t * Math.PI * 0.92 + 0.08), 0.65);
    const ry = 5.5 * prof, rz = 6.2 * prof;
    for (let z = 0; z < L; z++) {
      const dz = (z - zc) / Math.max(1.2, rz);
      if (Math.abs(dz) > 1) continue;
      const ys = ry * Math.sqrt(Math.max(0, 1 - dz * dz));
      for (let y = Math.floor(cy - ys); y <= Math.ceil(cy + ys); y++) {
        const stripe = x % 6;
        v.set(x, y, z, stripe < 2 ? "B" : (stripe === 2 ? "P" : "M"));
      }
    }
  }
  // Translucent spotted tail
  for (let x = 4; x <= 16; x++) {
    const s = 2 + ((16 - x) / 12) * 6;
    for (let z = Math.floor(zc - s); z <= Math.ceil(zc + s); z++) v.set(x, cy, z, (x + z) % 3 === 0 ? "P" : "W");
  }
  // 10 Dramatic radiating long dorsal venom spines!
  for (let i = 0; i < 10; i++) {
    const bx = 24 + i * 3.4;
    const ang = -0.55 + (i / 9) * 1.1;
    v.seg(bx, cy, zc + 5, bx + Math.sin(ang) * 9, cy, Math.min(L - 1.2, zc + 5 + Math.cos(ang) * 11), 1.0, 0.55, i % 2 === 0 ? "B" : "W");
  }
  // Wide peacock-fan pectoral wing spines on both sides
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const ang = -0.6 + (i / 5) * 1.2;
      v.seg(48, cy + side * 4.5, zc - 1, 48 - Math.cos(ang) * 14, cy + side * (5 + Math.sin(ang * 0.5 + 0.8) * 12), zc - 2 + (i - 2.5) * 2.2, 1.0, 0.55, i % 2 === 0 ? "B" : "W");
    }
    v.ball(56, cy + side * 3.8, zc + 2.2, 1.6, 1.4, 1.6, "E");
  }
  return finStack(d, v, makePal(d), 1.38);
}

// 10. 海马 / 草海龙 / 叶海龙模板
function buildSeahorse(d) {
  const W = 44, H = 24, L = 30;
  const v = new Vol(W, H, L);
  const cy = 13;
  // Curled prehensile tail (z = 1..10)
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const ang = t * Math.PI * 1.55;
    const x = 25 + Math.cos(ang) * (5.5 - t * 2.5);
    const z = 4.5 + Math.sin(ang) * 4.0 + t * 5.0;
    v.ball(x, cy, z, 2.2 - t * 0.8, 2.0 - t * 0.7, 1.5, i % 3 === 0 ? "P" : "M");
  }
  // Arched ringed belly & neck (z = 9..22)
  for (let z = 9; z <= 22; z++) {
    const t = (z - 9) / 13;
    const cx = 24 + Math.sin(t * Math.PI) * 5.5;
    const rx = 5.6 * Math.sin(t * Math.PI * 0.85 + 0.25);
    const ry = rx * 0.72;
    v.ball(cx, cy, z, rx, ry, 1.2, z % 2 === 0 ? "B" : "M");
  }
  // Horse head + coronet + long tubular snout pointing right (+x)
  v.ball(28, cy, 23.5, 5.0, 4.0, 3.6, "B");
  v.ball(26, cy, 26.5, 2.4, 2.0, 1.8, "P"); // crown
  v.seg(30, cy, 23.5, 40, cy, 22.5, 1.9, 1.0, "M"); // tubular snout
  for (const side of [-1, 1]) v.ball(30, cy + side * 3.2, 24.5, 1.4, 1.2, 1.4, "E");
  // Dorsal fin
  v.ball(18, cy, 15.5, 3.2, 0.9, 3.5, "H");
  // Leafy kelp appendages for 草海龙 / 叶海龙
  if (d.leafy) {
    const count = d.leafy === "leafy" ? 10 : 6;
    for (let i = 0; i < count; i++) {
      const z = 5 + i * 2.1;
      const side = i % 2 === 0 ? 1 : -1;
      const bx = 22 + (i % 3) * 3;
      v.seg(bx, cy, z, bx - 9 - (i % 2) * 4, cy + side * 7, z + (i % 3 - 1) * 2.5, 1.2, 2.2, i % 2 === 0 ? "M" : "P");
    }
  }
  return finStack(d, v, makePal(d), 1.48);
}

// 11. 箱鲀 / 刺豚模板
function buildBoxfish(d) {
  const W = 58, H = 26, L = 22;
  const v = new Vol(W, H, L);
  const cy = 13, zc = 11;
  // Rounded cube boxy torso
  for (let x = 16; x <= 48; x++) {
    for (let y = 5; y <= 21; y++) {
      for (let z = 4; z <= 18; z++) {
        const nx = (x - 32) / 16, ny = (y - cy) / 8, nz = (z - zc) / 7;
        if (Math.pow(Math.abs(nx), 4) + Math.pow(Math.abs(ny), 4) + Math.pow(Math.abs(nz), 4) <= 1) {
          const spot = ((x % 5 === 0) && (z % 5 === 0) && (y <= 7 || y >= 19 || z >= 16));
          v.set(x, y, z, spot ? "P" : (z > 14 ? "B" : z < 7 ? "W" : "M"));
        }
      }
    }
  }
  // Cute tail + puckered lips + eyes
  v.seg(16, cy, zc, 5, cy, zc, 2.2, 4.2, "B");
  v.ball(49, cy, zc - 1, 2.2, 2.5, 2.0, "H");
  for (const side of [-1, 1]) {
    v.ball(44, cy + side * 7.2, zc + 3, 1.8, 1.4, 1.8, "E");
    v.set(44.8, cy + side * 7.8, zc + 4, "e");
    if (d.horns) v.seg(46, cy + side * 5.2, zc + 5.5, 55, cy + side * 6.5, zc + 7.2, 1.2, 0.55, "H");
  }
  return finStack(d, v, makePal(d), 1.32);
}

function buildPorcupine(d) {
  const W = 62, H = 36, L = 24;
  const v = new Vol(W, H, L);
  const cx = 33, cy = 18, zc = 12;
  // Inflated round balloon body
  for (let z = 3; z <= 21; z++) {
    for (let y = 4; y <= 32; y++) {
      for (let x = 14; x <= 52; x++) {
        const d2 = ((x - cx) / 17) ** 2 + ((y - cy) / 12) ** 2 + ((z - zc) / 9) ** 2;
        if (d2 <= 1) {
          const zn = (z - 3) / 18;
          let ch = zn > 0.65 ? "B" : zn > 0.3 ? "M" : "W";
          if (zn > 0.45 && hash(x, y, z) > 0.88) ch = "P";
          v.set(x, y, z, ch);
        }
      }
    }
  }
  // Radiating spikes
  for (let i = 0; i < 24; i++) {
    const az = (i / 24) * Math.PI * 2;
    const el = ((i % 3) - 1) * 0.55;
    const sx = cx + Math.cos(az) * Math.cos(el) * 16;
    const sy = cy + Math.sin(az) * Math.cos(el) * 11;
    const sz = zc + Math.sin(el) * 8.5;
    v.seg(sx, sy, sz, sx + Math.cos(az) * 3.5, sy + Math.sin(az) * 3.5, sz + Math.sin(el) * 3.0, 0.9, 0.5, "H");
  }
  v.seg(15, cy, zc, 5, cy, zc, 2.5, 4.0, "M");
  for (const side of [-1, 1]) {
    v.ball(47, cy + side * 7.5, zc + 2.5, 2.0, 1.8, 2.0, "E");
    v.set(47.8, cy + side * 8.2, zc + 3.5, "e");
  }
  return finStack(d, v, makePal(d), 1.25);
}

// 12. 翻车鱼模板（巨大侧扁圆盘 + 上下极高对称背臀鳍 + 波浪钝尾）
function buildSunfish(d) {
  const W = 44, H = 16, L = 30;
  const v = new Vol(W, H, L);
  const cx = 22, cy = 8, zc = 15;
  for (let z = 7; z <= 23; z++) {
    for (let x = 7; x <= 39; x++) {
      const nx = (x - cx) / 16, nz = (z - zc) / 8.5;
      // Scalloped blunt clavus rear
      const backMod = nx < -0.5 ? (1 + 0.08 * Math.sin(z * 1.4)) : 1;
      if (nx * nx / (backMod * backMod) + nz * nz <= 1) {
        const span = 4.2 * Math.sqrt(Math.max(0, 1 - nx * nx - nz * nz));
        for (let y = Math.floor(cy - span); y <= Math.ceil(cy + span); y++) {
          v.set(x, y, z, z > 18 ? "B" : z > 12 ? "M" : "W");
        }
      }
    }
  }
  // Dramatically tall symmetrical dorsal (top) & anal (bottom) fins!
  for (let h = 0; h <= 8; h++) {
    const f = h / 8;
    const xStart = 12 - f * 2;
    const w = 7 * (1 - f * 0.62);
    for (let x = Math.floor(xStart); x <= Math.ceil(xStart + w); x++) {
      v.set(x, cy, 21 + h, "D");
      v.set(x, cy, 8 - h, "D");
    }
  }
  for (const side of [-1, 1]) {
    v.ball(33, cy + side * 2.8, zc + 1.5, 1.8, 1.3, 1.8, "E");
    v.set(33.6, cy + side * 3.4, zc + 2.2, "e");
  }
  return finStack(d, v, makePal(d), 1.48);
}

// 13. 深海灯笼鱼 / 黑鮟鱇模板（黑圆球身 + 尖牙大口 + 头顶发光诱饵灯）
function buildAnglerDeep(d) {
  const W = 68, H = 28, L = 26;
  const v = new Vol(W, H, L);
  const cy = 14, zc = 10;
  // Bulbous dark body
  v.ball(32, cy, zc, 16, 10, 8.5, "B");
  v.ball(32, cy, zc + 2, 13, 8.5, 6.5, "M");
  // Tail
  v.seg(16, cy, zc, 5, cy, zc, 2.8, 5.2, "D");
  // Huge gaping jaw + bright white needle teeth
  v.ball(47, cy, zc - 2, 6, 7.5, 4.5, "B");
  for (let i = -5; i <= 5; i += 2) {
    v.seg(50, cy + i, zc - 4.5, 51, cy + i, zc - 0.5, 0.7, 0.45, "e");
    v.seg(49, cy + i, zc + 3.5, 50, cy + i, zc + 0.5, 0.7, 0.45, "e");
  }
  // Curved glowing fishing rod + bright luminescent lure bulb!
  v.seg(40, cy, zc + 8, 52, cy, 23, 1.0, 0.75, "M");
  v.seg(52, cy, 23, 61, cy, 17, 0.75, 0.65, "M");
  v.ball(62, cy, 15.5, 2.8, 2.8, 2.6, "P"); // glowing lure!
  v.set(62, cy, 17.5, "e");
  for (const side of [-1, 1]) v.ball(44, cy + side * 6.5, zc + 3.5, 1.5, 1.4, 1.5, "e");
  return finStack(d, v, makePal(d), 1.34);
}

// 14. 深海奇特鱼类模板（尖牙/蝰鱼/巨口/矛尾/桶眼/银斧）
function buildDeepFish(d) {
  const sh = d.shape;
  const W = sh === "hatchet" ? 56 : 78;
  const H = 20;
  const L = sh === "hatchet" ? 26 : 20;
  const v = new Vol(W, H, L);
  const cy = 10, zc = L / 2;

  if (sh === "hatchet") {
    // Ultra-tall gleaming silver axe silhouette + glowing blue belly
    for (let x = 22; x <= 48; x++) {
      const t = (x - 22) / 26;
      const topZ = 14 + Math.sin(t * Math.PI) * 8;
      const botZ = 12 - Math.sin(t * Math.PI * 0.85) * 10;
      for (let z = Math.floor(botZ); z <= Math.ceil(topZ); z++) {
        for (let y = cy - 2; y <= cy + 2; y++) {
          v.set(x, y, z, z <= botZ + 2 ? "P" : (z > topZ - 2 ? "B" : "M"));
        }
      }
    }
    v.seg(22, cy, 14, 6, cy, 14, 2.2, 4.5, "M");
    for (const side of [-1, 1]) v.ball(44, cy + side * 2, 18, 1.6, 1.2, 1.6, "E");
    return finStack(d, v, makePal(d), 1.42);
  }

  // Elongated deep-sea fish body
  const x0 = 14, x1 = W - 8;
  for (let x = x0; x <= x1; x++) {
    const t = (x - x0) / (x1 - x0);
    const prof = sh === "viper" ? (0.45 + 0.55 * t) : Math.pow(Math.sin(t * Math.PI * 0.92 + 0.08), 0.65);
    const ry = (sh === "coelacanth" ? 5.8 : 4.2) * prof;
    const rz = (sh === "coelacanth" ? 6.8 : (sh === "viper" ? 4.4 : 6.0)) * prof;
    for (let z = 0; z < L; z++) {
      const dz = (z - zc) / Math.max(1.2, rz);
      if (Math.abs(dz) > 1) continue;
      const ys = ry * Math.sqrt(Math.max(0, 1 - dz * dz));
      for (let y = Math.floor(cy - ys); y <= Math.ceil(cy + ys); y++) {
        const zn = (z - (zc - rz)) / (2 * rz);
        let ch = zn > 0.65 ? "B" : zn > 0.25 ? "M" : "W";
        if (sh === "coelacanth" && zn > 0.3 && hash(x, y, z) > 0.88) ch = "P";
        if (sh === "viper" && z <= Math.ceil(zc - rz) + 1 && x % 4 === 0) ch = "P"; // glowing photophores
        v.set(x, y, z, ch);
      }
    }
  }
  // Tail
  v.seg(x0, cy, zc, 4, cy, zc + 3.5, 2.0, 1.0, "B");
  v.seg(x0, cy, zc, 4, cy, zc - 3.5, 2.0, 1.0, "B");
  if (sh === "coelacanth") {
    v.seg(x0, cy, zc, 2, cy, zc, 2.2, 1.2, "L"); // 3-lobed spear tail!
    for (const side of [-1, 1]) v.ball(52, cy + side * 6.5, zc - 3, 4.5, 2.2, 2.5, "L"); // lobed fins
  }
  if (sh === "barreleye") {
    // Translucent dome head + two bright neon green upward tubular eyes!
    v.ball(x1 - 2, cy, zc + 2.5, 6.2, 5.2, 5.0, "W");
    for (const side of [-1, 1]) v.ball(x1 - 1, cy + side * 2.2, zc + 3.8, 2.2, 1.8, 2.8, "P");
  }
  if (sh === "fang" || sh === "viper") {
    for (const side of [-1, 1]) {
      v.seg(x1, cy + side * 2.5, zc - 3.5, x1 + 3, cy + side * 2.5, zc + 2.2, 0.9, 0.45, "e");
      v.ball(x1 - 5, cy + side * 3.5, zc + 2.0, 1.5, 1.3, 1.5, "E");
    }
  }
  return finStack(d, v, makePal(d), 1.15);
}

// 15. 深海鲨 / 银鲛模板
function buildSharkDeep(d) {
  const sh = d.shape;
  const W = 88, H = 26, L = 22;
  const v = new Vol(W, H, L);
  const cy = 13, zc = 9.5;
  const xHead = sh === "goblin" ? 68 : 78;
  for (let x = 16; x <= xHead; x++) {
    const t = (x - 16) / (xHead - 16);
    const prof = sh === "frilled" ? (0.45 + 0.55 * Math.sin(t * Math.PI * 0.85 + 0.15)) : Math.pow(Math.sin(t * Math.PI * 0.92 + 0.08), 0.65);
    const ry = (sh === "megamouth" ? 7.2 : 5.2) * prof;
    const rz = (sh === "megamouth" ? 6.5 : 5.0) * prof;
    for (let z = 0; z < L; z++) {
      const dz = (z - zc) / Math.max(1.2, rz);
      if (Math.abs(dz) > 1) continue;
      const ys = ry * Math.sqrt(Math.max(0, 1 - dz * dz));
      for (let y = Math.floor(cy - ys); y <= Math.ceil(cy + ys); y++) {
        const zn = (z - (zc - rz)) / (2 * rz);
        let ch = zn > 0.6 ? "B" : zn > 0.25 ? "M" : "W";
        if (sh === "frilled" && t > 0.68 && t < 0.82 && x % 2 === 0 && zn > 0.25 && zn < 0.7) ch = "P";
        v.set(x, y, z, ch);
      }
    }
  }
  // Upper heterocercal shark tail (or whip rat-tail for chimera)
  if (sh === "chimera") {
    v.seg(16, cy, zc, 2, cy, zc + 1, 2.0, 0.5, "M");
    v.seg(52, cy, zc + 4, 46, cy, L - 1.5, 1.5, 0.6, "P"); // tall dorsal spine
  } else {
    v.seg(16, cy, zc, 3, cy, zc + 8.5, 2.6, 1.0, "B");
    v.seg(16, cy, zc, 9, cy, zc - 4.0, 2.0, 0.9, "M");
    v.seg(48, cy, zc + 4, 43, cy, zc + 10, 2.4, 0.9, "B");
  }
  if (sh === "goblin") {
    v.seg(xHead - 2, cy, zc + 1.5, W - 2, cy, zc + 2.2, 2.6, 0.8, "M"); // long flat sword snout!
  }
  if (sh === "megamouth") {
    v.ball(xHead - 1, cy, zc - 1.5, 4.5, 6.8, 3.2, "P"); // glowing white lip band
  }
  for (const side of [-1, 1]) {
    v.seg(54, cy + side * 4.5, zc - 2, 46, cy + side * 11.5, zc - 4, 2.2, 0.9, "B");
    v.ball(xHead - 7, cy + side * 4.0, zc + 1.8, 1.5, 1.3, 1.5, "E");
  }
  return finStack(d, v, makePal(d), 1.16);
}

// 16. 鹦鹉螺模板（经典直立平面螺旋气室贝壳+棕红虎斑+前方细触手）
function buildNautilus(d) {
  const W = 58, H = 26, L = 26;
  const v = new Vol(W, H, L);
  const cx = 26, cy = 13, cz = 13.5;
  // Planar logarithmic spiral shell in the X-Z plane!
  const steps = 110;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 inner center .. 1 outer aperture
    const ang = t * Math.PI * 3.2 - 0.6;
    const rad = 1.5 + Math.pow(t, 1.25) * 10.5;
    const tubeR = 1.2 + Math.pow(t, 1.3) * 5.8;
    const sx = cx + Math.cos(ang) * rad;
    const sz = cz + Math.sin(ang) * rad;
    // Iconic russet tiger stripes on ivory shell
    const stripe = Math.floor(i / 4) % 2 === 0 && sz > cz - 4;
    v.ball(sx, cy, sz, tubeR, tubeR * 0.88, tubeR, stripe ? "B" : "M");
  }
  // Hood + large eye + cluster of fine tentacles extending forward (+x)
  v.ball(39, cy, 15.5, 5.2, 4.8, 3.2, "P");
  for (const side of [-1, 1]) v.ball(40, cy + side * 4.2, 12.2, 1.8, 1.4, 1.8, "E");
  for (let i = 0; i < 9; i++) {
    const dy = (i - 4) * 1.4;
    const dz = ((i % 3) - 1) * 2.2;
    v.seg(39, cy + dy * 0.4, 10 + dz * 0.5, 54, cy + dy, 8 + dz, 0.9, 0.55, "W");
  }
  return finStack(d, v, makePal(d), 1.42);
}

// 17. 小飞象章鱼 / 吸血乌贼模板
function buildDumbo(d) {
  const W = 58, H = 50, L = 24;
  const v = new Vol(W, H, L);
  const cx = 29, cy = 25;
  // Webbed skirt of 8 short arms at bottom z = 1..8
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    v.seg(cx, cy, 6.5, cx + Math.cos(ang) * 16, cy + Math.sin(ang) * 15, 1.8, 3.4, 1.4, d.vampire ? "B" : "M");
  }
  // Adorable domed bell head z = 6..23
  for (let z = 6; z < L; z++) {
    const zn = (z - 6) / (L - 7);
    const r = 12.5 * Math.sqrt(Math.max(0, 1 - Math.pow(zn, 1.7)));
    v.ball(cx, cy, z, r, r * 0.95, 1.3, zn > 0.65 ? "B" : "M");
  }
  // Iconic big flapping elephant-ear fins on both sides of upper head!
  for (const side of [-1, 1]) {
    v.seg(cx, cy + side * 9, 16.5, cx - 2, cy + side * 21.5, 18.5, 3.2, 2.2, "L");
    // Big cute eyes
    v.ball(cx + 8.5, cy + side * 5.2, 11.5, 2.2, 2.0, 2.2, d.vampire ? "P" : "E");
    v.set(cx + 10, cy + side * 5.6, 12.5, "e");
  }
  return finStack(d, v, makePal(d), 1.24);
}

// 18. 水滴鱼模板
function buildBlobfish(d) {
  const W = 60, H = 34, L = 20;
  const v = new Vol(W, H, L);
  const cy = 17, zc = 9.5;
  // Plump gelatinous teardrop body
  v.ball(36, cy, zc, 18, 12.5, 8.2, "M");
  v.ball(36, cy, zc + 2.5, 15, 10.5, 5.8, "B");
  v.seg(20, cy, zc - 1, 5, cy, zc - 1, 4.5, 2.2, "H");
  // Iconic droopy bulbous nose + downturned sad mouth!
  v.ball(53, cy, zc + 1.0, 4.2, 4.6, 3.8, "M");
  for (let dy = -6; dy <= 6; dy++) {
    v.set(52, cy + dy, zc - 3.2 - Math.abs(dy) * 0.25, "P");
  }
  for (const side of [-1, 1]) v.ball(49, cy + side * 5.8, zc + 3.2, 1.4, 1.4, 1.4, "E");
  return finStack(d, v, makePal(d), 1.18);
}

// 19. 大王具足虫模板（7节拱形装甲背板 + 多对步足 + 复眼）
function buildIsopod(d) {
  const W = 78, H = 48, L = 18;
  const v = new Vol(W, H, L);
  const cy = 24;
  // 7 overlapping armored dorsal plates
  for (let s = 0; s < 7; s++) {
    const sx = 22 + s * 6.5;
    const ry = 13.5 * (0.78 + 0.22 * Math.sin((s / 6) * Math.PI));
    const rz = 6.8 * (0.82 + 0.18 * Math.sin((s / 6) * Math.PI));
    for (let z = 2; z <= 15; z++) {
      const dz = (z - 5.5) / rz;
      if (dz < 0 || dz > 1) continue;
      const ys = ry * Math.sqrt(Math.max(0, 1 - dz * dz));
      for (let y = Math.floor(cy - ys); y <= Math.ceil(cy + ys); y++) {
        for (let x = Math.floor(sx - 3); x <= Math.ceil(sx + 2.5); x++) {
          v.set(x, y, z, x <= sx - 2 ? "P" : (dz > 0.65 ? "B" : "M"));
        }
      }
    }
    for (const side of [-1, 1]) v.seg(sx, cy + side * (ry - 2), 3.5, sx + 1, cy + side * (ry + 5), 1.0, 1.2, 0.7, "H");
  }
  // Wide rounded tail shield (left) & head + black compound eyes + antennae (right)
  v.ball(14, cy, 6.5, 8.5, 11.5, 4.5, "L");
  v.ball(66, cy, 6.8, 5.5, 9.5, 4.8, "B");
  for (const side of [-1, 1]) {
    v.ball(69, cy + side * 6.5, 8.5, 2.0, 1.8, 1.8, "E");
    v.seg(70, cy + side * 3, 6.5, 77, cy + side * 11, 5.0, 0.9, 0.5, "P");
  }
  return finStack(d, v, makePal(d), 0.68);
}

// 20. 带状/鳗形/海蛇模板（花园鳗/绿海鳝/五彩鳗/皇带鱼/宽咽鱼/蓝环海蛇）
function buildRibbon(d) {
  const sh = d.shape;
  const W = 90, H = 30, L = sh === "oarfish" ? 22 : 18;
  const v = new Vol(W, H, L);
  const cy = 15, zc = 8.5;

  for (let x = 4; x <= 78; x++) {
    const t = (x - 4) / 74;
    const yOff = Math.sin(t * Math.PI * 2.5) * 5.2;
    const r = sh === "gulper" ? (0.8 + Math.pow(t, 2.2) * 3.8) : (sh === "oarfish" ? 2.4 : 2.8 * (0.45 + 0.55 * Math.pow(t, 0.4)));
    for (let z = Math.floor(zc - r * 1.2); z <= Math.ceil(zc + r * 1.2); z++) {
      for (let y = Math.floor(cy + yOff - r); y <= Math.ceil(cy + yOff + r); y++) {
        if (((y - (cy + yOff)) / r) ** 2 + ((z - zc) / (r * 1.1)) ** 2 <= 1) {
          let ch = z > zc + r * 0.4 ? "B" : (z < zc - r * 0.4 ? "W" : "M");
          if (sh === "seasnake" && Math.floor(x / 3) % 2 === 0) ch = "P";
          if (sh === "garden" && hash(x, y, z) > 0.82) ch = "P";
          v.set(x, y, z, ch);
        }
      }
    }
    if (sh === "oarfish") {
      // Bright crimson full-length dorsal fin!
      for (let h = 1; h <= 4; h++) v.set(x, cy + yOff, zc + r + h, "P");
    }
    if (sh === "moray" && d.id === "wucaiman") {
      for (let h = 1; h <= 3; h++) v.set(x, cy + yOff, zc + r + h, "P"); // bright yellow dorsal
    }
  }
  if (sh === "oarfish") {
    // Dramatic crimson crest crown on head
    for (let k = 0; k < 4; k++) v.seg(74 + k, cy, zc + 3, 68 + k * 2, cy, L - 1.5, 1.0, 0.6, "P");
  } else if (sh === "gulper") {
    // Giant pelican pouch mouth!
    v.ball(80, cy, zc - 1.5, 7.5, 6.2, 6.5, "B");
    v.ball(83, cy, zc - 1.0, 4.5, 4.5, 3.8, "E");
    v.ball(4, cy, zc, 2.0, 2.0, 2.0, "P"); // glowing tail tip
  }
  for (const side of [-1, 1]) v.ball(76, cy + side * 2.5, zc + 1.5, 1.3, 1.2, 1.3, "E");
  return finStack(d, v, makePal(d), 0.78);
}

// 21. 奇特深海小明星（巨型管虫 / 僧帽水母 / 发光栉水母 / 海天使 / 叶羊）
function buildTubeworm(d) {
  const W = 54, H = 54, L = 26;
  const v = new Vol(W, H, L);
  const cx = 27, cy = 27;
  v.ball(cx, cy, 2, 14, 13, 2.5, "P");
  const tubes = [[0, 0, 24], [-8, -5, 20], [8, -4, 21], [-6, 7, 18], [7, 6, 19]];
  for (const [dx, dy, h] of tubes) {
    v.seg(cx + dx * 0.6, cy + dy * 0.6, 2, cx + dx, cy + dy, h - 5, 2.8, 2.5, "W");
    // Vibrant crimson feathery gill plume!
    v.ball(cx + dx, cy + dy, h - 2, 3.4, 3.4, 3.6, "B");
  }
  return finStack(d, v, makePal(d), 1.38);
}

function buildManowar(d) {
  const W = 62, H = 40, L = 26;
  const v = new Vol(W, H, L);
  const cy = 20;
  // Long trailing venomous cobalt-violet tentacles z = 0..14
  for (let i = 0; i < 12; i++) {
    const bx = 14 + i * 3.2;
    for (let z = (i % 3); z <= 14; z++) {
      v.ball(bx + Math.sin(z * 0.4 + i) * 2.5, cy + Math.cos(z * 0.35 + i) * 5.0, z, 1.1, 1.1, 1.0, i % 2 === 0 ? "B" : "P");
    }
  }
  // Floating translucent blue-violet crested sail float z = 14..25
  v.ball(31, cy, 17, 18, 8.5, 4.2, "M");
  for (let x = 16; x <= 46; x++) {
    const u = (x - 16) / 30;
    const sh = Math.round(Math.sin(u * Math.PI) * 6);
    for (let h = 0; h <= sh; h++) v.set(x, cy, 19 + h, h === sh ? "P" : "W");
  }
  return finStack(d, v, makePal(d), 1.38);
}

function buildCombJelly(d) {
  const W = 48, H = 48, L = 24;
  const v = new Vol(W, H, L);
  const cx = 24, cy = 24;
  for (let z = 2; z < L - 2; z++) {
    const zn = (z - 2) / (L - 5);
    const r = 14.5 * Math.sin(zn * Math.PI * 0.92 + 0.08);
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dist = Math.hypot(x - cx, y - cy);
        if (dist <= r && dist >= r - 3.2) {
          const ang = Math.atan2(y - cy, x - cx);
          const rib = Math.abs(Math.sin(ang * 4)) > 0.88;
          v.set(x, y, z, rib ? (z % 2 === 0 ? "P" : "B") : "W");
        }
      }
    }
  }
  return finStack(d, v, makePal(d), 1.32);
}

function buildSeaAngel(d) {
  const W = 54, H = 44, L = 24;
  const v = new Vol(W, H, L);
  const cx = 27, cy = 22;
  // Translucent tapered hovering angel body + glowing orange inner core
  for (let z = 2; z <= 21; z++) {
    const t = (z - 2) / 19;
    const r = 6.5 * Math.sin(Math.pow(t, 0.7) * Math.PI * 0.9 + 0.1);
    v.ball(cx, cy, z, r, r * 0.9, 1.2, (z >= 10 && z <= 16) ? "P" : "W");
  }
  // Cute ear-like horns + flapping angel wings
  for (const side of [-1, 1]) {
    v.seg(cx, cy + side * 4.5, 16, cx, cy + side * 18.5, 18.5, 2.8, 1.4, "M");
    v.seg(cx, cy + side * 2.5, 20, cx, cy + side * 4.5, 23, 1.3, 0.7, "M");
  }
  return finStack(d, v, makePal(d), 1.32);
}

function buildLeafSheep(d) {
  const W = 58, H = 44, L = 18;
  const v = new Vol(W, H, L);
  const cy = 22;
  // White slug body + adorable white face with black bead eyes & rhinophores
  v.ball(30, cy, 4.5, 19, 8.5, 4.0, "W");
  v.ball(48, cy, 6.2, 5.2, 5.6, 4.6, "W");
  for (const side of [-1, 1]) {
    v.ball(51, cy + side * 2.6, 7.2, 1.2, 1.2, 1.2, "E");
    v.seg(47, cy + side * 3.5, 9.5, 49, cy + side * 6.5, 14.5, 1.2, 0.7, "W"); // cute ear antennae
  }
  // Back covered in bright green pink-tipped solar leaves!
  for (let i = 0; i < 16; i++) {
    const x = 14 + (i % 6) * 5.2;
    const side = i % 2 === 0 ? 1 : -1;
    const spread = 5 + ((i >> 1) % 3) * 4.2;
    v.seg(x, cy + side * 2, 6.5, x - 3, cy + side * spread, 14.5, 2.2, 1.4, i % 3 === 0 ? "B" : "M");
    v.ball(x - 3, cy + side * spread, 15.2, 1.4, 1.4, 1.2, "P"); // pink leaf tips!
  }
  return finStack(d, v, makePal(d), 0.78);
}

function buildExtraSpecies(d) {
  switch (d.builder) {
    case "shrimp": case "crab": case "snail": case "bivalve": case "worm": case "squid": case "jelly":
      return buildMarineSpecies(d);
    case "whale": return buildWhale(d);
    case "manatee": return buildManatee(d);
    case "pinniped": return buildPinniped(d);
    case "otter": return buildOtter(d);
    case "turtle": return buildTurtle(d);
    case "frog": return buildFrog(d);
    case "newt": return buildNewtOrIguana(d, false);
    case "iguana": return buildNewtOrIguana(d, true);
    case "reef": return buildReef(d);
    case "lionfish": return buildLionfish(d);
    case "seahorse": return buildSeahorse(d);
    case "boxfish": return buildBoxfish(d);
    case "porcupine": return buildPorcupine(d);
    case "sunfish": return buildSunfish(d);
    case "anglerdeep": return buildAnglerDeep(d);
    case "deepfish": return buildDeepFish(d);
    case "sharkdeep": return buildSharkDeep(d);
    case "nautilus": return buildNautilus(d);
    case "dumbo": return buildDumbo(d);
    case "blobfish": return buildBlobfish(d);
    case "isopod": return buildIsopod(d);
    case "ribbon": return buildRibbon(d);
    case "tubeworm": return buildTubeworm(d);
    case "manowar": return buildManowar(d);
    case "combjelly": return buildCombJelly(d);
    case "seaangel": return buildSeaAngel(d);
    case "leafsheep": return buildLeafSheep(d);
    default: throw new Error("Unknown extra builder: " + d.builder);
  }
}

module.exports = { buildExtraSpecies };
