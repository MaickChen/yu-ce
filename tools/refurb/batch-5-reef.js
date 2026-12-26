// 鱼册 · 批次 5 模块 1：珊瑚礁 40 种精修 (batch-5-reef.js)
"use strict";

const {
  clamp,
  mixColor: _rawMixColor,
  shadeColor,
  dorsalVentralColor: _rawDVC,
  VoxelCanvas,
  hash3,
} = require("./art-kit.js");

// 量化渐变采样步数（6阶），确保单物种调色板控制在 25 色以内，绝不触发 PaletteBuilder 79色上限回退！
function dorsalVentralColor(b, m, bel, t) {
  return _rawDVC(b, m, bel, Math.round(clamp(t, 0, 1) * 5) / 5);
}
function mixColor(a, b, t) {
  return _rawMixColor(a, b, Math.round(clamp(t, 0, 1) * 5) / 5);
}

const metaOverrides = {};
const stackOverrides = {};
const locomotionOverrides = {};

// 通用辅助：平滑插值与线段体素绘制
function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function drawTube(vc, pts, rFn, colorFn) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0, z0] = pts[i];
    const [x1, y1, z1] = pts[i + 1];
    const steps = Math.max(4, Math.ceil(Math.hypot(x1 - x0, y1 - y0, (z1 - z0) * 1.4) * 2.2));
    for (let s = 0; s <= steps; s++) {
      const u = (i + s / steps) / (pts.length - 1);
      const t = s / steps;
      const cx = x0 + (x1 - x0) * t;
      const cy = y0 + (y1 - y0) * t;
      const cz = z0 + (z1 - z0) * t;
      const r = typeof rFn === "function" ? rFn(u) : rFn;
      const rx = Array.isArray(r) ? r[0] : r;
      const ry = Array.isArray(r) ? r[1] : r;
      const rz = Array.isArray(r) ? r[2] : Math.max(0.9, r * 0.85);
      vc.fillEllipsoid(cx, cy, cz, rx, ry, rz, (x, y, z, nx, ny, nz) =>
        typeof colorFn === "function" ? colorFn(x, y, z, u, nx, ny, nz) : colorFn
      );
    }
  }
}

// 通用珊瑚礁侧扁鱼构建器（小丑鱼/吊鱼/神仙鱼/蝴蝶鱼/关刀/镰鱼/炮弹/燕鱼/雀鲷/隆头鱼等）
function buildReefFish(spec) {
  const W = spec.W || 56;
  const H = spec.H || 20;
  const L = spec.L || 26;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: spec.layerStep || 1.28 });

  const xTail = spec.xTail != null ? spec.xTail : 3;
  const xPed = spec.xPed != null ? spec.xPed : Math.round(W * 0.25);
  const xNose = spec.xNose != null ? spec.xNose : W - 4;
  const czMid = spec.czMid != null ? spec.czMid : (L - 1) * 0.48;
  const maxHalfZ = spec.maxHalfZ != null ? spec.maxHalfZ : (L - 2) * 0.42;
  const maxHalfY = spec.maxHalfY != null ? spec.maxHalfY : (H - 4) * 0.36;

  // 1) 躯干填充
  for (let x = xPed; x <= xNose; x++) {
    const u = (x - xPed) / Math.max(1, xNose - xPed); // 0=尾柄, 1=吻端
    let profZ = Math.pow(Math.sin(Math.pow(u, spec.bodyPow || 0.78) * Math.PI), spec.bodyExp || 0.62);
    if (spec.snoutTaper && u > 0.78) {
      const st = (u - 0.78) / 0.22;
      profZ *= (1 - st * spec.snoutTaper);
    }
    if (spec.pedThick) profZ = Math.max(profZ, spec.pedThick * (1 - u));
    const hz = Math.max(1.2, maxHalfZ * profZ);
    const zShift = spec.zShiftFn ? spec.zShiftFn(u) : 0;
    const cz = czMid + zShift;
    const hy = Math.max(1.1, maxHalfY * Math.pow(Math.sin(Math.pow(u, 0.72) * Math.PI), 0.55));

    const z0 = Math.max(1, Math.floor(cz - hz));
    const z1 = Math.min(L - 2, Math.ceil(cz + hz));
    for (let z = z0; z <= z1; z++) {
      const nz = (z - cz) / Math.max(0.5, hz);
      if (Math.abs(nz) > 1) continue;
      const ySpan = hy * Math.sqrt(Math.max(0, 1 - nz * nz));
      const y0 = Math.max(1, Math.floor(cy - ySpan));
      const y1 = Math.min(H - 2, Math.ceil(cy + ySpan));
      const zNorm = clamp((nz + 1) * 0.5, 0, 1);
      for (let y = y0; y <= y1; y++) {
        const ny = (y - cy) / Math.max(0.5, hy);
        const col = spec.bodyColor(u, zNorm, ny, x, y, z);
        if (col) vc.set(x, y, z, col);
      }
    }
  }

  // 2) 尾鳍
  const tailType = spec.tailType || "rounded";
  const tailTop = spec.tailSpan || maxHalfZ * 0.72;
  for (let x = xTail; x <= xPed + 1; x++) {
    const tu = (xPed + 1 - x) / Math.max(1, xPed + 1 - xTail); // 0=尾柄, 1=尾端
    const span = 1.6 + (tailTop - 1.6) * Math.pow(tu, 0.7);
    const z0 = Math.max(1, Math.round(czMid - span));
    const z1 = Math.min(L - 2, Math.round(czMid + span));
    for (let z = z0; z <= z1; z++) {
      const rel = Math.abs(z - czMid) / Math.max(1, span);
      if (tailType === "forked" && tu > 0.35 && rel < (tu - 0.35) * 0.92) continue;
      if (tailType === "lunate" && tu > 0.25 && rel < (tu - 0.25) * 1.15) continue;
      if (tailType === "rounded" && tu > 0.72 && rel > Math.sqrt(Math.max(0, 1 - Math.pow((tu - 0.72) / 0.32, 2)))) continue;
      if (tailType === "wedge" && tu > 0.85 && rel > 0.95) continue;
      const col = spec.tailColor
        ? spec.tailColor(tu, (z - czMid) / Math.max(1, span), x, z)
        : (spec.finColor || "#d8a830");
      if (col) {
        vc.set(x, Math.round(cy), z, col);
        if (tu < 0.3) {
          vc.set(x, Math.round(cy) - 1, z, col);
          vc.set(x, Math.round(cy) + 1, z, col);
        }
      }
    }
  }

  // 3) 背鳍与臀鳍
  if (spec.dorsalFn) {
    for (let x = xPed; x <= xNose - 2; x++) {
      const u = (x - xPed) / Math.max(1, xNose - xPed);
      const d = spec.dorsalFn(u, x);
      if (!d) continue;
      const za = Math.max(1, Math.round(d.z0));
      const zb = Math.min(L - 1, Math.round(d.z1));
      for (let z = za; z <= zb; z++) {
        const ft = (z - za) / Math.max(1, zb - za);
        const col = typeof d.color === "function" ? d.color(ft, u, x, z) : d.color;
        if (col) {
          vc.set(x, Math.round(cy), z, col);
          if (d.thick && ft < 0.3) {
            vc.set(x, Math.round(cy) - 1, z, col);
            vc.set(x, Math.round(cy) + 1, z, col);
          }
        }
      }
    }
  }
  if (spec.analFn) {
    for (let x = xPed; x <= xNose - 2; x++) {
      const u = (x - xPed) / Math.max(1, xNose - xPed);
      const a = spec.analFn(u, x);
      if (!a) continue;
      const za = Math.max(0, Math.round(a.z0));
      const zb = Math.min(L - 2, Math.round(a.z1));
      for (let z = za; z <= zb; z++) {
        const ft = (zb - z) / Math.max(1, zb - za);
        const col = typeof a.color === "function" ? a.color(ft, u, x, z) : a.color;
        if (col) vc.set(x, Math.round(cy), z, col);
      }
    }
  }

  // 4) 胸鳍（左右对称斜向后外展）
  if (spec.pectoral !== false) {
    const px = spec.pecX != null ? spec.pecX : Math.round(xPed + (xNose - xPed) * 0.64);
    const pz = spec.pecZ != null ? spec.pecZ : Math.round(czMid - maxHalfZ * 0.18);
    const pLen = spec.pecLen || 5;
    const pCol = spec.pecColor || spec.finColor || "#e8c048";
    const pEdge = spec.pecEdge || shadeColor(pCol, 0.72);
    for (const side of [-1, 1]) {
      for (let i = 0; i < pLen; i++) {
        const t = i / Math.max(1, pLen - 1);
        const fx = Math.round(px - i * 0.85);
        const fy = Math.round(cy + side * (maxHalfY * 0.62 + i * 0.75));
        const fz = Math.round(pz - i * 0.25);
        const c = t > 0.7 ? pEdge : pCol;
        vc.set(fx, fy, fz, c);
        vc.set(fx, fy, fz + 1, c);
      }
    }
  }

  // 5) 附加细节（斑纹/刺/口吻等）
  if (spec.extraFn) spec.extraFn(vc, { W, H, L, cy, xTail, xPed, xNose, czMid, maxHalfZ, maxHalfY });

  // 6) 克制像素眼
  const eyeX = spec.eyeX != null ? spec.eyeX : Math.round(xPed + (xNose - xPed) * 0.84);
  const eyeZ = spec.eyeZ != null ? spec.eyeZ : Math.round(czMid + maxHalfZ * 0.22);
  vc.drawEye(eyeX, eyeZ, spec.eyeOpts || { pupilHex: "#14181e", irisHex: "#d8c898", glintHex: "#f4f8fc" });

  return vc.toStack({
    id: spec.id,
    name: spec.name,
    category: spec.water || "近海",
    region: "global",
    group: "珊瑚礁",
    conservation: !!spec.conservation,
  });
}

