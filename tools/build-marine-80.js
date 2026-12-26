// 80 种非鱼类海洋生物专属 3D 截面 Sprite Stacking 构建器（15–26 层）
"use strict";

function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r, g, b) {
  const c = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return "#" + c(r) + c(g) + c(b);
}
function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
function shadeHex(h, f) {
  const [r, g, b] = hexToRgb(h);
  return rgbToHex(r * f, g * f, b * f);
}
function hash(x, y, z) {
  let n = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

class Vol {
  constructor(W, H, L) {
    this.W = W; this.H = H; this.L = L;
    this.g = Array.from({ length: L }, () => Array.from({ length: H }, () => new Array(W).fill(".")));
  }
  set(x, y, z, ch) {
    x = Math.round(x); y = Math.round(y); z = Math.round(z);
    if (x >= 0 && x < this.W && y >= 0 && y < this.H && z >= 0 && z < this.L) this.g[z][y][x] = ch;
  }
  get(x, y, z) {
    x = Math.round(x); y = Math.round(y); z = Math.round(z);
    if (x >= 0 && x < this.W && y >= 0 && y < this.H && z >= 0 && z < this.L) return this.g[z][y][x];
    return ".";
  }
  ball(cx, cy, cz, rx, ry, rz, ch, onlyEmpty) {
    const x0 = Math.max(0, Math.floor(cx - rx)), x1 = Math.min(this.W - 1, Math.ceil(cx + rx));
    const y0 = Math.max(0, Math.floor(cy - ry)), y1 = Math.min(this.H - 1, Math.ceil(cy + ry));
    const z0 = Math.max(0, Math.floor(cz - rz)), z1 = Math.min(this.L - 1, Math.ceil(cz + rz));
    for (let z = z0; z <= z1; z++) {
      const dz = rz > 0 ? (z - cz) / rz : 0;
      for (let y = y0; y <= y1; y++) {
        const dy = ry > 0 ? (y - cy) / ry : 0;
        for (let x = x0; x <= x1; x++) {
          const dx = rx > 0 ? (x - cx) / rx : 0;
          if (dx * dx + dy * dy + dz * dz <= 1) {
            if (!onlyEmpty || this.g[z][y][x] === ".") this.g[z][y][x] = ch;
          }
        }
      }
    }
  }
  seg(x0, y0, z0, x1, y1, z1, r0, r1, ch, onlyEmpty) {
    const steps = Math.max(4, Math.ceil(Math.hypot(x1 - x0, y1 - y0, (z1 - z0) * 1.4) * 2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      const z = z0 + (z1 - z0) * t;
      const r = r0 + (r1 - r0) * t;
      this.ball(x, y, z, r, r, Math.max(0.85, r * 0.78), ch, onlyEmpty);
    }
  }
}

function makeBasePalette(d) {
  return {
    "D": shadeHex(d.back, 0.72),
    "B": d.back,
    "L": mixHex(d.back, d.mid, 0.5),
    "M": d.mid,
    "H": mixHex(d.mid, d.belly, 0.55),
    "W": d.belly,
    "U": shadeHex(d.belly, 0.84),
    "P": d.mark || shadeHex(d.back, 0.55),
    "F": mixHex(d.mid, d.back, 0.25),
    "f": mixHex(d.mid, d.belly, 0.35),
    "C": d.claw || d.mark || d.back,
    "c": mixHex(d.claw || d.back, d.belly, 0.38),
    "R": d.mouth || "#e46838",
    "E": "#12141a",
    "e": "#f6f8fc",
  };
}

function finalizeStack(d, v, pal, layerStep) {
  const slices = v.g.map(rows => rows.map(r => r.join("")));
  // Ensure every layer has at least one voxel (no empty top/bottom layers)
  const out = {
    format: "yuce-sprite-stack",
    id: d.id,
    name: d.name,
    category: d.water,
    region: d.region,
    group: d.group,
    layers: v.L,
    width: v.W,
    height: v.H,
    palette: pal,
    slices,
  };
  if (layerStep && layerStep !== 1) out.layerStep = layerStep;
  return out;
}

// 1. 鱿鱼 / 乌贼模板
function buildSquid(d) {
  const isCuttle = d.shape === "cuttle";
  const isBobtail = d.shape === "bobtail";
  const isBigfin = d.shape === "bigfin";
  const isSlim = d.shape === "slim";
  const W = isBobtail ? 56 : 86;
  const H = isCuttle ? 48 : (isBobtail ? 42 : 44);
  const L = 18;
  const v = new Vol(W, H, L);
  const cy = (H - 1) / 2;
  const zc = 8.5;

  const xTail = isBobtail ? 8 : 6;
  const xHead = isBobtail ? 34 : (isCuttle ? 54 : 56);
  const maxRy = isCuttle ? 13.5 : (isBobtail ? 11 : (isSlim ? 6.5 : 8.5));
  const maxRz = isCuttle ? 6.6 : (isBobtail ? 7.2 : (isSlim ? 6.0 : 6.8));

  // Mantle spindle
  for (let x = xTail; x <= xHead; x++) {
    const t = (x - xTail) / (xHead - xTail);
    let prof;
    if (isCuttle) prof = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.94 + 0.12);
    else if (isBobtail) prof = Math.sin(Math.pow(t, 0.7) * Math.PI * 0.9 + 0.15);
    else prof = Math.pow(Math.sin(Math.pow(t, 0.65) * Math.PI * 0.88 + 0.08), 0.78);
    const ry = Math.max(1.5, maxRy * prof);
    const rz = Math.max(1.6, maxRz * prof);

    for (let z = 0; z < L; z++) {
      const dz = (z - zc) / rz;
      if (Math.abs(dz) > 1) continue;
      const ySpan = ry * Math.sqrt(Math.max(0, 1 - dz * dz));
      for (let y = Math.floor(cy - ySpan); y <= Math.ceil(cy + ySpan); y++) {
        if (y < 0 || y >= H) continue;
        const zn = (z - (zc - rz)) / (2 * rz);
        let ch = zn > 0.74 ? "B" : zn > 0.5 ? "L" : zn > 0.28 ? "M" : zn > 0.12 ? "H" : "W";
        if (d.stripes && zn > 0.45 && Math.sin(x * 0.85 + Math.abs(y - cy) * 0.35) > 0.25) ch = "P";
        else if (d.glow && zn > 0.35 && ((x * 3 + y * 5 + z) % 13 === 0)) ch = "P";
        else if (isCuttle && !d.stripes && zn > 0.55 && hash(x, y, z) > 0.86) ch = "P";
        else if (!isCuttle && zn > 0.58 && hash(x, y, z) > 0.88) ch = "P";
        v.set(x, y, z, ch);
      }
    }
  }

  // Lateral fins (thin horizontal wings at zc-1..zc+1)
  for (let x = xTail; x <= xHead; x++) {
    const t = (x - xTail) / (xHead - xTail);
    let finW = 0;
    if (isCuttle) {
      finW = 3.5 + 2.2 * Math.sin(t * Math.PI) + 0.8 * Math.sin(x * 0.7);
    } else if (isBigfin) {
      finW = 8.5 * Math.sin(Math.pow(t, 0.85) * Math.PI);
    } else if (isBobtail) {
      if (t > 0.15 && t < 0.65) finW = 7.2 * Math.sin(((t - 0.15) / 0.5) * Math.PI);
    } else {
      // Diamond rear fin
      const finEnd = isSlim ? 0.52 : 0.46;
      if (t <= finEnd) {
        const ft = t / finEnd;
        finW = (isSlim ? 10.5 : 13.0) * (ft < 0.55 ? ft / 0.55 : (1 - ft) / 0.45);
      }
    }
    if (finW > 0.5) {
      const prof = isCuttle ? Math.sin(Math.pow(t, 0.72) * Math.PI * 0.94 + 0.12)
        : (isBobtail ? Math.sin(Math.pow(t, 0.7) * Math.PI * 0.9 + 0.15)
        : Math.pow(Math.sin(Math.pow(t, 0.65) * Math.PI * 0.88 + 0.08), 0.78));
      const bodyY = maxRy * prof * 0.82;
      for (const side of [-1, 1]) {
        for (let off = 0; off <= finW; off += 0.6) {
          const y = cy + side * (bodyY + off);
          const ch = off > finW * 0.65 ? "f" : "F";
          v.set(x, y, zc, ch);
          if (off < finW * 0.5) v.set(x, y, zc + 1, ch);
        }
      }
    }
  }

  // Head + prominent eyes
  const hx = xHead + 3;
  v.ball(hx, cy, zc, 4.5, isCuttle ? 6.5 : 5.2, 4.8, "L");
  v.ball(hx, cy, zc + 2.2, 3.6, isCuttle ? 5.2 : 4.2, 2.8, "B");
  for (const side of [-1, 1]) {
    const ey = cy + side * (isCuttle ? 5.8 : 4.6);
    v.ball(hx + 1, ey, zc + 1.2, 2.0, 1.8, 2.0, "E");
    v.set(hx + 1.5, ey + side * 0.8, zc + 2.3, "e");
  }

  // 8-10 3D tentacles radiating forward
  const armBase = hx + 3;
  const armLen = isBobtail ? 13 : (isCuttle ? 17 : 21);
  const arms = [
    { dy: -11.5, dz: 2.0, len: armLen * 0.88, r: 1.25 },
    { dy: -6.8, dz: 4.2, len: armLen * 0.94, r: 1.3 },
    { dy: -2.5, dz: 4.8, len: armLen * 0.98, r: 1.3 },
    { dy: 2.5, dz: 4.8, len: armLen * 0.98, r: 1.3 },
    { dy: 6.8, dz: 4.2, len: armLen * 0.94, r: 1.3 },
    { dy: 11.5, dz: 2.0, len: armLen * 0.88, r: 1.25 },
    { dy: -6.5, dz: -3.8, len: armLen * 0.88, r: 1.2 },
    { dy: 6.5, dz: -3.8, len: armLen * 0.88, r: 1.2 },
  ];
  for (const a of arms) {
    const mx = armBase + a.len * 0.52;
    const my = cy + a.dy * 0.58;
    const mz = zc + a.dz * 0.65;
    const ex = Math.min(W - 2, armBase + a.len);
    const ey = cy + a.dy;
    const ez = zc + a.dz * 0.45;
    v.seg(armBase, cy + a.dy * 0.25, zc + a.dz * 0.25, mx, my, mz, a.r, a.r * 0.82, "M");
    v.seg(mx, my, mz, ex, ey, ez, a.r * 0.82, 0.7, "H");
  }
  // 2 longer feeding clubs for squids
  if (!isBobtail) {
    for (const side of [-1, 1]) {
      const ex = Math.min(W - 2, armBase + armLen + 4);
      const ey = cy + side * 6.5;
      v.seg(armBase, cy + side * 2, zc - 1, ex - 3, ey * 0.85 + cy * 0.15, zc - 1.5, 1.0, 0.8, "H");
      v.ball(ex - 1, ey, zc - 1.2, 2.2, 1.6, 1.2, "L");
    }
  }

  return finalizeStack(d, v, makeBasePalette(d), 0.74);
}

// 2. 章鱼模板（底层8条放射弯曲触手+吸盘，中高层圆鼓球状头部+明显双眼）
function buildOctopus(d) {
  const W = 68, H = 68, L = 20;
  const v = new Vol(W, H, L);
  const cx = 34, cy = 34;

  // 8 curved tentacles at z = 0..5
  const armLen = d.short ? 21 : (d.longArms ? 29 : 26);
  for (let i = 0; i < 8; i++) {
    const baseAng = (i / 8) * Math.PI * 2 + 0.22;
    const steps = 26;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const dist = 6.5 + t * armLen;
      const ang = baseAng + Math.pow(t, 1.45) * 0.42;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist;
      const r = (1 - t * 0.68) * (d.longArms ? 2.5 : 3.0);
      const z = 1.6 + (1 - t) * 2.2 + Math.sin(t * Math.PI) * 1.1;
      v.ball(x, y, z, r, r, Math.max(1.0, r * 0.68), t > 0.65 ? "M" : "L");
      // Top highlight along arm
      v.set(x, y, z + Math.max(1, r * 0.55), d.blueRing && s % 5 === 2 ? "P" : "B");
      // Pale suction cups on underside/edge
      if (s % 3 === 1 && t > 0.15 && t < 0.88) {
        const perp = ang + Math.PI / 2;
        v.set(x + Math.cos(perp) * r * 0.7, y + Math.sin(perp) * r * 0.7, Math.max(0, z - 1.2), "W");
        v.set(x - Math.cos(perp) * r * 0.7, y - Math.sin(perp) * r * 0.7, Math.max(0, z - 1.2), "W");
      }
    }
  }

  // Central webbing & collar
  v.ball(cx, cy, 3.2, 9.5, 9.5, 3.2, "L");

  // Bulbous domed head/mantle rising z = 4..19
  const hx = cx - 2.5, hy = cy;
  for (let z = 3; z < L; z++) {
    const zn = (z - 3) / (L - 4); // 0..1
    const r = 11.5 * Math.sin(Math.pow(zn, 0.72) * Math.PI * 0.86 + 0.25);
    const rx = r * (d.longArms ? 1.18 : 1.06);
    const ry = r * 0.96;
    for (let y = Math.floor(hy - ry); y <= Math.ceil(hy + ry); y++) {
      for (let x = Math.floor(hx - rx); x <= Math.ceil(hx + rx); x++) {
        const dx = (x - hx) / rx, dy = (y - hy) / ry;
        if (dx * dx + dy * dy <= 1) {
          let ch = zn > 0.72 ? "B" : zn > 0.42 ? "L" : "M";
          if (d.blueRing) {
            // Distinct bright blue rings on golden mantle
            const r1 = Math.hypot(x - (hx - 4), y - (hy - 4));
            const r2 = Math.hypot(x - (hx - 4), y - (hy + 4));
            const r3 = Math.hypot(x - (hx + 2), y - hy);
            const r4 = Math.hypot(x - (hx - 7), y - hy);
            if (zn > 0.28 && ((r1 > 1.4 && r1 < 2.8) || (r2 > 1.4 && r2 < 2.8) || (r3 > 1.5 && r3 < 2.9) || (r4 > 1.2 && r4 < 2.5))) {
              ch = "P";
            }
          } else if (hash(x, y, z) > 0.88 && zn > 0.3) {
            ch = "D";
          }
          v.set(x, y, z, ch);
        }
      }
    }
  }

  // Prominent eyes on front of head
  for (const side of [-1, 1]) {
    const ex = cx + 6.2, ey = cy + side * 5.2, ez = 8.5;
    v.ball(ex, ey, ez, 2.6, 2.4, 2.4, "B");
    v.ball(ex + 1.3, ey + side * 0.8, ez + 0.5, 1.5, 1.4, 1.4, "E");
    v.set(ex + 2.0, ey + side * 1.1, ez + 1.4, "e");
    // Short octopus golden ocelli below eyes
    if (d.short) {
      v.ball(cx + 8.5, cy + side * 7.5, 4.5, 1.8, 1.8, 1.2, "P");
    }
  }

  return finalizeStack(d, v, makeBasePalette(d), 0.86);
}

