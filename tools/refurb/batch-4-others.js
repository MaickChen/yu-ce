// 鱼册 · 批次 4 子模块 4：棘皮/腔肠/环节/被囊/蔓足类 15 种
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
  gouzhualuo: { lenCm: [6, 14] },
  mafenhaidan: { lenCm: [4, 7] },
  zihaidan: { lenCm: [6, 12] },
  guangjihaidan: { lenCm: [7, 12] },
  fangcishen: { lenCm: [15, 30] },
  meihuashen: { lenCm: [35, 70] },
  haixing: { lenCm: [12, 28] },
  lanhaiyan: { lenCm: [2, 4] },
  haizhe: { lenCm: [25, 60] },
  haiyueshuimu: { lenCm: [15, 35] },
  lvhaikui: { lenCm: [6, 14] },
  shacan: { lenCm: [15, 35] },
  haichang: { lenCm: [12, 24] },
  haiqiao: { lenCm: [8, 15] },
  haibinggan: { lenCm: [6, 11] },
};

const locomotionOverrides = {
  gouzhualuo: { locomotion: "SESSILE_SWAY", waterLayer: "bottom" },
  mafenhaidan: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
  zihaidan: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
  guangjihaidan: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
  fangcishen: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
  meihuashen: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
  haixing: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
  lanhaiyan: { locomotion: "OTTER_SURFACE", minYFrac: 0.08, maxYFrac: 0.20, baseSpeed: 10 },
  haizhe: { locomotion: "JELLYFISH_PULSE", waterLayer: "top" },
  haiyueshuimu: { locomotion: "JELLYFISH_PULSE", waterLayer: "top" },
  lvhaikui: { locomotion: "SESSILE_SWAY", waterLayer: "bottom" },
  shacan: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
  haichang: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
  haiqiao: { locomotion: "SESSILE_SWAY", waterLayer: "bottom" },
  haibinggan: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
};

function drawTube(vc, pts, r0, r1, colorFn) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const steps = Math.max(4, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 2.2));
    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      const t = (i + f) / (pts.length - 1);
      const x = a[0] + (b[0] - a[0]) * f;
      const y = a[1] + (b[1] - a[1]) * f;
      const z = a[2] + (b[2] - a[2]) * f;
      const r = r0 + (r1 - r0) * t;
      const ri = Math.ceil(r);
      for (let dz = -ri; dz <= ri; dz++) {
        for (let dy = -ri; dy <= ri; dy++) {
          for (let dx = -ri; dx <= ri; dx++) {
            if (dx * dx + dy * dy + dz * dz <= r * r + 0.15) {
              const c = typeof colorFn === "function" ? colorFn(t, x + dx, y + dy, z + dz) : colorFn;
              if (c && c !== ".") vc.set(x + dx, y + dy, z + dz, c);
            }
          }
        }
      }
    }
  }
}

// 1) 鹅颈藤壶（深褐皮革肉柄簇 + 顶端象牙白三角钙质壳板）
function buildGooseneckBarnacle() {
  const W = 48, H = 44, L = 24;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.72 });
  const cx = 24, cy = 22;

  // 底部礁石固着基盘
  vc.fillEllipsoid(cx, cy, 4.0, 12.5, 10.5, 3.8, (x, y, z) =>
    hash3(x, y, z, 11) < 0.35 ? "#383838" : "#4e4c4a"
  );

  // 5 根自然错落生长的肉柄 + 顶端白灰三角壳瓣
  const stalks = [
    { bx: cx - 5, by: cy - 3, tx: cx - 10, ty: cy - 6, tz: 16, r: 2.8 },
    { bx: cx + 5, by: cy - 3, tx: cx + 9, ty: cy - 6, tz: 17, r: 2.9 },
    { bx: cx - 4, by: cy + 4, tx: cx - 8, ty: cy + 8, tz: 15, r: 2.6 },
    { bx: cx + 5, by: cy + 4, tx: cx + 9, ty: cy + 7, tz: 15, r: 2.6 },
    { bx: cx, by: cy, tx: cx, ty: cy - 1, tz: 19, r: 3.1 },
  ];
  for (const s of stalks) {
    drawTube(vc, [
      [s.bx, s.by, 5],
      [(s.bx + s.tx) / 2, (s.by + s.ty) / 2, (5 + s.tz) / 2],
      [s.tx, s.ty, s.tz - 2],
    ], s.r, s.r * 0.9, (t, x, y, z) => (hash3(Math.round(x), Math.round(y), Math.round(z), 7) < 0.3 ? "#3e322a" : "#56483e"));

    // 顶端象牙白三角壳瓣（带灰绿缝隙）
    vc.fillEllipsoid(s.tx, s.ty, s.tz + 1.0, s.r * 1.15, s.r * 0.9, 3.6, (x, y, z, nx, ny, nz) => {
      if (nz > 0.55) return "#f2eee4";
      if (Math.abs(nx) < 0.18) return "#8a8880";
      return "#dcd8cc";
    });
  }
  return vc.toStack({ id: "gouzhualuo", name: "鹅颈藤壶", category: "近海", region: "china", group: "甲壳类" });
}

