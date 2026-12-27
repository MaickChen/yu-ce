#!/usr/bin/env node
// Phase 1: Craft articulated living limbs & flexible tentacles for 5 iconic showcase species:
//   1. dazhaxie (中华绒螯蟹) — 8 alternating walking legs + 2 front pincer claws
//   2. qingwa (黑斑侧褶蛙) — 2-segment breaststroke hind legs (tuck->kick->glide) + 2 forelegs
//   3. zhenshao (真蛸) — 8 sinuous 2-segment tentacles (spread/ripple vs jet streamline)
//   4. youyu (中国枪乌贼) — 6 trailing arms + 2 longer 2-segment feeding tentacles (keeps translucent mantle fins!)
//   5. duixia (中国明对虾) — 8 metachronal rowing swimmerets + 2 long flexible 2-segment sweeping antennae
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const kit = require("./limb-kit");

const REPO = path.resolve(__dirname, "../..");
const STACK_PATH = path.join(REPO, "stack-data.js");
const ORIG5_PATH = path.join(__dirname, "orig-5.json");
const TARGET_IDS = ["dazhaxie", "qingwa", "zhenshao", "youyu", "duixia"];

function loadStacks() {
  const ctx = {};
  ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
  vm.runInNewContext(fs.readFileSync(STACK_PATH, "utf8"), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(REPO, "sprite-stack.js"), "utf8"), ctx);
  return { list: ctx.YUCE_STACKS, byId: ctx.YUCE_STACK_BY_ID, Stack: ctx.YuceStack };
}

function getOrigSlices(byId) {
  if (fs.existsSync(ORIG5_PATH)) return JSON.parse(fs.readFileSync(ORIG5_PATH, "utf8"));
  const orig = {};
  for (const id of TARGET_IDS) orig[id] = byId[id].slices;
  fs.writeFileSync(ORIG5_PATH, JSON.stringify(orig));
  return orig;
}

// 1. 中华绒螯蟹 (dazhaxie): W=72, H=76, L=18, step=0.55
// Carapace sits in ellipse centered at (34, 37.5), rx=11.5, ry=11.2
function buildCrabLimbs(st, origSlices) {
  st.slices = kit.filterSlices(origSlices, (x, y) => {
    const nx = (x - 34.0) / 11.8;
    const ny = (y - 37.5) / 11.6;
    return nx * nx + ny * ny <= 1.0;
  });

  const pal = kit.deriveLimbPalette(st, {
    bodyColor: "#5c6e46",
    hiColor: "#8b9c6c",
    dkColor: "#333f26",
    tipColor: "#c89b52",
  });

  const parts = [];
  // 8 walking legs (4 per side, 2-segment femur + tapered tarsus!)
  const legConfigs = [
    { ax: 39, ayOff: 10.2, rest: 1.28, grp: 0, phase: 0.0, len1: 9, len2: 9 },
    { ax: 35, ayOff: 10.8, rest: 1.54, grp: 1, phase: 0.4, len1: 10, len2: 10 },
    { ax: 31, ayOff: 10.6, rest: 1.80, grp: 0, phase: 0.8, len1: 10, len2: 10 },
    { ax: 27, ayOff: 9.6,  rest: 2.12, grp: 1, phase: 1.2, len1: 9, len2: 9 },
  ];
  for (const side of [-1, 1]) {
    for (let i = 0; i < legConfigs.length; i++) {
      const c = legConfigs[i];
      const seg1 = kit.makeCapsuleSeg(c.len1, 1.8, 1.3, { ch: "a", edgeCh: "c" });
      const seg2 = kit.makeCapsuleSeg(c.len2, 1.3, 0.7, { ch: "d", edgeCh: "c", bendAmp: 0.22, phaseLag: 0.6 });
      parts.push({
        kind: "leg",
        side,
        group: (c.grp + (side > 0 ? 0 : 1)) % 2, // opposite sides alternate!
        anchorX: c.ax,
        anchorY: 37.5 + side * c.ayOff,
        anchorZ: 6.5,
        restAngle: side * c.rest,
        sweepAmp: 0.28,
        extendAmp: 0.0,
        phaseOffset: c.phase,
        thickness: 2,
        segments: [seg1, seg2],
      });
    }
    // Paired front hairy pincer claws (2-segment arm + chunky pincer!)
    const arm = kit.makeCapsuleSeg(8, 2.2, 2.0, { ch: "a", edgeCh: "c" });
    // Chunky pincer grid (11x9)
    const pW = 11, pH = 9;
    const pg = kit.createGrid(pW, pH);
    kit.drawCapsule(pg, 2, 4, 6, 4, 2.6, 2.2, "d", "c");
    kit.drawCapsule(pg, 6, 3, 9, 2, 1.2, 0.7, "b", "c"); // upper pincer finger
    kit.drawCapsule(pg, 6, 5, 9, 6, 1.2, 0.7, "b", "c"); // lower pincer finger
    const pincer = {
      width: pW, height: pH, pivotX: 2, pivotY: 4, tipX: 9, tipY: 4,
      bendAmp: 0.26, phaseLag: 0.5,
      grid: pg.map((r) => r.join("")),
    };
    parts.push({
      kind: "claw",
      side,
      group: side > 0 ? 0 : 1,
      anchorX: 43,
      anchorY: 37.5 + side * 7.8,
      anchorZ: 7.5,
      restAngle: side * 0.62,
      sweepAmp: 0.24,
      extendAmp: 0.0,
      phaseOffset: side > 0 ? 0 : Math.PI * 0.65,
      thickness: 3,
      segments: [arm, pincer],
    });
  }

  st.limbs = { version: 1, mode: "crab", palette: pal, parts };
}

