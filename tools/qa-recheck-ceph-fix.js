#!/usr/bin/env node
"use strict";
const fs = require("fs");
const path = require("path");
const kit = require("./fins/fin-kit.js");
const limbKit = require("./limbs/limb-kit.js");
const {
  clamp,
  mixColor,
  shadeColor,
  VoxelCanvas,
  hash3,
} = require("./refurb/art-kit.js");

const REPO = path.resolve(__dirname, "..");

function measureCore(slices, margin) {
  margin = margin || 4;
  const L = slices.length, H = slices[0].length, W = slices[0][0].length;
  let x0 = W, x1 = -1, y0 = H, y1 = -1, z0 = L, z1 = -1;
  for (let z = 0; z < L; z++) for (let y = 0; y < H; y++) {
    const row = slices[z][y];
    for (let x = 0; x < W; x++) if (row[x] !== ".") {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
  }
  return { x0, x1, y0, y1, z0, z1, cy: Math.round((y0 + y1) / 2), cx: Math.round((x0 + x1) / 2) };
}

function makeClubTentacleSeg(len, rRoot, clubR) {
  const pad = 1;
  const maxR = Math.ceil(Math.max(rRoot, clubR));
  const w = Math.ceil(len) + maxR * 2 + pad * 2;
  const h = maxR * 2 + 3 + pad * 2;
  const pivX = maxR + pad, pivY = Math.floor(h / 2);
  const tipX = pivX + Math.round(len);
  const g = limbKit.createGrid(w, h);
  limbKit.drawCapsule(g, pivX, pivY, tipX - Math.round(clubR), pivY, rRoot, rRoot * 0.7, "b", "c");
  limbKit.drawCapsule(g, tipX - Math.round(clubR * 0.3), pivY, tipX, pivY, clubR, clubR * 0.85, "d", "c");
  return {
    width: w, height: h, pivotX: pivX, pivotY: pivY, tipX, tipY: pivY,
    bendAmp: 0.42, phaseLag: 0.9, grid: g.map((r) => r.join("")),
  };
}

function fixYouyu(st, origSlices) {
  // Rebuild squid limbs: 6 arms + 2 feeding tentacles (same as build-all-limbs buildSquid)
  const W = st.width, H = st.height;
  const core = measureCore(origSlices, 5);
  const cy = core.cy;
  const zMid = Math.round((core.z0 + core.z1) / 2);
  const cutX = 47;
  st.slices = limbKit.filterSlices(origSlices, (x) => x <= cutX);
  st.layers = st.slices.length;
  st.height = st.slices[0].length;
  st.width = st.slices[0][0].length;
  const anchorX = cutX - 1.5;
  const pal = limbKit.deriveLimbPalette(st, {
    bodyColor: "#d68a98",
    hiColor: "#f0b8c2",
    dkColor: "#8c4a58",
    tipColor: "#f5d6dc",
  });
  const armL1 = 11, armL2 = 11, armR = 1.5;
  const feedL1 = 14, feedL2 = 15, feedR = 1.15, clubR = 1.9;
  const baseDir = 0;
  const parts = [];
  const armRest = [-0.88, -0.54, -0.18, 0.18, 0.54, 0.88];
  const armJet = [-0.14, -0.09, -0.03, 0.03, 0.09, 0.14];
  const armYs = [-3.6, -2.2, -0.8, 0.8, 2.2, 3.6];
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1;
    parts.push({
      id: "arm_" + i,
      kind: "tentacle",
      side,
      group: i % 2,
      anchorX: Number(anchorX.toFixed(1)),
      anchorY: Number((cy + armYs[i]).toFixed(1)),
      anchorZ: zMid + (i % 3 === 1 ? 1 : -1),
      restAngle: Number((baseDir + armRest[i]).toFixed(3)),
      jetAngle: Number((baseDir + armJet[i]).toFixed(3)),
      sweepAmp: 0.24,
      extendAmp: 0.08,
      phaseOffset: i * 0.72,
      segments: [
        limbKit.makeCapsuleSeg(armL1, armR, armR * 0.65, { ch: "a", edgeCh: "c" }),
        limbKit.makeCapsuleSeg(armL2, armR * 0.65, 0.6, { ch: "b", edgeCh: "c", tipDot: "d", bendAmp: 0.48, phaseLag: 0.95 }),
      ],
    });
  }
  for (const side of [-1, 1]) {
    parts.push({
      id: side < 0 ? "feed_l" : "feed_r",
      kind: "tentacle",
      side,
      group: side < 0 ? 0 : 1,
      anchorX: Number(anchorX.toFixed(1)),
      anchorY: Number((cy + side * 2.2).toFixed(1)),
      anchorZ: zMid,
      restAngle: Number((baseDir + side * 0.36).toFixed(3)),
      jetAngle: Number((baseDir + side * 0.04).toFixed(3)),
      sweepAmp: 0.28,
      extendAmp: 0.14,
      phaseOffset: side < 0 ? 0.4 : 2.1,
      segments: [
        limbKit.makeCapsuleSeg(feedL1, feedR, feedR * 0.72, { ch: "a", edgeCh: "c" }),
        makeClubTentacleSeg(feedL2, feedR * 0.72, clubR),
      ],
    });
  }
  st.limbs = { version: 1, mode: "squid", jetReverse: true, palette: pal, parts };
  // Keep existing translucent mantle fins if present
  return parts.length;
}