// 2) 海胆通用建模器（马粪海胆 / 紫海胆 / 光棘球海胆）
function buildSeaUrchin(spec) {
  const W = spec.W || 58, H = spec.H || 58, L = 20;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.55 });
  const cx = (W - 1) / 2, cy = (H - 1) / 2, cz = 8.5;
  const R = spec.bodyR || 11.5;

  // 球形海胆壳体
  vc.fillEllipsoid(cx, cy, cz, R, R, spec.bodyRz || 6.5, (x, y, z, nx, ny, nz) =>
    dorsalVentralColor(spec.back, spec.mid, spec.belly, clamp((nz + 1) * 0.5, 0, 1))
  );

  // 多层放射状尖棘（3D 均匀分布，确保 0 边缘裁切）
  const spineLen = spec.spineLen || 11.5;
  const rings = [
    { elev: 0.12, count: 18, lenMul: 1.0 },
    { elev: 0.48, count: 14, lenMul: 0.92 },
    { elev: 0.85, count: 8, lenMul: 0.78 },
  ];
  for (const ring of rings) {
    for (let i = 0; i < ring.count; i++) {
      const ang = (i / ring.count) * Math.PI * 2 + ring.elev * 1.7;
      const len = spineLen * ring.lenMul;
      const sx = cx + Math.cos(ang) * R * 0.82 * Math.cos(ring.elev);
      const sy = cy + Math.sin(ang) * R * 0.82 * Math.cos(ring.elev);
      const sz = cz + Math.sin(ring.elev) * (spec.bodyRz || 6.5) * 0.85;
      const tx = sx + Math.cos(ang) * len * Math.cos(ring.elev);
      const ty = sy + Math.sin(ang) * len * Math.cos(ring.elev);
      const tz = clamp(sz + Math.sin(ring.elev) * len * 0.75, 2, L - 2);
      drawTube(vc, [[sx, sy, sz], [tx, ty, tz]], spec.spineR || 1.1, 0.45, (t) =>
        t > 0.75 ? spec.spineTip : mixColor(spec.spineBase, spec.spineTip, t * 0.6)
      );
    }
  }
  return vc.toStack({ id: spec.id, name: spec.name, category: "近海", region: "china", group: "棘皮类" });
}

