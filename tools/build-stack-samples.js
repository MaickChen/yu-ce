// 鱼册 · Sprite Stacking 样例切片生成器（鲫鱼 jiyu、石斑鱼 shiban、比目鱼 bimu）
// 用结构化建模 + 逐层特征刻画：先在体素空间里按鱼种的真实体型建出体积，
// 再把表面颜色、斑纹、眼睛、鳃盖、鳍条等特征画到表层，最后按水平面切成切片。
// 坐标：x 沿体长（0 = 尾端，增大 = 朝头部）；y 沿体宽（左右）；z 为层（0 = 腹底，向上）。
// 输出：/workspace/yu-ce/stack-samples.js
"use strict";
const fs = require("fs");
const path = require("path");

function hash(x, y, z, seed) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + seed * 982451653) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return ((h >>> 0) % 10000) / 10000;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
function lerpPts(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      const t = (x - x0) / (x1 - x0 || 1);
      return y0 + (y1 - y0) * t;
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

class Vol {
  constructor(W, H, L) {
    this.W = W; this.H = H; this.L = L;
    this.v = new Array(W * H * L).fill(null); // 颜色字符
    this.part = new Uint8Array(W * H * L); // 1 身体 2 鳍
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
  // 只在已有体素上改颜色（画表面花纹）
  paint(x, y, z, c) {
    x = Math.round(x); y = Math.round(y); z = Math.round(z);
    if (!this.inside(x, y, z)) return;
    const i = this.idx(x, y, z);
    if (this.v[i]) this.v[i] = c;
  }
  exposed(x, y, z) {
    if (!this.get(x, y, z)) return false;
    return !this.get(x + 1, y, z) || !this.get(x - 1, y, z) || !this.get(x, y + 1, z) || !this.get(x, y - 1, z) || !this.get(x, y, z + 1) || !this.get(x, y, z - 1);
  }
  lateralSurface(x, y, z) { // 朝左右两侧暴露
    return this.get(x, y, z) && (!this.get(x, y + 1, z) || !this.get(x, y - 1, z));
  }
}

// 把体素转为切片：每层是从上往下看的 height 行 × width 列。
// 行序：y = 0 在图像上方。x 列序保持 x=0 在左（尾在左、头在右）。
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
  return Object.assign({
    format: "yuce-sprite-stack", version: 1,
    layers: vol.L, width: vol.W, height: vol.H,
    palette, slices,
  }, meta);
}

// =====================================================================
// 通用：侧扁鱼（鲫鱼、石斑鱼）
// =====================================================================
function buildLateralFish(cfg) {
  const { W, H, L } = cfg;
  const vol = new Vol(W, H, L);
  const cy = (H - 1) / 2;
  const prof = {}; // x -> { zb, zt, hw }
  for (let x = 0; x < W; x++) {
    if (x < cfg.bodyX0 || x > cfg.bodyX1) continue;
    const zt = lerpPts(cfg.top, x);
    const zb = lerpPts(cfg.bottom, x);
    const hw = lerpPts(cfg.halfWidth, x);
    prof[x] = { zb, zt, hw };
    if (zt - zb < 0.6) continue;
    const zc = (zt + zb) / 2, zh = (zt - zb) / 2;
    for (let z = Math.ceil(zb); z <= Math.floor(zt); z++) {
      const nz = (z - zc) / zh;
      if (Math.abs(nz) > 1) continue;
      // 超椭圆截面：侧扁鱼两侧较平
      const f = Math.pow(1 - Math.pow(Math.abs(nz), cfg.sectionPow || 2.6), 1 / (cfg.sectionPow || 2.6));
      let w = hw * f;
      if (cfg.widthMod) w *= cfg.widthMod(x, nz);
      const wi = Math.max(0, Math.round(w - 0.15));
      for (let y = Math.floor(cy - wi); y <= Math.ceil(cy + wi); y++) {
        if (Math.abs(y - cy) <= w + 0.0) vol.set(x, y, z, "body", 1);
      }
    }
  }
  return { vol, cy, prof };
}

function bodyTopAt(prof, x) { const p = prof[Math.round(x)]; return p ? p.zt : null; }
function bodyBotAt(prof, x) { const p = prof[Math.round(x)]; return p ? p.zb : null; }

// 在身体侧面按 (x,z) 上色：把该列所有朝侧面暴露的体素涂色
function paintSide(vol, x, z, c, onlySurface) {
  for (let y = 0; y < vol.H; y++) {
    if (!vol.get(x, y, z)) continue;
    if (onlySurface !== false && !vol.lateralSurface(x, y, z)) continue;
    vol.paint(x, y, z, c);
  }
}

// =====================================================================
// 鲫鱼
// =====================================================================
function crucian() {
  const W = 60, H = 20, L = 24;
  const cfg = {
    W, H, L, bodyX0: 13, bodyX1: 56,
    // 背部轮廓：尾柄低，背隆起在身体前中部，头部平缓下降，吻端圆钝
    top:    [[13, 13.2], [17, 15.0], [22, 17.6], [28, 19.4], [34, 19.8], [40, 18.6], [45, 16.8], [50, 14.8], [54, 12.8], [56, 11.2]],
    // 腹部轮廓：圆腹
    bottom: [[13, 8.6], [17, 6.4], [22, 4.2], [28, 3.0], [34, 2.8], [40, 3.6], [45, 4.8], [50, 6.2], [54, 7.8], [56, 9.0]],
    // 半宽：侧扁，身体中段最厚，头和尾柄收窄
    halfWidth: [[13, 1.3], [18, 2.6], [26, 3.8], [34, 4.0], [42, 3.6], [48, 3.0], [53, 2.2], [56, 1.2]],
    sectionPow: 2.8,
  };
  const { vol, cy, prof } = buildLateralFish(cfg);
  const P = {
    ".": null,
    k: "#232a2c", // 轮廓 / 瞳孔
    d: "#3f4d4b", // 背部深青灰
    b: "#5d6c68", // 背侧青灰
    m: "#8f9c98", // 上侧灰
    s: "#bcc6c2", // 体侧银灰
    w: "#e6ebe6", // 下侧银白
    a: "#f6f7f1", // 腹部白
    l: "#a3ada8", // 鳞纹
    g: "#6f7d79", // 鳃盖线
    f: "#8b9690", // 鳍
    n: "#66726d", // 鳍条 / 鳍边
    e: "#f4f1dc", // 眼亮圈
    p: "#101416", // 瞳孔
  };

  // 身体底色：按高度分层 背深 → 侧银 → 腹白
  for (let x = cfg.bodyX0; x <= cfg.bodyX1; x++) {
    const p = prof[x]; if (!p) continue;
    for (let z = 0; z < L; z++) for (let y = 0; y < H; y++) {
      if (!vol.isBody(x, y, z)) continue;
      const t = (z - p.zb) / Math.max(1, p.zt - p.zb); // 0 腹 1 背
      let c;
      if (t > 0.86) c = "d";
      else if (t > 0.72) c = "b";
      else if (t > 0.56) c = "m";
      else if (t > 0.38) c = "s";
      else if (t > 0.18) c = "w";
      else c = "a";
      // 头顶
      if (!vol.get(x, y, z + 1) && t > 0.8) c = "d";
      vol.v[vol.idx(x, y, z)] = c;
    }
  }
  // 鳞片纹：侧面交错的小弧，颜色略深
  for (let x = cfg.bodyX0 + 3; x <= 48; x++) {
    const p = prof[x]; if (!p) continue;
    for (let z = Math.ceil(p.zb) + 1; z <= Math.floor(p.zt) - 1; z++) {
      const col = Math.floor((x - cfg.bodyX0) / 2);
      const rowShift = (z % 2) ? 1 : 0;
      if ((x + rowShift) % 3 !== 0) continue;
      for (let y = 0; y < H; y++) {
        if (!vol.isBody(x, y, z) || !vol.lateralSurface(x, y, z)) continue;
        const cur = vol.get(x, y, z);
        if (cur === "d") continue;
        vol.paint(x, y, z, cur === "a" || cur === "w" ? "s" : "l");
      }
    }
  }
  // 侧线：体侧中线一条略深的细线
  for (let x = 18; x <= 47; x++) {
    const p = prof[x]; if (!p) continue;
    const z = Math.round(p.zb + (p.zt - p.zb) * 0.52 + (x > 40 ? 0.5 : 0));
    for (let y = 0; y < H; y++) if (vol.isBody(x, y, z) && vol.lateralSurface(x, y, z) && x % 2 === 0) vol.paint(x, y, z, "l");
  }
  // 鳃盖：头部侧面一道弧线，从鳃盖上缘弯到下缘
  for (let z = 6; z <= 15; z++) {
    const t = (z - 6) / 9; // 0 下 1 上
    const x = Math.round(46.2 - 2.2 * Math.sin(Math.PI * (0.15 + 0.7 * t)) + 1.2 * t);
    paintSide(vol, x, z, "g");
    if (z > 8 && z < 14) paintSide(vol, x - 1, z, "m");
  }
  // 口：吻端小口，无须
  for (let y = Math.floor(cy - 1); y <= Math.ceil(cy + 1); y++) vol.paint(56, y, 10, "g");
  vol.paint(55, Math.round(cy - 2), 10, "g"); vol.paint(55, Math.round(cy + 2), 10, "g");

  // ---------- 尾鳍：叉尾 ----------
  // 尾柄 x=13 向后展开，上下叶长、中间凹入
  for (let x = 1; x <= 13; x++) {
    const t = (13 - x) / 12; // 0 尾柄 1 尾端
    for (let z = 0; z < L; z++) {
      // 上下叶的范围
      const upperC = 13.5 + 5.2 * t, lowerC = 8.5 - 5.0 * t;
      const lobeHalf = 1.6 + 1.6 * t;
      const inUpper = Math.abs(z - upperC) <= lobeHalf;
      const inLower = Math.abs(z - lowerC) <= lobeHalf;
      // 尾鳍基部连接
      const base = t < 0.35 && z >= lowerC - lobeHalf && z <= upperC + lobeHalf;
      if (!(inUpper || inLower || base)) continue;
      // 末端边缘圆
      if (x <= 1 && !(Math.abs(z - upperC) < lobeHalf - 0.8 || Math.abs(z - lowerC) < lobeHalf - 0.8)) continue;
      const hw = 0.55 + 0.25 * (1 - t);
      for (let y = Math.round(cy - hw); y <= Math.round(cy + hw); y++) {
        let c = "f";
        // 鳍条：沿尾鳍放射的细线
        if ((z + Math.round(x / 2)) % 3 === 0) c = "n";
        if (x <= 2) c = "n";
        vol.set(x, y, z, c, 2);
      }
    }
  }

  // ---------- 背鳍：高而明显，前缘有硬棘 ----------
  for (let x = 27; x <= 41; x++) {
    const t = (x - 27) / 14;
    const top = bodyTopAt(prof, x);
    if (top == null) continue;
    // 前部高，向后渐低，后缘略圆
    const fh = x < 30 ? 3.2 + (x - 27) * 0.3 : 4.1 - (x - 30) * 0.22;
    const zTop = Math.round(top + fh);
    for (let z = Math.floor(top) - 1; z <= zTop; z++) {
      if (x === 41 && z > zTop - 1) continue;
      for (let y = Math.round(cy - 0.5); y <= Math.round(cy + 0.5); y++) {
        let c = "f";
        if ((x - 27) % 2 === 0) c = "n"; // 鳍条
        if (z >= zTop) c = "n";
        vol.set(x, y, z, c, 2);
      }
    }
  }
  // 背鳍前缘硬棘略突出
  {
    const top = bodyTopAt(prof, 28);
    vol.set(28, Math.round(cy), Math.round(top + 4.2), "n", 2);
  }

  // ---------- 臀鳍 ----------
  for (let x = 19; x <= 25; x++) {
    const bot = bodyBotAt(prof, x);
    if (bot == null) continue;
    const fh = 2.6 - Math.abs(x - 22) * 0.35;
    for (let z = Math.ceil(bot) + 1; z >= Math.round(bot - fh); z--) {
      for (let y = Math.round(cy - 0.5); y <= Math.round(cy + 0.5); y++) {
        vol.set(x, y, z, (x % 2 === 0) ? "n" : "f", 2);
      }
    }
  }
  // ---------- 腹鳍 ----------
  for (let x = 33; x <= 37; x++) {
    const bot = bodyBotAt(prof, x);
    if (bot == null) continue;
    const fh = 2.4 - (x - 33) * 0.3;
    for (let z = Math.ceil(bot) + 1; z >= Math.round(bot - fh); z--) {
      for (const dy of [-1.5, 1.5]) {
        const y = Math.round(cy + dy);
        if (!vol.get(x, y, z)) vol.set(x, y, z, "f", 2);
      }
    }
  }
  // ---------- 胸鳍：鳃盖后方，体贴侧面，向后下方 ----------
  for (let x = 38; x <= 44; x++) {
    const t = (44 - x) / 6;
    for (let z = 6; z <= 10; z++) {
      if (z < 10 - t * 3.2 - 0.5 && x < 41) continue;
      if (z > 10 - (x - 38) * 0.2 && z > 9) continue;
      for (const side of [-1, 1]) {
        // 找到身体侧面
        let yy = Math.round(cy);
        while (vol.isBody(x, yy + side, z)) yy += side;
        if (!vol.isBody(x, yy, z)) continue;
        const reach = 1 + Math.round(t * 3);
        for (let k = 1; k <= reach; k++) {
          const y = yy + side * k;
          if (!vol.get(x, y, z)) vol.set(x, y, z, (k === reach || x % 2) ? "n" : "f", 2);
        }
      }
    }
  }

  // ---------- 眼睛：带亮圈的黑眼，位于头部两侧 ----------
  for (const side of [-1, 1]) {
    const ex = 51, ez = 12;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      const r = Math.hypot(dx, dz);
      if (r > 2.3) continue;
      // 找侧面
      let yy = Math.round(cy);
      while (vol.isBody(ex + dx, yy + side, ez + dz)) yy += side;
      if (!vol.isBody(ex + dx, yy, ez + dz)) continue;
      let c = "e";
      if (r <= 1.1) c = "p";
      vol.paint(ex + dx, yy, ez + dz, c);
    }
  }

  return toStack(vol, {
    id: "jiyu", name: "鲫鱼", category: "淡水",
    notes: "体高背隆、侧扁；背青灰，体侧银灰，腹白；鳃盖弧线，亮圈黑眼；背鳍高，叉尾。头朝 +x（切片图右侧）。",
  }, P);
}

