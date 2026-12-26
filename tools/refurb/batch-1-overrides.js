// 鱼册 · 精修覆盖文件 - 批次 1：国内淡水鱼 93 + 淡水非鱼 20 = 113 种
// 统一导出 { metaOverrides, stackOverrides, locomotionOverrides }
// 严格遵循 art-kit.js 统一精致像素堆叠画风（15–30 层、0 空洞、真实生物比例与特征）
"use strict";

const {
  clamp,
  mixColor,
  shadeColor,
  dorsalVentralColor,
  VoxelCanvas,
  hash3,
} = require("./art-kit.js");

// ============================================================================
// 1. 生物学体长校对 (metaOverrides)
// ============================================================================
const metaOverrides = {
  jiyu: { lenCm: [15, 30] },
  liyu: { lenCm: [35, 65] },
  caoyu: { lenCm: [50, 90] },
  qingyu: { lenCm: [60, 120] },
  lianyu: { lenCm: [45, 80] },
  yongyu: { lenCm: [50, 90] },
  tuantoufang: { lenCm: [22, 42] },
  sanjiaofang: { lenCm: [22, 45] },
  ganyu: { lenCm: [60, 130] },
  heiyu: { lenCm: [35, 70] },
  nanfangdakou: { lenCm: [50, 110] },
  guiyu: { lenCm: [25, 48] },
  qiaozui: { lenCm: [35, 80] },
  cantiao: { lenCm: [8, 16] },
  huangshan: { lenCm: [30, 60] },
  queshan: { lenCm: [60, 150] },
  taihuyinyu: { lenCm: [6, 12] },
  huanghecarp: { lenCm: [35, 70] },
  qingxia: { lenCm: [5, 8] },
  luoshizhaoxia: { lenCm: [12, 22] },
  heikexia: { lenCm: [2, 4] },
  aoxiadanshui: { lenCm: [15, 25] },
  huaxixie: { lenCm: [3, 6] },
  tianluo: { lenCm: [4, 6] },
  fushouluo: { lenCm: [4, 8] },
  hebang: { lenCm: [12, 22] },
  beijiaobang: { lenCm: [10, 20] },
  zhonghuabie: { lenCm: [18, 35] },
  baxigui: { lenCm: [15, 25] },
  shuizhi: { lenCm: [6, 12] },
  chanchu: { lenCm: [8, 12] },
  rongyuan: { lenCm: [6, 9] },
};

// ============================================================================
// 2. 水下运动姿势与真实水层校对 (locomotionOverrides)
// ============================================================================
const locomotionOverrides = {
  // 上层鱼类（滤食性/鲌属/溪流上层/攀鲈）
  lianyu: { locomotion: "FISH_CARANGIFORM", waterLayer: "top" },
  yongyu: { locomotion: "FISH_CARANGIFORM", waterLayer: "top" },
  ganyu: { locomotion: "FISH_FAST_CRUISE", waterLayer: "top" },
  ganyu2: { locomotion: "FISH_CARANGIFORM", waterLayer: "top" },
  qiaozui: { locomotion: "FISH_CARANGIFORM", waterLayer: "top" },
  hongqiyuanbo: { locomotion: "FISH_CARANGIFORM", waterLayer: "top" },
  qingshaohongbo: { locomotion: "FISH_CARANGIFORM", waterLayer: "top" },
  mengguhongbo: { locomotion: "FISH_CARANGIFORM", waterLayer: "top" },
  cantiao: { locomotion: "FISH_CARANGIFORM", waterLayer: "top" },
  makou: { locomotion: "FISH_CARANGIFORM", waterLayer: "top" },
  kuanqilie: { locomotion: "FISH_CARANGIFORM", waterLayer: "top" },
  douyu: { locomotion: "FISH_CARANGIFORM", waterLayer: "top" },
  queshan: { locomotion: "FISH_CARANGIFORM", waterLayer: "top" },
  taihuyinyu: { locomotion: "FISH_CARANGIFORM", waterLayer: "top" },
  baibang: { locomotion: "FISH_CARANGIFORM", waterLayer: "top" },
  baishuili: { locomotion: "FISH_CARANGIFORM", waterLayer: "top" },

  // 底层鱼类（鲤鲫青/鲶鮠鲿/鮈䱻/塘鳢/鲮鲴刮食鱼/吸盘急流鱼）
  jiyu: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  liyu: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  qingyu: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  nianyu: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  nanfangdakou: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  huzinian: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  bandianchawei: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  huangsang: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  changwenwei: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  guiyu: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  banghua: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  sheju: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  huagu: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  chungu: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  shatangli: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  tangli: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  lingyu: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  yinxu: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  xilinxiehe: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  yuanwenxu: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  niqiu: { locomotion: "EEL_ANGUILIFORM", waterLayer: "bottom" },
  huangshan: { locomotion: "EEL_ANGUILIFORM", waterLayer: "bottom" },
  baijiayu: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  hualing: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  huangweimixu: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  yanli: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  qingdaofu: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  ribenmanli: { locomotion: "EEL_ANGUILIFORM", waterLayer: "bottom" },
  changzuiyuan: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  zhuyu: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  wuchangli: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  xiehegu: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  shiyouyu: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  qingshiyu: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  hongweishao: { locomotion: "EEL_ANGUILIFORM", waterLayer: "bottom" },
  huanghecarp: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  xingguoli: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  gaobeiji: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  pengzeji: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  xueliyu: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  heisang: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },
  cusun: { locomotion: "FISH_CARANGIFORM", waterLayer: "bottom" },

  // 淡水非鱼（20 种全量显式锁定正确运动模态与底层）
  qingxia: { locomotion: "SHRIMP_CRAWL_DART", waterLayer: "bottom" },
  luoshizhaoxia: { locomotion: "SHRIMP_CRAWL_DART", waterLayer: "bottom" },
  heikexia: { locomotion: "SHRIMP_CRAWL_DART", waterLayer: "bottom" },
  aoxiadanshui: { locomotion: "SHRIMP_CRAWL_DART", waterLayer: "bottom" },
  taihubai: { locomotion: "SHRIMP_CRAWL_DART", waterLayer: "bottom" },
  huaxixie: { locomotion: "CRAB_SIDEWAYS", waterLayer: "bottom" },
  tianluo: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
  shiluo: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
  fushouluo: { locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" },
  hebang: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  beijiaobang: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  hexian: { locomotion: "BIVALVE_REST", waterLayer: "bottom" },
  zhonghuabie: { locomotion: "RIGID_PADDLE", waterLayer: "bottom" },
  caogui: { locomotion: "RIGID_PADDLE", waterLayer: "bottom" },
  baxigui: { locomotion: "RIGID_PADDLE", waterLayer: "bottom" },
  niuwa: { locomotion: "RIGID_PADDLE", waterLayer: "bottom" },
  qingwa: { locomotion: "RIGID_PADDLE", waterLayer: "bottom" },
  shuizhi: { locomotion: "EEL_ANGUILIFORM", waterLayer: "bottom" },
  chanchu: { locomotion: "RIGID_PADDLE", waterLayer: "bottom" },
  rongyuan: { locomotion: "EEL_ANGUILIFORM", waterLayer: "bottom" },
};

// ============================================================================
// 3. 通用高质感体素绘制辅助
// ============================================================================
function drawTube(vc, x0, y0, z0, x1, y1, z1, r0, r1, colorHex) {
  const steps = Math.max(4, Math.ceil(Math.hypot(x1 - x0, y1 - y0, z1 - z0) * 2.2));
  const ch = colorHex.startsWith("#") ? vc.palette.add(colorHex) : colorHex;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = x0 + (x1 - x0) * t;
    const cy = y0 + (y1 - y0) * t;
    const cz = z0 + (z1 - z0) * t;
    const r = r0 + (r1 - r0) * t;
    if (r <= 0.65) {
      vc.set(cx, cy, cz, ch);
    } else {
      vc.fillEllipsoid(cx, cy, cz, r, r, r, ch);
    }
  }
}

