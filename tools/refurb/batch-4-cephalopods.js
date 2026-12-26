// 鱼册 · 批次 4 子模块 1：头足类 12 种（枪乌贼、乌贼、章鱼、耳乌贼、萤火鱿）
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
  youyu: { lenCm: [20, 40] },
  ruansi: { lenCm: [25, 45] },
  xiaoguan: { lenCm: [15, 30] },
  jinwuzei: { lenCm: [15, 28] },
  wuzhenwuzei: { lenCm: [12, 22] },
  hubanwuzei: { lenCm: [20, 42] },
  zhenshao: { lenCm: [30, 80] },
  duanshao: { lenCm: [12, 25] },
  changshao: { lenCm: [25, 65] },
  erwuzei: { lenCm: [4, 9] },
  lanhuanzhangyu: { lenCm: [10, 18] },
  yinghuoyou: { lenCm: [5, 8] },
};

const locomotionOverrides = {
  youyu: { locomotion: "CEPHALOPOD_JET", waterLayer: "mid" },
  ruansi: { locomotion: "CEPHALOPOD_JET", waterLayer: "mid" },
  xiaoguan: { locomotion: "CEPHALOPOD_JET", waterLayer: "mid" },
  jinwuzei: { locomotion: "CEPHALOPOD_JET", waterLayer: "mid" },
  wuzhenwuzei: { locomotion: "CEPHALOPOD_JET", waterLayer: "mid" },
  hubanwuzei: { locomotion: "CEPHALOPOD_JET", waterLayer: "mid" },
  zhenshao: { locomotion: "CEPHALOPOD_JET", waterLayer: "bottom" },
  duanshao: { locomotion: "CEPHALOPOD_JET", waterLayer: "bottom" },
  changshao: { locomotion: "CEPHALOPOD_JET", waterLayer: "bottom" },
  erwuzei: { locomotion: "CEPHALOPOD_JET", waterLayer: "mid" },
  lanhuanzhangyu: { locomotion: "CEPHALOPOD_JET", waterLayer: "bottom" },
  yinghuoyou: { locomotion: "CEPHALOPOD_JET", waterLayer: "mid" },
};

function drawTaperedLimb(vc, pts, r0, r1, colorFn) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const segSteps = Math.max(4, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 2.2));
    for (let s = 0; s <= segSteps; s++) {
      const f = s / segSteps;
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
              const c = typeof colorFn === "function" ? colorFn(t, x + dx, y + dy, z + dz, dz) : colorFn;
              if (c && c !== ".") vc.set(x + dx, y + dy, z + dz, c);
            }
          }
        }
      }
    }
  }
}

