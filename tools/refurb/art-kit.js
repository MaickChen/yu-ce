// 鱼册 · 统一像素堆叠美术精修工具包 (art-kit.js)
// 为 5 个并行精修批次提供统一画风标准：
//   - 柔和自然的背腹色彩渐变与去饱和高质感调色
//   - 真实鱼鳞/斑点/条纹抖动纹理
//   - 克制统一的像素眼睛画法（绝不夸张大白眼）
//   - 自然收尖的鳍部边缘与鳍条纹理
//   - 严格 15–30 层约束与 0 空洞检查器
//   - 统一的 5 批次覆盖模块加载与合并机制
"use strict";

const fs = require("fs");
const path = require("path");
const rootDir = path.join(__dirname, "..", "..");
const Stack = require(path.join(rootDir, "sprite-stack.js"));

const BATCH_FILES = [
  "batch-1-overrides.js",
  "batch-2-overrides.js",
  "batch-3-overrides.js",
  "batch-4-overrides.js",
  "batch-5-overrides.js",
];

// ---------- 色彩工具 ----------
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

function hexToRgb(hex) {
  const h = String(hex).replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function rgbToHex(r, g, b) {
  return "#" + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("");
}

function mixColor(hexA, hexB, t) {
  const a = hexToRgb(hexA), b = hexToRgb(hexB);
  const k = clamp(t, 0, 1);
  return rgbToHex(
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k
  );
}

function shadeColor(hex, factor) {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r * factor, g * factor, b * factor);
}

/**
 * 柔和背腹三段渐变（zNorm: 0=腹底, 0.5=体侧中线, 1=背脊）
 */
function dorsalVentralColor(backHex, midHex, bellyHex, zNorm) {
  const t = clamp(zNorm, 0, 1);
  if (t >= 0.52) return mixColor(midHex, backHex, Math.pow((t - 0.52) / 0.48, 0.85));
  return mixColor(bellyHex, midHex, Math.pow(t / 0.52, 0.9));
}

/**
 * 自动构建干净的调色板，支持按语义名注册颜色，自动分配合法单字符 key（避开 '.' 和数字）
 */
const PALETTE_CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ!@#$%^&*()-_=+[]{}|;:<>?/";

class PaletteBuilder {
  constructor() {
    this.map = {};       // char -> hex
    this.hexToCh = {};   // hex(lower) -> char
    this.named = {};     // semanticName -> char
    this.nextIdx = 0;
  }

  add(hex, name) {
    if (!hex) return ".";
    const norm = String(hex).toLowerCase();
    let ch = this.hexToCh[norm];
    if (!ch) {
      if (this.nextIdx >= PALETTE_CHARS.length) {
        // 超出上限时回退到最近色
        ch = this.findNearest(norm);
      } else {
        ch = PALETTE_CHARS[this.nextIdx++];
        this.map[ch] = norm;
        this.hexToCh[norm] = ch;
      }
    }
    if (name) this.named[name] = ch;
    return ch;
  }

  addGradient(prefix, backHex, midHex, bellyHex, steps = 5) {
    const chars = [];
    for (let i = 0; i < steps; i++) {
      const zNorm = steps > 1 ? i / (steps - 1) : 0.5;
      const hex = dorsalVentralColor(backHex, midHex, bellyHex, zNorm);
      chars.push(this.add(hex, prefix + "_" + i));
    }
    return chars;
  }

  findNearest(hex) {
    const [r, g, b] = hexToRgb(hex);
    let bestCh = "a", bestD = Infinity;
    for (const [ch, h] of Object.entries(this.map)) {
      const [rr, gg, bb] = hexToRgb(h);
      const d = (r - rr) ** 2 + (g - gg) ** 2 + (b - bb) ** 2;
      if (d < bestD) { bestD = d; bestCh = ch; }
    }
    return bestCh;
  }

  get(name) { return this.named[name] || "."; }
  toObject() { return Object.assign({}, this.map); }
}

// ---------- 确定性伪随机（用于自然斑点/鱼鳞抖动） ----------
function hash3(x, y, z, seed = 1337) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + seed * 1597334677) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