function rebuildLanhaiyan(st) {
  // Glaucus atlanticus: small flattened tapering body, 3 pairs of cerata, blue/silver,
  // floats upside-down near surface. Keep natural proportions (no squash).
  const W = 52, H = 28, L = 16;
  const vc = new VoxelCanvas(W, H, L, { layerStep: 0.95 });
  const cy = (H - 1) / 2;
  const cz = (L - 1) * 0.48;
  // Body along +X (head/foot at high X, tapering tail at low X), flattened in Z (dorsoventral)
  const xTail = 4, xHead = W - 5;
  for (let x = xTail; x <= xHead; x++) {
    const u = (x - xTail) / Math.max(1, xHead - xTail); // 0=tail tip, 1=head
    // Tapering fusiform: widest mid-front, narrow tail
    const prof = Math.pow(Math.sin(Math.pow(Math.min(1, u * 1.15), 0.85) * Math.PI), 0.7);
    const hy = Math.max(0.8, 3.2 * prof); // lateral half-width
    const hz = Math.max(0.6, 2.0 * prof); // flattened thickness
    for (let y = Math.floor(cy - hy); y <= Math.ceil(cy + hy); y++) {
      for (let z = Math.floor(cz - hz); z <= Math.ceil(cz + hz); z++) {
        const ny = (y - cy) / Math.max(0.5, hy);
        const nz = (z - cz) / Math.max(0.5, hz);
        if (ny * ny + nz * nz > 1) continue;
        // Upside-down Glaucus: "ventral" (sky-facing) bright silver-blue, "dorsal" (water-facing) deep blue
        // In our stack, higher Z is toward viewer/up in side view after projection — use z for countershading
        let col;
        if (nz > 0.15) col = mixColor("#d8eef8", "#7ec8f0", 0.35); // silver-blue up side
        else if (nz < -0.25) col = "#1a4a9c"; // deep blue down side
        else col = mixColor("#2a6fd0", "#5aa8e8", (nz + 0.25) / 0.4);
        // Midline stripe
        if (Math.abs(ny) < 0.18 && nz > 0) col = mixColor(col, "#f4fbff", 0.45);
        if (hash3(x, y, z, 5) < 0.06) col = shadeColor(col, 0.88);
        vc.set(x, y, z, col);
      }
    }
  }
  // Tiny head knob + dark eyes near head
  const headX = xHead - 1;
  vc.set(headX, Math.round(cy) - 1, Math.round(cz) + 1, "#142444");
  vc.set(headX, Math.round(cy) + 1, Math.round(cz) + 1, "#142444");
  vc.set(headX + 1, Math.round(cy), Math.round(cz) + 1, "#f4fbff");

  // Three pairs of finger-like cerata clusters along the body sides
  // Positions at ~25%, 50%, 72% body length; each cluster has 3-4 finger stubs
  const pairs = [
    { u: 0.28, len: 4.2, spread: 1.0 },
    { u: 0.50, len: 5.0, spread: 1.15 },
    { u: 0.72, len: 4.5, spread: 1.05 },
  ];
  for (const pair of pairs) {
    const bx = Math.round(xTail + (xHead - xTail) * pair.u);
    for (const side of [-1, 1]) {
      for (let f = 0; f < 4; f++) {
        const ang = side * (0.35 + f * 0.22) * pair.spread;
        const flen = pair.len * (0.75 + (f % 2) * 0.2);
        for (let t = 0; t <= flen; t += 0.45) {
          const fx = Math.round(bx - t * 0.15);
          const fy = Math.round(cy + side * (2.0 + t * Math.sin(Math.abs(ang))));
          const fz = Math.round(cz + Math.cos(ang) * (0.4 + t * 0.22) * (f < 2 ? 1 : -0.6));
          const tip = t > flen * 0.75;
          const col = tip ? "#f4fbff" : (fz >= cz ? "#5aa8e8" : "#1e5ab8");
          vc.set(fx, fy, fz, col);
          if (t < flen * 0.5) vc.set(fx, fy, fz + (fz >= cz ? 1 : -1), shadeColor(col, 0.9));
        }
      }
    }
  }

  const rebuilt = vc.toStack({
    id: "lanhaiyan",
    name: "蓝海燕",
    category: "近海",
    region: "global",
    group: "其它海洋",
  });
  st.width = rebuilt.width;
  st.height = rebuilt.height;
  st.layers = rebuilt.layers;
  st.palette = rebuilt.palette;
  st.slices = rebuilt.slices;
  st.layerStep = rebuilt.layerStep || 0.95;
  st.fins = { version: 1, palette: {}, dorsal: { style: "none", layers: [] }, caudal: { style: "none", layers: [] } };
  delete st.limbs;
}