function buildSquid(spec) {
  const W = spec.W || 68;
  const H = spec.H || 34;
  const L = spec.L || 18;
  const vc = new VoxelCanvas(W, H, L, { layerStep: spec.layerStep || 0.72 });
  const cy = (H - 1) / 2;
  const cz = (L - 1) / 2;
  const m0 = 3;
  const m1 = Math.round(W * 0.62);
  const mLen = m1 - m0;
  const maxRy = spec.mantleRy || 5.2;
  const maxRz = spec.mantleRz || 4.8;

  // 1) 流线型胴部（外套膜）
  for (let x = m0; x <= m1; x++) {
    const u = (x - m0) / mLen; // 0=尾尖, 1=颈口
    const taper = u < 0.72 ? Math.pow(u / 0.72, 0.58) : 1.0 - 0.14 * ((u - 0.72) / 0.28);
    const ry = Math.max(0.8, maxRy * taper);
    const rz = Math.max(0.8, maxRz * taper);
    for (let z = 0; z < L; z++) {
      const nz = (z - cz) / rz;
      for (let y = 0; y < H; y++) {
        const ny = (y - cy) / ry;
        if (ny * ny + nz * nz <= 1.0) {
          const zNorm = clamp((nz + 1) * 0.5, 0, 1);
          let col = dorsalVentralColor(spec.back, spec.mid, spec.belly, zNorm);
          if (spec.speckle && hash3(x, y, z, spec.seed || 11) < 0.16 && zNorm > 0.35) {
            col = spec.speckle;
          }
          if (spec.glowDots && zNorm < 0.65 && ((x % 4 === 0 && (Math.abs(y - cy) >= ry - 1.2 || zNorm < 0.25)) || hash3(x, y, z, 77) < 0.08)) {
            col = spec.glowDots;
          }
          vc.set(x, y, z, col);
        }
      }
    }
  }

  // 2) 肉鳍（菱形尾鳍 / 全长宽卵形鳍 / 圆形耳鳍）
  const finType = spec.finType || "diamond";
  const finCol = spec.finColor || mixColor(spec.mid, spec.belly, 0.35);
  const finEdge = shadeColor(finCol, 0.84);
  const fStart = finType === "full" ? m0 + 2 : finType === "ear" ? Math.round(m0 + mLen * 0.22) : m0 + 1;
  const fEnd = finType === "full" ? m1 - 2 : finType === "ear" ? Math.round(m0 + mLen * 0.62) : Math.round(m0 + mLen * (spec.finFrac || 0.55));
  for (let x = fStart; x <= fEnd; x++) {
    const t = (x - fStart) / Math.max(1, fEnd - fStart);
    let finW = 0;
    if (finType === "diamond") {
      finW = (spec.finW || 6.5) * (t < 0.55 ? t / 0.55 : (1 - t) / 0.45);
    } else if (finType === "full") {
      finW = (spec.finW || 5.8) * Math.sin(t * Math.PI);
    } else if (finType === "ear") {
      finW = (spec.finW || 6.2) * Math.sin(t * Math.PI);
    }
    const baseRy = maxRy * Math.pow(clamp((x - m0) / mLen, 0, 1), 0.58) * 0.72;
    const zf = Math.round(cz + 0.5);
    for (let dy = 0; dy <= Math.ceil(baseRy + finW); dy++) {
      if (dy < baseRy * 0.65) continue;
      const edgeT = (dy - baseRy) / Math.max(0.8, finW);
      const col = edgeT > 0.75 ? finEdge : finCol;
      vc.set(x, cy - dy, zf, col);
      vc.set(x, cy + dy, zf, col);
      if (edgeT < 0.55) {
        vc.set(x, cy - dy, zf - 1, shadeColor(col, 0.92));
        vc.set(x, cy + dy, zf - 1, shadeColor(col, 0.92));
      }
    }
  }

  // 3) 头部与大眼
  const headX = m1 + 3;
  vc.fillEllipsoid(headX, cy, cz, 4.2, maxRy * 0.78, maxRz * 0.78, (x, y, z, nx, ny, nz) =>
    dorsalVentralColor(spec.back, spec.mid, spec.belly, clamp((nz + 1) * 0.5, 0, 1))
  );
  vc.drawEye(headX + 0.5, cz + 0.5, { size: 2, pupilHex: "#10161e", irisHex: spec.iris || "#dce8f0" });

  // 4) 腕足（清晰分离的 6 条可见短腕 + 2 条较长触腕，绝不粘连）
  const armStart = headX + 3;
  const armEnd = W - 3;
  const armLen = armEnd - armStart;
  const armOffsets = [
    { dy: -3.2, dz: 1.6, len: 0.74, r0: 1.25 },
    { dy: -1.4, dz: 2.3, len: 0.78, r0: 1.2 },
    { dy: 1.4, dz: 2.3, len: 0.78, r0: 1.2 },
    { dy: 3.2, dz: 1.6, len: 0.74, r0: 1.25 },
    { dy: -2.4, dz: -1.8, len: 0.70, r0: 1.15 },
    { dy: 2.4, dz: -1.8, len: 0.70, r0: 1.15 },
    // 2 条细长捕食触腕（末端略膨大）
    { dy: -0.9, dz: -0.4, len: 1.0, r0: 0.95, tentacle: true },
    { dy: 0.9, dz: -0.4, len: 1.0, r0: 0.95, tentacle: true },
  ];
  for (const a of armOffsets) {
    const len = armLen * a.len;
    const pts = [
      [armStart, cy + a.dy * 0.55, cz + a.dz * 0.55],
      [armStart + len * 0.45, cy + a.dy * 0.95, cz + a.dz * 0.85],
      [armStart + len * 0.82, cy + a.dy * 1.12, cz + a.dz * 0.95],
      [armStart + len, cy + a.dy * (a.tentacle ? 1.35 : 0.95), cz + a.dz * 0.8],
    ];
    drawTaperedLimb(vc, pts, a.r0, a.tentacle ? 0.7 : 0.55, (t) => {
      if (spec.glowDots && t > 0.82) return spec.glowDots;
      return mixColor(spec.mid, spec.belly, 0.25 + t * 0.35);
    });
  }

  return vc.toStack({ id: spec.id, name: spec.name, category: "近海", region: "china", group: "头足类" });
}