// ---------- 3D 体素画布（统一精修建模器） ----------
class VoxelCanvas {
  constructor(width, height, layers, opts = {}) {
    if (!Number.isInteger(layers) || layers < 15 || layers > 30) {
      throw new Error("VoxelCanvas: layers 必须是 15–30 的整数，收到 " + layers);
    }
    this.width = width;
    this.height = height;
    this.layers = layers;
    this.layerStep = opts.layerStep != null ? opts.layerStep : 1.0;
    this.palette = new PaletteBuilder();
    this.grid = Array.from({ length: layers }, () =>
      Array.from({ length: height }, () => new Array(width).fill("."))
    );
  }

  inBounds(x, y, z) {
    return x >= 0 && x < this.width && y >= 0 && y < this.height && z >= 0 && z < this.layers;
  }

  set(x, y, z, ch) {
    const ix = Math.round(x), iy = Math.round(y), iz = Math.round(z);
    if (!this.inBounds(ix, iy, iz)) return;
    if (ch && ch.startsWith && ch.startsWith("#")) ch = this.palette.add(ch);
    this.grid[iz][iy][ix] = ch || ".";
  }

  get(x, y, z) {
    const ix = Math.round(x), iy = Math.round(y), iz = Math.round(z);
    if (!this.inBounds(ix, iy, iz)) return ".";
    return this.grid[iz][iy][ix];
  }

  /**
   * 填充椭球（适合躯干、头部、壳体等立体部件）
   * colorFn: (x, y, z, nx, ny, nz) => char | hex
   */
  fillEllipsoid(cx, cy, cz, rx, ry, rz, colorFn) {
    const x0 = Math.max(0, Math.floor(cx - rx - 1));
    const x1 = Math.min(this.width - 1, Math.ceil(cx + rx + 1));
    const y0 = Math.max(0, Math.floor(cy - ry - 1));
    const y1 = Math.min(this.height - 1, Math.ceil(cy + ry + 1));
    const z0 = Math.max(0, Math.floor(cz - rz - 1));
    const z1 = Math.min(this.layers - 1, Math.ceil(cz + rz + 1));
    for (let z = z0; z <= z1; z++) {
      const nz = (z - cz) / Math.max(0.5, rz);
      for (let y = y0; y <= y1; y++) {
        const ny = (y - cy) / Math.max(0.5, ry);
        for (let x = x0; x <= x1; x++) {
          const nx = (x - cx) / Math.max(0.5, rx);
          if (nx * nx + ny * ny + nz * nz <= 1.0) {
            const c = typeof colorFn === "function" ? colorFn(x, y, z, nx, ny, nz) : colorFn;
            if (c && c !== ".") this.set(x, y, z, c);
          }
        }
      }
    }
  }

  /**
   * 柔和鱼鳞抖动纹理（仅替换已有实心体素的体侧区域）
   */
  applyScaleDither(xRange, zRange, altHex, density = 0.28, seed = 42) {
    const ch = altHex.startsWith("#") ? this.palette.add(altHex) : altHex;
    const [x0, x1] = xRange;
    const [z0, z1] = zRange;
    for (let z = Math.max(0, z0); z <= Math.min(this.layers - 1, z1); z++) {
      for (let y = 0; y < this.height; y++) {
        for (let x = Math.max(0, x0); x <= Math.min(this.width - 1, x1); x++) {
          if (this.grid[z][y][x] === ".") continue;
          // 仅作用于体表像素
          const isSurface =
            y === 0 || y === this.height - 1 ||
            this.grid[z][y - 1][x] === "." || this.grid[z][y + 1][x] === ".";
          if (!isSurface) continue;
          // 有序砖块式鱼鳞节奏 + 轻微随机
          const brick = ((x + (z % 2) * 2) % 3 === 0) && ((z % 2) === 0);
          if (brick && hash3(x, y, z, seed) < density * 2.2) {
            this.grid[z][y][x] = ch;
          }
        }
      }
    }
  }

  /**
   * 生物横斑 / 纵带（仅作用于实体体表）
   */
  applyBars(xPositions, halfWidth, zRange, colorHex, opts = {}) {
    const ch = colorHex.startsWith("#") ? this.palette.add(colorHex) : colorHex;
    const [z0, z1] = zRange;
    const slant = opts.slant || 0; // 每上升一层 x 偏移
    for (let z = Math.max(0, z0); z <= Math.min(this.layers - 1, z1); z++) {
      for (let y = 0; y < this.height; y++) {
        for (let x = 0; x < this.width; x++) {
          if (this.grid[z][y][x] === ".") continue;
          const isSurface =
            y === 0 || y === this.height - 1 ||
            this.grid[z][y - 1][x] === "." || this.grid[z][y + 1][x] === ".";
          if (!isSurface) continue;
          const xs = x - (z - z0) * slant;
          for (const bx of xPositions) {
            if (Math.abs(xs - bx) <= halfWidth) {
              this.grid[z][y][x] = ch;
              break;
            }
          }
        }
      }
    }
  }

