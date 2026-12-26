// 鱼册 · 全部 97 种中国鱼 Sprite Stacking（像素堆叠）切片生成器
// 严格保留 fish.js 原有 97 种鱼的 id、中文名、水域分类（淡水51 + 河口8 + 近海38）。
// 每种鱼 15–30 层水平像素切片，按真实解剖 3D 截面与特征斑纹逐种构建。
// 输出：/workspace/yu-ce/stack-data.js（紧凑 RLE 存储，加载时自动还原为标准 slices 数组）
"use strict";
const fs = require("fs");
const path = require("path");
const Stack = require("../sprite-stack.js");

// ---------- 工具 ----------
function hash(x, y, z, seed) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + seed * 982451653) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return ((h >>> 0) % 10000) / 10000;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function lerpPts(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      return y0 + (y1 - y0) * ((x - x0) / (x1 - x0 || 1));
    }
  }
  return pts[pts.length - 1][1];
}
function smoothPts(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      const t = (x - x0) / (x1 - x0 || 1);
      const u = (1 - Math.cos(Math.PI * t)) / 2;
      return y0 + (y1 - y0) * u;
    }
  }
  return pts[pts.length - 1][1];
}
function hex2rgb(h) {
  h = h.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function rgb2hex(r, g, b) {
  const f = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
  return "#" + f(r) + f(g) + f(b);
}
function mixHex(a, b, t) {
  const A = hex2rgb(a), B = hex2rgb(b);
  return rgb2hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
function shadeHex(h, k) {
  const [r, g, b] = hex2rgb(h);
  return rgb2hex(r * k, g * k, b * k);
}

class Vol {
  constructor(W, H, L) {
    this.W = W; this.H = H; this.L = L;
    this.v = new Array(W * H * L).fill(null);
    this.part = new Uint8Array(W * H * L); // 1 body, 2 fin
  }
  idx(x, y, z) { return (z * this.H + y) * this.W + x; }
  inside(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.W && y < this.H && z < this.L; }
  set(x, y, z, c, part) {
    x = Math.round(x); y = Math.round(y); z = Math.round(z);
    if (!this.inside(x, y, z)) return;
    const i = this.idx(x, y, z);
    this.v[i] = c; this.part[i] = part || 1;
  }
  get(x, y, z) { return this.inside(x, y, z) ? this.v[this.idx(x, y, z)] : null; }
  isBody(x, y, z) { return this.inside(x, y, z) && this.part[this.idx(x, y, z)] === 1; }
  paint(x, y, z, c) {
    x = Math.round(x); y = Math.round(y); z = Math.round(z);
    if (!this.inside(x, y, z)) return;
    const i = this.idx(x, y, z);
    if (this.v[i]) this.v[i] = c;
  }
  lateralSurface(x, y, z) {
    return this.get(x, y, z) && (!this.get(x, y + 1, z) || !this.get(x, y - 1, z));
  }
  topOf(x, y) {
    for (let z = this.L - 1; z >= 0; z--) if (this.get(x, y, z)) return z;
    return -1;
  }
}

function toStack(vol, meta, palette) {
  const slices = [];
  for (let z = 0; z < vol.L; z++) {
    const rows = [];
    for (let y = 0; y < vol.H; y++) {
      let row = "";
      for (let x = 0; x < vol.W; x++) row += vol.v[vol.idx(x, y, z)] || ".";
      rows.push(row);
    }
    slices.push(rows);
  }
  const st = {
    format: "yuce-sprite-stack",
    id: meta.id,
    name: meta.name,
    category: meta.category,
    layers: vol.L,
    width: vol.W,
    height: vol.H,
    palette,
    slices,
  };
  if (meta.layerStep != null) st.layerStep = meta.layerStep;
  return st;
}

// 紧凑 RLE 编码行：连续 >= 3 个相同字符写成 "<n><ch>"（数字仅在计数中出现，调色板键全用字母和 "."）
function encodeRow(row) {
  let out = "", i = 0, n = row.length;
  while (i < n) {
    let j = i + 1;
    while (j < n && row[j] === row[i]) j++;
    const len = j - i;
    if (len >= 3) out += len + row[i];
    else out += row.slice(i, j);
    i = j;
  }
  return out;
}

function buildLateralVol(cfg) {
  const { W, H, L, bodyX0, bodyX1, top, bottom, halfWidth, sectionPow = 2.4 } = cfg;
  const vol = new Vol(W, H, L);
  const cy = (H - 1) / 2;
  const prof = [];
  for (let x = bodyX0; x <= bodyX1; x++) {
    const zt = smoothPts(top, x);
    const zb = smoothPts(bottom, x);
    const hw = smoothPts(halfWidth, x);
    prof[x] = { zt, zb, hw };
    const mid = (zt + zb) / 2;
    const hz = Math.max(0.5, (zt - zb) / 2);
    for (let z = Math.floor(zb); z <= Math.ceil(zt); z++) {
      if (z < 0 || z >= L) continue;
      const nz = (z - mid) / hz;
      if (Math.abs(nz) > 1.02) continue;
      const span = hw * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(nz)), sectionPow)), 1 / sectionPow);
      const y0 = Math.max(0, Math.round(cy - span));
      const y1 = Math.min(H - 1, Math.round(cy + span));
      for (let y = y0; y <= y1; y++) vol.set(x, y, z, "m", 1);
    }
  }
  return { vol, cy, prof };
}

function paintSide(vol, x, z, c, onlySurface) {
  for (let y = 0; y < vol.H; y++) {
    if (!vol.get(x, y, z)) continue;
    if (onlySurface !== false && !vol.lateralSurface(x, y, z)) continue;
    vol.paint(x, y, z, c);
  }
}

// =====================================================================
// 读取 fish.js 原有 97 种鱼元数据
// =====================================================================
function loadOriginalSpecies() {
  const code = fs.readFileSync(path.join(__dirname, "../fish.js"), "utf8");
  const win = {};
  new Function("window", code)(win);
  return win.YUCE_SPECIES;
}

// 复用已确认的 3 条样例（鲫鱼、石斑鱼、比目鱼）
const confirmedSamples = require("../stack-samples.js");
const confirmedById = Object.fromEntries(confirmedSamples.map((s) => [s.id, s]));

// =====================================================================
// 1. 伏底扁平鱼构建器（牙鲆、高眼鲽、多宝鱼、半滑舌鳎；比目鱼直接用已确认样例）
//    严格保持不等高透镜截面：盲侧白色底面、裙边与尾鳍仅 z=2..3、
//    躯干 z=4..top 逐层向脊背中央收拢、同侧双眼微凸并连于头部。
// =====================================================================
function buildFlatfish(sp, opt) {
  const { W, H, L, layerStep, outer, core, tongue, eyes, mound, pal, blotches, ocelli, bumps, seed } = opt;
  const vol = new Vol(W, H, L);
  const cyy = (H - 1) / 2;
  const xMin = outer[0][0], xMax = outer[outer.length - 1][0];
  const coreX0 = core[0][0];
  const outerHalf = (x) => (x < xMin || x > xMax ? 0 : smoothPts(outer, x));
  const coreHalf = (x) => (x < coreX0 || x > xMax ? 0 : smoothPts(core, x));
  const mid = (x) => cyy + (x > xMax - 15 ? (x - (xMax - 15)) * (opt.snoutSkew || 0.08) : 0);
  const inOuter = (x, y) => { const hw = outerHalf(x); return hw > 0 && Math.abs(y - mid(x)) <= hw; };
  const inCore = (x, y) => { if (x < coreX0) return false; const hw = coreHalf(x); return hw > 0 && Math.abs(y - mid(x)) <= hw; };
  const tailCut = opt.tailCut || (coreX0 - 1);
  const isTailFin = (x, y) => !tongue && x <= tailCut && inOuter(x, y);
  const isFringe = (x, y) => (tongue ? inOuter(x, y) && !inCore(x, y) : x > tailCut && inOuter(x, y) && !inCore(x, y));

  const peakX = opt.peakX || Math.round((coreX0 + xMax) * 0.56);
  function longProfile(x) {
    if (tongue) {
      if (x <= coreX0 + 6) return 0.18 + Math.max(0, x - coreX0) / 6 * 0.25;
      if (x <= peakX) {
        const t = (x - (coreX0 + 6)) / Math.max(1, peakX - coreX0 - 6);
        return 0.43 + 0.57 * Math.sin(t * Math.PI / 2);
      }
      const t = (x - peakX) / Math.max(1, xMax - peakX);
      return 1 - 0.34 * Math.min(1, t);
    }
    if (x <= coreX0) return 0.22;
    if (x < coreX0 + 8) return 0.24 + (x - coreX0) / 8 * 0.22;
    if (x <= peakX) {
      const t = (x - (coreX0 + 8)) / Math.max(1, peakX - coreX0 - 8);
      return 0.50 + 0.50 * Math.sin(t * Math.PI / 2);
    }
    const t = (x - peakX) / Math.max(1, xMax - peakX);
    return 1 - 0.28 * Math.min(1, t);
  }
  function latProfile(x, y) {
    const hw = Math.max(0.8, coreHalf(x));
    const d = Math.min(1, Math.abs(y - mid(x)) / hw);
    return Math.sqrt(Math.max(0, 1 - d * d));
  }
  const maxBodyZ = L - 2;
  function bodyTop(x, y) {
    const h = longProfile(x) * (0.05 + 0.95 * Math.pow(latProfile(x, y), 0.85));
    return Math.round(2 + h * (maxBodyZ - 2));
  }

  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    if (isTailFin(x, y) || isFringe(x, y)) {
      for (const z of [2, 3]) {
        let c = "f";
        const ray = Math.round(x * 0.9 + Math.abs(y - mid(x)) * 0.45);
        if (ray % 3 === 0) c = "n";
        else if (ray % 3 === 1) c = "v";
        vol.set(x, y, z, c, 2);
      }
      continue;
    }
    if (!inCore(x, y)) continue;
    const top = Math.min(maxBodyZ, bodyTop(x, y));
    const edge = latProfile(x, y) < 0.28;
    for (let z = 0; z <= top; z++) {
      let c;
      if (z === 0) {
        if (edge || longProfile(x) < 0.28) continue;
        c = "i";
      } else if (z === 1) c = edge ? "h" : "i";
      else if (z <= 3) c = "h";
      else if (z < top - 1) c = z < 7 ? "o" : "s";
      else c = "s";
      vol.set(x, y, z, c, 1);
    }
  }

  // 有眼侧斑驳
  for (let x = coreX0; x < W; x++) for (let y = 0; y < H; y++) {
    if (!inCore(x, y)) continue;
    const z = vol.topOf(x, y);
    if (z < 4 || !vol.isBody(x, y, z)) continue;
    const n = hash(Math.floor(x / 2), Math.floor(y / 2), 0, seed || 31);
    if (n > 0.74) vol.paint(x, y, z, "m");
    else if (n < 0.20) vol.paint(x, y, z, "d");
    else if (n < 0.34) vol.paint(x, y, z, "o");
  }
  for (const [bx, by, br] of (blotches || [])) {
    for (let x = Math.floor(bx - br - 1); x <= Math.ceil(bx + br + 1); x++) {
      for (let y = Math.floor(by - br - 1); y <= Math.ceil(by + br + 1); y++) {
        if (Math.hypot(x - bx, y - by) > br) continue;
        const z = vol.topOf(x, y);
        if (z >= 4 && vol.isBody(x, y, z)) vol.paint(x, y, z, "q");
      }
    }
  }
  // 牙鲆淡色眼斑环
  for (const [ox, oy, or] of (ocelli || [])) {
    for (let x = Math.floor(ox - or - 1); x <= Math.ceil(ox + or + 1); x++) {
      for (let y = Math.floor(oy - or - 1); y <= Math.ceil(oy + or + 1); y++) {
        const rr = Math.hypot(x - ox, y - oy);
        if (rr > or + 0.4) continue;
        const z = vol.topOf(x, y);
        if (z < 4 || !vol.isBody(x, y, z)) continue;
        if (rr > or - 0.9) vol.paint(x, y, z, "r");
        else if (rr < or * 0.45) vol.paint(x, y, z, "q");
      }
    }
  }
  // 多宝鱼骨质白边突起
  for (const [bx, by] of (bumps || [])) {
    const z = vol.topOf(bx, by);
    if (z >= 5 && vol.isBody(bx, by, z)) {
      vol.paint(bx, by, z, "r");
      if (z + 1 < L - 1) vol.set(bx, by, z + 1, "r", 1);
      vol.paint(bx + 1, by, vol.topOf(bx + 1, by), "q");
    }
  }
  // 侧线
  for (let x = coreX0 + 4; x <= xMax - 12; x++) {
    let ly = mid(x);
    if (!tongue && x > xMax - 28 && x < xMax - 15) {
      ly -= Math.sin(((x - (xMax - 28)) / 13) * Math.PI) * 3.0;
    }
    const y = Math.round(ly);
    const z = vol.topOf(x, y);
    if (z >= 4 && vol.isBody(x, y, z)) vol.paint(x, y, z, "l");
  }
  // 鳃盖
  for (let dy = -5; dy <= 5; dy++) {
    const y = Math.round(cyy + dy);
    const x = Math.round(xMax - 18 + Math.abs(dy) * 0.35);
    const z = vol.topOf(x, y);
    if (z >= 4 && vol.isBody(x, y, z)) vol.paint(x, y, z, "u");
  }
  // 头部眼区承托（确保双眼与鱼身相连）
  if (mound) {
    const [mx0, mx1, mcx, mcy, mrx, mry] = mound;
    for (let x = mx0; x <= mx1; x++) for (let y = 0; y < H; y++) {
      if (!inCore(x, y)) continue;
      const d = Math.hypot((x - mcx) / mrx, (y - mcy) / mry);
      if (d > 1) continue;
      const want = Math.round((L - 2.2) + 0.8 * (1 - d));
      const top = vol.topOf(x, y);
      for (let z = top + 1; z <= want && z < L; z++) vol.set(x, y, z, "s", 1);
    }
  }
  // 同侧双眼微凸
  const eyeR = opt.eyeR || 2.8;
  for (const [ex, ey] of eyes) {
    for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) {
      const rr = Math.hypot(dx, dy);
      if (rr > eyeR) continue;
      const x = Math.round(ex + dx), y = Math.round(ey + dy);
      if (!inCore(x, y)) continue;
      const top = vol.topOf(x, y);
      if (top < 0) continue;
      let col = "b";
      if (rr <= eyeR * 0.74) col = "e";
      if (rr <= eyeR * 0.38) col = "p";
      vol.paint(x, y, top, col);
      const bump = rr <= eyeR * 0.55 ? 2 : 1;
      for (let k = 1; k <= bump; k++) if (top + k < L) vol.set(x, y, top + k, col, 1);
    }
  }
  // 斜裂口
  for (let k = 0; k < 4; k++) {
    const x = xMax - 1 - k;
    const y = Math.round(mid(xMax - 1) - 1 + k * 0.6);
    const z = vol.topOf(x, y);
    if (z >= 0) vol.paint(x, y, z, "k");
  }
  return toStack(vol, { id: sp.id, name: sp.name, category: sp.water, layerStep }, pal);
}

