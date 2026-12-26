// 鱼册 · 鱼种数据与原创像素画（全部由代码绘制，无外部素材）
(function () {
  const W = 48, H = 28;

  // ---------- 像素网格 ----------
  function Grid() { this.p = new Array(W * H).fill(null); this.tag = new Array(W * H).fill(0); }
  Grid.prototype.set = function (x, y, c, tag) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H || !c) return;
    this.p[y * W + x] = c; this.tag[y * W + x] = tag || 1;
  };
  Grid.prototype.get = function (x, y) { return (x < 0 || y < 0 || x >= W || y >= H) ? null : this.p[y * W + x]; };

  function hex(c) { c = c.replace("#", ""); return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]; }
  function toHex(a) { return "#" + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join(""); }
  function mix(a, b, t) { const A = hex(a), B = hex(b); return toHex(A.map((v, i) => v + (B[i] - v) * t)); }
  function lum(c) { const [r, g, b] = hex(c); return (0.3 * r + 0.59 * g + 0.11 * b) / 255; }

  // ---------- 体型 ----------
  // 每种体型：鼻端 x0、尾柄 x1、中线 cy、背高 hb、腹高 hv、最高处位置 pk、前后曲线指数
  const FORMS = {
    carp:     { x0: 5,  x1: 34, cy: 14, hb: 7.2, hv: 6.6, pk: 0.40, a: 0.70, b: 0.85 },
    crucian:  { x0: 6,  x1: 33, cy: 14, hb: 8.4, hv: 7.2, pk: 0.36, a: 0.62, b: 0.80 },
    tube:     { x0: 4,  x1: 35, cy: 14, hb: 5.2, hv: 4.8, pk: 0.42, a: 0.55, b: 0.75 },
    tubeDark: { x0: 4,  x1: 35, cy: 14, hb: 5.6, hv: 5.0, pk: 0.42, a: 0.55, b: 0.75 },
    silver:   { x0: 5,  x1: 34, cy: 14, hb: 6.6, hv: 7.4, pk: 0.46, a: 0.70, b: 0.85 },
    bighead:  { x0: 3,  x1: 34, cy: 14, hb: 7.4, hv: 7.2, pk: 0.30, a: 0.50, b: 0.90 },
    diamond:  { x0: 7,  x1: 33, cy: 14, hb: 9.6, hv: 9.0, pk: 0.42, a: 1.05, b: 1.05 },
    breamHi:  { x0: 7,  x1: 33, cy: 14, hb: 9.0, hv: 8.0, pk: 0.38, a: 0.85, b: 0.95 },
    slim:     { x0: 4,  x1: 36, cy: 14, hb: 4.2, hv: 4.0, pk: 0.45, a: 0.70, b: 0.80 },
    slimUp:   { x0: 4,  x1: 36, cy: 14.5, hb: 3.6, hv: 4.6, pk: 0.50, a: 0.75, b: 0.80 },
    culter:   { x0: 4,  x1: 35, cy: 14, hb: 4.6, hv: 5.4, pk: 0.50, a: 0.80, b: 0.85 },
    minnow:   { x0: 7,  x1: 33, cy: 14, hb: 4.6, hv: 4.4, pk: 0.42, a: 0.70, b: 0.80 },
    bitter:   { x0: 8,  x1: 32, cy: 14, hb: 6.8, hv: 6.2, pk: 0.40, a: 0.70, b: 0.80 },
    trout:    { x0: 4,  x1: 34, cy: 14, hb: 6.0, hv: 5.6, pk: 0.42, a: 0.62, b: 0.80 },
    pike:     { x0: 2,  x1: 36, cy: 14, hb: 4.0, hv: 4.0, pk: 0.55, a: 0.60, b: 0.70, duck: true },
    snake:    { x0: 4,  x1: 35, cy: 14, hb: 4.8, hv: 4.6, pk: 0.40, a: 0.45, b: 0.60, flat: true },
    catfish:  { x0: 3,  x1: 35, cy: 14, hb: 5.6, hv: 5.2, pk: 0.28, a: 0.40, b: 0.95, flat: true },
    bagrid:   { x0: 4,  x1: 34, cy: 14, hb: 5.4, hv: 4.8, pk: 0.32, a: 0.50, b: 0.90 },
    perch:    { x0: 4,  x1: 34, cy: 14, hb: 7.0, hv: 6.2, pk: 0.40, a: 0.62, b: 0.85 },
    bass:     { x0: 4,  x1: 34, cy: 14, hb: 6.4, hv: 5.8, pk: 0.42, a: 0.55, b: 0.82 },
    sunfish:  { x0: 7,  x1: 32, cy: 14, hb: 8.8, hv: 8.0, pk: 0.42, a: 0.70, b: 0.80 },
    tilapia:  { x0: 6,  x1: 33, cy: 14, hb: 8.0, hv: 7.0, pk: 0.40, a: 0.66, b: 0.82 },
    goby:     { x0: 5,  x1: 34, cy: 15, hb: 5.0, hv: 4.2, pk: 0.30, a: 0.42, b: 0.85, flat: true },
    loach:    { x0: 4,  x1: 37, cy: 14.5, hb: 3.0, hv: 2.8, pk: 0.40, a: 0.45, b: 0.70 },
    croaker:  { x0: 4,  x1: 34, cy: 14, hb: 6.2, hv: 5.6, pk: 0.40, a: 0.62, b: 0.85 },
    seabream: { x0: 6,  x1: 33, cy: 14, hb: 8.6, hv: 7.6, pk: 0.34, a: 0.55, b: 0.85 },
    grouper:  { x0: 4,  x1: 34, cy: 14, hb: 7.2, hv: 6.6, pk: 0.38, a: 0.50, b: 0.82 },
    mackerel: { x0: 3,  x1: 35, cy: 14, hb: 4.8, hv: 4.6, pk: 0.45, a: 0.70, b: 0.80 },
    scad:     { x0: 4,  x1: 34, cy: 14, hb: 5.6, hv: 5.4, pk: 0.44, a: 0.68, b: 0.82 },
    mullet:   { x0: 5,  x1: 35, cy: 14, hb: 5.0, hv: 4.8, pk: 0.42, a: 0.50, b: 0.78 },
    pomfret:  { x0: 7,  x1: 32, cy: 14, hb: 9.8, hv: 9.2, pk: 0.40, a: 0.80, b: 0.90 },
    herring:  { x0: 4,  x1: 35, cy: 14, hb: 4.8, hv: 5.0, pk: 0.46, a: 0.72, b: 0.82 },
    thread:   { x0: 5,  x1: 34, cy: 14, hb: 6.4, hv: 5.8, pk: 0.40, a: 0.62, b: 0.85 },
    gurnard:  { x0: 4,  x1: 34, cy: 14, hb: 5.8, hv: 5.0, pk: 0.34, a: 0.50, b: 0.90 },
    eelpout:  { x0: 4,  x1: 36, cy: 14, hb: 4.2, hv: 3.8, pk: 0.35, a: 0.45, b: 0.80 },
  };

  function bodySpan(F, x) {
    if (x < F.x0 || x > F.x1) return null;
    const t = (x - F.x0) / (F.x1 - F.x0);
    let top, bot;
    const ped = 0.30;
    if (t <= F.pk) {
      const u = t / F.pk;
      const e = Math.pow(Math.sin(u * Math.PI / 2), F.a);
      top = F.hb * (0.22 + 0.78 * e);
      bot = F.hv * (0.22 + 0.78 * e);
      if (F.flat) { top = F.hb * (0.55 + 0.45 * e); }
    } else {
      const u = (t - F.pk) / (1 - F.pk);
      const e = Math.pow(Math.cos(u * Math.PI / 2), F.b);
      top = F.hb * (ped + (1 - ped) * e);
      bot = F.hv * (ped + (1 - ped) * e);
    }
    let yTop = F.cy - top, yBot = F.cy + bot;
    if (F.duck && t < 0.22) { yTop += 1.2; } // 鸭嘴：头部扁
    return [yTop, yBot];
  }

  // ---------- 鳍 ----------
  function drawTail(g, F, kind, col, col2) {
    const x = F.x1, cy = Math.round(F.cy);
    const span = bodySpan(F, F.x1) || [cy - 2, cy + 2];
    const put = (xx, yy, c) => g.set(xx, yy, c || col, 2);
    const L = kind === "small" ? 6 : 9;
    for (let i = 0; i <= L; i++) {
      const xx = x + i;
      const k = i / L;
      let up, dn;
      switch (kind) {
        case "fork": up = 2 + k * 6; dn = 2 + k * 6; break;
        case "deepfork": up = 2 + k * 7.5; dn = 2 + k * 7.5; break;
        case "lunate": up = 1.5 + k * 9; dn = 1.5 + k * 9; break;
        case "round": up = 3 + Math.sin(k * Math.PI) * 3.2 + k * 1.2; dn = up; break;
        case "square": up = 2.5 + k * 4; dn = 2.5 + k * 4; break;
        case "point": up = 3.2 * (1 - k) + 0.5; dn = up; break;
        case "small": up = 2 + Math.sin(k * Math.PI) * 2; dn = up; break;
        case "fan": up = 3 + k * 5; dn = 3 + k * 5; break;
        default: up = 2 + k * 5; dn = 2 + k * 5;
      }
      const notch = (kind === "fork" || kind === "deepfork" || kind === "lunate") ? (1 - k) * (kind === "lunate" ? 0 : 0) : 0;
      let y1 = Math.round(cy - up), y2 = Math.round(cy + dn);
      if (kind === "fork" || kind === "deepfork") {
        // 叉尾：中间凹进去
        const gap = Math.round(k * (kind === "deepfork" ? 5 : 3.5));
        for (let y = y1; y <= y2; y++) {
          if (Math.abs(y - cy) < gap && k > 0.35) continue;
          put(xx, y, (kind === "fork" && col2 && y > cy + 1) ? col2 : col);
        }
      } else if (kind === "lunate") {
        const gap = Math.round(k * 6);
        for (let y = y1; y <= y2; y++) {
          if (Math.abs(y - cy) < gap && k > 0.25) continue;
          put(xx, y);
        }
      } else {
        // 圆尾边缘收一点
        if ((kind === "round" || kind === "fan") && k > 0.85) { y1 += 1; y2 -= 1; }
        for (let y = y1; y <= y2; y++) put(xx, y, col2 && y > cy + 2 && kind !== "point" ? col2 : col);
      }
    }
    // 尾柄连接
    for (let y = Math.round(span[0]); y <= Math.round(span[1]); y++) put(x, y);
  }

  function drawDorsal(g, F, d, col) {
    if (!d || d.type === "none") return;
    const put = (x, y) => g.set(x, y, col, 2);
    const x0 = d.x0, x1 = d.x1, h = (d.h || 4) * 1.35;
    for (let x = x0; x <= x1; x++) {
      const sp = bodySpan(F, Math.min(x, F.x1));
      if (!sp) continue;
      const base = Math.round(sp[0]) + 1;
      const t = (x - x0) / Math.max(1, x1 - x0);
      let hh;
      if (d.type === "spiny") hh = h * (1 - 0.25 * t) * (x % 2 === 0 ? 1 : 0.55);
      else if (d.type === "long") hh = h * (0.75 + 0.25 * Math.sin(t * Math.PI));
      else if (d.type === "sail") hh = h * (1 - t * 0.8) + 1;
      else if (d.type === "small") hh = h;
      else hh = h * Math.sin(Math.min(1, t * 1.3 + 0.15) * Math.PI * 0.8) + 1; // soft
      hh = Math.max(1, Math.round(hh));
      for (let k = 0; k < hh; k++) put(x, base - 1 - k);
      if (d.type === "spiny" && x % 2 === 0) put(x, base - 1 - hh); // 棘尖
    }
  }

  function drawAnal(g, F, a, col) {
    if (!a) return;
    const x0 = a.x0, x1 = a.x1, h = a.h || 3;
    for (let x = x0; x <= x1; x++) {
      const sp = bodySpan(F, Math.min(x, F.x1));
      if (!sp) continue;
      const base = Math.round(sp[1]) - 1;
      const t = (x - x0) / Math.max(1, x1 - x0);
      const hh = Math.max(1, Math.round(h * 1.25 * (a.long ? 0.9 : Math.sin(t * Math.PI) * 0.8 + 0.3)));
      for (let k = 0; k < hh; k++) g.set(x, base + 1 + k, col, 2);
    }
  }

  function drawPectoral(g, F, col, big) {
    const x = F.x0 + Math.round((F.x1 - F.x0) * 0.28);
    const sp = bodySpan(F, x);
    if (!sp) return;
    const y = Math.round((sp[0] + sp[1]) / 2) + 1;
    const n = big ? 6 : 4;
    for (let i = 0; i < n; i++) {
      for (let k = 0; k <= Math.floor(i / 2); k++) g.set(x + i, y + k + Math.floor(i / 3), col, 3);
    }
  }

  function drawPelvic(g, F, col) {
    const x = F.x0 + Math.round((F.x1 - F.x0) * 0.42);
    const sp = bodySpan(F, x);
    if (!sp) return;
    const y = Math.round(sp[1]);
    for (let i = 0; i < 3; i++) g.set(x + i, y + 1 + Math.floor(i / 2), col, 2);
  }

  // ---------- 特殊体型 ----------
  function drawEel(g, sp, sil) {
    const c = sp.colors;
    const col = sil ? SIL : c.mid, back = sil ? SIL : c.back, belly = sil ? SIL : c.belly;
    for (let x = 3; x <= 45; x++) {
      const t = (x - 3) / 42;
      const wave = Math.round(Math.sin(t * Math.PI * 1.3) * 1.4);
      const thick = t < 0.06 ? 2 : t > 0.82 ? Math.max(1, Math.round(3 * (1 - t) / 0.18)) : 3;
      const cy = 14 + wave;
      for (let y = cy - thick; y <= cy + thick - 1; y++) {
        let cc = col;
        if (y <= cy - thick + 0) cc = back;
        if (y >= cy + thick - 2) cc = belly;
        g.set(x, y, cc, 1);
      }
      if (sp.congerFin && t > 0.15) { g.set(x, cy - thick - 1, sil ? SIL : c.fin, 2); if (t > 0.5) g.set(x, cy + thick, sil ? SIL : c.fin, 2); }
    }
  }
  function drawRibbon(g, sp, sil) {
    const c = sp.colors;
    for (let x = 2; x <= 46; x++) {
      const t = (x - 2) / 44;
      const wave = Math.round(Math.sin(t * Math.PI * 1.1) * 1.0);
      const half = t < 0.12 ? 3 : Math.max(1, Math.round(3.6 * (1 - t * 0.8)));
      const cy = 14 + wave;
      for (let y = cy - half; y <= cy + half; y++) {
        let cc = sil ? SIL : c.mid;
        if (!sil && y <= cy - half + 1) cc = c.back;
        if (!sil && y >= cy + half - 1) cc = c.belly;
        g.set(x, y, cc, 1);
      }
      if (t > 0.05 && t < 0.95) g.set(x, cy - half - 1, sil ? SIL : c.fin, 2);
    }
    // 长吻
    for (let i = 0; i < 3; i++) g.set(2 + i, 13 + i, sil ? SIL : c.mid, 1);
  }
  function drawFlat(g, sp, sil) {
    const c = sp.colors;
    const round = sp.form === "roundflat";
    const cx = 23, cy = 14;
    const rx = round ? 15 : 17, ry = round ? 11 : 8;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      const d = dx * dx + dy * dy;
      if (d <= 1) g.set(x, y, sil ? SIL : c.mid, 1);
      // 缘鳍
      else if (d <= 1.22 && x > cx - rx + 2) g.set(x, y, sil ? SIL : c.fin, 2);
    }
    // 尾
    for (let i = 0; i < 5; i++) for (let y = cy - 2 - Math.floor(i / 2); y <= cy + 2 + Math.floor(i / 2); y++) g.set(cx + rx - 1 + i, y, sil ? SIL : c.fin, 2);
    if (!sil) {
      // 斑点
      const pts = round ? [[18, 10], [24, 8], [28, 12], [20, 16], [26, 18], [15, 13], [30, 16], [22, 13], [17, 18], [27, 9]] : [[16, 12], [22, 10], [27, 13], [19, 16], [25, 16], [30, 12], [13, 15], [24, 13]];
      pts.forEach(([x, y], i) => {
        g.set(x, y, sp.pattern === "bumps" ? c.mark2 || "#e8dcc0" : c.mark, 1);
        if (sp.pattern === "bumps") g.set(x + 1, y, c.mark, 1);
        if (i % 3 === 0) g.set(x, y + 1, c.mark, 1);
      });
      // 两眼同侧
      const ex = round ? 13 : 11;
      eye(g, ex, cy - 3, c);
      eye(g, ex + 1, cy + 2, c);
    }
  }
  function drawPuffer(g, sp, sil) {
    const c = sp.colors;
    const cx = 22, cy = 14, rx = 13, ry = 9;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) {
        let cc = sil ? SIL : c.mid;
        if (!sil && y < cy - 3) cc = c.back;
        if (!sil && y > cy + 4) cc = c.belly;
        g.set(x, y, cc, 1);
      }
    }
    // 尾
    for (let i = 0; i < 7; i++) { const s = 2 + Math.floor(i / 2); for (let y = cy - s; y <= cy + s; y++) g.set(cx + rx - 2 + i, y, sil ? SIL : c.fin, 2); }
    // 背鳍、臀鳍靠后
    for (let i = 0; i < 4; i++) { g.set(28 + i, cy - ry + 2 - (3 - Math.abs(i - 1)), sil ? SIL : c.fin, 2); g.set(28 + i, cy + ry - 2 + (3 - Math.abs(i - 1)), sil ? SIL : c.fin, 2); }
    if (sp.filefish) {
      // 马面：吻长，背棘
      for (let i = 0; i < 5; i++) for (let y = cy - 2 + Math.floor(i / 2); y <= cy + 3 - Math.floor(i / 2); y++) g.set(cx - rx + 1 - i + 1, y, sil ? SIL : c.mid, 1);
      for (let k = 0; k < 6; k++) g.set(cx - 4, cy - ry + 1 - k + 1, sil ? SIL : c.fin, 2);
      g.set(cx - 3, cy - ry, sil ? SIL : c.fin, 2);
    }
    if (!sil) {
      if (sp.pattern === "spots") for (let i = 0; i < 12; i++) g.set(14 + (i * 5) % 17, 9 + (i * 3) % 11, c.mark, 1);
      eye(g, sp.filefish ? 17 : 15, 11, c);
      g.set(sp.filefish ? 9 : 10, 15, c.mark || "#3a2a18", 1);
    }
  }
  function drawAngler(g, sp, sil) {
    const c = sp.colors;
    const cx = 21, cy = 15, rx = 14, ry = 8;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1 && !(x < cx - 8 && y < cy - 3)) {
        let cc = sil ? SIL : c.mid;
        if (!sil && y < cy - 2) cc = c.back;
        if (!sil && y > cy + 4) cc = c.belly;
        g.set(x, y, cc, 1);
      }
    }
    // 大嘴
    for (let x = 6; x <= 16; x++) g.set(x, cy + 3, sil ? SIL : "#2a1c14", 1);
    for (let i = 0; i < 6; i++) for (let y = cy - 3 - i; y <= cy + 2 + Math.floor(i / 2); y++) if (i > 0) g.set(cx + rx - 3 + i, y, sil ? SIL : c.fin, 2);
    // 钓竿
    const lx = 12;
    for (let k = 0; k < 6; k++) g.set(lx + Math.floor(k / 2), cy - ry + 3 - k, sil ? SIL : c.back, 2);
    g.set(lx + 3, cy - ry - 3, sil ? SIL : "#f2d36b", 2);
    g.set(lx + 4, cy - ry - 3, sil ? SIL : "#f2d36b", 2);
    if (!sil) {
      for (let i = 0; i < 10; i++) g.set(12 + (i * 4) % 18, 11 + (i * 5) % 9, c.mark, 1);
      eye(g, 12, 11, c);
    }
  }

  const SIL = "#4a4036";
  const OUT = "#2b2118";

  function eye(g, x, y, c) {
    g.set(x, y, "#fbf6e8", 4); g.set(x + 1, y, "#fbf6e8", 4);
    g.set(x, y + 1, "#fbf6e8", 4); g.set(x + 1, y + 1, "#1a1410", 4);
    g.set(x, y - 1, OUT, 4); g.set(x + 1, y - 1, OUT, 4);
    g.set(x - 1, y, OUT, 4); g.set(x + 2, y, OUT, 4);
    g.set(x - 1, y + 1, OUT, 4); g.set(x + 2, y + 1, OUT, 4);
    g.set(x, y + 2, OUT, 4); g.set(x + 1, y + 2, OUT, 4);
  }

  // ---------- 花纹 ----------
  function paintPattern(g, sp, F, body) {
    const c = sp.colors, p = sp.pattern;
    if (!p || p === "none") return;
    const inBody = (x, y) => g.tag[y * W + x] === 1 && x >= 0 && y >= 0 && x < W && y < H;
    const mark = (x, y, col) => { if (inBody(x, y)) g.set(x, y, col, 1); };
    const xs = F.x0 + 4, xe = F.x1 - 1;
    if (p === "scales") {
      for (let x = xs; x <= xe; x += 3) {
        const spn = bodySpan(F, x); if (!spn) continue;
        for (let y = Math.round(spn[0]) + 2; y <= Math.round(spn[1]) - 2; y += 3) {
          const yy = y + ((x / 3) % 2 ? 1 : 0);
          mark(x, yy, mix(c.mid, c.back, 0.45));
          mark(x + 1, yy, mix(c.mid, "#ffffff", 0.25));
        }
      }
    } else if (p === "bigscales") {
      for (let x = xs - 1; x <= xe; x += 4) {
        const spn = bodySpan(F, x); if (!spn) continue;
        for (let y = Math.round(spn[0]) + 2; y <= Math.round(spn[1]) - 2; y += 3) {
          const yy = y + ((Math.round(x / 4)) % 2 ? 1 : 0);
          mark(x, yy, mix(c.mid, c.back, 0.55)); mark(x + 1, yy + 1, mix(c.mid, c.back, 0.55));
          mark(x + 1, yy, mix(c.mid, "#ffffff", 0.35));
        }
      }
    } else if (p === "bars") {
      for (let x = xs + 1; x <= xe - 1; x += sp.barGap || 4) {
        const spn = bodySpan(F, x); if (!spn) continue;
        for (let y = Math.round(spn[0]) + 1; y <= Math.round(spn[1]) - 1; y++) mark(x, y, c.mark);
      }
    } else if (p === "stripes") {
      const n = sp.stripeN || 3;
      for (let k = 0; k < n; k++) {
        for (let x = xs - 2; x <= xe; x++) {
          const spn = bodySpan(F, x); if (!spn) continue;
          const y = Math.round(spn[0] + 2 + k * ((spn[1] - spn[0] - 3) / Math.max(1, n)));
          mark(x, y, c.mark);
        }
      }
    } else if (p === "band") {
      for (let x = F.x0 + 2; x <= F.x1; x++) {
        const spn = bodySpan(F, x); if (!spn) continue;
        const y = Math.round((spn[0] + spn[1]) / 2) + (sp.bandOff || 0);
        mark(x, y, c.mark); if (sp.bandWide) mark(x, y + 1, c.mark2 || c.mark);
      }
    } else if (p === "spots" || p === "dots") {
      const step = p === "dots" ? 3 : 4;
      let i = 0;
      for (let x = xs; x <= xe; x += step) {
        const spn = bodySpan(F, x); if (!spn) continue;
        for (let y = Math.round(spn[0]) + 2; y <= Math.round(spn[1]) - 2; y += step) {
          const yy = y + ((i++) % 2);
          mark(x, yy, c.mark);
          if (p === "spots") { mark(x + 1, yy, c.mark); }
        }
      }
    } else if (p === "blotch") {
      const pts = [[0.30, 0.35], [0.48, 0.62], [0.62, 0.30], [0.76, 0.58], [0.40, 0.48], [0.68, 0.72]];
      pts.forEach(([tx, ty], i) => {
        const x = Math.round(F.x0 + (F.x1 - F.x0) * tx);
        const spn = bodySpan(F, x); if (!spn) return;
        const y = Math.round(spn[0] + (spn[1] - spn[0]) * ty);
        mark(x, y, c.mark); mark(x + 1, y, c.mark); mark(x, y + 1, c.mark); if (i % 2) mark(x + 1, y + 1, c.mark);
      });
    } else if (p === "snakeblotch") {
      for (let k = 0; k < 5; k++) {
        const x = F.x0 + 6 + k * 5;
        const spn = bodySpan(F, x); if (!spn) continue;
        const y = Math.round(spn[0] + (spn[1] - spn[0]) * (k % 2 ? 0.62 : 0.38));
        for (let dx = 0; dx < 3; dx++) { mark(x + dx, y, c.mark); mark(x + dx, y + 1, c.mark); }
      }
    } else if (p === "trout") {
      for (let x = F.x0 + 2; x <= F.x1; x++) {
        const spn = bodySpan(F, x); if (!spn) continue;
        const y = Math.round((spn[0] + spn[1]) / 2);
        mark(x, y, c.mark); mark(x, y + 1, mix(c.mark, "#ffffff", 0.35));
      }
      let i = 0;
      for (let x = xs; x <= xe; x += 3) {
        const spn = bodySpan(F, x); if (!spn) continue;
        mark(x, Math.round(spn[0]) + 2 + (i % 2), "#2c2a26");
        mark(x + 1, Math.round(spn[1]) - 3 - (i % 2), "#2c2a26");
        i++;
      }
    } else if (p === "bellyband") {
      for (let x = xs; x <= xe; x++) {
        const spn = bodySpan(F, x); if (!spn) continue;
        mark(x, Math.round(spn[1]) - 1, c.mark);
      }
    }
  }

  // ---------- 主绘制 ----------
  function render(sp, lit) {
    const g = new Grid();
    const c = sp.colors;
    const sil = !lit;
    const form = sp.form;

    if (form === "eel" || form === "conger") { sp.congerFin = form === "conger"; drawEel(g, sp, sil); }
    else if (form === "ribbon") drawRibbon(g, sp, sil);
    else if (form === "flat" || form === "roundflat") drawFlat(g, sp, sil);
    else if (form === "puffer" || form === "filefish") { sp.filefish = form === "filefish"; drawPuffer(g, sp, sil); }
    else if (form === "angler") drawAngler(g, sp, sil);
    else {
      const F = Object.assign({}, FORMS[form] || FORMS.carp, sp.tune || {});
      const fin = sil ? SIL : c.fin;
      const fin2 = sil ? SIL : (c.fin2 || c.fin);
      drawTail(g, F, sp.tail || "fork", fin, sp.tailLower && !sil ? c.tailLower : null);
      drawDorsal(g, F, sp.dorsal, fin);
      if (sp.dorsal2) drawDorsal(g, F, sp.dorsal2, fin);
      drawAnal(g, F, sp.anal, fin);
      if (sp.adipose) {
        const x = F.x1 - 4; const s = bodySpan(F, x);
        if (s) { g.set(x, Math.round(s[0]) - 1, fin, 2); g.set(x + 1, Math.round(s[0]) - 1, fin, 2); g.set(x + 1, Math.round(s[0]) - 2, fin, 2); }
      }
      if (sp.finlets) {
        for (let k = 0; k < 4; k++) { const x = F.x1 + 1 + k * 2; g.set(x, Math.round(F.cy) - 3, fin, 2); g.set(x, Math.round(F.cy) + 3, fin, 2); }
      }
      // 身体
      for (let x = F.x0; x <= F.x1; x++) {
        const s = bodySpan(F, x);
        const y1 = Math.round(s[0]), y2 = Math.round(s[1]);
        for (let y = y1; y <= y2; y++) {
          let col = c.mid;
          const r = (y - y1) / Math.max(1, y2 - y1);
          if (r < 0.30) col = c.back;
          else if (r > 0.74) col = c.belly;
          g.set(x, y, sil ? SIL : col, 1);
        }
      }
      if (!sil) paintPattern(g, sp, F, true);
      if (sp.pect !== false) drawPectoral(g, F, sil ? SIL : mix(c.fin, c.mid, 0.25), sp.pectBig);
      if (sp.pelvic !== false && !sil) drawPelvic(g, F, fin2);
      // 鳃盖线
      if (!sil) {
        const gx = F.x0 + Math.round((F.x1 - F.x0) * (form === "bighead" ? 0.34 : 0.22));
        const s = bodySpan(F, gx);
        if (s) for (let y = Math.round(s[0]) + 1; y <= Math.round(s[1]) - 1; y++) if (y % 2 === 0 || true) g.set(gx, y, mix(c.mid, OUT, 0.35), 1);
      }
      // 侧线
      if (!sil && sp.lateral) {
        for (let x = F.x0 + 6; x <= F.x1 - 1; x++) {
          const s = bodySpan(F, x); if (!s) continue;
          g.set(x, Math.round(s[0] + (s[1] - s[0]) * 0.42), mix(c.mid, OUT, 0.3), 1);
        }
      }
      // 腹棱
      if (sp.keel) {
        for (let x = F.x0 + 8; x <= F.x1 - 3; x++) { const s = bodySpan(F, x); if (s) g.set(x, Math.round(s[1]), sil ? SIL : mix(c.belly, OUT, 0.45), 1); }
      }
      if (!sil) {
        // 眼
        let ex = F.x0 + (sp.eyeDx == null ? 3 : sp.eyeDx);
        let ey = Math.round(F.cy) - 3 + (sp.eyeDy || 0);
        if (sp.eyeLow) ey = Math.round(F.cy) + 1;
        eye(g, ex, ey, c);
        // 嘴
        const my = Math.round(F.cy) + (sp.mouth === "up" ? -2 : sp.mouth === "down" ? 2 : 0);
        if (sp.mouth === "big" || sp.mouth === "wide") {
          for (let i = 0; i < 4; i++) g.set(F.x0 + i, my + 1 + (sp.mouth === "wide" ? 0 : Math.floor(i / 2)), OUT, 1);
          if (sp.mouth === "wide") for (let i = 0; i < 3; i++) g.set(F.x0 + i, my + 2, OUT, 1);
        } else if (sp.mouth === "up") {
          g.set(F.x0, my, OUT, 1); g.set(F.x0 + 1, my - 1, OUT, 1); g.set(F.x0, my - 1, OUT, 1);
        } else {
          g.set(F.x0, my + 1, OUT, 1); g.set(F.x0 + 1, my + 1, OUT, 1);
        }
        if (sp.lips) { g.set(F.x0, my + 2, sp.lips, 1); g.set(F.x0 + 1, my + 2, sp.lips, 1); }
        if (sp.jawUp) { // 下颌上翘
          g.set(F.x0 - 1, Math.round(F.cy) - 1, sil ? SIL : c.mid, 1);
          g.set(F.x0, Math.round(F.cy) - 2, OUT, 1);
        }
      }
      // 须
      (sp.barbels || []).forEach((b) => {
        const col = sil ? SIL : "#3a2a18";
        const sx = F.x0 + b[0], sy = Math.round(F.cy) + b[1];
        const len = b[2], dir = b[3]; // dir: -1 up, 1 down, 0 forward
        for (let i = 0; i < len; i++) {
          const xx = sx - i;
          const yy = sy + (dir === 0 ? Math.round(i * 0.15) : dir * Math.round(i * 0.6));
          g.set(xx, yy, col, 5);
        }
      });
      if (sp.spine) { // 背鳍硬刺
        const x = sp.dorsal ? sp.dorsal.x0 : F.x0 + 8;
        const s = bodySpan(F, x);
        if (s) for (let k = 0; k < (sp.dorsal ? sp.dorsal.h + 2 : 6); k++) g.set(x, Math.round(s[0]) - k, sil ? SIL : OUT, 2);
      }
    }

    // 描边：所有非空像素周围的空像素
    const outline = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (g.p[y * W + x]) continue;
      const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g.get(x + dx, y + dy));
      if (n) outline.push([x, y]);
    }
    outline.forEach(([x, y]) => { g.p[y * W + x] = sil ? "#2a241e" : OUT; });
    if (sil) {
      // 剪影内部统一，但保留描边
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (g.p[i] && g.p[i] !== "#2a241e") g.p[i] = SIL;
      }
    }
    // 须画在描边之后，保证伸到轮廓外面仍看得见
    if (sp.barbels && FORMS[sp.form]) {
      const F = Object.assign({}, FORMS[sp.form], sp.tune || {});
      sp.barbels.forEach((b) => {
        const col = sil ? "#2a241e" : "#3a2416";
        const sx = F.x0 + b[0], sy = Math.round(F.cy) + b[1];
        const len = b[2] + 2, dir = b[3];
        for (let i = 1; i < len; i++) {
          const xx = sx - i;
          const yy = sy + (dir === 0 ? 0 : dir * Math.round(i * 0.55));
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          g.p[yy * W + xx] = col;
        }
      });
    }
    if (!sil) {
      const put = (x, y, col) => { x = Math.round(x); y = Math.round(y); if (x>=0&&y>=0&&x<W&&y<H && g.p[y*W+x] && g.p[y*W+x] !== OUT) g.p[y*W+x] = col; };
      if (sp.tailSpot) {
        const tx = (FORMS[sp.form] ? FORMS[sp.form].x1 : 34) - 1;
        put(tx, 12, sp.colors.mark || "#1a1410"); put(tx + 1, 12, sp.colors.mark || "#1a1410");
        put(tx, 13, sp.colors.mark || "#1a1410"); put(tx + 1, 13, sp.colors.mark || "#1a1410");
        if (sp.id === "yueli") { put(tx - 1, 12, "#f4efe0"); put(tx + 2, 13, "#f4efe0"); put(tx, 11, "#f4efe0"); }
      }
      if (sp.shoulderSpot) { put(12, 12, sp.colors.mark || "#1a1410"); put(13, 12, sp.colors.mark || "#1a1410"); put(12, 13, sp.colors.mark || "#1a1410"); }
      if (sp.earSpot) { put(14, 12, "#1a1410"); put(15, 12, "#1a1410"); put(14, 13, "#1a1410"); put(15, 13, "#1a1410"); }
      if (sp.eyeMark) { put(8, 10, "#d03028"); put(9, 10, "#d03028"); }
      if (sp.eyeRed) { put(8, 12, "#c04038"); }
      if (sp.longSpine) {
        for (let k = 0; k < 6; k++) { const x = 16 + k, y = 4 - Math.floor(k / 3); if (y >= 0) g.p[y * W + x] = sp.colors.fin; }
      }
    }
    if (sp.form === "ribbon" || sp.form === "eel" || sp.form === "conger") {
      if (!sil) eye(g, sp.form === "ribbon" ? 6 : 7, 12, sp.colors);
      if (sp.form === "ribbon") {
        // 尖嘴
        g.p[13 * W + 3] = sil ? SIL : sp.colors.mid;
        g.p[14 * W + 2] = sil ? "#2a241e" : OUT;
      }
    }
    return g;
  }

  const cache = {};
  function gridSVG(g, label, cls) {
    let rects = "";
    for (let y = 0; y < H; y++) {
      let x = 0;
      while (x < W) {
        const col = g.p[y * W + x];
        if (!col) { x++; continue; }
        let x2 = x + 1;
        while (x2 < W && g.p[y * W + x2] === col) x2++;
        rects += '<rect x="' + x + '" y="' + y + '" width="' + (x2 - x) + '" height="1" fill="' + col + '"/>';
        x = x2;
      }
    }
    return '<svg class="fish-svg ' + cls + '" viewBox="0 0 ' + W + " " + H + '" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + label + '">' + rects + "</svg>";
  }

  const FLAT_IDS = Object.fromEntries(["bimu","yaping","gaoyandie","duobaoyu","banhuasheta","ankang","taipingyangdabimu","ouzhoubimu","daxiyangbimu","ouzhoudie","kongyao","chihong","baowenyao","sanyousuozi","huaxie","sandianxie","qingxie","dazhaxie","mianbaoxie","diwangxie","xuexie","zhenbaoxie","shitouxie","xuxie","jijuxie","zhaochao","zhenshao","duanshao","changshao","lanhuanzhangyu","baoyu","shenghao","xiayishanbei","zhikongshanbei","haiwanshanbei","huage","wenge","qingge","baige","maohan","xuehan","ziyibei","feicuiyibei","riyuebei","niaoge","tianedan","haiguazi","mafenhaidan","zihaidan","guangjihaidan","haixing","lanhaiyan","haibinggan","huaxixie","hebang","beijiaobang","hexian","gaojiaoxie","xuerenxie","zhonghuabie","caogui","baxigui","lvhaigui","daimao","lengpigui","honghaigui","niuwa","qingwa","chanchu","dawangjuzuchong"].map((id) => [id, 1]));
  let offCanvas = null;
  function stackImg(sp, lit) {
    const Stack = window.YuceStack;
    const byId = window.YUCE_STACK_BY_ID;
    const st = Stack && byId && byId[sp.id];
    if (!st || typeof document === "undefined") return null;
    if (!offCanvas) offCanvas = document.createElement("canvas");
    const isFlat = !!FLAT_IDS[sp.id];
    const im = Stack.renderImage(st, { yaw: isFlat ? 26 : 22, pitch: isFlat ? 44 : 26, silhouette: !lit });
    const sc = 3;
    offCanvas.width = im.w * sc;
    offCanvas.height = im.h * sc;
    const ctx = offCanvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, offCanvas.width, offCanvas.height);
    const tmp = document.createElement("canvas");
    tmp.width = im.w; tmp.height = im.h;
    const tctx = tmp.getContext("2d");
    const idata = tctx.createImageData(im.w, im.h);
    idata.data.set(im.rgba);
    tctx.putImageData(idata, 0, 0);
    ctx.drawImage(tmp, 0, 0, offCanvas.width, offCanvas.height);
    const url = offCanvas.toDataURL("image/png");
    const label = lit ? sp.name : "未点亮的鱼";
    const cls = lit ? "lit" : "sil";
    return '<img class="fish-svg stack-art ' + cls + '" src="' + url + '" alt="' + label + '" draggable="false">';
  }

  function svg(id, lit) {
    const sp = BY[id] || SPECIES[0];
    const key = sp.id + (lit ? 1 : 0);
    if (!cache[key]) {
      cache[key] = stackImg(sp, lit) || gridSVG(render(sp, lit), lit ? sp.name : "未点亮的鱼", lit ? "lit" : "sil");
    }
    return cache[key];
  }

  // 示例图：像素场景 + 放大的像素鱼
  function sampleSVG(id, bg) {
    const sp = BY[id];
    const g = render(sp, true);
    const S = 6, OX = 24, OY = 30;
    let out = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 336 228" width="336" height="228" shape-rendering="crispEdges">';
    // 背景格子
    for (let y = 0; y < 228; y += 12) for (let x = 0; x < 336; x += 12) {
      const k = ((x / 12) + (y / 12)) % 2;
      out += '<rect x="' + x + '" y="' + y + '" width="12" height="12" fill="' + (k ? bg[0] : bg[1]) + '"/>';
    }
    // 水草 / 沙
    for (let i = 0; i < 5; i++) {
      const x = 18 + i * 70;
      for (let k = 0; k < 6; k++) out += '<rect x="' + (x + (k % 2) * 6) + '" y="' + (228 - 12 - k * 12) + '" width="6" height="12" fill="' + bg[2] + '"/>';
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const col = g.p[y * W + x];
      if (col) out += '<rect x="' + (OX + x * S) + '" y="' + (OY + y * S) + '" width="' + S + '" height="' + S + '" fill="' + col + '"/>';
    }
    return out + "</svg>";
  }

  // ---------- 鱼种 ----------
  // len: 常见体长 cm；jin: 常见体重 斤；water: 淡水 / 河口 / 近海
  const SPECIES = [];
  function add(o) { SPECIES.push(o); }

  // 配色
  const P = {
    olive:  { back: "#5d6844", mid: "#a3a67a", belly: "#ece8cf", fin: "#7d8060" },
    gold:   { back: "#8a6428", mid: "#d0a24a", belly: "#f4e3b0", fin: "#c8763a", tailLower: "#d4502e" },
    grass:  { back: "#6b7338", mid: "#b7b26a", belly: "#efe9c2", fin: "#8f8a52" },
    black:  { back: "#232c30", mid: "#4d5a5e", belly: "#b9c2c0", fin: "#2c363a" },
    silver: { back: "#7f8d92", mid: "#c9d3d4", belly: "#f8f9f6", fin: "#a3afb1" },
    bighead:{ back: "#4a4f4a", mid: "#9a9c8c", belly: "#e6e2cf", fin: "#666a60", mark: "#4a4640" },
    snake:  { back: "#34301f", mid: "#7a6a3e", belly: "#d9cc9c", fin: "#4a4330", mark: "#26221a" },
    cat:    { back: "#45402f", mid: "#7a7259", belly: "#d2cab0", fin: "#5a5442" },
    yellow: { back: "#9a7818", mid: "#e0b83a", belly: "#f7e9a4", fin: "#c49a28", mark: "#6e5410" },
    mandar: { back: "#6d6734", mid: "#bcae62", belly: "#f0e6b4", fin: "#8a8248", mark: "#4a3f1e" },
    white:  { back: "#8a989c", mid: "#d4dcdd", belly: "#fcfcfa", fin: "#b4bebf" },
    makou:  { back: "#4f6a4a", mid: "#a6bb90", belly: "#eef1d8", fin: "#d4553a", mark: "#3d5a48" },
    loach:  { back: "#5a4828", mid: "#937a45", belly: "#dccb98", fin: "#6e5a34", mark: "#3e3018" },
    eel:    { back: "#6a5022", mid: "#a8843c", belly: "#dcc07a", fin: "#7a5e2c" },
    trout:  { back: "#465c40", mid: "#9fb08a", belly: "#eef0e0", fin: "#7a8a66", mark: "#e27a8a" },
    seabass:{ back: "#556064", mid: "#b2bcbc", belly: "#f4f5f1", fin: "#788484", mark: "#2e3436" },
    ribbon: { back: "#9fb0b6", mid: "#d9e2e4", belly: "#fbfcfc", fin: "#b7c4c8" },
    yellowsea: { back: "#b3861c", mid: "#e6ba3c", belly: "#f9e8a0", fin: "#d8a830" },
    pomfret:{ back: "#8696a0", mid: "#ccd6da", belly: "#f9faf8", fin: "#a4b2b8" },
    spanish:{ back: "#345064", mid: "#9db2bc", belly: "#f2f5f4", fin: "#587080", mark: "#2c4250" },
    grouper:{ back: "#7a4626", mid: "#c07c46", belly: "#f0c898", fin: "#8e5430", mark: "#f3e2b0" },
    red:    { back: "#b23a34", mid: "#e46a5a", belly: "#f8d2c4", fin: "#cc4c44", mark: "#6fb0e0" },
    mullet: { back: "#56625c", mid: "#aab4aa", belly: "#f0f2ea", fin: "#7a867c", mark: "#5c665e" },
    flat:   { back: "#6a5636", mid: "#9c8254", belly: "#ccb486", fin: "#806a42", mark: "#5a4528" },
    turbot: { back: "#4a4638", mid: "#7e765e", belly: "#b6ac90", fin: "#5c5646", mark: "#3a3428", mark2: "#e6dcc0" },
    conger: { back: "#565e5c", mid: "#8c9692", belly: "#d8dbd4", fin: "#6a7470" },
  };

  // 下面按图鉴顺序加入。旧的 30 种保留原 id。

  const D = (type, x0, x1, h) => ({ type, x0, x1, h });
  const A = (x0, x1, h, long) => ({ x0, x1, h, long });

  // ===== 淡水 =====
  add({ id: "jiyu", name: "鲫鱼", water: "淡水", len: [15, 28], jin: [0.2, 0.9], hint: "体侧扁而高，背隆起，无须，尾鳍浅叉",
    form: "crucian", tail: "fork", dorsal: D("soft", 17, 27, 4), anal: A(26, 30, 3), colors: P.olive, pattern: "scales" });
  add({ id: "liyu", name: "鲤鱼", water: "淡水", len: [30, 65], jin: [1.5, 8], hint: "嘴边有两对须，鳞片大，尾鳍下叶常带红色",
    form: "carp", tail: "fork", tailLower: true, dorsal: D("long", 15, 28, 4), anal: A(27, 31, 3), colors: P.gold, pattern: "bigscales",
    barbels: [[0, 1, 4, 1], [1, -1, 3, 0]] });
  add({ id: "caoyu", name: "草鱼", water: "淡水", len: [40, 85], jin: [3, 15], hint: "身体圆长呈筒形，头较平扁，茶黄色，无须",
    form: "tube", tail: "fork", dorsal: D("short", 18, 23, 4), anal: A(27, 31, 3), colors: P.grass, pattern: "bigscales", lateral: true });
  add({ id: "qingyu", name: "青鱼", water: "淡水", len: [45, 100], jin: [4, 25], hint: "体长筒形，青黑色，鳍灰黑",
    form: "tubeDark", tail: "fork", dorsal: D("short", 18, 23, 4), anal: A(27, 31, 3), colors: P.black, pattern: "scales", lateral: true });
  add({ id: "lianyu", name: "鲢鱼", water: "淡水", len: [35, 75], jin: [2, 12], hint: "银白色，眼位低，腹部有腹棱",
    form: "silver", tail: "deepfork", dorsal: D("short", 19, 24, 4), anal: A(26, 31, 3), colors: P.silver, pattern: "none", eyeLow: true, keel: true, mouth: "up" });
  add({ id: "yongyu", name: "鳙鱼", water: "淡水", len: [35, 80], jin: [2, 15], hint: "头特别大，俗称胖头鱼，体有暗斑，眼位低",
    form: "bighead", tail: "deepfork", dorsal: D("short", 20, 25, 4), anal: A(26, 31, 3), colors: P.bighead, pattern: "blotch", eyeLow: true, mouth: "up" });
  add({ id: "tuantoufang", name: "团头鲂", water: "淡水", len: [20, 40], jin: [0.5, 3], hint: "又称武昌鱼，体高呈菱形，头小，尾柄短",
    form: "diamond", tail: "deepfork", dorsal: D("soft", 18, 23, 6), anal: A(23, 31, 3, true), colors: { back: "#5f6e62", mid: "#b4c0ae", belly: "#f2f3e8", fin: "#7e8c7c" }, pattern: "scales" });
  add({ id: "sanjiaofang", name: "三角鲂", water: "淡水", len: [20, 45], jin: [0.5, 3.5], hint: "体高，背隆起更陡，像三角形，银灰色",
    form: "diamond", tune: { hb: 10.6, pk: 0.34, a: 1.25 }, tail: "deepfork", dorsal: D("soft", 18, 22, 7), anal: A(23, 31, 3, true), colors: { back: "#6a7278", mid: "#c2c8c6", belly: "#f6f6f2", fin: "#8a9294" }, pattern: "none" });
  add({ id: "bianyu", name: "鳊鱼", water: "淡水", len: [20, 40], jin: [0.5, 2.5], hint: "体高侧扁，头小，银白带淡青",
    form: "breamHi", tail: "fork", dorsal: D("soft", 18, 23, 5), anal: A(24, 31, 3, true), colors: { back: "#6e7a78", mid: "#c2cac6", belly: "#f4f5ee", fin: "#8d9894" }, pattern: "scales", keel: true });
  add({ id: "chiyanzun", name: "赤眼鳟", water: "淡水", len: [20, 40], jin: [0.4, 2.5], hint: "眼上缘有红斑，体长，鳍带红色",
    form: "tube", tail: "fork", dorsal: D("short", 18, 23, 4), anal: A(27, 31, 3), colors: { back: "#6a6840", mid: "#c2b878", belly: "#f2ecc8", fin: "#c4623a", mark: "#c8322a" }, pattern: "scales", eyeMark: true });
  add({ id: "ganyu", name: "鳡鱼", water: "淡水", len: [50, 110], jin: [4, 25], hint: "大型凶猛鱼，体长，吻尖，青黄色",
    form: "pike", tune: { hb: 4.6, hv: 4.4, duck: false }, tail: "deepfork", dorsal: D("short", 20, 25, 4), anal: A(28, 33, 3), colors: { back: "#5c6840", mid: "#b0b070", belly: "#f0ecc4", fin: "#8a8a50" }, pattern: "none", mouth: "big" });
  add({ id: "ganyu2", name: "鳤鱼", water: "淡水", len: [25, 50], jin: [0.4, 2], hint: "体细长如棍，吻尖，银白色",
    form: "slim", tail: "fork", dorsal: D("small", 20, 24, 3), anal: A(28, 32, 2), colors: P.white, pattern: "band", mouth: "small" });

  add({ id: "heiyu", name: "黑鱼", water: "淡水", len: [30, 65], jin: [1, 6], hint: "头扁似蛇，背鳍很长，体有黑斑块",
    form: "snake", tail: "round", dorsal: D("long", 12, 34, 3), anal: A(22, 34, 3, true), colors: P.snake, pattern: "snakeblotch", mouth: "big" });
  add({ id: "yueli", name: "月鳢", water: "淡水", len: [15, 30], jin: [0.2, 1], hint: "像小黑鱼，尾鳍基部有一块带白边的圆斑",
    form: "snake", tune: { hb: 4.4, hv: 4.2 }, tail: "round", dorsal: D("long", 13, 33, 3), anal: A(23, 33, 2, true), colors: { back: "#3a3424", mid: "#8a7648", belly: "#e0d2a4", fin: "#524a34", mark: "#2a2418" }, pattern: "dots", tailSpot: true, mouth: "big" });
  add({ id: "banli", name: "斑鳢", water: "淡水", len: [25, 50], jin: [0.6, 3], hint: "身体比黑鱼短，体侧有两列明显的黑斑",
    form: "snake", tune: { x1: 33, hb: 5.4, hv: 5.0 }, tail: "round", dorsal: D("long", 13, 32, 3), anal: A(22, 32, 3, true), colors: { back: "#3e3826", mid: "#8c7a48", belly: "#e2d4a2", fin: "#565038", mark: "#1e1a12" }, pattern: "blotch", mouth: "big" });

  add({ id: "nianyu", name: "鲶鱼", water: "淡水", len: [25, 60], jin: [0.8, 6], hint: "头宽扁，口大，有长须，无鳞，尾圆",
    form: "catfish", tail: "round", dorsal: D("small", 16, 18, 2), anal: A(22, 34, 3, true), colors: P.cat, pattern: "none", mouth: "wide",
    barbels: [[0, -1, 8, -1], [0, 2, 6, 1]] });
  add({ id: "nanfangdakou", name: "南方大口鲶", water: "淡水", len: [40, 100], jin: [3, 20], hint: "口特别大，头扁，须较短，体灰黄有斑",
    form: "catfish", tune: { hb: 6.4, hv: 5.6, x0: 2 }, tail: "round", dorsal: D("small", 17, 19, 2), anal: A(21, 34, 3, true), colors: { back: "#5a5030", mid: "#9a8a58", belly: "#e2d6a8", fin: "#6e6240", mark: "#4a3e22" }, pattern: "blotch", mouth: "wide",
    barbels: [[0, -1, 5, -1], [0, 2, 4, 1]] });
  add({ id: "huzinian", name: "胡子鲶", water: "淡水", len: [15, 35], jin: [0.2, 1.5], hint: "有四对须，背鳍很长，体灰褐",
    form: "catfish", tune: { hb: 4.8, hv: 4.4 }, tail: "round", dorsal: D("long", 14, 34, 3), anal: A(22, 34, 2, true), colors: { back: "#4a4030", mid: "#7c6c50", belly: "#cfc0a0", fin: "#5a4e3a" }, pattern: "none", mouth: "wide",
    barbels: [[0, -2, 7, -1], [0, 0, 8, 0], [1, 2, 6, 1], [1, 3, 4, 1]] });
  add({ id: "bandianchawei", name: "斑点叉尾鮰", water: "淡水", len: [25, 55], jin: [0.6, 4], hint: "又称钳鱼，尾鳍深叉，体有小黑点，须长",
    form: "bagrid", tail: "deepfork", dorsal: D("spiny", 15, 19, 5), anal: A(26, 32, 3), adipose: true, colors: { back: "#5a6870", mid: "#a8b4b6", belly: "#eef0ec", fin: "#6e7c82", mark: "#2a3236" }, pattern: "dots", mouth: "wide",
    barbels: [[0, -1, 6, -1], [0, 2, 5, 1], [1, 3, 4, 1]] });
  add({ id: "huangsang", name: "黄颡鱼", water: "淡水", len: [12, 25], jin: [0.1, 0.5], hint: "黄色带暗斑，有须，背鳍和胸鳍有硬刺",
    form: "bagrid", tail: "fork", dorsal: D("spiny", 15, 19, 5), anal: A(26, 32, 3), adipose: true, spine: true, colors: P.yellow, pattern: "blotch", mouth: "wide",
    barbels: [[0, -1, 5, -1], [0, 2, 5, 1], [1, 3, 3, 1]] });
  add({ id: "changwenwei", name: "长吻鮠", water: "淡水", len: [25, 50], jin: [0.5, 3], hint: "又称江团，吻长向前突出，体粉红灰色，无斑",
    form: "bagrid", tune: { x0: 2 }, tail: "deepfork", dorsal: D("spiny", 16, 20, 5), anal: A(26, 32, 3), adipose: true, colors: { back: "#8a7a78", mid: "#d2b8b0", belly: "#f6e8e0", fin: "#b09088" }, pattern: "none", snout: true,
    barbels: [[1, 1, 3, 1], [1, 2, 3, 1]] });

  add({ id: "guiyu", name: "鳜鱼", water: "淡水", len: [20, 45], jin: [0.5, 3], hint: "口大，背鳍前部为硬棘，体有不规则斑块",
    form: "perch", tail: "round", dorsal: D("spiny", 14, 22, 6), dorsal2: D("soft", 23, 30, 4), anal: A(26, 31, 3), colors: P.mandar, pattern: "blotch", mouth: "big" });
  add({ id: "jiazhoulou", name: "加州鲈", water: "淡水", len: [20, 45], jin: [0.5, 3], hint: "口大，体侧有一条宽的黑色纵带",
    form: "bass", tail: "square", dorsal: D("spiny", 14, 21, 5), dorsal2: D("soft", 22, 30, 4), anal: A(25, 30, 3), colors: { back: "#3f5436", mid: "#8aa066", belly: "#e6ecc8", fin: "#5e7048", mark: "#24301c" }, pattern: "band", bandWide: true, mouth: "big" });
  add({ id: "taiyangyu", name: "太阳鱼", water: "淡水", len: [10, 22], jin: [0.1, 0.6], hint: "体高近圆，鳃盖后有一块黑斑，体色蓝绿带橙",
    form: "sunfish", tail: "square", dorsal: D("spiny", 15, 21, 5), dorsal2: D("soft", 21, 28, 4), anal: A(23, 29, 3), colors: { back: "#3a6a62", mid: "#7fb0a0", belly: "#f0d8a0", fin: "#4e8074", mark: "#1c2824" }, pattern: "spots", earSpot: true });

  add({ id: "qiaozui", name: "翘嘴", water: "淡水", len: [30, 70], jin: [1, 8], hint: "体细长侧扁，下颌上翘，银白色",
    form: "culter", tail: "deepfork", dorsal: D("short", 20, 24, 4), anal: A(26, 33, 3, true), colors: P.silver, pattern: "none", jawUp: true, mouth: "up" });
  add({ id: "hongqiyuanbo", name: "红鳍原鲌", water: "淡水", len: [12, 25], jin: [0.1, 0.6], hint: "体侧扁，臀鳍和尾鳍下叶红色",
    form: "culter", tune: { hb: 5.2, hv: 6.0 }, tail: "fork", tailLower: true, dorsal: D("short", 19, 23, 4), anal: A(24, 33, 4, true), colors: { back: "#7a8680", mid: "#c8d0c8", belly: "#f6f6f0", fin: "#d06048", tailLower: "#d04838" }, pattern: "none" });
  add({ id: "qingshaohongbo", name: "青梢红鲌", water: "淡水", len: [15, 30], jin: [0.15, 0.8], hint: "体长侧扁，尾鳍青灰色，体银白",
    form: "slimUp", tail: "fork", dorsal: D("short", 20, 24, 3), anal: A(26, 33, 3, true), colors: { back: "#6e8080", mid: "#c0cecc", belly: "#f4f7f4", fin: "#6a8484" }, pattern: "none", mouth: "up" });
  add({ id: "mengguhongbo", name: "蒙古红鲌", water: "淡水", len: [20, 45], jin: [0.3, 2], hint: "头较尖，体长，背部灰绿，鳍浅色",
    form: "culter", tune: { hb: 4.2, hv: 4.8 }, tail: "deepfork", dorsal: D("short", 20, 24, 4), anal: A(26, 33, 3, true), colors: { back: "#5e7060", mid: "#b4c4b0", belly: "#f0f3e8", fin: "#8a9a88" }, pattern: "none", mouth: "up" });
  add({ id: "cantiao", name: "白条", water: "淡水", len: [8, 18], jin: [0.02, 0.15], hint: "细长小鱼，银白，常在水面抢食",
    form: "slim", tune: { hb: 3.2, hv: 3.2 }, tail: "fork", dorsal: D("small", 21, 24, 3), anal: A(26, 33, 2, true), colors: P.white, pattern: "none", mouth: "up" });
  add({ id: "siban", name: "似鳊", water: "淡水", len: [12, 24], jin: [0.08, 0.4], hint: "体长侧扁，银白，腹棱完全",
    form: "slim", tune: { hb: 4.6, hv: 5.0 }, tail: "fork", dorsal: D("small", 19, 23, 3), anal: A(25, 33, 3, true), colors: { back: "#84908a", mid: "#d0d6d0", belly: "#fafaf6", fin: "#a8b0aa" }, pattern: "none", keel: true });
  add({ id: "makou", name: "马口鱼", water: "淡水", len: [10, 20], jin: [0.05, 0.3], hint: "溪流小鱼，口大，体侧有竖纹，鳍带红色",
    form: "minnow", tail: "fork", dorsal: D("short", 19, 23, 3), anal: A(24, 30, 3), colors: P.makou, pattern: "bars", barGap: 3, mouth: "big" });

  add({ id: "maisui", name: "麦穗鱼", water: "淡水", len: [5, 12], jin: [0.01, 0.06], hint: "小型鱼，体侧有一纵列黑斑，鳞片边缘黑",
    form: "minnow", tune: { hb: 4.0, hv: 3.6 }, tail: "round", dorsal: D("short", 19, 23, 3), anal: A(25, 29, 2), colors: { back: "#6a6040", mid: "#b0a478", belly: "#ece4c4", fin: "#8a7e58", mark: "#3a3220" }, pattern: "band" });
  add({ id: "banghua", name: "棒花鱼", water: "淡水", len: [6, 13], jin: [0.01, 0.08], hint: "小型鱼，体粗短，体侧有黑斑，尾圆",
    form: "goby", tune: { hb: 4.4, hv: 3.8 }, tail: "round", dorsal: D("short", 17, 21, 4), anal: A(25, 29, 2), colors: { back: "#6e5e38", mid: "#b29a62", belly: "#eadcb0", fin: "#8a7648", mark: "#3c3018" }, pattern: "blotch" });
  add({ id: "sheju", name: "蛇鮈", water: "淡水", len: [10, 20], jin: [0.03, 0.2], hint: "体细长，吻突出，体侧有一列圆黑斑",
    form: "loach", tune: { hb: 3.2, hv: 2.8, x0: 3 }, tail: "fork", dorsal: D("short", 18, 22, 3), anal: A(27, 31, 2), colors: { back: "#7a7050", mid: "#c8bc90", belly: "#f2ecd0", fin: "#a09470", mark: "#3a3220" }, pattern: "band" });
  add({ id: "huagu", name: "花䱻", water: "淡水", len: [12, 25], jin: [0.05, 0.4], hint: "体侧有许多黑褐色斑块，口下位，有须",
    form: "minnow", tune: { hb: 4.2, hv: 3.8 }, tail: "fork", dorsal: D("short", 18, 23, 4), anal: A(26, 30, 2), colors: { back: "#6a5c38", mid: "#b8a46a", belly: "#eee2b8", fin: "#8c7a4c", mark: "#3a2e18" }, pattern: "blotch",
    barbels: [[0, 2, 3, 1]] });
  add({ id: "chungu", name: "唇䱻", water: "淡水", len: [15, 30], jin: [0.1, 0.6], hint: "唇厚，下唇分三叶，体侧有纵纹",
    form: "tube", tune: { hb: 4.6, hv: 4.2 }, tail: "fork", dorsal: D("short", 18, 23, 4), anal: A(27, 31, 2), colors: { back: "#6e6844", mid: "#bcb07a", belly: "#f0e8c4", fin: "#908660", mark: "#5a5030" }, pattern: "stripes", stripeN: 2,
    barbels: [[0, 2, 3, 1]] });
  add({ id: "pangpi", name: "鳑鲏", water: "淡水", len: [4, 9], jin: [0.01, 0.04], hint: "小型鱼，体高，体侧后部有一条蓝绿色纵纹",
    form: "bitter", tail: "fork", dorsal: D("soft", 18, 25, 4), anal: A(23, 29, 3), colors: { back: "#6a7a58", mid: "#c4c8a0", belly: "#f4e8d0", fin: "#d08090", mark: "#2e7a78" }, pattern: "band" });
  add({ id: "douyu", name: "斗鱼", water: "淡水", len: [5, 10], jin: [0.01, 0.05], hint: "小型鱼，鳍很长，体有红蓝相间的横纹",
    form: "bitter", tune: { hb: 5.6, hv: 5.2 }, tail: "fan", dorsal: D("sail", 18, 30, 6), anal: A(20, 31, 5, true), colors: { back: "#2e4a6a", mid: "#4a7aa0", belly: "#c85050", fin: "#c84040", mark: "#d04040" }, pattern: "bars", barGap: 3 });

  add({ id: "shatangli", name: "沙塘鳢", water: "淡水", len: [8, 18], jin: [0.05, 0.3], hint: "头大而扁，口大，体有暗色斑块，无侧线",
    form: "goby", tail: "round", dorsal: D("spiny", 15, 19, 4), dorsal2: D("soft", 21, 29, 4), anal: A(24, 30, 3), colors: { back: "#4a3e28", mid: "#8a7448", belly: "#d8c898", fin: "#5e5034", mark: "#2c2414" }, pattern: "blotch", mouth: "big" });
  add({ id: "tangli", name: "塘鳢", water: "淡水", len: [10, 22], jin: [0.08, 0.4], hint: "体粗，头宽，常有云状斑，第一背鳍短",
    form: "goby", tune: { hb: 5.6, hv: 4.8 }, tail: "round", dorsal: D("short", 16, 19, 3), dorsal2: D("soft", 21, 29, 3), anal: A(24, 30, 3), colors: { back: "#3e4638", mid: "#7a8468", belly: "#d4d6b8", fin: "#565e4c", mark: "#2a3024" }, pattern: "snakeblotch", mouth: "big" });

  add({ id: "luofei", name: "罗非鱼", water: "淡水", len: [18, 35], jin: [0.4, 2], hint: "体高侧扁，身上有数条暗色横带",
    form: "tilapia", tail: "round", dorsal: D("spiny", 14, 24, 5), dorsal2: D("soft", 24, 30, 5), anal: A(25, 30, 3), colors: { back: "#4a524c", mid: "#8e968a", belly: "#dcdcd0", fin: "#5a625c", mark: "#343a36" }, pattern: "bars", barGap: 4 });
  add({ id: "lingyu", name: "鲮鱼", water: "淡水", len: [18, 35], jin: [0.3, 1.5], hint: "体侧有一列带蓝色的鳞，口下位，南方常见",
    form: "carp", tune: { hb: 6.0, hv: 5.4 }, tail: "fork", dorsal: D("short", 17, 22, 4), anal: A(27, 31, 3), colors: { back: "#5a6a58", mid: "#b0b89a", belly: "#eef0dc", fin: "#7a8870", mark: "#3a6a78" }, pattern: "band",
    barbels: [[0, 2, 2, 1]] });
  add({ id: "lusita", name: "露斯塔野鲮", water: "淡水", len: [25, 50], jin: [0.8, 4], hint: "体侧鳞片有红色半月斑，唇厚",
    form: "carp", tune: { hb: 6.6, hv: 6.0 }, tail: "fork", dorsal: D("soft", 16, 24, 4), anal: A(27, 31, 3), colors: { back: "#6a5a40", mid: "#c0a878", belly: "#f2e6c4", fin: "#a08058", mark: "#c05040" }, pattern: "spots", lips: "#b06048" });
  add({ id: "yinxu", name: "银鲴", water: "淡水", len: [12, 24], jin: [0.08, 0.4], hint: "体侧扁，银白色，腹部有腹棱，下颌角质",
    form: "silver", tune: { hb: 6.0, hv: 6.2 }, tail: "deepfork", dorsal: D("short", 18, 22, 4), anal: A(25, 31, 3), colors: P.white, pattern: "none", keel: true });
  add({ id: "xilinxiehe", name: "细鳞斜颌鲴", water: "淡水", len: [15, 30], jin: [0.1, 0.6], hint: "体侧扁，背部灰黑，臀鳍淡黄色，鳞细",
    form: "silver", tune: { hb: 5.6, hv: 5.8 }, tail: "fork", dorsal: D("short", 18, 22, 4), anal: A(25, 32, 3, true), colors: { back: "#4e5650", mid: "#b4bab0", belly: "#f2f2ea", fin: "#d8c878" }, pattern: "none", keel: true });
  add({ id: "yuanwenxu", name: "圆吻鲴", water: "淡水", len: [15, 30], jin: [0.1, 0.6], hint: "吻圆钝，体侧扁，体侧有一条暗色纵带",
    form: "silver", tune: { hb: 6.2, hv: 6.0, a: 0.5 }, tail: "fork", dorsal: D("short", 18, 22, 4), anal: A(25, 31, 3), colors: { back: "#5a6458", mid: "#b8c0b0", belly: "#f0f2e6", fin: "#889080", mark: "#4a5244" }, pattern: "band" });

  add({ id: "gouyu", name: "狗鱼", water: "淡水", len: [30, 70], jin: [0.8, 6], hint: "吻扁像鸭嘴，背鳍靠后，体有浅色斑点",
    form: "pike", tail: "fork", dorsal: D("soft", 27, 33, 5), anal: A(28, 33, 4), colors: { back: "#3e5230", mid: "#7e9458", belly: "#e4e8c0", fin: "#5a6e40", mark: "#d8dca0" }, pattern: "spots", mouth: "big" });
  add({ id: "yaluoyu", name: "雅罗鱼", water: "淡水", len: [15, 30], jin: [0.2, 1], hint: "体长侧扁，银灰色，鳞片边缘暗色",
    form: "tube", tune: { hb: 5.6, hv: 5.2 }, tail: "fork", dorsal: D("short", 18, 23, 4), anal: A(26, 31, 3), colors: { back: "#5c6668", mid: "#b8c0be", belly: "#f2f3ee", fin: "#8a9290" }, pattern: "scales" });
  add({ id: "hongzun", name: "虹鳟", water: "淡水", len: [25, 50], jin: [0.6, 3], hint: "体侧有一条粉红纵带，身上布满小黑点，有脂鳍",
    form: "trout", tail: "square", dorsal: D("soft", 17, 23, 4), anal: A(27, 31, 3), adipose: true, colors: P.trout, pattern: "trout", mouth: "big" });
  add({ id: "niqiu", name: "泥鳅", water: "淡水", len: [10, 22], jin: [0.03, 0.2], hint: "细长圆柱形，嘴边有须，身上有小点，尾圆",
    form: "loach", tail: "round", dorsal: D("small", 20, 24, 2), anal: A(29, 33, 2), colors: P.loach, pattern: "dots",
    barbels: [[0, 0, 4, 0], [0, 1, 4, 1], [1, 2, 3, 1]] });
  add({ id: "huangshan", name: "黄鳝", water: "淡水", len: [25, 55], jin: [0.1, 0.6], hint: "像蛇一样细长，无胸鳍，黄褐色",
    form: "eel", colors: P.eel });

  // ===== 河口 =====
  add({ id: "luyu", name: "鲈鱼", water: "河口", len: [25, 60], jin: [0.8, 5], hint: "背鳍分成前后两部分，体侧有小黑点",
    form: "bass", tail: "square", dorsal: D("spiny", 14, 21, 5), dorsal2: D("soft", 22, 30, 4), anal: A(25, 30, 3), colors: P.seabass, pattern: "dots", mouth: "big" });
  add({ id: "ziyu", name: "鲻鱼", water: "河口", len: [25, 50], jin: [0.6, 3], hint: "头宽扁，背鳍前后分开，体侧有纵纹",
    form: "mullet", tail: "fork", dorsal: D("spiny", 16, 19, 4), dorsal2: D("short", 23, 28, 3), anal: A(25, 30, 3), colors: P.mullet, pattern: "stripes", stripeN: 3 });
  add({ id: "suoyu", name: "梭鱼", water: "河口", len: [25, 55], jin: [0.5, 3], hint: "体细长如梭，头尖，眼带红色，背鳍分开",
    form: "mullet", tune: { hb: 4.0, hv: 3.8, x0: 3 }, tail: "fork", dorsal: D("spiny", 17, 20, 3), dorsal2: D("short", 24, 29, 3), anal: A(26, 31, 3), colors: { back: "#5a6460", mid: "#b4bcb4", belly: "#f2f3ec", fin: "#808a82", mark: "#b05040" }, pattern: "none", eyeRed: true });
  add({ id: "fengji", name: "凤鲚", water: "河口", len: [10, 20], jin: [0.02, 0.12], hint: "又称凤尾鱼，体扁薄，尾尖细，银白带金",
    form: "slim", tune: { hb: 3.6, hv: 4.2, x1: 34 }, tail: "fork", dorsal: D("small", 16, 19, 3), anal: A(20, 34, 2, true), colors: { back: "#c8b878", mid: "#ece4c0", belly: "#fbf8ea", fin: "#d8cc98" }, pattern: "none" });
  add({ id: "daoji", name: "刀鲚", water: "河口", len: [18, 35], jin: [0.1, 0.4], hint: "又称刀鱼，体长扁如刀，臀鳍长，尾尖",
    form: "slim", tune: { hb: 4.0, hv: 4.6, x1: 36 }, tail: "fork", dorsal: D("small", 15, 18, 3), anal: A(18, 36, 2, true), colors: { back: "#a8b0a0", mid: "#e0e4d4", belly: "#fbfbf4", fin: "#c8ccb8" }, pattern: "none" });
  add({ id: "banji", name: "斑鰶", water: "河口", len: [12, 22], jin: [0.05, 0.3], hint: "体侧扁，鳃盖后方有一块黑斑，背鳍最后一鳍条延长",
    form: "herring", tail: "deepfork", dorsal: D("sail", 18, 23, 6), anal: A(26, 32, 2), colors: { back: "#5a6a70", mid: "#c0ccce", belly: "#f6f8f6", fin: "#8a989c", mark: "#243034" }, pattern: "none", shoulderSpot: true });
  add({ id: "longtouyu", name: "龙头鱼", water: "河口", len: [15, 30], jin: [0.05, 0.3], hint: "身体柔软半透明，口大有尖牙，常见于河口",
    form: "eelpout", tail: "point", dorsal: D("short", 18, 22, 4), anal: A(26, 32, 3), adipose: true, colors: { back: "#c8b8a8", mid: "#eadfd0", belly: "#fbf6ee", fin: "#d8c8b4" }, pattern: "none", mouth: "big" });

  // ===== 近海 =====
  add({ id: "daiyu", name: "带鱼", water: "近海", len: [60, 120], jin: [0.5, 2.5], hint: "身体扁长如带子，银白色，尾细尖",
    form: "ribbon", colors: P.ribbon });
  add({ id: "dahuangyu", name: "大黄鱼", water: "近海", len: [25, 50], jin: [0.6, 3], hint: "金黄色，尾柄细长，唇偏红",
    form: "croaker", tune: { x1: 35 }, tail: "round", dorsal: D("long", 13, 31, 4), anal: A(27, 31, 3), colors: P.yellowsea, pattern: "scales", mouth: "big", lips: "#c9603c" });
  add({ id: "xiaohuangyu", name: "小黄鱼", water: "近海", len: [14, 26], jin: [0.15, 0.6], hint: "形似大黄鱼但小，尾柄较短，黄色较浅",
    form: "croaker", tune: { hb: 6.6, hv: 6.0, x1: 33 }, tail: "round", dorsal: D("long", 13, 30, 4), anal: A(26, 30, 3), colors: { back: "#c0a040", mid: "#ecd27a", belly: "#fbf2cc", fin: "#dcc070" }, pattern: "scales", mouth: "big" });
  add({ id: "meitongyu", name: "梅童鱼", water: "近海", len: [8, 16], jin: [0.03, 0.15], hint: "小型黄鱼，头大，体金黄，尾尖圆",
    form: "croaker", tune: { hb: 6.0, hv: 5.4, x0: 5, pk: 0.3 }, tail: "point", dorsal: D("long", 13, 30, 4), anal: A(25, 30, 3), colors: { back: "#c89a30", mid: "#f0cc60", belly: "#fdf0b8", fin: "#e0b848" }, pattern: "none", mouth: "big" });
  add({ id: "jiaoguyu", name: "叫姑鱼", water: "近海", len: [10, 18], jin: [0.05, 0.25], hint: "小型石首鱼，体银灰，能发出叫声",
    form: "croaker", tune: { hb: 5.4, hv: 5.0 }, tail: "round", dorsal: D("long", 14, 30, 3), anal: A(26, 30, 2), colors: { back: "#7a8078", mid: "#c4c8bc", belly: "#f4f4ec", fin: "#9aa098", mark: "#5a6058" }, pattern: "stripes", stripeN: 2 });
  add({ id: "baiguyu", name: "白姑鱼", water: "近海", len: [15, 28], jin: [0.2, 0.8], hint: "体银白，背鳍基底有一条黑边",
    form: "croaker", tail: "round", dorsal: D("long", 13, 31, 4), anal: A(27, 31, 3), colors: { back: "#8a9294", mid: "#d4dad8", belly: "#fafaf6", fin: "#6a7274" }, pattern: "none" });
  add({ id: "huangguyu", name: "黄姑鱼", water: "近海", len: [20, 40], jin: [0.4, 2], hint: "体侧有许多斜向前下方的黑褐色条纹",
    form: "croaker", tune: { hb: 6.6, hv: 6.0 }, tail: "round", dorsal: D("long", 13, 31, 4), anal: A(27, 31, 3), colors: { back: "#7a7050", mid: "#c8bc90", belly: "#f2ecd0", fin: "#9a8c68", mark: "#4a4030" }, pattern: "bars", barGap: 3 });
  add({ id: "mianyu", name: "鮸鱼", water: "近海", len: [30, 70], jin: [1, 8], hint: "大型石首鱼，体长，银灰色，口大",
    form: "croaker", tune: { hb: 5.4, hv: 5.0, x1: 36 }, tail: "square", dorsal: D("long", 13, 33, 4), anal: A(28, 33, 3), colors: { back: "#6a7270", mid: "#bcc2be", belly: "#f2f3ee", fin: "#888e8a" }, pattern: "none", mouth: "big" });

  add({ id: "changyu", name: "鲳鱼", water: "近海", len: [18, 32], jin: [0.4, 1.5], hint: "体近菱形，银白，没有腹鳍",
    form: "pomfret", tail: "deepfork", dorsal: D("long", 16, 30, 4), anal: A(18, 30, 4, true), pelvic: false, colors: P.pomfret, pattern: "none" });
  add({ id: "yanweichang", name: "燕尾鲳", water: "近海", len: [15, 30], jin: [0.3, 1.2], hint: "体菱形，尾鳍下叶特别延长，像燕尾",
    form: "pomfret", tune: { hb: 9.0, hv: 8.4 }, tail: "deepfork", dorsal: D("sail", 16, 30, 6), anal: A(17, 30, 5, true), pelvic: false, swallow: true, colors: { back: "#7a8a78", mid: "#c4cec0", belly: "#f6f7f0", fin: "#98a894" }, pattern: "none" });
  add({ id: "bayu", name: "鲅鱼", water: "近海", len: [35, 70], jin: [1.5, 6], hint: "又称蓝点马鲛，纺锤形，尾鳍后有小鳍，体侧有斑点",
    form: "mackerel", tail: "lunate", finlets: true, dorsal: D("spiny", 14, 22, 4), dorsal2: D("short", 25, 30, 3), anal: A(26, 31, 3), colors: P.spanish, pattern: "spots", mouth: "big" });
  add({ id: "kangshimajiao", name: "康氏马鲛", water: "近海", len: [40, 90], jin: [2, 8], hint: "体侧有几条不规则的横带，尾柄有隆起嵴",
    form: "mackerel", tune: { hb: 5.4, hv: 5.0 }, tail: "lunate", finlets: true, dorsal: D("spiny", 14, 22, 4), dorsal2: D("short", 25, 30, 3), anal: A(26, 31, 3), colors: { back: "#3a5060", mid: "#a8bcc2", belly: "#f4f6f4", fin: "#5a7080", mark: "#2a3c48" }, pattern: "bars", barGap: 4, mouth: "big" });
  add({ id: "taiyu", name: "鲐鱼", water: "近海", len: [20, 40], jin: [0.3, 1.5], hint: "又称青花鱼，背青绿色，有深蓝色波状横纹",
    form: "mackerel", tune: { hb: 5.2 }, tail: "deepfork", finlets: true, dorsal: D("spiny", 15, 20, 4), dorsal2: D("short", 24, 29, 3), anal: A(25, 30, 3), colors: { back: "#2e5a58", mid: "#7eaaa0", belly: "#eef4ee", fin: "#4a7068", mark: "#1c3a40" }, pattern: "bars", barGap: 3 });
  add({ id: "lanyuanshen", name: "蓝圆鲹", water: "近海", len: [15, 28], jin: [0.15, 0.6], hint: "体纺锤形，鳃盖后有黑斑，侧线后部有棱鳞",
    form: "scad", tail: "deepfork", dorsal: D("spiny", 14, 21, 4), dorsal2: D("soft", 22, 31, 3), anal: A(24, 31, 3), colors: { back: "#3a5a6a", mid: "#9ab4bc", belly: "#f2f5f4", fin: "#5a7884", mark: "#24343c" }, pattern: "none", shoulderSpot: true });
  add({ id: "zhujiayu", name: "竹荚鱼", water: "近海", len: [18, 35], jin: [0.2, 1], hint: "体侧扁，侧线全部有棱鳞，鳃盖有黑斑",
    form: "scad", tune: { hb: 6.0, hv: 5.6 }, tail: "deepfork", dorsal: D("spiny", 14, 21, 4), dorsal2: D("soft", 22, 31, 3), anal: A(24, 31, 3), colors: { back: "#4a6458", mid: "#a8bcA8", belly: "#f2f4ea", fin: "#688070", mark: "#2a3830" }, pattern: "none", shoulderSpot: true, lateral: true });

  add({ id: "shiban", name: "石斑鱼", water: "近海", len: [25, 60], jin: [1, 8], hint: "身体粗壮，口大，全身布满斑点",
    form: "grouper", tail: "round", dorsal: D("spiny", 13, 22, 5), dorsal2: D("soft", 22, 31, 5), anal: A(26, 31, 3), colors: P.grouper, pattern: "spots", mouth: "big" });
  add({ id: "zhendiao", name: "真鲷", water: "近海", len: [20, 45], jin: [0.6, 3.5], hint: "红色，体高，额头陡，身上有蓝色小点",
    form: "seabream", tail: "fork", dorsal: D("spiny", 14, 23, 5), dorsal2: D("soft", 23, 30, 4), anal: A(26, 31, 3), colors: P.red, pattern: "dots" });
  add({ id: "heidiao", name: "黑鲷", water: "近海", len: [15, 35], jin: [0.3, 1.8], hint: "体灰黑，体侧有几条暗色横带",
    form: "seabream", tail: "fork", dorsal: D("spiny", 14, 23, 5), dorsal2: D("soft", 23, 30, 4), anal: A(26, 31, 3), colors: { back: "#3a3e40", mid: "#7a8082", belly: "#d8dad6", fin: "#4a4e50", mark: "#2a2c2e" }, pattern: "bars", barGap: 4 });
  add({ id: "huangqidiao", name: "黄鳍鲷", water: "河口", len: [15, 32], jin: [0.3, 1.5], hint: "体银灰，腹鳍和臀鳍黄色",
    form: "seabream", tune: { hb: 7.8, hv: 7.0 }, tail: "fork", dorsal: D("spiny", 14, 23, 5), dorsal2: D("soft", 23, 30, 4), anal: A(26, 31, 3), colors: { back: "#6a7270", mid: "#bcc2bc", belly: "#f2f2ea", fin: "#e0c040" }, pattern: "none" });
  add({ id: "pingdiao", name: "平鲷", water: "近海", len: [15, 30], jin: [0.3, 1.2], hint: "体侧扁，背部较平，体有黑色纵带",
    form: "seabream", tune: { hb: 7.2, hv: 6.6, a: 0.7 }, tail: "fork", dorsal: D("spiny", 14, 23, 4), dorsal2: D("soft", 23, 30, 3), anal: A(26, 31, 3), colors: { back: "#5a6460", mid: "#b0b8b0", belly: "#f0f2ea", fin: "#808880", mark: "#343c38" }, pattern: "stripes", stripeN: 3 });
  add({ id: "erchangjidi", name: "二长棘鲷", water: "近海", len: [12, 24], jin: [0.15, 0.7], hint: "红色，背鳍有两根鳍棘特别延长成丝",
    form: "seabream", tune: { hb: 8.2 }, tail: "fork", dorsal: D("spiny", 14, 23, 5), dorsal2: D("soft", 23, 30, 3), anal: A(26, 31, 3), longSpine: true, colors: { back: "#c84848", mid: "#ee8a78", belly: "#fadcd0", fin: "#d86058" }, pattern: "none" });
  add({ id: "hujiaodiao", name: "胡椒鲷", water: "近海", len: [20, 45], jin: [0.5, 3], hint: "体有许多黑色斑点，像撒了胡椒",
    form: "seabream", tune: { hb: 7.4, hv: 6.8 }, tail: "square", dorsal: D("spiny", 13, 22, 5), dorsal2: D("soft", 22, 31, 4), anal: A(26, 31, 3), colors: { back: "#8a8470", mid: "#d0c8a8", belly: "#f4f0dc", fin: "#a09878", mark: "#2c2820" }, pattern: "dots" });
  add({ id: "shilu", name: "石鲈", water: "近海", len: [18, 35], jin: [0.3, 1.5], hint: "体侧有斜的暗色条纹，唇厚",
    form: "perch", tune: { hb: 6.6, hv: 6.0 }, tail: "square", dorsal: D("spiny", 13, 22, 5), dorsal2: D("soft", 22, 31, 4), anal: A(26, 31, 3), colors: { back: "#6a6048", mid: "#c0b088", belly: "#f0e8cc", fin: "#8a7c5c", mark: "#4a4030" }, pattern: "stripes", stripeN: 3, lips: "#a07050" });
  add({ id: "jinxianyu", name: "金线鱼", water: "近海", len: [15, 28], jin: [0.15, 0.6], hint: "体红色，体侧有几条金黄色纵带，尾鳍上叶延长",
    form: "thread", tail: "fork", dorsal: D("long", 14, 31, 3), anal: A(25, 31, 3), threadTail: true, colors: { back: "#c85048", mid: "#ee8870", belly: "#fbe0d0", fin: "#e07060", mark: "#f0c840" }, pattern: "stripes", stripeN: 3 });
  add({ id: "liuxianyu", name: "六线鱼", water: "近海", len: [15, 30], jin: [0.2, 1], hint: "体侧有纵线，背鳍有缺刻，北方近海常见",
    form: "eelpout", tune: { hb: 5.0, hv: 4.6 }, tail: "square", dorsal: D("long", 12, 33, 4), anal: A(24, 33, 3, true), colors: { back: "#5a4a30", mid: "#a08858", belly: "#e6d8a8", fin: "#6e5c3c", mark: "#3a2e1c" }, pattern: "stripes", stripeN: 3 });

  add({ id: "meiguohongyu", name: "美国红鱼", water: "近海", len: [30, 70], jin: [1, 8], hint: "体红色，尾鳍基部上方有一个黑斑",
    form: "croaker", tune: { hb: 6.0, hv: 5.4 }, tail: "square", dorsal: D("long", 13, 31, 4), anal: A(27, 31, 3), colors: { back: "#8a3a30", mid: "#c86850", belly: "#f4d0c0", fin: "#a04840", mark: "#1e1410" }, pattern: "none", tailSpot: true });
  add({ id: "juncaoyu", name: "军曹鱼", water: "近海", len: [40, 100], jin: [2, 12], hint: "体长，头扁平，体侧有两条深色纵带",
    form: "mackerel", tune: { hb: 4.6, hv: 4.2, flat: true }, tail: "lunate", dorsal: D("spiny", 14, 20, 2), dorsal2: D("long", 21, 33, 3), anal: A(25, 33, 3), colors: { back: "#3a3428", mid: "#8a7a58", belly: "#e8dcc0", fin: "#4a4234", mark: "#2a2418" }, pattern: "stripes", stripeN: 2 });
  add({ id: "leiyu", name: "鳓鱼", water: "近海", len: [25, 45], jin: [0.4, 1.5], hint: "又称曹白鱼，体侧扁，银白，腹部有锯齿状棱鳞",
    form: "herring", tune: { hb: 6.2, hv: 6.6 }, tail: "deepfork", dorsal: D("short", 19, 23, 4), anal: A(25, 33, 2, true), colors: P.white, pattern: "none", keel: true });
  add({ id: "shadingyu", name: "沙丁鱼", water: "近海", len: [12, 24], jin: [0.05, 0.3], hint: "小型鱼，背青，腹银白，体侧有一列黑点",
    form: "herring", tail: "deepfork", dorsal: D("short", 18, 22, 3), anal: A(27, 32, 2), colors: { back: "#3e5a68", mid: "#b0c4c8", belly: "#f6f8f6", fin: "#6a848c", mark: "#243840" }, pattern: "band" });
  add({ id: "tiyu", name: "鳀鱼", water: "近海", len: [8, 15], jin: [0.01, 0.06], hint: "小型鱼，吻突出，口大，体侧有一条银白色纵带",
    form: "herring", tune: { hb: 3.6, hv: 3.4, x0: 3 }, tail: "fork", dorsal: D("small", 19, 22, 3), anal: A(26, 31, 2), colors: { back: "#4a6070", mid: "#b8c8cc", belly: "#f8f8f4", fin: "#789098", mark: "#e8f0f0" }, pattern: "band", bandWide: true, mouth: "big" });

  add({ id: "lvqimamiantun", name: "绿鳍马面鲀", water: "近海", len: [15, 28], jin: [0.2, 0.8], hint: "又称马面鱼，体侧扁像马面，背鳍有一根长棘，鳍绿色",
    form: "filefish", colors: { back: "#4a5a58", mid: "#8a9a90", belly: "#d8dcd0", fin: "#4a8a58", mark: "#3a4844" }, pattern: "none" });
  add({ id: "hetun", name: "河豚", water: "近海", len: [15, 35], jin: [0.3, 1.5], hint: "身体圆胖，遇险会鼓起来。体内有毒，不要自行处理或食用",
    form: "puffer", colors: { back: "#5a6040", mid: "#a8a878", belly: "#f0ecd0", fin: "#7a7a50", mark: "#3a3a24" }, pattern: "spots" });
  add({ id: "ankang", name: "鮟鱇", water: "近海", len: [25, 60], jin: [1, 6], hint: "头大嘴大，头顶有一根钓竿状的鳍棘",
    form: "angler", colors: { back: "#4a3a2a", mid: "#8a6a48", belly: "#d8c4a0", fin: "#5e4a34", mark: "#3a2a1c" } });

  add({ id: "bimu", name: "比目鱼", water: "近海", len: [20, 40], jin: [0.4, 2.5], hint: "身体扁平，两只眼长在同一侧",
    form: "flat", colors: P.flat, pattern: "spots" });
  add({ id: "yaping", name: "牙鲆", water: "近海", len: [25, 55], jin: [0.6, 4], hint: "身体扁平呈卵圆形，两眼在左侧，口大有牙",
    form: "flat", colors: { back: "#5a4a32", mid: "#8a7450", belly: "#c8b48a", fin: "#6e5c3e", mark: "#e0d2a8" }, pattern: "spots" });
  add({ id: "gaoyandie", name: "高眼鲽", water: "近海", len: [15, 30], jin: [0.2, 0.8], hint: "身体扁平，上眼高，几乎在头背缘",
    form: "flat", colors: { back: "#6a5e40", mid: "#a89468", belly: "#d8c8a0", fin: "#807050", mark: "#4a3e28" }, pattern: "spots" });
  add({ id: "duobaoyu", name: "多宝鱼", water: "近海", len: [25, 45], jin: [1, 4], hint: "身体近圆形，扁平，身上有骨质突起",
    form: "roundflat", colors: P.turbot, pattern: "bumps" });
  add({ id: "banhuasheta", name: "半滑舌鳎", water: "近海", len: [20, 45], jin: [0.3, 1.5], hint: "身体扁平像舌头，前端圆，后端尖",
    form: "flat", tongue: true, colors: { back: "#6a5840", mid: "#a89068", belly: "#d8c8a4", fin: "#7a6848", mark: "#4e4028" }, pattern: "spots" });
  add({ id: "haiman", name: "海鳗", water: "近海", len: [50, 110], jin: [1, 6], hint: "细长如蛇，口大有尖牙，背鳍连到尾部",
    form: "conger", colors: P.conger });

  SPECIES.forEach((s) => { if (!s.region) s.region = "china"; if (!s.group) s.group = "鱼类"; });
  if (typeof window !== "undefined" && Array.isArray(window.YUCE_SPECIES_EXTRA)) {
    window.YUCE_SPECIES_EXTRA.forEach((s) => SPECIES.push(s));
  }
  if (typeof window !== "undefined" && window.YUCE_META_PATCHES && typeof window.YUCE_META_PATCHES === "object") {
    const patches = window.YUCE_META_PATCHES;
    SPECIES.forEach((s) => {
      const p = patches[s.id];
      if (!p) return;
      if (Array.isArray(p.len) && p.len.length >= 2) s.len = p.len.slice(0, 2);
      else if (Array.isArray(p.lenCm) && p.lenCm.length >= 2) s.len = p.lenCm.slice(0, 2);
      if (Array.isArray(p.jin) && p.jin.length >= 2) s.jin = p.jin.slice(0, 2);
      if (typeof p.hint === "string") s.hint = p.hint;
      else if (typeof p.note === "string") s.hint = p.note;
      if (typeof p.water === "string") s.water = p.water;
      if (typeof p.conservation === "boolean") s.conservation = p.conservation;
    });
  }
  const BY = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
  window.YUCE_SPECIES = SPECIES;
  window.YUCE_TOP_PITCH_IDS = FLAT_IDS;
  window.yuceFishSVG = svg;
  window.yuceSampleSVG = sampleSVG;
  window.yucePixelGrid = render;
})();