// ============================================================================
// 4. 淡水鱼统一精致建模器 (buildFish)
//    坐标系: +x 鱼头, -x 鱼尾, y 左右体厚(中心 cy), +z 背脊, -z 腹底
// ============================================================================
function buildFish(spec) {
  const W = spec.width || 66;
  const H = spec.height || 20;
  const L = clamp(spec.layers || 22, 15, 30);
  const vc = new VoxelCanvas(W, H, L, { layerStep: spec.layerStep || 1.0 });
  const cy = (H - 1) / 2;

  const back = spec.back;
  const mid = spec.mid;
  const belly = spec.belly;
  const finBase = spec.finBase || mixColor(back, mid, 0.5);
  const finTip = spec.finTip || mixColor(mid, belly, 0.45);
  const tailBase = spec.tailBase || finBase;
  const tailTip = spec.tailTip || finTip;
  const analBase = spec.analBase || finBase;
  const analTip = spec.analTip || finTip;

  const grad = vc.palette.addGradient("body", back, mid, belly, 7);
  const latLineCh = vc.palette.add(shadeColor(mid, 0.84));
  const gillCh = vc.palette.add(shadeColor(mid, 0.72));
  const mouthCh = vc.palette.add(shadeColor(back, 0.52));

  // 躯干起止（留出尾鳍和头部吻端空间）
  const tailLen = spec.tailLen != null ? spec.tailLen : Math.round(W * 0.21);
  const xTailBase = Math.max(4, tailLen);
  const xHeadTip = W - 2;
  const bodyLen = Math.max(12, xHeadTip - xTailBase);
  const bodyCz = spec.bodyCz != null ? spec.bodyCz : L * 0.47;

  // 各部位高度/厚度包络
  const maxHalfZ = (spec.bodyHeightFrac != null ? spec.bodyHeightFrac : 0.34) * L;
  const maxHalfY = (spec.bodyWidthFrac != null ? spec.bodyWidthFrac : 0.34) * H;
  const profile = spec.profile || "fusiform";
  const humpPos = spec.humpPos != null ? spec.humpPos : 0.56;
  const humpBoost = spec.humpBoost || 0;

  function bodyEnvelope(u) {
    // u: 0 = 尾柄基部, 1 = 吻端
    let top = 0, bot = 0, ry = 0;
    if (profile === "eel") {
      const headTaper = u > 0.88 ? Math.pow((1 - u) / 0.12, 0.55) : 1;
      const tailTaper = u < 0.22 ? Math.pow(u / 0.22, 0.45) : 1;
      const m = headTaper * tailTaper;
      top = maxHalfZ * 0.92 * m;
      bot = maxHalfZ * 0.88 * m;
      ry = maxHalfY * 0.9 * m;
    } else if (profile === "gar") {
      // 雀鳝：前 30% 为超长细鳄吻
      if (u > 0.72) {
        const b = (1 - u) / 0.28;
        top = maxHalfZ * (0.16 + 0.36 * Math.pow(b, 0.8));
        bot = maxHalfZ * (0.14 + 0.32 * Math.pow(b, 0.8));
        ry = maxHalfY * (0.18 + 0.38 * Math.pow(b, 0.75));
      } else {
        const v = u / 0.72;
        const m = Math.sin(Math.pow(v, 0.65) * Math.PI * 0.92 + 0.12);
        top = maxHalfZ * (0.28 + 0.72 * m);
        bot = maxHalfZ * (0.26 + 0.66 * m);
        ry = maxHalfY * (0.24 + 0.76 * m);
      }
    } else if (profile === "pike") {
      // 狗鱼：前 18% 扁平鸭嘴长吻
      if (u > 0.82) {
        const b = (1 - u) / 0.18;
        top = maxHalfZ * (0.18 + 0.46 * Math.pow(b, 0.75));
        bot = maxHalfZ * (0.18 + 0.44 * Math.pow(b, 0.75));
        ry = maxHalfY * (0.32 + 0.42 * Math.pow(b, 0.7));
      } else {
        const v = u / 0.82;
        const m = Math.sin(Math.pow(v, 0.68) * Math.PI * 0.9 + 0.15);
        top = maxHalfZ * (0.26 + 0.74 * m);
        bot = maxHalfZ * (0.26 + 0.70 * m);
        ry = maxHalfY * (0.24 + 0.76 * m);
      }
    } else if (profile === "catfish") {
      // 鲶/鮠：宽扁大头 + 修长渐细尾部
      const headCurve = u > 0.72 ? Math.pow((1 - u) / 0.28, 0.45) : 1;
      const bodyCurve = Math.pow(clamp(u / 0.76, 0.08, 1), 0.55);
      top = maxHalfZ * (u > 0.72 ? 0.85 * headCurve : (0.24 + 0.74 * bodyCurve));
      bot = maxHalfZ * (u > 0.72 ? 0.78 * headCurve : (0.22 + 0.70 * bodyCurve));
      // 头部更宽扁
      const headWide = u > 0.65 ? (1 + 0.32 * Math.sin(((u - 0.65) / 0.35) * Math.PI)) : 1;
      ry = maxHalfY * (0.18 + 0.78 * bodyCurve) * headCurve * headWide;
    } else if (profile === "pleco") {
      // 清道夫：宽扁装甲躯干，腹底平直贴底
      const m = Math.sin(Math.pow(u, 0.62) * Math.PI);
      const headFlat = u > 0.72 ? Math.pow((1 - u) / 0.28, 0.48) : 1;
      top = maxHalfZ * (0.22 + 0.92 * m);
      bot = maxHalfZ * (0.16 + 0.42 * Math.pow(m, 0.6)) * headFlat;
      ry = maxHalfY * (0.22 + 0.95 * Math.pow(u, 0.45)) * headFlat;
    } else if (profile === "snakehead") {
      // 乌鳢/黑鱼：圆筒长身 + 蛇形平扁尖头
      const tailT = u < 0.16 ? 0.32 + 0.68 * (u / 0.16) : 1;
      const headT = u > 0.78 ? Math.pow((1 - u) / 0.22, 0.52) : 1;
      const m = tailT * headT;
      top = maxHalfZ * (0.86 + 0.14 * Math.sin(u * Math.PI)) * m;
      bot = maxHalfZ * (0.82 + 0.14 * Math.sin(u * Math.PI)) * m;
      ry = maxHalfY * (0.85 + 0.15 * Math.sin(u * Math.PI)) * (u > 0.82 ? Math.pow((1 - u) / 0.18, 0.45) : tailT);
    } else if (profile === "flowerhorn") {
      // 罗汉鱼：额头前上方饱满浑圆的水头（额隆中心 u≈0.90），背鳍前端与额隆之间微凹
      const m = Math.sin(Math.pow(u, 0.76) * Math.PI);
      const hump = Math.exp(-Math.pow((u - 0.90) / 0.105, 2)) * maxHalfZ * 1.05;
      const notch = Math.exp(-Math.pow((u - 0.755) / 0.045, 2)) * maxHalfZ * 0.16;
      top = maxHalfZ * (0.24 + 0.82 * m) + hump - notch;
      bot = maxHalfZ * (0.24 + 0.78 * m);
      ry = maxHalfY * (0.22 + 0.82 * m) * (1 + 0.12 * Math.exp(-Math.pow((u - 0.88) / 0.10, 2)));
    } else if (profile === "goldfish") {
      // 金鱼/荷包红鲤：短圆胖腹
      const m = Math.sin(Math.pow(u, 0.78) * Math.PI);
      const bellyRound = Math.exp(-Math.pow((u - 0.52) / 0.28, 2)) * maxHalfZ * 0.35;
      top = maxHalfZ * (0.22 + 0.88 * m);
      bot = maxHalfZ * (0.22 + 0.82 * m) + bellyRound;
      ry = maxHalfY * (0.24 + 0.92 * m);
    } else if (profile === "rhomboid") {
      // 团头鲂/三角鲂/鳊鱼/淡水白鲳：高背菱形小头
      const peak = u < humpPos
        ? Math.pow(u / humpPos, 0.72)
        : Math.pow((1 - u) / (1 - humpPos), 0.78);
      const vPeak = Math.sin(Math.pow(u, 0.82) * Math.PI);
      top = maxHalfZ * (0.18 + 0.94 * peak) + humpBoost * L * Math.exp(-Math.pow((u - humpPos) / 0.18, 2));
      bot = maxHalfZ * (0.18 + 0.84 * vPeak);
      ry = maxHalfY * (0.18 + 0.82 * Math.sin(Math.pow(u, 0.75) * Math.PI));
    } else if (profile === "deep") {
      // 鲫鱼/高背鲫/罗非/太阳鱼/鳜鱼/鳑鲏：高背侧扁
      const m = Math.sin(Math.pow(u, 0.78) * Math.PI);
      const hump = Math.exp(-Math.pow((u - humpPos) / 0.22, 2)) * (0.18 + humpBoost) * maxHalfZ;
      top = maxHalfZ * (0.22 + 0.84 * m) + hump;
      bot = maxHalfZ * (0.22 + 0.80 * m);
      ry = maxHalfY * (0.20 + 0.82 * m);
    } else if (profile === "goby") {
      // 沙塘鳢/塘鳢/石爬鮡：大宽扁头 + 渐收躯干
      const headCurve = u > 0.72 ? Math.pow((1 - u) / 0.28, 0.45) : 1;
      const bodyCurve = Math.pow(clamp(u / 0.75, 0.15, 1), 0.48);
      top = maxHalfZ * (0.28 + 0.72 * bodyCurve) * headCurve;
      bot = maxHalfZ * (0.24 + 0.64 * bodyCurve) * headCurve;
      ry = maxHalfY * (0.24 + 0.88 * bodyCurve) * headCurve * (u > 0.62 ? 1.18 : 1.0);
    } else if (profile === "bighead") {
      // 鳙鱼/胖头鱼：头部硕大浑圆占体长约 1/3
      const m = Math.sin(Math.pow(u, 0.64) * Math.PI);
      const headBoost = u > 0.58 ? Math.sin(((u - 0.58) / 0.42) * Math.PI) * 0.40 : 0;
      top = maxHalfZ * (0.22 + 0.84 * m + headBoost);
      bot = maxHalfZ * (0.22 + 0.82 * m + headBoost * 1.25);
      ry = maxHalfY * (0.20 + 0.86 * m + headBoost * 1.45);
    } else {
      // fusiform / elongated / minnow / salmon
      const exp = spec.snoutSharp ? 0.86 : 0.74;
      const m = Math.sin(Math.pow(u, exp) * Math.PI);
      const hump = humpBoost ? Math.exp(-Math.pow((u - humpPos) / 0.22, 2)) * humpBoost * L : 0;
      top = maxHalfZ * (0.22 + 0.82 * m) + hump;
      bot = maxHalfZ * (0.22 + 0.76 * m);
      ry = maxHalfY * (0.20 + 0.82 * m);
    }

    // 上翘口 / 尖吻微调（翘嘴、鳜鱼、鳡鱼）
    let zShift = 0;
    if (spec.upturnedJaw && u > 0.78) {
      zShift = ((u - 0.78) / 0.22) * (spec.upturnedJaw * 1.4);
    } else if (spec.underslungMouth && u > 0.76) {
      zShift = -((u - 0.76) / 0.24) * 1.2;
    }
    return { top: Math.max(0.8, top), bot: Math.max(0.8, bot), ry: Math.max(0.8, ry), zShift };
  }

  // 1) 填充主躯干
  for (let x = xTailBase; x <= xHeadTip; x++) {
    const u = clamp((x - xTailBase) / bodyLen, 0, 1);
    const env = bodyEnvelope(u);
    const cz = bodyCz + env.zShift;
    const zMin = Math.max(0, Math.floor(cz - env.bot));
    const zMax = Math.min(L - 1, Math.ceil(cz + env.top));
    for (let z = zMin; z <= zMax; z++) {
      const dz = z >= cz ? (z - cz) / env.top : (cz - z) / env.bot;
      if (dz > 1.0) continue;
      const cross = Math.sqrt(Math.max(0, 1 - dz * dz));
      const halfY = env.ry * cross;
      const yMin = Math.max(0, Math.floor(cy - halfY));
      const yMax = Math.min(H - 1, Math.ceil(cy + halfY));
      const zNorm = clamp((z - (cz - env.bot)) / Math.max(1, env.top + env.bot), 0, 1);
      const gi = clamp(Math.round(zNorm * (grad.length - 1)), 0, grad.length - 1);
      const baseCh = grad[gi];

      for (let y = yMin; y <= yMax; y++) {
        const dy = Math.abs(y - cy) / Math.max(0.6, env.ry);
        if (dy * dy + dz * dz <= 1.08) {
          vc.set(x, y, z, baseCh);
        }
      }
    }
  }

  // 2) 腹部红晕（如淡水白鲳、太阳鱼、东方特征鱼）
  if (spec.bellyBlush) {
    const blushCh = vc.palette.add(spec.bellyBlush);
    const x0 = xTailBase + Math.round(bodyLen * 0.22);
    const x1 = xTailBase + Math.round(bodyLen * 0.84);
    for (let x = x0; x <= x1; x++) {
      const u = (x - xTailBase) / bodyLen;
      const env = bodyEnvelope(u);
      const cz = bodyCz + env.zShift;
      const zEnd = Math.round(cz - env.bot * 0.28);
      for (let z = 0; z <= zEnd; z++) {
        for (let y = 0; y < H; y++) {
          if (vc.get(x, y, z) !== ".") vc.set(x, y, z, blushCh);
        }
      }
    }
  }

  // 3) 鱼鳞柔和抖动纹理
  if (spec.scales !== false) {
    const scaleHex = spec.scaleHex || shadeColor(mid, 1.08);
    vc.applyScaleDither(
      [xTailBase + 3, xHeadTip - Math.round(bodyLen * 0.24)],
      [Math.round(L * 0.25), Math.round(L * 0.82)],
      scaleHex,
      spec.scaleDensity || 0.26,
      (spec.id || "f").length * 37 + 19
    );
  }

  // 4) 侧线（纤细低对比）
  if (spec.lateralLine !== false && profile !== "eel") {
    const x0 = xTailBase + 3;
    const x1 = xHeadTip - Math.round(bodyLen * 0.24);
    for (let x = x0; x <= x1; x++) {
      const u = (x - xTailBase) / bodyLen;
      const zLat = Math.round(bodyCz + Math.sin(u * Math.PI) * (maxHalfZ * 0.14));
      for (let y = 0; y < H; y++) {
        if (vc.get(x, y, zLat) !== ".") {
          const isSurf = y === 0 || y === H - 1 || vc.get(x, y - 1, zLat) === "." || vc.get(x, y + 1, zLat) === ".";
          if (isSurf && (x % 2 === 0)) vc.set(x, y, zLat, latLineCh);
        }
      }
    }
  }

  // 5) 鳃盖弧线（在头部后缘约 u=0.73~0.76）
  const gillU = profile === "bighead" ? 0.64 : profile === "gar" ? 0.60 : profile === "goby" ? 0.68 : 0.74;
  const xGill = xTailBase + Math.round(bodyLen * gillU);
  for (let z = Math.round(bodyCz - maxHalfZ * 0.55); z <= Math.round(bodyCz + maxHalfZ * 0.45); z++) {
    const dz = (z - bodyCz) / Math.max(1, maxHalfZ);
    const gx = Math.round(xGill - dz * dz * 2.2);
    for (let y = 0; y < H; y++) {
      if (vc.get(gx, y, z) !== ".") {
        const isSurf = y === 0 || y === H - 1 || vc.get(gx, y - 1, z) === "." || vc.get(gx, y + 1, z) === ".";
        if (isSurf) vc.set(gx, y, z, gillCh);
      }
    }
  }

  // 6) 嘴缝刻画
  const mouthZ = Math.round(bodyCz + (spec.upturnedJaw ? 1.5 : spec.underslungMouth ? -2 : -0.5));
  for (let dx = 0; dx < (profile === "gar" ? 12 : profile === "pike" ? 7 : 3); dx++) {
    const mx = xHeadTip - dx;
    for (let y = 0; y < H; y++) {
      if (vc.get(mx, y, mouthZ) !== ".") {
        const isSurf = y === 0 || y === H - 1 || vc.get(mx, y - 1, mouthZ) === "." || vc.get(mx, y + 1, mouthZ) === ".";
        if (isSurf) vc.set(mx, y, mouthZ, mouthCh);
      }
    }
  }

  // 7) 物种特征斑纹（横带 / 纵带 / 鞍斑 / 斑点 / 双列圆斑 / 眼斑 / 锦鲤三色斑）
  if (spec.bars) {
    const b = spec.bars;
    const positions = [];
    const count = b.count || 6;
    const u0 = b.u0 != null ? b.u0 : 0.16;
    const u1 = b.u1 != null ? b.u1 : 0.72;
    for (let i = 0; i < count; i++) {
      const u = count > 1 ? u0 + (u1 - u0) * (i / (count - 1)) : (u0 + u1) / 2;
      positions.push(xTailBase + Math.round(bodyLen * u));
    }
    vc.applyBars(
      positions,
      b.halfWidth != null ? b.halfWidth : 1.0,
      [Math.round(L * (b.z0 != null ? b.z0 : 0.25)), Math.round(L * (b.z1 != null ? b.z1 : 0.90))],
      b.color,
      { slant: b.slant || 0 }
    );
    if (b.altColor) {
      const altPos = positions.slice(0, -1).map((p, i) => Math.round((p + positions[i + 1]) / 2));
      vc.applyBars(
        altPos,
        b.altHalfWidth != null ? b.altHalfWidth : 0.8,
        [Math.round(L * (b.z0 != null ? b.z0 : 0.28)), Math.round(L * (b.z1 != null ? b.z1 : 0.82))],
        b.altColor,
        { slant: b.slant || 0 }
      );
    }
  }

  if (spec.lateralStripe) {
    const ls = spec.lateralStripe;
    const ch = vc.palette.add(ls.color);
    const x0 = xTailBase + Math.round(bodyLen * (ls.u0 != null ? ls.u0 : 0.05));
    const x1 = xTailBase + Math.round(bodyLen * (ls.u1 != null ? ls.u1 : 0.76));
    const zMid = Math.round(bodyCz + (ls.zOffset || 0));
    const hz = ls.halfZ || 1;
    for (let x = x0; x <= x1; x++) {
      for (let z = zMid - hz; z <= zMid + hz; z++) {
        for (let y = 0; y < H; y++) {
          if (vc.get(x, y, z) !== ".") {
            const isSurf = y === 0 || y === H - 1 || vc.get(x, y - 1, z) === "." || vc.get(x, y + 1, z) === ".";
            if (isSurf) vc.set(x, y, z, ch);
          }
        }
      }
    }
  }

  if (spec.saddles) {
    const s = spec.saddles;
    const ch = vc.palette.add(s.color);
    const count = s.count || 4;
    for (let i = 0; i < count; i++) {
      const u = 0.14 + (0.62 * i) / Math.max(1, count - 1);
      const sx = xTailBase + Math.round(bodyLen * u);
      const hw = s.halfWidth || 3;
      for (let x = sx - hw; x <= sx + hw; x++) {
        const z0 = Math.round(bodyCz + (s.zMinFrac != null ? s.zMinFrac : -0.15) * maxHalfZ);
        for (let z = z0; z < L; z++) {
          for (let y = 0; y < H; y++) {
            if (vc.get(x, y, z) !== ".") {
              const isSurf = y === 0 || y === H - 1 || vc.get(x, y - 1, z) === "." || vc.get(x, y + 1, z) === "." || z === L - 1 || vc.get(x, y, z + 1) === ".";
              if (isSurf) vc.set(x, y, z, ch);
            }
          }
        }
      }
    }
  }

  if (spec.spots) {
    const sp = spec.spots;
    vc.applySpots(
      [xTailBase + Math.round(bodyLen * (sp.u0 || 0.05)), xTailBase + Math.round(bodyLen * (sp.u1 || 0.80))],
      [Math.round(L * (sp.z0 || 0.30)), Math.round(L * (sp.z1 || 0.92))],
      sp.color,
      sp.density || 0.16,
      sp.seed || 77
    );
  }

  if (spec.rowSpots) {
    const rs = spec.rowSpots;
    const ch = vc.palette.add(rs.color);
    const count = rs.count || 7;
    const rows = rs.doubleRow ? [bodyCz + maxHalfZ * 0.25, bodyCz - maxHalfZ * 0.18] : [bodyCz + (rs.zOff || 0)];
    for (let r = 0; r < rows.length; r++) {
      for (let i = 0; i < count; i++) {
        const u = 0.12 + (0.60 * i) / Math.max(1, count - 1) + (r === 1 ? 0.04 : 0);
        const sx = xTailBase + Math.round(bodyLen * u);
        const sz = Math.round(rows[r]);
        const rad = rs.radius || 1.4;
        for (let dx = -2; dx <= 2; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            if (dx * dx + dz * dz <= rad * rad) {
              for (let y = 0; y < H; y++) {
                if (vc.get(sx + dx, y, sz + dz) !== ".") {
                  const isSurf = y === 0 || y === H - 1 || vc.get(sx + dx, y - 1, sz + dz) === "." || vc.get(sx + dx, y + 1, sz + dz) === ".";
                  if (isSurf) vc.set(sx + dx, y, sz + dz, ch);
                }
              }
            }
          }
        }
      }
    }
  }

  if (spec.koiPatches) {
    const redCh = vc.palette.add("#d43b28");
    const blkCh = vc.palette.add("#1e2328");
    const patches = [
      { u: 0.78, z: 0.65, rx: 4, rz: 4, ch: redCh },
      { u: 0.52, z: 0.62, rx: 7, rz: 5, ch: redCh },
      { u: 0.22, z: 0.58, rx: 5, rz: 4, ch: redCh },
      { u: 0.62, z: 0.55, rx: 2.5, rz: 2.5, ch: blkCh },
      { u: 0.36, z: 0.64, rx: 3, rz: 2.5, ch: blkCh },
    ];
    for (const p of patches) {
      const px = xTailBase + Math.round(bodyLen * p.u);
      const pz = Math.round(L * p.z);
      for (let x = Math.round(px - p.rx); x <= Math.round(px + p.rx); x++) {
        for (let z = Math.round(pz - p.rz); z <= Math.round(pz + p.rz); z++) {
          if (Math.pow((x - px) / p.rx, 2) + Math.pow((z - pz) / p.rz, 2) <= 1) {
            for (let y = 0; y < H; y++) {
              if (vc.get(x, y, z) !== ".") vc.set(x, y, z, p.ch);
            }
          }
        }
      }
    }
  }

  // 鳃盖黑耳斑（太阳鱼、斗鱼）或肩斑（香鱼黄斑、中华鳑鲏肩斑）
  if (spec.earSpot) {
    const ex = xGill - 1;
    const ez = Math.round(bodyCz + (spec.earSpot.zOff || 0.5));
    const ch = vc.palette.add(spec.earSpot.color || "#182438");
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (let y = 0; y < H; y++) {
          if (vc.get(ex + dx, y, ez + dz) !== ".") {
            const isSurf = y === 0 || y === H - 1 || vc.get(ex + dx, y - 1, ez + dz) === "." || vc.get(ex + dx, y + 1, ez + dz) === ".";
            if (isSurf) vc.set(ex + dx, y, ez + dz, ch);
          }
        }
      }
    }
  }

  // 尾基眼斑（月鳢白边黑圆斑）
  if (spec.tailOcellus) {
    const ox = xTailBase + 4;
    const oz = Math.round(bodyCz + 0.5);
    const ringCh = vc.palette.add(spec.tailOcellus.ring || "#f6faf4");
    const coreCh = vc.palette.add(spec.tailOcellus.core || "#0e1210");
    const edgeCh = vc.palette.add(spec.tailOcellus.edge || "#1a201a");
    for (let dx = -4; dx <= 4; dx++) {
      for (let dz = -4; dz <= 4; dz++) {
        const d = Math.hypot(dx, dz);
        if (d > 3.9) continue;
        const ch = d <= 1.6 ? coreCh : d <= 3.0 ? ringCh : edgeCh;
        for (let y = 0; y < H; y++) {
          if (vc.get(ox + dx, y, oz + dz) !== ".") {
            const isSurf = y === 0 || y === H - 1 || vc.get(ox + dx, y - 1, oz + dz) === "." || vc.get(ox + dx, y + 1, oz + dz) === ".";
            if (isSurf) vc.set(ox + dx, y, oz + dz, ch);
          }
        }
      }
    }
  }

  // 8) 背鳍（按物种形态定制）
  const dStyle = spec.dorsal || "short";
  if (dStyle !== "none") {
    let du0 = 0.34, du1 = 0.58, dHeight = Math.max(3, Math.round(L * 0.20));
    if (dStyle === "long") { du0 = 0.14; du1 = profile === "flowerhorn" ? 0.60 : 0.66; dHeight = Math.max(3, Math.round(L * 0.17)); }
    else if (dStyle === "carp") { du0 = 0.22; du1 = 0.60; dHeight = Math.max(3, Math.round(L * 0.20)); }
    else if (dStyle === "spiny") { du0 = 0.22; du1 = 0.68; dHeight = Math.max(4, Math.round(L * 0.24)); }
    else if (dStyle === "sail") { du0 = 0.24; du1 = 0.68; dHeight = Math.max(7, Math.round(L * 0.44)); }
    else if (dStyle === "posterior") { du0 = 0.12; du1 = 0.30; dHeight = Math.max(3, Math.round(L * 0.20)); }
    else if (dStyle === "highFront") { du0 = 0.32; du1 = 0.62; dHeight = Math.max(4, Math.round(L * 0.26)); }
    else if (dStyle === "flowing") { du0 = 0.12; du1 = 0.64; dHeight = Math.max(4, Math.round(L * 0.26)); }

    const dx0 = xTailBase + Math.round(bodyLen * du0);
    const dx1 = xTailBase + Math.round(bodyLen * du1);
    vc.drawMidlineFin(
      dx0,
      dx1,
      Math.round(cy),
      (x) => {
        const u = clamp((x - xTailBase) / bodyLen, 0, 1);
        const env = bodyEnvelope(u);
        const zBase = Math.round(bodyCz + env.zShift + env.top - 1);
        const t = (x - dx0) / Math.max(1, dx1 - dx0); // 0 = 后缘, 1 = 前缘
        let h;
        if (dStyle === "sail") {
          h = dHeight * (0.45 + 0.55 * Math.sin(Math.pow(t, 0.7) * Math.PI));
        } else if (dStyle === "spiny") {
          const notch = Math.abs(t - 0.42) < 0.08 ? 0.68 : 1.0;
          const spine = t > 0.45 ? ((x % 2 === 0) ? 1.0 : 0.82) : 1.0;
          h = dHeight * Math.sin(Math.pow(t, 0.75) * Math.PI) * notch * spine;
        } else if (dStyle === "highFront") {
          h = dHeight * Math.pow(t, 0.55) * Math.sin(t * Math.PI * 0.92 + 0.12);
        } else if (dStyle === "long" || dStyle === "flowing") {
          h = dHeight * (0.55 + 0.45 * Math.sin(t * Math.PI));
        } else {
          h = dHeight * Math.sin(Math.pow(t, 0.68) * Math.PI);
        }
        return { z0: zBase, z1: Math.min(L - 1, zBase + Math.max(1, Math.round(h))) };
      },
      finBase,
      finTip,
      { thickBase: true, rayStep: dStyle === "spiny" ? 2 : 3 }
    );
  }

  // 脂鳍（鲿科/鮰/鲑鳟/香鱼/巴西鲷）
  if (spec.adipose) {
    const ax0 = xTailBase + Math.round(bodyLen * 0.11);
    const ax1 = xTailBase + Math.round(bodyLen * 0.21);
    vc.drawMidlineFin(
      ax0,
      ax1,
      Math.round(cy),
      (x) => {
        const u = clamp((x - xTailBase) / bodyLen, 0, 1);
        const env = bodyEnvelope(u);
        const zBase = Math.round(bodyCz + env.zShift + env.top - 1);
        const t = (x - ax0) / Math.max(1, ax1 - ax0);
        return { z0: zBase, z1: Math.min(L - 1, zBase + Math.max(1, Math.round(2.4 * Math.sin(t * Math.PI)))) };
      },
      finBase,
      finTip,
      { rayStep: 0 }
    );
  }

  // 9) 臀鳍
  if (profile !== "eel" || spec.eelFin) {
    const aStyle = spec.anal || "short";
    let au0 = 0.12, au1 = 0.30, aHeight = Math.max(2, Math.round(L * 0.16));
    if (aStyle === "long") { au0 = 0.08; au1 = 0.56; aHeight = Math.max(2, Math.round(L * 0.15)); }
    else if (aStyle === "wide") { au0 = 0.14; au1 = 0.42; aHeight = Math.max(3, Math.round(L * 0.24)); }
    else if (aStyle === "flowing") { au0 = 0.08; au1 = 0.46; aHeight = Math.max(3, Math.round(L * 0.25)); }

    const ax0 = xTailBase + Math.round(bodyLen * au0);
    const ax1 = xTailBase + Math.round(bodyLen * au1);
    vc.drawMidlineFin(
      ax0,
      ax1,
      Math.round(cy),
      (x) => {
        const u = clamp((x - xTailBase) / bodyLen, 0, 1);
        const env = bodyEnvelope(u);
        const zTop = Math.round(bodyCz + env.zShift - env.bot + 1);
        const t = (x - ax0) / Math.max(1, ax1 - ax0);
        const h = aHeight * Math.sin(Math.pow(t, 0.72) * Math.PI);
        return { z0: Math.max(0, zTop - Math.max(1, Math.round(h))), z1: zTop };
      },
      analBase,
      analTip,
      { fromTop: true, rayStep: 3 }
    );
  }

  // 10) 尾鳍（深叉 / 浅叉 / 圆尾 / 飘逸金鱼尾 / 鳗尾）
  const tStyle = spec.tail || "forked";
  const tx0 = 1;
  const tx1 = xTailBase + 1;
  const tailSpan = (spec.tailSpanFrac != null ? spec.tailSpanFrac : 0.42) * L;
  const tBaseCh = vc.palette.add(tailBase);
  const tMidCh = vc.palette.add(mixColor(tailBase, tailTip, 0.52));
  const tTipCh = vc.palette.add(tailTip);
  const tRayCh = vc.palette.add(shadeColor(tailBase, 0.80));
  const lowerRedCh = spec.redLowerTail ? vc.palette.add(spec.redLowerTail) : null;

  for (let x = tx0; x <= tx1; x++) {
    const s = 1 - (x - tx0) / Math.max(1, tx1 - tx0); // 0 = 尾柄, 1 = 尾尖
    let outer = tailSpan * (0.22 + 0.78 * Math.pow(s, 0.75));
    let inner = -1;
    if (tStyle === "forked") {
      inner = s > 0.28 ? tailSpan * 0.62 * Math.pow((s - 0.28) / 0.72, 1.05) : -1;
    } else if (tStyle === "deepFork") {
      inner = s > 0.18 ? tailSpan * 0.74 * Math.pow((s - 0.18) / 0.82, 0.95) : -1;
    } else if (tStyle === "shallowFork") {
      inner = s > 0.45 ? tailSpan * 0.42 * ((s - 0.45) / 0.55) : -1;
    } else if (tStyle === "rounded") {
      outer = tailSpan * 0.72 * Math.sin(Math.pow(1 - s * 0.85, 0.75) * Math.PI * 0.85 + 0.25);
      inner = -1;
    } else if (tStyle === "veil") {
      outer = tailSpan * (0.35 + 0.85 * Math.pow(s, 0.65));
      inner = s > 0.55 ? tailSpan * 0.28 * ((s - 0.55) / 0.45) : -1;
    } else if (tStyle === "pointed") {
      outer = tailSpan * 0.42 * (1 - s * 0.82);
      inner = -1;
    }

    const z0 = Math.max(0, Math.round(bodyCz - outer));
    const z1 = Math.min(L - 1, Math.round(bodyCz + outer));
    for (let z = z0; z <= z1; z++) {
      const dist = Math.abs(z - bodyCz);
      if (inner >= 0 && dist < inner) continue;
      let ch = s < 0.35 ? tBaseCh : s < 0.75 ? tMidCh : tTipCh;
      if (lowerRedCh && z < bodyCz - 0.5 && s > 0.2) ch = lowerRedCh;
      else if ((Math.round(dist) % 3 === 0) && s > 0.2 && s < 0.85) ch = tRayCh;
      vc.set(x, Math.round(cy), z, ch);
      if (tStyle === "veil" && s > 0.3) {
        vc.set(x, Math.round(cy - 1), z, ch);
        vc.set(x, Math.round(cy + 1), z, ch);
      }
    }
  }

  // 11) 胸鳍与腹鳍（左右对称向外微展）
  if (profile !== "eel" || spec.hasPectoral) {
    const px = xGill - 2;
    const pz = Math.round(bodyCz - maxHalfZ * 0.36);
    const pLen = spec.flatPectoral ? 8 : Math.max(4, Math.round(bodyLen * 0.13));
    const pSpread = spec.flatPectoral ? 4.2 : 2.6;
    const pCh = vc.palette.add(finTip);
    const pBaseCh = vc.palette.add(finBase);
    for (let i = 0; i <= pLen; i++) {
      const t = i / pLen;
      const fx = px - i;
      const fz = Math.round(pz - t * (spec.flatPectoral ? 0.5 : 1.8));
      const env = bodyEnvelope(clamp((fx - xTailBase) / bodyLen, 0, 1));
      const fyOff = env.ry * 0.75 + t * pSpread;
      const ch = t < 0.45 ? pBaseCh : pCh;
      vc.set(fx, Math.round(cy - fyOff), fz, ch);
      vc.set(fx, Math.round(cy + fyOff), fz, ch);
      if (i > 1 && i < pLen) {
        vc.set(fx, Math.round(cy - fyOff), fz + 1, pBaseCh);
        vc.set(fx, Math.round(cy + fyOff), fz + 1, pBaseCh);
      }
    }
    // 腹鳍
    if (!spec.noPelvic && profile !== "eel") {
      const vx = xTailBase + Math.round(bodyLen * 0.46);
      const vz = Math.round(bodyCz - maxHalfZ * 0.72);
      for (let i = 0; i < 4; i++) {
        vc.set(vx - i, Math.round(cy - 1.5 - i * 0.4), Math.max(0, vz - Math.floor(i * 0.6)), pCh);
        vc.set(vx - i, Math.round(cy + 1.5 + i * 0.4), Math.max(0, vz - Math.floor(i * 0.6)), pCh);
      }
    }
  }

  // 12) 真实胡须（纤细 1px 优雅弧线，绝不厚重成块）
  if (spec.barbels) {
    const bPairs = spec.barbels.pairs || 2;
    const bLen = spec.barbels.len || 5;
    const bCh = vc.palette.add(spec.barbels.color || shadeColor(mid, 0.75));
    const bx0 = xHeadTip - 1;
    const bz0 = Math.round(bodyCz - 1.2);
    for (let p = 0; p < bPairs; p++) {
      const len = p === 0 ? bLen : Math.max(2, Math.round(bLen * 0.65));
      const zOff = p === 0 ? 0 : (p === 1 ? -1.0 : (p === 2 ? 0.8 : -1.8));
      const xOff = p === 0 ? 0 : -1.2 * p;
      const spreadY = spec.barbels.forward ? (p === 0 ? 5.2 : 3.6) : (p === 0 ? 2.8 : 2.0);
      const dxDir = spec.barbels.forward ? (len * 0.55) : (-len * 0.32);
      const dzDrop = spec.barbels.forward ? (len * 0.38) : (len * 0.48);
      const steps = Math.max(4, Math.ceil(len * 2));
      for (const side of [-1, 1]) {
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          const x = bx0 + xOff + dxDir * t;
          const y = cy + side * (1.2 + spreadY * Math.pow(t, 0.85));
          const z = Math.max(0, bz0 + zOff - dzDrop * Math.pow(t, 1.15));
          vc.set(x, y, z, bCh);
        }
      }
    }
  }

  // 13) 克制统一的像素眼睛
  const eyeU = spec.eyeU != null ? spec.eyeU : (profile === "gar" ? 0.69 : profile === "pike" ? 0.79 : profile === "bighead" ? 0.84 : 0.86);
  const eyeX = xTailBase + Math.round(bodyLen * eyeU);
  const eyeZ = Math.round(bodyCz + (spec.lowEye ? -maxHalfZ * 0.12 : maxHalfZ * 0.24) + (spec.upturnedJaw ? 1 : 0));
  vc.drawEye(eyeX, eyeZ, {
    pupilHex: "#151a1f",
    irisHex: spec.irisHex || mixColor(belly, "#d6ccb4", 0.5),
    glintHex: "#eef5f8",
    size: 1,
  });
  if (spec.redEye) {
    // 赤眼鳟：眼眶上缘醒目鲜红斑（2–3 像素，瞳孔保持深色）
    const redCh = vc.palette.add("#e8261a");
    for (const [dx, dz] of [[-1, 1], [0, 1], [1, 1], [0, 2]]) {
      for (let y = 0; y < H; y++) {
        if (vc.get(eyeX + dx, y, eyeZ + dz) !== ".") {
          const isSurf = y === 0 || y === H - 1 || vc.get(eyeX + dx, y - 1, eyeZ + dz) === "." || vc.get(eyeX + dx, y + 1, eyeZ + dz) === ".";
          if (isSurf) vc.set(eyeX + dx, y, eyeZ + dz, redCh);
        }
      }
    }
  }

  return vc.toStack({
    id: spec.id,
    name: spec.name,
    category: "淡水",
    region: "china",
    group: "鱼类",
  });
}