// =====================================================================
// 2. 带鱼构建器（极长侧扁银白带状，连续长背鳍，细长鞭尾无叉尾）
// =====================================================================
function buildRibbon(sp) {
  const W = 86, H = 12, L = 18;
  const vol = new Vol(W, H, L);
  const cy = (H - 1) / 2;
  const P = {
    ".": null,
    k: "#1e2428",
    d: "#7d8b94",
    b: "#aab7bf",
    m: "#d4dfe4",
    s: "#eef4f6",
    w: "#ffffff",
    f: "#c2ced4",
    n: "#8c9ba4",
    g: "#8c9ba3",
    e: "#f2de7c",
    p: "#101418",
  };
  const top = [[1, 8.6], [8, 9.2], [18, 10.6], [32, 12.2], [48, 13.4], [64, 13.6], [74, 12.6], [81, 10.8], [84, 9.4]];
  const bot = [[1, 8.0], [8, 7.6], [18, 6.4], [32, 4.8], [48, 3.6], [64, 3.2], [74, 4.0], [80, 5.4], [84, 7.6]];
  const hwPts = [[1, 0.45], [14, 0.85], [32, 1.45], [56, 1.9], [72, 1.85], [80, 1.3], [84, 0.65]];
  const prof = [];
  for (let x = 1; x <= 84; x++) {
    const zt = smoothPts(top, x), zb = smoothPts(bot, x), hw = smoothPts(hwPts, x);
    prof[x] = { zt, zb, hw };
    const mid = (zt + zb) / 2, hz = Math.max(0.4, (zt - zb) / 2);
    for (let z = Math.floor(zb); z <= Math.ceil(zt); z++) {
      if (z < 0 || z >= L) continue;
      const nz = (z - mid) / hz;
      if (Math.abs(nz) > 1.03) continue;
      const span = hw * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(nz)), 3.2)), 1 / 3.2);
      const y0 = Math.max(0, Math.round(cy - span)), y1 = Math.min(H - 1, Math.round(cy + span));
      const t = (z - zb) / Math.max(1, zt - zb);
      const c = t > 0.86 ? "d" : t > 0.7 ? "b" : t > 0.45 ? "m" : t > 0.2 ? "s" : "w";
      for (let y = y0; y <= y1; y++) vol.set(x, y, z, c, 1);
    }
  }
  // 连续长背鳍
  for (let x = 14; x <= 71; x++) {
    const zt = prof[x].zt;
    const fh = x < 24 ? 1.5 + (x - 14) * 0.14 : 2.9;
    const zTop = Math.min(L - 1, Math.round(zt + fh));
    for (let z = Math.floor(zt); z <= zTop; z++) {
      vol.set(x, Math.round(cy), z, (x % 3 === 0 || z === zTop) ? "n" : "f", 2);
    }
  }
  // 胸鳍（尖小斜后）
  for (let dx = 0; dx <= 6; dx++) {
    const x = 67 - dx;
    const z0 = Math.round(5.6 + dx * 0.25);
    const reach = 1.6 + dx * 0.3;
    for (const side of [-1, 1]) {
      const y = clamp(Math.round(cy + side * reach), 0, H - 1);
      vol.set(x, y, z0, dx % 2 === 0 ? "n" : "f", 2);
    }
  }
  // 鳃盖与尖牙大口
  for (let z = 4; z <= 12; z++) paintSide(vol, Math.round(70 + (z - 4) * 0.2), z, "g");
  for (let k = 0; k < 6; k++) paintSide(vol, 84 - k, Math.round(8.4 - k * 0.35), "k");
  // 大眼
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    const c = (dx === 0 && dz === 0) ? "p" : "e";
    paintSide(vol, 77 + dx, 10 + dz, c);
  }
  return toStack(vol, { id: sp.id, name: sp.name, category: sp.water, layerStep: 0.92 }, P);
}

// =====================================================================
// 3. 鳗鳝类构建器（黄鳝、海鳗）：圆筒微曲蛇形
// =====================================================================
function buildEel(sp, isConger) {
  const W = isConger ? 84 : 80, H = isConger ? 20 : 18, L = isConger ? 18 : 16;
  const vol = new Vol(W, H, L);
  const cy = (H - 1) / 2;
  const cb = sp.back || "#5c6664", cm = sp.mid || "#88928e", ca = sp.belly || "#f2f3ec";
  const P = isConger ? {
    ".": null, k: "#1c2222", d: shadeHex(cb, 0.78), b: cb, m: cm,
    s: mixHex(cm, ca, 0.45), w: mixHex(cm, ca, 0.78), a: ca, f: mixHex(cb, cm, 0.5), n: shadeHex(cb, 0.7),
    g: shadeHex(cb, 0.8), e: "#e8dfa8", p: "#0e1214",
  } : {
    ".": null, k: "#241c10", d: "#5c4218", b: "#8a6624", m: "#b88c34",
    s: "#d6ad4e", w: "#e6cb7a", a: "#f2e2a6", q: "#3a280e",
    g: "#6a4e1c", e: "#d8c474", p: "#100c08",
  };
  const x0 = 2, x1 = W - 3;
  const prof = [];
  for (let x = x0; x <= x1; x++) {
    const u = (x - x0) / (x1 - x0); // 0 tail -> 1 head
    // 轻微 S 形摆动，立体感强
    const yOff = Math.sin(u * Math.PI * 2.2) * (isConger ? 2.4 : 2.2) * (1 - u * 0.45);
    const r = u < 0.12 ? 0.7 + (u / 0.12) * 1.9
      : u < 0.85 ? 2.6 + Math.sin(((u - 0.12) / 0.73) * Math.PI) * (isConger ? 1.15 : 0.85)
      : (isConger ? 2.9 * (1 - (u - 0.85) / 0.15 * 0.65) : 2.7 * (1 - (u - 0.85) / 0.15 * 0.48));
    const cz = (isConger ? 7.4 : 6.8) + Math.sin(u * Math.PI * 1.5) * 0.7;
    prof[x] = { yOff, r, cz };
    for (let z = Math.floor(cz - r - 1); z <= Math.ceil(cz + r + 1); z++) {
      if (z < 0 || z >= L) continue;
      for (let y = 0; y < H; y++) {
        const d = Math.hypot((y - (cy + yOff)) / (r * 0.92), (z - cz) / (r * 1.02));
        if (d > 1) continue;
        const t = (z - (cz - r)) / Math.max(1, 2 * r);
        let c = t > 0.82 ? "d" : t > 0.64 ? "b" : t > 0.44 ? "m" : t > 0.25 ? "s" : t > 0.12 ? "w" : "a";
        if (!isConger && t > 0.32 && hash(Math.floor(x / 2), y, z, 77) < 0.26) c = "q";
        vol.set(x, y, z, c, 1);
      }
    }
  }
  if (isConger) {
    // 海鳗连续背-尾-臀鳍褶（黑边）
    for (let x = 1; x <= x1 - 14; x++) {
      const p = prof[Math.max(x0, x)];
      const yc = Math.round(cy + p.yOff);
      const zt = Math.min(L - 1, Math.round(p.cz + p.r + 2.4));
      for (let z = Math.round(p.cz + p.r - 0.5); z <= zt; z++) {
        vol.set(x, yc, z, z === zt ? "n" : "f", 2);
      }
      if (x < x1 - 36) {
        const zb = Math.max(0, Math.round(p.cz - p.r - 1.8));
        for (let z = zb; z <= Math.round(p.cz - p.r + 0.5); z++) {
          vol.set(x, yc, z, z === zb ? "n" : "f", 2);
        }
      }
    }
    // 小胸鳍
    const px = x1 - 13, pp = prof[px];
    for (let dx = 0; dx <= 4; dx++) for (const side of [-1, 1]) {
      const y = clamp(Math.round(cy + pp.yOff + side * (pp.r + 0.8 + dx * 0.4)), 0, H - 1);
      vol.set(px - dx, y, Math.round(pp.cz - 0.5), dx === 4 ? "n" : "f", 2);
    }
  }
  // 鳃裂、口、眼
  const ex = x1 - (isConger ? 6 : 5);
  const ep = prof[ex];
  for (const side of [-1, 1]) {
    const ey = clamp(Math.round(cy + ep.yOff + side * (ep.r * 0.85)), 0, H - 1);
    const ez = Math.round(ep.cz + ep.r * 0.35);
    vol.paint(ex, ey, ez, "p");
    vol.paint(ex + 1, ey, ez, "e");
    vol.paint(ex, ey, ez + 1, "e");
  }
  for (let k = 0; k < (isConger ? 6 : 4); k++) {
    const mx = x1 - k, mp = prof[mx];
    for (const side of [-1, 1]) {
      vol.paint(mx, Math.round(cy + mp.yOff + side * mp.r * 0.7), Math.round(mp.cz - 0.4), "k");
    }
  }
  return toStack(vol, { id: sp.id, name: sp.name, category: sp.water, layerStep: 0.86 }, P);
}

// =====================================================================
// 4. 河豚构建器（圆滚鼓腹、小嘴小鳍、暗背白腹斑点）
// =====================================================================
function buildPuffer(sp) {
  const W = 54, H = 30, L = 24;
  const vol = new Vol(W, H, L);
  const cy = (H - 1) / 2;
  const P = {
    ".": null, k: "#1e2218", d: "#3c4228", b: "#5c623c", m: "#8c8e5c",
    s: "#bfc090", w: "#ece8c8", a: "#faf7e6", q: "#262816",
    f: "#8a8c60", n: "#5a5c3a", e: "#f2e8b8", p: "#10120c",
  };
  const cx = 31, cz = 11.2;
  for (let x = 12; x <= 49; x++) {
    const u = (x - 12) / 37;
    const rx = u < 0.25 ? 2.2 + (u / 0.25) * 6.5 : 10.6 * Math.sin(Math.pow((u - 0.05) / 0.95, 0.82) * Math.PI);
    const rz = u < 0.25 ? 2.0 + (u / 0.25) * 6.2 : 9.8 * Math.sin(Math.pow((u - 0.05) / 0.95, 0.84) * Math.PI);
    const hw = Math.max(1.2, rx * 0.95);
    const hz = Math.max(1.2, rz);
    for (let z = 0; z < L; z++) for (let y = 0; y < H; y++) {
      const d = Math.hypot((y - cy) / hw, (z - cz) / hz);
      if (d > 1) continue;
      const t = (z - (cz - hz)) / (2 * hz);
      let c = t > 0.82 ? "d" : t > 0.68 ? "b" : t > 0.54 ? "m" : t > 0.40 ? "s" : t > 0.22 ? "w" : "a";
      if (t > 0.55 && hash(Math.floor(x / 2), Math.floor(y / 2), Math.floor(z / 2), 90) < 0.24) c = "q";
      // 胸鳍后暗斑
      if (Math.hypot(x - 32, z - 12.5) < 2.6 && Math.abs(y - cy) > hw * 0.65) c = "q";
      vol.set(x, y, z, c, 1);
    }
  }
  // 小截尾
  for (let x = 3; x <= 13; x++) {
    const t = (13 - x) / 10;
    const zh = 2.0 + t * 3.8;
    for (let z = Math.round(cz - zh); z <= Math.round(cz + zh); z++) {
      for (let y = Math.round(cy - 0.5); y <= Math.round(cy + 0.5); y++) {
        vol.set(x, y, z, (z % 2 === 0 || x <= 4) ? "n" : "f", 2);
      }
    }
  }
  // 小背鳍和臀鳍（靠后）
  for (let x = 16; x <= 22; x++) {
    const fh = 3.2 - Math.abs(x - 19) * 0.45;
    for (let z = 16; z <= Math.round(16 + fh); z++) vol.set(x, Math.round(cy), z, x % 2 === 0 ? "n" : "f", 2);
    for (let z = 6; z >= Math.round(6 - fh * 0.8); z--) vol.set(x, Math.round(cy), z, x % 2 === 0 ? "n" : "f", 2);
  }
  // 侧向小圆胸鳍
  for (let dx = 0; dx <= 4; dx++) for (let dz = -2; dz <= 2; dz++) {
    if (Math.hypot(dx - 2, dz) > 2.4) continue;
    for (const side of [-1, 1]) {
      const y = clamp(Math.round(cy + side * (9.5 + dx * 0.55)), 0, H - 1);
      vol.set(36 - dx, y, Math.round(11 + dz), dx === 4 ? "n" : "f", 2);
    }
  }
  // 小喙口 + 眼睛
  for (let y = Math.round(cy - 1); y <= Math.round(cy + 1); y++) {
    vol.set(50, y, 11, "s", 1);
    vol.set(50, y, 10, "k", 1);
  }
  for (const side of [-1, 1]) {
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const x = 44 + dx, z = 14 + dz;
      for (let y = 0; y < H; y++) if (vol.isBody(x, y, z) && (y - cy) * side > 0 && vol.lateralSurface(x, y, z)) {
        vol.paint(x, y, z, (dx === 0 && dz === 0) ? "p" : "e");
      }
    }
  }
  return toStack(vol, { id: sp.id, name: sp.name, category: sp.water, layerStep: 0.95 }, P);
}

// =====================================================================
// 5. 鮟鱇构建器（极宽扁大头巨口 + 细尾 + 宽胸鳍叶 + 头顶钓竿）
// =====================================================================
function buildAngler(sp) {
  const W = 68, H = 44, L = 18;
  const vol = new Vol(W, H, L);
  const cy = (H - 1) / 2;
  const P = {
    ".": null, k: "#1c140e", d: "#3a2a1c", b: "#58422c", m: "#7e6040",
    s: "#a6845c", w: "#d4c09c", a: "#ece0c4", q: "#241810",
    f: "#664e34", n: "#3e2e1e", e: "#d8c882", p: "#0e0a06", t: "#f4f0e4",
  };
  const widthPts = [[8, 1.4], [16, 2.8], [24, 5.2], [32, 10.5], [40, 15.2], [48, 16.4], [55, 14.5], [60, 10.2], [63, 5.5]];
  const topPts = [[8, 6.2], [16, 7.6], [24, 9.5], [34, 12.2], [44, 13.6], [52, 12.8], [58, 10.2], [63, 6.8]];
  for (let x = 8; x <= 63; x++) {
    const hw = smoothPts(widthPts, x);
    const zPeak = smoothPts(topPts, x);
    for (let y = 0; y < H; y++) {
      const dy = Math.abs(y - cy) / Math.max(0.8, hw);
      if (dy > 1) continue;
      const dome = Math.sqrt(Math.max(0, 1 - dy * dy));
      const zb = Math.round(1 + (1 - dome) * 1.4);
      const zt = Math.round(2 + (zPeak - 2) * Math.pow(dome, 0.78));
      for (let z = zb; z <= zt && z < L; z++) {
        let c = z <= 2 ? "a" : z <= 4 ? "w" : z < zt - 1 ? "b" : "m";
        if (z >= zt - 1 && hash(Math.floor(x / 2), Math.floor(y / 2), 0, 91) < 0.30) c = "q";
        else if (z >= zt - 1 && hash(Math.floor(x / 2), Math.floor(y / 2), 1, 91) > 0.74) c = "s";
        vol.set(x, y, z, c, 1);
      }
    }
  }
  // 宽肉质胸鳍叶（从体侧向两侧展开，仅占中底层 z=3..5）
  for (let x = 28; x <= 44; x++) {
    const t = Math.sin(((x - 28) / 16) * Math.PI);
    const baseW = smoothPts(widthPts, x);
    const ext = 5.5 * t;
    for (const side of [-1, 1]) {
      for (let r = 0; r <= ext; r++) {
        const y = clamp(Math.round(cy + side * (baseW + r)), 0, H - 1);
        for (const z of [3, 4]) vol.set(x, y, z, (x % 3 === 0 || r >= ext - 1) ? "n" : "f", 2);
      }
    }
  }
  // 小圆尾鳍
  for (let x = 2; x <= 9; x++) {
    const t = (9 - x) / 7;
    const zh = 1.8 + t * 3.4;
    for (let z = Math.round(5 - zh); z <= Math.round(5 + zh); z++) {
      if (z < 1 || z >= L) continue;
      vol.set(x, Math.round(cy), z, (z % 2 === 0 || x <= 3) ? "n" : "f", 2);
    }
  }
  // 宽大阔口与白牙
  for (let y = Math.round(cy - 9); y <= Math.round(cy + 9); y++) {
    const dx = Math.round(Math.pow(Math.abs(y - cy) / 9, 1.6) * 4);
    const x = 62 - dx;
    vol.set(x, y, 5, "k", 1);
    vol.set(x, y, 6, (Math.abs(y) % 2 === 0) ? "t" : "k", 1);
  }
  // 头顶双眼
  for (const side of [-1, 1]) {
    const ey = Math.round(cy + side * 4.5), ex = 51;
    const z = vol.topOf(ex, ey);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const top = vol.topOf(ex + dx, ey + dy);
      if (top >= 0) vol.paint(ex + dx, ey + dy, top, (dx === 0 && dy === 0) ? "p" : "e");
    }
    if (z + 1 < L) vol.set(ex, ey, z + 1, "p", 1);
  }
  // 头顶钓竿状第一背鳍棘（拟饵）
  for (let k = 0; k <= 6; k++) {
    const x = Math.round(54 + k * 1.1);
    const z = Math.min(L - 1, Math.round(11 + Math.sin((k / 6) * Math.PI * 0.75) * 6));
    vol.set(x, Math.round(cy), z, k >= 5 ? "t" : "n", 2);
  }
  return toStack(vol, { id: sp.id, name: sp.name, category: sp.water, layerStep: 0.65 }, P);
}

