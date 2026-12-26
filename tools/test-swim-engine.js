// 多运动模态生物游动引擎全量校验（零 DOM）：500 物种运动模态审计 + 物理仿真与生物学事实断言
"use strict";
const assert = require("assert");
const path = require("path");

global.window = global;
require(path.join(__dirname, "../fish.js"));
require(path.join(__dirname, "../species-extra.js"));
require(path.join(__dirname, "../stack-data.js"));
const EngineMod = require(path.join(__dirname, "../swim-engine.js"));
const { LOCOMOTION, LOCOMOTION_LABELS, STATES } = EngineMod;

const allSpecies = [...global.YUCE_SPECIES, ...global.YUCE_SPECIES_EXTRA];
const stacksById = global.YUCE_STACK_BY_ID;
const byId = Object.fromEntries(allSpecies.map((s) => [s.id, s]));

assert.strictEqual(allSpecies.length, 500, "应加载全部 500 种物种");

// 1. 全量 500 种运动模态审计
const modeBuckets = {};
for (const m of Object.keys(LOCOMOTION)) modeBuckets[m] = [];

const forbiddenCarangiformRe = /螺|鲍|蛤|蚌|蚬|蛏|蚝|扇贝|贻贝|蟹|虾|龙虾|螯虾|具足虫|海葵|管虫|海鞘|藤壶|水母|海蜇|海天使|海龟|玳瑁|棱皮龟|草龟|红耳龟|中华鳖|牛蛙|侧褶蛙|蟾蜍|鲸|海豚|江豚|海牛|儒艮|海豹|海狮|海象|海狗|海獭|海马|海龙|花园鳗|翻车鱼|箱鲀|海星|海胆|海参|叶羊|海饼干|比目|鲽|鲆|鳎|多宝鱼|鳐|魟|章鱼|乌贼|鱿|鹦鹉螺/;

for (const sp of allSpecies) {
  const st = stacksById[sp.id];
  assert.ok(st, "缺少切片数据: " + sp.id);
  const p = EngineMod.deriveSpeciesProfile(sp, st);
  assert.ok(modeBuckets[p.locomotion], "未知运动模态: " + p.locomotion);
  modeBuckets[p.locomotion].push(sp.name);
  assert.ok(p.locomotionLabel && p.locomotionLabel.length > 0, "缺少运动方式中文名: " + sp.id);

  // 严禁任何非鱼类/特殊生物被误归到常规鱼类左右摆尾模式
  if (p.locomotion === LOCOMOTION.FISH_CARANGIFORM && !/虾虎鱼|玳瑁石斑|白甲鱼/.test(sp.name)) {
    assert.ok(!forbiddenCarangiformRe.test(sp.name), "物种被误分到常规鱼类左右摆尾: " + sp.id + " " + sp.name);
  }
}

console.log("=== [1/4] 500 种水生生物运动模态统计 ===");
let totalChecked = 0;
for (const [m, names] of Object.entries(modeBuckets)) {
  totalChecked += names.length;
  console.log(`  ${m.padEnd(20)} (${LOCOMOTION_LABELS[m]}): ${String(names.length).padStart(3)} 种 | 例: ${names.slice(0, 4).join("、")}`);
}
assert.strictEqual(totalChecked, 500);

// 2. 生物学事实专项 600 帧验证（涵盖 10 类代表物种同缸仿真）
const showcaseIds = [
  "dazhaxie",       // 中华绒螯蟹 - CRAB_SIDEWAYS
  "tianluo",        // 中华圆田螺 - BENTHIC_CRAWL
  "hebang",         // 三角帆蚌   - BIVALVE_REST
  "lvhaikui",       // 绿海葵     - SESSILE_SWAY
  "huayuanman",     // 花园鳗     - GARDEN_EEL
  "qingxia",        // 青虾       - SHRIMP_CRAWL_DART
  "haiyueshuimu",   // 海月水母   - JELLYFISH_PULSE
  "hujing",         // 虎鲸       - CETACEAN_FLUKE
  "lvhaigui",       // 绿海龟     - RIGID_PADDLE
  "haima",          // 线纹海马   - SEAHORSE_UPRIGHT
  "fancheyu",       // 翻车鱼     - RIGID_FIN_FISH
  "kongyao",        // 孔鳐       - RAY_FLAP
  "gongzixiaochou", // 公子小丑鱼 - FISH_CARANGIFORM
];

const bioEngine = new EngineMod.SwimEngine({ width: 1280, height: 720, depth: 360, seed: 2026 });
for (const id of showcaseIds) {
  bioEngine.addFish(byId[id], stacksById[id]);
}

let crabMovedFrames = 0;
let maxCrabPerpErr = 0;
let shrimpDartFrames = 0;
let whaleVertWaveSeen = false;
let jellyPulseRange = [Infinity, -Infinity];
let rayWingSeen = false;

