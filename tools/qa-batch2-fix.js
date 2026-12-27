#!/usr/bin/env node
// QA Batch 2: shape overlap & static limb cleanup (idempotent).
//  - remove duplicate translucent st.fins.pectoral overlays on species whose body slices
//    already carry sculpted flippers / wings (sea turtles, sea lions & fur seal, leopard seal,
//    humpback whale, flying fish) and the floating pectoral on the 9 flatfish
//  - sperm whale: drop the tall dolphin-like st.fins.dorsal, carve a low rounded dorsal hump
//    with small knuckles along the posterior ridge
//  - crustaceans: erase baked-in static claw remnants (zhaochao, huaxixie), detached head
//    fragments (boshidunlongxia), give the fiddler crab a giant bright-orange major chela,
//    and give the king crab 3 pairs of walking legs + 1 pair of chelipeds.
// Usage: node tools/qa-batch2-fix.js [stack-data.js path]
"use strict";
const fs = require("fs");
const path = require("path");
const kit = require("./fins/fin-kit.js");
const limbKit = require("./limbs/limb-kit.js");

const REPO = path.resolve(__dirname, "..");

const REMOVE_PECTORAL = [
  "lvhaigui", "daimao", "lengpigui", "honghaigui",          // 4 sea turtles
  "jiazhouhaishi", "beihaishi", "haigou",                    // 3 sea lions / fur seal
  "baohaibao",                                                 // leopard seal (P1-11 duplicate flippers)
  "zuotoujing",                                                // humpback whale
  "feiyu",                                                     // flying fish
  "bimu", "yaping", "gaoyandie", "duobaoyu", "banhuasheta",   // 9 flatfish
  "taipingyangdabimu", "ouzhoubimu", "daxiyangbimu", "ouzhoudie",
];

function clone(o) { return JSON.parse(JSON.stringify(o)); }

function setPx(slices, z, y, x, ch) {
  const row = slices[z][y];
  slices[z][y] = row.slice(0, x) + ch + row.slice(x + 1);
}

// ---------- sperm whale ----------
function fixSpermWhale(st) {
  if (st.fins && st.fins.dorsal && st.fins.dorsal.style !== "none") {
    st.fins.dorsal = { style: "none", layers: [] };
  }
  const S = st.slices;
  const put = (z, y, x, ch) => { if (S[z] && S[z][y] && x >= 0 && x < st.width) setPx(S, z, y, x, ch); };
  // Low rounded dorsal hump on the posterior back (tail is at low x). Sits on top of the
  // existing z16 back ridge (x 29..36); rises only one layer, rounded in plan view.
  const hump = [
    [17, 23, 30, 34],
    [17, 22, 31, 33],
    [17, 24, 31, 33],
  ];
  for (const [z, y, x0, x1] of hump) for (let x = x0; x <= x1; x++) put(z, y, x, x === x0 || x === x1 ? "k" : "o");
  // 2-3 small knuckles stepping down the ridge toward the tail
  for (const x of [27, 24, 21]) { put(16, 23, x, "o"); put(16, 22, x, "k"); put(16, 24, x, "k"); }
}

// ---------- crustaceans ----------
function cleanFiddler(st) {
  // Orange (w) static major-claw remnant on the +y front corner: restore the carapace by
  // mirroring the clean -y side across the carapace axis y=36.5.
  const S = st.slices, cy2 = 73; // mirror index: y' = 73 - y  (axis 36.5)
  for (let z = 0; z < S.length; z++) {
    const src = S[z].map((r) => r);
    for (let y = 37; y < st.height; y++) {
      const my = cy2 - y;
      for (let x = 0; x < st.width; x++) {
        if (src[y][x] !== "w") continue;
        const m = my >= 0 ? src[my][x] : ".";
        setPx(S, z, y, x, m === "w" ? "." : m);
      }
    }
  }
}

function cleanHuaxixie(st) {
  const S = st.slices;
  for (let z = 0; z < S.length; z++) {
    // shell front edge per row, ignoring the orange claw colours g/h/i
    const edge = [];
    for (let y = 0; y < st.height; y++) {
      let mx = -1;
      for (let x = 0; x < st.width; x++) { const ch = S[z][y][x]; if (ch !== "." && !"ghi".includes(ch)) mx = x; }
      edge.push(mx);
    }
    for (let y = 0; y < st.height; y++) {
      for (let x = 0; x < st.width; x++) {
        const ch = S[z][y][x];
        if (ch === "g" || ch === "h") { setPx(S, z, y, x, "."); continue; }
        if (ch === "i" && x > edge[y]) {
          // claw-base remnant: keep the shell silhouette by filling with the rim colour of the
          // opposite lateral side when that mirror position is shell, otherwise clear it.
          setPx(S, z, y, x, x <= edge[y] + 1 ? "c" : ".");
        }
      }
    }
  }
}