// =====================================================================

// =====================================================================
// 5b. 枪鱼 / 旗鱼 / 剑鱼构建器（长剑喙 + 船帆/镰刀背鳍 + 新月深叉尾）
// =====================================================================
function buildBillfish(sp, ov = {}) {
  const isSail = !!ov.sail;
  const isSword = !!ov.sword;
  const W = 88, H = 20, L = isSail ? 30 : 25;
  const vol = new Vol(W, H, L);
  const cy = (H - 1) / 2;
  const back = ov.back || "#183878";
  const mid = ov.mid || "#5e88bc";
  const belly = ov.belly || "#eef4fa";
  const stripe = ov.stripe || "#6cb4f4";
  const P = {
    ".": null, k: "#141a24", d: shadeHex(back, 0.78), b: back,
    m: mixHex(back, mid, 0.52), s: mid, w: mixHex(mid, belly, 0.55), a: belly,
    q: stripe, f: shadeHex(back, 0.92), n: shadeHex(back, 0.65),
    g: shadeHex(mid, 0.72), e: "#f2e6a4", p: "#0c1016", x: "#222a3a",
  };
  const x0 = 15, x1 = 68;
  const zBase = isSail ? 7.5 : 8.5;
  const topPts = [[15, zBase+2.4], [24, zBase+4.4], [38, zBase+6.2], [52, zBase+6.8], [62, zBase+5.4], [68, zBase+2.4]];
  const botPts = [[15, zBase-1.6], [24, zBase-3.4], [38, zBase-5.0], [52, zBase-5.4], [62, zBase-4.0], [68, zBase-0.8]];
  const hwPts  = [[15, 1.1], [26, 2.8], [44, 4.4], [58, 4.2], [65, 2.6], [68, 1.2]];
  const prof = [];
  for (let x = x0; x <= x1; x++) {
    const zt = smoothPts(topPts, x), zb = smoothPts(botPts, x), hw = smoothPts(hwPts, x);
    prof[x] = { zt, zb, hw };
    const mz = (zt + zb) / 2, hz = Math.max(0.5, (zt - zb) / 2);
    for (let z = Math.floor(zb); z <= Math.ceil(zt); z++) {
      if (z < 0 || z >= L) continue;
      const nz = (z - mz) / hz;
      if (Math.abs(nz) > 1.02) continue;
      const span = hw * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(nz)), 2.2)), 1 / 2.2);
      const t = (z - zb) / Math.max(1, zt - zb);
      let c = t > 0.84 ? "d" : t > 0.66 ? "b" : t > 0.48 ? "m" : t > 0.32 ? "s" : t > 0.16 ? "w" : "a";
      if (!isSword && x > 22 && x < 58 && t > 0.32 && t < 0.86 && (x % 5 === 0 || x % 5 === 1)) c = "q";
      for (let y = Math.max(0, Math.round(cy - span)); y <= Math.min(H - 1, Math.round(cy + span)); y++) vol.set(x, y, z, c, 1);
    }
  }
  // 极长尖剑喙（x = 68..86）
  const billZ = Math.round(zBase + 1.4);
  const billEnd = isSword ? 86 : 84;
  for (let x = 67; x <= billEnd; x++) {
    const u = (x - 67) / (billEnd - 67);
    const bw = u < 0.3 ? 1.1 : 0.4;
    for (let y = Math.round(cy - bw); y <= Math.round(cy + bw); y++) {
      vol.set(x, y, billZ, u > 0.5 ? "d" : "b", 1);
      if (u < 0.45) vol.set(x, y, billZ - 1, "s", 1);
    }
  }
  // 背鳍：旗鱼超高船帆 / 枪鱼与剑鱼高耸镰刀背鳍
  if (isSail) {
    for (let x = 26; x <= 60; x++) {
      const u = (x - 26) / 34;
      const topZ = prof[x].zt;
      const fh = 5 + 10.5 * Math.sin(Math.pow(u, 0.72) * Math.PI);
      const zt = Math.min(L - 1, Math.round(topZ + fh));
      for (let z = Math.floor(topZ); z <= zt; z++) {
        let c = "f";
        if (x % 3 === 0 || z === zt) c = "n";
        else if (hash(Math.floor(x / 2), Math.floor(z / 2), 0, 101) < 0.20) c = "x";
        vol.set(x, Math.round(cy), z, c, 2);
      }
    }
  } else {
    const peakH = (ov.tallFin || isSword) ? 9.5 : 7.5;
    for (let x = 32; x <= 60; x++) {
      const u = (x - 32) / 28; // 0 rear -> 1 front
      const topZ = prof[x].zt;
      const fh = isSword ? (u > 0.55 ? peakH * Math.sin(((u - 0.55) / 0.45) * Math.PI * 0.85) : 0)
        : (1.5 + peakH * Math.pow(u, 2.2) * (1 - Math.max(0, (u - 0.88) / 0.12) * 0.7));
      if (fh < 0.8) continue;
      const zt = Math.min(L - 1, Math.round(topZ + fh));
      for (let z = Math.floor(topZ); z <= zt; z++) {
        vol.set(x, Math.round(cy), z, (x % 2 === 0 || z === zt) ? "n" : "f", 2);
      }
    }
  }
  // 臀鳍 & 胸鳍
  for (let x = 22; x <= 32; x++) {
    const botZ = prof[x].zb;
    const fh = 3.5 * Math.sin(((x - 22) / 10) * Math.PI);
    for (let z = Math.ceil(botZ); z >= Math.max(0, Math.round(botZ - fh)); z--) vol.set(x, Math.round(cy), z, "n", 2);
  }
  for (let dx = 0; dx < 8; dx++) {
    const x = 57 - dx, p = prof[x]; if (!p) continue;
    const z0 = Math.round(p.zb + 2.5 - dx * 0.15);
    for (const side of [-1, 1]) {
      const y = clamp(Math.round(cy + side * (p.hw + 0.8 + dx * 0.55)), 0, H - 1);
      vol.set(x, y, z0, dx >= 6 ? "n" : "f", 2);
    }
  }
  // 高新月深叉尾
  for (let x = 2; x <= x0; x++) {
    const t = (x0 - x) / (x0 - 2);
    for (let z = 0; z < L; z++) {
      const up = zBase + 1.2 + 9.5 * t, lo = zBase - 1.0 - 7.5 * t;
      const lh = 1.1 + 0.7 * (1 - t);
      const hit = Math.abs(z - up) <= lh || Math.abs(z - lo) <= lh || (t < 0.24 && z >= lo && z <= up);
      if (!hit) continue;
      vol.set(x, Math.round(cy), z, (x <= 3 || z % 3 === 0) ? "n" : "f", 2);
    }
  }
  // 鳃盖与眼
  for (let z = Math.round(zBase - 3); z <= Math.round(zBase + 4); z++) paintSide(vol, 58, z, "g");
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    paintSide(vol, 63 + dx, Math.round(zBase + 2) + dz, (dx === 0 && dz === 0) ? "p" : "e");
  }
  return toStack(vol, { id: sp.id, name: sp.name, category: sp.water, layerStep: 0.92 }, P);
}

// =====================================================================
// 5c. 鳐鱼 / 黄貂鱼构建器（真实不等高菱形宽翼截面 + 细长鞭尾）
// =====================================================================
function buildRay(sp, ov = {}) {
  const W = 84, H = 56, L = 16;
  const vol = new Vol(W, H, L);
  const cy = (H - 1) / 2;
  const back = ov.back || "#6a5c46";
  const mid = ov.mid || "#a4906e";
  const belly = ov.belly || "#f4f0e4";
  const mark = ov.mark || "#3c3222";
  const P = {
    ".": null, k: "#1c1812", i: belly, h: shadeHex(belly, 0.93),
    f: mixHex(mid, belly, 0.25), n: shadeHex(back, 0.8),
    d: shadeHex(back, 0.82), b: back, s: mid, m: mixHex(mid, belly, 0.35),
    q: mark, e: "#e8d688", p: "#100e0a",
  };
  // 体盘 x=32..79, 鞭尾 x=2..33
  const wingPts = [[32, 3.0], [38, 11.5], [46, 20.5], [54, 25.2], [62, 23.0], [70, 15.0], [76, 6.5], [79, 1.8]];
  const corePts = [[32, 2.2], [40, 6.8], [50, 10.6], [60, 10.2], [69, 6.6], [75, 2.8], [78, 1.0]];
  for (let x = 32; x <= 79; x++) {
    const wh = smoothPts(wingPts, x);
    const ch = smoothPts(corePts, x);
    for (let y = 0; y < H; y++) {
      const dy = Math.abs(y - cy);
      if (dy > wh) continue;
      if (dy > ch) {
        // 极薄宽翼仅占 z=2..3
        for (const z of [2, 3]) {
          let c = (dy > wh - 1.4) ? "n" : (z === 3 ? "s" : "f");
          if (ov.spots && z === 3 && hash(Math.floor(x / 3), Math.floor(y / 3), 0, 111) < 0.20) c = "q";
          vol.set(x, y, z, c, 2);
        }
        continue;
      }
      // 中央体盘不等高隆起
      const u = (x - 32) / 47;
      const lon = Math.sin(Math.pow(u, 0.85) * Math.PI);
      const lat = Math.sqrt(Math.max(0, 1 - Math.pow(dy / Math.max(0.8, ch), 2)));
      const top = Math.min(14, Math.round(2 + lon * lat * 12.2));
      for (let z = 0; z <= top; z++) {
        let c = z <= 1 ? "i" : z <= 3 ? "h" : z < top - 1 ? "b" : "s";
        if (z === top && z >= 4) {
          if (ov.spots && hash(Math.floor(x / 3), Math.floor(y / 3), 0, 111) < 0.24) c = "q";
          else if (!ov.spots && hash(Math.floor(x / 2), Math.floor(y / 2), 0, 112) < 0.22) c = "d";
        }
        vol.set(x, y, z, c, 1);
      }
    }
  }
  // 细长鞭尾（x=2..34）
  const tailStart = ov.longWhip ? 2 : 12;
  for (let x = tailStart; x <= 34; x++) {
    const u = (x - tailStart) / (34 - tailStart);
    const r = 0.6 + u * 1.4;
    const zc = 3.0 + u * 1.4;
    for (let z = Math.round(zc - r * 0.6); z <= Math.round(zc + r * 0.8); z++) {
      for (let y = Math.round(cy - r); y <= Math.round(cy + r); y++) {
        vol.set(x, y, z, z > zc ? "d" : "b", 1);
      }
    }
  }
  // 头背微凸双眼（z=13..15，连于中央隆起）
  for (const side of [-1, 1]) {
    const ex = 62, ey = Math.round(cy + side * 3.2);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const top = vol.topOf(ex + dx, ey + dy);
      if (top < 0) continue;
      const col = (dx === 0 && dy === 0) ? "p" : "e";
      vol.paint(ex + dx, ey + dy, top, col);
      const wantZ = (dx === 0 && dy === 0) ? 15 : 14;
      for (let z = top + 1; z <= wantZ; z++) vol.set(ex + dx, ey + dy, z, col, 1);
    }
  }
  return toStack(vol, { id: sp.id, name: sp.name, category: sp.water, layerStep: 0.44 }, P);
}

// =====================================================================
// 5d. 鲯鳅 / 鬼头刀构建器（陡直高额头 + 蓝绿金黄艳色 + 贯通长背鳍）
// =====================================================================
function buildMahi(sp) {
  const W = 74, H = 18, L = 25;
  const vol = new Vol(W, H, L);
  const cy = (H - 1) / 2;
  const P = {
    ".": null, k: "#162022", d: "#1a6a58", b: "#269a68", m: "#8cc638",
    s: "#e8cf32", w: "#f8ea7a", a: "#fcf7c8", x: "#2ca8ec",
    f: "#1e7496", n: "#144868", t: "#f0c82c", u: "#b89018",
    g: "#328868", e: "#f8e882", p: "#0e1214",
  };
  const x0 = 15, x1 = 68;
  const topPts = [[15, 11.2], [24, 13.0], [36, 15.2], [50, 17.6], [62, 19.6], [66, 19.2], [68, 12.0]];
  const botPts = [[15, 7.6], [26, 6.2], [40, 4.8], [54, 4.0], [64, 4.6], [68, 7.6]];
  const hwPts  = [[15, 1.0], [28, 2.4], [46, 3.6], [60, 3.8], [66, 2.8], [68, 1.4]];
  const prof = [];
  for (let x = x0; x <= x1; x++) {
    const zt = smoothPts(topPts, x), zb = smoothPts(botPts, x), hw = smoothPts(hwPts, x);
    prof[x] = { zt, zb, hw };
    const mz = (zt + zb) / 2, hz = Math.max(0.5, (zt - zb) / 2);
    for (let z = Math.floor(zb); z <= Math.ceil(zt); z++) {
      if (z < 0 || z >= L) continue;
      const nz = (z - mz) / hz;
      if (Math.abs(nz) > 1.02) continue;
      const span = hw * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(nz)), 3.0)), 1 / 3.0);
      const t = (z - zb) / Math.max(1, zt - zb);
      let c = t > 0.85 ? "d" : t > 0.68 ? "b" : t > 0.50 ? "m" : t > 0.30 ? "s" : t > 0.14 ? "w" : "a";
      if (t > 0.35 && t < 0.86 && hash(Math.floor(x / 2), Math.floor(z / 2), 0, 121) < 0.14) c = "x";
      for (let y = Math.max(0, Math.round(cy - span)); y <= Math.min(H - 1, Math.round(cy + span)); y++) vol.set(x, y, z, c, 1);
    }
  }
  // 贯通长蓝绿背鳍
  for (let x = 20; x <= 64; x++) {
    const topZ = prof[x].zt;
    const zt = Math.min(L - 1, Math.round(topZ + 3.6));
    for (let z = Math.floor(topZ); z <= zt; z++) vol.set(x, Math.round(cy), z, (x % 2 === 0 || z === zt) ? "n" : "f", 2);
  }
  // 长臀鳍 & 深叉金尾
  for (let x = 20; x <= 46; x++) {
    const botZ = prof[x].zb;
    for (let z = Math.ceil(botZ); z >= Math.max(0, Math.round(botZ - 2.4)); z--) vol.set(x, Math.round(cy), z, "u", 2);
  }
  for (let x = 2; x <= x0; x++) {
    const t = (x0 - x) / (x0 - 2);
    for (let z = 0; z < L; z++) {
      const up = 10.6 + 8.6 * t, lo = 8.4 - 7.8 * t;
      const lh = 1.2 + 0.9 * t;
      if (Math.abs(z - up) <= lh || Math.abs(z - lo) <= lh || (t < 0.25 && z >= lo && z <= up)) {
        vol.set(x, Math.round(cy), z, (x <= 3 || z % 3 === 0) ? "u" : "t", 2);
      }
    }
  }
  // 胸鳍、鳃盖、口、眼
  for (let dx = 0; dx < 6; dx++) {
    const x = 57 - dx, p = prof[x]; if (!p) continue;
    for (const side of [-1, 1]) vol.set(x, clamp(Math.round(cy + side * (p.hw + 1 + dx * 0.4)), 0, H - 1), Math.round(p.zb + 3), "f", 2);
  }
  for (let z = 6; z <= 16; z++) paintSide(vol, 58, z, "g");
  for (let k = 0; k < 4; k++) paintSide(vol, 68 - k, 9 - Math.round(k * 0.3), "k");
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) paintSide(vol, 63 + dx, 13 + dz, (dx === 0 && dz === 0) ? "p" : "e");
  return toStack(vol, { id: sp.id, name: sp.name, category: sp.water }, P);
}