function buildCuttlefish(spec) {
  const W = 62, H = 32, L = 18;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.72 });
  const cy = (H - 1) / 2;
  const cz = (L - 1) / 2;
  const m0 = 5, m1 = 41;
  const mCx = (m0 + m1) / 2;
  const mRx = (m1 - m0) / 2;
  const mRy = 8.4;
  const mRz = 5.0;

  // 1) 宽卵形胴部
  vc.fillEllipsoid(mCx, cy, cz, mRx, mRy, mRz, (x, y, z, nx, ny, nz) => {
    const zNorm = clamp((nz + 1) * 0.5, 0, 1);
    let col = dorsalVentralColor(spec.back, spec.mid, spec.belly, zNorm);
    if (zNorm > 0.45) {
      if (spec.pattern === "tiger") {
        const wave = Math.sin(x * 0.62 + Math.abs(ny) * 1.8);
        if (wave > 0.35) col = spec.stripe;
      } else if (spec.pattern === "wave") {
        if ((Math.round(x + Math.sin(y * 0.5) * 1.2) % 4) === 0 && Math.abs(ny) < 0.75) col = spec.stripe;
      } else if (spec.pattern === "spots") {
        if (hash3(x, y, z, 31) < 0.14) col = spec.stripe;
      }
    }
    return col;
  });

  // 2) 环绕胴部两侧的波浪裙边肉鳍
  const finBase = spec.finColor || mixColor(spec.mid, spec.belly, 0.4);
  const finRim = spec.finRim || mixColor(finBase, "#f2efe6", 0.45);
  for (let x = m0 - 1; x <= m1 - 1; x++) {
    const nx = (x - mCx) / mRx;
    if (Math.abs(nx) > 1.02) continue;
    const baseY = mRy * Math.sqrt(Math.max(0, 1 - nx * nx * 0.94));
    const wave = Math.sin(x * 0.55) * 1.1;
    const finW = 3.2;
    const zf = Math.round(cz - 0.5 + wave * 0.4);
    for (let d = 0; d <= Math.ceil(finW); d++) {
      const col = d >= 2 ? finRim : finBase;
      vc.set(x, cy - baseY - d, zf, col);
      vc.set(x, cy + baseY + d, zf, col);
    }
  }

  // 3) 头部与 W 形眼
  const headX = m1 + 3;
  vc.fillEllipsoid(headX, cy, cz, 4.4, 5.6, 4.2, (x, y, z, nx, ny, nz) =>
    dorsalVentralColor(spec.back, spec.mid, spec.belly, clamp((nz + 1) * 0.5, 0, 1))
  );
  vc.drawEye(headX + 0.5, cz + 1.0, { size: 2, pupilHex: "#121518", irisHex: "#d8c9a8" });

  // 4) 前伸略微张开的 8 条短粗腕足
  const armStart = headX + 3;
  const armConfigs = [
    [-3.8, 1.4, 10], [-1.8, 2.2, 11], [1.8, 2.2, 11], [3.8, 1.4, 10],
    [-3.0, -1.6, 9], [-1.0, -2.0, 10], [1.0, -2.0, 10], [3.0, -1.6, 9],
  ];
  for (const [dy, dz, len] of armConfigs) {
    drawTaperedLimb(vc, [
      [armStart, cy + dy * 0.6, cz + dz * 0.6],
      [armStart + len * 0.55, cy + dy * 1.05, cz + dz * 0.9],
      [armStart + len, cy + dy * 1.25, cz + dz * 0.65],
    ], 1.35, 0.55, (t) => mixColor(spec.mid, spec.belly, 0.2 + t * 0.35));
  }

  return vc.toStack({ id: spec.id, name: spec.name, category: "近海", region: "china", group: "头足类" });
}

