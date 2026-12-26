// 鱼册 · 批次 2 专用统一像素堆叠造型引擎 (batch-2-builders.js)
// 基于 art-kit.js 的 VoxelCanvas，确保：
//   - 15–30 层、0 空洞、YuceStack.validate 0 报错
//   - 所有长鳍/长吻/胸鳍翼/须/钓竿均留足画布安全边距，0 边缘裁切
//   - 柔和背腹三段渐变、克制像素眼、真实鳍条与斑纹
"use strict";

const {
  clamp,
  mixColor,
  shadeColor,
  dorsalVentralColor,
  VoxelCanvas,
  hash3,
} = require("./art-kit");

function makeGradient(canvas, back, mid, belly, steps = 9) {
  const arr = [];
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    arr.push(canvas.palette.add(dorsalVentralColor(back, mid, belly, t)));
  }
  return arr;
}

function pickGrad(grad, t) {
  const idx = clamp(Math.round(clamp(t, 0, 1) * (grad.length - 1)), 0, grad.length - 1);
  return grad[idx];
}

// ---------- 1. 通用硬骨海鱼/河口鱼精雕器 ----------
function buildTeleost(meta, spec) {
  const W = spec.width || 68;
  const H = spec.height || 22;
  const L = clamp(spec.layers || 22, 15, 30);
  const c = new VoxelCanvas(W, H, L, { layerStep: spec.layerStep || 1.0 });
  const cy = Math.floor((H - 1) / 2);

  const grad = makeGradient(c, spec.back, spec.mid, spec.belly, 9);
  const darkBack = c.palette.add(shadeColor(spec.back, 0.78));
  const finBase = spec.finBase || mixColor(spec.mid, spec.back, 0.35);
  const finTip = spec.finTip || mixColor(spec.mid, "#e6eef2", 0.35);
  const tailBase = spec.tailBase || finBase;
  const tailTip = spec.tailTip || finTip;
  const pecBase = spec.pecBase || mixColor(spec.mid, spec.belly, 0.45);
  const pecTip = spec.pecTip || mixColor(pecBase, "#eef5f8", 0.4);
  const analBase = spec.analBase || finBase;
  const analTip = spec.analTip || finTip;

  // 安全边距：左(尾)留 3px，右(吻)留 3px，上下留 2-4px
  const tailLen = spec.tailLen != null ? spec.tailLen : Math.round(W * 0.21);
  const xTailStart = 3;
  const xPed = xTailStart + tailLen;
  const xSnout = W - 4 - (spec.beakLen || 0);
  const bodyLen = Math.max(20, xSnout - xPed);

  // 垂直体廓范围（留出背鳍与腹/臀鳍空间）
  const dorsalRoom = spec.dorsalRoom != null ? spec.dorsalRoom : 4;
  const ventralRoom = spec.ventralRoom != null ? spec.ventralRoom : 3;
  const zBodyMin = ventralRoom;
  const zBodyMax = L - 1 - dorsalRoom;
  const zCenter = (zBodyMin + zBodyMax) * 0.5 + (spec.zCenterShift || 0);
  const maxHalfZ = Math.max(3, (zBodyMax - zBodyMin) * 0.5);
  const maxHalfY = spec.maxHalfY != null ? spec.maxHalfY : Math.max(2.2, (H - 6) * 0.38);

  const profile = spec.profile || "fusiform";
  const pedH = spec.peduncleH != null ? spec.peduncleH : 0.26;

  // 返回在 u ∈ [0, 1]（0=尾柄基部, 1=吻尖）处的背缘/腹缘高度（相对 zCenter）和半厚
  function bodySpan(u) {
    let top = 0, bot = 0, wid = 0;
    if (profile === "diamond") {
      // 鲳鱼/卵形鲳鲹/丝鲹/银鼓鱼：高菱形侧扁体
      const hump = Math.sin(Math.pow(u, 0.88) * Math.PI);
      top = Math.max(pedH, Math.pow(hump, 0.72) * 1.05);
      bot = Math.max(pedH, Math.pow(hump, 0.78) * 1.0);
      wid = Math.pow(Math.sin(u * Math.PI), 0.7) * 0.85;
    } else if (profile === "hatchet") {
      // 眼镜鱼：极大弧形刀斧状腹部
      const hump = Math.sin(Math.pow(u, 0.85) * Math.PI);
      top = Math.max(pedH, Math.pow(hump, 0.8) * 0.72);
      bot = Math.max(pedH, Math.pow(Math.sin(Math.pow(u, 0.75) * Math.PI), 0.65) * 1.25);
      wid = Math.pow(Math.sin(u * Math.PI), 0.75) * 0.7;
    } else if (profile === "bream") {
      // 真鲷/黑鲷/笛鲷/石鲷：高背陡额侧扁体
      const arch = Math.sin(Math.pow(u, 0.78) * Math.PI);
      top = Math.max(pedH, Math.pow(arch, 0.72) * 1.06);
      bot = Math.max(pedH, Math.pow(Math.sin(Math.pow(u, 0.92) * Math.PI), 0.82) * 0.84);
      wid = Math.pow(Math.sin(u * Math.PI), 0.7) * 0.95;
    } else if (profile === "grouper") {
      // 石斑/鲉科：粗壮厚实大头体
      const arch = Math.sin(Math.pow(u, 0.82) * Math.PI);
      top = Math.max(pedH + 0.08, Math.pow(arch, 0.7) * 0.96);
      bot = Math.max(pedH + 0.06, Math.pow(Math.sin(Math.pow(u, 0.88) * Math.PI), 0.72) * 0.9);
      wid = Math.pow(Math.sin(Math.pow(u, 0.85) * Math.PI), 0.65) * 1.1;
    } else if (profile === "torpedo") {
      // 马鲛/鲣鱼/鰤鱼/海狼/秋刀：高速流线纺锤体，细尾柄
      const taper = Math.sin(Math.pow(u, 0.85) * Math.PI);
      top = Math.max(pedH * 0.72, Math.pow(taper, 0.82) * 0.88);
      bot = Math.max(pedH * 0.72, Math.pow(taper, 0.82) * 0.86);
      wid = Math.pow(Math.sin(u * Math.PI), 0.72) * 1.05;
    } else if (profile === "mahi") {
      // 鲯鳅：极陡钝圆公牛额头 + 细长收尾
      const headBulge = u > 0.76 ? Math.pow(Math.sin(((u - 0.76) / 0.24) * Math.PI * 0.5), 0.45) : 0;
      const base = Math.sin(Math.pow(u, 0.65) * Math.PI);
      top = Math.max(pedH * 0.7, Math.pow(base, 0.75) * 0.95 + (u > 0.76 ? (1 - (u - 0.76) / 0.24) * 0.18 : 0));
      if (u > 0.86) top = Math.max(0.25, Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.86) / 0.14, 2))) * 0.92);
      bot = Math.max(pedH * 0.7, Math.pow(base, 0.85) * 0.72);
      wid = Math.pow(Math.sin(Math.pow(u, 0.78) * Math.PI), 0.75) * 0.82;
    } else if (profile === "filefish") {
      // 马面鲀/拟鳞鲀：长菱形马面尖吻体
      const s = Math.sin(Math.pow(u, 0.9) * Math.PI);
      top = Math.max(pedH + 0.05, Math.pow(s, 0.78) * 1.0);
      bot = Math.max(pedH + 0.05, Math.pow(Math.sin(Math.pow(u, 0.84) * Math.PI), 0.76) * 1.02);
      wid = Math.pow(Math.sin(u * Math.PI), 0.78) * 0.72;
    } else if (profile === "blade") {
      // 凤鲚/刀鲚/鳓鱼：极扁薄刀片形，腹缘锋利
      const s = Math.sin(Math.pow(u, 0.72) * Math.PI);
      top = Math.max(0.18, Math.pow(s, 0.82) * 0.82);
      bot = Math.max(0.18, Math.pow(Math.sin(Math.pow(u, 0.68) * Math.PI), 0.72) * 0.95);
      wid = Math.pow(Math.sin(u * Math.PI), 0.8) * 0.65;
    } else if (profile === "croaker") {
      // 大黄鱼/小黄鱼/梅童/姑鱼：前厚后细长尾柄
      const s = Math.sin(Math.pow(u, 0.68) * Math.PI);
      top = Math.max(pedH * 0.78, Math.pow(s, 0.78) * 0.94);
      bot = Math.max(pedH * 0.75, Math.pow(Math.sin(Math.pow(u, 0.72) * Math.PI), 0.8) * 0.88);
      wid = Math.pow(Math.sin(Math.pow(u, 0.72) * Math.PI), 0.72) * 1.0;
    } else if (profile === "slender") {
      // 秋刀鱼/颚针鱼/多鳞鱚/狗母鱼/鲬鱼/斑尾复虾虎鱼：细长圆柱或扁长体
      const s = Math.sin(Math.pow(u, 0.85) * Math.PI);
      top = Math.max(pedH * 0.8, Math.pow(s, 0.65) * 0.82);
      bot = Math.max(pedH * 0.8, Math.pow(s, 0.65) * 0.78);
      wid = Math.pow(Math.sin(u * Math.PI), 0.62) * (spec.flatBody ? 1.15 : 0.95);
    } else if (profile === "barramundi") {
      // 金目鲈：前额微凹+高背
      const s = Math.sin(Math.pow(u, 0.76) * Math.PI);
      const dip = u > 0.72 && u < 0.92 ? -0.14 * Math.sin(((u - 0.72) / 0.2) * Math.PI) : 0;
      top = Math.max(pedH, Math.pow(s, 0.75) * 1.02 + dip);
      bot = Math.max(pedH, Math.pow(Math.sin(Math.pow(u, 0.88) * Math.PI), 0.8) * 0.84);
      wid = Math.pow(Math.sin(u * Math.PI), 0.7) * 0.96;
    } else {
      // fusiform: 鲈鱼/鲻鱼/梭鱼/沙丁鱼/鳀鱼/金线鱼等经典流线体
      const s = Math.sin(Math.pow(u, 0.82) * Math.PI);
      top = Math.max(pedH, Math.pow(s, 0.78) * 0.92);
      bot = Math.max(pedH, Math.pow(Math.sin(Math.pow(u, 0.86) * Math.PI), 0.8) * 0.86);
      wid = Math.pow(Math.sin(u * Math.PI), 0.72) * 0.96;
    }
    return {
      zTop: zCenter + top * maxHalfZ,
      zBot: zCenter - bot * maxHalfZ,
      halfY: Math.max(1.0, wid * maxHalfY),
    };
  }

  // 1) 实体躯干
  const bodyTopAt = new Float32Array(W);
  const bodyBotAt = new Float32Array(W);
  for (let x = xPed; x <= xSnout; x++) {
    const u = clamp((x - xPed) / bodyLen, 0, 1);
    const { zTop, zBot, halfY } = bodySpan(u);
    bodyTopAt[x] = zTop;
    bodyBotAt[x] = zBot;
    const z0 = Math.max(1, Math.floor(zBot));
    const z1 = Math.min(L - 2, Math.ceil(zTop));
    const midZ = (zTop + zBot) * 0.5;
    const radZ = Math.max(1.2, (zTop - zBot) * 0.5);
    for (let z = z0; z <= z1; z++) {
      const nz = (z - midZ) / radZ;
      if (Math.abs(nz) > 1.02) continue;
      const ySpan = halfY * Math.sqrt(Math.max(0.04, 1 - nz * nz * 0.92));
      const y0 = Math.max(1, Math.round(cy - ySpan));
      const y1 = Math.min(H - 2, Math.round(cy + ySpan));
      const zNorm = clamp((z - zBot) / Math.max(1, zTop - zBot), 0, 1);
      const ch = pickGrad(grad, zNorm);
      for (let y = y0; y <= y1; y++) {
        c.set(x, y, z, ch);
      }
    }
  }

  // 1b) 颚针鱼/秋刀鱼长喙或突出下颌
  if (spec.beakLen) {
    const beakCh = c.palette.add(shadeColor(spec.back, 0.88));
    const jawCh = c.palette.add(mixColor(spec.mid, spec.belly, 0.4));
    const zMid = Math.round(zCenter);
    for (let i = 1; i <= spec.beakLen; i++) {
      const x = xSnout + i;
      if (x >= W - 2) break;
      c.set(x, cy, zMid, beakCh);
      if (i < spec.beakLen - 1) {
        c.set(x, cy, zMid - 1, jawCh);
      }
    }
  }

  // 1c) 鹦嘴鱼喙口 / 红唇 / 拟鳞鲀黄口环
  if (spec.lipColor) {
    const lipCh = c.palette.add(spec.lipColor);
    const zM = Math.round(zCenter - 0.5);
    c.set(xSnout, cy, zM, lipCh);
    c.set(xSnout, cy - 1, zM, lipCh);
    c.set(xSnout, cy + 1, zM, lipCh);
    c.set(xSnout - 1, cy - 1, zM, lipCh);
    c.set(xSnout - 1, cy + 1, zM, lipCh);
  }

  // 2) 鱼鳞柔和抖动纹理
  if (spec.scaleDither !== false) {
    const ditherHex = spec.ditherHex || mixColor(spec.mid, spec.belly, 0.35);
    c.applyScaleDither(
      [xPed + 2, xSnout - 6],
      [Math.round(zBodyMin + 1), Math.round(zBodyMax - 1)],
      ditherHex,
      spec.ditherDensity || 0.22,
      spec.seed || 42
    );
  }

  // 3) 真实斑纹系统（条纹/横带/斑点/眼斑/鳃斑）
  const patterns = spec.patterns || [];
  for (const p of patterns) {
    if (p.type === "bars") {
      const xs = [];
      const count = p.count || 5;
      const u0 = p.u0 != null ? p.u0 : 0.16;
      const u1 = p.u1 != null ? p.u1 : 0.82;
      for (let i = 0; i < count; i++) {
        const u = count > 1 ? u0 + (u1 - u0) * (i / (count - 1)) : (u0 + u1) * 0.5;
        xs.push(Math.round(xPed + u * bodyLen));
      }
      const z0 = Math.round(zCenter + (p.z0Frac != null ? p.z0Frac : -0.3) * maxHalfZ);
      const z1 = Math.round(zCenter + (p.z1Frac != null ? p.z1Frac : 1.0) * maxHalfZ);
      c.applyBars(xs, p.halfW || 1.2, [z0, z1], p.color, { slant: p.slant || 0 });
    } else if (p.type === "wavyBars") {
      // 鲐鱼/康氏马鲛波状背纹
      const ch = c.palette.add(p.color);
      const x0 = Math.round(xPed + (p.u0 || 0.12) * bodyLen);
      const x1 = Math.round(xPed + (p.u1 || 0.86) * bodyLen);
      const freq = p.freq || 0.85;
      for (let x = x0; x <= x1; x++) {
        const zTop = Math.round(bodyTopAt[x]);
        const zMin = Math.round(zCenter + (p.zMinFrac || 0.05) * maxHalfZ);
        for (let z = zMin; z <= zTop; z++) {
          const wave = Math.sin(x * freq + Math.sin(z * 0.7) * 1.4);
          if (wave > (p.thresh || 0.32)) {
            for (let y = 0; y < H; y++) {
              if (c.grid[z][y][x] === ".") continue;
              const isSurf = y === 0 || y === H - 1 || c.grid[z][y - 1][x] === "." || c.grid[z][y + 1][x] === ".";
              if (isSurf) c.grid[z][y][x] = ch;
            }
          }
        }
      }
    } else if (p.type === "stripe") {
      // 纵带（金线鱼金纹、鰤鱼黄带、军曹鱼侧带、鲣鱼腹纹、三线矶鲈三纵带）
      const ch = c.palette.add(p.color);
      const x0 = Math.round(xPed + (p.u0 || 0.06) * bodyLen);
      const x1 = Math.round(xPed + (p.u1 || 0.88) * bodyLen);
      const zMid = Math.round(zCenter + (p.zFrac || 0) * maxHalfZ);
      const halfH = p.halfH != null ? p.halfH : 0;
      for (let x = x0; x <= x1; x++) {
        for (let z = Math.max(0, zMid - halfH); z <= Math.min(L - 1, zMid + halfH); z++) {
          for (let y = 0; y < H; y++) {
            if (c.grid[z][y][x] === ".") continue;
            const isSurf = y === 0 || y === H - 1 || c.grid[z][y - 1][x] === "." || c.grid[z][y + 1][x] === ".";
            if (isSurf) c.grid[z][y][x] = ch;
          }
        }
      }
    } else if (p.type === "spots") {
      const x0 = Math.round(xPed + (p.u0 || 0.1) * bodyLen);
      const x1 = Math.round(xPed + (p.u1 || 0.88) * bodyLen);
      const z0 = Math.round(zCenter + (p.z0Frac != null ? p.z0Frac : -0.4) * maxHalfZ);
      const z1 = Math.round(zCenter + (p.z1Frac != null ? p.z1Frac : 0.95) * maxHalfZ);
      c.applySpots([x0, x1], [z0, z1], p.color, p.density || 0.14, p.seed || 77);
    } else if (p.type === "blotches") {
      // 大块斑纹（老虎斑鞍斑、龙胆石斑金斑、玳瑁蜂窝斑、拟鳞鲀大白圆斑）
      const ch = c.palette.add(p.color);
      const ringCh = p.ringColor ? c.palette.add(p.ringColor) : null;
      const count = p.count || 10;
      const rad = p.radius || 2.0;
      const u0 = p.u0 != null ? p.u0 : 0.12;
      const u1 = p.u1 != null ? p.u1 : 0.85;
      const z0f = p.z0Frac != null ? p.z0Frac : -0.6;
      const z1f = p.z1Frac != null ? p.z1Frac : 0.8;
      for (let i = 0; i < count; i++) {
        const rx = hash3(i, 1, 2, p.seed || 31);
        const rz = hash3(i, 3, 4, p.seed || 31);
        const bx = xPed + (u0 + (u1 - u0) * rx) * bodyLen;
        const bz = zCenter + (z0f + (z1f - z0f) * rz) * maxHalfZ;
        for (let z = Math.max(0, Math.floor(bz - rad - 1)); z <= Math.min(L - 1, Math.ceil(bz + rad + 1)); z++) {
          for (let x = Math.max(0, Math.floor(bx - rad - 1)); x <= Math.min(W - 1, Math.ceil(bx + rad + 1)); x++) {
            const dist = Math.hypot((x - bx) * 0.85, z - bz);
            if (dist > rad + (ringCh ? 0.8 : 0)) continue;
            for (let y = 0; y < H; y++) {
              if (c.grid[z][y][x] === ".") continue;
              const isSurf = y === 0 || y === H - 1 || c.grid[z][y - 1][x] === "." || c.grid[z][y + 1][x] === ".";
              if (!isSurf) continue;
              if (dist <= rad) c.grid[z][y][x] = ch;
              else if (ringCh) c.grid[z][y][x] = ringCh;
            }
          }
        }
      }
    } else if (p.type === "ocellus") {
      // 单一标志眼斑/黑斑（美国红鱼尾柄眼斑、黑斑笛鲷体侧黑斑、白星笛鲷白斑、斑鰶/蓝圆鲹鳃盖黑斑）
      const bx = Math.round(xPed + p.u * bodyLen);
      const bz = Math.round(zCenter + (p.zFrac || 0.15) * maxHalfZ);
      const rad = p.radius || 1.6;
      const ch = c.palette.add(p.color || "#181d22");
      const ringCh = p.ringColor ? c.palette.add(p.ringColor) : null;
      for (let z = Math.max(0, Math.floor(bz - rad - 1)); z <= Math.min(L - 1, Math.ceil(bz + rad + 1)); z++) {
        for (let x = Math.max(0, Math.floor(bx - rad - 1)); x <= Math.min(W - 1, Math.ceil(bx + rad + 1)); x++) {
          const d = Math.hypot(x - bx, z - bz);
          if (d > rad + (ringCh ? 0.8 : 0)) continue;
          for (let y = 0; y < H; y++) {
            if (c.grid[z][y][x] === ".") continue;
            const isSurf = y === 0 || y === H - 1 || c.grid[z][y - 1][x] === "." || c.grid[z][y + 1][x] === ".";
            if (!isSurf) continue;
            if (d <= rad) c.grid[z][y][x] = ch;
            else if (ringCh) c.grid[z][y][x] = ringCh;
          }
        }
      }
    }
  }

  // 4) 鳃盖微弱阴影线（提升写实质感）
  const xGill = Math.round(xPed + bodyLen * (spec.gillU || 0.74));
  const gillCh = c.palette.add(shadeColor(spec.mid, 0.76));
  for (let z = Math.round(zCenter - maxHalfZ * 0.45); z <= Math.round(zCenter + maxHalfZ * 0.45); z++) {
    if (z < 1 || z >= L - 1) continue;
    const gx = xGill - Math.round(Math.abs(z - zCenter) * 0.25);
    let minY = H, maxY = -1;
    for (let y = 0; y < H; y++) {
      if (c.get(gx, y, z) !== ".") {
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    if (maxY >= minY) {
      c.set(gx, minY, z, gillCh);
      c.set(gx, maxY, z, gillCh);
    }
  }

  // 5) 尾鳍（多种真实形态）
  const tailStyle = spec.tail || "forked";
  const tailHalfH = spec.tailHalfH != null ? spec.tailHalfH : Math.min(maxHalfZ * 1.05, Math.floor((L - 4) * 0.44));
  c.drawMidlineFin(xTailStart, xPed + 1, cy, (x) => {
    const t = clamp((xPed + 1 - x) / Math.max(1, tailLen + 1), 0, 1); // 0=尾柄, 1=尾缘
    const baseH = Math.max(1.2, (bodyTopAt[xPed] - bodyBotAt[xPed]) * 0.45);
    if (tailStyle === "rounded") {
      const h = baseH + (tailHalfH * 0.85 - baseH) * Math.sin(Math.pow(t, 0.65) * Math.PI * 0.82);
      if (t > 0.94) return null;
      return { z0: zCenter - h, z1: zCenter + h };
    } else if (tailStyle === "wedge") {
      // 黄鱼/石首鱼菱形楔尾
      const h = t < 0.55
        ? baseH + (tailHalfH * 0.78 - baseH) * (t / 0.55)
        : tailHalfH * 0.78 * (1 - (t - 0.55) / 0.48);
      if (h < 0.8) return null;
      return { z0: zCenter - h, z1: zCenter + h };
    } else if (tailStyle === "truncate") {
      const h = baseH + (tailHalfH * 0.88 - baseH) * Math.pow(t, 0.82);
      return { z0: zCenter - h, z1: zCenter + h };
    } else if (tailStyle === "pointed") {
      // 凤鲚/刀鲚细尖尾
      const h = Math.max(0.6, baseH * (1 - t * 0.78));
      return { z0: zCenter - h * 0.7, z1: zCenter + h * 0.9 };
    } else {
      // forked / deepFork / swallow / upperFilament
      const spread = baseH + (tailHalfH - baseH) * Math.pow(t, 0.78);
      return { z0: zCenter - spread, z1: zCenter + spread };
    }
  }, tailBase, tailTip, { rayStep: 3, thickBase: true });

  // 叉尾/深叉尾/燕尾/金线鱼上叶丝状延长：精确雕出分叉缺口
  if (tailStyle === "forked" || tailStyle === "deepFork" || tailStyle === "swallow" || tailStyle === "upperFilament") {
    const notchStart = tailStyle === "deepFork" || tailStyle === "swallow" ? 0.30 : 0.46;
    for (let x = xTailStart; x <= xPed; x++) {
      const t = clamp((xPed + 1 - x) / Math.max(1, tailLen + 1), 0, 1);
      if (t <= notchStart) continue;
      const nt = (t - notchStart) / (1 - notchStart);
      const cutH = tailHalfH * (tailStyle === "deepFork" || tailStyle === "swallow" ? 0.72 : 0.55) * Math.pow(nt, 0.9);
      for (let z = Math.round(zCenter - cutH); z <= Math.round(zCenter + cutH); z++) {
        if (z >= 0 && z < L) {
          c.set(x, cy, z, ".");
          c.set(x, cy - 1, z, ".");
          c.set(x, cy + 1, z, ".");
        }
      }
      // 燕尾鲳：下叶明显长于上叶（燕尾特征）
      if (tailStyle === "swallow" && t > 0.56) {
        for (let z = Math.round(zCenter - 0.5); z < L; z++) {
          c.set(x, cy, z, ".");
          c.set(x, cy - 1, z, ".");
          c.set(x, cy + 1, z, ".");
        }
      }
      // 金线鱼：上叶丝状延长
      if (tailStyle === "upperFilament" && t > 0.78) {
        for (let z = 0; z < Math.round(zCenter); z++) c.set(x, cy, z, ".");
      }
    }
  }

  // 6) 背鳍（多种真实形态，均严格限制在 [0, L-1] 内不裁切）
  const dorsalStyle = spec.dorsal || "continuous";
  const dH = spec.dorsalH != null ? spec.dorsalH : Math.max(2.5, dorsalRoom);
  if (dorsalStyle === "continuous") {
    const x0 = Math.round(xPed + bodyLen * (spec.dorsalU0 || 0.14));
    const x1 = Math.round(xPed + bodyLen * (spec.dorsalU1 || 0.72));
    c.drawMidlineFin(x0, x1, cy, (x) => {
      const t = (x - x0) / Math.max(1, x1 - x0);
      const h = Math.sin(Math.pow(t, 0.75) * Math.PI) * dH;
      const zb = bodyTopAt[x] - 0.5;
      return { z0: zb, z1: Math.min(L - 1, zb + Math.max(1.2, h)) };
    }, finBase, finTip, { rayStep: 3 });
  } else if (dorsalStyle === "split") {
    // 前后分离双背鳍（鲈鱼/鲻鱼/梭鱼/马鲛/鲐鱼/竹荚鱼/四指马鲅/大魣/鲬鱼/绿鳍鱼）
    const d1x0 = Math.round(xPed + bodyLen * 0.44);
    const d1x1 = Math.round(xPed + bodyLen * 0.68);
    c.drawMidlineFin(d1x0, d1x1, cy, (x) => {
      const t = (x - d1x0) / Math.max(1, d1x1 - d1x0);
      const h = Math.sin(Math.pow(t, 0.7) * Math.PI) * dH;
      const zb = bodyTopAt[x] - 0.5;
      return { z0: zb, z1: Math.min(L - 1, zb + Math.max(1, h)) };
    }, finBase, finTip, { rayStep: 2 });
    const d2x0 = Math.round(xPed + bodyLen * 0.15);
    const d2x1 = Math.round(xPed + bodyLen * 0.37);
    c.drawMidlineFin(d2x0, d2x1, cy, (x) => {
      const t = (x - d2x0) / Math.max(1, d2x1 - d2x0);
      const h = Math.sin(Math.pow(t, 0.75) * Math.PI) * (dH * 0.85);
      const zb = bodyTopAt[x] - 0.5;
      return { z0: zb, z1: Math.min(L - 1, zb + Math.max(1, h)) };
    }, finBase, finTip, { rayStep: 3 });
  } else if (dorsalStyle === "falcate") {
    // 镰刀状高前叶背鳍（银鲳/燕尾鲳/卵形鲳鲹/乌鲳/牛港鲹）
    const x0 = Math.round(xPed + bodyLen * 0.14);
    const x1 = Math.round(xPed + bodyLen * 0.64);
    c.drawMidlineFin(x0, x1, cy, (x) => {
      const t = (x - x0) / Math.max(1, x1 - x0);
      const peak = t > 0.65 ? Math.sin(((1 - t) / 0.35) * Math.PI * 0.5) : Math.pow(t / 0.65, 1.3) * 0.85 + 0.15;
      const zb = bodyTopAt[x] - 0.5;
      return { z0: zb, z1: Math.min(L - 1, zb + peak * dH) };
    }, finBase, finTip, { rayStep: 3 });
  } else if (dorsalStyle === "filament") {
    // 丝鲹：背鳍向后拖出长丝状游离鳍条
    const x0 = Math.round(xPed + bodyLen * 0.15);
    const x1 = Math.round(xPed + bodyLen * 0.62);
    c.drawMidlineFin(x0, x1, cy, (x) => {
      const t = (x - x0) / Math.max(1, x1 - x0);
      const zb = bodyTopAt[x] - 0.5;
      return { z0: zb, z1: Math.min(L - 1, zb + Math.sin(t * Math.PI) * dH * 0.85) };
    }, finBase, finTip, { rayStep: 3 });
    const filCh = c.palette.add(finTip);
    const filBase = c.palette.add(finBase);
    const fxStart = Math.round(xPed + bodyLen * 0.54);
    for (let i = 0; i < 24; i++) {
      const x = fxStart - i;
      const z = Math.min(L - 1, Math.round(bodyTopAt[fxStart] + 2 + Math.sin(i * 0.14) * 3.8));
      if (x >= xTailStart + 2) {
        c.set(x, cy, z, i < 8 ? filBase : filCh);
        if (i < 12 && z - 1 >= 0) c.set(x, cy, z - 1, filCh);
      }
      // 臀鳍下方同步拖出长丝状鳍条
      const zb = Math.max(0, Math.round(bodyBotAt[fxStart] - 1.5 - Math.sin(i * 0.14) * 2.6));
      if (x >= xTailStart + 4 && i < 20) {
        c.set(x, cy, zb, i < 7 ? filBase : filCh);
      }
    }
  } else if (dorsalStyle === "twoSpines") {
    // 二长棘鲷：前 2 根显著延长的背鳍棘
    const x0 = Math.round(xPed + bodyLen * 0.16);
    const x1 = Math.round(xPed + bodyLen * 0.72);
    c.drawMidlineFin(x0, x1, cy, (x) => {
      const t = (x - x0) / Math.max(1, x1 - x0);
      const zb = bodyTopAt[x] - 0.5;
      return { z0: zb, z1: Math.min(L - 1, zb + Math.sin(t * Math.PI) * (dH * 0.55)) };
    }, finBase, finTip, { rayStep: 3 });
    // 两根极度延长的背鳍棘（二长棘鲷第 3、4 背鳍棘）：
    // 基部 2px 宽，升起后以 1px 细丝向尾侧长距离飘伸；两条棘左右错开并上下分开，
    // 中间留出空隙，避免在斜视角下粘成一整块背帆。
    const spBase = c.palette.add("#5c1424");
    const spMid = c.palette.add("#9c2038");
    const spTip = c.palette.add("#f3c6ce");
    const sx = Math.round(xPed + bodyLen * 0.70);

    function plotAt(x, y, z, ch) {
      const ix = Math.round(x), iy = Math.round(y), iz = clamp(Math.round(z), 1, L - 1);
      if (ix < 2 || ix > W - 3 || iy < 1 || iy > H - 2) return;
      c.set(ix, iy, iz, ch);
    }

    function drawFilament(baseX, y, topZ, tailX, endZ) {
      const zStart = Math.max(1, Math.round((bodyTopAt[clamp(baseX, 0, W - 1)] || zCenter) - 1));
      const rise = Math.max(1, topZ - zStart);
      let prevX = baseX, prevZ = zStart;
      for (let k = 0; k <= rise; k++) {
        const t = k / rise;
        const x = baseX - t * 1.2;
        const z = zStart + t * rise;
        const ch = t < 0.5 ? spBase : spMid;
        const steps = Math.max(Math.abs(Math.round(x) - Math.round(prevX)), Math.abs(Math.round(z) - Math.round(prevZ)), 1);
        for (let s = 0; s <= steps; s++) {
          const xx = prevX + (x - prevX) * (s / steps);
          const zz = prevZ + (z - prevZ) * (s / steps);
          plotAt(xx, y, zz, ch);
          if (t < 0.42) plotAt(xx + 1, y, zz, spBase); // 基部 2px 宽
        }
        prevX = x;
        prevZ = z;
      }
      const xFrom = Math.round(baseX - 1.2);
      const span = Math.max(1, xFrom - tailX);
      let pz = topZ;
      for (let x = xFrom; x >= tailX; x--) {
        const t = (xFrom - x) / span;
        const z = Math.round(topZ - Math.pow(t, 1.7) * Math.max(0, topZ - endZ));
        const ch = t > 0.88 ? spTip : spMid;
        const zLo = Math.min(pz, z), zHi = Math.max(pz, z);
        for (let zz = zLo; zz <= zHi; zz++) plotAt(x, y, zz, ch);
        pz = z;
      }
    }

    // 上棘偏一侧，升至 L-1，长距离后飘
    drawFilament(sx, cy - 1, L - 1, Math.max(4, Math.round(xPed + 2)), L - 5);
    // 下棘偏另一侧，升至 L-4，平行后飘，与上棘之间留空
    drawFilament(sx - 2, cy + 1, L - 4, Math.max(5, Math.round(xPed + 5)), L - 7);
  } else if (dorsalStyle === "highCrest") {
    // 鲯鳅：从头顶直达尾柄的连绵高背鳍
    const x0 = Math.round(xPed + bodyLen * 0.08);
    const x1 = Math.round(xPed + bodyLen * 0.88);
    c.drawMidlineFin(x0, x1, cy, (x) => {
      const t = (x - x0) / Math.max(1, x1 - x0);
      const h = (0.55 + 0.45 * Math.sin(t * Math.PI * 0.85)) * dH;
      const zb = bodyTopAt[x] - 0.5;
      return { z0: zb, z1: Math.min(L - 1, zb + h) };
    }, finBase, finTip, { rayStep: 3 });
  } else if (dorsalStyle === "triggerSpine") {
    // 马面鲀/拟鳞鲀：头部上方一根直立强棘 + 后方软背鳍
    const spX = Math.round(xPed + bodyLen * 0.68);
    const spCh = c.palette.add(shadeColor(spec.back, 0.72));
    for (let k = 0; k <= Math.min(4, L - 1 - Math.round(bodyTopAt[spX])); k++) {
      c.set(spX - Math.round(k * 0.35), cy, Math.min(L - 1, Math.round(bodyTopAt[spX]) + k), spCh);
    }
    const x0 = Math.round(xPed + bodyLen * 0.14);
    const x1 = Math.round(xPed + bodyLen * 0.48);
    c.drawMidlineFin(x0, x1, cy, (x) => {
      const t = (x - x0) / Math.max(1, x1 - x0);
      const zb = bodyTopAt[x] - 0.5;
      return { z0: zb, z1: Math.min(L - 1, zb + Math.sin(t * Math.PI) * (dH * 0.78)) };
    }, finBase, finTip, { rayStep: 3 });
  } else if (dorsalStyle === "posterior") {
    // 秋刀鱼/颚针鱼/飞鱼：靠后的背鳍
    const x0 = Math.round(xPed + bodyLen * 0.12);
    const x1 = Math.round(xPed + bodyLen * 0.32);
    c.drawMidlineFin(x0, x1, cy, (x) => {
      const t = (x - x0) / Math.max(1, x1 - x0);
      const zb = bodyTopAt[x] - 0.5;
      return { z0: zb, z1: Math.min(L - 1, zb + Math.sin(t * Math.PI) * dH) };
    }, finBase, finTip, { rayStep: 2 });
  } else if (dorsalStyle === "lastRayLong") {
    // 斑鰶：背鳍最后一根鳍条丝状延长
    const x0 = Math.round(xPed + bodyLen * 0.44);
    const x1 = Math.round(xPed + bodyLen * 0.64);
    c.drawMidlineFin(x0, x1, cy, (x) => {
      const t = (x - x0) / Math.max(1, x1 - x0);
      const zb = bodyTopAt[x] - 0.5;
      return { z0: zb, z1: Math.min(L - 1, zb + Math.sin(t * Math.PI) * dH) };
    }, finBase, finTip, { rayStep: 2 });
    const filCh = c.palette.add(finTip);
    for (let i = 0; i < 11; i++) {
      const x = x0 - i;
      const z = Math.min(L - 1, Math.round(bodyTopAt[x0] + 2 - i * 0.12));
      if (x > xPed + 1) c.set(x, cy, z, filCh);
    }
  }

  // 6b) 小鳍 finlets（马鲛/鲐鱼/鲣鱼/秋刀鱼）
  if (spec.finlets) {
    const flCh = c.palette.add(spec.finletColor || finTip);
    const fStart = xPed + 2;
    const fEnd = Math.round(xPed + bodyLen * 0.18);
    for (let x = fStart; x <= fEnd; x += 2) {
      c.set(x, cy, Math.min(L - 1, Math.round(bodyTopAt[x]) + 1), flCh);
      c.set(x, cy, Math.max(0, Math.round(bodyBotAt[x]) - 1), flCh);
    }
  }

  // 7) 臀鳍 & 腹鳍
  const aH = spec.analH != null ? spec.analH : Math.max(2, ventralRoom - 0.5);
  const ax0 = Math.round(xPed + bodyLen * (spec.analU0 || 0.14));
  const ax1 = Math.round(xPed + bodyLen * (spec.analU1 || (profile === "blade" ? 0.58 : 0.42)));
  c.drawMidlineFin(ax0, ax1, cy, (x) => {
    const t = (x - ax0) / Math.max(1, ax1 - ax0);
    const zb = bodyBotAt[x] + 0.5;
    return { z0: Math.max(0, zb - Math.sin(t * Math.PI) * aH), z1: zb };
  }, analBase, analTip, { fromTop: true, rayStep: 3 });

  if (spec.hasPelvic !== false) {
    const px0 = Math.round(xPed + bodyLen * 0.52);
    const px1 = Math.round(xPed + bodyLen * 0.64);
    const pvBase = spec.pelvicBase || analBase;
    const pvTip = spec.pelvicTip || analTip;
    c.drawMidlineFin(px0, px1, cy, (x) => {
      const t = (x - px0) / Math.max(1, px1 - px0);
      const zb = bodyBotAt[x] + 0.5;
      return { z0: Math.max(0, zb - Math.sin(t * Math.PI) * Math.min(2.5, aH)), z1: zb };
    }, pvBase, pvTip, { fromTop: true, rayStep: 2 });
  }

  // 8) 胸鳍（左右对称；飞鱼翼、绿鳍鱼绿翼、乌鲳镰鳍、四指马鲅游离丝）
  const pecStyle = spec.pectoral || "normal";
  const pecX = Math.round(xPed + bodyLen * 0.68);
  const pecZ = Math.round(zCenter - maxHalfZ * 0.18);
  const pecBaseCh = c.palette.add(pecBase);
  const pecTipCh = c.palette.add(pecTip);

  if (pecStyle === "wing") {
    // 飞鱼/绿鳍鱼大展翼胸鳍（留足 Y 边距 >= 2px）
    const wingSpan = Math.min(Math.floor((H - 5) / 2), spec.wingSpan || 16);
    const wingLen = spec.wingLen || 18;
    for (const side of [-1, 1]) {
      for (let d = 1; d <= wingSpan; d++) {
        const dt = d / wingSpan;
        const y = cy + side * (Math.round(bodySpan(0.68).halfY * 0.7) + d);
        if (y < 2 || y > H - 3) continue;
        const xLead = pecX - Math.round(dt * 5);
        const xTrail = Math.max(xPed + 3, pecX - Math.round(wingLen * (0.45 + 0.55 * Math.sin(dt * Math.PI * 0.8))));
        for (let x = xTrail; x <= xLead; x++) {
          const ch = dt > 0.65 ? pecTipCh : pecBaseCh;
          c.set(x, y, clamp(pecZ + Math.round(dt * 1.2), 1, L - 2), ch);
        }
      }
    }
  } else {
    const pLen = pecStyle === "sickle" ? 11 : 7;
    const pSpread = pecStyle === "sickle" ? 4 : 3;
    for (const side of [-1, 1]) {
      const baseY = Math.round(bodySpan(0.68).halfY * 0.85);
      for (let i = 0; i < pLen; i++) {
        const t = i / Math.max(1, pLen - 1);
        const x = pecX - i;
        const y = clamp(cy + side * Math.round(baseY + Math.sin(t * Math.PI * 0.85) * pSpread), 1, H - 2);
        const z = clamp(pecZ - Math.round(t * 1.6), 1, L - 2);
        c.set(x, y, z, t > 0.6 ? pecTipCh : pecBaseCh);
        if (i < pLen - 2) c.set(x, y, clamp(z + 1, 1, L - 2), pecBaseCh);
      }
    }
    if (pecStyle === "thread") {
      // 四指马鲅：胸鳍下方 4 根游离丝状鳍条
      const thCh = c.palette.add(pecTip);
      for (let k = 0; k < 4; k++) {
        c.set(pecX - k * 2 - 1, cy - 2, Math.max(0, Math.round(bodyBotAt[pecX]) - 1 - (k % 2)), thCh);
        c.set(pecX - k * 2 - 1, cy + 2, Math.max(0, Math.round(bodyBotAt[pecX]) - 1 - (k % 2)), thCh);
      }
    }
  }

  // 8b) 海鲶触须（barbels）
  if (spec.barbels) {
    const bCh = c.palette.add(shadeColor(spec.back, 0.72));
    for (const side of [-1, 1]) {
      for (let i = 1; i <= 5; i++) {
        c.set(clamp(xSnout - 1 + Math.round(i * 0.4), 0, W - 2), clamp(cy + side * (1 + i), 1, H - 2), clamp(Math.round(zCenter - 1 - i * 0.35), 0, L - 1), bCh);
      }
    }
  }

  // 9) 眼睛（克制真实像素眼）
  const eyeX = Math.round(xPed + bodyLen * (spec.eyeU || 0.84));
  const eyeZ = Math.round(zCenter + (spec.eyeZFrac != null ? spec.eyeZFrac : 0.24) * maxHalfZ);
  c.drawEye(eyeX, eyeZ, {
    pupilHex: "#151a1f",
    irisHex: spec.irisHex || mixColor(spec.belly, "#d6dce0", 0.35),
    glintHex: "#eef5fa",
    size: spec.eyeSize || 1,
  });

  return c.toStack(meta);
}

// ---------- 2. 带鱼 / 海鳗 细长带状/蛇形精雕器 ----------
function buildRibbonFish(meta, spec) {
  const W = spec.width || 94;
  const H = spec.height || 12;
  const L = clamp(spec.layers || 16, 15, 30);
  const c = new VoxelCanvas(W, H, L);
  const cy = Math.floor((H - 1) / 2);
  const grad = makeGradient(c, spec.back, spec.mid, spec.belly, 7);
  const xTail = 3;
  const xSnout = W - 4;
  const bodyLen = xSnout - xTail;
  const zCenter = Math.floor(L * 0.46);
  const maxHalfZ = spec.maxHalfZ || 4.2;
  const maxHalfY = spec.maxHalfY || 2.6;

  const topAt = new Float32Array(W);
  const botAt = new Float32Array(W);
  for (let x = xTail; x <= xSnout; x++) {
    const u = (x - xTail) / bodyLen; // 0=鞭尾尖, 1=吻尖
    // 尾端逐渐细成鞭状，前 75% 保持修长带状，头部略尖
    const env = u < 0.35
      ? Math.pow(u / 0.35, 0.72)
      : u > 0.88
      ? Math.pow(Math.max(0.12, (1 - u) / 0.12), 0.55)
      : 1.0 - Math.abs(u - 0.68) * 0.12;
    const hz = Math.max(0.6, env * maxHalfZ);
    const hy = Math.max(0.6, env * maxHalfY);
    topAt[x] = zCenter + hz;
    botAt[x] = zCenter - hz * 0.92;
    const z0 = Math.max(1, Math.floor(botAt[x]));
    const z1 = Math.min(L - 3, Math.ceil(topAt[x]));
    for (let z = z0; z <= z1; z++) {
      const nz = (z - zCenter) / Math.max(0.8, hz);
      if (Math.abs(nz) > 1.02) continue;
      const ySpan = hy * Math.sqrt(Math.max(0.08, 1 - nz * nz * 0.85));
      const y0 = Math.max(1, Math.round(cy - ySpan));
      const y1 = Math.min(H - 2, Math.round(cy + ySpan));
      const zNorm = clamp((z - botAt[x]) / Math.max(1, topAt[x] - botAt[x]), 0, 1);
      const ch = pickGrad(grad, zNorm);
      for (let y = y0; y <= y1; y++) c.set(x, y, z, ch);
    }
  }

  // 带鱼/海鳗连绵背鳍（从颈后直达尾端）
  const finBase = spec.finBase || mixColor(spec.mid, "#d8e4ec", 0.35);
  const finTip = spec.finTip || "#eef6fa";
  const dEnd = Math.round(xTail + bodyLen * 0.84);
  c.drawMidlineFin(xTail + 4, dEnd, cy, (x) => {
    const u = (x - xTail) / bodyLen;
    const h = spec.isHairtail ? (u < 0.25 ? 1.2 : 2.6) : (u < 0.15 ? 1.5 : 2.2);
    return { z0: topAt[x] - 0.5, z1: Math.min(L - 1, topAt[x] + h) };
  }, finBase, finTip, { rayStep: 4 });

  // 海鳗连续臀鳍
  if (!spec.isHairtail) {
    c.drawMidlineFin(xTail + 2, Math.round(xTail + bodyLen * 0.58), cy, (x) => {
      return { z0: Math.max(0, botAt[x] - 1.8), z1: botAt[x] + 0.5 };
    }, finBase, finTip, { fromTop: true, rayStep: 4 });
  }

  // 突出下颌尖口（带鱼特征）
  if (spec.isHairtail) {
    const jawCh = c.palette.add("#dce6ee");
    c.set(xSnout + 1, cy, zCenter - 1, jawCh);
    c.set(xSnout + 2, cy, zCenter - 1, jawCh);
  }

  // 柔和金属反光条纹（带鱼）
  if (spec.isHairtail) {
    c.applyScaleDither([xTail + 14, xSnout - 8], [zCenter - 2, zCenter + 2], "#f0f7fc", 0.3, 19);
  }

  c.drawEye(Math.round(xTail + bodyLen * 0.88), Math.round(zCenter + 1.2), {
    pupilHex: "#14181e",
    irisHex: spec.irisHex || "#d8c66c",
    size: 1,
  });

  return c.toStack(meta);
}

// ---------- 3. 比目鱼 / 牙鲆 / 高眼鲽 / 多宝鱼 / 半滑舌鳎 ----------
function buildFlatfish(meta, spec) {
  const W = spec.width || 82;
  const H = spec.height || 44;
  const L = clamp(spec.layers || 16, 15, 30);
  const c = new VoxelCanvas(W, H, L, { layerStep: spec.layerStep || 0.45 });
  const cy = Math.floor((H - 1) / 2);

  const blindCh = c.palette.add("#eae8e0");
  const rimCh = c.palette.add(spec.finColor || mixColor(spec.topColor, "#c8bca4", 0.4));
  const rimDark = c.palette.add(shadeColor(spec.topColor, 0.78));
  const topMain = c.palette.add(spec.topColor);
  const topMid = c.palette.add(mixColor(spec.topColor, spec.mottleDark, 0.4));
  const mDark = c.palette.add(spec.mottleDark);
  const mLight = c.palette.add(spec.mottleLight);

  const isSole = !!spec.isSole;
  const tailLen = isSole ? 4 : 13;
  const xTail = 3;
  const xBodyStart = xTail + tailLen;
  const xSnout = W - 4;
  const bodyLen = xSnout - xBodyStart;
  const maxHalfY = Math.floor((H - 8) / 2);

  // 主体扁平椭圆盘（底 3 层为洁白盲侧，上层为伪装有眼侧）
  for (let x = xBodyStart; x <= xSnout; x++) {
    const u = (x - xBodyStart) / bodyLen;
    const widthShape = isSole
      ? Math.pow(Math.sin(Math.pow(u, 0.68) * Math.PI), 0.72)
      : spec.isTurbot
      ? Math.pow(Math.sin(Math.pow(u, 0.92) * Math.PI), 0.62)
      : Math.pow(Math.sin(Math.pow(u, 0.85) * Math.PI), 0.7);
    const halfY = Math.max(2, widthShape * maxHalfY);
    const finMargin = isSole ? 2.2 : 3.2;

    for (let y = Math.max(2, Math.floor(cy - halfY)); y <= Math.min(H - 3, Math.ceil(cy + halfY)); y++) {
      const ny = Math.abs(y - cy) / Math.max(1, halfY);
      const isFinEdge = ny > 1 - finMargin / Math.max(4, halfY);
      const thick = isFinEdge ? 3 : Math.max(4, Math.round((1 - ny * ny * 0.65) * (L - 4)));
      const z0 = 2;
      const z1 = Math.min(L - 2, z0 + thick);
      for (let z = z0; z <= z1; z++) {
        if (z <= z0 + 1) {
          c.set(x, y, z, blindCh);
        } else if (isFinEdge) {
          const ray = (x % 3 === 0) ? rimDark : rimCh;
          c.set(x, y, z, ray);
        } else {
          const n = hash3(Math.floor(x / 2), Math.floor(y / 2), 1, spec.seed || 55);
          const ch = n < 0.24 ? mDark : n > 0.82 ? mLight : n < 0.5 ? topMid : topMain;
          c.set(x, y, z, ch);
        }
      }
    }
  }

  // 尾鳍（半滑舌鳎连续合尾，其他为清晰扇尾）
  if (!isSole) {
    const tailHalfY = Math.min(9, Math.floor(maxHalfY * 0.45));
    for (let x = xTail; x <= xBodyStart + 1; x++) {
      const t = (xBodyStart + 1 - x) / Math.max(1, tailLen + 1);
      const hy = 2.5 + (tailHalfY - 2.5) * Math.sin(Math.pow(t, 0.72) * Math.PI * 0.82);
      for (let y = Math.round(cy - hy); y <= Math.round(cy + hy); y++) {
        if (y < 2 || y > H - 3) continue;
        const ch = (y % 2 === 0) ? rimDark : rimCh;
        c.set(x, y, 4, ch);
        c.set(x, y, 5, ch);
      }
    }
  }

  // 有眼侧伪装眼斑/沙点（牙鲆/多宝鱼/比目鱼）
  if (spec.ocelliCount) {
    for (let i = 0; i < spec.ocelliCount; i++) {
      const ox = Math.round(xBodyStart + (0.18 + 0.62 * hash3(i, 1, 5, spec.seed || 55)) * bodyLen);
      const oy = Math.round(cy + (hash3(i, 2, 7, spec.seed || 55) - 0.5) * maxHalfY * 1.15);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let z = L - 2; z >= 4; z--) {
            if (c.get(ox + dx, oy + dy, z) !== ".") {
              c.set(ox + dx, oy + dy, z, dx === 0 && dy === 0 ? mDark : mLight);
              break;
            }
          }
        }
      }
    }
  }

  // 双眼同侧（靠吻端并列于有眼侧上表面）
  const ex = Math.round(xBodyStart + bodyLen * 0.82);
  const sideDir = spec.rightEyed ? 1 : -1;
  const eyes = [
    [ex, cy + sideDir * 3],
    [ex - 3, cy + sideDir * 1],
  ];
  const pupil = c.palette.add("#14191e");
  const iris = c.palette.add("#e6d89e");
  for (const [x, y] of eyes) {
    let topZ = 5;
    for (let z = L - 1; z >= 2; z--) {
      if (c.get(x, y, z) !== ".") { topZ = z; break; }
    }
    const ez = Math.min(L - 1, topZ + 1);
    c.set(x, y, ez, pupil);
    c.set(x + 1, y, ez, iris);
    c.set(x, y, topZ, iris);
  }

  return c.toStack(meta);
}