// =====================================================================
// 石斑鱼
// =====================================================================
function grouper() {
  const W = 62, H = 26, L = 26;
  const cfg = {
    W, H, L, bodyX0: 14, bodyX1: 58,
    top:    [[14, 15.0], [18, 17.2], [24, 19.6], [30, 21.0], [36, 21.2], [42, 20.4], [48, 18.8], [53, 16.6], [56, 14.8], [58, 13.6]],
    bottom: [[14, 9.6], [18, 7.2], [24, 5.0], [30, 3.8], [36, 3.6], [42, 4.0], [48, 4.6], [53, 5.6], [56, 6.8], [58, 8.2]],
    halfWidth: [[14, 2.2], [18, 4.2], [26, 6.0], [34, 6.4], [42, 6.2], [48, 5.6], [54, 4.4], [58, 2.8]],
    sectionPow: 2.3,
  };
  const { vol, cy, prof } = buildLateralFish(cfg);
  const P = {
    ".": null,
    k: "#241710",
    d: "#5a351d", // 背部深褐
    b: "#7d4c28", // 橄榄棕
    m: "#9c6534", // 暖褐
    s: "#b87c42", // 体侧棕橙
    w: "#d6a468", // 下侧浅褐
    a: "#ecc894", // 腹部
    t: "#4a2a16", // 深褐横带
    q: "#5e3418", // 斑点深棕
    o: "#8a4a1e", // 橘褐斑
    r: "#d8b27a", // 斑点浅环
    f: "#8a5a32", // 鳍
    n: "#5a361c", // 鳍棘 / 鳍条
    u: "#c9a066", // 鳍上斑
    e: "#c4a46a", // 虹膜
    p: "#120c08", // 瞳孔
    g: "#6a3f20", // 鳃盖
    j: "#3a2214", // 口
  };
  // 底色
  for (let x = cfg.bodyX0; x <= cfg.bodyX1; x++) {
    const p = prof[x]; if (!p) continue;
    for (let z = 0; z < L; z++) for (let y = 0; y < H; y++) {
      if (!vol.isBody(x, y, z)) continue;
      const t = (z - p.zb) / Math.max(1, p.zt - p.zb);
      let c;
      if (t > 0.84) c = "d";
      else if (t > 0.68) c = "b";
      else if (t > 0.5) c = "m";
      else if (t > 0.32) c = "s";
      else if (t > 0.15) c = "w";
      else c = "a";
      if (!vol.get(x, y, z + 1) && t > 0.75) c = "d";
      vol.v[vol.idx(x, y, z)] = c;
    }
  }
  // 不规则深褐横带：5 条，边缘参差
  const bands = [20, 27, 34, 41, 48];
  for (let x = cfg.bodyX0; x <= cfg.bodyX1; x++) {
    const p = prof[x]; if (!p) continue;
    for (let z = 0; z < L; z++) {
      let inBand = false;
      for (const bx of bands) {
        const wob = Math.round((hash(0, z, bx, 3) - 0.5) * 2.2 + Math.sin(z * 0.7 + bx) * 0.6);
        if (Math.abs(x - (bx + wob)) <= 1) inBand = true;
      }
      if (!inBand) continue;
      const t = (z - p.zb) / Math.max(1, p.zt - p.zb);
      if (t < 0.22) continue; // 横带不到腹部
      for (let y = 0; y < H; y++) {
        if (!vol.isBody(x, y, z)) continue;
        if (vol.lateralSurface(x, y, z) || !vol.get(x, y, z + 1)) vol.paint(x, y, z, "t");
      }
    }
  }
  // 豹纹斑点：深棕 / 橘褐圆斑，带浅环，分布在体侧与背部
  const spots = [];
  for (let i = 0; i < 46; i++) {
    const x = 17 + Math.floor(hash(i, 1, 0, 11) * 38);
    const p = prof[x]; if (!p) continue;
    const z = Math.round(p.zb + (p.zt - p.zb) * (0.2 + hash(i, 2, 0, 12) * 0.75));
    spots.push([x, z, hash(i, 3, 0, 13) > 0.55 ? "o" : "q", 1.1 + hash(i, 4, 0, 14) * 0.8]);
  }
  for (const [sx, sz, sc, sr] of spots) {
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
      const r = Math.hypot(dx * 0.9, dz);
      const x = sx + dx, z = sz + dz;
      for (let y = 0; y < H; y++) {
        if (!vol.isBody(x, y, z)) continue;
        if (!(vol.lateralSurface(x, y, z) || !vol.get(x, y, z + 1))) continue;
        if (r <= sr) vol.paint(x, y, z, sc);
        else if (r <= sr + 0.9 && hash(x, y, z, 5) > 0.45) vol.paint(x, y, z, "r");
      }
    }
  }
  // 头部也有小斑
  // 鳃盖：石斑鳃盖后缘有三棘，画弧线
  for (let z = 7; z <= 18; z++) {
    const t = (z - 7) / 11;
    const x = Math.round(47.5 - 2.6 * Math.sin(Math.PI * (0.1 + 0.8 * t)) + 1.5 * t);
    paintSide(vol, x, z, "g");
  }
  // 大口：口裂从吻端向后下斜，延伸到眼下方之后
  for (let x = 49; x <= 58; x++) {
    const z = Math.round(8.2 + (58 - x) * 0.28);
    paintSide(vol, x, z, "j");
    if (x > 54) paintSide(vol, x, z + 1, "j");
  }
  // 下颌突出
  for (let y = Math.round(cy - 2); y <= Math.round(cy + 2); y++) { vol.paint(58, y, 9, "w"); vol.paint(58, y, 10, "j"); }

  // ---------- 尾鳍：宽圆扇形 ----------
  for (let x = 1; x <= 14; x++) {
    const t = (14 - x) / 13; // 0 基部 1 末端
    const zc = 12.4;
    // 扇形：末端最宽，后缘圆弧
    let half = 3.0 + 5.2 * Math.sin(Math.min(1, t * 1.15) * Math.PI / 2);
    if (x <= 3) half -= (3 - x) * 1.3; // 后缘圆
    for (let z = Math.ceil(zc - half); z <= Math.floor(zc + half); z++) {
      const hw = 0.6;
      for (let y = Math.round(cy - hw); y <= Math.round(cy + hw); y++) {
        let c = "f";
        if ((z % 3 === 0) && x < 12) c = "n";
        if (x <= 2) c = "n";
        if (hash(x, 0, z, 21) > 0.86) c = "q";
        vol.set(x, y, z, c, 2);
      }
    }
  }

  // ---------- 背鳍：前部棘刺（锯齿轮廓），后部软鳍圆 ----------
  for (let x = 26; x <= 46; x++) {
    const top = bodyTopAt(prof, x);
    if (top == null) continue;
    let fh;
    const spiny = x <= 37;
    if (spiny) {
      fh = 3.0 + Math.min(1.2, (x - 26) * 0.4);
      // 棘刺：每隔一格更高，形成锯齿
      if ((x - 26) % 2 === 0) fh += 1.4;
    } else {
      fh = 4.6 - Math.max(0, x - 43) * 0.8;
    }
    const zTop = Math.round(top + fh);
    for (let z = Math.floor(top) - 1; z <= zTop; z++) {
      for (let y = Math.round(cy - 0.5); y <= Math.round(cy + 0.5); y++) {
        let c = "f";
        if (spiny && (x - 26) % 2 === 0) c = "n";
        if (!spiny && x % 2 === 0) c = "n";
        if (hash(x, 1, z, 22) > 0.85) c = "q";
        vol.set(x, y, z, c, 2);
      }
    }
  }
  // ---------- 臀鳍 ----------
  for (let x = 20; x <= 27; x++) {
    const bot = bodyBotAt(prof, x);
    if (bot == null) continue;
    const fh = 3.2 - Math.abs(x - 23) * 0.3;
    for (let z = Math.ceil(bot) + 1; z >= Math.round(bot - fh); z--) {
      for (let y = Math.round(cy - 0.5); y <= Math.round(cy + 0.5); y++) vol.set(x, y, z, x % 2 ? "f" : "n", 2);
    }
  }
  // ---------- 腹鳍 ----------
  for (let x = 38; x <= 42; x++) {
    const bot = bodyBotAt(prof, x);
    if (bot == null) continue;
    const fh = 2.8 - (x - 38) * 0.4;
    for (let z = Math.ceil(bot) + 1; z >= Math.round(bot - fh); z--) {
      for (const dy of [-2, 2]) {
        const y = Math.round(cy + dy);
        if (!vol.get(x, y, z)) vol.set(x, y, z, "f", 2);
      }
    }
  }
  // ---------- 胸鳍：宽大圆扇 ----------
  for (let x = 36; x <= 45; x++) {
    for (let z = 6; z <= 13; z++) {
      const dx = (x - 40.5) / 4.8, dz = (z - 9.5) / 3.8;
      if (dx * dx + dz * dz > 1) continue;
      for (const side of [-1, 1]) {
        let yy = Math.round(cy);
        while (vol.isBody(x, yy + side, z)) yy += side;
        if (!vol.isBody(x, yy, z)) continue;
        const reach = 2 + Math.round((1 - Math.abs(dx)) * 2);
        for (let k = 1; k <= reach; k++) {
          const y = yy + side * k;
          if (vol.get(x, y, z)) continue;
          let c = (k === reach) ? "n" : ((z % 2 === 0) ? "f" : "u");
          vol.set(x, y, z, c, 2);
        }
      }
    }
  }
  // ---------- 眼 ----------
  for (const side of [-1, 1]) {
    const ex = 52, ez = 15;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      const r = Math.hypot(dx, dz);
      if (r > 1.7) continue;
      let yy = Math.round(cy);
      while (vol.isBody(ex + dx, yy + side, ez + dz)) yy += side;
      if (!vol.isBody(ex + dx, yy, ez + dz)) continue;
      vol.paint(ex + dx, yy, ez + dz, r <= 0.8 ? "p" : "e");
    }
  }
  return toStack(vol, {
    id: "shiban", name: "石斑鱼", category: "近海",
    notes: "体粗壮厚实、头大口阔；暖褐底色，深褐不规则横带与深棕/橘褐豹纹斑；背鳍前部棘刺锯齿；尾鳍宽圆扇形。",
  }, P);
}

