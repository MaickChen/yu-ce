// 鱼册 · 60fps 全屏像素堆叠生态浴缸渲染器
// 严格复用 YUCE_STACKS 原始切片（不重画），严格等比缩放（不拉伸、不压扁）
(function () {
  "use strict";

  const EngineMod = window.YuceSwimEngine;
  const SPECIES_BY_ID = Object.create(null);
  const ALL_SPECIES = [];
  [].concat(window.YUCE_SPECIES || [], window.YUCE_SPECIES_EXTRA || []).forEach((s) => {
    if (!s || !s.id || SPECIES_BY_ID[s.id]) return;
    SPECIES_BY_ID[s.id] = s;
    ALL_SPECIES.push(s);
  });
  const STACK_BY_ID = window.YUCE_STACK_BY_ID || Object.create(null);

  const canvas = document.getElementById("tank");
  const ctx = canvas.getContext("2d", { alpha: false });
  const mainCtx = ctx;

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

  function hexToRgba(h) {
    h = String(h).replace("#", "");
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const a = h.length >= 8 ? parseInt(h.slice(6, 8), 16) : 255;
    return [r, g, b, a];
  }

  function compStackAlpha(aByte, stamps) {
    const a = Math.max(0, Math.min(1, aByte / 255));
    return Math.round(255 * (1 - Math.pow(1 - a, 1 / Math.max(1, stamps))));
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
    // 若物种携带独立鱼鳍数据 (st.fins)，把静态中线鳍（背/尾/臀/腹）纳入包围盒
    const finData = st.fins && st.fins.palette ? st.fins : null;
    const finPal = finData ? Object.create(null) : null;
    const staticFinParts = [];
    if (finData) {
      for (const k of Object.keys(finData.palette)) {
        finPal[k] = finData.palette[k] ? hexToRgba(finData.palette[k]) : null;
      }
      const isFlutterDorsal = !!(finData.dorsal && finData.dorsal.flutter);
      for (const partName of ["dorsal", "caudal", "anal", "pelvic"]) {
        if (partName === "dorsal" && isFlutterDorsal) continue;
        const part = finData[partName];
        if (!part || !Array.isArray(part.layers) || !part.layers.length) continue;
        staticFinParts.push(part);
        for (const fl of part.layers) {
          if (fl.z < 0 || fl.z >= L) continue;
          for (let ry = 0; ry < fl.rows.length; ry++) {
            const rstr = fl.rows[ry];
            for (let rx = 0; rx < rstr.length; rx++) {
              const ch = rstr[rx];
              if (ch === "." || !finPal[ch]) continue;
              const fx = fl.x0 + rx, fy = fl.y0 + ry;
              if (fx < minX) minX = fx;
              if (fx > maxX) maxX = fx;
              if (fy < minY) minY = fy;
              if (fy > maxY) maxY = fy;
            }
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
    const sliceArea = extX * extY;

    // 预构建 3D 实体网格，用于精确区分顶面高光、侧面背腹立体明暗与外部 1px 色调描边（仅入缸运行一次，每帧零开销）
    const voxSolid = new Uint8Array(L * sliceArea);
    for (let z = 0; z < L; z++) {
      const sl = st.slices[z];
      const zOff = z * sliceArea;
      for (let y = 0; y < extY; y++) {
        const row = sl[minY + y];
        const yOff = zOff + y * extX;
        for (let x = 0; x < extX; x++) {
          const ch = row[minX + x];
          if (ch !== "." && pal[ch]) voxSolid[yOff + x] = 1;
        }
      }
    }
    const isSolid = (x, y, z) => {
      if (x < 0 || y < 0 || z < 0 || x >= extX || y >= extY || z >= L) return false;
      return voxSolid[z * sliceArea + y * extX + x] === 1;
    };

    const layers = new Array(L);
    const layerR = new Uint8Array(sliceArea);
    const layerG = new Uint8Array(sliceArea);
    const layerB = new Uint8Array(sliceArea);

    for (let z = 0; z < L; z++) {
      const sl = st.slices[z];
      const zNorm = L > 1 ? z / (L - 1) : 1;
      const zOff = z * sliceArea;

      const bodyC = document.createElement("canvas");
      bodyC.width = cw;
      bodyC.height = chH;
      const bctx = bodyC.getContext("2d");
      const bImg = bctx.createImageData(cw, chH);
      const bd = bImg.data;

      let hasAny = false;
      // 第 1 遍：写入 100% 原始体素 + 统一背腹立体明暗渐变（顶面柔和提亮，下层侧面微沉）
      for (let y = 0; y < extY; y++) {
        const row = sl[minY + y];
        const yOff = y * extX;
        for (let x = 0; x < extX; x++) {
          if (!voxSolid[zOff + yOff + x]) continue;
          const rgb = pal[row[minX + x]];
          if (!rgb) continue;
          hasAny = true;

          const topExposed = z === L - 1 || !isSolid(x, y, z + 1);
          const sideEdge =
            !isSolid(x - 1, y, z) || !isSolid(x + 1, y, z) ||
            !isSolid(x, y - 1, z) || !isSolid(x, y + 1, z);

          // 顶面（背脊与朝上表面）略提亮，侧面按高度从腹到背柔和渐变
          let shade = topExposed
            ? (0.98 + 0.12 * zNorm)
            : (0.80 + 0.15 * zNorm);
          if (sideEdge && !topExposed) shade *= 0.95;

          const r = Math.min(255, Math.round(rgb[0] * shade));
          const g = Math.min(255, Math.round(rgb[1] * shade));
          const b = Math.min(255, Math.round(rgb[2] * shade));

          layerR[yOff + x] = rgb[0];
          layerG[yOff + x] = rgb[1];
          layerB[yOff + x] = rgb[2];

          const o = ((y + pad) * cw + (x + pad)) * 4;
          bd[o] = r;
          bd[o + 1] = g;
          bd[o + 2] = b;
          bd[o + 3] = 255;
        }
      }

      if (!hasAny) {
        layers[z] = null;
        continue;
      }

      // 第 2 遍：给每层外部轮廓补上干净细腻的 1px 深色色调描边（邻近原色 × 0.38，与 sprite-stack.js 一致）
      // 仅对 z-1 层也不为实体的外轮廓空位描边，既让全身/尾鳍/背鳍/胸鳍拥有利落轮廓，又不在光滑鱼背上留下同心黑圈
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (let oy = 0; oy < chH; oy++) {
        const y = oy - pad;
        for (let ox = 0; ox < cw; ox++) {
          const x = ox - pad;
          if (x >= 0 && x < extX && y >= 0 && y < extY && voxSolid[zOff + y * extX + x]) continue;
          // 如果正下方一层已经是实体，跳过描边以免在背部斜坡产生台阶黑线
          if (z > 0 && isSolid(x, y, z - 1)) continue;

          let nr = 0, ng = 0, nb = 0, cnt = 0;
          for (let d = 0; d < 4; d++) {
            const nx = x + dirs[d][0];
            const ny = y + dirs[d][1];
            if (nx < 0 || ny < 0 || nx >= extX || ny >= extY) continue;
            const idx = ny * extX + nx;
            if (voxSolid[zOff + idx]) {
              nr += layerR[idx];
              ng += layerG[idx];
              nb += layerB[idx];
              cnt++;
            }
          }
          if (cnt > 0) {
            const o = (oy * cw + ox) * 4;
            bd[o] = Math.round((nr / cnt) * 0.38);
            bd[o + 1] = Math.round((ng / cnt) * 0.38);
            bd[o + 2] = Math.round((nb / cnt) * 0.38);
            bd[o + 3] = 255;
          }
        }
      }

      bctx.putImageData(bImg, 0, 0);
      layers[z] = bodyC;
    }

    // 第 3 遍：把半透明中线鱼鳍（背鳍/尾鳍/臀鳍/腹鳍）叠加到对应 z 切片上（仅填充非实体空位，保留真实半透明层次）
    if (staticFinParts.length > 0) {
      const finByZ = new Array(L);
      for (const part of staticFinParts) {
        for (const fl of part.layers) {
          if (fl.z < 0 || fl.z >= L) continue;
          if (!finByZ[fl.z]) finByZ[fl.z] = [];
          finByZ[fl.z].push(fl);
        }
      }
      for (let z = 0; z < L; z++) {
        const flist = finByZ[z];
        if (!flist) continue;
        let layerC = layers[z];
        if (!layerC) {
          layerC = document.createElement("canvas");
          layerC.width = cw;
          layerC.height = chH;
          layers[z] = layerC;
        }
        const fctx = layerC.getContext("2d");
        const fImg = fctx.getImageData(0, 0, cw, chH);
        const fd = fImg.data;
        const zOff = z * sliceArea;
        for (const fl of flist) {
          for (let ry = 0; ry < fl.rows.length; ry++) {
            const rstr = fl.rows[ry];
            const vy = fl.y0 + ry - minY;
            if (vy < 0 || vy >= extY) continue;
            for (let rx = 0; rx < rstr.length; rx++) {
              const ch = rstr[rx];
              if (ch === "." || !finPal[ch]) continue;
              const vx = fl.x0 + rx - minX;
              if (vx < 0 || vx >= extX) continue;
              // 实体鱼身优先，鳍只在身体外部/空位呈现半透明
              if (voxSolid[zOff + vy * extX + vx]) continue;
              const rgba = finPal[ch];
              const o = ((vy + pad) * cw + (vx + pad)) * 4;
              // 仅覆盖空像素或描边像素，保留清透的半透明鳍膜与深色鳍边
              if (fd[o + 3] === 255 && voxSolid[zOff + vy * extX + vx]) continue;
              fd[o] = rgba[0];
              fd[o + 1] = rgba[1];
              fd[o + 2] = rgba[2];
              fd[o + 3] = compStackAlpha(rgba[3], 2.2);
            }
          }
        }
        fctx.putImageData(fImg, 0, 0);
      }
    }

    // 计算额外图集行高度：把可活动胸鳍（左右各一张）与海马高频扇动背鳍塞入同一张静态 atlas，
    // 保证每条鱼依然只需 1 次 WebGL Draw Call、0 次额外纹理切换！
    const atlasStride = chH + 2;
    let extraH = 0;
    let atlasW = Math.max(1, cw);
    let pecMeta = null;
    if (finData && finData.pectoral && Array.isArray(finData.pectoral.grid)) {
      const p = finData.pectoral;
      const pw = p.width, ph = p.height;
      atlasW = Math.max(atlasW, pw * 2 + 6);
      pecMeta = {
        rightX: 1,
        rightY: L * atlasStride + 2,
        leftX: pw + 4,
        leftY: L * atlasStride + 2,
        w: pw,
        h: ph,
        pivotX: p.pivotX,
        pivotYRight: p.pivotY,
        pivotYLeft: ph - 1 - p.pivotY,
        anchorX: p.anchorX,
        anchorY: p.anchorY,
        offsetY: p.offsetY,
        anchorZ: p.anchorZ,
        thickness: Math.max(1, p.thickness || 2),
        restAngle: p.restAngle || 0,
        maxSweep: p.maxSweep || 0.5,
      };
      extraH += ph + 6;
    }

    let dorsalFlutter = null;
    if (finData && finData.dorsal && finData.dorsal.flutter && Array.isArray(finData.dorsal.layers) && finData.dorsal.layers.length) {
      const flCfg = finData.dorsal.flutter;
      const flLayers = [];
      let curY = L * atlasStride + extraH + 2;
      for (const fl of finData.dorsal.layers) {
        const fw = fl.rows[0] ? fl.rows[0].length : 0;
        const fh = fl.rows.length;
        if (!fw || !fh) continue;
        atlasW = Math.max(atlasW, fw + 4);
        flLayers.push({
          z: fl.z,
          x0: fl.x0,
          y0: fl.y0,
          w: fw,
          h: fh,
          srcX: 1,
          srcY: curY,
          rows: fl.rows,
        });
        curY += fh + 3;
      }
      if (flLayers.length) {
        extraH = curY - L * atlasStride + 2;
        dorsalFlutter = {
          freqHz: flCfg.freqHz || 14,
          waveAmpVox: flCfg.waveAmpVox || 2.0,
          waveK: flCfg.waveK || 3.8,
          zMin: flCfg.zMin != null ? flCfg.zMin : flLayers[0].z,
          zMax: flCfg.zMax != null ? flCfg.zMax : flLayers[flLayers.length - 1].z,
          layers: flLayers,
          byZ: Object.create(null),
        };
        for (const item of flLayers) dorsalFlutter.byZ[item.z] = item;
      }
    }

    // 烘焙关节肢体与柔性触手子图（st.limbs）到同一张静态 atlas，保证每只依然只需 1 次 WebGL Draw Call！
    const limbData = st.limbs && Array.isArray(st.limbs.parts) && st.limbs.parts.length ? st.limbs : null;
    const limbPal = limbData && limbData.palette ? Object.create(null) : null;
    let limbMeta = null;
    if (limbData && limbPal) {
      for (const k of Object.keys(limbData.palette)) {
        limbPal[k] = limbData.palette[k] ? hexToRgba(limbData.palette[k]) : null;
      }
      const bakedParts = [];
      let curY = L * atlasStride + extraH + 2;
      let curX = 1;
      let rowMaxH = 0;
      const maxPackW = Math.max(atlasW, 128);
      for (const part of limbData.parts) {
        const segsSrc = Array.isArray(part.segments) && part.segments.length
          ? part.segments
          : [{ width: part.width, height: part.height, pivotX: part.pivotX, pivotY: part.pivotY, tipX: part.width - 1, tipY: part.pivotY, bendAmp: 0, phaseLag: 0, grid: part.grid }];
        const bakedSegs = [];
        for (const sg of segsSrc) {
          const sw = sg.width + 2, sh = sg.height + 2;
          if (curX + sw + 2 > maxPackW && curX > 1) {
            curY += rowMaxH + 3;
            curX = 1;
            rowMaxH = 0;
          }
          atlasW = Math.max(atlasW, curX + sw + 2);
          bakedSegs.push({
            srcX: curX, srcY: curY, w: sw, h: sh,
            pivotX: sg.pivotX + 1, pivotY: sg.pivotY + 1,
            tipX: (sg.tipX != null ? sg.tipX : sg.width - 1) + 1,
            tipY: (sg.tipY != null ? sg.tipY : sg.pivotY) + 1,
            bendAmp: sg.bendAmp || 0,
            phaseLag: sg.phaseLag || 0,
            raw: sg,
          });
          curX += sw + 3;
          if (sh > rowMaxH) rowMaxH = sh;
        }
        bakedParts.push({
          kind: part.kind,
          side: part.side || 0,
          group: part.group || 0,
          anchorX: part.anchorX,
          anchorY: part.anchorY,
          anchorZ: part.anchorZ,
          zIdx: Math.max(0, Math.min(L - 1, Math.round(part.anchorZ))),
          restAngle: part.restAngle || 0,
          jetAngle: part.jetAngle != null ? part.jetAngle : (part.restAngle || 0),
          sweepAmp: part.sweepAmp || 0.25,
          extendAmp: part.extendAmp || 0,
          phaseOffset: part.phaseOffset || 0,
          thickness: Math.max(1, part.thickness || 2),
          segments: bakedSegs,
        });
      }
      extraH = (curY + rowMaxH + 4) - L * atlasStride;
      const byZ = Object.create(null);
      for (const bp of bakedParts) {
        if (!byZ[bp.zIdx]) byZ[bp.zIdx] = [];
        byZ[bp.zIdx].push(bp);
      }
      limbMeta = { mode: limbData.mode, parts: bakedParts, byZ };
    }

    const atlas = document.createElement("canvas");
    atlas.width = atlasW;
    atlas.height = Math.max(1, L * atlasStride + extraH);
    const actx = atlas.getContext("2d");
    actx.imageSmoothingEnabled = false;
    const layerPresent = new Uint8Array(L);
    for (let z = 0; z < L; z++) {
      if (!layers[z]) continue;
      layerPresent[z] = 1;
      actx.drawImage(layers[z], 0, z * atlasStride);
    }

    // 烘焙可活动左右胸鳍子图到图集底部
    if (pecMeta) {
      const p = finData.pectoral;
      const pw = pecMeta.w, ph = pecMeta.h;
      const rImg = actx.createImageData(pw, ph);
      const lImg = actx.createImageData(pw, ph);
      const rd = rImg.data, ld = lImg.data;
      for (let y = 0; y < ph; y++) {
        const row = p.grid[y] || "";
        const my = ph - 1 - y;
        for (let x = 0; x < pw; x++) {
          const ch = row[x];
          if (!ch || ch === "." || !finPal[ch]) continue;
          const rgba = finPal[ch];
          const a = compStackAlpha(rgba[3], pecMeta.thickness);
          const ro = (y * pw + x) * 4;
          rd[ro] = rgba[0]; rd[ro + 1] = rgba[1]; rd[ro + 2] = rgba[2]; rd[ro + 3] = a;
          const lo = (my * pw + x) * 4;
          ld[lo] = rgba[0]; ld[lo + 1] = rgba[1]; ld[lo + 2] = rgba[2]; ld[lo + 3] = a;
        }
      }
      actx.putImageData(rImg, pecMeta.rightX, pecMeta.rightY);
      actx.putImageData(lImg, pecMeta.leftX, pecMeta.leftY);
    }

    // 烘焙海马高频扇动背鳍子图到图集底部
    if (dorsalFlutter) {
      for (const item of dorsalFlutter.layers) {
        const dImg = actx.createImageData(item.w, item.h);
        const dd = dImg.data;
        for (let ry = 0; ry < item.h; ry++) {
          const row = item.rows[ry] || "";
          for (let rx = 0; rx < item.w; rx++) {
            const ch = row[rx];
            if (!ch || ch === "." || !finPal[ch]) continue;
            const rgba = finPal[ch];
            const o = (ry * item.w + rx) * 4;
            dd[o] = rgba[0];
            dd[o + 1] = rgba[1];
            dd[o + 2] = rgba[2];
            dd[o + 3] = compStackAlpha(rgba[3], 2.6);
          }
        }
        actx.putImageData(dImg, item.srcX, item.srcY);
        delete item.rows;
      }
    }

    // 将每个关节肢体片段像素 + 1px 同色系深色描边写入图集底部
    if (limbMeta && limbPal) {
      const dirs4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const bp of limbMeta.parts) {
        for (const bs of bp.segments) {
          const sg = bs.raw;
          const sw = bs.w, sh = bs.h;
          const img = actx.createImageData(sw, sh);
          const d = img.data;
          const filled = new Uint8Array(sw * sh);
          for (let y = 0; y < sg.height; y++) {
            const row = sg.grid[y] || "";
            for (let x = 0; x < sg.width; x++) {
              const ch = row[x];
              if (!ch || ch === "." || !limbPal[ch]) continue;
              const rgba = limbPal[ch];
              const ox = x + 1, oy = y + 1;
              filled[oy * sw + ox] = 1;
              const o = (oy * sw + ox) * 4;
              d[o] = rgba[0]; d[o + 1] = rgba[1]; d[o + 2] = rgba[2]; d[o + 3] = rgba[3];
            }
          }
          // 1px 同色系深色轮廓描边（与本体像素风一致）
          for (let oy = 0; oy < sh; oy++) {
            for (let ox = 0; ox < sw; ox++) {
              if (filled[oy * sw + ox]) continue;
              let nr = 0, ng = 0, nb = 0, cnt = 0;
              for (let k = 0; k < 4; k++) {
                const nx = ox + dirs4[k][0], ny = oy + dirs4[k][1];
                if (nx < 0 || ny < 0 || nx >= sw || ny >= sh) continue;
                if (filled[ny * sw + nx]) {
                  const no = (ny * sw + nx) * 4;
                  nr += d[no]; ng += d[no + 1]; nb += d[no + 2]; cnt++;
                }
              }
              if (cnt > 0) {
                const o = (oy * sw + ox) * 4;
                d[o] = Math.round((nr / cnt) * 0.36);
                d[o + 1] = Math.round((ng / cnt) * 0.36);
                d[o + 2] = Math.round((nb / cnt) * 0.36);
                d[o + 3] = 255;
              }
            }
          }
          actx.putImageData(img, bs.srcX, bs.srcY);
          delete bs.raw;
        }
      }
    }

    const vertSpan = L * layerStep;
    // Use occupied body/silhouette span without letting tall narrow vertical fins dwarf body length
    const maxSpan = Math.max(extX, extY * 0.85, vertSpan * 0.96, 28);
    const out = {
      id: speciesId,
      minX,
      minY,
      pad,
      extX,
      extY,
      cw,
      ch: chH,
      L,
      layerStep,
      vertSpan,
      maxSpan,
      atlas,
      atlasStride,
      layerPresent,
      pecMeta,
      dorsalFlutter,
      limbMeta,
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

  // 静态背景离屏缓存：只在 resize() 时重画一次，逐帧仅整张贴回（源画布帧间不被改写，无 GPU 同步）
  let bgWaterCanvas = null;
  let bgSandCanvas = null;
  let surfGrad = null;

  function makeScreenCanvas() {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(viewW * dpr));
    c.height = Math.max(1, Math.round(viewH * dpr));
    const g = c.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return [c, g];
  }

  function buildStaticBackground() {
    // 1) 水体渐变
    const [wc, wctx] = makeScreenCanvas();
    const grad = wctx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0.0, "#bcecf8");
    grad.addColorStop(0.12, "#8ad4ec");
    grad.addColorStop(0.48, "#4ea5cf");
    grad.addColorStop(0.84, "#2d759f");
    grad.addColorStop(1.0, "#1f587c");
    wctx.fillStyle = grad;
    wctx.fillRect(0, 0, viewW, viewH);
    bgWaterCanvas = wc;

    // 2) 沙床 + 沙纹 + 鹅卵石（透明底，保持原先「背景水草之后再画沙」的遮挡顺序）
    const [sc, sctx] = makeScreenCanvas();
    paintSandbed(sctx);
    bgSandCanvas = sc;

    // 3) 水面高光渐变（形状随时间波动，但渐变本身不变）
    surfGrad = ctx.createLinearGradient(0, 0, 0, viewH * 0.085);
    surfGrad.addColorStop(0, "rgba(245, 254, 255, 0.72)");
    surfGrad.addColorStop(0.55, "rgba(205, 245, 255, 0.28)");
    surfGrad.addColorStop(1, "rgba(180, 236, 255, 0)");

    // 4) 斜射光束：光束只做整体水平平移，透明度随时间整体缩放。
    //    以基准透明度预渲染到独立小图，逐帧平移贴回并用 globalAlpha 还原明暗变化。
    for (let i = 0; i < rays.length; i++) bakeRay(rays[i]);

    // 5) 水草纵向渐变（每株固定，不再每帧新建）
    const bakePlant = (p) => {
      const baseY = sandYAt(p.x) + 8;
      const g = ctx.createLinearGradient(p.x, baseY, p.x, baseY - p.height);
      g.addColorStop(0, "hsl(" + p.hue + ", 42%, " + (p.light - 8) + "%)");
      g.addColorStop(1, "hsl(" + (p.hue + 10) + ", 54%, " + (p.light + 12) + "%)");
      p.grad = g;
    };
    plantsBack.forEach(bakePlant);
    if (useGL && fgCtx) {
      plantsFront.forEach((p) => {
        const baseY = sandYAt(p.x) + 8;
        const g = fgCtx.createLinearGradient(p.x, baseY, p.x, baseY - p.height);
        g.addColorStop(0, "hsl(" + p.hue + ", 42%, " + (p.light - 8) + "%)");
        g.addColorStop(1, "hsl(" + (p.hue + 10) + ", 54%, " + (p.light + 12) + "%)");
        p.grad = g;
      });
    } else {
      plantsFront.forEach(bakePlant);
    }
  }

  function bakeRay(ray) {
    const topX = viewW * ray.xFrac;
    const botX = topX + ray.slant;
    const xs = [topX - ray.width * 0.45, topX + ray.width * 0.45, botX + ray.width * 0.95, botX - ray.width * 0.35];
    const pad = 2;
    const left = Math.floor(Math.min.apply(null, xs) - pad);
    const right = Math.ceil(Math.max.apply(null, xs) + pad);
    const bottom = Math.ceil(viewH * 0.9 + pad);
    const w = Math.max(1, right - left);
    const h = Math.max(1, bottom);
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w * dpr));
    c.height = Math.max(1, Math.ceil(h * dpr));
    const g = c.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const a = ray.alpha;
    const lg = g.createLinearGradient(topX, 0, botX, viewH * 0.88);
    lg.addColorStop(0, "rgba(240, 253, 255, " + (a * 1.9).toFixed(3) + ")");
    lg.addColorStop(0.45, "rgba(210, 248, 255, " + a.toFixed(3) + ")");
    lg.addColorStop(1, "rgba(180, 238, 255, 0)");
    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(topX - ray.width * 0.45 - left, 0);
    g.lineTo(topX + ray.width * 0.45 - left, 0);
    g.lineTo(botX + ray.width * 0.95 - left, viewH * 0.9);
    g.lineTo(botX - ray.width * 0.35 - left, viewH * 0.9);
    g.closePath();
    g.fill();
    ray.sprite = c;
    ray.spriteLeft = left;
    ray.spriteW = w;
    ray.spriteH = h;
  }

  function drawWaterBackground(t) {
    // 淡蓝清澈水体渐变（预渲染）
    ctx.drawImage(bgWaterCanvas, 0, 0, viewW, viewH);

    // 水面斜射光线（丁达尔光束，预渲染小图 + 平移 + 透明度调制）
    ctx.save();
    for (let i = 0; i < rays.length; i++) {
      const ray = rays[i];
      const sway = Math.sin(t * ray.speed + ray.phase) * 28;
      ctx.globalAlpha = 0.82 + 0.18 * Math.sin(t * ray.speed * 1.3 + ray.phase);
      ctx.drawImage(ray.sprite, ray.spriteLeft + sway, 0, ray.spriteW, ray.spriteH);
    }
    ctx.restore();

    // 顶部微动水面波纹高光
    ctx.save();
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

  function drawPlantList(list, t, target) {
    const ctx = target || mainCtx;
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

      ctx.fillStyle = p.grad;
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSandbed(fishSnap) {
    // 静态沙石底图（resize 时预渲染）
    ctx.drawImage(bgSandCanvas, 0, 0, viewW, viewH);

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

  function paintSandbed(ctx) {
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
  }

  function updateAndDrawBubbles(dt, t, target) {
    const ctx = target || mainCtx;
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
  const CAM_PITCH = (26 * Math.PI) / 180;
  const SIN_P = Math.sin(CAM_PITCH);
  const COS_P = Math.cos(CAM_PITCH);

  // 逐帧复用的位移暂存（模块级，避免每条鱼每帧 new Float32Array 带来的 GC 抖动）
  const scratchStripY = new Float32Array(32);
  const scratchVert = new Float32Array(32);
  const scratchWing = new Float32Array(32);

  let lastHitBoxes = [];
  let selectedFishId = null;

  function clampNum(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function evalLimbPose(mode, part, f) {
    const ph = f.limbPhase || 0;
    const jet = f.limbJet || 0;
    let baseAngle = part.restAngle;
    let seg2Bend = 0;
    let scaleX = 1;
    let zLift = 0;
    let tipZLift = 0;

    if (mode === "crab") {
      if (part.kind === "leg") {
        const sign = part.group === 0 ? 1 : -1;
        const w = Math.sin(ph + part.phaseOffset) * sign;
        baseAngle = part.restAngle + w * part.sweepAmp;
        seg2Bend = Math.cos(ph + part.phaseOffset) * sign * (part.segments[1] ? part.segments[1].bendAmp : 0.2);
      } else if (part.kind === "claw") {
        baseAngle = part.restAngle + Math.sin(ph * 0.35 + part.phaseOffset) * part.sweepAmp;
        seg2Bend = -part.side * (0.18 + 0.22 * Math.sin(ph * 0.5 + part.phaseOffset));
      }
    } else if (mode === "frog") {
      const tuck = f.frogKickTuck || 0;
      const ext = f.frogKickExtend || 0;
      if (part.kind === "hindleg") {
        // 收腿向前弯曲膝盖 -> 猛蹬向后伸直 -> 滑行流线
        baseAngle = part.restAngle - part.side * tuck * 0.95 + part.side * ext * 0.42;
        seg2Bend = part.side * (tuck * 1.45 - ext * 0.12);
        scaleX = 1 - tuck * 0.16 + ext * (part.extendAmp || 0.14);
      } else if (part.kind === "foreleg") {
        baseAngle = part.restAngle + part.side * (tuck * 0.45 - ext * 0.35);
        seg2Bend = -part.side * (0.25 + tuck * 0.35);
      }
    } else if (mode === "octopus" || mode === "squid") {
      const spreadAngle = part.restAngle + (part.jetAngle - part.restAngle) * jet;
      const waveScale = 1 - jet * 0.58;
      baseAngle = spreadAngle + Math.sin(ph + part.phaseOffset) * part.sweepAmp * waveScale;
      const bAmp = part.segments[1] ? part.segments[1].bendAmp : 0.45;
      const lag = part.segments[1] ? part.segments[1].phaseLag : 1.0;
      seg2Bend = Math.sin(ph + part.phaseOffset - lag) * bAmp * (1 - jet * 0.42);
      scaleX = 1 + jet * (part.extendAmp || 0.06);
    } else if (mode === "shrimp") {
      if (part.kind === "leg") {
        // 从前到后错相位的波浪划水，倒退弹射时向后贴身收起
        const row = Math.sin(ph - part.group * 0.85 + part.phaseOffset);
        baseAngle = part.restAngle + row * part.sweepAmp * (1 - jet * 0.75) + part.side * jet * 0.55;
      } else if (part.kind === "antenna") {
        const sway = Math.sin(ph * 0.42 + part.phaseOffset);
        baseAngle = part.restAngle + sway * part.sweepAmp + (f.turnBend || 0) * 0.25;
        const bAmp = part.segments[1] ? part.segments[1].bendAmp : 0.4;
        seg2Bend = Math.sin(ph * 0.42 + part.phaseOffset - 1.0) * bAmp + (f.turnBend || 0) * 0.22;
      } else if (part.kind === "claw") { // shrimp-claw-handled
        const sway = Math.sin(ph * 0.35 + part.phaseOffset);
        baseAngle = part.restAngle + sway * part.sweepAmp * (1 - jet * 0.6) - part.side * jet * 0.22;
        const bAmp = part.segments[1] ? part.segments[1].bendAmp : 0.18;
        seg2Bend = Math.cos(ph * 0.35 + part.phaseOffset) * bAmp;
      }
    } else if (mode === "turtle_fly") {
      const amp = f.limbAmp == null ? 1.0 : f.limbAmp;
      if (part.kind === "flipper") {
        // 海龟双前鳍同步鸟翼式上下前后大弧度扑水
        const s1 = Math.sin(ph);
        const c1 = Math.cos(ph);
        const s2 = Math.sin(ph * 2);
        const sweep = (s1 + 0.18 * s2) * amp;
        baseAngle = part.restAngle - part.side * sweep * part.sweepAmp;
        const bAmp = part.segments[1] ? part.segments[1].bendAmp : 0.42;
        seg2Bend = -part.side * (c1 * bAmp * amp - 0.14 * amp);
        zLift = c1 * 1.6 * amp;
        tipZLift = (c1 * 4.4 + s1 * 1.3) * amp;
        scaleX = 1.0 - 0.08 * Math.abs(c1) * amp;
      } else if (part.kind === "hind_flipper") {
        const steer = (f.turnBend || 0) * 0.45;
        const sway = Math.sin(ph * 0.5 + part.phaseOffset) * part.sweepAmp * amp;
        baseAngle = part.restAngle + sway + steer;
        zLift = -Math.cos(ph) * 0.45 * amp;
      }
    } else if (mode === "turtle_paddle") {
      const amp = f.limbAmp == null ? 1.0 : f.limbAmp;
      const pPhase = ph + part.group * Math.PI + (part.phaseOffset || 0);
      const stroke = Math.sin(pPhase);
      const feather = Math.cos(pPhase);
      const tuck = (1 - amp) * 0.38;
      if (part.kind === "foreleg") {
        baseAngle = part.restAngle + part.side * (stroke * part.sweepAmp * amp + tuck);
        const bAmp = part.segments[1] ? part.segments[1].bendAmp : 0.48;
        seg2Bend = part.side * (feather * bAmp * amp - 0.16 * amp);
        zLift = -feather * 0.65 * amp;
        tipZLift = -feather * 1.2 * amp;
      } else if (part.kind === "hindleg") {
        baseAngle = part.restAngle + part.side * (stroke * part.sweepAmp * amp - tuck * 0.6);
        const bAmp = part.segments[1] ? part.segments[1].bendAmp : 0.45;
        seg2Bend = -part.side * (feather * bAmp * amp + 0.12 * amp);
        zLift = feather * 0.55 * amp;
        tipZLift = feather * 1.0 * amp;
      }
    }
    return { baseAngle, seg2Bend, scaleX, zLift, tipZLift };
  }

  function drawStackedFish(f, isSelected) {
    const baked = bakeSpecies(f.speciesId);
    if (!baked) return null;

    const zNorm = f.z / Math.max(1, engine.depth);
    const depthScale = 0.84 + zNorm * 0.28;
    const basePxScale = (94 * f.sizeScale) / baked.maxSpan;
    const pxScale = basePxScale * depthScale;

    const L = baked.L;
    const layerStep = baked.layerStep;
    const pulseX = f.pulseScaleX || 1.0;
    const pulseY = f.pulseScaleY || 1.0;
    const stepY = layerStep * COS_P * pxScale * pulseY;
    // 严格按屏幕像素计算亚层密铺步数：确保相邻亚层在屏幕上重叠，薄鳍（1 体素厚）绝不透蓝底变百叶窗横线！
    const minSlicePx = Math.max(0.55, SIN_P * pxScale * pulseY);
    const maxSubStepPx = Math.max(0.68, Math.min(0.94, minSlicePx * 0.84));
    const subStamps = Math.max(2, Math.min(5, Math.ceil(stepY / maxSubStepPx)));

    const cw = baked.cw;
    const ch = baked.ch;
    const halfW = cw * 0.5;
    const halfH = ch * 0.5;

    const loc = f.locomotion;
    const hasHorizWave = f.canBend && loc !== EngineMod.LOCOMOTION.RIGID_FIN_FISH && Math.abs(f.waveAmp) > 0.01;
    const hasVertWave = Math.abs(f.verticalWaveAmp || 0) > 0.02;
    const hasWingFlap = Math.abs(f.wingAmp || 0) > 0.05;
    const isGardenEel = loc === EngineMod.LOCOMOTION.GARDEN_EEL;
    const isSessile = loc === EngineMod.LOCOMOTION.SESSILE_SWAY;

    // 10..12 条连续微带 + 1.55 体素重叠 + 相邻位移差 <= 0.62 体素：数学上绝不断尾、绝不碎块，且保持极速！
    let numStrips = 1;
    if (hasHorizWave) {
      numStrips = Math.max(8, Math.min(10, Math.ceil(cw / 6.5)));
    } else if (hasVertWave) {
      numStrips = Math.max(8, Math.min(10, Math.ceil(cw / 6.8)));
    }
    const stripW = cw / numStrips;

    const stripOffsetsY = scratchStripY;
    const stripOffsetsVert = scratchVert;
    const headCut = f.waveHeadCut != null ? f.waveHeadCut : 0.18;

    if (hasHorizWave) {
      const isEel = loc === EngineMod.LOCOMOTION.EEL_ANGUILIFORM;
      const isFast = loc === EngineMod.LOCOMOTION.FISH_FAST_CRUISE;
      const isRigidFin = loc === EngineMod.LOCOMOTION.RIGID_FIN_FISH;
      const maxWaveVox = isEel ? 4.8 : isFast ? 3.0 : isRigidFin ? 1.1 : 3.8;
      const maxTurnVox = isEel ? 4.2 : isFast ? 3.2 : isRigidFin ? 1.2 : 3.8;
      const waveAmpVox = clampNum(f.waveAmp * (isEel ? 3.2 : 2.9), -maxWaveVox, maxWaveVox);
      const turnBendVox = clampNum(f.turnBend * 3.1, -maxTurnVox, maxTurnVox);
      const waveK = isEel ? 5.2 : 3.6;
      const expPow = isEel ? 1.3 : 2.0;

      for (let k = numStrips - 1; k >= 0; k--) {
        const s = 1 - (k + 0.5) / numStrips;
        const sBody = Math.max(0, (s - headCut) / Math.max(0.1, 1 - headCut));
        let off =
          waveAmpVox * Math.pow(sBody, expPow) * Math.sin(f.wavePhase - waveK * sBody) +
          turnBendVox * sBody * sBody;
        if (k < numStrips - 1) {
          const prev = stripOffsetsY[k + 1];
          off = clampNum(off, prev - 0.62, prev + 0.62);
        }
        stripOffsetsY[k] = off;
      }
    }

    if (hasVertWave && !hasHorizWave) {
      const maxVertVox = clampNum((f.verticalWaveAmp || 0) * 2.6, 0, 3.3);
      const vertVox = scratchWing; // 临时复用：翼片位移在后面才写入
      for (let k = numStrips - 1; k >= 0; k--) {
        const s = 1 - (k + 0.5) / numStrips;
        const sBody = Math.max(0, (s - 0.16) / 0.84);
        let v = maxVertVox * sBody * sBody * Math.sin(f.verticalWavePhase - 3.3 * sBody);
        if (k < numStrips - 1) {
          const prev = vertVox[k + 1];
          v = clampNum(v, prev - 0.58, prev + 0.58);
        }
        vertVox[k] = v;
        stripOffsetsVert[k] = v * pxScale;
      }
    }

    const screenTilt = -f.pitch * Math.cos(f.yaw);
    const projW = (Math.abs(Math.cos(f.yaw)) * baked.extX + Math.abs(Math.sin(f.yaw)) * baked.extY) * pxScale * pulseX;
    const projH = (baked.vertSpan * COS_P + (Math.abs(Math.sin(f.yaw)) * baked.extX + Math.abs(Math.cos(f.yaw)) * baked.extY) * SIN_P) * pxScale * pulseY;

    const hoverBob = (!f.isBottomLocked && f.state === EngineMod.STATES.HOVER && !isGardenEel && !isSessile)
      ? Math.sin(f.pectoralPhase * 0.6) * 1.6
      : 0;

    let drawY = f.y - (f.crawlBob || 0) + hoverBob;
    const sandY = sandYAt(f.x);
    if (f.isBottomLocked && !isGardenEel) {
      drawY = sandY - projH * 0.36 - (f.crawlBob || 0);
    } else if (isGardenEel) {
      const uprightH = baked.extX * pxScale;
      drawY = sandY - uprightH * (0.46 - (f.buriedRatio || 0.42) * 0.65);
    }

    ctx.save();
    if (isGardenEel) {
      ctx.beginPath();
      ctx.rect(0, 0, viewW, sandY + 4);
      ctx.clip();
    }

    ctx.translate(f.x, drawY);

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
    const cosYaw = Math.cos(f.yaw);
    const sinYaw = Math.sin(f.yaw);
    const invScreenY = 1 / (pxScale * pulseX * SIN_P);
    const stepLocalX = invScreenY * sinYaw;
    const stepLocalY = invScreenY * cosYaw;

    const wingStrips = hasWingFlap ? Math.max(10, Math.min(14, Math.ceil(ch / 3.8))) : 1;
    const wingStripH = ch / wingStrips;
    const wingOffsetsPx = scratchWing;
    if (hasWingFlap) {
      const wingVox = scratchWing;
      const midW = Math.floor(wingStrips / 2);
      for (let wy = 0; wy < wingStrips; wy++) {
        const wingNorm = Math.abs((wy + 0.5) / wingStrips - 0.5) * 2;
        wingVox[wy] = Math.sin(f.wingPhase - wingNorm * 1.4) * Math.min(3.2, f.wingAmp * 2.8) * Math.pow(wingNorm, 1.4);
      }
      for (let wy = midW + 1; wy < wingStrips; wy++) {
        wingVox[wy] = clampNum(wingVox[wy], wingVox[wy - 1] - 0.55, wingVox[wy - 1] + 0.55);
      }
      for (let wy = midW - 1; wy >= 0; wy--) {
        wingVox[wy] = clampNum(wingVox[wy], wingVox[wy + 1] - 0.55, wingVox[wy + 1] + 0.55);
      }
      for (let wy = 0; wy < wingStrips; wy++) wingOffsetsPx[wy] = wingVox[wy] * pxScale;
    }

    // 每条鱼仅做 1 次矩阵变换，用精确逆投影映射层高 yLayer，消除逐层 save/restore 开销
    ctx.scale(1, SIN_P);
    ctx.rotate(f.yaw);
    ctx.scale(pxScale * pulseX, pxScale * pulseX);

    const atlas = baked.atlas;
    const atlasStride = baked.atlasStride;
    const layerPresent = baked.layerPresent;
    const pecMeta = baked.pecMeta;
    const dorsalFl = baked.dorsalFlutter;
    const nearSide = cosYaw >= 0 ? 1 : -1;
    const farSide = -nearSide;

    function drawPec2D(side) {
      if (!pecMeta) return;
      const ang = side > 0 ? (f.pectoralRightAngle || 0) : (f.pectoralLeftAngle || 0);
      const flare = clampNum(side > 0 ? (f.pectoralRightFlare || 0.88) : (f.pectoralLeftFlare || 0.88), 0.55, 1.25);
      const axLocal = pecMeta.anchorX - baked.minX + baked.pad;
      const stripIdx = hasHorizWave && numStrips > 1 ? Math.max(0, Math.min(numStrips - 1, Math.floor(axLocal / stripW))) : -1;
      const waveOffY = stripIdx >= 0 ? stripOffsetsY[stripIdx] : 0;
      const srcX = side > 0 ? pecMeta.rightX : pecMeta.leftX;
      const srcY = side > 0 ? pecMeta.rightY : pecMeta.leftY;
      const pivY = side > 0 ? pecMeta.pivotYRight : pecMeta.pivotYLeft;
      const clampedAng = clampNum(ang, -0.28, 0.58);
      const rot = -side * (clampedAng - pecMeta.restAngle);
      for (let t = 0; t < pecMeta.thickness; t++) {
        const yLayer = -(pecMeta.anchorZ + t * 0.52 - midLayer) * stepY;
        const ax = axLocal - halfW + yLayer * stepLocalX;
        const ay = (pecMeta.anchorY + side * pecMeta.offsetY - baked.minY + baked.pad) - halfH + yLayer * stepLocalY + waveOffY;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(rot);
        ctx.scale(1, flare);
        ctx.drawImage(atlas, srcX, srcY, pecMeta.w, pecMeta.h, -pecMeta.pivotX, -pivY, pecMeta.w, pecMeta.h);
        ctx.restore();
      }
    }

    const limbMeta2D = baked.limbMeta;
    function drawLimbs2DAtZ(z, wantNear) {
      if (!limbMeta2D || !limbMeta2D.byZ[z]) return;
      const plist = limbMeta2D.byZ[z];
      for (let i = 0; i < plist.length; i++) {
        const p = plist[i];
        const isNear = p.side === 0 ? true : (p.side * nearSide > 0);
        if (isNear !== wantNear) continue;
        const pose = evalLimbPose(limbMeta2D.mode, p, f);
        const axLocal = p.anchorX - baked.minX + baked.pad;
        const ayLocal = p.anchorY - baked.minY + baked.pad;
        const zLift = pose.zLift || 0;
        const tipZLift = pose.tipZLift || 0;
        for (let t = 0; t < p.thickness; t++) {
          const yLayer = -(p.anchorZ + t * 0.55 + zLift - midLayer) * stepY;
          const ax = axLocal - halfW + yLayer * stepLocalX;
          const ay = ayLocal - halfH + yLayer * stepLocalY;
          const s0 = p.segments[0];
          ctx.save();
          ctx.translate(ax, ay);
          ctx.rotate(pose.baseAngle);
          ctx.scale(pose.scaleX, 1);
          ctx.drawImage(atlas, s0.srcX, s0.srcY, s0.w, s0.h, -s0.pivotX, -s0.pivotY, s0.w, s0.h);
          if (p.segments.length > 1 && !tipZLift) {
            const s1 = p.segments[1];
            ctx.translate(s0.tipX - s0.pivotX, s0.tipY - s0.pivotY);
            ctx.rotate(pose.seg2Bend);
            ctx.drawImage(atlas, s1.srcX, s1.srcY, s1.w, s1.h, -s1.pivotX, -s1.pivotY, s1.w, s1.h);
          }
          ctx.restore();
          if (p.segments.length > 1 && tipZLift) {
            const s1 = p.segments[1];
            const dx0 = (s0.tipX - s0.pivotX) * pose.scaleX;
            const dy0 = s0.tipY - s0.pivotY;
            const c0 = Math.cos(pose.baseAngle), s0a = Math.sin(pose.baseAngle);
            const tipShift = -tipZLift * stepY;
            const tx = ax + dx0 * c0 - dy0 * s0a + tipShift * stepLocalX;
            const ty = ay + dx0 * s0a + dy0 * c0 + tipShift * stepLocalY;
            ctx.save();
            ctx.translate(tx, ty);
            ctx.rotate(pose.baseAngle + pose.seg2Bend);
            ctx.scale(pose.scaleX, 1);
            ctx.drawImage(atlas, s1.srcX, s1.srcY, s1.w, s1.h, -s1.pivotX, -s1.pivotY, s1.w, s1.h);
            ctx.restore();
          }
        }
      }
    }
    const pecZ2D = pecMeta ? Math.max(0, Math.min(L - 1, Math.round(pecMeta.anchorZ))) : -1;
    let pecFarDrawn2D = false;
    let pecNearDrawn2D = false;

    for (let z = 0; z < L; z++) {
      if (z === pecZ2D && !pecFarDrawn2D) {
        drawPec2D(farSide);
        pecFarDrawn2D = true;
      }
      drawLimbs2DAtZ(z, false);
      const dfItem = dorsalFl ? dorsalFl.byZ[z] : null;
      if (!layerPresent[z] && !dfItem) continue;
      const srcY = z * atlasStride;
      const baseLayerY = -(z - midLayer) * stepY;

      // 海马高频扇动背鳍（每层按 z 相位延迟做 3 段波浪，根部紧贴背部不脱节）
      if (dfItem) {
        const zSpan = Math.max(1, dorsalFl.zMax - dorsalFl.zMin);
        const zFrac = (z - dorsalFl.zMin) / zSpan;
        const flWave = Math.sin((f.dorsalFlutterPhase || 0) - zFrac * dorsalFl.waveK) * dorsalFl.waveAmpVox * (f.dorsalFlutterAmp || 1);
        const segs = 3;
        const segW = dfItem.w / segs;
        for (let stIdx = subStamps - 1; stIdx >= 0; stIdx--) {
          const yLayer = baseLayerY + (stIdx / subStamps) * stepY;
          const bx = (dfItem.x0 - baked.minX + baked.pad) - halfW + yLayer * stepLocalX;
          const by = (dfItem.y0 - baked.minY + baked.pad) - halfH + yLayer * stepLocalY;
          for (let s = 0; s < segs; s++) {
            const sx = s * segW;
            const sw = Math.min(dfItem.w - sx, segW + 0.6);
            // x 越大越靠背根部，x 越小越靠外缘，振幅从根部 0 递增到外缘 1
            const rimFrac = 1 - (sx + sw * 0.5) / dfItem.w;
            const dy = flWave * rimFrac * rimFrac;
            ctx.drawImage(atlas, dfItem.srcX + sx, dfItem.srcY, sw, dfItem.h, bx + sx, by + dy, sw, dfItem.h);
          }
        }
      }
      if (!layerPresent[z]) continue;

      // 水平行波：微带直接从不可变图集画到主画布，坐标与原先「先拼 bendCanvas 再整层贴回」逐像素等价
      if (hasHorizWave && numStrips > 1) {
        for (let stIdx = subStamps - 1; stIdx >= 0; stIdx--) {
          const yLayer = baseLayerY + (stIdx / subStamps) * stepY;
          const lx = yLayer * stepLocalX - halfW;
          const ly = yLayer * stepLocalY - halfH;
          for (let k = 0; k < numStrips; k++) {
            const sx = k * stripW;
            const sw = Math.min(cw - sx, stripW + 1.6);
            ctx.drawImage(atlas, sx, srcY, sw, ch, lx + sx, ly + stripOffsetsY[k], sw, ch);
          }
        }
        if (z === pecZ2D && !pecNearDrawn2D) {
          drawPec2D(nearSide);
          pecNearDrawn2D = true;
        }
        drawLimbs2DAtZ(z, true);
        continue;
      }

      for (let stIdx = subStamps - 1; stIdx >= 0; stIdx--) {
        const yLayer = baseLayerY + (stIdx / subStamps) * stepY;
        const lx = yLayer * stepLocalX - halfW;
        const ly = yLayer * stepLocalY - halfH;

        if (hasWingFlap) {
          for (let wy = 0; wy < wingStrips; wy++) {
            const sy = wy * wingStripH;
            const sh = Math.min(ch - sy, wingStripH + 1.5);
            const wyOff = wingOffsetsPx[wy];
            ctx.drawImage(atlas, 0, srcY + sy, cw, sh, lx + wyOff * stepLocalX, ly + sy + wyOff * stepLocalY, cw, sh);
          }
        } else if (hasVertWave && !hasHorizWave) {
          for (let k = 0; k < numStrips; k++) {
            const sx = k * stripW;
            const sw = Math.min(cw - sx, stripW + 1.55);
            const vOff = stripOffsetsVert[k];
            ctx.drawImage(atlas, sx, srcY, sw, ch, lx + sx + vOff * stepLocalX, ly + vOff * stepLocalY, sw, ch);
          }
        } else {
          ctx.drawImage(atlas, 0, srcY, cw, ch, lx, ly, cw, ch);
        }
      }
      if (z === pecZ2D && !pecNearDrawn2D) {
        drawPec2D(nearSide);
        pecNearDrawn2D = true;
      }
      drawLimbs2DAtZ(z, true);
    }
    if (pecZ2D >= 0 && !pecNearDrawn2D) drawPec2D(nearSide);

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


  // ---------- 3b. WebGL 1.0 批处理鱼层（每条鱼 1 次 drawElements；不可用时自动回退 Canvas 2D） ----------
  const glCanvas = document.getElementById("tank-gl");
  const fgCanvas = document.getElementById("tank-fg");
  let fgCtx = null;
  let gl = null;
  let useGL = false;
  let glLost = false;
  const glStats = { drawCalls: 0, quads: 0 };

  const GL_MAX_QUADS = 4096;
  const GL_FLOATS_PER_VERT = 8;
  const glVerts = new Float32Array(GL_MAX_QUADS * 4 * GL_FLOATS_PER_VERT);
  let glQuadCount = 0;
  let glProg = null;
  let glVbo = null;
  let glIbo = null;
  let glLocPos = -1;
  let glLocUV = -1;
  let glLocView = null;
  let glLocAlpha = null;
  let glLocClip = null;
  let glLocTex = null;
  const glTexCache = new Map();

  const GL_VS = [
    "attribute vec2 aPos;",
    "attribute vec2 aUV;",
    "attribute vec4 aSrc;",
    "uniform vec2 uViewSize;",
    "varying vec2 vUV;",
    "varying float vScreenY;",
    "varying vec4 vSrc;",
    "void main() {",
    "  vec2 ndc = vec2((aPos.x / uViewSize.x) * 2.0 - 1.0, 1.0 - (aPos.y / uViewSize.y) * 2.0);",
    "  gl_Position = vec4(ndc, 0.0, 1.0);",
    "  vUV = aUV;",
    "  vScreenY = aPos.y;",
    "  vSrc = aSrc;",
    "}",
  ].join("\n");
  // 覆盖判定与 Canvas 2D 一致：以设备像素中心判定。
  // 1) 花园鳗沙面裁剪：Canvas clip 矩形下边缘为 sandY+4，像素中心在其下方则不画。
  // 2) 最近邻取样的纹素边界：Canvas 对落在源矩形之外的像素中心不绘制该次 drawImage，
  //    因此这里同样丢弃纹素中心落在源矩形之外的片元（否则旋转后的切片边缘会多出半个纹素的描边）。
  const GL_FS = [
    "#ifdef GL_FRAGMENT_PRECISION_HIGH",
    "precision highp float;",
    "#else",
    "precision mediump float;",
    "#endif",
    "uniform sampler2D uTex;",
    "uniform float uAlpha;",
    "uniform float uClipY;",
    "uniform vec2 uTexel;",
    "varying vec2 vUV;",
    "varying float vScreenY;",
    "varying vec4 vSrc;",
    "void main() {",
    "  if (vScreenY > uClipY) discard;",
    "  vec2 t = vUV / uTexel;",
    "  if (t.x < vSrc.x || t.y < vSrc.y || t.x > vSrc.z || t.y > vSrc.w) discard;",
    "  vec4 c = texture2D(uTex, vUV);",
    "  if (c.a <= 0.004) discard;",
    "  gl_FragColor = c * uAlpha;",
    "}",
  ].join("\n");

  function glCompile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error("shader: " + log);
    }
    return sh;
  }

  function glInitResources() {
    const vs = glCompile(gl.VERTEX_SHADER, GL_VS);
    const fs = glCompile(gl.FRAGMENT_SHADER, GL_FS);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error("link: " + gl.getProgramInfoLog(prog));
    }
    glProg = prog;
    gl.useProgram(prog);
    glLocPos = gl.getAttribLocation(prog, "aPos");
    glLocUV = gl.getAttribLocation(prog, "aUV");
    glLocView = gl.getUniformLocation(prog, "uViewSize");
    glLocAlpha = gl.getUniformLocation(prog, "uAlpha");
    glLocClip = gl.getUniformLocation(prog, "uClipY");
    glLocTex = gl.getUniformLocation(prog, "uTex");
    glLocTexel = gl.getUniformLocation(prog, "uTexel");
    glLocHalf = gl.getUniformLocation(prog, "uHalfDevPx");
    glLocSrcAttr = gl.getAttribLocation(prog, "aSrc");

    glVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, glVbo);
    gl.bufferData(gl.ARRAY_BUFFER, glVerts.byteLength, gl.DYNAMIC_DRAW);

    const idx = new Uint16Array(GL_MAX_QUADS * 6);
    for (let q = 0; q < GL_MAX_QUADS; q++) {
      const v = q * 4;
      const o = q * 6;
      idx[o] = v;
      idx[o + 1] = v + 1;
      idx[o + 2] = v + 2;
      idx[o + 3] = v + 2;
      idx[o + 4] = v + 1;
      idx[o + 5] = v + 3;
    }
    glIbo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, glIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);

    gl.enableVertexAttribArray(glLocPos);
    gl.vertexAttribPointer(glLocPos, 2, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(glLocUV);
    gl.vertexAttribPointer(glLocUV, 2, gl.FLOAT, false, 32, 8);
    gl.enableVertexAttribArray(glLocSrcAttr);
    gl.vertexAttribPointer(glLocSrcAttr, 4, gl.FLOAT, false, 32, 16);

    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.STENCIL_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.uniform1i(glLocTex, 0);
    gl.activeTexture(gl.TEXTURE0);
    glTexCache.clear();
    selTex = null;
    selTexW = 0;
    selTexH = 0;
  }
  let glLocSrcAttr = -1;
  let glLocTexel = null;
  let glLocHalf = null;

  function glMakeTexture() {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  function glTextureFor(baked) {
    let tex = glTexCache.get(baked.id);
    if (tex) return tex;
    tex = glMakeTexture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, baked.atlas);
    glTexCache.set(baked.id, tex);
    return tex;
  }

  // 选中圈：用同一套 Canvas 2D 指令离屏画好椭圆描边+淡填充，再作为纹理贴入鱼层，
  // 保证抗锯齿与叠放顺序（在后方鱼之上、选中鱼之下）与 Canvas 2D 路径完全一致。
  let selCanvas = null;
  let selCtx = null;
  let selTex = null;
  let selTexW = 0;
  let selTexH = 0;
  let selCssW = 0;
  let selCssH = 0;

  function prepareSelectionTexture(rx, ry) {
    const pad = 4;
    const cssW = Math.ceil((rx + pad) * 2);
    const cssH = Math.ceil((ry + pad) * 2);
    const pw = Math.max(1, Math.ceil(cssW * dpr));
    const ph = Math.max(1, Math.ceil(cssH * dpr));
    if (!selCanvas) {
      selCanvas = document.createElement("canvas");
      selCtx = selCanvas.getContext("2d");
    }
    if (selCanvas.width !== pw || selCanvas.height !== ph) {
      selCanvas.width = pw;
      selCanvas.height = ph;
    }
    selCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    selCtx.clearRect(0, 0, cssW + 2, cssH + 2);
    selCtx.strokeStyle = "rgba(180, 248, 255, 0.9)";
    selCtx.fillStyle = "rgba(140, 236, 255, 0.15)";
    selCtx.lineWidth = 2;
    selCtx.beginPath();
    selCtx.ellipse(cssW * 0.5, cssH * 0.5, rx, ry, 0, 0, Math.PI * 2);
    selCtx.fill();
    selCtx.stroke();
    if (!selTex) selTex = glMakeTexture();
    gl.bindTexture(gl.TEXTURE_2D, selTex);
    if (selTexW !== pw || selTexH !== ph) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, selCanvas);
      selTexW = pw;
      selTexH = ph;
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, selCanvas);
    }
    selCssW = pw / dpr;
    selCssH = ph / dpr;
  }

  // 当前批次绑定的纹理与状态
  let batchTex = null;
  let batchAlpha = 1;
  let batchClip = 1e9;
  let batchTexelW = 1, batchTexelH = 1;

  function glFlushBatch() {
    if (glQuadCount === 0) return;
    gl.bindTexture(gl.TEXTURE_2D, batchTex);
    gl.uniform1f(glLocAlpha, batchAlpha);
    gl.uniform1f(glLocClip, batchClip);
    gl.uniform2f(glLocTexel, batchTexelW, batchTexelH);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, glVerts.subarray(0, glQuadCount * 4 * GL_FLOATS_PER_VERT));
    gl.drawElements(gl.TRIANGLES, glQuadCount * 6, gl.UNSIGNED_SHORT, 0);
    glStats.drawCalls++;
    glStats.quads += glQuadCount;
    glQuadCount = 0;
  }

  function glBeginBatch(tex, alpha, clipY, texelW, texelH) {
    if (glQuadCount > 0) glFlushBatch();
    batchTex = tex;
    batchAlpha = alpha;
    batchClip = clipY;
    batchTexelW = texelW;
    batchTexelH = texelH;
  }

  // 当前鱼的 2D 仿射矩阵（与 Canvas ctx 变换逐步一致）
  let mA = 1, mB = 0, mC = 0, mD = 1, mE = 0, mF = 0;
  function mIdentity() { mA = 1; mB = 0; mC = 0; mD = 1; mE = 0; mF = 0; }
  function mTranslate(tx, ty) {
    mE = mA * tx + mC * ty + mE;
    mF = mB * tx + mD * ty + mF;
  }
  function mRotate(th) {
    const cs = Math.cos(th);
    const sn = Math.sin(th);
    const a = mA, b = mB, c = mC, d = mD;
    mA = a * cs + c * sn;
    mB = b * cs + d * sn;
    mC = c * cs - a * sn;
    mD = d * cs - b * sn;
  }
  function mScale(sx, sy) {
    mA *= sx;
    mB *= sx;
    mC *= sy;
    mD *= sy;
  }

  // 把一个「局部坐标矩形 + 图集源矩形」写成 4 个顶点（位置经当前鱼的仿射矩阵变换到 CSS 屏幕坐标）
  function glPushQuad(dx, dy, dw, dh, sx, sy, sw, sh, texW, texH) {
    if (glQuadCount >= GL_MAX_QUADS) glFlushBatch();
    let o = glQuadCount * 32;
    const x1 = dx + dw;
    const y1 = dy + dh;
    const u0 = sx / texW;
    const v0 = sy / texH;
    const u1 = (sx + sw) / texW;
    const v1 = (sy + sh) / texH;
    const sR = sx + sw;
    const sB = sy + sh;

    glVerts[o] = mA * dx + mC * dy + mE;
    glVerts[o + 1] = mB * dx + mD * dy + mF;
    glVerts[o + 2] = u0; glVerts[o + 3] = v0;
    glVerts[o + 4] = sx; glVerts[o + 5] = sy; glVerts[o + 6] = sR; glVerts[o + 7] = sB;

    glVerts[o + 8] = mA * x1 + mC * dy + mE;
    glVerts[o + 9] = mB * x1 + mD * dy + mF;
    glVerts[o + 10] = u1; glVerts[o + 11] = v0;
    glVerts[o + 12] = sx; glVerts[o + 13] = sy; glVerts[o + 14] = sR; glVerts[o + 15] = sB;

    glVerts[o + 16] = mA * dx + mC * y1 + mE;
    glVerts[o + 17] = mB * dx + mD * y1 + mF;
    glVerts[o + 18] = u0; glVerts[o + 19] = v1;
    glVerts[o + 20] = sx; glVerts[o + 21] = sy; glVerts[o + 22] = sR; glVerts[o + 23] = sB;

    glVerts[o + 24] = mA * x1 + mC * y1 + mE;
    glVerts[o + 25] = mB * x1 + mD * y1 + mF;
    glVerts[o + 26] = u1; glVerts[o + 27] = v1;
    glVerts[o + 28] = sx; glVerts[o + 29] = sy; glVerts[o + 30] = sR; glVerts[o + 31] = sB;
    glQuadCount++;
  }

  function glBeginFrame() {
    glStats.drawCalls = 0;
    glStats.quads = 0;
    glQuadCount = 0;
    if (glLost) return;
    gl.viewport(0, 0, glCanvas.width, glCanvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(glProg);
    gl.uniform2f(glLocView, viewW, viewH);
  }

  function drawStackedFishGL(f, isSelected) {
    const baked = bakeSpecies(f.speciesId);
    if (!baked) return null;

    const zNorm = f.z / Math.max(1, engine.depth);
    const depthScale = 0.84 + zNorm * 0.28;
    const basePxScale = (94 * f.sizeScale) / baked.maxSpan;
    const pxScale = basePxScale * depthScale;

    const L = baked.L;
    const layerStep = baked.layerStep;
    const pulseX = f.pulseScaleX || 1.0;
    const pulseY = f.pulseScaleY || 1.0;
    const stepY = layerStep * COS_P * pxScale * pulseY;
    const minSlicePx = Math.max(0.55, SIN_P * pxScale * pulseY);
    const maxSubStepPx = Math.max(0.68, Math.min(0.94, minSlicePx * 0.84));
    const subStamps = Math.max(2, Math.min(5, Math.ceil(stepY / maxSubStepPx)));

    const cw = baked.cw;
    const ch = baked.ch;
    const halfW = cw * 0.5;
    const halfH = ch * 0.5;

    const loc = f.locomotion;
    const hasHorizWave = f.canBend && loc !== EngineMod.LOCOMOTION.RIGID_FIN_FISH && Math.abs(f.waveAmp) > 0.01;
    const hasVertWave = Math.abs(f.verticalWaveAmp || 0) > 0.02;
    const hasWingFlap = Math.abs(f.wingAmp || 0) > 0.05;
    const isGardenEel = loc === EngineMod.LOCOMOTION.GARDEN_EEL;
    const isSessile = loc === EngineMod.LOCOMOTION.SESSILE_SWAY;

    let numStrips = 1;
    if (hasHorizWave) {
      numStrips = Math.max(8, Math.min(10, Math.ceil(cw / 6.5)));
    } else if (hasVertWave) {
      numStrips = Math.max(8, Math.min(10, Math.ceil(cw / 6.8)));
    }
    const stripW = cw / numStrips;

    const stripOffsetsY = scratchStripY;
    const stripOffsetsVert = scratchVert;
    const headCut = f.waveHeadCut != null ? f.waveHeadCut : 0.18;

    if (hasHorizWave) {
      const isEel = loc === EngineMod.LOCOMOTION.EEL_ANGUILIFORM;
      const isFast = loc === EngineMod.LOCOMOTION.FISH_FAST_CRUISE;
      const isRigidFin = loc === EngineMod.LOCOMOTION.RIGID_FIN_FISH;
      const maxWaveVox = isEel ? 4.8 : isFast ? 3.0 : isRigidFin ? 1.1 : 3.8;
      const maxTurnVox = isEel ? 4.2 : isFast ? 3.2 : isRigidFin ? 1.2 : 3.8;
      const waveAmpVox = clampNum(f.waveAmp * (isEel ? 3.2 : 2.9), -maxWaveVox, maxWaveVox);
      const turnBendVox = clampNum(f.turnBend * 3.1, -maxTurnVox, maxTurnVox);
      const waveK = isEel ? 5.2 : 3.6;
      const expPow = isEel ? 1.3 : 2.0;

      for (let k = numStrips - 1; k >= 0; k--) {
        const s = 1 - (k + 0.5) / numStrips;
        const sBody = Math.max(0, (s - headCut) / Math.max(0.1, 1 - headCut));
        let off =
          waveAmpVox * Math.pow(sBody, expPow) * Math.sin(f.wavePhase - waveK * sBody) +
          turnBendVox * sBody * sBody;
        if (k < numStrips - 1) {
          const prev = stripOffsetsY[k + 1];
          off = clampNum(off, prev - 0.62, prev + 0.62);
        }
        stripOffsetsY[k] = off;
      }
    }

    if (hasVertWave && !hasHorizWave) {
      const maxVertVox = clampNum((f.verticalWaveAmp || 0) * 2.6, 0, 3.3);
      const vertVox = scratchWing;
      for (let k = numStrips - 1; k >= 0; k--) {
        const s = 1 - (k + 0.5) / numStrips;
        const sBody = Math.max(0, (s - 0.16) / 0.84);
        let v = maxVertVox * sBody * sBody * Math.sin(f.verticalWavePhase - 3.3 * sBody);
        if (k < numStrips - 1) {
          const prev = vertVox[k + 1];
          v = clampNum(v, prev - 0.58, prev + 0.58);
        }
        vertVox[k] = v;
        stripOffsetsVert[k] = v * pxScale;
      }
    }

    const screenTilt = -f.pitch * Math.cos(f.yaw);
    const projW = (Math.abs(Math.cos(f.yaw)) * baked.extX + Math.abs(Math.sin(f.yaw)) * baked.extY) * pxScale * pulseX;
    const projH = (baked.vertSpan * COS_P + (Math.abs(Math.sin(f.yaw)) * baked.extX + Math.abs(Math.cos(f.yaw)) * baked.extY) * SIN_P) * pxScale * pulseY;

    const hoverBob = (!f.isBottomLocked && f.state === EngineMod.STATES.HOVER && !isGardenEel && !isSessile)
      ? Math.sin(f.pectoralPhase * 0.6) * 1.6
      : 0;

    let drawY = f.y - (f.crawlBob || 0) + hoverBob;
    const sandY = sandYAt(f.x);
    if (f.isBottomLocked && !isGardenEel) {
      drawY = sandY - projH * 0.36 - (f.crawlBob || 0);
    } else if (isGardenEel) {
      const uprightH = baked.extX * pxScale;
      drawY = sandY - uprightH * (0.46 - (f.buriedRatio || 0.42) * 0.65);
    }

    const hit = {
      id: f.id,
      x: f.x,
      y: drawY,
      rx: Math.max(22, projW * 0.56),
      ry: Math.max(18, projH * 0.56),
      fish: f,
    };
    if (glLost) return hit;

    const clipY = isGardenEel ? sandY + 4 : 1e9;

    // 选中圈：位于 translate(f.x, drawY) 之后、旋转之前，屏幕轴对齐
    if (isSelected) {
      const rx = projW * 0.62 + 10;
      const ry = projH * 0.62 + 10;
      if (glQuadCount > 0) glFlushBatch();
      prepareSelectionTexture(rx, ry);
      glBeginBatch(selTex, 1, clipY, 1 / selTexW, 1 / selTexH);
      mIdentity();
      glPushQuad(f.x - selCssW * 0.5, drawY - selCssH * 0.5, selCssW, selCssH, 0, 0, selTexW, selTexH, selTexW, selTexH);
      glFlushBatch();
    }

    mIdentity();
    mTranslate(f.x, drawY);
    if (isGardenEel) {
      const uprightH = baked.extX * pxScale;
      mTranslate(0, uprightH * 0.42);
      mRotate(-Math.PI * 0.5 + (f.swayAngle || 0));
      mTranslate(0, -uprightH * 0.42);
    } else if (isSessile && Math.abs(f.swayAngle || 0) > 0.001) {
      mTranslate(0, projH * 0.42);
      mRotate(f.swayAngle);
      mTranslate(0, -projH * 0.42);
    } else {
      mRotate(screenTilt);
    }

    const alpha = zNorm < 0.35 ? 0.85 + (zNorm / 0.35) * 0.15 : 1;

    const midLayer = (L - 1) * 0.5;
    const cosYaw = Math.cos(f.yaw);
    const sinYaw = Math.sin(f.yaw);
    const invScreenY = 1 / (pxScale * pulseX * SIN_P);
    const stepLocalX = invScreenY * sinYaw;
    const stepLocalY = invScreenY * cosYaw;

    const wingStrips = hasWingFlap ? Math.max(10, Math.min(14, Math.ceil(ch / 3.8))) : 1;
    const wingStripH = ch / wingStrips;
    const wingOffsetsPx = scratchWing;
    if (hasWingFlap) {
      const wingVox = scratchWing;
      const midW = Math.floor(wingStrips / 2);
      for (let wy = 0; wy < wingStrips; wy++) {
        const wingNorm = Math.abs((wy + 0.5) / wingStrips - 0.5) * 2;
        wingVox[wy] = Math.sin(f.wingPhase - wingNorm * 1.4) * Math.min(3.2, f.wingAmp * 2.8) * Math.pow(wingNorm, 1.4);
      }
      for (let wy = midW + 1; wy < wingStrips; wy++) {
        wingVox[wy] = clampNum(wingVox[wy], wingVox[wy - 1] - 0.55, wingVox[wy - 1] + 0.55);
      }
      for (let wy = midW - 1; wy >= 0; wy--) {
        wingVox[wy] = clampNum(wingVox[wy], wingVox[wy + 1] - 0.55, wingVox[wy + 1] + 0.55);
      }
      for (let wy = 0; wy < wingStrips; wy++) wingOffsetsPx[wy] = wingVox[wy] * pxScale;
    }

    mScale(1, SIN_P);
    mRotate(f.yaw);
    mScale(pxScale * pulseX, pxScale * pulseX);

    const atlas = baked.atlas;
    const texW = atlas.width;
    const texH = atlas.height;
    const atlasStride = baked.atlasStride;
    const layerPresent = baked.layerPresent;
    const tex = glTextureFor(baked);

    const pecMeta = baked.pecMeta;
    const dorsalFl = baked.dorsalFlutter;
    const nearSide = cosYaw >= 0 ? 1 : -1;
    const farSide = -nearSide;

    function pushPecGL(side) {
      if (!pecMeta) return;
      const ang = side > 0 ? (f.pectoralRightAngle || 0) : (f.pectoralLeftAngle || 0);
      const flare = clampNum(side > 0 ? (f.pectoralRightFlare || 0.88) : (f.pectoralLeftFlare || 0.88), 0.55, 1.25);
      const axLocal = pecMeta.anchorX - baked.minX + baked.pad;
      const stripIdx = hasHorizWave && numStrips > 1 ? Math.max(0, Math.min(numStrips - 1, Math.floor(axLocal / stripW))) : -1;
      const waveOffY = stripIdx >= 0 ? stripOffsetsY[stripIdx] : 0;
      const srcX = side > 0 ? pecMeta.rightX : pecMeta.leftX;
      const srcY = side > 0 ? pecMeta.rightY : pecMeta.leftY;
      const pivY = side > 0 ? pecMeta.pivotYRight : pecMeta.pivotYLeft;
      const clampedAng = clampNum(ang, -0.28, 0.58);
      const rot = -side * (clampedAng - pecMeta.restAngle);
      const sA = mA, sB = mB, sC = mC, sD = mD, sE = mE, sF = mF;
      for (let t = 0; t < pecMeta.thickness; t++) {
        const yLayer = -(pecMeta.anchorZ + t * 0.52 - midLayer) * stepY;
        const ax = axLocal - halfW + yLayer * stepLocalX;
        const ay = (pecMeta.anchorY + side * pecMeta.offsetY - baked.minY + baked.pad) - halfH + yLayer * stepLocalY + waveOffY;
        mA = sA; mB = sB; mC = sC; mD = sD; mE = sE; mF = sF;
        mTranslate(ax, ay);
        mRotate(rot);
        mScale(1, flare);
        glPushQuad(-pecMeta.pivotX, -pivY, pecMeta.w, pecMeta.h, srcX, srcY, pecMeta.w, pecMeta.h, texW, texH);
      }
      mA = sA; mB = sB; mC = sC; mD = sD; mE = sE; mF = sF;
    }

    // 整条鱼（含远/近侧可活动胸鳍 + 海马高频扇动背鳍 + 全身切片）依然合并为同一批：1 次 bufferSubData + 1 次 drawElements！
    glBeginBatch(tex, alpha, clipY, 1 / texW, 1 / texH);

    const limbMetaGL = baked.limbMeta;
    function pushLimbsGLAtZ(z, wantNear) {
      if (!limbMetaGL || !limbMetaGL.byZ[z]) return;
      const plist = limbMetaGL.byZ[z];
      const sA = mA, sB = mB, sC = mC, sD = mD, sE = mE, sF = mF;
      for (let i = 0; i < plist.length; i++) {
        const p = plist[i];
        const isNear = p.side === 0 ? true : (p.side * nearSide > 0);
        if (isNear !== wantNear) continue;
        const pose = evalLimbPose(limbMetaGL.mode, p, f);
        const axLocal = p.anchorX - baked.minX + baked.pad;
        const ayLocal = p.anchorY - baked.minY + baked.pad;
        const zLift = pose.zLift || 0;
        const tipZLift = pose.tipZLift || 0;
        for (let t = 0; t < p.thickness; t++) {
          const yLayer = -(p.anchorZ + t * 0.55 + zLift - midLayer) * stepY;
          const ax = axLocal - halfW + yLayer * stepLocalX;
          const ay = ayLocal - halfH + yLayer * stepLocalY;
          mA = sA; mB = sB; mC = sC; mD = sD; mE = sE; mF = sF;
          mTranslate(ax, ay);
          mRotate(pose.baseAngle);
          mScale(pose.scaleX, 1);
          const s0 = p.segments[0];
          glPushQuad(-s0.pivotX, -s0.pivotY, s0.w, s0.h, s0.srcX, s0.srcY, s0.w, s0.h, texW, texH);
          if (p.segments.length > 1) {
            const s1 = p.segments[1];
            if (!tipZLift) {
              mTranslate(s0.tipX - s0.pivotX, s0.tipY - s0.pivotY);
              mRotate(pose.seg2Bend);
              glPushQuad(-s1.pivotX, -s1.pivotY, s1.w, s1.h, s1.srcX, s1.srcY, s1.w, s1.h, texW, texH);
            } else {
              const dx0 = (s0.tipX - s0.pivotX) * pose.scaleX;
              const dy0 = s0.tipY - s0.pivotY;
              const c0 = Math.cos(pose.baseAngle), s0a = Math.sin(pose.baseAngle);
              const tipShift = -tipZLift * stepY;
              const tx = ax + dx0 * c0 - dy0 * s0a + tipShift * stepLocalX;
              const ty = ay + dx0 * s0a + dy0 * c0 + tipShift * stepLocalY;
              mA = sA; mB = sB; mC = sC; mD = sD; mE = sE; mF = sF;
              mTranslate(tx, ty);
              mRotate(pose.baseAngle + pose.seg2Bend);
              mScale(pose.scaleX, 1);
              glPushQuad(-s1.pivotX, -s1.pivotY, s1.w, s1.h, s1.srcX, s1.srcY, s1.w, s1.h, texW, texH);
            }
          }
        }
      }
      mA = sA; mB = sB; mC = sC; mD = sD; mE = sE; mF = sF;
    }
    const pecZGL = pecMeta ? Math.max(0, Math.min(L - 1, Math.round(pecMeta.anchorZ))) : -1;
    let pecFarDrawnGL = false;
    let pecNearDrawnGL = false;

    for (let z = 0; z < L; z++) {
      if (z === pecZGL && !pecFarDrawnGL) {
        pushPecGL(farSide);
        pecFarDrawnGL = true;
      }
      pushLimbsGLAtZ(z, false);
      const dfItem = dorsalFl ? dorsalFl.byZ[z] : null;
      if (!layerPresent[z] && !dfItem) continue;
      const srcY = z * atlasStride;
      const baseLayerY = -(z - midLayer) * stepY;

      if (dfItem) {
        const zSpan = Math.max(1, dorsalFl.zMax - dorsalFl.zMin);
        const zFrac = (z - dorsalFl.zMin) / zSpan;
        const flWave = Math.sin((f.dorsalFlutterPhase || 0) - zFrac * dorsalFl.waveK) * dorsalFl.waveAmpVox * (f.dorsalFlutterAmp || 1);
        const segs = 3;
        const segW = dfItem.w / segs;
        for (let stIdx = subStamps - 1; stIdx >= 0; stIdx--) {
          const yLayer = baseLayerY + (stIdx / subStamps) * stepY;
          const bx = (dfItem.x0 - baked.minX + baked.pad) - halfW + yLayer * stepLocalX;
          const by = (dfItem.y0 - baked.minY + baked.pad) - halfH + yLayer * stepLocalY;
          for (let s = 0; s < segs; s++) {
            const sx = s * segW;
            const sw = Math.min(dfItem.w - sx, segW + 0.6);
            const rimFrac = 1 - (sx + sw * 0.5) / dfItem.w;
            const dy = flWave * rimFrac * rimFrac;
            glPushQuad(bx + sx, by + dy, sw, dfItem.h, dfItem.srcX + sx, dfItem.srcY, sw, dfItem.h, texW, texH);
          }
        }
      }
      if (!layerPresent[z]) continue;

      if (hasHorizWave && numStrips > 1) {
        for (let stIdx = subStamps - 1; stIdx >= 0; stIdx--) {
          const yLayer = baseLayerY + (stIdx / subStamps) * stepY;
          const lx = yLayer * stepLocalX - halfW;
          const ly = yLayer * stepLocalY - halfH;
          for (let k = 0; k < numStrips; k++) {
            const sx = k * stripW;
            const sw = Math.min(cw - sx, stripW + 1.6);
            glPushQuad(lx + sx, ly + stripOffsetsY[k], sw, ch, sx, srcY, sw, ch, texW, texH);
          }
        }
        if (z === pecZGL && !pecNearDrawnGL) {
          pushPecGL(nearSide);
          pecNearDrawnGL = true;
        }
        pushLimbsGLAtZ(z, true);
        continue;
      }

      for (let stIdx = subStamps - 1; stIdx >= 0; stIdx--) {
        const yLayer = baseLayerY + (stIdx / subStamps) * stepY;
        const lx = yLayer * stepLocalX - halfW;
        const ly = yLayer * stepLocalY - halfH;

        if (hasWingFlap) {
          for (let wy = 0; wy < wingStrips; wy++) {
            const sy = wy * wingStripH;
            const sh = Math.min(ch - sy, wingStripH + 1.5);
            const wyOff = wingOffsetsPx[wy];
            glPushQuad(lx + wyOff * stepLocalX, ly + sy + wyOff * stepLocalY, cw, sh, 0, srcY + sy, cw, sh, texW, texH);
          }
        } else if (hasVertWave && !hasHorizWave) {
          for (let k = 0; k < numStrips; k++) {
            const sx = k * stripW;
            const sw = Math.min(cw - sx, stripW + 1.55);
            const vOff = stripOffsetsVert[k];
            glPushQuad(lx + sx + vOff * stepLocalX, ly + vOff * stepLocalY, sw, ch, sx, srcY, sw, ch, texW, texH);
          }
        } else {
          glPushQuad(lx, ly, cw, ch, 0, srcY, cw, ch, texW, texH);
        }
      }
      if (z === pecZGL && !pecNearDrawnGL) {
        pushPecGL(nearSide);
        pecNearDrawnGL = true;
      }
      pushLimbsGLAtZ(z, true);
    }
    if (pecZGL >= 0 && !pecNearDrawnGL) pushPecGL(nearSide);

    glFlushBatch();
    return hit;
  }

  function initGLRenderer() {
    const force2d = /(?:^|[?&])renderer=2d(?:&|$)/.test(location.search);
    if (!glCanvas || !fgCanvas || force2d) return false;
    try {
      gl = glCanvas.getContext("webgl", {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: true,
        powerPreference: "high-performance",
      }) || glCanvas.getContext("experimental-webgl", {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: true,
      });
      if (!gl) return false;
      fgCtx = fgCanvas.getContext("2d", { alpha: true });
      if (!fgCtx) return false;
      glInitResources();
    } catch (err) {
      gl = null;
      return false;
    }
    glCanvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      glLost = true;
    });
    glCanvas.addEventListener("webglcontextrestored", () => {
      try {
        glInitResources();
        glLost = false;
      } catch (err) {
        glLost = true;
      }
    });
    return true;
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
    if (useGL) {
      glCanvas.width = Math.round(viewW * dpr);
      glCanvas.height = Math.round(viewH * dpr);
      fgCanvas.width = Math.round(viewW * dpr);
      fgCanvas.height = Math.round(viewH * dpr);
      fgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    engine.resize(viewW, viewH, 360);
    initEnvironment();
    buildStaticBackground();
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
    if (useGL) glBeginFrame();
    for (let i = 0; i < snap.length; i++) {
      const f = snap[i];
      const isSel = f.id === selectedFishId;
      const hb = useGL ? drawStackedFishGL(f, isSel) : drawStackedFish(f, isSel);
      if (hb) {
        hitBoxes.push(hb);
        if (isSel) selectedHit = hb;
      }
    }
    lastHitBoxes = hitBoxes;

    // 5. 前景水草 + 上升气泡（WebGL 模式下画在前景叠加画布上，保持在鱼之前）
    if (useGL) {
      fgCtx.setTransform(1, 0, 0, 1, 0, 0);
      fgCtx.clearRect(0, 0, fgCanvas.width, fgCanvas.height);
      fgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawPlantList(plantsFront, engine.time, fgCtx);
      updateAndDrawBubbles(rawDt, engine.time, fgCtx);
    } else {
      drawPlantList(plantsFront, engine.time);
      updateAndDrawBubbles(rawDt, engine.time);
    }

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

  // 启动：手机竖屏（宽度 < 640）默认 9 条，桌面保持 12 条；滑块范围仍为 5..25
  useGL = initGLRenderer();
  if (!useGL) {
    if (glCanvas) glCanvas.classList.add("renderer-off");
    if (fgCanvas) fgCanvas.classList.add("renderer-off");
  }
  window.YuceAquarium.renderer = useGL ? "webgl" : "2d";
  window.YuceAquarium.glStats = glStats;
  window.YuceAquarium.getLimbStates = function (f) {
    const b = bakeSpecies(f.speciesId);
    if (!b || !b.limbMeta) return [];
    return b.limbMeta.parts.map((p) => Object.assign({ kind: p.kind, side: p.side, group: p.group }, evalLimbPose(b.limbMeta.mode, p, f)));
  };

  const isFinShowcase = /(?:^|[?&])showcase=fins(?:&|$)/.test(location.search);
  const isLimbShowcase = /(?:^|[?&])showcase=limbs(?:&|$)/.test(location.search);
  const defaultFishCount = isLimbShowcase ? 5 : isFinShowcase ? 6 : (window.innerWidth < 640 ? 9 : 12);
  rngCount.value = String(defaultFishCount);
  resize();
  if (isLimbShowcase) {
    engine.clear();
    selectedFishId = null;
    fishCard.classList.remove("open");
    const showcaseIds = ["dazhaxie", "qingwa", "zhenshao", "youyu", "duixia"];
    for (const id of showcaseIds) {
      const sp = SPECIES_BY_ID[id];
      const st = STACK_BY_ID[id];
      if (!sp || !st) continue;
      bakeSpecies(id);
      engine.addFish(sp, st);
    }
    elCount.textContent = engine.fish.length + " 只 · 肢体样例";
    valCount.textContent = String(engine.fish.length);
  } else if (isFinShowcase) {
    engine.clear();
    selectedFishId = null;
    fishCard.classList.remove("open");
    const showcaseIds = ["lanqijinqiang", "lanqijinqiang", "jiyu", "jiyu", "haima", "haima"];
    for (const id of showcaseIds) {
      const sp = SPECIES_BY_ID[id];
      const st = STACK_BY_ID[id];
      if (!sp || !st) continue;
      bakeSpecies(id);
      engine.addFish(sp, st);
    }
    elCount.textContent = engine.fish.length + " 条鱼 · 鱼鳍样例";
    valCount.textContent = String(engine.fish.length);
  } else {
    repopulate(defaultFishCount);
  }
  requestAnimationFrame(frame);
})();
