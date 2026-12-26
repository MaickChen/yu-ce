// 鱼册 · 批次 3 精修定义 Part 2（第 26–50 种：南美/非洲/澳洲/北美明星淡水鱼 + 4 种核心金枪鱼）
"use strict";

module.exports = {
  // 26. 亚马逊红尾鲶 Redtail Catfish — 墨黑背 + 洁白宽侧带 + 鲜红尾鳍/背鳍 + 宽扁斑纹头与白长须
  hongweinian: {
    meta: { lenCm: [70, 140] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 74, height: 24, layers: 21, profile: "catfish",
      back: "#1e2226", mid: "#2e3438", belly: "#edf0f2",
      whiteLateralBand: { z: 0.44, half: 0.13, color: "#f4f6f7" },
      headColor: "#5a564c", headSplit: 0.72,
      dorsal: "singleShort", dorsalU0: 0.42, dorsalU1: 0.58, dorsalHeight: 3.4,
      dorsalBase: "#c83024", dorsalTip: "#e85436",
      tail: "fork", tailBase: "#cc2e22", tailTip: "#f05838",
      analBase: "#c43828", analTip: "#e66444",
      barbels: { len: 9, color: "#f0f2f4" },
      eyeIris: "#d8b858", seed: 126,
    },
  },
  // 27. 虎纹鸭嘴鲶 Tiger Shovelnose Catfish — 扁长鸭嘴吻 + 银橄榄身 + 清晰深黑虎纹竖带 + 长须
  huwenyazui: {
    meta: { lenCm: [55, 110] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 78, height: 24, layers: 19, profile: "catfish", billLen: 7, billStyle: "duck",
      back: "#4c5446", mid: "#a6aea0", belly: "#ecefe8",
      dorsal: "singleShort", adipose: true, tail: "fork",
      finBase: "#687062", finTip: "#9ea698",
      bars: { count: 11, color: "#1c201e", halfWidth: 1.0, u0: 0.12, u1: 0.76, slant: 0.18, zLow: 0.05 },
      barbels: { len: 9, color: "#dce0d8" },
      eyeIris: "#d4c878", seed: 127,
    },
  },
  // 28. 巨骨舌鱼 Arapaima — 极修长圆筒巨鱼 + 橄榄青铜骨甲头 + 后置背臀鳍 + 后半身鲜红鳞缘 + 圆桨尾
  jugusheyu: {
    meta: { lenCm: [150, 260] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 82, height: 22, layers: 20, profile: "slender",
      back: "#3c503e", mid: "#6c7e6a", belly: "#d2d8cc",
      redRearScales: "#d83426",
      dorsal: "rearSet", tail: "rounded",
      dorsalBase: "#9c3228", dorsalTip: "#d84836",
      tailBase: "#b82e24", tailTip: "#e44c38",
      analBase: "#a83228", analTip: "#dc503c",
      scaleDensity: 0.34, eyeIris: "#d89c40", seed: 128,
    },
  },
  // 29. 黄金河虎 Golden Dorado — 熠熠金属纯金身躯 + 凶猛吻部 + 橙红鳍 + 尾柄黑斑 + 脂鳍
  huangjinhehu: {
    meta: { lenCm: [50, 100] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 72, height: 20, layers: 22, profile: "fusiform",
      back: "#9e781c", mid: "#e8b832", belly: "#f8e48e",
      dorsal: "singleShort", adipose: true, tail: "fork",
      finBase: "#d85820", finTip: "#f28c38",
      hStripes: { count: 4, color: "#9c7018", z0: 0.36, z1: 0.72, u0: 0.14, u1: 0.76 },
      tailOcellus: { u: 0.04, dz: 0, ringR: 2.0, coreR: 1.5, ringColor: "#302418", coreColor: "#141414" },
      eyeIris: "#e6b838", scaleAlt: "#f6d660", seed: 129,
    },
  },
  // 30. 红腹水虎 Red-bellied Piranha — 高背圆盘菱形 + 上翘强壮下颚 + 银灰闪鳞 + 鲜猩红喉腹臀鳍
  hongfushuihu: {
    meta: { lenCm: [18, 32] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 58, height: 18, layers: 26, profile: "deep", juttingJaw: true,
      back: "#3a444c", mid: "#8c9aa4", belly: "#d82c24", crimsonBelly: "#df2a20",
      dorsal: "singleShort", adipose: true, tail: "fork",
      dorsalBase: "#424c54", dorsalTip: "#6e7a84",
      tailBase: "#323840", tailTip: "#1c2026",
      analBase: "#d82c22", analTip: "#f05840",
      spots: [{ color: "#e6eef4", density: 0.12, u0: 0.18, u1: 0.76, zLow: 0.0, zHigh: 0.70, seed: 130 }],
      eyeIris: "#e43c2c", seed: 130,
    },
  },
  // 31. 吸血鬼鱼 Payara — 流线亮银斧形 + 上翘獠牙大口 + 大翼胸鳍 + 暗尾
  xixueguiyu: {
    meta: { lenCm: [50, 100] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 74, height: 18, layers: 22, profile: "fusiform", juttingJaw: true, fangs: true,
      back: "#465864", mid: "#b6c6d0", belly: "#eef4f8",
      dorsal: "singleShort", adipose: true, tail: "fork", pecStyle: "wing",
      finBase: "#5c6c78", finTip: "#36404a",
      thumbprint: { r: 1.6, color: "#1c242c" },
      eyeIris: "#d8c468", scaleAlt: "#dce8ee", seed: 131,
    },
  },
  // 32. 巨鳢 Giant Snakehead (Toman) — 修长圆筒蛇头 + 金属电蓝青绿体侧 + 墨黑背鞍 + 长背臀鳍 + 圆尾
  duoman: {
    meta: { lenCm: [60, 120] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 76, height: 22, layers: 20, profile: "slender",
      back: "#1c2a30", mid: "#2e8ea4", belly: "#e6eeec",
      dorsal: "continuous", dorsalU0: 0.10, dorsalU1: 0.72, dorsalHeight: 2.8,
      analU0: 0.10, analU1: 0.56, analHeight: 2.4, tail: "rounded",
      finBase: "#224a5c", finTip: "#469eb6",
      bars: { count: 7, color: "#141d22", halfWidth: 1.8, u0: 0.14, u1: 0.78, zLow: -0.1 },
      eyeIris: "#df6a30", seed: 132,
    },
  },
  // 33. 眼镜蛇雷龙 Cobra Snakehead — 暖琥珀棕身 + 深褐鞍带 + 尾基醒目白圈黑眼斑 + 长背臀鳍
  yanjingsheleilong: {
    meta: { lenCm: [35, 70] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 72, height: 22, layers: 19, profile: "slender",
      back: "#5c361a", mid: "#b46c32", belly: "#e8c892",
      dorsal: "continuous", dorsalU0: 0.10, dorsalU1: 0.72, dorsalHeight: 2.8,
      analU0: 0.10, analU1: 0.56, analHeight: 2.4, tail: "rounded",
      finBase: "#7a4420", finTip: "#c87a3c",
      bars: { count: 6, color: "#2c1a0e", halfWidth: 1.6, u0: 0.16, u1: 0.74, zLow: -0.15 },
      tailOcellus: { u: 0.08, dz: 1.5, ringR: 2.2, coreR: 1.2, ringColor: "#f2d878", coreColor: "#161412" },
      eyeIris: "#e06c28", seed: 133,
    },
  },
  // 34. 澳洲墨瑞鳕 Murray Cod — 宽厚大头底栖掠食者 + 浓郁橄榄绿米白大理石迷彩 + 白缘圆尾
  moruixue: {
    meta: { lenCm: [60, 140] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 70, height: 24, layers: 24, profile: "hump",
      back: "#324c28", mid: "#6c8c4c", belly: "#e4e8d4",
      dorsal: "continuous", dorsalU0: 0.14, dorsalU1: 0.70, dorsalHeight: 3.4,
      tail: "rounded", finBase: "#3c5432", finTip: "#d8e2d0",
      spots: [
        { color: "#20341a", density: 0.24, u0: 0.10, u1: 0.84, zLow: 0.0, zHigh: 0.94, seed: 134 },
        { color: "#b6cc92", density: 0.18, u0: 0.12, u1: 0.82, zLow: 0.05, zHigh: 0.88, seed: 234 },
      ],
      eyeIris: "#d8ba54", seed: 134,
    },
  },
  // 35. 澳洲尖吻鲈 Barramundi — 标志性微凹额头尖吻 + 铂银大鳞 + 暗青背 + 扫帚圆尾
  aozhoujianwenlu: {
    meta: { lenCm: [55, 130] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 70, height: 22, layers: 25, profile: "hump", concaveForehead: true,
      back: "#3c4e54", mid: "#aebcc2", belly: "#edf2f4",
      dorsal: "twoPart", tail: "rounded", finBase: "#56686e", finTip: "#8ca0a6",
      scaleAlt: "#dce6ea", scaleDensity: 0.30, eyeIris: "#e6b842", seed: 135,
    },
  },
  // 36. 尼罗河尖吻鲈 Nile Perch — 巨型深厚青铜银身 + 醒目金黄眼 + 强健双背鳍 + 圆尾
  niluohejianwenlu: {
    meta: { lenCm: [80, 180] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 72, height: 24, layers: 26, profile: "hump", concaveForehead: true,
      back: "#424a52", mid: "#969ea6", belly: "#dde2e6",
      dorsal: "twoPart", tail: "rounded", finBase: "#565e66", finTip: "#848c94",
      scaleAlt: "#bcc4cc", eyeIris: "#f0c832", seed: 136,
    },
  },
  // 37. 非洲巨虎鱼 Goliath Tigerfish — 肌肉鱼雷亮银体 + 细黑水平条纹 + 外露尖牙 + 鲜红黑缘深叉尾
  feizhoujuhuyu: {
    meta: { lenCm: [65, 140] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 74, height: 20, layers: 22, profile: "fusiform", juttingJaw: true, fangs: true,
      back: "#465864", mid: "#bac8d2", belly: "#eff4f6",
      dorsal: "singleShort", adipose: true, tail: "deepFork",
      dorsalBase: "#687680", dorsalTip: "#c8462c",
      tailBase: "#d63c24", tailTip: "#241c1c",
      analBase: "#cc4a2c", analTip: "#e87848",
      hStripes: { count: 5, color: "#34424c", z0: 0.34, z1: 0.78, u0: 0.10, u1: 0.78 },
      eyeIris: "#e0b440", seed: 137,
    },
  },
  // 38. 鳄雀鳝 Alligator Gar — 宽长鳄鱼吻 + 圆筒橄榄青铜菱鳞装甲 + 后置背臀圆尾 + 尾部暗斑
  equeshan: {
    meta: { lenCm: [120, 240] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "top" },
    spec: {
      width: 84, height: 20, layers: 19, profile: "slender", billLen: 12, billStyle: "alligator",
      back: "#464c2c", mid: "#7e8456", belly: "#dcdcc4",
      dorsal: "rearSet", tail: "rounded",
      finBase: "#6c6e44", finTip: "#9c9866",
      spots: [{ color: "#222618", density: 0.18, u0: 0.04, u1: 0.45, zLow: 0.1, zHigh: 0.90, seed: 138 }],
      scaleDensity: 0.36, eyeIris: "#d8be56", seed: 138,
    },
  },
  // 39. 帕库鱼 Pacu — 高背宽圆盘暗炭灰体 + 钝圆吻 + 锈红下腹臀鳍
  paku: {
    meta: { lenCm: [40, 85] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 64, height: 18, layers: 28, profile: "deep",
      back: "#32383e", mid: "#6c747c", belly: "#b85038", crimsonBelly: "#a84430",
      dorsal: "singleShort", adipose: true, tail: "fork",
      finBase: "#3c4248", finTip: "#24282e",
      analBase: "#9c3e2c", analTip: "#c45c44",
      eyeIris: "#c8a85c", seed: 139,
    },
  },
  // 40. 北美蓝鲶 Blue Catfish — 颈后微拱背 + 顺滑银灰蓝体 + 长直臀鳍 + 深叉尾 + 长须
  lannianyu: {
    meta: { lenCm: [70, 150] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 74, height: 22, layers: 22, profile: "hump",
      back: "#42586c", mid: "#88a0b4", belly: "#e8eff4",
      dorsal: "singleShort", adipose: true, longAnal: true, analU0: 0.10, analU1: 0.48,
      tail: "deepFork", finBase: "#5a7082", finTip: "#8ca2b4",
      barbels: { len: 8, color: "#c4d0da" },
      eyeIris: "#d4c878", seed: 140,
    },
  },
  // 41. 平头鲶 Flathead Catfish — 极宽扁平铲头 + 上翘下颚 + 黄褐迷彩斑块 + 方平尾
  pingtounian: {
    meta: { lenCm: [65, 135] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 74, height: 24, layers: 19, profile: "catfish", juttingJaw: true,
      back: "#544824", mid: "#9c8848", belly: "#e4dc9e",
      dorsal: "singleShort", adipose: true, tail: "square",
      finBase: "#6e5e32", finTip: "#9e8c54",
      spots: [{ color: "#342c16", density: 0.26, u0: 0.10, u1: 0.84, zLow: 0.0, zHigh: 0.94, seed: 141 }],
      barbels: { len: 8, color: "#c6b674" },
      eyeIris: "#d4b84e", seed: 141,
    },
  },
  // 42. 割喉鳟 Cutthroat Trout — 橄榄金体侧 + 后部密集黑点 + 标志性下颚鲜红割喉纹 + 脂鳍
  gehouzun: {
    meta: { lenCm: [28, 55] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 68, height: 20, layers: 21, profile: "fusiform",
      back: "#425836", mid: "#9eb074", belly: "#ece8c8",
      dorsal: "singleShort", adipose: true, tail: "fork",
      finBase: "#6c7c4e", finTip: "#a49c64",
      spots: [{ color: "#1c2218", density: 0.22, u0: 0.06, u1: 0.62, zLow: 0.0, zHigh: 0.94, seed: 142 }],
      throatSlash: "#e42820",
      eyeIris: "#d8c45e", seed: 142,
    },
  },
  // 43. 金鳟 Golden Trout — 炫目金黄体侧 + 鲜红侧带 + 椭圆幼斑 + 白缘橙鳍 + 脂鳍
  jinzun: {
    meta: { lenCm: [20, 38] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 66, height: 20, layers: 21, profile: "fusiform",
      back: "#5e6224", mid: "#e8be36", belly: "#f48c38",
      dorsal: "singleShort", adipose: true, tail: "fork", whiteFinEdge: true,
      finBase: "#dc6c24", finTip: "#f4a448",
      lateralLine: { color: "#dc3228", thick: 2, zFrac: 0.50, u0: 0.08, u1: 0.80 },
      bars: { count: 8, color: "#5c4a20", halfWidth: 0.9, u0: 0.16, u1: 0.72, zLow: 0.05, zHigh: 0.62 },
      spots: [{ color: "#1e1c14", density: 0.16, u0: 0.06, u1: 0.44, zLow: -0.2, zHigh: 0.94, seed: 143 }],
      eyeIris: "#e6c84e", seed: 143,
    },
  },
  // 44. 欧洲鳊 Common Bream — 极高侧扁青铜银菱形体 + 超长臀鳍 + 暗灰鳍 + 深叉尾
  ouzhoubian: {
    meta: { lenCm: [35, 65] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 62, height: 18, layers: 28, profile: "deep",
      back: "#464a44", mid: "#9e9c8c", belly: "#e4e2d8",
      dorsal: "singleShort", dorsalU0: 0.34, dorsalU1: 0.52, dorsalHeight: 4.2,
      longAnal: true, analU0: 0.10, analU1: 0.52, analHeight: 3.4,
      tail: "deepFork", finBase: "#484e52", finTip: "#2c3236",
      eyeIris: "#d8c474", seed: 144,
    },
  },
  // 45. 欧洲白鲑 European Whitefish — 修长铂银鲱状鲑体 + 小尖吻 + 脂鳍 + 暗缘深叉尾
  ouzhoubaigui: {
    meta: { lenCm: [30, 55] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 66, height: 20, layers: 22, profile: "fusiform",
      back: "#466074", mid: "#c4d2dc", belly: "#f2f6f8",
      dorsal: "singleShort", adipose: true, tail: "deepFork",
      finBase: "#687c8c", finTip: "#3e4c58",
      scaleAlt: "#e2ecf2", eyeIris: "#d8e2e8", seed: 145,
    },
  },
  // 46. 幽灵火箭 Spotted/Longnose Gar — 极细针状长吻 + 淡银橄榄修长体 + 全身及后置鳍清晰黑圆斑
  youlinghuojian: {
    meta: { lenCm: [45, 90] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "top" },
    spec: {
      width: 84, height: 18, layers: 18, profile: "slender", billLen: 16, billStyle: "needle",
      back: "#546040", mid: "#a6b08a", belly: "#eaece0",
      dorsal: "rearSet", tail: "rounded",
      finBase: "#828c64", finTip: "#b0b892",
      spots: [{ color: "#1c2218", density: 0.22, u0: 0.04, u1: 0.88, zLow: 0.0, zHigh: 0.94, seed: 146 }],
      eyeIris: "#dfd072", seed: 146,
    },
  },
  // 47. 大西洋蓝鳍金枪鱼 Atlantic Bluefin Tuna — 粗壮金属钴蓝鱼雷 + 镜银下腹 + 黄小离鳍 + 弯月高速尾
  lanqijinqiang: {
    meta: { lenCm: [150, 280] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 76, height: 22, layers: 25, profile: "torpedo",
      back: "#1c3664", mid: "#6c8cb4", belly: "#ecf2f6",
      dorsal: "tunaSickle", tail: "lunate", finletColor: "#e8c434",
      dorsalBase: "#243e6c", dorsalTip: "#4a6a96",
      tailBase: "#223454", tailTip: "#3e567c",
      scaleAlt: "#c8d8e6", eyeIris: "#d0dce4", seed: 147,
    },
  },
  // 48. 黄鳍金枪鱼 Yellowfin Tuna — 钴蓝背 + 炫目金黄侧带 + 标志性极长镰刀状柠檬黄第二背鳍与臀鳍 + 黄离鳍
  huangqijinqiang: {
    meta: { lenCm: [100, 200] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 76, height: 22, layers: 28, dorsalRoom: 8, ventralRoom: 6, profile: "torpedo",
      back: "#1c3a6e", mid: "#688cb8", belly: "#edf2f6",
      lateralLine: { color: "#f0c828", thick: 2, zFrac: 0.56, u0: 0.06, u1: 0.84 },
      dorsal: "tunaSickle", tallSickle: true, sickleColor: "#e8be24", sickleTip: "#fce052",
      finletColor: "#f4ce2c",
      analBase: "#e8be24", analTip: "#fce052",
      tail: "lunate", tailBase: "#2e486c", tailTip: "#d8b434",
      eyeIris: "#dce4ec", seed: 148,
    },
  },
  // 49. 大眼金枪鱼 Bigeye Tuna — 敦实深体鱼雷 + 显著大眼 + 金黄黑边离鳍 + 弯月尾
  dayanjinqiang: {
    meta: { lenCm: [90, 180] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 74, height: 22, layers: 26, profile: "torpedo", bigEye: true,
      back: "#1c3058", mid: "#728ea8", belly: "#edf2f6",
      lateralLine: { color: "#9eb4c8", thick: 1, zFrac: 0.58, u0: 0.10, u1: 0.80 },
      dorsal: "tunaSickle", sickleColor: "#d8b432", sickleTip: "#eed054", finletColor: "#ecc42c",
      analBase: "#d0ae32", analTip: "#e8ca52",
      tail: "lunate", tailBase: "#283c5c", tailTip: "#4e688c",
      eyeIris: "#e6ecf0", seed: 149,
    },
  },
  // 50. 长鳍金枪鱼 Albacore Tuna — 钴蓝流线鱼雷 + 标志性超长剑状胸鳍直达第二背鳍后 + 白边弯月尾
  changqijinqiang: {
    meta: { lenCm: [70, 130] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 76, height: 22, layers: 24, profile: "torpedo", pecStyle: "albacore",
      back: "#1e3a68", mid: "#7c98b8", belly: "#eef4f8",
      dorsal: "tunaSickle", finletColor: "#506884",
      dorsalBase: "#284470", dorsalTip: "#5c7ca4",
      pecColor: "#203454", pecTip: "#3c5478",
      tail: "lunate", tailBase: "#263c5e", tailTip: "#e8f0f4",
      eyeIris: "#d8e4ec", seed: 150,
    },
  },
};