// ============================================================
// 1–3. 小丑鱼家族（公子小丑、透红小丑、双带小丑）
// ============================================================
// 1. 公子小丑鱼 (Amphiprion ocellaris)
stackOverrides.gongzixiaochou = buildReefFish({
  id: "gongzixiaochou", name: "公子小丑鱼", W: 54, H: 20, L: 24, layerStep: 1.28,
  tailType: "rounded", tailSpan: 6.5, bodyExp: 0.56,
  bodyColor: (u, zNorm) => {
    const base = dorsalVentralColor("#d84812", "#f46c18", "#ff963c", zNorm);
    // 三条黑边雪白横带（头带、中带前凸、尾柄带）
    const midCenter = 0.48 + (zNorm > 0.35 && zNorm < 0.72 ? 0.055 * Math.sin(((zNorm - 0.35) / 0.37) * Math.PI) : 0);
    const inBar1 = Math.abs(u - 0.78) < 0.055;
    const inBar2 = Math.abs(u - midCenter) < 0.068;
    const inBar3 = Math.abs(u - 0.09) < 0.045;
    const edge1 = Math.abs(u - 0.78) < 0.082;
    const edge2 = Math.abs(u - midCenter) < 0.095;
    const edge3 = Math.abs(u - 0.09) < 0.072;
    if (inBar1 || inBar2 || inBar3) return mixColor("#e8eef4", "#ffffff", zNorm * 0.5 + 0.5);
    if (edge1 || edge2 || edge3) return "#1c1a1c";
    return base;
  },
  tailColor: (tu, rz) => (tu > 0.72 || Math.abs(rz) > 0.82 ? "#1a181c" : mixColor("#f06614", "#ff8e36", tu)),
  dorsalFn: (u) => {
    if (u < 0.16 || u > 0.74) return null;
    const h = 3.2 * Math.sin(((u - 0.16) / 0.58) * Math.PI) * (u > 0.44 && u < 0.54 ? 0.75 : 1);
    return { z0: 18, z1: 18 + h, color: (ft) => (ft > 0.72 ? "#1a181c" : "#f46c18") };
  },
  analFn: (u) => {
    if (u < 0.18 || u > 0.52) return null;
    return { z0: 3, z1: 6, color: (ft) => (ft > 0.68 ? "#1a181c" : "#f06614") };
  },
  pecColor: "#f87620", pecEdge: "#1a181c",
  eyeOpts: { pupilHex: "#14161a", irisHex: "#f48820", glintHex: "#ffffff" },
});
metaOverrides.gongzixiaochou = { lenCm: [7, 11] };

// 2. 透红小丑鱼 (Premnas biaculeatus)
stackOverrides.touhongxiaochou = buildReefFish({
  id: "touhongxiaochou", name: "透红小丑鱼", W: 54, H: 20, L: 24, layerStep: 1.28,
  tailType: "rounded", tailSpan: 6.5, bodyExp: 0.56,
  bodyColor: (u, zNorm) => {
    const base = dorsalVentralColor("#680e16", "#9e1c24", "#c8383a", zNorm);
    const b1 = Math.abs(u - 0.78) < 0.036;
    const b2 = Math.abs(u - 0.47) < 0.038;
    const b3 = Math.abs(u - 0.09) < 0.028;
    if (b1 || b2 || b3) return mixColor("#f4e8c4", "#fffaf0", zNorm);
    return base;
  },
  tailColor: (tu) => mixColor("#78121a", "#a6222a", tu),
  dorsalFn: (u) => (u > 0.16 && u < 0.74 ? { z0: 18, z1: 21.5, color: (ft) => mixColor("#841620", "#b82c34", ft) } : null),
  analFn: (u) => (u > 0.18 && u < 0.52 ? { z0: 3, z1: 6, color: "#8c1822" } : null),
  pecColor: "#9c1e26", pecEdge: "#5e0e14",
});
metaOverrides.touhongxiaochou = { lenCm: [10, 16] };

// 3. 双带小丑鱼 (Amphiprion clarkii)
stackOverrides.shuangdaixiaochou = buildReefFish({
  id: "shuangdaixiaochou", name: "双带小丑鱼", W: 54, H: 20, L: 24, layerStep: 1.28,
  tailType: "forked", tailSpan: 6.8, bodyExp: 0.55,
  bodyColor: (u, zNorm) => {
    if (u > 0.87) return dorsalVentralColor("#c88418", "#f0b428", "#fcd454", zNorm);
    if (Math.abs(u - 0.74) < 0.068 || Math.abs(u - 0.36) < 0.068) return mixColor("#e6ecf2", "#ffffff", zNorm);
    if (u < 0.10) return "#f4c830";
    return dorsalVentralColor("#1c1816", "#342822", "#523c2c", zNorm);
  },
  tailColor: (tu) => mixColor("#e8b824", "#fff088", tu),
  dorsalFn: (u) => (u > 0.15 && u < 0.74 ? { z0: 18, z1: 21.5, color: u < 0.42 && u > 0.30 ? "#ffffff" : "#2e241e" } : null),
  analFn: (u) => (u > 0.18 && u < 0.52 ? { z0: 3, z1: 6, color: "#f0be28" } : null),
  pecColor: "#f2c02c", pecEdge: "#d49818",
});
metaOverrides.shuangdaixiaochou = { lenCm: [8, 13] };

// ============================================================
// 4–7. 吊鱼家族（蓝吊、黄吊、粉蓝吊、纹吊）
// ============================================================
// 4. 蓝吊 (Paracanthurus hepatus) - verify target H/W: [0.55, 0.90]
stackOverrides.landiao = buildReefFish({
  id: "landiao", name: "蓝吊", W: 50, H: 18, L: 26, layerStep: 1.32,
  tailType: "wedge", tailSpan: 7.5, maxHalfZ: 10.2, bodyExp: 0.52,
  bodyColor: (u, zNorm) => {
    const blue = dorsalVentralColor("#1248b8", "#1c66e0", "#3a8af4", zNorm);
    // 经典黑色调色板背纹（含中间宝蓝圆孔）
    const inHole = Math.hypot((u - 0.50) * 1.4, (zNorm - 0.62) * 1.6) < 0.21;
    const inPalette =
      !inHole &&
      ((zNorm > 0.42 && u > 0.12 && u < 0.86 && zNorm < 0.94 && (zNorm > 0.56 || u < 0.36 || u > 0.66)) ||
        (u < 0.18 && zNorm > 0.36 && zNorm < 0.68));
    if (inPalette) return "#141820";
    if (u < 0.15 && zNorm > 0.35 && zNorm < 0.65) return "#f8dc24";
    return blue;
  },
  tailColor: (tu, rz) => (Math.abs(rz) > 0.72 ? "#141820" : mixColor("#f4cc18", "#ffec52", tu)),
  dorsalFn: (u) => (u > 0.14 && u < 0.78 ? { z0: 20, z1: 24, color: (ft) => (ft > 0.68 ? "#141820" : "#1c62dc") } : null),
  analFn: (u) => (u > 0.14 && u < 0.62 ? { z0: 1, z1: 5, color: (ft) => (ft > 0.68 ? "#141820" : "#1c62dc") } : null),
  pecColor: "#f8d828", pecEdge: "#d4a814",
  extraFn: (vc, { xPed, cy, czMid }) => {
    // 尾柄白色手术刀棘
    vc.set(xPed + 2, Math.round(cy - 2), Math.round(czMid), "#f4f8fc");
    vc.set(xPed + 2, Math.round(cy + 2), Math.round(czMid), "#f4f8fc");
  },
});
metaOverrides.landiao = { lenCm: [18, 30] };

// 5. 黄吊 (Zebrasoma flavescens) - 突出尖吻 + 高背鳍
stackOverrides.huangdiao = buildReefFish({
  id: "huangdiao", name: "黄吊", W: 50, H: 18, L: 26, layerStep: 1.32,
  tailType: "wedge", tailSpan: 7.0, maxHalfZ: 10.2, bodyExp: 0.56, snoutTaper: 0.62,
  bodyColor: (u, zNorm) => {
    if (u < 0.08 && Math.abs(zNorm - 0.5) < 0.14) return "#f8fafc"; // 白色尾刺
    return dorsalVentralColor("#d8b010", "#f6d41c", "#ffee68", zNorm);
  },
  tailColor: (tu) => mixColor("#e6c014", "#fff068", tu),
  dorsalFn: (u) => {
    if (u < 0.14 || u > 0.72) return null;
    const h = 4.2 * Math.sin(((u - 0.14) / 0.58) * Math.PI);
    return { z0: 19, z1: 19 + h, color: (ft) => mixColor("#e4bc14", "#fff278", ft) };
  },
  analFn: (u) => {
    if (u < 0.14 || u > 0.62) return null;
    const h = 3.8 * Math.sin(((u - 0.14) / 0.48) * Math.PI);
    return { z0: 6 - h, z1: 6, color: (ft) => mixColor("#e4bc14", "#fff278", ft) };
  },
  pecColor: "#f8dc38", pecEdge: "#d8b010",
  eyeX: 39, eyeZ: 15,
});
metaOverrides.huangdiao = { lenCm: [14, 20] };

// 6. 粉蓝吊 (Acanthurus leucosternon)
stackOverrides.fenlandiao = buildReefFish({
  id: "fenlandiao", name: "粉蓝吊", W: 50, H: 18, L: 26, layerStep: 1.32,
  tailType: "lunate", tailSpan: 7.4, maxHalfZ: 10.0, bodyExp: 0.52,
  bodyColor: (u, zNorm) => {
    if (u > 0.78 && zNorm > 0.28) return "#181c24"; // 黑面罩
    if (u > 0.68 && u <= 0.84 && zNorm <= 0.34) return "#f4f8fc"; // 白喉带
    if (u < 0.12 && zNorm > 0.35 && zNorm < 0.68) return "#f8dc24"; // 黄尾柄
    return dorsalVentralColor("#4ca4d8", "#74c4ec", "#b4e0f6", zNorm);
  },
  tailColor: (tu, rz) => (tu < 0.28 || Math.abs(rz) > 0.78 || tu > 0.86 ? "#181c24" : "#eef6fc"),
  dorsalFn: (u) => (u > 0.12 && u < 0.76 ? { z0: 20, z1: 24.5, color: (ft) => (ft > 0.82 ? "#52a8e4" : "#f8dc24") } : null),
  analFn: (u) => (u > 0.14 && u < 0.64 ? { z0: 1, z1: 5, color: (ft) => (ft > 0.7 ? "#eef6fc" : "#64b8e6") } : null),
  pecColor: "#f8dc38", pecEdge: "#d8b418",
});
metaOverrides.fenlandiao = { lenCm: [16, 24] };

