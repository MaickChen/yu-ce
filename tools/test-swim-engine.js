// 独立校验 swim-engine.js（零 DOM）：500 物种参数推导 + 600 帧物理仿真 + 同种聚群测试
"use strict";
const assert = require("assert");
const path = require("path");

// 加载全部 500 种物种与切片数据
global.window = global;
require(path.join(__dirname, "../fish.js"));
require(path.join(__dirname, "../species-extra.js"));
require(path.join(__dirname, "../stack-data.js"));
const EngineMod = require(path.join(__dirname, "../swim-engine.js"));

const allSpecies = [...global.YUCE_SPECIES, ...global.YUCE_SPECIES_EXTRA];
const stacksById = global.YUCE_STACK_BY_ID;

assert.strictEqual(allSpecies.length, 500, "应加载全部 500 种物种");

// 1. 校验全部 500 种 deriveSpeciesProfile
const layerCounts = { top: 0, mid: 0, bottom: 0 };
let minScale = Infinity, maxScale = 0;
for (const sp of allSpecies) {
  const st = stacksById[sp.id];
  assert.ok(st, "缺少切片数据: " + sp.id);
  const p = EngineMod.deriveSpeciesProfile(sp, st);
  assert.ok(Number.isFinite(p.sizeScale) && p.sizeScale > 0.5 && p.sizeScale < 2.5, "sizeScale 异常: " + sp.id);
  assert.ok(Number.isFinite(p.baseSpeed) && p.baseSpeed > 10, "baseSpeed 异常: " + sp.id);
  assert.ok(Number.isFinite(p.avoidRadius) && p.avoidRadius >= 20, "avoidRadius 异常: " + sp.id);
  assert.ok(["top", "mid", "bottom"].includes(p.waterLayer), "waterLayer 异常: " + sp.id);
  layerCounts[p.waterLayer]++;
  if (p.sizeScale < minScale) minScale = p.sizeScale;
  if (p.sizeScale > maxScale) maxScale = p.sizeScale;
}
console.log("[1/3] 500 物种参数推导通过:", { layerCounts, scaleRange: [+minScale.toFixed(3), +maxScale.toFixed(3)] });

// 2. 15 条鱼连续 600 帧（10 秒 @60fps）仿真校验
const engine = new EngineMod.SwimEngine({ width: 1280, height: 720, depth: 360, seed: 42 });
engine.populateRandom(allSpecies, stacksById, 15);
assert.strictEqual(engine.fish.length, 15);

const seenStates = new Set();
let maxYawErr = 0;
let severeOverlapFrames = 0;
let totalOverlapPairs = 0;

for (let frame = 0; frame < 600; frame++) {
  const snap = engine.step(1 / 60);
  if (engine.stats.overlapPairs > 0) {
    severeOverlapFrames++;
    totalOverlapPairs += engine.stats.overlapPairs;
  }
  for (const f of snap) {
    seenStates.add(f.state);
    for (const k of ["x", "y", "z", "vx", "vy", "vz", "speed", "yaw", "pitch", "wavePhase", "waveAmp", "turnBend", "pectoralPhase", "pectoralAmp"]) {
      assert.ok(Number.isFinite(f[k]), "出现 NaN/Inf: " + k + " on " + f.name);
    }
    assert.ok(f.x >= 0 && f.x <= engine.width, "X 越界: " + f.x);
    assert.ok(f.y >= 0 && f.y <= engine.height, "Y 越界: " + f.y);
    assert.ok(f.z >= 0 && f.z <= engine.depth, "Z 越界: " + f.z);

    // 校验鱼头朝向 yaw 与水平速度向量 (vx, vz) 严格一致
    const velYaw = Math.atan2(f.vz, f.vx);
    let diff = Math.abs(velYaw - f.yaw);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > maxYawErr) maxYawErr = diff;
  }
}

for (const st of Object.values(EngineMod.STATES)) {
  assert.ok(seenStates.has(st), "600 帧内未触发状态: " + st);
}
assert.ok(maxYawErr < 1e-6, "yaw 与速度方向偏差过大: " + maxYawErr);
assert.ok(severeOverlapFrames < 25, "严重重叠帧数偏多: " + severeOverlapFrames);
console.log("[2/3] 15 条鱼 600 帧仿真通过:", {
  seenStates: [...seenStates],
  maxYawErr: +maxYawErr.toExponential(2),
  severeOverlapFrames,
  totalOverlapPairs,
});

// 3. 同种聚群行为验证（4 条蓝吊放进同缸，检查同种航向对齐度明显高于随机）
const landiao = allSpecies.find((s) => s.id === "landiao");
const schoolEngine = new EngineMod.SwimEngine({ width: 1280, height: 720, depth: 360, seed: 99 });
for (let i = 0; i < 4; i++) {
  schoolEngine.addFish(landiao, stacksById[landiao.id]);
}
// 让 4 条蓝吊靠得比较近以测试聚群跟游
schoolEngine.fish[0].x = 500; schoolEngine.fish[0].y = 220; schoolEngine.fish[0].z = 180;
schoolEngine.fish[1].x = 610; schoolEngine.fish[1].y = 240; schoolEngine.fish[1].z = 190;
schoolEngine.fish[2].x = 560; schoolEngine.fish[2].y = 200; schoolEngine.fish[2].z = 160;
schoolEngine.fish[3].x = 660; schoolEngine.fish[3].y = 230; schoolEngine.fish[3].z = 175;

let alignSum = 0;
for (let frame = 0; frame < 360; frame++) {
  const snap = schoolEngine.step(1 / 60);
  if (frame >= 180) {
    let sx = 0, sz = 0;
    for (const f of snap) { sx += Math.cos(f.yaw); sz += Math.sin(f.yaw); }
    alignSum += Math.hypot(sx, sz) / snap.length;
  }
}
const avgAlignment = alignSum / 180;
assert.ok(avgAlignment > 0.55, "同种聚群对齐度不足: " + avgAlignment);
console.log("[3/3] 同种聚群验证通过: 4 条蓝吊平均同向对齐度 =", +avgAlignment.toFixed(3));
console.log("ALL SWIM ENGINE TESTS PASSED!");
