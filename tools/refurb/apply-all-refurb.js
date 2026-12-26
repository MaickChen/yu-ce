// 鱼册 · 合并 5 个精修批次覆盖并写回主数据 + 全量 500 种校验
// 用法: node tools/refurb/apply-all-refurb.js
"use strict";

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const rootDir = path.join(__dirname, "..", "..");
const baselineDir = path.join(__dirname, "baseline");
const baseStacksPath = path.join(baselineDir, "stacks-500.json");
const baseExtraPath = path.join(baselineDir, "species-extra-403.json");

const Stack = require(path.join(rootDir, "sprite-stack.js"));
const { loadAllOverrides } = require(path.join(__dirname, "art-kit.js"));

// 1) 确保基线快照存在（首次运行自动保存，后续可 100% 幂等重复合入）
fs.mkdirSync(baselineDir, { recursive: true });
if (!fs.existsSync(baseStacksPath) || !fs.existsSync(baseExtraPath)) {
  delete require.cache[require.resolve(path.join(rootDir, "stack-data.js"))];
  const curStacks = require(path.join(rootDir, "stack-data.js"));
  const win = {};
  new Function("window", fs.readFileSync(path.join(rootDir, "species-extra.js"), "utf8"))(win);
  const curExtra = win.YUCE_SPECIES_EXTRA || [];
  if (curStacks.length !== 500 || curExtra.length !== 403) {
    throw new Error("Unexpected baseline counts: stacks=" + curStacks.length + ", extra=" + curExtra.length);
  }
  fs.writeFileSync(baseStacksPath, JSON.stringify(curStacks));
  fs.writeFileSync(baseExtraPath, JSON.stringify(curExtra));
  console.log("Saved pristine 500-species baseline to tools/refurb/baseline/");
}

const baseStacks = JSON.parse(fs.readFileSync(baseStacksPath, "utf8"));
const baseExtra = JSON.parse(fs.readFileSync(baseExtraPath, "utf8"));
const extraIds = new Set(baseExtra.map((s) => s.id));
const validIds = new Set(baseStacks.map((s) => s.id));

// 2) 读取并合并 5 个 batch-X-overrides.js
const { metaOverrides, stackOverrides, locomotionOverrides, stats } = loadAllOverrides(__dirname);
console.log("=== 5 批次覆盖统计 ===");
for (const st of stats) {
  console.log(`  ${st.file}: meta=${st.meta}, stack=${st.stack}, locomotion=${st.locomotion}`);
}

// 校验所有覆盖 ID 必须存在于 500 种中
for (const id of Object.keys(metaOverrides)) {
  if (!validIds.has(id)) throw new Error("metaOverrides 含未知物种 ID: " + id);
}
for (const id of Object.keys(stackOverrides)) {
  if (!validIds.has(id)) throw new Error("stackOverrides 含未知物种 ID: " + id);
}
for (const id of Object.keys(locomotionOverrides)) {
  if (!validIds.has(id)) throw new Error("locomotionOverrides 含未知物种 ID: " + id);
}

// 3) 合并 stackOverrides -> stack-data.js
const mergedStacks = baseStacks.map((st) => {
  const ov = stackOverrides[st.id];
  if (!ov) return st;
  const merged = Object.assign({}, st, ov, {
    format: "yuce-sprite-stack",
    id: st.id,
    name: st.name,
    category: ov.category || st.category,
    region: st.region,
    group: st.group,
  });
  if (st.conservation) merged.conservation = true;
  const errs = Stack.validate(merged);
  if (errs.length) {
    throw new Error(`stackOverrides[${st.id}] 校验失败: ${errs.slice(0, 5).join("; ")}`);
  }
  return merged;
});

function encodeRow(row) {
  let out = "", i = 0;
  while (i < row.length) {
    const ch = row[i];
    let j = i + 1;
    while (j < row.length && row[j] === ch) j++;
    const n = j - i;
    out += (n > 1 ? String(n) : "") + ch;
    i = j;
  }
  return out;
}

const packed = mergedStacks.map((st) => {
  const o = {
    id: st.id,
    name: st.name,
    category: st.category,
    region: st.region || "china",
    group: st.group || "鱼类",
    layers: st.layers,
    width: st.width,
    height: st.height,
    palette: st.palette,
    rle: st.slices.map((sl) => sl.map(encodeRow)),
  };
  if (st.conservation) o.conservation = true;
  if (st.layerStep != null) o.layerStep = st.layerStep;
  return o;
});