// 3) 海参建模器（仿刺参 / 梅花参）
function buildSeaCucumber(spec) {
  const W = 70, H = 28, L = 18;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.68 });
  const cy = (H - 1) / 2;
  const cz = 7.5;
  const x0 = 6, x1 = 63;

  for (let x = x0; x <= x1; x++) {
    const u = (x - x0) / (x1 - x0);
    const curveY = Math.sin(u * Math.PI * 1.15) * 1.8;
    const endTaper = u < 0.14 ? Math.sqrt(u / 0.14) : u > 0.86 ? Math.sqrt((1 - u) / 0.14) : 1.0;
    const ry = (spec.ry || 6.2) * Math.max(0.35, endTaper);
    const rz = (spec.rz || 5.2) * Math.max(0.35, endTaper);

    for (let z = 2; z < L - 1; z++) {
      const nz = (z - cz) / rz;
      for (let y = 2; y < H - 2; y++) {
        const ny = (y - (cy + curveY)) / ry;
        // 腹面略平贴底，背面圆拱
        const effNz = nz < 0 ? nz * 1.25 : nz;
        if (ny * ny + effNz * effNz <= 1.0) {
          const zNorm = clamp((nz + 1) * 0.5, 0, 1);
          let col = dorsalVentralColor(spec.back, spec.mid, spec.belly, zNorm);
          if (hash3(x, y, z, spec.seed || 33) < 0.18 && zNorm > 0.3) col = shadeColor(col, 0.86);
          vc.set(x, y, z, col);
        }
      }
    }
  }

  // 标志性背部圆锥肉刺（仿刺参 4 纵列尖刺；梅花参大簇星状红褐肉刺）
  const spikeStep = spec.pineapple ? 5 : 4.5;
  for (let x = x0 + 5; x <= x1 - 5; x += spikeStep) {
    const u = (x - x0) / (x1 - x0);
    const curveY = Math.sin(u * Math.PI * 1.15) * 1.8;
    const rows = spec.pineapple ? [-3.8, -1.2, 1.2, 3.8] : [-3.5, 0, 3.5];
    for (let ri = 0; ri < rows.length; ri++) {
      const sy = cy + curveY + rows[ri];
      const sx = x + (ri % 2) * 2.0;
      const baseZ = cz + (spec.rz || 5.2) * (Math.abs(rows[ri]) > 2 ? 0.72 : 0.92);
      const h = spec.pineapple ? 4.0 : 3.2;
      drawTube(vc, [[sx, sy, baseZ - 1], [sx, sy + (rows[ri] > 0 ? 0.8 : rows[ri] < 0 ? -0.8 : 0), baseZ + h]], spec.pineapple ? 1.5 : 1.15, 0.45, (t) =>
        t > 0.65 ? spec.spikeTip : spec.spikeBase
      );
    }
  }

  return vc.toStack({ id: spec.id, name: spec.name, category: "近海", region: "china", group: "棘皮类" });
}

// 4) 海星建模器（多棘海盘车 / 蓝海燕）
function buildStarfish(spec) {
  const W = spec.W || 64, H = spec.H || 64, L = 16;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.52 });
  const cx = (W - 1) / 2, cy = (H - 1) / 2;
  const arms = 5;
  const outerR = spec.outerR || 26;
  const innerR = spec.innerR || 9.5;

  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      const dx = x - cx, dy = y - cy;
      const dist = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      // 略微自然弯曲的五腕轮廓
      const bendAng = ang + (spec.curl || 0) * (dist / outerR);
      const starWave = Math.pow(0.5 + 0.5 * Math.cos(bendAng * arms - 0.3), spec.sharpness || 1.65);
      const maxR = innerR + (outerR - innerR) * starWave;
      if (dist > maxR) continue;

      const edgeT = dist / maxR;
      const ridge = Math.pow(1 - edgeT * edgeT, 0.62);
      const zH = Math.max(2, Math.round(2 + ridge * (spec.height || 8.5)));
      for (let z = 2; z <= zH; z++) {
        const zf = (z - 2) / Math.max(1, zH - 2);
        let col = dorsalVentralColor(spec.back, spec.mid, spec.belly, zf);
        if (spec.pattern === "amurensis") {
          // 多棘海盘车：明黄底 + 腕脊与中央紫蓝色斑带
          if (zf > 0.45 && (edgeT < 0.68 && (starWave > 0.72 || dist < innerR * 1.15))) {
            col = hash3(x, y, z, 19) < 0.55 ? "#4a3c88" : "#6858a8";
          }
          if (zf > 0.85 && ((x + y) % 3 === 0)) col = "#f2d854";
        } else if (spec.pattern === "batstar") {
          // 蓝海燕：钴蓝底 + 鲜橙红色缘边与背部斑点
          if (edgeT > 0.83) col = "#e45424";
          else if (zf > 0.45 && hash3(Math.floor(x / 2), Math.floor(y / 2), 1, 29) < 0.16) col = "#ec622e";
        }
        vc.set(x, y, z, col);
      }
    }
  }
  return vc.toStack({ id: spec.id, name: spec.name, category: "近海", region: "china", group: "棘皮类" });
}