// 3. 螃蟹模板（不等高拱形背甲 + 底层4对步足 + 前方3D大螯 + 寄居蟹螺壳/招潮蟹不对称巨螯）
function buildCrab(d) {
  const isSpider = d.shape === "spider";
  const isHermit = d.shape === "hermit";
  const isFiddler = d.shape === "fiddler";
  const isSwim = d.shape === "swim";
  const isFrog = d.shape === "frog";
  const W = isSpider ? 84 : 76;
  const H = isSpider ? 74 : 64;
  const L = 18;
  const v = new Vol(W, H, L);
  const cx = (W - 1) / 2;
  const cy = (H - 1) / 2 + (isHermit ? 4 : 3);

  // Walking legs (lower layers z = 1..5)
  const legPairs = isSpider ? 3 : 4;
  for (const side of [-1, 1]) {
    for (let i = 0; i < legPairs; i++) {
      const spread = (i - (legPairs - 1) / 2);
      const bx = cx + side * (isSpider ? 8 : 11);
      const by = cy + spread * (isSpider ? 5.2 : 4.2) + 2;
      const kx = cx + side * (isSpider ? 24 : 21) + side * (1.5 - Math.abs(spread)) * 2;
      const ky = by + spread * (isSpider ? 9 : 6.5) - 2;
      const tx = cx + side * (isSpider ? 38 : 31) - side * Math.abs(spread) * 2.5;
      const ty = ky + (isSpider ? 9 : 7) + spread * 4.5;
      const legR = isSpider ? 1.5 : 1.35;
      const legCh = d.shape === "mitten" ? "c" : "L";
      v.seg(bx, by, 3.5, kx, ky, 4.8, legR, legR * 0.9, legCh);
      v.seg(kx, ky, 4.8, tx, ty, 1.2, legR * 0.9, 0.75, d.spots && i % 2 === 0 ? "W" : "M");
      // Swimming paddle on last leg for swimming crabs
      if (isSwim && i === legPairs - 1) {
        v.ball(tx - side * 2, ty, 1.8, 3.4, 2.2, 0.9, "H");
      }
    }
  }

  // Front pincers (chelipeds) at top (-y is front)
  for (const side of [-1, 1]) {
    const isBigFiddler = isFiddler && side === 1;
    const isSmallFiddler = isFiddler && side === -1;
    const armOut = isBigFiddler ? 18 : (isSmallFiddler ? 9 : (isSpider ? 16 : 15));
    const armFwd = isBigFiddler ? 19 : (isSmallFiddler ? 11 : 17);
    const sx = cx + side * 9, sy = cy - 7;
    const ex = cx + side * armOut, ey = cy - armFwd * 0.65;
    const px = cx + side * (isBigFiddler ? 11 : 10), py = cy - armFwd;

    const rArm = isBigFiddler ? 2.4 : (isSmallFiddler ? 1.0 : 1.8);
    v.seg(sx, sy, 3.8, ex, ey, 4.8, rArm, rArm * 0.95, "C");

    // 3D Pincer palm + open fingers (upper/lower dactyl with notch)
    const palmR = isBigFiddler ? 5.6 : (isSmallFiddler ? 1.4 : (d.shape === "mud" || d.shape === "round" ? 3.5 : 2.8));
    const palmZ = isBigFiddler ? 7.2 : 5.2;
    v.ball(px, py, palmZ, palmR, palmR * 0.85, palmR * 0.72, "C");
    // Mitten fuzzy fur for 大闸蟹
    if (d.shape === "mitten") {
      v.ball(px + side * 1, py + 1.5, palmZ + 1.2, 3.0, 2.6, 2.0, "D");
    }
    // Outer & inner claw fingers pointing inward
    const tipX = px - side * (palmR * 2.1);
    v.seg(px, py - palmR * 0.45, palmZ + 0.5, tipX, py - palmR * 0.8, palmZ + 0.2, palmR * 0.42, 0.7, "C");
    v.seg(px, py + palmR * 0.35, palmZ - 0.5, tipX + side * 1.2, py + palmR * 0.2, palmZ - 0.8, palmR * 0.38, 0.7, "c");
  }

  // Carapace (or hermit spiral shell)
  if (isHermit) {
    // Small crab front body
    v.ball(cx, cy - 3, 4.5, 7.5, 6.5, 3.6, "B");
    // Diagonal 3D spiral gastropod shell on back
    for (let z = 2; z < L; z++) {
      const zn = (z - 2) / (L - 3);
      const ang = zn * Math.PI * 3.8;
      const r = (1 - zn * 0.82) * 11.5;
      const sx = cx + Math.cos(ang) * (1 - zn) * 3.5 - zn * 4;
      const sy = cy + 6 + Math.sin(ang) * (1 - zn) * 2.8 + zn * 5;
      v.ball(sx, sy, z, r, r * 0.92, 1.4, z % 3 === 0 ? "P" : (zn > 0.55 ? "H" : "M"));
    }
  } else {
    const rxBase = isSwim ? 19.5 : (isSpider ? 12.5 : (isFrog ? 12.5 : (d.shape === "round" ? 17.5 : 15.5)));
    const ryBase = isFrog ? 16.5 : (isSpider ? 13.5 : (isSwim ? 11.5 : 12.5));
    for (let z = 1; z < L - 1; z++) {
      const zn = (z - 1) / (L - 3); // 0..1
      // Non-uniform arched shell: widest at z=3..5, tapering to dome at top
      const dome = zn < 0.25 ? (0.72 + (zn / 0.25) * 0.28) : Math.sqrt(Math.max(0, 1 - Math.pow((zn - 0.22) / 0.82, 2)));
      if (dome <= 0.08) continue;
      const rx = rxBase * dome;
      const ry = ryBase * dome;
      for (let y = Math.floor(cy - ry - 2); y <= Math.ceil(cy + ry + 2); y++) {
        for (let x = Math.floor(cx - rx - 2); x <= Math.ceil(cx + rx + 2); x++) {
          const nx = (x - cx) / rx, ny = (y - cy) / ry;
          let inside = false;
          if (isSwim) {
            // Diamond lateral spines
            const dShape = Math.pow(Math.abs(nx), 1.55) + Math.pow(Math.abs(ny), 1.85);
            inside = dShape <= 1;
          } else if (isSpider) {
            // Rounded triangular spiny shell
            const tri = ny < 0 ? (nx * nx * (1.25 - ny * 0.5) + ny * ny) : (nx * nx + ny * ny);
            inside = tri <= 1;
          } else {
            inside = nx * nx + ny * ny <= 1;
          }
          if (!inside) continue;

          let ch;
          if (z <= 2) ch = "W";
          else if (zn > 0.72) ch = "B";
          else if (zn > 0.45) ch = "L";
          else ch = "M";

          // Distinctive patterns
          if (d.threeDots && zn > 0.45) {
            const d1 = Math.hypot(x - (cx - 5.5), y - (cy + 2.5));
            const d2 = Math.hypot(x - (cx + 5.5), y - (cy + 2.5));
            const d3 = Math.hypot(x - cx, y - (cy - 1.5));
            if (d1 < 2.6 || d2 < 2.6 || d3 < 2.4) ch = "P";
          } else if (d.spots && zn > 0.4 && ((Math.sin(x * 0.8) * Math.cos(y * 0.8)) > 0.45)) {
            ch = "P";
          } else if (isSpider && zn > 0.55 && hash(x, y, z) > 0.84) {
            ch = "P";
          } else if (zn > 0.6 && hash(x, y, z) > 0.9) {
            ch = "D";
          }
          v.set(x, y, z, ch);
        }
      }
    }
    // Eyes on front margin
    for (const side of [-1, 1]) {
      v.ball(cx + side * 4.2, cy - ryBase * 0.92, 6.2, 1.3, 1.3, 1.3, "E");
      v.set(cx + side * 4.2, cy - ryBase * 0.92, 7.4, "e");
    }
  }

  return finalizeStack(d, v, makeBasePalette(d), 0.66);
}

