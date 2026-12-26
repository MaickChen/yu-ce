// 鱼册 · 批次 4 子模块 2：甲壳类 27 种（蟹类 13 + 虾蛄/对虾/龙虾 14）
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
  sanyousuozi: { lenCm: [12, 22] },
  huaxie: { lenCm: [12, 20] },
  sandianxie: { lenCm: [10, 18] },
  qingxie: { lenCm: [12, 22] },
  dazhaxie: { lenCm: [7, 12] },
  mianbaoxie: { lenCm: [14, 24] },
  diwangxie: { lenCm: [25, 60] },
  xuexie: { lenCm: [20, 45] },
  zhenbaoxie: { lenCm: [15, 23] },
  shitouxie: { lenCm: [8, 15] },
  xuxie: { lenCm: [12, 18] },
  jijuxie: { lenCm: [4, 12] },
  zhaochao: { lenCm: [2, 5] },
  pipixia: { lenCm: [12, 20] },
  fuguixia: { lenCm: [20, 35] },
  duixia: { lenCm: [14, 24] },
  nanmeibai: { lenCm: [12, 20] },
  heihuxia: { lenCm: [18, 32] },
  jiujiexia: { lenCm: [14, 24] },
  jiweixia: { lenCm: [9, 15] },
  beijitianxia: { lenCm: [8, 14] },
  xiaolongxia: { lenCm: [8, 14] },
  boshidunlongxia: { lenCm: [25, 55] },
  aolong: { lenCm: [30, 60] },
  qinglongxia: { lenCm: [25, 45] },
  pipaxia: { lenCm: [15, 26] },
  hongmoxia: { lenCm: [18, 30] },
};