function updateLocomotionOverrides(filePath, patch) {
  delete require.cache[require.resolve(filePath)];
  const OVERRIDES = require(filePath);
  for (const [id, ov] of Object.entries(patch)) {
    OVERRIDES[id] = Object.assign({}, OVERRIDES[id] || {}, ov);
  }
  const nl = String.fromCharCode(10);
  const q = String.fromCharCode(34);
  const body = [
    "// 鱼册 · 物种级运动模态与水层精细覆盖（供 swim-engine.js 读取）",
    "(function (root) {",
    "  " + q + "use strict" + q + ";",
    "  const OVERRIDES = " + JSON.stringify(OVERRIDES, null, 2) + ";",
    "  root.YUCE_LOCOMOTION_OVERRIDES = OVERRIDES;",
    "  if (typeof module !== " + q + "undefined" + q + " && module.exports) module.exports = OVERRIDES;",
    "})(typeof window !== " + q + "undefined" + q + " ? window : globalThis);",
    "",
  ].join(nl);
  fs.writeFileSync(filePath, body, "utf8");
}

function updateSpeciesExtraHint() {
  const file = path.join(REPO, "species-extra.js");
  let text = fs.readFileSync(file, "utf8");
  // Replace lanhaiyan entry fields via JSON-ish surgery inside the array
  const re = /\{"id":"lanhaiyan"[^}]+\}/;
  const m = text.match(re);
  if (!m) throw new Error("lanhaiyan entry not found in species-extra.js");
  const old = JSON.parse(m[0]);
  const next = Object.assign({}, old, {
    len: [2, 4],
    jin: [0.01, 0.05],
    hint: "大西洋海神海蛞蝓（蓝龙），体扁窄、三对指状角鳃，蓝银配色，腹面朝上漂浮于海面",
    group: "其它海洋",
  });
  text = text.replace(m[0], JSON.stringify(next));
  fs.writeFileSync(file, text, "utf8");
  return next;
}

