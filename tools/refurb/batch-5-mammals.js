// 鱼册 · 批次 5 模块 3：海兽海龟 30 种精修 (batch-5-mammals.js)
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
// 通用鲸豚海牛构建器（水平尾叶上下打尾 CETACEAN_FLUKE）
// ============================================================
function buildCetacean(spec) {
  const W = spec.W || 88;
  const H = spec.H || 48;
  const L = spec.L || 22;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: spec.layerStep || 1.15 });

  const xTail = spec.xTail || 14;
  const xNose = spec.xNose || W - 5;
  const czMid = spec.czMid || (L - 1) * 0.45;
  const maxRZ = spec.maxRZ || 6.4;
  const maxRY = spec.maxRY || 6.8;

  // 1) 流线鲸豚躯干
  for (let x = xTail; x <= xNose; x++) {
    const u = (x - xTail) / Math.max(1, xNose - xTail); // 0=尾柄, 1=吻端
    let prof = Math.pow(Math.sin(Math.pow(u, spec.bodyPow || 0.62) * Math.PI), spec.bodyExp || 0.56);
    if (spec.squareHead && u > 0.62) {
      // 抹香鲸方正巨颅
      const sh = clamp((u - 0.62) / 0.38, 0, 1);
      prof = Math.max(prof, 0.92 * Math.pow(1 - Math.pow(sh, 5.0), 0.35));
    }
    if (spec.melon && u > 0.72) {
      const mt = (u - 0.72) / 0.28;
      prof = Math.max(prof, 0.72 * Math.sin(mt * Math.PI * 0.85));
    }
    if (spec.beak && u > 0.80) {
      const bt = (u - 0.80) / 0.20;
      prof = Math.max(0.22, prof * (1 - bt * 0.55));
    }
    const rz = Math.max(1.3, maxRZ * prof);
    const ry = Math.max(1.5, maxRY * prof);
    const zShift = spec.zShiftFn ? spec.zShiftFn(u) : 0;
    const cz = czMid + zShift;

    for (let z = Math.max(1, Math.floor(cz - rz)); z <= Math.min(L - 2, Math.ceil(cz + rz)); z++) {
      const nz = (z - cz) / Math.max(0.5, rz);
      if (Math.abs(nz) > 1) continue;
      const ys = ry * Math.sqrt(Math.max(0, 1 - nz * nz));
      const zNorm = clamp((nz + 1) * 0.5, 0, 1);
      for (let y = Math.max(1, Math.floor(cy - ys)); y <= Math.min(H - 2, Math.ceil(cy + ys)); y++) {
        const ny = (y - cy) / Math.max(0.5, ry);
        const col = spec.bodyColor(u, zNorm, ny, x, y, z);
        if (col) vc.set(x, y, z, col);
      }
    }
  }

  // 2) 标志性水平尾叶 (Flukes: 沿 Y 轴左右对称展开！)
  const flukeSpan = spec.flukeSpan || 14;
  const flukeType = spec.flukeType || "notched";
  for (let x = Math.max(2, xTail - 11); x <= xTail + 2; x++) {
    const tu = (xTail + 2 - x) / 13; // 0=尾柄, 1=尾叶后缘
    if (flukeType === "spoon") {
      // 海牛圆勺形水平大尾
      const r = flukeSpan * Math.sin(clamp(tu * 0.95 + 0.05, 0, 1) * Math.PI);
      for (let y = Math.round(cy - r); y <= Math.round(cy + r); y++) {
        const c = spec.flukeColor ? spec.flukeColor(tu, (y - cy) / Math.max(1, r)) : spec.finColor;
        vc.set(x, y, Math.round(czMid), c);
        vc.set(x, y, Math.round(czMid) + 1, c);
      }
    } else {
      // 经典鲸豚/儒艮双叶水平尾鳍（中央有V形缺口）
      const span = 2.0 + flukeSpan * Math.pow(tu, 0.72);
      const notch = tu > 0.55 ? (tu - 0.55) * flukeSpan * 0.85 : 0;
      for (let y = Math.max(2, Math.round(cy - span)); y <= Math.min(H - 3, Math.round(cy + span)); y++) {
        const ay = Math.abs(y - cy);
        if (ay < notch) continue;
        if (tu > 0.85 && ay < span * 0.5) continue;
        const c = spec.flukeColor ? spec.flukeColor(tu, (y - cy) / Math.max(1, span)) : spec.finColor;
        vc.set(x, y, Math.round(czMid), c);
        vc.set(x, y, Math.round(czMid) + 1, c);
      }
    }
  }

  // 3) 胸鳍（左右对称斜向后外展，留足 Y 边距零裁切）
  const pecX = spec.pecX || Math.round(xTail + (xNose - xTail) * 0.64);
  const pecSpan = spec.pecSpan || 10;
  const pecBack = spec.pecBack || 8;
  const pecThick = spec.pecThick || 2.4;
  for (const side of [-1, 1]) {
    drawTube(vc, [
      [pecX, cy + side * (maxRY * 0.65), czMid - 1.5],
      [pecX - pecBack * 0.5, cy + side * (maxRY * 0.65 + pecSpan * 0.55), czMid - 2.5],
      [pecX - pecBack, cy + side * (maxRY * 0.65 + pecSpan), czMid - 3.0],
    ], (u) => [pecThick * (1 - u * 0.45), pecThick * 0.9 * (1 - u * 0.4), 1.3], (x, y, z, u) =>
      spec.pecColor ? (typeof spec.pecColor === "function" ? spec.pecColor(u) : spec.pecColor) : spec.finColor
    );
  }

  // 4) 背鳍（无背鳍鲸如白鲸/独角鲸/露脊鲸/灰鲸/江豚/海牛/儒艮不绘制）
  if (spec.dorsal) {
    const dx0 = spec.dorsal.x0;
    const dx1 = spec.dorsal.x1;
    const dh = spec.dorsal.h;
    const sweep = spec.dorsal.sweep || 0.35;
    for (let z = Math.round(czMid + maxRZ * 0.65); z <= Math.min(L - 1, Math.round(czMid + maxRZ * 0.65 + dh)); z++) {
      const f = (z - (czMid + maxRZ * 0.65)) / Math.max(1, dh);
      const a = Math.round(dx0 - f * sweep * (dx1 - dx0));
      const b = Math.round(dx1 - f * (0.75 + sweep * 0.5) * (dx1 - dx0));
      for (let x = Math.min(a, b); x <= Math.max(a, b); x++) {
        const col = spec.dorsal.color || spec.finColor;
        vc.set(x, Math.round(cy), z, col);
        if (f < 0.45) {
          vc.set(x, Math.round(cy) - 1, z, col);
          vc.set(x, Math.round(cy) + 1, z, col);
        }
      }
    }
  }

  if (spec.extraFn) spec.extraFn(vc, { W, H, L, cy, xTail, xNose, czMid, maxRZ, maxRY });

  const eyeX = spec.eyeX || Math.round(xTail + (xNose - xTail) * 0.85);
  const eyeZ = spec.eyeZ || Math.round(czMid + 0.5);
  vc.drawEye(eyeX, eyeZ, spec.eyeOpts || { pupilHex: "#101418", irisHex: "#586878", glintHex: "#ffffff" });

  return vc.toStack({
    id: spec.id,
    name: spec.name,
    category: spec.water || "远海",
    region: spec.region || "global",
    group: "海兽海龟",
    conservation: true,
  });
}