function removeDetached(st) {
  const S = st.slices, W = st.width, H = st.height, L = S.length;
  const idx = (x, y, z) => (z * H + y) * W + x;
  const comp = new Int32Array(W * H * L).fill(-1);
  const comps = [];
  for (let z = 0; z < L; z++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y, z);
    if (S[z][y][x] === "." || comp[i] >= 0) continue;
    const id = comps.length, q = [[x, y, z]], cells = [];
    comp[i] = id;
    while (q.length) {
      const [a, b, c] = q.pop(); cells.push([a, b, c]);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        const nx = a + dx, ny = b + dy, nz = c + dz;
        if (nx < 0 || ny < 0 || nz < 0 || nx >= W || ny >= H || nz >= L) continue;
        const j = idx(nx, ny, nz);
        if (S[nz][ny][nx] !== "." && comp[j] < 0) { comp[j] = id; q.push([nx, ny, nz]); }
      }
    }
    comps.push(cells);
  }
  let big = 0; comps.forEach((c, i) => { if (c.length > comps[big].length) big = i; });
  let removed = 0;
  comps.forEach((c, i) => { if (i !== big) for (const [x, y, z] of c) { setPx(S, z, y, x, "."); removed++; } });
  return removed;
}

function buildFiddlerClaws(st) {
  const parts = st.limbs.parts;
  const pal = st.limbs.palette;
  // bright orange-red major chela tones (extra palette keys used only by the major claw)
  pal.e = "#f26a1b"; pal.f = "#ff9a4d"; pal.g = "#b8410c"; pal.h = "#ffd2a6";
  const minor = parts.find((p) => p.id === "claw_l");
  const major = parts.find((p) => p.id === "claw_r");
  if (minor) {
    minor.segments = [
      limbKit.makeCapsuleSeg(5, 1.1, 0.95, { ch: "a", edgeCh: "c" }),
      makeMinorPincer(7, 1.25),
    ];
    minor.sweepAmp = 0.14;
  }
  if (major) {
    major.segments = [makeMajorArm(), makeMajorChela()];
    major.thickness = 4;
    major.sweepAmp = 0.18;
    major.restAngle = 0.22;
  }
}

function makeMinorPincer(len, r) {
  const seg = limbKit.makeCapsuleSeg(len, r, 0.6, { ch: "b", edgeCh: "c", tipDot: "d" });
  return seg;
}

function makeMajorArm() {
  // short stout arm (merus/carpus) in orange
  return limbKit.makeCapsuleSeg(8, 3.0, 3.6, { ch: "e", edgeCh: "g" });
}

function makeMajorChela() {
  // Massive fiddler major claw: swollen palm + long curved fingers with a gap.
  const w = 40, h = 24;
  const pivX = 2, pivY = 13;
  const g = limbKit.createGrid(w, h);
  // palm (manus): big rounded block
  limbKit.drawCapsule(g, pivX + 3, pivY + 1, pivX + 15, pivY + 1, 7.2, 8.0, "e", "g");
  // fixed lower finger, slightly down-curved
  limbKit.drawCapsule(g, pivX + 15, pivY + 5, pivX + 35, pivY + 3.2, 2.6, 1.0, "e", "g");
  // movable upper finger (dactyl), long, arching
  limbKit.drawCapsule(g, pivX + 14, pivY - 5, pivX + 36, pivY - 3.0, 2.5, 0.9, "f", "g");
  // palm highlight band
  limbKit.drawCapsule(g, pivX + 5, pivY - 3, pivX + 13, pivY - 3.5, 1.8, 1.6, "f", null);
  // pale finger tips
  limbKit.drawCapsule(g, pivX + 35, pivY + 3.2, pivX + 35, pivY + 3.2, 1.0, 1.0, "h", null);
  limbKit.drawCapsule(g, pivX + 36, pivY - 3.0, pivX + 36, pivY - 3.0, 1.0, 1.0, "h", null);
  return {
    width: w, height: h, pivotX: pivX, pivotY: pivY,
    tipX: pivX + 36, tipY: pivY, bendAmp: 0.12, phaseLag: 0.4,
    grid: g.map((r) => r.join("")),
  };
}

function fixKingCrab(st) {
  // King crabs (Anomura) show only 3 pairs of walking legs; the 4th pair is reduced and hidden
  // in the gill chamber. Drop the rear-most pair (index 0).
  st.limbs.parts = st.limbs.parts.filter((p) => !(p.kind === "leg" && /_0$/.test(p.id)));
}

function applyBatch2(stacks) {
  const byId = Object.fromEntries(stacks.map((s) => [s.id, s]));
  const log = [];
  for (const id of REMOVE_PECTORAL) {
    const st = byId[id];
    if (!st) throw new Error("missing " + id);
    if (st.fins && st.fins.pectoral) { delete st.fins.pectoral; log.push(id + ":pectoral-removed"); }
  }
  fixSpermWhale(byId.moxiangjing); log.push("moxiangjing:dorsal-removed+hump");
  cleanFiddler(byId.zhaochao); buildFiddlerClaws(byId.zhaochao); log.push("zhaochao:remnant-cleaned+major-claw");
  cleanHuaxixie(byId.huaxixie); log.push("huaxixie:remnant-cleaned");
  const rm = removeDetached(byId.boshidunlongxia); log.push("boshidunlongxia:detached-removed(" + rm + ")");
  fixKingCrab(byId.diwangxie); log.push("diwangxie:6-walking-legs");
  return log;
}

module.exports = { applyBatch2, REMOVE_PECTORAL };

if (require.main === module) {
  const file = process.argv[2] ? path.resolve(process.argv[2]) : path.join(REPO, "stack-data.js");
  delete require.cache[require.resolve(file)];
  const stacks = require(file);
  const log = applyBatch2(stacks);
  kit.writeCompactStackData(file, stacks);
  console.log("Batch 2 fixes applied:", log.join(", "));
}
