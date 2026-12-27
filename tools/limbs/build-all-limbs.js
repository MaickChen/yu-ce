#!/usr/bin/env node
// Phase 2: Batch-upgrade ALL 54 multi-limb & tentacle species in stack-data.js
// 100% idempotent via orig-all-limbs.json backup (merges orig-5.json for Phase 1 samples).
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const kit = require("./limb-kit");

const REPO = path.resolve(__dirname, "../..");
const STACK_PATH = path.join(REPO, "stack-data.js");
const ORIG5_PATH = path.join(__dirname, "orig-5.json");
const ORIG_ALL_PATH = path.join(__dirname, "orig-all-limbs.json");

// Target species grouped cleanly (54 total)
const TARGETS = {
  crab: [
    "sanyousuozi", "huaxie", "sandianxie", "qingxie", "dazhaxie", "mianbaoxie",
    "diwangxie", "xuexie", "zhenbaoxie", "shitouxie", "xuxie", "jijuxie",
    "zhaochao", "huaxixie", "gaojiaoxie", "xuerenxie",
  ],
  frog: ["niuwa", "qingwa", "chanchu"],
  octopus: ["zhenshao", "duanshao", "changshao", "lanhuanzhangyu"],
  bellCephalopod: ["xixuewuzei", "xiaofeixiang"],
  squid: [
    "youyu", "ruansi", "xiaoguan", "jinwuzei", "wuzhenwuzei", "hubanwuzei",
    "erwuzei", "yinghuoyou", "dawangwuzei", "suanjiangyou",
  ],
  shrimp: [
    "pipixia", "fuguixia", "duixia", "nanmeibai", "heihuxia", "jiujiexia",
    "jiweixia", "beijitianxia", "xiaolongxia", "boshidunlongxia", "aolong",
    "qinglongxia", "pipaxia", "hongmoxia", "qingxia", "luoshizhaoxia",
    "heikexia", "aoxiadanshui", "taihubai",
  ],
};

const ALL_IDS = [
  ...TARGETS.crab,
  ...TARGETS.frog,
  ...TARGETS.octopus,
  ...TARGETS.bellCephalopod,
  ...TARGETS.squid,
  ...TARGETS.shrimp,
];

function loadStacks() {
  const ctx = {};
  ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
  vm.runInNewContext(fs.readFileSync(STACK_PATH, "utf8"), ctx);
  return ctx.YUCE_STACKS;
}

// Measure solid voxel core (columns with z-depth >= minDepth)
function measureCore(slices, minDepth, yBandHalf) {
  const L = slices.length, H = slices[0].length, W = slices[0][0].length;
  let x0 = W, x1 = -1, y0 = H, y1 = -1, z0 = L, z1 = -1;
  let sumX = 0, sumY = 0, cnt = 0;
  const yLo = yBandHalf ? Math.max(0, Math.floor(H / 2 - yBandHalf)) : 0;
  const yHi = yBandHalf ? Math.min(H - 1, Math.ceil(H / 2 + yBandHalf)) : H - 1;
  for (let y = yLo; y <= yHi; y++) {
    for (let x = 0; x < W; x++) {
      let zc = 0, zLo = L, zHi = -1;
      for (let z = 0; z < L; z++) {
        if (slices[z][y][x] !== ".") {
          zc++;
          if (z < zLo) zLo = z;
          if (z > zHi) zHi = z;
        }
      }
      if (zc >= minDepth) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (zLo < z0) z0 = zLo; if (zHi > z1) z1 = zHi;
        sumX += x; sumY += y; cnt++;
      }
    }
  }
  if (cnt === 0) return { x0: 0, x1: W - 1, y0: 0, y1: H - 1, z0: 0, z1: L - 1, cx: W / 2, cy: H / 2, rx: W / 4, ry: H / 4 };
  return {
    x0, x1, y0, y1, z0, z1,
    cx: sumX / cnt,
    cy: sumY / cnt,
    rx: Math.max(4, (x1 - x0) / 2),
    ry: Math.max(4, (y1 - y0) / 2),
  };
}

// ---------- Specialized segment builders ----------

function makePincerSeg(len, rBase, rTip, opts) {
  opts = opts || {};
  const w = Math.ceil(len) + Math.ceil(rBase) * 2 + 6;
  const h = Math.ceil(rBase) * 2 + 7;
  const pivX = Math.ceil(rBase) + 2;
  const pivY = Math.floor(h / 2);
  const g = kit.createGrid(w, h);
  kit.drawCapsule(g, pivX, pivY, pivX + Math.round(len * 0.56), pivY, rBase, rBase * 1.15, "a", "c");
  // Upper & lower pincer jaws
  const jx0 = pivX + Math.round(len * 0.48);
  const jx1 = pivX + Math.round(len);
  const spread = Math.max(1.5, rBase * 0.72);
  kit.drawCapsule(g, jx0, pivY - 1, jx1, pivY - spread, rBase * 0.62, Math.max(0.7, rTip), "b", "c");
  kit.drawCapsule(g, jx0, pivY + 1, jx1, pivY + spread * 0.85, rBase * 0.58, Math.max(0.7, rTip), "a", "c");
  // Highlight tip
  kit.drawCapsule(g, jx1, pivY - spread, jx1, pivY - spread, Math.max(0.6, rTip), Math.max(0.6, rTip), "d", null);
  return {
    width: w, height: h, pivotX: pivX, pivotY: pivY,
    tipX: jx1, tipY: pivY, bendAmp: opts.bendAmp || 0.16, phaseLag: 0.4,
    grid: g.map((r) => r.join("")),
  };
}