// 2. 黑斑侧褶蛙 (qingwa): W=64, H=58, L=18, step=0.65
// Torso + head sits cleanly in x=17..51, y=20..38 (centerline y=29)
function buildFrogLimbs(st, origSlices) {
  st.slices = kit.filterSlices(origSlices, (x, y) => {
    if (x < 17) return false;
    // Narrow smoothly from torso (y=20..38 at x=20..38) to snout (x=51)
    const nx = (x - 34.0) / 18.0;
    const ny = (y - 29.0) / 9.8;
    return nx * nx + ny * ny <= 1.04;
  });

  const pal = kit.deriveLimbPalette(st, {
    bodyColor: "#5b8644",
    hiColor: "#8cb86a",
    dkColor: "#2c4620",
    tipColor: "#b5c97a",
  });

  const parts = [];
  for (const side of [-1, 1]) {
    // Powerful 2-segment breaststroke hind leg: muscular thigh + calf with webbed foot!
    const thigh = kit.makeCapsuleSeg(11, 2.6, 1.9, { ch: "a", edgeCh: "c" });
    // Webbed calf + foot (15x11)
    const fW = 15, fH = 11;
    const fg = kit.createGrid(fW, fH);
    kit.drawCapsule(fg, 2, 5, 10, 5, 1.8, 1.2, "a", "c");
    // Webbed toes fanning out at tip
    kit.drawCapsule(fg, 9, 5, 13, 2, 1.0, 0.7, "d", "c");
    kit.drawCapsule(fg, 9, 5, 14, 5, 1.1, 0.7, "d", "c");
    kit.drawCapsule(fg, 9, 5, 13, 8, 1.0, 0.7, "d", "c");
    const calfFoot = {
      width: fW, height: fH, pivotX: 2, pivotY: 5, tipX: 13, tipY: 5,
      bendAmp: 1.05, phaseLag: 0.0,
      grid: fg.map((r) => r.join("")),
    };
    parts.push({
      kind: "hindleg",
      side,
      group: 0,
      anchorX: 22,
      anchorY: 29 + side * 6.8,
      anchorZ: 5.5,
      restAngle: side * 2.55, // trailing back-outward
      sweepAmp: 0.75,
      extendAmp: 0.16,
      phaseOffset: 0,
      thickness: 3,
      segments: [thigh, calfFoot],
    });

    // Foreleg (2-segment arm + webbed hand)
    const upperArm = kit.makeCapsuleSeg(6, 1.8, 1.3, { ch: "a", edgeCh: "c" });
    const hand = kit.makeCapsuleSeg(5, 1.3, 1.0, { ch: "d", edgeCh: "c", bendAmp: 0.42, phaseLag: 0.2 });
    parts.push({
      kind: "foreleg",
      side,
      group: 1,
      anchorX: 39,
      anchorY: 29 + side * 7.2,
      anchorZ: 6.0,
      restAngle: side * 1.18,
      sweepAmp: 0.48,
      extendAmp: 0.0,
      phaseOffset: 0,
      thickness: 2,
      segments: [upperArm, hand],
    });
  }

  st.limbs = { version: 1, mode: "frog", palette: pal, parts };
}

