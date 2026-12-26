// 鱼册 · 批次 5 模块 2：深海奇观 30 种精修 (batch-5-deep.js)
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

// ============================================================
// 41. 翻车鱼 (Mola mola) - verify target H/W: [1.05, 1.65]
// 高大银灰圆盘 + 上下对称超长舵鳍 + 波浪截尾（无真尾鳍）
// ============================================================
stackOverrides.fancheyu = (() => {
  const W = 44, H = 18, L = 30;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.48 });

  // 侧扁高大圆盘躯干 (x=10..39, z=8..21)
  vc.fillEllipsoid(24.5, cy, 14.5, 14.5, 4.8, 7.2, (x, y, z, nx, ny, nz) => {
    const zNorm = (nz + 1) * 0.5;
    // 后缘波浪状截尾 (clavus)
    if (nx < -0.78) {
      const wave = Math.sin(z * 1.1) * 0.12;
      if (nx < -0.84 + wave) return ".";
      return "#5a6876";
    }
    const base = dorsalVentralColor("#4a5c6c", "#8ea0ae", "#dbe4ec", zNorm);
    return hash3(x, y, z, 11) < 0.16 ? mixColor(base, "#c8d6e2", 0.45) : base;
  });
  // 超高耸背鳍 (向上直插至 z=29)
  for (let z = 20; z <= 29; z++) {
    const f = (z - 20) / 9;
    const x0 = Math.round(14 + f * 3.5);
    const x1 = Math.round(23 - f * 3.5);
    for (let x = x0; x <= x1; x++) {
      vc.set(x, Math.round(cy), z, mixColor("#586a7a", "#3a4854", f));
      if (f < 0.45) {
        vc.set(x, Math.round(cy) - 1, z, "#647686");
        vc.set(x, Math.round(cy) + 1, z, "#647686");
      }
    }
  }
  // 超长对称臀鳍 (向下直插至 z=0)
  for (let z = 0; z <= 9; z++) {
    const f = (9 - z) / 9;
    const x0 = Math.round(14 + f * 3.5);
    const x1 = Math.round(23 - f * 3.5);
    for (let x = x0; x <= x1; x++) {
      vc.set(x, Math.round(cy), z, mixColor("#7c8e9c", "#4c5c6a", f));
      if (f < 0.45) {
        vc.set(x, Math.round(cy) - 1, z, "#889aa8");
        vc.set(x, Math.round(cy) + 1, z, "#889aa8");
      }
    }
  }
  // 小巧圆胸鳍
  vc.fillEllipsoid(27, 4, 13, 3.0, 1.0, 2.2, "#9cb0be");
  vc.fillEllipsoid(27, H - 5, 13, 3.0, 1.0, 2.2, "#9cb0be");
  // 小嘴与圆眼
  vc.set(39, Math.round(cy), 14, "#36404a");
  vc.drawEye(34, 16, { pupilHex: "#12161c", irisHex: "#d8e0e8", glintHex: "#ffffff" });
  return vc.toStack({ id: "fancheyu", name: "翻车鱼", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.fancheyu = { lenCm: [120, 300] };
locomotionOverrides.fancheyu = { locomotion: "RIGID_FIN_FISH", waterLayer: "mid" };

// ============================================================
// 42. 皇带鱼 (Regalecus glesne) - 银白金属长带 + 猩红贯背冠羽 + 头顶红羽冠
// ============================================================
stackOverrides.huangdaiyu = (() => {
  const W = 90, H = 26, L = 22;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.85 });
  const pts = [];
  for (let i = 0; i <= 18; i++) {
    const u = i / 18;
    const x = 4 + u * 80;
    const y = cy + Math.sin(u * Math.PI * 1.6) * 3.8;
    const z = 8 + Math.sin(u * Math.PI) * 1.5;
    pts.push([x, y, z]);
  }
  // 银白扁带躯干
  drawTube(vc, pts, (u) => {
    const r = 1.2 + 2.4 * Math.pow(Math.sin(Math.pow(u, 0.55) * Math.PI * 0.85 + 0.12), 0.45);
    return [r, Math.max(1.1, r * 0.55), r * 1.35];
  }, (x, y, z, u, nx, ny, nz) => {
    const bar = Math.sin(u * 38 + nz * 2.5) > 0.72;
    if (bar) return "#7c94ae";
    return dorsalVentralColor("#a8b8c8", "#dce6f0", "#f8fbff", (nz + 1) * 0.5);
  });
  // 猩红连续背鳍冠（平滑插值不断裂 + 头顶高耸红羽冠）
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0, z0] = pts[i];
    const [x1, y1, z1] = pts[i + 1];
    for (let s = 0; s <= 6; s++) {
      const t = s / 6;
      const u = (i + t) / (pts.length - 1);
      const px = Math.round(x0 + (x1 - x0) * t);
      const py = Math.round(y0 + (y1 - y0) * t);
      const pz = Math.round(z0 + (z1 - z0) * t);
      const h = u > 0.86 ? 9 : 4.2;
      for (let dz = 3; dz <= 3 + h; dz++) {
        vc.set(px, py, Math.min(L - 1, pz + dz), dz > 6 ? "#ff3c28" : "#dc201c");
      }
    }
  }
  // 标志性一对长红桨腹鳍丝
  const head = pts[pts.length - 2];
  drawTube(vc, [[head[0], head[1] - 2, head[2] - 2], [head[0] - 10, head[1] - 5, 2]], [0.9, 0.9, 0.9], "#e42820");
  drawTube(vc, [[head[0], head[1] + 2, head[2] - 2], [head[0] - 10, head[1] + 5, 2]], [0.9, 0.9, 0.9], "#e42820");
  vc.drawEye(head[0] + 2, head[2] + 1, { pupilHex: "#101418", irisHex: "#f0e4a8", glintHex: "#ffffff" });
  return vc.toStack({ id: "huangdaiyu", name: "皇带鱼", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.huangdaiyu = { lenCm: [300, 800] };
locomotionOverrides.huangdaiyu = { locomotion: "EEL_ANGUILIFORM", waterLayer: "mid" };

// ============================================================
// 43–44. 深海鮟鱇（太平洋足球鱼、黑鮟鱇）
// ============================================================
// 43. 太平洋足球鱼 (Himantolophus sagamius) - verify target H/W: [0.58, 0.95]
stackOverrides.denglongyu = (() => {
  const W = 54, H = 28, L = 28;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.38 });
  // 圆滚球状黑褐疣皮躯干
  vc.fillEllipsoid(26, cy, 11.5, 14.5, 10.5, 9.5, (x, y, z, nx, ny, nz) => {
    const wart = hash3(x, y, z, 71) < 0.14;
    const base = dorsalVentralColor("#14161c", "#242834", "#363c4a", (nz + 1) * 0.5);
    return wart ? "#3c4454" : base;
  });
  // 大口与一排针尖利牙
  for (let y = Math.round(cy - 6); y <= Math.round(cy + 6); y += 2) {
    vc.set(39, y, 10, "#eef6fc");
    vc.set(40, y, 11, "#dce8f4");
    vc.set(39, y, 14, "#eef6fc");
  }
  // 粗壮前弯发光钓竿 + 荧光冰蓝多枝诱饵 (esca)
  drawTube(vc, [[32, cy, 19], [38, cy, 24], [45, cy, 23], [48, cy, 19]], [1.3, 1.1, 1.1], "#2c3442");
  vc.fillEllipsoid(48.5, cy, 18, 3.0, 2.8, 2.8, (x, y, z, nx, ny, nz) =>
    Math.hypot(nx, ny, nz) < 0.58 ? "#e8ffff" : "#38e8ff"
  );
  // 圆尾鳍 + 小胸鳍
  vc.fillEllipsoid(8, cy, 11.5, 5.5, 1.1, 5.0, "#20242e");
  vc.fillEllipsoid(24, 3, 9, 3.2, 1.2, 2.5, "#282e3a");
  vc.fillEllipsoid(24, H - 4, 9, 3.2, 1.2, 2.5, "#282e3a");
  vc.drawEye(35, 15, { pupilHex: "#0c0e12", irisHex: "#88c8dc", glintHex: "#ffffff" });
  return vc.toStack({ id: "denglongyu", name: "太平洋足球鱼", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.denglongyu = { lenCm: [30, 60] };
locomotionOverrides.denglongyu = { locomotion: "RIGID_FIN_FISH", waterLayer: "bottom" };

// 44. 黑鮟鱇 (Melanocetus johnsonii) - 紧凑漆黑 + 巨型下颌长獠牙 + 金黄发光灯笼
stackOverrides.heiankang = (() => {
  const W = 52, H = 26, L = 26;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.36 });
  vc.fillEllipsoid(25, cy, 11, 13.5, 9.5, 8.8, (x, y, z, nx, ny, nz) =>
    dorsalVentralColor("#101014", "#1c1a20", "#2c2832", (nz + 1) * 0.5)
  );
  // 凶猛上翘大下巴 + 长弯尖牙
  vc.fillEllipsoid(37, cy, 9.5, 4.5, 7.2, 3.0, "#1c1a22");
  for (let y = Math.round(cy - 5); y <= Math.round(cy + 5); y += 2) {
    vc.set(40, y, 11, "#f4f8fc");
    vc.set(41, y, 12, "#ffffff");
    vc.set(39, y, 14, "#e6eef6");
  }
  // 纤细钓竿 + 暖金黄发光诱饵
  drawTube(vc, [[32, cy, 18], [38, cy, 23], [44, cy, 22], [46, cy, 18]], [1.0, 0.9, 0.9], "#28242e");
  vc.fillEllipsoid(46.5, cy, 17, 2.6, 2.4, 2.4, (x, y, z, nx, ny, nz) =>
    Math.hypot(nx, ny, nz) < 0.55 ? "#ffffd8" : "#ffbe28"
  );
  vc.fillEllipsoid(8, cy, 11, 5.2, 1.0, 4.6, "#18161e");
  vc.drawEye(34, 15, { pupilHex: "#0a0a0e", irisHex: "#a8c8e0", glintHex: "#ffffff" });
  return vc.toStack({ id: "heiankang", name: "黑鮟鱇", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.heiankang = { lenCm: [12, 20] };
locomotionOverrides.heiankang = { locomotion: "RIGID_FIN_FISH", waterLayer: "bottom" };

// ============================================================
// 45–48. 深海怪鱼（尖牙鱼、深海蝰鱼、黑巨口鱼、宽咽鱼）
// ============================================================
// 45. 尖牙鱼 (Anoplogaster cornuta) - 巨大重甲头颅 + 巨型交错獠牙 + 纤细尾
stackOverrides.jianyayu = (() => {
  const W = 68, H = 22, L = 22;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.18 });
  // 粗大深褐铁甲头胸 (x=36..62) + 渐细后身 (x=14..38)
  for (let x = 14; x <= 62; x++) {
    const u = (x - 14) / 48;
    const hz = u > 0.48 ? 4.2 + 3.8 * Math.sin(((u - 0.35) / 0.65) * Math.PI * 0.85) : 1.6 + u * 5.8;
    const hy = Math.max(1.2, hz * 0.72);
    const cz = 10.5;
    for (let z = Math.floor(cz - hz); z <= Math.ceil(cz + hz); z++) {
      const nz = (z - cz) / Math.max(0.5, hz);
      if (Math.abs(nz) > 1) continue;
      const ys = hy * Math.sqrt(Math.max(0, 1 - nz * nz));
      for (let y = Math.floor(cy - ys); y <= Math.ceil(cy + ys); y++) {
        const col = dorsalVentralColor("#18161a", "#2e282c", "#483e42", (nz + 1) * 0.5);
        vc.set(x, y, z, col);
      }
    }
  }
  // 标志性超长交错白獠牙
  for (const sy of [cy - 3, cy - 1, cy + 1, cy + 3]) {
    vc.set(61, Math.round(sy), 9, "#f4f6f8");
    vc.set(62, Math.round(sy), 10, "#ffffff");
    vc.set(61, Math.round(sy), 12, "#f4f6f8");
  }
  // 叉尾 + 背鳍
  for (let x = 4; x <= 15; x++) {
    const tu = (15 - x) / 11;
    const sp = 1.8 + tu * 5.2;
    for (let z = Math.round(10.5 - sp); z <= Math.round(10.5 + sp); z++) {
      if (tu > 0.35 && Math.abs(z - 10.5) < (tu - 0.35) * sp * 0.9) continue;
      vc.set(x, Math.round(cy), z, "#242024");
    }
  }
  vc.drawEye(53, 13, { pupilHex: "#0c0e12", irisHex: "#a09488", glintHex: "#ffffff" });
  return vc.toStack({ id: "jianyayu", name: "尖牙鱼", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.jianyayu = { lenCm: [12, 18] };

// 46. 深海蝰鱼 (Chauliodus sloani) - 细长银蓝黑体 + 腹部成排蓝白发光器 + 巨弯针牙 + 超长背鳍棘
stackOverrides.shenhaikuiyu = (() => {
  const W = 80, H = 20, L = 20;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.10 });
  for (let x = 10; x <= 74; x++) {
    const u = (x - 10) / 64;
    const hz = 1.6 + 3.2 * Math.pow(Math.sin(Math.pow(u, 0.72) * Math.PI * 0.9 + 0.08), 0.5);
    const hy = Math.max(1.1, hz * 0.75);
    for (let z = Math.floor(9 - hz); z <= Math.ceil(9 + hz); z++) {
      const nz = (z - 9) / Math.max(0.5, hz);
      if (Math.abs(nz) > 1) continue;
      const ys = hy * Math.sqrt(Math.max(0, 1 - nz * nz));
      for (let y = Math.floor(cy - ys); y <= Math.ceil(cy + ys); y++) {
        // 腹部两列冰蓝发光器
        const glow = (nz < -0.55) && (x % 4 === 0);
        const col = glow ? "#68f0ff" : dorsalVentralColor("#141c2c", "#26364c", "#445c76", (nz + 1) * 0.5);
        vc.set(x, y, z, col);
      }
    }
  }
  // 标志性超长弧形第一背鳍发光棘
  drawTube(vc, [[54, cy, 12], [58, cy, 17], [65, cy, 18], [70, cy, 16]], [0.8, 0.8, 0.8], "#4c6888");
  vc.set(71, Math.round(cy), 16, "#78f4ff");
  // 外露长针牙
  for (const sy of [cy - 2, cy + 2]) {
    vc.set(73, Math.round(sy), 8, "#ffffff");
    vc.set(74, Math.round(sy), 9, "#ffffff");
    vc.set(74, Math.round(sy), 11, "#e8f4fc");
  }
  // 叉尾
  for (let x = 3; x <= 11; x++) {
    const tu = (11 - x) / 8;
    const sp = 1.5 + tu * 4.5;
    for (let z = Math.round(9 - sp); z <= Math.round(9 + sp); z++) {
      if (tu > 0.35 && Math.abs(z - 9) < (tu - 0.35) * sp) continue;
      vc.set(x, Math.round(cy), z, "#1c283c");
    }
  }
  vc.drawEye(67, 11, { pupilHex: "#0c1018", irisHex: "#68c8e8", glintHex: "#ffffff" });
  return vc.toStack({ id: "shenhaikuiyu", name: "深海蝰鱼", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.shenhaikuiyu = { lenCm: [25, 35] };

// 47. 黑巨口鱼 (Malacosteus / Idiacanthus) - 哑光漆黑修长体 + 眼下猩红发光器 + 长颌须
stackOverrides.heijukouyu = (() => {
  const W = 80, H = 20, L = 20;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.10 });
  for (let x = 10; x <= 74; x++) {
    const u = (x - 10) / 64;
    const hz = 1.5 + 3.0 * Math.pow(Math.sin(Math.pow(u, 0.72) * Math.PI * 0.9 + 0.08), 0.5);
    const hy = Math.max(1.1, hz * 0.75);
    for (let z = Math.floor(10 - hz); z <= Math.ceil(10 + hz); z++) {
      const nz = (z - 10) / Math.max(0.5, hz);
      if (Math.abs(nz) > 1) continue;
      const ys = hy * Math.sqrt(Math.max(0, 1 - nz * nz));
      for (let y = Math.floor(cy - ys); y <= Math.ceil(cy + ys); y++) {
        const glow = (nz < -0.5) && (x % 5 === 0);
        const col = glow ? "#ff3850" : dorsalVentralColor("#0e0e14", "#181822", "#262634", (nz + 1) * 0.5);
        vc.set(x, y, z, col);
      }
    }
  }
  // 标志性下颌发光长须
  drawTube(vc, [[68, cy, 7], [71, cy, 4], [75, cy, 3]], [0.8, 0.8, 0.8], "#2c2432");
  vc.fillEllipsoid(76, cy, 3, 1.4, 1.4, 1.4, "#ff485c");
  // 眼下猩红发光斑
  vc.set(68, Math.round(cy - 3), 10, "#ff2840");
  vc.set(68, Math.round(cy + 3), 10, "#ff2840");
  // 叉尾
  for (let x = 3; x <= 11; x++) {
    const tu = (11 - x) / 8;
    const sp = 1.4 + tu * 4.2;
    for (let z = Math.round(10 - sp); z <= Math.round(10 + sp); z++) {
      if (tu > 0.35 && Math.abs(z - 10) < (tu - 0.35) * sp) continue;
      vc.set(x, Math.round(cy), z, "#161620");
    }
  }
  vc.drawEye(67, 12, { pupilHex: "#0a0a10", irisHex: "#ff4058", glintHex: "#ffffff" });
  return vc.toStack({ id: "heijukouyu", name: "黑巨口鱼", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.heijukouyu = { lenCm: [20, 40] };

// 48. 宽咽鱼 / 吞噬鳗 (Eurypharynx pelecanoides) - 巨大鹈鹕喉囊头 + 细鞭黑尾 + 尾尖粉红发光球
stackOverrides.kuanyanyu = (() => {
  const W = 88, H = 26, L = 18;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.85 });
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const x = 5 + u * 74;
    const y = cy + Math.sin(u * Math.PI * 1.5) * 3.8;
    const z = 8.5 + Math.sin(u * Math.PI) * 1.0;
    pts.push([x, y, z]);
  }
  drawTube(vc, pts, (u) => {
    if (u > 0.78) return [4.2, 4.0, 4.2]; // 标志性巨大鹈鹕吞噬喉囊！
    const r = 1.0 + Math.pow(u, 1.4) * 2.4;
    return [r, r, r];
  }, (x, y, z, u, nx, ny, nz) => dorsalVentralColor("#101016", "#1c1c26", "#2c2c3a", (nz + 1) * 0.5));
  // 尾端粉红发光诱饵球
  const tail = pts[0];
  vc.fillEllipsoid(tail[0] - 1, tail[1], tail[2], 2.0, 2.0, 2.0, "#ff4888");
  const head = pts[pts.length - 1];
  vc.drawEye(head[0] + 2, head[2] + 2, { pupilHex: "#0a0a0e", irisHex: "#a8b8c8", glintHex: "#ffffff" });
  return vc.toStack({ id: "kuanyanyu", name: "宽咽鱼", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.kuanyanyu = { lenCm: [60, 100] };
locomotionOverrides.kuanyanyu = { locomotion: "EEL_ANGUILIFORM", waterLayer: "bottom" };

// ============================================================
// 49–52. 深海头足类（大王乌贼、大王酸浆鱿、吸血乌贼、小飞象章鱼）
// ============================================================
// 49. 大王乌贼 (Architeuthis dux) - 细长猩红鱼雷胴体 + 巨眼 + 8腕 + 2条超长捕食触腕
stackOverrides.dawangwuzei = (() => {
  const W = 88, H = 40, L = 18;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.78 });
  // 胴体 (x=36..82)
  vc.fillEllipsoid(60, cy, 9, 22, 6.2, 5.2, (x, y, z, nx, ny, nz) => {
    const base = dorsalVentralColor("#96221c", "#cf4234", "#f2907e", (nz + 1) * 0.5);
    return hash3(x, y, z, 83) < 0.16 ? "#f4b4a4" : base;
  });
  // 尾端菱形箭头鳍
  for (let x = 70; x <= 84; x++) {
    const t = (x - 70) / 14;
    const span = 12 * Math.sin(t * Math.PI);
    for (let y = Math.round(cy - span); y <= Math.round(cy + span); y++) {
      vc.set(x, y, 9, "#b83028");
      vc.set(x, y, 10, "#d44638");
    }
  }
  // 头部与巨眼 (x=30..40)
  vc.fillEllipsoid(35, cy, 9, 6.5, 5.5, 4.8, "#c83c30");
  vc.drawEye(35, 11, { pupilHex: "#0c1016", irisHex: "#f0e8d0", glintHex: "#ffffff", size: 2 });
  // 8条肌肉腕 + 2条超长末端膨大触腕（向左伸展）
  const armOffsets = [-7, -5, -3, -1, 1, 3, 5, 7];
  for (const dy of armOffsets) {
    drawTube(vc, [[32, cy + dy * 0.5, 9], [16, cy + dy * 1.1, 8.5], [8, cy + dy * 1.3, 8]], [1.3, 1.1, 1.1], "#cf4436");
  }
  // 2 条超长捕食触腕（带吸盘棒头）
  drawTube(vc, [[32, cy - 3, 8], [14, cy - 11, 8], [4, cy - 13, 8]], [1.0, 0.9, 0.9], "#df5444");
  vc.fillEllipsoid(4, cy - 13, 8, 2.2, 2.0, 1.5, "#f09080");
  drawTube(vc, [[32, cy + 3, 8], [14, cy + 11, 8], [4, cy + 13, 8]], [1.0, 0.9, 0.9], "#df5444");
  vc.fillEllipsoid(4, cy + 13, 8, 2.2, 2.0, 1.5, "#f09080");

  return vc.toStack({ id: "dawangwuzei", name: "大王乌贼", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.dawangwuzei = { lenCm: [600, 1300] };
locomotionOverrides.dawangwuzei = { locomotion: "CEPHALOPOD_JET", waterLayer: "mid" };

// 50. 大王酸浆鱿 (Mesonychoteuthis hamiltoni) - 比大王乌贼更宽厚壮硕的深酒红胴体 + 巨阔菱形尾鳍 + 粗壮钩腕
stackOverrides.suanjiangyou = (() => {
  const W = 86, H = 44, L = 20;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.80 });
  vc.fillEllipsoid(56, cy, 10, 23, 9.2, 7.2, (x, y, z, nx, ny, nz) =>
    dorsalVentralColor("#681428", "#9e243e", "#d86478", (nz + 1) * 0.5)
  );
  // 宽阔巨型菱形肉鳍
  for (let x = 62; x <= 83; x++) {
    const t = (x - 62) / 21;
    const span = 18 * Math.sin(t * Math.PI);
    for (let y = Math.round(cy - span); y <= Math.round(cy + span); y++) {
      vc.set(x, y, 10, "#881c34");
      vc.set(x, y, 11, "#a82844");
    }
  }
  vc.fillEllipsoid(31, cy, 10, 6.5, 6.5, 5.5, "#94223a");
  vc.drawEye(31, 12, { pupilHex: "#0c0e14", irisHex: "#f4d898", glintHex: "#ffffff", size: 2 });
  for (const dy of [-8, -5, -2, 2, 5, 8]) {
    drawTube(vc, [[28, cy + dy * 0.55, 10], [15, cy + dy * 1.15, 9.5], [6, cy + dy * 1.25, 9]], [1.6, 1.4, 1.3], "#b02e48");
  }
  return vc.toStack({ id: "suanjiangyou", name: "大王酸浆鱿", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.suanjiangyou = { lenCm: [500, 1000] };
locomotionOverrides.suanjiangyou = { locomotion: "CEPHALOPOD_JET", waterLayer: "mid" };

// 51. 吸血乌贼 (Vampyroteuthis infernalis) - 丝绒深酒红斗篷 + 发光蓝宝石眼 + 萌耳状肉鳍
stackOverrides.xixuewuzei = (() => {
  const W = 54, H = 48, L = 24;
  const cy = (H - 1) / 2;
  const cx = 27;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.22 });
  // 圆顶斗篷体
  for (let z = 3; z <= 22; z++) {
    const t = (z - 3) / 19; // 0=伞缘, 1=顶
    const r = t < 0.45 ? 15 - t * 6 : 12.5 * Math.cos(((t - 0.45) / 0.55) * Math.PI * 0.48);
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const d = Math.hypot(x - cx, y - cy);
        const ang = Math.atan2(y - cy, x - cx);
        const scallop = t < 0.25 ? 1 + 0.14 * Math.cos(ang * 8) : 1;
        if (d <= r * scallop) {
          const col = dorsalVentralColor("#3c0814", "#6e1226", "#9a243a", t);
          vc.set(x, y, z, col);
        }
      }
    }
  }
  // 头部两侧小耳状肉鳍
  vc.fillEllipsoid(cx - 2, cy - 12, 18, 3.5, 4.5, 2.2, "#861c32");
  vc.fillEllipsoid(cx - 2, cy + 12, 18, 3.5, 4.5, 2.2, "#861c32");
  // 标志性发光蓝宝石大眼！
  vc.drawEye(cx + 9, 13, { pupilHex: "#0a1c3c", irisHex: "#38b8ff", glintHex: "#e8ffff", size: 2 });
  return vc.toStack({ id: "xixuewuzei", name: "吸血乌贼", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.xixuewuzei = { lenCm: [20, 30] };
locomotionOverrides.xixuewuzei = { locomotion: "CEPHALOPOD_JET", waterLayer: "mid" };

// 52. 小飞象章鱼 (Grimpoteuthis) - 萌态蜜桃半透明圆顶 + 标志性超大招风耳鳍！
stackOverrides.xiaofeixiang = (() => {
  const W = 54, H = 54, L = 24;
  const cy = (H - 1) / 2;
  const cx = 27;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.20 });
  for (let z = 3; z <= 21; z++) {
    const t = (z - 3) / 18;
    const r = t < 0.35 ? 14 - t * 4 : 12.6 * Math.cos(((t - 0.35) / 0.65) * Math.PI * 0.48);
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const d = Math.hypot(x - cx, y - cy);
        const ang = Math.atan2(y - cy, x - cx);
        const scallop = t < 0.28 ? 1 + 0.16 * Math.cos(ang * 8) : 1;
        if (d <= r * scallop) {
          const col = dorsalVentralColor("#d87c54", "#f4a87e", "#ffe0c4", t);
          vc.set(x, y, z, col);
        }
      }
    }
  }
  // 超大萌系小飞象双耳鳍（留足 y 边距零裁切！）
  vc.fillEllipsoid(cx - 1, cy - 15, 16, 4.5, 8.0, 2.6, "#f8b890");
  vc.fillEllipsoid(cx - 1, cy + 15, 16, 4.5, 8.0, 2.6, "#f8b890");
  vc.drawEye(cx + 9, 12, { pupilHex: "#14161c", irisHex: "#ffffff", glintHex: "#ffffff", size: 2 });
  return vc.toStack({ id: "xiaofeixiang", name: "小飞象章鱼", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.xiaofeixiang = { lenCm: [18, 30] };
locomotionOverrides.xiaofeixiang = { locomotion: "CEPHALOPOD_JET", waterLayer: "bottom" };

// ============================================================
// 53. 水滴鱼 (Psychrolutes marcidus) - 粉嫩果冻软体 + 标志下垂大蒜鼻 + 苦瓜丧嘴
// ============================================================
stackOverrides.shuidiyu = (() => {
  const W = 58, H = 34, L = 20;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.18 });
  // 肥圆粉嫩头部 + 渐细蝌蚪尾
  vc.fillEllipsoid(37, cy, 9.5, 15.5, 12.0, 7.6, (x, y, z, nx, ny, nz) =>
    dorsalVentralColor("#d48a94", "#f0b4bc", "#fce0e4", (nz + 1) * 0.5)
  );
  vc.fillEllipsoid(18, cy, 8.5, 13.0, 6.2, 4.8, (x, y, z, nx, ny, nz) =>
    dorsalVentralColor("#cc828c", "#ebaeb6", "#f8d8dc", (nz + 1) * 0.5)
  );
  // 标志性下垂圆球大鼻子
  vc.fillEllipsoid(52, cy, 9.0, 3.6, 3.6, 3.4, "#f4bcc4");
  // 下弯丧嘴线
  for (let y = Math.round(cy - 6); y <= Math.round(cy + 6); y++) {
    const zMouth = Math.round(6.5 - Math.abs(y - cy) * 0.25);
    vc.set(50, y, zMouth, "#a85c68");
  }
  // 小胸鳍与圆尾
  vc.fillEllipsoid(6, cy, 8.5, 4.0, 1.0, 3.2, "#ebb0b8");
  vc.fillEllipsoid(30, 4, 7, 4.0, 2.2, 2.0, "#f0b8c0");
  vc.fillEllipsoid(30, H - 5, 7, 4.0, 2.2, 2.0, "#f0b8c0");
  vc.drawEye(48, 12, { pupilHex: "#14161a", irisHex: "#f4d8dc", glintHex: "#ffffff" });
  return vc.toStack({ id: "shuidiyu", name: "水滴鱼", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.shuidiyu = { lenCm: [25, 35] };
locomotionOverrides.shuidiyu = { locomotion: "RIGID_FIN_FISH", waterLayer: "bottom" };

// ============================================================
// 54. 鹦鹉螺 (Nautilus pompilius) - verify target H/W: [0.75, 1.20]
// 精致象牙白对数螺旋壳 + 栗红虎斑火焰纹 + 棕色肉帽 + 优雅触手丛
// ============================================================
stackOverrides.yingwuluo = (() => {
  const W = 46, H = 24, L = 28;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.42 });
  // 螺旋贝壳 (中心 cx=19, cz=14.5, rx=14, rz=12.5)
  for (let z = 2; z <= 27; z++) {
    const nz = (z - 14.5) / 12.2;
    for (let x = 5; x <= 33; x++) {
      const nx = (x - 19) / 13.5;
      const r2 = nx * nx + nz * nz;
      if (r2 > 1.0) continue;
      // 缺口给右前下方的软体开口
      if (nx > 0.35 && nz < 0.08) continue;
      const hy = Math.max(1.5, 7.6 * Math.sqrt(Math.max(0, 1 - r2 * 0.72)));
      const ang = Math.atan2(nz, nx);
      const rad = Math.sqrt(r2);
      // 深褐脐心 + 放射状栗红火焰虎斑
      const isUmbilicus = rad < 0.20;
      const flame = Math.sin(ang * 11 + rad * 4.5) > 0.12 && (nz > -0.25 || nx < 0.15);
      for (let y = Math.floor(cy - hy); y <= Math.ceil(cy + hy); y++) {
        let col = dorsalVentralColor("#dcd0bc", "#f2eadc", "#fffcf4", (nz + 1) * 0.5);
        if (isUmbilicus) col = "#2e1a12";
        else if (flame) col = dorsalVentralColor("#7a2c14", "#a84420", "#c86034", (nz + 1) * 0.5);
        vc.set(x, y, z, col);
      }
    }
  }
  // 开口处褐色肉帽 (hood) 与米白软体头
  vc.fillEllipsoid(32, cy, 13.5, 5.2, 5.8, 3.2, "#9a4c2c");
  vc.fillEllipsoid(31, cy, 9.5, 5.5, 5.5, 3.8, "#f0e4d0");
  // 扇形米白细长触手丛 (向右前伸展)
  const tentAngles = [-0.55, -0.32, -0.1, 0.12, 0.35, 0.55];
  for (let i = 0; i < tentAngles.length; i++) {
    const dy = (i - 2.5) * 2.0;
    const dz = Math.sin(tentAngles[i]) * 4.2;
    drawTube(vc, [[35, cy + dy * 0.6, 9.5], [42, cy + dy * 1.1, 9.0 + dz]], [0.9, 0.8, 0.8], "#eadcc4");
  }
  vc.drawEye(33, 10, { pupilHex: "#141216", irisHex: "#ffffff", glintHex: "#ffffff", size: 2 });
  return vc.toStack({ id: "yingwuluo", name: "鹦鹉螺", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.yingwuluo = { lenCm: [15, 22] };
locomotionOverrides.yingwuluo = { locomotion: "CEPHALOPOD_JET", waterLayer: "mid" };

// ============================================================
// 55. 矛尾鱼 / 腔棘鱼 (Latimeria chalumnae) - 金属靛蓝白斑 + 肉质叶状鳍 + 三叶矛尖尾
// ============================================================
stackOverrides.maoweiyu = (() => {
  const W = 78, H = 22, L = 22;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.15 });
  for (let x = 18; x <= 73; x++) {
    const u = (x - 18) / 55;
    const hz = 2.0 + 5.6 * Math.pow(Math.sin(Math.pow(u, 0.72) * Math.PI), 0.55);
    const hy = Math.max(1.3, hz * 0.72);
    const cz = 11;
    for (let z = Math.floor(cz - hz); z <= Math.ceil(cz + hz); z++) {
      const nz = (z - cz) / Math.max(0.5, hz);
      if (Math.abs(nz) > 1) continue;
      const ys = hy * Math.sqrt(Math.max(0, 1 - nz * nz));
      for (let y = Math.floor(cy - ys); y <= Math.ceil(cy + ys); y++) {
        const spot = hash3(Math.floor(x / 2), 0, Math.floor(z / 2), 97) < 0.14;
        const col = spot ? "#dce8f4" : dorsalVentralColor("#183254", "#2c5480", "#5880a8", (nz + 1) * 0.5);
        vc.set(x, y, z, col);
      }
    }
  }
  // 标志性三叶矛尾（上下宽叶 + 中央突出小矛叶！）
  for (let x = 6; x <= 19; x++) {
    const tu = (19 - x) / 13;
    const sp = 2.2 + 5.8 * Math.sin(tu * Math.PI * 0.85);
    for (let z = Math.round(11 - sp); z <= Math.round(11 + sp); z++) {
      vc.set(x, Math.round(cy), z, "#284c76");
    }
  }
  vc.fillEllipsoid(4, cy, 11, 3.2, 0.9, 1.8, "#4c78a4"); // 中央矛尖叶
  // 两枚背鳍 + 肉质叶状胸鳍腹鳍
  vc.fillEllipsoid(46, cy, 18, 5.5, 0.9, 3.0, "#345e8c");
  vc.fillEllipsoid(28, cy, 17, 4.5, 1.2, 2.8, "#345e8c");
  vc.fillEllipsoid(28, cy, 5, 4.5, 1.2, 2.8, "#345e8c");
  vc.fillEllipsoid(52, 4, 8, 4.8, 1.6, 2.6, "#3c6896");
  vc.fillEllipsoid(52, H - 5, 8, 4.8, 1.6, 2.6, "#3c6896");
  vc.drawEye(65, 13, { pupilHex: "#0e141e", irisHex: "#c8dcf0", glintHex: "#ffffff" });
  return vc.toStack({ id: "maoweiyu", name: "矛尾鱼", category: "远海", region: "global", group: "深海奇观", conservation: true });
})();
metaOverrides.maoweiyu = { lenCm: [120, 200] };
locomotionOverrides.maoweiyu = { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" };

// ============================================================
// 56–59. 深海软骨鱼（皱鳃鲨、哥布林鲨、巨口鲨、银鲛）
// ============================================================
// 56. 皱鳃鲨 (Chlamydoselachus anguineus) - 鳗形暗褐鲨 + 6对红褐褶皱鳃裂 + EEL_ANGUILIFORM！
stackOverrides.zhousaisha = (() => {
  const W = 88, H = 26, L = 20;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.05 });
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    pts.push([6 + u * 76, cy + Math.sin(u * Math.PI * 1.4) * 3.0, 9.5 + Math.sin(u * Math.PI) * 1.0]);
  }
  drawTube(vc, pts, (u) => {
    const r = 1.4 + 3.0 * Math.pow(Math.sin(Math.pow(u, 0.65) * Math.PI * 0.9 + 0.08), 0.5);
    return [r, r * 0.95, r * 1.1];
  }, (x, y, z, u, nx, ny, nz) => {
    // 颈部 6 对褶皱状红褐鳃裂
    if (u > 0.72 && u < 0.86 && Math.abs(nz) < 0.6 && Math.round(x) % 2 === 0) return "#982824";
    return dorsalVentralColor("#362a24", "#5c483e", "#948274", (nz + 1) * 0.5);
  });
  // 靠后的小背鳍与长带状尾鳍
  vc.fillEllipsoid(26, cy, 13.5, 4.5, 0.9, 2.5, "#4c3c34");
  vc.fillEllipsoid(11, cy, 10.5, 8.0, 0.9, 3.6, "#44362e");
  const head = pts[pts.length - 1];
  vc.drawEye(head[0] - 2, head[2] + 1, { pupilHex: "#0e0c0e", irisHex: "#a8c898", glintHex: "#ffffff" });
  return vc.toStack({ id: "zhousaisha", name: "皱鳃鲨", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.zhousaisha = { lenCm: [120, 200] };
locomotionOverrides.zhousaisha = { locomotion: "EEL_ANGUILIFORM", waterLayer: "mid" };

// 57. 哥布林鲨 (Mitsukurina owstoni) - 标志性超长扁平剑状吻突 + 淡粉肉色 + 外突颌
stackOverrides.gebulinsha = (() => {
  const W = 88, H = 26, L = 22;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.12 });
  // 躯干 (x=22..72)
  for (let x = 22; x <= 72; x++) {
    const u = (x - 22) / 50;
    const hz = 1.6 + 4.8 * Math.pow(Math.sin(Math.pow(u, 0.72) * Math.PI), 0.55);
    const hy = Math.max(1.2, hz * 0.78);
    for (let z = Math.floor(10 - hz); z <= Math.ceil(10 + hz); z++) {
      const nz = (z - 10) / Math.max(0.5, hz);
      if (Math.abs(nz) > 1) continue;
      const ys = hy * Math.sqrt(Math.max(0, 1 - nz * nz));
      for (let y = Math.floor(cy - ys); y <= Math.ceil(cy + ys); y++) {
        vc.set(x, y, z, dorsalVentralColor("#a8626e", "#d6949e", "#f2ccd2", (nz + 1) * 0.5));
      }
    }
  }
  // 超长剑状扁平吻突 (x=70..85, z=11..13)
  drawTube(vc, [[69, cy, 12], [84, cy, 12.5]], [2.2, 1.8, 1.2], "#d89aa4");
  // 下方微突白牙颌部
  vc.fillEllipsoid(72, cy, 8.5, 3.8, 2.6, 1.8, "#c87886");
  vc.set(75, Math.round(cy - 1), 8, "#ffffff");
  vc.set(75, Math.round(cy + 1), 8, "#ffffff");
  // 不对称超长上叶尾鳍 + 两小蓝灰背鳍 + 胸鳍
  drawTube(vc, [[22, cy, 10], [5, cy, 14]], [2.2, 0.9, 2.2], "#987c8c");
  vc.fillEllipsoid(48, cy, 16, 4.0, 0.9, 2.4, "#947c8e");
  vc.fillEllipsoid(32, cy, 15, 3.5, 0.9, 2.0, "#947c8e");
  vc.fillEllipsoid(56, 5, 7, 5.5, 3.5, 1.2, "#a07c8e");
  vc.fillEllipsoid(56, H - 6, 7, 5.5, 3.5, 1.2, "#a07c8e");
  vc.drawEye(69, 11, { pupilHex: "#101014", irisHex: "#f0d4dc", glintHex: "#ffffff" });
  return vc.toStack({ id: "gebulinsha", name: "哥布林鲨", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.gebulinsha = { lenCm: [250, 380] };

// 58. 巨口鲨 (Megachasma pelagios) - 钝圆巨口头 + 银白发光唇带 + 极长尾上叶
stackOverrides.jukousha = (() => {
  const W = 88, H = 28, L = 22;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.14 });
  for (let x = 22; x <= 82; x++) {
    const u = (x - 22) / 60;
    const hz = u > 0.72 ? 5.6 * Math.pow(Math.cos(((u - 0.72) / 0.28) * Math.PI * 0.45), 0.55) : 1.8 + 4.4 * Math.pow(Math.sin(u * Math.PI * 0.85), 0.5);
    const hy = Math.max(1.4, hz * 0.88);
    for (let z = Math.floor(10 - hz); z <= Math.ceil(10 + hz); z++) {
      const nz = (z - 10) / Math.max(0.5, hz);
      if (Math.abs(nz) > 1) continue;
      const ys = hy * Math.sqrt(Math.max(0, 1 - nz * nz));
      for (let y = Math.floor(cy - ys); y <= Math.ceil(cy + ys); y++) {
        // 标志性银白反光唇带
        if (u > 0.88 && nz > -0.25 && nz < 0.15) vc.set(x, y, z, "#eef4f8");
        else vc.set(x, y, z, dorsalVentralColor("#1c2028", "#343c48", "#c8ccd4", (nz + 1) * 0.5));
      }
    }
  }
  drawTube(vc, [[22, cy, 10], [4, cy, 16]], [2.5, 0.9, 2.5], "#282e38");
  drawTube(vc, [[22, cy, 9], [14, cy, 5]], [2.0, 0.9, 2.0], "#3c4450");
  vc.fillEllipsoid(48, cy, 17, 4.5, 0.9, 3.0, "#242a34");
  vc.fillEllipsoid(58, 4, 7, 6.5, 4.5, 1.3, "#2c3440");
  vc.fillEllipsoid(58, H - 5, 7, 6.5, 4.5, 1.3, "#2c3440");
  vc.drawEye(74, 12, { pupilHex: "#0c0e12", irisHex: "#a8b4c0", glintHex: "#ffffff" });
  return vc.toStack({ id: "jukousha", name: "巨口鲨", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.jukousha = { lenCm: [400, 550] };

// 59. 银鲛 (Chimaera monstrosa) - 银蓝灰体 + 高背棘 + 翼状大胸鳍 + 细长鼠尾
stackOverrides.yinjiao = (() => {
  const W = 88, H = 30, L = 22;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.12 });
  // 丰满前躯 (x=36..80) + 极细长鼠鞭尾 (x=4..38)
  for (let x = 36; x <= 80; x++) {
    const u = (x - 36) / 44;
    const hz = 1.8 + 5.2 * Math.pow(Math.sin(Math.pow(u, 0.65) * Math.PI), 0.52);
    const hy = Math.max(1.2, hz * 0.72);
    for (let z = Math.floor(10 - hz); z <= Math.ceil(10 + hz); z++) {
      const nz = (z - 10) / Math.max(0.5, hz);
      if (Math.abs(nz) > 1) continue;
      const ys = hy * Math.sqrt(Math.max(0, 1 - nz * nz));
      for (let y = Math.floor(cy - ys); y <= Math.ceil(cy + ys); y++) {
        vc.set(x, y, z, dorsalVentralColor("#526478", "#8ca0b4", "#dce6f0", (nz + 1) * 0.5));
      }
    }
  }
  drawTube(vc, [[38, cy, 10], [4, cy, 10]], (u) => [1.8 - u * 1.0, 1.4 - u * 0.7, 1.6 - u * 0.8], "#7c90a4");
  // 高耸前背棘 + 连续后背鳍
  drawTube(vc, [[62, cy, 15], [58, cy, 21]], [1.1, 0.9, 1.0], "#dce8f4");
  vc.fillEllipsoid(56, cy, 17, 5.0, 0.9, 3.2, "#6c8298");
  // 宽大翼状胸鳍
  vc.fillEllipsoid(60, 5, 8, 7.5, 6.0, 1.3, "#8aa0b8");
  vc.fillEllipsoid(60, H - 6, 8, 7.5, 6.0, 1.3, "#8aa0b8");
  // 标志性翠绿发光大眼
  vc.drawEye(71, 12, { pupilHex: "#0a2418", irisHex: "#48e898", glintHex: "#ffffff", size: 2 });
  return vc.toStack({ id: "yinjiao", name: "银鲛", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.yinjiao = { lenCm: [60, 120] };

// ============================================================
// 60–61. 深海发光鱼（大鳍后肛鱼/桶眼鱼、深海银斧鱼）
// ============================================================
// 60. 大鳍后肛鱼 / 太平洋桶眼鱼 (Macropinna microstoma) - 透明玻璃罩额头 + 双发光翠绿筒眼！
stackOverrides.tongyanyu = (() => {
  const W = 72, H = 26, L = 22;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.15 });
  // 暗黑褐躯干 (x=14..58)
  for (let x = 14; x <= 58; x++) {
    const u = (x - 14) / 44;
    const hz = 1.6 + 5.2 * Math.pow(Math.sin(Math.pow(u, 0.72) * Math.PI * 0.92 + 0.06), 0.52);
    const hy = Math.max(1.3, hz * 0.75);
    for (let z = Math.floor(10 - hz); z <= Math.ceil(10 + hz); z++) {
      const nz = (z - 10) / Math.max(0.5, hz);
      if (Math.abs(nz) > 1) continue;
      const ys = hy * Math.sqrt(Math.max(0, 1 - nz * nz));
      for (let y = Math.floor(cy - ys); y <= Math.ceil(cy + ys); y++) {
        vc.set(x, y, z, dorsalVentralColor("#181c24", "#2c3442", "#465264", (nz + 1) * 0.5));
      }
    }
  }
  // 透明冰蓝玻璃穹顶头罩 (x=54..68, z=10..18)
  vc.fillEllipsoid(61, cy, 13.5, 6.8, 5.2, 4.6, (x, y, z, nx, ny, nz) => {
    // 罩内一对向上直视的荧光翠绿大筒眼！
    const inEyeL = Math.hypot(x - 61, y - (cy - 2.2), z - 14.5) < 2.1;
    const inEyeR = Math.hypot(x - 61, y - (cy + 2.2), z - 14.5) < 2.1;
    if (inEyeL || inEyeR) return z > 15 ? "#a8ff78" : "#24d858";
    return nz > 0.35 ? "#cceeff" : "#88c8e4";
  });
  // 下颌暗黑吻部
  vc.fillEllipsoid(61, cy, 8.5, 6.2, 4.4, 2.2, "#242c38");
  // 宽大桨状胸鳍与叉尾
  vc.fillEllipsoid(46, 5, 7, 6.5, 5.0, 1.2, "#465468");
  vc.fillEllipsoid(46, H - 6, 7, 6.5, 5.0, 1.2, "#465468");
  for (let x = 4; x <= 15; x++) {
    const tu = (15 - x) / 11;
    const sp = 1.6 + tu * 5.0;
    for (let z = Math.round(10 - sp); z <= Math.round(10 + sp); z++) {
      if (tu > 0.35 && Math.abs(z - 10) < (tu - 0.35) * sp * 0.9) continue;
      vc.set(x, Math.round(cy), z, "#303a4a");
    }
  }
  return vc.toStack({ id: "tongyanyu", name: "大鳍后肛鱼", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.tongyanyu = { lenCm: [12, 18] };

// 61. 深海银斧鱼 (Argyropelecus) - verify target H/W: [0.85, 1.35]
// 镜面银斧刀体 + 腹缘发光蓝紫点阵列 + 突细尾柄
stackOverrides.yinfuyu = (() => {
  const W = 38, H = 18, L = 28;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.44 });
  // 斧头状高胸体 (x=15..34, z=3..24)
  vc.fillEllipsoid(24.5, cy, 13.5, 9.8, 3.6, 10.6, (x, y, z, nx, ny, nz) => {
    const zNorm = (nz + 1) * 0.5;
    if (zNorm < 0.16 && (x % 3 === 0)) return "#58e0ff"; // 腹缘蓝光发光器
    if (zNorm > 0.85) return "#36465a";
    return dorsalVentralColor("#7890a8", "#c8dae8", "#f4faff", zNorm);
  });
  // 细长尾柄与小叉尾 (x=3..16, z=11..18)
  vc.fillEllipsoid(12, cy, 14, 5.5, 1.4, 2.8, "#b0c4d8");
  for (let x = 3; x <= 9; x++) {
    const tu = (9 - x) / 6;
    const sp = 1.5 + tu * 4.0;
    for (let z = Math.round(14 - sp); z <= Math.round(14 + sp); z++) {
      if (tu > 0.4 && Math.abs(z - 14) < (tu - 0.4) * sp) continue;
      vc.set(x, Math.round(cy), z, "#dce8f4");
    }
  }
  vc.drawEye(30, 19, { pupilHex: "#101824", irisHex: "#f0f8ff", glintHex: "#ffffff", size: 2 });
  return vc.toStack({ id: "yinfuyu", name: "深海银斧鱼", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.yinfuyu = { lenCm: [6, 10] };

// ============================================================
// 62–65. 深海节肢与热液奇观（大王具足虫、日本高脚蟹、雪人蟹、巨型管虫）
// ============================================================
// 62. 大王具足虫 (Bathynomus giganteus) - 七节淡紫灰装甲 + 7对步足 + 长触角 + BENTHIC_CRAWL
stackOverrides.dawangjuzuchong = (() => {
  const W = 80, H = 52, L = 18;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.72 });
  // 拱形七节装甲背板 (x=14..68)
  vc.fillEllipsoid(41, cy, 8, 27, 14.5, 7.2, (x, y, z, nx, ny, nz) => {
    if (nz < -0.35) return ".";
    const seg = ((x - 14) % 6 === 0) && x > 22 && x < 62;
    if (seg) return "#5a5464"; // 甲片接缝
    return dorsalVentralColor("#7c7488", "#b4acc0", "#dcd6e4", (nz + 1) * 0.5);
  });
  // 7 对左右对称步足（留足 y 边距 0 裁切！）
  for (let i = 0; i < 7; i++) {
    const lx = 24 + i * 5.8;
    for (const side of [-1, 1]) {
      drawTube(vc, [[lx, cy + side * 12, 6], [lx - 2, cy + side * 21, 3]], [1.2, 1.1, 1.0], "#9e96aa");
    }
  }
  // 一对前伸长触角
  drawTube(vc, [[66, cy - 4, 8], [76, cy - 11, 7]], [0.9, 0.9, 0.9], "#7c7488");
  drawTube(vc, [[66, cy + 4, 8], [76, cy + 11, 7]], [0.9, 0.9, 0.9], "#7c7488");
  // 大复眼
  vc.fillEllipsoid(64, cy - 6, 9, 2.2, 2.0, 1.8, "#16141c");
  vc.fillEllipsoid(64, cy + 6, 9, 2.2, 2.0, 1.8, "#16141c");
  return vc.toStack({ id: "dawangjuzuchong", name: "大王具足虫", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.dawangjuzuchong = { lenCm: [25, 45] };
locomotionOverrides.dawangjuzuchong = { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" };

// 63. 日本高脚蟹 (Macrocheira kaempferi) - 宽大画布留足边距 + 4对对称修长红白斑步足 + 梨形斑点背甲
stackOverrides.gaojiaoxie = (() => {
  const W = 86, H = 78, L = 18;
  const cy = (H - 1) / 2;
  const cx = 43;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.68 });
  // 梨形橘红白斑背甲
  vc.fillEllipsoid(cx, cy, 9, 13.5, 11.5, 5.2, (x, y, z, nx, ny, nz) => {
    const spot = hash3(Math.floor(x / 2), Math.floor(y / 2), z, 107) < 0.20;
    if (spot) return "#f8efe4";
    return dorsalVentralColor("#9c2e14", "#d85024", "#f48048", (nz + 1) * 0.5);
  });
  // 左右各 4 对超长步足（对称辐射展开，绝对 0 裁切！）
  const legAngles = [-0.55, -0.18, 0.20, 0.58];
  for (const ang of legAngles) {
    for (const side of [-1, 1]) {
      const mx = cx + Math.sin(ang) * 18;
      const my = cy + side * (22 + Math.cos(ang) * 4);
      const ex = cx + Math.sin(ang) * 34;
      const ey = cy + side * (34 - Math.abs(ang) * 5);
      drawTube(vc, [[cx + Math.sin(ang) * 8, cy + side * 9, 8], [mx, my, 9], [ex, ey, 3]], [1.3, 1.3, 1.2], (x, y, z, u) =>
        Math.floor(u * 5) % 2 === 0 ? "#dc5426" : "#f4e8dc"
      );
    }
  }
  // 一对前伸大螯
  for (const side of [-1, 1]) {
    drawTube(vc, [[cx + 9, cy + side * 6, 8], [cx + 24, cy + side * 14, 7], [cx + 33, cy + side * 9, 6]], [1.6, 1.6, 1.4], "#e45c2c");
  }
  vc.set(cx + 13, Math.round(cy - 3), 11, "#141418");
  vc.set(cx + 13, Math.round(cy + 3), 11, "#141418");
  return vc.toStack({ id: "gaojiaoxie", name: "日本高脚蟹", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.gaojiaoxie = { lenCm: [80, 300] };
locomotionOverrides.gaojiaoxie = { locomotion: "CRAB_SIDEWAYS", waterLayer: "bottom" };

// 64. 雪人蟹 (Kiwa hirsuta) - 象牙白背甲 + 标志性毛茸茸米白长毛双螯（0 裁切）
stackOverrides.xuerenxie = (() => {
  const W = 80, H = 72, L = 18;
  const cy = (H - 1) / 2;
  const cx = 36;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.68 });
  vc.fillEllipsoid(cx, cy, 8.5, 13.0, 11.5, 5.2, (x, y, z, nx, ny, nz) =>
    dorsalVentralColor("#c4beb2", "#e8e4da", "#fcfaf4", (nz + 1) * 0.5)
  );
  // 4 对对称步足
  for (const ang of [-0.45, -0.1, 0.25, 0.6]) {
    for (const side of [-1, 1]) {
      drawTube(vc, [
        [cx - 2 + Math.sin(ang) * 8, cy + side * 9, 8],
        [cx - 2 + Math.sin(ang) * 16, cy + side * 22, 7],
        [cx - 2 + Math.sin(ang) * 24, cy + side * 30, 3],
      ], [1.4, 1.4, 1.2], "#e4dfd2");
    }
  }
  // 标志性毛茸茸超长双螯（米黄丝状刚毛 setae！）
  for (const side of [-1, 1]) {
    drawTube(vc, [
      [cx + 10, cy + side * 6, 8],
      [cx + 24, cy + side * 14, 7],
      [cx + 36, cy + side * 10, 6],
    ], [2.6, 2.6, 2.0], (x, y, z) => (hash3(x, y, z, 113) < 0.35 ? "#f4e8c4" : "#fdfbf4"));
  }
  return vc.toStack({ id: "xuerenxie", name: "雪人蟹", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.xuerenxie = { lenCm: [12, 18] };
locomotionOverrides.xuerenxie = { locomotion: "CRAB_SIDEWAYS", waterLayer: "bottom" };

// 65. 巨型管虫 (Riftia pachyptila) - 象牙白几丁质管丛 + 猩红羽状鳃冠
stackOverrides.juxingguanchong = (() => {
  const W = 54, H = 54, L = 26;
  const cy = (H - 1) / 2, cx = 27;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.38 });
  // 暗色热液礁石底座
  vc.fillEllipsoid(cx, cy, 3, 18, 18, 3.2, "#3c3436");
  // 5 株高低错落管虫
  const stalks = [
    [cx, cy, 24, 4.5],
    [cx - 9, cy - 7, 20, 3.8],
    [cx + 9, cy - 6, 21, 3.8],
    [cx - 7, cy + 9, 19, 3.6],
    [cx + 8, cy + 8, 22, 4.0],
  ];
  for (const [sx, sy, topZ, r] of stalks) {
    // 白色环纹管身
    drawTube(vc, [[sx, sy, 3], [sx, sy, topZ - 5]], [r, r, 1.5], (x, y, z) =>
      z % 3 === 0 ? "#d0cac0" : "#f4f0e8"
    );
    // 鲜红羽状鳃冠
    vc.fillEllipsoid(sx, sy, topZ - 2, r * 1.15, r * 1.15, 3.6, (x, y, z, nx, ny, nz) =>
      dorsalVentralColor("#9c1018", "#dc222a", "#ff524c", (nz + 1) * 0.5)
    );
  }
  return vc.toStack({ id: "juxingguanchong", name: "巨型管虫", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.juxingguanchong = { lenCm: [100, 200] };
locomotionOverrides.juxingguanchong = { locomotion: "SESSILE_SWAY", waterLayer: "bottom" };

// ============================================================
// 66–70. 浮游奇观与叶羊（皇冠水母、僧帽水母、发光栉水母、海天使、叶羊）
// ============================================================
// 66. 皇冠水母 (Atolla wyvillei) - 暗酒红沟槽伞冠 + 发光冰蓝警戒光环 + 垂坠触手
stackOverrides.huangguanshuimu = (() => {
  const W = 54, H = 54, L = 28;
  const cx = 27, cy = 27;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.28 });
  for (let z = 11; z <= 26; z++) {
    const t = (z - 11) / 15;
    const r = 17.5 * Math.pow(Math.sin(t * Math.PI * 0.65 + 0.35), 0.6);
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const d = Math.hypot(x - cx, y - cy);
        const ang = Math.atan2(y - cy, x - cx);
        if (d <= r) {
          const ring = z >= 13 && z <= 16 && d > r * 0.65;
          const groove = Math.cos(ang * 12) > 0.65 && t < 0.5;
          let col = dorsalVentralColor("#7a1428", "#b82442", "#e8546e", t);
          if (ring) col = "#48d8ff"; // 标志性深海蓝光防盗警报环！
          else if (groove) col = "#540c1a";
          vc.set(x, y, z, col);
        }
      }
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    drawTube(vc, [
      [cx + Math.cos(a) * 10, cy + Math.sin(a) * 10, 12],
      [cx + Math.cos(a) * 8, cy + Math.sin(a) * 8, 2],
    ], [1.4, 1.4, 1.2], "#981c38");
  }
  return vc.toStack({ id: "huangguanshuimu", name: "皇冠水母", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.huangguanshuimu = { lenCm: [15, 30] };
locomotionOverrides.huangguanshuimu = { locomotion: "JELLYFISH_PULSE", waterLayer: "mid" };

// 67. 僧帽水母 (Physalia physalis) - 透明蓝紫风帆气囊 + 粉红帆脊 + 宝蓝长触手
stackOverrides.sengmaoshuimu = (() => {
  const W = 60, H = 40, L = 26;
  const cx = 30, cy = 20;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.36 });
  // 倾斜风帆浮囊 (z=12..25)
  vc.fillEllipsoid(cx, cy, 18, 20, 10, 6.8, (x, y, z, nx, ny, nz) => {
    if (nz > 0.65 && Math.abs(ny) < 0.35) return "#f478b8"; // 粉红帆脊
    return dorsalVentralColor("#3c58d8", "#7898f4", "#c4d8ff", (nz + 1) * 0.5);
  });
  // 下垂宝蓝紫毒触手
  for (let i = -3; i <= 3; i++) {
    const tx = cx + i * 4.5;
    drawTube(vc, [[tx, cy + (i % 2) * 3, 13], [tx - 3, cy - (i % 2) * 3, 2]], [1.5, 1.5, 1.2], (x, y, z, u) =>
      mixColor("#2840b8", "#7c30c8", u)
    );
  }
  return vc.toStack({ id: "sengmaoshuimu", name: "僧帽水母", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.sengmaoshuimu = { lenCm: [15, 30] };
locomotionOverrides.sengmaoshuimu = { locomotion: "JELLYFISH_PULSE", waterLayer: "top" };

// 68. 发光栉水母 (Beroe / Mnemiopsis) - 冰蓝透亮圆钟体 + 八列彩虹生物荧光栉板
stackOverrides.zhishuimu = (() => {
  const W = 48, H = 48, L = 24;
  const cx = 24, cy = 24;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.30 });
  const rainbow = ["#ff4898", "#ff9838", "#f8e848", "#48f098", "#38d8ff", "#7878ff", "#d858ff", "#48f8e0"];
  vc.fillEllipsoid(cx, cy, 12, 15.5, 15.5, 10.5, (x, y, z, nx, ny, nz) => {
    const ang = Math.atan2(ny, nx);
    const seg = Math.abs(((ang / (Math.PI / 4)) % 1 + 1) % 1 - 0.5);
    if (seg < 0.14 && Math.hypot(nx, ny) > 0.65) {
      const idx = Math.abs(Math.floor(z * 0.7)) % rainbow.length;
      return rainbow[idx];
    }
    return dorsalVentralColor("#a8d4f0", "#d4ecfc", "#f0f9ff", (nz + 1) * 0.5);
  });
  return vc.toStack({ id: "zhishuimu", name: "发光栉水母", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.zhishuimu = { lenCm: [8, 16] };
locomotionOverrides.zhishuimu = { locomotion: "JELLYFISH_PULSE", waterLayer: "mid" };

// 69. 海天使 (Clione limacina) - 冰透微蓝双翼天使体 + 发光暖橙内脏核 + 头顶小触角
stackOverrides.haitianshi = (() => {
  const W = 48, H = 48, L = 26;
  const cx = 24, cy = 24;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.34 });
  // 垂直水滴冰透躯干 (z=2..23)
  vc.fillEllipsoid(cx, cy, 13, 6.2, 6.2, 10.5, (x, y, z, nx, ny, nz) => {
    // 中央暖橙发光内脏核
    if (Math.hypot(nx, ny, (nz - 0.05) * 1.4) < 0.58) return "#ff6c28";
    return dorsalVentralColor("#b4dcf4", "#daf0fc", "#f4fbff", (nz + 1) * 0.5);
  });
  // 头顶一对萌角
  vc.fillEllipsoid(cx, cy - 3.5, 24, 1.5, 1.5, 2.0, "#ff7838");
  vc.fillEllipsoid(cx, cy + 3.5, 24, 1.5, 1.5, 2.0, "#ff7838");
  // 左右优雅透明小天使翼 (parapodia)
  vc.fillEllipsoid(cx, cy - 11, 16, 4.2, 7.5, 2.6, "#d4eefc");
  vc.fillEllipsoid(cx, cy + 11, 16, 4.2, 7.5, 2.6, "#d4eefc");
  return vc.toStack({ id: "haitianshi", name: "海天使", category: "远海", region: "global", group: "深海奇观" });
})();
metaOverrides.haitianshi = { lenCm: [2, 4] };
locomotionOverrides.haitianshi = { locomotion: "JELLYFISH_PULSE", waterLayer: "mid" };

// 70. 叶羊 (Costasiella kuroshimae) - 奶油白萌羊脸 + 豆豆黑眼 + 翠绿粉尖叶片露鳃
stackOverrides.yeyang = (() => {
  const W = 54, H = 40, L = 18;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.84 });
  // 奶油白软体身与萌头
  vc.fillEllipsoid(26, cy, 6.5, 18.0, 9.5, 4.5, "#faf8f0");
  vc.fillEllipsoid(43, cy, 7.5, 6.5, 6.8, 4.6, "#fffdf8");
  // 头部小羊耳嗅角（黑尖）
  drawTube(vc, [[44, cy - 3, 11], [47, cy - 6, 15]], [1.2, 1.2, 1.2], (x, y, z, u) => (u > 0.65 ? "#20242a" : "#faf8f0"));
  drawTube(vc, [[44, cy + 3, 11], [47, cy + 6, 15]], [1.2, 1.2, 1.2], (x, y, z, u) => (u > 0.65 ? "#20242a" : "#faf8f0"));
  // 背部成簇翠绿粉红尖叶片露鳃 (cerata)
  const leaves = [
    [34, cy - 6], [34, cy + 6], [28, cy - 8], [28, cy], [28, cy + 8],
    [21, cy - 7], [21, cy], [21, cy + 7], [14, cy - 5], [14, cy + 5],
  ];
  for (const [lx, ly] of leaves) {
    drawTube(vc, [[lx, ly, 9], [lx - 2, ly + (ly < cy ? -3 : ly > cy ? 3 : 0), 16]], [2.2, 2.0, 1.8], (x, y, z, u) =>
      u > 0.72 ? "#ff689c" : mixColor("#289c3c", "#68d858", u)
    );
  }
  // 可爱近距黑豆眼 + 腮红
  vc.set(48, Math.round(cy - 2), 9, "#14161a");
  vc.set(48, Math.round(cy + 2), 9, "#14161a");
  vc.set(47, Math.round(cy - 4), 8, "#ff98b4");
  vc.set(47, Math.round(cy + 4), 8, "#ff98b4");
  return vc.toStack({ id: "yeyang", name: "叶羊", category: "近海", region: "global", group: "深海奇观" });
})();
metaOverrides.yeyang = { lenCm: [1, 2] };
locomotionOverrides.yeyang = { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" };

module.exports = {
  metaOverrides,
  stackOverrides,
  locomotionOverrides,
};