function makeWebbedFootSeg(len, rRoot, rFoot) {
  const w = Math.ceil(len) + Math.ceil(rFoot) * 2 + 4;
  const h = Math.ceil(rFoot) * 2 + 5;
  const pivX = Math.ceil(rRoot) + 2;
  const pivY = Math.floor(h / 2);
  const tipX = pivX + Math.round(len);
  const g = kit.createGrid(w, h);
  // Lower leg bone
  kit.drawCapsule(g, pivX, pivY, pivX + Math.round(len * 0.62), pivY, rRoot, rRoot * 0.8, "a", "c");
  // 3 webbed toes fanning out
  const fx = pivX + Math.round(len * 0.58);
  kit.drawCapsule(g, fx, pivY, tipX, pivY - rFoot * 0.85, 1.0, 0.75, "d", "c");
  kit.drawCapsule(g, fx, pivY, tipX + 1, pivY, 1.1, 0.8, "b", "c");
  kit.drawCapsule(g, fx, pivY, tipX, pivY + rFoot * 0.85, 1.0, 0.75, "d", "c");
  return {
    width: w, height: h, pivotX: pivX, pivotY: pivY,
    tipX: tipX + 1, tipY: pivY, bendAmp: 0, phaseLag: 0,
    grid: g.map((r) => r.join("")),
  };
}

function makePaddleSeg(len, rRoot, rPad) {
  const w = Math.ceil(len) + Math.ceil(rPad) * 2 + 4;
  const h = Math.ceil(rPad) * 2 + 5;
  const pivX = Math.ceil(rRoot) + 2;
  const pivY = Math.floor(h / 2);
  const tipX = pivX + Math.round(len);
  const g = kit.createGrid(w, h);
  kit.drawCapsule(g, pivX, pivY, pivX + Math.round(len * 0.45), pivY, rRoot, rRoot * 0.9, "a", "c");
  kit.drawCapsule(g, pivX + Math.round(len * 0.45), pivY, tipX, pivY, rPad, rPad * 0.85, "b", "c");
  return {
    width: w, height: h, pivotX: pivX, pivotY: pivY,
    tipX, tipY: pivY, bendAmp: 0.34, phaseLag: 0.65,
    grid: g.map((r) => r.join("")),
  };
}

function makeClubTentacleSeg(len, rRoot, rClub) {
  const w = Math.ceil(len) + Math.ceil(rClub) * 2 + 5;
  const h = Math.ceil(rClub) * 2 + 5;
  const pivX = Math.ceil(rRoot) + 2;
  const pivY = Math.floor(h / 2);
  const tipX = pivX + Math.round(len);
  const g = kit.createGrid(w, h);
  // Slender stalk -> flared clubbed tip -> pointed end
  kit.drawCapsule(g, pivX, pivY, pivX + Math.round(len * 0.65), pivY, rRoot, Math.max(0.7, rRoot * 0.7), "a", "c");
  kit.drawCapsule(g, pivX + Math.round(len * 0.64), pivY, pivX + Math.round(len * 0.88), pivY, rClub, rClub * 0.92, "b", "c");
  kit.drawCapsule(g, pivX + Math.round(len * 0.88), pivY, tipX, pivY, rClub * 0.7, 0.7, "d", "c");
  return {
    width: w, height: h, pivotX: pivX, pivotY: pivY,
    tipX, tipY: pivY, bendAmp: 0.56, phaseLag: 1.05,
    grid: g.map((r) => r.join("")),
  };
}

function paintBlueRingsOnSeg(seg, count) {
  // Paint vivid blue ring spots (color 'd' with dark halo 'c') on lanhuanzhangyu tentacles
  const g = seg.grid.map((r) => r.split(""));
  const h = g.length, w = g[0].length;
  const dx = seg.tipX - seg.pivotX;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.6) / (count + 0.4);
    const rx = Math.round(seg.pivotX + dx * t);
    const ry = seg.pivotY;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const y = ry + oy, x = rx + ox;
        if (y >= 0 && y < h && x >= 0 && x < w && g[y][x] !== ".") {
          if (ox === 0 && oy === 0) g[y][x] = "d";
          else if (Math.abs(ox) + Math.abs(oy) === 1) g[y][x] = "c";
        }
      }
    }
  }
  seg.grid = g.map((r) => r.join(""));
  return seg;
}