// ============================================================================
// 5. 淡水非鱼类专职 3D 体素建模器（20 种全量精修）
// ============================================================================

// 5.1 虾类与淡水龙虾（5 种差异化精修）
function buildShrimp(spec) {
  const W = 86, H = 44, L = 18;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.6 });
  const cy = (H - 1) / 2;
  const grad = vc.palette.addGradient("sh", spec.back, spec.mid, spec.belly, 5);
  const segCh = vc.palette.add(shadeColor(spec.back, 0.78));
  const legCh = vc.palette.add(spec.legColor || mixColor(spec.mid, spec.belly, 0.4));
  const antCh = vc.palette.add(spec.antColor || shadeColor(spec.mid, 0.85));
  const clawBase = vc.palette.add(spec.clawColor || spec.back);
  const clawTip = vc.palette.add(spec.clawTip || spec.clawColor || spec.mid);

  const isCray = !!spec.crayfish;
  const isBigHead = !!spec.bigHead;
  const bodyRy = isCray ? 6.2 : isBigHead ? 5.6 : 4.2;
  const bodyRz = isCray ? 5.0 : isBigHead ? 4.8 : 4.0;

  // 头胸甲 (x: 42..62)
  const headX = isBigHead ? 50 : 52;
  const headRx = isBigHead ? 13 : isCray ? 12 : 10;
  vc.fillEllipsoid(headX, cy, 8.5, headRx, bodyRy * (isBigHead ? 1.15 : 1.0), bodyRz * (isBigHead ? 1.12 : 1.0), (x, y, z, nx, ny, nz) => {
    const idx = clamp(Math.round(((nz + 1) / 2) * 4), 0, 4);
    return grad[idx];
  });

  // 额角（Rostrum，向前突出，太湖白虾微翘）
  const rostLen = spec.rostrumLen || 9;
  for (let i = 0; i < rostLen; i++) {
    const t = i / rostLen;
    const rx = headX + headRx - 1 + i;
    const rz = Math.round(9.5 + (spec.upturnedRostrum ? t * 2.5 : -t * 0.6));
    vc.set(rx, cy, rz, grad[3]);
    if (i < rostLen * 0.6) {
      vc.set(rx, cy - 1, rz, grad[2]);
      vc.set(rx, cy + 1, rz, grad[2]);
    }
  }

  // 腹部 6 节弓形虾身 (x: 16..42)
  for (let s = 0; s < 6; s++) {
    const t = s / 5;
    const sx = 41 - s * 4.8;
    const sz = 8.8 - Math.pow(t, 1.5) * 2.4;
    const ry = bodyRy * (0.94 - t * 0.42);
    const rz = bodyRz * (0.94 - t * 0.46);
    vc.fillEllipsoid(sx, cy, sz, 3.2, ry, rz, (x, y, z, nx, ny, nz) => {
      if (nx < -0.55) return segCh;
      return grad[clamp(Math.round(((nz + 1) / 2) * 4), 0, 4)];
    });
  }

  // 尾扇 (x: 6..16)
  for (const ang of [-0.55, -0.22, 0, 0.22, 0.55]) {
    const tx = 14 - Math.cos(ang) * 7.5;
    const ty = cy + Math.sin(ang) * 8.0;
    drawTube(vc, 15, cy, 6.2, tx, ty, 5.2, 1.4, 0.9, grad[2]);
  }

  // 4 对步足（柔和自然弯曲，非怪异梳子）
  for (let i = 0; i < 4; i++) {
    const lx = 43 + i * 4.0;
    for (const side of [-1, 1]) {
      const midY = cy + side * (bodyRy + 3.5);
      const tipY = cy + side * (bodyRy + 6.5);
      drawTube(vc, lx, cy + side * (bodyRy * 0.7), 6.2, lx + 1, midY, 4.5, 0.75, 0.65, legCh);
      drawTube(vc, lx + 1, midY, 4.5, lx + 2.5, tipY, 1.8, 0.65, 0.5, legCh);
    }
  }

  // 钳足 / 大螯（按物种高度区分！）
  if (spec.crayfish) {
    // 澳洲淡水龙虾：粗壮宝蓝大螯 + 外缘鲜红膜斑
    const redPatch = vc.palette.add("#df3226");
    for (const side of [-1, 1]) {
      drawTube(vc, 58, cy + side * 4.5, 7.2, 66, cy + side * 9.5, 6.0, 1.5, 1.8, clawBase);
      vc.fillEllipsoid(73, cy + side * 10.5, 6.5, 7.5, 3.4, 2.6, (x, y, z, nx, ny, nz) => {
        // 外侧鲜红膜斑
        if (Math.abs(ny) > 0.45 && (side * (y - (cy + side * 10.5)) > 0.5) && nx > -0.3 && nx < 0.65) {
          return redPatch;
        }
        return nx > 0.4 ? clawTip : clawBase;
      });
      // 钳指开叉
      drawTube(vc, 77, cy + side * 9.0, 6.5, 83, cy + side * 7.8, 6.5, 1.0, 0.6, clawTip);
      drawTube(vc, 77, cy + side * 11.8, 6.5, 83, cy + side * 11.0, 6.5, 1.0, 0.6, clawTip);
    }
  } else if (spec.longBlueArms) {
    // 罗氏沼虾：极长宝蓝色大钳臂
    for (const side of [-1, 1]) {
      drawTube(vc, 58, cy + side * 4.5, 7.2, 68, cy + side * 8.5, 6.4, 1.2, 1.1, clawBase);
      drawTube(vc, 68, cy + side * 8.5, 6.4, 82, cy + side * 6.8, 5.8, 1.1, 1.0, clawBase);
      drawTube(vc, 80, cy + side * 6.2, 5.8, 84, cy + side * 5.2, 5.8, 0.7, 0.5, clawTip);
      drawTube(vc, 80, cy + side * 7.5, 5.8, 84, cy + side * 7.4, 5.8, 0.7, 0.5, clawTip);
    }
  } else if (spec.slenderPincers) {
    // 青虾：细长第二步足
    for (const side of [-1, 1]) {
      drawTube(vc, 58, cy + side * 3.8, 7.0, 68, cy + side * 6.5, 5.8, 0.75, 0.65, clawBase);
      drawTube(vc, 68, cy + side * 6.5, 5.8, 78, cy + side * 5.2, 5.0, 0.65, 0.5, clawTip);
    }
  } else {
    // 中华米虾 / 太湖白虾：小巧前步足
    for (const side of [-1, 1]) {
      drawTube(vc, 58, cy + side * 3.2, 6.8, 66, cy + side * 4.8, 5.2, 0.65, 0.5, legCh);
    }
  }

  // 纤细长触须（向后优雅弧形掠出）
  for (const side of [-1, 1]) {
    drawTube(vc, headX + headRx - 1, cy + side * 2.2, 9.2, headX + headRx + 7, cy + side * 5.5, 9.8, 0.5, 0.4, antCh);
    drawTube(vc, headX + headRx - 2, cy + side * 3.2, 9.0, 32, cy + side * (bodyRy + 9.5), 8.2, 0.5, 0.4, antCh);
  }

  // 黑色复眼（柄眼）
  const eyeCh = vc.palette.add("#14191e");
  for (const side of [-1, 1]) {
    vc.fillEllipsoid(headX + headRx - 1, cy + side * 3.2, 10.6, 1.2, 1.2, 1.2, eyeCh);
  }

  return vc.toStack({ id: spec.id, name: spec.name, category: "淡水", region: "china", group: "虾蟹" });
}