// 3. 真蛸 (zhenshao): W=68, H=68, L=20, step=0.55
// Rounded octopus mantle/head sits cleanly in ellipse centered at (31.5, 33), rx=10.5, ry=8.5
function buildOctopusLimbs(st, origSlices) {
  st.slices = kit.filterSlices(origSlices, (x, y) => {
    const nx = (x - 31.5) / 10.6;
    const ny = (y - 33.0) / 8.8;
    return nx * nx + ny * ny <= 1.0;
  });

  const pal = kit.deriveLimbPalette(st, {
    bodyColor: "#a85a48",
    hiColor: "#d48470",
    dkColor: "#632d22",
    tipColor: "#e6b89e",
  });

  const parts = [];
  // 8 flexible 2-segment tentacles radiating around the octopus head base!
  // On jet pulse, all 8 sweep cleanly backward toward -X (angle ≈ ±π) into a sleek cone;
  // on hover/crawl, they fan widely around the body with asynchronous sinuous waves!
  const armAngles = [
    { rest: -2.75, jet: -2.96, side: -1, phase: 0.0, len1: 11, len2: 11 },
    { rest: -2.15, jet: -2.78, side: -1, phase: 0.9, len1: 12, len2: 12 },
    { rest: -1.48, jet: -2.58, side: -1, phase: 1.8, len1: 12, len2: 11 },
    { rest: -0.78, jet: -2.35, side: -1, phase: 2.7, len1: 10, len2: 10 },
    { rest:  2.75, jet:  2.96, side:  1, phase: 0.5, len1: 11, len2: 11 },
    { rest:  2.15, jet:  2.78, side:  1, phase: 1.4, len1: 12, len2: 12 },
    { rest:  1.48, jet:  2.58, side:  1, phase: 2.3, len1: 12, len2: 11 },
    { rest:  0.78, jet:  2.35, side:  1, phase: 3.2, len1: 10, len2: 10 },
  ];
  for (let i = 0; i < armAngles.length; i++) {
    const a = armAngles[i];
    const ax = 31.5 + Math.cos(a.rest) * 7.8;
    const ay = 33.0 + Math.sin(a.rest) * 6.5;
    const seg1 = kit.makeCapsuleSeg(a.len1, 2.1, 1.4, { ch: "a", edgeCh: "c" });
    const seg2 = kit.makeCapsuleSeg(a.len2, 1.4, 0.7, { ch: "b", edgeCh: "c", tipDot: "d", bendAmp: 0.58, phaseLag: 1.1 });
    parts.push({
      kind: "tentacle",
      side: a.side,
      group: i,
      anchorX: Math.round(ax * 10) / 10,
      anchorY: Math.round(ay * 10) / 10,
      anchorZ: 6.2 + (i % 2) * 0.8,
      restAngle: a.rest,
      jetAngle: a.jet,
      sweepAmp: 0.36,
      extendAmp: 0.08,
      phaseOffset: a.phase,
      thickness: 2,
      segments: [seg1, seg2],
    });
  }

  st.limbs = { version: 1, mode: "octopus", palette: pal, parts };
}

