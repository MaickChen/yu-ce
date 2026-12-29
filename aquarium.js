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
          palIdx: Math.floor(rng() * 3),
          leaves: rng() < 0.45 ? 1 + Math.floor(rng() * 2) : 0,
          leafSide: Math.floor(rng() * 2),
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
      spriteIdx: Math.min(4, Math.floor(((1.8 + r() * 4.8) - 1.8) / 4.8 * 5)),
    };
  }

  function sandYAt(x) {
    return EngineMod.sandSurfaceY(x, viewH);
  }

  // ---------- 像素风背景：统一像素网格（1 个背景像素 = BG_PX 个 CSS 像素） ----------
  // 所有背景元素先画在低分辨率离屏画布上，再用最近邻整数放大贴回，保证方块像素、硬边缘。
  const BG_PX = 3;
  let bgPixW = 1;
  let bgPixH = 1;
  const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function bayer4(x, y) {
    return (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
  }
  function hexRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function makePixCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, w);
    c.height = Math.max(1, h);
    const g = c.getContext("2d");
    return [c, g];
  }

  // 低分辨率像素图 → 屏幕（最近邻放大，像素对齐到网格）
  function blitPix(target, low, dxPix, dyPix) {
    target.imageSmoothingEnabled = false;
    target.drawImage(
      low, 0, 0, low.width, low.height,
      dxPix * BG_PX, dyPix * BG_PX, low.width * BG_PX, low.height * BG_PX
    );
  }

  // 静态背景离屏缓存：只在 resize() 时重画一次，逐帧仅整张贴回（源画布帧间不被改写，无 GPU 同步）
  let bgWaterCanvas = null;
  let bgSandCanvas = null;
  let plantLayerBack = null;
  let plantLayerBackCtx = null;
  let plantLayerFront = null;
  let plantLayerFrontCtx = null;

  // ---------- 白天 / 下午 / 晚上 三套像素光照调色板 ----------
  // 时段划分（按观看者本地时间）：白天 06:00–16:00，下午 16:00–19:00，晚上 19:00–次日 06:00
  const LIGHT_THEMES = {
    day: {
      water: ["#bdeefa", "#a3e2f4", "#86d2ec", "#69c0e2", "#51acd6", "#3f97c6", "#3384b4", "#2a72a1", "#24628f", "#1f557f"],
      sand: ["#ecdcb2", "#e2cf9f", "#d6c08e", "#c9b17e", "#bba26f"],
      rayBright: [236, 252, 255, 132], rayDim: [214, 244, 255, 104],
      surf: "rgba(236, 252, 255, 0.55)", surfLine: "#f4feff",
      plants: [
        { outline: "#1d5a3c", dark: "#2b7a48", mid: "#3f9a55", light: "#62bd6a", tip: "#8fd67e" },
        { outline: "#1f5e46", dark: "#2c8256", mid: "#43a364", light: "#69c47a", tip: "#97dc8c" },
        { outline: "#245a34", dark: "#347a3e", mid: "#4a9a4a", light: "#72bd5c", tip: "#a2d872" },
      ],
      dune: "#cdbd97", duneD: "#bfae88", edge: "#f6ecc9", edgeD: "#b39a68", ripple: "#bda677", rippleL: "#f1e4bf",
      stones: [
        { base: "#b9ab8c", light: "#d9cdb0", dark: "#8d8066", line: "#5f5644" },
        { base: "#9fa39c", light: "#c3c7bf", dark: "#767b76", line: "#4f5450" },
        { base: "#c7b28e", light: "#e3d3b2", dark: "#9a8562", line: "#66563d" },
        { base: "#8e969b", light: "#b6c0c4", dark: "#677075", line: "#454d52" },
      ],
      stoneShadow: "#9c885f", stoneHi: "#f4ecd6",
      shadowRGB: "24, 55, 76", shadowBoost: 0,
      bubble: { "#": "rgba(230, 250, 255, 0.9)", o: "rgba(214, 244, 252, 0.45)", "*": "#ffffff" },
      // 鱼体时段环境色 / 景深水雾：tint 乘色，fog 为远处鱼向水色混合的比例
      fishTint: [1.0, 1.0, 1.0], fogColor: [0.30, 0.60, 0.78], fogNear: 0.0, fogFar: 0.16,
      rayGain: 1.0, rayCount: 6,
      patch: [214, 244, 255, 0.62],
    },
    afternoon: {
      water: ["#b9dbe6", "#a3cddd", "#8cbdd2", "#77acc6", "#649bba", "#548aad", "#477a9f", "#3d6b90", "#345c80", "#2c4e70"],
      sand: ["#f1dcae", "#e8cd97", "#dcbc83", "#cfab72", "#c09a63"],
      rayBright: [255, 236, 176, 140], rayDim: [255, 214, 132, 108],
      surf: "rgba(255, 226, 160, 0.6)", surfLine: "#fff1c4",
      plants: [
        { outline: "#24543a", dark: "#347444", mid: "#4a9450", light: "#74b862", tip: "#a6d276" },
        { outline: "#275840", dark: "#367c4e", mid: "#4e9c5c", light: "#7abe6c", tip: "#acd680" },
        { outline: "#2c5432", dark: "#3e743a", mid: "#569446", light: "#84b858", tip: "#b6d26c" },
      ],
      dune: "#d2b98a", duneD: "#c2a878", edge: "#fbe9bd", edgeD: "#b8925c", ripple: "#c09c66", rippleL: "#f6e2b2",
      stones: [
        { base: "#bfa982", light: "#e0cba4", dark: "#907a5a", line: "#62523a" },
        { base: "#a4a294", light: "#c9c6b6", dark: "#787668", line: "#504f46" },
        { base: "#ccad80", light: "#e9d0a6", dark: "#9c7e56", line: "#685234" },
        { base: "#929498", light: "#bcbec0", dark: "#686c72", line: "#464a50" },
      ],
      stoneShadow: "#a08456", stoneHi: "#fbf0d2",
      shadowRGB: "40, 50, 66", shadowBoost: 0,
      bubble: { "#": "rgba(255, 246, 222, 0.9)", o: "rgba(255, 236, 196, 0.42)", "*": "#fffdf2" },
      fishTint: [1.0, 0.95, 0.86], fogColor: [0.36, 0.58, 0.66], fogNear: 0.02, fogFar: 0.20,
      rayGain: 1.0, rayCount: 6,
      patch: [255, 214, 140, 0.66],
    },
    night: {
      water: ["#3a5a8e", "#32507f", "#2b4671", "#253d64", "#203558", "#1b2e4d", "#172843", "#14223a", "#111d32", "#0e182a"],
      sand: ["#313644", "#2c313e", "#272c38", "#222732", "#1e222c"],
      rayBright: [206, 224, 255, 118], rayDim: [168, 196, 240, 88],
      surf: "rgba(176, 204, 246, 0.42)", surfLine: "#d6e4ff",
      plants: [
        { outline: "#0a2220", dark: "#11352e", mid: "#19483c", light: "#265e4c", tip: "#38725a" },
        { outline: "#0b2424", dark: "#123832", mid: "#1a4c42", light: "#286252", tip: "#3a7660" },
        { outline: "#0e221c", dark: "#15362a", mid: "#1e4a36", light: "#2c6044", tip: "#3e7450" },
      ],
      dune: "#282c38", duneD: "#222632", edge: "#485066", edgeD: "#20242e", ripple: "#21252f", rippleL: "#3e4558",
      stones: [
        { base: "#444856", light: "#5c6274", dark: "#323642", line: "#20232c" },
        { base: "#404a56", light: "#586472", dark: "#2e3640", line: "#1e242c" },
        { base: "#484a54", light: "#606470", dark: "#34363e", line: "#22242a" },
        { base: "#3c4654", light: "#546070", dark: "#2c3440", line: "#1c222c" },
      ],
      stoneShadow: "#2a2e38", stoneHi: "#7c869c",
      shadowRGB: "4, 10, 24", shadowBoost: 0.06,
      bubble: { "#": "rgba(206, 226, 255, 0.85)", o: "rgba(170, 200, 240, 0.32)", "*": "#eef4ff" },
      fishTint: [0.72, 0.78, 0.92], fogColor: [0.09, 0.14, 0.27], fogNear: 0.04, fogFar: 0.26,
      rayGain: 0.62, rayCount: 4,
      patch: [170, 196, 240, 0.42],
    },
  };
  const LIGHT_STORE_KEY = "yuce.aquarium.light.v1";
  const LIGHT_MODES = ["auto", "day", "afternoon", "night"];

  function lightForHour(h) {
    if (h >= 6 && h < 16) return "day";
    if (h >= 16 && h < 19) return "afternoon";
    return "night";
  }
  function readStoredLightMode() {
    try {
      const v = localStorage.getItem(LIGHT_STORE_KEY);
      return LIGHT_MODES.includes(v) ? v : "auto";
    } catch (e) {
      return "auto";
    }
  }
  // URL 覆盖（仅本次打开有效，不写入存储）：?time=day|afternoon|night|auto
  const urlLightMode = (() => {
    const m = /(?:^|[?&])time=(auto|day|afternoon|night)(?:&|$)/.exec(location.search);
    return m ? m[1] : null;
  })();
  let lightMode = urlLightMode || readStoredLightMode();
  let lightKey = lightMode === "auto" ? lightForHour(new Date().getHours()) : lightMode;
  let theme = null;
  let WATER_BANDS = null;
  let SAND_BANDS = null;
  let PLANT_PALETTES = null;

  function applyLightTheme(key) {
    lightKey = key;
    const th = LIGHT_THEMES[key];
    theme = th;
    WATER_BANDS = th.water.map(hexRgb);
    SAND_BANDS = th.sand.map(hexRgb);
    PLANT_PALETTES = th.plants.map((p) => ({
      outline: hexRgb(p.outline), dark: hexRgb(p.dark), mid: hexRgb(p.mid), light: hexRgb(p.light), tip: hexRgb(p.tip),
    }));
  }
  applyLightTheme(lightKey);

  function buildStaticBackground() {
    bgPixW = Math.ceil(viewW / BG_PX) + 1;
    bgPixH = Math.ceil(viewH / BG_PX) + 1;

    // 1) 水体：分阶色带 + 色带交界处有序抖动（Bayer 4x4）
    const [wc, wctx] = makePixCanvas(bgPixW, bgPixH);
    const wimg = wctx.createImageData(bgPixW, bgPixH);
    const wd = wimg.data;
    const nBands = WATER_BANDS.length;
    for (let y = 0; y < bgPixH; y++) {
      const t = Math.min(1, y / Math.max(1, bgPixH - 1));
      // 让色带边界略微错落，避免完全水平的机械直线
      const f = t * (nBands - 1);
      const i0 = Math.min(nBands - 2, Math.floor(f));
      const frac = f - i0;
      for (let x = 0; x < bgPixW; x++) {
        // 交界区占每条色带的中间 60%，用抖动过渡
        const dth = bayer4(x, y);
        // 只在色带交界附近（每条色带约 1/3 高度）做抖动过渡，色带主体保持纯色
        const mix = Math.max(0, Math.min(1, (frac - 0.41) / 0.18));
        const c = WATER_BANDS[mix > dth ? i0 + 1 : i0];
        const o = (y * bgPixW + x) * 4;
        wd[o] = c[0]; wd[o + 1] = c[1]; wd[o + 2] = c[2]; wd[o + 3] = 255;
      }
    }
    wctx.putImageData(wimg, 0, 0);
    bgWaterCanvas = wc;

    // 2) 沙床 + 沙纹 + 鹅卵石（透明底，保持原先「背景水草之后再画沙」的遮挡顺序）
    const [sc, sctx] = makePixCanvas(bgPixW, bgPixH);
    paintSandbed(sctx);
    bgSandCanvas = sc;

    // 4) 动态水草的低分辨率图层
    [plantLayerBack, plantLayerBackCtx] = makePixCanvas(bgPixW, bgPixH);
    [plantLayerFront, plantLayerFrontCtx] = makePixCanvas(bgPixW, bgPixH);
  }

  // ---------- 物理实时水下光场：水面波高场 → 斯涅尔折射 → 光线聚散 → 低分辨率光场 ----------
  // 取代原先预渲染的光束小图：每帧由动态水面折射出的光线密度决定哪里亮、哪里暗，
  // 光束会随波浪分裂、合并、明灭；沙面焦散与鱼身受光都取自同一光场。
  const LF_ETA = 1 / 1.333; // 空气 → 水
  const LF_G = 260; // 视觉调校的重力加速度（px/s²），决定波速 ω = sqrt(g·k)
  // 5 组不同波长 / 方向 / 相位的波（波长、振幅单位：CSS 像素）
  const LF_WAVES = [
    { lambda: 420, amp: 11, dir: 1, phase: 0.3 },
    { lambda: 290, amp: 7, dir: -1, phase: 2.1 },
    { lambda: 190, amp: 4, dir: 1, phase: 4.2 },
    { lambda: 120, amp: 1.4, dir: -1, phase: 1.0 },
  ];
  // 各时段物理参数：太阳/月亮高度角、方位、波幅/波长/波速倍率、入水光强、光束颜色、量化阈值
  const LF_PARAMS = {
    day: {
      elev: 72, dir: 0.35, amp: 1.0, len: 1.0, speed: 1.0, gain: 1.0,
      color: [226, 248, 255], strength: [0, 0.16, 0.34, 0.56, 0.8],
      thr: [1.06, 1.28, 1.65, 2.3], caustic: 0.85, fish: 0.34,
    },
    afternoon: {
      elev: 22, dir: 1, amp: 1.15, len: 1.1, speed: 0.78, gain: 1.0,
      color: [255, 222, 146], strength: [0, 0.16, 0.34, 0.56, 0.8],
      thr: [1.06, 1.28, 1.65, 2.3], caustic: 0.9, fish: 0.34,
    },
    night: {
      elev: 58, dir: -0.3, amp: 0.5, len: 1.1, speed: 0.7, gain: 0.22,
      color: [176, 204, 255], strength: [0, 0.2, 0.4, 0.62, 0.82],
      thr: [1.06, 1.28, 1.65, 2.3], caustic: 0.6, fish: 0.26,
    },
  };
  // 轻度 Beer-Lambert 分色吸收：红光先衰减，深处略偏青蓝（水族箱尺度下很克制）
  const LF_ABSORB = [0.3, 0.16, 0.07];

  let lfW = 0, lfH = 0;
  const LF_DS = 2;
  let lfCW = 0, lfCH = 0;
  let lfCoarseE = null, lfCoarseL = null;
  let lfMargin = 0;
  let lfN = 0; // 参与折射的水面采样列数（含两侧外延）
  let lfSlope = null; // 每列折射光线的 dx/dy
  let lfTrans = null; // 每列菲涅尔透射率
  let lfLand = null; // 当前深度行各列光线落点（背景像素坐标）
  let lfEnergy = null; // Float32 光场强度
  let lfLevel = null; // 量化亮度档 0..4
  let lfBeamCanvas = null, lfBeamCtx = null, lfBeamImg = null;
  let lfSandCanvas = null, lfSandCtx = null, lfSandImg = null;
  let lfFishCanvas = null, lfFishCtx = null, lfFishImg = null;
  let lfSandRow = null;
  let lfDiff = null;
  let lfBeam32 = null, lfFish32 = null;
  const lfRowLut = new Uint32Array(5);
  const lfFishLut = new Uint32Array(5);
  for (let lv = 0; lv < 5; lv++) { const fv = Math.round((lv / 4) * 255); lfFishLut[lv] = (0xff000000 | (fv << 16) | (fv << 8) | fv) >>> 0; }
  let lfTime = -1;
  let lfMs = 0;
  let lfGlTex = null;
  let lfMean = 1;

  function lfEnsure() {
    if (lfW === bgPixW && lfH === bgPixH && lfEnergy) return;
    lfW = bgPixW;
    lfH = bgPixH;
    // 光场在 2×2 背景像素的粗网格上计算，再按块展开，降低每帧开销
    lfCW = Math.ceil(bgPixW / LF_DS);
    lfCH = Math.ceil(bgPixH / LF_DS);
    // 斜射光会横向漂移：按最大可能漂移外延采样范围
    lfMargin = Math.ceil((viewH * 1.25) / (BG_PX * LF_DS)) + 4;
    lfSlope = new Float32Array(lfN);
    lfTrans = new Float32Array(lfN);
    lfLand = new Float32Array(lfN);
    lfN = lfCW + lfMargin * 2 + 1;
    lfSlope = new Float32Array(lfN);
    lfTrans = new Float32Array(lfN);
    lfLand = new Float32Array(lfN);
    lfEnergy = new Float32Array(lfW * lfH);
    lfLevel = new Uint8Array(lfW * lfH);
    lfCoarseE = new Float32Array(lfCW * lfCH);
    lfCoarseL = new Uint8Array(lfCW * lfCH);
    lfSandRow = new Int16Array(lfW);
    lfDiff = new Float32Array(lfCW + 2);
    [lfBeamCanvas, lfBeamCtx] = makePixCanvas(lfW, lfH);
    [lfSandCanvas, lfSandCtx] = makePixCanvas(lfW, lfH);
    [lfFishCanvas, lfFishCtx] = makePixCanvas(lfW, lfH);
    lfBeamImg = lfBeamCtx.createImageData(lfW, lfH);
    lfBeam32 = new Uint32Array(lfBeamImg.data.buffer);
    lfSandImg = lfSandCtx.createImageData(lfW, lfH);
    lfFishImg = lfFishCtx.createImageData(lfW, lfH);
    lfFish32 = new Uint32Array(lfFishImg.data.buffer);
    lfTime = -1;
  }

  function lfFresnel(cosi) {
    const s2 = LF_ETA * LF_ETA * (1 - cosi * cosi);
    const cost = Math.sqrt(Math.max(0, 1 - s2));
    const rs = (cosi - 1.333 * cost) / (cosi + 1.333 * cost);
    const rp = (cost - 1.333 * cosi) / (cost + 1.333 * cosi);
    return 0.5 * (rs * rs + rp * rp);
  }

  let lfPrefix = null;
  // 水平盒式模糊（半径 3），前缀和实现，边界按有效范围归一
  function lfBlurH(E, w, h, rad) {
    if (!lfPrefix || lfPrefix.length !== w + 1) lfPrefix = new Float64Array(w + 1);
    const PS = lfPrefix;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      PS[0] = 0;
      for (let x = 0; x < w; x++) PS[x + 1] = PS[x] + E[row + x];
      for (let x = 0; x < w; x++) {
        const lo = x - rad < 0 ? 0 : x - rad;
        const hi = x + rad >= w ? w - 1 : x + rad;
        E[row + x] = (PS[hi + 1] - PS[lo]) / (hi - lo + 1);
      }
    }
  }

  function updateLightField(t) {
    lfEnsure();
    if (t === lfTime) return;
    lfTime = t;
    const t0 = performance.now();
    const P = BG_PX;
    const prm = LF_PARAMS[lightKey] || LF_PARAMS.day;

    // 1) 入射方向：高度角 elev（相对水平面），dir 为水平方位
    const elev = (prm.elev * Math.PI) / 180;
    let ix = Math.cos(elev) * prm.dir;
    const iy = Math.sin(elev);
    const il = Math.hypot(ix, iy);
    ix /= il;
    const iyN = iy / il;

    // 2) 水面波高场：解析求斜率
    const nw = LF_WAVES.length;
    const kk = lfK || (lfK = new Float32Array(8));
    const aa = lfA || (lfA = new Float32Array(8));
    const pp = lfP || (lfP = new Float32Array(8));
    for (let w = 0; w < nw; w++) {
      const wv = LF_WAVES[w];
      const lambda = wv.lambda * prm.len;
      const k = (Math.PI * 2) / lambda;
      kk[w] = k * wv.dir;
      aa[w] = wv.amp * prm.amp;
      pp[w] = wv.phase - Math.sqrt(LF_G * k) * prm.speed * t * wv.dir;
    }

    let slopeMin = Infinity, slopeMax = -Infinity;
    for (let j = 0; j < lfN; j++) {
      const x = (j - lfMargin + 0.5) * P * LF_DS;
      let slope = 0;
      for (let w = 0; w < nw; w++) {
        slope += aa[w] * kk[w] * Math.cos(kk[w] * x + pp[w]);
      }
      // 屏幕坐标 y 向下：朝上的水面法线 = (-slope, -1) / len
      const nl = Math.sqrt(slope * slope + 1);
      const nx = -slope / nl;
      const ny = -1 / nl;
      const cosi = -(nx * ix + ny * iyN);
      const s2 = LF_ETA * LF_ETA * (1 - cosi * cosi);
      const cost = Math.sqrt(Math.max(0, 1 - s2));
      const q = LF_ETA * cosi - cost;
      const tx = LF_ETA * ix + q * nx;
      const ty = LF_ETA * iyN + q * ny;
      lfSlope[j] = tx / Math.max(0.05, ty);
      lfTrans[j] = 1 - lfFresnel(Math.max(0, cosi));
      if (lfSlope[j] < slopeMin) slopeMin = lfSlope[j];
      if (lfSlope[j] > slopeMax) slopeMax = lfSlope[j];
    }

    // 3) 逐深度行：把相邻两列光线之间的能量按落点间距分配 → 聚拢变亮、散开变暗
    // 中间整像素用差分累加（每段 O(1)），只在两端像素做部分覆盖，结果与逐像素分配一致
    const E = lfCoarseE;
    E.fill(0);
    const D = lfDiff;
    for (let y = 0; y < lfCH; y++) {
      const depth = (y + 0.5) * P * LF_DS;
      const dz = depth / (P * LF_DS);
      // 只有落点可能进入画面的水面列才需要计算
      const jA = Math.max(0, Math.floor(lfMargin - 2 - slopeMax * dz));
      const jB = Math.min(lfN - 1, Math.ceil(lfMargin + lfCW + 2 - slopeMin * dz));
      for (let j = jA; j <= jB; j++) {
        lfLand[j] = j - lfMargin + 0.5 + lfSlope[j] * dz;
      }
      const row = y * lfCW;
      D.fill(0);
      for (let j = jA; j < jB; j++) {
        let a = lfLand[j];
        let b = lfLand[j + 1];
        if (b < a) { const tmp = a; a = b; b = tmp; }
        const width = b - a;
        let dens = ((lfTrans[j] + lfTrans[j + 1]) * 0.5) / Math.max(width, 0.2);
        if (dens > 6) dens = 6;
        if (b <= 0 || a >= lfCW) continue;
        if (width < 1e-4) {
          const xc = Math.max(0, Math.min(lfCW - 1, Math.floor(a)));
          E[row + xc] += dens * 1e-4;
          continue;
        }
        if (a < 0) a = 0;
        if (b > lfCW) b = lfCW;
        const x0 = Math.floor(a);
        const x1 = Math.min(lfCW - 1, Math.floor(b - 1e-6));
        if (x0 === x1) {
          E[row + x0] += dens * (b - a);
          continue;
        }
        E[row + x0] += dens * (x0 + 1 - a);
        E[row + x1] += dens * (b - x1);
        if (x1 > x0 + 1) {
          D[x0 + 1] += dens;
          D[x1] -= dens;
        }
      }
      let run = 0;
      for (let x = 0; x < lfCW; x++) {
        run += D[x];
        E[row + x] += run;
      }
    }
    // 归一化：让未聚焦区域强度约为 1
    let sum = 0;
    const cnt = lfCW * lfCH;
    for (let i = 0; i < cnt; i += 3) sum += E[i];
    lfMean = sum / Math.ceil(cnt / 3) || 1;
    const inv = 1 / lfMean;
    for (let i = 0; i < cnt; i++) E[i] *= inv;
    // 水体散射：沿水平方向做小半径三角加权模糊，让聚焦亮线扩展成有宽度的光束
    lfBlurH(E, lfCW, lfCH, 2);

    // 4) 量化为少量亮度档（硬边像素块）
    const thr = prm.thr;
    const L = lfCoarseL;
    for (let i = 0; i < cnt; i++) {
      const v = E[i];
      L[i] = v < thr[0] ? 0 : v < thr[1] ? 1 : v < thr[2] ? 2 : v < thr[3] ? 3 : 4;
    }

    // 粗网格 → 背景像素网格（2×2 块）
    const LF = lfLevel;
    for (let y = 0; y < lfH; y++) {
      const crow = Math.min(lfCH - 1, y >> 1) * lfCW;
      const orow = y * lfW;
      for (let x = 0; x < lfW; x++) {
        LF[orow + x] = L[crow + Math.min(lfCW - 1, x >> 1)];
      }
    }

    // 5) 生成光束图层（带 Beer-Lambert 深度着色）与鱼身受光贴图
    const bd = lfBeam32;
    const fd = lfFish32;
    const col = prm.color;
    const gain = prm.gain;
    for (let y = 0; y < lfH; y++) {
      const depthN = y / Math.max(1, lfH - 1);
      const ar = Math.exp(-LF_ABSORB[0] * depthN) * 255;
      const ag = Math.exp(-LF_ABSORB[1] * depthN) * 255;
      const ab = Math.exp(-LF_ABSORB[2] * depthN) * 255;
      // 深处光束略微消散
      const fade = 1 - 0.35 * depthN;
      for (let lv = 0; lv < 5; lv++) {
        const s = prm.strength[lv] * gain * fade;
        lfRowLut[lv] = (0xff000000 | (Math.round((col[2] * s * ab) / 255) << 16) | (Math.round((col[1] * s * ag) / 255) << 8) | Math.round((col[0] * s * ar) / 255)) >>> 0;
      }
      const row = y * lfW;
      for (let x = 0; x < lfW; x++) {
        const i = row + x;
        const lv = LF[i];
        bd[i] = lfRowLut[lv];
        fd[i] = lfFishLut[lv];
      }
    }
    lfBeamCtx.putImageData(lfBeamImg, 0, 0);
    lfFishCtx.putImageData(lfFishImg, 0, 0);
    lfGlDirty = true;
    lfMs = lfMs * 0.9 + (performance.now() - t0) * 0.1;
  }
  let lfK = null, lfA = null, lfP = null;
  let lfGlDirty = true;

  function drawLightBeams(t) {
    updateLightField(t);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    blitPix(ctx, lfBeamCanvas, 0, 0);
    ctx.restore();
  }

  // 沙面焦散：沿沙面轮廓取同一光场在该深度的亮度，亮光束落点自然形成流动亮纹
  function drawSandCaustics(t) {
    updateLightField(t);
    const prm = LF_PARAMS[lightKey] || LF_PARAMS.day;
    const P = BG_PX;
    const sd = lfSandImg.data;
    sd.fill(0);
    const col = prm.color;
    for (let x = 0; x < lfW; x++) {
      const sy = Math.round(sandYAt((x + 0.5) * P) / P);
      lfSandRow[x] = sy;
      if (sy >= lfH) continue;
      const yTop = Math.max(0, sy - 1);
      // 取沙面附近 3 行中的最大亮度，避免光束刚好落在轮廓上一行之外
      let lv = 0;
      for (let y = yTop; y <= Math.min(lfH - 1, sy + 1); y++) {
        const v = lfLevel[y * lfW + x];
        if (v > lv) lv = v;
      }
      if (lv === 0) continue;
      const s = prm.strength[lv] * prm.gain * prm.caustic * 2.1;
      const rows = lv >= 3 ? 4 : lv === 2 ? 3 : 2;
      for (let r = 0; r < rows; r++) {
        const y = sy + r;
        if (y < 0 || y >= lfH) continue;
        const o = (y * lfW + x) * 4;
        const f = s * (1 - r / (rows + 1));
        sd[o] = Math.min(255, Math.round(col[0] * f));
        sd[o + 1] = Math.min(255, Math.round(col[1] * f));
        sd[o + 2] = Math.min(255, Math.round(col[2] * f));
        sd[o + 3] = 255;
      }
    }
    lfSandCtx.putImageData(lfSandImg, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    blitPix(ctx, lfSandCanvas, 0, 0);
    ctx.restore();
  }

  // 鱼身受光：返回鱼所在位置的光场亮度 0..1
  function fishBeamAt(x, y) {
    if (!lfLevel) return 0;
    const px = Math.max(0, Math.min(lfW - 1, Math.floor(x / BG_PX)));
    const py = Math.max(0, Math.min(lfH - 1, Math.floor(y / BG_PX)));
    const prm = LF_PARAMS[lightKey] || LF_PARAMS.day;
    return (lfLevel[py * lfW + px] / 4) * prm.fish * Math.min(1.2, prm.gain * 1.6 + 0.2);
  }

  function drawWaterBackground(t) {
    // 像素水体色带（预渲染）
    blitPix(ctx, bgWaterCanvas, 0, 0);

    // 水面折射光束：实时物理光场（滤色叠加，像素块边缘）
    drawLightBeams(t);

    // 顶部像素水面：阶梯波纹 + 亮色反光短横线
    ctx.save();
    const P = BG_PX;
    ctx.fillStyle = theme.surf;
    const surfRows = Math.max(3, Math.round((viewH * 0.05) / P));
    for (let x = 0; x < bgPixW; x++) {
      const wx = x * P;
      const wave = Math.sin(wx * 0.015 + t * 1.9) * 1.6 + Math.cos(wx * 0.028 - t * 1.3) * 1.0;
      const depth = Math.max(1, Math.round(surfRows * 0.55 + wave));
      // 水面下方的浅色像素块，按列高度阶梯变化
      for (let y = 0; y < depth; y++) {
        if (y === depth - 1 && bayer4(x, y) > 0.5) continue; // 底边抖动
        ctx.globalAlpha = 1 - y / (depth + 1);
        ctx.fillRect(x * P, y * P, P, P);
      }
    }
    ctx.globalAlpha = 1;
    // 亮色反光：断开的像素短横线，随时间左右漂移
    ctx.fillStyle = theme.surfLine;
    const lineY = Math.round(surfRows * 0.7);
    for (let x = 0; x < bgPixW; x++) {
      const wx = x * P;
      const ph = Math.sin(wx * 0.02 + t * 1.6);
      const yy = lineY + Math.round(Math.sin(wx * 0.016 + t * 2.1) * 1.3);
      if (ph > 0.15) ctx.fillRect(x * P, yy * P, P, P);
      if (ph > 0.75 && ((x >> 1) & 1) === 0) ctx.fillRect(x * P, (yy - 2) * P, P, P);
    }
    ctx.restore();
  }

  // 像素水草：逐列/逐行写入低分辨率图层，再整体最近邻放大

  function putPix(d, w, h, x, y, c) {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const o = (y * w + x) * 4;
    d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
  }

  function rasterPlant(d, w, h, p, t, front) {
    const pal = PLANT_PALETTES[p.palIdx % PLANT_PALETTES.length];
    const baseY = Math.round((sandYAt(p.x) + 8) / BG_PX);
    const baseX = Math.round(p.x / BG_PX);
    const H = Math.max(6, Math.round(p.height / BG_PX));
    const halfBase = Math.max(1, Math.round((p.width * 0.5) / BG_PX));
    const rows = [];
    for (let k = 0; k <= H; k++) {
      const frac = k / H;
      const sway = Math.sin(t * p.speed + p.phase - frac * 1.8) * ((16 * frac * frac) / BG_PX);
      const cx = baseX + Math.round(sway);
      let half = Math.round(halfBase * (1 - frac * 0.7));
      if (frac > 0.9) half = 0;
      half = Math.max(frac > 0.9 ? 0 : 1, half);
      if (halfBase <= 1 && frac > 0.55) half = 0;
      rows.push({ y: baseY - k, cx, half, frac });
    }
    // 先描边（左右各 1 像素 + 顶端），再填色，保证轮廓完整
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      putPix(d, w, h, r.cx - r.half - 1, r.y, pal.outline);
      putPix(d, w, h, r.cx + r.half + 1, r.y, pal.outline);
    }
    const tip = rows[rows.length - 1];
    for (let x = tip.cx - tip.half - 1; x <= tip.cx + tip.half + 1; x++) putPix(d, w, h, x, tip.y - 1, pal.outline);
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      for (let x = r.cx - r.half; x <= r.cx + r.half; x++) {
        let c;
        if (r.frac > 0.82) c = pal.tip;
        else if (x === r.cx - r.half && r.half >= 1) c = pal.light; // 左侧受光
        else if (x === r.cx + r.half && r.half >= 2) c = pal.dark; // 右侧背光
        else c = r.frac < 0.25 ? pal.dark : pal.mid;
        if (front && c === pal.mid) c = pal.light;
        putPix(d, w, h, x, r.y, c);
      }
    }
    // 侧叶：每隔一段从主茎斜伸出一小片像素叶
    const leaves = p.leaves || 0;
    for (let L = 0; L < leaves; L++) {
      const k = Math.round(H * (0.3 + 0.22 * L));
      if (k >= rows.length) break;
      const r = rows[k];
      const dir = (L + p.leafSide) % 2 === 0 ? 1 : -1;
      const len = 3 + ((L + p.leafSide) % 2);
      for (let s = 1; s <= len; s++) {
        const lx = r.cx + dir * (r.half + s);
        const ly = r.y - Math.floor(s * 0.7);
        putPix(d, w, h, lx, ly - 1, pal.outline);
        putPix(d, w, h, lx, ly + 1, pal.outline);
        putPix(d, w, h, lx, ly, s === len ? pal.tip : pal.light);
      }
      putPix(d, w, h, r.cx + dir * (r.half + len + 1), r.y - Math.floor(len * 0.7), pal.outline);
    }
  }

  function drawPlantList(list, t, target) {
    const dst = target || mainCtx;
    const front = list === plantsFront;
    const low = front ? plantLayerFront : plantLayerBack;
    const lctx = front ? plantLayerFrontCtx : plantLayerBackCtx;
    if (!low) return;
    const img = lctx.createImageData(bgPixW, bgPixH);
    for (let i = 0; i < list.length; i++) rasterPlant(img.data, bgPixW, bgPixH, list[i], t, front);
    lctx.putImageData(img, 0, 0);
    blitPix(dst, low, 0, 0);
  }

  function drawSandbed(fishSnap) {
    // 静态像素沙石底图（resize 时预渲染）
    blitPix(ctx, bgSandCanvas, 0, 0);

    // 鱼在缸底投射的像素阴影（阶梯椭圆 + 抖动边缘）
    ctx.save();
    const P = BG_PX;
    for (let i = 0; i < fishSnap.length; i++) {
      const f = fishSnap[i];
      const sy = sandYAt(f.x) + 10 + (f.z / engine.depth) * 18;
      const distToFloor = Math.max(0, sy - f.y);
      const heightFactor = Math.max(0, 1 - distToFloor / (viewH * 0.85));
      if (heightFactor <= 0.05) continue;
      const alpha = 0.06 + heightFactor * 0.16;
      const rx = Math.max(2, Math.round((f.bodyLenPx * (0.36 + (1 - heightFactor) * 0.2)) / P));
      const ry = Math.max(1, Math.round(Math.max(4, f.bodyLenPx * (0.36 + (1 - heightFactor) * 0.2) * 0.22) / P));
      const cx = Math.round(f.x / P);
      const cy = Math.round(Math.min(viewH - 6, sy) / P);
      ctx.fillStyle = "rgba(" + theme.shadowRGB + ", " + Math.min(0.4, alpha + theme.shadowBoost).toFixed(3) + ")";
      for (let dy = -ry; dy <= ry; dy++) {
        const span = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / ((ry + 0.5) * (ry + 0.5)))));
        if (span <= 0) continue;
        const edge = Math.abs(dy) === ry ? 1 : 0;
        ctx.fillRect((cx - span + edge) * P, (cy + dy) * P, (span - edge) * 2 * P, P);
      }
    }
    ctx.restore();
  }

  function paintSandbed(g) {
    const w = bgPixW;
    const h = bgPixH;
    const img = g.createImageData(w, h);
    const d = img.data;
    const put = (x, y, c) => putPix(d, w, h, x, y, c);
    const DUNE = hexRgb(theme.dune);
    const DUNE_D = hexRgb(theme.duneD);
    const EDGE = hexRgb(theme.edge);
    const EDGE_D = hexRgb(theme.edgeD);
    const RIPPLE = hexRgb(theme.ripple);
    const RIPPLE_L = hexRgb(theme.rippleL);
    const surf = new Int16Array(w);
    for (let x = 0; x < w; x++) {
      const sx = x * BG_PX;
      surf[x] = Math.round(sandYAt(sx) / BG_PX);
    }
    const nS = SAND_BANDS.length;
    for (let x = 0; x < w; x++) {
      const sy = surf[x];
      // 远景沙丘层（露出主沙面上方几像素）
      const duneY = sy - 3 + Math.round(Math.cos(x * BG_PX * 0.007) * 1.4);
      for (let y = duneY; y < sy; y++) put(x, y, y === duneY ? DUNE_D : DUNE);
      // 主沙面顶边高光线
      put(x, sy, EDGE);
      for (let y = sy + 1; y < h; y++) {
        const t = (y - sy) / Math.max(1, h - sy);
        const f = t * (nS - 1);
        const i0 = Math.min(nS - 2, Math.floor(f));
        const frac = f - i0;
        const mix = Math.max(0, Math.min(1, (frac - 0.15) / 0.7));
        put(x, y, SAND_BANDS[mix > bayer4(x, y) ? i0 + 1 : i0]);
      }
      // 顶边下方一条暗线，增加厚度感
      if (bayer4(x, sy + 1) > 0.35) put(x, sy + 1, EDGE_D);
    }
    // 沙纹：顺着沙面的短横线（暗线 + 上方亮线）
    for (let x = 0; x < w; x++) {
      const sy = surf[x];
      for (let band = 0; band < 4; band++) {
        const yy = sy + 4 + band * 5 + Math.round(Math.sin(x * 0.09 + band * 1.7) * 1.2);
        const seg = Math.floor((x + band * 7) / 9);
        const inSeg = (x + band * 7) % 9;
        if (((seg * 7 + band * 3) % 5) < 3 && inSeg < 6) {
          put(x, yy, RIPPLE);
          if (inSeg > 0 && inSeg < 5) put(x, yy - 1, RIPPLE_L);
        }
      }
      // 沙粒噪点
      const hv = ((x * 73856093) ^ ((sy + 3) * 19349663)) >>> 0;
      if ((hv % 11) === 0) put(x, sy + 3 + (hv % 7), RIPPLE);
    }
    // 像素鹅卵石
    const STONES = theme.stones.map((s) => ({ base: hexRgb(s.base), light: hexRgb(s.light), dark: hexRgb(s.dark), line: hexRgb(s.line) }));
    for (let i = 0; i < pebbles.length; i++) {
      const pb = pebbles[i];
      const cx = Math.round(pb.x / BG_PX);
      const cy = Math.round((sandYAt(pb.x) + pb.yOff) / BG_PX);
      const rx = Math.max(3, Math.round(pb.rx / BG_PX));
      const ry = Math.max(2, Math.round((pb.rx * 0.62) / BG_PX));
      const st = STONES[i % STONES.length];
      const inside = (dx, dy) => (dx * dx) / ((rx + 0.4) * (rx + 0.4)) + (dy * dy) / ((ry + 0.4) * (ry + 0.4)) <= 1;
      // 底部投影
      for (let dx = -rx + 1; dx <= rx + 1; dx++) if (inside(dx - 1, ry)) put(cx + dx, cy + ry + 1, hexRgb(theme.stoneShadow));
      for (let dy = -ry - 1; dy <= ry + 1; dy++) {
        for (let dx = -rx - 1; dx <= rx + 1; dx++) {
          if (!inside(dx, dy)) continue;
          const border = !inside(dx - 1, dy) || !inside(dx + 1, dy) || !inside(dx, dy - 1) || !inside(dx, dy + 1);
          let c = st.base;
          if (border) c = st.line;
          else if (dx + dy < -(rx + ry) * 0.35) c = st.light;
          else if (dx + dy > (rx + ry) * 0.45) c = st.dark;
          put(cx + dx, cy + dy, c);
        }
      }
      // 高光点
      put(cx - Math.round(rx * 0.35), cy - Math.round(ry * 0.4), hexRgb(theme.stoneHi));
    }
    g.putImageData(img, 0, 0);
  }

  // 像素气泡图案（# 轮廓，o 内部淡色，* 高光）
  const BUBBLE_SPRITES = [
    ["##", "##"],
    [".#.", "#o#", ".#."],
    [".##.", "#*o#", "#oo#", ".##."],
    [".###.", "#**o#", "#*oo#", "#ooo#", ".###."],
    ["..###..", ".#**o#.", "#**oo.#", "#*ooo.#", "#oooo.#", ".#ooo#.", "..###.."],
  ];

  function updateAndDrawBubbles(dt, t, target) {
    const dst = target || mainCtx;
    const P = BG_PX;
    dst.save();
    dst.imageSmoothingEnabled = false;
    for (let i = 0; i < bubbles.length; i++) {
      const b = bubbles[i];
      b.y -= b.vy * dt;
      if (b.y < viewH * 0.045) {
        bubbles[i] = makeBubble(Math.random, false);
        continue;
      }
      const bx = b.x + Math.sin(t * b.wobbleFreq + b.phase) * b.wobbleAmp;
      const spr = BUBBLE_SPRITES[b.spriteIdx];
      const sh = spr.length;
      const sw = spr[0].length;
      const ox = Math.round(bx / P) - (sw >> 1);
      const oy = Math.round(b.y / P) - (sh >> 1);
      for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
          const ch = spr[y][x];
          if (ch === ".") continue;
          dst.fillStyle = theme.bubble[ch];
          dst.fillRect((ox + x) * P, (oy + y) * P, P, P);
        }
      }
    }
    dst.restore();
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

    const loc = f.locomotion || (f.profile && f.profile.locomotion);
    const canBend = f.canBend != null ? f.canBend : !!(f.profile && f.profile.canBend);
    const hasHorizWave = canBend && loc !== EngineMod.LOCOMOTION.RIGID_FIN_FISH && Math.abs(f.waveAmp) > 0.01;
    const hasVertWave = Math.abs(f.verticalWaveAmp || 0) > 0.02;
    const hasWingFlap = Math.abs(f.wingAmp || 0) > 0.05;
    const isGardenEel = loc === EngineMod.LOCOMOTION.GARDEN_EEL;
    const isSessile = loc === EngineMod.LOCOMOTION.SESSILE_SWAY;
    // 细长贴底爬行者：虾/龙虾/虾蛄 + 海参/沙蚕/螠 —— 侧视保持长轴近水平，避免 f.yaw 直旋竖立
    // 不覆盖海马/花园鳗/水母等本应竖立或漂浮的物种
    const isFlatCrawl = loc === EngineMod.LOCOMOTION.SHRIMP_CRAWL_DART
      || f.speciesId === "fangcishen"
      || f.speciesId === "shacan"
      || f.speciesId === "haichang";
    const crawlLean = isFlatCrawl ? Math.max(-0.28, Math.min(0.28, Math.sin(f.yaw) * 0.28)) : 0;
    const drawYaw = isFlatCrawl
      ? ((Math.cos(f.yaw) >= 0 ? 0 : Math.PI) + (Math.cos(f.yaw) >= 0 ? crawlLean : -crawlLean))
      : f.yaw;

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
      // 高 waveAmp 鳗形（水蛭/蝾螈）略抬可见波幅上限，常规鳗鱼保持原钳制
      const eelWaveBoost = isEel && f.waveAmp > 2.2;
      const maxWaveVox = isEel ? (eelWaveBoost ? 7.0 : 4.8) : isFast ? 3.0 : isRigidFin ? 1.1 : 3.8;
      const maxTurnVox = isEel ? (eelWaveBoost ? 5.5 : 4.2) : isFast ? 3.2 : isRigidFin ? 1.2 : 3.8;
      const waveMul = isEel ? (eelWaveBoost ? 3.6 : 3.2) : 2.9;
      const waveAmpVox = clampNum(f.waveAmp * waveMul, -maxWaveVox, maxWaveVox);
      const turnBendVox = clampNum(f.turnBend * 3.1, -maxTurnVox, maxTurnVox);
      const waveK = isEel ? 5.2 : 3.6;
      const expPow = isEel ? 1.3 : 2.0;
      const stripLim = eelWaveBoost ? 0.85 : 0.62;

      for (let k = numStrips - 1; k >= 0; k--) {
        const s = 1 - (k + 0.5) / numStrips;
        const sBody = Math.max(0, (s - headCut) / Math.max(0.1, 1 - headCut));
        let off =
          waveAmpVox * Math.pow(sBody, expPow) * Math.sin(f.wavePhase - waveK * sBody) +
          turnBendVox * sBody * sBody;
        if (k < numStrips - 1) {
          const prev = stripOffsetsY[k + 1];
          off = clampNum(off, prev - stripLim, prev + stripLim);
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

    const screenTilt = -f.pitch * Math.cos(drawYaw);
    const projW = (Math.abs(Math.cos(drawYaw)) * baked.extX + Math.abs(Math.sin(drawYaw)) * baked.extY) * pxScale * pulseX;
    const projH = (baked.vertSpan * COS_P + (Math.abs(Math.sin(drawYaw)) * baked.extX + Math.abs(Math.cos(drawYaw)) * baked.extY) * SIN_P) * pxScale * pulseY;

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
    const cosYaw = Math.cos(drawYaw);
    const sinYaw = Math.sin(drawYaw);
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
    ctx.rotate(drawYaw);
    // 仅海獭仰浮：绕前进轴翻转腹面朝上（蓝海燕同用 OTTER_SURFACE 不翻转）
    if (loc === EngineMod.LOCOMOTION.OTTER_SURFACE && f.speciesId === "haita") ctx.scale(1, -1);
    ctx.scale(pxScale * pulseX, pxScale * pulseX);

    const atlas = tintedAtlas2D(baked, fishFogAmount(zNorm), fishBeamLevel2D(f.x, drawY));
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


  // ---------- 鱼体时段环境色 + 景深水雾 ----------
  // zNorm：0 最远、1 最近。远处的鱼更多混入该时段的水色。
  function fishFogAmount(zNorm) {
    const far = 1 - Math.max(0, Math.min(1, zNorm));
    const near = theme.fogNear || 0;
    const f = theme.fogFar == null ? 0 : theme.fogFar;
    return near + (f - near) * far * far * 0.6 + (f - near) * far * 0.4;
  }

  // 光场亮度分档：GL 直接用连续档位比例（着色器逐像素采样），2D 量化为 4 档以便缓存
  function fishBeamLevelGL(x, y) {
    if (!lfLevel) return 0;
    const prm = LF_PARAMS[lightKey] || LF_PARAMS.day;
    return prm.fish;
  }
  function fishBeamLevel2D(x, y) {
    if (!lfLevel) return 0;
    const px = Math.max(0, Math.min(lfW - 1, Math.floor(x / BG_PX)));
    const py = Math.max(0, Math.min(lfH - 1, Math.floor(y / BG_PX)));
    const lv = lfLevel[py * lfW + px];
    return lv <= 1 ? 0 : lv === 2 ? 1 : lv === 3 ? 2 : 3;
  }
  // Canvas 2D 回退：按「时段 + 雾量档位」缓存染色后的图集副本，绘制路径本身不变
  // beam：光场亮度档 0..3，鱼游进亮光束时整体提亮并带一点光束色
  function tintedAtlas2D(baked, fog, beam) {
    const tint = theme.fishTint || [1, 1, 1];
    const fogC = theme.fogColor || [0, 0, 0];
    const bucket = Math.round(fog * 24);
    beam = beam || 0;
    const key = lightKey + ":" + bucket + ":" + beam;
    let cache = baked._tintCache;
    if (!cache) cache = baked._tintCache = new Map();
    const hit = cache.get(key);
    if (hit) return hit;
    const src = baked.atlas;
    const c = document.createElement("canvas");
    c.width = src.width;
    c.height = src.height;
    const g = c.getContext("2d");
    g.drawImage(src, 0, 0);
    const img = g.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    const fk = bucket / 24;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      for (let k = 0; k < 3; k++) {
        let v = Math.min(255, d[i + k] * tint[k]);
        v = v + (fogC[k] * 255 - v) * fk;
        if (beam > 0) {
          const prm = LF_PARAMS[lightKey] || LF_PARAMS.day;
          const amt = (beam / 3) * prm.fish * Math.min(1.2, prm.gain * 1.6 + 0.2);
          v = v + (255 - v) * amt * 0.6;
          v = v + (prm.color[k] - v) * amt * 0.22;
        }
        d[i + k] = Math.round(Math.min(255, v));
      }
    }
    g.putImageData(img, 0, 0);
    if (cache.size > 160) cache.clear();
    cache.set(key, c);
    return c;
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
  let glLocLightTex = null;
  let glLocLightScale = null;
  let glLocBeam = null;
  let glLocBeamColor = null;
  const glTexCache = new Map();

  const GL_VS = [
    "attribute vec2 aPos;",
    "attribute vec2 aUV;",
    "attribute vec4 aSrc;",
    "uniform vec2 uViewSize;",
    "varying vec2 vUV;",
    "varying vec2 vScreen;",
    "varying vec4 vSrc;",
    "void main() {",
    "  vec2 ndc = vec2((aPos.x / uViewSize.x) * 2.0 - 1.0, 1.0 - (aPos.y / uViewSize.y) * 2.0);",
    "  gl_Position = vec4(ndc, 0.0, 1.0);",
    "  vUV = aUV;",
    "  vScreen = aPos;",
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
    "uniform vec3 uTint;",
    "uniform vec3 uFogColor;",
    "uniform float uFog;",
    "uniform sampler2D uLightTex;",
    "uniform vec2 uLightScale;",
    "uniform float uBeam;",
    "uniform vec3 uBeamColor;",
    "varying vec2 vUV;",
    "varying vec2 vScreen;",
    "varying vec4 vSrc;",
    "void main() {",
    "  if (vScreen.y > uClipY) discard;",
    "  vec2 t = vUV / uTexel;",
    "  if (t.x < vSrc.x || t.y < vSrc.y || t.x > vSrc.z || t.y > vSrc.w) discard;",
    "  vec4 c = texture2D(uTex, vUV);",
    "  if (c.a <= 0.004) discard;",
    "  vec3 rgb = min(c.rgb * uTint, vec3(c.a));",
    "  rgb = mix(rgb, uFogColor * c.a, uFog);",
    "  float beam = texture2D(uLightTex, vScreen * uLightScale).r * uBeam;",
    "  rgb = rgb + (vec3(c.a) - rgb) * beam * 0.6;",
    "  rgb = mix(rgb, uBeamColor * c.a, beam * 0.22);",
    "  gl_FragColor = vec4(min(rgb, vec3(c.a)), c.a) * uAlpha;",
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
    glLocTint = gl.getUniformLocation(prog, "uTint");
    glLocFogColor = gl.getUniformLocation(prog, "uFogColor");
    glLocFog = gl.getUniformLocation(prog, "uFog");
    glLocLightTex = gl.getUniformLocation(prog, "uLightTex");
    glLocLightScale = gl.getUniformLocation(prog, "uLightScale");
    glLocBeam = gl.getUniformLocation(prog, "uBeam");
    glLocBeamColor = gl.getUniformLocation(prog, "uBeamColor");
    lfGlTex = null;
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
  let glLocTint = null;
  let glLocFogColor = null;
  let glLocFog = null;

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

  // 当前批次的鱼体环境色 / 水雾（每条鱼一组，批次在每条鱼结束时 flush）
  let batchTint = [1, 1, 1];
  let batchFog = 0;
  let batchBeam = 0;
  function glSetFishLight(tint, fog, beam) {
    batchTint = tint;
    batchFog = fog;
    batchBeam = beam || 0;
  }

  // 光场贴图绑定到纹理单元 1（最近邻，保持像素块）
  function glBindLightField() {
    gl.activeTexture(gl.TEXTURE1);
    if (!lfGlTex) {
      lfGlTex = glMakeTexture();
      gl.uniform1i(glLocLightTex, 1);
    }
    gl.bindTexture(gl.TEXTURE_2D, lfGlTex);
    if (lfGlDirty && lfFishCanvas) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, lfFishCanvas);
      lfGlDirty = false;
    }
    const lw = Math.max(1, lfW) * BG_PX;
    const lh = Math.max(1, lfH) * BG_PX;
    gl.uniform2f(glLocLightScale, 1 / lw, 1 / lh);
    const prm = LF_PARAMS[lightKey] || LF_PARAMS.day;
    gl.uniform3f(glLocBeamColor, prm.color[0] / 255, prm.color[1] / 255, prm.color[2] / 255);
  }

  function glFlushBatch() {
    if (glQuadCount === 0) return;
    gl.uniform3f(glLocTint, batchTint[0], batchTint[1], batchTint[2]);
    const fc = theme.fogColor || [0, 0, 0];
    gl.uniform3f(glLocFogColor, fc[0], fc[1], fc[2]);
    gl.uniform1f(glLocFog, batchFog);
    glBindLightField();
    gl.uniform1f(glLocBeam, batchBeam);
    gl.activeTexture(gl.TEXTURE0);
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

    const loc = f.locomotion || (f.profile && f.profile.locomotion);
    const canBend = f.canBend != null ? f.canBend : !!(f.profile && f.profile.canBend);
    const hasHorizWave = canBend && loc !== EngineMod.LOCOMOTION.RIGID_FIN_FISH && Math.abs(f.waveAmp) > 0.01;
    const hasVertWave = Math.abs(f.verticalWaveAmp || 0) > 0.02;
    const hasWingFlap = Math.abs(f.wingAmp || 0) > 0.05;
    const isGardenEel = loc === EngineMod.LOCOMOTION.GARDEN_EEL;
    const isSessile = loc === EngineMod.LOCOMOTION.SESSILE_SWAY;
    // 细长贴底爬行者：虾/龙虾/虾蛄 + 海参/沙蚕/螠 —— 侧视保持长轴近水平，避免 f.yaw 直旋竖立
    // 不覆盖海马/花园鳗/水母等本应竖立或漂浮的物种
    const isFlatCrawl = loc === EngineMod.LOCOMOTION.SHRIMP_CRAWL_DART
      || f.speciesId === "fangcishen"
      || f.speciesId === "shacan"
      || f.speciesId === "haichang";
    const crawlLean = isFlatCrawl ? Math.max(-0.28, Math.min(0.28, Math.sin(f.yaw) * 0.28)) : 0;
    const drawYaw = isFlatCrawl
      ? ((Math.cos(f.yaw) >= 0 ? 0 : Math.PI) + (Math.cos(f.yaw) >= 0 ? crawlLean : -crawlLean))
      : f.yaw;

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
      // 高 waveAmp 鳗形（水蛭/蝾螈）略抬可见波幅上限，常规鳗鱼保持原钳制
      const eelWaveBoost = isEel && f.waveAmp > 2.2;
      const maxWaveVox = isEel ? (eelWaveBoost ? 7.0 : 4.8) : isFast ? 3.0 : isRigidFin ? 1.1 : 3.8;
      const maxTurnVox = isEel ? (eelWaveBoost ? 5.5 : 4.2) : isFast ? 3.2 : isRigidFin ? 1.2 : 3.8;
      const waveMul = isEel ? (eelWaveBoost ? 3.6 : 3.2) : 2.9;
      const waveAmpVox = clampNum(f.waveAmp * waveMul, -maxWaveVox, maxWaveVox);
      const turnBendVox = clampNum(f.turnBend * 3.1, -maxTurnVox, maxTurnVox);
      const waveK = isEel ? 5.2 : 3.6;
      const expPow = isEel ? 1.3 : 2.0;
      const stripLim = eelWaveBoost ? 0.85 : 0.62;

      for (let k = numStrips - 1; k >= 0; k--) {
        const s = 1 - (k + 0.5) / numStrips;
        const sBody = Math.max(0, (s - headCut) / Math.max(0.1, 1 - headCut));
        let off =
          waveAmpVox * Math.pow(sBody, expPow) * Math.sin(f.wavePhase - waveK * sBody) +
          turnBendVox * sBody * sBody;
        if (k < numStrips - 1) {
          const prev = stripOffsetsY[k + 1];
          off = clampNum(off, prev - stripLim, prev + stripLim);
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

    const screenTilt = -f.pitch * Math.cos(drawYaw);
    const projW = (Math.abs(Math.cos(drawYaw)) * baked.extX + Math.abs(Math.sin(drawYaw)) * baked.extY) * pxScale * pulseX;
    const projH = (baked.vertSpan * COS_P + (Math.abs(Math.sin(drawYaw)) * baked.extX + Math.abs(Math.cos(drawYaw)) * baked.extY) * SIN_P) * pxScale * pulseY;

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
      glSetFishLight([1, 1, 1], 0);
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
    const cosYaw = Math.cos(drawYaw);
    const sinYaw = Math.sin(drawYaw);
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
    mRotate(drawYaw);
    if (loc === EngineMod.LOCOMOTION.OTTER_SURFACE && f.speciesId === "haita") mScale(1, -1);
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
    glSetFishLight(theme.fishTint || [1, 1, 1], fishFogAmount(zNorm), fishBeamLevelGL(f.x, drawY));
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


  // ---------- 光照模式：自动（本地时钟）/ 手动 ----------
  const timeSwitch = document.getElementById("timeSwitch");
  function resolvedLightKey() {
    return lightMode === "auto" ? lightForHour(new Date().getHours()) : lightMode;
  }
  function refreshTimeSwitch() {
    if (!timeSwitch) return;
    const btns = timeSwitch.querySelectorAll("button[data-time]");
    for (let i = 0; i < btns.length; i++) {
      const m = btns[i].getAttribute("data-time");
      btns[i].classList.toggle("active", m === lightMode);
      btns[i].setAttribute("aria-pressed", m === lightMode ? "true" : "false");
      if (m === "auto") {
        const label = { day: "白天", afternoon: "下午", night: "晚上" }[lightKey];
        btns[i].title = "按本地时间自动切换（当前：" + label + "）";
      }
    }
    timeSwitch.setAttribute("data-light", lightKey);
  }
  // 只在光照实际变化时重建静态背景缓存
  function syncLighting(force) {
    const key = resolvedLightKey();
    if (key !== lightKey) {
      applyLightTheme(key);
      if (bgWaterCanvas) buildStaticBackground();
    } else if (force && bgWaterCanvas) {
      buildStaticBackground();
    }
    refreshTimeSwitch();
  }
  function setLightMode(mode, persist) {
    if (!LIGHT_MODES.includes(mode)) return;
    lightMode = mode;
    if (persist) {
      try { localStorage.setItem(LIGHT_STORE_KEY, mode); } catch (e) {}
    }
    syncLighting(false);
  }
  if (timeSwitch) {
    timeSwitch.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-time]");
      if (!btn) return;
      setLightMode(btn.getAttribute("data-time"), true);
    });
  }
  // 页面常开时定期检查本地时钟（每 30 秒），跨时段才重建背景
  setInterval(() => { if (lightMode === "auto") syncLighting(false); }, 30000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && lightMode === "auto") syncLighting(false);
  });
  refreshTimeSwitch();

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
    drawSandCaustics(engine.time);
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
  window.YuceAquarium.getLighting = function () { return { mode: lightMode, light: lightKey, lightFieldMs: Math.round(lfMs * 1000) / 1000, renderMs: Math.round(avgRenderMs * 100) / 100 }; };
  window.YuceAquarium.setLightMode = function (m) { setLightMode(m, true); };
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
