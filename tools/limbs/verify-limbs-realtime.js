#!/usr/bin/env node
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("/home/box/sdk/playwright/node_modules/playwright");

const REPO = path.resolve(__dirname, "../..");
const OUT = "/workspace/yuce-shots/limbs-phase1";
fs.mkdirSync(OUT, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
};

function startServer() {
  return new Promise((resolve) => {
    const s = http.createServer((req, res) => {
      const p = path.join(REPO, (req.url || "/").split("?")[0]);
      if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" });
      fs.createReadStream(p).pipe(res);
    });
    s.listen(0, "127.0.0.1", () => resolve({ server: s, port: s.address().port }));
  });
}

function sampleAgents(page) {
  return page.evaluate(() => {
    const eng = window.YuceAquarium.engine;
    return eng.fish.map((f) => ({
      id: f.speciesId,
      name: f.name,
      state: f.state,
      speed: f.speed,
      limbPhase: f.limbPhase,
      limbJet: f.limbJet,
      frogKickTuck: f.frogKickTuck,
      frogKickExtend: f.frogKickExtend,
      x: f.x,
      y: f.y,
      yaw: f.yaw,
      vx: f.vx,
    }));
  });
}

async function main() {
  const { server, port } = await startServer();
  const browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-gpu-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"],
  });
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    await page.goto("http://127.0.0.1:" + port + "/aquarium.html?showcase=limbs", { waitUntil: "networkidle" });
    await page.waitForTimeout(600);
    await page.click("#btnToggleCtrl").catch(() => {});

    const ids = ["dazhaxie", "qingwa", "zhenshao", "youyu", "duixia"];
    const stats = {};
    for (const id of ids) {
      stats[id] = {
        phase0: null, phaseLast: null, phaseTravel: 0, prevPhase: null,
        jetMin: Infinity, jetMax: -Infinity,
        speedMin: Infinity, speedMax: -Infinity,
        tuckMin: Infinity, tuckMax: -Infinity,
        extMin: Infinity, extMax: -Infinity,
        states: new Set(),
      };
    }

    const frames = [];
    const crops = { crab: [], octo: [] };
    const t0 = Date.now();
    const shotAt = [0, 450, 900, 1350];
    let nextShot = 0;

    for (let i = 0; i <= 16; i++) {
      const rows = await sampleAgents(page);
      const elapsed = (Date.now() - t0) / 1000;
      for (const r of rows) {
        const s = stats[r.id];
        if (!s) continue;
        if (s.phase0 == null) s.phase0 = r.limbPhase;
        if (s.prevPhase != null) {
          let d = r.limbPhase - s.prevPhase;
          // unwrap modulo 400π
          const mod = Math.PI * 400;
          if (d < -mod / 2) d += mod;
          if (d > 0) s.phaseTravel += d;
        }
        s.prevPhase = r.limbPhase;
        s.phaseLast = r.limbPhase;
        s.jetMin = Math.min(s.jetMin, r.limbJet);
        s.jetMax = Math.max(s.jetMax, r.limbJet);
        s.speedMin = Math.min(s.speedMin, r.speed);
        s.speedMax = Math.max(s.speedMax, r.speed);
        s.tuckMin = Math.min(s.tuckMin, r.frogKickTuck);
        s.tuckMax = Math.max(s.tuckMax, r.frogKickTuck);
        s.extMin = Math.min(s.extMin, r.frogKickExtend);
        s.extMax = Math.max(s.extMax, r.frogKickExtend);
        s.states.add(r.state);
      }

      if (nextShot < shotAt.length && elapsed * 1000 >= shotAt[nextShot] - 30) {
        const buf = await page.screenshot();
        frames.push({ t: elapsed, buf, rows });
        nextShot++;
      }
      if (i < 16) await page.waitForTimeout(250);
    }

    const gl = await page.evaluate(() => ({
      renderer: window.YuceAquarium.renderer,
      drawCalls: window.YuceAquarium.glStats.drawCalls,
      fishCount: window.YuceAquarium.engine.fish.length,
    }));

    // composite 2x2
    const b64 = frames.map((f) => f.buf.toString("base64"));
    const labels = frames.map((f) => f.t.toFixed(2) + "s");
    const grid = await page.evaluate(async ({ b64, labels }) => {
      const imgs = await Promise.all(b64.map((b) => new Promise((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = rej;
        im.src = "data:image/png;base64," + b;
      })));
      const w = imgs[0].width, h = imgs[0].height;
      const c = document.createElement("canvas");
      c.width = w * 2;
      c.height = h * 2;
      const g = c.getContext("2d");
      imgs.forEach((im, i) => {
        const x = (i % 2) * w, y = Math.floor(i / 2) * h;
        g.drawImage(im, x, y);
        g.fillStyle = "rgba(8,24,36,0.72)";
        g.fillRect(x + 12, y + 12, 120, 32);
        g.fillStyle = "#eaf7ff";
        g.font = "20px sans-serif";
        g.fillText("t = " + labels[i], x + 22, y + 35);
      });
      return c.toDataURL("image/png").split(",")[1];
    }, { b64, labels });
    fs.writeFileSync(path.join(OUT, "realtime-4frames.png"), Buffer.from(grid, "base64"));

    // zoom crops of crab and octopus from the 4 live frames
    const cropGrid = await page.evaluate(async ({ b64, labels, framesMeta }) => {
      const imgs = await Promise.all(b64.map((b) => new Promise((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = rej;
        im.src = "data:image/png;base64," + b;
      })));
      const cw = 280, ch = 240;
      const c = document.createElement("canvas");
      c.width = cw * 4;
      c.height = ch * 2 + 36;
      const g = c.getContext("2d");
      g.fillStyle = "#0b2433";
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = "#eaf7ff";
      g.font = "18px sans-serif";
      g.fillText("上排：中华绒螯蟹实时连续帧    下排：真蛸实时连续帧（未手动改相位）", 16, 24);
      const rowsOf = ["dazhaxie", "zhenshao"];
      for (let r = 0; r < 2; r++) {
        for (let i = 0; i < imgs.length; i++) {
          const meta = framesMeta[i].find((x) => x.id === rowsOf[r]);
          const sx = Math.max(0, Math.min(imgs[i].width - cw, Math.round((meta ? meta.x : 400) - cw / 2)));
          const sy = Math.max(0, Math.min(imgs[i].height - ch, Math.round((meta ? meta.y : 300) - ch / 2)));
          g.drawImage(imgs[i], sx, sy, cw, ch, i * cw, 36 + r * ch, cw, ch);
          g.fillStyle = "rgba(8,24,36,0.7)";
          g.fillRect(i * cw + 8, 44 + r * ch, 90, 24);
          g.fillStyle = "#fff";
          g.font = "16px sans-serif";
          g.fillText(labels[i], i * cw + 14, 62 + r * ch);
        }
      }
      return c.toDataURL("image/png").split(",")[1];
    }, { b64, labels, framesMeta: frames.map((f) => f.rows) });
    fs.writeFileSync(path.join(OUT, "crab-octopus-realtime.png"), Buffer.from(cropGrid, "base64"));

    const report = {};
    for (const id of ids) {
      const s = stats[id];
      report[id] = {
        phaseTravel: +s.phaseTravel.toFixed(2),
        limbJet: [+s.jetMin.toFixed(3), +s.jetMax.toFixed(3)],
        speed: [+s.speedMin.toFixed(2), +s.speedMax.toFixed(2)],
        speedRatio: +(s.speedMax / Math.max(0.01, s.speedMin)).toFixed(2),
        tuck: [+s.tuckMin.toFixed(3), +s.tuckMax.toFixed(3)],
        extend: [+s.extMin.toFixed(3), +s.extMax.toFixed(3)],
        states: [...s.states],
      };
    }
    console.log(JSON.stringify({ gl, errors, report, frames: labels }, null, 2));

    const fails = [];
    if (!(report.dazhaxie.phaseTravel > 20)) fails.push("crab phase travel " + report.dazhaxie.phaseTravel);
    for (const id of ["zhenshao", "youyu"]) {
      if (!(report[id].limbJet[0] < 0.15 && report[id].limbJet[1] > 0.80)) fails.push(id + " jet range " + report[id].limbJet);
      if (!(report[id].speedRatio > 2.5)) fails.push(id + " speed ratio " + report[id].speedRatio);
    }
    if (!(report.qingwa.tuck[1] > 0.85 && report.qingwa.extend[1] > 0.85)) fails.push("frog kick " + JSON.stringify([report.qingwa.tuck, report.qingwa.extend]));
    if (!(gl.drawCalls === 5 && gl.fishCount === 5)) fails.push("draw calls " + JSON.stringify(gl));
    if (errors.length) fails.push("errors " + errors.join(" | "));
    console.log(fails.length ? "FAIL: " + fails.join("; ") : "ALL REALTIME ASSERTIONS PASSED");
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