// 5.2 华溪蟹（厚圆紫褐背甲 + 橙红大螯 + 4 对步足）
function buildCrab(spec) {
  const W = 76, H = 76, L = 18;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.6 });
  const cx = 36, cy = 38;
  const grad = vc.palette.addGradient("cr", "#52323a", "#6e4348", "#c8a98a", 5);
  const grooveCh = vc.palette.add("#3d2228");
  const clawCh = vc.palette.add("#d95b2a");
  const clawHi = vc.palette.add("#ec8248");
  const clawDark = vc.palette.add("#a53c1a");
  const legCh = vc.palette.add("#7d4838");
  const legTip = vc.palette.add("#b86b3a");

  // 圆厚拱形头胸甲
  vc.fillEllipsoid(cx, cy, 8.2, 15.5, 18.5, 6.2, (x, y, z, nx, ny, nz) => {
    // 背甲心形分区沟纹
    if (nz > 0.35 && Math.abs(nx + 0.05) < 0.14 && Math.abs(ny) < 0.45) return grooveCh;
    return grad[clamp(Math.round(((nz + 1) / 2) * 4), 0, 4)];
  });

  // 橙红大螯（左右略不对称，向前合抱）
  for (const side of [-1, 1]) {
    const scale = side === 1 ? 1.12 : 0.96;
    drawTube(vc, cx + 8, cy + side * 13, 7.5, cx + 17, cy + side * 17, 7.2, 2.5, 2.8, clawDark);
    vc.fillEllipsoid(cx + 22, cy + side * 12.5, 7.8, 6.8 * scale, 4.6 * scale, 3.8 * scale, (x, y, z, nx, ny, nz) => {
      return nz > 0.25 ? clawHi : nz < -0.25 ? clawDark : clawCh;
    });
    // 钳指
    drawTube(vc, cx + 25, cy + side * 9.5, 7.8, cx + 28, cy + side * 5.2, 7.5, 1.5, 0.8, clawHi);
    drawTube(vc, cx + 23, cy + side * 12.0, 7.0, cx + 27, cy + side * 7.2, 6.6, 1.3, 0.7, clawCh);
  }

  // 4 对分节步足：左右对称横向辐射，前 2 对略前展、后 2 对略后展
  // dirX: +x 朝头（前），dirY: 向外；膝部略抬高，末端向下触底
  const legs = [
    { x0: cx + 7,  dirX:  0.55, len: 15 },
    { x0: cx + 2,  dirX:  0.22, len: 16 },
    { x0: cx - 3,  dirX: -0.22, len: 16 },
    { x0: cx - 8,  dirX: -0.55, len: 15 },
  ];
  for (const side of [-1, 1]) {
    for (const lg of legs) {
      const norm = Math.hypot(lg.dirX, 1);
      const dx = lg.dirX / norm, dy = side / norm;
      const y0 = cy + side * 14.5;
      const x1 = lg.x0 + dx * lg.len * 0.55, y1 = y0 + dy * lg.len * 0.55;
      const x2 = x1 + dx * lg.len * 0.50,    y2 = y1 + dy * lg.len * 0.50;
      drawTube(vc, lg.x0, y0, 7.6, x1, y1, 6.6, 1.6, 1.25, legCh);
      drawTube(vc, x1, y1, 6.6, x2, y2, 3.0, 1.15, 0.65, legTip);
    }
  }

  // 柄眼
  const eyeCh = vc.palette.add("#14191e");
  for (const side of [-1, 1]) {
    drawTube(vc, cx + 13, cy + side * 5.5, 10.5, cx + 15.5, cy + side * 6.2, 12.5, 0.9, 0.9, grad[3]);
    vc.fillEllipsoid(cx + 16, cy + side * 6.4, 13.0, 1.2, 1.2, 1.2, eyeCh);
  }

  return vc.toStack({ id: spec.id, name: spec.name, category: "淡水", region: "china", group: "虾蟹" });
}

// 5.3 淡水螺类（中华圆田螺 / 铜锈环棱螺 / 福寿螺）
function buildSnail(spec) {
  const isTurret = spec.style === "turret";
  const W = 58, H = 54, L = isTurret ? 26 : 24;
  const vc = new VoxelCanvas(W, H, L, { layerStep: isTurret ? 0.85 : 0.75 });
  const cy = (H - 1) / 2;
  const shellGrad = vc.palette.addGradient("sn", spec.shellDark, spec.shellMid, spec.shellLight, 5);
  const sutureCh = vc.palette.add(shadeColor(spec.shellDark, 0.72));
  const footCh = vc.palette.add(spec.footColor || "#8b8568");
  const footDark = vc.palette.add(shadeColor(spec.footColor || "#8b8568", 0.78));
  const eyeCh = vc.palette.add("#161b20");

  // 贴底腹足与头部（朝 +x 伸出）
  vc.fillEllipsoid(30, cy, 2.2, 16, 8.5, 2.4, (x, y, z, nx, ny, nz) => (nz > 0.2 ? footCh : footDark));
  vc.fillEllipsoid(44, cy, 3.2, 5.5, 4.2, 2.2, footCh);
  // 两根优雅触角
  for (const side of [-1, 1]) {
    drawTube(vc, 47, cy + side * 2.2, 4.2, 54, cy + side * 6.8, 6.2, 0.75, 0.45, footCh);
    vc.set(49, cy + side * 3.5, 5.0, eyeCh);
  }

  if (isTurret) {
    // 铜锈环棱螺：细长尖塔形 6 层阶梯螺层，略向后上方倾斜
    const whorls = 6;
    for (let w = 0; w < whorls; w++) {
      const t = w / (whorls - 1);
      const r = 10.5 * (1 - t * 0.78);
      const wx = 31 - t * 14;
      const wz = 5.5 + t * 17.5;
      vc.fillEllipsoid(wx, cy, wz, r, r * 0.92, Math.max(1.8, r * 0.42), (x, y, z, nx, ny, nz) => {
        if (nz < -0.55) return sutureCh;
        if (Math.abs(nz) < 0.16) return shellGrad[4]; // 环棱亮线
        return shellGrad[clamp(Math.round(((nz + 1) / 2) * 4), 0, 4)];
      });
    }
  } else {
    // 中华圆田螺 / 福寿螺：圆胖螺旋大壳（4 层紧凑旋塔）
    const isApple = spec.style === "apple";
    const bandCh = isApple ? vc.palette.add("#8c5824") : sutureCh;
    const whorls = [
      { x: 29, y: cy, z: 9.5, rx: isApple ? 14.2 : 13.2, ry: isApple ? 13.2 : 12.0, rz: isApple ? 7.5 : 7.0 },
      { x: 23, y: cy - 1.5, z: 14.5, rx: isApple ? 9.8 : 9.4, ry: isApple ? 9.2 : 8.8, rz: 5.2 },
      { x: 18, y: cy - 2.5, z: 18.2, rx: 6.0, ry: 5.6, rz: 3.6 },
      { x: 15, y: cy - 3.0, z: 20.6, rx: 3.2, ry: 3.0, rz: 2.2 },
    ];
    for (const wh of whorls) {
      vc.fillEllipsoid(wh.x, wh.y, wh.z, wh.rx, wh.ry, wh.rz, (x, y, z, nx, ny, nz) => {
        if (nz < -0.62) return sutureCh;
        if (isApple && (Math.abs(nz - 0.15) < 0.14 || Math.abs(nz + 0.25) < 0.12)) return bandCh;
        return shellGrad[clamp(Math.round(((nz + 1) / 2) * 4), 0, 4)];
      });
    }
  }

  return vc.toStack({ id: spec.id, name: spec.name, category: "淡水", region: "china", group: "贝螺" });
}

// 5.4 淡水双壳贝（三角帆蚌 / 背角无齿蚌 / 河蚬 —— 彻底告别树桩圆盘！）
function buildBivalve(spec) {
  const W = 68, H = 56, L = 18;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.65 });
  const cx = 34, cy = 28;
  const grad = vc.palette.addGradient("bv", spec.dark, spec.mid, spec.light, 5);
  const ringCh = vc.palette.add(shadeColor(spec.dark, 0.78));
  const rimCh = vc.palette.add(spec.rim || mixColor(spec.light, "#dce4e0", 0.5));
  const umboX = spec.style === "sail" ? 24 : spec.style === "clam" ? 34 : 25;
  const umboY = spec.style === "clam" ? 18 : 20;

  for (let z = 1; z < L - 1; z++) {
    const nz = (z - (L - 1) / 2) / ((L - 2) / 2);
    const thickFactor = Math.sqrt(Math.max(0, 1 - nz * nz));
    if (thickFactor <= 0.15) continue;

    for (let y = 4; y < H - 4; y++) {
      for (let x = 4; x < W - 4; x++) {
        let inside = false;
        let edgeDist = 0;

        if (spec.style === "sail") {
          // 三角帆蚌：宽大不对称三角帆翼形
          const nx = (x - cx) / (26 * (0.45 + 0.55 * thickFactor));
          const ny = (y - (cy + 2)) / (17 * (0.45 + 0.55 * thickFactor));
          // 后背部向上耸起帆翼
          const sailLift = nx > -0.15 ? Math.exp(-Math.pow((nx - 0.25) / 0.42, 2)) * 0.48 : 0;
          const adjNy = (ny + sailLift * 0.45) / (1 + sailLift * 0.55);
          const d = nx * nx + adjNy * adjNy;
          if (d <= 1.0) { inside = true; edgeDist = 1 - Math.sqrt(d); }
        } else if (spec.style === "oval") {
          // 背角无齿蚌：宽卵圆/长椭圆形河蚌
          const nx = (x - cx) / (27 * (0.45 + 0.55 * thickFactor));
          const ny = (y - cy) / (15.5 * (0.45 + 0.55 * thickFactor));
          const d = nx * nx + ny * ny * (1 + 0.18 * nx);
          if (d <= 1.0) { inside = true; edgeDist = 1 - Math.sqrt(d); }
        } else {
          // 河蚬：饱满圆三角形厚壳
          const nx = (x - cx) / (21 * (0.45 + 0.55 * thickFactor));
          const ny = (y - (cy + 2)) / (19 * (0.45 + 0.55 * thickFactor));
          const taper = ny < 0 ? 1 + (-ny) * 0.55 : 1;
          const d = (nx * taper) ** 2 + ny * ny;
          if (d <= 1.0) { inside = true; edgeDist = 1 - Math.sqrt(d); }
        }

        if (!inside) continue;
        // 以壳顶 (umboX, umboY) 为中心的真实同心生长纹
        const distUmbo = Math.hypot((x - umboX) * 0.85, (y - umboY) * 1.15);
        const isRing = Math.floor(distUmbo) % (spec.style === "clam" ? 3 : 4) === 0;
        let ch;
        if (edgeDist < 0.08 && Math.abs(nz) < 0.35) ch = rimCh;
        else if (isRing) ch = ringCh;
        else ch = grad[clamp(Math.round(((nz + 1) / 2) * 4), 0, 4)];
        vc.set(x, y, z, ch);
      }
    }
  }

  return vc.toStack({ id: spec.id, name: spec.name, category: "淡水", region: "china", group: "贝螺" });
}