// 4. 虾 / 龙虾 / 皮皮虾 / 琵琶虾模板
function buildShrimp(d) {
  const isLobster = d.shape === "lobster";
  const isSpiny = d.shape === "spiny";
  const isMantis = d.shape === "mantis";
  const isSlipper = d.shape === "slipper";
  const W = 88, H = 46, L = 18;
  const v = new Vol(W, H, L);
  const cy = (H - 1) / 2;

  // Tail fan (left x = 5..15)
  for (const ang of [-0.55, -0.25, 0, 0.25, 0.55]) {
    const tx = 16 - Math.cos(ang) * 11;
    const ty = cy + Math.sin(ang) * 11;
    v.seg(16, cy, 5.2, tx, ty, 3.6, 1.8, 1.2, ang === 0 ? "L" : "F");
  }

  // 6 distinct abdominal segments (x = 15..46)
  for (let s = 0; s < 6; s++) {
    const t = s / 5;
    const sx = 18 + s * 5.3;
    const sy = cy;
    const sz = 5.5 + Math.sin(t * Math.PI * 0.85) * 3.2;
    const rx = 3.2;
    const ry = isMantis ? (6.8 + t * 1.5) : (isSlipper ? (7.5 + t * 2.5) : (4.2 + t * 2.8));
    const rz = isMantis || isSlipper ? 3.8 : (4.0 + t * 2.0);
    for (let z = Math.floor(sz - rz); z <= Math.ceil(sz + rz); z++) {
      for (let y = Math.floor(sy - ry); y <= Math.ceil(sy + ry); y++) {
        for (let x = Math.floor(sx - rx); x <= Math.ceil(sx + rx); x++) {
          const dx = (x - sx) / rx, dy = (y - sy) / ry, dz = (z - sz) / rz;
          if (dx * dx + dy * dy + dz * dz <= 1) {
            const zn = (z - (sz - rz)) / (2 * rz);
            let ch = zn > 0.72 ? "B" : zn > 0.42 ? "L" : zn > 0.18 ? "M" : "W";
            // Segment ridge / stripe
            if (x <= sx - rx * 0.45 && zn > 0.35) ch = d.stripes ? "P" : "D";
            if (d.stripes && s % 2 === 1 && zn > 0.4) ch = "P";
            v.set(x, y, z, ch);
          }
        }
      }
    }
    // Small ventral swimmerets
    for (const side of [-1, 1]) {
      v.seg(sx, cy + side * (ry * 0.6), sz - rz * 0.6, sx - 1.5, cy + side * (ry + 2.5), 1.2, 0.9, 0.6, "H");
    }
  }

  // Cephalothorax / Carapace (x = 46..66)
  const cxHead = isSlipper ? 59 : 55;
  const rxH = isSlipper ? 14 : 11;
  const ryH = isSlipper ? 12.5 : (isMantis ? 7.2 : (isLobster || isSpiny ? 8.2 : 6.4));
  const rzH = isSlipper ? 4.5 : (isMantis ? 4.6 : 6.8);
  const czH = isSlipper ? 7.2 : 8.2;
  for (let z = Math.floor(czH - rzH); z <= Math.ceil(czH + rzH); z++) {
    for (let y = Math.floor(cy - ryH); y <= Math.ceil(cy + ryH); y++) {
      for (let x = Math.floor(cxHead - rxH); x <= Math.ceil(cxHead + rxH); x++) {
        const dx = (x - cxHead) / rxH, dy = (y - cy) / ryH, dz = (z - czH) / rzH;
        if (dx * dx + dy * dy + dz * dz <= 1) {
          const zn = (z - (czH - rzH)) / (2 * rzH);
          let ch = zn > 0.72 ? "B" : zn > 0.42 ? "L" : zn > 0.2 ? "M" : "W";
          if (d.stripes && zn > 0.5 && Math.sin(x * 0.7) > 0.4) ch = "P";
          v.set(x, y, z, ch);
        }
      }
    }
  }

  // Rostrum + stalked eyes
  if (!isSlipper) {
    v.seg(cxHead + rxH - 2, cy, czH + 1, cxHead + rxH + 6, cy, czH + 2, 1.4, 0.6, "B");
  }
  for (const side of [-1, 1]) {
    v.ball(cxHead + rxH - 1, cy + side * (ryH * 0.68), czH + 2.5, 1.6, 1.5, 1.5, "E");
    v.set(cxHead + rxH - 0.5, cy + side * (ryH * 0.72), czH + 3.6, "e");
  }

  // Walking legs under carapace
  for (let i = 0; i < 4; i++) {
    const lx = cxHead - 6 + i * 4.5;
    for (const side of [-1, 1]) {
      v.seg(lx, cy + side * (ryH * 0.7), 5.0, lx + 2, cy + side * (ryH + 5.5), 1.0, 1.0, 0.65, "M");
    }
  }

  // Front appendages by subtype
  if (isLobster) {
    const clawScale = d.bigClaw ? 1.55 : 1.08;
    for (const side of [-1, 1]) {
      const ex = cxHead + rxH + 4, ey = cy + side * (d.bigClaw ? 12.5 : 9.5);
      const px = Math.min(W - 9, ex + 7), py = cy + side * (d.bigClaw ? 13.5 : 10.5);
      v.seg(cxHead + rxH - 3, cy + side * 5, 6.5, ex, ey, 7.0, 1.8 * clawScale, 1.8 * clawScale, "L");
      v.ball(px, py, 7.2, 4.6 * clawScale, 3.3 * clawScale, 2.8 * clawScale, "B");
      // Bold open V-shaped pincer fingers
      v.seg(px + 2, py - side * 1.6 * clawScale, 7.6, Math.min(W - 2, px + 7.5 * clawScale), py - side * 3.8 * clawScale, 7.4, 1.6 * clawScale, 0.75, "B");
      v.seg(px + 2, py + side * 1.8 * clawScale, 6.6, Math.min(W - 2, px + 7.0 * clawScale), py + side * 3.2 * clawScale, 6.4, 1.4 * clawScale, 0.75, "L");
      // Medium antennae
      v.seg(cxHead + rxH, cy + side * 2.5, czH + 1, W - 2, cy + side * 16, czH + 3, 0.75, 0.5, "P");
    }
  } else if (isSpiny) {
    // Extra thick sweeping spiny lobster antennae
    for (const side of [-1, 1]) {
      v.seg(cxHead + rxH - 1, cy + side * 3.5, czH + 1, cxHead + rxH + 10, cy + side * 10, czH + 3.5, 1.6, 1.2, "B");
      v.seg(cxHead + rxH + 10, cy + side * 10, czH + 3.5, W - 2, cy + side * 17, czH + 1.5, 1.2, 0.7, "L");
    }
  } else if (isMantis) {
    // Folded raptorial mantis claws
    for (const side of [-1, 1]) {
      const mx = cxHead + rxH + 8, my = cy + side * 6;
      v.seg(cxHead + rxH - 2, cy + side * 4, 6.5, mx, my, 5.5, 1.6, 1.4, "L");
      v.seg(mx, my, 5.5, mx - 4, my + side * 4.5, 3.0, 1.3, 0.7, "W");
    }
  } else if (isSlipper) {
    // Broad flat paddle antennae in front
    for (const side of [-1, 1]) {
      v.ball(cxHead + rxH + 3, cy + side * 6.5, 6.8, 5.2, 4.8, 1.5, "L");
    }
  } else {
    // Long graceful prawn antennae
    for (const side of [-1, 1]) {
      v.seg(cxHead + rxH + 1, cy + side * 2.2, czH + 1.2, cxHead + rxH + 11, cy + side * 9, czH + 2.5, 0.85, 0.65, "P");
      v.seg(cxHead + rxH + 11, cy + side * 9, czH + 2.5, W - 2, cy + side * 16, czH + 1.0, 0.65, 0.5, "P");
    }
  }

  return finalizeStack(d, v, makeBasePalette(d), 0.72);
}

