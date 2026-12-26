// 鱼册 · 精修覆盖文件 - 批次 3：全球热门淡水/海钓鱼 100 种
// 模块化合并 batch-3-part1..4.js，统一导出 { metaOverrides, stackOverrides, locomotionOverrides }
"use strict";

const path = require("path");
const batch3 = require(path.join(__dirname, "batch-3.json"));
const { buildGameFish, buildFlatfish, buildLeopardRay } = require(path.join(__dirname, "batch-3-builder.js"));

const defs = Object.assign(
  {},
  require(path.join(__dirname, "batch-3-part1.js")),
  require(path.join(__dirname, "batch-3-part2.js")),
  require(path.join(__dirname, "batch-3-part3.js")),
  require(path.join(__dirname, "batch-3-part4.js"))
);

const metaOverrides = {};
const stackOverrides = {};
const locomotionOverrides = {};

for (const sp of batch3.species) {
  const d = defs[sp.id];
  if (!d) throw new Error("Missing batch-3 definition for species: " + sp.id);

  if (d.meta) metaOverrides[sp.id] = d.meta;
  if (d.loco) locomotionOverrides[sp.id] = d.loco;

  const meta = {
    id: sp.id,
    name: sp.name,
    category: sp.category || sp.water || "淡水",
    water: sp.water || sp.category || "淡水",
    region: sp.region || "global",
    group: sp.group || "鱼类",
    conservation: !!sp.conservation,
  };

  if (d.type === "flatfish") {
    stackOverrides[sp.id] = buildFlatfish(meta, d.spec || {});
  } else if (d.type === "ray") {
    stackOverrides[sp.id] = buildLeopardRay(meta);
  } else {
    stackOverrides[sp.id] = buildGameFish(meta, d.spec || {});
  }
}

module.exports = {
  metaOverrides,
  stackOverrides,
  locomotionOverrides,
};