  /**
   * 生物斑点（仅作用于实体体表）
   */
  applySpots(xRange, zRange, colorHex, density = 0.14, seed = 99) {
    const ch = colorHex.startsWith("#") ? this.palette.add(colorHex) : colorHex;
    const [x0, x1] = xRange;
    const [z0, z1] = zRange;
    for (let z = Math.max(0, z0); z <= Math.min(this.layers - 1, z1); z++) {
      for (let y = 0; y < this.height; y++) {
        for (let x = Math.max(0, x0); x <= Math.min(this.width - 1, x1); x++) {
          if (this.grid[z][y][x] === ".") continue;
          const isSurface =
            y === 0 || y === this.height - 1 ||
            this.grid[z][y - 1][x] === "." || this.grid[z][y + 1][x] === ".";
          if (!isSurface) continue;
          if (hash3(x, 0, z, seed) < density) {
            this.grid[z][y][x] = ch;
          }
        }
      }
    }
  }

  /**
   * 克制统一的像素眼睛画法（左右对称贴在头侧表面，不突兀不卡通）
   * cx: 眼睛 x，cz: 眼睛 z，opts: { pupilHex, irisHex, glintHex, size: 1|2 }
   */
  drawEye(cx, cz, opts = {}) {
    const pupilCh = this.palette.add(opts.pupilHex || "#181d22");
    const irisCh = opts.irisHex ? this.palette.add(opts.irisHex) : null;
    const glintCh = opts.glintHex ? this.palette.add(opts.glintHex) : this.palette.add("#eef4f8");
    const ix = Math.round(cx), iz = Math.round(cz);
    const size = opts.size || 1;

    // 找该 (ix, iz) 处的左右外表面 y
    let minY = this.height, maxY = -1;
    for (let y = 0; y < this.height; y++) {
      if (this.inBounds(ix, y, iz) && this.grid[iz][y][ix] !== ".") {
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    if (maxY < minY) return;

    const sides = [minY, maxY];
    for (const sy of sides) {
      if (irisCh) {
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (this.get(ix + dx, sy, iz + dz) !== ".") {
            this.set(ix + dx, sy, iz + dz, irisCh);
          }
        }
      }
      this.set(ix, sy, iz, pupilCh);
      if (size >= 2) {
        this.set(ix + 1, sy, iz, pupilCh);
        this.set(ix, sy, iz - 1, pupilCh);
        this.set(ix + 1, sy, iz - 1, glintCh);
      } else if (opts.glint !== false && this.get(ix + 1, sy, iz + 1) !== ".") {
        this.set(ix + 1, sy, iz + 1, glintCh);
      }
    }
  }

  /**
   * 自然收尖的背鳍 / 臀鳍 / 尾鳍绘制器（沿中轴 y=cy 薄片，带鳍基暗色与鳍尖柔和渐变）
   * profileFn(x) => { z0, z1 } (返回该 x 处的鳍起止层)
   */
  drawMidlineFin(x0, x1, cy, profileFn, baseHex, tipHex, opts = {}) {
    const baseCh = this.palette.add(baseHex);
    const midCh = this.palette.add(mixColor(baseHex, tipHex, 0.5));
    const tipCh = this.palette.add(tipHex);
    const rayHex = opts.rayHex || shadeColor(baseHex, 0.82);
    const rayCh = this.palette.add(rayHex);
    const rayStep = opts.rayStep || 3;

    for (let x = Math.round(x0); x <= Math.round(x1); x++) {
      const span = profileFn(x);
      if (!span) continue;
      const za = Math.max(0, Math.round(Math.min(span.z0, span.z1)));
      const zb = Math.min(this.layers - 1, Math.round(Math.max(span.z0, span.z1)));
      const h = Math.max(1, zb - za);
      for (let z = za; z <= zb; z++) {
        const t = opts.fromTop ? (zb - z) / h : (z - za) / h;
        let ch = t < 0.35 ? baseCh : t < 0.72 ? midCh : tipCh;
        if (rayStep > 0 && ((x - Math.round(x0)) % rayStep === 0) && t < 0.82) ch = rayCh;
        this.set(x, cy, z, ch);
        if (opts.thickBase && t < 0.25) {
          this.set(x, cy - 1, z, baseCh);
          this.set(x, cy + 1, z, baseCh);
        }
      }
    }
  }

  /**
   * 0 空洞检查与自动修补：每层检查被实心体素四面包围的内部透明空洞并就近填补
   */
  checkAndFixHoles() {
    let fixed = 0;
    const W = this.width, H = this.height;
    for (let z = 0; z < this.layers; z++) {
      const sl = this.grid[z];
      const visited = new Uint8Array(W * H);
      const queue = [];
      const push = (x, y) => {
        if (x < 0 || y < 0 || x >= W || y >= H) return;
        const k = y * W + x;
        if (visited[k] || sl[y][x] !== ".") return;
        visited[k] = 1;
        queue.push(k);
      };
      for (let x = 0; x < W; x++) { push(x, 0); push(x, H - 1); }
      for (let y = 0; y < H; y++) { push(0, y); push(W - 1, y); }
      while (queue.length) {
        const k = queue.pop();
        const x = k % W, y = (k - x) / W;
        push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
      }
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (sl[y][x] === "." && !visited[y * W + x]) {
            const fillCh =
              (x > 0 && sl[y][x - 1] !== "." && sl[y][x - 1]) ||
              (x + 1 < W && sl[y][x + 1] !== "." && sl[y][x + 1]) ||
              (y > 0 && sl[y - 1][x] !== "." && sl[y - 1][x]) ||
              (y + 1 < H && sl[y + 1][x] !== "." && sl[y + 1][x]);
            if (fillCh) { sl[y][x] = fillCh; fixed++; }
          }
        }
      }
    }
    return fixed;
  }

  /**
   * 导出标准 yuce-sprite-stack 对象并立即执行校验
   */
  toStack(meta) {
    this.checkAndFixHoles();
    const slices = this.grid.map((sl) => sl.map((row) => row.join("")));
    const st = {
      format: "yuce-sprite-stack",
      id: meta.id,
      name: meta.name,
      category: meta.category || meta.water || "淡水",
      region: meta.region || "china",
      group: meta.group || "鱼类",
      layers: this.layers,
      width: this.width,
      height: this.height,
      palette: this.palette.toObject(),
      slices,
    };
    if (this.layerStep !== 1.0) st.layerStep = this.layerStep;
    if (meta.conservation) st.conservation = true;
    const errs = Stack.validate(st);
    if (errs.length) {
      throw new Error("Invalid stack for " + meta.id + ": " + errs.slice(0, 5).join("; "));
    }
    return st;
  }
}