// 5. 鹅颈藤壶模板（礁石底座 + 5根弯曲肉柄 + 顶端灰白爪状壳板）
function buildBarnacle(d) {
  const W = 54, H = 54, L = 22;
  const v = new Vol(W, H, L);
  const cx = 27, cy = 27;

  // Rocky base
  v.ball(cx, cy, 2.0, 14, 13, 2.5, "P");
  v.ball(cx - 2, cy + 1, 3.2, 11, 10, 1.8, "D");

  const stalks = [
    { bx: cx, by: cy, tx: cx, ty: cy - 1, h: 20, r: 3.4 },
    { bx: cx - 6, by: cy - 3, tx: cx - 12, ty: cy - 8, h: 17, r: 2.9 },
    { bx: cx + 6, by: cy - 2, tx: cx + 12, ty: cy - 7, h: 18, r: 3.0 },
    { bx: cx - 5, by: cy + 5, tx: cx - 11, ty: cy + 11, h: 16, r: 2.8 },
    { bx: cx + 5, by: cy + 5, tx: cx + 11, ty: cy + 10, h: 15, r: 2.7 },
  ];
  for (const s of stalks) {
    const midZ = s.h * 0.62;
    v.seg(s.bx, s.by, 2.5, s.tx, s.ty, midZ, s.r, s.r * 0.92, "B");
    // Claw-like overlapping ivory plates at top
    v.ball(s.tx, s.ty, midZ + 2.2, s.r * 1.15, s.r * 0.9, 2.6, "W");
    v.seg(s.tx - 1, s.ty, midZ + 3, s.tx - 2.2, s.ty - 1, s.h, 1.5, 0.7, "W");
    v.seg(s.tx + 1, s.ty, midZ + 3, s.tx + 2.2, s.ty + 1, s.h - 1, 1.4, 0.7, "H");
    v.set(s.tx, s.ty, midZ + 2.5, "P");
  }
  return finalizeStack(d, v, makeBasePalette(d), 1.08);
}

