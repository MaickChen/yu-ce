// 全量 500 种自动化校验脚本
"use strict";
const fs = require("fs");
const path = require("path");
const rootDir = path.join(__dirname, "..");

const Stack = require(path.join(rootDir, "sprite-stack.js"));
const stacks = require(path.join(rootDir, "stack-data.js"));

const win = {};
new Function("window", fs.readFileSync(path.join(rootDir, "species-extra.js"), "utf8"))(win);
new Function("window", fs.readFileSync(path.join(rootDir, "fish.js"), "utf8"))(win);
const species = win.YUCE_SPECIES;
const TOP_PITCH = win.YUCE_TOP_PITCH_IDS || {};

console.log("YUCE_STACKS:", stacks.length, "YUCE_SPECIES:", species.length);
if (stacks.length !== 500 || species.length !== 500) throw new Error("Count != 500");

const groups = {}, regions = {}, waters = {};
const ids = new Set(), names = new Set();
let minL = 99, maxL = 0, valErrs = 0, consCount = 0;

for (let i = 0; i < 500; i++) {
  const st = stacks[i], sp = species[i];
  if (st.id !== sp.id || st.name !== sp.name) throw new Error(`Mismatch at ${i}: ${st.id} vs ${sp.id}`);
  if (ids.has(st.id)) throw new Error("Dup id: " + st.id);
  if (names.has(st.name)) throw new Error("Dup name: " + st.name);
  ids.add(st.id); names.add(st.name);
  if (st.layers < 15 || st.layers > 30) throw new Error(`Layer out of range ${st.id}: ${st.layers}`);
  minL = Math.min(minL, st.layers); maxL = Math.max(maxL, st.layers);
  const errs = Stack.validate(st);
  if (errs.length) { valErrs += errs.length; console.error("Validate err", st.id, errs.slice(0, 3)); }
  groups[st.group] = (groups[st.group] || 0) + 1;
  regions[st.region] = (regions[st.region] || 0) + 1;
  waters[st.category] = (waters[st.category] || 0) + 1;
  if (st.conservation) consCount++;
}

function countLargeEnclosedHoles(im) {
  const { w, h, rgba } = im;
  const vis = new Uint8Array(w * h);
  const q = new Int32Array(w * h);
  let head = 0, tail = 0;
  const push = (idx) => { if (!vis[idx] && rgba[idx * 4 + 3] === 0) { vis[idx] = 1; q[tail++] = idx; } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + (w - 1)); }
  while (head < tail) {
    const cur = q[head++];
    const x = cur % w, y = (cur / w) | 0;
    if (x > 0) push(cur - 1);
    if (x + 1 < w) push(cur + 1);
    if (y > 0) push(cur - w);
    if (y + 1 < h) push(cur + w);
  }
  let holes = 0;
  for (let i = 0; i < w * h; i++) {
    if (!vis[i] && rgba[i * 4 + 3] === 0) {
      let cHead = 0, cTail = 0;
      vis[i] = 1; q[cTail++] = i;
      while (cHead < cTail) {
        const cur = q[cHead++];
        const x = cur % w, y = (cur / w) | 0;
        const nb = [x > 0 ? cur - 1 : -1, x + 1 < w ? cur + 1 : -1, y > 0 ? cur - w : -1, y + 1 < h ? cur + w : -1];
        for (const n of nb) if (n >= 0 && !vis[n] && rgba[n * 4 + 3] === 0) { vis[n] = 1; q[cTail++] = n; }
      }
      if (cTail >= 2) holes++;
    }
  }
  return holes;
}

const sigMap = new Map();
let dupSigs = 0;
const holeSpecies = [];

for (const st of stacks) {
  const pitch = TOP_PITCH[st.id] ? 44 : 26;
  const im = Stack.renderImage(st, { yaw: 24, pitch });
  let h1 = 2166136261, h2 = 16777619;
  for (let i = 0; i < im.rgba.length; i += 4) {
    if (im.rgba[i + 3]) {
      h1 = Math.imul(h1 ^ (im.rgba[i] + im.rgba[i+1]*3 + im.rgba[i+2]*7), 16777619) >>> 0;
      h2 = Math.imul(h2 ^ ((i >> 2) + im.rgba[i]), 2654435761) >>> 0;
    }
  }
  const sig = `${im.w}x${im.h}:${h1}:${h2}`;
  if (sigMap.has(sig)) { dupSigs++; console.error("DUP SIG:", st.id, "==", sigMap.get(sig)); }
  else sigMap.set(sig, st.id);

  for (const yaw of [22, 112, 202, 292]) {
    const rot = Stack.renderImage(st, { yaw, pitch });
    const hc = countLargeEnclosedHoles(rot);
    if (hc > 0) { holeSpecies.push(`${st.id}(yaw=${yaw},holes=${hc})`); break; }
  }
}

console.log("Groups:", groups);
console.log("Regions:", regions, "Waters:", waters, "Conservation:", consCount);
console.log("Layers:", minL + ".." + maxL, "ValidateErrs:", valErrs, "DupSigs:", dupSigs);
console.log("Enclosed holes (>=2px):", holeSpecies.length, holeSpecies.slice(0, 15));
if (valErrs > 0 || dupSigs > 0) process.exit(1);

// Biological side-view H/W sanity assertions for key iconic body plans
const SIDE_TARGETS = {
  fancheyu: [1.05, 1.65],
  haima: [1.45, 2.30],
  guandaoyu: [0.82, 1.35],
  yuanyanyu: [0.85, 1.35],
  huangdishenxian: [0.75, 1.25],
  renzidie: [0.75, 1.25],
  landiao: [0.55, 0.90],
  huangxiangtun: [0.55, 0.90],
  citun: [0.55, 0.95],
  denglongyu: [0.58, 0.95],
  yingwuluo: [0.75, 1.20],
  yinfuyu: [0.85, 1.35],
  shiziyu: [0.68, 1.15],
  hujing: [0.35, 0.60],
  jiyu: [0.40, 0.60],
  jinchang: [0.48, 0.72],
};
let ratioFails = [];
for (const [id, [lo, hi]] of Object.entries(SIDE_TARGETS)) {
  const st = stacks.find(s => s.id === id);
  const im = Stack.renderImage(st, { yaw: 0, pitch: 0 });
  let x0=im.w, x1=-1, y0=im.h, y1=-1;
  for (let y=0; y<im.h; y++) for (let x=0; x<im.w; x++) if (im.rgba[(y*im.w+x)*4+3]) {
    if (x<x0) x0=x; if (x>x1) x1=x; if (y<y0) y0=y; if (y>y1) y1=y;
  }
  const r = (y1-y0+1) / Math.max(1, x1-x0+1);
  if (r < lo || r > hi) ratioFails.push(`${id}=${r.toFixed(2)} (want ${lo}..${hi})`);
}
console.log("Side H/W sanity check:", ratioFails.length === 0 ? "PASS (16/16 iconic targets)" : "FAIL: " + ratioFails.join(", "));
if (ratioFails.length > 0) process.exit(1);