// ---------- Per-group builders ----------

function buildCrab(st, origSlices) {
  const id = st.id;
  const W = st.width, H = st.height, L = origSlices.length;

  // Special case: jijuxie (寄居蟹 — hermit crab) — keep spiral shell 100% intact!
  if (id === "jijuxie") {
    const trimmed = kit.filterSlices(origSlices, (x, y) => x <= 37 && y >= 18 && y <= 38);
    st.slices = trimmed;
    const pal = kit.deriveLimbPalette(st, { bodyColor: "#d95b38", tipColor: "#f2c89b" });
    const zMid = 9;
    const parts = [];
    // 4 articulated front walking legs emerging from shell opening (x = 36..38)
    const legSpecs = [
      { side: -1, y: 23, ang: -0.62, g: 0 },
      { side: -1, y: 26, ang: -0.32, g: 1 },
      { side:  1, y: 31, ang:  0.32, g: 0 },
      { side:  1, y: 34, ang:  0.62, g: 1 },
    ];
    legSpecs.forEach((sp, i) => {
      parts.push({
        id: "leg_" + i, kind: "leg", side: sp.side, group: sp.g,
        anchorX: 36.5, anchorY: sp.y, anchorZ: zMid - 1,
        restAngle: sp.ang, sweepAmp: 0.34, phaseOffset: i * 0.6,
        segments: [
          kit.makeCapsuleSeg(8, 1.4, 1.1, { ch: "a", edgeCh: "c" }),
          kit.makeCapsuleSeg(8, 1.1, 0.75, { ch: "b", edgeCh: "c", tipDot: "d", bendAmp: 0.32 }),
        ],
      });
    });
    // 2 articulated front pincers (right claw slightly larger like real hermit crabs!)
    parts.push({
      id: "claw_l", kind: "claw", side: -1, group: 0,
      anchorX: 37.5, anchorY: 25.5, anchorZ: zMid,
      restAngle: -0.18, sweepAmp: 0.16, phaseOffset: 0.2,
      segments: [
        kit.makeCapsuleSeg(6, 1.5, 1.3, { ch: "a", edgeCh: "c" }),
        makePincerSeg(8, 1.7, 0.85, { bendAmp: 0.16 }),
      ],
    });
    parts.push({
      id: "claw_r", kind: "claw", side: 1, group: 1,
      anchorX: 37.5, anchorY: 30.5, anchorZ: zMid,
      restAngle: 0.18, sweepAmp: 0.16, phaseOffset: 1.8,
      segments: [
        kit.makeCapsuleSeg(7, 1.7, 1.5, { ch: "a", edgeCh: "c" }),
        makePincerSeg(10, 2.1, 0.9, { bendAmp: 0.18 }),
      ],
    });
    st.limbs = { mode: "crab", palette: pal, parts };
    return;
  }

  // Standard crabs: measure solid carapace core
  const core = measureCore(origSlices, 6);
  const cx = core.cx, cy = core.cy;
  // Slightly tighten rx/ry so old fused leg roots are cleanly trimmed away
  const rx = Math.max(10, core.rx * 0.92);
  const ry = Math.max(10, core.ry * 0.92);
  const zMid = Math.round((core.z0 + core.z1) / 2);

  st.slices = kit.filterSlices(origSlices, (x, y) => {
    const dx = (x - cx) / (rx * 1.06);
    const dy = (y - cy) / (ry * 1.06);
    return dx * dx + dy * dy <= 1.0;
  });

  const pal = kit.deriveLimbPalette(st);
  const isLongLeg = ["diwangxie", "xuexie", "gaojiaoxie", "xuerenxie"].includes(id);
  const isSwimmer = ["sanyousuozi", "huaxie", "sandianxie", "qingxie"].includes(id);
  const isFiddler = id === "zhaochao";
  const isBulky = ["mianbaoxie", "shitouxie", "zhenbaoxie"].includes(id);

  const legL1 = isLongLeg ? 13 : isBulky ? 8.5 : 10;
  const legL2 = isLongLeg ? 14 : isBulky ? 9.0 : 10.5;
  const legR1 = isLongLeg ? 1.35 : isBulky ? 1.75 : 1.55;
  const legR2 = isLongLeg ? 1.05 : isBulky ? 1.35 : 1.15;

  const parts = [];
  // 4 pairs of walking legs (back-to-front along left/right carapace flanks)
  const pairFracs = [-0.62, -0.22, 0.20, 0.58];
  const pairAngles = [2.25, 1.88, 1.48, 1.08]; // radians from +x on +y side (mirrored on -y)
  for (let side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const fx = pairFracs[i];
      const ax = cx + fx * rx * 0.85;
      const edgeY = Math.sqrt(Math.max(0.15, 1 - (fx * 0.85) ** 2)) * ry * 0.92;
      const ay = cy + side * edgeY;
      const restAng = side * pairAngles[i];
      const isRearPaddle = isSwimmer && i === 0;
      const grp = (i + (side === 1 ? 1 : 0)) % 2;
      parts.push({
        id: `leg_${side < 0 ? "l" : "r"}_${i}`,
        kind: "leg",
        side,
        group: grp,
        anchorX: Number(ax.toFixed(1)),
        anchorY: Number(ay.toFixed(1)),
        anchorZ: Math.max(2, zMid - 1),
        restAngle: Number(restAng.toFixed(3)),
        sweepAmp: isLongLeg ? 0.32 : 0.36,
        phaseOffset: i * 0.55 + (side === 1 ? 0.3 : 0),
        segments: [
          kit.makeCapsuleSeg(legL1, legR1, legR2, { ch: "a", edgeCh: "c" }),
          isRearPaddle
            ? makePaddleSeg(legL2, legR2, 2.3)
            : kit.makeCapsuleSeg(legL2, legR2, 0.7, { ch: "b", edgeCh: "c", tipDot: "d", bendAmp: 0.34 }),
        ],
      });
    }
  }

  // 2 front articulated pincer claws
  for (let side of [-1, 1]) {
    const giant = isFiddler && side === 1;
    const ax = cx + rx * 0.82;
    const ay = cy + side * ry * 0.56;
    const cLen1 = giant ? 10 : isBulky ? 8.5 : 8;
    const cLen2 = giant ? 16 : isBulky ? 11.5 : 10;
    const cRad = giant ? 2.8 : isBulky ? 2.25 : 1.9;
    parts.push({
      id: `claw_${side < 0 ? "l" : "r"}`,
      kind: "claw",
      side,
      group: side < 0 ? 0 : 1,
      anchorX: Number(ax.toFixed(1)),
      anchorY: Number(ay.toFixed(1)),
      anchorZ: zMid,
      restAngle: Number((side * 0.38).toFixed(3)),
      sweepAmp: giant ? 0.22 : 0.16,
      phaseOffset: side < 0 ? 0.2 : 1.9,
      segments: [
        kit.makeCapsuleSeg(cLen1, cRad * 0.85, cRad * 0.78, { ch: "a", edgeCh: "c" }),
        makePincerSeg(cLen2, cRad, 0.85, { bendAmp: 0.18 }),
      ],
    });
  }

  st.limbs = { mode: "crab", palette: pal, parts };
}

