// 鱼册 · 60fps 全屏像素堆叠生态浴缸渲染器
// 严格复用 YUCE_STACKS 原始切片（不重画），严格等比缩放（不拉伸、不压扁）
(function () {
  "use strict";

  const EngineMod = window.YuceSwimEngine;
  const ALL_SPECIES = [].concat(window.YUCE_SPECIES || [], window.YUCE_SPECIES_EXTRA || []);
  const SPECIES_BY_ID = Object.create(null);
  ALL_SPECIES.forEach((s) => { SPECIES_BY_ID[s.id] = s; });
  const STACK_BY_ID = window.YUCE_STACK_BY_ID || Object.create(null);

  const canvas = document.getElementById("tank");
  const ctx = canvas.getContext("2d", { alpha: false });

  // DOM 控件
  const elFps = document.getElementById("fpsVal");
  const elCount = document.getElementById("fishCountBadge");
  const btnShuffle = document.getElementById("btnShuffle");
  const btnToggleCtrl = document.getElementById("btnToggleCtrl");
  const ctrlBar = document.getElementById("ctrlBar");
  const rngCount = document.getElementById("rngCount");
  const valCount = document.getElementById("valCount");
  const rngSpeed = document.getElementById("rngSpeed");
  const valSpeed = document.getElementById("valSpeed");
  const searchInput = document.getElementById("speciesSearch");
  const searchDropdown = document.getElementById("searchDropdown");

  const fishCard = document.getElementById("fishCard");
  const cardName = document.getElementById("cardName");
  const cardTags = document.getElementById("cardTags");
  const cardMeta = document.getElementById("cardMeta");
  const btnCardClose = document.getElementById("btnCardClose");
  const btnAddSame = document.getElementById("btnAddSame");

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  // 游动引擎实例（与渲染完全解耦）
  const engine = new EngineMod.SwimEngine({
    width: viewW,
    height: viewH,
    depth: 360,
    speedScale: 1.0,
    seed: (Date.now() & 0xffff) ^ 0x2026,
  });

  // 暴露调试与验收句柄
  window.YuceAquarium = {
    engine,
    allSpecies: ALL_SPECIES,
    getMetrics: () => ({
      fps: currentFps,
      avgRenderMs: +avgRenderMs.toFixed(2),
      fishCount: engine.fish.length,
      overlapPairs: engine.stats.overlapPairs,
      hitBoxes: lastHitBoxes,
    }),
    addSpeciesById: (id) => spawnSpeciesById(id),
    selectFishById: (id) => { selectedFishId = id; },
  };

  // ---------- 1. 切片离屏预烘焙（绝不重画，直接读取 YUCE_STACKS 体素） ----------
  const bakedCache = new Map();

  function hexToRgb(h) {
    h = h.replace("#", "");
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  function bakeSpecies(speciesId) {
    if (bakedCache.has(speciesId)) return bakedCache.get(speciesId);
    const st = STACK_BY_ID[speciesId];
    if (!st) return null;

    const W = st.width, H = st.height, L = st.layers;
    const layerStep = typeof st.layerStep === "number" && st.layerStep > 0 ? st.layerStep : 1.0;
    const pal = Object.create(null);
    for (const k of Object.keys(st.palette)) {
      pal[k] = st.palette[k] ? hexToRgb(st.palette[k]) : null;
    }

    // 计算紧凑包围盒
    let minX = W, maxX = -1, minY = H, maxY = -1;
    for (let z = 0; z < L; z++) {
      const sl = st.slices[z];
      for (let y = 0; y < H; y++) {
        const row = sl[y];
        for (let x = 0; x < W; x++) {
          const ch = row[x];
          if (ch !== "." && pal[ch]) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
    }
    if (maxX < minX) { minX = 0; maxX = W - 1; minY = 0; maxY = H - 1; }
    const extX = maxX - minX + 1;
    const extY = maxY - minY + 1;
    const pad = 1;
    const cw = extX + pad * 2;
    const chH = extY + pad * 2;
    const midY = (extY - 1) * 0.5;

    const layers = new Array(L);
    for (let z = 0; z < L; z++) {
      const sl = st.slices[z];
      const shade = 0.88 + 0.18 * (z / Math.max(1, L - 1));

      const bodyC = document.createElement("canvas");
      bodyC.width = cw;
      bodyC.height = chH;
      const bctx = bodyC.getContext("2d");
      const bImg = bctx.createImageData(cw, chH);
      const bd = bImg.data;

      let hasPec = false;
      const pecPixels = [];
      const inPecZ = z >= Math.floor(L * 0.14) && z <= Math.ceil(L * 0.52);

      // 填充体素，并识别胸鳍区域像素（仅分离现有体素，绝不重画）
      const solidGrid = new Uint8Array(extX * extY);
      for (let y = 0; y < extY; y++) {
        const row = sl[minY + y];
        for (let x = 0; x < extX; x++) {
          const cChar = row[minX + x];
          const rgb = cChar !== "." ? pal[cChar] : null;
          if (!rgb) continue;
          solidGrid[y * extX + x] = 1;

          // 判断是否属于胸鳍外缘区域（头在右侧 x=extX-1，胸鳍位于 x ∈ 0.52..0.75、外侧 |y-midY| > 0.30*extY）
          const xNorm = x / Math.max(1, extX - 1);
          const yOffNorm = Math.abs(y - midY) / Math.max(1, extY * 0.5);
          if (inPecZ && extY >= 10 && xNorm >= 0.52 && xNorm <= 0.76 && yOffNorm >= 0.62) {
            hasPec = true;
            pecPixels.push([x + pad, y + pad, rgb]);
            continue;
          }

          const o = ((y + pad) * cw + (x + pad)) * 4;
          bd[o] = Math.min(255, Math.round(rgb[0] * shade));
          bd[o + 1] = Math.min(255, Math.round(rgb[1] * shade));
          bd[o + 2] = Math.min(255, Math.round(rgb[2] * shade));
          bd[o + 3] = 255;
        }
      }

      // 对外露边缘加极细微的深色体素描边（增强水体中轮廓锐度）
      for (let y = 0; y < extY; y++) {
        for (let x = 0; x < extX; x++) {
          if (!solidGrid[y * extX + x]) continue;
          const isEdge =
            x === 0 || x === extX - 1 || y === 0 || y === extY - 1 ||
            !solidGrid[y * extX + (x - 1)] || !solidGrid[y * extX + (x + 1)] ||
            !solidGrid[(y - 1) * extX + x] || !solidGrid[(y + 1) * extX + x];
          if (isEdge) {
            const o = ((y + pad) * cw + (x + pad)) * 4;
            if (bd[o + 3] > 0) {
              bd[o] = Math.round(bd[o] * 0.84);
              bd[o + 1] = Math.round(bd[o + 1] * 0.84);
              bd[o + 2] = Math.round(bd[o + 2] * 0.84);
            }
          }
        }
      }
      bctx.putImageData(bImg, 0, 0);

      let pecC = null;
      if (hasPec) {
        pecC = document.createElement("canvas");
        pecC.width = cw;
        pecC.height = chH;
        const pctx = pecC.getContext("2d");
        const pImg = pctx.createImageData(cw, chH);
        const pd = pImg.data;
        for (let i = 0; i < pecPixels.length; i++) {
          const [px, py, rgb] = pecPixels[i];
          const o = (py * cw + px) * 4;
          pd[o] = Math.min(255, Math.round(rgb[0] * shade));
          pd[o + 1] = Math.min(255, Math.round(rgb[1] * shade));
          pd[o + 2] = Math.min(255, Math.round(rgb[2] * shade));
          pd[o + 3] = 255;
        }
        pctx.putImageData(pImg, 0, 0);
      }

      layers[z] = { body: bodyC, pec: pecC };
    }

    const vertSpan = L * layerStep;
    const maxSpan = Math.max(extX, vertSpan, 30);
    const out = {
      id: speciesId,
      extX,
      extY,
      cw,
      ch: chH,
      L,
      layerStep,
      vertSpan,
      maxSpan,
      layers,
    };
    bakedCache.set(speciesId, out);
    return out;
  }

  // ---------- 2. 生态浴缸环境元素（沙石、水草、气泡、斜射光线） ----------
  let pebbles = [];
  let plantsBack = [];
  let plantsFront = [];
  let bubbles = [];
  let rays = [];

  function initEnvironment() {
    const rng = EngineMod.createRng(8848);
    // 鹅卵石
    pebbles = [];
    const pebbleCount = Math.max(18, Math.round(viewW / 62));
    const stoneColors = ["#b7a98d", "#9e937d", "#888c86", "#c6b798", "#7d888c"];
    for (let i = 0; i < pebbleCount; i++) {
      const x = rng() * viewW;
      const rx = 10 + rng() * 26;
      const ry = rx * (0.42 + rng() * 0.25);
      pebbles.push({
        x,
        yOff: 6 + rng() * 28,
        rx,
        ry,
        rot: (rng() - 0.5) * 0.35,
        color: stoneColors[Math.floor(rng() * stoneColors.length)],
      });
    }

    // 水草丛（背景层 + 少量前景层）
    plantsBack = [];
    plantsFront = [];
    const clusters = Math.max(7, Math.round(viewW / 165));
    for (let c = 0; c < clusters; c++) {
      const baseX = (c + 0.25 + rng() * 0.55) * (viewW / clusters);
      const isFront = c % 3 === 1;
      const stems = 3 + Math.floor(rng() * 4);
      for (let s = 0; s < stems; s++) {
        const plant = {
          x: baseX + (rng() - 0.5) * 46,
          height: (isFront ? 65 : 105) + rng() * (isFront ? 70 : 120),
          width: 6 + rng() * 6,
          phase: rng() * Math.PI * 2,
          speed: 0.9 + rng() * 0.7,
          hue: 128 + rng() * 34,
          light: isFront ? 36 + rng() * 10 : 30 + rng() * 10,
          segments: 7,
        };
        if (isFront) plantsFront.push(plant);
        else plantsBack.push(plant);
      }
    }

    // 气泡
    bubbles = [];
    const bubbleCount = 38;
    for (let i = 0; i < bubbleCount; i++) {
      bubbles.push(makeBubble(rng, true));
    }

    // 斜射丁达尔光线
    rays = [];
    for (let i = 0; i < 5; i++) {
      rays.push({
        xFrac: 0.12 + i * 0.19 + (rng() - 0.5) * 0.05,
        width: 75 + rng() * 95,
        slant: 140 + rng() * 80,
        phase: rng() * Math.PI * 2,
        speed: 0.35 + rng() * 0.25,
        alpha: 0.065 + rng() * 0.05,
      });
    }
  }

  function makeBubble(rngFn, randomY) {
    const r = rngFn || Math.random;
    return {
      x: r() * viewW,
      y: randomY ? viewH * (0.1 + r() * 0.85) : viewH * (0.88 + r() * 0.08),
      radius: 1.8 + r() * 4.8,
      vy: 26 + r() * 44,
      wobbleAmp: 4 + r() * 10,
      wobbleFreq: 1.5 + r() * 2.2,
      phase: r() * Math.PI * 2,
    };
  }

  function sandYAt(x) {
    return EngineMod.sandSurfaceY(x, viewH);
  }

  function drawWaterBackground(t) {
    // 淡蓝清澈水体渐变
    const grad = ctx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0.0, "#bcecf8");
    grad.addColorStop(0.12, "#8ad4ec");
    grad.addColorStop(0.48, "#4ea5cf");
    grad.addColorStop(0.84, "#2d759f");
    grad.addColorStop(1.0, "#1f587c");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    // 水面斜射光线（丁达尔光束）
    ctx.save();
    for (let i = 0; i < rays.length; i++) {
      const ray = rays[i];
      const sway = Math.sin(t * ray.speed + ray.phase) * 28;
      const topX = viewW * ray.xFrac + sway;
      const botX = topX + ray.slant;
      const g = ctx.createLinearGradient(topX, 0, botX, viewH * 0.88);
      const a = ray.alpha * (0.82 + 0.18 * Math.sin(t * ray.speed * 1.3 + ray.phase));
      g.addColorStop(0, "rgba(240, 253, 255, " + (a * 1.9).toFixed(3) + ")");
      g.addColorStop(0.45, "rgba(210, 248, 255, " + a.toFixed(3) + ")");
      g.addColorStop(1, "rgba(180, 238, 255, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(topX - ray.width * 0.45, 0);
      ctx.lineTo(topX + ray.width * 0.45, 0);
      ctx.lineTo(botX + ray.width * 0.95, viewH * 0.9);
      ctx.lineTo(botX - ray.width * 0.35, viewH * 0.9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 顶部微动水面波纹高光
    ctx.save();
    const surfGrad = ctx.createLinearGradient(0, 0, 0, viewH * 0.085);
    surfGrad.addColorStop(0, "rgba(245, 254, 255, 0.72)");
    surfGrad.addColorStop(0.55, "rgba(205, 245, 255, 0.28)");
    surfGrad.addColorStop(1, "rgba(180, 236, 255, 0)");
    ctx.fillStyle = surfGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(viewW, 0);
    for (let x = viewW; x >= 0; x -= 24) {
      const sy = viewH * 0.048 + Math.sin(x * 0.015 + t * 1.9) * 5 + Math.cos(x * 0.028 - t * 1.3) * 3;
      ctx.lineTo(x, sy);
    }
    ctx.closePath();
    ctx.fill();

    // 细亮水面反光线条
    ctx.strokeStyle = "rgba(255, 255, 255, 0.48)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= viewW; x += 20) {
      const sy = viewH * 0.044 + Math.sin(x * 0.016 + t * 2.1) * 4;
      if (x === 0) ctx.moveTo(x, sy);
      else ctx.lineTo(x, sy);
    }
    ctx.lineTo(viewW, viewH * 0.044 + Math.sin(viewW * 0.016 + t * 2.1) * 4);
    ctx.stroke();
    ctx.restore();
  }

  function drawPlantList(list, t) {
    ctx.save();
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const baseY = sandYAt(p.x) + 8;
      const segH = p.height / p.segments;
      ctx.beginPath();
      ctx.moveTo(p.x - p.width * 0.45, baseY);
      const ptsL = [];
      const ptsR = [];
      for (let s = 1; s <= p.segments; s++) {
        const frac = s / p.segments;
        const sway = Math.sin(t * p.speed + p.phase - frac * 1.8) * (16 * frac * frac);
        const cx = p.x + sway;
        const cy = baseY - s * segH;
        const halfW = p.width * 0.5 * (1 - frac * 0.72);
        ptsL.push([cx - halfW, cy]);
        ptsR.push([cx + halfW, cy]);
      }
      for (let s = 0; s < ptsL.length; s++) ctx.lineTo(ptsL[s][0], ptsL[s][1]);
      for (let s = ptsR.length - 1; s >= 0; s--) ctx.lineTo(ptsR[s][0], ptsR[s][1]);
      ctx.lineTo(p.x + p.width * 0.45, baseY);
      ctx.closePath();

      const g = ctx.createLinearGradient(p.x, baseY, p.x, baseY - p.height);
      g.addColorStop(0, "hsl(" + p.hue + ", 42%, " + (p.light - 8) + "%)");
      g.addColorStop(1, "hsl(" + (p.hue + 10) + ", 54%, " + (p.light + 12) + "%)");
      ctx.fillStyle = g;
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSandbed(fishSnap) {
    // 远景沙丘层
    ctx.beginPath();
    ctx.moveTo(0, viewH);
    for (let x = 0; x <= viewW; x += 28) {
      ctx.lineTo(x, sandYAt(x) - 10 + Math.cos(x * 0.007) * 5);
    }
    ctx.lineTo(viewW, sandYAt(viewW) - 10 + Math.cos(viewW * 0.007) * 5);
    ctx.lineTo(viewW, viewH);
    ctx.closePath();
    ctx.fillStyle = "#c9ba96";
    ctx.fill();

    // 主前景沙床
    const sandGrad = ctx.createLinearGradient(0, viewH * 0.86, 0, viewH);
    sandGrad.addColorStop(0, "#e8dab6");
    sandGrad.addColorStop(0.45, "#d6c397");
    sandGrad.addColorStop(1, "#b7a073");
    ctx.beginPath();
    ctx.moveTo(0, viewH);
    for (let x = 0; x <= viewW; x += 24) {
      ctx.lineTo(x, sandYAt(x));
    }
    ctx.lineTo(viewW, sandYAt(viewW));
    ctx.lineTo(viewW, viewH);
    ctx.closePath();
    ctx.fillStyle = sandGrad;
    ctx.fill();

    // 缸底鹅卵石
    ctx.save();
    for (let i = 0; i < pebbles.length; i++) {
      const pb = pebbles[i];
      const py = sandYAt(pb.x) + pb.yOff;
      ctx.save();
      ctx.translate(pb.x, py);
      ctx.rotate(pb.rot);
      ctx.fillStyle = pb.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, pb.rx, pb.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
      ctx.beginPath();
      ctx.ellipse(-pb.rx * 0.22, -pb.ry * 0.28, pb.rx * 0.45, pb.ry * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // 鱼在缸底投射的柔和阴影
    ctx.save();
    for (let i = 0; i < fishSnap.length; i++) {
      const f = fishSnap[i];
      const sy = sandYAt(f.x) + 10 + (f.z / engine.depth) * 18;
      const distToFloor = Math.max(0, sy - f.y);
      const heightFactor = Math.max(0, 1 - distToFloor / (viewH * 0.85));
      if (heightFactor <= 0.05) continue;
      const alpha = 0.06 + heightFactor * 0.16;
      const rx = f.bodyLenPx * (0.36 + (1 - heightFactor) * 0.2);
      const ry = Math.max(4, rx * 0.22);
      ctx.fillStyle = "rgba(24, 55, 76, " + alpha.toFixed(3) + ")";
      ctx.beginPath();
      ctx.ellipse(f.x, Math.min(viewH - 6, sy), rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function updateAndDrawBubbles(dt, t) {
    ctx.save();
    for (let i = 0; i < bubbles.length; i++) {
      const b = bubbles[i];
      b.y -= b.vy * dt;
      if (b.y < viewH * 0.045) {
        bubbles[i] = makeBubble(Math.random, false);
        continue;
      }
      const bx = b.x + Math.sin(t * b.wobbleFreq + b.phase) * b.wobbleAmp;
      ctx.strokeStyle = "rgba(235, 252, 255, 0.56)";
      ctx.fillStyle = "rgba(220, 248, 255, 0.16)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(bx, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 气泡高光点
      ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
      ctx.beginPath();
      ctx.arc(bx - b.radius * 0.32, b.y - b.radius * 0.32, Math.max(0.8, b.radius * 0.26), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------- 3. 60fps Sprite-Stacking 实时渲染（严格等比，无拉伸压扁） ----------
  const CAM_PITCH = (22 * Math.PI) / 180;
  const SIN_P = Math.sin(CAM_PITCH);
  const COS_P = Math.cos(CAM_PITCH);

  let lastHitBoxes = [];
  let selectedFishId = null;

  function drawStackedFish(f, isSelected) {
    const baked = bakeSpecies(f.speciesId);
    if (!baked) return null;

    // 景深缩放：远小近大，严格等比！
    const zNorm = f.z / Math.max(1, engine.depth);
    const depthScale = 0.84 + zNorm * 0.28;
    const basePxScale = (94 * f.sizeScale) / baked.maxSpan;
    const pxScale = basePxScale * depthScale;

    const L = baked.L;
    const layerStep = baked.layerStep;
    const pulseX = f.pulseScaleX || 1.0;
    const pulseY = f.pulseScaleY || 1.0;
    const stepY = layerStep * COS_P * pxScale * pulseY;
    const subStamps = Math.max(1, Math.min(3, Math.ceil(stepY / 1.15)));

    const cw = baked.cw;
    const ch = baked.ch;
    const halfW = cw * 0.5;
    const halfH = ch * 0.5;

    const hasHorizWave = f.canBend && Math.abs(f.waveAmp) > 0.005;
    const hasVertWave = Math.abs(f.verticalWaveAmp || 0) > 0.01;
    const hasWingFlap = Math.abs(f.wingAmp || 0) > 0.05;
    const isGardenEel = f.locomotion === EngineMod.LOCOMOTION.GARDEN_EEL;
    const isSessile = f.locomotion === EngineMod.LOCOMOTION.SESSILE_SWAY;

    // 纵带数量：蛇形生物 8 条、常规行波/鲸豚上下打尾 6 条、刚体（蟹/螺/贝/龟/海马/水母）1 条绝不扭腰！
    const numStrips = hasHorizWave
      ? (f.locomotion === EngineMod.LOCOMOTION.EEL_ANGUILIFORM ? 8 : 6)
      : (hasVertWave ? 6 : 1);
    const stripW = cw / numStrips;

    const stripOffsetsY = new Float32Array(numStrips);     // 水平行波（体素单位，沿局部 Y）
    const stripOffsetsVert = new Float32Array(numStrips);  // 鲸豚/海兽/比目鱼上下打尾（屏幕像素单位）

    const waveK = f.waveK || 4.2;
    const headCut = f.waveHeadCut != null ? f.waveHeadCut : 0.16;
    const waveAmpVox = f.waveAmp * (baked.extX * 0.088);
    const turnBendVox = f.turnBend * (baked.extX * 0.135);
    const vertAmpPx = (f.verticalWaveAmp || 0) * (baked.extX * 0.085) * pxScale;

    for (let k = 0; k < numStrips; k++) {
      const s = 1 - (k + 0.5) / numStrips; // 0 = 头, 1 = 尾
      const sBody = Math.max(0, (s - headCut) / Math.max(0.1, 1 - headCut));
      if (hasHorizWave) {
        stripOffsetsY[k] =
          waveAmpVox * Math.pow(sBody, 1.55) * Math.sin(f.wavePhase - waveK * sBody) +
          turnBendVox * Math.pow(sBody, 1.45);
      }
      if (hasVertWave) {
        stripOffsetsVert[k] =
          vertAmpPx * Math.pow(sBody, 1.55) * Math.sin(f.verticalWavePhase - 3.8 * sBody);
      }
    }

    // 胸鳍/鳍肢划水微偏移（体素单位）
    const pecDx = Math.sin(f.pectoralPhase) * f.pectoralAmp * 1.6;
    const pecDy = Math.cos(f.pectoralPhase) * f.pectoralAmp * 2.0;

    // 俯仰角屏幕倾角
    const screenTilt = -f.pitch * Math.cos(f.yaw);

    // 估算投影包围盒（用于高亮圈、沙床贴合、命中拾取）
    const projW = (Math.abs(Math.cos(f.yaw)) * baked.extX + Math.abs(Math.sin(f.yaw)) * baked.extY) * pxScale * pulseX;
    const projH = (baked.vertSpan * COS_P + (Math.abs(Math.sin(f.yaw)) * baked.extX + Math.abs(Math.cos(f.yaw)) * baked.extY) * SIN_P) * pxScale * pulseY;

    // 计算绘制中心点：底栖锁定生物让底部稳稳贴合沙床表面；花园鳗按 buriedRatio 埋入沙中
    let drawY = f.y - (f.crawlBob || 0);
    const sandY = sandYAt(f.x);
    if (f.isBottomLocked && !isGardenEel) {
      drawY = sandY - projH * 0.36 - (f.crawlBob || 0);
    } else if (isGardenEel) {
      // 花园鳗切片本身是水平建模（头在+X、尾在-X），竖直旋转 -90° 后头朝上探出沙面、尾朝下埋进沙床
      const uprightH = baked.extX * pxScale;
      drawY = sandY - uprightH * (0.46 - (f.buriedRatio || 0.42) * 0.65);
    }

    ctx.save();
    // 花园鳗下半截自然裁切埋进沙床里
    if (isGardenEel) {
      ctx.beginPath();
      ctx.rect(0, 0, viewW, sandY + 4);
      ctx.clip();
    }

    ctx.translate(f.x, drawY);

    // 选中高亮柔和光圈
    if (isSelected) {
      ctx.save();
      ctx.strokeStyle = "rgba(180, 248, 255, 0.9)";
      ctx.fillStyle = "rgba(140, 236, 255, 0.15)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, projW * 0.62 + 10, projH * 0.62 + 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 固着生物 / 花园鳗以底部为支点随水流柔和摇曳
    if (isGardenEel) {
      const uprightH = baked.extX * pxScale;
      ctx.translate(0, uprightH * 0.42);
      ctx.rotate(-Math.PI * 0.5 + (f.swayAngle || 0));
      ctx.translate(0, -uprightH * 0.42);
    } else if (isSessile && Math.abs(f.swayAngle || 0) > 0.001) {
      ctx.translate(0, projH * 0.42);
      ctx.rotate(f.swayAngle);
      ctx.translate(0, -projH * 0.42);
    } else {
      ctx.rotate(screenTilt);
    }

    ctx.imageSmoothingEnabled = false;
    if (zNorm < 0.35) {
      ctx.globalAlpha = 0.85 + (zNorm / 0.35) * 0.15;
    }

    const midLayer = (L - 1) * 0.5;
    const wingStrips = 5;
    const wingStripH = ch / wingStrips;

    for (let z = 0; z < L; z++) {
      const layerObj = baked.layers[z];
      const baseLayerY = -(z - midLayer) * stepY;

      for (let stIdx = subStamps - 1; stIdx >= 0; stIdx--) {
        const yLayer = baseLayerY + (stIdx / subStamps) * stepY;

        if (hasWingFlap) {
          // 鳐/魟双翼上下扇动：沿局部 Y 分 5 条翼带，外翼缘上下波浪扇动
          for (let wy = 0; wy < wingStrips; wy++) {
            const wingNorm = Math.abs((wy + 0.5) / wingStrips - 0.5) * 2; // 0 中轴 → 1 翼尖
            const flapPx = Math.sin(f.wingPhase - wingNorm * 1.4) * f.wingAmp * Math.pow(wingNorm, 1.35) * baked.extY * 0.18 * pxScale;
            const sy = wy * wingStripH;
            const sh = wy === wingStrips - 1 ? ch - sy : wingStripH + 0.35;
            ctx.save();
            ctx.translate(0, yLayer + flapPx);
            ctx.scale(1, SIN_P);
            ctx.rotate(f.yaw);
            ctx.scale(pxScale * pulseX, pxScale * pulseX);
            ctx.drawImage(layerObj.body, 0, sy, cw, sh, -halfW, sy - halfH, cw, sh);
            ctx.restore();
          }
          continue;
        }

        if (hasVertWave && !hasHorizWave) {
          // 鲸豚/海兽/比目鱼：水平尾叶上下打尾（按纵带施加屏幕垂直位移）
          for (let k = 0; k < numStrips; k++) {
            const sx = k * stripW;
            const sw = k === numStrips - 1 ? cw - sx : stripW + 0.35;
            ctx.save();
            ctx.translate(0, yLayer + stripOffsetsVert[k]);
            ctx.scale(1, SIN_P);
            ctx.rotate(f.yaw);
            ctx.scale(pxScale * pulseX, pxScale * pulseX);
            ctx.drawImage(layerObj.body, sx, 0, sw, ch, sx - halfW, -halfH, sw, ch);
            ctx.restore();
          }
          if (stIdx === 0 && layerObj.pec) {
            ctx.save();
            ctx.translate(0, yLayer);
            ctx.scale(1, SIN_P);
            ctx.rotate(f.yaw);
            ctx.scale(pxScale * pulseX, pxScale * pulseX);
            ctx.drawImage(layerObj.pec, -halfW + pecDx, -halfH + pecDy);
            ctx.restore();
          }
          continue;
        }

        ctx.save();
        ctx.translate(0, yLayer);
        ctx.scale(1, SIN_P);
        ctx.rotate(f.yaw);
        ctx.scale(pxScale * pulseX, pxScale * pulseX);

        if (numStrips === 1) {
          // 刚体生物（龟/蟹/螺/贝/海马/水母/固着生物）：整片原样绘制，绝不扭曲！
          ctx.drawImage(layerObj.body, -halfW, -halfH);
        } else {
          // 鱼类 / 鳗类：头→尾行波左右摆尾 + 转向弯身
          for (let k = 0; k < numStrips; k++) {
            const sx = k * stripW;
            const sw = k === numStrips - 1 ? cw - sx : stripW + 0.35;
            ctx.drawImage(
              layerObj.body,
              sx, 0, sw, ch,
              sx - halfW, -halfH + stripOffsetsY[k], sw, ch
            );
          }
        }

        if (stIdx === 0 && layerObj.pec) {
          ctx.drawImage(layerObj.pec, -halfW + pecDx, -halfH + pecDy);
        }
        ctx.restore();
      }
    }

    ctx.restore();

    return {
      id: f.id,
      x: f.x,
      y: drawY,
      rx: Math.max(22, projW * 0.56),
      ry: Math.max(18, projH * 0.56),
      fish: f,
    };
  }

  // ---------- 4. 交互：点击选鱼、搜索加入、换一批、滑块 ----------
  function spawnSpeciesById(id) {
    const sp = SPECIES_BY_ID[id];
    const st = STACK_BY_ID[id];
    if (!sp || !st) return null;
    bakeSpecies(id);
    const agent = engine.addFish(sp, st);
    rngCount.value = String(Math.min(25, Math.max(5, engine.fish.length)));
    valCount.textContent = String(engine.fish.length);
    elCount.textContent = engine.fish.length + " 条鱼";
    return agent;
  }

  function repopulate(count) {
    selectedFishId = null;
    fishCard.classList.remove("open");
    engine.populateRandom(ALL_SPECIES, STACK_BY_ID, count);
    for (let i = 0; i < engine.fish.length; i++) {
      bakeSpecies(engine.fish[i].speciesId);
    }
    elCount.textContent = engine.fish.length + " 条鱼";
    valCount.textContent = String(engine.fish.length);
  }

  function adjustFishCount(targetCount) {
    targetCount = Math.max(5, Math.min(25, targetCount));
    valCount.textContent = String(targetCount);
    while (engine.fish.length > targetCount) {
      const removed = engine.fish.pop();
      if (removed && removed.id === selectedFishId) {
        selectedFishId = null;
        fishCard.classList.remove("open");
      }
    }
    if (engine.fish.length < targetCount) {
      const used = new Set(engine.fish.map((f) => f.speciesId));
      const pool = ALL_SPECIES.filter((s) => !used.has(s.id) && STACK_BY_ID[s.id]);
      while (engine.fish.length < targetCount && pool.length > 0) {
        const idx = Math.floor(Math.random() * pool.length);
        const sp = pool.splice(idx, 1)[0];
        bakeSpecies(sp.id);
        engine.addFish(sp, STACK_BY_ID[sp.id]);
      }
    }
    elCount.textContent = engine.fish.length + " 条鱼";
  }

  function updateFishCard(hit) {
    if (!hit) {
      fishCard.classList.remove("open");
      return;
    }
    const f = hit.fish;
    cardName.textContent = f.name;
    let tagsHtml =
      '<span class="fish-tag">' + f.group + '</span>' +
      '<span class="fish-tag">' + f.water + '</span>' +
      '<span class="fish-tag">' + f.layerLabel + '</span>' +
      '<span class="fish-tag">状态：' + f.stateLabel + '</span>';
    if (f.conservation) {
      tagsHtml += '<span class="fish-tag protect">科普观赏·保护物种</span>';
    }
    cardTags.innerHTML = tagsHtml;
    const lenTxt = Array.isArray(f.lenCm) ? f.lenCm[0] + "–" + f.lenCm[1] + " cm" : "未知";
    cardMeta.innerHTML =
      "运动方式：<b>" + (f.locomotionLabel || "行波摆尾游动") + "</b><br>" +
      "真实体长参考：<b>" + lenTxt + "</b>（缩放 " + f.sizeScale.toFixed(2) + "×）<br>" +
      "当前速率：" + Math.round(f.speed) + " px/s · 朝向 " + Math.round((f.yaw * 180) / Math.PI) + "°";

    // 将浮卡定位在鱼的附近且不超出屏幕
    const cardW = 248;
    const cardH = 188;
    let left = hit.x + hit.rx + 14;
    let top = hit.y - cardH * 0.5;
    if (left + cardW > viewW - 14) left = hit.x - hit.rx - cardW - 14;
    if (left < 14) left = 14;
    if (top < 64) top = 64;
    if (top + cardH > viewH - 16) top = viewH - cardH - 16;
    fishCard.style.left = Math.round(left) + "px";
    fishCard.style.top = Math.round(top) + "px";
    fishCard.classList.add("open");
  }

  canvas.addEventListener("click", (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    // 从近到远逆序拾取
    let found = null;
    for (let i = lastHitBoxes.length - 1; i >= 0; i--) {
      const hb = lastHitBoxes[i];
      const dx = (mx - hb.x) / (hb.rx + 8);
      const dy = (my - hb.y) / (hb.ry + 8);
      if (dx * dx + dy * dy <= 1.0) {
        found = hb;
        break;
      }
    }
    if (found) {
      selectedFishId = found.id;
      updateFishCard(found);
    } else {
      selectedFishId = null;
      fishCard.classList.remove("open");
    }
    searchDropdown.classList.remove("open");
  });

  btnCardClose.addEventListener("click", () => {
    selectedFishId = null;
    fishCard.classList.remove("open");
  });

  btnAddSame.addEventListener("click", () => {
    const sel = lastHitBoxes.find((h) => h.id === selectedFishId);
    if (sel) {
      spawnSpeciesById(sel.fish.speciesId);
    }
  });

  btnShuffle.addEventListener("click", () => {
    repopulate(Number(rngCount.value) || 12);
  });

  btnToggleCtrl.addEventListener("click", () => {
    const collapsed = ctrlBar.classList.toggle("collapsed");
    btnToggleCtrl.textContent = collapsed ? "展开控制" : "收起";
  });

  rngCount.addEventListener("input", () => {
    adjustFishCount(Number(rngCount.value));
  });

  rngSpeed.addEventListener("input", () => {
    const v = Number(rngSpeed.value);
    valSpeed.textContent = v.toFixed(1) + "×";
    engine.setSpeedScale(v);
  });

  // 中文模糊搜索全部 500 种并一键入缸
  function renderSearchList(query) {
    const q = (query || "").trim().toLowerCase();
    const matches = ALL_SPECIES.filter((s) => {
      if (!STACK_BY_ID[s.id]) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        (s.group || "").toLowerCase().includes(q) ||
        (s.water || "").toLowerCase().includes(q)
      );
    }).slice(0, 30);

    if (matches.length === 0) {
      searchDropdown.innerHTML = '<div style="padding:10px;color:#a8d5e8;font-size:12px;">未找到匹配鱼种</div>';
    } else {
      searchDropdown.innerHTML = matches
        .map((s) => {
          const len = Array.isArray(s.len) ? s.len[0] + "–" + s.len[1] + "cm" : "";
          return (
            '<button class="search-item" data-id="' + s.id + '">' +
            '<span>' + s.name + '</span>' +
            '<span class="sub">' + (s.group || "鱼类") + " · " + len + '</span>' +
            '</button>'
          );
        })
        .join("");
    }
    searchDropdown.classList.add("open");
  }

  searchInput.addEventListener("focus", () => renderSearchList(searchInput.value));
  searchInput.addEventListener("input", () => renderSearchList(searchInput.value));
  searchDropdown.addEventListener("click", (e) => {
    const btn = e.target.closest(".search-item");
    if (!btn) return;
    const id = btn.getAttribute("data-id");
    const agent = spawnSpeciesById(id);
    if (agent) {
      selectedFishId = agent.id;
    }
    searchInput.value = "";
    searchDropdown.classList.remove("open");
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".search-wrap")) {
      searchDropdown.classList.remove("open");
    }
  });

  // ---------- 5. 自适应尺寸与 60fps 主循环 ----------
  function resize() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    engine.resize(viewW, viewH, 360);
    initEnvironment();
  }
  window.addEventListener("resize", resize);

  let lastTs = performance.now();
  let fpsFrames = 0;
  let fpsTimer = 0;
  let currentFps = 60;
  let avgRenderMs = 2.0;

  function frame(now) {
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;

    const t0 = performance.now();
    const snap = engine.step(rawDt);

    // 1. 水体 + 光线 + 水面
    drawWaterBackground(engine.time);
    // 2. 背景水草
    drawPlantList(plantsBack, engine.time);
    // 3. 沙石缸底 + 鱼游动阴影
    drawSandbed(snap);
    // 4. 按景深 z 从远到近排序绘制全部像素堆叠鱼
    snap.sort((a, b) => a.z - b.z);
    const hitBoxes = [];
    let selectedHit = null;
    for (let i = 0; i < snap.length; i++) {
      const f = snap[i];
      const isSel = f.id === selectedFishId;
      const hb = drawStackedFish(f, isSel);
      if (hb) {
        hitBoxes.push(hb);
        if (isSel) selectedHit = hb;
      }
    }
    lastHitBoxes = hitBoxes;

    // 5. 前景水草 + 上升气泡
    drawPlantList(plantsFront, engine.time);
    updateAndDrawBubbles(rawDt, engine.time);

    // 若选中了某条鱼，实时刷新状态浮卡
    if (selectedHit) {
      updateFishCard(selectedHit);
    }

    const renderMs = performance.now() - t0;
    avgRenderMs = avgRenderMs * 0.9 + renderMs * 0.1;

    fpsFrames++;
    fpsTimer += rawDt;
    if (fpsTimer >= 0.5) {
      currentFps = Math.round(fpsFrames / fpsTimer);
      elFps.textContent = currentFps + " FPS";
      fpsFrames = 0;
      fpsTimer = 0;
    }

    requestAnimationFrame(frame);
  }

  // 启动
  resize();
  repopulate(12);
  requestAnimationFrame(frame);
})();