// =====================================================================
// 比目鱼：伏底扁平。参考牙鲆（Paralichthys olivaceus）俯视：
// 长椭圆叶片形，吻端略尖、口斜；双眼在头部同侧紧邻并微凸；
// 背鳍、臀鳍沿两侧形成连续薄裙边，鳍条清楚；鳃盖后有小胸鳍；
// 侧线在胸鳍上方拱起；躯干后部收成尾柄，再展开扇形尾鳍。
// 16 层，层高步进 0.30，侧面扁薄。
// =====================================================================
function flounder() {
  const W = 80, H = 44, L = 16;
  const vol = new Vol(W, H, L);
  const P = {
    ".": null,
    k: "#2a2118",
    i: "#f7f4ea",
    h: "#ebe6d6",
    g: "#d5cfbc",
    f: "#d2bc8a",
    n: "#8a7044",
    v: "#e0cc9a",
    s: "#a68a58",
    o: "#8c7448",
    d: "#6a5432",
    m: "#c4aa74",
    q: "#3f2e1a",
    r: "#e6d3a0",
    l: "#5c4a2c",
    c: "#4a3a24",
    e: "#d2b45a",
    p: "#120e0a",
    b: "#f0e2b0",
    u: "#7a6240",
  };
  const cyy = 21.5;
  const outer = [
    [1, 2.2], [3, 6.4], [6, 8.2], [9, 7.6], [11, 5.4], [13, 3.6],
    [16, 3.1], [19, 3.8], [22, 6.4], [26, 10.2], [31, 13.6], [37, 15.6],
    [43, 15.8], [49, 14.6], [55, 12.4], [60, 9.8], [64, 7.2], [67, 4.8],
    [70, 2.6], [72, 1.2], [73, 0.6],
  ];
  const core = [
    [13, 2.4], [16, 2.2], [19, 2.8], [22, 4.6], [26, 7.8], [31, 10.8],
    [37, 12.6], [43, 12.8], [49, 11.8], [55, 9.8], [60, 7.4], [64, 5.2],
    [67, 3.2], [70, 1.6], [72, 0.6], [73, 0.3],
  ];
  const outerHalf = (x) => (x < 1 || x > 73 ? 0 : smoothPts(outer, x));
  const coreHalf = (x) => (x < 13 || x > 73 ? 0 : smoothPts(core, x));
  const mid = (x) => cyy + (x > 58 ? (x - 58) * 0.10 : 0);
  const inOuter = (x, y) => {
    const hw = outerHalf(x);
    return hw > 0 && Math.abs(y - mid(x)) <= hw;
  };
  const inCore = (x, y) => {
    if (x < 13) return false;
    const hw = coreHalf(x);
    return hw > 0 && Math.abs(y - mid(x)) <= hw;
  };
  const isTailFin = (x, y) => x <= 12 && inOuter(x, y);
  const isFringe = (x, y) => x >= 13 && inOuter(x, y) && !inCore(x, y);

  // 纵向厚度：尾柄矮，躯干前中段最高，吻端降低
  function longProfile(x) {
    if (x <= 13) return 0.22;
    if (x < 21) return 0.24 + (x - 13) / 8 * 0.22;
    if (x <= 47) {
      const t = (x - 21) / 26;
      return 0.50 + 0.50 * Math.sin(t * Math.PI / 2);
    }
    const t = (x - 47) / 26;
    return 1 - 0.28 * Math.min(1, t);
  }
  // 横向：中央脊最高，向两侧裙边平滑降低
  function latProfile(x, y) {
    const hw = Math.max(0.8, coreHalf(x));
    const d = Math.min(1, Math.abs(y - mid(x)) / hw);
    return Math.sqrt(Math.max(0, 1 - d * d));
  }
  function bodyTop(x, y) {
    const h = longProfile(x) * (0.05 + 0.95 * Math.pow(latProfile(x, y), 0.85));
    // 边缘约到 z=2，中央最高约 z=14
    return Math.round(2 + h * 12);
  }

  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    if (isTailFin(x, y) || isFringe(x, y)) {
      // 裙边和尾鳍只占 z=2..3，极薄
      for (const z of [2, 3]) {
        let c = "f";
        const ray = Math.round(x * 0.9 + Math.abs(y - mid(x)) * 0.4);
        if (ray % 3 === 0) c = "n";
        else if (ray % 3 === 1) c = "v";
        vol.set(x, y, z, c, 2);
      }
      continue;
    }
    if (!inCore(x, y)) continue;
    const top = Math.min(14, bodyTop(x, y));
    const edge = latProfile(x, y) < 0.28;
    for (let z = 0; z <= top; z++) {
      let c;
      if (z === 0) {
        if (edge || longProfile(x) < 0.3) continue; // 盲侧向边缘收进
        c = "i";
      } else if (z === 1) c = edge ? "h" : "i";
      else if (z <= 3) c = "h";
      else if (z < top - 1) c = z < 7 ? "o" : "s";
      else c = "s";
      vol.set(x, y, z, c, 1);
    }
  }

  // 有眼侧斑驳：只画在当前暴露的顶面
  function topOf(x, y) {
    for (let z = L - 1; z >= 0; z--) if (vol.get(x, y, z)) return z;
    return -1;
  }
  for (let x = 14; x < W; x++) for (let y = 0; y < H; y++) {
    if (!vol.isBody(x, y, 4) && !inCore(x, y)) continue;
    const z = topOf(x, y);
    if (z < 4 || !vol.isBody(x, y, z)) continue;
    const n = hash(Math.floor(x / 2), Math.floor(y / 2), 0, 31);
    if (n > 0.74) vol.paint(x, y, z, "m");
    else if (n < 0.20) vol.paint(x, y, z, "d");
    else if (n < 0.34) vol.paint(x, y, z, "o");
  }
  const blotches = [
    [24, 16, 2.2], [26, 27, 2.6], [34, 21, 1.8], [36, 14, 2.4], [40, 28, 2.0],
    [46, 18, 2.3], [48, 26, 1.6], [30, 22, 1.4], [54, 20, 1.7], [20, 21, 1.5],
    [42, 22, 1.3], [56, 23, 1.3],
  ];
  for (const [bx, by, br] of blotches) {
    for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 4; dy++) {
      const rr = Math.hypot(dx * 0.85, dy);
      if (rr > br) continue;
      const x = bx + dx, y = Math.round(by + dy);
      const z = topOf(x, y);
      if (z < 4 || !vol.isBody(x, y, z)) continue;
      vol.paint(x, y, z, rr > br - 0.7 ? "d" : "q");
    }
  }
  for (let i = 0; i < 55; i++) {
    const x = 18 + Math.floor(hash(i, 7, 0, 41) * 46);
    const y = 8 + Math.floor(hash(i, 8, 0, 42) * 28);
    const z = topOf(x, y);
    if (z >= 4 && vol.isBody(x, y, z) && vol.get(x, y, z) !== "q") vol.paint(x, y, z, "r");
  }

  // 侧线
  for (let x = 18; x <= 62; x++) {
    let y = mid(x);
    if (x >= 48 && x <= 60) y = mid(x) - 3.2 * Math.sin(((x - 48) / 12) * Math.PI);
    const yy = Math.round(y);
    const z = topOf(x, yy);
    if (z >= 4 && vol.isBody(x, yy, z)) vol.paint(x, yy, z, "l");
  }

  // 胸鳍：有眼侧鳃盖后方的小鳍，贴在上表面
  for (let x = 50; x <= 57; x++) for (let y = 0; y < H; y++) {
    const dx = (x - 53.5) / 3.4;
    const dy = (y - (mid(x) + 3.6)) / 1.6;
    if (dx * dx + dy * dy > 1) continue;
    const z = topOf(x, y);
    if (z >= 4 && vol.isBody(x, y, z)) vol.paint(x, y, z, "c");
  }

  // 鳃盖弧
  for (let t = 0; t <= 10; t++) {
    const a = (t / 10) * Math.PI;
    const x = Math.round(60.2 - 2.2 * Math.sin(a));
    const y = Math.round(mid(62) - 5.0 + t * 1.0);
    const z = topOf(x, y);
    if (z >= 4 && vol.isBody(x, y, z)) vol.paint(x, y, z, "u");
  }

  // 眼区所在的头部抬到接近脊背高度，双眼只在其上微凸 1–2 层，避免高层切片里眼睛脱离鱼身
  for (let x = 42; x <= 66; x++) for (let y = 15; y <= 28; y++) {
    if (!inCore(x, y)) continue;
    const dx = (x - 54) / 11, dy = (y - (cyy - 0.2)) / 6.2;
    const d = Math.hypot(dx, dy);
    if (d > 1) continue;
    const want = Math.round(14.2 + 0.8 * (1 - d));
    let top = topOf(x, y);
    for (let z = top + 1; z <= want && z < L; z++) vol.set(x, y, z, "s", 1);
  }

  // 双眼：头部同侧，紧邻，微凸到 z=15
  const eyes = [[57.2, cyy - 2.6], [59.6, cyy + 1.4]];
  for (const [ex, ey] of eyes) {
    for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) {
      const rr = Math.hypot(dx, dy);
      if (rr > 3.2) continue;
      const x = Math.round(ex + dx), y = Math.round(ey + dy);
      if (!inCore(x, y)) continue;
      let top = topOf(x, y);
      if (top < 0) continue;
      let col = "b";
      if (rr <= 2.3) col = "e";
      if (rr <= 1.15) col = "p";
      vol.paint(x, y, top, col);
      const bump = rr <= 1.6 ? 2 : 1;
      for (let k = 1; k <= bump; k++) {
        if (top + k < L) vol.set(x, y, top + k, col, 1);
      }
    }
  }

  // 口：吻端斜裂
  for (let k = 0; k < 5; k++) {
    const x = 72 - k;
    const y = Math.round(mid(72) - 1 + k * 0.65);
    const z = topOf(x, y);
    if (z >= 0) vol.paint(x, y, z, "k");
  }

  return toStack(vol, {
    id: "bimu", name: "比目鱼", category: "近海",
    layerStep: 0.45,
    notes: "不等高透镜剖面：裙边与尾鳍只在 z=2..3；躯干随层高向脊背中央收拢；尾柄和吻端更矮；双眼在头顶微凸。盲侧洁白。",
  }, P);
}