// 5.5 淡水龟鳖（中华鳖 / 中华草龟 / 巴西红耳龟）
function buildTurtle(spec) {
  const W = 74, H = 64, L = 18;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.6 });
  const cx = 33, cy = 32;
  const isSoft = spec.style === "softshell";
  const shellGrad = vc.palette.addGradient("sh", spec.shellDark, spec.shellMid, spec.shellLight, 5);
  const rimCh = vc.palette.add(spec.rimColor || spec.shellLight);
  const seamCh = vc.palette.add(spec.seamColor || shadeColor(spec.shellDark, 0.72));
  const skinCh = vc.palette.add(spec.skinColor);
  const skinDark = vc.palette.add(shadeColor(spec.skinColor, 0.76));
  const stripeCh = spec.stripeColor ? vc.palette.add(spec.stripeColor) : null;
  const eyeCh = vc.palette.add("#14191e");

  if (isSoft) {
    // 中华鳖：扁平柔软革质裙边（宽大浅色外缘）+ 略微隆起橄榄褐背盘
    vc.fillEllipsoid(cx, cy, 6.2, 20.5, 18.2, 2.2, rimCh);
    vc.fillEllipsoid(cx, cy, 8.0, 16.5, 14.2, 4.0, (x, y, z, nx, ny, nz) => {
      return shellGrad[clamp(Math.round(((nz + 1) / 2) * 4), 0, 4)];
    });
  } else {
    // 中华草龟 / 巴西红耳龟：拱形盾片龟甲
    const isRedEar = spec.style === "redear";
    vc.fillEllipsoid(cx, cy, 8.5, 18.5, 15.2, 6.2, (x, y, z, nx, ny, nz) => {
      if (nz < -0.35) return rimCh; // 腹甲/缘盾
      // 龟甲盾片网格线
      const scuteX = Math.abs(((x - cx + 24) % 7) - 3) < 0.6;
      const scuteY = Math.abs(Math.abs(y - cy) - 5.5) < 0.8 || Math.abs(Math.abs(y - cy) - 11.5) < 0.8;
      if (nz > 0.15 && (scuteX || scuteY)) return seamCh;
      // 中华草龟三棱脊
      if (!isRedEar && nz > 0.45 && (Math.abs(y - cy) <= 1 || Math.abs(Math.abs(y - cy) - 6) <= 1)) {
        return shellGrad[4];
      }
      return shellGrad[clamp(Math.round(((nz + 1) / 2) * 4), 0, 4)];
    });
  }

  // 颈与头部（朝 +x 伸出）
  drawTube(vc, cx + 15, cy, 7.2, cx + 25, cy, 8.2, 3.2, 2.8, skinCh);
  vc.fillEllipsoid(cx + 28, cy, 8.6, 5.2, 3.6, 2.8, (x, y, z, nx, ny, nz) => {
    if (stripeCh && Math.abs(nz) < 0.25 && Math.abs(ny) > 0.55) return stripeCh;
    return nz > 0 ? skinCh : skinDark;
  });

  // 中华鳖：尖长管状吻
  if (isSoft) {
    drawTube(vc, cx + 31, cy, 8.6, cx + 38, cy, 8.8, 1.8, 0.9, skinCh);
  }

  // 巴西红耳龟：眼后两块醒目鲜红耳斑
  if (spec.style === "redear") {
    const redCh = vc.palette.add("#e23124");
    for (const side of [-1, 1]) {
      vc.fillEllipsoid(cx + 26.5, cy + side * 3.1, 9.0, 2.4, 1.0, 1.2, redCh);
    }
  }

  // 颈侧淡黄纵纹（中华草龟）
  if (stripeCh) {
    for (const side of [-1, 1]) {
      drawTube(vc, cx + 17, cy + side * 2.8, 7.8, cx + 25, cy + side * 2.8, 8.4, 0.6, 0.6, stripeCh);
    }
  }

  // 四肢划水姿势
  if (isSoft) {
    // 中华鳖：粗壮肢基 + 略向后弯的蹼足
    const softLimbs = [
      { bx: cx + 11, by: 10, ex: cx + 9,  ey: 21, fx: cx + 4,  fy: 25, front: true },  // 前肢：外伸后向后弯
      { bx: cx - 11, by: 10, ex: cx - 15, ey: 20, fx: cx - 21, fy: 24, front: false }, // 后肢：向后外伸
    ];
    for (const lb of softLimbs) {
      for (const side of [-1, 1]) {
        const mx = (lb.bx + lb.ex) / 2, my = cy + side * ((lb.by + lb.ey) / 2);
        drawTube(vc, lb.bx, cy + side * lb.by, 6.2, mx, my, 5.8, 4.0, 3.2, skinCh);
        drawTube(vc, mx, my, 5.8, lb.ex, cy + side * lb.ey, 5.2, 3.2, 2.6, skinCh);
        // 蹼足：扁平椭圆，沿后弯方向拉长
        vc.fillEllipsoid(lb.fx, cy + side * lb.fy, 4.6, lb.front ? 4.2 : 4.6, 3.4, 1.1, skinCh);
        vc.fillEllipsoid(lb.fx - 1.2, cy + side * (lb.fy + 1.2), 4.4, 2.6, 2.2, 0.9, skinDark);
        // 爪尖
        for (let k = 0; k < 3; k++) {
          const kx = lb.fx + (lb.front ? 2.5 - k * 1.2 : -3.5 + k * 0.6);
          vc.set(kx, cy + side * (lb.fy + 3.2 + k * 0.3), 4.4, skinDark);
        }
      }
    }
  } else {
    const limbs = [
      { x0: cx + 10, y0: 11, x1: cx + 18, y1: 23, z1: 5.5 }, // 前肢
      { x0: cx - 10, y0: 11, x1: cx - 19, y1: 22, z1: 5.0 }, // 后肢
    ];
    for (const lb of limbs) {
      for (const side of [-1, 1]) {
        drawTube(vc, lb.x0, cy + side * lb.y0, 6.5, lb.x1, cy + side * lb.y1, lb.z1, 2.6, 2.0, skinCh);
        // 趾爪
        vc.fillEllipsoid(lb.x1 + (lb.x1 > cx ? 1.5 : -1.5), cy + side * (lb.y1 + 2), lb.z1 - 0.5, 2.2, 2.2, 1.1, skinDark);
      }
    }
  }

  // 短尾
  drawTube(vc, cx - 16, cy, 6.5, cx - 24, cy, 6.0, 1.8, 0.6, skinDark);

  // 眼睛
  for (const side of [-1, 1]) {
    vc.set(cx + 30, cy + side * 3.1, 10.2, eyeCh);
  }

  return vc.toStack({ id: spec.id, name: spec.name, category: "淡水", region: "china", group: "龟鳖两栖" });
}

// 5.6 蛙蟾两栖类（牛蛙 / 黑斑侧褶蛙 / 中华大蟾蜍 —— 三种彻底区分！）
function buildFrog(spec) {
  const W = 64, H = 58, L = 18;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.65 });
  const cx = 31, cy = 29;
  const grad = vc.palette.addGradient("fr", spec.back, spec.mid, spec.belly, 5);
  const spotCh = vc.palette.add(spec.spotColor);
  const eyeCh = vc.palette.add("#14191e");
  const irisCh = vc.palette.add("#d8b648");

  const isToad = spec.style === "toad";
  const isGreen = spec.style === "green";
  const rx = isToad ? 15.5 : isGreen ? 15.0 : 17.0;
  const ry = isToad ? 14.5 : isGreen ? 10.8 : 13.5;
  const rz = isToad ? 6.5 : isGreen ? 5.2 : 6.0;

  // 躯干与头部
  vc.fillEllipsoid(cx, cy, 7.8, rx, ry, rz, (x, y, z, nx, ny, nz) => {
    if (nz > 0.15 && hash3(x, y, z, isToad ? 31 : 73) < (isToad ? 0.24 : 0.15)) {
      return spotCh;
    }
    return grad[clamp(Math.round(((nz + 1) / 2) * 4), 0, 4)];
  });

  // 吻部（青蛙尖吻、牛蛙宽吻、蟾蜍圆钝短吻）
  const snoutX = cx + rx - 1;
  vc.fillEllipsoid(snoutX, cy, 7.5, isGreen ? 6.5 : isToad ? 4.2 : 5.8, isGreen ? 6.2 : 8.0, 3.6, grad[2]);

  // 物种专属解剖特征
  if (isGreen) {
    // 黑斑侧褶蛙：两条清晰金黄背侧褶 + 醒目黑斑块
    const foldCh = vc.palette.add("#e6c84a");
    for (const side of [-1, 1]) {
      drawTube(vc, cx - 12, cy + side * 4.5, 11.8, cx + 10, cy + side * 5.2, 11.4, 0.9, 0.85, foldCh);
    }
    for (const [bx, by] of [[cx - 5, cy - 2], [cx + 2, cy + 2], [cx - 8, cy + 3], [cx + 5, cy - 3]]) {
      vc.fillEllipsoid(bx, by, 12.2, 2.2, 1.8, 1.2, spotCh);
    }
  } else if (isToad) {
    // 中华大蟾蜍：耳后腺硕大 + 背部满布隆起疣粒
    const glandCh = vc.palette.add("#6c563f");
    const wartCh = vc.palette.add("#524030");
    for (const side of [-1, 1]) {
      vc.fillEllipsoid(cx + 8.5, cy + side * 8.2, 12.0, 4.2, 2.4, 1.8, glandCh);
    }
    for (let i = 0; i < 14; i++) {
      const wx = cx - 10 + (i * 5 % 19);
      const wy = cy - 9 + ((i * 7) % 18);
      if (vc.get(wx, wy, 12) !== ".") vc.fillEllipsoid(wx, wy, 13.5, 1.2, 1.2, 1.1, wartCh);
    }
  } else {
    // 牛蛙：眼后硕大圆形鼓膜（Tympanum）
    const tympCh = vc.palette.add("#7b6e3a");
    for (const side of [-1, 1]) {
      vc.fillEllipsoid(cx + 11.5, cy + side * 8.2, 10.6, 2.4, 1.6, 1.8, tympCh);
    }
  }

  // 前肢
  for (const side of [-1, 1]) {
    drawTube(vc, cx + 8, cy + side * (ry * 0.78), 6.2, cx + 14, cy + side * (ry + 4.5), 4.2, 2.0, 1.5, grad[2]);
    vc.fillEllipsoid(cx + 16, cy + side * (ry + 5.2), 3.2, 2.0, 2.2, 1.0, grad[1]);
  }

  // 折叠粗壮后腿（青蛙修长、牛蛙粗壮、蟾蜍短胖）
  const legLen = isToad ? 10 : isGreen ? 15 : 14;
  const legR = isToad ? 2.8 : isGreen ? 2.4 : 3.3;
  for (const side of [-1, 1]) {
    const hipX = cx - 10, hipY = cy + side * (ry * 0.65);
    const kneeX = cx - 2, kneeY = cy + side * (ry + 6.5);
    const ankleX = cx - 14 - (isToad ? 0 : 4), ankleY = cy + side * (ry + 3.5);
    const footX = ankleX - legLen * 0.45, footY = cy + side * (ry + 8.5);
    drawTube(vc, hipX, hipY, 6.8, kneeX, kneeY, 6.8, legR, legR * 0.85, grad[2]);
    drawTube(vc, kneeX, kneeY, 6.8, ankleX, ankleY, 5.2, legR * 0.8, legR * 0.65, grad[1]);
    drawTube(vc, ankleX, ankleY, 5.2, footX, footY, 3.0, 1.6, 1.0, grad[0]);
    // 蹼趾
    vc.fillEllipsoid(footX - 1.5, footY + side * 1.5, 2.5, 2.6, 2.4, 0.9, grad[0]);
  }

  // 凸起双眼（金色虹膜+黑瞳）
  for (const side of [-1, 1]) {
    const ex = cx + rx - 2.5;
    const ey = cy + side * (isGreen ? 4.8 : 6.0);
    vc.fillEllipsoid(ex, ey, 12.2, 2.0, 2.0, 1.8, irisCh);
    vc.set(ex + 1, ey + side * 1, 13.0, eyeCh);
    vc.set(ex + 1, ey, 13.2, eyeCh);
  }

  return vc.toStack({ id: spec.id, name: spec.name, category: "淡水", region: "china", group: "龟鳖两栖" });
}

// 5.7 水蛭（蚂蟥：扁长多环纹软体 + 前后吸盘）
function buildLeech(spec) {
  const W = 82, H = 32, L = 16;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.55 });
  const cy = (H - 1) / 2;
  const grad = vc.palette.addGradient("lc", "#323d28", "#4d5c38", "#8b8856", 5);
  const ringCh = vc.palette.add("#252d1d");
  const stripeCh = vc.palette.add("#948a46");
  const suckerCh = vc.palette.add("#6d6d46");

  for (let x = 8; x <= 74; x++) {
    const u = (x - 8) / 66; // 0 = 后吸盘, 1 = 前吸盘
    const m = Math.sin(Math.pow(u, 0.72) * Math.PI);
    const ry = 2.6 + 6.4 * m;
    const rz = 1.8 + 2.6 * m;
    const isRing = x % 3 === 0;
    for (let z = Math.round(7 - rz); z <= Math.round(7 + rz); z++) {
      const dz = (z - 7) / Math.max(0.8, rz);
      for (let y = Math.round(cy - ry); y <= Math.round(cy + ry); y++) {
        const dy = (y - cy) / Math.max(0.8, ry);
        if (dy * dy + dz * dz <= 1.0) {
          let ch = grad[clamp(Math.round(((dz + 1) / 2) * 4), 0, 4)];
          if (dz > 0.35 && Math.abs(dy) < 0.22) ch = stripeCh;
          else if (isRing && dz > 0) ch = ringCh;
          vc.set(x, y, z, ch);
        }
      }
    }
  }
  // 后吸盘（较大）与前吸盘（较小）
  vc.fillEllipsoid(8, cy, 5.8, 3.5, 4.2, 1.8, suckerCh);
  vc.fillEllipsoid(74, cy, 6.2, 2.5, 2.6, 1.5, suckerCh);

  return vc.toStack({ id: spec.id, name: spec.name, category: "淡水", region: "china", group: "龟鳖两栖" });
}

// 5.8 东方蝾螈（中国火龙：黑背 + 鲜红腹侧 + 四肢 + 侧扁泳尾）
function buildNewt(spec) {
  const W = 84, H = 34, L = 18;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.6 });
  const cy = (H - 1) / 2;
  const blkTop = vc.palette.add("#1b1f24");
  const blkMid = vc.palette.add("#292f36");
  const redBelly = vc.palette.add("#e03526");
  const redSpot = vc.palette.add("#b8241a");
  const eyeCh = vc.palette.add("#e8b838");

  // 头部与躯干 (x: 38..74)
  for (let x = 38; x <= 74; x++) {
    const u = (x - 38) / 36;
    const isHead = u > 0.72;
    const ry = isHead
      ? 4.6 * Math.pow(Math.max(0.05, (1 - u) / 0.28), 0.45)
      : 3.8 + 1.2 * Math.sin(u * Math.PI);
    const rz = isHead ? 3.2 * Math.pow(Math.max(0.05, (1 - u) / 0.28), 0.45) : 3.6;
    vc.fillEllipsoid(x, cy, 7.5, 1.2, Math.max(1.2, ry), Math.max(1.2, rz), (px, py, pz, nx, ny, nz) => {
      if (nz < -0.35) return (px % 5 === 0) ? blkTop : redBelly; // 红腹带黑斑
      if (nz < -0.05 && Math.abs(ny) > 0.65) return redSpot;
      return nz > 0.25 ? blkTop : blkMid;
    });
  }

  // 侧扁泳尾 (x: 6..39)
  for (let x = 6; x <= 39; x++) {
    const t = (x - 6) / 33; // 0 = 尾尖, 1 = 尾基
    const ry = 1.0 + 2.4 * Math.pow(t, 1.1);
    const rz = 1.2 + 3.2 * Math.sin(Math.pow(t, 0.7) * Math.PI * 0.85 + 0.15);
    vc.fillEllipsoid(x, cy, 7.8, 1.1, ry, rz, (px, py, pz, nx, ny, nz) => {
      if (nz < -0.52) return redBelly; // 尾下缘鲜红线
      return nz > 0.2 ? blkTop : blkMid;
    });
  }

  // 四条外展小腿
  for (const [lx, dx] of [[60, 4], [43, -4]]) {
    for (const side of [-1, 1]) {
      drawTube(vc, lx, cy + side * 3.5, 6.2, lx + dx, cy + side * 11.5, 4.0, 1.5, 1.0, blkMid);
      vc.fillEllipsoid(lx + dx + (dx > 0 ? 1 : -1), cy + side * 12.2, 3.6, 1.6, 1.8, 0.8, blkTop);
    }
  }

  // 眼睛（金边小眼）
  for (const side of [-1, 1]) {
    vc.set(70, cy + side * 3.4, 9.2, eyeCh);
  }

  return vc.toStack({ id: spec.id, name: spec.name, category: "淡水", region: "china", group: "龟鳖两栖" });
}