// 6. 通用侧立鱼体 3D 构建器（覆盖其余全部侧立/梭形/纺锤/高背/底栖/鲶鮰鱼种）
// =====================================================================
const ARCHETYPES = {
  // [W, H, L, bodyX0, bodyX1, sectionPow, topNorm, botNorm, hwNorm]
  // top/bot are in [0..1] of L, hw in pixels
  carp:       { W:62, H:22, L:24, x0:13, x1:57, pow:2.5, top:[[0,0.56],[0.15,0.68],[0.38,0.82],[0.62,0.80],[0.82,0.66],[1,0.46]], bot:[[0,0.36],[0.18,0.24],[0.45,0.14],[0.72,0.18],[0.90,0.28],[1,0.38]], hw:[[0,1.4],[0.2,3.4],[0.5,4.8],[0.78,4.0],[0.92,2.6],[1,1.3]] },
  tube:       { W:66, H:20, L:20, x0:14, x1:61, pow:2.1, top:[[0,0.58],[0.2,0.70],[0.5,0.78],[0.78,0.72],[0.92,0.60],[1,0.48]], bot:[[0,0.40],[0.2,0.28],[0.5,0.20],[0.78,0.24],[0.92,0.34],[1,0.42]], hw:[[0,1.4],[0.2,3.2],[0.52,4.4],[0.82,3.8],[0.94,2.4],[1,1.2]] },
  silver:     { W:64, H:20, L:24, x0:14, x1:59, pow:2.9, top:[[0,0.56],[0.2,0.68],[0.48,0.78],[0.76,0.74],[0.92,0.60],[1,0.46]], bot:[[0,0.38],[0.2,0.24],[0.5,0.14],[0.78,0.18],[0.92,0.30],[1,0.40]], hw:[[0,1.2],[0.22,2.8],[0.52,3.8],[0.80,3.4],[0.93,2.2],[1,1.1]] },
  bighead:    { W:64, H:24, L:24, x0:13, x1:59, pow:2.5, top:[[0,0.56],[0.2,0.68],[0.5,0.80],[0.78,0.82],[0.93,0.68],[1,0.48]], bot:[[0,0.38],[0.2,0.26],[0.5,0.16],[0.78,0.14],[0.93,0.24],[1,0.38]], hw:[[0,1.3],[0.2,3.0],[0.5,4.4],[0.78,5.6],[0.92,4.2],[1,1.8]] },
  diamond:    { W:60, H:18, L:28, x0:14, x1:55, pow:3.2, top:[[0,0.54],[0.15,0.68],[0.42,0.86],[0.62,0.84],[0.84,0.64],[1,0.44]], bot:[[0,0.38],[0.18,0.22],[0.45,0.10],[0.72,0.16],[0.88,0.28],[1,0.38]], hw:[[0,1.0],[0.25,2.4],[0.52,3.2],[0.80,2.6],[0.93,1.8],[1,0.9]] },
  triDiamond: { W:60, H:18, L:29, x0:14, x1:55, pow:3.3, top:[[0,0.52],[0.16,0.66],[0.46,0.90],[0.64,0.82],[0.84,0.62],[1,0.44]], bot:[[0,0.38],[0.18,0.22],[0.48,0.10],[0.74,0.18],[0.90,0.30],[1,0.38]], hw:[[0,1.0],[0.25,2.3],[0.52,3.0],[0.80,2.5],[0.93,1.7],[1,0.9]] },
  breamHi:    { W:60, H:18, L:26, x0:14, x1:55, pow:3.0, top:[[0,0.55],[0.18,0.68],[0.46,0.84],[0.70,0.78],[0.88,0.60],[1,0.46]], bot:[[0,0.38],[0.2,0.24],[0.50,0.13],[0.76,0.18],[0.90,0.30],[1,0.39]], hw:[[0,1.1],[0.25,2.6],[0.52,3.4],[0.80,2.8],[0.93,1.9],[1,1.0]] },
  pike:       { W:74, H:20, L:18, x0:13, x1:69, pow:2.1, top:[[0,0.56],[0.2,0.68],[0.5,0.74],[0.78,0.72],[0.90,0.60],[1,0.48]], bot:[[0,0.40],[0.2,0.30],[0.5,0.24],[0.78,0.26],[0.90,0.34],[1,0.42]], hw:[[0,1.2],[0.22,2.8],[0.52,3.8],[0.80,3.6],[0.93,2.5],[1,1.2]] },
  slim:       { W:68, H:16, L:17, x0:13, x1:63, pow:2.6, top:[[0,0.56],[0.22,0.68],[0.52,0.74],[0.80,0.68],[0.93,0.58],[1,0.48]], bot:[[0,0.40],[0.22,0.30],[0.52,0.22],[0.80,0.26],[0.93,0.35],[1,0.42]], hw:[[0,0.9],[0.25,2.0],[0.52,2.8],[0.80,2.4],[0.94,1.6],[1,0.8]] },
  knife:      { W:74, H:14, L:18, x0:4,  x1:69, pow:3.4, top:[[0,0.52],[0.15,0.58],[0.40,0.68],[0.70,0.74],[0.88,0.68],[1,0.50]], bot:[[0,0.44],[0.15,0.38],[0.40,0.26],[0.70,0.18],[0.88,0.24],[1,0.42]], hw:[[0,0.5],[0.2,1.1],[0.5,1.8],[0.78,2.1],[0.92,1.6],[1,0.8]] },
  snake:      { W:70, H:22, L:18, x0:11, x1:65, pow:2.0, top:[[0,0.56],[0.2,0.70],[0.52,0.76],[0.80,0.72],[0.93,0.62],[1,0.50]], bot:[[0,0.40],[0.2,0.26],[0.52,0.20],[0.80,0.24],[0.93,0.34],[1,0.42]], hw:[[0,1.4],[0.2,3.4],[0.52,4.4],[0.82,4.6],[0.94,3.4],[1,1.6]] },
  catfish:    { W:70, H:24, L:18, x0:10, x1:65, pow:2.0, top:[[0,0.54],[0.22,0.64],[0.55,0.76],[0.80,0.76],[0.93,0.64],[1,0.48]], bot:[[0,0.40],[0.22,0.30],[0.55,0.20],[0.80,0.20],[0.93,0.28],[1,0.40]], hw:[[0,1.1],[0.22,2.6],[0.52,4.4],[0.78,5.8],[0.92,5.0],[1,2.4]] },
  bagrid:     { W:66, H:22, L:20, x0:14, x1:61, pow:2.1, top:[[0,0.54],[0.2,0.66],[0.52,0.78],[0.78,0.74],[0.92,0.60],[1,0.44]], bot:[[0,0.40],[0.2,0.28],[0.52,0.20],[0.78,0.22],[0.92,0.30],[1,0.38]], hw:[[0,1.2],[0.22,2.8],[0.52,4.2],[0.80,4.8],[0.93,3.6],[1,1.6]] },
  perch:      { W:62, H:24, L:26, x0:13, x1:57, pow:2.4, top:[[0,0.56],[0.18,0.68],[0.45,0.84],[0.68,0.82],[0.84,0.68],[0.93,0.58],[1,0.44]], bot:[[0,0.38],[0.2,0.26],[0.5,0.16],[0.78,0.20],[0.92,0.30],[1,0.38]], hw:[[0,1.4],[0.22,3.4],[0.52,4.8],[0.80,4.4],[0.93,3.0],[1,1.4]] },
  bass:       { W:66, H:22, L:22, x0:14, x1:61, pow:2.3, top:[[0,0.56],[0.2,0.68],[0.48,0.78],[0.74,0.76],[0.90,0.62],[1,0.46]], bot:[[0,0.38],[0.2,0.26],[0.5,0.18],[0.76,0.22],[0.90,0.32],[1,0.40]], hw:[[0,1.3],[0.22,3.2],[0.52,4.4],[0.80,4.0],[0.93,2.8],[1,1.3]] },
  sunfish:    { W:56, H:20, L:26, x0:13, x1:51, pow:2.9, top:[[0,0.56],[0.16,0.70],[0.45,0.84],[0.72,0.80],[0.88,0.66],[1,0.46]], bot:[[0,0.38],[0.18,0.22],[0.48,0.12],[0.76,0.18],[0.90,0.30],[1,0.40]], hw:[[0,1.2],[0.24,2.8],[0.52,3.8],[0.80,3.2],[0.93,2.2],[1,1.0]] },
  culter:     { W:68, H:18, L:20, x0:14, x1:63, pow:2.9, top:[[0,0.56],[0.2,0.66],[0.5,0.72],[0.80,0.68],[0.92,0.60],[1,0.56]], bot:[[0,0.38],[0.2,0.26],[0.5,0.18],[0.78,0.22],[0.92,0.34],[1,0.48]], hw:[[0,1.0],[0.24,2.4],[0.52,3.2],[0.80,2.8],[0.93,1.9],[1,1.0]] },
  minnow:     { W:58, H:18, L:19, x0:13, x1:53, pow:2.3, top:[[0,0.56],[0.22,0.68],[0.52,0.78],[0.80,0.72],[0.93,0.60],[1,0.48]], bot:[[0,0.40],[0.22,0.28],[0.52,0.20],[0.80,0.24],[0.93,0.34],[1,0.42]], hw:[[0,1.1],[0.24,2.6],[0.52,3.6],[0.80,3.2],[0.93,2.2],[1,1.1]] },
  goby:       { W:58, H:24, L:20, x0:12, x1:53, pow:2.0, top:[[0,0.54],[0.22,0.66],[0.52,0.76],[0.80,0.76],[0.93,0.64],[1,0.48]], bot:[[0,0.40],[0.22,0.28],[0.52,0.20],[0.80,0.20],[0.93,0.28],[1,0.40]], hw:[[0,1.3],[0.22,3.2],[0.52,4.8],[0.80,5.6],[0.93,4.2],[1,1.8]] },
  loach:      { W:66, H:16, L:16, x0:11, x1:61, pow:1.9, top:[[0,0.56],[0.2,0.68],[0.52,0.74],[0.82,0.70],[0.94,0.60],[1,0.46]], bot:[[0,0.40],[0.2,0.30],[0.52,0.24],[0.82,0.26],[0.94,0.34],[1,0.40]], hw:[[0,1.1],[0.22,2.4],[0.52,3.2],[0.82,3.0],[0.94,2.2],[1,1.1]] },
  bitter:     { W:52, H:16, L:24, x0:13, x1:47, pow:3.1, top:[[0,0.56],[0.18,0.70],[0.48,0.84],[0.74,0.78],[0.90,0.62],[1,0.46]], bot:[[0,0.38],[0.2,0.22],[0.50,0.12],[0.76,0.18],[0.90,0.30],[1,0.40]], hw:[[0,0.9],[0.24,2.2],[0.52,3.0],[0.80,2.4],[0.93,1.7],[1,0.9]] },
  tilapia:    { W:60, H:22, L:26, x0:13, x1:55, pow:2.6, top:[[0,0.56],[0.18,0.70],[0.46,0.84],[0.74,0.80],[0.90,0.66],[1,0.46]], bot:[[0,0.38],[0.2,0.24],[0.50,0.14],[0.76,0.18],[0.90,0.30],[1,0.38]], hw:[[0,1.4],[0.22,3.2],[0.52,4.4],[0.80,3.8],[0.93,2.6],[1,1.3]] },
  trout:      { W:66, H:20, L:20, x0:13, x1:61, pow:2.2, top:[[0,0.56],[0.2,0.68],[0.50,0.78],[0.78,0.74],[0.92,0.60],[1,0.46]], bot:[[0,0.40],[0.2,0.28],[0.50,0.20],[0.78,0.24],[0.92,0.34],[1,0.40]], hw:[[0,1.4],[0.22,3.2],[0.52,4.4],[0.80,3.8],[0.93,2.6],[1,1.3]] },
  mullet:     { W:66, H:20, L:19, x0:13, x1:61, pow:2.1, top:[[0,0.56],[0.22,0.68],[0.52,0.74],[0.80,0.72],[0.93,0.62],[1,0.50]], bot:[[0,0.40],[0.22,0.28],[0.52,0.22],[0.80,0.24],[0.93,0.34],[1,0.44]], hw:[[0,1.3],[0.22,3.0],[0.52,4.2],[0.80,4.2],[0.93,3.2],[1,1.6]] },
  herring:    { W:62, H:16, L:21, x0:14, x1:57, pow:3.1, top:[[0,0.56],[0.2,0.68],[0.50,0.76],[0.78,0.72],[0.92,0.60],[1,0.48]], bot:[[0,0.38],[0.2,0.24],[0.50,0.14],[0.78,0.18],[0.92,0.30],[1,0.40]], hw:[[0,0.9],[0.24,2.2],[0.52,3.0],[0.80,2.6],[0.93,1.8],[1,0.9]] },
  croaker:    { W:66, H:22, L:22, x0:14, x1:61, pow:2.4, top:[[0,0.54],[0.18,0.64],[0.46,0.78],[0.74,0.78],[0.90,0.66],[1,0.48]], bot:[[0,0.40],[0.18,0.30],[0.46,0.18],[0.74,0.18],[0.90,0.28],[1,0.40]], hw:[[0,1.2],[0.22,3.0],[0.52,4.4],[0.80,4.2],[0.93,2.9],[1,1.4]] },
  pomfret:    { W:58, H:16, L:28, x0:15, x1:52, pow:3.4, top:[[0,0.54],[0.15,0.68],[0.42,0.86],[0.68,0.84],[0.88,0.68],[1,0.48]], bot:[[0,0.38],[0.15,0.22],[0.42,0.10],[0.68,0.12],[0.88,0.26],[1,0.40]], hw:[[0,0.9],[0.24,2.2],[0.52,3.0],[0.80,2.6],[0.93,1.8],[1,0.9]] },
  mackerel:   { W:72, H:20, L:20, x0:15, x1:67, pow:2.0, top:[[0,0.54],[0.18,0.66],[0.48,0.76],[0.76,0.74],[0.92,0.60],[1,0.48]], bot:[[0,0.42],[0.18,0.30],[0.48,0.20],[0.76,0.22],[0.92,0.34],[1,0.42]], hw:[[0,1.0],[0.2,2.8],[0.52,4.4],[0.80,3.8],[0.93,2.4],[1,1.0]] },
  scad:       { W:66, H:18, L:20, x0:15, x1:61, pow:2.3, top:[[0,0.54],[0.2,0.68],[0.50,0.78],[0.78,0.72],[0.92,0.60],[1,0.48]], bot:[[0,0.42],[0.2,0.28],[0.50,0.18],[0.78,0.22],[0.92,0.34],[1,0.42]], hw:[[0,1.0],[0.22,2.6],[0.52,3.8],[0.80,3.4],[0.93,2.2],[1,1.0]] },
  seabream:   { W:60, H:22, L:26, x0:14, x1:55, pow:2.8, top:[[0,0.56],[0.18,0.68],[0.46,0.84],[0.72,0.82],[0.88,0.68],[1,0.44]], bot:[[0,0.38],[0.2,0.24],[0.50,0.14],[0.78,0.18],[0.90,0.28],[1,0.36]], hw:[[0,1.2],[0.24,3.0],[0.52,4.2],[0.80,3.6],[0.93,2.6],[1,1.2]] },
  thread:     { W:64, H:20, L:22, x0:15, x1:59, pow:2.6, top:[[0,0.55],[0.2,0.68],[0.50,0.80],[0.76,0.76],[0.90,0.62],[1,0.46]], bot:[[0,0.38],[0.2,0.26],[0.50,0.16],[0.76,0.20],[0.90,0.30],[1,0.38]], hw:[[0,1.1],[0.24,2.8],[0.52,3.8],[0.80,3.4],[0.93,2.4],[1,1.1]] },
  filefish:   { W:58, H:16, L:26, x0:13, x1:53, pow:3.3, top:[[0,0.56],[0.18,0.66],[0.42,0.78],[0.68,0.82],[0.84,0.68],[1,0.46]], bot:[[0,0.40],[0.18,0.28],[0.42,0.16],[0.68,0.12],[0.86,0.26],[1,0.40]], hw:[[0,0.9],[0.24,2.0],[0.52,2.8],[0.80,2.4],[0.93,1.6],[1,0.8]] },
};

