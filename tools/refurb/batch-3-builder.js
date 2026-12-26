// 鱼册 · 批次 3 专用像素堆叠建模器（全球热门淡水/海钓鱼 100 种）
// 基于 art-kit.js 统一画风，确保 15–30 层、0 空洞、安全留边 0 裁切、真实体态与标志特征
"use strict";

const {
  clamp,
  mixColor,
  shadeColor,
  dorsalVentralColor,
  VoxelCanvas,
  hash3,
} = require("./art-kit.js");

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// 躯干纵剖面函数（u: 0=尾柄末端, 1=吻端）=> { zTop, zBot, yHalf } 均为 [0..1] 归一化
function evalProfile(profile, u, spec) {
  const t = clamp(u, 0, 1);
  let top = 0.5, bot = 0.5, wid = 0.5;
  switch (profile) {
    case "torpedo": // 金枪鱼/鲅鱼/鲯鳅/海狼
      top = Math.pow(Math.sin(Math.pow(t, 0.85) * Math.PI), 0.72);
      bot = Math.pow(Math.sin(Math.pow(t, 0.88) * Math.PI), 0.78);
      wid = Math.pow(Math.sin(Math.pow(t, 0.82) * Math.PI), 0.72);
      top = Math.max(top, 0.16 * (1 - t));
      bot = Math.max(bot, 0.16 * (1 - t));
      break;
    case "slender": // 狗鱼/雀鳝/巨骨舌鱼/雷龙/梭鲈/竹针鱼/海狼/帆蜥鱼
      top = Math.pow(Math.sin(Math.pow(t, 0.92) * Math.PI), 0.52);
      bot = Math.pow(Math.sin(Math.pow(t, 0.92) * Math.PI), 0.56);
      wid = Math.pow(Math.sin(Math.pow(t, 0.88) * Math.PI), 0.58);
      if (t < 0.25) { top *= 0.85 + 0.6 * t; bot *= 0.85 + 0.6 * t; }
      break;
    case "deep": // 太阳鱼/黑莓鲈/水虎/帕库/羊头鲷/许可鲳/欧洲鳊/黑鼓鱼/三尾鱼
      top = Math.pow(Math.sin(Math.pow(t, 0.82) * Math.PI), 0.66) * 1.12;
      bot = Math.pow(Math.sin(Math.pow(t, 0.86) * Math.PI), 0.70) * 1.04;
      wid = Math.pow(Math.sin(Math.pow(t, 0.80) * Math.PI), 0.78) * 0.88;
      break;
    case "disc": // 月鱼
      top = Math.pow(Math.sin(Math.pow(t, 0.92) * Math.PI), 0.60) * 1.15;
      bot = Math.pow(Math.sin(Math.pow(t, 0.92) * Math.PI), 0.60) * 1.15;
      wid = Math.pow(Math.sin(Math.pow(t, 0.90) * Math.PI), 0.78) * 0.82;
      break;
    case "hump": // 欧洲河鲈/蓝鲶/大西洋红鲷/澳洲鲷/石斑/澳洲尖吻鲈/黑海鲈
      top = Math.pow(Math.sin(Math.pow(t, 0.76) * Math.PI), 0.66) * (1 + 0.18 * Math.exp(-Math.pow((t - 0.66) / 0.18, 2)));
      bot = Math.pow(Math.sin(Math.pow(t, 0.88) * Math.PI), 0.74) * 0.92;
      wid = Math.pow(Math.sin(Math.pow(t, 0.78) * Math.PI), 0.75);
      break;
    case "catfish": // 巨鲶/红尾鲶/虎纹鸭嘴鲶/蓝鲶/平头鲶
      top = Math.pow(Math.sin(Math.pow(t, 0.72) * Math.PI), 0.62) * (t > 0.72 ? 1 - (t - 0.72) * 1.4 : 1);
      bot = Math.pow(Math.sin(Math.pow(t, 0.80) * Math.PI), 0.68) * 0.88;
      wid = Math.pow(Math.sin(Math.pow(t, 0.68) * Math.PI), 0.56) * (t > 0.65 ? 1.12 : 1);
      break;
    case "billfish": // 枪鱼/旗鱼/剑鱼（不含长吻，吻单独拉出）
      top = Math.pow(Math.sin(Math.pow(t, 0.74) * Math.PI), 0.66) * (1 + 0.15 * Math.exp(-Math.pow((t - 0.72) / 0.2, 2)));
      bot = Math.pow(Math.sin(Math.pow(t, 0.82) * Math.PI), 0.74) * 0.88;
      wid = Math.pow(Math.sin(Math.pow(t, 0.74) * Math.PI), 0.72);
      break;
    default: // fusiform / bass / trout / snapper
      top = Math.pow(Math.sin(Math.pow(t, 0.84) * Math.PI), 0.68);
      bot = Math.pow(Math.sin(Math.pow(t, 0.86) * Math.PI), 0.74);
      wid = Math.pow(Math.sin(Math.pow(t, 0.82) * Math.PI), 0.74);
      break;
  }

  // 凹额头（尖吻鲈/锯盖鱼）
  if (spec.concaveForehead && t > 0.72 && t < 0.96) {
    top -= 0.16 * Math.sin(((t - 0.72) / 0.24) * Math.PI);
  }
  // 额隆/产卵驼背（孔雀鲈/粉鲑/加州羊头/红鲑）
  if (spec.foreheadHump && t > 0.58 && t < 0.93) {
    const hc = spec.humpPos || 0.76;
    top += (spec.humpAmt || 0.18) * Math.exp(-Math.pow((t - hc) / 0.12, 2));
  }
  // 尾柄收细但不断裂
  const pedMin = spec.peduncleMin != null ? spec.peduncleMin : 0.22;
  if (t < 0.16) {
    const k = t / 0.16;
    top = Math.max(top, pedMin * (1 - 0.2 * (1 - k)));
    bot = Math.max(bot, pedMin * (1 - 0.2 * (1 - k)));
    wid = Math.max(wid, 0.24);
  }
  return { top: clamp(top, 0.08, 1.3), bot: clamp(bot, 0.08, 1.3), wid: clamp(wid, 0.14, 1.2) };
}