// ---------- 4. 孔鳐 / 赤魟（菱形/风筝形宽胸鳍盘 + 细长尾） ----------
function buildRay(meta, spec) {
  const W = spec.width || 90;
  const H = spec.height || 62;
  const L = clamp(spec.layers || 16, 15, 30);
  const c = new VoxelCanvas(W, H, L, { layerStep: spec.layerStep || 0.45 });
  const cy = Math.floor((H - 1) / 2);

  const bellyCh = c.palette.add("#ece6d8");
  const backCh = c.palette.add(spec.back);
  const midCh = c.palette.add(spec.mid);
  const rimCh = c.palette.add(spec.rim || mixColor(spec.mid, "#d89c60", 0.4));
  const darkCh = c.palette.add(spec.spotDark || shadeColor(spec.back, 0.72));
  const lightCh = c.palette.add(spec.spotLight || mixColor(spec.mid, "#f2e8d4", 0.4));

  const xTailTip = 3;
  const xDiscBack = spec.isStingray ? 38 : 34;
  const xSnout = W - 4;
  const discLen = xSnout - xDiscBack;
  const maxHalfY = Math.floor((H - 8) / 2);

  // 胸鳍宽盘
  for (let x = xDiscBack; x <= xSnout; x++) {
    const u = (x - xDiscBack) / discLen; // 0=盘后缘, 1=吻尖
    // 孔鳐菱形锐角，赤魟略圆润风筝形
    const shape = spec.isStingray
      ? Math.pow(Math.sin(Math.pow(u, 0.88) * Math.PI), 0.72)
      : (u < 0.48 ? Math.pow(u / 0.48, 0.85) : Math.pow((1 - u) / 0.52, 0.88));
    const halfY = Math.max(1.5, shape * maxHalfY);
    for (let y = Math.max(2, Math.floor(cy - halfY)); y <= Math.min(H - 3, Math.ceil(cy + halfY)); y++) {
      const ny = Math.abs(y - cy) / Math.max(1, halfY);
      const isRim = ny > 0.85;
      const thick = isRim ? 2 : Math.max(3, Math.round((1 - ny * ny * 0.72) * (L - 5)));
      const z0 = 2;
      const z1 = Math.min(L - 2, z0 + thick);
      for (let z = z0; z <= z1; z++) {
        if (z === z0) c.set(x, y, z, bellyCh);
        else if (isRim) c.set(x, y, z, rimCh);
        else {
          const n = hash3(Math.floor(x / 2), Math.floor(y / 2), 3, spec.seed || 88);
          c.set(x, y, z, n < 0.2 ? darkCh : n > 0.84 ? lightCh : ny < 0.35 ? backCh : midCh);
        }
      }
    }
  }

  // 腹鳍小叶（盘后缘两侧）
  for (const side of [-1, 1]) {
    for (let x = xDiscBack - 5; x <= xDiscBack + 3; x++) {
      const t = (x - (xDiscBack - 5)) / 8;
      const hy = Math.round(3 + Math.sin(t * Math.PI) * 5);
      for (let d = 1; d <= hy; d++) {
        c.set(x, cy + side * d, 3, midCh);
        c.set(x, cy + side * d, 4, midCh);
      }
    }
  }

  // 细长尾（赤魟鞭尾带毒棘，孔鳐稍粗带 2 小背鳍）
  for (let x = xTailTip; x <= xDiscBack + 2; x++) {
    const t = (x - xTailTip) / Math.max(1, xDiscBack + 2 - xTailTip);
    const ty = spec.isStingray ? (t > 0.55 ? 1 : 0) : (t > 0.35 ? 1 : 0);
    for (let dy = -ty; dy <= ty; dy++) {
      c.set(x, cy + dy, 3, darkCh);
      if (t > 0.25) c.set(x, cy + dy, 4, backCh);
    }
    if (!spec.isStingray && (Math.abs(x - (xTailTip + 6)) <= 1 || Math.abs(x - (xTailTip + 12)) <= 1)) {
      c.set(x, cy, 5, rimCh);
      c.set(x, cy, 6, rimCh);
    }
  }
  if (spec.isStingray) {
    // 赤魟尾背毒棘
    const spCh = c.palette.add("#ebe4d0");
    for (let i = 0; i < 4; i++) c.set(xDiscBack - 10 - i, cy, 5 + (i < 2 ? 0 : 1), spCh);
  } else {
    // 孔鳐双翼对称眼斑
    for (const side of [-1, 1]) {
      const ox = Math.round(xDiscBack + discLen * 0.44);
      const oy = cy + side * Math.round(maxHalfY * 0.44);
      for (let dx = -2; dx <= 2; dx++) {
        for (let dy = -2; dy <= 2; dy++) {
          const d = Math.hypot(dx, dy);
          if (d > 2.2) continue;
          for (let z = L - 1; z >= 3; z--) {
            if (c.get(ox + dx, oy + dy, z) !== ".") {
              c.set(ox + dx, oy + dy, z, d < 1.2 ? darkCh : lightCh);
              break;
            }
          }
        }
      }
    }
  }

  // 头部背面微隆双眼
  const ex = Math.round(xDiscBack + discLen * 0.68);
  const pupil = c.palette.add("#14181e");
  const iris = c.palette.add("#d8c88c");
  for (const side of [-1, 1]) {
    const ey = cy + side * 4;
    let tz = 6;
    for (let z = L - 1; z >= 3; z--) { if (c.get(ex, ey, z) !== ".") { tz = z; break; } }
    c.set(ex, ey, Math.min(L - 1, tz + 1), pupil);
    c.set(ex + 1, ey, Math.min(L - 1, tz + 1), iris);
  }

  return c.toStack(meta);
}