const stacks = [crucian(), grouper(), flounder()];
const Stack = require(path.join(__dirname, "..", "sprite-stack.js"));
let bad = 0;
for (const st of stacks) {
  const errs = Stack.validate(st);
  console.log(st.id, st.name, st.category, "layers=" + st.layers, st.width + "x" + st.height, errs.length ? "ERR " + errs.slice(0, 5).join("; ") : "OK");
  if (errs.length) bad++;
}
const out = "// 鱼册 · Sprite Stacking 样例切片数据（第一阶段：鲫鱼、石斑鱼、比目鱼）\n" +
  "// 由 tools/build-stack-samples.js 生成。格式见 sprite-stack.js 的 validate。\n" +
  "(function (root) {\n  const STACKS = " + JSON.stringify(stacks) + ";\n" +
  "  root.YUCE_STACKS = STACKS;\n  root.YUCE_STACK_BY_ID = Object.fromEntries(STACKS.map((s) => [s.id, s]));\n" +
  "  if (typeof module !== \"undefined\" && module.exports) module.exports = STACKS;\n" +
  "})(typeof window !== \"undefined\" ? window : globalThis);\n";
fs.writeFileSync(path.join(__dirname, "..", "stack-samples.js"), out);
process.exit(bad ? 1 : 0);