const stackJs = `// 鱼册 · 全部 500 种全水生生物 Sprite Stacking 切片数据（每种 15–30 层）
// 由 tools/refurb/apply-all-refurb.js 合并生成；加载时将紧凑 RLE 还原为标准 yuce-sprite-stack slices 数组。
(function (root) {
  "use strict";
  function decRow(s) {
    var out = "", n = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c >= 48 && c <= 57) { n = n * 10 + (c - 48); }
      else { out += n ? s[i].repeat(n) : s[i]; n = 0; }
    }
    return out;
  }
  var RAW = ${JSON.stringify(packed)};
  var STACKS = RAW.map(function (o) {
    var st = {
      format: "yuce-sprite-stack",
      id: o.id,
      name: o.name,
      category: o.category,
      region: o.region || "china",
      group: o.group || "鱼类",
      layers: o.layers,
      width: o.width,
      height: o.height,
      palette: o.palette,
      slices: o.rle.map(function (sl) { return sl.map(decRow); }),
    };
    if (o.conservation) st.conservation = true;
    if (o.layerStep != null) st.layerStep = o.layerStep;
    return st;
  });
  var BY_ID = {};
  STACKS.forEach(function (s) { BY_ID[s.id] = s; });
  root.YUCE_STACKS = STACKS;
  root.YUCE_STACK_BY_ID = BY_ID;
  if (typeof module !== "undefined" && module.exports) module.exports = STACKS;
})(typeof window !== "undefined" ? window : globalThis);
`;
fs.writeFileSync(path.join(rootDir, "stack-data.js"), stackJs);

// 4) 合并 metaOverrides -> species-extra.js（403 种直接合入 + 原 97 种写入 YUCE_META_PATCHES）
const base97Patches = {};
for (const [id, patch] of Object.entries(metaOverrides)) {
  if (!extraIds.has(id)) {
    const clean = {};
    if (Array.isArray(patch.lenCm) && patch.lenCm.length >= 2) clean.len = patch.lenCm.slice(0, 2);
    else if (Array.isArray(patch.len) && patch.len.length >= 2) clean.len = patch.len.slice(0, 2);
    if (Array.isArray(patch.jin) && patch.jin.length >= 2) clean.jin = patch.jin.slice(0, 2);
    if (typeof patch.hint === "string") clean.hint = patch.hint;
    else if (typeof patch.note === "string") clean.hint = patch.note;
    if (typeof patch.water === "string") clean.water = patch.water;
    if (typeof patch.conservation === "boolean") clean.conservation = patch.conservation;
    if (Object.keys(clean).length) base97Patches[id] = clean;
  }
}

const mergedExtra = baseExtra.map((sp) => {
  const patch = metaOverrides[sp.id];
  if (!patch) return sp;
  const out = Object.assign({}, sp);
  if (Array.isArray(patch.lenCm) && patch.lenCm.length >= 2) out.len = patch.lenCm.slice(0, 2);
  else if (Array.isArray(patch.len) && patch.len.length >= 2) out.len = patch.len.slice(0, 2);
  if (Array.isArray(patch.jin) && patch.jin.length >= 2) out.jin = patch.jin.slice(0, 2);
  if (typeof patch.hint === "string") out.hint = patch.hint;
  else if (typeof patch.note === "string") out.hint = patch.note;
  if (typeof patch.water === "string") out.water = patch.water;
  if (typeof patch.conservation === "boolean") out.conservation = patch.conservation;
  return out;
});

const extraJs =
  "// 鱼册 · 扩充 403 种元数据（与原 97 种合计 500 种全水生图鉴，含原 97 种精修补丁 YUCE_META_PATCHES）\n" +
  "(function(root){" +
  "root.YUCE_SPECIES_EXTRA=" + JSON.stringify(mergedExtra) + ";" +
  "root.YUCE_META_PATCHES=" + JSON.stringify(base97Patches) + ";" +
  "})(typeof window!=='undefined'?window:globalThis);\n";
fs.writeFileSync(path.join(rootDir, "species-extra.js"), extraJs);

// 5) 生成 locomotion-overrides.js
const locJs = `// 鱼册 · 运动模态与水层精细覆盖表（由 tools/refurb/apply-all-refurb.js 自动生成）
(function (root) {
  "use strict";
  const OVERRIDES = ${JSON.stringify(locomotionOverrides, null, 2)};
  if (typeof module !== "undefined" && module.exports) module.exports = OVERRIDES;
  if (root) root.YUCE_LOCOMOTION_OVERRIDES = OVERRIDES;
})(typeof window !== "undefined" ? window : globalThis);
`;
fs.writeFileSync(path.join(rootDir, "locomotion-overrides.js"), locJs);

console.log(`Wrote stack-data.js (${(stackJs.length / 1024).toFixed(1)} KB), species-extra.js (${(extraJs.length / 1024).toFixed(1)} KB), locomotion-overrides.js (${Object.keys(locomotionOverrides).length} overrides)`);

// 6) 自动执行全量 500 种校验 + 19 模态运动引擎校验
console.log("\n=== Running verify-500.js ===");
execFileSync(process.execPath, [path.join(rootDir, "tools", "verify-500.js")], { stdio: "inherit" });
console.log("\n=== Running test-swim-engine.js ===");
execFileSync(process.execPath, [path.join(rootDir, "tools", "test-swim-engine.js")], { stdio: "inherit" });
console.log("\nALL REFURB MERGE & VERIFICATION PASSED!");
