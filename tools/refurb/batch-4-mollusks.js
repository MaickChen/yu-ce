// 鱼册 · 批次 4 子模块 3：贝类与螺类 26 种（鲍鱼 1 + 双壳贝类 19 + 海洋螺类 6）
"use strict";

const {
  clamp,
  mixColor,
  shadeColor,
  dorsalVentralColor,
  VoxelCanvas,
  hash3,
} = require("./art-kit.js");

const metaOverrides = {
  baoyu: { lenCm: [6, 12] },
  shenghao: { lenCm: [8, 18] },
  xiayishanbei: { lenCm: [10, 16] },
  zhikongshanbei: { lenCm: [6, 10] },
  haiwanshanbei: { lenCm: [5, 8] },
  huage: { lenCm: [3, 5] },
  wenge: { lenCm: [5, 9] },
  qingge: { lenCm: [4, 7] },
  baige: { lenCm: [4, 6] },
  maohan: { lenCm: [4, 7] },
  xuehan: { lenCm: [3, 5] },
  yicheng: { lenCm: [6, 10] },
  dazhucheng: { lenCm: [10, 16] },
  xiangbabang: { lenCm: [15, 35] },
  ziyibei: { lenCm: [5, 10] },
  feicuiyibei: { lenCm: [8, 14] },
  riyuebei: { lenCm: [8, 12] },
  niaoge: { lenCm: [6, 10] },
  tianedan: { lenCm: [7, 12] },
  maihongluo: { lenCm: [8, 15] },
  xiangluo: { lenCm: [8, 16] },
  hualuo: { lenCm: [4, 8] },
  maoyanluo: { lenCm: [4, 7] },
  haiguazi: { lenCm: [2, 3] },
  laluo: { lenCm: [3, 6] },
  niluo: { lenCm: [2, 4] },
};

const locomotionOverrides = {
  baoyu: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
  shenghao: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  xiayishanbei: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  zhikongshanbei: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  haiwanshanbei: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  huage: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  wenge: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  qingge: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  baige: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  maohan: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  xuehan: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  yicheng: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  dazhucheng: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  xiangbabang: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  ziyibei: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  feicuiyibei: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  riyuebei: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  niaoge: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  tianedan: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  haiguazi: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  maihongluo: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
  xiangluo: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
  hualuo: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
  maoyanluo: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
  laluo: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
  niluo: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
};

// 1) 皱纹盘鲍（耳形波纹壳 + 4-5 个呼水孔 + 金黄裙边肉足）
function buildAbalone() {
  const W = 56, H = 40, L = 16;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.55 });
  const cx = (W - 1) / 2, cy = (H - 1) / 2;

  // 底部淡金肉足裙边（略突出于壳缘）
  for (let z = 1; z <= 4; z++) {
    for (let y = 3; y < H - 3; y++) {
      for (let x = 3; x < W - 3; x++) {
        const nx = (x - cx) / 23.0;
        const ny = (y - cy) / 15.2;
        const ruffle = 0.05 * Math.sin(Math.atan2(ny, nx) * 14);
        if (nx * nx + ny * ny <= 1.0 + ruffle) {
          const d = Math.hypot(nx, ny);
          vc.set(x, y, z, d > 0.86 ? "#d8b468" : "#bfa058");
        }
      }
    }
  }

  // 耳形隆起螺壳
  for (let z = 4; z < L - 1; z++) {
    const zf = (z - 4) / (L - 6);
    const scale = Math.sqrt(Math.max(0.05, 1 - zf * zf * 0.92));
    const sx = 20.5 * scale, sy = 13.0 * scale;
    const scx = cx - zf * 3.5; // 螺顶偏左后方
    for (let y = 3; y < H - 3; y++) {
      for (let x = 3; x < W - 3; x++) {
        const nx = (x - scx) / Math.max(1, sx);
        const ny = (y - cy) / Math.max(1, sy);
        if (nx * nx + ny * ny <= 1.0) {
          const ring = Math.sin(Math.hypot(x - (cx - 8), y - (cy - 2)) * 0.95) > 0.25;
          let col = dorsalVentralColor("#3c4a38", "#586652", "#8a8e7a", zf);
          if (ring) col = shadeColor(col, 0.85);
          vc.set(x, y, z, col);
        }
      }
    }
  }

  // 标志性一列 5 个浅色呼水孔（沿壳体前上缘弧线）
  for (let i = 0; i < 5; i++) {
    const px = cx - 4 + i * 4.5;
    const py = cy - 7.5 + i * 0.6;
    const pz = 11 - Math.floor(i * 0.5);
    vc.set(px, py, pz, "#222a20");
    vc.set(px, py, pz + 1, "#d8d6c4");
    vc.set(px + 1, py, pz + 1, "#c8c6b2");
  }

  return vc.toStack({ id: "baoyu", name: "皱纹盘鲍", category: "近海", region: "china", group: "贝类" });
}