function buildFrog(st, origSlices) {
  const id = st.id;
  const core = measureCore(origSlices, 6);
  const cx = core.cx, cy = core.cy;
  const rx = Math.max(10, core.rx * 0.92);
  const ry = Math.max(7, core.ry * 0.78);
  const zMid = Math.round((core.z0 + core.z1) / 2);

  // Keep clean oval torso + head, trimming fused static limbs
  st.slices = kit.filterSlices(origSlices, (x, y) => {
    const dx = (x - cx) / (rx * 1.06);
    const dy = (y - cy) / (ry * 1.06);
    return dx * dx + dy * dy <= 1.0;
  });

  const isToad = id === "chanchu";
  const isBullfrog = id === "niuwa";
  const pal = kit.deriveLimbPalette(st, isToad ? { tipColor: "#c8a97e" } : undefined);

  const parts = [];
  for (let side of [-1, 1]) {
    // Powerful 2-segment webbed hind leg
    parts.push({
      id: `hind_${side < 0 ? "l" : "r"}`,
      kind: "hindleg",
      side,
      group: 0,
      anchorX: Number((cx - rx * 0.65).toFixed(1)),
      anchorY: Number((cy + side * ry * 0.76).toFixed(1)),
      anchorZ: Math.max(2, zMid - 1),
      restAngle: Number((side * 2.38).toFixed(3)),
      sweepAmp: 0.42,
      extendAmp: isToad ? 0.12 : 0.18,
      phaseOffset: 0,
      segments: [
        kit.makeCapsuleSeg(isBullfrog ? 12 : isToad ? 9.5 : 11, isBullfrog ? 2.4 : 2.1, 1.6, { ch: "a", edgeCh: "c" }),
        makeWebbedFootSeg(isBullfrog ? 13 : isToad ? 10 : 12, 1.5, isBullfrog ? 2.9 : 2.5),
      ],
    });
    // Articulated foreleg
    parts.push({
      id: `fore_${side < 0 ? "l" : "r"}`,
      kind: "foreleg",
      side,
      group: 1,
      anchorX: Number((cx + rx * 0.46).toFixed(1)),
      anchorY: Number((cy + side * ry * 0.82).toFixed(1)),
      anchorZ: Math.max(2, zMid - 1),
      restAngle: Number((side * 1.15).toFixed(3)),
      sweepAmp: 0.28,
      phaseOffset: 0.4,
      segments: [
        kit.makeCapsuleSeg(isBullfrog ? 7.5 : 6.5, 1.6, 1.25, { ch: "a", edgeCh: "c" }),
        kit.makeCapsuleSeg(isBullfrog ? 7.5 : 6.5, 1.2, 0.9, { ch: "b", edgeCh: "c", tipDot: "d", bendAmp: 0.3 }),
      ],
    });
  }

  st.limbs = { mode: "frog", palette: pal, parts };
}