// 7. 纹吊 (Acanthurus lineatus) - 鲜明水平金黄与宝蓝黑边细条纹
stackOverrides.wendiao = buildReefFish({
  id: "wendiao", name: "纹吊", W: 50, H: 18, L: 26, layerStep: 1.30,
  tailType: "lunate", tailSpan: 7.8, maxHalfZ: 9.8, bodyExp: 0.54,
  bodyColor: (u, zNorm) => {
    if (zNorm < 0.30) return dorsalVentralColor("#b4c0d0", "#ccd6e2", "#e4eaf0", zNorm / 0.3);
    const band = Math.floor((zNorm - 0.30) * 18);
    const mod = band % 3;
    if (mod === 0) return "#f6c820";
    if (mod === 1) return "#1c5cd8";
    return "#161e2e";
  },
  tailColor: (tu, rz) => (tu > 0.45 && Math.abs(rz) < 0.55 ? "#4890e8" : "#1c2842"),
  dorsalFn: (u) => (u > 0.12 && u < 0.78 ? { z0: 20, z1: 24, color: (ft) => (ft > 0.65 ? "#2872e8" : "#f4c41c") } : null),
  analFn: (u) => (u > 0.14 && u < 0.62 ? { z0: 1, z1: 5, color: "#7888a4" } : null),
  pecColor: "#f4c828", pecEdge: "#244898",
});
metaOverrides.wendiao = { lenCm: [20, 35] };

// ============================================================
// 8–11. 神仙鱼家族（皇帝、皇后、蓝面、火焰）
// ============================================================
// 8. 皇帝神仙鱼 (Pomacanthus imperator) - verify target H/W: [0.75, 1.25]
stackOverrides.huangdishenxian = buildReefFish({
  id: "huangdishenxian", name: "皇帝神仙鱼", W: 48, H: 18, L: 28, layerStep: 1.42,
  tailType: "rounded", tailSpan: 7.5, maxHalfZ: 11.4, bodyExp: 0.46,
  bodyColor: (u, zNorm) => {
    // 黑色眼带 + 蓝亮边
    if (u > 0.74 && u < 0.88 && zNorm > 0.36 && zNorm < 0.82) return "#141822";
    if (u >= 0.88 && zNorm > 0.30) return dorsalVentralColor("#8ea8c8", "#c4d4e4", "#e4ecf4", zNorm);
    // 鳃盖黑斑
    if (u > 0.58 && u < 0.68 && zNorm < 0.58) return "#181e2c";
    // 斜向金黄与深宝蓝细条纹
    const stripe = Math.floor((zNorm * 16 + u * 5.5)) % 2;
    return stripe === 0 ? "#f4c824" : "#1648a8";
  },
  tailColor: (tu) => mixColor("#e88c14", "#fcd038", tu),
  dorsalFn: (u) => (u > 0.10 && u < 0.78 ? { z0: 22, z1: 27, color: (ft) => (ft > 0.72 ? "#eef6ff" : "#f4c824") } : null),
  analFn: (u) => (u > 0.12 && u < 0.66 ? { z0: 0, z1: 5, color: (ft) => (ft > 0.65 ? "#2878e8" : "#163884") } : null),
  pecColor: "#e8a820", pecEdge: "#183880",
});
metaOverrides.huangdishenxian = { lenCm: [25, 40] };

// 9. 皇后神仙鱼 (Holacanthus ciliaris) - 蓝环皇冠 + 蓝绿金黄渐变 + 长拖尾鳍丝
stackOverrides.huanghoushenxian = buildReefFish({
  id: "huanghoushenxian", name: "皇后神仙鱼", W: 48, H: 18, L: 28, layerStep: 1.42,
  tailType: "rounded", tailSpan: 7.2, maxHalfZ: 11.2, bodyExp: 0.46,
  bodyColor: (u, zNorm) => {
    // 额顶标志蓝环黑心皇冠
    const crownD = Math.hypot((u - 0.76) * 2.2, (zNorm - 0.84) * 2.2);
    if (crownD < 0.16) return "#142444";
    if (crownD < 0.27) return "#28a8ff";
    const base = dorsalVentralColor("#1c7894", "#38a89c", "#f4c830", zNorm);
    return hash3(Math.round(u * 40), 0, Math.round(zNorm * 24), 19) < 0.26 ? mixColor(base, "#f8d840", 0.55) : base;
  },
  tailColor: (tu) => mixColor("#f0be20", "#ffe858", tu),
  dorsalFn: (u) => {
    if (u < 0.06 || u > 0.76) return null;
    const h = u < 0.28 ? 5.5 : 4.0;
    return { z0: 22, z1: 22 + h, color: (ft) => (ft > 0.72 ? "#28a8ff" : "#e8b428") };
  },
  analFn: (u) => (u > 0.08 && u < 0.64 ? { z0: 0, z1: 5.5, color: (ft) => (ft > 0.7 ? "#28a8ff" : "#e89828") } : null),
  pecColor: "#f8d030", pecEdge: "#d49818",
});
metaOverrides.huanghoushenxian = { lenCm: [25, 45] };

// 10. 蓝面神仙鱼 (Pomacanthus xanthometopon)
stackOverrides.lanmianshenxian = buildReefFish({
  id: "lanmianshenxian", name: "蓝面神仙鱼", W: 48, H: 18, L: 28, layerStep: 1.42,
  tailType: "rounded", tailSpan: 7.2, maxHalfZ: 11.2, bodyExp: 0.46,
  bodyColor: (u, zNorm) => {
    // 金黄面罩 + 宝蓝网纹
    if (u > 0.72) {
      const mesh = (Math.round(u * 42) + Math.round(zNorm * 26)) % 3 === 0;
      return mesh ? "#1c68e4" : "#f6cc24";
    }
    if (u > 0.60 && zNorm < 0.45) return "#1c68e4";
    // 米白体侧带浅蓝鳞心
    const scale = ((Math.round(u * 38) % 2 === 0) && (Math.round(zNorm * 24) % 2 === 0));
    return scale ? "#74a8e4" : dorsalVentralColor("#c8d6e4", "#e4eaf2", "#f4f6f8", zNorm);
  },
  tailColor: (tu) => (tu > 0.85 ? "#1c68e4" : mixColor("#f0be20", "#ffe448", tu)),
  dorsalFn: (u) => {
    if (u < 0.10 || u > 0.76) return null;
    // 背鳍后部黑眼斑
    return {
      z0: 22, z1: 27,
      color: (ft, uu) => (uu > 0.16 && uu < 0.30 && ft < 0.65 ? "#141822" : ft > 0.78 ? "#2884f0" : "#f4c824"),
    };
  },
  analFn: (u) => (u > 0.12 && u < 0.62 ? { z0: 0, z1: 5, color: (ft) => (ft > 0.7 ? "#2884f0" : "#f0be24") } : null),
  pecColor: "#f8d428", pecEdge: "#d49c14",
});
metaOverrides.lanmianshenxian = { lenCm: [25, 38] };

// 11. 火焰神仙鱼 (Centropyge loricula) - 火红橙体 + 4-5黑竖纹 + 背臀鳍后缘宝蓝（非纯蓝尾！）
stackOverrides.huoyanshenxian = buildReefFish({
  id: "huoyanshenxian", name: "火焰神仙鱼", W: 52, H: 18, L: 24, layerStep: 1.30,
  tailType: "rounded", tailSpan: 6.4, maxHalfZ: 9.2, bodyExp: 0.50,
  bodyColor: (u, zNorm) => {
    const base = dorsalVentralColor("#c82410", "#f44418", "#ff7828", zNorm);
    const bars = [0.34, 0.48, 0.62, 0.76];
    for (const bx of bars) {
      if (Math.abs(u - bx) < 0.044 && zNorm > 0.16 && zNorm < 0.92) return "#18161a";
    }
    return base;
  },
  tailColor: (tu) => mixColor("#ec4418", "#ff7828", tu),
  dorsalFn: (u) => (u > 0.12 && u < 0.78 ? { z0: 18, z1: 22.5, color: (ft, uu) => (uu < 0.34 || ft > 0.72 ? "#1c5ce4" : "#f44418") } : null),
  analFn: (u) => (u > 0.12 && u < 0.62 ? { z0: 1, z1: 5, color: (ft, uu) => (uu < 0.34 || ft > 0.72 ? "#1c5ce4" : "#f44418") } : null),
  pecColor: "#ff7224", pecEdge: "#d43210",
});
metaOverrides.huoyanshenxian = { lenCm: [8, 12] };

// ============================================================
// 12–15. 蝴蝶鱼与关刀/镰鱼（人字蝶、月眉蝶、关刀鱼、镰鱼）
// ============================================================
// 12. 人字蝶 (Chaetodon auriga) - verify target H/W: [0.75, 1.25]
stackOverrides.renzidie = buildReefFish({
  id: "renzidie", name: "人字蝶", W: 48, H: 18, L: 28, layerStep: 1.42,
  tailType: "wedge", tailSpan: 6.4, maxHalfZ: 11.2, bodyExp: 0.50, snoutTaper: 0.55,
  bodyColor: (u, zNorm) => {
    if (u > 0.74 && u < 0.87) return "#16181c"; // 黑色过眼带
    if (u < 0.42 && zNorm > 0.35 - u * 0.4) return dorsalVentralColor("#e8b814", "#fcd424", "#fff064", zNorm);
    // 雪白体侧 + 斜向人字黑细纹
    const chevron = zNorm > 0.52
      ? Math.abs(((u * 14 - zNorm * 10) % 1 + 1) % 1 - 0.5) < 0.12
      : Math.abs(((u * 14 + zNorm * 10) % 1 + 1) % 1 - 0.5) < 0.12;
    return chevron && u > 0.25 && u < 0.74 ? "#363c46" : "#f2f6fa";
  },
  tailColor: (tu) => (tu > 0.8 ? "#f2f6fa" : "#f8d420"),
  dorsalFn: (u) => {
    if (u < 0.10 || u > 0.76) return null;
    return {
      z0: 21, z1: 27,
      color: (ft, uu) => {
        if (Math.hypot((uu - 0.24) * 3.5, (ft - 0.45) * 2.2) < 0.32) return "#14161a"; // 后背眼斑
        return uu < 0.50 ? "#fcd424" : "#eef4f8";
      },
    };
  },
  analFn: (u) => (u > 0.12 && u < 0.62 ? { z0: 0, z1: 5.5, color: "#f8d420" } : null),
  pecColor: "#e8eef4", pecEdge: "#b8c8d8",
});
metaOverrides.renzidie = { lenCm: [14, 22] };