// 2) 太平洋牡蛎（不规则层叠波浪壳缘）
function buildOyster() {
  const W = 58, H = 40, L = 16;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.55 });
  const cx = (W - 1) / 2, cy = (H - 1) / 2;

  for (let z = 2; z < L - 1; z++) {
    const zf = (z - 2) / (L - 4);
    const shrink = 1.0 - Math.pow(zf, 1.4) * 0.65;
    for (let y = 3; y < H - 3; y++) {
      for (let x = 3; x < W - 3; x++) {
        const dx = (x - (cx - zf * 3.0)) / (23.0 * shrink);
        const dy = (y - cy) / (14.5 * shrink);
        const ang = Math.atan2(dy, dx);
        const flute = 0.14 * Math.sin(ang * 7 + z * 0.6) + 0.08 * Math.cos(ang * 11);
        const r = Math.hypot(dx, dy);
        if (r <= 0.92 + flute) {
          const ridge = Math.sin(r * 16 + ang * 2) > 0.3;
          let col = dorsalVentralColor("#5c5a5c", "#929090", "#d4d0c8", zf);
          if (ridge) col = shadeColor(col, 0.80);
          else if (r > 0.78) col = mixColor(col, "#e8e4dc", 0.35);
          vc.set(x, y, z, col);
        }
      }
    }
  }
  return vc.toStack({ id: "shenghao", name: "太平洋牡蛎", category: "近海", region: "china", group: "贝类" });
}

// 3) 扇贝 & 日月贝（带翼状壳耳 + 放射肋）
function buildScallop(spec) {
  const W = 54, H = 50, L = 16;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.55 });
  const hx = 10; // 壳顶/铰合部在左
  const cy = (H - 1) / 2;
  const cz = (L - 1) / 2;
  const R = 36;

  // 铰合部两侧的翼状“壳耳”
  const earA = spec.asymEars ? 11.5 : 9.0;
  const earB = spec.asymEars ? 6.5 : 9.0;
  for (let z = Math.round(cz - 2); z <= Math.round(cz + 2); z++) {
    for (let x = hx - 3; x <= hx + 5; x++) {
      const t = (x - (hx - 3)) / 8;
      for (let y = Math.round(cy - earA * (1 - t * 0.35)); y <= Math.round(cy + earB * (1 - t * 0.35)); y++) {
        vc.set(x, y, z, mixColor(spec.back, spec.mid, 0.5));
      }
    }
  }

  // 扇形主壳体 + 放射肋
  for (let x = hx; x < W - 3; x++) {
    for (let y = 3; y < H - 3; y++) {
      const dx = x - hx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      if (Math.abs(ang) > 1.05 || dist > R) continue;
      // 圆扇外缘弧度
      const maxD = R * (0.86 + 0.14 * Math.cos(ang * 1.4));
      if (dist > maxD) continue;
      const dNorm = dist / maxD;
      const ribWave = spec.smooth ? 0 : Math.sin(ang * (spec.ribs || 18));
      const dome = Math.sin(Math.pow(dNorm, 0.72) * Math.PI) * (spec.flat ? 3.2 : 5.2) + (ribWave > 0 ? 0.65 : 0);
      const z0 = Math.max(1, Math.round(cz - dome * 0.7));
      const z1 = Math.min(L - 2, Math.round(cz + dome));
      for (let z = z0; z <= z1; z++) {
        const zf = (z - z0) / Math.max(1, z1 - z0);
        let col = dorsalVentralColor(spec.back, spec.mid, spec.belly, zf);
        if (spec.smooth) {
          if (dNorm > 0.88) col = spec.rim || "#f0eee8";
          else if (Math.sin(dNorm * 22) > 0.65) col = shadeColor(col, 0.94);
        } else {
          if (ribWave > 0.25) col = mixColor(col, spec.ribHi || spec.belly, 0.42);
          else if (ribWave < -0.35) col = shadeColor(col, 0.78);
        }
        vc.set(x, y, z, col);
      }
    }
  }
  return vc.toStack({ id: spec.id, name: spec.name, category: "近海", region: "china", group: "贝类" });
}