const locomotionOverrides = {
  sanyousuozi: { locomotion: "CRAB_SIDEWAYS", waterLayer: "bottom" },
  huaxie: { locomotion: "CRAB_SIDEWAYS", waterLayer: "bottom" },
  sandianxie: { locomotion: "CRAB_SIDEWAYS", waterLayer: "bottom" },
  qingxie: { locomotion: "CRAB_SIDEWAYS", waterLayer: "bottom" },
  dazhaxie: { locomotion: "CRAB_SIDEWAYS", waterLayer: "bottom" },
  mianbaoxie: { locomotion: "CRAB_SIDEWAYS", waterLayer: "bottom" },
  diwangxie: { locomotion: "CRAB_SIDEWAYS", waterLayer: "bottom" },
  xuexie: { locomotion: "CRAB_SIDEWAYS", waterLayer: "bottom" },
  zhenbaoxie: { locomotion: "CRAB_SIDEWAYS", waterLayer: "bottom" },
  shitouxie: { locomotion: "CRAB_SIDEWAYS", waterLayer: "bottom" },
  xuxie: { locomotion: "CRAB_SIDEWAYS", waterLayer: "bottom" },
  jijuxie: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
  zhaochao: { locomotion: "CRAB_SIDEWAYS", waterLayer: "bottom" },
  pipixia: { locomotion: "SHRIMP_CRAWL_DART", waterLayer: "bottom" },
  fuguixia: { locomotion: "SHRIMP_CRAWL_DART", waterLayer: "bottom" },
  duixia: { locomotion: "SHRIMP_CRAWL_DART", waterLayer: "bottom" },
  nanmeibai: { locomotion: "SHRIMP_CRAWL_DART", waterLayer: "bottom" },
  heihuxia: { locomotion: "SHRIMP_CRAWL_DART", waterLayer: "bottom" },
  jiujiexia: { locomotion: "SHRIMP_CRAWL_DART", waterLayer: "bottom" },
  jiweixia: { locomotion: "SHRIMP_CRAWL_DART", waterLayer: "bottom" },
  beijitianxia: { locomotion: "SHRIMP_CRAWL_DART", waterLayer: "bottom" },
  xiaolongxia: { locomotion: "SHRIMP_CRAWL_DART", waterLayer: "bottom" },
  boshidunlongxia: { locomotion: "SHRIMP_CRAWL_DART", waterLayer: "bottom" },
  aolong: { locomotion: "SHRIMP_CRAWL_DART", waterLayer: "bottom" },
  qinglongxia: { locomotion: "SHRIMP_CRAWL_DART", waterLayer: "bottom" },
  pipaxia: { locomotion: "SHRIMP_CRAWL_DART", waterLayer: "bottom" },
  hongmoxia: { locomotion: "SHRIMP_CRAWL_DART", waterLayer: "bottom" },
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

// ============================================================================
// 蟹类通用高精度建模器（支持梭子蟹、青蟹、绒螯蟹、面包蟹、帝王蟹、雪蟹、旭蟹、招潮蟹）
// ============================================================================
function buildMarineCrab(spec) {
  const W = spec.W || 72;
  const H = spec.H || 76; // 充足上下余量，确保左右各 4 对步足 0 裁切
  const L = 18;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.55 });
  const cx = Math.round(W * (spec.cxFrac || 0.46));
  const cy = (H - 1) / 2;
  const cz = 8.5;

  const rx = spec.rx || 10.5; // 前后半径（x 正向前）
  const ry = spec.ry || 13.5; // 左右半径
  const rz = spec.rz || 5.2;

  // 1) 背甲（按物种形态：梭形尖刺 / 宽卵形 / 扇贝边 / 五角棘刺 / 蛙形长甲 / 梯形）
  for (let z = 2; z < L - 1; z++) {
    const nz = (z - cz) / rz;
    if (Math.abs(nz) > 1.05) continue;
    for (let y = 2; y < H - 2; y++) {
      for (let x = 2; x < W - 2; x++) {
        let nx = (x - cx) / rx;
        let ny = (y - cy) / ry;

        // 形态调制
        let inside = false;
        if (spec.shape === "spindle") {
          // 梭子蟹：两侧尖刺突出
          const pinch = 1.0 - 0.35 * Math.pow(Math.abs(ny), 1.4);
          inside = (nx / Math.max(0.35, pinch)) ** 2 + ny * ny + nz * nz <= 1.0;
        } else if (spec.shape === "frog") {
          // 旭蟹：前宽后窄的蛙形长甲
          const widthMod = 1.0 + 0.25 * clamp(nx, -1, 1);
          inside = nx * nx + (ny / widthMod) ** 2 + nz * nz <= 1.0;
        } else if (spec.shape === "pentagon") {
          // 帝王蟹 / 雪蟹：心形/五角形背甲
          const wMod = 1.0 - 0.22 * clamp(nx, 0, 1);
          inside = nx * nx + (ny / wMod) ** 2 + nz * nz <= 1.0;
        } else if (spec.shape === "trapezoid") {
          // 招潮蟹：前宽后窄梯形
          const wMod = 1.0 + 0.22 * clamp(nx, -1, 1);
          inside = Math.pow(Math.abs(nx), 2.4) + Math.pow(Math.abs(ny / wMod), 2.4) + nz * nz <= 1.0;
        } else if (spec.shape === "square") {
          // 中华绒螯蟹：圆角方形背甲
          inside = Math.pow(Math.abs(nx), 2.6) + Math.pow(Math.abs(ny), 2.6) + nz * nz <= 1.0;
        } else {
          // 宽卵形（青蟹、面包蟹、珍宝蟹、石头蟹）
          inside = nx * nx + ny * ny + nz * nz <= 1.0;
        }

        if (!inside) continue;
        const zNorm = clamp((nz + 1) * 0.5, 0, 1);
        let col = dorsalVentralColor(spec.back, spec.mid, spec.belly, zNorm);

        // 表面特色斑纹
        if (zNorm > 0.42) {
          if (spec.pattern === "marbled" && hash3(Math.floor(x / 2), Math.floor(y / 2), 1, 7) < 0.24) {
            col = spec.spotCol;
          } else if (spec.pattern === "threeSpots") {
            const spots = [[cx - rx * 0.28, cy], [cx - rx * 0.12, cy - ry * 0.42], [cx - rx * 0.12, cy + ry * 0.42]];
            for (const [sx, sy] of spots) {
              const d = Math.hypot(x - sx, y - sy);
              if (d <= 2.3) col = "#c82e28";
              else if (d <= 3.1) col = "#e6e0cc";
            }
          } else if (spec.pattern === "pieCrust" && nx > 0.45 && Math.abs(Math.sin(y * 1.1)) > 0.5) {
            col = shadeColor(spec.back, 0.78);
          } else if (spec.pattern === "spiny" && ((x + y) % 4 === 0) && hash3(x, y, z, 23) < 0.35) {
            col = shadeColor(spec.back, 1.18);
          } else if (hash3(x, y, z, spec.seed || 15) < 0.14) {
            col = shadeColor(col, 0.90);
          }
        }
        vc.set(x, y, z, col);
      }
    }
  }

  // 梭子蟹标志：左右两侧锐利侧棘
  if (spec.lateralSpines) {
    for (const s of [-1, 1]) {
      drawTube(vc, [
        [cx + 1, cy + s * (ry - 1.5), cz + 0.5],
        [cx + 2, cy + s * (ry + 3.2), cz + 0.8],
      ], 1.6, 0.5, spec.back);
    }
  }

  // 帝王蟹背甲棘刺颗粒
  if (spec.dorsalSpines) {
    const spPts = [
      [cx - 3, cy - 4], [cx - 3, cy + 4], [cx + 2, cy - 5], [cx + 2, cy + 5], [cx, cy], [cx - 5, cy],
    ];
    for (const [sx, sy] of spPts) {
      vc.set(sx, sy, Math.round(cz + rz), shadeColor(spec.back, 1.25));
      vc.set(sx, sy, Math.round(cz + rz + 1), "#f2a080");
    }
  }

  // 2) 眼柄与克制像素眼（招潮蟹竖长眼柄，其余短眼柄）
  const eyeSpan = spec.eyeSpan || Math.min(ry * 0.42, 4.5);
  const eyeLen = spec.tallEyes ? 4.5 : 2.2;
  for (const s of [-1, 1]) {
    const ex0 = cx + rx * 0.82;
    const ey0 = cy + s * eyeSpan;
    drawTube(vc, [
      [ex0, ey0, cz + 1.0],
      [ex0 + eyeLen, ey0 + s * 0.8, cz + (spec.tallEyes ? 3.5 : 1.5)],
    ], 0.9, 0.8, spec.mid);
    vc.set(ex0 + eyeLen + 0.5, ey0 + s * 0.8, cz + (spec.tallEyes ? 4.0 : 1.8), "#12161c");
  }

  // 3) 步足（左右对称横向辐射：前2对略前展，后2对略后展；帝王蟹仅 3 对步足！）
  const numLegPairs = spec.legPairs || 4;
  const legLen = spec.legLen || 17.0;
  const legR = Math.min(1.15, spec.legR || 1.10);
  const legCol = spec.legCol || mixColor(spec.mid, spec.back, 0.4);
  const legTip = spec.legTip || shadeColor(legCol, 0.78);

  const legAngles = numLegPairs === 3
    ? [0.46, -0.04, -0.56] // 帝王蟹 3 对清晰张开的超长步足
    : [0.56, 0.16, -0.24, -0.68]; // 常规蟹 4 对扇形清晰展开步足

  for (let i = 0; i < numLegPairs; i++) {
    const isLast = i === numLegPairs - 1;
    const ang = legAngles[i];
    const len = legLen * (isLast && spec.paddleRear ? 0.82 : (i === 1 ? 1.08 : 0.96));
    const bx = cx + rx * (0.36 - i * (numLegPairs === 3 ? 0.36 : 0.28));
    for (const s of [-1, 1]) {
      const by = cy + s * (ry * 0.86);
      const kx = bx + Math.sin(ang) * len * 0.50;
      const ky = by + s * Math.cos(ang) * len * 0.54;
      const tx = bx + Math.sin(ang - 0.08) * len;
      const ty = by + s * Math.cos(ang - 0.05) * len;

      drawTube(vc, [
        [bx, by, cz - 0.4],
        [kx, ky, cz + 1.0],
        [tx, ty, cz - 2.0],
      ], legR, spec.paddleRear && isLast ? 1.05 : 0.55, (t) => {
        if (spec.legBands && Math.floor(t * 6) % 2 === 1) return spec.legBands;
        return t > 0.78 ? legTip : legCol;
      });

      // 梭子蟹 / 青蟹第 5 对泳足扁平桨叶
      if (isLast && spec.paddleRear) {
        vc.fillEllipsoid(tx - 1.2, ty + s * 1.2, cz - 2.2, 2.8, 3.6, 1.0, (x, y) =>
          mixColor(legCol, spec.belly, 0.35)
        );
      }
    }
  }

  // 4) 一对螯足（按物种定制：大钳/绒毛螯/黑尖螯/细长梭子钳/招潮蟹巨螯）
  const clawCol = spec.clawCol || mixColor(spec.back, spec.mid, 0.3);
  const clawTip = spec.clawTip || shadeColor(clawCol, 0.72);
  for (const s of [-1, 1]) {
    const isMajorFiddler = spec.fiddler && s === 1;
    const isMinorFiddler = spec.fiddler && s === -1;
    const scale = isMajorFiddler ? 1.85 : isMinorFiddler ? 0.55 : (spec.clawScale || 1.0);
    const armOut = (spec.clawOut || 11.5) * (isMajorFiddler ? 1.15 : 1.0);
    const armFwd = (spec.clawFwd || 14.5) * (isMajorFiddler ? 1.25 : isMinorFiddler ? 0.65 : 1.0);

    const sx = cx + rx * 0.55;
    const sy = cy + s * (ry * 0.65);
    const ex = cx + rx + armFwd * 0.42;
    const ey = cy + s * (ry * 0.75 + armOut * 0.62);
    const px = cx + rx + armFwd;
    const py = cy + s * (ry * 0.35 + armOut * 0.25);

    const cCol = isMajorFiddler ? spec.majorClawCol : clawCol;
    const cTip = isMajorFiddler ? mixColor(spec.majorClawCol, "#fff4d8", 0.35) : clawTip;

    // 腕节与臂节
    drawTube(vc, [
      [sx, sy, cz - 0.5],
      [ex, ey, cz + 0.5],
      [px - 2.5, py + s * 1.5, cz + 0.2],
    ], 1.7 * Math.min(1.4, scale), 2.1 * Math.min(1.5, scale), cCol);

    // 掌节（钳身）
    const palmR = 2.6 * scale;
    vc.fillEllipsoid(px - 1.5, py + s * 0.6, cz + 0.3, palmR * 1.15, palmR * 0.85, Math.min(3.5, palmR * 0.75), (x, y, z, nx) => {
      if (spec.mittenFur && nx < 0.35) return "#36281c"; // 中华绒螯蟹标志黑褐绒毛！
      return cCol;
    });

    // 双指钳尖（开口 V 形）
    drawTube(vc, [
      [px + 0.5, py + s * 1.4, cz + 0.3],
      [px + 4.8 * Math.min(1.4, scale), py - s * 0.4, cz + 0.2],
    ], 1.3 * Math.min(1.3, scale), 0.55, cTip);
    drawTube(vc, [
      [px + 0.5, py - s * 0.4, cz + 0.1],
      [px + 4.4 * Math.min(1.4, scale), py - s * 1.6, cz],
    ], 1.15 * Math.min(1.3, scale), 0.5, cTip);
  }

  return vc.toStack({ id: spec.id, name: spec.name, category: spec.category || "近海", region: "china", group: "甲壳类" });
}

