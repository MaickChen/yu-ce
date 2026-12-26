// 鱼册 · 批次 3 精修定义 Part 3（第 51–75 种：枪鱼/旗鱼/剑鱼/海鲢/鲹/海鳟/鳕/比目/笛鲷）
"use strict";

module.exports = {
  // 51. 狗牙金枪鱼 Dogtooth Tuna — 银灰重装礁海金枪 + 粗壮尖牙 + 白尖第一/第二背鳍与臀鳍 + 深叉尾
  gouyajinqiang: {
    meta: { lenCm: [80, 180] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 74, height: 22, layers: 24, profile: "torpedo", fangs: true, juttingJaw: true,
      back: "#3a4c5a", mid: "#9aaab6", belly: "#e8eef2",
      dorsal: "tunaSickle", dorsalBase: "#485c6a", dorsalTip: "#f0f4f6",
      sickleColor: "#485c6a", sickleTip: "#f2f6f8", finletColor: "#788a96",
      analBase: "#4c5e6c", analTip: "#f0f4f6",
      tail: "lunate", tailBase: "#3c4c58", tailTip: "#6a7c88",
      eyeIris: "#dce4e8", seed: 151,
    },
  },
  // 52. 大西洋蓝枪鱼 Atlantic Blue Marlin — 长圆矛吻 + 高尖钴蓝镰刀背鳍 + 亮电蓝竖带 + 刚性弯月尾
  lanqiangyu: {
    meta: { lenCm: [200, 380] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 96, height: 22, layers: 27, dorsalRoom: 9, profile: "billfish",
      billLen: 18, billStyle: "sword", billColor: "#1d386a", pecStyle: "marlin",
      back: "#19366e", mid: "#4e7cb8", belly: "#edf2f6",
      dorsal: "marlin", marlinPeak: 0.96, dorsalBase: "#1c3c7e", dorsalTip: "#4a84d4",
      bars: { count: 12, color: "#68a8f4", halfWidth: 0.7, u0: 0.14, u1: 0.78, zLow: 0.05 },
      tail: "lunate", tailLen: 16, tailBase: "#1d345c", tailTip: "#486898",
      eyeIris: "#d8e4f0", seed: 152,
    },
  },
  // 53. 黑枪鱼 Black Marlin — 最粗壮枪鱼体型 + 深青灰炭背配银白腹（非纯黑块）+ 较低圆背鳍 + 刚性宽胸鳍
  heiqiangyu: {
    meta: { lenCm: [200, 400] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 94, height: 24, layers: 26, dorsalRoom: 7, profile: "billfish",
      billLen: 15, billStyle: "sword", billColor: "#222c38", pecStyle: "marlin",
      back: "#24303e", mid: "#6c7c8c", belly: "#e4eaee",
      dorsal: "marlin", marlinPeak: 0.68, dorsalBase: "#24303e", dorsalTip: "#4c5c6c",
      pecColor: "#263240", pecTip: "#506070",
      tail: "lunate", tailLen: 16, tailBase: "#24303e", tailTip: "#4a5a6a",
      eyeIris: "#cfd8e0", seed: 153,
    },
  },
  // 54. 条纹枪鱼 Striped Marlin — 侧扁修长 + 最高尖耸背鳍 + 14 条电光钴紫亮竖带
  tiaowenqiangyu: {
    meta: { lenCm: [160, 300] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 96, height: 20, layers: 28, dorsalRoom: 10, profile: "billfish",
      billLen: 18, billStyle: "sword", billColor: "#1f3c72", pecStyle: "marlin",
      back: "#203e74", mid: "#7294c2", belly: "#eef3f8",
      dorsal: "marlin", marlinPeak: 1.0, dorsalBase: "#204286", dorsalTip: "#5c94e0",
      bars: { count: 14, color: "#5896f0", halfWidth: 0.8, u0: 0.12, u1: 0.78, zLow: 0.15 },
      tail: "lunate", tailLen: 16, tailBase: "#243e6c", tailTip: "#5678aa",
      eyeIris: "#dce6f0", seed: 154,
    },
  },
  // 55. 太平洋旗鱼 Pacific Sailfish — 极纤长针剑吻 + 标志性高耸靛蓝黑斑巨帆背鳍 + 淡蓝点竖列
  taipingyangqiyu: {
    meta: { lenCm: [180, 300] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "top" },
    spec: {
      width: 96, height: 20, layers: 30, dorsalRoom: 13, profile: "billfish",
      billLen: 20, billStyle: "sword", billColor: "#1c3462", pecStyle: "marlin",
      back: "#1e3a70", mid: "#6c8eb8", belly: "#eef3f7",
      dorsal: "sail", sailU0: 0.16, sailU1: 0.82, dorsalBase: "#1e3e86", dorsalTip: "#3c6ac4",
      sailSpotColor: "#101828",
      bars: { count: 13, color: "#80b4ec", halfWidth: 0.5, u0: 0.16, u1: 0.78, zLow: 0.1 },
      tail: "lunate", tailLen: 16, tailBase: "#203866", tailTip: "#4a6ea4",
      eyeIris: "#dce6f0", seed: 155,
    },
  },
  // 56. 剑鱼 Swordfish — 超长扁宽阔剑吻 + 鲨鱼式高大硬朗镰刀背鳍 + 巨眼 + 青铜黑背银腹
  jianyu2: {
    meta: { lenCm: [180, 350] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 96, height: 22, layers: 28, dorsalRoom: 10, profile: "billfish", bigEye: true,
      billLen: 22, billStyle: "sword", billColor: "#242c38", pecStyle: "marlin",
      back: "#26303c", mid: "#6e7c8a", belly: "#e6ecef",
      dorsal: "sharkSickle", dorsalBase: "#222c38", dorsalTip: "#4c5c6c",
      tail: "lunate", tailLen: 16, tailBase: "#242e3a", tailTip: "#4e5e6e",
      eyeIris: "#98c0dc", seed: 156,
    },
  },
  // 57. 刺鲅 Wahoo — 超修长剃刀鱼雷 + 尖喙口 + 钢蓝背配 20 条清晰钴蓝虎纹竖带 + 离鳍
  ciba: {
    meta: { lenCm: [90, 190] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "top" },
    spec: {
      width: 84, height: 18, layers: 19, profile: "slender", billLen: 5, billStyle: "needle",
      back: "#1e4472", mid: "#90b0cc", belly: "#eef4f8",
      dorsal: "tunaSickle", dorsalBase: "#264e7c", dorsalTip: "#5c88b4", finletColor: "#365c86",
      bars: { count: 18, color: "#2864a8", halfWidth: 0.7, u0: 0.10, u1: 0.80, zLow: 0.15 },
      tail: "lunate", tailBase: "#264468", tailTip: "#5478a0",
      eyeIris: "#d8e4ec", seed: 157,
    },
  },
  // 58. 大西洋鲭 Atlantic Mackerel — 翡翠蓝绿背波浪虎纹 + 洁净珍珠银腹 + 小离鳍
  daxiyangqing: {
    meta: { lenCm: [28, 48] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "top" },
    spec: {
      width: 68, height: 18, layers: 19, profile: "torpedo",
      back: "#1c5a5c", mid: "#70a8a4", belly: "#f0f6f8",
      dorsal: "tunaSickle", dorsalBase: "#2e6468", dorsalTip: "#6a9ea0", finletColor: "#4a7a7c",
      bars: { count: 15, color: "#14383c", halfWidth: 0.6, u0: 0.14, u1: 0.80, slant: 0.25, zLow: -0.2 },
      tail: "deepFork", tailBase: "#326064", tailTip: "#68989c",
      eyeIris: "#dce6e8", seed: 158,
    },
  },
  // 59. 大海鲢 Atlantic Tarpon — 镜银巨鳞装甲 + 上翘斗牛犬下颚 + 标志性背鳍末根长飘丝 + 深叉尾
  dahailian: {
    meta: { lenCm: [100, 220] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 76, height: 20, layers: 24, profile: "fusiform", juttingJaw: true,
      back: "#3a5262", mid: "#c4d2dc", belly: "#f4f8fa",
      dorsal: "singleShort", tarponFilament: true, dorsalBase: "#4c6474", dorsalTip: "#90a8b8",
      tail: "deepFork", tailBase: "#546a78", tailTip: "#8ca2b0",
      scaleAlt: "#e6f0f6", scaleDensity: 0.36, eyeIris: "#d8dce0", seed: 159,
    },
  },
  // 60. 北梭鱼 Bonefish — 子弹流线镜银体 + 圆锥突出上吻（下位口）+ 淡灰深叉尾
  beisuoyu: {
    meta: { lenCm: [40, 75] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "bottom" },
    spec: {
      width: 72, height: 18, layers: 20, profile: "fusiform",
      back: "#4c626e", mid: "#c8d6de", belly: "#f4f8fa",
      dorsal: "singleShort", dorsalU0: 0.38, dorsalU1: 0.56, dorsalHeight: 3.4,
      tail: "deepFork", finBase: "#7a8e9a", finTip: "#b4c4ce",
      hStripes: { count: 4, color: "#9eb2be", z0: 0.56, z1: 0.84, u0: 0.14, u1: 0.78 },
      scaleAlt: "#e4eef4", eyeIris: "#dce4e8", seed: 160,
    },
  },
  // 61. 许可鲳 Permit — 高大菱圆镜银侧扁体 + 炭黑镰刀状背臀鳍与深叉尾 + 下腹淡金晕
  xukechang: {
    meta: { lenCm: [45, 95] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 62, height: 16, layers: 28, profile: "deep",
      back: "#425866", mid: "#c4d2da", belly: "#ece4b8",
      dorsal: "singleShort", dorsalU0: 0.24, dorsalU1: 0.58, dorsalHeight: 4.8,
      analU0: 0.16, analU1: 0.52, analHeight: 4.6,
      dorsalBase: "#242c34", dorsalTip: "#46525c",
      analBase: "#242c34", analTip: "#c8b454",
      tail: "deepFork", tailBase: "#263038", tailTip: "#505c66",
      eyeIris: "#d8c474", seed: 161,
    },
  },
  // 62. 蓝鳍鲹 Bluefin Trevally — 铜银体侧散落暗蓝黑细点 + 炫目霓虹钴蓝背臀胸尾鳍
  lanqishen: {
    meta: { lenCm: [45, 95] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 66, height: 20, layers: 26, profile: "hump",
      back: "#3a5c72", mid: "#aebcc0", belly: "#e8eff2",
      dorsal: "twoPart", dorsalHeight: 4.2, tail: "deepFork",
      dorsalBase: "#1e66cc", dorsalTip: "#4ea0ff",
      tailBase: "#1c5ec2", tailTip: "#52a6ff",
      analBase: "#1e66cc", analTip: "#56a8ff",
      pecColor: "#246ed4", pecTip: "#5eb0ff",
      spots: [{ color: "#1c2c44", density: 0.16, u0: 0.14, u1: 0.78, zLow: 0.0, zHigh: 0.90, seed: 162 }],
      eyeIris: "#d8c468", seed: 162,
    },
  },
  // 63. 黄鳍鲹 Golden/Yellowfin Trevally — 银橄榄金晕 + 淡暗竖纹 + 耀眼金黄镰刀背臀深叉尾
  huangqishen: {
    meta: { lenCm: [40, 85] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 66, height: 20, layers: 26, profile: "hump",
      back: "#526438", mid: "#c8bc68", belly: "#f2ecc2",
      dorsal: "twoPart", dorsalHeight: 4.2, tail: "deepFork",
      dorsalBase: "#d8a81c", dorsalTip: "#fae04c",
      tailBase: "#d8a41c", tailTip: "#fce04e",
      analBase: "#d8a81c", analTip: "#fae04c",
      bars: { count: 7, color: "#4c5434", halfWidth: 0.8, u0: 0.18, u1: 0.76, zLow: 0.1 },
      eyeIris: "#e6c444", seed: 163,
    },
  },
  // 64. 琥珀鱼 Greater Amberjack — 肌肉鲹形 + 标志性过眼斜暗带 + 体侧琥珀金水平纵带 + 深叉暗尾
  hupoyu: {
    meta: { lenCm: [70, 150] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 74, height: 20, layers: 22, profile: "fusiform",
      back: "#4c5664", mid: "#b0b8c0", belly: "#edf0f2",
      lateralLine: { color: "#d89c32", thick: 2, zFrac: 0.54, u0: 0.08, u1: 0.82 },
      eyeBar: "#463c2a",
      dorsal: "twoPart", tail: "deepFork", finBase: "#545e6a", finTip: "#88929e",
      eyeIris: "#dca844", seed: 164,
    },
  },
  // 65. 黑鼓鱼 Black Drum — 高拱背青铜银体 + 5 条宽黑竖带 + 短下颌须 + 暗炭方尾
  heiguyu: {
    meta: { lenCm: [50, 120] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 66, height: 22, layers: 26, profile: "hump",
      back: "#3a4046", mid: "#92989e", belly: "#e0e4e6",
      dorsal: "twoPart", tail: "square", finBase: "#32383e", finTip: "#586068",
      bars: { count: 5, color: "#1c2024", halfWidth: 1.8, u0: 0.18, u1: 0.72, zLow: 0.15 },
      barbels: { style: "chin", color: "#c0c4c8" },
      eyeIris: "#c8b878", seed: 165,
    },
  },
  // 66. 斑点海鳟 Spotted Seatrout — 蓝灰背镜银侧 + 背部/背鳍/尾部清晰圆黑斑点
  bandianhaizun: {
    meta: { lenCm: [35, 75] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 70, height: 20, layers: 22, profile: "fusiform",
      back: "#3c5464", mid: "#b2c4ce", belly: "#eef4f6",
      dorsal: "twoPart", tail: "square", finBase: "#647a88", finTip: "#9ab0be",
      spots: [{ color: "#182228", density: 0.22, u0: 0.08, u1: 0.78, zLow: -0.05, zHigh: 0.94, seed: 166 }],
      eyeIris: "#dcc464", seed: 166,
    },
  },
  // 67. 锯盖鱼 Common Snook — 尖凹吻上翘下颚 + 铂银体侧 + 标志性漆黑笔直侧线 + 鲜黄尾臀腹鳍
  jugaiyu: {
    meta: { lenCm: [50, 115] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 72, height: 20, layers: 22, profile: "fusiform", concaveForehead: true, juttingJaw: true,
      back: "#465852", mid: "#becac8", belly: "#f0f4f4",
      lateralLine: { color: "#14181c", thick: 2, zFrac: 0.56, u0: 0.04, u1: 0.84 },
      dorsal: "twoPart", dorsalBase: "#54645e", dorsalTip: "#c4b644",
      tail: "fork", tailBase: "#d4b42c", tailTip: "#f2dc52",
      analBase: "#d8b82e", analTip: "#f4de56",
      eyeIris: "#dfc858", seed: 167,
    },
  },
  // 68. 羊头鲷 Sheepshead — 高背侧扁银体 + 6 条鲜明黑白“囚服”竖带 + 钝吻门齿
  yangtoudiao: {
    meta: { lenCm: [30, 65] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 62, height: 20, layers: 26, profile: "deep",
      back: "#444c52", mid: "#bcc4ca", belly: "#eef2f4",
      dorsal: "continuous", dorsalU0: 0.16, dorsalU1: 0.74, dorsalHeight: 3.6,
      tail: "fork", finBase: "#485058", finTip: "#7c868e",
      bars: { count: 6, color: "#161a1e", halfWidth: 1.5, u0: 0.16, u1: 0.78, zLow: 0.25 },
      eyeIris: "#d8c46a", seed: 168,
    },
  },
  // 69. 大西洋鳕鱼 Atlantic Cod — 三枚圆背鳍 + 明显下颌须 + 橄榄褐斑纹 + 醒目浅色弯曲侧线 + 方尾
  daxiyangxue: {
    meta: { lenCm: [60, 130] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 72, height: 20, layers: 22, profile: "fusiform",
      back: "#4e5432", mid: "#8c8c5c", belly: "#e8eae0",
      dorsal: "threePart", tail: "square", finBase: "#646842", finTip: "#94986e",
      lateralLine: { color: "#eef0e4", thick: 1, zFrac: 0.56, arch: 1.5, u0: 0.08, u1: 0.80 },
      spots: [{ color: "#363a20", density: 0.20, u0: 0.12, u1: 0.82, zLow: 0.0, zHigh: 0.92, seed: 169 }],
      barbels: { style: "chin", color: "#dcdcc8" },
      eyeIris: "#d8ca78", seed: 169,
    },
  },
  // 70. 黑线鳕 Haddock — 高尖第一背鳍（三背鳍）+ 标志性漆黑侧线 + 胸鳍上方“魔鬼指印”大黑斑
  heixianxue: {
    meta: { lenCm: [45, 85] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 70, height: 20, layers: 22, profile: "fusiform",
      back: "#464454", mid: "#aeb2be", belly: "#eef0f4",
      dorsal: "threePart", tallFirstDorsal: true, tail: "fork",
      finBase: "#5c5e6c", finTip: "#9094a2",
      lateralLine: { color: "#14181e", thick: 1, zFrac: 0.60, arch: 1.4, u0: 0.06, u1: 0.80 },
      thumbprint: { r: 2.3, color: "#14181e" },
      eyeIris: "#d4d8e0", seed: 170,
    },
  },
  // 71. 阿拉斯加狭鳕 Alaska Pollock — 修长三背鳍鳕形 + 橄榄银细斑背 + 银白侧 + 叉尾
  alajiaxiaxue: {
    meta: { lenCm: [40, 75] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 70, height: 20, layers: 20, profile: "slender",
      back: "#465848", mid: "#9eb0a6", belly: "#ebf0ee",
      dorsal: "threePart", tail: "fork", finBase: "#5e7062", finTip: "#8ea094",
      spots: [{ color: "#2c3c30", density: 0.16, u0: 0.12, u1: 0.80, zLow: 0.0, zHigh: 0.92, seed: 171 }],
      eyeIris: "#dce2dc", seed: 171,
    },
  },
  // 72. 太平洋大比目鱼 Pacific Halibut — 宽大菱形底栖比目 + 凹叉尾 + 橄榄沙褐斑驳背 + 双眼同侧
  taipingyangdabimu: {
    meta: { lenCm: [90, 230] },
    loco: { locomotion: "FLATFISH_UNDULATE", waterLayer: "bottom" },
    type: "flatfish",
    spec: {
      width: 82, height: 46, layerStep: 0.46, indentedTail: true, diamondPow: 0.80,
      back: "#5e5a3e", mid: "#7e7654", belly: "#ebe8dc", finColor: "#4c4832",
      mottleColor: "#b8ae84", seed: 172,
    },
  },
  // 73. 欧洲比目鱼 European Turbot/Flounder — 宽菱卵形沙褐石砾伪装背 + 圆尾 + 双眼同侧
  ouzhoubimu: {
    meta: { lenCm: [35, 70] },
    loco: { locomotion: "FLATFISH_UNDULATE", waterLayer: "bottom" },
    type: "flatfish",
    spec: {
      width: 80, height: 46, layerStep: 0.46, indentedTail: false, diamondPow: 0.88,
      back: "#786848", mid: "#9c8a64", belly: "#ede9de", finColor: "#62543a",
      mottleColor: "#463a28", seed: 173,
    },
  },
  // 74. 大西洋红鲷 Red Snapper — 深体玫瑰猩红背渐过渡珠粉腹 + 鲜红宝石眼 + 微叉红尾
  daxiyanghongdiao: {
    meta: { lenCm: [40, 85] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 66, height: 22, layers: 26, profile: "hump",
      back: "#b42e2a", mid: "#dc5e54", belly: "#f4c8c2",
      dorsal: "continuous", dorsalU0: 0.16, dorsalU1: 0.72, dorsalHeight: 3.6,
      tail: "fork", finBase: "#c43832", finTip: "#982422",
      eyeIris: "#f02c24", scaleAlt: "#ee8880", seed: 174,
    },
  },
  // 75. 黄尾笛鲷 Yellowtail Snapper — 流线天蓝银身 + 自吻部贯通深叉金黄尾的耀眼明黄纵带
  huangweididiao: {
    meta: { lenCm: [30, 60] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 68, height: 18, layers: 21, profile: "fusiform",
      back: "#3a6898", mid: "#98b8d6", belly: "#eef4f8",
      lateralLine: { color: "#f6d028", thick: 2, zFrac: 0.54, u0: 0.02, u1: 0.92 },
      spots: [{ color: "#f6d438", density: 0.14, u0: 0.14, u1: 0.78, zLow: -0.2, zHigh: 0.92, seed: 175 }],
      dorsal: "continuous", dorsalU0: 0.16, dorsalU1: 0.70, dorsalHeight: 3.0,
      dorsalBase: "#e4be24", dorsalTip: "#fce254",
      tail: "deepFork", tailBase: "#e8c020", tailTip: "#fce454",
      analBase: "#b8c8d4", analTip: "#e4ecf2",
      eyeIris: "#e6c440", seed: 175,
    },
  },
};