// 4) 蛤蜊 / 蚶 / 鸟蛤 / 彩虹明樱蛤（立体隆起壳顶 + 生长纹/花纹/放射肋）
function buildClam(spec) {
  const W = spec.W || 52;
  const H = spec.H || 42;
  const L = 18;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.58 });
  const cx = (W - 1) / 2;
  const cy = (H - 1) / 2;
  const cz = (L - 1) / 2;
  const rx = spec.rx || 19.5;
  const ry = spec.ry || 15.0;
  const rz = spec.rz || 6.8;

  // 壳顶（umbo）偏向后上方
  const ux = cx - rx * 0.25;
  const uy = cy - ry * 0.72;

  for (let z = 1; z < L - 1; z++) {
    const nz = (z - cz) / rz;
    if (Math.abs(nz) > 1.05) continue;
    for (let y = 2; y < H - 2; y++) {
      for (let x = 2; x < W - 2; x++) {
        let nx = (x - cx) / rx;
        let ny = (y - cy) / ry;
        // 三角卵形调制（如文蛤、四角蛤蜊）
        if (spec.triangular) {
          const narrow = 1.0 - 0.28 * clamp(-ny, 0, 1);
          nx = nx / Math.max(0.55, narrow);
        }
        const r2 = nx * nx + ny * ny + nz * nz;
        if (r2 > 1.0) continue;

        const zNorm = clamp((nz + 1) * 0.5, 0, 1);
        const dUmbo = Math.hypot(x - ux, y - uy);
        const angUmbo = Math.atan2(y - uy, x - ux);
        let col = dorsalVentralColor(spec.back, spec.mid, spec.belly, zNorm);

        if (spec.pattern === "zigzag") {
          const zz = Math.sin(dUmbo * 0.85 + Math.sin(angUmbo * 9) * 1.4);
          if (zz > 0.35) col = spec.patCol;
          else if (zz < -0.55) col = mixColor(col, spec.belly, 0.45);
        } else if (spec.pattern === "rings") {
          const ring = Math.sin(dUmbo * 1.25);
          if (ring > 0.45) col = spec.patCol;
          if (dUmbo > rx * 1.32 && spec.rimCol) col = spec.rimCol;
        } else if (spec.pattern === "ribs") {
          const rib = Math.sin(angUmbo * (spec.ribCount || 26));
          if (rib > 0.2) col = mixColor(col, spec.belly, 0.4);
          else if (rib < -0.3) col = spec.patCol;
          if (spec.hairyRim && dUmbo > rx * 1.25) col = "#3c281c";
        } else if (spec.pattern === "bloodRibs") {
          const rib = Math.sin(angUmbo * 18);
          const knob = Math.sin(dUmbo * 1.6) > 0.2;
          if (rib > 0.15) col = knob ? "#f4ece4" : "#e4d6c8";
          else col = "#7a2a24";
        } else if (spec.pattern === "pearl") {
          const ring = Math.sin(dUmbo * 1.35);
          if (ring > 0.55) col = mixColor(col, "#ffffff", 0.38);
          if (dUmbo > rx * 1.3) col = spec.rimCol || "#f4c8d4";
        }

        // 双壳合缝线（边缘略亮/略暗以体现两片壳合拢）
        if (Math.abs(nz) < 0.16 && Math.hypot(nx, ny) > 0.88) {
          col = shadeColor(spec.belly, 0.88);
        }
        vc.set(x, y, z, col);
      }
    }
  }
  return vc.toStack({ id: spec.id, name: spec.name, category: spec.category || "近海", region: "china", group: "贝类" });
}