// 4. 中国枪乌贼 (youyu): W=68, H=34, L=18, step=0.72
// Mantle + head sits at x=3..47 (keeping existing translucent mantle fins in st.fins!), arms extend toward +X!
function buildSquidLimbs(st, origSlices) {
  st.slices = kit.filterSlices(origSlices, (x) => x <= 47);

  const pal = kit.deriveLimbPalette(st, {
    bodyColor: "#d68a98",
    hiColor: "#f0b8c2",
    dkColor: "#8c4a58",
    tipColor: "#f5d6dc",
  });

  const parts = [];
  // 6 shorter undulating arms + 2 longer feeding tentacles at x=46.5, centerline y=16.5
  const armSpecs = [
    { ayOff: -3.2, rest: -0.44, jet: -0.14, phase: 0.0, len1: 7, len2: 7, r0: 1.3 },
    { ayOff: -2.0, rest: -0.24, jet: -0.08, phase: 0.8, len1: 8, len2: 8, r0: 1.4 },
    { ayOff: -0.8, rest: -0.09, jet: -0.03, phase: 1.6, len1: 11, len2: 11, r0: 1.3, long: true }, // long feeding tentacle
    { ayOff:  0.8, rest:  0.09, jet:  0.03, phase: 2.4, len1: 11, len2: 11, r0: 1.3, long: true }, // long feeding tentacle
    { ayOff:  2.0, rest:  0.24, jet:  0.08, phase: 3.2, len1: 8, len2: 8, r0: 1.4 },
    { ayOff:  3.2, rest:  0.44, jet:  0.14, phase: 4.0, len1: 7, len2: 7, r0: 1.3 },
  ];
  for (let i = 0; i < armSpecs.length; i++) {
    const a = armSpecs[i];
    const seg1 = kit.makeCapsuleSeg(a.len1, a.r0, 0.9, { ch: "a", edgeCh: "c" });
    const seg2 = kit.makeCapsuleSeg(a.len2, 0.9, a.long ? 1.1 : 0.55, {
      ch: "b", edgeCh: "c", tipDot: a.long ? "d" : null, bendAmp: 0.45, phaseLag: 1.0,
    });
    parts.push({
      kind: "tentacle",
      side: a.ayOff < 0 ? -1 : 1,
      group: i,
      anchorX: 46.5,
      anchorY: 16.5 + a.ayOff,
      anchorZ: 7.5 + (i % 2) * 0.8,
      restAngle: a.rest,
      jetAngle: a.jet,
      sweepAmp: 0.24,
      extendAmp: 0.06,
      phaseOffset: a.phase,
      thickness: 2,
      segments: [seg1, seg2],
    });
  }

  st.limbs = { version: 1, mode: "squid", palette: pal, parts };
}

// 5. 中国明对虾 (duixia): W=76, H=46, L=18, step=0.55
// Tail fan x=3..11 y=16..29, segmented body x=11..58 y=19..26, rostrum x=58..64 y=22..24 (centerline y=22.5)
function buildShrimpLimbs(st, origSlices) {
  st.slices = kit.filterSlices(origSlices, (x, y) => {
    if (x <= 12) return y >= 15 && y <= 30; // keep tail fan
    if (x <= 58) return y >= 19 && y <= 26; // keep segmented body & head
    return y >= 22 && y <= 24;              // keep rostrum
  });

  const pal = kit.deriveLimbPalette(st, {
    bodyColor: "#d9a480",
    hiColor: "#f2ccb0",
    dkColor: "#8c5c3e",
    tipColor: "#f5dec8",
  });

  const parts = [];
  // 8 paired walking legs / swimmerets (4 per side) rowing in a metachronal wave!
  const legXs = [50, 44, 38, 32];
  for (const side of [-1, 1]) {
    for (let i = 0; i < legXs.length; i++) {
      const seg = kit.makeCapsuleSeg(8, 1.1, 0.55, { ch: "a", edgeCh: "c" });
      parts.push({
        kind: "leg",
        side,
        group: i, // metachronal wave index 0..3 front-to-back!
        anchorX: legXs[i],
        anchorY: 22.5 + side * 3.4,
        anchorZ: 5.2,
        restAngle: side * 1.72,
        sweepAmp: 0.42,
        extendAmp: 0.0,
        phaseOffset: side > 0 ? 0 : 0.4,
        thickness: 2,
        segments: [seg],
      });
    }
    // Paired long flexible 2-segment sweeping antennae!
    const ant1 = kit.makeCapsuleSeg(14, 0.85, 0.65, { ch: "b", edgeCh: "c" });
    const ant2 = kit.makeCapsuleSeg(14, 0.65, 0.5, { ch: "d", edgeCh: "c", bendAmp: 0.42, phaseLag: 1.0 });
    parts.push({
      kind: "antenna",
      side,
      group: side > 0 ? 0 : 1,
      anchorX: 57,
      anchorY: 22.5 + side * 2.2,
      anchorZ: 8.5,
      restAngle: side * 0.52, // graceful forward-outward sweep
      sweepAmp: 0.28,
      extendAmp: 0.0,
      phaseOffset: side > 0 ? 0 : 0.7,
      thickness: 1,
      segments: [ant1, ant2],
    });
  }

  st.limbs = { version: 1, mode: "shrimp", palette: pal, parts };
}

