// 鱼册 · Sprite Stacking（像素堆叠）渲染引擎
// 纯 2D Canvas，不用 WebGL / 3D 建模。
// 原理：每种鱼 = 一摞水平像素切片（z = 0 最底层 … layers-1 最顶层）。
// 渲染时把每个切片像素当作 1×1×1 的体素：
//   1) 绕竖直轴按 yaw 旋转；
//   2) 正交投影：pitch 为相机俯仰角（0° 正侧面，90° 正上方）；
//   3) 每个体素投影成凸多边形，保守光栅化（只要碰到像素中心附近就填），写入深度缓冲；
//   4) 层与层之间按体素厚度连续填充，因此任意角度、任意俯仰都不会出现层间缝隙。
// 最后整体按整数倍最近邻放大，保持硬朗像素颗粒。
(function (root) {
  "use strict";

  const FORMAT = "yuce-sprite-stack";
  const MIN_LAYERS = 15, MAX_LAYERS = 30;
  const SIL = { top: [58, 78, 86], side: [34, 50, 58], bottom: [24, 36, 42], outline: [18, 30, 36] };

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

  function decodeFinVoxels(st) {
    const fins = st.fins;
    if (!fins || !fins.palette) return [];
    const fpal = {};
    for (const k of Object.keys(fins.palette)) {
      fpal[k] = fins.palette[k] ? hexToRgba(fins.palette[k]) : null;
    }
    const list = [];
    for (const partName of ["dorsal", "caudal", "anal", "pelvic"]) {
      const part = fins[partName];
      if (!part || !Array.isArray(part.layers)) continue;
      for (const fl of part.layers) {
        for (let ry = 0; ry < fl.rows.length; ry++) {
          const rstr = fl.rows[ry];
          for (let rx = 0; rx < rstr.length; rx++) {
            const ch = rstr[rx];
            if (ch === "." || !fpal[ch]) continue;
            list.push({ x: fl.x0 + rx, y: fl.y0 + ry, z: fl.z, rgba: fpal[ch] });
          }
        }
      }
    }
    if (fins.pectoral && Array.isArray(fins.pectoral.grid)) {
      const p = fins.pectoral;
      const th = Math.max(1, p.thickness || 1);
      for (const side of [-1, 1]) {
        const rot = side * (p.restAngle || 0);
        const cr = Math.cos(rot), sr = Math.sin(rot);
        for (let py = 0; py < p.height; py++) {
          const row = p.grid[py] || "";
          for (let px = 0; px < p.width; px++) {
            const ch = row[px];
            if (!ch || ch === "." || !fpal[ch]) continue;
            const lx = px - p.pivotX;
            const ly = (py - p.pivotY) * side;
            const rx = lx * cr - ly * sr;
            const ry = lx * sr + ly * cr;
            const vx = p.anchorX + rx;
            const vy = p.anchorY + side * p.offsetY + ry;
            for (let t = 0; t < th; t++) {
              list.push({ x: vx, y: vy, z: p.anchorZ + t * 0.72, rgba: fpal[ch] });
            }
          }
        }
      }
    }
    if (st.limbs && st.limbs.palette && Array.isArray(st.limbs.parts)) {
      const lpal = {};
      for (const k of Object.keys(st.limbs.palette)) {
        lpal[k] = st.limbs.palette[k] ? hexToRgba(st.limbs.palette[k]) : null;
      }
      for (const part of st.limbs.parts) {
        const segs = Array.isArray(part.segments) && part.segments.length ? part.segments : [part];
        const th = Math.max(1, part.thickness || 2);
        const ca = Math.cos(part.restAngle || 0), sa = Math.sin(part.restAngle || 0);
        let curOx = part.anchorX, curOy = part.anchorY;
        for (let si = 0; si < segs.length; si++) {
          const sg = segs[si];
          for (let py = 0; py < sg.height; py++) {
            const row = sg.grid[py] || "";
            for (let px = 0; px < sg.width; px++) {
              const ch = row[px];
              if (!ch || ch === "." || !lpal[ch]) continue;
              const lx = px - sg.pivotX, ly = py - sg.pivotY;
              const vx = curOx + lx * ca - ly * sa;
              const vy = curOy + lx * sa + ly * ca;
              for (let t = 0; t < th; t++) {
                list.push({ x: vx, y: vy, z: part.anchorZ + t * 0.55, rgba: lpal[ch] });
              }
            }
          }
          const dx = (sg.tipX != null ? sg.tipX : sg.width - 1) - sg.pivotX;
          const dy = (sg.tipY != null ? sg.tipY : sg.pivotY) - sg.pivotY;
          curOx += dx * ca - dy * sa;
          curOy += dx * sa + dy * ca;
        }
      }
    }
    return list;
  }

  // ---------- 校验 ----------
  function validate(st) {
    const errs = [];
    if (!st || typeof st !== "object") return ["数据不是对象"];
    ["id", "name", "category"].forEach((k) => { if (!st[k]) errs.push("缺少 " + k); });
    if (!Number.isInteger(st.layers) || st.layers < MIN_LAYERS || st.layers > MAX_LAYERS)
      errs.push("layers 必须是 " + MIN_LAYERS + "–" + MAX_LAYERS + " 的整数，当前 " + st.layers);
    if (st.layerStep != null && !(typeof st.layerStep === "number" && st.layerStep > 0 && st.layerStep <= 1.5))
      errs.push("layerStep 非法");
    if (!Number.isInteger(st.width) || !Number.isInteger(st.height) || st.width < 1 || st.height < 1)
      errs.push("width/height 非法");
    if (!Array.isArray(st.slices) || st.slices.length !== st.layers)
      errs.push("slices 长度应为 layers=" + st.layers + "，当前 " + (st.slices && st.slices.length));
    (st.slices || []).forEach((sl, z) => {
      if (!Array.isArray(sl) || sl.length !== st.height) { errs.push("第 " + z + " 层行数应为 " + st.height); return; }
      sl.forEach((row, y) => {
        if (typeof row !== "string" || row.length !== st.width) errs.push("第 " + z + " 层第 " + y + " 行长度应为 " + st.width);
        else for (const ch of row) if (ch !== "." && !(ch in st.palette)) errs.push("第 " + z + " 层出现未定义字符 " + ch);
      });
    });
    return errs;
  }

  // ---------- 解码为体素 ----------
  const cache = new WeakMap();
  function decode(st) {
    if (cache.has(st)) return cache.get(st);
    const { width: W, height: H, layers: L } = st;
    const pal = {};
    Object.keys(st.palette).forEach((k) => { pal[k] = st.palette[k] ? hexToRgb(st.palette[k]) : null; });
    const vox = new Uint8Array(W * H * L); // 0 空，否则 palette 序号+1
    const keys = Object.keys(st.palette);
    const idx = {}; keys.forEach((k, i) => { idx[k] = i + 1; });
    const colors = [null].concat(keys.map((k) => pal[k]));
    let minX = W, maxX = -1, minY = H, maxY = -1, maxZ = -1;
    for (let z = 0; z < L; z++) for (let y = 0; y < H; y++) {
      const row = st.slices[z][y];
      for (let x = 0; x < W; x++) {
        const ch = row[x];
        if (ch === "." || !pal[ch]) continue;
        vox[(z * H + y) * W + x] = idx[ch];
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (z > maxZ) maxZ = z;
      }
    }
    const finVoxels = decodeFinVoxels(st);
    for (let i = 0; i < finVoxels.length; i++) {
      const fv = finVoxels[i];
      if (fv.x < minX) minX = Math.floor(fv.x);
      if (fv.x > maxX) maxX = Math.ceil(fv.x);
      if (fv.y < minY) minY = Math.floor(fv.y);
      if (fv.y > maxY) maxY = Math.ceil(fv.y);
      if (fv.z > maxZ) maxZ = Math.ceil(fv.z);
    }
    const out = { W, H, L, vox, colors, minX, maxX, minY, maxY, maxZ, finVoxels };
    cache.set(st, out);
    return out;
  }

  function solid(d, x, y, z, lim) {
    if (x < 0 || y < 0 || z < 0 || x >= d.W || y >= d.H || z >= lim) return false;
    return d.vox[(z * d.H + y) * d.W + x] !== 0;
  }

  // 凸多边形保守光栅化：对每条边向外扩 e，像素中心在扩张后多边形内即填充
  function fillPoly(px, py, n, e, cb) {
    // 确保顺时针（屏幕坐标 y 向下时面积为正）
    let area = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += px[i] * py[j] - px[j] * py[i]; }
    if (area < 0) { px.reverse(); py.reverse(); }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < n; i++) {
      if (px[i] < minX) minX = px[i]; if (px[i] > maxX) maxX = px[i];
      if (py[i] < minY) minY = py[i]; if (py[i] > maxY) maxY = py[i];
    }
    const x0 = Math.floor(minX - e - 1), x1 = Math.ceil(maxX + e + 1);
    const y0 = Math.floor(minY - e - 1), y1 = Math.ceil(maxY + e + 1);
    for (let y = y0; y <= y1; y++) {
      const cy = y + 0.5;
      for (let x = x0; x <= x1; x++) {
        const cx = x + 0.5;
        let inside = true;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          const ex = px[j] - px[i], ey = py[j] - py[i];
          const len = Math.hypot(ex, ey) || 1;
          // 内侧为右侧（顺时针），cross >= -e*len 表示在外扩边界之内
          const cross = ex * (cy - py[i]) - ey * (cx - px[i]);
          if (cross < -e * len) { inside = false; break; }
        }
        if (inside) cb(x, y);
      }
    }
  }

  /**
   * 渲染到低分辨率缓冲（1 个体素 ≈ 1 像素），返回 { w, h, rgba, mask }
   * opts: yaw(度) pitch(度) layers(显示层数 1..N) silhouette(bool) shade(bool)
   */
  function renderLow(st, opts) {
    opts = opts || {};
    const d = decode(st);
    const yaw = ((opts.yaw || 0) * Math.PI) / 180;
    const pitchDeg = opts.pitch == null ? 30 : opts.pitch;
    const pitch = (Math.max(0, Math.min(90, pitchDeg)) * Math.PI) / 180;
    const lim = Math.max(1, Math.min(d.L, opts.layers == null ? d.L : Math.round(opts.layers)));
    const sil = !!opts.silhouette;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const sp = Math.sin(pitch), cp = Math.cos(pitch);
    // 层高步进：直立鱼默认 1；扁平伏底鱼（比目鱼等）用更小的步进，叠起来仍然扁薄
    const zs = (typeof st.layerStep === "number" && st.layerStep > 0) ? st.layerStep : 1;
    const cxm = (d.minX + d.maxX + 1) / 2, cym = (d.minY + d.maxY + 1) / 2;

    // 画面尺寸：按模型包围盒的最大投影估算，保证任意角度都装得下
    const extX = d.maxX - d.minX + 1, extY = d.maxY - d.minY + 1;
    const diag = Math.ceil(Math.hypot(extX, extY)) + 4;
    const w = diag;
    const h = Math.ceil(Math.hypot(extX, extY) * sp + lim * zs * cp) + 6;
    const ox = w / 2;
    // 竖直居中：投影 y 范围
    const oy = h / 2 + (lim * zs * cp) / 2;
    const rgba = new Uint8ClampedArray(w * h * 4);
    const depth = new Float32Array(w * h).fill(-Infinity);
    const face = new Uint8Array(w * h); // 0 空 1 顶 2 侧 3 底

    const P = (x, y, z) => {
      const X = x - cxm, Y = y - cym;
      const rx = X * c - Y * s;
      const ry = X * s + Y * c;
      return [ox + rx, oy + ry * sp - z * zs * cp, ry * cp + z * zs * sp];
    };

    const qx = new Array(8), qy = new Array(8);
    const hx = [0, 0, 0, 0], hy = [0, 0, 0, 0];

    function put(faceKind, col, dep) {
      return (x, y) => {
        if (x < 0 || y < 0 || x >= w || y >= h) return;
        const k = y * w + x;
        if (dep < depth[k] - 1e-6) return;
        depth[k] = dep;
        const o = k * 4;
        rgba[o] = col[0]; rgba[o + 1] = col[1]; rgba[o + 2] = col[2]; rgba[o + 3] = 255;
        face[k] = faceKind;
      };
    }

    function shade(rgb, f) { return [rgb[0] * f, rgb[1] * f, rgb[2] * f]; }

    for (let z = 0; z < lim; z++) {
      for (let y = 0; y < d.H; y++) for (let x = 0; x < d.W; x++) {
        const v = d.vox[(z * d.H + y) * d.W + x];
        if (!v) continue;
        const base = d.colors[v];
        const topOpen = !solid(d, x, y, z + 1, lim);
        const botOpen = !solid(d, x, y, z - 1, lim);
        // 侧面：四个水平邻居有空
        const sideOpen = !solid(d, x + 1, y, z, lim) || !solid(d, x - 1, y, z, lim) || !solid(d, x, y + 1, z, lim) || !solid(d, x, y - 1, z, lim);
        if (!topOpen && !botOpen && !sideOpen) continue; // 内部体素看不见

        // 顶面 / 底面
        if (topOpen || botOpen) {
          const corners = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]];
          if (topOpen && sp > 0.001) {
            let dep = 0;
            corners.forEach((p, i) => { const q = P(p[0], p[1], z + 1); hx[i] = q[0]; hy[i] = q[1]; dep += q[2]; });
            let col;
            if (sil) col = SIL.top; else col = shade(base, 1.06);
            fillPoly(hx.slice(), hy.slice(), 4, 0.5, put(1, col, dep / 4 + 0.01));
          }
          if (botOpen && sp > 0.001 && pitchDeg > 89.5) { /* 不会从下方看 */ }
        }
        // 侧面：俯仰接近 90° 时侧面几乎不可见，但仍画以保证鳍边厚度
        if (sideOpen && cp > 0.001) {
          // 画整个体素的 8 个角的凸包 = 体素投影，填侧面颜色；顶面会在之后/之前覆盖
          const pts = [];
          for (const dz of [0, 1]) for (const dy of [0, 1]) for (const dx of [0, 1]) pts.push(P(x + dx, y + dy, z + dz));
          const hull = convexHull(pts);
          const dep = P(x + 0.5, y + 0.5, z + 0.5)[2];
          let col;
          if (sil) col = SIL.side;
          else {
            // 侧面略暗，越靠下越暗，形成背腹层次
            const t = lim > 1 ? z / (lim - 1) : 1;
            col = shade(base, 0.80 + 0.10 * t);
          }
          const n = hull.length;
          const ax = hull.map((p) => p[0]), ay = hull.map((p) => p[1]);
          fillPoly(ax, ay, n, 0.5, put(2, col, dep));
          // 顶面再盖一次（同一体素顶面比侧面更靠近观察者的上表面）
          if (topOpen && sp > 0.001) {
            const corners = [[x, y, z + 1], [x + 1, y, z + 1], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]];
            let dd = 0;
            corners.forEach((p, i) => { const q = P(p[0], p[1], p[2]); hx[i] = q[0]; hy[i] = q[1]; dd += q[2]; });
            const col2 = sil ? SIL.top : shade(base, 1.06);
            fillPoly(hx.slice(), hy.slice(), 4, 0.5, put(1, col2, dd / 4 + 0.02));
          }
        }
      }
    }

    // 半透明独立鱼鳍体素（按深度从远到近混合，被鱼身遮挡的部分自动剔除，保持真实半透明质感）
    if (d.finVoxels && d.finVoxels.length) {
      const visible = [];
      for (let i = 0; i < d.finVoxels.length; i++) {
        const fv = d.finVoxels[i];
        if (fv.z >= lim) continue;
        const proj = P(fv.x + 0.5, fv.y + 0.5, fv.z + 0.5);
        visible.push({ fv, dep: proj[2], px: proj[0], py: proj[1] });
      }
      visible.sort((a, b) => a.dep - b.dep);
      const finDepth = new Float32Array(w * h).fill(-Infinity);
      for (let i = 0; i < visible.length; i++) {
        const { fv, dep } = visible[i];
        const pts = [];
        for (const dz of [0, 0.9]) for (const dy of [0, 1]) for (const dx of [0, 1]) {
          pts.push(P(fv.x + dx, fv.y + dy, fv.z + dz));
        }
        const hull = convexHull(pts);
        const ax = hull.map((p) => p[0]), ay = hull.map((p) => p[1]);
        const col = sil ? [SIL.side[0], SIL.side[1], SIL.side[2], Math.round(fv.rgba[3] * 0.85)] : fv.rgba;
        const sa = col[3] / 255;
        fillPoly(ax, ay, hull.length, 0.42, (x, y) => {
          if (x < 0 || y < 0 || x >= w || y >= h) return;
          const k = y * w + x;
          if (dep < depth[k] - 0.35) return;
          if (dep < finDepth[k] + 0.05) return; // 避免相邻鳍体素重复叠深
          finDepth[k] = dep;
          const o = k * 4;
          const da = rgba[o + 3] / 255;
          const outA = sa + da * (1 - sa);
          if (outA <= 0.001) return;
          rgba[o] = Math.round((col[0] * sa + rgba[o] * da * (1 - sa)) / outA);
          rgba[o + 1] = Math.round((col[1] * sa + rgba[o + 1] * da * (1 - sa)) / outA);
          rgba[o + 2] = Math.round((col[2] * sa + rgba[o + 2] * da * (1 - sa)) / outA);
          rgba[o + 3] = Math.round(outA * 255);
        });
      }
    }

    return { w, h, rgba, face };
  }

  function convexHull(pts) {
    const p = pts.map((q) => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lower = [];
    for (const q of p) { while (lower.length >= 2 && cr(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
    const upper = [];
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (upper.length >= 2 && cr(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
    lower.pop(); upper.pop();
    return lower.concat(upper);
  }

  // 低分辨率缓冲 → 裁剪到内容并加 1 像素描边（像素风轮廓）
  function finish(low, opts) {
    const { w, h, rgba } = low;
    const sil = opts && opts.silhouette;
    let minX = w, maxX = -1, minY = h, maxY = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (rgba[(y * w + x) * 4 + 3]) {
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    if (maxX < 0) { minX = 0; maxX = 0; minY = 0; maxY = 0; }
    const pad = 2;
    const ow = maxX - minX + 1 + pad * 2, oh = maxY - minY + 1 + pad * 2;
    const out = new Uint8ClampedArray(ow * oh * 4);
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const k = (y * w + x) * 4;
      if (!rgba[k + 3]) continue;
      const o = ((y - minY + pad) * ow + (x - minX + pad)) * 4;
      out[o] = rgba[k]; out[o + 1] = rgba[k + 1]; out[o + 2] = rgba[k + 2]; out[o + 3] = rgba[k + 3];
    }
    if (!opts || opts.outline !== false) {
      const src = new Uint8ClampedArray(out);
      const oc = sil ? SIL.outline : null;
      for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
        const o = (y * ow + x) * 4;
        if (src[o + 3]) continue;
        let best = -1, br = 0, bg = 0, bb = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= ow || ny >= oh) continue;
          const q = (ny * ow + nx) * 4;
          if (src[q + 3] >= 235) { best = q; br = src[q]; bg = src[q + 1]; bb = src[q + 2]; break; }
        }
        if (best >= 0) {
          if (oc) { out[o] = oc[0]; out[o + 1] = oc[1]; out[o + 2] = oc[2]; }
          else { out[o] = br * 0.32; out[o + 1] = bg * 0.32; out[o + 2] = bb * 0.32; }
          out[o + 3] = 255;
        }
      }
      // 描边可能把尾叉凹口等窄缝封口，留下被包住的透明针孔；把封闭透明像素补成描边色
      const seen = new Uint8Array(ow * oh);
      const stack = [];
      const push = (x, y) => {
        if (x < 0 || y < 0 || x >= ow || y >= oh) return;
        const k = y * ow + x;
        if (seen[k] || out[k * 4 + 3]) return;
        seen[k] = 1; stack.push(k);
      };
      for (let x = 0; x < ow; x++) { push(x, 0); push(x, oh - 1); }
      for (let y = 0; y < oh; y++) { push(0, y); push(ow - 1, y); }
      while (stack.length) {
        const k = stack.pop();
        const x = k % ow, y = (k - x) / ow;
        push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
      }
      for (let k = 0; k < ow * oh; k++) {
        if (out[k * 4 + 3] || seen[k]) continue;
        const o = k * 4;
        if (oc) { out[o] = oc[0]; out[o + 1] = oc[1]; out[o + 2] = oc[2]; }
        else { out[o] = 28; out[o + 1] = 32; out[o + 2] = 30; }
        out[o + 3] = 255;
      }
    }
    return { w: ow, h: oh, rgba: out };
  }

  function renderImage(st, opts) { return finish(renderLow(st, opts), opts); }

  // 画到 canvas：整数倍放大，关闭平滑
  function draw(canvas, st, opts) {
    opts = opts || {};
    const img = renderImage(st, opts);
    const scale = Math.max(1, Math.floor(opts.scale || 4));
    canvas.width = img.w * scale;
    canvas.height = img.h * scale;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    const off = document.createElement("canvas");
    off.width = img.w; off.height = img.h;
    const octx = off.getContext("2d");
    const id = octx.createImageData(img.w, img.h);
    id.data.set(img.rgba);
    octx.putImageData(id, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
    return img;
  }

  // 固定画框：同一条鱼在不同角度下大小、位置稳定（用于动画旋转，不会跳动）
  function frameSize(st) {
    const d = decode(st);
    const extX = d.maxX - d.minX + 1, extY = d.maxY - d.minY + 1;
    const diag = Math.ceil(Math.hypot(extX, extY)) + 4;
    const zs = (typeof st.layerStep === "number" && st.layerStep > 0) ? st.layerStep : 1;
    return { w: diag, h: diag + Math.ceil(d.L * zs) };
  }

  function drawFramed(canvas, st, opts) {
    opts = opts || {};
    const low = renderLow(st, opts);
    const fin = finish(low, Object.assign({}, opts, { outline: opts.outline }));
    const fr = frameSize(st);
    const scale = Math.max(1, Math.floor(opts.scale || 4));
    canvas.width = fr.w * scale;
    canvas.height = fr.h * scale;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    const off = document.createElement("canvas");
    off.width = fin.w; off.height = fin.h;
    const octx = off.getContext("2d");
    const id = octx.createImageData(fin.w, fin.h);
    id.data.set(fin.rgba);
    octx.putImageData(id, 0, 0);
    const dx = Math.floor((fr.w - fin.w) / 2) * scale;
    const dy = Math.floor((fr.h - fin.h) / 2) * scale;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(off, dx, dy, fin.w * scale, fin.h * scale);
    return fin;
  }

  // 单层切片画到 canvas（切片展开图）
  function drawSlice(canvas, st, z, scale) {
    scale = Math.max(1, Math.floor(scale || 4));
    canvas.width = st.width * scale;
    canvas.height = st.height * scale;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    const rows = st.slices[z] || [];
    for (let y = 0; y < st.height; y++) {
      const row = rows[y] || "";
      for (let x = 0; x < st.width; x++) {
        const ch = row[x];
        if (!ch || ch === ".") continue;
        ctx.fillStyle = st.palette[ch];
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
  }

  const api = { FORMAT, MIN_LAYERS, MAX_LAYERS, validate, renderImage, renderLow, draw, drawFramed, drawSlice, frameSize, decode };
  root.YuceStack = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