// 71. 蓝鲸 (Balaenoptera musculus) - 钢蓝灰斑驳巨躯 + 淡色喉褶 + 靠后小背鳍
stackOverrides.lanjing = buildCetacean({
  id: "lanjing", name: "蓝鲸", W: 90, H: 48, L: 22, maxRZ: 6.2, maxRY: 6.6, pecSpan: 10, flukeSpan: 15,
  finColor: "#365678",
  dorsal: { x0: 26, x1: 33, h: 3.2, sweep: 0.4, color: "#304e6e" },
  bodyColor: (u, zNorm, ny, x, y, z) => {
    if (u > 0.52 && zNorm < 0.34) return (Math.round(z) % 2 === 0) ? "#9eb6cc" : "#c8d8e6"; // 标志喉褶
    const dapple = hash3(Math.floor(x / 2), Math.floor(y / 2), Math.floor(z / 2), 131) < 0.22;
    const base = dorsalVentralColor("#2a4a6e", "#4e769c", "#b8cde0", zNorm);
    return dapple ? mixColor(base, "#8eb0cc", 0.55) : base;
  },
});
metaOverrides.lanjing = { lenCm: [2200, 3000] };
locomotionOverrides.lanjing = { locomotion: "CETACEAN_FLUKE", waterLayer: "top" };

// 72. 座头鲸 (Megaptera novaeangliae) - 标志性超长翼状雪白大胸鳍（H=60 留足边距 0 裁切！）+ 吻部瘤结
stackOverrides.zuotoujing = buildCetacean({
  id: "zuotoujing", name: "座头鲸", W: 88, H: 60, L: 22, maxRZ: 6.5, maxRY: 7.0,
  pecX: 59, pecSpan: 21, pecBack: 15, pecThick: 2.8, flukeSpan: 16,
  finColor: "#1c222a",
  pecColor: (u) => (u > 0.15 ? "#eef4fa" : "#2c3440"), // 超长雪白翼状胸鳍！
  dorsal: { x0: 32, x1: 40, h: 3.6, sweep: 0.35, color: "#1c222a" },
  bodyColor: (u, zNorm, ny, x, y, z) => {
    if (u > 0.55 && zNorm < 0.32) return (Math.round(z) % 2 === 0) ? "#dce4ec" : "#f4f8fc";
    if (u > 0.82 && zNorm > 0.58 && (x % 3 === 0)) return "#4a5462"; // 吻部瘤状突起
    return dorsalVentralColor("#161c24", "#28323e", "#dce6f0", zNorm);
  },
});
metaOverrides.zuotoujing = { lenCm: [1200, 1600] };
locomotionOverrides.zuotoujing = { locomotion: "CETACEAN_FLUKE", waterLayer: "top" };

// 73. 抹香鲸 (Physeter macrocephalus) - 标志性占体长1/3的巨型方正头颅 + 窄下颌 + 背瘤嵴
stackOverrides.moxiangjing = buildCetacean({
  id: "moxiangjing", name: "抹香鲸", W: 88, H: 46, L: 22, maxRZ: 6.6, maxRY: 6.6,
  squareHead: true, pecSpan: 8, pecBack: 5, flukeSpan: 14,
  finColor: "#2e343c",
  dorsal: { x0: 30, x1: 38, h: 2.6, sweep: 0.2, color: "#323842" },
  bodyColor: (u, zNorm, ny, x, y, z) => {
    if (u > 0.66 && zNorm < 0.20) return "#9aa4b0"; // 窄下颌白唇缘
    const wrinkle = (x % 4 === 0) && hash3(x, y, z, 141) < 0.28;
    const base = dorsalVentralColor("#282e36", "#464e58", "#76808c", zNorm);
    return wrinkle ? shadeColor(base, 0.86) : base;
  },
  eyeX: 62, eyeZ: 9,
});
metaOverrides.moxiangjing = { lenCm: [1100, 1800] };
locomotionOverrides.moxiangjing = { locomotion: "CETACEAN_FLUKE", waterLayer: "top" };

// 74. 虎鲸 (Orcinus orca) - verify target H/W: [0.35, 0.60]
// 黑白高对比 + 雪白椭圆形眼后斑 + 高耸威武背鳍 + 灰白马鞍斑
stackOverrides.hujing = buildCetacean({
  id: "hujing", name: "虎鲸", W: 86, H: 48, L: 28, layerStep: 1.28, czMid: 10.5, maxRZ: 6.8, maxRY: 7.4,
  pecX: 58, pecSpan: 11, pecBack: 6, pecThick: 3.2, flukeSpan: 15,
  finColor: "#121418",
  dorsal: { x0: 40, x1: 50, h: 12.5, sweep: 0.22, color: "#121418" }, // 标志超高耸剑形背鳍！
  bodyColor: (u, zNorm) => {
    // 标志雪白眼后椭圆斑
    if (Math.hypot((u - 0.77) * 5.2, (zNorm - 0.60) * 3.8) < 0.36) return "#f8fafc";
    // 背鳍后淡灰马鞍斑
    if (u > 0.34 && u < 0.48 && zNorm > 0.68) return "#7c8694";
    // 腹面与后体侧上扬白斑
    if (zNorm < 0.30) return "#f8fafc";
    if (u > 0.24 && u < 0.44 && zNorm < 0.56 - Math.abs(u - 0.34) * 1.6) return "#f8fafc";
    return dorsalVentralColor("#101216", "#1a1e24", "#282e36", zNorm);
  },
  eyeX: 73, eyeZ: 10,
});
metaOverrides.hujing = { lenCm: [600, 900] };
locomotionOverrides.hujing = { locomotion: "CETACEAN_FLUKE", waterLayer: "top" };