// 13. 月眉蝶 (Chaetodon lunula)
stackOverrides.yuemeidie = buildReefFish({
  id: "yuemeidie", name: "月眉蝶", W: 48, H: 18, L: 28, layerStep: 1.42,
  tailType: "wedge", tailSpan: 6.4, maxHalfZ: 11.2, bodyExp: 0.50, snoutTaper: 0.52,
  bodyColor: (u, zNorm) => {
    if (u > 0.76 && u < 0.88 && zNorm > 0.22 && zNorm < 0.84) return "#14161a"; // 黑眼罩
    if (u > 0.67 && u <= 0.76 && zNorm > 0.28 && zNorm < 0.88) return "#f8fafc"; // 洁白月牙后颈带
    if (u > 0.58 && u <= 0.67 && zNorm > 0.48) return "#1c1e24";
    if (u < 0.14 && zNorm > 0.30 && zNorm < 0.72) return "#16181e"; // 尾柄黑楔斑
    return dorsalVentralColor("#d88e10", "#f4b81c", "#fde04c", zNorm);
  },
  tailColor: (tu) => (tu > 0.72 ? "#1a1c22" : "#f6c824"),
  dorsalFn: (u) => (u > 0.12 && u < 0.76 ? { z0: 21, z1: 26.5, color: (ft) => (ft > 0.76 ? "#181a20" : "#f4b81c") } : null),
  analFn: (u) => (u > 0.12 && u < 0.62 ? { z0: 0, z1: 5.5, color: (ft) => (ft > 0.76 ? "#181a20" : "#f4b81c") } : null),
  pecColor: "#f8d440", pecEdge: "#d49814",
});
metaOverrides.yuemeidie = { lenCm: [14, 20] };

// 14. 关刀鱼 (Heniochus acuminatus) - verify target H/W: [0.82, 1.35]
stackOverrides.guandaoyu = buildReefFish({
  id: "guandaoyu", name: "关刀鱼", W: 48, H: 18, L: 30, layerStep: 1.44,
  tailType: "wedge", tailSpan: 6.0, czMid: 12.5, maxHalfZ: 10.2, bodyExp: 0.48, snoutTaper: 0.55,
  bodyColor: (u, zNorm) => {
    // 两条斜向 jet-black 宽带 + 雪白体侧
    const b1 = u + zNorm * 0.18;
    if (b1 > 0.78 && b1 < 0.96) return "#16181e";
    if (b1 > 0.36 && b1 < 0.56) return "#16181e";
    if (u < 0.24 && zNorm > 0.52) return "#f6d024";
    return mixColor("#e6edf4", "#ffffff", zNorm);
  },
  tailColor: (tu) => mixColor("#eec018", "#ffe448", tu),
  dorsalFn: (u) => {
    if (u < 0.12 || u > 0.72) return null;
    // 标志性超长雪白飘逸关刀背鳍丝
    if (u > 0.54) {
      return { z0: 21, z1: 29, color: "#ffffff" };
    }
    const whipZ = 28 - (0.54 - u) * 7.5;
    return {
      z0: 21, z1: Math.max(24, whipZ),
      color: (ft, uu) => (ft > 0.58 && uu > 0.22 ? "#ffffff" : "#f6d024"),
    };
  },
  analFn: (u) => (u > 0.16 && u < 0.56 ? { z0: 0, z1: 4.5, color: (ft, uu) => (uu < 0.36 ? "#16181e" : "#eef4f8") } : null),
  pecColor: "#f6d028", pecEdge: "#d4a814",
});
metaOverrides.guandaoyu = { lenCm: [15, 25] };

// 15. 镰鱼 / 海神像 (Zanclus cornutus) - 长尖吻橙斑 + 超长白鳍丝 + 黑尾
stackOverrides.lianyu2 = buildReefFish({
  id: "lianyu2", name: "镰鱼", W: 50, H: 18, L: 30, layerStep: 1.44,
  tailType: "lunate", tailSpan: 7.0, czMid: 12.5, maxHalfZ: 10.2, bodyExp: 0.48, snoutTaper: 0.68,
  bodyColor: (u, zNorm) => {
    if (u > 0.88 && zNorm > 0.42 && zNorm < 0.68) return "#f47818"; // 吻背橙鞍斑
    if (u > 0.82) return "#f4f8fc";
    if (u > 0.58 && u <= 0.82) return "#14161c"; // 第一宽黑带
    if (u > 0.32 && u <= 0.58) return u > 0.46 ? "#f8fafc" : "#f6d024"; // 白+金黄中区
    if (u > 0.12 && u <= 0.32) return "#14161c"; // 第二黑带
    return "#f8fafc";
  },
  tailColor: () => "#14161c",
  dorsalFn: (u) => {
    if (u < 0.12 || u > 0.72) return null;
    const zTop = u > 0.56 ? 29 : Math.max(23, 29 - (0.56 - u) * 9);
    return { z0: 21, z1: zTop, color: (ft) => (ft > 0.4 ? "#ffffff" : "#f6d024") };
  },
  analFn: (u) => (u > 0.16 && u < 0.56 ? { z0: 0, z1: 4.5, color: "#14161c" } : null),
  pecColor: "#e8eef4", pecEdge: "#181a20",
});
metaOverrides.lianyu2 = { lenCm: [16, 22] };

// ============================================================
// 16. 狮子鱼 (Pterois volitans) - verify target H/W: [0.68, 1.15]
// 分离放射状羽状背鳍长棘 + 宽大孔雀开屏胸鳍 + 0边缘裁切
// ============================================================
stackOverrides.shiziyu = (() => {
  const W = 62, H = 40, L = 30;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.38 });

  // 躯干 (x=14..52, cz=11)
  for (let x = 14; x <= 52; x++) {
    const u = (x - 14) / 38;
    const hz = 2.0 + 5.2 * Math.pow(Math.sin(Math.pow(u, 0.75) * Math.PI), 0.55);
    const hy = 1.6 + 4.4 * Math.pow(Math.sin(Math.pow(u, 0.7) * Math.PI), 0.55);
    const cz = 11.5;
    for (let z = Math.floor(cz - hz); z <= Math.ceil(cz + hz); z++) {
      const nz = (z - cz) / Math.max(0.5, hz);
      if (Math.abs(nz) > 1) continue;
      const ys = hy * Math.sqrt(Math.max(0, 1 - nz * nz));
      for (let y = Math.floor(cy - ys); y <= Math.ceil(cy + ys); y++) {
        const stripe = Math.floor((x - 14) / 2.6) % 2;
        const col = stripe === 0
          ? dorsalVentralColor("#681414", "#9e2420", "#c44438", (nz + 1) * 0.5)
          : dorsalVentralColor("#d4c8b8", "#efe8dc", "#fcfaf4", (nz + 1) * 0.5);
        vc.set(x, y, z, col);
      }
    }
  }
  // 透明斑点尾鳍 (x=4..15)
  for (let x = 4; x <= 15; x++) {
    const tu = (15 - x) / 11;
    const span = 2.0 + tu * 5.2;
    for (let z = Math.round(11.5 - span); z <= Math.round(11.5 + span); z++) {
      const dot = ((x + z) % 3 === 0) && hash3(x, 0, z, 7) < 0.55;
      vc.set(x, Math.round(cy), z, dot ? "#3a2220" : "#e6e2da");
    }
  }
  // 11 根独立放射羽状背鳍长棘（根根分明，绝不成实心方块！）
  const spineXs = [22, 25, 28, 31, 34, 37, 40, 43, 46];
  for (let i = 0; i < spineXs.length; i++) {
    const sx = spineXs[i];
    const t = i / (spineXs.length - 1);
    const height = 10 + 4.5 * Math.sin(t * Math.PI);
    const lean = -3.5 + t * 5.5;
    for (let s = 0; s <= 14; s++) {
      const f = s / 14;
      const px = Math.round(sx + lean * f);
      const pz = Math.round(15 + height * f);
      if (pz >= L - 1) continue;
      const banded = Math.floor(f * 6) % 2 === 0 ? "#8e1c1a" : "#f8f4ec";
      vc.set(px, Math.round(cy), pz, banded);
      if (f < 0.55) vc.set(px - 1, Math.round(cy), pz, "#e8ddd0");
    }
  }
  // 左右对称华丽羽状大胸鳍（留足 y 边距 [2..37] 零裁切！）
  for (const side of [-1, 1]) {
    for (let ray = 0; ray < 6; ray++) {
      const ang = -0.35 + ray * 0.22;
      const len = 11.5 + (ray < 3 ? ray * 1.2 : (5 - ray) * 1.2);
      for (let s = 0; s <= 14; s++) {
        const f = s / 14;
        const rx = Math.round(41 - Math.cos(ang) * len * f * 0.65);
        const ry = Math.round(cy + side * (3.2 + len * f));
        const rz = Math.round(11.5 + Math.sin(ang) * 4.5 * f - f * 1.5);
        const c = Math.floor(f * 5) % 2 === 0 ? "#96201c" : "#f6efe4";
        vc.set(rx, ry, rz, c);
        if (f < 0.7) vc.set(rx, ry, rz - 1, mixColor(c, "#d8c4b4", 0.35));
      }
    }
  }
  // 臀鳍
  for (let x = 18; x <= 32; x++) {
    for (let z = 3; z <= 7; z++) {
      vc.set(x, Math.round(cy), z, (x + z) % 3 === 0 ? "#6a1816" : "#eae2d6");
    }
  }
  // 眼上触角与眼
  vc.set(47, Math.round(cy - 2), 16, "#8e1c1a");
  vc.set(47, Math.round(cy + 2), 16, "#8e1c1a");
  vc.drawEye(46, 13, { pupilHex: "#141418", irisHex: "#f0c858", glintHex: "#ffffff" });

  return vc.toStack({ id: "shiziyu", name: "狮子鱼", category: "近海", region: "global", group: "珊瑚礁" });
})();
metaOverrides.shiziyu = { lenCm: [20, 38] };
locomotionOverrides.shiziyu = { locomotion: "RIGID_FIN_FISH", waterLayer: "mid" };

