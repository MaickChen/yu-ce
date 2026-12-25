// 鱼册 · 鱼种数据与原创插画（全部为手写 SVG，无外部素材）
(function () {
  // ---------- 基础几何 ----------
  function topAt(P, x) {
    const { xt, yt, xs, ys, xn, yn } = P;
    if (x >= xt) { const u = (xs - x) / (xs - xt); return yt + (ys - yt) * Math.pow(Math.max(u, 0), P.nt || 0.62); }
    const u = (xt - x) / (xt - xn); return yt + (yn - yt) * Math.pow(Math.max(u, 0), P.nh || 1.35);
  }
  function botAt(P, x) {
    const { xb, yb, xs, ys, xn, yn } = P;
    if (x >= xb) { const u = (xs - x) / (xs - xb); return yb - (yb - ys) * Math.pow(Math.max(u, 0), P.nb || 0.62); }
    const u = (xb - x) / (xb - xn); return yb - (yb - yn) * Math.pow(Math.max(u, 0), P.nhb || 1.3);
  }
  const f = (n) => Math.round(n * 10) / 10;

  function bodyPath(P) {
    return "M" + P.xn + "," + P.yn +
      " C" + f(P.xn + (P.xt - P.xn) * 0.45) + "," + f(P.yn + (P.yt - P.yn) * 0.12) + " " + f(P.xt - (P.xt - P.xn) * 0.35) + "," + P.yt + " " + P.xt + "," + P.yt +
      " C" + f(P.xt + (P.xs - P.xt) * 0.5) + "," + P.yt + " " + f(P.xs - (P.xs - P.xt) * 0.12) + "," + f(P.yt + (P.ys - P.yt) * 0.45) + " " + P.xs + "," + P.ys +
      " C" + f(P.xs - (P.xs - P.xb) * 0.12) + "," + f(P.yb - (P.yb - P.ys) * 0.45) + " " + f(P.xb + (P.xs - P.xb) * 0.5) + "," + P.yb + " " + P.xb + "," + P.yb +
      " C" + f(P.xb - (P.xb - P.xn) * 0.35) + "," + P.yb + " " + f(P.xn + (P.xb - P.xn) * 0.45) + "," + f(P.yn + (P.yb - P.yn) * 0.88) + " " + P.xn + "," + P.yn + " Z";
  }

  function tailShape(P, t) {
    const x = P.xs, y = P.ys, L = t.len || 34, s = t.spread || 26;
    const ped = P.ped || 7;
    const y1 = y - ped, y2 = y + ped;
    switch (t.type) {
      case "fork": {
        const n = t.notch == null ? 0.45 : t.notch;
        return "M" + x + "," + y1 + " Q" + f(x + L * 0.5) + "," + f(y - s * 0.75) + " " + (x + L) + "," + (y - s) +
          " Q" + f(x + L * n) + "," + y + " " + (x + L) + "," + (y + s) +
          " Q" + f(x + L * 0.5) + "," + f(y + s * 0.75) + " " + x + "," + y2 + " Z";
      }
      case "lunate": {
        return "M" + x + "," + y1 + " Q" + f(x + L * 0.35) + "," + f(y - s * 0.6) + " " + (x + L * 0.8) + "," + (y - s * 1.25) +
          " Q" + f(x + L * 0.62) + "," + y + " " + (x + L * 0.8) + "," + (y + s * 1.25) +
          " Q" + f(x + L * 0.35) + "," + f(y + s * 0.6) + " " + x + "," + y2 + " Z";
      }
      case "round":
        return "M" + x + "," + y1 + " Q" + (x + L * 0.9) + "," + (y - s) + " " + (x + L) + "," + y +
          " Q" + (x + L * 0.9) + "," + (y + s) + " " + x + "," + y2 + " Z";
      case "truncate":
        return "M" + x + "," + y1 + " L" + (x + L) + "," + (y - s) + " Q" + (x + L + 5) + "," + y + " " + (x + L) + "," + (y + s) + " L" + x + "," + y2 + " Z";
      case "point":
        return "M" + x + "," + (y - (t.spread || 14)) + " Q" + (x + L * 0.7) + "," + (y - s * 0.5) + " " + (x + L) + "," + y +
          " Q" + (x + L * 0.7) + "," + (y + s * 0.5) + " " + x + "," + (y + (t.spread || 14)) + " Z";
    }
    return "";
  }

  function dorsalShape(P, d) {
    const x0 = d.x0, x1 = d.x1;
    const base0 = topAt(P, x0) + 2, base1 = topAt(P, x1) + 2;
    if (d.type === "spiny") {
      const n = d.n || 8;
      let p = "M" + x0 + "," + f(base0);
      for (let i = 0; i < n; i++) {
        const xa = x0 + (x1 - x0) * (i / n), xb = x0 + (x1 - x0) * ((i + 1) / n);
        const hgt = d.h * (1 - 0.35 * (i / n));
        p += " L" + f(xa + (xb - xa) * 0.35) + "," + f(topAt(P, xa) - hgt) + " L" + f(xb) + "," + f(topAt(P, xb) - hgt * 0.35);
      }
      return p + " Z";
    }
    if (d.type === "long") {
      return "M" + x0 + "," + f(base0) + " Q" + f(x0 + 6) + "," + f(topAt(P, x0) - d.h) + " " + f(x0 + (x1 - x0) * 0.3) + "," + f(topAt(P, x0 + (x1 - x0) * 0.3) - d.h) +
        " L" + f(x1 - 8) + "," + f(topAt(P, x1 - 8) - d.h * 0.9) + " Q" + x1 + "," + f(topAt(P, x1) - d.h * 0.6) + " " + x1 + "," + f(base1) + " Z";
    }
    if (d.type === "sail") {
      return "M" + x0 + "," + f(base0) + " Q" + f(x0 + 4) + "," + f(topAt(P, x0) - d.h * 1.2) + " " + f(x0 + (x1 - x0) * 0.35) + "," + f(topAt(P, x0) - d.h) +
        " Q" + f(x0 + (x1 - x0) * 0.7) + "," + f(topAt(P, x1) - d.h * 0.45) + " " + x1 + "," + f(base1) + " Z";
    }
    // soft
    const xm = x0 + (x1 - x0) * (d.peak || 0.3);
    return "M" + x0 + "," + f(base0) + " Q" + f(x0 + 2) + "," + f(topAt(P, x0) - d.h * 0.9) + " " + f(xm) + "," + f(topAt(P, xm) - d.h) +
      " Q" + f(xm + (x1 - xm) * 0.55) + "," + f(topAt(P, xm) - d.h * 0.55) + " " + x1 + "," + f(base1) + " Z";
  }

  function analShape(P, a) {
    const x0 = a.x0, x1 = a.x1;
    const xm = x0 + (x1 - x0) * 0.45;
    return "M" + x0 + "," + f(botAt(P, x0) - 2) + " Q" + f(x0 + 2) + "," + f(botAt(P, x0) + a.h * 0.8) + " " + f(xm) + "," + f(botAt(P, xm) + a.h) +
      " Q" + f(x1 - 4) + "," + f(botAt(P, x1) + a.h * 0.4) + " " + x1 + "," + f(botAt(P, x1) - 2) + " Z";
  }

  function ribbon(P) {
    // 带鱼：细长如带，尾尖
    const { xn, yn, xs } = P;
    return "M" + xn + "," + (yn - 3) +
      " C" + f(xn + 30) + "," + (P.yt - 2) + " " + f(xs - 60) + "," + (P.yt + 1) + " " + (xs + 40) + "," + (yn - 1) +
      " L" + (xs + 58) + "," + yn +
      " L" + (xs + 40) + "," + (yn + 1) +
      " C" + f(xs - 60) + "," + (P.yb - 1) + " " + f(xn + 30) + "," + (P.yb + 2) + " " + xn + "," + (yn + 4) +
      " Q" + (xn - 10) + "," + (yn + 1) + " " + xn + "," + (yn - 3) + " Z";
  }

  // ---------- 鱼种 ----------
  // len: 常见体长范围 cm；jin: 常见体重范围 斤
  const SPECIES = [
    { id: "jiyu", name: "鲫鱼", water: "淡水", len: [15, 28], jin: [0.2, 0.9], hint: "体侧扁而高，背隆起，无须",
      body: { xn: 40, yn: 66, xt: 96, yt: 36, xb: 98, yb: 98, xs: 166, ys: 67 }, tail: { type: "fork", len: 30, spread: 22, notch: 0.55 },
      dorsal: { type: "soft", x0: 84, x1: 142, h: 17 }, anal: { x0: 124, x1: 150, h: 11 },
      colors: { back: "#6f7560", mid: "#b9b8a2", belly: "#eeece0", fin: "#8d8a74" }, pattern: "scales", eye: [54, 60, 4.2], mouth: "small" },
    { id: "liyu", name: "鲤鱼", water: "淡水", len: [30, 65], jin: [1.5, 8], hint: "嘴边有两对须，尾鳍下叶常带红色",
      body: { xn: 36, yn: 68, xt: 98, yt: 38, xb: 100, yb: 98, xs: 166, ys: 68 }, tail: { type: "fork", len: 34, spread: 26, notch: 0.5 },
      dorsal: { type: "long", x0: 80, x1: 146, h: 16 }, anal: { x0: 128, x1: 152, h: 12 },
      colors: { back: "#8a6a33", mid: "#c9a256", belly: "#f1e2b8", fin: "#c8703a" }, pattern: "scales", eye: [52, 62, 4], mouth: "small", barbels: [[37, 72, 28, 80], [40, 69, 32, 72]] },
    { id: "caoyu", name: "草鱼", water: "淡水", len: [40, 85], jin: [3, 15], hint: "身体圆长呈筒形，头较平扁",
      body: { xn: 32, yn: 67, xt: 92, yt: 46, xb: 94, yb: 90, xs: 168, ys: 67, nh: 1.1 }, tail: { type: "fork", len: 34, spread: 24, notch: 0.5 },
      dorsal: { type: "soft", x0: 88, x1: 118, h: 15 }, anal: { x0: 130, x1: 152, h: 11 },
      colors: { back: "#6d7440", mid: "#b3ad6a", belly: "#ece6c4", fin: "#8e8a55" }, pattern: "scales", eye: [48, 63, 3.8], mouth: "small" },
    { id: "qingyu", name: "青鱼", water: "淡水", len: [45, 100], jin: [4, 25], hint: "体长筒形，青黑色，鳍灰黑",
      body: { xn: 32, yn: 67, xt: 92, yt: 47, xb: 94, yb: 89, xs: 168, ys: 67, nh: 1.1 }, tail: { type: "fork", len: 34, spread: 24, notch: 0.5 },
      dorsal: { type: "soft", x0: 88, x1: 118, h: 15 }, anal: { x0: 130, x1: 152, h: 11 },
      colors: { back: "#2f3a3d", mid: "#5d6b6e", belly: "#c9d0cf", fin: "#3b4649" }, pattern: "scales", eye: [48, 63, 3.8], mouth: "small" },
    { id: "lianyu", name: "鲢鱼", water: "淡水", len: [35, 75], jin: [2, 12], hint: "银白色，眼位低，腹棱明显",
      body: { xn: 34, yn: 66, xt: 96, yt: 40, xb: 96, yb: 98, xs: 166, ys: 67 }, tail: { type: "fork", len: 34, spread: 27, notch: 0.45 },
      dorsal: { type: "soft", x0: 98, x1: 124, h: 15 }, anal: { x0: 126, x1: 152, h: 12 },
      colors: { back: "#8b979b", mid: "#c9d2d3", belly: "#f6f7f4", fin: "#a7b1b2" }, pattern: "scales", eye: [50, 74, 3.8], mouth: "up" },
    { id: "yongyu", name: "鳙鱼", water: "淡水", len: [35, 80], jin: [2, 15], hint: "头特别大，俗称胖头鱼，体有暗斑",
      body: { xn: 28, yn: 66, xt: 104, yt: 36, xb: 104, yb: 100, xs: 166, ys: 67, nh: 0.9 }, tail: { type: "fork", len: 34, spread: 27, notch: 0.45 },
      dorsal: { type: "soft", x0: 104, x1: 128, h: 15 }, anal: { x0: 128, x1: 152, h: 12 },
      colors: { back: "#4d5350", mid: "#9a9d90", belly: "#e8e6d8", fin: "#6b6f66" }, pattern: "blotch", eye: [46, 76, 4], mouth: "up", headLine: 84 },
    { id: "heiyu", name: "黑鱼", water: "淡水", len: [30, 65], jin: [1, 6], hint: "头扁似蛇，背鳍很长，体有黑斑块",
      body: { xn: 30, yn: 66, xt: 84, yt: 50, xb: 86, yb: 86, xs: 172, ys: 67, nh: 0.9, ped: 12 }, tail: { type: "round", len: 28, spread: 20 },
      dorsal: { type: "long", x0: 70, x1: 170, h: 12 }, anal: { type: "long", x0: 112, x1: 168, h: 9 },
      colors: { back: "#3a3526", mid: "#7a6c45", belly: "#d8cda4", fin: "#4d4633" }, pattern: "snakeblotch", eye: [44, 60, 3.4], mouth: "big" },
    { id: "nianyu", name: "鲶鱼", water: "淡水", len: [25, 60], jin: [0.8, 6], hint: "头宽扁，口大，有长须，无鳞",
      body: { xn: 30, yn: 68, xt: 80, yt: 48, xb: 84, yb: 90, xs: 176, ys: 68, nh: 0.8, ped: 10 }, tail: { type: "round", len: 24, spread: 16 },
      dorsal: { type: "soft", x0: 76, x1: 88, h: 9 }, anal: { type: "long", x0: 104, x1: 172, h: 8 },
      colors: { back: "#4a4636", mid: "#7d7560", belly: "#cfc7ad", fin: "#5d5846" }, pattern: "none", eye: [42, 60, 2.8], mouth: "wide", barbels: [[32, 66, 8, 52], [32, 72, 12, 92], [36, 74, 26, 90]] },
    { id: "huangsang", name: "黄颡鱼", water: "淡水", len: [12, 25], jin: [0.1, 0.5], hint: "黄色带暗斑，有须，背鳍和胸鳍有硬刺",
      body: { xn: 36, yn: 68, xt: 86, yt: 46, xb: 90, yb: 92, xs: 164, ys: 68, nh: 0.85 }, tail: { type: "fork", len: 30, spread: 22, notch: 0.5 },
      dorsal: { type: "spiny", x0: 80, x1: 104, h: 20, n: 3 }, anal: { x0: 118, x1: 150, h: 10 }, adipose: true,
      colors: { back: "#9a7a1e", mid: "#d9b33c", belly: "#f4e6a8", fin: "#b8922c" }, pattern: "blotch", eye: [48, 60, 3.4], mouth: "wide", barbels: [[37, 66, 20, 54], [37, 71, 18, 80], [40, 72, 30, 82]] },
    { id: "guiyu", name: "鳜鱼", water: "淡水", len: [20, 45], jin: [0.5, 3], hint: "口大，背鳍前部为硬棘，体有不规则斑块",
      body: { xn: 32, yn: 66, xt: 96, yt: 34, xb: 98, yb: 98, xs: 164, ys: 67, nh: 1.5 }, tail: { type: "round", len: 28, spread: 22 },
      dorsal: { type: "spiny", x0: 78, x1: 146, h: 22, n: 9 }, anal: { x0: 124, x1: 150, h: 13 },
      colors: { back: "#6f6a3a", mid: "#b5a85e", belly: "#efe6b8", fin: "#8a824a" }, pattern: "blotch", eye: [52, 56, 4.6], mouth: "big" },
    { id: "qiaozui", name: "翘嘴", water: "淡水", len: [30, 70], jin: [1, 8], hint: "体细长侧扁，下颌上翘，银白色",
      body: { xn: 28, yn: 68, xt: 100, yt: 50, xb: 100, yb: 86, xs: 172, ys: 68 }, tail: { type: "fork", len: 34, spread: 22, notch: 0.4 },
      dorsal: { type: "soft", x0: 100, x1: 124, h: 14 }, anal: { x0: 126, x1: 158, h: 10 },
      colors: { back: "#7e8c90", mid: "#c5d0d1", belly: "#f7f8f6", fin: "#a3adae" }, pattern: "none", eye: [44, 64, 3.8], mouth: "up" },
    { id: "luofei", name: "罗非鱼", water: "淡水", len: [18, 35], jin: [0.4, 2], hint: "体高侧扁，身上有数条暗色横带",
      body: { xn: 38, yn: 66, xt: 96, yt: 32, xb: 98, yb: 100, xs: 162, ys: 67 }, tail: { type: "truncate", len: 28, spread: 22 },
      dorsal: { type: "spiny", x0: 76, x1: 148, h: 18, n: 10 }, anal: { x0: 122, x1: 148, h: 13 },
      colors: { back: "#4f5550", mid: "#8e948a", belly: "#dcdcd0", fin: "#5e655f" }, pattern: "bars", eye: [52, 58, 4.2], mouth: "small" },
    { id: "bianyu", name: "鳊鱼", water: "淡水", len: [20, 40], jin: [0.5, 2.5], hint: "体高，呈菱形，头小",
      body: { xn: 44, yn: 66, xt: 100, yt: 26, xb: 100, yb: 106, xs: 160, ys: 67, nt: 0.8, nb: 0.8 }, tail: { type: "fork", len: 32, spread: 26, notch: 0.4 },
      dorsal: { type: "soft", x0: 96, x1: 118, h: 18 }, anal: { type: "long", x0: 112, x1: 150, h: 10 },
      colors: { back: "#6e7a78", mid: "#b9c3bf", belly: "#f1f2ec", fin: "#8d9894" }, pattern: "scales", eye: [56, 62, 3.8], mouth: "small" },
    { id: "cantiao", name: "白条", water: "淡水", len: [8, 18], jin: [0.02, 0.15], hint: "细长小鱼，银白，常在水面抢食",
      body: { xn: 40, yn: 68, xt: 100, yt: 56, xb: 100, yb: 80, xs: 168, ys: 68 }, tail: { type: "fork", len: 28, spread: 16, notch: 0.4 },
      dorsal: { type: "soft", x0: 104, x1: 120, h: 10 }, anal: { x0: 120, x1: 150, h: 8 },
      colors: { back: "#8d9a9c", mid: "#d2dad9", belly: "#fbfbf8", fin: "#b3bcbb" }, pattern: "none", eye: [52, 65, 3.2], mouth: "up" },
    { id: "makou", name: "马口鱼", water: "淡水", len: [10, 20], jin: [0.05, 0.3], hint: "溪流小鱼，口大，体侧有竖纹，鳍带红色",
      body: { xn: 36, yn: 68, xt: 98, yt: 52, xb: 98, yb: 84, xs: 166, ys: 68 }, tail: { type: "fork", len: 30, spread: 18, notch: 0.4 },
      dorsal: { type: "soft", x0: 98, x1: 118, h: 12 }, anal: { x0: 118, x1: 148, h: 11 },
      colors: { back: "#5d6f5a", mid: "#a9b89a", belly: "#eef0dc", fin: "#c9573c" }, pattern: "bars", eye: [50, 64, 3.6], mouth: "big" },
    { id: "niqiu", name: "泥鳅", water: "淡水", len: [10, 22], jin: [0.03, 0.2], hint: "细长圆柱形，嘴边有须，尾圆",
      body: { xn: 30, yn: 68, xt: 80, yt: 58, xb: 80, yb: 78, xs: 176, ys: 68, nh: 0.8, ped: 8 }, tail: { type: "round", len: 22, spread: 11 },
      dorsal: { type: "soft", x0: 100, x1: 120, h: 7 }, anal: { x0: 136, x1: 156, h: 6 },
      colors: { back: "#5a4a2e", mid: "#8d7748", belly: "#d9c89a", fin: "#6e5b38" }, pattern: "dots", eye: [42, 65, 2.2], mouth: "small", barbels: [[31, 68, 18, 62], [31, 70, 18, 76], [33, 71, 24, 78]] },
    { id: "huangshan", name: "黄鳝", water: "淡水", len: [25, 55], jin: [0.1, 0.6], hint: "像蛇一样细长，无胸鳍，黄褐色",
      eel: true, colors: { back: "#6b5226", mid: "#a3823f", belly: "#d9bf7a" }, eye: [40, 65, 2.2] },
    { id: "hongzun", name: "虹鳟", water: "淡水", len: [25, 50], jin: [0.6, 3], hint: "体侧有一条粉红纵带，身上布满小黑点",
      body: { xn: 34, yn: 67, xt: 94, yt: 44, xb: 96, yb: 92, xs: 166, ys: 67 }, tail: { type: "truncate", len: 28, spread: 22 },
      dorsal: { type: "soft", x0: 90, x1: 118, h: 15 }, anal: { x0: 130, x1: 150, h: 11 }, adipose: true,
      colors: { back: "#4d6248", mid: "#9fb08a", belly: "#eef0e2", fin: "#7d8c6a" }, pattern: "trout", eye: [50, 61, 3.8], mouth: "big" },
    { id: "luyu", name: "鲈鱼", water: "近海", len: [25, 60], jin: [0.8, 5], hint: "背鳍分成前后两部分，体侧有小黑点",
      body: { xn: 32, yn: 67, xt: 96, yt: 42, xb: 98, yb: 94, xs: 166, ys: 67 }, tail: { type: "truncate", len: 28, spread: 22 },
      dorsal: { type: "spiny", x0: 78, x1: 108, h: 18, n: 6 }, dorsal2: { type: "soft", x0: 114, x1: 146, h: 14 }, anal: { x0: 124, x1: 148, h: 12 },
      colors: { back: "#5c6668", mid: "#b3bcbb", belly: "#f3f4f0", fin: "#7c8686" }, pattern: "dots", eye: [50, 60, 4.2], mouth: "big" },
    { id: "daiyu", name: "带鱼", water: "近海", len: [60, 120], jin: [0.5, 2.5], hint: "身体扁长如带子，银白色，尾细尖",
      ribbon: true, body: { xn: 22, yn: 68, yt: 58, yb: 78, xs: 150 },
      colors: { back: "#a9b6bb", mid: "#dbe3e5", belly: "#f8fafa" }, eye: [36, 65, 3.6] },
    { id: "dahuangyu", name: "大黄鱼", water: "近海", len: [25, 50], jin: [0.6, 3], hint: "金黄色，尾柄细长，唇偏红",
      body: { xn: 34, yn: 67, xt: 96, yt: 44, xb: 98, yb: 92, xs: 164, ys: 67, ped: 5 }, tail: { type: "round", len: 32, spread: 18 },
      dorsal: { type: "spiny", x0: 76, x1: 104, h: 15, n: 6 }, dorsal2: { type: "long", x0: 108, x1: 152, h: 10 }, anal: { x0: 128, x1: 150, h: 9 },
      colors: { back: "#b58a22", mid: "#e2b83e", belly: "#f8e7a0", fin: "#d8a832" }, pattern: "scales", eye: [50, 60, 4.2], mouth: "big", lips: "#c9603c" },
    { id: "xiaohuangyu", name: "小黄鱼", water: "近海", len: [14, 26], jin: [0.15, 0.6], hint: "形似大黄鱼但小，尾柄较短",
      body: { xn: 38, yn: 67, xt: 96, yt: 44, xb: 98, yb: 92, xs: 160, ys: 67, ped: 8 }, tail: { type: "round", len: 26, spread: 18 },
      dorsal: { type: "spiny", x0: 78, x1: 104, h: 14, n: 6 }, dorsal2: { type: "long", x0: 108, x1: 148, h: 9 }, anal: { x0: 126, x1: 148, h: 9 },
      colors: { back: "#b9963a", mid: "#e6c766", belly: "#f9eec0", fin: "#d6b552" }, pattern: "scales", eye: [54, 60, 4.4], mouth: "big" },
    { id: "changyu", name: "鲳鱼", water: "近海", len: [18, 32], jin: [0.4, 1.5], hint: "体近菱形，银白，没有腹鳍",
      body: { xn: 42, yn: 67, xt: 100, yt: 24, xb: 100, yb: 110, xs: 158, ys: 67, nt: 0.85, nb: 0.85 }, tail: { type: "fork", len: 36, spread: 32, notch: 0.35 },
      dorsal: { type: "sail", x0: 92, x1: 146, h: 16 }, anal: { type: "long", x0: 96, x1: 148, h: 12 }, noPelvic: true,
      colors: { back: "#8e9ca3", mid: "#cdd7da", belly: "#f8f9f7", fin: "#a6b2b6" }, pattern: "none", eye: [56, 62, 4.2], mouth: "small" },
    { id: "bayu", name: "鲅鱼", water: "近海", len: [35, 70], jin: [1.5, 6], hint: "纺锤形，尾鳍后有小鳍，体侧有斑点",
      body: { xn: 30, yn: 67, xt: 96, yt: 48, xb: 96, yb: 88, xs: 164, ys: 67, ped: 4 }, tail: { type: "lunate", len: 34, spread: 24 },
      dorsal: { type: "spiny", x0: 80, x1: 112, h: 13, n: 7 }, dorsal2: { type: "soft", x0: 122, x1: 140, h: 10 }, anal: { x0: 126, x1: 142, h: 9 }, finlets: true,
      colors: { back: "#3d5666", mid: "#9fb3bb", belly: "#f1f4f3", fin: "#5d7380" }, pattern: "dots", eye: [48, 62, 3.8], mouth: "big" },
    { id: "shiban", name: "石斑鱼", water: "近海", len: [25, 60], jin: [1, 8], hint: "身体粗壮，口大，全身布满斑点",
      body: { xn: 32, yn: 67, xt: 96, yt: 38, xb: 98, yb: 98, xs: 164, ys: 67, nh: 1.2 }, tail: { type: "round", len: 28, spread: 24 },
      dorsal: { type: "spiny", x0: 74, x1: 150, h: 16, n: 9 }, anal: { x0: 124, x1: 150, h: 12 },
      colors: { back: "#7a4a2c", mid: "#b97a48", belly: "#ecc79a", fin: "#8e5834" }, pattern: "spots", eye: [52, 56, 4.2], mouth: "big" },
    { id: "zhendiao", name: "真鲷", water: "近海", len: [20, 45], jin: [0.6, 3.5], hint: "红色，体高，额头陡，身上有蓝色小点",
      body: { xn: 38, yn: 66, xt: 94, yt: 30, xb: 98, yb: 100, xs: 162, ys: 67, nh: 1.8 }, tail: { type: "fork", len: 30, spread: 24, notch: 0.55 },
      dorsal: { type: "spiny", x0: 76, x1: 148, h: 17, n: 10 }, anal: { x0: 124, x1: 148, h: 12 },
      colors: { back: "#b8403a", mid: "#e07062", belly: "#f7cfc0", fin: "#c85048" }, pattern: "bluedots", eye: [54, 54, 4.4], mouth: "small" },
    { id: "ziyu", name: "鲻鱼", water: "近海", len: [25, 50], jin: [0.6, 3], hint: "头宽扁，背鳍前后分开，体侧有纵纹",
      body: { xn: 34, yn: 67, xt: 92, yt: 48, xb: 94, yb: 90, xs: 166, ys: 67, nh: 0.9 }, tail: { type: "fork", len: 32, spread: 24, notch: 0.5 },
      dorsal: { type: "spiny", x0: 84, x1: 100, h: 12, n: 3 }, dorsal2: { type: "soft", x0: 118, x1: 140, h: 12 }, anal: { x0: 122, x1: 144, h: 11 },
      colors: { back: "#5b6660", mid: "#a8b1a8", belly: "#eef0ea", fin: "#7a847c" }, pattern: "stripes", eye: [48, 62, 3.8], mouth: "small" },
    { id: "bimu", name: "比目鱼", water: "近海", len: [20, 40], jin: [0.4, 2.5], hint: "身体扁平，两只眼长在同一侧",
      flat: "oval", colors: { back: "#6e5a3a", mid: "#9a8054", belly: "#c9b184", fin: "#7d6844" }, eye: [52, 58, 3.4] },
    { id: "duobaoyu", name: "多宝鱼", water: "近海", len: [25, 45], jin: [1, 4], hint: "身体近圆形，扁平，身上有骨质突起",
      flat: "round", colors: { back: "#4f4a3c", mid: "#7c745e", belly: "#b3aa90", fin: "#5e5848" }, eye: [62, 56, 3.4] },
    { id: "haiman", name: "海鳗", water: "近海", len: [50, 110], jin: [1, 6], hint: "细长如蛇，口大有尖牙，背鳍连到尾部",
      conger: true, colors: { back: "#5d6462", mid: "#8e9793", belly: "#d6d9d2" }, eye: [44, 62, 3] },
  ];

  // ---------- 绘制 ----------
  function eelBody(kind) {
    if (kind === "huangshan") {
      return "M28,66 C60,56 120,58 170,64 Q196,67 204,70 Q196,73 170,76 C120,82 60,82 28,74 Q20,70 28,66 Z";
    }
    return "M26,62 C60,52 120,54 168,60 Q192,64 202,68 Q190,74 168,76 C120,82 60,82 26,74 Q16,68 26,62 Z";
  }

  function flatBody(kind) {
    if (kind === "round") {
      return { body: "M40,68 C44,30 90,18 120,22 C160,26 184,46 182,68 C184,92 158,112 120,114 C86,116 42,104 40,68 Z",
        finTop: "M52,50 C70,22 120,14 160,34 C140,30 100,30 70,44 Z", finBot: "M52,86 C70,114 120,122 160,102 C140,106 100,106 70,92 Z",
        tail: "M180,58 Q204,68 180,80 Z" };
    }
    return { body: "M34,68 C40,40 84,30 120,34 C156,38 180,50 182,68 C180,86 156,98 120,102 C84,106 40,96 34,68 Z",
      finTop: "M50,52 C72,32 120,26 166,46 C140,42 96,42 64,54 Z", finBot: "M50,84 C72,104 120,110 166,90 C140,94 96,94 64,82 Z",
      tail: "M180,60 Q206,68 180,78 Z" };
  }

  function patternSVG(sp, P, clipId) {
    const c = sp.pattern;
    if (!c || c === "none") return "";
    let s = '<g clip-path="url(#' + clipId + ')">';
    const top = P ? topAt(P, 100) : 40, bot = P ? botAt(P, 100) : 96;
    if (c === "scales") {
      for (let x = 60; x < 160; x += 11) for (let y = top + 6; y < bot - 2; y += 9) {
        const off = ((y / 9) % 2) * 5;
        s += '<path d="M' + f(x + off) + ',' + f(y) + ' a5,5 0 0 0 9,0" fill="none" stroke="rgba(40,30,10,.16)" stroke-width="1"/>';
      }
    } else if (c === "bars") {
      for (let x = 70; x < 156; x += 16) s += '<path d="M' + x + ',' + f(top - 4) + ' q4,30 0,' + f(bot - top + 8) + '" stroke="rgba(20,25,20,.28)" stroke-width="5" fill="none"/>';
    } else if (c === "blotch") {
      const pts = [[80, 50], [104, 70], [126, 48], [140, 72], [92, 84], [150, 58], [116, 58]];
      pts.forEach((p, i) => { s += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="' + (7 + (i % 3) * 2) + '" ry="' + (5 + (i % 2) * 2) + '" fill="rgba(30,25,15,.26)"/>'; });
    } else if (c === "snakeblotch") {
      for (let x = 64; x < 168; x += 18) {
        s += '<path d="M' + x + ',50 q8,6 4,14 q-8,4 -12,-4 q0,-8 8,-10z" fill="rgba(20,16,8,.42)"/>';
        s += '<path d="M' + (x + 9) + ',72 q8,4 4,12 q-8,3 -11,-4 q1,-7 7,-8z" fill="rgba(20,16,8,.38)"/>';
      }
    } else if (c === "dots") {
      const pts = [[70, 60], [82, 70], [94, 58], [104, 66], [116, 74], [124, 60], [136, 68], [146, 62], [90, 78], [112, 54], [150, 70], [76, 76]];
      pts.forEach((p) => { s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.8" fill="rgba(20,20,20,.45)"/>'; });
    } else if (c === "spots") {
      for (let x = 52; x < 160; x += 12) for (let y = 44; y < 96; y += 11) {
        const off = ((y / 11) % 2) * 6;
        s += '<circle cx="' + f(x + off) + '" cy="' + y + '" r="3" fill="rgba(250,235,200,.55)"/><circle cx="' + f(x + off) + '" cy="' + y + '" r="3" fill="none" stroke="rgba(60,30,10,.35)" stroke-width=".8"/>';
      }
    } else if (c === "bluedots") {
      const pts = [[80, 50], [94, 60], [108, 48], [120, 58], [132, 50], [90, 72], [112, 70], [128, 68], [142, 60], [100, 44]];
      pts.forEach((p) => { s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.7" fill="#5aa6d6"/>'; });
    } else if (c === "trout") {
      s += '<path d="M44,68 C80,64 130,64 164,67 L164,74 C130,72 80,73 44,74 Z" fill="rgba(226,120,130,.7)"/>';
      const pts = [[70, 52], [84, 56], [98, 50], [112, 55], [126, 51], [140, 56], [150, 52], [76, 60], [104, 60], [132, 61], [90, 48], [120, 46]];
      pts.forEach((p) => { s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.6" fill="rgba(15,15,15,.6)"/>'; });
    } else if (c === "stripes") {
      for (let k = 0; k < 4; k++) s += '<path d="M56,' + (58 + k * 6) + ' C90,' + (55 + k * 6) + ' 130,' + (56 + k * 6) + ' 162,' + (60 + k * 6) + '" stroke="rgba(40,50,45,.28)" stroke-width="1.6" fill="none"/>';
    }
    return s + "</g>";
  }

  let uid = 0;
  function svg(id, lit) {
    const sp = typeof id === "string" ? SPECIES.find((x) => x.id === id) : id;
    const k = "c" + (++uid);
    const col = sp.colors;
    const ink = "#2a2622";
    const finFill = lit ? col.fin : ink;
    const finStroke = lit ? "rgba(30,20,10,.35)" : ink;
    let defs = "", parts = "", body = "", clipShape = "";

    if (sp.eel || sp.conger) {
      body = eelBody(sp.id);
      clipShape = body;
      if (sp.conger) {
        parts += '<path d="M70,56 C110,48 160,52 196,66 C160,60 110,58 70,62 Z" fill="' + finFill + '" stroke="' + finStroke + '" stroke-width="1"/>';
        parts += '<path d="M96,78 C130,84 170,80 196,70 C170,78 130,80 96,76 Z" fill="' + finFill + '"/>';
        parts += '<path d="M62,70 q10,10 22,4 q-10,-2 -22,-4z" fill="' + finFill + '" stroke="' + finStroke + '" stroke-width="1"/>';
      }
    } else if (sp.flat) {
      const fb = flatBody(sp.flat);
      body = fb.body; clipShape = body;
      parts += '<path d="' + fb.finTop + '" fill="' + finFill + '" stroke="' + finStroke + '" stroke-width="1"/>';
      parts += '<path d="' + fb.finBot + '" fill="' + finFill + '" stroke="' + finStroke + '" stroke-width="1"/>';
      parts += '<path d="' + fb.tail + '" fill="' + finFill + '" stroke="' + finStroke + '" stroke-width="1"/>';
    } else if (sp.ribbon) {
      body = ribbon(sp.body); clipShape = body;
      parts += '<path d="M40,58 C80,52 130,54 186,64 L186,66 C130,58 80,57 40,61 Z" fill="' + finFill + '"/>';
    } else {
      const P = sp.body;
      body = bodyPath(P); clipShape = body;
      parts += '<path d="' + tailShape(P, sp.tail) + '" fill="' + finFill + '" stroke="' + finStroke + '" stroke-width="1"/>';
      parts += '<path d="' + dorsalShape(P, sp.dorsal) + '" fill="' + finFill + '" stroke="' + finStroke + '" stroke-width="1"/>';
      if (sp.dorsal2) parts += '<path d="' + dorsalShape(P, sp.dorsal2) + '" fill="' + finFill + '" stroke="' + finStroke + '" stroke-width="1"/>';
      if (sp.adipose) parts += '<path d="M' + (P.xs - 22) + ',' + f(topAt(P, P.xs - 22) + 1) + ' q6,-7 12,-1 z" fill="' + finFill + '"/>';
      if (sp.anal) parts += '<path d="' + analShape(P, sp.anal) + '" fill="' + finFill + '" stroke="' + finStroke + '" stroke-width="1"/>';
      if (sp.finlets) {
        for (let i = 0; i < 4; i++) {
          const x = P.xs - 24 + i * 6;
          parts += '<path d="M' + x + ',' + f(topAt(P, x) + 1) + ' l3,-4 l3,4z" fill="' + finFill + '"/>';
          parts += '<path d="M' + x + ',' + f(botAt(P, x) - 1) + ' l3,4 l3,-4z" fill="' + finFill + '"/>';
        }
      }
    }

    defs = '<clipPath id="' + k + '"><path d="' + clipShape + '"/></clipPath>';
    if (lit) {
      defs += '<linearGradient id="g' + k + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col.back + '"/><stop offset=".5" stop-color="' + col.mid + '"/><stop offset="1" stop-color="' + col.belly + '"/></linearGradient>';
    }

    let inner = '<path d="' + body + '" fill="' + (lit ? "url(#g" + k + ")" : ink) + '" stroke="' + (lit ? "rgba(40,28,12,.45)" : ink) + '" stroke-width="1.2" stroke-linejoin="round"/>';

    if (lit) {
      inner += patternSVG(sp, sp.body && !sp.ribbon ? sp.body : null, k);
      // 侧线
      if (!sp.flat && !sp.ribbon) inner += '<path d="M' + (sp.eel || sp.conger ? 60 : 62) + ',64 C100,60 140,61 ' + (sp.eel || sp.conger ? 180 : 160) + ',66" stroke="rgba(40,30,10,.22)" stroke-width="1" fill="none" clip-path="url(#' + k + ')"/>';
      // 胸鳍 / 腹鳍
      if (!sp.eel && !sp.conger && !sp.ribbon) {
        if (sp.flat) {
          // flatfish has no visible pectoral on the eyed side worth drawing
        } else {
          const P = sp.body;
          const px = P.xn + 30, py = (P.yn + botAt(P, px)) / 2 + 2;
          inner += '<path d="M' + px + ',' + f(py) + ' q14,4 20,16 q-14,-2 -22,-8z" fill="' + col.fin + '" fill-opacity=".85" stroke="rgba(30,20,10,.3)" stroke-width=".8"/>';
          if (!sp.noPelvic) {
            const vx = P.xn + 44, vy = botAt(P, vx) - 2;
            inner += '<path d="M' + vx + ',' + f(vy) + ' q6,10 16,12 q-10,-12 -12,-14z" fill="' + col.fin + '" fill-opacity=".85" stroke="rgba(30,20,10,.3)" stroke-width=".8"/>';
          }
        }
      }
      // 鳃盖
      if (!sp.ribbon) {
        const gx = sp.flat ? 76 : (sp.eel || sp.conger ? 56 : sp.body.xn + 26);
        inner += '<path d="M' + gx + ',46 Q' + (gx + 8) + ',66 ' + gx + ',90" stroke="rgba(40,28,12,.35)" stroke-width="1.2" fill="none" clip-path="url(#' + k + ')"/>';
      }
      // 嘴
      const m = sp.mouth;
      if (sp.flat) inner += '<path d="M36,70 q6,4 12,2" stroke="#3a2a18" stroke-width="1.4" fill="none"/>';
      else if (sp.ribbon) inner += '<path d="M22,68 L40,66 M22,69 L40,72" stroke="#3a2a18" stroke-width="1.3" fill="none"/>';
      else if (sp.eel) inner += '<path d="M24,71 L38,71" stroke="#3a2a18" stroke-width="1.3"/>';
      else if (sp.conger) { inner += '<path d="M20,69 L44,66" stroke="#3a2a18" stroke-width="1.4"/><path d="M24,69 l2,3 l2,-3 l2,3 l2,-3 l2,3 l2,-3" stroke="#fff" stroke-width="1" fill="none"/>'; }
      else if (m === "up") inner += '<path d="M' + sp.body.xn + ',' + (sp.body.yn - 1) + ' l8,-6" stroke="' + (sp.lips || "#3a2a18") + '" stroke-width="1.8" fill="none"/>';
      else if (m === "big") inner += '<path d="M' + sp.body.xn + ',' + (sp.body.yn + 1) + ' q8,2 16,-3" stroke="' + (sp.lips || "#3a2a18") + '" stroke-width="2" fill="none"/>';
      else if (m === "wide") inner += '<path d="M' + sp.body.xn + ',' + (sp.body.yn - 4) + ' q-2,6 2,11" stroke="#3a2a18" stroke-width="2" fill="none"/>';
      else inner += '<path d="M' + sp.body.xn + ',' + (sp.body.yn + 1) + ' q4,2 8,0" stroke="' + (sp.lips || "#3a2a18") + '" stroke-width="1.6" fill="none"/>';
      // 须
      (sp.barbels || []).forEach((b) => { inner += '<path d="M' + b[0] + ',' + b[1] + ' Q' + f((b[0] + b[2]) / 2 - 2) + ',' + f((b[1] + b[3]) / 2 + 3) + ' ' + b[2] + ',' + b[3] + '" stroke="#3a2a18" stroke-width="1.4" fill="none" stroke-linecap="round"/>'; });
      // 眼
      const e = sp.eye;
      inner += '<circle cx="' + e[0] + '" cy="' + e[1] + '" r="' + e[2] + '" fill="#f7f1dc" stroke="#2a2018" stroke-width="1"/>';
      inner += '<circle cx="' + (e[0] - 0.4) + '" cy="' + e[1] + '" r="' + f(e[2] * 0.55) + '" fill="#1c1712"/>';
      inner += '<circle cx="' + (e[0] - 1.2) + '" cy="' + (e[1] - 1.2) + '" r="' + f(e[2] * 0.2) + '" fill="#fff"/>';
      if (sp.flat) {
        inner += '<circle cx="' + e[0] + '" cy="' + (e[1] + 14) + '" r="' + e[2] + '" fill="#f7f1dc" stroke="#2a2018" stroke-width="1"/>';
        inner += '<circle cx="' + (e[0] - 0.4) + '" cy="' + (e[1] + 14) + '" r="' + f(e[2] * 0.55) + '" fill="#1c1712"/>';
      }
      if (sp.flat === "round") {
        for (let i = 0; i < 14; i++) { const a = i * 2.4; inner += '<circle cx="' + f(110 + Math.cos(a) * (18 + (i % 4) * 9)) + '" cy="' + f(68 + Math.sin(a) * (16 + (i % 3) * 10)) + '" r="2.2" fill="rgba(240,232,210,.7)" stroke="rgba(40,30,10,.3)" stroke-width=".6"/>'; }
      }
      if (sp.flat === "oval") {
        for (let i = 0; i < 16; i++) { const a = i * 1.9; inner += '<circle cx="' + f(112 + Math.cos(a) * (16 + (i % 4) * 10)) + '" cy="' + f(68 + Math.sin(a) * (10 + (i % 3) * 7)) + '" r="2.4" fill="rgba(50,35,15,.28)"/>'; }
      }
    } else {
      // 剪影：须也画出来，便于分辨
      (sp.barbels || []).forEach((b) => { parts += '<path d="M' + b[0] + ',' + b[1] + ' Q' + f((b[0] + b[2]) / 2 - 2) + ',' + f((b[1] + b[3]) / 2 + 3) + ' ' + b[2] + ',' + b[3] + '" stroke="' + ink + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>'; });
    }

    return '<svg class="fish-svg' + (lit ? " lit" : " sil") + '" viewBox="0 0 220 134" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + (lit ? sp.name : "未点亮的鱼") + '"><defs>' + defs + '</defs>' + parts + inner + '</svg>';
  }

  window.YUCE_SPECIES = SPECIES;
  window.yuceFishSVG = svg;
})();