// ---------- 5. 河豚 / 东方鲀（圆鼓短身 + 暗纹白环 + 小扇尾） ----------
function buildPuffer(meta, spec) {
  const W = 58, H = 30, L = 24;
  const c = new VoxelCanvas(W, H, L);
  const cy = Math.floor((H - 1) / 2);
  const back = spec.back || "#3f4d3b";
  const mid = spec.mid || "#6d7b60";
  const belly = spec.belly || "#f2efe4";
  const grad = makeGradient(c, back, mid, belly, 9);

  const cx = 34, cz = 11.5;
  c.fillEllipsoid(cx, cy, cz, 17, 10.5, 9.5, (x, y, z, nx, ny, nz) => {
    const zNorm = clamp((nz + 1) * 0.5, 0, 1);
    return zNorm < 0.42 ? pickGrad(grad, zNorm * 0.5) : pickGrad(grad, zNorm);
  });

  // 尾柄收细 + 小扇尾
  const pedCh = c.palette.add(mid);
  for (let x = 11; x <= 20; x++) {
    const t = (x - 11) / 9;
    const rz = 2.0 + t * 3.0;
    const ry = 1.4 + t * 3.2;
    for (let z = Math.round(cz - rz); z <= Math.round(cz + rz); z++) {
      for (let y = Math.round(cy - ry); y <= Math.round(cy + ry); y++) {
        const zNorm = clamp((z - (cz - rz)) / (2 * rz), 0, 1);
        c.set(x, y, z, pickGrad(grad, zNorm));
      }
    }
  }
  c.drawMidlineFin(4, 12, cy, (x) => {
    const t = (12 - x) / 8;
    const h = 2 + t * 4.5;
    return { z0: cz - h, z1: cz + h };
  }, "#6e7a62", "#c8ccbc", { rayStep: 2 });

  // 东方鲀经典背部暗斑与胸鳍后大黑斑（白环）
  const spotCh = c.palette.add("#262f26");
  const ringCh = c.palette.add("#e6e4d6");
  const bx = 35, bz = 14;
  for (let dx = -3; dx <= 3; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      const d = Math.hypot(dx * 0.8, dz);
      if (d > 2.8) continue;
      for (let y = 0; y < H; y++) {
        if (c.grid[bz + dz][y][bx + dx] === ".") continue;
        const isSurf = y === 0 || y === H - 1 || c.grid[bz + dz][y - 1][bx + dx] === "." || c.grid[bz + dz][y + 1][bx + dx] === ".";
        if (isSurf) c.grid[bz + dz][y][bx + dx] = d < 1.9 ? spotCh : ringCh;
      }
    }
  }
  c.applyBars([24, 31, 40], 1.5, [15, 21], "#2a3329");

  // 小巧背鳍、臀鳍、胸鳍与嘟嘴喙口
  c.drawMidlineFin(19, 25, cy, (x) => ({ z0: 17, z1: 21 }), "#7c866e", "#d2d4c6", { rayStep: 2 });
  c.drawMidlineFin(19, 24, cy, (x) => ({ z0: 3, z1: 6 }), "#d4d0be", "#ece8dc", { fromTop: true, rayStep: 2 });
  const pecCh = c.palette.add("#d4d6c4");
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      c.set(37 - i, cy + side * (10 + (i > 1 ? 1 : 0)), 11, pecCh);
      c.set(37 - i, cy + side * (10 + (i > 1 ? 1 : 0)), 12, pecCh);
    }
  }
  const beakCh = c.palette.add("#dcd2be");
  c.set(51, cy, 11, beakCh);
  c.set(52, cy, 11, beakCh);

  c.drawEye(44, 15, { pupilHex: "#14181e", irisHex: "#d8c46a", size: 1 });
  return c.toStack(meta);
}