// ============================================================
// 17–19. 海马与海龙（线纹海马、草海龙、叶海龙）
// ============================================================
// 17. 线纹海马 (Hippocampus erectus) - verify target H/W: [1.45, 2.30]
stackOverrides.haima = (() => {
  const W = 34, H = 20, L = 30;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.48 });

  // 经典 S 形直立脊柱 + 卷曲缠绕尾
  const spine = [
    [22, cy, 4], [25, cy, 3], [26, cy, 6], [23, cy, 8],
    [18, cy, 9], [16, cy, 13], [17, cy, 17], [15, cy, 21],
    [17, cy, 25], [21, cy, 26],
  ];
  drawTube(vc, spine, (u) => {
    if (u < 0.35) return [1.1 + u * 2.5, 1.1 + u * 2.2, 1.0 + u * 1.5]; // 卷尾渐粗
    if (u < 0.72) return [3.4, 2.8, 2.4]; // 鼓腹胸腔
    if (u < 0.88) return [2.1, 1.8, 1.8]; // 优雅颈弯
    return [2.7, 2.3, 2.3]; // 马头
  }, (x, y, z, u, nx, ny, nz) => {
    const ring = (Math.round(z) % 2 === 0) ? 0.88 : 1.04;
    const base = dorsalVentralColor("#8e5e18", "#d49c34", "#f4d478", clamp((nx + 1) * 0.5, 0, 1));
    return shadeColor(base, ring);
  });

  // 管状长吻（向右伸出）
  drawTube(vc, [[21, cy, 25.5], [32, cy, 24.5]], [1.3, 1.0, 1.0], "#d49c34");
  vc.fillEllipsoid(32.5, cy, 24.5, 1.3, 1.1, 1.2, "#f0c858");
  // 头顶皇冠棘 (coronet)
  vc.set(17, Math.round(cy), 28, "#f0c858");
  vc.set(18, Math.round(cy), 29, "#f8dc78");
  vc.set(19, Math.round(cy), 28, "#d49c34");
  // 背部半透明小背鳍
  for (let z = 14; z <= 19; z++) {
    for (let x = 11; x <= 14; x++) {
      vc.set(x, Math.round(cy), z, x === 11 ? "#f8e8a8" : "#d8b468");
    }
  }
  vc.drawEye(21, 26, { pupilHex: "#141418", irisHex: "#f8dc78", glintHex: "#ffffff" });

  return vc.toStack({ id: "haima", name: "线纹海马", category: "近海", region: "global", group: "珊瑚礁" });
})();
metaOverrides.haima = { lenCm: [10, 18] };
locomotionOverrides.haima = { locomotion: "SEAHORSE_UPRIGHT", waterLayer: "mid" };

// 18. 草海龙 (Phyllopteryx taeniolatus) - 红黄紫斑驳修长拱身 + 紫红叶片附肢
stackOverrides.caohailong = (() => {
  const W = 46, H = 22, L = 30;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.44 });
  const spine = [
    [6, cy, 5], [11, cy, 8], [16, cy, 12], [20, cy, 17],
    [23, cy, 22], [26, cy, 25], [31, cy, 25], [39, cy, 24],
  ];
  drawTube(vc, spine, (u) => {
    if (u < 0.35) return [1.3, 1.2, 1.1];
    if (u < 0.65) return [3.0, 2.3, 2.4];
    if (u < 0.82) return [1.9, 1.7, 1.7];
    return [1.2, 1.1, 1.0]; // 细长管吻
  }, (x, y, z, u) => {
    const spot = hash3(x, y, z, 23) < 0.22;
    if (spot) return "#f8d438";
    return u < 0.5 ? mixColor("#8e2868", "#d84828", u * 2) : mixColor("#d84828", "#e87828", (u - 0.5) * 2);
  });
  // 紫红草叶状附肢
  const leaves = [
    [[14, cy, 10], [10, cy - 3, 6]], [[14, cy, 10], [10, cy + 3, 6]],
    [[20, cy, 18], [15, cy - 3, 22]], [[20, cy, 18], [15, cy + 3, 22]],
    [[24, cy, 24], [22, cy, 28]], [[21, cy, 14], [25, cy - 3, 10]],
    [[21, cy, 14], [25, cy + 3, 10]],
  ];
  for (const pts of leaves) {
    drawTube(vc, pts, [1.2, 1.0, 1.0], (x, y, z, u) => mixColor("#682068", "#b83878", u));
  }
  vc.drawEye(28, 25, { pupilHex: "#141418", irisHex: "#f8d438", glintHex: "#ffffff" });
  return vc.toStack({ id: "caohailong", name: "草海龙", category: "近海", region: "global", group: "珊瑚礁" });
})();
metaOverrides.caohailong = { lenCm: [25, 45] };
locomotionOverrides.caohailong = { locomotion: "SEAHORSE_UPRIGHT", waterLayer: "mid" };

// 19. 叶海龙 (Phycodurus eques) - 金黄翠绿海藻伪装叶片
stackOverrides.yehailong = (() => {
  const W = 46, H = 24, L = 30;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.44 });
  const spine = [
    [7, cy, 6], [12, cy, 9], [17, cy, 13], [21, cy, 18],
    [24, cy, 22], [27, cy, 25], [32, cy, 25], [39, cy, 24],
  ];
  drawTube(vc, spine, (u) => {
    if (u < 0.35) return [1.3, 1.2, 1.1];
    if (u < 0.65) return [2.8, 2.2, 2.3];
    if (u < 0.82) return [1.9, 1.7, 1.7];
    return [1.1, 1.0, 1.0];
  }, (x, y, z, u) => dorsalVentralColor("#5c7e22", "#9cb838", "#d8d85c", u));
  // 丰茂飘逸海藻叶附肢（留足边距零裁切）
  const fronds = [
    [[11, cy, 8], [6, cy - 4, 4]], [[11, cy, 8], [6, cy + 4, 4]],
    [[17, cy, 14], [11, cy - 5, 19]], [[17, cy, 14], [11, cy + 5, 19]],
    [[21, cy, 19], [15, cy - 4, 25]], [[21, cy, 19], [15, cy + 4, 25]],
    [[24, cy, 23], [21, cy, 28]], [[22, cy, 15], [27, cy - 5, 11]],
    [[22, cy, 15], [27, cy + 5, 11]], [[26, cy, 23], [30, cy - 4, 19]],
    [[26, cy, 23], [30, cy + 4, 19]],
  ];
  for (const pts of fronds) {
    drawTube(vc, pts, [1.5, 1.2, 1.1], (x, y, z, u) => mixColor("#487820", "#a8d048", u));
  }
  vc.drawEye(29, 25, { pupilHex: "#141418", irisHex: "#f0e468", glintHex: "#ffffff" });
  return vc.toStack({ id: "yehailong", name: "叶海龙", category: "近海", region: "global", group: "珊瑚礁" });
})();
metaOverrides.yehailong = { lenCm: [25, 38] };
locomotionOverrides.yehailong = { locomotion: "SEAHORSE_UPRIGHT", waterLayer: "mid" };

// ============================================================
// 20–22. 箱鲀与刺豚（黄色箱鲀、牛角箱鲀、六斑刺豚）
// ============================================================
// 20. 黄色箱鲀 (Ostracion cubicus) - verify target H/W: [0.55, 0.90]
stackOverrides.huangxiangtun = (() => {
  const W = 44, H = 24, L = 24;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.30 });
  // 圆角立方箱体 (x=14..38, y=5..18, z=4..19)
  for (let z = 4; z <= 19; z++) {
    const nz = (z - 11.5) / 7.8;
    for (let y = 5; y <= 18; y++) {
      const ny = (y - cy) / 6.8;
      for (let x = 14; x <= 38; x++) {
        const nx = (x - 26) / 12.2;
        if (Math.pow(Math.abs(nx), 3.4) + Math.pow(Math.abs(ny), 3.4) + Math.pow(Math.abs(nz), 3.4) <= 1.0) {
          let col = dorsalVentralColor("#cfa214", "#f4cc22", "#ffe860", (nz + 1) * 0.5);
          // 经典黑边白圆点
          if (((x - 16) % 5 === 0) && ((z - 6) % 5 === 0)) col = "#181a1e";
          else if (((x - 16) % 5 === 1) && ((z - 6) % 5 === 0)) col = "#f4f6f8";
          vc.set(x, y, z, col);
        }
      }
    }
  }
  // 嘟嘴吻部
  vc.fillEllipsoid(39, cy, 10, 2.0, 2.0, 1.8, "#f0b818");
  // 小圆尾鳍 + 小背鳍 + 胸鳍
  vc.fillEllipsoid(9, cy, 11.5, 4.5, 1.0, 4.0, "#f4d038");
  vc.fillEllipsoid(18, cy, 20.5, 3.0, 0.8, 2.2, "#f4d038");
  vc.fillEllipsoid(28, 3, 10, 2.8, 1.2, 2.2, "#f8dc48");
  vc.fillEllipsoid(28, H - 4, 10, 2.8, 1.2, 2.2, "#f8dc48");
  vc.drawEye(35, 15, { pupilHex: "#14161a", irisHex: "#ffffff", glintHex: "#ffffff" });
  return vc.toStack({ id: "huangxiangtun", name: "黄色箱鲀", category: "近海", region: "global", group: "珊瑚礁" });
})();
metaOverrides.huangxiangtun = { lenCm: [12, 35] };
locomotionOverrides.huangxiangtun = { locomotion: "RIGID_FIN_FISH", waterLayer: "mid" };

// 21. 牛角箱鲀 (Lactoria cornuta) - 明显额前双长角 + 尾后双角 + 长扫帚尾
stackOverrides.niujiaoxiangtun = (() => {
  const W = 50, H = 24, L = 24;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.28 });
  for (let z = 4; z <= 19; z++) {
    const nz = (z - 11.5) / 7.6;
    for (let y = 5; y <= 18; y++) {
      const ny = (y - cy) / 6.6;
      for (let x = 16; x <= 39; x++) {
        const nx = (x - 27.5) / 11.8;
        if (Math.pow(Math.abs(nx), 3.2) + Math.pow(Math.abs(ny), 3.2) + Math.pow(Math.abs(nz), 3.2) <= 1.0) {
          let col = dorsalVentralColor("#a88624", "#d8b43c", "#f4dc74", (nz + 1) * 0.5);
          if (((x + z) % 5 === 0) && hash3(x, y, z, 31) < 0.28) col = "#88c4d8"; // 淡蓝白六角纹点
          vc.set(x, y, z, col);
        }
      }
    }
  }
  // 额前双牛角
  drawTube(vc, [[37, cy - 3.5, 17], [46, cy - 5, 19.5]], [1.3, 1.0, 1.0], "#e8d488");
  drawTube(vc, [[37, cy + 3.5, 17], [46, cy + 5, 19.5]], [1.3, 1.0, 1.0], "#e8d488");
  // 腹后双棘角
  drawTube(vc, [[18, cy - 3.5, 6], [11, cy - 4.5, 4.5]], [1.1, 0.9, 0.9], "#c8b068");
  drawTube(vc, [[18, cy + 3.5, 6], [11, cy + 4.5, 4.5]], [1.1, 0.9, 0.9], "#c8b068");
  // 修长尾鳍 + 胸鳍
  vc.fillEllipsoid(8, cy, 11.5, 7.0, 1.0, 3.8, "#d8b848");
  vc.fillEllipsoid(30, 3, 10, 2.8, 1.2, 2.0, "#e4c458");
  vc.fillEllipsoid(30, H - 4, 10, 2.8, 1.2, 2.0, "#e4c458");
  vc.drawEye(36, 15, { pupilHex: "#14161a", irisHex: "#f4e8b8", glintHex: "#ffffff" });
  return vc.toStack({ id: "niujiaoxiangtun", name: "牛角箱鲀", category: "近海", region: "global", group: "珊瑚礁" });
})();
metaOverrides.niujiaoxiangtun = { lenCm: [18, 40] };
locomotionOverrides.niujiaoxiangtun = { locomotion: "RIGID_FIN_FISH", waterLayer: "mid" };