// ============================================================================
// 6. 批次 1 全部 113 种物种精修定义表
// ============================================================================
const FISH_SPECS = [
  // 001–010 鲤科四大家鱼 & 鲂鳊赤眼鳟
  { id: "jiyu", name: "鲫鱼", width: 60, height: 20, layers: 24, profile: "deep", humpPos: 0.56, humpBoost: 0.08, bodyHeightFrac: 0.36, back: "#5e6d68", mid: "#9aa8a4", belly: "#dde3e1", finBase: "#6b7874", finTip: "#a3b0ac", dorsal: "carp", tail: "shallowFork" },
  { id: "liyu", name: "鲤鱼", width: 64, height: 22, layers: 24, profile: "fusiform", humpPos: 0.56, humpBoost: 0.04, bodyHeightFrac: 0.34, back: "#6a4c28", mid: "#b88a42", belly: "#ead8a8", finBase: "#9e5c2c", finTip: "#c86c36", redLowerTail: "#cf462a", dorsal: "carp", tail: "forked", barbels: { pairs: 2, len: 5, color: "#9c6d34" } },
  { id: "caoyu", name: "草鱼", width: 68, height: 20, layers: 20, profile: "fusiform", bodyHeightFrac: 0.30, back: "#5f6e3a", mid: "#96a262", belly: "#d8dcb8", finBase: "#7c8652", finTip: "#a9b27e", dorsal: "short", tail: "forked", scaleHex: "#7b884c", scaleDensity: 0.32 },
  { id: "qingyu", name: "青鱼", width: 68, height: 20, layers: 20, profile: "fusiform", bodyHeightFrac: 0.29, back: "#24303a", mid: "#425464", belly: "#8d9ca8", finBase: "#2b3742", finTip: "#4d5e6d", dorsal: "short", tail: "forked" },
  { id: "lianyu", name: "鲢鱼", width: 64, height: 20, layers: 24, profile: "deep", humpPos: 0.58, bodyHeightFrac: 0.35, back: "#697e88", mid: "#b4c5cc", belly: "#edf2f4", finBase: "#7f939c", finTip: "#b6c5cc", dorsal: "short", tail: "deepFork", lowEye: true },
  { id: "yongyu", name: "鳙鱼", width: 66, height: 24, layers: 24, profile: "bighead", bodyHeightFrac: 0.36, back: "#474d44", mid: "#858b7e", belly: "#cfd2c6", finBase: "#575d52", finTip: "#888e82", dorsal: "short", tail: "forked", lowEye: true, spots: { color: "#323830", density: 0.22, u0: 0.10, u1: 0.72, z0: 0.32, z1: 0.88, seed: 11 } },
  { id: "tuantoufang", name: "团头鲂", width: 60, height: 18, layers: 28, profile: "rhomboid", humpPos: 0.55, humpBoost: 0.06, bodyHeightFrac: 0.40, back: "#4f6260", mid: "#92a5a2", belly: "#d8e2e0", finBase: "#5d706e", finTip: "#95a7a4", dorsal: "highFront", anal: "long", tail: "deepFork" },
  { id: "sanjiaofang", name: "三角鲂", width: 60, height: 18, layers: 29, profile: "rhomboid", humpPos: 0.54, humpBoost: 0.11, bodyHeightFrac: 0.41, back: "#495a66", mid: "#93a3ae", belly: "#dce4e9", finBase: "#566874", finTip: "#90a1ac", dorsal: "highFront", anal: "long", tail: "deepFork" },
  { id: "bianyu", name: "鳊鱼", width: 60, height: 18, layers: 26, profile: "rhomboid", humpPos: 0.56, bodyHeightFrac: 0.38, back: "#556a6e", mid: "#9eb4b8", belly: "#e2ecee", finBase: "#677d82", finTip: "#9eb4b8", dorsal: "highFront", anal: "long", tail: "deepFork" },
  { id: "chiyanzun", name: "赤眼鳟", width: 66, height: 20, layers: 20, profile: "fusiform", bodyHeightFrac: 0.30, back: "#56635c", mid: "#a9b4ae", belly: "#e6ebe8", finBase: "#6f7d72", finTip: "#c2c4a6", tailBase: "#6c7a70", tailTip: "#c6c4a4", dorsal: "short", tail: "forked", redEye: true },

  // 011–021 鳡鳤 / 鳢科 / 鲶鲿科
  { id: "ganyu", name: "鳡鱼", width: 74, height: 20, layers: 18, profile: "fusiform", snoutSharp: true, bodyHeightFrac: 0.26, back: "#4d643a", mid: "#9cb078", belly: "#e4ead2", finBase: "#7a8c58", finTip: "#b8c694", dorsal: "short", tail: "deepFork", upturnedJaw: 0.8 },
  { id: "ganyu2", name: "鳤鱼", width: 70, height: 16, layers: 17, profile: "fusiform", snoutSharp: true, bodyHeightFrac: 0.25, back: "#5f7484", mid: "#b0c3d0", belly: "#eaf1f5", finBase: "#788e9e", finTip: "#b2c5d2", dorsal: "short", tail: "deepFork" },
  { id: "heiyu", name: "黑鱼", width: 72, height: 22, layers: 18, profile: "snakehead", bodyHeightFrac: 0.29, back: "#2c3426", mid: "#5c6648", belly: "#b6b596", finBase: "#3c4634", finTip: "#6a7456", dorsal: "long", anal: "long", tail: "rounded", saddles: { color: "#1d2319", count: 6, halfWidth: 2, zMinFrac: -0.25 }, rowSpots: { color: "#22291c", count: 7, doubleRow: true, radius: 1.5 } },
  { id: "yueli", name: "月鳢", width: 70, height: 22, layers: 18, profile: "snakehead", bodyHeightFrac: 0.29, back: "#343b2c", mid: "#636c52", belly: "#b8b99e", finBase: "#424a38", finTip: "#788266", dorsal: "long", anal: "long", tail: "rounded", spots: { color: "#d8e2d4", density: 0.12, u0: 0.12, u1: 0.72, z0: 0.35, z1: 0.85, seed: 29 }, tailOcellus: { ring: "#eef4ee", core: "#181d1c" } },
  { id: "banli", name: "斑鳢", width: 68, height: 22, layers: 19, profile: "snakehead", bodyHeightFrac: 0.31, back: "#333928", mid: "#6b7352", belly: "#c2c2a2", finBase: "#454c36", finTip: "#767f5e", dorsal: "long", anal: "long", tail: "rounded", rowSpots: { color: "#1e2418", count: 6, doubleRow: true, radius: 1.8 } },
  { id: "nianyu", name: "鲶鱼", width: 72, height: 24, layers: 18, profile: "catfish", bodyHeightFrac: 0.28, back: "#3a392e", mid: "#68654e", belly: "#b8b498", finBase: "#4a4838", finTip: "#75725a", dorsal: "short", anal: "long", tail: "rounded", scales: false, barbels: { pairs: 2, len: 9, color: "#5c5844", forward: true } },
  { id: "nanfangdakou", name: "南方大口鲶", width: 74, height: 24, layers: 18, profile: "catfish", bodyHeightFrac: 0.29, back: "#464934", mid: "#7e8058", belly: "#ccc9a4", finBase: "#585b42", finTip: "#8d8f66", dorsal: "short", anal: "long", tail: "rounded", scales: false, spots: { color: "#363826", density: 0.18, u0: 0.12, u1: 0.72, z0: 0.32, z1: 0.88, seed: 41 }, barbels: { pairs: 2, len: 7, color: "#6c6d4c", forward: true } },
  { id: "huzinian", name: "胡子鲶", width: 72, height: 24, layers: 18, profile: "catfish", bodyHeightFrac: 0.28, back: "#3d362c", mid: "#6d6050", belly: "#b6a894", finBase: "#4b4236", finTip: "#786b5a", dorsal: "long", anal: "long", tail: "rounded", scales: false, barbels: { pairs: 4, len: 8, color: "#5c4f40", forward: true } },
  { id: "bandianchawei", name: "斑点叉尾鮰", width: 68, height: 22, layers: 20, profile: "catfish", bodyHeightFrac: 0.31, back: "#475866", mid: "#7c90a0", belly: "#cfd9e0", finBase: "#586a78", finTip: "#8ea2b0", dorsal: "highFront", adipose: true, tail: "deepFork", scales: false, spots: { color: "#222c34", density: 0.14, u0: 0.12, u1: 0.72, z0: 0.32, z1: 0.85, seed: 53 }, barbels: { pairs: 3, len: 8, color: "#546674" } },
  { id: "huangsang", name: "黄颡鱼", width: 66, height: 22, layers: 20, profile: "catfish", bodyHeightFrac: 0.31, back: "#8f6f1c", mid: "#e0b636", belly: "#f6e494", finBase: "#a88222", finTip: "#e6c24a", dorsal: "highFront", adipose: true, tail: "deepFork", scales: false, saddles: { color: "#3d3214", count: 3, halfWidth: 4, zMinFrac: -0.35 }, barbels: { pairs: 3, len: 8, color: "#a47e22" } },
  { id: "changwenwei", name: "长吻鮠", width: 68, height: 22, layers: 20, profile: "catfish", bodyHeightFrac: 0.30, back: "#8c7678", mid: "#c4aeb0", belly: "#ece2e2", finBase: "#9e8688", finTip: "#cfbabc", dorsal: "highFront", adipose: true, tail: "deepFork", scales: false, underslungMouth: true, barbels: { pairs: 2, len: 6, color: "#9c8588" } },

  // 022–031 鳜鲈太阳鱼 / 鲌白条 / 马口
  { id: "guiyu", name: "鳜鱼", width: 64, height: 22, layers: 27, bodyCz: 11.5, profile: "deep", humpPos: 0.50, humpBoost: 0.08, bodyHeightFrac: 0.33, back: "#625a2c", mid: "#b8a856", belly: "#e8e2b6", finBase: "#7c7238", finTip: "#c8ba6c", dorsal: "spiny", tail: "rounded", upturnedJaw: 1.6, bars: { count: 5, halfWidth: 1.5, color: "#3a3418", z0: 0.22, z1: 0.84, slant: 0.28 }, spots: { color: "#322e16", density: 0.13, u0: 0.10, u1: 0.72, z0: 0.22, z1: 0.82, seed: 61 } },
  { id: "jiazhoulou", name: "加州鲈", width: 66, height: 22, layers: 22, profile: "fusiform", bodyHeightFrac: 0.33, back: "#3c5434", mid: "#7a9866", belly: "#e0e6d2", finBase: "#536c48", finTip: "#8ca67a", dorsal: "spiny", tail: "shallowFork", upturnedJaw: 0.8, lateralStripe: { color: "#253420", halfZ: 1, u0: 0.06, u1: 0.76 } },
  { id: "taiyangyu", name: "太阳鱼", width: 58, height: 20, layers: 26, profile: "deep", humpPos: 0.54, humpBoost: 0.08, bodyHeightFrac: 0.40, back: "#2e6468", mid: "#569698", belly: "#e8a43e", bellyBlush: "#e69630", finBase: "#3b7478", finTip: "#78b4b0", dorsal: "spiny", tail: "shallowFork", bars: { count: 6, halfWidth: 1.0, color: "#20464c", z0: 0.32, z1: 0.86 }, earSpot: { color: "#142032", zOff: 0.8 } },
  { id: "qiaozui", name: "翘嘴", width: 70, height: 18, layers: 20, profile: "fusiform", snoutSharp: true, bodyHeightFrac: 0.28, back: "#5e7482", mid: "#b6c8d2", belly: "#eef4f7", finBase: "#7a909e", finTip: "#b8cad4", dorsal: "short", anal: "long", tail: "deepFork", upturnedJaw: 1.5 },
  { id: "hongqiyuanbo", name: "红鳍原鲌", width: 66, height: 18, layers: 20, profile: "fusiform", bodyHeightFrac: 0.30, back: "#5c707a", mid: "#b0c2ca", belly: "#e8f0f4", finBase: "#c44432", finTip: "#e26e58", analBase: "#c44432", analTip: "#e4725a", tailBase: "#b84432", tailTip: "#dc6c54", redLowerTail: "#d83c28", dorsal: "short", anal: "long", tail: "deepFork", upturnedJaw: 0.8 },
  { id: "qingshaohongbo", name: "青梢红鲌", width: 68, height: 18, layers: 20, profile: "fusiform", bodyHeightFrac: 0.29, back: "#4f6870", mid: "#a6bcc4", belly: "#e6f0f2", finBase: "#68828a", finTip: "#9eb6be", redLowerTail: "#c84c34", dorsal: "short", anal: "long", tail: "deepFork", upturnedJaw: 0.9 },
  { id: "mengguhongbo", name: "蒙古红鲌", width: 68, height: 18, layers: 20, profile: "fusiform", snoutSharp: true, bodyHeightFrac: 0.29, back: "#4e6456", mid: "#9cb0a4", belly: "#e2ece6", finBase: "#6a8072", finTip: "#a4b8ac", redLowerTail: "#d0462e", dorsal: "short", anal: "long", tail: "deepFork", upturnedJaw: 0.8 },
  { id: "cantiao", name: "白条", width: 66, height: 14, layers: 16, profile: "fusiform", snoutSharp: true, bodyHeightFrac: 0.24, back: "#6c8492", mid: "#c2d4de", belly: "#f2f7fa", finBase: "#8aa0ae", finTip: "#c8d8e0", dorsal: "short", tail: "deepFork" },
  { id: "siban", name: "似鳊", width: 64, height: 16, layers: 18, profile: "fusiform", bodyHeightFrac: 0.28, back: "#5e7680", mid: "#aec2ca", belly: "#e8f0f4", finBase: "#768e98", finTip: "#b0c4cc", dorsal: "short", anal: "long", tail: "deepFork" },
  { id: "makou", name: "马口鱼", width: 60, height: 18, layers: 19, profile: "fusiform", bodyHeightFrac: 0.31, back: "#426a74", mid: "#8ab2b8", belly: "#ead8c8", bellyBlush: "#d96c58", finBase: "#c44e3c", finTip: "#e27e68", dorsal: "short", tail: "forked", bars: { count: 7, halfWidth: 1.0, color: "#2d6c7a", altColor: "#d45440", z0: 0.28, z1: 0.84 } },

  // 032–041 溪流小型鱼 / 塘鳢 / 罗非
  { id: "maisui", name: "麦穗鱼", width: 58, height: 16, layers: 18, profile: "fusiform", bodyHeightFrac: 0.29, back: "#5e5a3e", mid: "#9e9876", belly: "#dcd8c2", finBase: "#7a7558", finTip: "#aba688", dorsal: "short", tail: "forked", lateralStripe: { color: "#343222", halfZ: 1, u0: 0.08, u1: 0.74 } },
  { id: "banghua", name: "棒花鱼", width: 62, height: 18, layers: 18, profile: "fusiform", bodyHeightFrac: 0.28, back: "#6c5a3c", mid: "#a8946e", belly: "#dfd5bc", finBase: "#827050", finTip: "#b2a07e", dorsal: "short", tail: "forked", underslungMouth: true, barbels: { pairs: 1, len: 3, color: "#7a6848" }, rowSpots: { color: "#3c301e", count: 6, radius: 1.4 } },
  { id: "sheju", name: "蛇鮈", width: 66, height: 16, layers: 16, profile: "fusiform", bodyHeightFrac: 0.25, back: "#6b6248", mid: "#aba080", belly: "#e0dac4", finBase: "#847a5e", finTip: "#b4aa8e", dorsal: "short", tail: "forked", underslungMouth: true, rowSpots: { color: "#383222", count: 7, radius: 1.3 }, barbels: { pairs: 1, len: 4, color: "#7a7056" } },
  { id: "huagu", name: "花䱻", width: 60, height: 18, layers: 19, profile: "fusiform", bodyHeightFrac: 0.31, back: "#625438", mid: "#a4926c", belly: "#ddd4bc", finBase: "#7c6c4c", finTip: "#ae9e7c", dorsal: "short", tail: "forked", underslungMouth: true, spots: { color: "#342a1a", density: 0.20, u0: 0.10, u1: 0.74, z0: 0.28, z1: 0.88, seed: 35 }, barbels: { pairs: 1, len: 4, color: "#7a6a4c" } },
  { id: "chungu", name: "唇䱻", width: 66, height: 18, layers: 19, profile: "fusiform", bodyHeightFrac: 0.29, back: "#5e5e46", mid: "#9c9c7e", belly: "#dcdcc8", finBase: "#76765c", finTip: "#a8a88e", dorsal: "short", tail: "forked", underslungMouth: true, lateralStripe: { color: "#424230", halfZ: 1, u0: 0.10, u1: 0.74 } },
  { id: "pangpi", name: "鳑鲏", width: 54, height: 16, layers: 24, profile: "deep", humpPos: 0.54, humpBoost: 0.08, bodyHeightFrac: 0.40, back: "#5c7a88", mid: "#b2c8d2", belly: "#ecd4d8", finBase: "#c4687c", finTip: "#e498a8", dorsal: "short", tail: "forked", lateralStripe: { color: "#2ea89c", halfZ: 1, u0: 0.06, u1: 0.48 } },
  { id: "douyu", name: "斗鱼", width: 56, height: 16, layers: 24, profile: "deep", bodyHeightFrac: 0.34, back: "#2c5478", mid: "#4278a4", belly: "#c85a4a", finBase: "#b83c32", finTip: "#4686b8", analBase: "#b83c32", analTip: "#4686b8", tailBase: "#c03c32", tailTip: "#4a8cc0", dorsal: "flowing", anal: "flowing", tail: "deepFork", bars: { count: 7, halfWidth: 1.0, color: "#c83c30", altColor: "#2d6494", z0: 0.24, z1: 0.84 }, earSpot: { color: "#121c2a", zOff: 0.5 } },
  { id: "shatangli", name: "沙塘鳢", width: 60, height: 24, layers: 20, profile: "goby", bodyHeightFrac: 0.32, back: "#4a3c28", mid: "#7c6848", belly: "#bfb292", finBase: "#5a4a32", finTip: "#8c7858", dorsal: "spiny", tail: "rounded", upturnedJaw: 0.8, saddles: { color: "#2a2014", count: 4, halfWidth: 3, zMinFrac: -0.25 } },
  { id: "tangli", name: "塘鳢", width: 60, height: 24, layers: 20, profile: "goby", bodyHeightFrac: 0.32, back: "#3c4032", mid: "#6c725a", belly: "#b6ba9e", finBase: "#4c5040", finTip: "#7c826a", dorsal: "spiny", tail: "rounded", upturnedJaw: 0.6, spots: { color: "#24281e", density: 0.22, u0: 0.10, u1: 0.72, z0: 0.25, z1: 0.88, seed: 40 } },
  { id: "luofei", name: "罗非鱼", width: 62, height: 22, layers: 26, profile: "deep", humpPos: 0.56, bodyHeightFrac: 0.38, back: "#3e4e54", mid: "#7c8e94", belly: "#cfd8dc", finBase: "#4c5c62", finTip: "#a45854", dorsal: "spiny", tail: "rounded", bars: { count: 7, halfWidth: 1.0, color: "#2a363c", z0: 0.26, z1: 0.88 } },

  // 042–051 鲮鲴 / 狗鱼雅罗虹鳟 / 泥鳅黄鳝
  { id: "lingyu", name: "鲮鱼", width: 62, height: 20, layers: 24, profile: "deep", bodyHeightFrac: 0.35, back: "#466260", mid: "#8ea8a4", belly: "#d8e4e0", finBase: "#5a7674", finTip: "#94aea8", dorsal: "highFront", tail: "deepFork", underslungMouth: true, earSpot: { color: "#2a5678", zOff: 0.5 } },
  { id: "lusita", name: "露斯塔野鲮", width: 64, height: 20, layers: 24, profile: "deep", bodyHeightFrac: 0.35, back: "#4c5e42", mid: "#8c9c74", belly: "#d6dcc4", finBase: "#a84634", finTip: "#cf6c54", tailBase: "#a84634", tailTip: "#cf6c54", dorsal: "highFront", tail: "deepFork", underslungMouth: true, spots: { color: "#c84434", density: 0.16, u0: 0.14, u1: 0.72, z0: 0.30, z1: 0.82, seed: 43 } },
  { id: "yinxu", name: "银鲴", width: 64, height: 20, layers: 24, profile: "deep", bodyHeightFrac: 0.35, back: "#5e727c", mid: "#aebec6", belly: "#e8eff2", finBase: "#768a94", finTip: "#b0c0c8", dorsal: "short", tail: "deepFork", underslungMouth: true },
  { id: "xilinxiehe", name: "细鳞斜颌鲴", width: 64, height: 20, layers: 23, profile: "fusiform", bodyHeightFrac: 0.33, back: "#4a565c", mid: "#929ea4", belly: "#dce2e6", finBase: "#888c62", finTip: "#d4c668", analBase: "#b8a84e", analTip: "#e2d478", tailBase: "#9c9452", tailTip: "#d4c668", dorsal: "short", tail: "deepFork", underslungMouth: true },
  { id: "yuanwenxu", name: "圆吻鲴", width: 64, height: 20, layers: 23, profile: "fusiform", bodyHeightFrac: 0.33, back: "#52625e", mid: "#96a6a2", belly: "#dce4e2", finBase: "#687874", finTip: "#9eaea8", dorsal: "short", tail: "deepFork", underslungMouth: true, lateralStripe: { color: "#3d4c48", halfZ: 1, u0: 0.10, u1: 0.74 } },
  { id: "gouyu", name: "狗鱼", width: 76, height: 20, layers: 18, profile: "pike", bodyHeightFrac: 0.27, back: "#3c542e", mid: "#6c864e", belly: "#d2dab4", finBase: "#6e7a42", finTip: "#a8a464", dorsal: "posterior", anal: "short", tail: "forked", spots: { color: "#dce2a8", density: 0.18, u0: 0.08, u1: 0.74, z0: 0.28, z1: 0.85, seed: 47 } },
  { id: "yaluoyu", name: "雅罗鱼", width: 66, height: 20, layers: 20, profile: "fusiform", bodyHeightFrac: 0.30, back: "#546670", mid: "#a0b0b8", belly: "#e4ecf0", finBase: "#70828c", finTip: "#a6b6be", dorsal: "short", tail: "forked" },
  { id: "hongzun", name: "虹鳟", width: 68, height: 20, layers: 20, profile: "fusiform", bodyHeightFrac: 0.30, back: "#3c5e54", mid: "#88a49c", belly: "#e2eae8", finBase: "#5a766c", finTip: "#90aca2", dorsal: "short", adipose: true, tail: "shallowFork", lateralStripe: { color: "#d67486", halfZ: 1, u0: 0.08, u1: 0.76 }, spots: { color: "#22302c", density: 0.16, u0: 0.06, u1: 0.74, z0: 0.52, z1: 0.92, seed: 49 } },
  { id: "niqiu", name: "泥鳅", width: 68, height: 16, layers: 16, profile: "eel", bodyHeightFrac: 0.28, back: "#564a32", mid: "#8c7a56", belly: "#cfc4a2", finBase: "#6c5e42", finTip: "#9c8c68", dorsal: "short", tail: "rounded", scales: false, spots: { color: "#2e2618", density: 0.20, u0: 0.08, u1: 0.82, z0: 0.35, z1: 0.90, seed: 50 }, barbels: { pairs: 2, len: 4, color: "#7c6a4a" } },
  { id: "huangshan", name: "黄鳝", width: 82, height: 16, layers: 15, profile: "eel", bodyHeightFrac: 0.24, back: "#765a24", mid: "#b68c3c", belly: "#e4cf84", dorsal: "none", tail: "pointed", scales: false, noPelvic: true, spots: { color: "#3d2c10", density: 0.20, u0: 0.08, u1: 0.86, z0: 0.38, z1: 0.92, seed: 51 } },

  // 052–066 军鱼清波宽鳍鱲 / 锦鲤金鱼 / 雀鳝清道夫罗汉
  { id: "junyu", name: "军鱼", width: 64, height: 22, layers: 24, profile: "deep", bodyHeightFrac: 0.36, back: "#5a6a3c", mid: "#9eae74", belly: "#dfe4c4", finBase: "#b86432", finTip: "#e08e52", tailBase: "#b8602e", tailTip: "#e08a4c", dorsal: "short", tail: "forked", scaleHex: "#bcc892", scaleDensity: 0.32, barbels: { pairs: 1, len: 4, color: "#8c7a4e" } },
  { id: "qingbo", name: "清波", width: 64, height: 22, layers: 24, profile: "deep", bodyHeightFrac: 0.36, back: "#3c544e", mid: "#78928a", belly: "#cedad4", finBase: "#4e6660", finTip: "#849e96", dorsal: "short", tail: "forked", barbels: { pairs: 2, len: 5, color: "#5e746c" } },
  { id: "kuanqilie", name: "宽鳍鱲", width: 60, height: 18, layers: 19, profile: "fusiform", bodyHeightFrac: 0.31, back: "#3c6e7c", mid: "#7eb2be", belly: "#ecd4ce", bellyBlush: "#dd6e62", finBase: "#c4564a", finTip: "#e48c7e", analBase: "#c84e42", analTip: "#ea887a", dorsal: "short", anal: "wide", tail: "forked", bars: { count: 8, halfWidth: 0.9, color: "#2c7484", altColor: "#dc6458", z0: 0.28, z1: 0.84 } },
  { id: "baijiayu", name: "白甲鱼", width: 64, height: 20, layers: 24, profile: "deep", bodyHeightFrac: 0.35, back: "#546670", mid: "#a0b2bc", belly: "#e2eaee", finBase: "#6a7c86", finTip: "#a4b6c0", dorsal: "short", tail: "deepFork", underslungMouth: true },
  { id: "hualing", name: "华鲮", width: 66, height: 20, layers: 20, profile: "fusiform", bodyHeightFrac: 0.31, back: "#3c5c4c", mid: "#769886", belly: "#cedcd4", finBase: "#4e6e5e", finTip: "#82a492", dorsal: "highFront", tail: "forked", underslungMouth: true },
  { id: "huangweimixu", name: "黄尾密鲴", width: 64, height: 20, layers: 24, profile: "deep", bodyHeightFrac: 0.35, back: "#526670", mid: "#a2b4be", belly: "#e6eef2", finBase: "#82929a", finTip: "#d8a836", tailBase: "#cc9224", tailTip: "#f0c648", dorsal: "short", tail: "deepFork", underslungMouth: true, earSpot: { color: "#e6c24a", zOff: 0.4 } },
  { id: "danshuibaichang", name: "淡水白鲳", width: 60, height: 18, layers: 28, profile: "rhomboid", humpPos: 0.54, bodyHeightFrac: 0.41, back: "#4a5862", mid: "#92a0aa", belly: "#e66034", bellyBlush: "#df542a", finBase: "#5a6872", finTip: "#8c9aa4", analBase: "#d64826", analTip: "#f07246", tailBase: "#52606a", tailTip: "#c84628", dorsal: "short", adipose: true, anal: "long", tail: "forked" },
  { id: "baxidiao", name: "巴西鲷", width: 60, height: 18, layers: 26, profile: "rhomboid", humpPos: 0.54, bodyHeightFrac: 0.39, back: "#4a645a", mid: "#90aa9e", belly: "#dae6e0", finBase: "#5c766c", finTip: "#94aea2", dorsal: "short", adipose: true, anal: "long", tail: "forked" },
  { id: "jinli", name: "锦鲤", width: 64, height: 22, layers: 24, profile: "fusiform", humpPos: 0.56, bodyHeightFrac: 0.34, back: "#eae8e2", mid: "#f5f4f0", belly: "#dcdcd6", finBase: "#e8e4dc", finTip: "#f6f5f2", dorsal: "carp", tail: "forked", koiPatches: true, barbels: { pairs: 2, len: 5, color: "#d6a488" } },
  { id: "jinyu", name: "金鱼", width: 58, height: 22, layers: 26, profile: "goldfish", bodyHeightFrac: 0.39, back: "#d84c1e", mid: "#f07a2c", belly: "#f8c678", finBase: "#e66824", finTip: "#f8b468", tailBase: "#e66222", tailTip: "#f8be74", dorsal: "highFront", tail: "veil", tailSpanFrac: 0.48 },
  { id: "yanli", name: "岩鲤", width: 60, height: 18, layers: 28, profile: "rhomboid", humpPos: 0.54, humpBoost: 0.06, bodyHeightFrac: 0.40, back: "#26303c", mid: "#4c5a6c", belly: "#9aa6b4", finBase: "#2e3846", finTip: "#586678", dorsal: "highFront", tail: "forked", barbels: { pairs: 1, len: 4, color: "#485666" } },
  { id: "hongluofei", name: "红罗非鱼", width: 62, height: 22, layers: 26, profile: "deep", humpPos: 0.56, bodyHeightFrac: 0.38, back: "#c44438", mid: "#e47262", belly: "#f6b6a8", finBase: "#cc5042", finTip: "#ee8c7c", dorsal: "spiny", tail: "rounded" },
  { id: "queshan", name: "雀鳝", width: 78, height: 20, layers: 18, profile: "gar", bodyHeightFrac: 0.27, back: "#4a5832", mid: "#88965c", belly: "#d6dab2", finBase: "#6a7644", finTip: "#a8aa72", dorsal: "posterior", anal: "short", tail: "rounded", spots: { color: "#2b321c", density: 0.16, u0: 0.06, u1: 0.68, z0: 0.38, z1: 0.90, seed: 64 } },
  { id: "qingdaofu", name: "清道夫", width: 70, height: 24, layers: 26, bodyCz: 9.0, profile: "pleco", bodyHeightFrac: 0.25, back: "#2c2822", mid: "#4c453a", belly: "#7c7364", finBase: "#363129", finTip: "#6a6050", dorsal: "sail", tail: "shallowFork", underslungMouth: true, flatPectoral: true, spots: { color: "#7d7260", density: 0.18, u0: 0.10, u1: 0.78, z0: 0.18, z1: 0.65, seed: 65 } },
  { id: "luohanyu", name: "罗汉鱼", width: 62, height: 22, layers: 28, bodyCz: 12.2, profile: "flowerhorn", bodyHeightFrac: 0.31, back: "#c8443c", mid: "#e06858", belly: "#f09e86", finBase: "#3c7e98", finTip: "#6cb8cc", tailBase: "#3c7e98", tailTip: "#6cb8cc", dorsal: "long", anal: "long", tail: "rounded", rowSpots: { color: "#101418", count: 5, radius: 2.1 }, spots: { color: "#6ad2dc", density: 0.14, u0: 0.14, u1: 0.76, z0: 0.30, z1: 0.86, seed: 66 } },

  // 067–078 鳗鲡银鱼香鱼 / 溪流底栖 / 荷包红鲤 / 脆肉鲩
  { id: "ribenmanli", name: "日本鳗鲡", width: 84, height: 18, layers: 16, profile: "eel", bodyHeightFrac: 0.26, back: "#34443c", mid: "#62766c", belly: "#d2dcd6", finBase: "#42544a", finTip: "#788c82", dorsal: "long", anal: "long", eelFin: true, tail: "pointed", hasPectoral: true, noPelvic: true, scales: false },
  { id: "taihuyinyu", name: "太湖银鱼", width: 64, height: 14, layers: 15, profile: "fusiform", snoutSharp: true, bodyHeightFrac: 0.22, back: "#d2e2e8", mid: "#e8f2f6", belly: "#f7fbfd", finBase: "#c4d8e0", finTip: "#e4f0f4", dorsal: "posterior", tail: "forked", scales: false, lateralLine: false },
  { id: "xiangyu", name: "香鱼", width: 66, height: 18, layers: 20, profile: "fusiform", bodyHeightFrac: 0.29, back: "#4a6c52", mid: "#8cae92", belly: "#e0ece2", finBase: "#64866c", finTip: "#9ec0a4", dorsal: "short", adipose: true, tail: "forked", earSpot: { color: "#e8ca48", zOff: 0.8 } },
  { id: "changzuiyuan", name: "长吻鮈", width: 68, height: 16, layers: 16, profile: "fusiform", snoutSharp: true, bodyHeightFrac: 0.25, back: "#6a5e44", mid: "#a69878", belly: "#dcd4be", finBase: "#827458", finTip: "#b0a284", dorsal: "short", tail: "forked", underslungMouth: true, rowSpots: { color: "#362e1e", count: 7, radius: 1.3 }, barbels: { pairs: 1, len: 4, color: "#7c6e52" } },
  { id: "zhuyu", name: "拟鲿", width: 66, height: 22, layers: 20, profile: "catfish", bodyHeightFrac: 0.30, back: "#6a562a", mid: "#a88e4c", belly: "#ded2a4", finBase: "#7c6636", finTip: "#b69e5e", dorsal: "highFront", adipose: true, tail: "forked", scales: false, saddles: { color: "#3d3016", count: 3, halfWidth: 3, zMinFrac: -0.25 }, barbels: { pairs: 3, len: 7, color: "#8c743c" } },
  { id: "wuchangli", name: "荷包红鲤", width: 58, height: 22, layers: 26, profile: "goldfish", bodyHeightFrac: 0.40, back: "#b82c22", mid: "#de4838", belly: "#f28e7c", finBase: "#c4382c", finTip: "#ea7262", dorsal: "carp", tail: "forked", barbels: { pairs: 2, len: 4, color: "#c84c3c" } },
  { id: "xiehegu", name: "逆鱼", width: 64, height: 20, layers: 23, profile: "fusiform", bodyHeightFrac: 0.33, back: "#526670", mid: "#9cb0ba", belly: "#e0eaee", finBase: "#6a7e88", finTip: "#a2b6c0", dorsal: "short", tail: "deepFork", underslungMouth: true },
  { id: "shiyouyu", name: "石爬鮡", width: 62, height: 24, layers: 18, profile: "goby", bodyHeightFrac: 0.28, back: "#5e4c2e", mid: "#947c52", belly: "#ccc09e", finBase: "#725e3c", finTip: "#a48e66", dorsal: "short", adipose: true, tail: "shallowFork", flatPectoral: true, scales: false, saddles: { color: "#342816", count: 4, halfWidth: 3, zMinFrac: -0.2 }, barbels: { pairs: 2, len: 5, color: "#766240" } },
  { id: "cuiyu", name: "脆肉鲩", width: 68, height: 20, layers: 21, profile: "fusiform", bodyHeightFrac: 0.32, back: "#546034", mid: "#8d965a", belly: "#d2d4b0", finBase: "#6c7646", finTip: "#9ea672", dorsal: "short", tail: "forked", scaleHex: "#a29e5e", scaleDensity: 0.30 },
  { id: "qingshiyu", name: "青石爬", width: 66, height: 18, layers: 16, profile: "goby", bodyHeightFrac: 0.25, back: "#465856", mid: "#809490", belly: "#c8d4d2", finBase: "#586c68", finTip: "#8ca09c", dorsal: "short", tail: "forked", underslungMouth: true, flatPectoral: true, spots: { color: "#2d3a38", density: 0.16, u0: 0.12, u1: 0.78, z0: 0.35, z1: 0.88, seed: 76 } },
  { id: "baibang", name: "大眼鲌", width: 68, height: 18, layers: 20, profile: "fusiform", bodyHeightFrac: 0.30, back: "#5a707e", mid: "#aec2ce", belly: "#eaf2f6", finBase: "#728896", finTip: "#b0c4d0", dorsal: "short", anal: "long", tail: "deepFork", upturnedJaw: 1.0 },
  { id: "hongweishao", name: "红尾副鳅", width: 68, height: 16, layers: 16, profile: "eel", bodyHeightFrac: 0.26, back: "#5a4430", mid: "#947658", belly: "#d4c2a6", finBase: "#b85648", finTip: "#e08476", tailBase: "#c45042", tailTip: "#e88476", dorsal: "short", tail: "rounded", scales: false, bars: { count: 9, halfWidth: 1.1, color: "#342416", z0: 0.32, z1: 0.90 }, barbels: { pairs: 2, len: 4, color: "#80664c" } },

  // 079–093 特色鲤鲫 / 溪流鲃 / 鲿 / 洄游鲑鱼
  { id: "huanghecarp", name: "黄河鲤", width: 66, height: 22, layers: 24, profile: "fusiform", bodyHeightFrac: 0.33, back: "#8c621c", mid: "#d8a436", belly: "#f4e094", finBase: "#b87624", finTip: "#e2a442", redLowerTail: "#d63c24", dorsal: "carp", tail: "forked", scaleHex: "#eab844", scaleDensity: 0.34, barbels: { pairs: 2, len: 6, color: "#b68028" } },
  { id: "xingguoli", name: "兴国红鲤", width: 64, height: 22, layers: 24, profile: "fusiform", bodyHeightFrac: 0.34, back: "#be3c22", mid: "#e46438", belly: "#f6b288", finBase: "#cc4c2c", finTip: "#ee8658", dorsal: "carp", tail: "forked", barbels: { pairs: 2, len: 5, color: "#cc5232" } },
  { id: "shuangxun", name: "中华鳑鲏", width: 54, height: 16, layers: 24, profile: "deep", humpPos: 0.54, humpBoost: 0.08, bodyHeightFrac: 0.40, back: "#4a6c7c", mid: "#9cbac6", belly: "#e4d8dc", finBase: "#5e8090", finTip: "#c8788c", dorsal: "short", tail: "forked", lateralStripe: { color: "#289c94", halfZ: 1, u0: 0.08, u1: 0.54 }, earSpot: { color: "#223442", zOff: 1.0 } },
  { id: "gaobeiji", name: "高背鲫", width: 60, height: 18, layers: 28, profile: "deep", humpPos: 0.56, humpBoost: 0.16, bodyHeightFrac: 0.40, back: "#5e684e", mid: "#a6ae8e", belly: "#e4e4cc", finBase: "#727c60", finTip: "#aab294", dorsal: "carp", tail: "shallowFork" },
  { id: "pengzeji", name: "彭泽鲫", width: 62, height: 20, layers: 23, profile: "deep", humpPos: 0.56, bodyHeightFrac: 0.34, back: "#3d484c", mid: "#889498", belly: "#d8dfe2", finBase: "#505c60", finTip: "#8e9a9e", dorsal: "carp", tail: "shallowFork" },
  { id: "baiji", name: "白鲫", width: 60, height: 18, layers: 26, profile: "deep", humpPos: 0.56, bodyHeightFrac: 0.38, back: "#6a7e86", mid: "#bcccd2", belly: "#f0f4f6", finBase: "#82969e", finTip: "#c0d0d6", dorsal: "carp", tail: "deepFork" },
  { id: "heiboluo", name: "黑菠萝鱼", width: 60, height: 22, layers: 26, profile: "deep", humpPos: 0.54, bodyHeightFrac: 0.39, back: "#5c6432", mid: "#a4aa5e", belly: "#dad89e", finBase: "#6c743e", finTip: "#b0b66c", dorsal: "spiny", tail: "rounded", bars: { count: 7, halfWidth: 1.1, color: "#282e18", z0: 0.24, z1: 0.88 } },
  { id: "jiguanyu", name: "鸡冠鱼", width: 60, height: 18, layers: 26, profile: "deep", humpPos: 0.55, bodyHeightFrac: 0.38, back: "#4c6662", mid: "#94aea8", belly: "#dce6e4", finBase: "#5e7874", finTip: "#9ab4ae", dorsal: "highFront", tail: "forked" },
  { id: "xueliyu", name: "雪鲮", width: 66, height: 20, layers: 20, profile: "fusiform", bodyHeightFrac: 0.31, back: "#64807c", mid: "#b4ccc8", belly: "#eaf2f0", finBase: "#7a9692", finTip: "#b8d0cc", dorsal: "highFront", tail: "forked", underslungMouth: true },
  { id: "hongchiyu", name: "红翅鱼", width: 60, height: 18, layers: 19, profile: "fusiform", bodyHeightFrac: 0.31, back: "#586870", mid: "#a2b2ba", belly: "#e4eaee", finBase: "#d04c2c", finTip: "#ee7c52", analBase: "#d04c2c", analTip: "#ee7c52", tailBase: "#cc482a", tailTip: "#ec784e", dorsal: "short", tail: "forked" },
  { id: "baishuili", name: "白水鱼", width: 68, height: 18, layers: 20, profile: "fusiform", snoutSharp: true, bodyHeightFrac: 0.29, back: "#5e7480", mid: "#b4c6d0", belly: "#eef4f8", finBase: "#788e9a", finTip: "#b6c8d2", dorsal: "short", anal: "long", tail: "deepFork", upturnedJaw: 1.1 },
  { id: "heisang", name: "瓦氏黄颡鱼", width: 68, height: 22, layers: 20, profile: "catfish", bodyHeightFrac: 0.31, back: "#765c1c", mid: "#c49c36", belly: "#eed888", finBase: "#8c6e24", finTip: "#d0aa46", dorsal: "highFront", adipose: true, tail: "deepFork", scales: false, saddles: { color: "#362b12", count: 3, halfWidth: 4, zMinFrac: -0.3 }, barbels: { pairs: 3, len: 8, color: "#8c6e24" } },
  { id: "cusun", name: "粗唇鮠", width: 66, height: 22, layers: 20, profile: "catfish", bodyHeightFrac: 0.30, back: "#5c5044", mid: "#928474", belly: "#cfc6b8", finBase: "#6e6052", finTip: "#9e9080", dorsal: "highFront", adipose: true, tail: "forked", scales: false, spots: { color: "#3c3228", density: 0.16, u0: 0.12, u1: 0.74, z0: 0.30, z1: 0.86, seed: 91 }, barbels: { pairs: 3, len: 6, color: "#766858" } },
  { id: "damaha", name: "大马哈鱼", width: 72, height: 20, layers: 20, profile: "fusiform", bodyHeightFrac: 0.30, back: "#3c5464", mid: "#889ea8", belly: "#dce4e8", finBase: "#546c7a", finTip: "#8ea4b0", dorsal: "short", adipose: true, tail: "shallowFork", bars: { count: 7, halfWidth: 1.2, color: "#a84458", z0: 0.28, z1: 0.82 } },
  { id: "yingui", name: "银鲑", width: 70, height: 20, layers: 20, profile: "fusiform", bodyHeightFrac: 0.30, back: "#2c586c", mid: "#88aebc", belly: "#e4eef2", finBase: "#467082", finTip: "#8cb0be", dorsal: "short", adipose: true, tail: "shallowFork", spots: { color: "#1c2c34", density: 0.16, u0: 0.08, u1: 0.74, z0: 0.54, z1: 0.92, seed: 93 } },
];

