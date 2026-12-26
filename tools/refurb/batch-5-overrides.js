// 鱼册 · 精修覆盖文件 - 批次 5：珊瑚礁 40 + 深海奇观 30 + 海兽海龟 30 = 100 种
// 统一导出 { metaOverrides, stackOverrides, locomotionOverrides }
// 由 3 个轻量模块合并：batch-5-reef.js (40) + batch-5-deep.js (30) + batch-5-mammals.js (30)
"use strict";

const reef = require("./batch-5-reef.js");
const deep = require("./batch-5-deep.js");
const mammals = require("./batch-5-mammals.js");

const metaOverrides = Object.assign({}, reef.metaOverrides, deep.metaOverrides, mammals.metaOverrides);
const stackOverrides = Object.assign({}, reef.stackOverrides, deep.stackOverrides, mammals.stackOverrides);
const locomotionOverrides = Object.assign({}, reef.locomotionOverrides, deep.locomotionOverrides, mammals.locomotionOverrides);

module.exports = {
  metaOverrides,
  stackOverrides,
  locomotionOverrides,
};