// ---------- 6. 鮟鱇（大扁宽头 + 利齿巨口 + 头部发光钓竿） ----------
function buildAnglerfish(meta) {
  const W = 74, H = 50, L = 18;
  const c = new VoxelCanvas(W, H, L, { layerStep: 0.55 });
  const cy = Math.floor((H - 1) / 2);

  const bellyCh = c.palette.add("#cfc6b4");
  const baseCh = c.palette.add("#5d4b37");
  const darkCh = c.palette.add("#382b1e");
  const lightCh = c.palette.add("#8c7456");

  // 宽大扁圆头部（x: 34..66）
  c.fillEllipsoid(49, cy, 6.5, 17, 17, 5.2, (x, y, z, nx, ny, nz) => {
    if (z <= 2) return bellyCh;
    const n = hash3(Math.floor(x / 2), Math.floor(y / 2), z, 61);
    return n < 0.25 ? darkCh : n > 0.78 ? lightCh : baseCh;
  });

  // 迅速收细的尾部（x: 12..36）
  for (let x = 12; x <= 36; x++) {
    const t = (x - 12) / 24;
    const hy = 2.5 + t * 8.5;
    const hz = 2.0 + t * 2.5;
    for (let z = 3; z <= Math.min(L - 3, Math.round(6 + hz)); z++) {
      for (let y = Math.round(cy - hy); y <= Math.round(cy + hy); y++) {
        const n = hash3(Math.floor(x / 2), Math.floor(y / 2), z, 62);
        c.set(x, y, z, z === 3 ? bellyCh : n < 0.28 ? darkCh : n > 0.8 ? lightCh : baseCh);
      }
    }
  }
  // 暗色尾鳍
  for (let x = 4; x <= 13; x++) {
    const t = (13 - x) / 9;
    const hy = 2.5 + t * 5.5;
    for (let y = Math.round(cy - hy); y <= Math.round(cy + hy); y++) {
      c.set(x, y, 5, darkCh);
      c.set(x, y, 6, baseCh);
    }
  }

  // 两侧臂状宽胸鳍（留足边距）
  for (const side of [-1, 1]) {
    for (let x = 33; x <= 44; x++) {
      const t = (x - 33) / 11;
      const d = Math.round(14 + Math.sin(t * Math.PI) * 6);
      for (let k = 12; k <= Math.min(22, d); k++) {
        c.set(x, cy + side * k, 4, darkCh);
        c.set(x, cy + side * k, 5, baseCh);
      }
    }
  }

  // 宽大下颌与利齿
  const toothCh = c.palette.add("#ede8d8");
  for (let dy = -9; dy <= 9; dy += 3) {
    c.set(66, cy + dy, 5, toothCh);
    c.set(65, cy + dy, 6, darkCh);
  }

  // 经典背鳍第一棘演化成的“钓竿”与发光诱饵（安全留边）
  const rodCh = c.palette.add("#4a3c2c");
  const lureCh = c.palette.add("#f4e898");
  for (let i = 0; i < 8; i++) {
    const rx = 56 + i;
    const rz = Math.min(L - 1, 11 + Math.round(Math.sin((i / 7) * Math.PI) * 5));
    c.set(rx, cy, rz, rodCh);
  }
  c.set(64, cy, 13, lureCh);
  c.set(65, cy, 12, lureCh);
  c.set(64, cy - 1, 12, lureCh);
  c.set(64, cy + 1, 12, lureCh);

  // 顶部双眼
  const pupil = c.palette.add("#14181e");
  const iris = c.palette.add("#c8ba84");
  for (const side of [-1, 1]) {
    c.set(57, cy + side * 5, 11, pupil);
    c.set(58, cy + side * 5, 11, iris);
  }
  return c.toStack(meta);
}