// 22. 六斑刺豚 (Diodon holocanthus) - verify target H/W: [0.55, 0.95]
stackOverrides.citun = (() => {
  const W = 50, H = 34, L = 26;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.26 });
  vc.fillEllipsoid(28, cy, 13, 15, 11.5, 9.8, (x, y, z, nx, ny, nz) => {
    const zNorm = (nz + 1) * 0.5;
    if (zNorm < 0.36) return mixColor("#e4dcc8", "#faf6ec", 1 - zNorm / 0.36);
    // 标志性六块深褐大斑 + 细黑斑点
    const blotch =
      (Math.hypot(nx - 0.35, nz - 0.55) < 0.32) ||
      (Math.hypot(nx + 0.08, nz - 0.65) < 0.32) ||
      (Math.hypot(nx + 0.45, nz - 0.45) < 0.28);
    if (blotch) return "#544028";
    if (hash3(x, y, z, 41) < 0.10) return "#2e2418";
    return dorsalVentralColor("#7e6644", "#b89c70", "#e8dcc4", zNorm);
  });
  // 周身短刺
  const spines = [
    [28, cy, 24], [22, cy - 6, 22], [22, cy + 6, 22], [34, cy - 6, 22], [34, cy + 6, 22],
    [28, cy - 12, 13], [28, cy + 12, 13], [20, cy - 11, 13], [20, cy + 11, 13],
    [35, cy - 10, 14], [35, cy + 10, 14], [28, cy - 7, 4], [28, cy + 7, 4],
  ];
  for (const [sx, sy, sz] of spines) vc.fillEllipsoid(sx, sy, sz, 1.3, 1.3, 1.3, "#f4ecdc");
  // 圆尾鳍 + 胸鳍
  vc.fillEllipsoid(9, cy, 13, 5.0, 1.1, 4.5, "#d8caa8");
  vc.fillEllipsoid(33, 4, 11, 3.2, 1.4, 2.8, "#d8caa8");
  vc.fillEllipsoid(33, H - 5, 11, 3.2, 1.4, 2.8, "#d8caa8");
  vc.drawEye(39, 16, { pupilHex: "#14161a", irisHex: "#d8c494", glintHex: "#ffffff", size: 2 });
  return vc.toStack({ id: "citun", name: "六斑刺豚", category: "近海", region: "global", group: "珊瑚礁" });
})();
metaOverrides.citun = { lenCm: [20, 45] };
locomotionOverrides.citun = { locomotion: "RIGID_FIN_FISH", waterLayer: "mid" };

// ============================================================
// 23–25. 鳗鳝类（花园鳗、绿海鳝、五彩鳗）
// ============================================================
function buildEel(spec) {
  const W = spec.W || 88, H = spec.H || 28, L = spec.L || 18;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: spec.layerStep || 0.80 });
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const x = 4 + u * (W - 9);
    const y = cy + Math.sin(u * Math.PI * (spec.waves || 1.6)) * (spec.ampY || 4.2);
    const z = 8.5 + Math.sin(u * Math.PI * 1.2) * (spec.ampZ || 1.2);
    pts.push([x, y, z]);
  }
  drawTube(vc, pts, (u) => {
    const r = (spec.baseR || 2.6) * (0.35 + 0.65 * Math.pow(Math.sin(Math.pow(u, 0.55) * Math.PI * 0.88 + 0.12), 0.45));
    return [r * 1.1, r, r * (spec.zScale || 1.15)];
  }, (x, y, z, u, nx, ny, nz) => spec.colorFn(u, (nz + 1) * 0.5, x, y, z));

  if (spec.dorsalCrest) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0, z0] = pts[i];
      const [x1, y1, z1] = pts[i + 1];
      const steps = 6;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const u = (i + t) / (pts.length - 1);
        if (u > 0.94) continue;
        const px = Math.round(x0 + (x1 - x0) * t);
        const py = Math.round(y0 + (y1 - y0) * t);
        const pz = Math.round(z0 + (z1 - z0) * t);
        for (let dz = 2; dz <= (spec.crestH || 4); dz++) {
          vc.set(px, py, pz + dz, spec.crestColor(u, dz));
        }
      }
    }
  }
  if (spec.extraFn) spec.extraFn(vc, pts);
  const head = pts[pts.length - 1];
  vc.drawEye(head[0] - 2, head[2] + 1, spec.eyeOpts || { pupilHex: "#14161a", irisHex: "#e8d470", glintHex: "#ffffff" });
  return vc.toStack({ id: spec.id, name: spec.name, category: "近海", region: "global", group: "珊瑚礁" });
}

// 23. 花园鳗 (Heteroconger hassi) - 雪白细长体 + 密集黑芝麻斑点 + 3处大黑斑
stackOverrides.huayuanman = buildEel({
  id: "huayuanman", name: "花园鳗", baseR: 2.1, ampY: 3.5,
  colorFn: (u, zNorm, x, y, z) => {
    if (Math.abs(u - 0.86) < 0.035 || Math.abs(u - 0.56) < 0.035 || Math.abs(u - 0.28) < 0.03) return "#1c2026";
    if (hash3(x, y, z, 53) < 0.18) return "#2c343e";
    return dorsalVentralColor("#d4dce4", "#eef2f6", "#ffffff", zNorm);
  },
  eyeOpts: { pupilHex: "#101216", irisHex: "#ffffff", glintHex: "#ffffff" },
});
metaOverrides.huayuanman = { lenCm: [25, 40] };
locomotionOverrides.huayuanman = { locomotion: "GARDEN_EEL", waterLayer: "bottom" };

// 24. 绿海鳝 (Gymnothorax funebris) - 壮硕翠绿橄榄体 + 连续背鳍嵴
stackOverrides.lvhaishan = buildEel({
  id: "lvhaishan", name: "绿海鳝", baseR: 3.2, ampY: 4.5, dorsalCrest: true, crestH: 4,
  colorFn: (u, zNorm, x, y, z) => {
    const base = dorsalVentralColor("#28521c", "#487c2c", "#74a448", zNorm);
    return hash3(x, y, z, 61) < 0.18 ? shadeColor(base, 0.82) : base;
  },
  crestColor: () => "#588c34",
  eyeOpts: { pupilHex: "#14161a", irisHex: "#f0d848", glintHex: "#ffffff" },
});
metaOverrides.lvhaishan = { lenCm: [100, 200] };
locomotionOverrides.lvhaishan = { locomotion: "EEL_ANGUILIFORM", waterLayer: "bottom" };

// 25. 五彩鳗 (Rhinomuraena quaesita) - 电光宝蓝丝带 + 亮金黄高背鳍 + 吻端黄叶鼻瓣
stackOverrides.wucaiman = buildEel({
  id: "wucaiman", name: "五彩鳗", baseR: 2.3, ampY: 4.8, dorsalCrest: true, crestH: 5,
  colorFn: (u, zNorm) => {
    if (u > 0.92 && zNorm < 0.5) return "#f8d420"; // 下颌亮黄
    return dorsalVentralColor("#1038a8", "#1c62e8", "#3c88ff", zNorm);
  },
  crestColor: () => "#f8d420",
  extraFn: (vc, pts) => {
    const [hx, hy, hz] = pts[pts.length - 1];
    vc.fillEllipsoid(hx + 2, hy - 1.5, hz + 1.5, 1.5, 1.0, 1.4, "#f8d420");
    vc.fillEllipsoid(hx + 2, hy + 1.5, hz + 1.5, 1.5, 1.0, 1.4, "#f8d420");
  },
});
metaOverrides.wucaiman = { lenCm: [60, 110] };
locomotionOverrides.wucaiman = { locomotion: "EEL_ANGUILIFORM", waterLayer: "bottom" };

// ============================================================
// 26–40. 珊瑚礁明星鱼群（麒麟鱼、青魔、三点白、紫雷达、清洁鱼、炮弹、石美人、狐狸、鹦嘴、圆燕、草莓、红火、大帆吊、黄金参）
// ============================================================
// 26. 麒麟鱼 / 花斑连鳍䲗 (Synchiropus splendidus) - 迷幻电蓝橙绿迷宫纹 + 宽大扇形胸鳍 + 底层悬停
stackOverrides.qilinyu = buildReefFish({
  id: "qilinyu", name: "麒麟鱼", W: 58, H: 24, L: 20, layerStep: 1.08,
  tailType: "rounded", tailSpan: 5.2, maxHalfZ: 6.2, maxHalfY: 5.6, bodyExp: 0.60,
  bodyColor: (u, zNorm, ny, x, y, z) => {
    const wave = Math.sin(u * 26 + zNorm * 9) + Math.cos(u * 18 - zNorm * 14);
    if (wave > 0.72) return "#1874f4"; // 电光蓝
    if (wave > 0.15) return "#182438"; // 细黑镶边
    if (wave > -0.55) return "#f46c1c"; // 鲜橙
    return "#28b868"; // 翠绿
  },
  tailColor: (tu, rz) => (Math.abs(rz) > 0.6 ? "#1874f4" : "#f45c1c"),
  dorsalFn: (u) => {
    if (u < 0.18 || u > 0.76) return null;
    const h = u > 0.56 ? 6.5 : 4.2;
    return { z0: 14, z1: 14 + h, color: (ft, uu) => (Math.floor(uu * 20) % 2 === 0 ? "#1874f4" : "#f47820") };
  },
  pecLen: 7, pecColor: "#24b8a8", pecEdge: "#1864d8",
  eyeOpts: { pupilHex: "#101418", irisHex: "#f43820", glintHex: "#ffffff" },
});
metaOverrides.qilinyu = { lenCm: [5, 8] };
locomotionOverrides.qilinyu = { locomotion: "RIGID_FIN_FISH", waterLayer: "bottom" };

// 27. 青魔 (Chromis viridis)
stackOverrides.qingmo = buildReefFish({
  id: "qingmo", name: "青魔", W: 52, H: 18, L: 24, layerStep: 1.24,
  tailType: "forked", tailSpan: 7.0, bodyExp: 0.56,
  bodyColor: (u, zNorm) => dorsalVentralColor("#1c98b4", "#3cd0dc", "#a8f0ec", zNorm),
  tailColor: (tu) => mixColor("#32c4d4", "#8ce8f0", tu),
  dorsalFn: (u) => (u > 0.16 && u < 0.76 ? { z0: 18, z1: 21.5, color: "#2ab4cc" } : null),
  analFn: (u) => (u > 0.18 && u < 0.56 ? { z0: 2, z1: 5.5, color: "#48d0dc" } : null),
  pecColor: "#7ce4ec", pecEdge: "#2ea8be",
});
metaOverrides.qingmo = { lenCm: [6, 10] };

