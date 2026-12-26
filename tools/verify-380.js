// 全量 380 种自动化校验脚本
"use strict";
const fs = require("fs");
const path = require("path");
const rootDir = path.join(__dirname, "..");

const Stack = require(path.join(rootDir, "sprite-stack.js"));
const stacks = require(path.join(rootDir, "stack-data.js"));

// Load fish.js + species-extra.js in a sandbox to verify window.YUCE_SPECIES === 380
const win = {};
new Function("window", fs.readFileSync(path.join(rootDir, "species-extra.js"), "utf8"))(win);
new Function("window", fs.readFileSync(path.join(rootDir, "fish.js"), "utf8"))(win);
const species = win.YUCE_SPECIES;

console.log("YUCE_STACKS:", stacks.length, "YUCE_SPECIES:", species.length);
if (stacks.length !== 380 || species.length !== 380) throw new Error("Count != 380");

const PROTECTED = new Set(["中华鲟","达氏鲟","白鲟","胭脂鱼","哲罗鲑","细鳞鲑","松江鲈","花鳗鲡","青海裸鲤","重口裂腹鱼","鹦鹉螺","砗磲","中国鲎","中华锦绣龙虾","锦绣龙虾","红珊瑚","海龟","中华白海豚","绿海龟","玳瑁"]);
const groups = {}, regions = {}, waters = {};
const ids = new Set(), names = new Set();
let minL = 99, maxL = 0, valErrs = 0;

for (let i = 0; i < 380; i++) {
  const st = stacks[i], sp = species[i];
  if (st.id !== sp.id || st.name !== sp.name) {
    throw new Error(`Order/id mismatch at ${i}: ${st.id}/${st.name} vs ${sp.id}/${sp.name}`);
  }
  if (ids.has(st.id)) throw new Error("Dup id: " + st.id);
  if (names.has(st.name)) throw new Error("Dup name: " + st.name);
  if (PROTECTED.has(st.name)) throw new Error("Protected: " + st.name);
  ids.add(st.id); names.add(st.name);

  if (st.layers < 15 || st.layers > 30) throw new Error(`Layer out of range ${st.id}: ${st.layers}`);
  minL = Math.min(minL, st.layers);
  maxL = Math.max(maxL, st.layers);

  const errs = Stack.validate(st);
  if (errs.length) {
    valErrs += errs.length;
    console.error("Validate err", st.id, errs.slice(0, 3));
  }

  groups[st.group] = (groups[st.group] || 0) + 1;
  regions[st.region] = (regions[st.region] || 0) + 1;
  waters[st.category] = (waters[st.category] || 0) + 1;
}

// Check 0 visual duplicate signatures + enclosed interior holes (ignoring single-pixel natural gaps between appendages)
const sigMap = new Map();
let dupSigs = 0;
let holeSpecies = [];
const TOP_PITCH = win.YUCE_TOP_PITCH_IDS || {};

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
      // BFS component size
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

for (const st of stacks) {
  const isFlat = !!TOP_PITCH[st.id];
  const pitch = isFlat ? 44 : 26;
  const im = Stack.renderImage(st, { yaw: 24, pitch });
  // Signature: dimensions + sampled RGBA hash
  let h1 = 2166136261, h2 = 16777619;
  for (let i = 0; i < im.rgba.length; i += 4) {
    if (im.rgba[i + 3]) {
      h1 = Math.imul(h1 ^ (im.rgba[i] + im.rgba[i+1]*3 + im.rgba[i+2]*7), 16777619) >>> 0;
      h2 = Math.imul(h2 ^ ((i >> 2) + im.rgba[i]), 2654435761) >>> 0;
    }
  }
  const sig = `${im.w}x${im.h}:${h1}:${h2}`;
  if (sigMap.has(sig)) {
    dupSigs++;
    console.error("DUP VISUAL SIG:", st.id, "==", sigMap.get(sig));
  } else {
    sigMap.set(sig, st.id);
  }

  // Check holes across 4 angles for the 80 new marine species (and all 380)
  for (const yaw of [22, 112, 202, 292]) {
    const rot = Stack.renderImage(st, { yaw, pitch });
    const hCount = countLargeEnclosedHoles(rot);
    if (hCount > 0) {
      holeSpecies.push(`${st.id}(yaw=${yaw},holes=${hCount})`);
      break;
    }
  }
}

console.log("Groups:", groups);
console.log("Regions:", regions);
console.log("Waters:", waters);
console.log("Layers:", minL + ".." + maxL);
console.log("Validate errors:", valErrs);
console.log("Visual duplicate signatures:", dupSigs);
console.log("Enclosed holes (>=2px):", holeSpecies.length, holeSpecies.slice(0, 15));

if (valErrs > 0 || dupSigs > 0) process.exit(1);