// 5) 水母建模器（海蜇 / 海月水母）
function buildJellyfish(spec) {
  const W = 50, H = 50, L = spec.L || 26;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.88 });
  const cx = (W - 1) / 2, cy = (H - 1) / 2;
  const bellR = spec.bellR || 16.0;
  const bellBaseZ = spec.bellBaseZ || 16;
  const bellTopZ = L - 2;

  // 1) 半球形半透明伞盖
  for (let z = bellBaseZ; z <= bellTopZ; z++) {
    const zf = (z - bellBaseZ) / Math.max(1, bellTopZ - bellBaseZ);
    const r = bellR * Math.sqrt(Math.max(0.04, 1 - Math.pow(zf, 1.8)));
    for (let y = 3; y < H - 3; y++) {
      for (let x = 3; x < W - 3; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d <= r) {
          let col = dorsalVentralColor(spec.bellTop, spec.bellMid, spec.bellRim, zf);
          // 海月水母标志性 4 个粉紫色马蹄形性腺（四叶草花纹）
          if (spec.fourLeaf && zf > 0.42 && zf < 0.92) {
            for (const [gx, gy] of [[cx - 4.5, cy], [cx + 4.5, cy], [cx, cy - 4.5], [cx, cy + 4.5]]) {
              const gd = Math.hypot(x - gx, y - gy);
              if (gd >= 1.4 && gd <= 3.0) col = "#c66ca8";
            }
          }
          if (zf < 0.18 && d > r - 2.0) col = spec.bellRim;
          vc.set(x, y, z, col);
        }
      }
    }
  }

  // 2) 下方口腕与触手
  if (spec.cauliflower) {
    // 海蜇：粗厚卷曲的花椰菜状琥珀褐口腕柱
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      drawTube(vc, [
        [cx + Math.cos(ang) * 4.5, cy + Math.sin(ang) * 4.5, bellBaseZ],
        [cx + Math.cos(ang + 0.3) * 6.5, cy + Math.sin(ang + 0.3) * 6.5, 7],
        [cx + Math.cos(ang - 0.2) * 5.0, cy + Math.sin(ang - 0.2) * 5.0, 2],
      ], 2.8, 1.8, (t, x, y, z) =>
        hash3(Math.round(x), Math.round(y), Math.round(z), 41) < 0.3 ? "#78502c" : "#a87444"
      );
    }
    vc.fillEllipsoid(cx, cy, 10.0, 8.0, 8.0, 6.0, "#926238");
  } else {
    // 海月水母：4 条飘带状中央口腕 + 伞缘一圈纤细缘触手
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + 0.4;
      drawTube(vc, [
        [cx + Math.cos(ang) * 3.5, cy + Math.sin(ang) * 3.5, bellBaseZ],
        [cx + Math.cos(ang + 0.35) * 6.5, cy + Math.sin(ang + 0.35) * 6.5, 7],
        [cx + Math.cos(ang - 0.2) * 5.5, cy + Math.sin(ang - 0.2) * 5.5, 2],
      ], 1.8, 0.8, "#d488b8");
    }
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      drawTube(vc, [
        [cx + Math.cos(ang) * (bellR - 2.0), cy + Math.sin(ang) * (bellR - 2.0), bellBaseZ],
        [cx + Math.cos(ang + 0.12) * (bellR - 1.5), cy + Math.sin(ang + 0.12) * (bellR - 1.5), 5],
      ], 0.75, 0.45, "#e2b8d8");
    }
  }
  return vc.toStack({ id: spec.id, name: spec.name, category: "近海", region: "china", group: "水母类" });
}