function makePalette(sp, ov) {
  const c = sp.colors || {};
  const back = (ov && ov.back) || c.back || "#4d5a5e";
  const mid = (ov && ov.mid) || c.mid || "#9aa6a2";
  const belly = (ov && ov.belly) || c.belly || "#eef0e8";
  const fin = (ov && ov.fin) || c.fin || mixHex(back, mid, 0.5);
  const mark = (ov && ov.mark) || c.mark || shadeHex(back, 0.65);
  const mark2 = (ov && ov.mark2) || c.mark2 || mixHex(mid, belly, 0.65);
  const tailLow = (ov && ov.tailLower) || c.tailLower || fin;
  return {
    ".": null,
    k: "#1d2224",
    d: shadeHex(back, 0.80),
    b: back,
    m: mixHex(back, mid, 0.55),
    s: mid,
    w: mixHex(mid, belly, 0.55),
    a: belly,
    l: mixHex(mid, back, 0.28),
    g: shadeHex(mixHex(back, mid, 0.4), 0.82),
    f: fin,
    n: shadeHex(fin, 0.72),
    t: tailLow,
    u: shadeHex(tailLow, 0.75),
    q: mark,
    r: mark2,
    e: (ov && ov.eyeColor) || "#f0ecd2",
    p: "#101316",
    x: (ov && ov.accent) || "#d64838", // 特征亮点（红斑/蓝点/金线等）
  };
}