function buildOctopus(spec) {
  // 留足画布边距，确保 8 条自然弯曲触手 0 边缘裁切
  const W = spec.W || 68;
  const H = spec.H || 68;
  const L = 20;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.55 });
  const cx = (W - 1) / 2;
  const cy = (H - 1) / 2;

  // 1) 立体隆起的大头/胴部（饱满穹顶）
  const mRx = spec.mantleRx || 9.2;
  const mRy = spec.mantleRy || 8.2;
  const mCx = cx - 2.0;
  const mCy = cy;
  vc.fillEllipsoid(mCx - 1.5, mCy, 12.2, mRx * 0.92, mRy * 0.92, 7.0, (x, y, z, nx, ny, nz) => {
    const zNorm = clamp((nz + 1) * 0.5, 0, 1);
    let col = dorsalVentralColor(spec.back, spec.mid, spec.belly, zNorm);
    if (spec.mottle && hash3(x, y, z, spec.seed || 5) < 0.22 && zNorm > 0.3) {
      col = spec.mottle;
    }
    if (spec.blueRings && zNorm > 0.35) {
      const rings = [
        [mCx - 3.5, mCy - 3.0], [mCx + 2.5, mCy - 3.8], [mCx - 4.0, mCy + 3.2],
        [mCx + 2.8, mCy + 3.2], [mCx - 0.5, mCy],
      ];
      for (const [rx, ry] of rings) {
        const d = Math.hypot(x - rx, y - ry);
        if (d >= 1.1 && d <= 2.3) return "#18b8ff";
        if (d > 2.3 && d <= 3.0) return "#3e3018";
      }
    }
    return col;
  });

  // 2) 头部眼桥与凸起双眼
  const headX = mCx + mRx * 0.65;
  vc.fillEllipsoid(headX, cy, 9.5, 4.5, 5.8, 4.2, (x, y, z, nx, ny, nz) =>
    dorsalVentralColor(spec.back, spec.mid, spec.belly, clamp((nz + 1) * 0.5, 0, 1))
  );
  // 一对突出的圆眼（上方俯视清晰可见）
  for (const s of [-1, 1]) {
    const ex = headX + 1.2, ey = cy + s * 3.6, ez = 13.5;
    vc.fillEllipsoid(ex, ey, ez, 2.0, 2.0, 2.0, spec.back);
    vc.set(ex + 1, ey + s * 0.8, ez + 1, "#12151a");
    vc.set(ex + 1, ey + s * 1.2, ez + 1, "#12151a");
    vc.set(ex + 0.5, ey + s * 0.6, ez + 1.5, "#eef4f8");
  }

  // 短蛸标志：眼下方金色环状眼斑（假眼）
  if (spec.goldenOcelli) {
    for (const s of [-1, 1]) {
      const ox = headX + 3.8, oy = cy + s * 5.2, oz = 10.5;
      vc.fillEllipsoid(ox, oy, oz, 2.2, 2.2, 1.5, (x, y) => {
        const d = Math.hypot(x - ox, y - oy);
        return d > 1.1 ? "#f2c848" : "#1c1a16";
      });
    }
  }

  // 3) 8 条自然弯曲、由粗收尖的触手 + 浅色吸盘粒
  const armLen = spec.armLen || 22;
  const armBaseR = spec.armBaseR || 2.5;
  const curlDir = spec.curl || 0.38;
  for (let i = 0; i < 8; i++) {
    const baseAngle = (i / 8) * Math.PI * 2 + 0.22;
    const pts = [];
    const segs = 5;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const dist = 6.0 + armLen * t;
      const bend = Math.sin(t * Math.PI * 0.85) * curlDir * 0.72 + t * t * 0.18;
      const ang = baseAngle + bend;
      const px = cx + Math.cos(ang) * dist;
      const py = cy + Math.sin(ang) * dist;
      const pz = 6.5 - t * 3.0 + Math.sin(t * Math.PI) * 1.2;
      pts.push([px, py, pz]);
    }
    drawTaperedLimb(vc, pts, armBaseR, 0.65, (t, x, y, z, dz) => {
      if (dz < -0.5 && (Math.round(x + y) % 2 === 0)) return spec.sucker || spec.belly;
      if (spec.blueRings && dz >= 0 && t > 0.18 && t < 0.85) {
        const ringPhase = (t * 4.5) % 1;
        if (ringPhase > 0.35 && ringPhase < 0.62) return "#18b8ff";
        if (ringPhase >= 0.62 && ringPhase < 0.72) return "#3e3018";
      }
      const col = mixColor(spec.mid, spec.back, dz > 0 ? 0.55 : 0.15);
      if (spec.mottle && hash3(Math.round(x), Math.round(y), Math.round(z), 19 + i) < 0.18) return spec.mottle;
      return col;
    });
  }

  return vc.toStack({ id: spec.id, name: spec.name, category: "近海", region: "china", group: "头足类" });
}