// 5) 蛏子 / 大竹蛏 / 象拔蚌（长柱形壳 + 伸出肉足/虹管）
function buildTubeBivalve(spec) {
  const W = 68, H = 26, L = 16;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.68 });
  const cy = (H - 1) / 2;
  const cz = (L - 1) / 2;

  if (spec.geoduck) {
    // 象拔蚌：左半宽卵形张口白褐壳 + 右半粗壮多褶肉质虹管
    vc.fillEllipsoid(18, cy, cz, 14.5, 9.0, 6.2, (x, y, z, nx, ny, nz) => {
      const zNorm = clamp((nz + 1) * 0.5, 0, 1);
      const ring = Math.sin(Math.hypot(x - 14, y - (cy - 5)) * 1.1) > 0.4;
      let col = dorsalVentralColor("#a89a82", "#cec2aa", "#ebe2d0", zNorm);
      if (ring) col = shadeColor(col, 0.88);
      return col;
    });
    // 粗长肉质虹管（带自然环褶）
    for (let x = 28; x <= 62; x++) {
      const u = (x - 28) / 34;
      const wr = 0.55 * Math.sin(x * 1.15);
      const ry = 5.4 * (1 - u * 0.24) + wr * 0.35;
      const rz = 4.6 * (1 - u * 0.22) + wr * 0.3;
      for (let z = 0; z < L; z++) {
        const nz = (z - cz) / rz;
        for (let y = 0; y < H; y++) {
          const ny = (y - cy) / ry;
          if (ny * ny + nz * nz <= 1.0) {
            const zNorm = clamp((nz + 1) * 0.5, 0, 1);
            let col = dorsalVentralColor("#ccb698", "#e2d0b6", "#f2e8d6", zNorm);
            if (wr < -0.25) col = shadeColor(col, 0.90);
            if (x >= 60 && Math.abs(ny) < 0.45 && Math.abs(nz) < 0.45) col = "#6c4e3e";
            vc.set(x, y, z, col);
          }
        }
      }
    }
  } else {
    // 缢蛏 / 大竹蛏
    const x0 = 5, x1 = 50;
    for (let x = x0; x <= x1; x++) {
      const u = (x - x0) / (x1 - x0);
      const pinch = spec.pinch ? (1.0 - 0.14 * Math.exp(-Math.pow((u - 0.48) * 5, 2))) : 1.0;
      const endRound = u < 0.08 ? Math.sqrt(u / 0.08) : u > 0.92 ? Math.sqrt((1 - u) / 0.08) : 1.0;
      const ry = (spec.ry || 5.2) * pinch * Math.max(0.45, endRound);
      const rz = (spec.rz || 4.8) * pinch * Math.max(0.45, endRound);
      for (let z = 0; z < L; z++) {
        const nz = (z - cz) / rz;
        for (let y = 0; y < H; y++) {
          const ny = (y - cy) / ry;
          if (ny * ny + nz * nz <= 1.0) {
            const zNorm = clamp((nz + 1) * 0.5, 0, 1);
            let col = dorsalVentralColor(spec.back, spec.mid, spec.belly, zNorm);
            if (Math.abs(ny) < 0.15 && zNorm > 0.8) col = shadeColor(spec.back, 0.72); // 背部合缝
            if ((x % 6 === 0) && zNorm > 0.3) col = shadeColor(col, 0.92);
            vc.set(x, y, z, col);
          }
        }
      }
    }
    // 壳口伸出的乳白色肉足
    vc.fillEllipsoid(55, cy, cz, 8.5, 3.6, 3.2, (x, y, z, nx, ny, nz) =>
      dorsalVentralColor("#dcd2ba", "#eee6d4", "#f8f4e8", clamp((nz + 1) * 0.5, 0, 1))
    );
  }
  return vc.toStack({ id: spec.id, name: spec.name, category: spec.category || "近海", region: "china", group: "贝类" });
}