function buildGameFish(meta, spec) {
  const W = spec.width || 72;
  const H = spec.height || 22;
  const L = clamp(spec.layers || 24, 15, 30);
  const layerStep = spec.layerStep != null ? spec.layerStep : 1.0;
  const cv = new VoxelCanvas(W, H, L, { layerStep });
  const cy = Math.floor(H / 2);

  // 安全留边，确保尾鳍、背鳍、吻部、胡须绝不裁切
  const tailLen = spec.tailLen || Math.round(W * 0.20);
  const billLen = spec.billLen || 0;
  const xTailEnd = Math.max(2, spec.xPadLeft || 3);
  const xBodyStart = xTailEnd + tailLen;
  const xSnoutEnd = W - 3 - billLen;
  const bodyLen = Math.max(22, xSnoutEnd - xBodyStart);

  // 竖直躯干中心与半高（留足顶部给背鳍/帆鳍，底部给腹鳍/臀鳍）
  const dorsalRoom = spec.dorsalRoom != null ? spec.dorsalRoom : Math.max(4, Math.round(L * 0.22));
  const ventralRoom = spec.ventralRoom != null ? spec.ventralRoom : Math.max(3, Math.round(L * 0.14));
  const bodySpanZ = Math.max(6, L - 1 - dorsalRoom - ventralRoom);
  const zMid = ventralRoom + bodySpanZ * (spec.zMidBias != null ? spec.zMidBias : 0.48);
  const zHalfTop = bodySpanZ * (spec.topScale != null ? spec.topScale : 0.54);
  const zHalfBot = bodySpanZ * (spec.botScale != null ? spec.botScale : 0.46);
  const yMaxHalf = Math.min(cy - 2, spec.yHalf || Math.round(H * 0.30));

  // 注册主色带（背/侧/腹 7 阶柔和渐变）
  const backHex = spec.back || "#3b525c";
  const midHex = spec.mid || "#8ca2a8";
  const bellyHex = spec.belly || "#e6ecee";
  const grad = cv.palette.addGradient("body", backHex, midHex, bellyHex, 7);

  // 1) 雕刻立体躯干
  const bodyZTop = new Float32Array(W);
  const bodyZBot = new Float32Array(W);
  const bodyYHalf = new Float32Array(W);

  for (let x = xBodyStart; x <= xSnoutEnd; x++) {
    const u = (x - xBodyStart) / bodyLen;
    const prof = evalProfile(spec.profile || "fusiform", u, spec);
    const zT = clamp(zMid + prof.top * zHalfTop, 1, L - 2);
    const zB = clamp(zMid - prof.bot * zHalfBot, 1, L - 2);
    const yH = Math.max(1.0, prof.wid * yMaxHalf);
    bodyZTop[x] = zT;
    bodyZBot[x] = zB;
    bodyYHalf[x] = yH;

    const z0 = Math.max(1, Math.floor(zB));
    const z1 = Math.min(L - 2, Math.ceil(zT));
    const zSpan = Math.max(1, zT - zB);
    for (let z = z0; z <= z1; z++) {
      const nz = ((z - (zB + zT) * 0.5) / (zSpan * 0.5));
      if (Math.abs(nz) > 1.02) continue;
      const crossY = yH * Math.sqrt(Math.max(0.04, 1 - nz * nz * 0.92));
      const y0 = Math.max(2, Math.round(cy - crossY));
      const y1 = Math.min(H - 3, Math.round(cy + crossY));
      const zNorm = clamp((z - zB) / zSpan, 0, 1);

      // 使用 7 阶量化体色槽，严格控制调色板总量在 30 色以内，确保红尾/黄鳍/眼斑/斑点 100% 精准显色
      const qStep = clamp(Math.round(zNorm * 6), 0, 6);
      let ch = grad[qStep];
      if (spec.headColor && u > (spec.headSplit || 0.78)) {
        const hGrad = spec._hGrad || (spec._hGrad = cv.palette.addGradient("head", spec.headColor, mixColor(spec.headColor, bellyHex, 0.35), bellyHex, 5));
        ch = hGrad[clamp(Math.round(zNorm * 4), 0, 4)];
      }
      if (spec.triColor) {
        const tc = spec.triColor;
        const rGrad = spec._rGrad || (spec._rGrad = cv.palette.addGradient("tr", tc.rearHex, shadeColor(tc.rearHex, 1.15), shadeColor(tc.rearHex, 1.28), 4));
        const mGrad = spec._mGrad || (spec._mGrad = cv.palette.addGradient("tm", shadeColor(tc.midHex, 0.85), tc.midHex, mixColor(tc.midHex, bellyHex, 0.25), 4));
        const hdGrad = spec._hdGrad || (spec._hdGrad = cv.palette.addGradient("th", tc.headHex, shadeColor(tc.headHex, 1.15), tc.chinHex || bellyHex, 4));
        const q4 = clamp(Math.round(zNorm * 3), 0, 3);
        if (u < tc.rearU) ch = rGrad[q4];
        else if (u > tc.headU) ch = hdGrad[q4];
        else ch = mGrad[q4];
      }
      if (spec.redRearScales && u < 0.46) {
        const rCh = spec._redRearCh || (spec._redRearCh = cv.palette.add(spec.redRearScales));
        if (zNorm < 0.72 && ((x + (z % 2) * 2) % 3 === 0 || zNorm < 0.30)) ch = rCh;
      }
      if (spec.crimsonBelly && zNorm < 0.36 && u > 0.12 && u < 0.96) {
        const bCh1 = spec._cb1 || (spec._cb1 = cv.palette.add(spec.crimsonBelly));
        const bCh2 = spec._cb2 || (spec._cb2 = cv.palette.add(mixColor(midHex, spec.crimsonBelly, 0.55)));
        ch = zNorm < 0.22 ? bCh1 : bCh2;
      }
      if (spec.whiteLateralBand && Math.abs(zNorm - spec.whiteLateralBand.z) < spec.whiteLateralBand.half && u > 0.08 && u < 0.90) {
        ch = cv.palette.add(spec.whiteLateralBand.color || "#f2f4f5");
      }
      for (let y = y0; y <= y1; y++) {
        cv.set(x, y, z, ch);
      }
    }
  }

  // 2) 长吻 / 剑吻 / 鸭嘴 / 鳄雀鳝吻 / 下巴微翘
  if (billLen > 0) {
    const billZ = Math.round(zMid + (spec.billZOffset || 0.5));
    const billBaseHex = spec.billColor || shadeColor(backHex, 0.88);
    const billTipHex = spec.billTipColor || shadeColor(backHex, 0.74);
    const jawHex = spec.jawColor || mixColor(midHex, bellyHex, 0.55);
    const isBroad = spec.billStyle === "alligator" || spec.billStyle === "duck";
    for (let i = 0; i <= billLen; i++) {
      const t = i / Math.max(1, billLen);
      const x = xSnoutEnd + i;
      const hw = isBroad ? Math.max(1, Math.round((1 - t * 0.45) * 2.2)) : (t < 0.35 ? 1 : 0);
      const topZ = billZ + (t < 0.28 ? 1 : 0);
      const botZ = billZ - (isBroad && t < 0.85 ? 1 : (t < 0.22 ? 1 : 0));
      for (let z = botZ; z <= topZ; z++) {
        const hex = z === topZ ? (t > 0.55 ? billTipHex : billBaseHex) : jawHex;
        for (let dy = -hw; dy <= hw; dy++) {
          cv.set(x, cy + dy, z, hex);
        }
      }
      // 下颌短（剑鱼/旗鱼/枪鱼上吻极长，下颌短约 30%）
      if (spec.billStyle === "sword" && i <= Math.round(billLen * 0.28)) {
        cv.set(x, cy, billZ - 1, jawHex);
      }
    }
  }

  // 上翘下颚（水虎/吸血鬼鱼/大海鲢/锯盖鱼/平头鲶）
  if (spec.juttingJaw) {
    const jx = xSnoutEnd;
    const jz = Math.max(1, Math.round(zMid - 1));
    const jHex = spec.jawColor || mixColor(midHex, bellyHex, 0.5);
    cv.set(jx + 1, cy, jz, jHex);
    cv.set(jx + 1, cy - 1, jz, jHex);
    cv.set(jx + 1, cy + 1, jz, jHex);
    if (spec.fangs) {
      cv.set(jx, cy - 1, jz + 1, "#f6f8fa");
      cv.set(jx, cy + 1, jz + 1, "#f6f8fa");
      cv.set(jx - 1, cy - 1, jz + 1, "#f6f8fa");
      cv.set(jx - 1, cy + 1, jz + 1, "#f6f8fa");
    }
  }

  // 3) 表面纹理（鱼鳞抖动、横斑、纵条、斑点、侧线、鳃盖斑、割喉红纹、眼斑）
  const scaleAlt = spec.scaleAlt || mixColor(midHex, "#ffffff", 0.14);
  cv.applyScaleDither(
    [xBodyStart + 3, xSnoutEnd - 5],
    [Math.round(zMid - zHalfBot * 0.5), Math.round(zMid + zHalfTop * 0.65)],
    scaleAlt,
    spec.scaleDensity != null ? spec.scaleDensity : 0.24,
    spec.seed || 42
  );

  // 水平纵条纹（条纹鲈/北美白鲈/非洲巨虎鱼/黄尾笛鲷）
  if (spec.hStripes) {
    const hs = spec.hStripes;
    const ch = cv.palette.add(hs.color || "#222c34");
    const count = hs.count || 5;
    const x0 = Math.round(xBodyStart + bodyLen * (hs.u0 != null ? hs.u0 : 0.06));
    const x1 = Math.round(xBodyStart + bodyLen * (hs.u1 != null ? hs.u1 : 0.80));
    for (let s = 0; s < count; s++) {
      const zFrac = (hs.z0 != null ? hs.z0 : 0.34) + (count > 1 ? (s / (count - 1)) * ((hs.z1 != null ? hs.z1 : 0.78) - (hs.z0 != null ? hs.z0 : 0.34)) : 0);
      for (let x = x0; x <= x1; x++) {
        const z = Math.round(bodyZBot[x] + (bodyZTop[x] - bodyZBot[x]) * zFrac);
        const thick = hs.thick || 1;
        for (let dz = 0; dz < thick; dz++) {
          for (let y = 0; y < H; y++) {
            if (cv.get(x, y, z + dz) === ".") continue;
            if (y === 0 || y === H - 1 || cv.get(x, y - 1, z + dz) === "." || cv.get(x, y + 1, z + dz) === ".") {
              cv.set(x, y, z + dz, ch);
            }
          }
        }
      }
    }
  }

  // 单条醒目侧线/色带（锯盖鱼黑侧线、黑线鳕黑侧线、大西洋鳕淡侧线、金鳟红侧带、黄鳍金枪鱼金带、琥珀鱼金带）
  if (spec.lateralLine) {
    const ll = spec.lateralLine;
    const ch = cv.palette.add(ll.color);
    const x0 = Math.round(xBodyStart + bodyLen * (ll.u0 != null ? ll.u0 : 0.04));
    const x1 = Math.round(xBodyStart + bodyLen * (ll.u1 != null ? ll.u1 : 0.84));
    const zFrac = ll.zFrac != null ? ll.zFrac : 0.56;
    const thick = ll.thick || 1;
    for (let x = x0; x <= x1; x++) {
      const u = (x - xBodyStart) / bodyLen;
      const arch = ll.arch ? Math.sin(u * Math.PI) * ll.arch : 0;
      const zCenter = Math.round(bodyZBot[x] + (bodyZTop[x] - bodyZBot[x]) * zFrac + arch);
      for (let dz = 0; dz < thick; dz++) {
        const z = zCenter + dz;
        for (let y = 0; y < H; y++) {
          if (cv.get(x, y, z) === ".") continue;
          if (y === 0 || y === H - 1 || cv.get(x, y - 1, z) === "." || cv.get(x, y + 1, z) === ".") {
            cv.set(x, y, z, ch);
          }
        }
      }
    }
  }

  // 竖条/鞍斑/斜条纹（孔雀鲈3黑带、河鲈/黄鲈、蓝鳃、羊头鲷、黑鼓鱼、刺鲅、枪鱼、虎纹狗鱼、虎纹鸭嘴鲶、公鸡鱼双曲带）
  if (spec.bars) {
    const b = spec.bars;
    const xs = [];
    const n = b.count || 6;
    const u0 = b.u0 != null ? b.u0 : 0.16;
    const u1 = b.u1 != null ? b.u1 : 0.78;
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? u0 + (i / (n - 1)) * (u1 - u0) : (u0 + u1) * 0.5;
      xs.push(Math.round(xBodyStart + bodyLen * u));
    }
    const z0 = Math.round(zMid - zHalfBot * (b.zLow != null ? b.zLow : 0.15));
    const z1 = Math.round(zMid + zHalfTop * (b.zHigh != null ? b.zHigh : 0.95));
    cv.applyBars(xs, b.halfWidth != null ? b.halfWidth : 1.0, [z0, z1], b.color || "#1c2420", { slant: b.slant || 0 });
  }

  // 斑点 / 晕环斑 / 细密点 / 云纹（褐鳟、溪鳟、湖红点鲑、黑莓鲈、斑点海鳟、帝王鲑、粉鲑、月鱼、墨瑞鳕、红石斑、黑石斑、澳洲鲷、幽灵火箭、红鳕）
  if (spec.spots) {
    const list = Array.isArray(spec.spots) ? spec.spots : [spec.spots];
    for (const sp of list) {
      const x0 = Math.round(xBodyStart + bodyLen * (sp.u0 != null ? sp.u0 : 0.08));
      const x1 = Math.round(xBodyStart + bodyLen * (sp.u1 != null ? sp.u1 : 0.85));
      const z0 = Math.round(zMid - zHalfBot * (sp.zLow != null ? sp.zLow : 0.25));
      const z1 = Math.round(zMid + zHalfTop * (sp.zHigh != null ? sp.zHigh : 0.92));
      cv.applySpots([x0, x1], [z0, z1], sp.color, sp.density || 0.16, sp.seed || 99);
    }
  }

  // 特色大圆斑/眼斑/耳斑/魔鬼指印/喉红纹（孔雀鲈尾柄金圈黑眼斑、眼镜蛇雷龙尾眼斑、红耳太阳鱼红缘黑耳、蓝鳃黑蓝耳、黑线鳕魔鬼指印、割喉鳟红喉纹、欧洲镜鲤镜鳞）
  function paintSurfaceDisc(cxDisc, czDisc, rad, colorHex) {
    const ch = cv.palette.add(colorHex);
    const rCeil = Math.ceil(rad);
    for (let dz = -rCeil; dz <= rCeil; dz++) {
      for (let dx = -rCeil; dx <= rCeil; dx++) {
        if (dx * dx + dz * dz > rad * rad + 0.15) continue;
        const px = Math.round(cxDisc + dx), pz = Math.round(czDisc + dz);
        if (px < 0 || px >= W || pz < 0 || pz >= L) continue;
        let minY = H, maxY = -1;
        for (let y = 0; y < H; y++) {
          if (cv.get(px, y, pz) !== ".") {
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
        if (maxY >= minY) {
          cv.set(px, minY, pz, ch);
          cv.set(px, maxY, pz, ch);
        }
      }
    }
  }

  if (spec.tailOcellus) {
    const ox = Math.round(xBodyStart + bodyLen * (spec.tailOcellus.u != null ? spec.tailOcellus.u : 0.06));
    const oz = Math.round(zMid + (spec.tailOcellus.dz || 1));
    paintSurfaceDisc(ox, oz, spec.tailOcellus.ringR || 2.3, spec.tailOcellus.ringColor || "#f5d44b");
    paintSurfaceDisc(ox, oz, spec.tailOcellus.coreR || 1.3, spec.tailOcellus.coreColor || "#14181c");
  }
  if (spec.earFlap) {
    const ex = Math.round(xBodyStart + bodyLen * 0.74);
    const ez = Math.round(zMid + 0.5);
    if (spec.earFlap.edgeColor) paintSurfaceDisc(ex - 1, ez, 1.8, spec.earFlap.edgeColor);
    paintSurfaceDisc(ex, ez, 1.3, spec.earFlap.color || "#182030");
  }
  if (spec.thumbprint) {
    const tx = Math.round(xBodyStart + bodyLen * 0.62);
    const tz = Math.round(zMid + 1.5);
    paintSurfaceDisc(tx, tz, spec.thumbprint.r || 2.1, spec.thumbprint.color || "#181d22");
  }
  if (spec.throatSlash) {
    const sx = Math.round(xBodyStart + bodyLen * 0.84);
    const sz = Math.round(bodyZBot[sx] + 1);
    paintSurfaceDisc(sx, sz, 1.5, spec.throatSlash);
    paintSurfaceDisc(sx + 2, sz, 1.2, spec.throatSlash);
  }
  if (spec.mirrorScales) {
    const msCh = spec.mirrorScales;
    for (const [mu, mz] of [[0.32, 0.75], [0.46, 0.80], [0.58, 0.76], [0.40, 0.55], [0.54, 0.52], [0.66, 0.60], [0.24, 0.56]]) {
      const mx = Math.round(xBodyStart + bodyLen * mu);
      const mzz = Math.round(bodyZBot[mx] + (bodyZTop[mx] - bodyZBot[mx]) * mz);
      paintSurfaceDisc(mx, mzz, 1.5, msCh);
    }
  }
  if (spec.eyeBar) {
    const bx = Math.round(xBodyStart + bodyLen * 0.80);
    for (let i = 0; i < 6; i++) {
      paintSurfaceDisc(bx - i, Math.round(zMid + 1 + i * 0.65), 1.0, spec.eyeBar);
    }
  }
  if (spec.roosterBands) {
    // 公鸡鱼两条标志性弧形黑带
    for (let i = 0; i <= 16; i++) {
      const u1 = 0.64 - i * 0.024;
      const x1 = Math.round(xBodyStart + bodyLen * u1);
      const z1 = Math.round(bodyZTop[x1] - i * 0.48);
      paintSurfaceDisc(x1, z1, 1.1, "#1e2730");
      const u2 = 0.44 - i * 0.022;
      if (u2 > 0.06) {
        const x2 = Math.round(xBodyStart + bodyLen * u2);
        const z2 = Math.round(bodyZTop[x2] - i * 0.36);
        paintSurfaceDisc(x2, z2, 1.0, "#1e2730");
      }
    }
  }

  // 4) 尾鳍（保证不越界 x >= 2）
  const tailType = spec.tail || "fork";
  const tailBase = spec.tailBase || spec.finBase || shadeColor(backHex, 0.88);
  const tailTip = spec.tailTip || spec.finTip || mixColor(tailBase, "#d8e2e6", 0.28);
  const pedTop = bodyZTop[xBodyStart];
  const pedBot = bodyZBot[xBodyStart];
  const tailSpan = Math.min(L - 2 - zMid, zMid - 1, spec.tailSpread || Math.max(4.5, bodySpanZ * 0.56));

  cv.drawMidlineFin(xTailEnd, xBodyStart + 1, cy, (x) => {
    const t = clamp((xBodyStart - x) / Math.max(1, tailLen), 0, 1); // 0=尾柄, 1=尾尖
    let halfH = 0;
    if (tailType === "lunate") {
      // 弯月高速尾：外展大、中间深凹
      halfH = (pedTop - pedBot) * 0.4 + Math.pow(t, 0.72) * (tailSpan * 1.08);
      const notch = t > 0.28 ? ((t - 0.28) / 0.72) * (tailSpan * 0.86) : 0;
      return { z0: zMid - halfH, z1: zMid + halfH, notch };
    } else if (tailType === "swallowtail") {
      halfH = (pedTop - pedBot) * 0.4 + Math.pow(t, 0.68) * (tailSpan * 1.05);
      const notch = t > 0.22 ? ((t - 0.22) / 0.78) * (tailSpan * 0.78) : 0;
      return { z0: zMid - halfH, z1: zMid + halfH, notch };
    } else if (tailType === "deepFork") {
      halfH = (pedTop - pedBot) * 0.42 + Math.pow(t, 0.78) * (tailSpan * 0.98);
      const notch = t > 0.34 ? ((t - 0.34) / 0.66) * (tailSpan * 0.68) : 0;
      return { z0: zMid - halfH, z1: zMid + halfH, notch };
    } else if (tailType === "fork") {
      halfH = (pedTop - pedBot) * 0.45 + Math.pow(t, 0.82) * (tailSpan * 0.84);
      const notch = t > 0.55 ? ((t - 0.55) / 0.45) * (tailSpan * 0.38) : 0;
      return { z0: zMid - halfH, z1: zMid + halfH, notch };
    } else if (tailType === "square") {
      halfH = (pedTop - pedBot) * 0.46 + Math.pow(t, 0.65) * (tailSpan * 0.66);
      return { z0: zMid - halfH, z1: zMid + halfH, notch: 0 };
    } else {
      // rounded
      const arc = Math.sin(Math.pow(1 - t, 0.62) * Math.PI * 0.5);
      halfH = Math.max(1.5, ((pedTop - pedBot) * 0.48 + tailSpan * 0.52) * Math.max(0.35, arc));
      return { z0: zMid - halfH, z1: zMid + halfH, notch: 0 };
    }
  }, tailBase, tailTip, { rayStep: 0 });

  // 对分叉/弯月/燕尾镂空中间缺口（确保不是实心三角形）
  if (tailType === "lunate" || tailType === "deepFork" || tailType === "fork" || tailType === "swallowtail") {
    for (let x = xTailEnd; x <= xBodyStart; x++) {
      const t = clamp((xBodyStart - x) / Math.max(1, tailLen), 0, 1);
      const notchFrac = tailType === "lunate" ? (t > 0.25 ? (t - 0.25) / 0.75 * 0.84 : 0)
        : tailType === "swallowtail" ? (t > 0.22 ? (t - 0.22) / 0.78 * 0.80 : 0)
        : tailType === "deepFork" ? (t > 0.35 ? (t - 0.35) / 0.65 * 0.66 : 0)
        : (t > 0.58 ? (t - 0.58) / 0.42 * 0.38 : 0);
      if (notchFrac > 0.05) {
        const nh = notchFrac * tailSpan;
        for (let z = Math.ceil(zMid - nh); z <= Math.floor(zMid + nh); z++) {
          if (z >= 0 && z < L) cv.set(x, cy, z, ".");
        }
      }
    }
  }
  // 沃莱眼鲈标志：下尾叶尖端洁白斑
  if (spec.whiteLowerTailTip) {
    for (let x = xTailEnd; x <= xTailEnd + 4; x++) {
      for (let z = Math.max(1, Math.round(zMid - tailSpan)); z <= Math.round(zMid - tailSpan + 2.5); z++) {
        if (cv.get(x, cy, z) !== ".") cv.set(x, cy, z, "#f2f6f8");
      }
    }
  }
  // 黑海鲈标志：上尾叶延长丝
  if (spec.upperTailFilament) {
    const fz = Math.min(L - 2, Math.round(zMid + tailSpan * 0.68));
    for (let x = Math.max(1, xTailEnd - 2); x <= xTailEnd + 2; x++) {
      cv.set(x, cy, fz, tailTip);
    }
  }

  // 5) 背鳍（按生物学真实鳍形）
  const dType = spec.dorsal || "twoPart";
  const dBase = spec.dorsalBase || spec.finBase || shadeColor(backHex, 0.88);
  const dTip = spec.dorsalTip || spec.finTip || mixColor(dBase, "#dfe8ec", 0.25);
  const dMaxZ = L - 2;

  if (dType === "sail") {
    // 太平洋旗鱼 / 帆蜥鱼 / 北极茴鱼：超高风帆背鳍
    const u0 = spec.sailU0 != null ? spec.sailU0 : 0.14;
    const u1 = spec.sailU1 != null ? spec.sailU1 : 0.78;
    const x0 = Math.round(xBodyStart + bodyLen * u0);
    const x1 = Math.round(xBodyStart + bodyLen * u1);
    cv.drawMidlineFin(x0, x1, cy, (x) => {
      const f = (x - x0) / Math.max(1, x1 - x0);
      const arch = Math.pow(Math.sin(f * Math.PI), 0.52);
      const topZ = Math.min(dMaxZ, bodyZTop[x] + 1 + arch * (dMaxZ - bodyZTop[x] - 0.5));
      return { z0: Math.max(1, bodyZTop[x] - 1), z1: topZ };
    }, dBase, dTip, { rayStep: 3, thickBase: true });
    // 旗鱼/茴鱼风帆上的斑点
    if (spec.sailSpotColor) {
      const sCh = cv.palette.add(spec.sailSpotColor);
      for (let x = x0 + 2; x <= x1 - 2; x += 3) {
        for (let z = Math.round(bodyZTop[x] + 2); z <= dMaxZ - 1; z += 2) {
          if (cv.get(x, cy, z) !== "." && hash3(x, 0, z, 77) < 0.58) cv.set(x, cy, z, sCh);
        }
      }
    }
  } else if (dType === "rooster") {
    // 公鸡鱼：7 根标志性高耸梳状长背鳍丝（带清晰间隙！）
    const x0 = Math.round(xBodyStart + bodyLen * 0.28);
    const x1 = Math.round(xBodyStart + bodyLen * 0.74);
    for (let i = 0; i < 7; i++) {
      const frac = i / 6;
      const bx = Math.round(x0 + frac * (x1 - x0));
      const h = (dMaxZ - bodyZTop[bx]) * (0.68 + 0.32 * Math.sin((frac * 0.85 + 0.12) * Math.PI));
      const zStart = Math.round(bodyZTop[bx] - 1);
      const zEnd = Math.min(dMaxZ, Math.round(bodyZTop[bx] + h));
      for (let z = zStart; z <= zEnd; z++) {
        const t = (z - zStart) / Math.max(1, zEnd - zStart);
        const sweepX = Math.max(xBodyStart + 2, Math.round(bx - t * t * 4.2));
        cv.set(sweepX, cy, z, t < 0.55 ? "#1b242c" : "#647a88");
      }
    }
  } else if (dType === "marlin") {
    // 蓝枪鱼/黑枪鱼/条纹枪鱼：前部高耸尖镰刀状背鳍，向后急速收低延伸
    const x0 = Math.round(xBodyStart + bodyLen * 0.18);
    const x1 = Math.round(xBodyStart + bodyLen * 0.78);
    const peakMult = spec.marlinPeak || 0.95;
    cv.drawMidlineFin(x0, x1, cy, (x) => {
      const f = (x - x0) / Math.max(1, x1 - x0); // 1=前部尖峰
      let h = 1.6;
      if (f > 0.68) {
        const p = (f - 0.68) / 0.32;
        h = 2.0 + Math.sin(p * Math.PI) * (dMaxZ - bodyZTop[x]) * peakMult;
      } else {
        h = 1.4 + f * 1.4;
      }
      return { z0: bodyZTop[x] - 1, z1: Math.min(dMaxZ, bodyZTop[x] + h) };
    }, dBase, dTip, { rayStep: 3, thickBase: true });
  } else if (dType === "sharkSickle") {
    // 剑鱼：高大硬朗镰刀状第一背鳍（无长低帆）
    const x0 = Math.round(xBodyStart + bodyLen * 0.52);
    const x1 = Math.round(xBodyStart + bodyLen * 0.76);
    cv.drawMidlineFin(x0, x1, cy, (x) => {
      const f = (x - x0) / Math.max(1, x1 - x0);
      const arch = Math.pow(Math.sin(Math.pow(f, 0.72) * Math.PI), 0.75);
      return { z0: bodyZTop[x] - 1, z1: Math.min(dMaxZ, bodyZTop[x] + 1 + arch * (dMaxZ - bodyZTop[x])) };
    }, dBase, dTip, { rayStep: 4, thickBase: true });
  } else if (dType === "tunaSickle") {
    // 金枪鱼/刺鲅/鲭鱼/蛇鲭：第一背鳍 + 镰刀状第二背鳍（黄鳍极高！）+ 尾部小离鳍
    const x1a = Math.round(xBodyStart + bodyLen * 0.44);
    const x1b = Math.round(xBodyStart + bodyLen * 0.68);
    cv.drawMidlineFin(x1a, x1b, cy, (x) => {
      const f = (x - x1a) / Math.max(1, x1b - x1a);
      return { z0: bodyZTop[x] - 1, z1: Math.min(dMaxZ - 1, bodyZTop[x] + 1.5 + Math.sin(f * Math.PI) * 2.5) };
    }, dBase, dTip, { rayStep: 3 });

    const sickleH = spec.tallSickle ? (dMaxZ - bodyZTop[Math.round(xBodyStart + bodyLen * 0.34)]) : 3.2;
    const x2a = Math.round(xBodyStart + bodyLen * 0.25);
    const x2b = Math.round(xBodyStart + bodyLen * 0.39);
    cv.drawMidlineFin(x2a, x2b, cy, (x) => {
      const f = (x - x2a) / Math.max(1, x2b - x2a);
      const arch = Math.pow(Math.sin(Math.pow(f, 0.65) * Math.PI), 0.7);
      return { z0: bodyZTop[x] - 1, z1: Math.min(dMaxZ, bodyZTop[x] + 0.8 + arch * sickleH) };
    }, spec.sickleColor || dBase, spec.sickleTip || dTip, { rayStep: 0, thickBase: true });

    // 小离鳍 finlets
    const finletCh = cv.palette.add(spec.finletColor || "#f0c830");
    for (let u = 0.06; u <= 0.22; u += 0.04) {
      const fx = Math.round(xBodyStart + bodyLen * u);
      cv.set(fx, cy, Math.min(dMaxZ, Math.round(bodyZTop[fx] + 1)), finletCh);
      cv.set(fx, cy, Math.max(1, Math.round(bodyZBot[fx] - 1)), finletCh);
    }
  } else if (dType === "rearSet") {
    // 狗鱼/雀鳝/巨骨舌鱼/竹针鱼：背鳍极靠后，接近尾柄
    const x0 = Math.round(xBodyStart + bodyLen * 0.08);
    const x1 = Math.round(xBodyStart + bodyLen * 0.28);
    cv.drawMidlineFin(x0, x1, cy, (x) => {
      const f = (x - x0) / Math.max(1, x1 - x0);
      return { z0: bodyZTop[x] - 1, z1: Math.min(dMaxZ, bodyZTop[x] + 0.8 + Math.sin(f * Math.PI) * 2.8) };
    }, dBase, dTip, { rayStep: 3 });
  } else if (dType === "threePart") {
    // 鳕鱼/黑线鳕/狭鳕/绿青鳕/牙鳕：三枚分离背鳍
    const segs = [[0.14, 0.28, 2.2], [0.32, 0.50, 2.5], [0.54, 0.70, spec.tallFirstDorsal ? 3.8 : 2.8]];
    for (const [u0, u1, hh] of segs) {
      const x0 = Math.round(xBodyStart + bodyLen * u0);
      const x1 = Math.round(xBodyStart + bodyLen * u1);
      cv.drawMidlineFin(x0, x1, cy, (x) => {
        const f = (x - x0) / Math.max(1, x1 - x0);
        return { z0: bodyZTop[x] - 1, z1: Math.min(dMaxZ, bodyZTop[x] + 0.5 + Math.sin(f * Math.PI) * hh) };
      }, dBase, dTip, { rayStep: 3 });
    }
  } else if (dType === "tripletail") {
    // 三尾鱼：后部极宽圆大背鳍
    const x0 = Math.round(xBodyStart + bodyLen * 0.04);
    const x1 = Math.round(xBodyStart + bodyLen * 0.66);
    cv.drawMidlineFin(x0, x1, cy, (x) => {
      const f = (x - x0) / Math.max(1, x1 - x0);
      const rearBoost = f < 0.42 ? 3.8 * Math.sin((f / 0.42) * Math.PI) : 1.8 * Math.sin(((f - 0.42) / 0.58) * Math.PI);
      return { z0: bodyZTop[x] - 1, z1: Math.min(dMaxZ, bodyZTop[x] + 0.8 + rearBoost) };
    }, dBase, dTip, { rayStep: 3 });
  } else if (dType === "continuous") {
    // 雷龙/石斑/镜鲤/丁鱥/大西洋红鲷等长背鳍
    const u0 = spec.dorsalU0 != null ? spec.dorsalU0 : 0.14;
    const u1 = spec.dorsalU1 != null ? spec.dorsalU1 : 0.72;
    const x0 = Math.round(xBodyStart + bodyLen * u0);
    const x1 = Math.round(xBodyStart + bodyLen * u1);
    const dh = spec.dorsalHeight || 3.2;
    cv.drawMidlineFin(x0, x1, cy, (x) => {
      const f = (x - x0) / Math.max(1, x1 - x0);
      return { z0: bodyZTop[x] - 1, z1: Math.min(dMaxZ, bodyZTop[x] + 0.6 + Math.pow(Math.sin(f * Math.PI), 0.58) * dh) };
    }, dBase, dTip, { rayStep: 3 });
  } else if (dType === "singleShort") {
    // 鲑鳟/大海鲢/北梭鱼/红尾鲶/水虎/黄金河虎/白鲑：单一中部背鳍（可选脂鳍/海鲢丝）
    const x0 = Math.round(xBodyStart + bodyLen * (spec.dorsalU0 != null ? spec.dorsalU0 : 0.36));
    const x1 = Math.round(xBodyStart + bodyLen * (spec.dorsalU1 != null ? spec.dorsalU1 : 0.58));
    const dh = spec.dorsalHeight || 3.6;
    cv.drawMidlineFin(x0, x1, cy, (x) => {
      const f = (x - x0) / Math.max(1, x1 - x0);
      return { z0: bodyZTop[x] - 1, z1: Math.min(dMaxZ, bodyZTop[x] + 0.6 + Math.sin(Math.pow(f, 0.8) * Math.PI) * dh) };
    }, dBase, dTip, { rayStep: 3 });
    // 大海鲢标志：背鳍末根长飘丝
    if (spec.tarponFilament) {
      for (let i = 0; i < 9; i++) {
        const fx = x0 - i;
        const fz = Math.min(dMaxZ, Math.round(bodyZTop[x0] + 2.5 - i * 0.22));
        if (fx > xBodyStart) cv.set(fx, cy, fz, dTip);
      }
    }
    // 脂鳍（鲑鳟/黄金河虎/非洲巨虎鱼/白鲑/鲶）
    if (spec.adipose) {
      const ax = Math.round(xBodyStart + bodyLen * 0.16);
      cv.set(ax, cy, Math.min(dMaxZ, Math.round(bodyZTop[ax] + 1)), dBase);
      cv.set(ax + 1, cy, Math.min(dMaxZ, Math.round(bodyZTop[ax + 1] + 1)), dBase);
      cv.set(ax, cy, Math.min(dMaxZ, Math.round(bodyZTop[ax] + 2)), dTip);
    }
  } else {
    // twoPart：两段式背鳍（黑鲈/孔雀鲈/河鲈/黄鲈/条纹鲈/沃莱眼鲈/尖吻鲈/锯盖鱼/海鲈/鲹）
    const x2a = Math.round(xBodyStart + bodyLen * 0.20);
    const x2b = Math.round(xBodyStart + bodyLen * 0.42);
    const x1a = Math.round(xBodyStart + bodyLen * 0.45);
    const x1b = Math.round(xBodyStart + bodyLen * 0.70);
    const dh1 = spec.dorsalHeight || 3.4;
    const dh2 = spec.dorsal2Height || (dh1 * 0.92);
    cv.drawMidlineFin(x2a, x2b, cy, (x) => {
      const f = (x - x2a) / Math.max(1, x2b - x2a);
      return { z0: bodyZTop[x] - 1, z1: Math.min(dMaxZ, bodyZTop[x] + 0.6 + Math.sin(f * Math.PI) * dh2) };
    }, dBase, dTip, { rayStep: 3 });
    cv.drawMidlineFin(x1a, x1b, cy, (x) => {
      const f = (x - x1a) / Math.max(1, x1b - x1a);
      return { z0: bodyZTop[x] - 1, z1: Math.min(dMaxZ, bodyZTop[x] + 0.8 + Math.sin(f * Math.PI) * dh1) };
    }, dBase, dTip, { rayStep: 2 });
    // 欧洲河鲈/沃莱眼鲈：第一背鳍后缘黑斑
    if (spec.dorsalSpot) {
      const sx = x1a + 2;
      const sz = Math.min(dMaxZ, Math.round(bodyZTop[sx] + 2));
      cv.set(sx, cy, sz, "#14181c");
      cv.set(sx + 1, cy, sz, "#14181c");
      cv.set(sx, cy, sz - 1, "#14181c");
    }
  }

  // 6) 臀鳍 + 腹鳍
  const aBase = spec.analBase || spec.ventralFinColor || dBase;
  const aTip = spec.analTip || spec.ventralFinTip || dTip;
  const ax0 = Math.round(xBodyStart + bodyLen * (spec.analU0 != null ? spec.analU0 : (dType === "rearSet" ? 0.08 : 0.14)));
  const ax1 = Math.round(xBodyStart + bodyLen * (spec.analU1 != null ? spec.analU1 : (spec.longAnal ? 0.56 : 0.34)));
  const ah = spec.tallSickle ? Math.min(zMid - 2, 5.2) : (spec.analHeight || 2.8);
  cv.drawMidlineFin(ax0, ax1, cy, (x) => {
    const f = (x - ax0) / Math.max(1, ax1 - ax0);
    const zBot = Math.max(1, bodyZBot[x] - 0.6 - Math.sin(Math.pow(f, 0.75) * Math.PI) * ah);
    return { z0: zBot, z1: bodyZBot[x] + 1 };
  }, aBase, aTip, { fromTop: true, rayStep: 3 });

  // 腹鳍
  const pelX = Math.round(xBodyStart + bodyLen * (spec.pelvicU != null ? spec.pelvicU : 0.56));
  const pelZ = Math.max(1, Math.round(bodyZBot[pelX] - 1));
  const pelCh = cv.palette.add(aBase);
  const pelTipCh = cv.palette.add(spec.whiteFinEdge ? "#f4f7f9" : aTip);
  for (let i = 0; i < 4; i++) {
    cv.set(pelX - i, cy - 1, Math.max(1, pelZ - (i > 1 ? 1 : 0)), i === 0 ? pelTipCh : pelCh);
    cv.set(pelX - i, cy + 1, Math.max(1, pelZ - (i > 1 ? 1 : 0)), i === 0 ? pelTipCh : pelCh);
  }

  // 7) 胸鳍（对称向两侧展开，支持长鳍金枪鱼超长剑状胸鳍、黑枪鱼刚性宽胸鳍、月鱼/吸血鬼鱼大翼胸鳍）
  const pecX = Math.round(xBodyStart + bodyLen * (spec.pecU != null ? spec.pecU : 0.70));
  const pecZ = Math.round(zMid - bodySpanZ * 0.14);
  const pecLen = spec.pecStyle === "albacore" ? Math.round(bodyLen * 0.44)
    : spec.pecStyle === "marlin" ? Math.round(bodyLen * 0.24)
    : spec.pecStyle === "wing" ? Math.round(bodyLen * 0.22)
    : Math.round(bodyLen * 0.14);
  const pecOut = spec.pecStyle === "marlin" ? Math.min(cy - 2, yMaxHalf + 3) : Math.min(cy - 2, Math.round(bodyYHalf[pecX] + 2));
  const pecBaseCh = cv.palette.add(spec.pecColor || aBase);
  const pecTipCh = cv.palette.add(spec.pecTip || aTip);
  for (let i = 0; i < pecLen; i++) {
    const t = i / Math.max(1, pecLen - 1);
    const px = Math.max(xBodyStart + 2, pecX - i);
    const pz = Math.max(1, Math.round(pecZ - t * 1.4));
    const pyOff = Math.round(bodyYHalf[pecX] * 0.7 + Math.sin(t * Math.PI * 0.85) * (pecOut - bodyYHalf[pecX] * 0.5));
    const c = t > 0.65 ? pecTipCh : pecBaseCh;
    cv.set(px, clamp(cy - pyOff, 1, H - 2), pz, c);
    cv.set(px, clamp(cy + pyOff, 1, H - 2), pz, c);
    if (t < 0.55) {
      cv.set(px, clamp(cy - pyOff + 1, 1, H - 2), pz, pecBaseCh);
      cv.set(px, clamp(cy + pyOff - 1, 1, H - 2), pz, pecBaseCh);
    }
  }

  // 8) 鲶鱼/鲤鱼/鳕鱼胡须
  if (spec.barbels) {
    const bLen = spec.barbels.len || 7;
    const bCh = cv.palette.add(spec.barbels.color || "#d8dce0");
    const bx0 = xSnoutEnd - 1;
    const bz0 = Math.round(zMid - 1);
    if (spec.barbels.style === "chin") {
      // 鳕鱼/黑鼓鱼短下颌须
      cv.set(bx0, cy, Math.max(1, bz0 - 1), bCh);
      cv.set(bx0 - 1, cy, Math.max(1, bz0 - 2), bCh);
    } else {
      // 鲶鱼长双须（严格留边内）
      for (let i = 0; i < bLen; i++) {
        const t = i / Math.max(1, bLen - 1);
        const px = Math.max(2, Math.round(bx0 - i * 0.7));
        const pyOff = Math.min(cy - 2, Math.round(2 + t * (cy - 4)));
        const pz = Math.max(1, Math.round(bz0 - t * 1.6));
        cv.set(px, cy - pyOff, pz, bCh);
        cv.set(px, cy + pyOff, pz, bCh);
      }
    }
  }

  // 9) 克制统一的像素眼睛（贴合头侧表面）
  const eyeX = Math.round(xBodyStart + bodyLen * (spec.eyeU != null ? spec.eyeU : 0.86));
  const eyeZ = Math.round(zMid + bodySpanZ * (spec.eyeZBias != null ? spec.eyeZBias : 0.16));
  cv.drawEye(eyeX, eyeZ, {
    pupilHex: "#14191e",
    irisHex: spec.eyeIris || "#d8c47a",
    glintHex: "#f4f8fb",
    size: spec.bigEye ? 2 : 1,
  });

  return cv.toStack(meta);
}

// 专用于比目鱼 / 庸鲽 / 欧洲鲽（宽扁菱形底栖俯视贴底体态，layerStep ~0.45，双眼同侧）
function buildFlatfish(meta, spec) {
  const W = spec.width || 82;
  const H = spec.height || 46;
  const L = 16;
  const cv = new VoxelCanvas(W, H, L, { layerStep: spec.layerStep || 0.45 });
  const cy = Math.floor(H / 2);

  const xTailEnd = 3;
  const tailLen = 12;
  const xBodyStart = xTailEnd + tailLen;
  const xSnoutEnd = W - 4;
  const bodyLen = xSnoutEnd - xBodyStart;
  const maxYHalf = Math.floor(H * 0.42);

  const baseHex = spec.back || "#6e654a";
  const midHex = spec.mid || "#8b7f5e";
  const bellyHex = spec.belly || "#e8e4d8";
  const finHex = spec.finColor || shadeColor(baseHex, 0.82);

  // 扁平菱卵形躯干 + 边缘裙状背/臀鳍
  for (let x = xBodyStart; x <= xSnoutEnd; x++) {
    const u = (x - xBodyStart) / bodyLen;
    const widthCurve = Math.pow(Math.sin(Math.pow(u, spec.diamondPow || 0.82) * Math.PI), 0.72);
    const yHalf = Math.max(3, Math.round(widthCurve * maxYHalf));
    const coreZ = Math.max(2, Math.round(Math.sin(u * Math.PI) * 11));
    for (let y = cy - yHalf; y <= cy + yHalf; y++) {
      const ny = Math.abs(y - cy) / Math.max(1, yHalf);
      const isFinEdge = ny > 0.78;
      const zTop = isFinEdge ? 3 : clamp(Math.round(2 + coreZ * Math.sqrt(Math.max(0.05, 1 - ny * ny))), 2, L - 2);
      for (let z = 1; z <= zTop; z++) {
        let hex;
        if (z === 1) hex = bellyHex;
        else if (isFinEdge) hex = (x % 3 === 0) ? shadeColor(finHex, 0.85) : finHex;
        else {
          const n = hash3(x, y, 0, spec.seed || 31);
          hex = n < 0.35 ? baseHex : n < 0.72 ? midHex : shadeColor(baseHex, 0.78);
        }
        cv.set(x, y, z, hex);
      }
    }
  }

  // 尾鳍（庸鲽略凹叉尾，欧洲鲽圆扇尾）
  for (let x = xTailEnd; x <= xBodyStart + 1; x++) {
    const t = clamp((xBodyStart - x) / tailLen, 0, 1);
    const yH = Math.round(3 + t * (spec.indentedTail ? 9 : 7));
    for (let y = cy - yH; y <= cy + yH; y++) {
      if (spec.indentedTail && t > 0.65 && Math.abs(y - cy) < (t - 0.65) * 14) continue;
      if (!spec.indentedTail && t > 0.72 && Math.abs(y - cy) > yH * (1 - (t - 0.72) * 1.4)) continue;
      cv.set(x, y, 2, (y % 2 === 0) ? finHex : shadeColor(finHex, 0.88));
      cv.set(x, y, 3, baseHex);
    }
  }

  // 斑纹（欧洲鲽鲜橙圆斑 / 比目鱼伪装石斑）
  if (spec.orangeSpots) {
    const spotCh = cv.palette.add(spec.orangeSpots);
    for (let x = xBodyStart + 8; x <= xSnoutEnd - 10; x += 5) {
      for (let y = cy - maxYHalf + 6; y <= cy + maxYHalf - 6; y += 5) {
        if (hash3(x, y, 1, spec.seed || 55) < 0.42) {
          for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
              if (Math.abs(dx) + Math.abs(dy) <= 1) {
                for (let z = L - 2; z >= 2; z--) {
                  if (cv.get(x + dx, y + dy, z) !== ".") {
                    cv.set(x + dx, y + dy, z, spotCh);
                    break;
                  }
                }
              }
            }
          }
        }
      }
    }
  } else if (spec.mottleColor) {
    const mCh = cv.palette.add(spec.mottleColor);
    for (let x = xBodyStart + 6; x <= xSnoutEnd - 8; x += 3) {
      for (let y = cy - maxYHalf + 4; y <= cy + maxYHalf - 4; y += 3) {
        if (hash3(x, y, 2, spec.seed || 77) < 0.30) {
          for (let z = L - 2; z >= 2; z--) {
            if (cv.get(x, y, z) !== ".") { cv.set(x, y, z, mCh); break; }
          }
        }
      }
    }
  }

  // 双眼同侧（偏向右上方背侧，清晰金色眼环+黑瞳）
  const ex = xSnoutEnd - 9;
  for (const ey of [cy - 3, cy + 2]) {
    let topZ = 3;
    for (let z = L - 2; z >= 2; z--) { if (cv.get(ex, ey, z) !== ".") { topZ = z; break; } }
    cv.set(ex, ey, Math.min(L - 1, topZ + 1), "#14181c");
    cv.set(ex + 1, ey, Math.min(L - 1, topZ + 1), "#f0d470");
    cv.set(ex - 1, ey, topZ, "#e8cc68");
  }

  return cv.toStack(meta);
}