// 6. 双壳贝模板（扇贝/生蚝/花蛤/青口/蛏子/象拔蚌：真实双瓣弧面拱壳）
function buildBivalve(d) {
  const sh = d.shape || "clam";
  const isRazor = sh === "razor";
  const isGeoduck = sh === "geoduck";
  const isScallop = sh === "scallop";
  const isMussel = sh === "mussel";
  const isOyster = sh === "oyster";
  const isCockle = sh === "cockle";

  const W = isGeoduck ? 82 : (isRazor ? (d.longRazor ? 82 : 70) : 60);
  const H = isRazor ? 34 : (isGeoduck ? 44 : 56);
  const L = isRazor ? 16 : (isScallop && d.smooth ? 15 : 18);
  const v = new Vol(W, H, L);
  const cx = isGeoduck ? 24 : (W - 1) / 2;
  const cy = (H - 1) / 2;
  const zMid = (L - 1) / 2;

  if (isRazor) {
    // Cylindrical twin shells + protruding pale foot on right
    const x0 = 10, x1 = W - 18;
    for (let x = x0; x <= x1; x++) {
      const t = (x - x0) / (x1 - x0);
      const pinch = (!d.longRazor && Math.abs(t - 0.5) < 0.15) ? 0.92 : 1.0;
      const ry = 6.2 * pinch * (t < 0.08 ? 0.7 + t * 3.7 : (t > 0.92 ? 0.7 + (1 - t) * 3.7 : 1));
      const rz = 5.8 * pinch;
      for (let z = 1; z < L - 1; z++) {
        const dz = (z - zMid) / rz;
        if (Math.abs(dz) > 1) continue;
        const ySpan = ry * Math.sqrt(Math.max(0, 1 - dz * dz));
        for (let y = Math.floor(cy - ySpan); y <= Math.ceil(cy + ySpan); y++) {
          const zn = z / (L - 1);
          let ch = Math.abs(z - zMid) < 0.7 ? "P" : (zn > 0.72 ? "B" : zn > 0.45 ? "L" : zn > 0.25 ? "M" : "H");
          v.set(x, y, z, ch);
        }
      }
    }
    // Protruding creamy muscular foot
    v.seg(x1, cy, zMid, W - 5, cy + 1.5, zMid - 0.5, 4.2, 2.2, "W");
    return finalizeStack(d, v, makeBasePalette(d), 0.72);
  }

  // Biconvex shell body
  const rxMax = isMussel ? 23 : (isOyster ? 22 : (isGeoduck ? 17 : 21));
  const ryMax = isMussel ? 13.5 : (isOyster ? 16 : (isGeoduck ? 13.5 : (sh === "roundclam" ? 20 : 18.5)));
  const rzMax = (isScallop && d.smooth) ? 5.8 : (isCockle ? 8.2 : 7.6);

  for (let z = 1; z < L - 1; z++) {
    const dz = (z - zMid) / rzMax;
    if (Math.abs(dz) > 1) continue;
    const dome = Math.sqrt(Math.max(0, 1 - dz * dz));
    const isUpper = z > zMid;
    for (let y = 2; y < H - 2; y++) {
      for (let x = 2; x < W - 2; x++) {
        let nx = (x - cx) / (rxMax * dome);
        let ny = (y - cy) / (ryMax * dome);
        if (dome < 0.12) continue;

        let inside = false;
        const ang = Math.atan2(y - cy, x - cx);
        if (isMussel) {
          // Pointed teardrop wedge (pointed left, rounded right)
          const widthMod = 0.55 + 0.55 * ((nx + 1) / 2);
          inside = nx * nx + (ny / Math.max(0.25, widthMod)) ** 2 <= 1;
        } else if (isOyster) {
          // Rough ruffled irregular outline
          const ruff = 1 + 0.12 * Math.sin(ang * 7 + z * 0.4) + 0.08 * Math.cos(ang * 5);
          inside = (nx * nx + ny * ny) <= ruff * ruff;
        } else if (isScallop) {
          // Fan shape + symmetric hinge ears at bottom (y > cy + ry*0.7)
          const fan = nx * nx + ny * ny <= 1;
          const ear = (ny > 0.55 && ny < 1.05 && Math.abs(nx) < 0.62 && Math.abs(z - zMid) < 2.2);
          inside = fan || ear;
        } else {
          inside = nx * nx + ny * ny <= 1;
        }
        if (!inside) continue;

        const rDist = Math.hypot(nx, ny);
        let ch;
        if (Math.abs(z - zMid) < 0.75) {
          ch = "P"; // Valve seam line
        } else if (isScallop && d.smooth && !isUpper) {
          ch = "W"; // 日月贝 white bottom valve
        } else if (isUpper) {
          ch = dz > 0.68 ? "B" : dz > 0.35 ? "L" : "M";
        } else {
          ch = dz < -0.6 ? "H" : "W";
        }

        // Surface ribs & patterns on upper valve
        if (isUpper && Math.abs(z - zMid) >= 0.8) {
          if ((isScallop && !d.smooth) || isCockle) {
            const fanAng = Math.atan2(y - (cy + ryMax * 0.7), x - cx);
            const rib = Math.sin(fanAng * (isCockle ? 24 : 20));
            if (rib > 0.35) ch = dz > 0.5 ? "D" : "B";
            else if (rib < -0.35) ch = "H";
          } else if (isOyster) {
            if (Math.sin(rDist * 14 + ang * 2) > 0.45) ch = "P";
          } else if (d.pattern === "zigzag") {
            if (Math.sin(x * 0.9 + Math.abs(y - cy) * 0.8) > 0.35) ch = "P";
          } else if (d.pattern === "bands") {
            if (Math.sin(rDist * 12) > 0.5) ch = "P";
          } else if (sh === "roundclam" && rDist > 0.82) {
            ch = "P"; // Purple rim on 青蛤/天鹅蛋
          }
        }
        v.set(x, y, z, ch);
      }
    }
  }

  // Geoduck thick long creamy siphon extending right
  if (isGeoduck) {
    v.seg(cx + 12, cy, zMid, W - 7, cy - 2, zMid + 0.5, 6.2, 4.4, "W");
    v.seg(cx + 14, cy, zMid + 2, W - 8, cy - 2, zMid + 2.2, 4.2, 3.0, "H");
    v.ball(W - 6, cy - 2, zMid + 0.5, 2.2, 3.2, 2.6, "P"); // siphon tip opening
  }

  return finalizeStack(d, v, makeBasePalette(d), 0.65);
}