function buildOctopus(st, origSlices) {
  const id = st.id;
  const core = measureCore(origSlices, 7);
  const cx = core.cx, cy = core.cy;
  const rx = Math.max(10, core.rx * 0.96);
  const ry = Math.max(10, core.ry * 0.96);
  const zMid = Math.round((core.z0 + core.z1) / 2);

  // Trim static fused tentacles cleanly, keeping mantle/head/eyes
  st.slices = kit.filterSlices(origSlices, (x, y) => {
    const dx = (x - cx) / (rx * 1.05);
    const dy = (y - cy) / (ry * 1.05);
    return dx * dx + dy * dy <= 1.0;
  });

  const isBlueRing = id === "lanhuanzhangyu";
  const isLongArm = id === "changshao";
  const isShortArm = id === "duanshao";

  const pal = isBlueRing
    ? kit.deriveLimbPalette(st, { bodyColor: "#d9a74a", hiColor: "#f0cc75", dkColor: "#0c2240", tipColor: "#1ad1ff" })
    : kit.deriveLimbPalette(st);

  const seg1Len = isLongArm ? 16 : isShortArm ? 10 : 13;
  const seg2Len = isLongArm ? 17 : isShortArm ? 10 : 13;
  const rRoot = isLongArm ? 1.85 : 2.1;

  // 8 sinuous tentacles radiating around the head base, streamlining tightly on jet
  const parts = [];
  const restSpreads = [-1.42, -1.04, -0.64, -0.22, 0.22, 0.64, 1.04, 1.42];
  const jetSpreads  = [-0.28, -0.20, -0.12, -0.04, 0.04, 0.12, 0.20, 0.28];

  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1;
    const ra = restSpreads[i];
    const ja = jetSpreads[i];
    const ax = cx + Math.cos(ra) * rx * 0.72;
    const ay = cy + Math.sin(ra) * ry * 0.72;
    let s1 = kit.makeCapsuleSeg(seg1Len, rRoot, rRoot * 0.68, { ch: "a", edgeCh: "c" });
    let s2 = kit.makeCapsuleSeg(seg2Len, rRoot * 0.68, 0.65, { ch: "b", edgeCh: "c", tipDot: isBlueRing ? "d" : "b", bendAmp: 0.54, phaseLag: 1.05 });
    if (isBlueRing) {
      s1 = paintBlueRingsOnSeg(s1, 2);
      s2 = paintBlueRingsOnSeg(s2, 2);
    }
    parts.push({
      id: "tent_" + i,
      kind: "tentacle",
      side,
      group: i % 2,
      anchorX: Number(ax.toFixed(1)),
      anchorY: Number(ay.toFixed(1)),
      anchorZ: Math.max(2, zMid - 2),
      restAngle: Number(ra.toFixed(3)),
      jetAngle: Number(ja.toFixed(3)),
      sweepAmp: isLongArm ? 0.36 : 0.32,
      extendAmp: 0.08,
      phaseOffset: i * 0.78,
      segments: [s1, s2],
    });
  }

  st.limbs = { mode: "octopus", jetReverse: true, palette: pal, parts };
}