// 专用于豹纹鳐（优雅宽翼菱形体盘 + 清晰豹纹环斑 + 细长鞭尾）
function buildLeopardRay(meta) {
  const W = 84, H = 56, L = 16;
  const cv = new VoxelCanvas(W, H, L, { layerStep: 0.44 });
  const cy = Math.floor(H / 2);

  const xDiscStart = 32;
  const xSnout = W - 4;
  const discLen = xSnout - xDiscStart;
  const wingHalf = 23; // 严格留边 cy +/- 23 -> [5, 51] in [0, 55]

  const sandBase = "#c8a66a";
  const sandWarm = "#b58d4e";
  const ringDark = "#3b2a1c";
  const bellyHex = "#efeae0";

  // 菱形宽翼胸鳍体盘
  for (let x = xDiscStart; x <= xSnout; x++) {
    const u = (x - xDiscStart) / discLen;
    // 前略尖、中宽圆、后收拢的鳐鱼体盘
    const wCurve = u < 0.52 ? Math.pow(u / 0.52, 0.72) : Math.pow((1 - u) / 0.48, 0.80);
    const yH = Math.max(2, Math.round(wCurve * wingHalf));
    for (let y = cy - yH; y <= cy + yH; y++) {
      const ny = Math.abs(y - cy) / Math.max(1, yH);
      const thick = clamp(Math.round(1.5 + (1 - ny * ny) * Math.sin(u * Math.PI) * 9.5), 1, L - 3);
      for (let z = 1; z <= thick; z++) {
        let hex = z === 1 ? bellyHex : (ny > 0.82 ? sandWarm : sandBase);
        // 顶部表面绘制清晰豹纹环斑（深棕环心）
        if (z === thick && ny < 0.86 && u > 0.08 && u < 0.90) {
          const gx = (x % 6) - 3, gy = (y % 6) - 3;
          const d = Math.hypot(gx, gy);
          if (d >= 1.1 && d <= 2.3 && hash3(Math.floor(x / 6), Math.floor(y / 6), 0, 88) < 0.78) {
            hex = ringDark;
          }
        }
        cv.set(x, y, z, hex);
      }
    }
  }

  // 细长鞭尾（带浅暗环带）
  for (let x = 3; x <= xDiscStart + 4; x++) {
    const t = (x - 3) / (xDiscStart + 1);
    const halfW = t > 0.75 ? 1 : 0;
    const zTop = t > 0.65 ? 4 : 3;
    for (let z = 2; z <= zTop; z++) {
      for (let dy = -halfW; dy <= halfW; dy++) {
        cv.set(x, cy + dy, z, (x % 4 < 2) ? ringDark : sandWarm);
      }
    }
  }

  // 隆起双眼（头部左右对称）
  const ex = xSnout - 12;
  for (const ey of [cy - 4, cy + 4]) {
    let topZ = 5;
    for (let z = L - 2; z >= 2; z--) { if (cv.get(ex, ey, z) !== ".") { topZ = z; break; } }
    cv.set(ex, ey, Math.min(L - 1, topZ + 1), "#181c20");
    cv.set(ex + 1, ey, Math.min(L - 1, topZ + 1), "#ebd484");
  }

  return cv.toStack(meta);
}

module.exports = {
  buildGameFish,
  buildFlatfish,
  buildLeopardRay,
};
