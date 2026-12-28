// 鱼册 · 多运动模态真实水生生物游动引擎（零 DOM / 零 Canvas 依赖，面向 ESP32 赛博鱼缸移植）
// 支持浏览器全局 window.YuceSwimEngine 与 Node CommonJS module.exports
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.YuceSwimEngine = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const STATES = Object.freeze({
    CRUISE: "CRUISE", // 巡游 / 慢爬 / 脉冲推进
    BURST: "BURST",   // 冲刺 / 虾倒退弹射 / 扇贝喷跳
    GLIDE: "GLIDE",   // 滑行
    HOVER: "HOVER",   // 悬停 / 伏底静息 / 固着摇曳
    TURN: "TURN",     // 平滑转向
  });

  const STATE_LABELS = Object.freeze({
    CRUISE: "巡游",
    BURST: "冲刺",
    GLIDE: "滑行",
    HOVER: "悬停",
    TURN: "转向",
  });

  const LAYER_LABELS = Object.freeze({
    top: "上层",
    mid: "中层",
    bottom: "底层",
  });

  // 基于真实生物学事实的 19 种水生运动模态
  const LOCOMOTION = Object.freeze({
    SESSILE_SWAY: "SESSILE_SWAY",           // 固着随流摇曳（海葵/管虫/海鞘/鹅颈藤壶）
    GARDEN_EEL: "GARDEN_EEL",               // 半埋沙摇摆（花园鳗）
    BIVALVE_REST: "BIVALVE_REST",           // 伏沙静息/扇贝偶发喷跳（蚌/蛤/蚬/蛏/蚝/扇贝/海饼干）
    BENTHIC_CRAWL: "BENTHIC_CRAWL",         // 贴底慢爬（螺/鲍/海胆/海星/海参/叶羊/沙蚕）
    CRAB_SIDEWAYS: "CRAB_SIDEWAYS",         // 贴底横行（所有螃蟹）
    SHRIMP_CRAWL_DART: "SHRIMP_CRAWL_DART", // 底爬+倒退弹射（虾/龙虾/虾蛄/具足虫）
    CEPHALOPOD_JET: "CEPHALOPOD_JET",       // 喷水推进/章鱼底爬（乌贼/鱿鱼/章鱼/鹦鹉螺）
    JELLYFISH_PULSE: "JELLYFISH_PULSE",     // 伞盖脉动漂浮（水母/海蜇/海天使）
    CETACEAN_FLUKE: "CETACEAN_FLUKE",       // 水平尾叶上下打尾（鲸/海豚/江豚/海牛/儒艮）
    OTTER_SURFACE: "OTTER_SURFACE",         // 水面仰浮（海獭）
    PINNIPED_SWIM: "PINNIPED_SWIM",         // 海兽划水潜游（海豹/海狮/海象/海狗）
    RIGID_PADDLE: "RIGID_PADDLE",           // 刚壳/四肢划水（海龟/淡水龟鳖/蛙蟾）
    FLATFISH_UNDULATE: "FLATFISH_UNDULATE", // 伏底静卧+贴底起伏滑行（比目鱼/鲽/鲆/鳎/多宝鱼）
    RAY_FLAP: "RAY_FLAP",                   // 双翼上下扇动滑翔（孔鳐/赤魟/豹纹鳐等）
    SEAHORSE_UPRIGHT: "SEAHORSE_UPRIGHT",   // 直立背鳍微振慢漂（海马/海龙）
    EEL_ANGUILIFORM: "EEL_ANGUILIFORM",     // 全身蛇形蜿蜒（鳗/鳝/带鱼/皇带鱼/海蛇/泥鳅/蝾螈）
    RIGID_FIN_FISH: "RIGID_FIN_FISH",       // 刚体划鳍鱼（翻车鱼/箱鲀/河豚/刺豚/狮子鱼/炮弹鱼/鮟鱇）
    FISH_FAST_CRUISE: "FISH_FAST_CRUISE",   // 高速巡游鱼（金枪鱼/旗鱼/剑鱼/鲨鱼/鲯鳅/鲭鲅）
    FISH_CARANGIFORM: "FISH_CARANGIFORM",   // 常规行波摆尾鱼（鲫/鲤/鲈/小丑鱼/神仙鱼/吊鱼等）
  });

  const LOCOMOTION_LABELS = Object.freeze({
    SESSILE_SWAY: "固着随流摇曳",
    GARDEN_EEL: "半埋沙摇摆",
    BIVALVE_REST: "伏沙静息",
    BENTHIC_CRAWL: "贴底慢爬",
    CRAB_SIDEWAYS: "贴底横行",
    SHRIMP_CRAWL_DART: "底爬 · 倒退弹射",
    CEPHALOPOD_JET: "喷水推进",
    JELLYFISH_PULSE: "伞盖脉动漂浮",
    CETACEAN_FLUKE: "水平尾叶上下打尾",
    OTTER_SURFACE: "水面仰浮",
    PINNIPED_SWIM: "海兽划水潜游",
    RIGID_PADDLE: "刚壳四肢划水",
    FLATFISH_UNDULATE: "伏底静卧 · 贴底滑行",
    RAY_FLAP: "双翼上下扇动",
    SEAHORSE_UPRIGHT: "直立背鳍微振",
    EEL_ANGUILIFORM: "全身蛇形蜿蜒",
    RIGID_FIN_FISH: "刚体划鳍慢游",
    FISH_FAST_CRUISE: "高速尾柄推进",
    FISH_CARANGIFORM: "行波摆尾游动",
  });

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  // 与渲染层共享的沙床表面高度函数（确保所有固着/底栖物种精准贴沙，绝不飘空）
  function sandSurfaceY(x, tankHeight) {
    return tankHeight * 0.895 + Math.sin(x * 0.0045) * 14 + Math.cos(x * 0.011 + 1.2) * 7;
  }

  // ---------- 轻量确定性 PRNG（Mulberry32） ----------
  function createRng(seed) {
    let s = (seed >>> 0) || 0x12345678;
    return function next() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- 轻量经典 2D 梯度 Perlin Noise ----------
  function createPerlin(seed) {
    const rng = createRng(seed || 1337);
    const p = new Uint8Array(512);
    const base = new Uint8Array(256);
    for (let i = 0; i < 256; i++) base[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = base[i]; base[i] = base[j]; base[j] = tmp;
    }
    for (let i = 0; i < 512; i++) p[i] = base[i & 255];

    function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
    function grad(hash, x, y) {
      const h = hash & 7;
      const u = h < 4 ? x : y;
      const v = h < 4 ? y : x;
      return ((h & 1) ? -u : u) + ((h & 2) ? -2.0 * v : 2.0 * v) * 0.5;
    }

    return function noise2D(x, y) {
      const X = Math.floor(x) & 255;
      const Y = Math.floor(y) & 255;
      const xf = x - Math.floor(x);
      const yf = y - Math.floor(y);
      const u = fade(xf);
      const v = fade(yf);
      const aa = p[p[X] + Y];
      const ab = p[p[X] + Y + 1];
      const ba = p[p[X + 1] + Y];
      const bb = p[p[X + 1] + Y + 1];
      const x1 = lerp(grad(aa, xf, yf), grad(ba, xf - 1, yf), u);
      const x2 = lerp(grad(ab, xf, yf - 1), grad(bb, xf - 1, yf - 1), u);
      return clamp(lerp(x1, x2, v), -1, 1);
    };
  }

  // ---------- 真实体长分段对数缩放 ----------
  function computeSizeScale(avgLenCm) {
    const cm = Math.max(1.5, avgLenCm || 25);
    let scale;
    // 建议改：拉开微型与巨型跨度，保持分段连续单调，小个体仍可读（≳~30px）
    if (cm <= 6) {
      scale = 0.38 + (Math.log(cm / 1.5) / Math.log(6 / 1.5)) * 0.14;
    } else if (cm <= 18) {
      scale = 0.52 + (Math.log(cm / 6) / Math.log(18 / 6)) * 0.26;
    } else if (cm <= 55) {
      scale = 0.78 + (Math.log(cm / 18) / Math.log(55 / 18)) * 0.40;
    } else if (cm <= 220) {
      scale = 1.18 + (Math.log(cm / 55) / Math.log(220 / 55)) * 0.62;
    } else if (cm <= 700) {
      scale = 1.80 + (Math.log(cm / 220) / Math.log(700 / 220)) * 0.72;
    } else {
      scale = 2.52 + clamp(Math.log(cm / 700) / Math.log(3000 / 700), 0, 1) * 0.98;
    }
    return +scale.toFixed(3);
  }

  // ---------- 外部运动模态精细覆盖（locomotion-overrides.js） ----------
  const _g = typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : null);
  let LOCOMOTION_OVERRIDES = (_g && _g.YUCE_LOCOMOTION_OVERRIDES) || {};
  if (typeof require === "function" && typeof module !== "undefined") {
    try {
      const loaded = require("./locomotion-overrides.js");
      if (loaded && typeof loaded === "object") LOCOMOTION_OVERRIDES = loaded;
    } catch (_) {}
  }
  const VALID_LOCOMOTIONS = new Set(Object.values(LOCOMOTION));

    // ---------- 精确运动模态分类器（500/500 生物学事实覆盖） ----------
  const SESSILE_IDS = new Set(["lvhaikui", "haiqiao", "juxingguanchong", "gouzhualuo"]);
  const SCALLOP_IDS = new Set(["xiayishanbei", "zhikongshanbei", "haiwanshanbei", "riyuebei"]);
  const OCTOPUS_IDS = new Set(["zhenshao", "duanshao", "changshao", "lanhuanzhangyu"]);
  const SOFT_CRAWLER_IDS = new Set(["fangcishen", "meihuashen", "yeyang", "shacan", "haichang"]);

  function classifyLocomotion(sp) {
    const id = sp.id || "";
    const name = sp.name || "";
    const group = sp.group || "鱼类";

    // 1. 固着生物
    if (SESSILE_IDS.has(id) || /海葵|管虫|海鞘|藤壶/.test(name)) {
      return LOCOMOTION.SESSILE_SWAY;
    }
    // 2. 花园鳗
    if (id === "huayuanman" || /花园鳗/.test(name)) {
      return LOCOMOTION.GARDEN_EEL;
    }
    // 3. 海獭
    if (id === "haita" || /海獭/.test(name)) {
      return LOCOMOTION.OTTER_SURFACE;
    }
    // 4. 水母 / 海蜇 / 海天使
    if (/水母|海蜇|海天使/.test(name)) {
      return LOCOMOTION.JELLYFISH_PULSE;
    }
    // 5. 鲸 / 海豚 / 江豚 / 海牛 / 儒艮
    if (/鲸|海豚|江豚|海牛|儒艮/.test(name)) {
      return LOCOMOTION.CETACEAN_FLUKE;
    }
    // 6. 鳍足类海兽（海豹/海狮/海象/海狗）
    if (/海豹|海狮|海象|海狗/.test(name)) {
      return LOCOMOTION.PINNIPED_SWIM;
    }
    // 7. 贝螺优先判定（避免「虾夷扇贝」误落入虾类）
    if (id === "haibinggan" || /海饼干|沙钱/.test(name)) {
      return LOCOMOTION.BIVALVE_REST;
    }
    if (group === "贝螺") {
      // 螺与鲍鱼贴底慢爬；双壳贝/蛤/蚌/蚬/蛏/蚝/扇贝/贻贝伏沙静息
      if (/螺|鲍/.test(name)) return LOCOMOTION.BENTHIC_CRAWL;
      return LOCOMOTION.BIVALVE_REST;
    }
    // 8. 螃蟹（横行）
    if (/蟹/.test(name)) {
      return LOCOMOTION.CRAB_SIDEWAYS;
    }
    // 9. 虾 / 龙虾 / 虾蛄 / 大王具足虫（排除虾虎鱼）
    if (group === "虾蟹" || (!/虾虎/.test(name) && /虾|龙虾|螯虾|具足虫/.test(name))) {
      return LOCOMOTION.SHRIMP_CRAWL_DART;
    }
    // 10. 头足类（乌贼/鱿鱼/章鱼/鹦鹉螺）
    if (group === "头足" || /乌贼|鱿|章鱼|蛸|鹦鹉螺/.test(name)) {
      return LOCOMOTION.CEPHALOPOD_JET;
    }
    if (/海胆|海星|海盘车|海燕|海参|叶羊|沙蚕|刺螠/.test(name)) {
      return LOCOMOTION.BENTHIC_CRAWL;
    }
    // 11. 龟鳖两栖与海龟（限定分组，避免「白甲鱼」「玳瑁石斑」等鱼类误判）
    if ((group === "龟鳖两栖" || group === "海兽海龟") && /海龟|玳瑁|棱皮龟|草龟|红耳龟|中华鳖|牛蛙|侧褶蛙|蟾蜍/.test(name)) {
      return LOCOMOTION.RIGID_PADDLE;
    }
    // 12. 海马（直立微振；草海龙/叶海龙水平漂游走 RIGID_FIN_FISH）
    if (/海马/.test(name)) {
      return LOCOMOTION.SEAHORSE_UPRIGHT;
    }
    if (/海龙/.test(name)) {
      return LOCOMOTION.RIGID_FIN_FISH;
    }
    // 13. 鳐 / 魟 / 蝠鲼（双翼扇动）
    if (/鳐|魟|蝠鲼|魔鬼鱼/.test(name)) {
      return LOCOMOTION.RAY_FLAP;
    }
    // 14. 比目鱼 / 鲽 / 鲆 / 鳎 / 多宝鱼（伏底静卧+贴底起伏）
    if (/比目|鲽|鲆|鳎|多宝鱼/.test(name)) {
      return LOCOMOTION.FLATFISH_UNDULATE;
    }
    // 15. 全身蛇形蜿蜒（鳗/鳝/泥鳅/副鳅/带鱼/皇带鱼/海蛇/海鬣蜥/蝾螈/水蛭/宽咽鱼）
    if (/鳗|鳝|泥鳅|副鳅|带鱼|海蛇|海鬣蜥|蝾螈|水蛭|宽咽鱼/.test(name) && !/雀鳝/.test(name)) {
      return LOCOMOTION.EEL_ANGUILIFORM;
    }
    // 16. 刚体划鳍鱼（翻车鱼/箱鲀/河豚/刺豚/马面鲀/炮弹鱼/狮子鱼/鮟鱇/足球鱼/水滴鱼）
    if (/翻车鱼|箱鲀|河豚|刺豚|马面鲀|鳞鲀|炮弹|狮子鱼|鮟鱇|足球鱼|水滴鱼/.test(name)) {
      return LOCOMOTION.RIGID_FIN_FISH;
    }
    // 17. 高速巡游鱼（排除深海慢游鲨如哥布林鲨/巨口鲨）
    if (/金枪|旗鱼|剑鱼|马林|鲣鱼|鲯鳅|鲭|鲅|颚针鱼/.test(name) || (/鲨/.test(name) && group !== "深海奇观")) {
      return LOCOMOTION.FISH_FAST_CRUISE;
    }
    // 18. 其余常规行波鱼
    return LOCOMOTION.FISH_CARANGIFORM;
  }

  const TOP_FISH_RE = /飞鱼|鱵|针鱼|白条|餐条|马口|翘嘴|鳡|雀鳝|银龙|红龙|秋刀|沙丁|鳀|凤尾|银鱼/;
  const BOTTOM_FISH_RE = /石斑|虾虎|弹涂|狗母|牛尾|黄颡|鲶|鲇|清道夫|沙塘鳢|塘鳢|石爬|爬岩|鮡|鮟鱇|水滴鱼|足球鱼|麒麟鱼|泥鳅|黄鳝|副鳅/;

  function deriveSpeciesProfile(species, stack) {
    const sp = species || {};
    const st = stack || {};
    const id = sp.id || st.id || "unknown";
    const name = sp.name || st.name || id;
    const group = sp.group || st.group || "鱼类";
    const lenArr = Array.isArray(sp.len) && sp.len.length >= 2 ? sp.len : [18, 32];
    const avgLenCm = (Number(lenArr[0]) + Number(lenArr[1])) * 0.5 || 25;
    const sizeScale = computeSizeScale(avgLenCm);
    const layerStep = typeof st.layerStep === "number" && st.layerStep > 0 ? st.layerStep : 1.0;

    const liveOverrides = (_g && _g.YUCE_LOCOMOTION_OVERRIDES) || LOCOMOTION_OVERRIDES || {};
    const ov = liveOverrides[id] || null;
    let locomotion = classifyLocomotion(sp);
    if (ov && ov.locomotion) {
      if (LOCOMOTION[ov.locomotion]) locomotion = LOCOMOTION[ov.locomotion];
      else if (VALID_LOCOMOTIONS.has(ov.locomotion)) locomotion = ov.locomotion;
    }
    const isScallop = SCALLOP_IDS.has(id);
    const isBenthicOctopus = OCTOPUS_IDS.has(id);
    const isSoftCrawler = SOFT_CRAWLER_IDS.has(id);

    let locomotionLabel = LOCOMOTION_LABELS[locomotion] || "行波摆尾游动";
    if (locomotion === LOCOMOTION.BIVALVE_REST && isScallop) locomotionLabel = "伏沙静息 · 偶发喷跳";
    if (locomotion === LOCOMOTION.CEPHALOPOD_JET && isBenthicOctopus) locomotionLabel = "贴底爬行 · 喷水滑游";

    // 按真实运动模态设定水层、速度、摆动与物理参数
    let waterLayer = "mid";
    let minYFrac = 0.28, maxYFrac = 0.72;
    let baseSpeed = 60;
    let burstMult = 2.1;
    let turnRate = 1.6;
    let waveAmp = 1.0;       // 左右水平行波幅度（非鱼类/刚体/鲸豚/水母必须为 0！）
    let waveFreq = 5.4;
    let waveK = 4.2;         // 行波空间波数（蛇形鱼更高）
    let waveHeadCut = 0.16;  // 头部刚性区间比例
    let verticalWaveAmp = 0; // 上下背腹波动幅度（鲸豚/海兽/比目鱼）
    let preferredPitch = null; // 可选物种俯仰偏置（如带鱼斜立伏击）
    let wingAmp = 0;         // 双翼上下扇动幅度（鳐魟）
    let pectoralFreq = 4.2;
    let schoolAffinity = 0.65;
    let isBottomLocked = false; // 严格锁定沙面

    switch (locomotion) {
      case LOCOMOTION.SESSILE_SWAY:
        waterLayer = "bottom"; minYFrac = 0.88; maxYFrac = 0.91;
        baseSpeed = 0; burstMult = 1; turnRate = 0;
        waveAmp = 0; waveFreq = 0; pectoralFreq = 0; schoolAffinity = 0;
        isBottomLocked = true;
        break;

      case LOCOMOTION.GARDEN_EEL:
        waterLayer = "bottom"; minYFrac = 0.88; maxYFrac = 0.91;
        baseSpeed = 0; burstMult = 1; turnRate = 0;
        waveAmp = 0; waveFreq = 0; pectoralFreq = 0; schoolAffinity = 0;
        isBottomLocked = true;
        break;

      case LOCOMOTION.BIVALVE_REST:
        waterLayer = "bottom"; minYFrac = 0.88; maxYFrac = 0.91;
        baseSpeed = 0; burstMult = 1; turnRate = 0.6;
        waveAmp = 0; waveFreq = 0; pectoralFreq = 0; schoolAffinity = 0;
        isBottomLocked = !isScallop;
        break;

      case LOCOMOTION.BENTHIC_CRAWL:
        waterLayer = "bottom"; minYFrac = 0.88; maxYFrac = 0.91;
        baseSpeed = isSoftCrawler ? 9 : 6.5;
        burstMult = 1.25; turnRate = 0.7;
        waveAmp = 0; waveFreq = 1.8; pectoralFreq = 0; schoolAffinity = 0.1;
        isBottomLocked = true;
        break;

      case LOCOMOTION.CRAB_SIDEWAYS:
        waterLayer = "bottom"; minYFrac = 0.88; maxYFrac = 0.91;
        baseSpeed = 22; burstMult = 1.45; turnRate = 0.9;
        waveAmp = 0; waveFreq = 0; pectoralFreq = 0; schoolAffinity = 0.1;
        isBottomLocked = true;
        break;

      case LOCOMOTION.SHRIMP_CRAWL_DART:
        waterLayer = "bottom"; minYFrac = 0.83; maxYFrac = 0.91;
        baseSpeed = 26; burstMult = 4.2; turnRate = 1.5;
        waveAmp = 0.06; waveFreq = 3.2; pectoralFreq = 5.5; schoolAffinity = 0.35;
        break;

      case LOCOMOTION.CEPHALOPOD_JET:
        waterLayer = isBenthicOctopus ? "bottom" : "mid";
        minYFrac = isBenthicOctopus ? 0.74 : 0.25;
        maxYFrac = isBenthicOctopus ? 0.895 : 0.74;
        baseSpeed = isBenthicOctopus ? 34 : 52;
        burstMult = 2.4; turnRate = 1.6;
        waveAmp = 0.05; waveFreq = 3.0; pectoralFreq = 4.8; schoolAffinity = 0.45;
        break;

      case LOCOMOTION.JELLYFISH_PULSE:
        waterLayer = "top"; minYFrac = 0.14; maxYFrac = 0.56;
        baseSpeed = 18; burstMult = 1.6; turnRate = 0.65;
        waveAmp = 0; waveFreq = 2.2; pectoralFreq = 0; schoolAffinity = 0.3;
        break;

      case LOCOMOTION.CETACEAN_FLUKE:
        waterLayer = "top"; minYFrac = 0.15; maxYFrac = 0.52;
        baseSpeed = 74; burstMult = 1.85; turnRate = 1.05;
        waveAmp = 0; verticalWaveAmp = 1.05; waveFreq = 3.2;
        pectoralFreq = 2.2; schoolAffinity = 0.65;
        break;

      case LOCOMOTION.OTTER_SURFACE:
        waterLayer = "top"; minYFrac = 0.095; maxYFrac = 0.165;
        baseSpeed = 22; burstMult = 1.6; turnRate = 1.1;
        waveAmp = 0; verticalWaveAmp = 0; waveFreq = 2.4;
        pectoralFreq = 3.6; schoolAffinity = 0.4;
        break;

      case LOCOMOTION.PINNIPED_SWIM:
        waterLayer = "top"; minYFrac = 0.16; maxYFrac = 0.58;
        baseSpeed = 68; burstMult = 1.95; turnRate = 1.35;
        waveAmp = 0; verticalWaveAmp = 0.68; waveFreq = 3.6;
        pectoralFreq = 3.8; schoolAffinity = 0.55;
        break;

      case LOCOMOTION.RIGID_PADDLE: {
        const isSeaTurtle = /海龟|玳瑁|棱皮龟/.test(name);
        waterLayer = isSeaTurtle ? "mid" : "bottom";
        minYFrac = isSeaTurtle ? 0.18 : 0.62;
        maxYFrac = isSeaTurtle ? 0.65 : 0.89;
        baseSpeed = isSeaTurtle ? 44 : 28;
        burstMult = 1.7; turnRate = 1.05;
        waveAmp = 0; verticalWaveAmp = 0; waveFreq = 2.6;
        pectoralFreq = isSeaTurtle ? 2.4 : 4.2; schoolAffinity = 0.3;
        break;
      }

      case LOCOMOTION.FLATFISH_UNDULATE:
        waterLayer = "bottom"; minYFrac = 0.78; maxYFrac = 0.895;
        baseSpeed = 34; burstMult = 1.8; turnRate = 1.3;
        waveAmp = 0; verticalWaveAmp = 0.65; waveFreq = 4.2;
        pectoralFreq = 0; schoolAffinity = 0.2;
        break;

      case LOCOMOTION.RAY_FLAP:
        waterLayer = /蝠鲼|魔鬼鱼/.test(name) ? "mid" : "bottom";
        minYFrac = /蝠鲼|魔鬼鱼/.test(name) ? 0.26 : 0.68;
        maxYFrac = /蝠鲼|魔鬼鱼/.test(name) ? 0.68 : 0.90;
        baseSpeed = 48; burstMult = 1.7; turnRate = 1.15;
        waveAmp = 0; verticalWaveAmp = 0.2; wingAmp = 1.0; waveFreq = 2.8;
        pectoralFreq = 0; schoolAffinity = 0.35;
        break;

      case LOCOMOTION.SEAHORSE_UPRIGHT:
        waterLayer = "mid"; minYFrac = 0.28; maxYFrac = 0.70;
        baseSpeed = 16; burstMult = 1.35; turnRate = 0.85;
        waveAmp = 0; verticalWaveAmp = 0; waveFreq = 2.0;
        pectoralFreq = 9.5; schoolAffinity = 0.3;
        break;

      case LOCOMOTION.EEL_ANGUILIFORM:
        waterLayer = /带鱼|海蛇/.test(name) ? "mid" : "bottom";
        minYFrac = waterLayer === "mid" ? 0.24 : 0.66;
        maxYFrac = waterLayer === "mid" ? 0.70 : 0.89;
        baseSpeed = 48; burstMult = 2.1; turnRate = 1.75;
        waveAmp = 1.45; waveFreq = 5.8; waveK = 7.6; waveHeadCut = 0.06;
        pectoralFreq = 2.5; schoolAffinity = 0.25;
        break;

      case LOCOMOTION.RIGID_FIN_FISH:
        waterLayer = /鮟鱇|水滴鱼|足球鱼/.test(name) ? "bottom" : "mid";
        minYFrac = waterLayer === "bottom" ? 0.65 : 0.24;
        maxYFrac = waterLayer === "bottom" ? 0.86 : 0.68;
        baseSpeed = 34; burstMult = 1.65; turnRate = 1.35;
        waveAmp = 0.14; waveFreq = 4.5; waveK = 3.6; waveHeadCut = 0.55;
        pectoralFreq = 6.2; schoolAffinity = 0.35;
        break;

      case LOCOMOTION.FISH_FAST_CRUISE:
        waterLayer = "mid"; minYFrac = 0.18; maxYFrac = 0.62;
        baseSpeed = 94; burstMult = 2.35; turnRate = 1.55;
        waveAmp = 0.92; waveFreq = 7.2; waveK = 3.8; waveHeadCut = 0.34;
        pectoralFreq = 3.2; schoolAffinity = 0.7;
        break;

      default: // FISH_CARANGIFORM
        if (TOP_FISH_RE.test(name)) {
          waterLayer = "top"; minYFrac = 0.14; maxYFrac = 0.40;
        } else if (BOTTOM_FISH_RE.test(name)) {
          waterLayer = "bottom"; minYFrac = 0.78; maxYFrac = 0.90;
        } else if (group === "珊瑚礁") {
          waterLayer = "mid"; minYFrac = 0.36; maxYFrac = 0.78;
        } else {
          waterLayer = "mid"; minYFrac = 0.28; maxYFrac = 0.72;
        }
        baseSpeed = group === "珊瑚礁" ? 54 : 62;
        burstMult = 2.15;
        turnRate = group === "珊瑚礁" ? 2.0 : 1.65;
        waveAmp = 1.0; waveFreq = 5.6; waveK = 4.2; waveHeadCut = 0.16;
        pectoralFreq = group === "珊瑚礁" ? 5.8 : 4.4;
        schoolAffinity = group === "珊瑚礁" ? 0.85 : 0.68;
        break;
    }

    // 应用来自 locomotion-overrides.js 的精细覆盖（水层、速度、摆动幅度等）
    if (ov) {
      if (ov.waterLayer === "top" || ov.waterLayer === "mid" || ov.waterLayer === "bottom") {
        waterLayer = ov.waterLayer;
        if (ov.minYFrac == null && ov.maxYFrac == null) {
          if (waterLayer === "top" && locomotion !== LOCOMOTION.OTTER_SURFACE) { minYFrac = 0.14; maxYFrac = 0.42; }
          else if (waterLayer === "mid") { minYFrac = 0.26; maxYFrac = 0.72; }
          else { minYFrac = 0.76; maxYFrac = 0.90; if (locomotion === LOCOMOTION.FISH_CARANGIFORM && ov.baseSpeed == null) baseSpeed = Math.min(baseSpeed, 28); }
        }
      }
      if (typeof ov.minYFrac === "number") minYFrac = ov.minYFrac;
      if (typeof ov.maxYFrac === "number") maxYFrac = ov.maxYFrac;
      if (typeof ov.baseSpeed === "number") baseSpeed = ov.baseSpeed;
      if (typeof ov.burstMult === "number") burstMult = ov.burstMult;
      if (typeof ov.turnRate === "number") turnRate = ov.turnRate;
      if (typeof ov.waveAmp === "number") waveAmp = ov.waveAmp;
      if (typeof ov.waveFreq === "number") waveFreq = ov.waveFreq;
      if (typeof ov.verticalWaveAmp === "number") verticalWaveAmp = ov.verticalWaveAmp;
      if (typeof ov.wingAmp === "number") wingAmp = ov.wingAmp;
      if (typeof ov.pectoralFreq === "number") pectoralFreq = ov.pectoralFreq;
      if (typeof ov.schoolAffinity === "number") schoolAffinity = ov.schoolAffinity;
      if (typeof ov.isBottomLocked === "boolean") isBottomLocked = ov.isBottomLocked;
      if (typeof ov.locomotionLabel === "string") locomotionLabel = ov.locomotionLabel;
      if (typeof ov.preferredPitch === "number") preferredPitch = ov.preferredPitch;
      else if (typeof ov.pitchBias === "number") preferredPitch = ov.pitchBias;
    }

        const sizeFactor = clamp(1.12 - (sizeScale - 0.8) * 0.22, 0.72, 1.18);
    if (waveFreq > 0) waveFreq = +(waveFreq * sizeFactor).toFixed(2);
    if (turnRate > 0) turnRate = +(turnRate * clamp(1.1 - (sizeScale - 0.9) * 0.25, 0.65, 1.2)).toFixed(2);

    const bodyLenPx = +(86 * sizeScale).toFixed(1);
    const bodyHeightPx = +(bodyLenPx * clamp(((st.layers || 22) * layerStep) / Math.max(24, st.width || 60), 0.24, 1.15)).toFixed(1);
    const avoidRadius = +(Math.max(bodyLenPx * 0.46, bodyHeightPx * 0.5, 26)).toFixed(1);

    return {
      speciesId: id,
      name,
      group,
      water: sp.water || st.category || "淡水",
      conservation: !!sp.conservation,
      lenCm: lenArr,
      avgLenCm: +avgLenCm.toFixed(1),
      sizeScale,
      waterLayer,
      minYFrac,
      maxYFrac,
      locomotion,
      locomotionLabel,
      isBottomLocked,
      isScallop,
      isBenthicOctopus,
      isSoftCrawler,
      baseSpeed: +baseSpeed.toFixed(1),
      burstMult: +burstMult.toFixed(2),
      turnRate,
      waveAmp: +waveAmp.toFixed(2),
      waveFreq,
      waveK,
      waveHeadCut,
      verticalWaveAmp: +verticalWaveAmp.toFixed(2),
      wingAmp: +wingAmp.toFixed(2),
      pectoralFreq: +pectoralFreq.toFixed(2),
      schoolAffinity: +schoolAffinity.toFixed(2),
      preferredPitch: preferredPitch == null ? null : +Number(preferredPitch).toFixed(3),
      canBend: waveAmp > 0.01,
      bodyLenPx,
      bodyHeightPx,
      avoidRadius,
    };
  }

  // ---------- 主引擎类 ----------
  function limbCycleU(phase) {
    const twoPi = Math.PI * 2;
    return (((phase % twoPi) + twoPi) % twoPi) / twoPi;
  }

  // 关节肢体运动学：所有带 st.limbs 的生物都必须走到这里（包括螃蟹/底栖提前 continue 的分支）
  function updateLimbs(f, effDt) {
    if (!f.limbMode) return;
    if (f.limbMode === "crab") {
      const moving = f.speed > 1.0 && f.state !== STATES.HOVER;
      const stepHz = moving ? 3.2 + f.speed * 0.12 : 0.75;
      f.limbPhase = (f.limbPhase + stepHz * effDt * Math.PI * 2) % (Math.PI * 400);
    } else if (f.limbMode === "frog") {
      const kickHz = f.state === STATES.BURST ? 2.1 : f.state === STATES.HOVER ? 0.85 : 1.45;
      f.limbPhase = (f.limbPhase + kickHz * effDt * Math.PI * 2) % (Math.PI * 400);
      const u = limbCycleU(f.limbPhase);
      let tuck = 0, ext = 0;
      if (u < 0.30) {
        tuck = Math.sin((u / 0.30) * Math.PI * 0.5);
        ext = 0;
      } else if (u < 0.56) {
        const t = (u - 0.30) / 0.26;
        tuck = 1 - t;
        ext = Math.sin(t * Math.PI);
      } else {
        tuck = 0;
        ext = 0.14 * (1 - (u - 0.56) / 0.44);
      }
      f.frogKickTuck = tuck;
      f.frogKickExtend = ext;
    } else if (f.limbMode === "octopus" || f.limbMode === "squid") {
      const armHz = f.state === STATES.BURST ? 2.6 : 1.7;
      f.limbPhase = (f.limbPhase + armHz * effDt * Math.PI * 2) % (Math.PI * 400);
      const u = limbCycleU(f.pulsePhase || 0);
      let targetJet = 0;
      if (u < 0.28) {
        targetJet = 0.95;
      } else if (u < 0.65) {
        const t = (u - 0.28) / 0.37;
        targetJet = 0.95 + (0.15 - 0.95) * t;
      } else {
        const t = (u - 0.65) / 0.35;
        targetJet = 0.15 * (1 - t);
      }
      const rate = u < 0.28 ? 14 : 5.5;
      f.limbJet = lerp(f.limbJet, targetJet, clamp(effDt * rate, 0, 1));
    } else if (f.limbMode === "shrimp") {
      const rowHz = f.state === STATES.BURST ? 4.5 : 2.5 + f.speed * 0.04;
      f.limbPhase = (f.limbPhase + rowHz * effDt * Math.PI * 2) % (Math.PI * 400);
      f.limbJet = lerp(f.limbJet, f.state === STATES.BURST ? 1.0 : 0.0, clamp(effDt * 8.0, 0, 1));
    } else if (f.limbMode === "turtle_fly") {
      // 海龟双前鳍同步鸟翼式扑水：巡游优雅慢拍、加速/上浮换气时加快
      const strokeHz = f.state === STATES.BURST ? 1.25 : f.state === STATES.GLIDE ? 0.45 : f.state === STATES.HOVER ? 0.55 : 0.82;
      f.limbPhase = (f.limbPhase + strokeHz * effDt * Math.PI * 2) % (Math.PI * 400);
      const targetAmp = f.state === STATES.GLIDE ? 0.52 : f.state === STATES.HOVER ? 0.68 : 1.0;
      f.limbAmp = lerp(f.limbAmp == null ? 1.0 : f.limbAmp, targetAmp, clamp(effDt * 4.0, 0, 1));
    } else if (f.limbMode === "turtle_paddle") {
      // 淡水龟/中华鳖四肢对角交替划水；HOVER 静伏收肢（~0.30，接近中华鳖均值），游动保持划水
      const resting = f.state === STATES.HOVER;
      const targetAmp = resting ? 0.30 : f.state === STATES.GLIDE ? 0.42 : 1.0;
      f.limbAmp = lerp(f.limbAmp == null ? 1.0 : f.limbAmp, targetAmp, clamp(effDt * 5.0, 0, 1));
      const paddleHz = resting ? 0.35 : f.state === STATES.BURST ? 2.4 : 1.5 + Math.min(0.65, f.speed * 0.018);
      f.limbPhase = (f.limbPhase + paddleHz * effDt * Math.PI * 2) % (Math.PI * 400);
    }
  }

  class SwimEngine {
    constructor(opts) {
      const cfg = opts || {};
      this.width = cfg.width || 1280;
      this.height = cfg.height || 720;
      this.depth = cfg.depth || 360;
      this.speedScale = cfg.speedScale != null ? cfg.speedScale : 1.0;
      this.seed = cfg.seed != null ? cfg.seed : 20261227;
      this.rng = createRng(this.seed);
      this.noise = createPerlin(this.seed ^ 0x5a5a5a5a);
      this.time = 0;
      this.nextId = 1;
      this.fish = [];
      this.stats = {
        overlapPairs: 0,
        stateCounts: { CRUISE: 0, BURST: 0, GLIDE: 0, HOVER: 0, TURN: 0 },
      };
    }

    resize(width, height, depth) {
      const prevW = this.width || 1;
      const prevH = this.height || 1;
      this.width = Math.max(320, width);
      this.height = Math.max(240, height);
      if (depth != null) this.depth = Math.max(160, depth);
      const sx = this.width / prevW;
      const sy = this.height / prevH;
      for (let i = 0; i < this.fish.length; i++) {
        const f = this.fish[i];
        f.x = clamp(f.x * sx, 60, this.width - 60);
        if (f.profile.isBottomLocked) {
          f.y = sandSurfaceY(f.x, this.height) - 4;
        } else {
          f.y = clamp(f.y * sy, this.height * 0.09, sandSurfaceY(f.x, this.height) - 6);
        }
      }
    }

    setSpeedScale(scale) {
      this.speedScale = clamp(Number(scale) || 1.0, 0.2, 3.0);
    }

    clear() { this.fish.length = 0; }

    removeFish(id) {
      const idx = this.fish.findIndex((f) => f.id === id);
      if (idx >= 0) this.fish.splice(idx, 1);
    }

    addFish(species, stack, overrides) {
      const profile = Object.assign(deriveSpeciesProfile(species, stack), overrides || {});
      const marginX = Math.min(this.width * 0.20, Math.max(76, profile.avoidRadius * 1.6));
      const minY = this.height * profile.minYFrac;
      const maxY = this.height * profile.maxYFrac;

      let x = lerp(marginX, this.width - marginX, this.rng());
      let y = profile.isBottomLocked ? sandSurfaceY(x, this.height) - 4 : lerp(minY, maxY, this.rng());
      if (!profile.isBottomLocked && profile.waterLayer === "bottom") y = sandSurfaceY(x, this.height) - 8;
      let z = lerp(this.depth * 0.16, this.depth * 0.84, this.rng());

      for (let attempt = 0; attempt < 24; attempt++) {
        const cx = lerp(marginX, this.width - marginX, this.rng());
        let cy = profile.isBottomLocked ? sandSurfaceY(cx, this.height) - 4 : lerp(minY, maxY, this.rng());
        if (!profile.isBottomLocked && profile.waterLayer === "bottom") cy = sandSurfaceY(cx, this.height) - 8;
        const cz = lerp(this.depth * 0.16, this.depth * 0.84, this.rng());
        let ok = true;
        for (let i = 0; i < this.fish.length; i++) {
          const o = this.fish[i];
          const minD = (profile.avoidRadius + o.profile.avoidRadius) * 1.2;
          if (Math.hypot(cx - o.x, cy - o.y, (cz - o.z) * 0.85) < minD) { ok = false; break; }
        }
        x = cx; y = cy; z = cz;
        if (ok) break;
      }

      const facingRight = this.rng() < 0.5;
      let yaw = wrapAngle((facingRight ? 0 : Math.PI) + (this.rng() - 0.5) * 0.5);
      // 螃蟹面朝观众偏前（yaw ≈ +π/2），左右横行时移动方向垂直于 yaw
      if (profile.locomotion === LOCOMOTION.CRAB_SIDEWAYS) {
        yaw = Math.PI * 0.5 + (this.rng() - 0.5) * 0.25;
      } else if (profile.locomotion === LOCOMOTION.SESSILE_SWAY || profile.locomotion === LOCOMOTION.GARDEN_EEL) {
        yaw = (this.rng() - 0.5) * 0.5;
      }

      const initState =
        profile.locomotion === LOCOMOTION.SESSILE_SWAY ||
        profile.locomotion === LOCOMOTION.GARDEN_EEL ||
        profile.locomotion === LOCOMOTION.BIVALVE_REST
          ? STATES.HOVER
          : STATES.CRUISE;

      const initSpeed = initState === STATES.HOVER ? 0 : profile.baseSpeed * (0.85 + this.rng() * 0.25);

      const agent = {
        id: this.nextId++,
        speciesId: profile.speciesId,
        name: profile.name,
        profile,
        state: initState,
        stateTimer: 1.8 + this.rng() * 4.0,
        x,
        y,
        z,
        vx: Math.cos(yaw) * initSpeed,
        vy: 0,
        vz: Math.sin(yaw) * initSpeed,
        speed: initSpeed,
        targetSpeed: initSpeed,
        yaw,
        yawVel: 0,
        pitch: 0,
        roll: 0,
        wavePhase: this.rng() * Math.PI * 2,
        waveAmp: profile.waveAmp,
        turnBend: 0,
        verticalWavePhase: this.rng() * Math.PI * 2,
        verticalWaveAmp: profile.verticalWaveAmp,
        wingPhase: this.rng() * Math.PI * 2,
        wingAmp: profile.wingAmp,
        pulsePhase: this.rng() * Math.PI * 2,
        pulseScaleX: 1.0,
        pulseScaleY: 1.0,
        swayAngle: 0,
        crawlBob: 0,
        buriedRatio: profile.locomotion === LOCOMOTION.GARDEN_EEL ? 0.42 : 0,
        sideSign: this.rng() < 0.5 ? 1 : -1, // 螃蟹横行方向（±90°）
        finMode:
          (stack && stack.fins && stack.fins.meta && stack.fins.meta.mode) ||
          (profile.locomotion === LOCOMOTION.SEAHORSE_UPRIGHT
            ? "seahorse_dorsal"
            : profile.locomotion === LOCOMOTION.CETACEAN_FLUKE
              ? "cetacean_fluke"
              : profile.locomotion === LOCOMOTION.RAY_FLAP
                ? "ray_wing"
                : profile.locomotion === LOCOMOTION.FLATFISH_UNDULATE
                  ? "flatfish_margin"
                  : profile.locomotion === LOCOMOTION.RIGID_FIN_FISH
                    ? "sunfish_oar"
                    : "standard"),
        pectoralPhase: this.rng() * Math.PI * 2,
        pectoralAmp: 0.45,
        pectoralLeftAngle: 0,
        pectoralRightAngle: 0,
        pectoralLeftFlare: 0.82,
        pectoralRightFlare: 0.82,
        dorsalFlutterPhase: this.rng() * Math.PI * 2,
        dorsalFlutterAmp: (profile.locomotion === LOCOMOTION.SEAHORSE_UPRIGHT || /海马|海龙/.test(profile.name)) ? 1.0 : 0.28,
        limbMode: (stack && stack.limbs && stack.limbs.mode) || null,
        limbJetReverse: !!(stack && stack.limbs && stack.limbs.jetReverse) || profile.speciesId === "yingwuluo",
        isSurfacing: false,
        breathTimer: 10 + this.rng() * 6,
        breathReturn: false,
        limbPhase: this.rng() * Math.PI * 2,
        limbJet: 0,
        limbAmp: 1.0,
        frogKickTuck: 0,
        frogKickExtend: 0,
        noiseSeed: this.rng() * 1000,
        targetY: y,
        hopTimer: 0,
      };
      this.fish.push(agent);
      return agent;
    }

    /**
     * 随机抽缸：均衡覆盖底层（含蟹/螺/虾/贝/比目鱼）、中层与上层不同运动模态生物
     */
    populateRandom(speciesList, stacksById, count) {
      this.clear();
      const n = clamp(Math.round(count || 12), 1, Math.min(40, speciesList.length));
      const buckets = { benthic: [], top: [], mid: [], special: [] };
      const benthicModes = new Set([
        LOCOMOTION.CRAB_SIDEWAYS,
        LOCOMOTION.BENTHIC_CRAWL,
        LOCOMOTION.SHRIMP_CRAWL_DART,
        LOCOMOTION.BIVALVE_REST,
        LOCOMOTION.FLATFISH_UNDULATE,
        LOCOMOTION.SESSILE_SWAY,
        LOCOMOTION.GARDEN_EEL,
      ]);
      const specialModes = new Set([
        LOCOMOTION.JELLYFISH_PULSE,
        LOCOMOTION.CETACEAN_FLUKE,
        LOCOMOTION.RIGID_PADDLE,
        LOCOMOTION.SEAHORSE_UPRIGHT,
        LOCOMOTION.RAY_FLAP,
        LOCOMOTION.CEPHALOPOD_JET,
        LOCOMOTION.EEL_ANGUILIFORM,
        LOCOMOTION.RIGID_FIN_FISH,
      ]);

      for (let i = 0; i < speciesList.length; i++) {
        const sp = speciesList[i];
        const st = stacksById ? stacksById[sp.id] : null;
        if (!st) continue;
        const p = deriveSpeciesProfile(sp, st);
        if (benthicModes.has(p.locomotion)) buckets.benthic.push({ sp, st });
        else if (specialModes.has(p.locomotion)) buckets.special.push({ sp, st });
        else if (p.waterLayer === "top") buckets.top.push({ sp, st });
        else buckets.mid.push({ sp, st });
      }

      const shuffle = (arr) => {
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(this.rng() * (i + 1));
          const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
        }
      };
      shuffle(buckets.benthic);
      shuffle(buckets.special);
      shuffle(buckets.top);
      shuffle(buckets.mid);

      const nBen = Math.max(2, Math.round(n * 0.25));
      const nSpe = Math.max(2, Math.round(n * 0.25));
      const nTop = Math.max(1, Math.round(n * 0.18));
      const nMid = Math.max(1, n - nBen - nSpe - nTop);

      const picked = [];
      const used = new Set();
      const take = (arr, k) => {
        let taken = 0;
        for (let i = 0; i < arr.length && taken < k; i++) {
          if (used.has(arr[i].sp.id)) continue;
          used.add(arr[i].sp.id);
          picked.push(arr[i]);
          taken++;
        }
      };
      take(buckets.benthic, nBen);
      take(buckets.special, nSpe);
      take(buckets.top, nTop);
      take(buckets.mid, nMid);

      if (picked.length < n) {
        const rest = buckets.mid.concat(buckets.top, buckets.special, buckets.benthic);
        take(rest, n - picked.length);
      }

      for (let i = 0; i < picked.length; i++) {
        this.addFish(picked[i].sp, picked[i].st);
      }
      return this.getSnapshot();
    }

    _transitionState(f) {
      const r = this.rng();
      const loc = f.profile.locomotion;
      const prev = f.state;

      // 固着 / 花园鳗：常驻 HOVER
      if (loc === LOCOMOTION.SESSILE_SWAY || loc === LOCOMOTION.GARDEN_EEL) {
        f.state = STATES.HOVER;
        f.stateTimer = 4.0 + this.rng() * 4.0;
        return;
      }

      // 双壳贝类：长期伏沙静息；扇贝极偶尔喷跳一次
      if (loc === LOCOMOTION.BIVALVE_REST) {
        if (f.profile.isScallop && prev === STATES.HOVER && r < 0.22) {
          f.state = STATES.BURST;
          f.stateTimer = 0.55;
          f.hopTimer = 0.55;
          f.yaw = wrapAngle((this.rng() < 0.5 ? 0 : Math.PI) + (this.rng() - 0.5) * 0.5);
        } else {
          f.state = STATES.HOVER;
          f.stateTimer = 5.0 + this.rng() * 7.0;
        }
        return;
      }

      // 贴底慢爬 / 螃蟹横行：走走停停
      if (loc === LOCOMOTION.BENTHIC_CRAWL || loc === LOCOMOTION.CRAB_SIDEWAYS) {
        if (prev === STATES.CRUISE) {
          f.state = STATES.HOVER;
          f.stateTimer = 1.6 + this.rng() * 3.0;
        } else {
          f.state = STATES.CRUISE;
          f.stateTimer = 2.4 + this.rng() * 4.2;
          if (loc === LOCOMOTION.CRAB_SIDEWAYS && r < 0.45) f.sideSign *= -1;
        }
        return;
      }

      // 虾：底爬为主，偶发倒退弹射（BURST）→ 滑行落底
      if (loc === LOCOMOTION.SHRIMP_CRAWL_DART) {
        if (prev === STATES.BURST) {
          f.state = STATES.GLIDE;
          f.stateTimer = 0.9 + this.rng() * 0.8;
        } else if (prev === STATES.CRUISE && r < 0.24) {
          f.state = STATES.BURST;
          f.stateTimer = 0.45 + this.rng() * 0.25;
        } else if (r < 0.45) {
          f.state = STATES.HOVER;
          f.stateTimer = 1.4 + this.rng() * 2.2;
        } else {
          f.state = STATES.CRUISE;
          f.stateTimer = 2.5 + this.rng() * 3.8;
        }
        return;
      }

      // 比目鱼：大部分时间伏底静卧，偶尔贴底起伏滑行
      if (loc === LOCOMOTION.FLATFISH_UNDULATE) {
        if (prev === STATES.HOVER) {
          f.state = STATES.CRUISE;
          f.stateTimer = 2.4 + this.rng() * 3.2;
        } else {
          f.state = STATES.HOVER;
          f.stateTimer = 3.2 + this.rng() * 5.0;
        }
        return;
      }

      // 高速巡游鱼（金枪鱼/旗鱼/鲨鱼）：不停悬停
      if (loc === LOCOMOTION.FISH_FAST_CRUISE) {
        if (prev === STATES.BURST) {
          f.state = STATES.GLIDE; f.stateTimer = 1.2 + this.rng() * 1.4;
        } else if (r < 0.28) {
          f.state = STATES.BURST; f.stateTimer = 0.8 + this.rng() * 0.8;
        } else {
          f.state = STATES.CRUISE; f.stateTimer = 3.0 + this.rng() * 4.5;
        }
        f.targetY = lerp(this.height * f.profile.minYFrac, this.height * f.profile.maxYFrac, this.rng());
        return;
      }

      // 常规五态状态机
      const bottomDweller = f.profile.waterLayer === "bottom" && !f.isSurfacing;
      if (bottomDweller) {
        // 底层生物：更多、更久地伏底静伏（HOVER 时下沉贴沙）
        if (prev === STATES.BURST) {
          f.state = STATES.GLIDE; f.stateTimer = 0.9 + this.rng() * 1.2;
        } else if (prev === STATES.HOVER) {
          if (r < 0.08) { f.state = STATES.BURST; f.stateTimer = 0.5 + this.rng() * 0.5; }
          else { f.state = STATES.CRUISE; f.stateTimer = 1.8 + this.rng() * 2.6; }
        } else if (r < 0.62) {
          f.state = STATES.HOVER; f.stateTimer = 3.0 + this.rng() * 4.5;
        } else if (r < 0.74) {
          f.state = STATES.GLIDE; f.stateTimer = 1.0 + this.rng() * 1.4;
        } else {
          f.state = STATES.CRUISE; f.stateTimer = 2.0 + this.rng() * 3.0;
        }
      } else if (prev === STATES.BURST) {
        f.state = STATES.GLIDE;
        f.stateTimer = 1.1 + this.rng() * 1.5;
      } else if (prev === STATES.GLIDE) {
        if (r < 0.28) { f.state = STATES.HOVER; f.stateTimer = 1.5 + this.rng() * 2.2; }
        else { f.state = STATES.CRUISE; f.stateTimer = 2.6 + this.rng() * 4.2; }
      } else if (prev === STATES.HOVER) {
        if (r < 0.22) { f.state = STATES.BURST; f.stateTimer = 0.65 + this.rng() * 0.65; }
        else { f.state = STATES.CRUISE; f.stateTimer = 2.4 + this.rng() * 3.8; }
      } else if (prev === STATES.TURN) {
        f.state = STATES.CRUISE;
        f.stateTimer = 2.2 + this.rng() * 3.6;
      } else {
        if (r < 0.22) { f.state = STATES.BURST; f.stateTimer = 0.65 + this.rng() * 0.75; }
        else if (r < 0.42) { f.state = STATES.GLIDE; f.stateTimer = 1.1 + this.rng() * 1.6; }
        else if (r < 0.64) { f.state = STATES.HOVER; f.stateTimer = 1.4 + this.rng() * 2.4; }
        else { f.state = STATES.CRUISE; f.stateTimer = 2.5 + this.rng() * 4.0; }
      }
      // 肺呼吸海洋脊椎动物（鲸豚/海兽/海龟/海牛/儒艮/海鬣蜥/海蛇）周期性上浮换气
      const isAirBreather =
        loc === LOCOMOTION.CETACEAN_FLUKE ||
        loc === LOCOMOTION.PINNIPED_SWIM ||
        (loc === LOCOMOTION.RIGID_PADDLE && /海龟|玳瑁|棱皮龟/.test(f.profile.name)) ||
        f.speciesId === "hailiexi" ||
        f.speciesId === "lanhuanhaishe";
      if (f.isSurfacing) {
        f.targetY = this.height * 0.12;
      } else {
        f.targetY = lerp(this.height * f.profile.minYFrac, this.height * f.profile.maxYFrac, this.rng());
      }
    }

    step(dtSec) {
      const dt = clamp(dtSec || 1 / 60, 0.001, 0.05);
      const effDt = dt * this.speedScale;
      this.time += effDt;

      const N = this.fish.length;
      let overlapPairs = 0;
      const sc = { CRUISE: 0, BURST: 0, GLIDE: 0, HOVER: 0, TURN: 0 };

      for (let i = 0; i < N; i++) {
        const f = this.fish[i];
        const p = f.profile;
        const loc = p.locomotion;

        f.stateTimer -= effDt;
        if (f.stateTimer <= 0) this._transitionState(f);
        const _isAirB = loc === LOCOMOTION.CETACEAN_FLUKE || loc === LOCOMOTION.PINNIPED_SWIM || (loc === LOCOMOTION.RIGID_PADDLE && /海龟|玳瑁|棱皮龟/.test(p.name)) || f.speciesId === "hailiexi" || f.speciesId === "lanhuanhaishe";
        if (_isAirB && !f.isSurfacing) {
          f.breathTimer -= effDt;
          if (f.breathTimer <= 0) {
            f.isSurfacing = true;
            f.targetY = this.height * 0.12;
            f.breathTimer = 26 + this.rng() * 12;
          }
        }

        // ===== 分支 A：固着生物（海葵/管虫/海鞘/藤壶） =====
        if (loc === LOCOMOTION.SESSILE_SWAY) {
          f.vx = 0; f.vy = 0; f.vz = 0; f.speed = 0;
          f.y = sandSurfaceY(f.x, this.height) - 4;
          f.waveAmp = 0; f.turnBend = 0; f.verticalWaveAmp = 0;
          f.swayAngle = Math.sin(this.time * 1.45 + f.noiseSeed) * 0.13;
          f.pulseScaleX = 1.0 + Math.sin(this.time * 1.1 + f.noiseSeed) * 0.035;
          f.pulseScaleY = 1.0 - Math.sin(this.time * 1.1 + f.noiseSeed) * 0.04;
          updateLimbs(f, effDt);
          sc[f.state]++;
          continue;
        }

        // ===== 分支 B：花园鳗（半埋沙摇摆，大鱼靠近时缩入沙中） =====
        if (loc === LOCOMOTION.GARDEN_EEL) {
          f.vx = 0; f.vy = 0; f.vz = 0; f.speed = 0;
          f.y = sandSurfaceY(f.x, this.height) - 2;
          f.waveAmp = 0; f.turnBend = 0; f.verticalWaveAmp = 0;
          let scared = false;
          for (let j = 0; j < N; j++) {
            if (i === j) continue;
            const o = this.fish[j];
            if (o.speed > 20 && Math.hypot(o.x - f.x, o.y - f.y) < 155) { scared = true; break; }
          }
          const targetBuried = scared ? 0.86 : 0.42;
          f.buriedRatio = lerp(f.buriedRatio, targetBuried, clamp(effDt * (scared ? 5.5 : 1.6), 0, 1));
          f.swayAngle = Math.sin(this.time * 1.9 + f.noiseSeed) * (scared ? 0.04 : 0.16);
          updateLimbs(f, effDt);
          sc[f.state]++;
          continue;
        }

        // ===== 分支 C：伏沙双壳贝类（静息 / 扇贝偶发喷跳） =====
        if (loc === LOCOMOTION.BIVALVE_REST) {
          f.waveAmp = 0; f.turnBend = 0; f.verticalWaveAmp = 0;
          const floorY = sandSurfaceY(f.x, this.height) - 4;
          if (p.isScallop && f.state === STATES.BURST && f.hopTimer > 0) {
            f.hopTimer -= effDt;
            const prog = clamp(1 - f.hopTimer / 0.55, 0, 1);
            const hopSpeed = 72 * (1 - prog * 0.5);
            f.vx = Math.cos(f.yaw) * hopSpeed;
            f.vz = Math.sin(f.yaw) * hopSpeed * 0.4;
            f.x = clamp(f.x + f.vx * effDt, 40, this.width - 40);
            f.z = clamp(f.z + f.vz * effDt, 24, this.depth - 24);
            f.y = sandSurfaceY(f.x, this.height) - 4 - Math.sin(prog * Math.PI) * 34;
            f.speed = hopSpeed;
            f.pulseScaleY = 1.0 - 0.12 * Math.sin(prog * Math.PI * 3);
          } else {
            f.vx = 0; f.vy = 0; f.vz = 0; f.speed = 0;
            f.y = lerp(f.y, floorY, clamp(effDt * 6, 0, 1));
            f.pulseScaleY = 1.0;
          }
          updateLimbs(f, effDt);
          sc[f.state]++;
          continue;
        }

        // ===== 分支 D：螃蟹贴底横行（移动方向严格垂直于身体朝向 yaw！） =====
        if (loc === LOCOMOTION.CRAB_SIDEWAYS) {
          f.waveAmp = 0; f.turnBend = 0; f.verticalWaveAmp = 0; f.pitch = 0;
          const marginX = Math.max(70, p.avoidRadius * 1.6);
          // 接近左右边界时翻转横行方向
          if (f.x < marginX && Math.cos(f.yaw + f.sideSign * Math.PI * 0.5) < 0) f.sideSign *= -1;
          if (f.x > this.width - marginX && Math.cos(f.yaw + f.sideSign * Math.PI * 0.5) > 0) f.sideSign *= -1;

          // 与同层底栖生物保持间距
          for (let j = 0; j < N; j++) {
            if (i === j) continue;
            const o = this.fish[j];
            const dist = Math.hypot(f.x - o.x, f.y - o.y, (f.z - o.z) * 0.9) || 0.001;
            const minD = (p.avoidRadius + o.profile.avoidRadius) * 1.1;
            if (dist < minD * 0.65 && i < j) overlapPairs++;
            if (dist < minD * 0.85) {
              const corr = (minD * 0.85 - dist) * 0.14;
              f.x = clamp(f.x + ((f.x - o.x) / dist) * corr, 36, this.width - 36);
              f.z = clamp(f.z + ((f.z - o.z) / dist) * corr * 0.7, 24, this.depth - 24);
            }
          }

          const targetSpd = f.state === STATES.HOVER ? 0 : p.baseSpeed;
          f.speed = lerp(f.speed, targetSpd, clamp(effDt * 5.0, 0, 1));
          const moveAngle = f.yaw + f.sideSign * Math.PI * 0.5;
          f.vx = Math.cos(moveAngle) * f.speed;
          f.vz = Math.sin(moveAngle) * f.speed;
          f.vy = 0;
          f.x = clamp(f.x + f.vx * effDt, 36, this.width - 36);
          f.z = clamp(f.z + f.vz * effDt, 24, this.depth - 24);
          f.y = sandSurfaceY(f.x, this.height) - 4;
          f.crawlBob = f.speed > 2 ? Math.abs(Math.sin(this.time * 10 + f.noiseSeed)) * 2.2 : 0;
          updateLimbs(f, effDt);
          sc[f.state]++;
          continue;
        }

        // ===== 分支 E：螺 / 鲍 / 海胆 / 海星 / 海参 贴底慢爬 =====
        if (loc === LOCOMOTION.BENTHIC_CRAWL) {
          f.waveAmp = 0; f.turnBend = 0; f.verticalWaveAmp = 0; f.pitch = 0;
          const nYaw = this.noise(f.noiseSeed + this.time * 0.12, i * 1.3);
          let sx = Math.cos(f.yaw + nYaw * 0.3);
          let sz = Math.sin(f.yaw + nYaw * 0.3);
          const marginX = 75;
          if (f.x < marginX) sx += 2.2;
          else if (f.x > this.width - marginX) sx -= 2.2;
          if (f.z < 40) sz += 1.6;
          else if (f.z > this.depth - 40) sz -= 1.6;

          const desiredYaw = Math.atan2(sz, sx);
          f.yaw = wrapAngle(f.yaw + clamp(wrapAngle(desiredYaw - f.yaw), -p.turnRate * effDt, p.turnRate * effDt));
          const targetSpd = f.state === STATES.HOVER ? 0 : p.baseSpeed;
          f.speed = lerp(f.speed, targetSpd, clamp(effDt * 4.0, 0, 1));
          f.vx = Math.cos(f.yaw) * f.speed;
          f.vz = Math.sin(f.yaw) * f.speed;
          f.vy = 0;
          f.x = clamp(f.x + f.vx * effDt, 36, this.width - 36);
          f.z = clamp(f.z + f.vz * effDt, 24, this.depth - 24);
          f.y = sandSurfaceY(f.x, this.height) - 4;
          if (p.isSoftCrawler) {
            f.wavePhase = (f.wavePhase + 2.4 * effDt) % (Math.PI * 200);
            f.pulseScaleX = 1.0 + Math.sin(f.wavePhase) * 0.055;
            f.pulseScaleY = 1.0 - Math.sin(f.wavePhase) * 0.04;
          } else {
            f.pulseScaleX = 1.0; f.pulseScaleY = 1.0;
          }
          updateLimbs(f, effDt);
          sc[f.state]++;
          continue;
        }

        // ===== 分支 F：游动 / 脉动 / 潜游 / 滑翔 / 弹射 生物统一 3D 避让与导引 =====
        const nYaw = this.noise(f.noiseSeed + this.time * 0.22, i * 1.73 + 0.5);
        const nY = this.noise(f.noiseSeed + 31.7 + this.time * 0.18, i * 2.11 + 3.3);
        // 反向喷水头足类的实际行进方向是 yaw+π：巡游前向向量必须沿行进方向，
        // 否则后面 desiredYaw 再加 π 会让目标朝向永远与当前 yaw 相差 π（锁死 TURN 折返）
        const jetRevCruise = loc === LOCOMOTION.CEPHALOPOD_JET && f.limbJetReverse;
        const travelYaw = jetRevCruise ? f.yaw + Math.PI : f.yaw;
        let steerX = Math.cos(travelYaw + nYaw * 0.45);
        let steerZ = Math.sin(travelYaw + nYaw * 0.45);
        let steerY = (f.targetY - f.y) * 0.012 + nY * 0.26;

        // 头足类提前开始避壁转向，避免混养时被邻体推到 x<35 的贴壁区
        const marginX = clamp(Math.max(loc === LOCOMOTION.CEPHALOPOD_JET ? 150 : 100, p.avoidRadius * 2.2), 88, this.width * 0.28);
        const marginZ = clamp(Math.max(46, this.depth * 0.18), 36, this.depth * 0.3);
        let wallUrgency = 0;

        if (f.x < marginX) {
          const u = clamp((marginX - f.x) / marginX, 0, 1);
          steerX += (1.8 + u * 3.8); wallUrgency = Math.max(wallUrgency, u);
        } else if (f.x > this.width - marginX) {
          const u = clamp((f.x - (this.width - marginX)) / marginX, 0, 1);
          steerX -= (1.8 + u * 3.8); wallUrgency = Math.max(wallUrgency, u);
        }
        if (f.z < marginZ) {
          const u = clamp((marginZ - f.z) / marginZ, 0, 1);
          steerZ += (1.4 + u * 3.0); wallUrgency = Math.max(wallUrgency, u * 0.8);
        } else if (f.z > this.depth - marginZ) {
          const u = clamp((f.z - (this.depth - marginZ)) / marginZ, 0, 1);
          steerZ -= (1.4 + u * 3.0); wallUrgency = Math.max(wallUrgency, u * 0.8);
        }

        // 小飞象章鱼 / 吸血乌贼：缓慢巡游时保持左右横越，避免长时间沿纵深往返导致水平活动范围过窄
        if ((f.speciesId === "xiaofeixiang" || f.speciesId === "xixuewuzei") && wallUrgency < 0.2) {
          const tx = Math.cos(travelYaw);
          steerX += (tx >= 0 ? 1 : -1) * 0.9;
          steerZ *= 0.55;
        }

        if (f.isSurfacing && f.y <= this.height * 0.16) { f.isSurfacing = false; f.breathReturn = true; }
        if (f.breathReturn && (f.isSurfacing || f.y >= this.height * p.minYFrac + 6)) f.breathReturn = false;
        const layerMinY = f.isSurfacing ? this.height * 0.10 : this.height * p.minYFrac;
        const layerMaxY = Math.min(this.height * p.maxYFrac, sandSurfaceY(f.x, this.height) - 6);
        if (f.isSurfacing) steerY -= 4.6;
        else if (f.breathReturn) {
          // 换气后快速回到栖息水层
          const homeY = this.height * (p.minYFrac + p.maxYFrac) * 0.5;
          steerY += clamp((homeY - f.y) / 50, 0.6, 1) * 4.2;
        }
        if (f.y < layerMinY) steerY += clamp((layerMinY - f.y) / 60, 0, 1) * 1.4;
        else if (f.y > layerMaxY) steerY -= clamp((f.y - layerMaxY) / 60, 0, 1) * 1.4;

        // 3D 避让 + 同种聚群
        let sepX = 0, sepY = 0, sepZ = 0;
        let cohX = 0, cohY = 0, cohZ = 0, aliX = 0, aliZ = 0, schoolCount = 0;
        let avoidUrgency = 0;

        for (let j = 0; j < N; j++) {
          if (i === j) continue;
          const o = this.fish[j];
          const dx = f.x - o.x;
          const dy = f.y - o.y;
          const dz = f.z - o.z;
          const dist = Math.hypot(dx, dy * 1.1, dz * 0.9) || 0.001;
          const minDist = (p.avoidRadius + o.profile.avoidRadius) * 1.12;

          if (dist < minDist * 0.65 && i < j) overlapPairs++;

          if (dist < minDist * 1.35) {
            const push = Math.pow(clamp((minDist * 1.35 - dist) / (minDist * 1.35), 0, 1), 1.4);
            const inv = 1 / dist;
            sepX += dx * inv * push * 3.6;
            let sepYi = dy * inv * push * 2.2;
            // 底层生物：邻鱼避让不得把它们向上顶离沙底
            if (p.waterLayer === "bottom" && sepYi < 0) sepYi *= 0.05;
            sepY += sepYi;
            sepZ += dz * inv * push * 2.8;
            avoidUrgency = Math.max(avoidUrgency, push);

            if (dist < minDist * 0.78) {
              const corr = (minDist * 0.78 - dist) * 0.14;
              f.x += dx * inv * corr;
              const yCorr = dy * inv * corr * 0.6;
              if (!(p.waterLayer === "bottom" && yCorr < 0)) f.y += yCorr;
              f.z += dz * inv * corr * 0.7;
            }
          }

          if (o.speciesId === f.speciesId && dist > minDist * 1.15 && dist < 260) {
            cohX += o.x; cohY += o.y; cohZ += o.z;
            aliX += Math.cos(o.yaw); aliZ += Math.sin(o.yaw);
            schoolCount++;
          }
        }

        steerX += sepX; steerY += sepY; steerZ += sepZ;
        if (p.waterLayer === "bottom" && !f.isSurfacing) {
          const restY = sandSurfaceY(f.x, this.height) - 8;
          if (f.y < restY - 12) steerY += clamp((restY - f.y) / 70, 0.25, 1.3);
        }

        if (schoolCount > 0 && wallUrgency < 0.35 && avoidUrgency < 0.35 && p.schoolAffinity > 0.25) {
          const cx = cohX / schoolCount - f.x;
          const cy = cohY / schoolCount - f.y;
          const cz = cohZ / schoolCount - f.z;
          const cLen = Math.hypot(cx, cz) || 1;
          const w = p.schoolAffinity * 0.75;
          steerX += (cx / cLen) * w * 0.65 + (aliX / schoolCount) * w * 0.9;
          steerZ += (cz / cLen) * w * 0.65 + (aliZ / schoolCount) * w * 0.9;
          steerY += clamp(cy / 90, -0.5, 0.5) * w * 0.5;
        }

        // 平滑转向（角速度受限；反向喷水头足类沿 yaw+π 运动，转向角需同步翻转以远离缸壁）
        const isJetRevSteer = loc === LOCOMOTION.CEPHALOPOD_JET && f.limbJetReverse;
        const desiredYaw = isJetRevSteer ? wrapAngle(Math.atan2(steerZ, steerX) + Math.PI) : Math.atan2(steerZ, steerX);
        const yawDiff = wrapAngle(desiredYaw - f.yaw);
        // 头足类转向更缓，只有明显改向（>1.2 rad）才标记 TURN，避免混养避让时频繁挂 TURN 标签
        if ((wallUrgency > 0.25 || avoidUrgency > 0.45 || Math.abs(yawDiff) > (loc === LOCOMOTION.CEPHALOPOD_JET ? 1.2 : 0.65)) && f.state !== STATES.BURST) {
          if (f.state !== STATES.TURN && loc !== LOCOMOTION.JELLYFISH_PULSE && loc !== LOCOMOTION.OTTER_SURFACE) {
            f.state = STATES.TURN;
            f.stateTimer = Math.max(0.55, Math.min(1.4, Math.abs(yawDiff) / Math.max(0.5, p.turnRate) + 0.35));
          }
        }
        const maxTurn = p.turnRate * (wallUrgency > 0.55 ? 1.45 : 1.0) * (loc === LOCOMOTION.CEPHALOPOD_JET && wallUrgency > 0.25 ? 1.8 : 1);
        const desiredYawVel = clamp(yawDiff * 2.4, -maxTurn, maxTurn);
        f.yawVel = lerp(f.yawVel, desiredYawVel, clamp(effDt * 6.5, 0, 1));
        if (loc === LOCOMOTION.CEPHALOPOD_JET) {
          const uJet = limbCycleU(f.pulsePhase || 0);
          if (uJet < 0.45 && wallUrgency < 0.25) f.yawVel *= 0.10; // 喷水与滑行前段锁航向，直线冲刺
        }
        f.yaw = wrapAngle(f.yaw + f.yawVel * effDt);

        // 按模态与状态计算目标速度与专属运动输出
        let targetSpeed = p.baseSpeed;
        let speedLerp = 2.6;
        let reverseVel = false; // 虾倒退弹射标志

        if (loc === LOCOMOTION.JELLYFISH_PULSE) {
          // 水母伞盖脉动：收缩推进，舒张缓沉
          f.pulsePhase = (f.pulsePhase + 2.35 * effDt) % (Math.PI * 200);
          const s = Math.sin(f.pulsePhase);
          f.pulseScaleX = 1.0 - s * 0.11;
          f.pulseScaleY = 1.0 + s * 0.12;
          targetSpeed = p.baseSpeed * (0.45 + Math.max(0, s) * 1.15);
          steerY += s > 0 ? -0.55 * s : 0.28;
          f.waveAmp = 0; f.turnBend = 0; f.verticalWaveAmp = 0;
        } else if (loc === LOCOMOTION.OTTER_SURFACE) {
          // 海獭水面仰浮：随水面波浪轻荡
          targetSpeed = f.state === STATES.HOVER ? 6 : p.baseSpeed;
          f.crawlBob = Math.sin(this.time * 2.2 + f.noiseSeed) * 4.5;
          f.waveAmp = 0; f.turnBend = 0;
        } else if (loc === LOCOMOTION.FLATFISH_UNDULATE) {
          if (f.state === STATES.HOVER) {
            targetSpeed = 1.5;
            f.targetY = sandSurfaceY(f.x, this.height) - 6;
            steerY = (f.targetY - f.y) * 0.08;
            f.verticalWaveAmp = lerp(f.verticalWaveAmp, 0.05, clamp(effDt * 4, 0, 1));
          } else {
            targetSpeed = p.baseSpeed;
            f.verticalWaveAmp = lerp(f.verticalWaveAmp, p.verticalWaveAmp, clamp(effDt * 4, 0, 1));
            f.verticalWavePhase = (f.verticalWavePhase + p.waveFreq * effDt * 2.4) % (Math.PI * 200);
          }
          f.waveAmp = 0; f.turnBend = 0;
        } else if (loc === LOCOMOTION.SHRIMP_CRAWL_DART) {
          if (f.state === STATES.BURST) {
            // 虾遇惊腹部猛弯，向后弹射退游！
            reverseVel = true;
            targetSpeed = p.baseSpeed * p.burstMult;
            speedLerp = 9.0;
            steerY -= 0.7;
          } else if (f.state === STATES.GLIDE) {
            targetSpeed = p.baseSpeed * 0.5;
            steerY += 0.45; // 弹射后落回底栖
          } else if (f.state === STATES.HOVER) {
            targetSpeed = 2;
            const sandY = sandSurfaceY(f.x, this.height) - 6;
            steerY = clamp((sandY - f.y) * 0.09, -1.0, 1.4);
          } else {
            targetSpeed = p.baseSpeed;
            const sandY = sandSurfaceY(f.x, this.height) - 10;
            if (f.y < sandY - 12) steerY += 0.65;
          }
          f.crawlBob = f.state === STATES.CRUISE ? Math.abs(Math.sin(this.time * 8 + f.noiseSeed)) * 1.6 : 0;
        } else if (loc === LOCOMOTION.CEPHALOPOD_JET) {
          // 喷水冲刺 → 直线滑行 → 触手散开恢复。周期约 2.4s
          const period = 2.4;
          f.pulsePhase = (f.pulsePhase + (Math.PI * 2 / period) * effDt) % (Math.PI * 200);
          const u = limbCycleU(f.pulsePhase);
          const peakMult = f.limbMode === "octopus" ? 2.5 : 2.3;
          let jet = 0;
          if (u < 0.28) {
            jet = Math.sin((u / 0.28) * Math.PI);
            targetSpeed = p.baseSpeed * (0.55 + jet * (peakMult - 0.55));
            speedLerp = 9.0;
          } else if (u < 0.65) {
            jet = 0;
            targetSpeed = p.baseSpeed * 0.28;
            speedLerp = 2.2;
          } else {
            jet = 0;
            targetSpeed = p.baseSpeed * 0.18;
            speedLerp = 2.0;
          }
          f.pulseScaleX = 1.0 + jet * 0.12;
          f.pulseScaleY = 1.0 - jet * 0.11;
          // 鱿鱼外套膜尖端在 -x、触手在 +x：喷水时外套膜朝前，速度反向
          if (f.limbJetReverse) reverseVel = true;
        } else {
          if (f.state === STATES.BURST) { targetSpeed = p.baseSpeed * p.burstMult; speedLerp = 5.5; }
          else if (f.state === STATES.GLIDE) { targetSpeed = p.baseSpeed * 0.46; speedLerp = 1.6; }
          else if (f.state === STATES.HOVER) {
            targetSpeed = p.baseSpeed * 0.12; speedLerp = 3.2;
            // 底栖鱼、鳐/魟、中华鳖、蟾蜍在 HOVER 时下沉贴沙静伏，不再半空悬停
            if (p.waterLayer === "bottom" && (loc === LOCOMOTION.RAY_FLAP || loc === LOCOMOTION.RIGID_PADDLE || loc === LOCOMOTION.FISH_CARANGIFORM || loc === LOCOMOTION.EEL_ANGUILIFORM || loc === LOCOMOTION.RIGID_FIN_FISH)) {
              const restY = sandSurfaceY(f.x, this.height) - 7;
              steerY = clamp((restY - f.y) * 0.08, -1.2, 1.4);
            }
          }
          else if (f.state === STATES.TURN) { targetSpeed = p.baseSpeed * 0.78; speedLerp = 2.8; }
        }

        if (f.limbMode === "frog") {
          const ext = f.frogKickExtend || 0;
          const tuck = f.frogKickTuck || 0;
          targetSpeed = Math.max(4, targetSpeed) * (0.38 + ext * 1.85);
          if (tuck > 0.45) targetSpeed *= 0.72;
          speedLerp = ext > 0.35 ? 8.0 : 2.6;
        }
        f.targetSpeed = targetSpeed;
        f.speed = lerp(f.speed, targetSpeed, clamp(effDt * speedLerp, 0, 1));

        const dirSign = reverseVel ? -1 : 1;
        const horizSpeed = Math.max(loc === LOCOMOTION.FLATFISH_UNDULATE && f.state === STATES.HOVER ? 0.5 : 4, f.speed);
        f.vx = Math.cos(f.yaw) * horizSpeed * dirSign;
        f.vz = Math.sin(f.yaw) * horizSpeed * dirSign;
        let maxVy = Math.max(18, p.baseSpeed * 0.42);
        if (f.isSurfacing || f.breathReturn) maxVy = Math.max(maxVy, Math.min(this.height * 0.16, 96));
        const targetVy = clamp(steerY * Math.max(24, p.baseSpeed) * 0.45, -maxVy, maxVy);
        f.vy = lerp(f.vy, targetVy, clamp(effDt * 3.0, 0, 1));

        f.x += f.vx * effDt;
        f.y += f.vy * effDt;
        f.z += f.vz * effDt;

        const padX = Math.max(24, p.avoidRadius * 0.55);
        const maxSafeY = sandSurfaceY(f.x, this.height) - 6;
        f.x = clamp(f.x, padX, this.width - padX);
        f.y = clamp(f.y, this.height * 0.09, maxSafeY);
        f.z = clamp(f.z, 18, this.depth - 18);

        // 俯仰角：海马与水母始终保持直立不俯仰；海獭仰浮 pitch=0（翻转由 roll 表达）
        if (loc === LOCOMOTION.SEAHORSE_UPRIGHT || loc === LOCOMOTION.JELLYFISH_PULSE || loc === LOCOMOTION.OTTER_SURFACE) {
          f.pitch = 0;
          if (loc === LOCOMOTION.SEAHORSE_UPRIGHT) {
            f.crawlBob = Math.sin(this.time * 2.4 + f.noiseSeed) * 3.2;
          }
        } else {
          let targetPitch = clamp(Math.atan2(-f.vy, Math.max(20, horizSpeed)), -0.34, 0.34);
          if (typeof p.preferredPitch === "number") {
            // 物种俯仰偏置（带鱼斜立等）：与运动俯仰合成并放宽钳制
            targetPitch = clamp(targetPitch + p.preferredPitch, -0.95, 0.95);
          }
          f.pitch = lerp(f.pitch, targetPitch, clamp(effDt * 4.5, 0, 1));
        }
        if (loc === LOCOMOTION.OTTER_SURFACE && f.speciesId === "haita") {
          // 仅海獭仰浮：绕长轴翻到接近腹面朝上（π）；蓝海燕等同模态不翻转
          const belly = Math.PI + clamp(-f.yawVel * 0.1, -0.18, 0.18);
          f.roll = lerp(f.roll, belly, clamp(effDt * 3.2, 0, 1));
        } else {
          f.roll = lerp(f.roll, clamp(-f.yawVel * 0.12, -0.22, 0.22), clamp(effDt * 4.5, 0, 1));
        }

        // 水平行波摆尾（仅 canBend === true 的鱼类与蛇形生物！）
        const speedRatio = f.speed / Math.max(15, p.baseSpeed);
        if (p.canBend) {
          let targetWaveAmp = p.waveAmp * clamp(0.45 + speedRatio * 0.65, 0.25, 1.8);
          let waveFreqEff = p.waveFreq * clamp(0.55 + speedRatio * 0.62, 0.35, 2.1);
          if (f.state === STATES.BURST) { targetWaveAmp = p.waveAmp * 1.55; waveFreqEff = p.waveFreq * 1.85; }
          else if (f.state === STATES.GLIDE) { targetWaveAmp = p.waveAmp * 0.26; waveFreqEff = p.waveFreq * 0.48; }
          else if (f.state === STATES.HOVER) { targetWaveAmp = p.waveAmp * 0.36; waveFreqEff = p.waveFreq * 0.72; }
          f.waveAmp = lerp(f.waveAmp, targetWaveAmp, clamp(effDt * 5.0, 0, 1));
          f.wavePhase = (f.wavePhase + waveFreqEff * effDt * Math.PI * 2 * 0.38) % (Math.PI * 200);
          const targetTurnBend = clamp(f.yawVel / Math.max(0.5, p.turnRate), -1.25, 1.25);
          f.turnBend = lerp(f.turnBend, targetTurnBend, clamp(effDt * 6.0, 0, 1));
        } else {
          f.waveAmp = 0;
          f.turnBend = 0;
        }

        // 上下背腹打尾（鲸豚 / 鳍足海兽 / 比目鱼）
        if (p.verticalWaveAmp > 0 && loc !== LOCOMOTION.FLATFISH_UNDULATE) {
          const vFreq = p.waveFreq * clamp(0.65 + speedRatio * 0.55, 0.5, 1.8);
          f.verticalWavePhase = (f.verticalWavePhase + vFreq * effDt * Math.PI * 2 * 0.36) % (Math.PI * 200);
          f.verticalWaveAmp = lerp(f.verticalWaveAmp, p.verticalWaveAmp * clamp(0.6 + speedRatio * 0.5, 0.4, 1.4), clamp(effDt * 4, 0, 1));
        }

        // 鳐魟双翼上下扇动
        if (p.wingAmp > 0) {
          const wFreq = p.waveFreq * clamp(0.75 + speedRatio * 0.4, 0.6, 1.5);
          f.wingPhase = (f.wingPhase + wFreq * effDt * Math.PI * 2 * 0.34) % (Math.PI * 200);
          let targetWingAmp = p.wingAmp;
          if (loc === LOCOMOTION.RAY_FLAP && p.waterLayer === "bottom" && f.state === STATES.HOVER) {
            const sandGap = sandSurfaceY(f.x, this.height) - f.y;
            if (sandGap < 30) targetWingAmp = Math.min(p.wingAmp, 0.15); // 伏沙静伏时收翼
          }
          f.wingAmp = lerp(f.wingAmp, targetWingAmp, clamp(effDt * 5.0, 0, 1));
        }

        // 胸鳍 / 背鳍划水（巡游交替慢划、悬停快扇平衡、冲刺贴身收起、转弯内张外收、海马背鳍高频快扇）
        let pecFreqEff = p.pectoralFreq;
        let targetPecAmp = 0.52;
        let baseFlare = 0.84;
        let sweepAmp = 0.38;
        let tuckBias = 0;

        if (f.finMode === "seahorse_dorsal" || loc === LOCOMOTION.SEAHORSE_UPRIGHT) {
          // 海马靠背鳍高频快扇推进（~14 Hz 视觉扇动），头部耳状胸鳍同步轻扇平衡
          const dorsalHz = f.state === STATES.HOVER ? 12.0 : 15.5;
          f.dorsalFlutterPhase = (f.dorsalFlutterPhase + dorsalHz * effDt * Math.PI * 2) % (Math.PI * 400);
          f.dorsalFlutterAmp = lerp(f.dorsalFlutterAmp, f.state === STATES.HOVER ? 0.88 : 1.0, clamp(effDt * 6.0, 0, 1));
          pecFreqEff = 8.5;
          targetPecAmp = 0.90;
          baseFlare = 0.95;
          sweepAmp = 0.44;
        } else if (f.finMode === "cetacean_fluke" || loc === LOCOMOTION.CETACEAN_FLUKE) {
          // 鲸豚：水平尾鳍由 verticalWavePhase 上下摆动，胸鳍张开作水翼稳定器
          f.dorsalFlutterPhase = (f.dorsalFlutterPhase + 1.2 * effDt * Math.PI * 2) % (Math.PI * 200);
          f.dorsalFlutterAmp = 0.1;
          pecFreqEff = p.pectoralFreq * 0.5;
          targetPecAmp = 0.25;
          baseFlare = 0.96;
          sweepAmp = 0.12;
        } else if (f.finMode === "sunfish_oar" || loc === LOCOMOTION.RIGID_FIN_FISH) {
          // 翻车鱼：上下大背臀鳍划水
          f.dorsalFlutterPhase = (f.dorsalFlutterPhase + 2.4 * effDt * Math.PI * 2) % (Math.PI * 200);
          f.dorsalFlutterAmp = 0.85;
          targetPecAmp = 0.88;
          baseFlare = 0.92;
          sweepAmp = 0.45;
        } else {
          // 标准鱼类：背/臀鳍轻微波浪 + 胸鳍按状态切换
          const dHz = f.state === STATES.BURST ? 4.2 : f.state === STATES.HOVER ? 2.6 : 1.8;
          f.dorsalFlutterPhase = (f.dorsalFlutterPhase + dHz * effDt * Math.PI * 2) % (Math.PI * 200);
          f.dorsalFlutterAmp = lerp(f.dorsalFlutterAmp, f.state === STATES.BURST ? 0.45 : 0.28, clamp(effDt * 4.0, 0, 1));

          if (loc === LOCOMOTION.RIGID_PADDLE) {
            targetPecAmp = 0.92;
            baseFlare = 0.96;
            sweepAmp = 0.52;
          } else if (f.state === STATES.HOVER) {
            // 悬停：快扇保持平衡
            pecFreqEff = p.pectoralFreq * 2.6;
            targetPecAmp = 0.96;
            baseFlare = 1.06;
            sweepAmp = 0.56;
          } else if (f.state === STATES.BURST) {
            // 冲刺：贴身收起减阻
            pecFreqEff = p.pectoralFreq * 0.5;
            targetPecAmp = 0.12;
            baseFlare = 0.56;
            sweepAmp = 0.08;
            tuckBias = -0.24;
          } else if (f.state === STATES.GLIDE) {
            // 滑行：半收轻展
            pecFreqEff = p.pectoralFreq * 0.65;
            targetPecAmp = 0.25;
            baseFlare = 0.72;
            sweepAmp = 0.16;
            tuckBias = -0.14;
          } else if (f.state === STATES.TURN) {
            pecFreqEff = p.pectoralFreq * 1.45;
            targetPecAmp = 0.78;
            baseFlare = 0.92;
            sweepAmp = 0.36;
          }
        }

        f.pectoralAmp = lerp(f.pectoralAmp, targetPecAmp, clamp(effDt * 5.5, 0, 1));
        f.pectoralPhase = (f.pectoralPhase + pecFreqEff * effDt * Math.PI * 2 * 0.45) % (Math.PI * 200);

        // 左右胸鳍交替划水（相位差 π）+ 转向时内侧胸鳍张开刹车、外侧胸鳍贴身收起
        const leftStroke = Math.sin(f.pectoralPhase) * sweepAmp;
        const rightStroke = Math.sin(f.pectoralPhase + Math.PI) * sweepAmp;
        // yawVel > 0 表示朝 +Y（右舷）转向：右侧(+Y)为内侧张开，左侧(-Y)为外侧收起
        const turnRatio = clamp(f.yawVel / Math.max(0.45, p.turnRate * 0.85), -1, 1);
        const turnMag = Math.abs(turnRatio);
        const rightIsInner = turnRatio > 0;

        let targetLeftAngle = tuckBias + leftStroke;
        let targetRightAngle = tuckBias + rightStroke;
        let targetLeftFlare = baseFlare;
        let targetRightFlare = baseFlare;

        if (turnMag > 0.12 && f.state !== STATES.BURST && f.finMode === "standard") {
          const innerAngle = 0.50 + 0.12 * Math.sin(f.pectoralPhase);
          const outerAngle = -0.24;
          const innerFlare = 1.22;
          const outerFlare = 0.58;
          if (rightIsInner) {
            targetRightAngle = lerp(targetRightAngle, innerAngle, turnMag);
            targetRightFlare = lerp(targetRightFlare, innerFlare, turnMag);
            targetLeftAngle = lerp(targetLeftAngle, outerAngle, turnMag);
            targetLeftFlare = lerp(targetLeftFlare, outerFlare, turnMag);
          } else {
            targetLeftAngle = lerp(targetLeftAngle, innerAngle, turnMag);
            targetLeftFlare = lerp(targetLeftFlare, innerFlare, turnMag);
            targetRightAngle = lerp(targetRightAngle, outerAngle, turnMag);
            targetRightFlare = lerp(targetRightFlare, outerFlare, turnMag);
          }
        }

        const finLerp = clamp(effDt * 8.0, 0, 1);
        f.pectoralLeftAngle = lerp(f.pectoralLeftAngle, targetLeftAngle, finLerp);
        f.pectoralRightAngle = lerp(f.pectoralRightAngle, targetRightAngle, finLerp);
        f.pectoralLeftFlare = lerp(f.pectoralLeftFlare, targetLeftFlare, finLerp);
        f.pectoralRightFlare = lerp(f.pectoralRightFlare, targetRightFlare, finLerp);

        updateLimbs(f, effDt);

        sc[f.state] = (sc[f.state] || 0) + 1;
      }

      this.stats.overlapPairs = overlapPairs;
      this.stats.stateCounts = sc;
      return this.getSnapshot();
    }

    getSnapshot() {
      const out = new Array(this.fish.length);
      for (let i = 0; i < this.fish.length; i++) {
        const f = this.fish[i];
        const p = f.profile;
        out[i] = {
          id: f.id,
          speciesId: f.speciesId,
          name: f.name,
          group: p.group,
          water: p.water,
          conservation: p.conservation,
          lenCm: p.lenCm,
          locomotion: p.locomotion,
          locomotionLabel: p.locomotionLabel,
          isBottomLocked: p.isBottomLocked,
          state: f.state,
          stateLabel: STATE_LABELS[f.state] || f.state,
          waterLayer: p.waterLayer,
          layerLabel: LAYER_LABELS[p.waterLayer] || p.waterLayer,
          x: f.x,
          y: f.y,
          z: f.z,
          vx: f.vx,
          vy: f.vy,
          vz: f.vz,
          speed: f.speed,
          yaw: f.yaw,
          pitch: f.pitch,
          roll: f.roll,
          sizeScale: p.sizeScale,
          wavePhase: f.wavePhase,
          waveAmp: f.waveAmp,
          waveK: p.waveK,
          waveHeadCut: p.waveHeadCut,
          turnBend: f.turnBend,
          verticalWavePhase: f.verticalWavePhase,
          verticalWaveAmp: f.verticalWaveAmp,
          wingPhase: f.wingPhase,
          wingAmp: f.wingAmp,
          pulseScaleX: f.pulseScaleX,
          pulseScaleY: f.pulseScaleY,
          swayAngle: f.swayAngle,
          crawlBob: f.crawlBob,
          buriedRatio: f.buriedRatio,
          finMode: f.finMode,
          pectoralPhase: f.pectoralPhase,
          pectoralAmp: f.pectoralAmp,
          pectoralLeftAngle: f.pectoralLeftAngle,
          pectoralRightAngle: f.pectoralRightAngle,
          pectoralLeftFlare: f.pectoralLeftFlare,
          pectoralRightFlare: f.pectoralRightFlare,
          dorsalFlutterPhase: f.dorsalFlutterPhase,
          dorsalFlutterAmp: f.dorsalFlutterAmp,
          limbMode: f.limbMode,
          limbPhase: f.limbPhase,
          limbJet: f.limbJet,
          frogKickTuck: f.frogKickTuck,
          frogKickExtend: f.frogKickExtend,
          bodyLenPx: p.bodyLenPx,
          avoidRadius: p.avoidRadius,
          canBend: p.canBend,
        };
      }
      return out;
    }
  }

  return {
    STATES,
    STATE_LABELS,
    LAYER_LABELS,
    LOCOMOTION,
    LOCOMOTION_LABELS,
    sandSurfaceY,
    createRng,
    createPerlin,
    deriveSpeciesProfile,
    SwimEngine,
  };
});