function buildLateral(sp, ov = {}) {
  const archKey = ov.arch || (
    sp.form === "tubeDark" ? "tube"
    : sp.form === "slimUp" ? "culter"
    : sp.form === "eelpout" ? "tube"
    : ARCHETYPES[sp.form] ? sp.form : "tube"
  );
  const A = ARCHETYPES[archKey];
  const W = ov.W || A.W, H = ov.H || A.H, L = ov.L || A.L;
  const x0 = ov.x0 != null ? ov.x0 : A.x0;
  const x1 = ov.x1 != null ? ov.x1 : A.x1;
  const spanX = x1 - x0;
  const top = (ov.top || A.top).map(([u, v]) => [x0 + u * spanX, v * (L - 1)]);
  const bottom = (ov.bot || A.bot).map(([u, v]) => [x0 + u * spanX, v * (L - 1)]);
  const halfWidth = (ov.hw || A.hw).map(([u, v]) => [x0 + u * spanX, v * (ov.wScale || 1)]);
  const { vol, cy, prof } = buildLateralVol({ W, H, L, bodyX0: x0, bodyX1: x1, top, bottom, halfWidth, sectionPow: ov.pow || A.pow });
  const P = makePalette(sp, ov);
  const seed = [...sp.id].reduce((s, ch) => s * 31 + ch.charCodeAt(0), 7) & 0xffff;

  // 1) 身体底色（背深→侧中→腹白）
  for (let x = x0; x <= x1; x++) {
    const p = prof[x]; if (!p) continue;
    for (let z = 0; z < L; z++) for (let y = 0; y < H; y++) {
      if (!vol.isBody(x, y, z)) continue;
      const t = (z - p.zb) / Math.max(1, p.zt - p.zb);
      let c = t > 0.85 ? "d" : t > 0.70 ? "b" : t > 0.54 ? "m" : t > 0.36 ? "s" : t > 0.18 ? "w" : "a";
      if (!vol.get(x, y, z + 1) && t > 0.78) c = "d";
      vol.v[vol.idx(x, y, z)] = c;
    }
  }

  // 2) 表面花纹
  const pat = ov.pat || sp.pattern || "none";
  const headX = Math.round(x0 + spanX * 0.78);
  for (let x = x0 + 2; x <= x1 - 2; x++) {
    const p = prof[x]; if (!p) continue;
    const u = (x - x0) / spanX;
    for (let z = Math.ceil(p.zb); z <= Math.floor(p.zt); z++) {
      const t = (z - p.zb) / Math.max(1, p.zt - p.zb);
      for (let y = 0; y < H; y++) {
        if (!vol.isBody(x, y, z) || !vol.lateralSurface(x, y, z)) continue;
        if (pat === "scales" || pat === "bigscales") {
          if (x > headX) continue;
          const step = pat === "bigscales" ? 4 : 3;
          if ((x + (z % 2) * 2) % step === 0 && t > 0.18 && t < 0.88) {
            const cur = vol.get(x, y, z);
            vol.paint(x, y, z, cur === "w" || cur === "a" ? "s" : "l");
          }
        } else if (pat === "bars") {
          if (x > headX + 2 || t < 0.22) continue;
          const period = ov.barPeriod || 6;
          const phase = (x + (ov.obliqueBars ? Math.round(z * 0.7) : 0)) % period;
          if (phase < (ov.barWidth || 2)) vol.paint(x, y, z, (ov.altBar && ((Math.floor(x / period)) % 2 === 0)) ? "x" : "q");
        } else if (pat === "mackerel") {
          if (x > headX + 2 || t < 0.56) continue;
          const w = Math.sin(x * 0.65 + Math.sin(z * 0.8) * 1.4);
          if (w > 0.25) vol.paint(x, y, z, "q");
        } else if (pat === "mackspots") {
          if (x > headX || t < 0.36 || t > 0.84) continue;
          if ((x % 5 === 0 || x % 5 === 1) && (z % 3 === 0) && hash(Math.floor(x / 5), Math.floor(z / 3), 0, seed) > 0.32) {
            vol.paint(x, y, z, "q");
          }
        } else if (pat === "band" || pat === "stripe") {
          if (Math.abs(t - 0.54) < (ov.bandW || 0.11)) vol.paint(x, y, z, ov.bandCol || "q");
        } else if (pat === "stripes") {
          if (x > headX + 1) continue;
          if (t > 0.26 && t < 0.84 && (z % 3 === 0)) vol.paint(x, y, z, ov.stripeCol || "q");
        } else if (pat === "goldlines") {
          if (x > headX + 1) continue;
          if ((Math.abs(t - 0.68) < 0.07 || Math.abs(t - 0.50) < 0.07 || Math.abs(t - 0.34) < 0.07)) vol.paint(x, y, z, "x");
        } else if (pat === "rainbow" || pat === "trout") {
          if (Math.abs(t - 0.52) < 0.11 && x < headX + 4) vol.paint(x, y, z, "x");
          if (t > 0.42 && hash(x, z, 0, seed) < 0.18) vol.paint(x, y, z, "q");
        } else if (pat === "spots" || pat === "dots") {
          if (t < (ov.spotMinT || 0.32)) continue;
          const bx = pat === "spots" ? Math.floor(x / 2) : x;
          const bz = pat === "spots" ? Math.floor(z / 2) : z;
          if (hash(bx, bz, 0, seed) < (ov.spotRate || 0.17)) vol.paint(x, y, z, ov.spotCol || "q");
        } else if (pat === "blotch" || pat === "snakeblotch") {
          if (t < 0.22) continue;
          const v = hash(Math.floor(x / 3), Math.floor(z / 2), 0, seed);
          if (v < (pat === "snakeblotch" ? 0.36 : 0.26)) vol.paint(x, y, z, "q");
          else if (pat === "snakeblotch" && v > 0.82 && t > 0.4) vol.paint(x, y, z, "r");
        } else if (pat === "yueli") {
          if (t > 0.25 && hash(Math.floor(x / 3), Math.floor(z / 2), 0, seed) < 0.24) vol.paint(x, y, z, "q");
          if (t > 0.30 && hash(x, z, 1, seed) < 0.08) vol.paint(x, y, z, "r"); // 小白点
        } else if (pat === "pangpi") {
          if (u < 0.58 && Math.abs(t - 0.52) < 0.09) vol.paint(x, y, z, "q");
          if (u >= 0.45 && u < 0.80 && Math.abs(t - 0.55) < 0.18 && (x + z) % 2 === 0) vol.paint(x, y, z, "x");
        } else if (pat === "douyu") {
          if (x <= headX && t > 0.18 && t < 0.88) {
            vol.paint(x, y, z, (Math.floor(x / 3) % 2 === 0) ? "x" : "q");
          }
        } else if (pat === "sheju") {
          if (x <= headX && Math.abs(t - 0.52) < 0.14 && (x % 6 < 3)) vol.paint(x, y, z, "q");
        } else if (pat === "lusita") {
          if (x <= headX && t > 0.24 && t < 0.84 && (x + (z % 2) * 2) % 4 === 0) vol.paint(x, y, z, "x");
        } else if (pat === "zhendiao") {
          if (x <= headX && t > 0.56 && hash(Math.floor(x / 2), z, 0, seed) < 0.14) vol.paint(x, y, z, "x");
        } else if (pat === "juncaoyu") {
          if (Math.abs(t - 0.62) < 0.08 || Math.abs(t - 0.40) < 0.07) vol.paint(x, y, z, "q");
        }
      }
    }
  }

  // 特殊单点/肩斑/尾斑/背鳍基黑边
  if (ov.tailOcellus) {
    const ox = x0 + 4, oz = Math.round(prof[ox].zb + (prof[ox].zt - prof[ox].zb) * (ov.tailOcellus === "high" ? 0.72 : 0.52));
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
      const rr = Math.hypot(dx, dz);
      if (rr <= 1.85) paintSide(vol, ox + dx, oz + dz, "p");
      else if (rr <= 2.95 && ov.tailOcellusRing) paintSide(vol, ox + dx, oz + dz, "r");
    }
  }
  if (ov.shoulderSpot) {
    const sx = headX - 4, sz = Math.round(prof[sx].zb + (prof[sx].zt - prof[sx].zb) * 0.62);
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      if (Math.hypot(dx, dz) <= 1.9) paintSide(vol, sx + dx, sz + dz, "p");
    }
  }
  if (ov.dorsalBaseBlack) {
    for (let x = Math.round(x0 + spanX * 0.2); x <= Math.round(x0 + spanX * 0.72); x++) {
      const p = prof[x]; if (!p) continue;
      paintSide(vol, x, Math.round(p.zt), "k");
    }
  }
  if (ov.redLip) {
    for (let y = Math.round(cy - 1); y <= Math.round(cy + 1); y++) {
      vol.paint(x1, y, Math.round(prof[x1].zb + 1), "x");
    }
  }

  // 侧线 / 腹棱
  if (sp.lateral || ov.scutes) {
    const sc0 = ov.scutes === "rear" ? x0 + 2 : x0 + 4;
    const sc1 = ov.scutes === "rear" ? Math.round(x0 + spanX * 0.45) : headX - 1;
    for (let x = sc0; x <= sc1; x++) {
      const p = prof[x]; if (!p) continue;
      const z = Math.round(p.zb + (p.zt - p.zb) * 0.52);
      if (x % 2 === 0) paintSide(vol, x, z, ov.scutes ? "g" : "l");
    }
  }

  // 鳃盖弧线
  const gillX = Math.round(x0 + spanX * (ov.gillFrac || 0.78));
  const gp = prof[gillX] || prof[x1 - 5];
  if (gp) {
    const gz0 = Math.ceil(gp.zb + 1), gz1 = Math.floor(gp.zt - 1);
    for (let z = gz0; z <= gz1; z++) {
      const t = (z - gz0) / Math.max(1, gz1 - gz0);
      const gx = Math.round(gillX - 1.8 * Math.sin(Math.PI * (0.15 + 0.7 * t)) + 0.8 * t);
      paintSide(vol, gx, z, "g");
    }
    if (ov.earSpot) {
      const ez = Math.round((gz0 + gz1) * 0.56);
      paintSide(vol, gillX - 1, ez, "p"); paintSide(vol, gillX - 2, ez, "p");
      paintSide(vol, gillX - 1, ez + 1, "x");
    }
  }

  // 长吻延伸（雀鳝、海狼、秋刀鱼、颚针鱼等）
  if (ov.longSnout) {
    const snLen = Math.min(10, W - 2 - x1);
    const snZ = Math.round(prof[x1].zb + (prof[x1].zt - prof[x1].zb) * 0.52);
    for (let k = 1; k <= snLen; k++) {
      const x = x1 + k;
      const hw = Math.max(0.4, 1.2 * (1 - k / (snLen + 1)));
      for (let y = Math.round(cy - hw); y <= Math.round(cy + hw); y++) {
        vol.set(x, y, snZ, "b", 1);
        vol.set(x, y, Math.max(0, snZ - 1), k % 2 === 0 ? "k" : "s", 1);
      }
    }
  }
  // 口
  const mZ = Math.round(prof[x1].zb + (prof[x1].zt - prof[x1].zb) * (sp.mouth === "up" ? 0.65 : sp.mouth === "down" ? 0.25 : 0.45));
  const mLen = sp.mouth === "big" ? 5 : 2;
  for (let k = 0; k < mLen; k++) paintSide(vol, x1 - k, clamp(mZ - Math.round(k * 0.3), 0, L - 1), "k");
  for (let y = Math.round(cy - 1); y <= Math.round(cy + 1); y++) vol.paint(x1, y, clamp(mZ, 0, L - 1), "k");

  // 胡须
  const barbels = ov.barbels || (sp.barbels && sp.barbels.length ? sp.barbels.length : 0);
  if (barbels) {
    const bLen = ov.barbelLen || (barbels >= 3 ? 5 : 3);
    for (const side of [-1, 1]) {
      for (let k = 1; k <= bLen; k++) {
        const bx = clamp(x1 + 1 - Math.round(k * 0.35), 0, W - 1);
        const by = clamp(Math.round(cy + side * (1.2 + k * 0.85)), 0, H - 1);
        const bz = clamp(Math.round(mZ - k * 0.55), 0, L - 1);
        vol.set(bx, by, bz, "n", 2);
      }
      if (barbels >= 2) {
        for (let k = 1; k <= Math.max(2, bLen - 1); k++) {
          const bx = clamp(x1 - 1 - Math.round(k * 0.3), 0, W - 1);
          const by = clamp(Math.round(cy + side * (1.6 + k * 0.6)), 0, H - 1);
          const bz = clamp(Math.round(mZ - 1 - k * 0.5), 0, L - 1);
          vol.set(bx, by, bz, "n", 2);
        }
      }
    }
  }

  // 3) 尾鳍
  const tailType = ov.tail || sp.tail || "fork";
  const p0 = prof[x0];
  const tzMid = (p0.zt + p0.zb) / 2;
  const tailLen = Math.max(3, x0 - 1);
  if (tailType !== "none") {
    for (let x = 1; x <= x0; x++) {
      const t = (x0 - x) / Math.max(1, tailLen);
      for (let z = 0; z < L; z++) {
        let hit = false;
        let isLower = z < tzMid;
        if (tailType === "fork" || tailType === "deepfork" || tailType === "lunate") {
          const spread = tailType === "lunate" ? 0.42 * L : tailType === "deepfork" ? 0.38 * L : 0.28 * L;
          const upperExt = ov.upperTailLong ? 1.25 : 1.0;
          const lowerExt = ov.lowerTailLong ? 1.32 : 1.0;
          const upperC = tzMid + 1.2 + spread * t * upperExt;
          const lowerC = tzMid - 1.2 - spread * t * lowerExt;
          const lh = tailType === "lunate" ? (1.1 + 0.8 * (1 - t)) : (1.3 + 1.3 * t);
          const inU = Math.abs(z - upperC) <= lh && (ov.lowerTailLong ? t <= 0.85 : true);
          const inL = Math.abs(z - lowerC) <= lh && (ov.upperTailLong ? t <= 0.82 : true);
          const base = t < (tailType === "fork" ? 0.38 : 0.26) && z >= lowerC - lh && z <= upperC + lh;
          hit = inU || inL || base;
          if (x <= 1 && !ov.lowerTailLong && !ov.upperTailLong && !(Math.abs(z - upperC) < lh - 0.6 || Math.abs(z - lowerC) < lh - 0.6)) hit = false;
        } else if (tailType === "round" || tailType === "fan") {
          const rx = tailLen * (tailType === "fan" ? 1.05 : 0.92);
          const rz = (tailType === "fan" ? 0.44 : 0.27) * L;
          const d = Math.hypot((x0 - x) / rx, (z - tzMid) / rz);
          hit = d <= 1.02;
        } else if (tailType === "square") {
          const zh = (p0.zt - p0.zb) * 0.55 + t * (0.16 * L);
          hit = Math.abs(z - tzMid) <= zh;
        } else if (tailType === "point") {
          const zh = Math.max(0.6, (p0.zt - p0.zb) * 0.52 * (1 - t * 0.85));
          hit = Math.abs(z - tzMid) <= zh;
        }
        if (!hit) continue;
        const hw = 0.5 + 0.2 * (1 - t);
        for (let y = Math.round(cy - hw); y <= Math.round(cy + hw); y++) {
          const useLow = (sp.tailLower || ov.tailLower) && isLower;
          const ray = ((z + Math.round(x / 2)) % 3 === 0) || x <= 2;
          const c = useLow ? (ray ? "u" : "t") : (ray ? "n" : "f");
          vol.set(x, y, z, c, 2);
        }
      }
    }
  }

  // 4) 背鳍（薄片 1–2px）
  const dType = ov.dorsalType || (sp.dorsal && sp.dorsal.type) || "soft";
  if (ov.roosterComb) {
    // 公鸡鱼（Roosterfish）：头背 7 根极长梳状背鳍棘！
    for (let k = 0; k < 7; k++) {
      const sx = Math.round(x0 + spanX * (0.64 - k * 0.055));
      const p = prof[sx]; if (!p) continue;
      const len = 9.5 - k * 0.65;
      for (let step = 0; step <= len; step++) {
        const bx = sx - Math.round(step * 0.55);
        const bz = Math.min(L - 1, Math.round(p.zt + step * 0.85));
        vol.set(bx, Math.round(cy), bz, step > len - 2 ? "k" : "n", 2);
      }
    }
    for (let x = Math.round(x0 + spanX * 0.14); x <= Math.round(x0 + spanX * 0.34); x++) {
      const p = prof[x]; if (!p) continue;
      for (let z = Math.floor(p.zt); z <= Math.min(L - 1, Math.round(p.zt + 2.8)); z++) vol.set(x, Math.round(cy), z, "f", 2);
    }
  } else if (ov.filefishSpine) {
    // 绿鳍马面鲀：头顶高耸硬棘 + 后部绿色软背鳍
    const sx = Math.round(x0 + spanX * 0.68);
    const st = prof[sx].zt;
    for (let k = 0; k <= 7; k++) {
      const z = Math.min(L - 1, Math.round(st + k));
      vol.set(sx - Math.round(k * 0.35), Math.round(cy), z, "k", 2);
      if (k <= 4) vol.set(sx - Math.round(k * 0.35) - 1, Math.round(cy), z, "n", 2);
    }
    for (let x = Math.round(x0 + spanX * 0.14); x <= Math.round(x0 + spanX * 0.48); x++) {
      const topZ = prof[x].zt;
      const fh = 2.6 * Math.sin(((x - (x0 + spanX * 0.14)) / (spanX * 0.34)) * Math.PI);
      for (let z = Math.floor(topZ); z <= Math.min(L - 1, Math.round(topZ + fh)); z++) {
        vol.set(x, Math.round(cy), z, (x % 2 === 0) ? "n" : "f", 2);
      }
    }
  } else if (dType === "double") {
    // 前后分离双背鳍
    const segs = [[0.50, 0.68, 3.6, true], [0.20, 0.40, 3.4, false]];
    for (const [u0, u1, hMax, spiny] of segs) {
      const dx0 = Math.round(x0 + spanX * u0), dx1 = Math.round(x0 + spanX * u1);
      for (let x = dx0; x <= dx1; x++) {
        const p = prof[x]; if (!p) continue;
        const u = (x - dx0) / Math.max(1, dx1 - dx0);
        const fh = hMax * Math.sin(Math.pow(u, 0.75) * Math.PI);
        const zt = Math.min(L - 1, Math.round(p.zt + Math.max(1, fh)));
        for (let z = Math.floor(p.zt) - 1; z <= zt; z++) {
          vol.set(x, Math.round(cy), z, (spiny && x % 2 === 0) || z === zt ? "n" : "f", 2);
        }
      }
    }
  } else {
    let u0 = 0.28, u1 = 0.64, hMax = 3.6;
    if (dType === "long") { u0 = 0.12; u1 = 0.72; hMax = 3.2; }
    else if (dType === "short") { u0 = 0.36; u1 = 0.56; hMax = 3.8; }
    else if (dType === "small") { u0 = 0.36; u1 = 0.52; hMax = 2.8; }
    else if (dType === "rear") { u0 = 0.14; u1 = 0.34; hMax = 3.4; }
    else if (dType === "tall") { u0 = 0.36; u1 = 0.62; hMax = 5.0; }
    else if (dType === "spiny") { u0 = 0.18; u1 = 0.74; hMax = 3.8; }
    if (ov.dorsalRange) { [u0, u1, hMax] = ov.dorsalRange; }
    const dx0 = Math.round(x0 + spanX * u0), dx1 = Math.round(x0 + spanX * u1);
    for (let x = dx0; x <= dx1; x++) {
      const p = prof[x]; if (!p) continue;
      const u = (x - dx0) / Math.max(1, dx1 - dx0);
      const fh = hMax * (0.45 + 0.55 * Math.sin(u * Math.PI));
      const zt = Math.min(L - 1, Math.round(p.zt + fh));
      for (let z = Math.floor(p.zt) - 1; z <= zt; z++) {
        vol.set(x, Math.round(cy), z, (x % 2 === 0 || z === zt) ? "n" : "f", 2);
      }
    }
    if (ov.dorsalFilament) {
      // 斑鰶延长背鳍丝
      const fx = dx0;
      const fz = Math.min(L - 1, Math.round(prof[fx].zt + hMax));
      for (let k = 0; k <= 12; k++) vol.set(fx - k, Math.round(cy), Math.max(0, fz - Math.round(k * 0.22)), "k", 2);
    }
    if (ov.twoLongSpines) {
      // 二长棘鲷两根显著延长的背鳍棘
      for (const off of [0, 4]) {
        const sx = dx1 - 2 - off;
        const sz = prof[sx].zt;
        for (let k = 0; k <= 8; k++) {
          const z = Math.min(L - 1, Math.round(sz + hMax - 1 + k * 0.85));
          vol.set(sx - Math.round(k * 0.5), Math.round(cy), z, "x", 2);
        }
      }
    }
  }
  // 脂鳍（虹鳟、龙头鱼、鮰、黄颡、长吻鮠）
  if (ov.adipose) {
    const ax = Math.round(x0 + spanX * 0.16);
    const p = prof[ax];
    if (p) for (let dx = -2; dx <= 2; dx++) vol.set(ax + dx, Math.round(cy), Math.min(L - 1, Math.round(p.zt + 1.5 - Math.abs(dx) * 0.4)), "f", 2);
  }
  // 小鳍（鲅鱼、马鲛、鲐鱼）
  if (ov.finlets) {
    for (let k = 0; k < 4; k++) {
      const fx = x0 + 2 + k * 3;
      const p = prof[fx]; if (!p) continue;
      vol.set(fx, Math.round(cy), Math.min(L - 1, Math.round(p.zt + 1.3)), "n", 2);
      vol.set(fx, Math.round(cy), Math.max(0, Math.round(p.zb - 1.3)), "n", 2);
    }
  }

  // 5) 臀鳍
  const analLong = ov.analLong || (sp.anal && sp.anal.long);
  const ax0 = Math.round(x0 + spanX * (analLong ? 0.08 : 0.14));
  const ax1 = Math.round(x0 + spanX * (analLong ? 0.54 : 0.32));
  const analH = ov.analH || (analLong ? 2.8 : 2.5);
  const analCol = ov.yellowVentral ? "x" : "f";
  for (let x = ax0; x <= ax1; x++) {
    const p = prof[x]; if (!p) continue;
    const u = (x - ax0) / Math.max(1, ax1 - ax0);
    const fh = analH * (0.4 + 0.6 * Math.sin(u * Math.PI));
    for (let z = Math.ceil(p.zb) + 1; z >= Math.max(0, Math.round(p.zb - fh)); z--) {
      vol.set(x, Math.round(cy), z, (x % 2 === 0) ? (ov.yellowVentral ? "x" : "n") : analCol, 2);
    }
  }

  // 6) 腹鳍（鲳鱼无腹鳍）
  if (!ov.noPelvic) {
    const px0 = Math.round(x0 + spanX * (ov.pelvicU || 0.48));
    const pLen = ov.pelvicLong ? 7 : 4;
    for (let dx = 0; dx < pLen; dx++) {
      const x = px0 - dx;
      const p = prof[x]; if (!p) continue;
      const fh = (ov.pelvicLong ? 3.8 : 2.2) - dx * 0.25;
      for (let z = Math.ceil(p.zb) + 1; z >= Math.max(0, Math.round(p.zb - fh)); z--) {
        for (const dy of [-1.4, 1.4]) vol.set(x, Math.round(cy + dy), z, ov.yellowVentral ? "x" : (dx % 2 === 0 ? "n" : "f"), 2);
      }
    }
  }

  // 7) 胸鳍（支持飞鱼超大翼状胸鳍或常规侧向胸鳍）
  if (ov.flyingWings) {
    for (let dx = 0; dx < 22; dx++) {
      const x = gillX - 1 - dx;
      const p = prof[x]; if (!p) continue;
      const u = dx / 21;
      const z0 = Math.round(p.zb + (p.zt - p.zb) * 0.58);
      const reach = 2 + Math.round(Math.sin(Math.pow(u, 0.55) * Math.PI) * 14);
      for (const side of [-1, 1]) {
        for (let r = 1; r <= reach; r++) {
          const yy = clamp(Math.round(cy + side * (p.hw + r)), 0, H - 1);
          vol.set(x, yy, z0, (r === reach || dx % 3 === 0) ? "n" : "f", 2);
        }
      }
    }
  } else {
  const pecX = gillX - 1;
  const pecLen = ov.pecLen || 6;
  for (let dx = 0; dx < pecLen; dx++) {
    const x = pecX - dx;
    const p = prof[x]; if (!p) continue;
    const zBase = Math.round(p.zb + (p.zt - p.zb) * 0.30);
    const zMin = Math.max(0, Math.round(zBase - 1.5 - dx * 0.15));
    const zMax = Math.min(L - 1, Math.round(zBase + 1.2 - dx * 0.22));
    for (let z = zMin; z <= zMax; z++) {
      for (const side of [-1, 1]) {
        let edgeY = Math.round(cy);
        for (let y = 0; y < H; y++) if (vol.isBody(x, y, z) && (y - cy) * side > (edgeY - cy) * side) edgeY = y;
        const reach = 1 + Math.round((dx / Math.max(1, pecLen - 1)) * 2.2);
        for (let r = 1; r <= reach; r++) {
          const yy = clamp(edgeY + side * r, 0, H - 1);
          vol.set(x, yy, z, (r === reach || dx === pecLen - 1) ? "n" : "f", 2);
        }
      }
    }
  }

  }
  // 8) 眼睛（克制大小，不戴面具）
  const eyeX = Math.round(x0 + spanX * (ov.eyeFrac || 0.89));
  const ep = prof[eyeX] || prof[x1 - 3];
  const eyeT = sp.eyeLow ? 0.42 : (ov.eyeHigh ? 0.72 : 0.62);
  const eyeZ = Math.round(ep.zb + (ep.zt - ep.zb) * eyeT);
  const eyeR = ov.eyeR || 1.55;
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
    const rr = Math.hypot(dx, dz);
    if (rr > eyeR) continue;
    const x = eyeX + dx, z = eyeZ + dz;
    let col = "e";
    if (rr < 0.85) col = "p";
    else if (sp.eyeMark && dz > 0) col = "x"; // 赤眼鳟红眼缘
    paintSide(vol, x, z, col);
  }

  return toStack(vol, { id: sp.id, name: sp.name, category: sp.water, layerStep: ov.layerStep }, P);
}

