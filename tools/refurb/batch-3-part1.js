// 鱼册 · 批次 3 精修定义 Part 1（第 1–25 种：黑鲈/孔雀鲈/狗鱼/太阳鱼/鲑鳟/欧洲淡水钓获鱼）
"use strict";

module.exports = {
  // 1. 小口黑鲈 Smallmouth Bass — 古铜橄榄色、竖纹、红琥珀眼
  xiaokouheilu: {
    meta: { lenCm: [30, 55] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 68, height: 22, layers: 23, profile: "fusiform",
      back: "#4c4a26", mid: "#857a42", belly: "#e4dec2",
      dorsal: "twoPart", tail: "fork", finBase: "#635c32", finTip: "#8d824c",
      bars: { count: 9, color: "#323018", halfWidth: 0.9, u0: 0.14, u1: 0.78, zLow: 0.05 },
      eyeIris: "#c8462c", scaleAlt: "#a59858", seed: 101,
    },
  },
  // 2. 斑点黑鲈 Spotted Bass — 橄榄绿背、侧线菱形暗斑链、下腹细点
  bandianheilu: {
    meta: { lenCm: [28, 50] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 68, height: 22, layers: 22, profile: "fusiform",
      back: "#355032", mid: "#6d8858", belly: "#e6ece0",
      dorsal: "twoPart", tail: "fork", finBase: "#4d6742", finTip: "#7a946a",
      lateralLine: { color: "#20301e", thick: 2, zFrac: 0.54, u0: 0.08, u1: 0.80 },
      spots: [
        { color: "#243522", density: 0.18, u0: 0.14, u1: 0.78, zLow: 0.35, zHigh: 0.15, seed: 102 },
      ],
      eyeIris: "#d4983e", scaleAlt: "#8ea878", seed: 102,
    },
  },
  // 3. 条纹鲈 Striped Bass — 银白体侧 + 7 条清晰黑色水平纵纹
  tiaowenlu: {
    meta: { lenCm: [50, 120] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 72, height: 22, layers: 23, profile: "fusiform",
      back: "#3e525e", mid: "#b6c4cc", belly: "#eef3f6",
      dorsal: "twoPart", tail: "fork", finBase: "#546874", finTip: "#8ca0ac",
      hStripes: { count: 7, color: "#1d262e", z0: 0.28, z1: 0.82, u0: 0.06, u1: 0.82 },
      eyeIris: "#d8c46a", scaleAlt: "#d8e4ea", seed: 103,
    },
  },
  // 4. 孔雀鲈 Peacock Bass — 金绿体侧 + 3 条醒目黑竖带 + 尾柄金圈黑眼斑 + 橙红腹/臀/下尾鳍 + 额隆
  kongquelu: {
    meta: { lenCm: [40, 85] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 68, height: 24, layers: 26, profile: "hump", foreheadHump: true, humpPos: 0.80, humpAmt: 0.18,
      back: "#4a6424", mid: "#b8b434", belly: "#f0d466",
      dorsal: "twoPart", tail: "fork",
      dorsalBase: "#4e6430", dorsalTip: "#7a8c44",
      tailBase: "#c94c24", tailTip: "#e87834",
      analBase: "#d64820", analTip: "#f08638",
      bars: { count: 3, color: "#181d14", halfWidth: 1.8, u0: 0.24, u1: 0.66, zLow: 0.05 },
      tailOcellus: { u: 0.06, dz: 1, ringR: 2.6, coreR: 1.4, ringColor: "#f8dc4a", coreColor: "#141818" },
      eyeIris: "#df4c24", scaleAlt: "#d4ce4c", seed: 104,
    },
  },
  // 5. 麝香狗鱼 Muskellunge — 修长鸭嘴吻 + 靠后背臀鳍 + 银橄榄竖斜斑 + 尖红尾叶
  shexianggouyu: {
    meta: { lenCm: [75, 140] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 80, height: 20, layers: 19, profile: "slender", billLen: 7, billStyle: "duck",
      back: "#4a5c3c", mid: "#96a682", belly: "#e4eadc",
      dorsal: "rearSet", tail: "fork", tailBase: "#9a523e", tailTip: "#c47456",
      finBase: "#7a6a4c", finTip: "#b0684c",
      bars: { count: 10, color: "#32402a", halfWidth: 0.8, u0: 0.12, u1: 0.78, slant: 0.25 },
      eyeIris: "#dfc058", seed: 105,
    },
  },
  // 6. 虎纹狗鱼 Tiger Muskie — 鲜明深色虎纹竖带 + 鸭嘴长吻 + 橙红圆尖尾
  huwengouyu: {
    meta: { lenCm: [65, 120] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 78, height: 20, layers: 19, profile: "slender", billLen: 6, billStyle: "duck",
      back: "#3a4f30", mid: "#9ab082", belly: "#e8ecd8",
      dorsal: "rearSet", tail: "fork", tailBase: "#b85630", tailTip: "#dc7c48",
      finBase: "#965434", finTip: "#cc7644",
      bars: { count: 11, color: "#1d2a18", halfWidth: 1.2, u0: 0.12, u1: 0.80, slant: 0.20, zLow: 0.2 },
      eyeIris: "#e4c24e", seed: 106,
    },
  },
  // 7. 沃莱眼鲈 Walleye — 金橄榄鞍斑 + 玻璃反光淡金眼 + 下尾叶洁白尖端
  wolaiyanlu: {
    meta: { lenCm: [35, 75] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 70, height: 22, layers: 22, profile: "fusiform",
      back: "#4c4a22", mid: "#a89844", belly: "#eae4c6",
      dorsal: "twoPart", dorsalSpot: true, tail: "fork", whiteLowerTailTip: true,
      finBase: "#7a7038", finTip: "#a89a56",
      bars: { count: 7, color: "#323016", halfWidth: 1.1, u0: 0.18, u1: 0.76, zLow: -0.2 },
      eyeIris: "#e6ece8", scaleAlt: "#c6b65c", seed: 107,
    },
  },
  // 8. 美国黄鲈 Yellow Perch — 明亮金黄体侧 + 7 条工整黑三角竖纹 + 橙红腹臀鳍
  meiguohuanglu: {
    meta: { lenCm: [18, 35] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 64, height: 22, layers: 24, profile: "fusiform",
      back: "#4a5c24", mid: "#d8b836", belly: "#f4e696",
      dorsal: "twoPart", tail: "fork",
      dorsalBase: "#687032", dorsalTip: "#9ca04c",
      tailBase: "#c46828", tailTip: "#e48c3e",
      analBase: "#d85020", analTip: "#f08038",
      bars: { count: 7, color: "#1e2418", halfWidth: 1.2, u0: 0.16, u1: 0.76, zLow: 0.05 },
      eyeIris: "#e2b840", seed: 108,
    },
  },
  // 9. 北美白鲈 White Bass — 高背银白侧扁 + 6 条细灰水平条纹
  bailu_us: {
    meta: { lenCm: [25, 42] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 62, height: 20, layers: 25, profile: "hump",
      back: "#4c6272", mid: "#c4d2da", belly: "#f2f6f8",
      dorsal: "twoPart", tail: "fork", finBase: "#6e828e", finTip: "#a2b4be",
      hStripes: { count: 6, color: "#364652", z0: 0.30, z1: 0.80, u0: 0.08, u1: 0.80 },
      eyeIris: "#d8c878", seed: 109,
    },
  },
  // 10. 黑莓鲈 Black Crappie — 高背侧扁 + 银橄榄体表密布不规则墨黑碎斑
  heimeilu: {
    meta: { lenCm: [20, 38] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 58, height: 18, layers: 26, profile: "deep",
      back: "#3a4a3c", mid: "#a6b4aa", belly: "#e8eee8",
      dorsal: "continuous", dorsalU0: 0.16, dorsalU1: 0.64, dorsalHeight: 4.2,
      analU0: 0.14, analU1: 0.56, analHeight: 4.0, tail: "fork",
      finBase: "#5c6c60", finTip: "#8ea094",
      spots: [
        { color: "#1c2420", density: 0.28, u0: 0.08, u1: 0.82, zLow: 0.30, zHigh: 0.92, seed: 110 },
      ],
      eyeIris: "#d0b868", seed: 110,
    },
  },
  // 11. 红耳太阳鱼 Redear Sunfish — 椭圆深体 + 橄榄金细竖纹 + 标志性鲜红边缘黑耳盖
  hongertaiyang: {
    meta: { lenCm: [18, 32] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 58, height: 18, layers: 26, profile: "deep",
      back: "#465e38", mid: "#94a668", belly: "#e8df9e",
      dorsal: "continuous", dorsalU0: 0.18, dorsalU1: 0.72, dorsalHeight: 3.4,
      tail: "fork", finBase: "#5c7448", finTip: "#8ca472",
      bars: { count: 7, color: "#364a2c", halfWidth: 0.8, u0: 0.18, u1: 0.70, zLow: 0.0 },
      earFlap: { color: "#161c22", edgeColor: "#dc2e26" },
      eyeIris: "#d86438", seed: 111,
    },
  },
  // 12. 蓝鳃太阳鱼 Bluegill — 深侧扁体 + 橄榄蓝竖纹 + 橙锈胸腹 + 蓝黑耳盖
  lansaitaiyang: {
    meta: { lenCm: [15, 28] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 58, height: 18, layers: 26, profile: "deep",
      back: "#2f4e5c", mid: "#608694", belly: "#de742c",
      dorsal: "continuous", dorsalU0: 0.18, dorsalU1: 0.72, dorsalHeight: 3.4,
      tail: "fork", finBase: "#3c5e6c", finTip: "#6a90a0",
      bars: { count: 7, color: "#223844", halfWidth: 1.0, u0: 0.18, u1: 0.70, zLow: 0.05 },
      earFlap: { color: "#121a28", edgeColor: "#3888b0" },
      eyeIris: "#d8a84c", seed: 112,
    },
  },
  // 13. 大西洋鲑 Atlantic Salmon — 流线钢蓝背 + 镜银侧 + 侧线上稀疏黑斑 + 脂鳍
  daxiyanggui: {
    meta: { lenCm: [65, 120] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 74, height: 20, layers: 21, profile: "fusiform",
      back: "#324c62", mid: "#b6c8d4", belly: "#f0f4f6",
      dorsal: "singleShort", adipose: true, tail: "fork",
      finBase: "#546c7c", finTip: "#8ca4b4",
      spots: [{ color: "#1a242c", density: 0.11, u0: 0.14, u1: 0.80, zLow: -0.1, zHigh: 0.92, seed: 113 }],
      eyeIris: "#d4dce0", scaleAlt: "#dce6ec", seed: 113,
    },
  },
  // 14. 帝王鲑 Chinook Salmon — 粗壮深体蓝绿背 + 背侧与尾部密布黑点 + 脂鳍
  diwanggui: {
    meta: { lenCm: [75, 135] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 76, height: 22, layers: 23, profile: "hump",
      back: "#29464e", mid: "#9cb4be", belly: "#e8f0f2",
      dorsal: "singleShort", adipose: true, tail: "fork",
      finBase: "#425e68", finTip: "#74929c",
      spots: [{ color: "#162024", density: 0.22, u0: 0.06, u1: 0.82, zLow: -0.05, zHigh: 0.94, seed: 114 }],
      eyeIris: "#ced8dc", seed: 114,
    },
  },
  // 15. 红鲑 Sockeye Salmon — 标志性产卵橄榄绿头 + 鲜艳猩红身躯 + 驼背脂鳍
  honggui: {
    meta: { lenCm: [50, 75] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 70, height: 20, layers: 22, profile: "fusiform", foreheadHump: true, humpPos: 0.66, humpAmt: 0.18,
      back: "#9e2420", mid: "#d6382c", belly: "#e67c64",
      headColor: "#446234", headSplit: 0.74,
      dorsal: "singleShort", adipose: true, tail: "fork",
      finBase: "#b02c24", finTip: "#d85040",
      eyeIris: "#d8c46a", seed: 115,
    },
  },
  // 16. 粉鲑 Pink Salmon — 产卵雄鱼明显驼背 + 粉银侧身 + 背部大黑斑 + 脂鳍
  fengui: {
    meta: { lenCm: [45, 65] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 68, height: 20, layers: 23, profile: "fusiform", foreheadHump: true, humpPos: 0.60, humpAmt: 0.30,
      back: "#4c5c64", mid: "#d2b4b8", belly: "#f0e8ea",
      dorsal: "singleShort", adipose: true, tail: "fork",
      finBase: "#6a747c", finTip: "#a49aa0",
      spots: [{ color: "#1e262c", density: 0.18, u0: 0.08, u1: 0.78, zLow: -0.1, zHigh: 0.94, seed: 116 }],
      eyeIris: "#d8d0c4", seed: 116,
    },
  },
  // 17. 褐鳟 Brown Trout — 金褐橄榄体 + 清晰黑斑与红晕斑 + 齐尾 + 脂鳍
  hezun: {
    meta: { lenCm: [35, 75] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 68, height: 20, layers: 21, profile: "fusiform",
      back: "#544624", mid: "#b6984c", belly: "#ede0a8",
      dorsal: "singleShort", adipose: true, tail: "square",
      finBase: "#7a6634", finTip: "#b09652",
      spots: [
        { color: "#221a10", density: 0.18, u0: 0.10, u1: 0.82, zLow: 0.0, zHigh: 0.92, seed: 117 },
        { color: "#cc3426", density: 0.12, u0: 0.14, u1: 0.78, zLow: 0.25, zHigh: 0.60, seed: 217 },
      ],
      eyeIris: "#dcc260", seed: 117,
    },
  },
  // 18. 溪鳟 Brook Trout — 墨绿虫纹背 + 蓝圈红点 + 橙红腹 + 标志性白前缘腹臀鳍
  xizun: {
    meta: { lenCm: [22, 48] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 68, height: 20, layers: 21, profile: "fusiform",
      back: "#2d4a34", mid: "#5c7e58", belly: "#df6830", crimsonBelly: "#d85624",
      dorsal: "singleShort", adipose: true, tail: "square", whiteFinEdge: true,
      finBase: "#c44c26", finTip: "#f08844",
      spots: [
        { color: "#a8c694", density: 0.20, u0: 0.12, u1: 0.80, zLow: -0.4, zHigh: 0.94, seed: 118 },
        { color: "#e4362a", density: 0.14, u0: 0.14, u1: 0.78, zLow: 0.15, zHigh: 0.55, seed: 218 },
        { color: "#58b0dc", density: 0.08, u0: 0.16, u1: 0.76, zLow: 0.15, zHigh: 0.55, seed: 318 },
      ],
      eyeIris: "#d8b858", seed: 118,
    },
  },
  // 19. 湖红点鲑 Lake Trout — 深灰橄榄体密布精致淡米白细斑 + 深叉尾 + 脂鳍（彻底修正原白块问题）
  huhongdiangui: {
    meta: { lenCm: [50, 100] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 72, height: 20, layers: 21, profile: "fusiform",
      back: "#2c3c36", mid: "#566a62", belly: "#c8d2cc",
      dorsal: "singleShort", adipose: true, tail: "deepFork",
      finBase: "#485a52", finTip: "#84968c",
      spots: [
        { color: "#e8e4c8", density: 0.14, u0: 0.08, u1: 0.82, zLow: 0.15, zHigh: 0.94, seed: 119 },
      ],
      eyeIris: "#d2ca84", seed: 119,
    },
  },
  // 20. 北极茴鱼 Arctic Grayling — 银灰淡紫身躯 + 标志性高大彩斑风帆背鳍 + 脂鳍
  beijihuiyu: {
    meta: { lenCm: [30, 55] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 68, height: 20, layers: 27, dorsalRoom: 9, profile: "fusiform",
      back: "#465874", mid: "#a8b4c8", belly: "#e8ecf2",
      dorsal: "sail", sailU0: 0.26, sailU1: 0.70, dorsalBase: "#4c4a82", dorsalTip: "#c84c6c",
      sailSpotColor: "#50c4d8", tail: "deepFork",
      tailBase: "#5c6882", tailTip: "#8e9ab2",
      spots: [{ color: "#283044", density: 0.10, u0: 0.45, u1: 0.80, zLow: 0.0, zHigh: 0.75, seed: 120 }],
      eyeIris: "#d4c878", seed: 120,
    },
  },
  // 21. 欧洲河鲈 European Perch — 高拱背橄榄青铜 + 6 条黑竖带 + 第一背鳍后黑斑 + 猩红腹臀尾鳍
  ouzhouhelu: {
    meta: { lenCm: [25, 48] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 64, height: 22, layers: 26, profile: "hump",
      back: "#324c28", mid: "#7e9a54", belly: "#e6e8c8",
      dorsal: "twoPart", dorsalSpot: true, tail: "fork",
      dorsalBase: "#506438", dorsalTip: "#7c9058",
      tailBase: "#c43a24", tailTip: "#e45c38",
      analBase: "#d63220", analTip: "#f0603c",
      bars: { count: 6, color: "#1a2216", halfWidth: 1.3, u0: 0.18, u1: 0.76, zLow: 0.05 },
      eyeIris: "#d89c36", seed: 121,
    },
  },
  // 22. 欧洲梭鲈 Zander — 修长尖吻梭形 + 银绿体侧 9 条暗竖纹 + 两枚高背鳍
  ouzhousuolu: {
    meta: { lenCm: [45, 95] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 74, height: 20, layers: 21, profile: "slender",
      back: "#3e524c", mid: "#96aaa4", belly: "#e6eeec",
      dorsal: "twoPart", dorsalHeight: 4.0, tail: "fork",
      finBase: "#5a6e68", finTip: "#8ca29c",
      bars: { count: 9, color: "#2c3c36", halfWidth: 0.9, u0: 0.16, u1: 0.78, zLow: -0.1 },
      eyeIris: "#e2ece8", seed: 122,
    },
  },
  // 23. 欧洲镜鲤 Mirror Carp — 敦实金铜高背 + 背侧/体侧散落闪亮大镜鳞 + 吻须 + 长背鳍
  ouzhoujingli: {
    meta: { lenCm: [45, 95] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 66, height: 22, layers: 25, profile: "hump",
      back: "#5c4a26", mid: "#a68646", belly: "#e4d29a",
      dorsal: "continuous", dorsalU0: 0.16, dorsalU1: 0.68, dorsalHeight: 3.6,
      tail: "fork", finBase: "#7a5e32", finTip: "#b48448",
      mirrorScales: "#f2df96", barbels: { style: "chin", color: "#c8a868" },
      scaleDensity: 0.08, eyeIris: "#d8a840", seed: 123,
    },
  },
  // 24. 丁鱥 Tench — 丰腴绒感墨绿金身 + 鲜明红宝石眼 + 全圆润桨状暗鳍
  dinggui: {
    meta: { lenCm: [25, 50] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 64, height: 22, layers: 24, profile: "hump",
      back: "#2c3c22", mid: "#5c6c34", belly: "#b6aa5c",
      dorsal: "singleShort", dorsalU0: 0.34, dorsalU1: 0.56, dorsalHeight: 3.4,
      tail: "rounded", finBase: "#323e24", finTip: "#526038",
      eyeIris: "#e03224", scaleDensity: 0.12, seed: 124,
    },
  },
  // 25. 欧洲巨鲶 Wels Catfish — 宽扁大头 + 长双须 + 极小背鳍 + 贯通尾部的超长臀鳍 + 暗青云斑
  ouzhoujunian: {
    meta: { lenCm: [120, 260] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 78, height: 24, layers: 19, profile: "catfish",
      back: "#2a3432", mid: "#54625e", belly: "#cad2ce",
      dorsal: "singleShort", dorsalU0: 0.56, dorsalU1: 0.64, dorsalHeight: 2.0,
      analU0: 0.02, analU1: 0.58, analHeight: 2.4, tail: "rounded",
      finBase: "#3c4846", finTip: "#62706c",
      spots: [{ color: "#1c2422", density: 0.24, u0: 0.08, u1: 0.86, zLow: 0.1, zHigh: 0.92, seed: 125 }],
      barbels: { len: 10, color: "#9ea8a4" },
      eyeIris: "#b8aa68", seed: 125,
    },
  },
};