// 6) 紫贻贝 / 翡翠贻贝（尖楔水滴形光泽壳）
function buildMussel(spec) {
  const W = 58, H = 34, L = 16;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.58 });
  const cy = (H - 1) / 2;
  const cz = (L - 1) / 2;
  const x0 = 5, x1 = 52;

  for (let x = x0; x <= x1; x++) {
    const u = (x - x0) / (x1 - x0); // 0=尖壳顶(左), 1=宽圆后缘(右)
    const ry = 12.2 * Math.pow(u, 0.62) * Math.sqrt(Math.max(0.02, 1 - Math.pow(Math.max(0, (u - 0.68) / 0.32), 2)));
    const rz = 5.4 * Math.sin(Math.pow(u, 0.7) * Math.PI);
    const yShift = -2.2 * Math.sin(u * Math.PI); // 略微弓弯
    for (let z = 0; z < L; z++) {
      const nz = (z - cz) / Math.max(0.8, rz);
      for (let y = 0; y < H; y++) {
        const ny = (y - (cy + yShift)) / Math.max(0.8, ry);
        if (ny * ny + nz * nz <= 1.0) {
          const zNorm = clamp((nz + 1) * 0.5, 0, 1);
          const baseBack = u < 0.28 && spec.umboCol ? mixColor(spec.umboCol, spec.back, u / 0.28) : spec.back;
          let col = dorsalVentralColor(baseBack, spec.mid, spec.belly, zNorm);
          const ring = Math.sin(u * 26) > 0.55;
          if (ring && zNorm > 0.4) col = mixColor(col, spec.sheen, 0.35);
          if (u > 0.88 && spec.rimCol) col = spec.rimCol;
          vc.set(x, y, z, col);
        }
      }
    }
  }
  return vc.toStack({ id: spec.id, name: spec.name, category: "近海", region: "china", group: "贝类" });
}

// 7) 海洋螺类（脉红螺、香螺、方斑东风螺、扁玉螺、疣荔枝螺、泥螺）
function buildMarineSnail(spec) {
  const W = 56, H = 38, L = spec.L || 24;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.72 });
  const cy = (H - 1) / 2;

  // 1) 底部爬行肉足与一对小触角
  const footLen = spec.wideFoot ? 22 : 17;
  const footW = spec.wideFoot ? 11.5 : 7.5;
  vc.fillEllipsoid(30, cy, 3.0, footLen, footW, 2.8, (x, y, z, nx, ny, nz) =>
    dorsalVentralColor(spec.footBack || "#c4ae88", spec.footMid || "#dfd0b0", "#f2ead6", clamp((nz + 1) * 0.5, 0, 1))
  );
  // 头部小触角与黑点眼
  for (const s of [-1, 1]) {
    vc.set(30 + footLen - 1, cy + s * 2.5, 4, spec.footBack || "#b8a078");
    vc.set(30 + footLen + 1, cy + s * 3.5, 5, spec.footBack || "#b8a078");
    vc.set(30 + footLen + 2, cy + s * 4.0, 5, "#181c20");
  }

  // 2) 立体螺旋壳（按物种高度与造型：高塔香螺 / 宽瘤脉红螺 / 方斑东风螺 / 圆滑扁玉螺 / 疙瘩荔枝螺 / 薄泡泥螺）
  const whorls = spec.whorls || [
    { cx: 27, cy: cy, cz: 9.5, rx: 11.5, ry: 9.5, rz: 6.5 },
    { cx: 20, cy: cy - 1.5, cz: 14.5, rx: 8.2, ry: 7.0, rz: 5.0 },
    { cx: 15, cy: cy - 2.5, cz: 18.2, rx: 5.0, ry: 4.4, rz: 3.4 },
    { cx: 11, cy: cy - 3.2, cz: 20.8, rx: 2.5, ry: 2.2, rz: 2.0 },
  ];

  for (let wi = 0; wi < whorls.length; wi++) {
    const w = whorls[wi];
    vc.fillEllipsoid(w.cx, w.cy, w.cz, w.rx, w.ry, w.rz, (x, y, z, nx, ny, nz) => {
      const zNorm = clamp((nz + 1) * 0.5, 0, 1);
      let col = dorsalVentralColor(spec.back, spec.mid, spec.belly, zNorm);
      if (spec.pattern === "squares") {
        // 方斑东风螺：白底清晰栗褐方形棋盘斑
        const gx = Math.floor((x + z * 0.6) / 3.5);
        const gz = Math.floor((z + y * 0.4) / 3.2);
        if ((gx + gz) % 2 === 0 && (x % 3 !== 0)) col = spec.spotCol;
      } else if (spec.pattern === "ribs") {
        if (Math.sin(z * 1.45) > 0.35) col = shadeColor(col, 0.84);
      } else if (spec.pattern === "knobby") {
        if (Math.sin(x * 0.9) * Math.sin(y * 0.9) > 0.45 && zNorm > 0.3) col = shadeColor(spec.back, 0.72);
      } else if (spec.pattern === "smooth") {
        if (Math.sin((x - y) * 0.45) > 0.65) col = mixColor(col, "#ffffff", 0.22);
      }
      return col;
    });
  }

  // 脉红螺标志：壳口内侧鲜艳橙红色唇缘！
  if (spec.orangeAperture) {
    vc.fillEllipsoid(37, cy + 2.5, 8.0, 4.2, 5.2, 4.0, (x, y, z, nx) =>
      nx > 0 ? "#e85420" : "#c83e16"
    );
  }
  // 脉红螺 / 荔枝螺肩部棘瘤
  if (spec.knobs) {
    for (const [kx, ky, kz] of spec.knobs) {
      vc.fillEllipsoid(kx, ky, kz, 1.8, 1.8, 1.8, shadeColor(spec.back, 0.78));
    }
  }

  return vc.toStack({ id: spec.id, name: spec.name, category: spec.category || "近海", region: "china", group: "螺类" });
}