function buildBellCephalopod(st, origSlices) {
  // xixuewuzei (吸血乌贼) & xiaofeixiang (小飞象章鱼): keep bell & ear fins 100% intact, attach 6 trailing arms underneath
  const id = st.id;
  const isDumbo = id === "xiaofeixiang";
  st.slices = origSlices; // Preserve iconic umbrella & ear-fins untouched!
  const core = measureCore(origSlices, 8);
  const cx = core.cx, cy = core.cy;

  const pal = isDumbo
    ? kit.deriveLimbPalette(st, { tipColor: "#ffd8e4" })
    : kit.deriveLimbPalette(st, { bodyColor: "#6e1d2a", dkColor: "#2d0a12", tipColor: "#9ee8ff" });

  const parts = [];
  const restSpreads = [-1.25, -0.75, -0.25, 0.25, 0.75, 1.25];
  const jetSpreads  = [-0.26, -0.15, -0.05, 0.05, 0.15, 0.26];
  const l1 = isDumbo ? 7 : 11;
  const l2 = isDumbo ? 7 : 11;
  const r0 = isDumbo ? 1.8 : 1.7;

  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1;
    const ra = restSpreads[i];
    const ax = cx + Math.cos(ra) * core.rx * 0.52;
    const ay = cy + Math.sin(ra) * core.ry * 0.48;
    parts.push({
      id: "arm_" + i,
      kind: "tentacle",
      side,
      group: i % 2,
      anchorX: Number(ax.toFixed(1)),
      anchorY: Number(ay.toFixed(1)),
      anchorZ: Math.max(3, core.z0 + 2),
      restAngle: Number(ra.toFixed(3)),
      jetAngle: Number(jetSpreads[i].toFixed(3)),
      sweepAmp: isDumbo ? 0.26 : 0.34,
      extendAmp: 0.06,
      phaseOffset: i * 0.9,
      segments: [
        kit.makeCapsuleSeg(l1, r0, r0 * 0.72, { ch: "a", edgeCh: "c" }),
        kit.makeCapsuleSeg(l2, r0 * 0.72, 0.65, { ch: "b", edgeCh: "c", tipDot: "d", bendAmp: 0.46, phaseLag: 1.0 }),
      ],
    });
  }

  st.limbs = { mode: "octopus", jetReverse: true, palette: pal, parts };
}

function buildSquid(st, origSlices) {
  const id = st.id;
  const W = st.width, H = st.height, L = origSlices.length;
  const core = measureCore(origSlices, 5);
  const cy = core.cy;
  const zMid = Math.round((core.z0 + core.z1) / 2);

  // Detect orientation: dawangwuzei & suanjiangyou have mantle on RIGHT (+x) & static tentacles on LEFT (-x)!
  const mantleRight = id === "dawangwuzei" || id === "suanjiangyou";

  let anchorX;
  if (mantleRight) {
    // Cleanly chop away 100% of the flat static tentacle slab on the LEFT (-x)!
    const cutX = id === "dawangwuzei" ? 36 : 39;
    st.slices = kit.filterSlices(origSlices, (x) => x >= cutX);
    anchorX = cutX + 1.5;
  } else {
    // Mantle on LEFT (-x), static tentacles on RIGHT (+x)
    const cutMap = {
      youyu: 47,
      ruansi: 49,
      xiaoguan: 49,
      jinwuzei: 47,
      wuzhenwuzei: 47,
      hubanwuzei: 47,
      erwuzei: 37,
      yinghuoyou: 45,
    };
    const cutX = cutMap[id] || Math.min(W - 8, core.x1 - 2);
    st.slices = kit.filterSlices(origSlices, (x) => x <= cutX);
    anchorX = cutX - 1.5;
  }

  const pal = kit.deriveLimbPalette(st);
  const isGiant = id === "dawangwuzei" || id === "suanjiangyou";
  const isCuttle = ["jinwuzei", "wuzhenwuzei", "hubanwuzei", "erwuzei"].includes(id);
  const isSmall = id === "erwuzei" || id === "yinghuoyou";

  const armL1 = isGiant ? 16 : isSmall ? 8 : isCuttle ? 9.5 : 11;
  const armL2 = isGiant ? 16 : isSmall ? 8 : isCuttle ? 9.5 : 11;
  const armR  = isGiant ? 1.85 : isSmall ? 1.25 : 1.5;

  const feedL1 = isGiant ? 23 : isSmall ? 11 : isCuttle ? 12.5 : 14;
  const feedL2 = isGiant ? 24 : isSmall ? 12 : isCuttle ? 13 : 15;
  const feedR  = isGiant ? 1.45 : isSmall ? 1.0 : 1.15;
  const clubR  = isGiant ? 2.5 : isSmall ? 1.6 : 1.9;

  const baseDir = mantleRight ? Math.PI : 0;
  const parts = [];

  // 6 separated 2-segment arms fanning wide during recovery, streamlining tightly on jet
  const armRest = [-0.88, -0.54, -0.18, 0.18, 0.54, 0.88];
  const armJet  = [-0.14, -0.09, -0.03, 0.03, 0.09, 0.14];
  const armYs   = [-3.6, -2.2, -0.8, 0.8, 2.2, 3.6];

  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1;
    parts.push({
      id: "arm_" + i,
      kind: "tentacle",
      side,
      group: i % 2,
      anchorX: Number(anchorX.toFixed(1)),
      anchorY: Number((cy + armYs[i] * (isSmall ? 0.72 : 1)).toFixed(1)),
      anchorZ: zMid + (i % 3 === 1 ? 1 : -1),
      restAngle: Number((baseDir + armRest[i]).toFixed(3)),
      jetAngle: Number((baseDir + armJet[i]).toFixed(3)),
      sweepAmp: 0.24,
      extendAmp: 0.08,
      phaseOffset: i * 0.72,
      segments: [
        kit.makeCapsuleSeg(armL1, armR, armR * 0.65, { ch: "a", edgeCh: "c" }),
        kit.makeCapsuleSeg(armL2, armR * 0.65, 0.6, { ch: "b", edgeCh: "c", tipDot: "d", bendAmp: 0.48, phaseLag: 0.95 }),
      ],
    });
  }

  // 2 longer iconic club-tipped feeding tentacles
  for (let side of [-1, 1]) {
    parts.push({
      id: `feed_${side < 0 ? "l" : "r"}`,
      kind: "tentacle",
      side,
      group: side < 0 ? 0 : 1,
      anchorX: Number(anchorX.toFixed(1)),
      anchorY: Number((cy + side * (isSmall ? 1.5 : 2.2)).toFixed(1)),
      anchorZ: zMid,
      restAngle: Number((baseDir + side * 0.36).toFixed(3)),
      jetAngle: Number((baseDir + side * 0.04).toFixed(3)),
      sweepAmp: 0.28,
      extendAmp: 0.14,
      phaseOffset: side < 0 ? 0.4 : 2.1,
      segments: [
        kit.makeCapsuleSeg(feedL1, feedR, feedR * 0.72, { ch: "a", edgeCh: "c" }),
        makeClubTentacleSeg(feedL2, feedR * 0.72, clubR),
      ],
    });
  }

  st.limbs = {
    mode: "squid",
    // mantle on LEFT (-x) -> jetReverse: true so mantle leads; mantle on RIGHT (+x) -> jetReverse: false!
    jetReverse: !mantleRight,
    palette: pal,
    parts,
  };
}