// 6) 绿海葵（基柱 + 翡翠绿口盘 + 粉尖放射触手冠）
function buildSeaAnemone() {
  const W = 52, H = 52, L = 22;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.65 });
  const cx = (W - 1) / 2, cy = (H - 1) / 2;

  // 底部肉质圆柱茎
  for (let z = 1; z <= 10; z++) {
    const t = (z - 1) / 9;
    const r = 11.5 - 1.8 * Math.sin(t * Math.PI) + t * 2.2;
    for (let y = 5; y < H - 5; y++) {
      for (let x = 5; x < W - 5; x++) {
        if (Math.hypot(x - cx, y - cy) <= r) {
          vc.set(x, y, z, dorsalVentralColor("#5c8a66", "#8ab48e", "#d6dfc4", t));
        }
      }
    }
  }
  // 口盘
  vc.fillEllipsoid(cx, cy, 11.5, 11.5, 11.5, 2.2, (x, y) =>
    Math.hypot(x - cx, y - cy) < 3.5 ? "#2e6448" : "#3ca46e"
  );
  // 双圈放射触手（绿茎 + 鲜亮品红粉尖）
  const rings = [
    { r0: 7.5, r1: 16.0, z1: 19.5, count: 14 },
    { r0: 10.5, r1: 20.5, z1: 15.5, count: 18 },
  ];
  for (const rg of rings) {
    for (let i = 0; i < rg.count; i++) {
      const ang = (i / rg.count) * Math.PI * 2 + rg.r0 * 0.2;
      drawTube(vc, [
        [cx + Math.cos(ang) * rg.r0, cy + Math.sin(ang) * rg.r0, 11.5],
        [cx + Math.cos(ang) * ((rg.r0 + rg.r1) / 2), cy + Math.sin(ang) * ((rg.r0 + rg.r1) / 2), (11.5 + rg.z1) / 2 + 1.5],
        [cx + Math.cos(ang) * rg.r1, cy + Math.sin(ang) * rg.r1, rg.z1],
      ], 1.4, 0.75, (t) => (t > 0.72 ? "#e85496" : mixColor("#2e9c64", "#66d48c", t)));
    }
  }
  return vc.toStack({ id: "lvhaikui", name: "绿海葵", category: "近海", region: "china", group: "珊瑚海葵" });
}

// 7) 沙蚕（S 形游动分节多毛虫 + 两侧清晰疣足刚毛）
function buildSandworm() {
  const W = 72, H = 30, L = 16;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.62 });
  const cy = (H - 1) / 2, cz = 7.5;
  const x0 = 5, x1 = 66;

  for (let x = x0; x <= x1; x++) {
    const u = (x - x0) / (x1 - x0);
    const waveY = Math.sin(u * Math.PI * 2.2) * 5.2;
    const taper = u < 0.12 ? 0.5 + 0.5 * (u / 0.12) : u > 0.9 ? 0.55 + 0.45 * ((1 - u) / 0.1) : 1.0;
    const ry = 3.2 * taper;
    const rz = 2.6 * taper;
    const seg = x % 3 === 0;

    for (let z = 2; z < L - 2; z++) {
      const nz = (z - cz) / rz;
      for (let y = 2; y < H - 2; y++) {
        const ny = (y - (cy + waveY)) / ry;
        if (ny * ny + nz * nz <= 1.0) {
          const zNorm = clamp((nz + 1) * 0.5, 0, 1);
          let col = dorsalVentralColor("#7c3624", "#b85c42", "#e4a488", zNorm);
          if (Math.abs(ny) < 0.25 && zNorm > 0.65) col = "#541c14"; // 背部纵行血管线
          else if (seg) col = shadeColor(col, 0.85);
          vc.set(x, y, z, col);
        }
      }
    }
    // 两侧成对分节疣足刚毛
    if (seg && u > 0.06 && u < 0.94) {
      for (const s of [-1, 1]) {
        vc.set(x, cy + waveY + s * (ry + 1.2), cz - 0.5, "#d88868");
        vc.set(x, cy + waveY + s * (ry + 2.2), cz - 1.0, "#eec2a4");
      }
    }
  }
  // 头部触须
  for (const s of [-1, 1]) {
    vc.set(x1 + 1, cy + Math.sin(Math.PI * 2.2) * 5.2 + s * 1.5, cz, "#5c2418");
    vc.set(x1 + 2, cy + Math.sin(Math.PI * 2.2) * 5.2 + s * 2.5, cz, "#5c2418");
  }
  return vc.toStack({ id: "shacan", name: "沙蚕", category: "河口", region: "china", group: "蠕虫类" });
}