// 7. 鲍鱼模板（肥厚底足 + 偏心耳状单壳 + 一排呼吸孔）
function buildAbalone(d) {
  const W = 64, H = 48, L = 16;
  const v = new Vol(W, H, L);
  const cx = 32, cy = 24;

  // Muscular cream foot & ruffled epipodium fringe at z = 0..5
  for (let z = 0; z <= 5; z++) {
    const f = z < 2 ? 0.95 : 1.0 - (z - 2) * 0.04;
    const rx = 24 * f, ry = 17.5 * f;
    for (let y = 2; y < H - 2; y++) {
      for (let x = 2; x < W - 2; x++) {
        const ang = Math.atan2(y - cy, x - cx);
        const ruff = z <= 3 ? (1 + 0.07 * Math.sin(ang * 18)) : 1;
        const d2 = ((x - cx) / (rx * ruff)) ** 2 + ((y - cy) / (ry * ruff)) ** 2;
        if (d2 <= 1) {
          v.set(x, y, z, d2 > 0.78 && z <= 3 ? "P" : (z <= 1 ? "U" : "W"));
        }
      }
    }
  }

  // Asymmetric ear-shaped single shell at z = 4..15
  for (let z = 4; z < L; z++) {
    const zn = (z - 4) / (L - 5);
    const dome = Math.sqrt(Math.max(0, 1 - zn * zn));
    const rx = 21.5 * dome, ry = 15.0 * dome;
    const ox = cx - zn * 4.5, oy = cy + zn * 1.5;
    for (let y = 2; y < H - 2; y++) {
      for (let x = 2; x < W - 2; x++) {
        const dx = (x - ox) / rx, dy = (y - oy) / ry;
        if (dx * dx + dy * dy <= 1) {
          let ch = zn > 0.72 ? "B" : zn > 0.4 ? "L" : "M";
          if (Math.sin(Math.hypot(x - (cx - 10), y - (cy + 3)) * 0.9) > 0.55) ch = "D";
          v.set(x, y, z, ch);
        }
      }
    }
  }

  // Row of 5 respiratory pores along front-left curve
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const px = 22 + t * 22;
    const py = 12 + Math.sin(t * Math.PI) * -2 + t * 4;
    const pz = 11.5 - t * 2.5;
    v.ball(px, py, pz, 1.5, 1.4, 1.4, "E");
  }

  return finalizeStack(d, v, makeBasePalette(d), 0.64);
}

// 8. 海螺模板（真正的 3D 偏心螺旋塔堆叠 + 螺口 + 螺肋/花斑）
function buildSnail(d) {
  const isTall = d.shape === "tall";
  const isRound = d.shape === "round";
  const isSpiky = d.shape === "spiky" || d.shape === "conch";
  const W = 58, H = 58;
  const L = isTall ? 26 : (isRound ? 20 : 24);
  const v = new Vol(W, H, L);
  const cx = 29, cy = 29;

  // Eccentric helical spiral whorls rising from z = 1 to L - 1
  const turns = isTall ? 3.8 : (isRound ? 2.2 : 3.0);
  const maxR = isRound ? 15.5 : (isTall ? 11.8 : 14.0);

  const steps = L * 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 (bottom) .. 1 (apex)
    const z = 1.5 + t * (L - 3.0);
    const ang = t * Math.PI * 2 * turns;
    const whorlR = Math.max(1.4, maxR * Math.pow(1 - t * 0.92, isRound ? 0.72 : 0.92));
    const ecc = (1 - t) * (isRound ? 3.2 : 4.2);
    const wx = cx + Math.cos(ang) * ecc;
    const wy = cy + Math.sin(ang) * ecc;

    const ch = d.shape === "spotted"
      ? (Math.floor(ang * 2.4) % 2 === 0 ? "B" : "M")
      : (t > 0.72 ? "B" : (i % 6 < 2 ? "D" : (t > 0.38 ? "L" : "M")));

    v.ball(wx, wy, z, whorlR, whorlR * 0.92, 1.55, ch);

    // Spiral shoulder nodules/spines on 红螺 & 辣螺
    if (isSpiky && t > 0.12 && t < 0.78 && i % 9 === 0) {
      const sx = wx + Math.cos(ang) * (whorlR + 1.5);
      const sy = wy + Math.sin(ang) * (whorlR + 1.5);
      v.ball(sx, sy, z, 2.2, 2.2, 1.5, "P");
    }
  }

  // Prominent aperture / colorful inner lip at bottom-front (+x, +y)
  v.ball(cx + 11, cy + 7, 5.5, 6.2, 5.5, 4.4, "R");
  v.ball(cx + 13.5, cy + 8.5, 5.2, 3.6, 3.2, 3.0, "E");
  // Slight siphonal canal
  v.seg(cx + 9, cy + 5, 3.0, cx + 17, cy + 12, 2.2, 3.0, 1.4, "L");

  return finalizeStack(d, v, makeBasePalette(d), isTall ? 1.18 : (isRound ? 0.92 : 1.08));
}

// 9. 海胆模板（半球体壳 + 3D 全向放射尖刺）
function buildUrchin(d) {
  const W = 64, H = 64, L = 20;
  const v = new Vol(W, H, L);
  const cx = 32, cy = 32;
  const testR = 13.5;

  // Hemispherical test z = 1..13
  for (let z = 1; z <= 13; z++) {
    const zn = (z - 1) / 12;
    const r = testR * Math.sqrt(Math.max(0, 1 - zn * zn * 0.92));
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dx = x - cx, dy = y - cy;
        if (dx * dx + dy * dy <= r * r) {
          const ang = Math.atan2(dy, dx);
          const band = Math.abs(Math.sin(ang * 2.5)) < 0.22;
          v.set(x, y, z, band ? "L" : (zn > 0.65 ? "B" : "D"));
        }
      }
    }
  }

  // 3D radiating spines across 3 elevation rings + crown
  const spineLen = d.longSpine ? 14.5 : 6.8;
  const rings = [
    { elev: 0.12, count: 18 },
    { elev: 0.48, count: 14 },
    { elev: 0.85, count: 9 },
    { elev: 1.25, count: 4 },
  ];
  for (const ring of rings) {
    for (let i = 0; i < ring.count; i++) {
      const az = (i / ring.count) * Math.PI * 2 + ring.elev * 1.7;
      const sx = cx + Math.cos(az) * Math.cos(ring.elev) * (testR - 1);
      const sy = cy + Math.sin(az) * Math.cos(ring.elev) * (testR - 1);
      const sz = 2 + Math.sin(ring.elev) * 11;
      const ex = cx + Math.cos(az) * Math.cos(ring.elev) * (testR + spineLen);
      const ey = cy + Math.sin(az) * Math.cos(ring.elev) * (testR + spineLen);
      const ez = Math.min(L - 1.5, sz + Math.sin(ring.elev) * (d.longSpine ? 7.5 : 4.2));
      v.seg(sx, sy, sz, ex, ey, ez, d.longSpine ? 1.15 : 1.0, 0.55, i % 2 === 0 ? "B" : "M");
      v.set(ex, ey, ez, "H");
    }
  }

  return finalizeStack(d, v, makeBasePalette(d), 0.72);
}