function buildShrimp(st, origSlices) {
  const id = st.id;
  const W = st.width, H = st.height, L = origSlices.length;
  const core = measureCore(origSlices, 5, 6);
  const cy = core.cy;
  const zMid = Math.round((core.z0 + core.z1) / 2);

  // Measure body width near mid-torso so we trim ONLY static legs, antennae & old static claws
  const isLobster = ["boshidunlongxia", "aolong", "qinglongxia", "pipaxia", "xiaolongxia", "aoxiadanshui", "luoshizhaoxia"].includes(id);
  const isMantis = id === "pipixia" || id === "fuguixia";
  const hasBigClaws = ["boshidunlongxia", "xiaolongxia", "aoxiadanshui", "luoshizhaoxia", "pipixia", "fuguixia"].includes(id);
  const isRockLobster = id === "aolong" || id === "qinglongxia";

  const bodyHalfY = isLobster ? 6.2 : isMantis ? 6.0 : 5.2;
  const headCutX = Math.min(W - 4, core.x1 + 2);

  st.slices = kit.filterSlices(origSlices, (x, y) => {
    return x <= headCutX && Math.abs(y - cy) <= bodyHalfY;
  });

  const pal = kit.deriveLimbPalette(st);
  const parts = [];

  // 8 metachronal rowing ventral legs (4 pairs along thorax)
  const legStartX = core.x0 + (core.x1 - core.x0) * 0.34;
  const legEndX   = core.x0 + (core.x1 - core.x0) * 0.78;
  const legL = isLobster ? 8.5 : isMantis ? 7.5 : 7.0;
  const legR = isLobster ? 1.25 : 0.95;

  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const ax = legStartX + (legEndX - legStartX) * t;
    for (let side of [-1, 1]) {
      parts.push({
        id: `leg_${side < 0 ? "l" : "r"}_${i}`,
        kind: "leg",
        side,
        group: i,
        anchorX: Number(ax.toFixed(1)),
        anchorY: Number((cy + side * (bodyHalfY * 0.65)).toFixed(1)),
        anchorZ: Math.max(2, core.z0 + 1),
        restAngle: Number((side * 1.48).toFixed(3)),
        sweepAmp: 0.42,
        phaseOffset: side < 0 ? 0 : 0.35,
        segments: [
          kit.makeCapsuleSeg(legL, legR, 0.6, { ch: "a", edgeCh: "c", tipDot: "d" }),
        ],
      });
    }
  }

  // 2 long sweeping 2-segment antennae
  const antL1 = isRockLobster ? 18 : isLobster ? 14 : 13;
  const antL2 = isRockLobster ? 18 : isLobster ? 14 : 13;
  const antR  = isRockLobster ? 1.2 : 0.85;
  for (let side of [-1, 1]) {
    parts.push({
      id: `ant_${side < 0 ? "l" : "r"}`,
      kind: "antenna",
      side,
      group: side < 0 ? 0 : 1,
      anchorX: Number((core.x1 - 3.5).toFixed(1)),
      anchorY: Number((cy + side * 1.8).toFixed(1)),
      anchorZ: zMid + 1,
      restAngle: Number((side * 0.38).toFixed(3)),
      sweepAmp: 0.28,
      phaseOffset: side < 0 ? 0.2 : 1.7,
      segments: [
        kit.makeCapsuleSeg(antL1, antR, antR * 0.72, { ch: "b", edgeCh: "c" }),
        kit.makeCapsuleSeg(antL2, antR * 0.72, 0.55, { ch: "d", edgeCh: "c", bendAmp: 0.45 }),
      ],
    });
  }

  // 2 prominent articulated front claws for lobsters, crayfish & mantis shrimp
  if (hasBigClaws) {
    for (let side of [-1, 1]) {
      const isCrusher = id === "boshidunlongxia" && side === 1;
      const cL1 = isMantis ? 8 : 9;
      const cL2 = isCrusher ? 15 : isMantis ? 10 : 12.5;
      const cR  = isCrusher ? 2.8 : isMantis ? 1.85 : 2.2;
      parts.push({
        id: `claw_${side < 0 ? "l" : "r"}`,
        kind: "claw",
        side,
        group: side < 0 ? 0 : 1,
        anchorX: Number((core.x1 - 7.5).toFixed(1)),
        anchorY: Number((cy + side * (bodyHalfY * 0.52)).toFixed(1)),
        anchorZ: zMid,
        restAngle: Number((side * 0.34).toFixed(3)),
        sweepAmp: 0.16,
        phaseOffset: side < 0 ? 0.1 : 1.6,
        segments: [
          kit.makeCapsuleSeg(cL1, cR * 0.75, cR * 0.7, { ch: "a", edgeCh: "c" }),
          makePincerSeg(cL2, cR, 0.85, { bendAmp: 0.18 }),
        ],
      });
    }
  }

  st.limbs = { mode: "shrimp", palette: pal, parts };
}

