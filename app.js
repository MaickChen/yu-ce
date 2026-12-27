// 鱼册 · 交互逻辑。无后端、无识别服务，数据只存本机 localStorage。
(function () {
  const SPECIES = window.YUCE_SPECIES;
  const SVG = window.yuceFishSVG;
  const KEY = "yuce.v1";
  const TOTAL = SPECIES.length;
  const byId = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

  // 示例钓友：内置示例数据，不是真人
  // 按旧版 30 种时的比例，换算到现在的图鉴总数
  const SAMPLE_ANGLERS = [
    { name: "老码头", ratio: 21 / 30 },
    { name: "溪边阿婆", ratio: 14 / 30 },
    { name: "夜钓小陈", ratio: 9 / 30 },
    { name: "周末渔夫", ratio: 4 / 30 },
  ].map((a) => ({ name: a.name, lit: Math.max(1, Math.round(a.ratio * TOTAL)) }));

  const SAMPLES = [
    { file: "samples/sample-liyu.svg", label: "示例图 1" },
    { file: "samples/sample-jiyu.svg", label: "示例图 2" },
    { file: "samples/sample-heiyu.svg", label: "示例图 3" },
    { file: "samples/sample-daiyu.svg", label: "示例图 4" },
    { file: "samples/sample-dahuangyu.svg", label: "示例图 5" },
    { file: "samples/sample-guiyu.svg", label: "示例图 6" },
  ];

  const $ = (id) => document.getElementById(id);

  // ---------- 存储 ----------
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return { catches: [] };
      const d = JSON.parse(raw);
      if (!d || !Array.isArray(d.catches)) return { catches: [] };
      d.catches = d.catches.filter((c) => c && byId[c.speciesId]);
      return d;
    } catch (e) { return { catches: [] }; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
    catch (e) { toast("保存失败：浏览器存储空间不足"); return false; }
  }
  let state = load();

  function litSet() { return new Set(state.catches.map((c) => c.speciesId)); }

  // ---------- 工具 ----------
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function fmtJin(v) { return v < 1 ? v.toFixed(2).replace(/0$/, "") : v.toFixed(1); }
  function fmtTime(ts) {
    const d = new Date(ts);
    const p = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "年" + (d.getMonth() + 1) + "月" + d.getDate() + "日 " + p(d.getHours()) + ":" + p(d.getMinutes());
  }
  let toastTimer;
  function toast(msg) {
    const t = $("toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  // ---------- 进度 ----------
  function renderProgress() {
    const lit = litSet();
    $("litCount").textContent = lit.size;
    $("totalCount").textContent = TOTAL;
    const pct = Math.round((lit.size / TOTAL) * 100);
    $("pctText").textContent = pct + "%";
    $("barFill").style.width = pct + "%";
    const missing = SPECIES.filter((s) => !lit.has(s.id)).map((s) => s.name);
    const el = $("missingText");
    if (!missing.length) el.innerHTML = "<b>全部点亮</b>，空军一号图鉴集齐了。";
    else if (!lit.size) el.innerHTML = "还差 <b>" + missing.length + "</b> 条：" + missing.slice(0, 6).join("、") + " 等，去拍第一条吧。";
    else el.innerHTML = "还差 <b>" + missing.length + "</b> 条：" + missing.slice(0, 6).join("、") + (missing.length > 6 ? " 等" : "");
  }

  // ---------- 图鉴 ----------
  let filter = "all";
  let groupFilter = "all";
  let regionFilter = "all";
  let bookQuery = "";
  let freshId = null;
  let bookIO = null;
  function mountLazyArt(el) {
    if (!el || el.dataset.done) return;
    el.dataset.done = "1";
    el.innerHTML = SVG(el.dataset.sid, el.dataset.lit === "1");
  }
  function renderBook() {
    const lit = litSet();
    const counts = {};
    state.catches.forEach((c) => { counts[c.speciesId] = (counts[c.speciesId] || 0) + 1; });
    const q = bookQuery.trim().toLowerCase();
    const list = SPECIES.map((s, i) => ({ s, i })).filter(({ s }) => {
      if (groupFilter !== "all" && (s.group || "鱼类") !== groupFilter) return false;
      if (regionFilter === "conservation") { if (!s.conservation) return false; }
      else if (regionFilter !== "all" && (s.region || "china") !== regionFilter) return false;
      if (q && !s.name.toLowerCase().includes(q) && !s.id.toLowerCase().includes(q)) return false;
      if (filter === "lit") return lit.has(s.id);
      if (filter === "missing") return !lit.has(s.id);
      if (filter === "fresh") return s.water === "淡水";
      if (filter === "estuary") return s.water === "河口";
      if (filter === "sea") return s.water === "近海";
      if (filter === "offshore") return s.water === "远海";
      return true;
    });
    const grid = $("grid");
    if (bookIO) bookIO.disconnect();
    if (!list.length) { grid.innerHTML = '<div class="empty" style="grid-column:1/-1">这里还没有鱼</div>'; return; }
    grid.innerHTML = list.map(({ s, i }, idx) => {
      const on = lit.has(s.id);
      const eager = idx < 18;
      const regTag = s.region === "global" ? "全球" : "国内";
      return '<button class="slot ' + (on ? "lit" : "locked") + (freshId === s.id ? " fresh" : "") + '" data-id="' + s.id + '">' +
        '<span class="no">' + String(i + 1).padStart(3, "0") + "</span>" +
        (on ? '<span class="stamp">获</span>' : (s.conservation ? '<span class="cons-dot">科普</span>' : "")) +
        '<div class="art" data-sid="' + s.id + '" data-lit="' + (on ? "1" : "0") + '"' + (eager ? ' data-done="1">' + SVG(s.id, on) : '>') + "</div>" +
        '<div class="nm">' + s.name + "</div>" +
        '<div class="sub">' + (on ? "已记录 " + counts[s.id] + " 次" : regTag + " · " + s.water) + "</div>" +
        "</button>";
    }).join("");
    if (typeof IntersectionObserver !== "undefined") {
      bookIO = new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (e.isIntersecting) { mountLazyArt(e.target); bookIO.unobserve(e.target); }
        }
      }, { rootMargin: "260px" });
      grid.querySelectorAll(".art:not([data-done])").forEach((el) => bookIO.observe(el));
    } else {
      grid.querySelectorAll(".art:not([data-done])").forEach(mountLazyArt);
    }
  }

  function openDetail(id) {
    const s = byId[id];
    const recs = state.catches.filter((c) => c.speciesId === id);
    const on = recs.length > 0;
    const best = recs.reduce((m, c) => (!m || c.lenCm > m.lenCm ? c : m), null);
    const stObj = window.YUCE_STACK_BY_ID && window.YUCE_STACK_BY_ID[id];
    $("detailSheet").innerHTML =
      '<div class="art" id="detailArt">' + (stObj ? '<canvas class="detail-canvas" id="detailCanvas" width="320" height="220"></canvas><div class="spin-tip">左右拖动旋转 · ' + stObj.layers + ' 层切片（' + stObj.width + '×' + stObj.height + '）</div>' : SVG(id, on)) + "</div>" +
      '<h2 style="text-align:center">' + s.name + "</h2>" +
      (s.conservation ? '<div style="text-align:center"><span class="badge-cons">科普观赏 · 保护物种（非垂钓渔获）</span></div>' : "") +
      "<dl>" +
      "<dt>状态</dt><dd>" + (on ? "已点亮" : "未点亮，还差这一条") + "</dd>" +
      "<dt>大类</dt><dd>" + (s.group || "鱼类") + " · " + (s.region === "global" ? "全球" : "国内") + "</dd>" +
      (on ? "<dt>水域</dt><dd>" + s.water + "</dd><dt>特征</dt><dd>" + esc(s.hint) + "</dd>" : "<dt>水域</dt><dd>" + s.water + "</dd><dt>线索</dt><dd>" + esc(s.hint) + "</dd>") +
      "<dt>常见体长</dt><dd>" + s.len[0] + "–" + s.len[1] + " 厘米</dd>" +
      "<dt>常见体重</dt><dd>" + fmtJin(s.jin[0]) + "–" + fmtJin(s.jin[1]) + " 斤</dd>" +
      (best ? "<dt>我的最大</dt><dd>估算 " + best.lenCm + " 厘米 · " + fmtJin(best.jin) + " 斤</dd><dt>记录次数</dt><dd>" + recs.length + " 次</dd><dt>首次记录</dt><dd>" + fmtTime(Math.min(...recs.map((r) => r.at))) + "</dd>" : "") +
      "</dl>" +
      '<div class="actions"><a class="btn ghost" href="stack-preview.html#' + id + '" style="text-decoration:none;text-align:center">看切片</a><button class="btn block" id="btnDetailClose">关闭</button>' +
      (on ? "" : '<button class="btn primary" id="btnDetailShoot">去拍一条</button>') + "</div>";
    $("detailMask").hidden = false;
    $("btnDetailClose").onclick = () => { $("detailMask").hidden = true; };
    const b = $("btnDetailShoot");
    if (b) b.onclick = () => { $("detailMask").hidden = true; showTab("shoot"); };
    const cv = $("detailCanvas");
    if (cv && stObj && window.YuceStack) {
      const isFlat = !!(window.YUCE_TOP_PITCH_IDS && window.YUCE_TOP_PITCH_IDS[id]);
      let yaw = isFlat ? 26 : 22, pitch = isFlat ? 44 : 28, drag = false, lx = 0;
      const draw = () => window.YuceStack.drawFramed(cv, stObj, { yaw, pitch, silhouette: !on });
      draw();
      cv.addEventListener("pointerdown", (e) => { drag = true; lx = e.clientX; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener("pointermove", (e) => { if (!drag) return; yaw = (yaw + (e.clientX - lx) * 1.2 + 360) % 360; lx = e.clientX; draw(); });
      cv.addEventListener("pointerup", () => { drag = false; });
    }
  }

  // ---------- 拍鱼 / 确认 ----------
  let pending = null; // { photo, sig, sample }
  let chosen = null;

  function resetShoot() {
    pending = null; chosen = null;
    $("finder").classList.remove("has");
    $("finder").innerHTML = SVG("liyu", false).replace("fish-svg", "fish-svg ph") + '<p id="finderHint">拍一条鱼，或从相册选一张</p>';
    $("confirmBox").hidden = true;
    $("resultBox").hidden = true;
    $("samplesBox").hidden = false;
    $("allPick").hidden = true;
  }

  // 读取图片，压缩成小图存档，并统计颜色
  function processImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        try {
          const max = 640;
          const sc = Math.min(1, max / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
          const w = Math.max(1, Math.round((img.naturalWidth || img.width) * sc));
          const h = Math.max(1, Math.round((img.naturalHeight || img.height) * sc));
          const cv = document.createElement("canvas");
          cv.width = w; cv.height = h;
          const ctx = cv.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          const photo = cv.toDataURL("image/jpeg", 0.72);
          // 颜色统计：缩小到 32px，忽略接近白/浅灰的背景
          const s = document.createElement("canvas");
          s.width = 32; s.height = 32;
          const sx = s.getContext("2d");
          sx.drawImage(img, 0, 0, 32, 32);
          const d = sx.getImageData(0, 0, 32, 32).data;
          let r = 0, g = 0, b = 0, n = 0, sig = 0;
          for (let i = 0; i < d.length; i += 4) {
            const R = d[i], G = d[i + 1], B = d[i + 2];
            sig = (sig * 31 + R + G * 3 + B * 7) >>> 0;
            const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
            if (mx > 225 && mx - mn < 22) continue; // 浅色背景
            r += R; g += G; b += B; n++;
          }
          if (!n) { r = g = b = 128; n = 1; }
          resolve({ photo, color: { r: r / n, g: g / n, b: b / n }, sig: String(sig) + "-" + w + "x" + h });
        } catch (e) { reject(e); }
      };
      img.onerror = () => reject(new Error("图片读取失败"));
      img.src = src;
    });
  }

  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let h = 0, s = 0; const l = (mx + mn) / 2;
    if (mx !== mn) {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h, s, l };
  }

  // 每种鱼的代表色（用于按颜色排参考候选，不是识别）
  function speciesHue(s) {
    const st = window.YUCE_STACK_BY_ID && window.YUCE_STACK_BY_ID[s.id];
    const rawHex = (s.colors && s.colors.mid) || (st && st.palette && (st.palette.M || st.palette.m || st.palette.L || st.palette.B)) || "#8fa0a8";
    const hex = rawHex.replace("#", "");
    return rgb2hsl(parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16));
  }

  function candidates(color, sig) {
    const p = rgb2hsl(color.r, color.g, color.b);
    const scored = SPECIES.map((s) => {
      const c = speciesHue(s);
      let dh = Math.abs(p.h - c.h); if (dh > 180) dh = 360 - dh;
      let score;
      if (p.s < 0.12) score = (1 - c.s) * 2 - Math.abs(p.l - c.l); // 灰白：偏银白的鱼
      else score = -(dh / 60) - Math.abs(p.l - c.l) * 1.2 - Math.abs(p.s - c.s) * 0.5;
      // 同一张图结果稳定，不同图略有变化
      score += ((hashStr(sig + s.id) % 1000) / 1000) * 0.15;
      return { s, score };
    }).sort((a, b) => b.score - a.score);
    return scored.slice(0, 4).map((x) => x.s);
  }

  function estimate(speciesId, sig) {
    const s = byId[speciesId];
    const h = hashStr(sig + "|" + speciesId) / 4294967295;
    const t = 0.2 + h * 0.6; // 取常见范围中间一段
    const len = s.len[0] + (s.len[1] - s.len[0]) * t;
    const k = Math.pow((len - s.len[0]) / (s.len[1] - s.len[0]), 1.6);
    const jin = s.jin[0] + (s.jin[1] - s.jin[0]) * (0.15 + k * 0.7);
    return { lenCm: Math.round(len), jin: jin < 1 ? Math.round(jin * 100) / 100 : Math.round(jin * 10) / 10 };
  }

  function showPending(info, isSample) {
    pending = { photo: info.photo, sig: info.sig, sample: !!isSample };
    chosen = null;
    $("resultBox").hidden = true;
    $("finder").classList.add("has");
    $("finder").innerHTML = '<img alt="待确认的鱼照片" src="' + info.photo + '">';
    $("samplesBox").hidden = true;
    const cands = candidates(info.color, info.sig);
    $("cands").innerHTML = cands.map((s) =>
      '<button class="cand" data-id="' + s.id + '"><span class="art">' + SVG(s.id, true) + '</span><span><span class="t">' + s.name + '</span><br><span class="s">' + (s.conservation ? "科普保护 · " : "") + s.water + "</span></span></button>"
    ).join("");
    $("allPick").hidden = true;
    $("btnMore").textContent = "改选其他鱼种";
    $("estLen").textContent = "—"; $("estJin").textContent = "—";
    $("btnSave").disabled = true;
    $("confirmBox").hidden = false;
    $("confirmBox").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function choose(id) {
    chosen = id;
    document.querySelectorAll(".cand").forEach((b) => b.classList.toggle("on", b.dataset.id === id));
    document.querySelectorAll("#allPick button").forEach((b) => b.classList.toggle("on", b.dataset.id === id));
    const e = estimate(id, pending.sig);
    $("estLen").textContent = e.lenCm;
    $("estJin").textContent = fmtJin(e.jin);
    $("btnSave").disabled = false;
  }

  function renderAllPick() {
    $("allPick").innerHTML = SPECIES.map((s) => '<button data-id="' + s.id + '">' + SVG(s.id, true) + s.name + "</button>").join("");
  }

  async function onFile(input) {
    const file = input.files && input.files[0];
    input.value = "";
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
      const info = await processImage(url);
      showPending(info, false);
    } catch (e) {
      toast("这张图片读不出来，换一张试试");
    } finally { URL.revokeObjectURL(url); }
  }

  async function onSample(file) {
    try {
      const info = await processImage(file);
      showPending(info, true);
    } catch (e) { toast("示例图加载失败"); }
  }

  function saveCatch() {
    if (!pending || !chosen) return;
    const wasLit = litSet().has(chosen);
    const e = estimate(chosen, pending.sig);
    state.catches.unshift({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      speciesId: chosen, photo: pending.photo, lenCm: e.lenCm, jin: e.jin, at: Date.now(), sample: pending.sample,
    });
    save();
    const s = byId[chosen];
    freshId = wasLit ? null : chosen;
    $("confirmBox").hidden = true;
    $("resultTag").textContent = s.conservation ? "科普观赏 · 保护物种" : (wasLit ? "再记一条" : "新点亮");
    $("resultArt").innerHTML = SVG(chosen, true);
    $("resultName").textContent = s.name;
    const lit = litSet().size;
    $("resultMeta").textContent = "估算 " + e.lenCm + " 厘米 · " + fmtJin(e.jin) + " 斤　｜　已点亮 " + lit + " / " + TOTAL;
    $("resultBox").hidden = false;
    renderProgress(); renderBook(); renderLog(); renderRank();
    $("resultBox").scrollIntoView({ behavior: "smooth", block: "center" });
  }

  // ---------- 渔获 ----------
  function renderLog() {
    const el = $("logList");
    if (!state.catches.length) {
      el.innerHTML = '<div class="empty">' + SVG("liyu", false) + "<p>还没有渔获记录。<br>拍一条鱼，确认鱼种后会记在这里。</p></div>";
      return;
    }
    el.innerHTML = state.catches.map((c) => {
      const s = byId[c.speciesId];
      return '<div class="entry"><div class="thumb" aria-hidden="true">' + SVG(c.speciesId, true) + '</div><div class="info">' +
        '<div class="n">' + s.name + (c.sample ? '<span class="badge-sample">示例图</span>' : "") + "</div>" +
        '<div class="m">估算 ' + c.lenCm + " 厘米 · " + fmtJin(c.jin) + " 斤</div>" +
        '<div class="t">' + fmtTime(c.at) + "</div></div></div>";
    }).join("");
  }

  // ---------- 排行 ----------
  function renderRank() {
    const lit = litSet().size;
    const rows = [{ name: "我", lit, me: true }].concat(SAMPLE_ANGLERS.map((a) => ({ ...a, sample: true })));
    rows.sort((a, b) => b.lit - a.lit || (a.me ? -1 : 1));
    $("rankList").innerHTML = rows.map((r, i) =>
      '<div class="rk' + (r.me ? " me" : "") + '"><div class="pos">' + (i + 1) + '</div><div><div class="who">' + r.name +
      (r.sample ? '<span class="badge-sample">示例</span>' : "") + "<small>图鉴完整度 " + Math.round((r.lit / TOTAL) * 100) + "%</small>" +
      '<div class="bar"><i style="width:' + (r.lit / TOTAL) * 100 + '%"></i></div></div></div>' +
      '<div class="cnt">' + r.lit + "<small> / " + TOTAL + "</small></div></div>"
    ).join("");
  }

  // ---------- 标签 ----------
  function showTab(tab) {
    ["shoot", "book", "log", "rank"].forEach((t) => { $("view-" + t).hidden = t !== tab; });
    document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
    if (tab === "book") { renderBook(); freshId = null; }
    window.scrollTo(0, 0);
  }

  // ---------- 示例图 ----------
  function renderSamples() {
    $("sampleStrip").innerHTML = SAMPLES.map((s) => '<button data-file="' + s.file + '"><img alt="' + s.label + '" src="' + s.file + '"><span>' + s.label + "</span></button>").join("");
  }

  // ---------- 事件 ----------
  $("tabs").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) showTab(b.dataset.tab); });
  $("btnCamera").onclick = () => $("inputCamera").click();
  $("btnAlbum").onclick = () => $("inputAlbum").click();
  $("inputCamera").onchange = (e) => onFile(e.target);
  $("inputAlbum").onchange = (e) => onFile(e.target);
  $("sampleStrip").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) onSample(b.dataset.file); });
  $("cands").addEventListener("click", (e) => { const b = e.target.closest(".cand"); if (b) choose(b.dataset.id); });
  $("btnMore").onclick = () => {
    const box = $("allPick");
    if (box.hidden) { renderAllPick(); box.hidden = false; if (chosen) choose(chosen); $("btnMore").textContent = "收起全部鱼种"; }
    else { box.hidden = true; $("btnMore").textContent = "改选其他鱼种"; }
  };
  $("allPick").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) choose(b.dataset.id); });
  $("btnSave").onclick = saveCatch;
  $("btnAgain").onclick = () => { resetShoot(); window.scrollTo(0, 0); };
  $("btnToBook").onclick = () => { showTab("book"); resetShoot(); };
  if ($("groupFilters")) $("groupFilters").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    groupFilter = b.dataset.group;
    document.querySelectorAll("#groupFilters button").forEach((x) => x.classList.toggle("on", x === b));
    renderBook();
  });
  if ($("regionFilters")) $("regionFilters").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    regionFilter = b.dataset.region;
    document.querySelectorAll("#regionFilters button").forEach((x) => x.classList.toggle("on", x === b));
    renderBook();
  });
  if ($("bookSearch")) $("bookSearch").addEventListener("input", (e) => { bookQuery = e.target.value; renderBook(); });
  $("filters").addEventListener("click", (e) => {
    const b = e.target.closest(".chip"); if (!b) return;
    filter = b.dataset.filter;
    document.querySelectorAll("#filters .chip").forEach((c) => c.classList.toggle("on", c === b));
    renderBook();
  });
  $("grid").addEventListener("click", (e) => { const b = e.target.closest(".slot"); if (b) openDetail(b.dataset.id); });
  $("detailMask").addEventListener("click", (e) => { if (e.target === $("detailMask")) $("detailMask").hidden = true; });

  $("btnSettings").onclick = () => {
    $("settingsStat").textContent = "当前：渔获 " + state.catches.length + " 条，已点亮 " + litSet().size + " / " + TOTAL + " 种。";
    $("settingsMask").hidden = false;
  };
  $("btnCloseSettings").onclick = () => { $("settingsMask").hidden = true; };
  $("settingsMask").addEventListener("click", (e) => { if (e.target === $("settingsMask")) $("settingsMask").hidden = true; });
  $("btnClear").onclick = () => { $("settingsMask").hidden = true; $("clearMask").hidden = false; };
  $("btnClearCancel").onclick = () => { $("clearMask").hidden = true; };
  $("btnClearOk").onclick = () => {
    state = { catches: [] };
    try { localStorage.removeItem(KEY); } catch (e) {}
    $("clearMask").hidden = true;
    freshId = null;
    resetShoot(); renderProgress(); renderBook(); renderLog(); renderRank();
    toast("已清空本机记录");
  };

  resetShoot();
  renderSamples();
  renderProgress();
  renderBook();
  renderLog();
  renderRank();
})();