const stackOverrides = {
  baoyu: buildAbalone(),
  shenghao: buildOyster(),
  xiayishanbei: buildScallop({
    id: "xiayishanbei", name: "虾夷扇贝",
    back: "#784c32", mid: "#b48664", belly: "#e8d6be", ribHi: "#ead8c0", ribs: 18,
  }),
  zhikongshanbei: buildScallop({
    id: "zhikongshanbei", name: "栉孔扇贝", asymEars: true,
    back: "#a43458", mid: "#d66886", belly: "#f4ced6", ribHi: "#f6d8e0", ribs: 20,
  }),
  haiwanshanbei: buildScallop({
    id: "haiwanshanbei", name: "海湾扇贝",
    back: "#4c5258", mid: "#888e94", belly: "#dcdcd8", ribHi: "#e6e6e0", ribs: 16,
  }),
  riyuebei: buildScallop({
    id: "riyuebei", name: "日月贝", smooth: true, flat: true,
    back: "#b4463c", mid: "#d26456", belly: "#f0e8dc", rim: "#f4f0e8",
  }),

  huage: buildClam({
    id: "huage", name: "花蛤", rx: 20.5, ry: 14.0,
    back: "#6c523a", mid: "#a88c68", belly: "#dcd0b4", pattern: "zigzag", patCol: "#3e2c1e",
  }),
  wenge: buildClam({
    id: "wenge", name: "文蛤", triangular: true, rx: 19.5, ry: 15.5,
    back: "#7e5630", mid: "#b88a58", belly: "#e8d4b0", pattern: "rings", patCol: "#5a3a1e", rimCol: "#966838",
  }),
  qingge: buildClam({
    id: "qingge", name: "青蛤", category: "河口", rx: 18.0, ry: 16.5,
    back: "#665874", mid: "#8c8298", belly: "#d8d4dc", pattern: "rings", patCol: "#50445e", rimCol: "#5a4668",
  }),
  baige: buildClam({
    id: "baige", name: "四角蛤蜊", triangular: true, rx: 19.0, ry: 15.5,
    back: "#c8bfa8", mid: "#e2dac8", belly: "#f4f0e4", pattern: "rings", patCol: "#b8ae96", rimCol: "#c4aa7c",
  }),
  maohan: buildClam({
    id: "maohan", name: "毛蚶", rx: 19.5, ry: 15.0, rz: 7.4,
    back: "#5c4430", mid: "#9c8268", belly: "#dcd2c2", pattern: "ribs", patCol: "#443020", ribCount: 28, hairyRim: true,
  }),
  xuehan: buildClam({
    id: "xuehan", name: "血蚶", rx: 19.0, ry: 15.0, rz: 7.4,
    back: "#a46458", mid: "#d8c4b8", belly: "#f0e8e0", pattern: "bloodRibs",
  }),
  niaoge: buildClam({
    id: "niaoge", name: "鸟蛤", rx: 19.0, ry: 15.8, rz: 7.2,
    back: "#8c5c3e", mid: "#c49c78", belly: "#ede0ce", pattern: "ribs", patCol: "#6e442c", ribCount: 24,
  }),
  tianedan: buildClam({
    id: "tianedan", name: "紫石房蛤", rx: 20.0, ry: 15.0, rz: 7.2,
    back: "#5a4462", mid: "#846a8a", belly: "#ccc0d0", pattern: "rings", patCol: "#44324c", rimCol: "#4a3652",
  }),
  haiguazi: buildClam({
    id: "haiguazi", name: "彩虹明樱蛤", category: "河口", rx: 21.0, ry: 13.0, rz: 4.5,
    back: "#d4849a", mid: "#eaaab8", belly: "#f8dce4", pattern: "pearl", rimCol: "#f2c4d0",
  }),

  yicheng: buildTubeBivalve({
    id: "yicheng", name: "缢蛏", category: "河口", pinch: true, ry: 5.0, rz: 4.5,
    back: "#687042", mid: "#949c68", belly: "#d2d4ae",
  }),
  dazhucheng: buildTubeBivalve({
    id: "dazhucheng", name: "大竹蛏", pinch: false, ry: 4.6, rz: 4.4,
    back: "#8c622c", mid: "#ba8e4e", belly: "#e4cca0",
  }),
  xiangbabang: buildTubeBivalve({
    id: "xiangbabang", name: "象拔蚌", geoduck: true,
  }),

  ziyibei: buildMussel({
    id: "ziyibei", name: "紫贻贝",
    back: "#1e2438", mid: "#36405c", belly: "#74809c", sheen: "#6478a8",
  }),
  feicuiyibei: buildMussel({
    id: "feicuiyibei", name: "翡翠贻贝",
    back: "#1c7a48", mid: "#34a468", belly: "#9cd4b0", umboCol: "#6e6836", sheen: "#66d894", rimCol: "#289c5c",
  }),

  maihongluo: buildMarineSnail({
    id: "maihongluo", name: "脉红螺", L: 24,
    back: "#544836", mid: "#807058", belly: "#c2b69e",
    pattern: "knobby", orangeAperture: true,
    knobs: [[24, 14, 14], [28, 24, 13], [19, 16, 17], [31, 16, 12]],
  }),
  xiangluo: buildMarineSnail({
    id: "xiangluo", name: "香螺", L: 26,
    back: "#8a6838", mid: "#bc985e", belly: "#e6d4a8", pattern: "ribs",
    whorls: [
      { cx: 28, cy: 19, cz: 9.0, rx: 10.5, ry: 9.0, rz: 5.8 },
      { cx: 22, cy: 18, cz: 14.2, rx: 7.8, ry: 6.8, rz: 4.5 },
      { cx: 17, cy: 17, cz: 18.5, rx: 5.2, ry: 4.6, rz: 3.4 },
      { cx: 13, cy: 16, cz: 21.8, rx: 3.0, ry: 2.6, rz: 2.2 },
      { cx: 10, cy: 15, cz: 23.8, rx: 1.5, ry: 1.4, rz: 1.4 },
    ],
  }),
  hualuo: buildMarineSnail({
    id: "hualuo", name: "方斑东风螺", L: 24,
    back: "#d8ceb8", mid: "#ede6d6", belly: "#f8f4ec",
    pattern: "squares", spotCol: "#68361a",
  }),
  maoyanluo: buildMarineSnail({
    id: "maoyanluo", name: "扁玉螺", L: 20, wideFoot: true,
    back: "#8e7e6c", mid: "#b6a694", belly: "#e0d6c8", pattern: "smooth",
    footBack: "#d0be9e", footMid: "#e8dcc4",
    whorls: [
      { cx: 26, cy: 19, cz: 9.5, rx: 11.5, ry: 10.5, rz: 6.2 },
      { cx: 21, cy: 17, cz: 13.5, rx: 6.5, ry: 6.0, rz: 3.8 },
    ],
  }),
  laluo: buildMarineSnail({
    id: "laluo", name: "疣荔枝螺", L: 24,
    back: "#3e4042", mid: "#64686a", belly: "#a8aca8", pattern: "knobby",
    knobs: [[25, 13, 13], [29, 24, 12], [20, 15, 16], [23, 23, 15], [16, 17, 19]],
  }),
  niluo: buildMarineSnail({
    id: "niluo", name: "泥螺", category: "河口", L: 18, wideFoot: true,
    back: "#c8b88c", mid: "#e2d6b0", belly: "#f4ecd2", pattern: "smooth",
    footBack: "#c6bca2", footMid: "#e2dac6",
    whorls: [
      { cx: 25, cy: 19, cz: 9.0, rx: 11.0, ry: 8.8, rz: 5.5 },
    ],
  }),
};

module.exports = { metaOverrides, stackOverrides, locomotionOverrides };