const stackOverrides = {};

for (const spec of FISH_SPECS) {
  stackOverrides[spec.id] = buildFish(spec);
}

// 094–113 淡水非鱼（20 种全量专职建模）
stackOverrides.qingxia = buildShrimp({
  id: "qingxia", name: "青虾",
  back: "#5e7468", mid: "#8ea498", belly: "#cad8d0",
  clawColor: "#6c8276", clawTip: "#9ab0a4", slenderPincers: true, rostrumLen: 10,
});
stackOverrides.luoshizhaoxia = buildShrimp({
  id: "luoshizhaoxia", name: "罗氏沼虾",
  back: "#3a6484", mid: "#6e98b4", belly: "#c8d8de",
  clawColor: "#245694", clawTip: "#3e78c2", bigHead: true, longBlueArms: true, rostrumLen: 11,
});
stackOverrides.heikexia = buildShrimp({
  id: "heikexia", name: "中华米虾",
  back: "#4c5c42", mid: "#7c8c6e", belly: "#bec8b2",
  legColor: "#6e7e60", rostrumLen: 7,
});
stackOverrides.aoxiadanshui = buildShrimp({
  id: "aoxiadanshui", name: "澳洲淡水龙虾",
  back: "#2c527a", mid: "#4c7ca8", belly: "#9ebcd4",
  clawColor: "#264e82", clawTip: "#4474b0", legColor: "#3e6a94", crayfish: true, rostrumLen: 8,
});
stackOverrides.taihubai = buildShrimp({
  id: "taihubai", name: "太湖白虾",
  back: "#c8d8e0", mid: "#e4eef2", belly: "#f6fafc",
  legColor: "#d0dfe6", antColor: "#bfd0d8", upturnedRostrum: true, rostrumLen: 11,
});

