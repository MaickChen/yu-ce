// 鱼册 · 精修覆盖文件 - 批次 4：80 种非鱼类海洋生物
// 拆分为 4 个类群子模块并在本文件统一合并导出 { metaOverrides, stackOverrides, locomotionOverrides }
"use strict";

const parts = [
  require("./batch-4-cephalopods.js"),
  require("./batch-4-crustaceans.js"),
  require("./batch-4-mollusks.js"),
  require("./batch-4-others.js"),
];

const metaOverrides = {};
const stackOverrides = {};
const locomotionOverrides = {};

for (const p of parts) {
  Object.assign(metaOverrides, p.metaOverrides || {});
  Object.assign(stackOverrides, p.stackOverrides || {});
  Object.assign(locomotionOverrides, p.locomotionOverrides || {});
}

module.exports = {
  metaOverrides,
  stackOverrides,
  locomotionOverrides,
};