// 8) 单环刺螠（海肠：饱满粉红肉肠体 + 细环纹 + 圆钝前端吻）
function buildInnkeeperWorm() {
  const W = 66, H = 26, L = 16;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.68 });
  const cy = (H - 1) / 2, cz = 7.5;
  const x0 = 6, x1 = 56;

  for (let x = x0; x <= x1; x++) {
    const u = (x - x0) / (x1 - x0);
    const bulge = 1.0 + 0.12 * Math.sin(u * Math.PI);
    const endT = u < 0.14 ? Math.sqrt(u / 0.14) : u > 0.88 ? Math.sqrt((1 - u) / 0.12) : 1.0;
    const ry = 5.4 * bulge * Math.max(0.4, endT);
    const rz = 4.6 * bulge * Math.max(0.4, endT);
    for (let z = 1; z < L - 1; z++) {
      const nz = (z - cz) / rz;
      for (let y = 2; y < H - 2; y++) {
        const ny = (y - cy) / ry;
        if (ny * ny + nz * nz <= 1.0) {
          const zNorm = clamp((nz + 1) * 0.5, 0, 1);
          let col = dorsalVentralColor("#c87260", "#e29886", "#f4c8ba", zNorm);
          if (x % 4 === 0 && zNorm > 0.25) col = shadeColor(col, 0.92);
          vc.set(x, y, z, col);
        }
      }
    }
  }
  // 前端小圆吻
  vc.fillEllipsoid(58.5, cy, cz, 3.8, 3.2, 2.8, (x, y, z, nx, ny, nz) =>
    dorsalVentralColor("#d88674", "#eea898", "#f8d4c8", clamp((nz + 1) * 0.5, 0, 1))
  );
  return vc.toStack({ id: "haichang", name: "单环刺螠", category: "近海", region: "china", group: "蠕虫类" });
}

// 9) 海鞘（海菠萝：橙红革质瘤状体 + 顶部一对明显进出水管）
function buildSeaSquirt() {
  const W = 46, H = 42, L = 24;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.72 });
  const cx = 23, cy = 21;

  // 底部固着基部与饱满菠萝状主囊体
  vc.fillEllipsoid(cx, cy, 10.5, 13.0, 11.5, 8.2, (x, y, z, nx, ny, nz) => {
    const zNorm = clamp((nz + 1) * 0.5, 0, 1);
    let col = dorsalVentralColor("#9c2818", "#d04428", "#e88458", zNorm);
    if (Math.sin(x * 0.9) * Math.sin(y * 0.9) > 0.4 && zNorm > 0.25) col = "#e85e34";
    return col;
  });

  // 顶部一对标志性管状进/出水孔（带深色开口）
  for (const [sx, sy] of [[cx - 5.0, cy - 1.5], [cx + 5.0, cy + 1.5]]) {
    drawTube(vc, [[sx, sy, 16], [sx, sy, 21.5]], 3.2, 2.6, (t) => (t > 0.7 ? "#f09464" : "#c43820"));
    vc.fillEllipsoid(sx, sy, 21.5, 1.5, 1.5, 1.2, "#2c100c");
  }
  return vc.toStack({ id: "haiqiao", name: "海鞘", category: "近海", region: "china", group: "被囊类" });
}

// 10) 海饼干（沙钱：扁平圆盘 + 清晰五瓣梅花状步带花纹）
function buildSandDollar() {
  const W = 54, H = 54, L = 15;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.50 });
  const cx = (W - 1) / 2, cy = (H - 1) / 2;
  const R = 21.5;

  for (let y = 3; y < H - 3; y++) {
    for (let x = 3; x < W - 3; x++) {
      const dx = x - cx, dy = y - cy;
      const d = Math.hypot(dx, dy);
      if (d > R) continue;
      const rNorm = d / R;
      const dome = Math.sqrt(Math.max(0.05, 1 - rNorm * rNorm));
      const zTop = Math.max(4, Math.round(4 + dome * 6.5));
      const ang = Math.atan2(dy, dx);

      // 五瓣花瓣状步带区（petaloid）
      const petalAngle = ((ang + Math.PI * 2 + 0.3) % (Math.PI * 2 / 5)) - (Math.PI / 5);
      const inPetal = rNorm > 0.12 && rNorm < 0.62 && Math.abs(petalAngle) < 0.24 * Math.sin(((rNorm - 0.12) / 0.50) * Math.PI);
      const isPetalRim = rNorm > 0.12 && rNorm < 0.64 && Math.abs(Math.abs(petalAngle) - 0.24 * Math.sin(((rNorm - 0.12) / 0.50) * Math.PI)) < 0.065;

      for (let z = 3; z <= zTop; z++) {
        const zf = (z - 3) / Math.max(1, zTop - 3);
        let col = dorsalVentralColor("#c4b69a", "#dcd0b8", "#efe6d4", zf);
        if (zf > 0.72) {
          if (isPetalRim) col = "#6c5e48";
          else if (inPetal) col = "#b4a488";
          else if (rNorm < 0.10) col = "#7a6c56";
          else if (rNorm > 0.90) col = "#b4a68c";
        }
        vc.set(x, y, z, col);
      }
    }
  }
  return vc.toStack({ id: "haibinggan", name: "海饼干", category: "近海", region: "china", group: "棘皮类" });
}