// 75. 白鲸 (Delphinapterus leucas) - 乳白圆润瓜额 + 无背鳍 + 微笑短吻
stackOverrides.baijing = buildCetacean({
  id: "baijing", name: "白鲸", W: 84, H: 46, L: 22, maxRZ: 6.5, maxRY: 7.0,
  melon: true, pecSpan: 9, pecBack: 5, flukeSpan: 13,
  finColor: "#dce6f0",
  bodyColor: (u, zNorm) => dorsalVentralColor("#d4e0ec", "#eef4fa", "#ffffff", zNorm),
  eyeX: 70, eyeZ: 10,
});
metaOverrides.baijing = { lenCm: [350, 500] };
locomotionOverrides.baijing = { locomotion: "CETACEAN_FLUKE", waterLayer: "top" };

// 76. 独角鲸 (Monodon monoceros) - 灰白斑驳体 + 无背鳍 + 超长螺旋象牙长牙（W=96 0裁切！）
stackOverrides.dujiaojing = buildCetacean({
  id: "dujiaojing", name: "独角鲸", W: 96, H: 46, L: 22, xNose: 72, maxRZ: 6.2, maxRY: 6.8,
  melon: true, pecSpan: 9, pecBack: 5, flukeSpan: 13,
  finColor: "#5c6878",
  bodyColor: (u, zNorm, ny, x, y, z) => {
    const spot = hash3(Math.floor(x / 2), Math.floor(y / 2), Math.floor(z / 2), 151) < 0.28;
    if (zNorm < 0.36) return "#eef2f6";
    return spot ? "#343e4c" : dorsalVentralColor("#5c6876", "#9ca8b6", "#e4eaf0", zNorm);
  },
  extraFn: (vc, { cy, czMid }) => {
    // 标志性超长螺旋象牙独角（x=71..94）
    drawTube(vc, [[71, cy, czMid + 0.5], [94, cy, czMid + 1.2]], (u) => [1.4 - u * 0.7, 1.3 - u * 0.6, 1.3 - u * 0.6], (x) =>
      (Math.round(x) % 3 === 0) ? "#cbb888" : "#f8f0d8"
    );
  },
  eyeX: 64, eyeZ: 10,
});
metaOverrides.dujiaojing = { lenCm: [400, 550] };
locomotionOverrides.dujiaojing = { locomotion: "CETACEAN_FLUKE", waterLayer: "top" };

// 77. 灰鲸 (Eschrichtius robustus) - 灰褐斑驳藤壶白斑 + 无背鳍背节瘤
stackOverrides.huijing = buildCetacean({
  id: "huijing", name: "灰鲸", W: 88, H: 46, L: 22, maxRZ: 6.2, maxRY: 6.6, pecSpan: 9, flukeSpan: 14,
  finColor: "#4c545e",
  bodyColor: (u, zNorm, ny, x, y, z) => {
    const barnacle = hash3(Math.floor(x / 2), Math.floor(y / 2), z, 161) < 0.16;
    if (barnacle && zNorm > 0.35) return "#e2ded2"; // 标志藤壶白斑
    return dorsalVentralColor("#464e58", "#6c7682", "#a8b2bc", zNorm);
  },
  extraFn: (vc, { cy, czMid }) => {
    // 背部后段一列小瘤节（无背鳍）
    for (const kx of [24, 29, 34, 39]) vc.fillEllipsoid(kx, cy, czMid + 5.6, 1.5, 1.0, 1.3, "#545c66");
  },
});
metaOverrides.huijing = { lenCm: [1200, 1500] };
locomotionOverrides.huijing = { locomotion: "CETACEAN_FLUKE", waterLayer: "top" };

// 78. 露脊鲸 (Eubalaena) - 浑圆漆黑无背鳍 + 标志头部米白糙皮角质瘤 (callosities)
stackOverrides.lujijing = buildCetacean({
  id: "lujijing", name: "露脊鲸", W: 86, H: 48, L: 22, maxRZ: 7.2, maxRY: 7.6, pecSpan: 10, pecBack: 5, pecThick: 3.0, flukeSpan: 15,
  finColor: "#16181e",
  bodyColor: (u, zNorm) => {
    // 标志性头部米白角质糙皮斑 (bonnet & chin callosities)
    if (u > 0.84 && zNorm > 0.56) return "#ebe4d0";
    if (u > 0.72 && u < 0.80 && zNorm > 0.62) return "#e0d8c4";
    if (u > 0.78 && u < 0.88 && zNorm < 0.25) return "#e4dcc8";
    return dorsalVentralColor("#12141a", "#1e222a", "#303642", zNorm);
  },
});
metaOverrides.lujijing = { lenCm: [1300, 1700] };
locomotionOverrides.lujijing = { locomotion: "CETACEAN_FLUKE", waterLayer: "top" };

// 79. 长须鲸 (Balaenoptera physalus) - 极流线深炭灰背 + 雪白腹 + 颈后V形浅色人字纹 + 白右下颌
stackOverrides.changxujing = buildCetacean({
  id: "changxujing", name: "长须鲸", W: 90, H: 46, L: 22, maxRZ: 5.8, maxRY: 6.2, pecSpan: 9, flukeSpan: 14,
  finColor: "#2e3c4c",
  dorsal: { x0: 28, x1: 36, h: 4.5, sweep: 0.45, color: "#283646" },
  bodyColor: (u, zNorm) => {
    if (u > 0.78 && zNorm < 0.44) return "#f0f4f8"; // 标志性白色下颌
    if (Math.abs((u - 0.68) - (zNorm - 0.6) * 0.25) < 0.035 && zNorm > 0.5) return "#a8b8c8"; // V形浅灰纹
    if (zNorm < 0.34) return "#eef2f6";
    return dorsalVentralColor("#24303e", "#465668", "#dce4ec", zNorm);
  },
});
metaOverrides.changxujing = { lenCm: [1800, 2400] };
locomotionOverrides.changxujing = { locomotion: "CETACEAN_FLUKE", waterLayer: "top" };