// 28. 三点白 (Dascyllus trimaculatus) - 绒黑体 + 额头1白点 + 两侧各1白点
stackOverrides.sandianbai = buildReefFish({
  id: "sandianbai", name: "三点白", W: 50, H: 18, L: 24, layerStep: 1.28,
  tailType: "forked", tailSpan: 6.5, maxHalfZ: 9.4, bodyExp: 0.50,
  bodyColor: (u, zNorm) => {
    const flankSpot = Math.hypot((u - 0.48) * 2.2, (zNorm - 0.68) * 2.4) < 0.22;
    const headSpot = Math.hypot((u - 0.85) * 3.0, (zNorm - 0.74) * 3.0) < 0.20;
    if (flankSpot || headSpot) return "#f8fafc";
    return dorsalVentralColor("#14181e", "#222832", "#343c48", zNorm);
  },
  tailColor: () => "#1c222c",
  dorsalFn: (u) => (u > 0.14 && u < 0.76 ? { z0: 18, z1: 22.5, color: "#1a2028" } : null),
  analFn: (u) => (u > 0.16 && u < 0.58 ? { z0: 1, z1: 5, color: "#1a2028" } : null),
  pecColor: "#2c3440", pecEdge: "#14181e",
});
metaOverrides.sandianbai = { lenCm: [7, 12] };