// ============================================================================
// 寄居蟹专属建模器（立体螺旋贝壳 + 壳口伸出的不对称橙红双螯、步足与眼柄）
// ============================================================================
function buildHermitCrab() {
  const W = 64, H = 56, L = 20;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.62 });
  const cy = (H - 1) / 2;

  // 1) 后部左偏的立体螺旋海螺壳（3 圈递减螺层）
  const whorls = [
    { cx: 28, cy: cy, cz: 9.5, rx: 11.5, ry: 10.5, rz: 7.5 },
    { cx: 18, cy: cy - 3.0, cz: 11.0, rx: 7.8, ry: 7.2, rz: 5.8 },
    { cx: 11, cy: cy - 5.2, cz: 12.2, rx: 4.5, ry: 4.2, rz: 3.6 },
    { cx: 7, cy: cy - 6.5, cz: 13.0, rx: 2.2, ry: 2.0, rz: 2.0 },
  ];
  for (const w of whorls) {
    vc.fillEllipsoid(w.cx, w.cy, w.cz, w.rx, w.ry, w.rz, (x, y, z, nx, ny, nz) => {
      const zNorm = clamp((nz + 1) * 0.5, 0, 1);
      const band = Math.sin((x + y * 0.7) * 0.85) > 0.25;
      const base = band ? "#9a6c44" : "#d8be92";
      return dorsalVentralColor(shadeColor(base, 0.85), base, "#eadbc0", zNorm);
    });
  }

  // 2) 从壳口（右侧 x ≈ 38）探出的橙红色头胸部与长眼柄
  vc.fillEllipsoid(39, cy + 1.5, 7.5, 5.0, 5.5, 3.8, "#d46234");
  for (const s of [-1, 1]) {
    drawTube(vc, [[42, cy + 1.5 + s * 2.2, 8.8], [48, cy + 1.5 + s * 3.0, 10.5]], 0.9, 0.7, "#e67c4a");
    vc.set(48.5, cy + 1.5 + s * 3.0, 10.8, "#101418");
    // 红色细长触角
    drawTube(vc, [[43, cy + 1.5 + s * 1.2, 8.0], [54, cy + 1.5 + s * 5.0, 8.5]], 0.5, 0.4, "#c84624");
  }

  // 3) 不对称双螯（左大右小）
  // 大螯
  drawTube(vc, [[41, cy + 5.5, 6.8], [48, cy + 10.5, 6.5], [54, cy + 7.5, 6.0]], 2.0, 2.5, "#cc4c24");
  vc.fillEllipsoid(55, cy + 6.5, 6.0, 3.6, 2.8, 2.4, "#d8582c");
  drawTube(vc, [[57, cy + 6.0, 6.0], [60, cy + 4.5, 5.8]], 1.2, 0.5, "#f0d4b0");
  // 小螯
  drawTube(vc, [[41, cy - 3.5, 6.8], [48, cy - 6.5, 6.2], [53, cy - 4.0, 5.8]], 1.5, 1.6, "#d45e30");
  drawTube(vc, [[53, cy - 4.0, 5.8], [56, cy - 2.8, 5.6]], 1.0, 0.5, "#f0d4b0");

  // 4) 2 对健壮爬行步足从壳口伸出
  for (const s of [-1, 1]) {
    drawTube(vc, [[38, cy + 1.5 + s * 5.0, 6.0], [45, cy + 1.5 + s * 13.5, 6.2], [50, cy + 1.5 + s * 18.5, 3.2]], 1.5, 0.7, "#c64c24");
    drawTube(vc, [[35, cy + 1.5 + s * 6.5, 5.8], [40, cy + 1.5 + s * 14.5, 5.8], [43, cy + 1.5 + s * 19.5, 3.0]], 1.4, 0.7, "#b84420");
  }

  return vc.toStack({ id: "jijuxie", name: "寄居蟹", category: "近海", region: "china", group: "甲壳类" });
}