// 80. 宽吻海豚 (Tursiops truncatus) - 经典流线钢灰海豚 + 微笑宽吻 + 镰刀背鳍
stackOverrides.kuanwenhaitun = buildCetacean({
  id: "kuanwenhaitun", name: "宽吻海豚", W: 84, H: 44, L: 22, maxRZ: 5.6, maxRY: 5.8,
  beak: true, pecX: 54, pecSpan: 9, pecBack: 7, flukeSpan: 12,
  finColor: "#4a6278",
  dorsal: { x0: 38, x1: 48, h: 5.8, sweep: 0.48, color: "#445c72" },
  bodyColor: (u, zNorm) => dorsalVentralColor("#3c546c", "#6c869e", "#dce6f0", zNorm),
  eyeX: 66, eyeZ: 10,
});
metaOverrides.kuanwenhaitun = { lenCm: [220, 380] };
locomotionOverrides.kuanwenhaitun = { locomotion: "CETACEAN_FLUKE", waterLayer: "top" };

// 81. 中华白海豚 (Sousa chinensis) - 粉嫩珍珠玫瑰色 + 细长吻 + 低矮背丘鳍
stackOverrides.zhonghuabaihaisun = buildCetacean({
  id: "zhonghuabaihaisun", name: "中华白海豚", water: "河口", region: "china",
  W: 84, H: 44, L: 22, maxRZ: 5.5, maxRY: 5.6, beak: true, pecX: 54, pecSpan: 9, pecBack: 6, flukeSpan: 12,
  finColor: "#f0b4c0",
  dorsal: { x0: 38, x1: 49, h: 3.8, sweep: 0.3, color: "#ecacb8" },
  bodyColor: (u, zNorm) => dorsalVentralColor("#e49eac", "#f6c6d0", "#fff0f4", zNorm),
  eyeX: 66, eyeZ: 10,
});
metaOverrides.zhonghuabaihaisun = { lenCm: [200, 260] };
locomotionOverrides.zhonghuabaihaisun = { locomotion: "CETACEAN_FLUKE", waterLayer: "top" };

// 82. 飞旋海豚 (Stenella longirostris) - 纤长黑尖细吻 + 三段分色（深灰背/中灰侧/雪白腹）+ 高三角背鳍
stackOverrides.feixuanhaitun = buildCetacean({
  id: "feixuanhaitun", name: "飞旋海豚", W: 86, H: 44, L: 22, maxRZ: 5.0, maxRY: 5.2,
  beak: true, pecX: 54, pecSpan: 9, pecBack: 7, flukeSpan: 12,
  finColor: "#263240",
  dorsal: { x0: 40, x1: 48, h: 6.2, sweep: 0.15, color: "#263240" },
  bodyColor: (u, zNorm) => {
    if (u > 0.88) return "#1c2430"; // 黑吻尖
    if (zNorm > 0.66) return "#283444"; // 深炭背披风
    if (zNorm > 0.36) return "#7c8e9e"; // 浅灰体侧
    return "#f4f8fc"; // 雪白腹部
  },
  eyeX: 66, eyeZ: 10,
});
metaOverrides.feixuanhaitun = { lenCm: [160, 220] };
locomotionOverrides.feixuanhaitun = { locomotion: "CETACEAN_FLUKE", waterLayer: "top" };

// 83. 东亚江豚 (Neophocaena asiaeorientalis) - 微笑圆瓜额无嘴喙 + 无背鳍光滑圆背
stackOverrides.jiangtun = buildCetacean({
  id: "jiangtun", name: "东亚江豚", water: "河口", region: "china",
  W: 80, H: 44, L: 20, maxRZ: 5.6, maxRY: 5.8, melon: true, pecX: 52, pecSpan: 8, pecBack: 6, flukeSpan: 11,
  finColor: "#5c6874",
  bodyColor: (u, zNorm) => dorsalVentralColor("#4e5a66", "#7e8c98", "#cfd8e0", zNorm),
  eyeX: 66, eyeZ: 9,
});
metaOverrides.jiangtun = { lenCm: [120, 180] };
locomotionOverrides.jiangtun = { locomotion: "CETACEAN_FLUKE", waterLayer: "top" };

// 84. 海牛 (Trichechus) - 憨厚圆胖暖灰体 + 宽钝胡须吻 + 圆勺形水平大尾
stackOverrides.hainiu = buildCetacean({
  id: "hainiu", name: "海牛", water: "河口", W: 82, H: 42, L: 20, maxRZ: 6.4, maxRY: 7.4,
  flukeType: "spoon", flukeSpan: 11, pecX: 56, pecSpan: 7, pecBack: 4, pecThick: 2.6,
  finColor: "#6e6e6c",
  bodyColor: (u, zNorm, ny, x, y, z) => {
    const wrinkle = (x % 5 === 0) && hash3(x, y, z, 171) < 0.25;
    const base = dorsalVentralColor("#5c5e5e", "#848684", "#b8bab6", zNorm);
    return wrinkle ? shadeColor(base, 0.88) : base;
  },
  eyeX: 70, eyeZ: 10,
});
metaOverrides.hainiu = { lenCm: [280, 380] };
locomotionOverrides.hainiu = { locomotion: "CETACEAN_FLUKE", waterLayer: "mid" };

// 85. 儒艮 (Dugong dugon) - 流线暖褐灰体 + 下倾草食吻 + 缺口鲸形水平尾叶
stackOverrides.rugen = buildCetacean({
  id: "rugen", name: "儒艮", water: "近海", W: 82, H: 44, L: 20, maxRZ: 6.0, maxRY: 6.6,
  flukeType: "notched", flukeSpan: 12, pecX: 56, pecSpan: 7.5, pecBack: 5, pecThick: 2.4,
  finColor: "#7c7064",
  bodyColor: (u, zNorm) => dorsalVentralColor("#685c52", "#94887c", "#ccc2b6", zNorm),
  eyeX: 70, eyeZ: 10,
});
metaOverrides.rugen = { lenCm: [240, 320] };
locomotionOverrides.rugen = { locomotion: "CETACEAN_FLUKE", waterLayer: "mid" };