const stackOverrides = {
  youyu: buildSquid({
    id: "youyu", name: "中国枪乌贼",
    back: "#c8786e", mid: "#e4b2a8", belly: "#f5e4de", speckle: "#9a4640",
    finType: "diamond", finFrac: 0.60, finW: 8.5, seed: 101,
  }),
  ruansi: buildSquid({
    id: "ruansi", name: "莱氏拟乌贼",
    back: "#7a6874", mid: "#b8a8b2", belly: "#ebe4e8", speckle: "#5a4854",
    finType: "full", finW: 8.0, mantleRy: 5.8, seed: 102,
  }),
  xiaoguan: buildSquid({
    id: "xiaoguan", name: "剑尖枪乌贼",
    back: "#d45a5a", mid: "#ec9088", belly: "#f8dcd6", speckle: "#a43232",
    finType: "diamond", finFrac: 0.56, finW: 7.4, mantleRy: 4.5, mantleRz: 4.2, seed: 103,
  }),
  jinwuzei: buildCuttlefish({
    id: "jinwuzei", name: "金乌贼",
    back: "#826436", mid: "#b89658", belly: "#e8d9b4",
    pattern: "wave", stripe: "#e4cca0", finColor: "#caa868", finRim: "#efe2c0",
  }),
  wuzhenwuzei: buildCuttlefish({
    id: "wuzhenwuzei", name: "曼氏无针乌贼",
    back: "#4a4644", mid: "#746e6a", belly: "#ccc6be",
    pattern: "spots", stripe: "#dcd6cc", finColor: "#8a847e", finRim: "#e2ded8",
  }),
  hubanwuzei: buildCuttlefish({
    id: "hubanwuzei", name: "虎斑乌贼",
    back: "#9e6e38", mid: "#c89a56", belly: "#ebd8b0",
    pattern: "tiger", stripe: "#3e2816", finColor: "#bc8e4e", finRim: "#e8d4a4",
  }),
  zhenshao: buildOctopus({
    id: "zhenshao", name: "真蛸",
    back: "#9e482c", mid: "#c46842", belly: "#e6b898", mottle: "#6e2e1a", sucker: "#f0d4be",
    armLen: 21, armBaseR: 1.85, seed: 107,
  }),
  duanshao: buildOctopus({
    id: "duanshao", name: "短蛸",
    back: "#6e5c3e", mid: "#96805a", belly: "#d6c4a0", mottle: "#4c3e28", sucker: "#e8dcc0",
    mantleRx: 9.8, mantleRy: 8.8, armLen: 16.5, armBaseR: 1.505, goldenOcelli: true, seed: 108,
  }),
  changshao: buildOctopus({
    id: "changshao", name: "长蛸",
    back: "#786e60", mid: "#9e9484", belly: "#d6cfc2", mottle: "#585046", sucker: "#e6e0d4",
    W: 72, H: 72, mantleRx: 7.8, mantleRy: 7.0, armLen: 25.5, armBaseR: 1.50, curl: 0.48, seed: 109,
  }),
  erwuzei: buildSquid({
    id: "erwuzei", name: "耳乌贼",
    W: 50, H: 38, L: 18,
    back: "#8e5a7c", mid: "#be8eb0", belly: "#ebd8e6", speckle: "#663858",
    finType: "ear", finW: 9.2, mantleRy: 6.2, mantleRz: 5.4, seed: 110,
  }),
  lanhuanzhangyu: buildOctopus({
    id: "lanhuanzhangyu", name: "蓝环章鱼",
    back: "#c89628", mid: "#e2b846", belly: "#f2dc96", sucker: "#f5e8ba",
    armLen: 19, armBaseR: 1.75, blueRings: true, seed: 111,
  }),
  yinghuoyou: buildSquid({
    id: "yinghuoyou", name: "萤火鱿",
    W: 62, H: 26, L: 18,
    back: "#1e3468", mid: "#36589c", belly: "#6888c4", glowDots: "#88f6ff", iris: "#a8f0ff",
    finType: "diamond", finFrac: 0.48, finW: 5.5, mantleRy: 4.4, mantleRz: 4.2, seed: 112,
  }),
};

module.exports = { metaOverrides, stackOverrides, locomotionOverrides };