function main() {
  const { list, byId, Stack } = loadStacks();
  const orig = getOrigSlices(byId);

  buildCrabLimbs(byId.dazhaxie, orig.dazhaxie);
  buildFrogLimbs(byId.qingwa, orig.qingwa);
  buildOctopusLimbs(byId.zhenshao, orig.zhenshao);
  buildSquidLimbs(byId.youyu, orig.youyu);
  buildShrimpLimbs(byId.duixia, orig.duixia);

  // Validate all 500 stacks!
  let bad = 0;
  for (const st of list) {
    const errs = Stack.validate(st);
    if (errs.length) { bad++; console.error("INVALID:", st.id, errs.slice(0, 3)); }
  }
  if (bad > 0) throw new Error("Validation failed on " + bad + " species!");

  // Write compact RLE stack-data.js preserving both fins and limbs!
  const packed = list.map((st) => {
    const o = {
      id: st.id, name: st.name, category: st.category,
      region: st.region || "china", group: st.group || "鱼类",
      layers: st.layers, width: st.width, height: st.height, palette: st.palette,
      rle: st.slices.map((sl) => sl.map(require("../fins/fin-kit").encodeRow)),
    };
    if (st.conservation) o.conservation = true;
    if (st.layerStep != null) o.layerStep = st.layerStep;
    if (st.fins) o.fins = st.fins;
    if (st.limbs) o.limbs = st.limbs;
    return o;
  });

  const lines = [
    "// 鱼册 · 全部 500 种全水生生物 Sprite Stacking 切片数据（每种 15–30 层）",
    "// 含统一半透明像素鱼鳍 (fins) 与关节肢体/触手数据 (limbs)；加载时将紧凑 RLE 还原为标准 slices 数组。",
    "(function (root) {",
    '  "use strict";',
    "  function decRow(s) {",
    '    var out = "", n = 0;',
    "    for (var i = 0; i < s.length; i++) {",
    "      var c = s.charCodeAt(i);",
    "      if (c >= 48 && c <= 57) { n = n * 10 + (c - 48); }",
    "      else { out += n ? s[i].repeat(n) : s[i]; n = 0; }",
    "    }",
    "    return out;",
    "  }",
    "  var RAW = " + JSON.stringify(packed) + ";",
    "  var STACKS = RAW.map(function (o) {",
    "    var st = {",
    '      format: "yuce-sprite-stack",',
    "      id: o.id, name: o.name, category: o.category,",
    '      region: o.region || "china", group: o.group || "鱼类",',
    "      layers: o.layers, width: o.width, height: o.height, palette: o.palette,",
    "      slices: o.rle.map(function (sl) { return sl.map(decRow); }),",
    "    };",
    "    if (o.conservation) st.conservation = true;",
    "    if (o.layerStep != null) st.layerStep = o.layerStep;",
    "    if (o.fins) st.fins = o.fins;",
    "    if (o.limbs) st.limbs = o.limbs;",
    "    return st;",
    "  });",
    "  var BY_ID = {};",
    "  STACKS.forEach(function (s) { BY_ID[s.id] = s; });",
    "  root.YUCE_STACKS = STACKS;",
    "  root.YUCE_STACK_BY_ID = BY_ID;",
    '  if (typeof module !== "undefined" && module.exports) module.exports = STACKS;',
    '})(typeof window !== "undefined" ? window : globalThis);',
    "",
  ];
  fs.writeFileSync(STACK_PATH, lines.join("\n"), "utf8");

  for (const id of TARGET_IDS) {
    const st = byId[id];
    console.log(id, st.name, "| mode:", st.limbs.mode, "| parts:", st.limbs.parts.length, "| hasFins:", !!st.fins);
  }
}

main();