// ============================================================
// 86–93. 鳍足类海兽（海象、港海豹、竖琴海豹、象海豹、豹海豹、加州海狮、北海狮、海狗）
// ============================================================
function buildPinniped(spec) {
  const W = spec.W || 82, H = spec.H || 46, L = spec.L || 24;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: spec.layerStep || 1.18 });
  const raised = !!spec.raisedHead; // 海狮/海狗昂首姿态

  const pts = raised
    ? [[10, cy, 8], [26, cy, 8.5], [44, cy, 10], [58, cy, 13], [68, cy, 17], [74, cy, 17.5]]
    : [[10, cy, 9], [28, cy, 9.5], [48, cy, 10.5], [64, cy, 11.5], [74, cy, 11.5]];

  drawTube(vc, pts, (u) => {
    const r = (spec.baseR || 6.4) * (0.34 + 0.66 * Math.sin(Math.pow(u, 0.7) * Math.PI * 0.88 + 0.1));
    const headBoost = u > 0.78 ? (spec.headScale || 0.78) : 1.0;
    return [r * 1.1 * headBoost, r * 0.95 * headBoost, r * 0.88 * headBoost];
  }, (x, y, z, u, nx, ny, nz) => spec.bodyColor(u, clamp((nz + 1) * 0.5, 0, 1), x, y, z));

  // 左右前鳍肢（海狮/海狗修长翼状，海豹短巧）
  const fSpan = spec.flipperSpan || (raised ? 13 : 8);
  const fBack = spec.flipperBack || (raised ? 10 : 6);
  const fx0 = raised ? 54 : 56;
  const fz0 = raised ? 8.5 : 8.5;
  for (const side of [-1, 1]) {
    drawTube(vc, [
      [fx0, cy + side * 4.5, fz0],
      [fx0 - fBack * 0.5, cy + side * (4.5 + fSpan * 0.55), fz0 - 1.5],
      [fx0 - fBack, cy + side * (4.5 + fSpan), fz0 - 2.5],
    ], [2.4, 2.0, 1.3], spec.finColor);
  }
  // 后双鳍足
  for (const side of [-1, 1]) {
    drawTube(vc, [[13, cy + side * 2, 8.5], [4, cy + side * 5.5, 8.0]], [2.2, 2.0, 1.3], spec.finColor);
  }

  if (spec.extraFn) spec.extraFn(vc, { W, H, L, cy, pts });
  const head = pts[pts.length - 1];
  vc.drawEye(head[0] - 3, head[2] + 1.5, spec.eyeOpts || { pupilHex: "#101216", irisHex: "#5a4a3a", glintHex: "#ffffff" });

  return vc.toStack({
    id: spec.id,
    name: spec.name,
    category: "近海",
    region: "global",
    group: "海兽海龟",
    conservation: true,
  });
}

// 86. 海象 (Odobenus rosmarus) - 敦实肉桂褐褶皱体 + 茂密米白胡须垫 + 一对醒目长象牙！
stackOverrides.haixiang = buildPinniped({
  id: "haixiang", name: "海象", baseR: 7.4, headScale: 0.75, finColor: "#6a442e",
  bodyColor: (u, zNorm, x, y, z) => {
    if (u > 0.88 && zNorm < 0.55) return "#e0d0b8"; // 茂密刚毛胡须垫
    const wrinkle = (x % 4 === 0) && hash3(x, y, z, 181) < 0.25;
    const base = dorsalVentralColor("#683e28", "#986446", "#c49474", zNorm);
    return wrinkle ? shadeColor(base, 0.85) : base;
  },
  extraFn: (vc, { cy }) => {
    // 标志性一对长象牙（向下垂伸）
    drawTube(vc, [[74, cy - 2.6, 10], [75, cy - 2.8, 3.5]], [1.3, 1.1, 1.1], "#f8f4e4");
    drawTube(vc, [[74, cy + 2.6, 10], [75, cy + 2.8, 3.5]], [1.3, 1.1, 1.1], "#f8f4e4");
  },
});
metaOverrides.haixiang = { lenCm: [260, 360] };
locomotionOverrides.haixiang = { locomotion: "PINNIPED_SWIM", waterLayer: "top" };

// 87. 港海豹 (Phoca vitulina) - 银灰斑点萌海豹
stackOverrides.ganghaibao = buildPinniped({
  id: "ganghaibao", name: "港海豹", baseR: 6.2, finColor: "#4c5660",
  bodyColor: (u, zNorm, x, y, z) => {
    const spot = hash3(Math.floor(x / 2), Math.floor(y / 2), Math.floor(z / 2), 191) < 0.24;
    if (spot && zNorm > 0.25) return "#2c343e";
    return dorsalVentralColor("#5c6874", "#98a4b0", "#dce4ec", zNorm);
  },
});
metaOverrides.ganghaibao = { lenCm: [140, 190] };
locomotionOverrides.ganghaibao = { locomotion: "PINNIPED_SWIM", waterLayer: "top" };

// 88. 竖琴海豹 (Pagophilus groenlandicus) - 雪白皮毛 + 漆黑头罩 + 背部黑竖琴马蹄鞍斑
stackOverrides.shuqinghaibao = buildPinniped({
  id: "shuqinghaibao", name: "竖琴海豹", baseR: 6.2, finColor: "#c8d0d8",
  bodyColor: (u, zNorm) => {
    if (u > 0.80) return "#16181e"; // 漆黑面罩
    if (u > 0.28 && u < 0.68 && zNorm > 0.42 && zNorm < 0.82 && (Math.abs(u - 0.48) > 0.08 || zNorm > 0.66)) return "#16181e"; // 标志竖琴马蹄斑
    return dorsalVentralColor("#d4dce4", "#eef2f6", "#ffffff", zNorm);
  },
});
metaOverrides.shuqinghaibao = { lenCm: [160, 190] };
locomotionOverrides.shuqinghaibao = { locomotion: "PINNIPED_SWIM", waterLayer: "top" };

