// 生成全部 380 种（原 300 种鱼类原封不动 + 新增 80 种非鱼类海洋生物）
// 100% 可重复执行：先由 build-all-300.js 生成 300 种鱼类，再叠加 80 种非鱼类海洋生物。
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const rootDir = path.join(__dirname, "..");
// 1) Re-generate the exact 300 fish verbatim from build-all-300.js
execFileSync(process.execPath, [path.join(__dirname, "build-all-300.js")], { stdio: "inherit" });

const Stack = require(path.join(rootDir, "sprite-stack.js"));
// Clear require cache and load generated 300 stacks & 203 extra meta
delete require.cache[require.resolve(path.join(rootDir, "stack-data.js"))];
const fishStacks = require(path.join(rootDir, "stack-data.js"));
if (fishStacks.length !== 300) throw new Error("Expected 300 fish stacks, got " + fishStacks.length);

// Load 203 extra fish metadata
const extraSandbox = {};
const extraSrc = fs.readFileSync(path.join(rootDir, "species-extra.js"), "utf8");
new Function("window", extraSrc)(extraSandbox);
const fishExtraMeta = (extraSandbox.YUCE_SPECIES_EXTRA || []).map(s => Object.assign({}, s, { group: "鱼类" }));
if (fishExtraMeta.length !== 203) throw new Error("Expected 203 extra fish meta, got " + fishExtraMeta.length);

// 2) Build 80 marine non-fish species
const { MARINE_80 } = require(path.join(__dirname, "marine-80-defs.js"));
const { buildMarineSpecies } = require(path.join(__dirname, "build-marine-80.js"));
if (MARINE_80.length !== 80) throw new Error("Expected 80 marine defs, got " + MARINE_80.length);

const marineStacks = [];
for (const d of MARINE_80) {
  const st = buildMarineSpecies(d);
  const errs = Stack.validate(st);
  if (errs.length) {
    console.error("INVALID MARINE:", d.id, d.name, errs.slice(0, 5));
    process.exit(1);
  }
  marineStacks.push(st);
}

// 3) Combine all 380 species
for (const s of fishStacks) s.group = "鱼类";
const allStacks = [...fishStacks, ...marineStacks];

// Verify uniqueness & counts & no protected species
const PROTECTED = ["中华鲟","达氏鲟","白鲟","胭脂鱼","哲罗鲑","细鳞鲑","松江鲈","花鳗鲡","青海裸鲤","重口裂腹鱼","鹦鹉螺","砗磲","中国鲎","中华锦绣龙虾","锦绣龙虾","红珊瑚","海龟","中华白海豚","绿海龟","玳瑁"];
const idSet = new Set(), nameSet = new Set();
const groupCounts = {};
let minL = 99, maxL = 0;
for (const s of allStacks) {
  if (idSet.has(s.id)) throw new Error("Duplicate id: " + s.id);
  if (nameSet.has(s.name)) throw new Error("Duplicate name: " + s.name);
  if (PROTECTED.includes(s.name)) throw new Error("Protected species forbidden: " + s.name);
  idSet.add(s.id);
  nameSet.add(s.name);
  groupCounts[s.group] = (groupCounts[s.group] || 0) + 1;
  minL = Math.min(minL, s.layers);
  maxL = Math.max(maxL, s.layers);
}
console.log("Group counts:", groupCounts, "total:", allStacks.length, "layers:", minL + ".." + maxL);
if (allStacks.length !== 380 || groupCounts["鱼类"] !== 300 || groupCounts["头足"] !== 12 || groupCounts["虾蟹"] !== 28 || groupCounts["贝螺"] !== 26 || groupCounts["其它海洋"] !== 14) {
  throw new Error("Group counts mismatch!");
}

// 4) Write species-extra.js (283 extra species: 203 fish + 80 marine)
const marineMeta = MARINE_80.map(s => ({
  id: s.id, name: s.name, water: s.water, region: s.region, group: s.group, len: s.len, jin: s.jin, hint: s.hint,
}));
const allExtraMeta = [...fishExtraMeta, ...marineMeta];
const extraJs = "// 鱼册 · 扩充 283 种元数据（扩充鱼类 203 + 非鱼类海洋生物 80 = 与原 97 种合计 380 种）\n"
  + "(function(root){root.YUCE_SPECIES_EXTRA=" + JSON.stringify(allExtraMeta) + ";})(typeof window!=='undefined'?window:globalThis);\n";
fs.writeFileSync(path.join(rootDir, "species-extra.js"), extraJs);

// 5) Write compact RLE stack-data.js for all 380 species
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

const packed = allStacks.map(st => {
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
    rle: st.slices.map(sl => sl.map(encodeRow)),
  };
  if (st.layerStep != null) o.layerStep = st.layerStep;
  return o;
});

const js = `// 鱼册 · 全部 380 种水生与海洋生物 Sprite Stacking 切片数据（鱼类 300 + 非鱼类海洋 80，每种 15–30 层）
// 由 tools/build-all-380.js 生成；加载时将紧凑 RLE 还原为标准 yuce-sprite-stack slices 数组。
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

fs.writeFileSync(path.join(rootDir, "stack-data.js"), js);
console.log(`OK: built 380 species, stack-data.js=${(js.length / 1024).toFixed(1)} KB, species-extra.js=${(extraJs.length / 1024).toFixed(1)} KB`);