const stackOverrides = {
  gouzhualuo: buildGooseneckBarnacle(),
  mafenhaidan: buildSeaUrchin({
    id: "mafenhaidan", name: "马粪海胆", W: 54, H: 54, bodyR: 12.0, bodyRz: 6.0, spineLen: 7.5, spineR: 1.0,
    back: "#3e5630", mid: "#5c7844", belly: "#98a878", spineBase: "#4c6838", spineTip: "#9ab072",
  }),
  zihaidan: buildSeaUrchin({
    id: "zihaidan", name: "紫海胆", W: 62, H: 62, bodyR: 10.5, bodyRz: 6.5, spineLen: 14.0, spineR: 1.05,
    back: "#3a1e4e", mid: "#5e3678", belly: "#9874ac", spineBase: "#4a2462", spineTip: "#8856a4",
  }),
  guangjihaidan: buildSeaUrchin({
    id: "guangjihaidan", name: "光棘球海胆", W: 60, H: 60, bodyR: 11.0, bodyRz: 6.5, spineLen: 12.0, spineR: 1.1,
    back: "#1e2028", mid: "#363844", belly: "#686a78", spineBase: "#242630", spineTip: "#5c6074",
  }),
  fangcishen: buildSeaCucumber({
    id: "fangcishen", name: "仿刺参", ry: 5.8, rz: 4.8,
    back: "#2e3228", mid: "#4c5244", belly: "#9c9c88", spikeBase: "#3c4234", spikeTip: "#787c64", seed: 70,
  }),
  meihuashen: buildSeaCucumber({
    id: "meihuashen", name: "梅花参", ry: 6.6, rz: 5.4, pineapple: true,
    back: "#8c3c1e", mid: "#bc5e34", belly: "#e8b494", spikeBase: "#7a2c16", spikeTip: "#d87846", seed: 71,
  }),
  haixing: buildStarfish({
    id: "haixing", name: "多棘海盘车", W: 64, H: 64, outerR: 27, innerR: 9.0, sharpness: 1.75, curl: 0.14, height: 8.0,
    back: "#d4a428", mid: "#ecc448", belly: "#f6e49c", pattern: "amurensis",
  }),
  lanhaiyan: buildStarfish({
    id: "lanhaiyan", name: "蓝海燕", W: 58, H: 58, outerR: 23, innerR: 12.5, sharpness: 1.15, curl: 0.04, height: 9.0,
    back: "#1e6e94", mid: "#3290b4", belly: "#a8d4e0", pattern: "batstar",
  }),
  haizhe: buildJellyfish({
    id: "haizhe", name: "海蜇", L: 28, bellR: 15.0, bellBaseZ: 16, cauliflower: true,
    bellTop: "#d4e6f2", bellMid: "#eaf4fa", bellRim: "#a8c8dc",
  }),
  haiyueshuimu: buildJellyfish({
    id: "haiyueshuimu", name: "海月水母", L: 26, bellR: 16.0, bellBaseZ: 15, fourLeaf: true,
    bellTop: "#d4b8dc", bellMid: "#ead8f0", bellRim: "#c298cc",
  }),
  lvhaikui: buildSeaAnemone(),
  shacan: buildSandworm(),
  haichang: buildInnkeeperWorm(),
  haiqiao: buildSeaSquirt(),
  haibinggan: buildSandDollar(),
};

module.exports = { metaOverrides, stackOverrides, locomotionOverrides };