// 89. 象海豹 (Mirounga) - 庞大橄榄棕躯 + 标志性肥大下垂象鼻吻！
stackOverrides.xianghaibao = buildPinniped({
  id: "xianghaibao", name: "象海豹", baseR: 7.4, headScale: 0.78, finColor: "#584c3e",
  bodyColor: (u, zNorm) => dorsalVentralColor("#584e40", "#827462", "#b4a694", zNorm),
  extraFn: (vc, { cy }) => {
    // 标志性膨大下垂象鼻吻 (proboscis)
    drawTube(vc, [[73, cy, 12.5], [78, cy, 10.5], [79, cy, 7.5]], [2.6, 2.4, 2.2], "#6c5e4e");
  },
});
metaOverrides.xianghaibao = { lenCm: [350, 500] };
locomotionOverrides.xianghaibao = { locomotion: "PINNIPED_SWIM", waterLayer: "top" };

// 90. 豹海豹 (Hydrurga leptonyx) - 细长蛇形掠食者 + 扁宽巨颚头 + 银白喉腹密布黑豹斑
stackOverrides.baohaibao = buildPinniped({
  id: "baohaibao", name: "豹海豹", baseR: 5.5, headScale: 0.88, flipperSpan: 11, finColor: "#36404a",
  bodyColor: (u, zNorm, x, y, z) => {
    if (zNorm < 0.48) {
      const spot = hash3(Math.floor(x / 2), Math.floor(y / 2), z, 201) < 0.28;
      return spot ? "#242c34" : "#d8e0e8";
    }
    return dorsalVentralColor("#2a343e", "#4a5864", "#8c9aa6", zNorm);
  },
});
metaOverrides.baohaibao = { lenCm: [260, 340] };
locomotionOverrides.baohaibao = { locomotion: "PINNIPED_SWIM", waterLayer: "top" };

// 91. 加州海狮 (Zalophus californianus) - 昂首流线巧克力栗棕 + 翼状长前鳍
stackOverrides.jiazhouhaishi = buildPinniped({
  id: "jiazhouhaishi", name: "加州海狮", raisedHead: true, baseR: 5.8, flipperSpan: 14, finColor: "#3c281c",
  bodyColor: (u, zNorm) => dorsalVentralColor("#3e281a", "#6c4830", "#9c7454", zNorm),
});
metaOverrides.jiazhouhaishi = { lenCm: [180, 240] };
locomotionOverrides.jiazhouhaishi = { locomotion: "PINNIPED_SWIM", waterLayer: "top" };

// 92. 北海狮 (Eumetopias jubatus) - 粗壮狮鬃金黄褐颈肩 + 昂首大体型
stackOverrides.beihaishi = buildPinniped({
  id: "beihaishi", name: "北海狮", raisedHead: true, baseR: 6.6, flipperSpan: 14, finColor: "#78542a",
  bodyColor: (u, zNorm) => dorsalVentralColor("#845c2c", "#ba8c4c", "#e4c284", zNorm),
});
metaOverrides.beihaishi = { lenCm: [240, 330] };
locomotionOverrides.beihaishi = { locomotion: "PINNIPED_SWIM", waterLayer: "top" };

// 93. 海狗 (Callorhinus ursinus) - 浓密乌黑褐绒毛 + 银灰胸腹 + 超长前鳍
stackOverrides.haigou = buildPinniped({
  id: "haigou", name: "海狗", raisedHead: true, baseR: 5.6, flipperSpan: 15, finColor: "#1c1e24",
  bodyColor: (u, zNorm) => dorsalVentralColor("#1c1e24", "#323640", "#7c8490", zNorm),
});
metaOverrides.haigou = { lenCm: [150, 210] };
locomotionOverrides.haigou = { locomotion: "PINNIPED_SWIM", waterLayer: "top" };

// ============================================================
// 94. 海獭 (Enhydra lutris) - 水面仰浮 (OTTER_SURFACE) + 奶白圆脸 + 怀抱金黄扇贝！
// ============================================================
stackOverrides.haita = (() => {
  const W = 76, H = 36, L = 18;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 1.08 });
  // 仰浮浓密深棕绒毛躯干 (x=18..58)
  vc.fillEllipsoid(38, cy, 8, 20, 8.8, 5.8, (x, y, z, nx, ny, nz) =>
    dorsalVentralColor("#3c2414", "#643e24", "#8a5a38", (nz + 1) * 0.5)
  );
  // 粗扁游泳尾 (x=4..20)
  vc.fillEllipsoid(12, cy, 7.5, 8.5, 4.0, 2.2, "#4a2e1a");
  // 奶白圆滚萌头 (x=56..70)
  vc.fillEllipsoid(63, cy, 9.5, 7.2, 7.4, 5.4, (x, y, z, nx, ny, nz) =>
    nz > 0.1 ? "#f4ead8" : "#d8c4a4"
  );
  // 黑色纽扣鼻与小圆耳
  vc.fillEllipsoid(67, cy, 14.5, 1.8, 2.2, 1.4, "#1c1816");
  vc.fillEllipsoid(59, cy - 6.5, 11, 1.8, 1.5, 1.8, "#6e462a");
  vc.fillEllipsoid(59, cy + 6.5, 11, 1.8, 1.5, 1.8, "#6e462a");
  // 怀抱在肚皮上的金黄棱纹大贝壳 + 环抱小前爪！
  vc.fillEllipsoid(48, cy, 14, 4.5, 5.2, 2.4, (x, y) => (Math.round(y) % 2 === 0 ? "#f4c838" : "#ffe884"));
  vc.fillEllipsoid(49, cy - 5.5, 12.5, 3.2, 2.2, 2.0, "#4e301c");
  vc.fillEllipsoid(49, cy + 5.5, 12.5, 3.2, 2.2, 2.0, "#4e301c");
  // 扁平蹼状后脚掌
  vc.fillEllipsoid(20, cy - 7, 9, 4.5, 3.2, 1.8, "#3e2616");
  vc.fillEllipsoid(20, cy + 7, 9, 4.5, 3.2, 1.8, "#3e2616");
  // 可爱仰脸小黑眼
  vc.set(64, Math.round(cy - 3), 14, "#141418");
  vc.set(64, Math.round(cy + 3), 14, "#141418");
  return vc.toStack({ id: "haita", name: "海獭", category: "近海", region: "global", group: "海兽海龟", conservation: true });
})();
metaOverrides.haita = { lenCm: [100, 145] };
locomotionOverrides.haita = { locomotion: "OTTER_SURFACE", waterLayer: "top" };

