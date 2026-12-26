// 鱼册 · 独立游动引擎（零 DOM / 零 Canvas 依赖，面向 ESP32 赛博鱼缸移植）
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
    CRUISE: "CRUISE", // 巡游：中速平滑前进，叠加低频 Perlin 噪声微调航向
    BURST: "BURST",   // 冲刺：短时爆发加速，高频大幅摆尾，后自然切入滑行
    GLIDE: "GLIDE",   // 滑行：惯性减速，摆尾收敛
    HOVER: "HOVER",   // 悬停：低速原地微漂，尾鳍轻摆，胸鳍高频小幅划水
    TURN: "TURN",     // 转向：避墙/避让/换向，限角速度平滑转弯并输出转向弯曲度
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

  // ---------- 轻量确定性 PRNG（Mulberry32，易移植到 C uint32_t） ----------
  function createRng(seed) {
    let s = (seed >>> 0) || 0x12345678;
    return function next() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- 轻量经典 2D 梯度 Perlin Noise（零外部依赖，易移植到 C） ----------
  function createPerlin(seed) {
    const rng = createRng(seed || 1337);
    const p = new Uint8Array(512);
    const base = new Uint8Array(256);
    for (let i = 0; i < 256; i++) base[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = base[i];
      base[i] = base[j];
      base[j] = tmp;
    }
    for (let i = 0; i < 512; i++) p[i] = base[i & 255];

    function fade(t) {
      return t * t * t * (t * (t * 6 - 15) + 10);
    }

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

  // ---------- 物种习性与真实体型参数推导（覆盖全部 500 种） ----------
  const BOTTOM_RE = /比目|鲽|鲆|鳎|鳐|魟|泥鳅|黄颡|鲶|鲇|鳗|鳝|石斑|虾虎|弹涂|海参|海星|海胆|鲍|螺|蚌|蚬|蟹|虾|螯|具足虫|管虫|水滴鱼|海葵|砗磲|海兔|叶羊|海蜘蛛|鲎|鮟鱇|琵琶鱼|狗母|牛尾|舌鳎|电鳐|沙鳗|花园鳗|青蛙|蟾|蝾螈|甲鱼|鳖|龟/;
  const MID_OVERRIDE_RE = /蝠鲼|魔鬼鱼|海龟|玳瑁|棱皮龟|绿海龟|红海龟|丽龟|鹦鹉螺|海马|海龙/;
  const TOP_RE = /飞鱼|鱵|针鱼|水母|海月|僧帽|海獭|海豚|虎鲸|白鲸|蓝鲸|座头鲸|抹香鲸|独角鲸|白鱀豚|江豚|儒艮|海牛|海狮|海豹|海象|白条|餐条|马口|翘嘴|鳡|雀鳝|银龙|红龙|射水鱼|小丑鱼|蓝吊|粉蓝吊|黄吊|蝴蝶鱼|关刀|青魔|丝鳍|秋刀|沙丁|鳀|凤尾|银鱼/;
  const SLOW_RE = /蟹|螺|蚌|蚬|鲍|海星|海参|海胆|海葵|砗磲|海兔|叶羊|海马|海龙|箱鲀|刺豚|翻车鱼|水滴鱼|水母|海月|僧帽|鹦鹉螺|具足虫|管虫/;
  const FAST_RE = /金枪|旗鱼|剑鱼|马林|鲣|鲭|鲅|鲯鳅|鲨|海豚|虎鲸|翘嘴|鳡|军鱼|鲑|鳟|飞鱼|带鱼|海狼|梭鱼/;

  function computeSizeScale(avgLenCm) {
    // 分段对数映射：让 2cm 小鱼到 2600cm 巨鲸在浴缸中呈现清晰真实的大小层次，同时不霸屏也不糊成噪点
    const cm = Math.max(1.5, avgLenCm || 25);
    let scale;
    if (cm <= 15) {
      // 1.5..15cm -> 0.66..0.96
      scale = 0.66 + (Math.log(cm / 1.5) / Math.log(15 / 1.5)) * 0.30;
    } else if (cm <= 60) {
      // 15..60cm -> 0.96..1.34
      scale = 0.96 + (Math.log(cm / 15) / Math.log(60 / 15)) * 0.38;
    } else if (cm <= 250) {
      // 60..250cm -> 1.34..1.74
      scale = 1.34 + (Math.log(cm / 60) / Math.log(250 / 60)) * 0.40;
    } else {
      // 250..3000cm -> 1.74..2.08
      scale = 1.74 + clamp(Math.log(cm / 250) / Math.log(3000 / 250), 0, 1) * 0.34;
    }
    return +scale.toFixed(3);
  }

  function deriveSpeciesProfile(species, stack) {
    const sp = species || {};
    const st = stack || {};
    const name = sp.name || st.name || sp.id || "未知鱼";
    const group = sp.group || st.group || "鱼类";
    const hint = sp.hint || "";
    const text = name + " " + hint;
    const lenArr = Array.isArray(sp.len) && sp.len.length >= 2 ? sp.len : [18, 32];
    const avgLenCm = (Number(lenArr[0]) + Number(lenArr[1])) * 0.5 || 25;
    const sizeScale = computeSizeScale(avgLenCm);
    const layerStep = typeof st.layerStep === "number" && st.layerStep > 0 ? st.layerStep : 1.0;

    // 1. 习性水层判定
    let waterLayer = "mid";
    if (
      (group === "虾蟹" || group === "贝螺" || group === "龟鳖两栖" || layerStep <= 0.62 || BOTTOM_RE.test(text)) &&
      !MID_OVERRIDE_RE.test(text)
    ) {
      waterLayer = "bottom";
    } else if (TOP_RE.test(text)) {
      waterLayer = "top";
    } else if (group === "珊瑚礁" && avgLenCm <= 18) {
      waterLayer = "top";
    }

    let minYFrac, maxYFrac;
    if (waterLayer === "top") {
      minYFrac = 0.13;
      maxYFrac = 0.38;
    } else if (waterLayer === "bottom") {
      minYFrac = 0.70;
      maxYFrac = 0.89;
    } else {
      minYFrac = 0.28;
      maxYFrac = 0.72;
    }

    // 2. 游速与摆动特性
    let baseSpeed = 62;
    let burstMult = 2.15;
    let turnRate = 1.65;
    let waveAmp = 1.0;
    let waveFreq = 5.4;
    let pectoralFreq = 4.2;
    let schoolAffinity = 0.68;
    let canBend = true;

    if (group === "贝螺" || /蟹|海星|海胆|海参|砗磲/.test(name)) {
      baseSpeed = 28;
      burstMult = 1.55;
      turnRate = 1.35;
      waveAmp = 0.18;
      waveFreq = 2.6;
      pectoralFreq = 3.0;
      schoolAffinity = 0.25;
      canBend = false;
    } else if (SLOW_RE.test(name)) {
      baseSpeed = 40;
      burstMult = 1.75;
      turnRate = 1.45;
      waveAmp = 0.55;
      waveFreq = 3.8;
      pectoralFreq = 5.6;
      schoolAffinity = 0.45;
    } else if (FAST_RE.test(name)) {
      baseSpeed = 92;
      burstMult = 2.45;
      turnRate = 1.85;
      waveAmp = 1.15;
      waveFreq = 6.8;
      pectoralFreq = 4.0;
      schoolAffinity = 0.72;
    } else if (group === "珊瑚礁") {
      baseSpeed = 54;
      burstMult = 2.1;
      turnRate = 2.1;
      waveAmp = 0.95;
      waveFreq = 6.0;
      pectoralFreq = 5.8;
      schoolAffinity = 0.88;
    } else if (group === "深海奇观") {
      baseSpeed = 48;
      burstMult = 1.9;
      turnRate = 1.35;
      waveAmp = 0.9;
      waveFreq = 4.2;
      pectoralFreq = 4.0;
      schoolAffinity = 0.35;
    } else if (group === "海兽海龟") {
      baseSpeed = 74;
      burstMult = 2.05;
      turnRate = 1.25;
      waveAmp = 0.78;
      waveFreq = 3.6;
      pectoralFreq = 2.8;
      schoolAffinity = 0.62;
    } else if (group === "头足") {
      baseSpeed = 56;
      burstMult = 2.35;
      turnRate = 1.9;
      waveAmp = 0.75;
      waveFreq = 4.8;
      pectoralFreq = 4.5;
      schoolAffinity = 0.55;
    }

    // 体型越大的物种，摆尾频率略低、转弯更沉稳
    const sizeFactor = clamp(1.12 - (sizeScale - 0.8) * 0.22, 0.72, 1.18);
    waveFreq = +(waveFreq * sizeFactor).toFixed(2);
    turnRate = +(turnRate * clamp(1.1 - (sizeScale - 0.9) * 0.25, 0.65, 1.2)).toFixed(2);

    // 体长与防穿模包围半径（像素单位，基于基准 92px 常规体长）
    const bodyLenPx = +(86 * sizeScale).toFixed(1);
    const bodyHeightPx = +(bodyLenPx * clamp(((st.layers || 22) * layerStep) / Math.max(24, st.width || 60), 0.24, 1.15)).toFixed(1);
    const avoidRadius = +(Math.max(bodyLenPx * 0.48, bodyHeightPx * 0.52, 28)).toFixed(1);

    return {
      speciesId: sp.id || st.id || name,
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
      baseSpeed: +baseSpeed.toFixed(1),
      burstMult: +burstMult.toFixed(2),
      turnRate,
      waveAmp: +waveAmp.toFixed(2),
      waveFreq,
      pectoralFreq: +pectoralFreq.toFixed(2),
      schoolAffinity: +schoolAffinity.toFixed(2),
      canBend,
      bodyLenPx,
      bodyHeightPx,
      avoidRadius,
    };
  }

  // ---------- 主游动引擎类 ----------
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
        f.y = clamp(f.y * sy, this.height * 0.11, this.height * 0.90);
      }
    }

    setSpeedScale(scale) {
      this.speedScale = clamp(Number(scale) || 1.0, 0.2, 3.0);
    }

    clear() {
      this.fish.length = 0;
    }

    removeFish(id) {
      const idx = this.fish.findIndex((f) => f.id === id);
      if (idx >= 0) this.fish.splice(idx, 1);
    }

    addFish(species, stack, overrides) {
      const profile = Object.assign(deriveSpeciesProfile(species, stack), overrides || {});
      const marginX = Math.min(this.width * 0.22, Math.max(80, profile.avoidRadius * 1.8));
      const minY = this.height * profile.minYFrac;
      const maxY = this.height * profile.maxYFrac;

      // 寻找与其他鱼不重叠的出生点（最多尝试 24 次）
      let x = lerp(marginX, this.width - marginX, this.rng());
      let y = lerp(minY, maxY, this.rng());
      let z = lerp(this.depth * 0.15, this.depth * 0.85, this.rng());
      for (let attempt = 0; attempt < 24; attempt++) {
        const cx = lerp(marginX, this.width - marginX, this.rng());
        const cy = lerp(minY, maxY, this.rng());
        const cz = lerp(this.depth * 0.15, this.depth * 0.85, this.rng());
        let ok = true;
        for (let i = 0; i < this.fish.length; i++) {
          const o = this.fish[i];
          const minD = (profile.avoidRadius + o.profile.avoidRadius) * 1.25;
          if (Math.hypot(cx - o.x, cy - o.y, (cz - o.z) * 0.85) < minD) {
            ok = false;
            break;
          }
        }
        x = cx; y = cy; z = cz;
        if (ok) break;
      }

      // 初始水平朝向偏左或偏右，避免一开始就直撞前/后玻璃
      const facingRight = this.rng() < 0.5;
      const yaw = wrapAngle((facingRight ? 0 : Math.PI) + (this.rng() - 0.5) * 0.55);
      const initSpeed = profile.baseSpeed * (0.85 + this.rng() * 0.3);

      const agent = {
        id: this.nextId++,
        speciesId: profile.speciesId,
        name: profile.name,
        profile,
        state: STATES.CRUISE,
        stateTimer: 1.8 + this.rng() * 4.2,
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
        pectoralPhase: this.rng() * Math.PI * 2,
        pectoralAmp: 0.45,
        noiseSeed: this.rng() * 1000,
        targetY: y,
      };
      this.fish.push(agent);
      return agent;
    }

    /**
     * 随机抽取 count 条不同鱼种入缸，自动均衡覆盖上/中/下三层与不同体型
     */
    populateRandom(speciesList, stacksById, count) {
      this.clear();
      const n = clamp(Math.round(count || 12), 1, Math.min(40, speciesList.length));
      const buckets = { top: [], mid: [], bottom: [] };
      for (let i = 0; i < speciesList.length; i++) {
        const sp = speciesList[i];
        const st = stacksById ? stacksById[sp.id] : null;
        if (!st) continue;
        const p = deriveSpeciesProfile(sp, st);
        buckets[p.waterLayer].push({ sp, st, p });
      }
      const shuffle = (arr) => {
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(this.rng() * (i + 1));
          const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
        }
      };
      shuffle(buckets.top);
      shuffle(buckets.mid);
      shuffle(buckets.bottom);

      const nTop = Math.max(1, Math.round(n * 0.25));
      const nBot = Math.max(1, Math.round(n * 0.25));
      const nMid = Math.max(1, n - nTop - nBot);

      const picked = [];
      const take = (arr, k) => {
        for (let i = 0; i < k && i < arr.length; i++) picked.push(arr[i]);
      };
      take(buckets.top, nTop);
      take(buckets.mid, nMid);
      take(buckets.bottom, nBot);

      // 不足时从剩余池补齐
      if (picked.length < n) {
        const used = new Set(picked.map((x) => x.sp.id));
        const rest = [];
        for (const key of ["mid", "top", "bottom"]) {
          for (const item of buckets[key]) if (!used.has(item.sp.id)) rest.push(item);
        }
        shuffle(rest);
        for (let i = 0; i < rest.length && picked.length < n; i++) picked.push(rest[i]);
      }

      for (let i = 0; i < picked.length; i++) {
        this.addFish(picked[i].sp, picked[i].st);
      }
      return this.getSnapshot();
    }

    _transitionState(f) {
      const r = this.rng();
      const prev = f.state;
      if (prev === STATES.BURST) {
        // 冲刺后必然自然进入滑行
        f.state = STATES.GLIDE;
        f.stateTimer = 1.1 + this.rng() * 1.5;
      } else if (prev === STATES.GLIDE) {
        if (r < 0.28) {
          f.state = STATES.HOVER;
          f.stateTimer = 1.5 + this.rng() * 2.2;
        } else {
          f.state = STATES.CRUISE;
          f.stateTimer = 2.6 + this.rng() * 4.2;
        }
      } else if (prev === STATES.HOVER) {
        if (r < 0.24) {
          f.state = STATES.BURST;
          f.stateTimer = 0.65 + this.rng() * 0.65;
        } else {
          f.state = STATES.CRUISE;
          f.stateTimer = 2.4 + this.rng() * 3.8;
        }
      } else if (prev === STATES.TURN) {
        f.state = STATES.CRUISE;
        f.stateTimer = 2.2 + this.rng() * 3.6;
      } else {
        // 从 CRUISE 随机切换
        if (r < 0.24) {
          f.state = STATES.BURST;
          f.stateTimer = 0.65 + this.rng() * 0.75;
        } else if (r < 0.44) {
          f.state = STATES.GLIDE;
          f.stateTimer = 1.1 + this.rng() * 1.6;
        } else if (r < 0.66) {
          f.state = STATES.HOVER;
          f.stateTimer = 1.4 + this.rng() * 2.4;
        } else {
          f.state = STATES.CRUISE;
          f.stateTimer = 2.5 + this.rng() * 4.0;
        }
      }
      // 偶尔更新目标水深
      const minY = this.height * f.profile.minYFrac;
      const maxY = this.height * f.profile.maxYFrac;
      f.targetY = lerp(minY, maxY, this.rng());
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

        // 1. 状态机计时与切换
        f.stateTimer -= effDt;
        if (f.stateTimer <= 0) {
          this._transitionState(f);
        }

        // 2. Perlin 噪声驱动平滑巡航微调
        const nYaw = this.noise(f.noiseSeed + this.time * 0.22, i * 1.73 + 0.5);
        const nY = this.noise(f.noiseSeed + 31.7 + this.time * 0.18, i * 2.11 + 3.3);
        let steerX = Math.cos(f.yaw + nYaw * 0.45);
        let steerZ = Math.sin(f.yaw + nYaw * 0.45);
        let steerY = (f.targetY - f.y) * 0.012 + nY * 0.28;

        // 3. 软边界提前转向（左右壁 / 前后玻璃 / 水面与缸底）
        const marginX = clamp(Math.max(105, p.avoidRadius * 2.3), 90, this.width * 0.28);
        const marginZ = clamp(Math.max(48, this.depth * 0.18), 36, this.depth * 0.3);
        let wallUrgency = 0;

        if (f.x < marginX) {
          const u = clamp((marginX - f.x) / marginX, 0, 1);
          steerX += (1.8 + u * 3.8);
          wallUrgency = Math.max(wallUrgency, u);
        } else if (f.x > this.width - marginX) {
          const u = clamp((f.x - (this.width - marginX)) / marginX, 0, 1);
          steerX -= (1.8 + u * 3.8);
          wallUrgency = Math.max(wallUrgency, u);
        }

        if (f.z < marginZ) {
          const u = clamp((marginZ - f.z) / marginZ, 0, 1);
          steerZ += (1.4 + u * 3.0);
          wallUrgency = Math.max(wallUrgency, u * 0.8);
        } else if (f.z > this.depth - marginZ) {
          const u = clamp((f.z - (this.depth - marginZ)) / marginZ, 0, 1);
          steerZ -= (1.4 + u * 3.0);
          wallUrgency = Math.max(wallUrgency, u * 0.8);
        }

        // 水层约束 + 水面/沙底提前缓冲
        const layerMinY = this.height * p.minYFrac;
        const layerMaxY = this.height * p.maxYFrac;
        if (f.y < layerMinY) {
          steerY += clamp((layerMinY - f.y) / 60, 0, 1) * 1.4;
        } else if (f.y > layerMaxY) {
          steerY -= clamp((f.y - layerMaxY) / 60, 0, 1) * 1.4;
        }

        // 4. 鱼间防穿模分离 + 同种聚群（对齐 + 柔和聚合）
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

          if (dist < minDist * 0.65 && i < j) {
            overlapPairs++;
          }

          if (dist < minDist * 1.35) {
            const push = Math.pow(clamp((minDist * 1.35 - dist) / (minDist * 1.35), 0, 1), 1.4);
            const inv = 1 / dist;
            sepX += dx * inv * push * 3.6;
            sepY += dy * inv * push * 2.2;
            sepZ += dz * inv * push * 2.8;
            avoidUrgency = Math.max(avoidUrgency, push);

            // 过近时附加温和的防穿模位置分离，杜绝重叠
            if (dist < minDist * 0.78) {
              const corr = (minDist * 0.78 - dist) * 0.14;
              f.x += dx * inv * corr;
              f.y += dy * inv * corr * 0.6;
              f.z += dz * inv * corr * 0.7;
            }
          }

          // 同种聚群跟游
          const schoolR = 260;
          if (o.speciesId === f.speciesId && dist > minDist * 1.15 && dist < schoolR) {
            cohX += o.x;
            cohY += o.y;
            cohZ += o.z;
            aliX += Math.cos(o.yaw);
            aliZ += Math.sin(o.yaw);
            schoolCount++;
          }
        }

        steerX += sepX;
        steerY += sepY;
        steerZ += sepZ;

        if (schoolCount > 0 && wallUrgency < 0.35 && avoidUrgency < 0.35) {
          const cx = cohX / schoolCount - f.x;
          const cy = cohY / schoolCount - f.y;
          const cz = cohZ / schoolCount - f.z;
          const cLen = Math.hypot(cx, cz) || 1;
          const w = p.schoolAffinity * 0.75;
          steerX += (cx / cLen) * w * 0.65 + (aliX / schoolCount) * w * 0.9;
          steerZ += (cz / cLen) * w * 0.65 + (aliZ / schoolCount) * w * 0.9;
          steerY += clamp(cy / 90, -0.5, 0.5) * w * 0.5;
        }

        // 5. 平滑角速度转向（有限最大转向率，绝不突然折返）
        const desiredYaw = Math.atan2(steerZ, steerX);
        const yawDiff = wrapAngle(desiredYaw - f.yaw);

        // 若需要明显转向且当前不在冲刺，自动切入 TURN 状态
        if ((wallUrgency > 0.25 || avoidUrgency > 0.45 || Math.abs(yawDiff) > 0.62) && f.state !== STATES.BURST) {
          if (f.state !== STATES.TURN) {
            f.state = STATES.TURN;
            f.stateTimer = Math.max(0.55, Math.min(1.4, Math.abs(yawDiff) / p.turnRate + 0.35));
          }
        }

        const maxTurn = p.turnRate * (wallUrgency > 0.55 ? 1.45 : 1.0);
        const desiredYawVel = clamp(yawDiff * 2.4, -maxTurn, maxTurn);
        f.yawVel = lerp(f.yawVel, desiredYawVel, clamp(effDt * 6.5, 0, 1));
        f.yaw = wrapAngle(f.yaw + f.yawVel * effDt);

        // 6. 按状态设定目标速度（加速冲刺 / 减速滑行 / 悬停 / 巡游 / 转向）
        let targetSpeed = p.baseSpeed;
        let speedLerp = 2.6;
        if (f.state === STATES.BURST) {
          targetSpeed = p.baseSpeed * p.burstMult;
          speedLerp = 5.5;
        } else if (f.state === STATES.GLIDE) {
          targetSpeed = p.baseSpeed * 0.46;
          speedLerp = 1.6;
        } else if (f.state === STATES.HOVER) {
          targetSpeed = p.baseSpeed * 0.14;
          speedLerp = 3.2;
        } else if (f.state === STATES.TURN) {
          targetSpeed = p.baseSpeed * 0.78;
          speedLerp = 2.8;
        }
        f.targetSpeed = targetSpeed;
        f.speed = lerp(f.speed, targetSpeed, clamp(effDt * speedLerp, 0, 1));

        // 7. 速度向量严格对齐 yaw（确保鱼头朝向与游动方向完全一致）
        const horizSpeed = Math.max(4, f.speed);
        f.vx = Math.cos(f.yaw) * horizSpeed;
        f.vz = Math.sin(f.yaw) * horizSpeed;
        const targetVy = clamp(steerY * p.baseSpeed * 0.42, -p.baseSpeed * 0.38, p.baseSpeed * 0.38);
        f.vy = lerp(f.vy, targetVy, clamp(effDt * 3.0, 0, 1));

        // 更新位置并施加硬安全护栏（防止极端数值越界）
        f.x += f.vx * effDt;
        f.y += f.vy * effDt;
        f.z += f.vz * effDt;

        const padX = Math.max(24, p.avoidRadius * 0.55);
        f.x = clamp(f.x, padX, this.width - padX);
        f.y = clamp(f.y, this.height * 0.09, this.height * 0.91);
        f.z = clamp(f.z, 18, this.depth - 18);

        // 俯仰角 pitch（抬头/低头）与轻微横滚 roll
        const targetPitch = clamp(Math.atan2(-f.vy, Math.max(20, horizSpeed)), -0.34, 0.34);
        f.pitch = lerp(f.pitch, targetPitch, clamp(effDt * 4.5, 0, 1));
        f.roll = lerp(f.roll, clamp(-f.yawVel * 0.12, -0.22, 0.22), clamp(effDt * 4.5, 0, 1));

        // 8. 身体行波摆动与胸鳍划水参数（与速度、状态、转向严格挂钩）
        const speedRatio = f.speed / Math.max(15, p.baseSpeed);
        let targetWaveAmp = p.waveAmp * clamp(0.45 + speedRatio * 0.65, 0.25, 1.8);
        let waveFreqEff = p.waveFreq * clamp(0.55 + speedRatio * 0.62, 0.35, 2.1);

        if (f.state === STATES.BURST) {
          targetWaveAmp = p.waveAmp * 1.55;
          waveFreqEff = p.waveFreq * 1.85;
        } else if (f.state === STATES.GLIDE) {
          targetWaveAmp = p.waveAmp * 0.26;
          waveFreqEff = p.waveFreq * 0.48;
        } else if (f.state === STATES.HOVER) {
          targetWaveAmp = p.waveAmp * 0.38;
          waveFreqEff = p.waveFreq * 0.72;
        }
        if (!p.canBend) targetWaveAmp *= 0.2;

        f.waveAmp = lerp(f.waveAmp, targetWaveAmp, clamp(effDt * 5.0, 0, 1));
        f.wavePhase = (f.wavePhase + waveFreqEff * effDt * Math.PI * 2 * 0.38) % (Math.PI * 200);

        // 转向弯曲度（向弯道内侧弯曲）
        const targetTurnBend = p.canBend ? clamp(f.yawVel / Math.max(0.5, p.turnRate), -1.25, 1.25) : 0;
        f.turnBend = lerp(f.turnBend, targetTurnBend, clamp(effDt * 6.0, 0, 1));

        // 胸鳍划水：悬停时进入高频小幅划动，滑行/冲刺时收拢
        let pecFreqEff = p.pectoralFreq;
        let targetPecAmp = 0.45;
        if (f.state === STATES.HOVER) {
          pecFreqEff = p.pectoralFreq * 2.35;
          targetPecAmp = 0.92;
        } else if (f.state === STATES.TURN) {
          pecFreqEff = p.pectoralFreq * 1.45;
          targetPecAmp = 0.70;
        } else if (f.state === STATES.BURST || f.state === STATES.GLIDE) {
          pecFreqEff = p.pectoralFreq * 0.65;
          targetPecAmp = 0.20;
        }
        f.pectoralAmp = lerp(f.pectoralAmp, targetPecAmp, clamp(effDt * 5.5, 0, 1));
        f.pectoralPhase = (f.pectoralPhase + pecFreqEff * effDt * Math.PI * 2 * 0.45) % (Math.PI * 200);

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
        out[i] = {
          id: f.id,
          speciesId: f.speciesId,
          name: f.name,
          group: f.profile.group,
          water: f.profile.water,
          conservation: f.profile.conservation,
          lenCm: f.profile.lenCm,
          state: f.state,
          stateLabel: STATE_LABELS[f.state] || f.state,
          waterLayer: f.profile.waterLayer,
          layerLabel: LAYER_LABELS[f.profile.waterLayer] || f.profile.waterLayer,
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
          sizeScale: f.profile.sizeScale,
          wavePhase: f.wavePhase,
          waveAmp: f.waveAmp,
          turnBend: f.turnBend,
          pectoralPhase: f.pectoralPhase,
          pectoralAmp: f.pectoralAmp,
          bodyLenPx: f.profile.bodyLenPx,
          avoidRadius: f.profile.avoidRadius,
          canBend: f.profile.canBend,
        };
      }
      return out;
    }
  }

  return {
    STATES,
    STATE_LABELS,
    LAYER_LABELS,
    createRng,
    createPerlin,
    deriveSpeciesProfile,
    SwimEngine,
  };
});