// ---------- 7. 弹涂鱼（高位鼓出望远镜眼 + 蓝点帆状第一背鳍 + 支撑胸鳍） ----------
function buildMudskipper(meta) {
  const W = 66, H = 22, L = 22;
  const c = new VoxelCanvas(W, H, L);
  const cy = Math.floor((H - 1) / 2);
  const grad = makeGradient(c, "#4d5248", "#747868", "#c2beac", 7);

  const xTail = 3, xPed = 15, xSnout = 59, bodyLen = xSnout - xPed;
  const zBase = 5;
  const topAt = new Float32Array(W);

  for (let x = xPed; x <= xSnout; x++) {
    const u = (x - xPed) / bodyLen;
    // 圆柱略扁长身，头钝圆
    const h = u > 0.85 ? Math.sqrt(Math.max(0.1, 1 - Math.pow((u - 0.85) / 0.15, 2))) * 6.5 : 3.2 + Math.pow(u, 0.55) * 3.8;
    const hy = u > 0.85 ? Math.sqrt(Math.max(0.1, 1 - Math.pow((u - 0.85) / 0.15, 2))) * 4.2 : 2.0 + Math.pow(u, 0.6) * 2.5;
    topAt[x] = zBase + h;
    for (let z = zBase; z <= Math.round(zBase + h); z++) {
      const zNorm = clamp((z - zBase) / Math.max(1, h), 0, 1);
      const ySpan = hy * Math.sqrt(Math.max(0.15, 1 - Math.pow((zNorm - 0.45) * 1.6, 2)));
      for (let y = Math.round(cy - ySpan); y <= Math.round(cy + ySpan); y++) {
        c.set(x, y, z, pickGrad(grad, zNorm));
      }
    }
  }

  // 体侧暗鞍斑 + 标志性天蓝色珠点
  c.applyBars([24, 34, 44, 52], 1.5, [7, 13], "#3a3e36");
  c.applySpots([18, 56], [6, 12], "#4cc8e8", 0.18, 108);

  // 圆扇形尾鳍
  c.drawMidlineFin(xTail, xPed + 1, cy, (x) => {
    const t = (xPed + 1 - x) / (xPed + 1 - xTail);
    const h = 1.8 + Math.sin(Math.pow(t, 0.7) * Math.PI * 0.85) * 3.5;
    return { z0: zBase + 1.5 - h * 0.6, z1: zBase + 1.5 + h };
  }, "#686c5c", "#9ea492", { rayStep: 2 });

  // 标志性高帆状第一背鳍（带蓝点）+ 长第二背鳍
  c.drawMidlineFin(38, 49, cy, (x) => {
    const t = (x - 38) / 11;
    const h = Math.sin(t * Math.PI) * 7.5;
    return { z0: topAt[x] - 0.5, z1: Math.min(L - 1, topAt[x] + Math.max(2, h)) };
  }, "#4a585c", "#58c8e0", { rayStep: 2 });
  c.drawMidlineFin(18, 35, cy, (x) => {
    const t = (x - 18) / 17;
    return { z0: topAt[x] - 0.5, z1: Math.min(L - 1, topAt[x] + 1.5 + Math.sin(t * Math.PI) * 2.5) };
  }, "#586054", "#8da094", { rayStep: 3 });

  // 肌肉支撑胸鳍（可撑起泥滩爬行）
  const pecCh = c.palette.add("#6c6e5c");
  const pecTip = c.palette.add("#9ca08e");
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      c.set(49 - i, cy + side * (4 + Math.min(3, i)), Math.max(2, 6 - Math.floor(i * 0.6)), i > 3 ? pecTip : pecCh);
      c.set(49 - i, cy + side * (4 + Math.min(3, i)), Math.max(3, 7 - Math.floor(i * 0.6)), pecCh);
    }
  }

  // 最核心标志：头顶成对高位鼓出“望远镜眼”！
  const eyeSocket = c.palette.add("#5c6254");
  const pupil = c.palette.add("#12161a");
  const iris = c.palette.add("#e6d88a");
  const glint = c.palette.add("#f4faff");
  for (const side of [-1, 1]) {
    const ey = cy + side * 2;
    for (let z = 12; z <= 15; z++) {
      c.set(55, ey, z, eyeSocket);
      c.set(56, ey, z, eyeSocket);
    }
    c.set(56, ey + side, 14, iris);
    c.set(56, ey + side, 15, pupil);
    c.set(55, ey + side, 15, iris);
    c.set(56, ey, 15, glint);
  }

  return c.toStack(meta);
}

module.exports = {
  buildTeleost,
  buildRibbonFish,
  buildFlatfish,
  buildRay,
  buildPuffer,
  buildAnglerfish,
  buildMudskipper,
};