// ============================================================
// 95–98. 四大海龟（绿海龟、玳瑁、棱皮龟、红海龟）
// 流线优雅后掠长桨状前鳍（画布 W=78, H=74 留足边距 0 边缘裁切！）
// ============================================================
function buildSeaTurtle(spec) {
  const W = 78, H = 74, L = 18;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.68 });

  // 1) 心形流线龟甲 (x=14..56, cx=35)
  for (let z = 3; z <= 15; z++) {
    const nz = (z - 8.5) / 6.8;
    for (let x = 14; x <= 56; x++) {
      const nx = (x - 35) / 21.0; // -1=后缘, +1=前缘
      const heart = 1.0 - 0.16 * Math.max(0, -nx); // 后部微收尖呈心形
      const maxY = 17.5 * heart * Math.sqrt(Math.max(0, 1 - nx * nx));
      for (let y = Math.floor(cy - maxY); y <= Math.ceil(cy + maxY); y++) {
        const ny = (y - cy) / Math.max(1, 17.5 * heart);
        const r2 = nx * nx + ny * ny + (nz > 0 ? nz * nz : nz * nz * 1.4);
        if (r2 > 1.0) continue;
        const col = nz < -0.25
          ? spec.plastronColor
          : spec.shellColor(nx, ny, nz, x, y, z);
        vc.set(x, y, z, col);
      }
    }
  }

  // 2) 头部（红海龟大头、玳瑁鹰喙）
  const headRX = spec.bigHead ? 8.5 : 6.8;
  const headRY = spec.bigHead ? 6.0 : 4.8;
  vc.fillEllipsoid(63, cy, 8.5, headRX, headRY, 4.2, (x, y, z, nx, ny, nz) =>
    spec.skinColor((nz + 1) * 0.5, x, y, z)
  );
  if (spec.hawkBeak) {
    vc.fillEllipsoid(70.5, cy, 7.2, 2.2, 2.0, 2.2, "#c89030"); // 玳瑁尖弯鹰喙
  }

  // 3) 优雅后掠流线长桨状前肢（像水下双翼向斜后展，绝对 0 边缘裁切！）
  const fReachY = spec.longFlipper ? 32 : 29;
  for (const side of [-1, 1]) {
    drawTube(vc, [
      [51, cy + side * 12, 8.0],
      [48, cy + side * (fReachY * 0.65), 7.5],
      [39, cy + side * fReachY, 6.8],
      [31, cy + side * (fReachY - 2), 6.2],
    ], (u) => [4.2 * (1 - u * 0.55), 3.0 * (1 - u * 0.45), 1.5], (x, y, z, u, nx, ny, nz) =>
      spec.skinColor((nz + 1) * 0.5, x, y, z)
    );
  }

  // 4) 对称短桨状后肢与短尾
  for (const side of [-1, 1]) {
    drawTube(vc, [
      [18, cy + side * 8, 7.5],
      [10, cy + side * 15, 7.0],
      [6, cy + side * 13, 6.5],
    ], [3.0, 2.4, 1.4], (x, y, z, u, nx, ny, nz) => spec.skinColor((nz + 1) * 0.5, x, y, z));
  }
  vc.fillEllipsoid(12, cy, 7.5, 3.0, 1.6, 1.4, spec.skinColor(0.5, 12, cy, 7));

  vc.drawEye(66, 10, { pupilHex: "#101418", irisHex: "#d8c898", glintHex: "#ffffff" });

  return vc.toStack({
    id: spec.id,
    name: spec.name,
    category: spec.water || "近海",
    region: "global",
    group: "海兽海龟",
    conservation: true,
  });
}

// 95. 绿海龟 (Chelonia mydas) - 橄榄绿褐六边形龟甲 + 浅色盾片缝
stackOverrides.lvhaigui = buildSeaTurtle({
  id: "lvhaigui", name: "绿海龟", plastronColor: "#e8dfa8",
  shellColor: (nx, ny, nz, x, y) => {
    const rim = Math.hypot(nx, ny) > 0.88;
    if (rim) return "#9ca468";
    const scute = (Math.abs((x - 14) % 9) < 1) || (Math.abs((y - 37) % 9) < 1);
    if (scute) return "#3e5226";
    return dorsalVentralColor("#3e5c24", "#5c7e34", "#849e4c", clamp((nz + 1) * 0.5, 0, 1));
  },
  skinColor: (zNorm, x, y) => (hash3(Math.floor(x / 2), Math.floor(y / 2), 0, 211) < 0.25 ? "#4a622e" : dorsalVentralColor("#5c7438", "#8ca458", "#c8cc88", zNorm)),
});
metaOverrides.lvhaigui = { lenCm: [90, 130] };
locomotionOverrides.lvhaigui = { locomotion: "RIGID_PADDLE", waterLayer: "mid" };

// 96. 玳瑁 (Eretmochelys imbricata) - 琥珀金黄与深褐交织玳瑁斑纹 + 鹰喙嘴
stackOverrides.daimao = buildSeaTurtle({
  id: "daimao", name: "玳瑁", hawkBeak: true, plastronColor: "#f0dc98",
  shellColor: (nx, ny, nz, x, y) => {
    const pat = Math.sin(x * 0.45 + y * 0.35) * Math.cos(x * 0.32 - y * 0.42);
    if (pat > 0.25) return "#4a220c";
    if (pat > -0.25) return "#b8681c";
    return "#e8b438";
  },
  skinColor: (zNorm, x, y) => (hash3(Math.floor(x / 2), Math.floor(y / 2), 0, 221) < 0.32 ? "#4e2810" : dorsalVentralColor("#9c6424", "#cc9444", "#f0cc78", zNorm)),
});
metaOverrides.daimao = { lenCm: [70, 95] };
locomotionOverrides.daimao = { locomotion: "RIGID_PADDLE", waterLayer: "mid" };