// 29. 紫雷达鱼 (Nemateleotris decora) - 珍珠白前半 + 紫红后半 + 高耸雷达背鳍棘
stackOverrides.zileida = buildReefFish({
  id: "zileida", name: "紫雷达鱼", W: 60, H: 18, L: 22, layerStep: 1.12,
  tailType: "rounded", tailSpan: 4.8, maxHalfZ: 5.5, bodyExp: 0.65,
  bodyColor: (u, zNorm) => {
    if (u > 0.86 && zNorm > 0.55) return "#a824a8"; // 紫色额冠
    if (u > 0.55) return dorsalVentralColor("#d8dce8", "#f0f2f8", "#ffffff", zNorm);
    const t = clamp((0.55 - u) / 0.45, 0, 1);
    return mixColor("#e8d4f0", "#7c1c8c", t);
  },
  tailColor: (tu, rz) => (Math.abs(rz) > 0.55 ? "#d8285c" : "#681878"),
  dorsalFn: (u) => {
    if (u < 0.14 || u > 0.76) return null;
    if (u > 0.60 && u < 0.72) return { z0: 14, z1: 21, color: (ft) => (ft > 0.6 ? "#e02868" : "#8c2098") }; // 高耸雷达棘
    return { z0: 14, z1: 17.5, color: "#a82478" };
  },
  analFn: (u) => (u > 0.16 && u < 0.52 ? { z0: 3, z1: 6, color: "#982078" } : null),
  pecColor: "#e8d8f0", pecEdge: "#982898",
});
metaOverrides.zileida = { lenCm: [6, 9] };
locomotionOverrides.zileida = { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" };

// 30. 清洁鱼 (Labroides dimidiatus) - 鱼雷纤长 + 渐宽黑纵带 + 电光蓝后体
stackOverrides.qingjieyu = buildReefFish({
  id: "qingjieyu", name: "清洁鱼", W: 60, H: 18, L: 18, layerStep: 1.05,
  tailType: "wedge", tailSpan: 4.5, maxHalfZ: 5.0, bodyExp: 0.64,
  bodyColor: (u, zNorm) => {
    const bandW = 0.14 + (1 - u) * 0.14;
    if (Math.abs(zNorm - 0.52) < bandW) return "#141820";
    if (u < 0.58) return "#2478f0";
    return zNorm > 0.52 ? "#3890f4" : "#eef4fc";
  },
  tailColor: (tu, rz) => (Math.abs(rz) < 0.45 ? "#141820" : "#2478f0"),
  dorsalFn: (u) => (u > 0.14 && u < 0.78 ? { z0: 12, z1: 15, color: "#2884f4" } : null),
  analFn: (u) => (u > 0.16 && u < 0.56 ? { z0: 3, z1: 5, color: "#2884f4" } : null),
  pecColor: "#b8d8f8", pecEdge: "#2878e0",
});
metaOverrides.qingjieyu = { lenCm: [7, 12] };
locomotionOverrides.qingjieyu = { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" };

// 31. 毕加索炮弹 (Rhinecanthus aculeatus) - 菱形炮弹轮廓 + 几何彩带 + 黄唇
stackOverrides.bijiashuopaodan = buildReefFish({
  id: "bijiashuopaodan", name: "毕加索炮弹", W: 54, H: 18, L: 26, layerStep: 1.30,
  tailType: "wedge", tailSpan: 5.6, maxHalfZ: 9.6, bodyExp: 0.58, snoutTaper: 0.62,
  bodyColor: (u, zNorm) => {
    if (u > 0.90) return "#f8cc24"; // 标志黄唇
    if (u > 0.62 && u < 0.78 && zNorm > 0.55) return "#2878d8"; // 眼间蓝带
    // 毕加索斜向黑/白/金几何条纹
    const diag = u - zNorm * 0.55;
    if (Math.abs(diag - 0.18) < 0.08 && zNorm < 0.58) return "#181a20";
    if (Math.abs(diag - 0.34) < 0.06 && zNorm < 0.55) return "#f4a824";
    if (u < 0.24 && Math.abs(zNorm - 0.5) < 0.18) return "#181a20"; // 尾柄黑棘条
    if (zNorm < 0.42) return "#f4f2ea";
    return dorsalVentralColor("#9c8a5c", "#c8b88c", "#ece4cc", zNorm);
  },
  tailColor: (tu) => mixColor("#d8cca8", "#f4ecd8", tu),
  dorsalFn: (u) => {
    if (u < 0.16 || u > 0.72) return null;
    if (u > 0.58) return { z0: 19, z1: 24, color: "#1c2028" }; // 扳机背棘
    return { z0: 19, z1: 22.5, color: "#e8e0cc" };
  },
  analFn: (u) => (u > 0.16 && u < 0.52 ? { z0: 2, z1: 5.5, color: "#e8e0cc" } : null),
  pecColor: "#f0d468", pecEdge: "#c49c28",
  eyeX: 38, eyeZ: 17,
});
metaOverrides.bijiashuopaodan = { lenCm: [16, 25] };
locomotionOverrides.bijiashuopaodan = { locomotion: "RIGID_FIN_FISH", waterLayer: "mid" };

// 32. 小丑炮弹 (Balistoides conspicillum) - 漆黑下腹大白圆点 + 金黄网纹背鞍 + 黄唇环
stackOverrides.xiaochoupaodan = buildReefFish({
  id: "xiaochoupaodan", name: "小丑炮弹", W: 54, H: 18, L: 26, layerStep: 1.30,
  tailType: "rounded", tailSpan: 6.2, maxHalfZ: 9.8, bodyExp: 0.56, snoutTaper: 0.58,
  bodyColor: (u, zNorm) => {
    if (u > 0.90) return "#f8c820"; // 明黄嘴唇
    if (u > 0.84 && zNorm < 0.55) return "#f8fafc"; // 嘴后白环
    if (u > 0.30 && u < 0.68 && zNorm > 0.62) {
      // 背部明黄黑斑网纹鞍
      return ((Math.round(u * 26) + Math.round(zNorm * 18)) % 3 === 0) ? "#181a20" : "#e8d420";
    }
    if (zNorm < 0.54 && u > 0.14 && u < 0.82) {
      // 醒目大白圆点
      const gx = ((u * 9.5) % 1) - 0.5;
      const gz = ((zNorm * 5.5) % 1) - 0.5;
      if (Math.hypot(gx, gz) < 0.30) return "#f8fafc";
    }
    return "#16181e";
  },
  tailColor: (tu) => (tu > 0.35 && tu < 0.72 ? "#f8d424" : "#16181e"),
  dorsalFn: (u) => (u > 0.14 && u < 0.68 ? { z0: 19, z1: 23, color: (ft) => (ft < 0.35 ? "#f8d424" : "#eef4f8") } : null),
  analFn: (u) => (u > 0.16 && u < 0.52 ? { z0: 2, z1: 5.5, color: (ft) => (ft < 0.35 ? "#f8d424" : "#eef4f8") } : null),
  pecColor: "#f0d448", pecEdge: "#181a20",
  eyeX: 39, eyeZ: 17,
});
metaOverrides.xiaochoupaodan = { lenCm: [25, 45] };
locomotionOverrides.xiaochoupaodan = { locomotion: "RIGID_FIN_FISH", waterLayer: "mid" };

// 33. 石美人 (Centropyge bicolor) - 前半柠檬黄 + 后半宝蓝 + 蓝眼冠 + 黄尾
stackOverrides.shimeiren = buildReefFish({
  id: "shimeiren", name: "石美人", W: 52, H: 18, L: 24, layerStep: 1.28,
  tailType: "rounded", tailSpan: 6.4, maxHalfZ: 9.0, bodyExp: 0.50,
  bodyColor: (u, zNorm) => {
    if (u > 0.74 && u < 0.88 && zNorm > 0.62) return "#1844b8"; // 蓝色额冠眼带
    if (u > 0.52) return dorsalVentralColor("#d8b010", "#f8d820", "#fff064", zNorm);
    return dorsalVentralColor("#102c88", "#1c48c8", "#3468e4", zNorm);
  },
  tailColor: (tu) => mixColor("#f0c818", "#fff068", tu),
  dorsalFn: (u) => (u > 0.12 && u < 0.76 ? { z0: 18, z1: 22.5, color: (ft, uu) => (uu > 0.52 ? "#f8d820" : "#1c48c8") } : null),
  analFn: (u) => (u > 0.12 && u < 0.58 ? { z0: 1, z1: 5, color: "#1c48c8" } : null),
  pecColor: "#f8dc30", pecEdge: "#d4a814",
});
metaOverrides.shimeiren = { lenCm: [10, 15] };
locomotionOverrides.shimeiren = { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" };

// 34. 狐狸鱼 (Siganus vulpinus) - 尖狐狸吻 + 黑白黑斜带脸 + 明黄体
stackOverrides.huliyu = buildReefFish({
  id: "huliyu", name: "狐狸鱼", W: 52, H: 18, L: 26, layerStep: 1.30,
  tailType: "forked", tailSpan: 6.5, maxHalfZ: 9.6, bodyExp: 0.54, snoutTaper: 0.66,
  bodyColor: (u, zNorm) => {
    const d = u - zNorm * 0.28;
    if (d > 0.66 && d < 0.80) return "#16181e"; // 过眼黑斜带
    if (d > 0.50 && d <= 0.66) return "#f4f8fc"; // 雪白脸颊
    if (d > 0.42 && d <= 0.50 && zNorm < 0.68) return "#16181e"; // 胸黑斜带
    return dorsalVentralColor("#d8ac10", "#f8d41c", "#ffee5c", zNorm);
  },
  tailColor: (tu) => mixColor("#eec418", "#ffee5c", tu),
  dorsalFn: (u) => (u > 0.12 && u < 0.74 ? { z0: 19, z1: 23.5, color: "#f8d41c" } : null),
  analFn: (u) => (u > 0.14 && u < 0.58 ? { z0: 1, z1: 5, color: "#f8d41c" } : null),
  pecColor: "#f8dc38", pecEdge: "#c89c14",
  eyeX: 40, eyeZ: 16,
});
metaOverrides.huliyu = { lenCm: [18, 24] };

// 35. 彩虹鹦嘴鱼 (Scarus quoyi / guacamaia) - 鸟喙嘴 + 翠绿与玫粉金属鳞片马赛克
stackOverrides.yingzuiyu = buildReefFish({
  id: "yingzuiyu", name: "彩虹鹦嘴鱼", W: 54, H: 20, L: 24, layerStep: 1.26,
  tailType: "lunate", tailSpan: 6.8, maxHalfZ: 8.8, bodyExp: 0.56,
  bodyColor: (u, zNorm, ny, x, y, z) => {
    if (u > 0.90) return "#28c8b8"; // 翠绿鸟喙唇
    const scale = ((x + (z % 2) * 2) % 3 === 0);
    if (zNorm > 0.62) return scale ? "#f06898" : "#1cb498";
    if (zNorm > 0.28) return scale ? "#24c8b4" : "#e85888";
    return dorsalVentralColor("#30b8c8", "#e8789c", "#f8c0b8", zNorm / 0.28);
  },
  tailColor: (tu, rz) => (Math.abs(rz) > 0.68 ? "#20b8b0" : "#e85888"),
  dorsalFn: (u) => (u > 0.14 && u < 0.78 ? { z0: 18, z1: 21.5, color: (ft) => (ft > 0.65 ? "#20c4c8" : "#f06890") } : null),
  analFn: (u) => (u > 0.16 && u < 0.56 ? { z0: 2, z1: 5, color: (ft) => (ft > 0.6 ? "#20c4c8" : "#f06890") } : null),
  pecColor: "#28c0b8", pecEdge: "#e85888",
});
metaOverrides.yingzuiyu = { lenCm: [30, 65] };

// 36. 圆燕鱼 (Platax orbicularis) - verify target H/W: [0.85, 1.35]
stackOverrides.yuanyanyu = buildReefFish({
  id: "yuanyanyu", name: "圆燕鱼", W: 46, H: 18, L: 30, layerStep: 1.46,
  tailType: "wedge", tailSpan: 6.2, czMid: 14.5, maxHalfZ: 10.6, bodyExp: 0.45,
  bodyColor: (u, zNorm) => {
    if (u > 0.74 && u < 0.87) return "#1c2026"; // 过眼黑纵带
    if (u > 0.44 && u < 0.58) return "#22262e"; // 体中黑纵带
    return dorsalVentralColor("#7a848c", "#b8c0c6", "#dfe4e8", zNorm);
  },
  tailColor: (tu) => (tu > 0.75 ? "#2a3038" : "#ccd4dc"),
  dorsalFn: (u) => {
    if (u < 0.12 || u > 0.72) return null;
    const h = 6.5 * Math.sin(((u - 0.12) / 0.60) * Math.PI);
    return { z0: 22, z1: Math.min(29, 22 + h), color: (ft) => mixColor("#8e98a0", "#2c323a", ft) };
  },
  analFn: (u) => {
    if (u < 0.12 || u > 0.68) return null;
    const h = 6.0 * Math.sin(((u - 0.12) / 0.56) * Math.PI);
    return { z0: Math.max(0, 6 - h), z1: 6, color: (ft) => mixColor("#8e98a0", "#2c323a", ft) };
  },
  pecColor: "#d8c468", pecEdge: "#8a8050",
});
metaOverrides.yuanyanyu = { lenCm: [25, 50] };

// 37. 草莓鱼 (Pictichromis porphyrea) - 通体莹亮玫紫红
stackOverrides.caomeiyu = buildReefFish({
  id: "caomeiyu", name: "草莓鱼", W: 58, H: 18, L: 18, layerStep: 1.06,
  tailType: "rounded", tailSpan: 4.8, maxHalfZ: 5.2, bodyExp: 0.62,
  bodyColor: (u, zNorm) => dorsalVentralColor("#8e1468", "#d42498", "#f468c4", zNorm),
  tailColor: (tu) => mixColor("#c82090", "#f478cc", tu),
  dorsalFn: (u) => (u > 0.14 && u < 0.78 ? { z0: 12, z1: 15.5, color: "#df34a4" } : null),
  analFn: (u) => (u > 0.16 && u < 0.56 ? { z0: 2, z1: 5, color: "#df34a4" } : null),
  pecColor: "#f06cc0", pecEdge: "#a81c78",
});
metaOverrides.caomeiyu = { lenCm: [5, 8] };
locomotionOverrides.caomeiyu = { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" };

// 38. 红火鱼 / 双色草莓 (Gramma loreto) - 前半明艳洋红紫 + 后半亮金黄 + 背鳍前黑点
stackOverrides.honghuoyu = buildReefFish({
  id: "honghuoyu", name: "红火鱼", W: 58, H: 18, L: 18, layerStep: 1.06,
  tailType: "rounded", tailSpan: 4.8, maxHalfZ: 5.2, bodyExp: 0.62,
  bodyColor: (u, zNorm) => {
    const t = smoothstep(0.46, 0.58, u);
    const yellow = dorsalVentralColor("#d8a810", "#f8d420", "#ffee68", zNorm);
    const magenta = dorsalVentralColor("#8c146c", "#d4249c", "#f468c4", zNorm);
    return mixColor(yellow, magenta, t);
  },
  tailColor: (tu) => mixColor("#f4cc1c", "#ffee68", tu),
  dorsalFn: (u) => (u > 0.14 && u < 0.78 ? {
    z0: 12, z1: 15.5,
    color: (ft, uu) => (uu > 0.66 && uu < 0.74 ? "#14161a" : uu > 0.52 ? "#d4249c" : "#f8d420"),
  } : null),
  analFn: (u) => (u > 0.16 && u < 0.56 ? { z0: 2, z1: 5, color: "#f8d420" } : null),
  pecColor: "#f4d038", pecEdge: "#c89814",
});
metaOverrides.honghuoyu = { lenCm: [5, 8] };
locomotionOverrides.honghuoyu = { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" };

// 39. 大帆吊 (Zebrasoma velifer) - 巨型高帆背臀鳍 + 黑金黄垂直斑马纹 + 尖吻
stackOverrides.dafandiao = buildReefFish({
  id: "dafandiao", name: "大帆吊", W: 48, H: 18, L: 30, layerStep: 1.44,
  tailType: "wedge", tailSpan: 6.4, czMid: 14.5, maxHalfZ: 10.2, bodyExp: 0.50, snoutTaper: 0.62,
  bodyColor: (u, zNorm) => {
    if (u > 0.84) return "#f4e8b4";
    const stripe = Math.floor(u * 14) % 2;
    return stripe === 0
      ? dorsalVentralColor("#1c2028", "#2c343e", "#444c58", zNorm)
      : dorsalVentralColor("#c8a830", "#ebd058", "#faf0a4", zNorm);
  },
  tailColor: (tu) => mixColor("#d4b430", "#f4dc60", tu),
  dorsalFn: (u) => {
    if (u < 0.12 || u > 0.72) return null;
    const h = 7.2 * Math.sin(((u - 0.12) / 0.60) * Math.PI);
    return {
      z0: 21, z1: Math.min(29, 21 + h),
      color: (ft, uu) => (Math.floor((uu * 12 + ft * 4)) % 2 === 0 ? "#28303c" : "#ebd058"),
    };
  },
  analFn: (u) => {
    if (u < 0.12 || u > 0.66) return null;
    const h = 6.5 * Math.sin(((u - 0.12) / 0.54) * Math.PI);
    return {
      z0: Math.max(0, 7 - h), z1: 7,
      color: (ft, uu) => (Math.floor((uu * 12 + ft * 4)) % 2 === 0 ? "#28303c" : "#ebd058"),
    };
  },
  pecColor: "#e8cc50", pecEdge: "#38404c",
  eyeX: 38, eyeZ: 17,
});
metaOverrides.dafandiao = { lenCm: [25, 40] };

// 40. 黄金参 (Gnathanodon speciosus) - 金属亮金黄 + 宽窄相间黑竖带 + 深叉尾
stackOverrides.huangjinshen = buildReefFish({
  id: "huangjinshen", name: "黄金参", W: 52, H: 18, L: 24, layerStep: 1.28,
  tailType: "forked", tailSpan: 7.8, maxHalfZ: 9.2, bodyExp: 0.54,
  bodyColor: (u, zNorm) => {
    const bars = [0.80, 0.67, 0.54, 0.41, 0.28, 0.16];
    for (let i = 0; i < bars.length; i++) {
      const w = i % 2 === 0 ? 0.032 : 0.018;
      if (Math.abs(u - bars[i]) < w && zNorm > 0.16) return "#181a20";
    }
    return dorsalVentralColor("#cfa210", "#f8d41c", "#fff064", zNorm);
  },
  tailColor: (tu, rz) => (tu > 0.8 && Math.abs(rz) > 0.6 ? "#181a20" : mixColor("#e8bc14", "#fff064", tu)),
  dorsalFn: (u) => (u > 0.14 && u < 0.72 ? { z0: 18, z1: 22, color: "#f0c818" } : null),
  analFn: (u) => (u > 0.16 && u < 0.56 ? { z0: 1, z1: 5, color: "#f0c818" } : null),
  pecColor: "#f8dc38", pecEdge: "#d4a810",
});
metaOverrides.huangjinshen = { lenCm: [20, 60] };

module.exports = {
  metaOverrides,
  stackOverrides,
  locomotionOverrides,
};