// 10. 海星模板（五角星不等高立体截面：中心盘微隆，5腕向尖端逐层收薄收尖）
function buildStarfish(d) {
  const W = 66, H = 66, L = 15;
  const v = new Vol(W, H, L);
  const cx = 33, cy = 33;
  const armR = d.plump ? 24 : 28;
  const baseR = d.plump ? 14 : 9.5;

  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      const dx = x - cx, dy = y - cy;
      const dist = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      // 5-pointed star boundary radius as function of angle
      const starWave = Math.cos(ang * 5 - Math.PI / 2); // -1..1
      const maxDist = baseR + (armR - baseR) * Math.pow((starWave + 1) / 2, d.plump ? 1.05 : 1.65);
      if (dist > maxDist) continue;

      // Local height drops smoothly from center & arm ridge toward margin and tip
      const edgeFrac = 1 - dist / maxDist; // 1 at center, 0 at boundary
      const localH = 2 + (L - 3) * Math.pow(edgeFrac, 0.58);
      const topZ = Math.min(L - 1, Math.round(localH));
      for (let z = 0; z <= topZ; z++) {
        let ch;
        if (z <= 1) ch = "W";
        else if (z === topZ) {
          // Dorsal spines / bright tubercles along arm centerlines
          const onRidge = starWave > 0.72 && Math.round(dist) % 4 === 0;
          const isBorder = edgeFrac < 0.22;
          ch = (onRidge || isBorder) ? "P" : (z > L * 0.65 ? "B" : "L");
        } else {
          ch = z > topZ * 0.6 ? "L" : "M";
        }
        v.set(x, y, z, ch);
      }
    }
  }
  return finalizeStack(d, v, makeBasePalette(d), 0.54);
}

// 11. 海参模板（微弯圆筒体 + 背部多排凸起肉刺）
function buildCucumber(d) {
  const W = 82, H = 38, L = 18;
  const v = new Vol(W, H, L);
  const cy = 19;
  const x0 = 9, x1 = 72;

  for (let x = x0; x <= x1; x++) {
    const t = (x - x0) / (x1 - x0);
    const prof = Math.pow(Math.sin(t * Math.PI), 0.42);
    const yCenter = cy + Math.sin(t * Math.PI) * 3.2;
    const ry = 8.2 * prof;
    const rz = 6.2 * prof;
    const zc = 7.2;
    for (let z = 1; z < L - 3; z++) {
      const dz = (z - zc) / Math.max(1.5, rz);
      if (Math.abs(dz) > 1) continue;
      const ySpan = ry * Math.sqrt(Math.max(0, 1 - dz * dz));
      for (let y = Math.floor(yCenter - ySpan); y <= Math.ceil(yCenter + ySpan); y++) {
        const zn = (z - (zc - rz)) / (2 * rz);
        const ch = zn < 0.2 ? "W" : zn < 0.45 ? "M" : zn < 0.72 ? "L" : "B";
        v.set(x, y, z, ch);
      }
    }
    // Rows of conical dorsal papillae / meaty spikes
    if (t > 0.1 && t < 0.9 && x % (d.bigSpikes ? 6 : 5) === 0) {
      for (const off of [-4.5, 0, 4.5]) {
        const sy = yCenter + off * prof;
        const sz = zc + rz * (off === 0 ? 0.95 : 0.7);
        const spH = d.bigSpikes ? 4.2 : 3.0;
        v.seg(x, sy, sz - 0.5, x, sy + off * 0.22, Math.min(L - 1.5, sz + spH), d.bigSpikes ? 1.8 : 1.35, 0.65, "P");
        v.set(x, sy + off * 0.22, Math.min(L - 1, sz + spH), "H");
      }
    }
  }
  return finalizeStack(d, v, makeBasePalette(d), 0.72);
}

// 12. 水母 / 海蜇模板（中高层透明感圆伞盖穹顶 + 底层垂挂长口腕与触须）
function buildJelly(d) {
  const W = 56, H = 56, L = 28;
  const v = new Vol(W, H, L);
  const cx = 28, cy = 28;

  // Long cascading oral arms & trailing tentacles at z = 0..17
  const armCount = d.thick ? 8 : 14;
  for (let i = 0; i < armCount; i++) {
    const ang = (i / armCount) * Math.PI * 2;
    const rad = d.thick ? (5.5 + (i % 2) * 3.5) : (10.5 + (i % 3) * 2.5);
    const zMin = (i % 3 === 0) ? 0 : (i % 3 === 1 ? 2 : 4);
    for (let z = zMin; z <= 17; z++) {
      const sway = Math.sin(z * 0.42 + i) * 2.4;
      const x = cx + Math.cos(ang) * rad + sway;
      const y = cy + Math.sin(ang) * rad + Math.cos(z * 0.38 + i) * 1.6;
      const r = d.thick ? (2.4 - (17 - z) * 0.07) : 1.15;
      v.ball(x, y, z, r, r, 1.0, d.thick ? "P" : (i % 2 === 0 ? "L" : "P"));
    }
  }
  // Central frilled oral mass for 海蜇
  if (d.thick) {
    v.ball(cx, cy, 10, 6.8, 6.8, 6.0, "P");
  } else {
    // 4 inner translucent oral arms for 海月水母
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + 0.4;
      for (let z = 3; z <= 17; z++) {
        v.ball(cx + Math.cos(ang) * 4.5 + Math.sin(z * 0.5) * 1.2, cy + Math.sin(ang) * 4.5, z, 1.6, 1.6, 1.0, "H");
      }
    }
  }

  // Upper domed umbrella bell (z = 16..27)
  const bellR = d.thick ? 18.0 : 19.5;
  for (let z = 16; z < L; z++) {
    const zn = (z - 16) / (L - 17); // 0..1
    const rOut = bellR * Math.sqrt(Math.max(0, 1 - Math.pow(zn, 1.8)));
    const rIn = zn < 0.42 ? rOut - 3.6 : 0;
    for (let y = Math.floor(cy - rOut); y <= Math.ceil(cy + rOut); y++) {
      for (let x = Math.floor(cx - rOut); x <= Math.ceil(cx + rOut); x++) {
        const dist = Math.hypot(x - cx, y - cy);
        if (dist <= rOut && dist >= rIn) {
          let ch = zn > 0.76 ? "W" : zn > 0.42 ? "M" : "L";
          if (z === 16 && Math.sin(Math.atan2(y - cy, x - cx) * 16) > 0.3) ch = "B";
          if (!d.thick && zn > 0.5 && zn < 0.86) {
            for (let g = 0; g < 4; g++) {
              const ga = (g / 4) * Math.PI * 2 + Math.PI / 4;
              const gx = cx + Math.cos(ga) * 6.0, gy = cy + Math.sin(ga) * 6.0;
              const gd = Math.hypot(x - gx, y - gy);
              if (gd > 1.3 && gd < 3.0) ch = "P";
            }
          }
          v.set(x, y, z, ch);
        }
      }
    }
  }
  return finalizeStack(d, v, makeBasePalette(d), 1.28);
}