// =====================================================================
// 逐种定制表（覆盖所有需要精细辨识度的 94 种；jiyu/shiban/bimu 直接保留确认版）
// =====================================================================
const SPECIES_OVERRIDES = {
  // 淡水 51
  liyu:          { arch:"carp", barbels:2, barbelLen:4, dorsalType:"long", pat:"bigscales", tailLower:"#d4502e" },
  caoyu:         { arch:"tube", dorsalType:"short", pat:"bigscales" },
  qingyu:        { arch:"tube", dorsalType:"short", pat:"scales", back:"#1e272b", mid:"#465458", fin:"#263034" },
  lianyu:        { arch:"silver", dorsalType:"short", pat:"none", tail:"deepfork" },
  yongyu:        { arch:"bighead", dorsalType:"short", pat:"blotch", tail:"deepfork", gillFrac:0.68 },
  tuantoufang:   { arch:"diamond", dorsalType:"tall", analLong:true, pat:"scales", tail:"deepfork" },
  sanjiaofang:   { arch:"triDiamond", dorsalType:"tall", analLong:true, pat:"none", tail:"deepfork" },
  bianyu:        { arch:"breamHi", dorsalType:"tall", analLong:true, pat:"scales", tail:"fork" },
  chiyanzun:     { arch:"tube", dorsalType:"short", pat:"scales", accent:"#d83028" },
  ganyu:         { arch:"pike", dorsalType:"short", pat:"none", tail:"deepfork", back:"#526038", mid:"#b0b068" },
  ganyu2:        { arch:"slim", dorsalType:"small", pat:"band", bandCol:"l", bandW:0.09 },
  heiyu:         { arch:"snake", dorsalType:"long", analLong:true, tail:"round", pat:"snakeblotch" },
  yueli:         { arch:"snake", dorsalType:"long", analLong:true, tail:"round", pat:"yueli", tailOcellus:"mid", tailOcellusRing:true, mark2:"#f0e8c8" },
  banli:         { arch:"snake", dorsalType:"long", analLong:true, tail:"round", pat:"blotch", back:"#3b3420", mid:"#96824c", mark:"#1a160e" },
  nianyu:        { arch:"catfish", dorsalType:"small", dorsalRange:[0.58,0.68,2.6], analLong:true, tail:"round", barbels:2, barbelLen:6, pat:"none" },
  nanfangdakou:  { arch:"catfish", dorsalType:"small", dorsalRange:[0.58,0.68,2.6], analLong:true, tail:"round", barbels:2, barbelLen:6, pat:"blotch", wScale:1.08 },
  huzinian:      { arch:"catfish", dorsalType:"long", analLong:true, tail:"round", barbels:3, barbelLen:6, pat:"none", back:"#483b2c", mid:"#7d684a" },
  bandianchawei: { arch:"bagrid", dorsalType:"short", adipose:true, tail:"deepfork", barbels:3, barbelLen:5, pat:"dots", spotRate:0.16 },
  huangsang:     { arch:"bagrid", dorsalType:"short", adipose:true, tail:"deepfork", barbels:3, barbelLen:5, pat:"bars", barPeriod:9, barWidth:3, back:"#9c7814", mid:"#ecc234", mark:"#3a2c08" },
  changwenwei:   { arch:"bagrid", dorsalType:"short", adipose:true, tail:"deepfork", barbels:3, barbelLen:4, pat:"none", back:"#887470", mid:"#d6bab0", belly:"#faf0ea" },
  guiyu:         { arch:"perch", dorsalType:"spiny", tail:"round", pat:"bars", barPeriod:7, barWidth:2, back:"#6b6428", mid:"#c4b658", mark:"#3a3014" },
  jiazhoulou:    { arch:"bass", dorsalType:"double", tail:"fork", pat:"stripe", bandW:0.12, back:"#385230", mid:"#86a460", mark:"#1e2c16" },
  taiyangyu:     { arch:"sunfish", dorsalType:"spiny", tail:"fork", pat:"bars", barPeriod:6, barWidth:2, earSpot:true, accent:"#d85630", back:"#2e6660", mid:"#72b29e", belly:"#f2c868" },
  qiaozui:       { arch:"culter", dorsalType:"short", analLong:true, tail:"deepfork", pat:"none" },
  hongqiyuanbo:  { arch:"culter", dorsalType:"short", analLong:true, tail:"deepfork", pat:"none", tailLower:"#d44838", fin:"#d26850" },
  qingshaohongbo:{ arch:"culter", dorsalType:"short", analLong:true, tail:"deepfork", pat:"none", back:"#5e7878", mid:"#b8ccca", tailLower:"#c65a44" },
  mengguhongbo:  { arch:"culter", dorsalType:"short", analLong:true, tail:"deepfork", pat:"none", back:"#586c58", mid:"#b0c2aa", tailLower:"#d04834" },
  cantiao:       { arch:"slim", dorsalType:"small", analLong:true, tail:"deepfork", pat:"none", W:64, L:16 },
  siban:         { arch:"slim", dorsalType:"small", analLong:true, tail:"fork", pat:"none", W:62, L:18, back:"#7a8a82", mid:"#ccd6ce" },
  makou:         { arch:"minnow", dorsalType:"short", tail:"fork", pat:"bars", barPeriod:5, barWidth:2, altBar:true, accent:"#d85a4a", back:"#4a6e76", mid:"#a8c6c2", fin:"#d46a4e" },
  maisui:        { arch:"minnow", dorsalType:"short", tail:"fork", pat:"stripe", bandW:0.11, back:"#6a6e54", mid:"#b4b692", mark:"#22241a" },
  banghua:       { arch:"goby", dorsalType:"short", tail:"round", pat:"blotch", barbels:1, barbelLen:2, W:56, L:18 },
  sheju:         { arch:"loach", dorsalType:"short", tail:"fork", pat:"sheju", barbels:1, barbelLen:3 },
  huagu:         { arch:"minnow", dorsalType:"short", tail:"fork", pat:"blotch", barbels:1, barbelLen:2, back:"#6e6244", mid:"#c4b484", mark:"#2c2416" },
  chungu:        { arch:"tube", dorsalType:"short", tail:"fork", pat:"stripes", back:"#6a6850", mid:"#bab490", mark:"#3a3624" },
  pangpi:        { arch:"bitter", dorsalType:"soft", tail:"fork", pat:"pangpi", accent:"#d8769c", mark:"#2e7a8a", back:"#687680", mid:"#c4ced6" },
  douyu:         { arch:"bitter", dorsalType:"long", analLong:true, pelvicLong:true, tail:"fan", pat:"douyu", accent:"#d64638", mark:"#2e66a8", fin:"#3a70b0", tailLower:"#d64638" },
  shatangli:     { arch:"goby", dorsalType:"double", tail:"round", pat:"blotch", eyeHigh:true, back:"#4a3c28", mid:"#866e48", mark:"#241c12" },
  tangli:        { arch:"goby", dorsalType:"double", tail:"round", pat:"snakeblotch", eyeHigh:true, back:"#3e3422", mid:"#7a6846", mark:"#1e180e" },
  luofei:        { arch:"tilapia", dorsalType:"spiny", tail:"square", pat:"bars", barPeriod:6, barWidth:2, back:"#465458", mid:"#8c9ea0", mark:"#222a2c" },
  lingyu:        { arch:"carp", dorsalType:"soft", tail:"deepfork", barbels:1, barbelLen:3, shoulderSpot:true, pat:"scales", back:"#526860", mid:"#9cb2a4", fin:"#72887c" },
  lusita:        { arch:"carp", dorsalType:"soft", tail:"deepfork", barbels:1, barbelLen:3, pat:"lusita", accent:"#d4523c", back:"#586446", mid:"#a8b288", fin:"#b85842" },
  yinxu:         { arch:"silver", dorsalType:"short", tail:"deepfork", pat:"none", back:"#72828a", mid:"#cbd6da" },
  xilinxiehe:    { arch:"silver", dorsalType:"short", tail:"fork", pat:"none", yellowVentral:true, accent:"#e4c448", back:"#485258", mid:"#9ca8ac" },
  yuanwenxu:     { arch:"silver", dorsalType:"short", tail:"fork", pat:"band", bandW:0.10, back:"#6a7668", mid:"#b8c4b2", mark:"#424c40" },
  gouyu:         { arch:"pike", dorsalType:"rear", tail:"fork", pat:"spots", spotCol:"r", spotRate:0.20, mark2:"#e8e4a8", back:"#3c5634", mid:"#7c9a60" },
  yaluoyu:       { arch:"tube", dorsalType:"short", tail:"fork", pat:"scales", back:"#647074", mid:"#bac4c6" },
  hongzun:       { arch:"trout", dorsalType:"short", adipose:true, tail:"square", pat:"rainbow", accent:"#e27a8e", back:"#466258", mid:"#a6beb4", mark:"#1c2420" },
  niqiu:         { arch:"loach", dorsalType:"small", tail:"round", barbels:3, barbelLen:3, pat:"dots", spotRate:0.22, back:"#5c5238", mid:"#9e9066", mark:"#2c2618" },

  // 河口 8
  luyu:          { arch:"bass", dorsalType:"double", tail:"square", pat:"dots", spotMinT:0.52, spotRate:0.20, back:"#4c5e68", mid:"#b0c0c4", mark:"#1e262c" },
  ziyu:          { arch:"mullet", dorsalType:"double", tail:"fork", pat:"stripes", back:"#4a5c62", mid:"#a4b4b6", mark:"#5c6e74" },
  suoyu:         { arch:"mullet", dorsalType:"double", tail:"fork", pat:"none", eyeColor:"#e05a44", back:"#526468", mid:"#b4c2c2" },
  fengji:        { arch:"knife", dorsalType:"small", analLong:true, tail:"point", pat:"none", pecLen:9, W:70, L:18, back:"#8c8a62", mid:"#ded8a8", belly:"#faf6dc", fin:"#d4c882" },
  daoji:         { arch:"knife", dorsalType:"small", analLong:true, tail:"point", pat:"none", W:76, L:18, back:"#7a8a92", mid:"#d0dce0", belly:"#f8fbfc" },
  banji:         { arch:"herring", L:23, dorsalType:"short", dorsalFilament:true, shoulderSpot:true, tail:"deepfork", pat:"none", back:"#4e6472", mid:"#b8c8ce" },
  longtouyu:     { arch:"tube", dorsalType:"short", adipose:true, tail:"fork", pat:"none", eyeR:1.15, back:"#b8b4aa", mid:"#e2dfd6", belly:"#f8f6f0", fin:"#cbc8be" },
  huangqidiao:   { arch:"seabream", dorsalType:"spiny", tail:"fork", pat:"none", yellowVentral:true, accent:"#ecc430", tailLower:"#ecc430", back:"#5c6870", mid:"#b4bec2" },

  // 近海 38 (shiban, bimu 已确认; daiyu, haiman, hetun, ankang, 其余4种flatfish 专用构建器)
  dahuangyu:     { arch:"croaker", dorsalType:"double", tail:"round", pat:"scales", redLip:true, accent:"#d8563c", back:"#8a7428", mid:"#e2be46", belly:"#fce474", fin:"#d8a832" },
  xiaohuangyu:   { arch:"croaker", dorsalType:"double", tail:"round", pat:"scales", W:60, L:22, back:"#9a863e", mid:"#e8cc6c", belly:"#faf0a8", fin:"#d4b450" },
  meitongyu:     { arch:"croaker", dorsalType:"double", tail:"point", pat:"none", W:56, L:23, gillFrac:0.70, back:"#a4842c", mid:"#efc64a", belly:"#fce888" },
  jiaoguyu:      { arch:"croaker", dorsalType:"double", tail:"round", pat:"stripes", W:60, L:21, back:"#6a7076", mid:"#b8bec2", mark:"#7c848a" },
  baiguyu:       { arch:"croaker", dorsalType:"double", tail:"round", pat:"none", dorsalBaseBlack:true, back:"#7c868c", mid:"#d2d8da", belly:"#f8faf8" },
  huangguyu:     { arch:"croaker", dorsalType:"double", tail:"round", pat:"bars", obliqueBars:true, barPeriod:5, barWidth:2, back:"#887638", mid:"#d8c066", mark:"#4c3e18" },
  mianyu:        { arch:"croaker", dorsalType:"double", tail:"square", pat:"none", W:70, L:22, back:"#5c666c", mid:"#aeb6ba", belly:"#eef2f0" },
  meiguohongyu:  { arch:"croaker", dorsalType:"double", tail:"square", pat:"none", tailOcellus:"high", back:"#a84c32", mid:"#df885e", belly:"#f8dfd0", fin:"#c86844" },
  changyu:       { arch:"pomfret", dorsalType:"long", analLong:true, noPelvic:true, tail:"deepfork", pat:"none", back:"#788894", mid:"#d0dadf", belly:"#f8fafb" },
  yanweichang:   { arch:"pomfret", W:64, x0:21, x1:58, dorsalType:"long", analLong:true, noPelvic:true, tail:"deepfork", lowerTailLong:true, pat:"none", back:"#6a7c8a", mid:"#c4d2d8", belly:"#f4f8fa" },
  bayu:          { arch:"mackerel", dorsalType:"double", finlets:true, tail:"lunate", pat:"mackspots", back:"#2e4c64", mid:"#96b2c2", mark:"#1c3244" },
  kangshimajiao: { arch:"mackerel", dorsalType:"double", finlets:true, tail:"lunate", pat:"bars", barPeriod:6, barWidth:2, back:"#2c485c", mid:"#8ca8b8", mark:"#1a2e3e" },
  taiyu:         { arch:"mackerel", dorsalType:"double", finlets:true, tail:"deepfork", pat:"mackerel", W:66, L:20, back:"#225a6a", mid:"#9ec2cc", mark:"#123044" },
  lanyuanshen:   { arch:"scad", dorsalType:"double", scutes:"rear", shoulderSpot:true, tail:"deepfork", pat:"none", back:"#325a7c", mid:"#9cb8cc" },
  zhujiayu:      { arch:"scad", dorsalType:"double", scutes:"full", shoulderSpot:true, tail:"deepfork", pat:"none", L:22, back:"#4c685e", mid:"#a8beb4" },
  zhendiao:      { arch:"seabream", dorsalType:"spiny", tail:"fork", pat:"zhendiao", accent:"#4c94e0", back:"#c24c48", mid:"#eb8e82", belly:"#fce4dc", fin:"#d8665e" },
  heidiao:       { arch:"seabream", dorsalType:"spiny", tail:"fork", pat:"bars", barPeriod:7, barWidth:2, back:"#363e44", mid:"#7a8488", mark:"#1c2226" },
  pingdiao:      { arch:"seabream", dorsalType:"spiny", tail:"fork", pat:"stripes", back:"#5e6c64", mid:"#b2beb4", mark:"#3a443e" },
  erchangjidi:   { arch:"seabream", L:30, top:[[0,0.44],[0.18,0.54],[0.46,0.68],[0.72,0.66],[0.88,0.56],[1,0.38]], bot:[[0,0.30],[0.2,0.18],[0.50,0.10],[0.78,0.14],[0.90,0.22],[1,0.30]], dorsalType:"spiny", twoLongSpines:true, tail:"fork", pat:"none", accent:"#e84840", back:"#c85450", mid:"#f0968c", belly:"#fce6e0" },
  hujiaodiao:    { arch:"seabream", dorsalType:"spiny", tail:"square", pat:"dots", spotRate:0.24, back:"#7a7254", mid:"#ccc298", mark:"#282418" },
  shilu:         { arch:"perch", dorsalType:"spiny", tail:"square", pat:"bars", obliqueBars:true, barPeriod:6, barWidth:2, back:"#58665c", mid:"#a8b6a8", mark:"#2a342c" },
  jinxianyu:     { arch:"thread", dorsalType:"long", tail:"fork", upperTailLong:true, pat:"goldlines", accent:"#f4d03c", back:"#cc5660", mid:"#ee969c", belly:"#fce6e8", fin:"#e47880" },
  liuxianyu:     { arch:"tube", dorsalType:"long", tail:"square", pat:"blotch", W:64, L:20, back:"#5a5634", mid:"#9c945c", mark:"#2e2c18" },
  juncaoyu:      { arch:"mackerel", dorsalType:"short", tail:"lunate", pat:"juncaoyu", W:74, L:19, back:"#3a4246", mid:"#869094", mark:"#22282c" },
  leiyu:         { arch:"herring", dorsalType:"short", analLong:true, tail:"deepfork", pat:"none", W:64, L:22, back:"#6c7e88", mid:"#cbd6dc" },
  shadingyu:     { arch:"herring", dorsalType:"short", tail:"deepfork", pat:"dots", spotMinT:0.46, spotRate:0.12, W:60, L:18, back:"#2c5a74", mid:"#b0c8d4", mark:"#142838" },
  tiyu:          { arch:"herring", dorsalType:"short", tail:"fork", pat:"band", bandCol:"w", bandW:0.14, W:58, L:16, back:"#4a6a7c", mid:"#9eb4be", belly:"#f6fafc" },
  lvqimamiantun: { arch:"filefish", L:29, top:[[0,0.44],[0.18,0.54],[0.42,0.64],[0.68,0.68],[0.86,0.54],[1,0.40]], bot:[[0,0.32],[0.18,0.22],[0.42,0.12],[0.68,0.10],[0.88,0.22],[1,0.35]], filefishSpine:true, analLong:true, noPelvic:true, tail:"square", pat:"none", back:"#6e7462", mid:"#b0b49c", belly:"#e6e8d8", fin:"#46b468" },
};