// 在第 200 帧主动触发一次青虾受惊弹射，确保倒退弹射逻辑被完整实测
for (let frame = 0; frame < 600; frame++) {
  if (frame === 200) {
    const qx = bioEngine.fish.find((x) => x.speciesId === "qingxia");
    if (qx) { qx.state = STATES.BURST; qx.stateTimer = 0.5; }
  }
  const snap = bioEngine.step(1 / 60);
  for (const f of snap) {
    // 无 NaN / 越界
    for (const k of ["x", "y", "z", "vx", "vy", "vz", "speed", "yaw", "pitch", "waveAmp", "verticalWaveAmp", "pulseScaleX", "pulseScaleY"]) {
      assert.ok(Number.isFinite(f[k]), "NaN on " + f.name + "." + k);
    }
    assert.ok(f.x >= 0 && f.x <= bioEngine.width, "X 越界: " + f.name);
    assert.ok(f.y >= 0 && f.y <= bioEngine.height, "Y 越界: " + f.name);

    const floorY = EngineMod.sandSurfaceY(f.x, bioEngine.height);

    // 固着 & 贴底物种 600 帧内始终贴沙，绝不飘空！
    if (["lvhaikui", "huayuanman", "hebang", "tianluo", "dazhaxie"].includes(f.speciesId)) {
      assert.ok(Math.abs(f.y - floorY) < 12, `底栖/固着生物 ${f.name} 漂离沙面! y=${f.y}, floorY=${floorY}`);
      assert.strictEqual(f.waveAmp, 0, `底栖/固着生物 ${f.name} 不得左右扭鱼腰!`);
    }

    // 螃蟹：移动方向严格垂直于朝向 yaw！
    if (f.speciesId === "dazhaxie" && f.speed > 5) {
      crabMovedFrames++;
      const dot = Math.abs((Math.cos(f.yaw) * f.vx + Math.sin(f.yaw) * f.vz) / f.speed);
      if (dot > maxCrabPerpErr) maxCrabPerpErr = dot;
    }

    // 青虾：冲刺时向后弹射退游（速度与朝向反向）
    if (f.speciesId === "qingxia" && f.state === STATES.BURST && f.speed > 10) {
      shrimpDartFrames++;
      const dot = (Math.cos(f.yaw) * f.vx + Math.sin(f.yaw) * f.vz) / f.speed;
      assert.ok(dot < -0.99, "虾冲刺时应向后弹射退游，当前 dot=" + dot);
    }

    // 虎鲸：水平摆尾=0，上下打尾>0
    if (f.speciesId === "hujing") {
      assert.strictEqual(f.waveAmp, 0, "鲸豚不得左右甩尾!");
      if (f.verticalWaveAmp > 0.2) whaleVertWaveSeen = true;
    }

    // 绿海龟 & 海马：刚性不弯
    if (f.speciesId === "lvhaigui" || f.speciesId === "haima") {
      assert.strictEqual(f.waveAmp, 0, f.name + " 躯干应刚性不弯曲!");
    }

    // 海月水母：伞盖脉动缩放，不左右甩尾
    if (f.speciesId === "haiyueshuimu") {
      assert.strictEqual(f.waveAmp, 0, "水母不得左右摆尾!");
      if (f.pulseScaleX < jellyPulseRange[0]) jellyPulseRange[0] = f.pulseScaleX;
      if (f.pulseScaleX > jellyPulseRange[1]) jellyPulseRange[1] = f.pulseScaleX;
    }

    // 孔鳐：双翼扇动，不左右甩尾
    if (f.speciesId === "kongyao") {
      assert.strictEqual(f.waveAmp, 0, "鳐鱼不得左右甩尾!");
      if (f.wingAmp > 0.5) rayWingSeen = true;
    }
  }
}

assert.ok(crabMovedFrames > 60, "螃蟹应在 600 帧内有横行移动");
assert.ok(shrimpDartFrames > 10, "青虾冲刺应触发倒退弹射，当前帧数=" + shrimpDartFrames);
assert.ok(maxCrabPerpErr < 1e-6, "螃蟹移动方向必须严格垂直于朝向 yaw，误差=" + maxCrabPerpErr);
assert.ok(whaleVertWaveSeen, "虎鲸应产生上下打尾波形");
assert.ok(jellyPulseRange[1] - jellyPulseRange[0] > 0.12, "水母应有明显伞盖脉动缩放");
assert.ok(rayWingSeen, "孔鳐应产生双翼扇动");

console.log("=== [2/4] 生物学事实专项 600 帧校验通过 ===", {
  crabMovedFrames,
  maxCrabPerpErr: +maxCrabPerpErr.toExponential(2),
  shrimpDartFrames,
  whaleVertWaveSeen,
  jellyPulseRange: jellyPulseRange.map((v) => +v.toFixed(3)),
  rayWingSeen,
  overlapPairs: bioEngine.stats.overlapPairs,
});

// 3. 随机 15 条常规生态缸 600 帧防穿模与 5 状态检验
const mixEngine = new EngineMod.SwimEngine({ width: 1280, height: 720, depth: 360, seed: 42 });
mixEngine.populateRandom(allSpecies, stacksById, 15);
const seenStates = new Set();
let maxOverlap = 0;
for (let f = 0; f < 600; f++) {
  const snap = mixEngine.step(1 / 60);
  if (mixEngine.stats.overlapPairs > maxOverlap) maxOverlap = mixEngine.stats.overlapPairs;
  for (const x of snap) seenStates.add(x.state);
}
for (const st of Object.values(STATES)) assert.ok(seenStates.has(st), "未触发状态: " + st);
assert.strictEqual(maxOverlap, 0, "随机 15 条生态缸不应出现严重 3D 重叠穿模");
console.log("=== [3/4] 随机 15 条生态缸 600 帧通过 ===", { seenStates: [...seenStates], maxOverlap });

// 4. 同种聚群检验（4 条蓝吊）
const schoolEngine = new EngineMod.SwimEngine({ width: 1280, height: 720, depth: 360, seed: 99 });
for (let i = 0; i < 4; i++) schoolEngine.addFish(byId.landiao, stacksById.landiao);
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
console.log("=== [4/4] 同种聚群通过 ===", { avgAlignment: +avgAlignment.toFixed(3) });
console.log("ALL MULTI-LOCOMOTION TESTS PASSED!");