// ============================================================================
// 虾类 / 虾蛄 / 龙虾 / 琵琶虾建模器
// ============================================================================
function buildShrimpOrLobster(spec) {
  const W = spec.W || 76;
  const H = spec.H || 46;
  const L = 18;
  const vc = new VoxelCanvas(W, H, L, { layerStep: spec.layerStep || 0.55 });
  const cy = (H - 1) / 2;
  const cz = (L - 1) / 2;

  const isMantis = spec.kind === "mantis";
  const isSlipper = spec.kind === "slipper";
  const isClawed = spec.kind === "clawed"; // 波士顿龙虾 / 小龙虾
  const isSpiny = spec.kind === "spiny";   // 澳龙 / 波纹龙虾

  const xTail = 5;
  const xHead = isClawed ? 48 : isSlipper ? 52 : 56;
  const bodyLen = xHead - xTail;
  const maxRy = spec.bodyRy || (isSlipper ? 8.2 : isMantis ? 5.6 : isClawed || isSpiny ? 6.0 : 4.2);
  const maxRz = spec.bodyRz || (isSlipper ? 3.8 : isMantis ? 3.6 : 4.8);

  // 1) 尾扇（5 片展开扇形尾）
  const tailCol = spec.tailCol || spec.back;
  const tailRim = spec.tailRim || spec.belly;
  for (const dy of [-5.2, -2.6, 0, 2.6, 5.2]) {
    drawTube(vc, [
      [xTail + 4, cy + dy * 0.35, cz - 0.5],
      [xTail - 1.5, cy + dy, cz - 1.2],
    ], 1.6, 1.1, (t) => (t > 0.72 ? tailRim : tailCol));
  }
  if (isMantis) {
    // 虾蛄尾扇特色眼斑
    vc.set(xTail + 1, cy - 3.5, cz, "#263874");
    vc.set(xTail + 1, cy + 3.5, cz, "#263874");
  }

  // 2) 分节腹部 + 头胸甲
  for (let x = xTail + 3; x <= xHead; x++) {
    const u = (x - (xTail + 3)) / Math.max(1, xHead - (xTail + 3)); // 0=尾柄, 1=头前
    // 自然弓背弧度（对虾弓背明显，虾蛄/琵琶虾平直）
    const arch = (isMantis || isSlipper) ? 0.6 * Math.sin(u * Math.PI) : 2.6 * Math.sin(u * Math.PI * 0.92);
    const widthCurve = isSlipper
      ? (0.45 + 0.65 * Math.pow(u, 0.55))
      : isMantis
        ? (0.78 + 0.25 * Math.sin(u * Math.PI))
        : (0.42 + 0.65 * Math.sin(Math.pow(u, 0.68) * Math.PI * 0.78));
    const ry = Math.max(1.2, maxRy * widthCurve);
    const rz = Math.max(1.2, maxRz * (0.48 + 0.55 * Math.sin(Math.pow(u, 0.65) * Math.PI * 0.8)));
    const zc = cz - 0.5 + arch;

    // 腹节沟纹（u < 0.65 为 6 个腹节）
    const segPhase = u < 0.66 ? ((u / 0.66) * 6) % 1 : 0.5;
    const isGroove = u < 0.66 && segPhase < 0.14;

    for (let z = 0; z < L; z++) {
      const nz = (z - zc) / rz;
      for (let y = 0; y < H; y++) {
        const ny = (y - cy) / ry;
        if (ny * ny + nz * nz <= 1.0) {
          const zNorm = clamp((nz + 1) * 0.5, 0, 1);
          let col = dorsalVentralColor(spec.back, spec.mid, spec.belly, zNorm);
          if (spec.bands && u < 0.75 && segPhase > 0.45 && segPhase < 0.88 && zNorm > 0.25) {
            col = spec.bands;
          } else if (isGroove && zNorm > 0.25) {
            col = shadeColor(col, 0.82);
          } else if (spec.spots && zNorm > 0.4 && hash3(x, y, z, spec.seed || 7) < 0.14) {
            col = spec.spots;
          }
          vc.set(x, y, z, col);
        }
      }
    }
  }

  // 3) 额角（吻剑）与黑亮复眼
  if (!isSlipper && !isMantis) {
    const rostrumLen = spec.rostrumLen || 7;
    drawTube(vc, [
      [xHead - 1, cy, cz + 1.8],
      [xHead + rostrumLen, cy, cz + (spec.upturnedRostrum ? 3.8 : 2.2)],
    ], 1.1, 0.45, spec.back);
  }
  for (const s of [-1, 1]) {
    vc.set(xHead + 1, cy + s * (isSlipper ? 4.2 : 2.2), cz + 2.2, "#101418");
    vc.set(xHead + 1, cy + s * (isSlipper ? 4.2 : 2.2), cz + 1.5, "#101418");
  }

  // 4) 附肢 / 步足 / 游泳足
  const legCol = spec.legCol || mixColor(spec.mid, spec.belly, 0.4);
  for (let i = 0; i < 4; i++) {
    const lx = xHead - 4 - i * 5.2;
    for (const s of [-1, 1]) {
      drawTube(vc, [
        [lx, cy + s * (maxRy * 0.75), cz - 1.2],
        [lx + 2.0, cy + s * (maxRy + 4.8), cz - 2.2],
        [lx + 3.8, cy + s * (maxRy + 8.5), cz - 4.2],
      ], 0.95, 0.50, legCol);
    }
  }

  // 5) 特色前附肢（虾蛄掠足 / 龙虾巨螯 / 岩龙虾长鞭须 / 琵琶虾宽铲板 / 对虾飘逸长须）
  if (isMantis) {
    // 虾蛄标志：折刀式螳螂掠足
    for (const s of [-1, 1]) {
      drawTube(vc, [
        [xHead - 2, cy + s * 3.5, cz - 1.0],
        [xHead + 6, cy + s * 5.2, cz - 0.5],
        [xHead + 9, cy + s * 3.2, cz - 3.2],
        [xHead + 3, cy + s * 2.5, cz - 3.8],
      ], 1.35, 0.75, spec.clawCol || spec.belly);
    }
  } else if (isClawed) {
    // 波士顿龙虾 / 小龙虾：前伸一对粗壮巨螯
    const cScale = spec.clawScale || 1.2;
    for (const s of [-1, 1]) {
      const asym = (spec.id === "boshidunlongxia" && s === 1) ? 1.25 : 1.0;
      const cx0 = xHead - 1, cy0 = cy + s * 4.5;
      const cx1 = xHead + 9, cy1 = cy + s * 11.5;
      const cx2 = xHead + 18, cy2 = cy + s * 9.0;
      drawTube(vc, [[cx0, cy0, cz - 0.5], [cx1, cy1, cz - 0.5], [cx2, cy2, cz - 0.8]], 1.8 * cScale, 2.5 * cScale * asym, spec.clawCol || spec.back);
      vc.fillEllipsoid(cx2 + 1, cy2, cz - 0.8, 4.2 * cScale, 2.6 * cScale * asym, 2.0, spec.clawCol || spec.back);
      // 钳指
      drawTube(vc, [[cx2 + 3.5, cy2 + s * 1.2, cz - 0.8], [cx2 + 8.0, cy2 - s * 0.2, cz - 0.8]], 1.2, 0.5, spec.clawTip || spec.mid);
      drawTube(vc, [[cx2 + 3.5, cy2 - s * 0.8, cz - 1.0], [cx2 + 7.5, cy2 - s * 1.6, cz - 1.0]], 1.1, 0.5, spec.clawTip || spec.mid);
    }
    // 细触须向后掠
    for (const s of [-1, 1]) {
      drawTube(vc, [[xHead + 2, cy + s * 2.0, cz + 1.5], [xHead + 10, cy + s * 6.0, cz + 2.8], [xHead - 6, cy + s * 11.0, cz + 3.5]], 0.6, 0.4, spec.antCol || spec.mid);
    }
  } else if (isSpiny) {
    // 澳龙 / 波纹龙虾：无巨螯，一对极粗壮带棘的长鞭状触角向后上方优美弧线甩出
    for (const s of [-1, 1]) {
      drawTube(vc, [
        [xHead, cy + s * 2.6, cz + 1.0],
        [xHead + 12, cy + s * 8.5, cz + 1.5],
        [xHead + 18, cy + s * 15.0, cz + 1.2],
        [xHead + 4, cy + s * 19.0, cz + 0.8],
        [xHead - 16, cy + s * 19.5, cz + 0.5],
      ], 1.55, 0.50, spec.antCol || spec.back);
    }
  } else if (isSlipper) {
    // 琵琶虾：宽大扁平的铲状触角板（绝无细长触须！）
    for (const s of [-1, 1]) {
      vc.fillEllipsoid(xHead + 5.5, cy + s * 4.5, cz - 0.5, 6.2, 4.4, 1.4, (x, y, z, nx) =>
        nx > 0.6 ? shadeColor(spec.back, 0.8) : spec.mid
      );
    }
  } else {
    // 对虾 / 甜虾 / 红魔虾：飘逸修长的向后弧线长须（留在画布内 0 裁切）
    for (const s of [-1, 1]) {
      drawTube(vc, [
        [xHead + 1, cy + s * 1.8, cz + 0.8],
        [xHead + 11, cy + s * 6.5, cz + 1.0],
        [xHead + 14, cy + s * 12.0, cz + 0.8],
        [xHead - 6, cy + s * 16.5, cz + 0.5],
      ], 0.62, 0.40, spec.antCol || spec.mid);
    }
  }

  return vc.toStack({ id: spec.id, name: spec.name, category: spec.category || "近海", region: "china", group: "甲壳类" });
}