/**
 * 读取并按顺序合并 5 个 batch-X-overrides.js
 */
function loadAllOverrides(dir = __dirname) {
  const metaOverrides = {};
  const stackOverrides = {};
  const locomotionOverrides = {};
  const stats = [];

  for (const file of BATCH_FILES) {
    const fullPath = path.join(dir, file);
    if (!fs.existsSync(fullPath)) {
      stats.push({ file, exists: false, meta: 0, stack: 0, locomotion: 0 });
      continue;
    }
    delete require.cache[require.resolve(fullPath)];
    const mod = require(fullPath) || {};
    const m = mod.metaOverrides || {};
    const s = mod.stackOverrides || {};
    const l = mod.locomotionOverrides || {};
    Object.assign(metaOverrides, m);
    Object.assign(stackOverrides, s);
    Object.assign(locomotionOverrides, l);
    stats.push({
      file,
      exists: true,
      meta: Object.keys(m).length,
      stack: Object.keys(s).length,
      locomotion: Object.keys(l).length,
    });
  }
  return { metaOverrides, stackOverrides, locomotionOverrides, stats };
}

module.exports = {
  BATCH_FILES,
  clamp,
  hexToRgb,
  rgbToHex,
  mixColor,
  shadeColor,
  dorsalVentralColor,
  PaletteBuilder,
  VoxelCanvas,
  hash3,
  loadAllOverrides,
};