function main() {
  const stackPath = path.join(REPO, "stack-data.js");
  delete require.cache[require.resolve(stackPath)];
  const stacks = require(stackPath);
  const byId = Object.fromEntries(stacks.map((s) => [s.id, s]));

  // youyu orig slices
  let origYouyu = null;
  const origAll = path.join(REPO, "tools/limbs/orig-all-limbs.json");
  const orig5 = path.join(REPO, "tools/limbs/orig-5.json");
  if (fs.existsSync(orig5)) {
    const j = JSON.parse(fs.readFileSync(orig5, "utf8"));
    if (j.youyu) origYouyu = j.youyu;
  }
  if (!origYouyu && fs.existsSync(origAll)) {
    const j = JSON.parse(fs.readFileSync(origAll, "utf8"));
    if (j.youyu) origYouyu = Array.isArray(j.youyu) ? j.youyu : j.youyu.slices;
  }
  if (!origYouyu) {
    // fallback: current slices (may already be trimmed)
    origYouyu = byId.youyu.slices.map((sl) => sl.slice());
  }
  const nArms = fixYouyu(byId.youyu, origYouyu);
  console.log("youyu arms", nArms);

  rebuildLanhaiyan(byId.lanhaiyan);
  console.log("lanhaiyan rebuilt", byId.lanhaiyan.width, byId.lanhaiyan.height, byId.lanhaiyan.layers);

  kit.writeCompactStackData(stackPath, stacks);

  updateLocomotionOverrides(path.join(REPO, "locomotion-overrides.js"), {
    lanhaiyan: {
      locomotion: "OTTER_SURFACE",
      waterLayer: "top",
      baseSpeed: 10,
      burstMult: 1.2,
      waveAmp: 0,
      verticalWaveAmp: 0,
    },
  });
  const hint = updateSpeciesExtraHint();
  console.log("species-extra lanhaiyan", hint);

  // Keep batch-4 overrides in sync for future refurb re-runs
  const batch4 = path.join(REPO, "tools/refurb/batch-4-others.js");
  if (fs.existsSync(batch4)) {
    let b = fs.readFileSync(batch4, "utf8");
    b = b.replace(/lanhaiyan: \{ lenCm: \[6, 10\] \}/, "lanhaiyan: { lenCm: [2, 4] }");
    b = b.replace(
      /lanhaiyan: \{ locomotion: "BENTHIC_CRAWL", waterLayer: "bottom" \}/,
      'lanhaiyan: { locomotion: "OTTER_SURFACE", waterLayer: "top", baseSpeed: 10 }'
    );
    fs.writeFileSync(batch4, b);
    console.log("batch-4-others.js meta/loco hints updated");
  }

  // marine-80-defs hint
  const m80 = path.join(REPO, "tools/marine-80-defs.js");
  if (fs.existsSync(m80)) {
    let t = fs.readFileSync(m80, "utf8");
    t = t.replace(
      /\{ id:"lanhaiyan", name:"蓝海燕", water:"近海", region:"china", group:"其它海洋", len:\[[^\]]+\], jin:\[[^\]]+\], hint:"[^"]+"/,
      '{ id:"lanhaiyan", name:"蓝海燕", water:"近海", region:"china", group:"其它海洋", len:[2,4], jin:[0.01,0.05], hint:"大西洋海神海蛞蝓（蓝龙），体扁窄、三对指状角鳃，蓝银配色，腹面朝上漂浮于海面"'
    );
    fs.writeFileSync(m80, t);
    console.log("marine-80-defs updated");
  }
}

main();