stackOverrides.huaxixie = buildCrab({ id: "huaxixie", name: "华溪蟹" });

stackOverrides.tianluo = buildSnail({
  id: "tianluo", name: "中华圆田螺", style: "globose",
  shellDark: "#4c5e34", shellMid: "#788a50", shellLight: "#b4bc84", footColor: "#7e785a",
});
stackOverrides.shiluo = buildSnail({
  id: "shiluo", name: "铜锈环棱螺", style: "turret",
  shellDark: "#4a4e32", shellMid: "#74784e", shellLight: "#a6a678", footColor: "#726e54",
});
stackOverrides.fushouluo = buildSnail({
  id: "fushouluo", name: "福寿螺", style: "apple",
  shellDark: "#9c6c2c", shellMid: "#cfa052", shellLight: "#ecd092", footColor: "#b89c68",
});

stackOverrides.hebang = buildBivalve({
  id: "hebang", name: "三角帆蚌", style: "sail",
  dark: "#2d302c", mid: "#4c504a", light: "#7a8078", rim: "#cfd8d4",
});
stackOverrides.beijiaobang = buildBivalve({
  id: "beijiaobang", name: "背角无齿蚌", style: "oval",
  dark: "#4c4a32", mid: "#7a7652", light: "#aba47a", rim: "#d8d4be",
});
stackOverrides.hexian = buildBivalve({
  id: "hexian", name: "河蚬", style: "clam",
  dark: "#7c5a24", mid: "#b48a42", light: "#dcc078", rim: "#ece0b4",
});

stackOverrides.zhonghuabie = buildTurtle({
  id: "zhonghuabie", name: "中华鳖", style: "softshell",
  shellDark: "#3e4e3a", shellMid: "#5c6e54", shellLight: "#849678",
  rimColor: "#a8b294", skinColor: "#54644c",
});
stackOverrides.caogui = buildTurtle({
  id: "caogui", name: "中华草龟", style: "hard",
  shellDark: "#4e3824", shellMid: "#74563a", shellLight: "#a6845e",
  rimColor: "#8e724e", seamColor: "#362416", skinColor: "#525842", stripeColor: "#dcd286",
});
stackOverrides.baxigui = buildTurtle({
  id: "baxigui", name: "巴西红耳龟", style: "redear",
  shellDark: "#2c6438", shellMid: "#488e52", shellLight: "#8ec472",
  rimColor: "#9ec468", seamColor: "#c8d664", skinColor: "#467a44", stripeColor: "#d6dc6c",
});

stackOverrides.niuwa = buildFrog({
  id: "niuwa", name: "牛蛙", style: "bullfrog",
  back: "#465830", mid: "#6e824c", belly: "#c8cc9c", spotColor: "#2e3a1e",
});
stackOverrides.qingwa = buildFrog({
  id: "qingwa", name: "黑斑侧褶蛙", style: "green",
  back: "#2e8438", mid: "#52ae52", belly: "#d2e4b8", spotColor: "#1a281c",
});
stackOverrides.chanchu = buildFrog({
  id: "chanchu", name: "中华大蟾蜍", style: "toad",
  back: "#5e4c3a", mid: "#88725a", belly: "#c6b89e", spotColor: "#3e3024",
});

stackOverrides.shuizhi = buildLeech({ id: "shuizhi", name: "水蛭" });
stackOverrides.rongyuan = buildNewt({ id: "rongyuan", name: "东方蝾螈" });

module.exports = {
  metaOverrides,
  stackOverrides,
  locomotionOverrides,
};
