// 鱼册 · 批次 3 精修定义 Part 4（第 76–100 种：公鸡鱼/海狼/三尾/石斑/帆蜥/月鱼/金眼/滨鲷/豹纹鳐/欧洲鲽）
"use strict";

module.exports = {
  // 76. 古巴笛鲷 Cubera Snapper — 厚重巨型红褐铜灰笛鲷 + 粗钝犬齿吻 + 淡竖纹 + 方尾
  gubadidiao: {
    meta: { lenCm: [60, 125] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 70, height: 24, layers: 26, profile: "hump", fangs: true,
      back: "#5e362a", mid: "#96604e", belly: "#d8b4a6",
      dorsal: "continuous", dorsalU0: 0.16, dorsalU1: 0.72, dorsalHeight: 3.4,
      tail: "square", finBase: "#6c3c30", finTip: "#9e5c4a",
      bars: { count: 7, color: "#b68878", halfWidth: 0.7, u0: 0.20, u1: 0.74, zLow: 0.0 },
      eyeIris: "#d89c46", seed: 176,
    },
  },
  // 77. 加州羊头隆头鱼 California Sheephead — 雄鱼经典三段色：黑头+鲜红中段+黑尾 + 额隆 + 洁白下巴
  yangtoulongtou: {
    meta: { lenCm: [45, 90] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 68, height: 22, layers: 26, profile: "hump", foreheadHump: true, humpPos: 0.84, humpAmt: 0.20,
      back: "#20242a", mid: "#cc342e", belly: "#f0f2f4",
      triColor: { rearU: 0.30, headU: 0.68, rearHex: "#1c2026", midHex: "#d4362e", headHex: "#1c2026", chinHex: "#f0f2f4" },
      dorsal: "continuous", dorsalU0: 0.16, dorsalU1: 0.72, dorsalHeight: 3.4,
      dorsalBase: "#24282e", dorsalTip: "#464c54",
      tail: "square", tailBase: "#1e2228", tailTip: "#3e444c",
      eyeIris: "#d84836", seed: 177,
    },
  },
  // 78. 公鸡鱼 Roosterfish — 标志性 7 根高耸梳状长背鳍丝 + 亮银蓝体 + 两条弧形黑斜带 + 深叉尾
  gongjiyu: {
    meta: { lenCm: [60, 130] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 72, height: 20, layers: 30, dorsalRoom: 11, profile: "hump",
      back: "#3a566e", mid: "#c0d0dc", belly: "#f2f6f8",
      dorsal: "rooster", roosterBands: true,
      tail: "deepFork", tailBase: "#42586c", tailTip: "#8ca4b8",
      analBase: "#687e90", analTip: "#a8bccb",
      eyeIris: "#d8c870", scaleAlt: "#e2edf4", seed: 178,
    },
  },
  // 79. 大西洋海狼 Great Barracuda — 极修长银梭鱼雷 + 尖长利齿吻 + 背侧暗人字斑 + 腹侧墨点 + 深叉暗尾
  daxiyanghailang: {
    meta: { lenCm: [70, 170] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "top" },
    spec: {
      width: 84, height: 18, layers: 18, profile: "slender", billLen: 8, billStyle: "needle", juttingJaw: true, fangs: true,
      back: "#3a5260", mid: "#bccad4", belly: "#f0f5f8",
      dorsal: "rearSet", tail: "deepFork", finBase: "#445866", finTip: "#24303a",
      bars: { count: 14, color: "#263844", halfWidth: 0.7, u0: 0.14, u1: 0.80, slant: 0.3, zLow: -0.25 },
      spots: [{ color: "#141a20", density: 0.12, u0: 0.12, u1: 0.48, zLow: 0.45, zHigh: 0.10, seed: 179 }],
      eyeIris: "#d8c858", seed: 179,
    },
  },
  // 80. 三尾鱼 Tripletail — 高拱枯叶伪装体 + 标志性宽大圆背鳍与圆臀鳍紧夹圆尾（宛如三尾）
  sanweiyu: {
    meta: { lenCm: [40, 85] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "top" },
    spec: {
      width: 64, height: 20, layers: 26, profile: "deep",
      back: "#4c462a", mid: "#8c7e4c", belly: "#cfc288",
      dorsal: "tripletail", analU0: 0.04, analU1: 0.36, analHeight: 4.2,
      tail: "rounded", finBase: "#5a5232", finTip: "#8c8052",
      spots: [{ color: "#2e2a18", density: 0.24, u0: 0.08, u1: 0.82, zLow: 0.1, zHigh: 0.92, seed: 180 }],
      eyeIris: "#c8a84e", seed: 180,
    },
  },
  // 81. 黑海鲈 Black Sea Bass — 蓝黑炭色额隆体 + 精致蓝白鳞心网纹 + 上尾叶延长飘丝
  heihailu: {
    meta: { lenCm: [30, 60] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 64, height: 22, layers: 26, profile: "hump", foreheadHump: true, humpPos: 0.80, humpAmt: 0.16,
      back: "#1e2632", mid: "#3c4c60", belly: "#8a9aae",
      dorsal: "continuous", dorsalU0: 0.16, dorsalU1: 0.72, dorsalHeight: 3.6,
      tail: "rounded", upperTailFilament: true, finBase: "#243040", finTip: "#5e7694",
      scaleAlt: "#88b4dc", scaleDensity: 0.34, eyeIris: "#98c0dc", seed: 181,
    },
  },
  // 82. 绿青鳕 Pollock (Saithe) — 翠绿橄榄深背 + 笔直浅色侧线 + 三背鳍 + 叉尾
  lvqingxue: {
    meta: { lenCm: [50, 105] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 72, height: 20, layers: 21, profile: "fusiform",
      back: "#244c3c", mid: "#729886", belly: "#e4eeea",
      dorsal: "threePart", tail: "fork", finBase: "#345e4c", finTip: "#6a9480",
      lateralLine: { color: "#e8f2ee", thick: 1, zFrac: 0.56, u0: 0.06, u1: 0.80 },
      eyeIris: "#d4e0d8", seed: 182,
    },
  },
  // 83. 红石斑 Red Grouper — 敦实陶红砖红石斑 + 浅象牙云斑 + 连续背鳍 + 暗缘方尾
  hongshiban: {
    meta: { lenCm: [45, 90] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 66, height: 24, layers: 26, profile: "hump",
      back: "#7c3024", mid: "#b85640", belly: "#e6b8a8",
      dorsal: "continuous", dorsalU0: 0.14, dorsalU1: 0.72, dorsalHeight: 3.4,
      tail: "square", finBase: "#8c3a2c", finTip: "#46201a",
      spots: [{ color: "#ecccb8", density: 0.18, u0: 0.12, u1: 0.80, zLow: 0.0, zHigh: 0.88, seed: 183 }],
      eyeIris: "#d89c46", seed: 183,
    },
  },
  // 84. 黑石斑 Black Grouper — 强壮橄榄灰黑石斑 + 整齐矩形暗铜黑连锁斑块 + 漆黑鳍缘方尾
  heishiban: {
    meta: { lenCm: [60, 130] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 68, height: 24, layers: 25, profile: "hump",
      back: "#343e3a", mid: "#727e78", belly: "#cad2ce",
      dorsal: "continuous", dorsalU0: 0.14, dorsalU1: 0.72, dorsalHeight: 3.4,
      tail: "square", finBase: "#4c5652", finTip: "#181e1c",
      bars: { count: 6, color: "#222a26", halfWidth: 1.8, u0: 0.16, u1: 0.76, zLow: 0.05 },
      eyeIris: "#d4b858", seed: 184,
    },
  },
  // 85. 蛇鲭 Escolar — 深紫黑巧克力远洋高速鱼雷 + 大琥珀眼 + 小离鳍 + 弯月尾
  sheqing: {
    meta: { lenCm: [80, 180] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 78, height: 20, layers: 20, profile: "torpedo", bigEye: true,
      back: "#221c2c", mid: "#443a54", belly: "#7c728e",
      dorsal: "tunaSickle", dorsalBase: "#2a2236", dorsalTip: "#544868", finletColor: "#3e344e",
      tail: "lunate", tailBase: "#241e30", tailTip: "#4e4462",
      eyeIris: "#e6b044", seed: 185,
    },
  },
  // 86. 帆蜥鱼 Longnose Lancetfish — 极修长银钢丝带身 + 标志性贯穿全背的高大深蓝波浪帆鳍 + 利牙 + 深叉尾
  fanxiyu: {
    meta: { lenCm: [90, 190] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 84, height: 18, layers: 28, dorsalRoom: 11, profile: "slender", billLen: 6, billStyle: "needle", fangs: true, juttingJaw: true,
      back: "#2e3c4c", mid: "#8ea0b2", belly: "#dce6ee",
      dorsal: "sail", sailU0: 0.18, sailU1: 0.84, dorsalBase: "#1e2e44", dorsalTip: "#466286",
      tail: "deepFork", tailBase: "#324050", tailTip: "#62768c",
      eyeIris: "#e2c868", seed: 186,
    },
  },
  // 87. 月鱼 Opah (Moonfish) — 硕大浑圆银蓝玫瑰圆盘身 + 清晰圆白波点 + 金圈大眼 + 鲜猩红镰刀鳍与弯月尾
  yueyu: {
    meta: { lenCm: [90, 180] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 64, height: 18, layers: 29, profile: "disc", bigEye: true, pecStyle: "wing",
      back: "#2e5074", mid: "#96a4b8", belly: "#e6a4a4",
      dorsal: "singleShort", dorsalU0: 0.34, dorsalU1: 0.64, dorsalHeight: 4.0,
      dorsalBase: "#d62e24", dorsalTip: "#f45c44",
      tail: "lunate", tailBase: "#d82e24", tailTip: "#f45c44",
      analBase: "#d62e24", analTip: "#f45c44",
      pecColor: "#dc3024", pecTip: "#f66048",
      spots: [{ color: "#f6f8fa", density: 0.18, u0: 0.12, u1: 0.78, zLow: 0.25, zHigh: 0.88, seed: 187 }],
      eyeIris: "#f4cc38", seed: 187,
    },
  },
  // 88. 金眼鲷 Splendid Alfonsino — 深海红宝石侧扁体 + 标志性超大发光金眼 + 鲜红深叉尾
  jinyandiao: {
    meta: { lenCm: [30, 55] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 62, height: 20, layers: 26, profile: "deep", bigEye: true,
      back: "#c82422", mid: "#e8544c", belly: "#f6c6c0",
      dorsal: "singleShort", dorsalU0: 0.30, dorsalU1: 0.56, dorsalHeight: 4.4,
      dorsalBase: "#d42824", dorsalTip: "#f46858",
      tail: "deepFork", tailBase: "#d42622", tailTip: "#f66454",
      analBase: "#d83028", analTip: "#f47060",
      eyeIris: "#ffe038", seed: 188,
    },
  },
  // 89. 长尾滨鲷 Flame Snapper (Onaga) — 修长红宝石身 + 标志性极长飘逸鲜红燕尾
  changweibindiao: {
    meta: { lenCm: [50, 100] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 78, height: 18, layers: 23, profile: "fusiform", bigEye: true,
      back: "#c42428", mid: "#e45c60", belly: "#f6d4d6",
      dorsal: "continuous", dorsalU0: 0.16, dorsalU1: 0.70, dorsalHeight: 3.2,
      dorsalBase: "#cc282c", dorsalTip: "#f06864",
      tail: "swallowtail", tailLen: 22, tailSpread: 9.5, tailBase: "#d02428", tailTip: "#f65e58",
      analBase: "#d8484c", analTip: "#f48888",
      eyeIris: "#f4d044", seed: 189,
    },
  },
  // 90. 黑喉石斑 Blackthroat Seaperch (Nodoguro) — 饱满玫瑰珊瑚粉体 + 标志性暗黑鳃喉阴影 + 玫瑰叉尾
  heihoushiban: {
    meta: { lenCm: [28, 50] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 62, height: 22, layers: 25, profile: "hump", bigEye: true,
      back: "#c4444c", mid: "#e6868c", belly: "#f6d8dc",
      dorsal: "twoPart", dorsalBase: "#c84c54", dorsalTip: "#ea888e",
      tail: "fork", tailBase: "#cc4e56", tailTip: "#ec8a90",
      throatSlash: "#20242a",
      eyeIris: "#e6c458", seed: 190,
    },
  },
  // 91. 太平洋竹针鱼 Pacific Needlefish — 极纤细翡翠绿蓝背配镜银腹 + 针长尖喙 + 后置背臀深叉尾
  zhuzhenyu: {
    meta: { lenCm: [50, 110] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "top" },
    spec: {
      width: 86, height: 16, layers: 16, profile: "slender", billLen: 18, billStyle: "needle", billColor: "#246674",
      back: "#1e666e", mid: "#88c2c8", belly: "#f0f8fa",
      dorsal: "rearSet", tail: "deepFork", finBase: "#327680", finTip: "#78b4bc",
      eyeIris: "#d8e8ec", seed: 191,
    },
  },
  // 92. 扁鲹 Bluefish — 肌肉蓝绿银掠食者 + 强壮上翘下颚 + 胸鳍基黑斑 + 深叉尾
  lanyu_bf: {
    meta: { lenCm: [45, 100] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 72, height: 20, layers: 22, profile: "fusiform", juttingJaw: true,
      back: "#2e5468", mid: "#9cb6c4", belly: "#eef4f6",
      dorsal: "twoPart", tail: "deepFork", finBase: "#4c6e80", finTip: "#86a4b4",
      thumbprint: { r: 1.5, color: "#1c2832" },
      eyeIris: "#d8c458", seed: 192,
    },
  },
  // 93. 欧洲海鲈 European Seabass — 优雅钢灰背铂银侧 + 鳃盖暗斑 + 精致双背鳍 + 叉尾
  ouzhouhailu: {
    meta: { lenCm: [35, 80] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "mid" },
    spec: {
      width: 70, height: 20, layers: 22, profile: "fusiform",
      back: "#465864", mid: "#bcc8d0", belly: "#f2f6f8",
      dorsal: "twoPart", tail: "fork", finBase: "#647682", finTip: "#9caeb8",
      earFlap: { color: "#28343e" },
      scaleAlt: "#e0eaf0", eyeIris: "#d4dce0", seed: 193,
    },
  },
  // 94. 牙鳕 Whiting — 修长银铜三背鳍鳕形 + 长臀鳍 + 胸鳍基暗点 + 齐尾
  yaxue: {
    meta: { lenCm: [30, 55] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 68, height: 20, layers: 20, profile: "fusiform",
      back: "#5c5c48", mid: "#b2b2a4", belly: "#f0f2ee",
      dorsal: "threePart", longAnal: true, analU0: 0.14, analU1: 0.56, tail: "square",
      finBase: "#767664", finTip: "#a8a898",
      thumbprint: { r: 1.4, color: "#282c26" },
      eyeIris: "#dce0d8", seed: 194,
    },
  },
  // 95. 大西洋大比目鱼 Atlantic Halibut — 巨型深巧克力橄榄大理石背 + 凹叉尾 + 双眼同侧
  daxiyangbimu: {
    meta: { lenCm: [100, 250] },
    loco: { locomotion: "FLATFISH_UNDULATE", waterLayer: "bottom" },
    type: "flatfish",
    spec: {
      width: 84, height: 46, layerStep: 0.46, indentedTail: true, diamondPow: 0.78,
      back: "#443c30", mid: "#625848", belly: "#eceae2", finColor: "#363026",
      mottleColor: "#8c8270", seed: 195,
    },
  },
  // 96. 澳洲鲷 Australasian Snapper — 高额隆玫瑰铜粉身 + 标志性体侧闪亮电光蓝微点
  aozhoudiao: {
    meta: { lenCm: [35, 85] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 66, height: 22, layers: 27, profile: "hump", foreheadHump: true, humpPos: 0.84, humpAmt: 0.20,
      back: "#b85c54", mid: "#e2948c", belly: "#f6dcd8",
      dorsal: "continuous", dorsalU0: 0.16, dorsalU1: 0.72, dorsalHeight: 3.4,
      tail: "fork", finBase: "#c4665e", finTip: "#e89c94",
      spots: [{ color: "#38a8ff", density: 0.18, u0: 0.14, u1: 0.78, zLow: 0.0, zHigh: 0.88, seed: 196 }],
      eyeIris: "#e0b868", seed: 196,
    },
  },
  // 97. 红甘鲹 Almaco Jack — 侧扁紫铜玫瑰银身 + 过眼暗斜带 + 高耸镰刀状暗背臀鳍 + 深叉尾
  hongganshen: {
    meta: { lenCm: [45, 95] },
    loco: { locomotion: "FISH_FAST_CRUISE", waterLayer: "mid" },
    spec: {
      width: 66, height: 20, layers: 26, profile: "hump",
      back: "#644858", mid: "#b698a4", belly: "#ece2e6",
      eyeBar: "#3a2834",
      dorsal: "twoPart", dorsalHeight: 4.8, analHeight: 4.2, tail: "deepFork",
      finBase: "#543a4a", finTip: "#8c6c7c",
      eyeIris: "#d8b468", seed: 197,
    },
  },
  // 98. 太平洋红鳕 Lingcod — 强壮伏击大口 + 浓郁翡翠橄榄与铜褐豹斑迷彩 + 长背鳍 + 圆扇尾
  taipingyanghongxue: {
    meta: { lenCm: [55, 120] },
    loco: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
    spec: {
      width: 74, height: 22, layers: 22, profile: "fusiform", fangs: true, juttingJaw: true,
      back: "#344e30", mid: "#728c56", belly: "#dce4cc",
      dorsal: "continuous", dorsalU0: 0.12, dorsalU1: 0.74, dorsalHeight: 3.2,
      tail: "rounded", finBase: "#4c623c", finTip: "#829868",
      spots: [
        { color: "#4e341c", density: 0.22, u0: 0.10, u1: 0.84, zLow: 0.0, zHigh: 0.94, seed: 198 },
        { color: "#22341c", density: 0.16, u0: 0.12, u1: 0.82, zLow: 0.0, zHigh: 0.92, seed: 298 },
      ],
      eyeIris: "#d8c052", seed: 198,
    },
  },
  // 99. 豹纹鳐 Leopard Whipray — 优雅宽翼菱形沙金体盘 + 清晰深棕豹纹环斑 + 细长鞭尾
  baowenyao: {
    meta: { lenCm: [70, 140] },
    loco: { locomotion: "RAY_FLAP", waterLayer: "bottom" },
    type: "ray",
    spec: {},
  },
  // 100. 欧洲鲽 European Plaice — 平滑橄榄褐菱形背 + 标志性鲜艳朱橙圆斑 + 圆扇尾 + 双眼同侧
  ouzhoudie: {
    meta: { lenCm: [30, 60] },
    loco: { locomotion: "FLATFISH_UNDULATE", waterLayer: "bottom" },
    type: "flatfish",
    spec: {
      width: 80, height: 44, layerStep: 0.45, indentedTail: false, diamondPow: 0.84,
      back: "#5e5a3a", mid: "#7c744c", belly: "#ece9de", finColor: "#4c4830",
      orangeSpots: "#f26424", seed: 200,
    },
  },
};