function buildFlatfishById(sp) {
  if (sp.id === "yaping") {
    return buildFlatfish(sp, {
      W: 82, H: 42, L: 16, layerStep: 0.44, seed: 93,
      outer: [[1,2.0],[3,5.8],[6,7.6],[9,7.0],[11,4.8],[13,3.2],[16,2.8],[20,4.0],[26,9.4],[33,13.2],[41,14.8],[49,14.4],[57,12.2],[64,9.2],[69,5.8],[73,2.8],[75,1.0]],
      core:  [[13,2.2],[16,2.0],[20,3.0],[26,7.0],[33,10.4],[41,12.0],[49,11.6],[57,9.6],[64,6.8],[69,3.8],[73,1.6],[75,0.4]],
      eyes: [[59.0, 17.8], [61.6, 21.8]],
      mound: [44, 67, 56, 20.4, 11, 6.2],
      pal: { ".":null, k:"#221b12", i:"#f6f3e8", h:"#e8e2d0", f:"#c6b488", n:"#78643e", v:"#d8c89c", s:"#88744e", o:"#705e3c", d:"#56462a", m:"#aa9468", q:"#362a18", r:"#ebe0b8", l:"#4c3d24", c:"#3e301c", e:"#d8bc62", p:"#100c08", b:"#f2e6ba", u:"#645234" },
      blotches: [[26,18,2.0],[36,24,2.2],[48,16,2.0]],
      ocelli: [[28,25,2.6],[38,16,2.8],[46,25,2.6],[54,19,2.4],[33,21,2.2]],
    });
  }
  if (sp.id === "gaoyandie") {
    return buildFlatfish(sp, {
      W: 80, H: 40, L: 16, layerStep: 0.44, seed: 94,
      outer: [[1,2.0],[3,5.6],[6,7.2],[9,6.6],[11,4.6],[13,3.0],[16,2.8],[20,4.2],[26,9.2],[34,12.6],[42,14.0],[50,13.4],[58,11.2],[64,8.2],[69,4.8],[72,2.2],[74,0.8]],
      core:  [[13,2.0],[16,2.0],[20,3.2],[26,6.8],[34,9.8],[42,11.2],[50,10.6],[58,8.6],[64,6.0],[69,3.2],[72,1.2],[74,0.4]],
      eyes: [[58.2, 14.6], [60.8, 19.6]], // 上眼明显偏高靠近头背缘
      mound: [44, 66, 56, 18.2, 11, 6.8],
      pal: { ".":null, k:"#241e14", i:"#f8f4e6", h:"#eae4d0", f:"#cfa878", n:"#8a5c34", v:"#e0be8e", s:"#a89262", o:"#8c7648", d:"#6a5832", m:"#c4ae7c", q:"#42341c", r:"#ecdab0", l:"#584828", c:"#463820", e:"#e0c45c", p:"#100c08", b:"#f4e8bc", u:"#76623e" },
      blotches: [[24,18,2.2],[32,23,2.4],[40,15,2.4],[46,24,2.2],[52,18,1.8],[36,20,1.8]],
    });
  }
  if (sp.id === "duobaoyu") {
    return buildFlatfish(sp, {
      W: 72, H: 54, L: 16, layerStep: 0.46, seed: 95,
      outer: [[1,2.2],[3,5.8],[6,7.4],[9,6.6],[11,4.8],[13,3.6],[16,4.6],[21,11.2],[28,18.4],[36,22.2],[44,21.8],[52,17.8],[58,12.2],[63,6.6],[66,2.8],[68,0.8]],
      core:  [[13,2.4],[16,3.4],[21,8.6],[28,14.8],[36,18.2],[44,17.8],[52,14.2],[58,9.2],[63,4.6],[66,1.6],[68,0.4]],
      eyes: [[52.2, 23.4], [54.6, 27.6]],
      mound: [38, 60, 49, 25.8, 11, 7.2],
      pal: { ".":null, k:"#201e18", i:"#f4f2ea", h:"#e4e0d2", f:"#b8b098", n:"#686250", v:"#cec8b0", s:"#7c745c", o:"#645e48", d:"#4a4636", m:"#9c9478", q:"#322e22", r:"#f0ead2", l:"#444032", c:"#383428", e:"#d6be6a", p:"#100e0a", b:"#eee4be", u:"#585240" },
      blotches: [[26,20,2.8],[30,33,3.0],[38,16,2.6],[40,36,2.6],[46,24,2.4]],
      bumps: [[24,26],[30,22],[34,30],[38,24],[42,18],[44,32],[48,20],[32,16],[36,36],[28,28]],
    });
  }
  // banhuasheta 半滑舌鳎（狭长舌形，圆吻，连续鳍边收成尖尾，极小双眼）
  return buildFlatfish(sp, {
    W: 86, H: 28, L: 15, layerStep: 0.42, seed: 96, tongue: true, eyeR: 1.9,
    outer: [[2,0.8],[6,2.2],[12,4.2],[20,6.6],[30,8.8],[42,10.2],[54,10.8],[65,10.4],[73,9.0],[78,6.6],[81,3.8],[83,1.4]],
    core:  [[8,0.8],[14,2.4],[22,4.4],[32,6.4],[44,7.6],[56,8.0],[66,7.6],[73,6.4],[78,4.4],[81,2.2],[83,0.6]],
    eyes: [[70.2, 11.4], [72.0, 14.2]],
    mound: [54, 76, 66, 13.0, 11, 4.4],
    pal: { ".":null, k:"#241c12", i:"#f6f2e8", h:"#e8e2d2", f:"#c8b086", n:"#7e6640", v:"#dcc69a", s:"#a48c62", o:"#8a724c", d:"#685434", m:"#bfa87c", q:"#44341e", r:"#e6d4aa", l:"#5a482c", c:"#4a3a22", e:"#d8be68", p:"#100c08", b:"#f0e2b6", u:"#74603e" },
    blotches: [[24,13,1.8],[36,11,2.0],[46,16,2.0],[56,12,1.8],[64,15,1.8]],
  });
}

const { CHINA_NEW, GLOBAL_NEW } = require("./extra-300-defs.js");

function buildExtraFlat(sp) {
  return buildFlatfish(sp, {
    W: sp.W || 80, H: sp.H || 44, L: sp.L || 16, layerStep: sp.layerStep || 0.45,
    seed: [...sp.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 19) & 0xffff,
    outer: [[1,2.0],[3,6.0],[6,7.8],[9,7.0],[11,5.0],[13,3.4],[17,3.6],[23,8.6],[31,13.4],[40,15.4],[49,14.8],[57,12.4],[64,9.0],[69,5.4],[73,2.4],[75,0.8]],
    core:  [[13,2.2],[17,2.4],[23,6.4],[31,10.6],[40,12.4],[49,12.0],[57,9.8],[64,6.8],[69,3.6],[73,1.4],[75,0.4]],
    eyes: [[59.0, Math.round((sp.H || 44) / 2) - 3.0], [61.6, Math.round((sp.H || 44) / 2) + 1.2]],
    mound: [44, 67, 56, Math.round((sp.H || 44) / 2) - 0.6, 11, 6.4],
    pal: {
      ".": null, k: "#201a12", i: "#f6f3e8", h: "#e8e2d2",
      f: mixHex(sp.mid, "#f0e8d0", 0.35), n: shadeHex(sp.back, 0.85), v: mixHex(sp.mid, "#f6eed8", 0.5),
      s: sp.mid, o: shadeHex(sp.mid, 0.82), d: sp.back, m: mixHex(sp.mid, "#e8dec0", 0.32),
      q: sp.mark, r: sp.mark2 || "#ebe0b8", l: shadeHex(sp.back, 0.78), c: shadeHex(sp.back, 0.7),
      e: "#d8bc62", p: "#100c08", b: "#f2e6ba", u: shadeHex(sp.mid, 0.74),
    },
    blotches: [[28,19,2.2],[38,26,2.4],[48,18,2.2]],
    ocelli: [[32,25,2.4],[42,17,2.4],[50,24,2.2],[36,21,2.0]],
  });
}

function buildSpecies(sp) {
  if (confirmedById[sp.id]) return confirmedById[sp.id];
  if (sp.builder === "billfish") return buildBillfish(sp, sp);
  if (sp.builder === "ray") return buildRay(sp, sp);
  if (sp.builder === "mahi") return buildMahi(sp);
  if (sp.builder === "flat") return buildExtraFlat(sp);
  if (sp.builder === "eel") return buildEel(sp, sp.isConger !== false);
  if (sp.id === "daiyu") return buildRibbon(sp);
  if (sp.id === "huangshan") return buildEel(sp, false);
  if (sp.id === "haiman") return buildEel(sp, true);
  if (sp.id === "hetun") return buildPuffer(sp);
  if (sp.id === "ankang") return buildAngler(sp);
  if (sp.form === "flat" || sp.form === "roundflat") return buildFlatfishById(sp);
  const ov = SPECIES_OVERRIDES[sp.id] || sp;
  return buildLateral(sp, ov);
}

// =====================================================================
// 生成全部 300 种（原 97 + 国内新增 103 + 全球 100）并校验
// =====================================================================
const origSpecies = loadOriginalSpecies().map((s) => Object.assign({}, s, { region: "china" }));
const extraSpecies = [...CHINA_NEW, ...GLOBAL_NEW];
const allSpecies = [...origSpecies, ...extraSpecies];
if (origSpecies.length !== 97 || CHINA_NEW.length !== 103 || GLOBAL_NEW.length !== 100 || allSpecies.length !== 300) {
  throw new Error("Bad species counts: " + origSpecies.length + "/" + CHINA_NEW.length + "/" + GLOBAL_NEW.length);
}

const stacks = [];
let minL = 99, maxL = 0;
for (const sp of allSpecies) {
  const st = buildSpecies(sp);
  st.region = sp.region || "china";
  const errs = Stack.validate(st);
  if (errs.length) {
    console.error("INVALID", sp.id, sp.name, errs.slice(0, 5));
    process.exit(1);
  }
  minL = Math.min(minL, st.layers);
  maxL = Math.max(maxL, st.layers);
  stacks.push(st);
}

// 1) 输出精简元数据 species-extra.js 供主站 fish.js 合并为 300 种
const extraMeta = extraSpecies.map((s) => ({
  id: s.id, name: s.name, water: s.water, region: s.region, len: s.len, jin: s.jin, hint: s.hint,
}));
const extraJs = "// 鱼册 · 扩充 203 种鱼元数据（国内新增 103 + 全球 100 = 与原 97 种合计 300 种）\n"
  + "(function(root){root.YUCE_SPECIES_EXTRA=" + JSON.stringify(extraMeta) + ";})(typeof window!=='undefined'?window:globalThis);\n";
fs.writeFileSync(path.join(__dirname, "../species-extra.js"), extraJs);

// 2) 输出全部 300 种紧凑 RLE 切片数据 stack-data.js
const packed = stacks.map((st) => {
  const o = {
    id: st.id,
    name: st.name,
    category: st.category,
    region: st.region,
    layers: st.layers,
    width: st.width,
    height: st.height,
    palette: st.palette,
    rle: st.slices.map((sl) => sl.map(encodeRow)),
  };
  if (st.layerStep != null) o.layerStep = st.layerStep;
  return o;
});

const outPath = path.join(__dirname, "../stack-data.js");
const js = `// 鱼册 · 全部 300 种鱼 Sprite Stacking 切片数据（国内 200 + 全球 100，每种 15–30 层）
// 由 tools/build-all-300.js 生成；加载时将紧凑 RLE 还原为标准 yuce-sprite-stack slices 数组。
(function (root) {
  "use strict";
  function decRow(s) {
    var out = "", n = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c >= 48 && c <= 57) { n = n * 10 + (c - 48); }
      else { out += n ? s[i].repeat(n) : s[i]; n = 0; }
    }
    return out;
  }
  var RAW = ${JSON.stringify(packed)};
  var STACKS = RAW.map(function (o) {
    var st = {
      format: "yuce-sprite-stack",
      id: o.id,
      name: o.name,
      category: o.category,
      region: o.region || "china",
      layers: o.layers,
      width: o.width,
      height: o.height,
      palette: o.palette,
      slices: o.rle.map(function (sl) { return sl.map(decRow); }),
    };
    if (o.layerStep != null) st.layerStep = o.layerStep;
    return st;
  });
  var BY_ID = {};
  STACKS.forEach(function (s) { BY_ID[s.id] = s; });
  root.YUCE_STACKS = STACKS;
  root.YUCE_STACK_BY_ID = BY_ID;
  if (typeof module !== "undefined" && module.exports) module.exports = STACKS;
})(typeof window !== "undefined" ? window : globalThis);
`;

fs.writeFileSync(outPath, js);
console.log(`OK: built ${stacks.length} species (china=200, global=100), layers ${minL}..${maxL}, stack-data.js=${(js.length / 1024).toFixed(1)} KB, species-extra.js=${(extraJs.length / 1024).toFixed(1)} KB`);