// ---------- Main ----------

function main() {
  const stacks = loadStacks();
  const byId = Object.fromEntries(stacks.map((s) => [s.id, s]));

  // Load or build clean idempotent backup orig-all-limbs.json
  let origMap;
  if (fs.existsSync(ORIG_ALL_PATH)) {
    origMap = JSON.parse(fs.readFileSync(ORIG_ALL_PATH, "utf8"));
    console.log("Loaded existing backup:", ORIG_ALL_PATH, "keys:", Object.keys(origMap).length);
  } else {
    origMap = {};
    const orig5 = fs.existsSync(ORIG5_PATH) ? JSON.parse(fs.readFileSync(ORIG5_PATH, "utf8")) : {};
    for (const id of ALL_IDS) {
      if (!byId[id]) throw new Error("Missing species in stack-data.js: " + id);
      origMap[id] = orig5[id] || byId[id].slices;
    }
    fs.writeFileSync(ORIG_ALL_PATH, JSON.stringify(origMap));
    console.log("Created clean backup:", ORIG_ALL_PATH, "keys:", Object.keys(origMap).length);
  }

  // Keep the 5 already-verified Phase 1 showcase species' limbs intact (just ensure youyu has jetReverse: true)
  const PHASE1_KEEP = new Set(["dazhaxie", "qingwa", "zhenshao", "youyu", "duixia"]);
  if (byId.youyu && byId.youyu.limbs) byId.youyu.limbs.jetReverse = true;

  const counts = { crab: 0, frog: 0, octopus: 0, bellCephalopod: 0, squid: 0, shrimp: 0 };

  for (const id of TARGETS.crab) {
    if (!PHASE1_KEEP.has(id)) buildCrab(byId[id], origMap[id]);
    counts.crab++;
  }
  for (const id of TARGETS.frog) {
    if (!PHASE1_KEEP.has(id)) buildFrog(byId[id], origMap[id]);
    counts.frog++;
  }
  for (const id of TARGETS.octopus) {
    if (!PHASE1_KEEP.has(id)) buildOctopus(byId[id], origMap[id]);
    counts.octopus++;
  }
  for (const id of TARGETS.bellCephalopod) {
    buildBellCephalopod(byId[id], origMap[id]);
    counts.bellCephalopod++;
  }
  for (const id of TARGETS.squid) {
    if (!PHASE1_KEEP.has(id)) buildSquid(byId[id], origMap[id]);
    counts.squid++;
  }
  for (const id of TARGETS.shrimp) {
    if (!PHASE1_KEEP.has(id)) buildShrimp(byId[id], origMap[id]);
    counts.shrimp++;
  }

  // QA Batch 2 cleanup (duplicate pectoral overlays, sperm whale dorsal, static crustacean remnants)
  require("../qa-batch2-fix.js").applyBatch2(stacks);
  require("../qa-batch3-fix.js").applyBatch3(stacks);
  require("../qa-turtles-upgrade.js").applyTurtlesUpgrade(stacks);
  kit.writeCompactStackData(STACK_PATH, stacks);
  const sizeMB = (fs.statSync(STACK_PATH).size / 1024 / 1024).toFixed(2);
  console.log("DONE! Upgraded species counts:", counts, "Total:", ALL_IDS.length, "stack-data.js:", sizeMB + " MB");
}

main();