// 97. 棱皮龟 (Dermochelys coriacea) - 漆黑革质背甲 + 7条纵棱 + 细白点 + 超长桨鳍
stackOverrides.lengpigui = buildSeaTurtle({
  id: "lengpigui", name: "棱皮龟", water: "远海", longFlipper: true, plastronColor: "#d8dce4",
  shellColor: (nx, ny, nz, x, y, z) => {
    // 7 条清晰纵向背棱 (y 周期对称)
    const ridge = Math.abs(((y - 37) % 5 + 5) % 5) === 0 && nz > 0.1;
    if (ridge) return "#566272";
    if (hash3(x, y, z, 231) < 0.08) return "#c8d4e0";
    return dorsalVentralColor("#141820", "#222834", "#36404e", clamp((nz + 1) * 0.5, 0, 1));
  },
  skinColor: (zNorm, x, y) => (hash3(x, y, 0, 233) < 0.10 ? "#c8d4e0" : dorsalVentralColor("#161a22", "#28303c", "#485262", zNorm)),
});
metaOverrides.lengpigui = { lenCm: [150, 220] };
locomotionOverrides.lengpigui = { locomotion: "RIGID_PADDLE", waterLayer: "mid" };

// 98. 红海龟 / 蠵龟 (Caretta caretta) - 红褐心形甲 + 标志性粗壮大头
stackOverrides.honghaigui = buildSeaTurtle({
  id: "honghaigui", name: "红海龟", bigHead: true, plastronColor: "#f0dc9c",
  shellColor: (nx, ny, nz, x, y) => {
    const scute = (Math.abs((x - 14) % 9) < 1) || (Math.abs((y - 37) % 9) < 1);
    if (scute) return "#5c2614";
    return dorsalVentralColor("#7a341a", "#b4582e", "#d8844c", clamp((nz + 1) * 0.5, 0, 1));
  },
  skinColor: (zNorm, x, y) => (hash3(Math.floor(x / 2), Math.floor(y / 2), 0, 241) < 0.25 ? "#8c4220" : dorsalVentralColor("#a86432", "#d49858", "#f0cc8c", zNorm)),
});
metaOverrides.honghaigui = { lenCm: [85, 115] };
locomotionOverrides.honghaigui = { locomotion: "RIGID_PADDLE", waterLayer: "mid" };

// ============================================================
// 99–100. 海洋爬行类（海鬣蜥、蓝环海蛇）
// ============================================================
// 99. 海鬣蜥 (Amblyrhynchus cristatus) - 火山黑灰鳞体 + 锈红斑驳 + 贯背锯齿棘冠 + 扁平游泳尾
stackOverrides.hailiexi = (() => {
  const W = 88, H = 38, L = 18;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.78 });
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    pts.push([4 + u * 78, cy + Math.sin(u * Math.PI * 1.4) * 3.0, 8.0 + (u > 0.75 ? (u - 0.75) * 6 : 0)]);
  }
  drawTube(vc, pts, (u) => {
    if (u < 0.45) return [2.0, 1.4, 2.8]; // 侧扁游泳长尾
    if (u < 0.85) return [4.4, 4.2, 3.6]; // 强健躯干
    return [3.6, 3.2, 3.2]; // 钝吻头
  }, (x, y, z, u, nx, ny, nz) => {
    if (u > 0.88 && nz > 0.45) return "#c8ccd0"; // 头顶盐霜冠
    const rust = u > 0.45 && u < 0.82 && hash3(Math.floor(x / 2), Math.floor(y / 2), z, 251) < 0.24;
    if (rust) return "#b84428";
    return dorsalVentralColor("#181c20", "#2c3238", "#485058", clamp((nz + 1) * 0.5, 0, 1));
  });
  // 锯齿状灰白背脊棘冠
  for (let i = 3; i < pts.length - 1; i++) {
    const [px, py, pz] = pts[i];
    if (i % 2 === 0) vc.fillEllipsoid(px, py, pz + 4.2, 1.1, 0.8, 1.8, "#aeb6be");
  }
  // 四肢对称后收潜泳姿态
  for (const side of [-1, 1]) {
    drawTube(vc, [[62, cy + side * 4, 7], [55, cy + side * 11, 5]], [1.8, 1.6, 1.4], "#282e34");
    drawTube(vc, [[40, cy + side * 4, 7], [33, cy + side * 11, 5]], [1.8, 1.6, 1.4], "#282e34");
  }
  const head = pts[pts.length - 1];
  vc.drawEye(head[0] - 2, head[2] + 1, { pupilHex: "#0e1014", irisHex: "#d88438", glintHex: "#ffffff" });
  return vc.toStack({ id: "hailiexi", name: "海鬣蜥", category: "近海", region: "global", group: "海兽海龟", conservation: true });
})();
metaOverrides.hailiexi = { lenCm: [80, 140] };
locomotionOverrides.hailiexi = { locomotion: "EEL_ANGUILIFORM", waterLayer: "bottom" };

// 100. 蓝环海蛇 (Laticauda colubrina) - 冰蓝银体 + 规整黑环纹 + 亮黄吻唇 + 扁桨尾
stackOverrides.lanhuanhaishe = (() => {
  const W = 90, H = 30, L = 18;
  const cy = (H - 1) / 2;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.78 });
  const pts = [];
  for (let i = 0; i <= 18; i++) {
    const u = i / 18;
    pts.push([5 + u * 80, cy + Math.sin(u * Math.PI * 1.9) * 4.5, 8.5]);
  }
  drawTube(vc, pts, (u) => {
    if (u < 0.14) return [2.0, 1.0, 3.6]; // 标志性扁平船桨游泳尾！
    return [2.5, 2.3, 2.3];
  }, (x, y, z, u, nx, ny, nz) => {
    if (u > 0.94) return "#f4d838"; // 亮黄唇吻
    const ring = Math.floor(u * 26) % 2 === 0;
    if (ring) return "#141820";
    return dorsalVentralColor("#4ca8dc", "#7cc8f0", "#d4effc", clamp((nz + 1) * 0.5, 0, 1));
  });
  const head = pts[pts.length - 1];
  vc.drawEye(head[0] - 2, head[2] + 1, { pupilHex: "#0e1014", irisHex: "#f4d838", glintHex: "#ffffff" });
  return vc.toStack({ id: "lanhuanhaishe", name: "蓝环海蛇", category: "近海", region: "global", group: "海兽海龟" });
})();
metaOverrides.lanhuanhaishe = { lenCm: [80, 130] };
locomotionOverrides.lanhuanhaishe = { locomotion: "EEL_ANGUILIFORM", waterLayer: "mid" };

module.exports = {
  metaOverrides,
  stackOverrides,
  locomotionOverrides,
};
