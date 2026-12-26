// 生成全部 500 种全水生图鉴（原 380 种原封不动 + 新增 120 种）
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const rootDir = path.join(__dirname, "..");
// 1) Re-generate exact 380 species verbatim from build-all-380.js
execFileSync(process.execPath, [path.join(__dirname, "build-all-380.js")], { stdio: "inherit" });

const Stack = require(path.join(rootDir, "sprite-stack.js"));
delete require.cache[require.resolve(path.join(rootDir, "stack-data.js"))];
const baseStacks = require(path.join(rootDir, "stack-data.js"));
if (baseStacks.length !== 380) throw new Error("Expected 380 base stacks, got " + baseStacks.length);

// Load 283 extra metadata from species-extra.js
const extraSandbox = {};
new Function("window", fs.readFileSync(path.join(rootDir, "species-extra.js"), "utf8"))(extraSandbox);
const baseExtraMeta = extraSandbox.YUCE_SPECIES_EXTRA || [];
if (baseExtraMeta.length !== 283) throw new Error("Expected 283 base extra meta, got " + baseExtraMeta.length);

// 2) Build 120 new species
const { EXTRA_120 } = require(path.join(__dirname, "extra-120-defs.js"));
const { buildExtraSpecies } = require(path.join(__dirname, "build-extra-120.js"));
if (EXTRA_120.length !== 120) throw new Error("Expected 120 extra defs, got " + EXTRA_120.length);

const newStacks = [];
for (const d of EXTRA_120) {
  const st = buildExtraSpecies(d);
  const errs = Stack.validate(st);
  if (errs.length) {
    console.error("INVALID EXTRA:", d.id, d.name, errs.slice(0, 5));
    process.exit(1);
  }
  newStacks.push(st);
}

// 3) Combine all 500 species & verify counts & uniqueness
const allStacks = [...baseStacks, ...newStacks];
const idSet = new Set(), nameSet = new Set();
const groupCounts = {}, regionCounts = {}, waterCounts = {};
let minL = 99, maxL = 0, consCount = 0;

for (const s of allStacks) {
  if (idSet.has(s.id)) throw new Error("Duplicate id: " + s.id);
  if (nameSet.has(s.name)) throw new Error("Duplicate name: " + s.name);
  idSet.add(s.id); nameSet.add(s.name);
  groupCounts[s.group] = (groupCounts[s.group] || 0) + 1;
  regionCounts[s.region] = (regionCounts[s.region] || 0) + 1;
  waterCounts[s.category] = (waterCounts[s.category] || 0) + 1;
  minL = Math.min(minL, s.layers);
  maxL = Math.max(maxL, s.layers);
  if (s.conservation) consCount++;
}

console.log("Groups:", groupCounts);
console.log("Regions:", regionCounts, "Waters:", waterCounts);
console.log("Total:", allStacks.length, "Conservation:", consCount, "Layers:", minL + ".." + maxL);
if (allStacks.length !== 500) throw new Error("Total != 500");

// 4) Write species-extra.js (403 extra species: 283 base + 120 new)
const newMeta = EXTRA_120.map(s => {
  const m = { id: s.id, name: s.name, water: s.water, region: s.region, group: s.group, len: s.len, jin: s.jin, hint: s.hint };
  if (s.conservation) m.conservation = true;
  return m;
});
const allExtraMeta = [...baseExtraMeta, ...newMeta];
const extraJs = "// 鱼册 · 扩充 403 种元数据（与原 97 种合计 500 种全水生图鉴）\n"
  + "(function(root){root.YUCE_SPECIES_EXTRA=" + JSON.stringify(allExtraMeta) + ";})(typeof window!=='undefined'?window:globalThis);\n";
fs.writeFileSync(path.join(rootDir, "species-extra.js"), extraJs);

// 5) Write compact RLE stack-data.js for all 500 species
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
  if (st.conservation) o.conservation = true;
  if (st.layerStep != null) o.layerStep = st.layerStep;
  return o;
});

const js = `// 鱼册 · 全部 500 种全水生生物 Sprite Stacking 切片数据（每种 15–30 层）
// 由 tools/build-all-500.js 生成；加载时将紧凑 RLE 还原为标准 yuce-sprite-stack slices 数组。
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

fs.writeFileSync(path.join(rootDir, "stack-data.js"), js);
console.log(`OK: built 500 species, stack-data.js=${(js.length / 1024).toFixed(1)} KB, species-extra.js=${(extraJs.length / 1024).toFixed(1)} KB`);