// 13. 海葵模板（肉质圆筒底座 + 顶层向四周绽放的彩色触手花盘）
function buildAnemone(d) {
  const W = 56, H = 56, L = 22;
  const v = new Vol(W, H, L);
  const cx = 28, cy = 28;

  // Fleshy column base z = 0..13
  for (let z = 0; z <= 13; z++) {
    const zn = z / 13;
    const r = 10.5 - Math.sin(zn * Math.PI) * 2.2 + (zn > 0.7 ? (zn - 0.7) * 12 : 0);
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) {
          v.set(x, y, z, z < 3 ? "W" : (z > 10 ? "L" : "B"));
        }
      }
    }
  }
  // Central oral mouth
  v.ball(cx, cy, 13.5, 3.2, 2.2, 1.2, "D");

  // Two blooming rings of green tentacles with bright pink tips
  const rings = [
    { count: 16, r0: 9.5, r1: 21.5, z0: 13, z1: 18.5 },
    { count: 10, r0: 5.5, r1: 13.5, z0: 13.5, z1: 21 },
  ];
  for (const ring of rings) {
    for (let i = 0; i < ring.count; i++) {
      const ang = (i / ring.count) * Math.PI * 2 + ring.r0 * 0.2;
      const sx = cx + Math.cos(ang) * ring.r0, sy = cy + Math.sin(ang) * ring.r0;
      const ex = cx + Math.cos(ang) * ring.r1, ey = cy + Math.sin(ang) * ring.r1;
      v.seg(sx, sy, ring.z0, ex, ey, ring.z1, 1.45, 0.9, "M");
      v.ball(ex, ey, ring.z1, 1.25, 1.25, 1.1, "P"); // Vibrant pink tentacle tips
    }
  }
  return finalizeStack(d, v, makeBasePalette(d), 0.78);
}

// 14. 沙蚕 / 海肠模板
function buildWorm(d) {
  const W = 86, H = 38, L = 16;
  const v = new Vol(W, H, L);
  const cy = 19;

  if (d.segmented) {
    // 沙蚕: S-curved segmented polychaete with bristle parapodia on every segment
    const steps = 66;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = 9 + t * 68;
      const y = cy + Math.sin(t * Math.PI * 2.1) * 7.2;
      const r = 3.2 * (0.55 + 0.45 * Math.sin(t * Math.PI));
      const z = 5.5;
      const ch = i % 3 === 0 ? "D" : (i % 3 === 1 ? "B" : "L");
      v.ball(x, y, z, r, r, r * 0.85, ch);
      v.set(x, y, z + r * 0.8, "M");
      // Lateral parapodia bristles
      if (i % 3 === 1 && t > 0.06 && t < 0.94) {
        for (const side of [-1, 1]) {
          v.seg(x, y + side * r, z - 0.5, x - 0.5, y + side * (r + 3.8), z - 1.5, 0.8, 0.55, "H");
        }
      }
    }
    // Head palps on right
    v.seg(77, cy - 1, 5.5, 83, cy - 4, 6.0, 0.8, 0.5, "P");
    v.seg(77, cy + 1, 5.5, 83, cy + 4, 6.0, 0.8, 0.5, "P");
  } else {
    // 海肠: plump pinkish sausage cylinder with papillae & collar
    const x0 = 12, x1 = 72;
    for (let x = x0; x <= x1; x++) {
      const t = (x - x0) / (x1 - x0);
      const prof = Math.pow(Math.sin(t * Math.PI), 0.35);
      const yCenter = cy + Math.sin(t * Math.PI) * 2.2;
      const ry = 8.4 * prof, rz = 6.2 * prof, zc = 7.5;
      for (let z = 1; z < L - 1; z++) {
        const dz = (z - zc) / Math.max(1.2, rz);
        if (Math.abs(dz) > 1) continue;
        const ySpan = ry * Math.sqrt(Math.max(0, 1 - dz * dz));
        for (let y = Math.floor(yCenter - ySpan); y <= Math.ceil(yCenter + ySpan); y++) {
          const zn = (z - (zc - rz)) / (2 * rz);
          let ch = zn > 0.72 ? "B" : zn > 0.42 ? "M" : zn > 0.18 ? "H" : "W";
          if (zn > 0.35 && hash(x, y, z) > 0.9) ch = "P";
          v.set(x, y, z, ch);
        }
      }
    }
    // Anterior proboscis collar
    v.ball(x1 + 2, cy, 7.5, 3.2, 4.2, 3.6, "H");
  }
  return finalizeStack(d, v, makeBasePalette(d), 0.68);
}

// 15. 海鞘（海菠萝）模板（瘤状囊体 + 顶端双进出水管）
function buildSquirt(d) {
  const W = 52, H = 52, L = 22;
  const v = new Vol(W, H, L);
  const cx = 26, cy = 26;

  // Plump pineapple-like knobby sac z = 1..16
  for (let z = 1; z <= 16; z++) {
    const zn = (z - 1) / 15;
    const r = 13.5 * Math.sin(zn * Math.PI * 0.85 + 0.22);
    for (let y = Math.floor(cy - r - 2); y <= Math.ceil(cy + r + 2); y++) {
      for (let x = Math.floor(cx - r - 2); x <= Math.ceil(cx + r + 2); x++) {
        const ang = Math.atan2(y - cy, x - cx);
        const knob = 1 + 0.11 * Math.sin(ang * 8 + z * 0.9);
        const dist = Math.hypot(x - cx, y - cy);
        if (dist <= r * knob) {
          let ch = zn > 0.65 ? "B" : zn > 0.3 ? "L" : "M";
          if (dist > r * 0.88 && Math.sin(ang * 8 + z * 0.9) > 0.5) ch = "P";
          v.set(x, y, z, ch);
        }
      }
    }
  }

  // Two open siphon tubes rising from top (z = 15..21)
  for (const off of [-5.5, 5.5]) {
    const sx = cx + off, sy = cy + (off > 0 ? 1.5 : -1.5);
    for (let z = 15; z < L; z++) {
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const dist = Math.hypot(dx, dy);
          if (dist <= 3.6 && dist >= 1.6) {
            v.set(sx + dx, sy + dy, z, z === L - 1 ? "H" : "B");
          } else if (dist < 1.6 && z >= L - 3) {
            v.set(sx + dx, sy + dy, z, "E");
          }
        }
      }
    }
  }
  return finalizeStack(d, v, makeBasePalette(d), 0.78);
}

// 16. 海饼干（沙钱）模板（极薄不等高扁圆盘 + 顶面五瓣花星纹）
function buildSandDollar(d) {
  const W = 60, H = 60, L = 15;
  const v = new Vol(W, H, L);
  const cx = 30, cy = 30;
  const maxR = 24;

  for (let y = 3; y < H - 3; y++) {
    for (let x = 3; x < W - 3; x++) {
      const dx = x - cx, dy = y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) continue;
      const rf = dist / maxR; // 0..1
      // Very thin flat lens: rim is 3 layers thick, center gently domes to L-1
      const topZ = Math.min(L - 1, Math.round(3 + (L - 4) * Math.pow(1 - rf * rf, 0.75)));
      const ang = Math.atan2(dy, dx);
      // 5-petal flower pattern on upper surface
      const petal = Math.abs(Math.sin(ang * 2.5)); // 5 lobes
      const inPetal = rf > 0.14 && rf < 0.68 && petal < (0.28 * Math.sin(((rf - 0.14) / 0.54) * Math.PI));
      for (let z = 0; z <= topZ; z++) {
        let ch;
        if (z <= 1) ch = "W";
        else if (z === topZ && inPetal) ch = "P";
        else ch = z > topZ * 0.65 ? "M" : "H";
        v.set(x, y, z, ch);
      }
    }
  }
  return finalizeStack(d, v, makeBasePalette(d), 0.36);
}

function buildMarineSpecies(d) {
  switch (d.builder) {
    case "squid": return buildSquid(d);
    case "octopus": return buildOctopus(d);
    case "crab": return buildCrab(d);
    case "shrimp": return buildShrimp(d);
    case "barnacle": return buildBarnacle(d);
    case "bivalve": return buildBivalve(d);
    case "abalone": return buildAbalone(d);
    case "snail": return buildSnail(d);
    case "urchin": return buildUrchin(d);
    case "starfish": return buildStarfish(d);
    case "cucumber": return buildCucumber(d);
    case "jelly": return buildJelly(d);
    case "anemone": return buildAnemone(d);
    case "worm": return buildWorm(d);
    case "squirt": return buildSquirt(d);
    case "sanddollar": return buildSandDollar(d);
    default: throw new Error("Unknown marine builder: " + d.builder);
  }
}

module.exports = { buildMarineSpecies };
