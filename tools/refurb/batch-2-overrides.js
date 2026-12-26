// 鱼册 · 精修覆盖文件 - 批次 2：国内河口/近海/远海鱼 107 种
// 统一导出 { metaOverrides, stackOverrides, locomotionOverrides }
// 由 batch-2-part1.js .. batch-2-part4.js + batch-2-builders.js 模块化组装
"use strict";

const path = require("path");
const fs = require("fs");

const batch2Info = JSON.parse(fs.readFileSync(path.join(__dirname, "batch-2.json"), "utf8"));
const metaById = Object.fromEntries(batch2Info.species.map((s) => [s.id, s]));

const parts = [
  require("./batch-2-part1"),
  require("./batch-2-part2"),
  require("./batch-2-part3"),
  require("./batch-2-part4"),
];

const metaOverrides = {};
const locomotionOverrides = {};
const stackOverrides = {};

for (const p of parts) {
  Object.assign(metaOverrides, p.META || {});
  Object.assign(locomotionOverrides, p.LOCOMOTION || {});
  for (const [id, buildFn] of Object.entries(p.SPECS || {})) {
    const m = metaById[id];
    if (!m) throw new Error("batch-2-overrides: unknown species id " + id);
    stackOverrides[id] = buildFn(m);
  }
}

module.exports = {
  metaOverrides,
  stackOverrides,
  locomotionOverrides,
};