const stackOverrides = {
  // === 13 种蟹类 ===
  sanyousuozi: buildMarineCrab({
    id: "sanyousuozi", name: "三疣梭子蟹",
    shape: "spindle", rx: 9.5, ry: 15.5, lateralSpines: true, paddleRear: true,
    back: "#4c6a5e", mid: "#708e82", belly: "#d8dcd4",
    legCol: "#688278", clawCol: "#5a766c", clawTip: "#c86c48", clawFwd: 16, clawScale: 0.92,
  }),
  huaxie: buildMarineCrab({
    id: "huaxie", name: "远海梭子蟹",
    shape: "spindle", rx: 9.5, ry: 15.5, lateralSpines: true, paddleRear: true,
    back: "#245ca8", mid: "#4280cc", belly: "#dce6f2",
    pattern: "marbled", spotCol: "#e6eef8", legCol: "#3472be", legBands: "#dce6f4",
    clawCol: "#2862b0", clawTip: "#e4ebf6", clawFwd: 16, clawScale: 0.92,
  }),
  sandianxie: buildMarineCrab({
    id: "sandianxie", name: "红星梭子蟹",
    shape: "spindle", rx: 9.5, ry: 15.0, lateralSpines: true, paddleRear: true,
    back: "#7c8676", mid: "#a2aa9c", belly: "#e2e4dc",
    pattern: "threeSpots", legCol: "#8a9284", clawCol: "#848e7e", clawTip: "#b84e3e", clawFwd: 15, clawScale: 0.9,
  }),
  qingxie: buildMarineCrab({
    id: "qingxie", name: "锯缘青蟹", category: "河口",
    shape: "oval", rx: 10.5, ry: 14.0, paddleRear: true,
    back: "#2e543a", mid: "#4c7456", belly: "#cfd8c8",
    legCol: "#446a4e", clawCol: "#3c6246", clawTip: "#b88a54", clawScale: 1.25, clawFwd: 15,
  }),
  dazhaxie: buildMarineCrab({
    id: "dazhaxie", name: "中华绒螯蟹", category: "淡水",
    shape: "square", rx: 10.5, ry: 11.5, mittenFur: true,
    back: "#4c5a36", mid: "#728054", belly: "#dfd8c0",
    legCol: "#968a58", legTip: "#c4b072", clawCol: "#687248", clawTip: "#dcd0a8", clawScale: 1.05,
  }),
  mianbaoxie: buildMarineCrab({
    id: "mianbaoxie", name: "面包蟹",
    shape: "oval", rx: 10.2, ry: 15.2, pattern: "pieCrust",
    back: "#a4542c", mid: "#c87648", belly: "#ecd4b8",
    legCol: "#b86438", legTip: "#241c18", clawCol: "#b8663a", clawTip: "#1c1816", clawScale: 1.18,
  }),
  diwangxie: buildMarineCrab({
    id: "diwangxie", name: "帝王蟹", category: "远海",
    W: 80, H: 80, cxFrac: 0.46,
    shape: "pentagon", rx: 9.8, ry: 11.0, pattern: "spiny", dorsalSpines: true,
    legPairs: 3, legLen: 22.0, legR: 1.12,
    back: "#b82c20", mid: "#dc4a38", belly: "#f0b498",
    legCol: "#c83828", legTip: "#8c1e14", clawCol: "#c43426", clawTip: "#f0c8a8", clawScale: 0.95,
  }),
  xuexie: buildMarineCrab({
    id: "xuexie", name: "雪蟹", category: "远海",
    W: 80, H: 80, cxFrac: 0.46,
    shape: "pentagon", rx: 8.2, ry: 9.0,
    legPairs: 4, legLen: 22.5, legR: 0.90,
    back: "#cc5a30", mid: "#e68052", belly: "#f4d6be",
    legCol: "#de7246", legTip: "#b04824", clawCol: "#d86a3e", clawTip: "#f2cfb4", clawScale: 0.78,
  }),
  zhenbaoxie: buildMarineCrab({
    id: "zhenbaoxie", name: "珍宝蟹",
    shape: "oval", rx: 10.2, ry: 14.8,
    back: "#8c4a48", mid: "#b4726c", belly: "#e8d6cc",
    legCol: "#a4625c", legTip: "#d8c4b4", clawCol: "#9c5c56", clawTip: "#eae0d0", clawScale: 1.08,
  }),
  shitouxie: buildMarineCrab({
    id: "shitouxie", name: "石头蟹",
    shape: "oval", rx: 10.0, ry: 13.0,
    back: "#54382c", mid: "#7a5848", belly: "#c8b4a4",
    legCol: "#68483a", legTip: "#201816", clawCol: "#6a483a", clawTip: "#161414", clawScale: 1.32, clawFwd: 14,
  }),
  xuxie: buildMarineCrab({
    id: "xuxie", name: "旭蟹",
    shape: "frog", rx: 13.5, ry: 9.8, legLen: 13.0,
    back: "#cc4c22", mid: "#e87240", belly: "#f6cbb0",
    legCol: "#dc6232", clawCol: "#d85c2e", clawTip: "#f2c8a4", clawScale: 0.92, clawFwd: 11, clawOut: 7.5,
  }),
  jijuxie: buildHermitCrab(),
  zhaochao: buildMarineCrab({
    id: "zhaochao", name: "招潮蟹", category: "河口",
    W: 72, H: 74, cxFrac: 0.44,
    shape: "trapezoid", rx: 8.5, ry: 10.5, tallEyes: true, fiddler: true,
    back: "#3a4452", mid: "#5c6878", belly: "#b8c0ca",
    legCol: "#4c5664", clawCol: "#566070", majorClawCol: "#eb5e24", legLen: 14.5, legR: 1.2,
  }),

  // === 14 种虾蛄 / 对虾 / 龙虾 ===
  pipixia: buildShrimpOrLobster({
    id: "pipixia", name: "口虾蛄", kind: "mantis",
    back: "#8c829e", mid: "#b6aec8", belly: "#e4e0ec",
    bands: "#6c6280", tailCol: "#7a7090", tailRim: "#d8c468", clawCol: "#dcd6e8",
  }),
  fuguixia: buildShrimpOrLobster({
    id: "fuguixia", name: "斑琴虾蛄", kind: "mantis",
    back: "#2e2a24", mid: "#d8c488", belly: "#f0e4bc",
    bands: "#24201a", tailCol: "#342e24", tailRim: "#e8d278", clawCol: "#e6d6a0",
  }),
  duixia: buildShrimpOrLobster({
    id: "duixia", name: "中国明对虾", kind: "prawn",
    back: "#6c8c9c", mid: "#9cb8c6", belly: "#dce8ee",
    tailCol: "#58788a", tailRim: "#34648c", antCol: "#7c94a4", rostrumLen: 8,
  }),
  nanmeibai: buildShrimpOrLobster({
    id: "nanmeibai", name: "南美白对虾", kind: "prawn", category: "河口",
    back: "#9ca8ae", mid: "#cad4d8", belly: "#eef2f4",
    tailCol: "#a8988c", tailRim: "#c67856", antCol: "#a66448", rostrumLen: 7,
  }),
  heihuxia: buildShrimpOrLobster({
    id: "heihuxia", name: "斑节对虾", kind: "prawn",
    back: "#263c44", mid: "#4c686e", belly: "#b6c4c2",
    bands: "#1a262c", tailCol: "#283e46", tailRim: "#c88648", antCol: "#384c52", rostrumLen: 8,
  }),
  jiujiexia: buildShrimpOrLobster({
    id: "jiujiexia", name: "日本囊对虾", kind: "prawn",
    back: "#8c623c", mid: "#d8be98", belly: "#f2e6d0",
    bands: "#6c4424", tailCol: "#d8b038", tailRim: "#2c66a8", antCol: "#a67848", rostrumLen: 8,
  }),
  jiweixia: buildShrimpOrLobster({
    id: "jiweixia", name: "基围虾", kind: "prawn", category: "河口",
    back: "#7c6a56", mid: "#b09e86", belly: "#dfd4c4",
    spots: "#5c4c3c", tailCol: "#8a684e", tailRim: "#b8563c", legCol: "#b46c4c", rostrumLen: 6,
  }),
  beijitianxia: buildShrimpOrLobster({
    id: "beijitianxia", name: "北极甜虾", kind: "prawn", category: "远海",
    back: "#d86472", mid: "#f0969e", belly: "#fce0e2",
    tailCol: "#d8606e", tailRim: "#f6bec4", antCol: "#e8848e", rostrumLen: 10, upturnedRostrum: true,
  }),
  xiaolongxia: buildShrimpOrLobster({
    id: "xiaolongxia", name: "克氏原螯虾", kind: "clawed", category: "淡水", W: 78,
    back: "#9e2018", mid: "#cc3a2c", belly: "#e88a72",
    clawCol: "#b4261c", clawTip: "#e05a42", clawScale: 0.95, antCol: "#b83628",
  }),
  boshidunlongxia: buildShrimpOrLobster({
    id: "boshidunlongxia", name: "波士顿龙虾", kind: "clawed",
    W: 80, H: 48,
    back: "#2c2838", mid: "#4e4456", belly: "#9e7c6c",
    spots: "#6c4438", clawCol: "#3a2e38", clawTip: "#b46848", clawScale: 1.25, antCol: "#8c4434",
  }),
  aolong: buildShrimpOrLobster({
    id: "aolong", name: "澳洲岩龙虾", kind: "spiny",
    W: 78, H: 48,
    back: "#b82418", mid: "#dc4630", belly: "#f0a47c",
    spots: "#f0d4a4", tailCol: "#a82014", tailRim: "#e88e58", antCol: "#d4422a",
  }),
  qinglongxia: buildShrimpOrLobster({
    id: "qinglongxia", name: "波纹龙虾", kind: "spiny",
    W: 78, H: 48,
    back: "#1e5848", mid: "#367e68", belly: "#a6d0be",
    spots: "#e4f0e8", tailCol: "#1e5244", tailRim: "#d8a84e", antCol: "#2e6e5a",
  }),
  pipaxia: buildShrimpOrLobster({
    id: "pipaxia", name: "琵琶虾", kind: "slipper",
    W: 72, H: 44,
    back: "#8c542c", mid: "#ba7e4e", belly: "#e4c8a4",
    spots: "#683c1c", tailCol: "#824e28", tailRim: "#d8b484",
  }),
  hongmoxia: buildShrimpOrLobster({
    id: "hongmoxia", name: "红魔虾", kind: "prawn", category: "远海",
    back: "#a4181e", mid: "#d43438", belly: "#f28e88",
    tailCol: "#98161c", tailRim: "#e65a56", antCol: "#c8282e", rostrumLen: 10,
  }),
};

module.exports = { metaOverrides, stackOverrides, locomotionOverrides };
