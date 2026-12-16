/* Policy window map: who holds each seat in 2027 (Congress, governors, state legislatures), how they score on AI safety
   (DC on AI, or a 3 for being on an AI safety bill), the AI bills in each state, and when each of 33 bill steps falls.
   Several colour-bys can be shown at once as bands. A state's 33 steps run along the timeline under the map.
   Data: policy-map-data.js, policy-map-geo.json, policy-map-people.json and policy-map-sld/<ST>.json (evidence/policy_window/map_*.py). */
(function () {
  "use strict";
  const D = window.POLICY_MAP;
  const $ = s => document.querySelector(s);
  const root = $("#atlas");
  if (!D || !root) return;
  const NS = "http://www.w3.org/2000/svg";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const DAY = 86400000;
  const ms = d => Date.parse(d + "T12:00:00Z");
  const days = (a, b) => Math.round((ms(b) - ms(a)) / DAY);
  const fmt = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) + (d.slice(0, 4) === "2027" ? "" : ", " + d.slice(0, 4));
  const inDays = n => n === 0 ? "today" : n === 1 ? "tomorrow" : "in " + n + " days";
  const PARTY = { D: "Democrat", R: "Republican", I: "Independent" };
  const KEYS = [4, 6, 8, 13];
  const CERT = { o: "Official", t: "Tentative", r: "Reported", p: "Projected from 2025", d: "From the state's rules", n: "No fixed deadline" };
  const SMALL = ["VT", "NH", "MA", "RI", "CT", "NJ", "DE", "MD", "DC"];
  const BINS = [[14, "Within 2 weeks"], [30, "Within 1 month"], [60, "Within 2 months"], [90, "Within 3 months"], [Infinity, "Later"]];
  const SHORT = ["Interim", "Drafting opens", "Prefiling opens", "Prefiling closes", "Session starts", "Drafting requests due", "Drafts approved",
    "Bills due", "First reading", "Referral", "Testimony", "Hearings", "Committee amendments", "Markup", "Committee votes", "Committee cutoff",
    "Fiscal review", "Fiscal cutoff", "Floor amendments", "Floor debate", "Floor vote", "Crossover", "Referral", "Hearings", "Committee cutoff",
    "Floor votes", "Conference", "Final passage", "Adjourns", "Governor acts", "Veto overrides", "Takes effect", "Rulemaking"];
  const PHASES = [["Before session", [1, 2, 3, 4, 5]], ["Drafting and filing", [6, 7, 8, 9, 10]], ["First committee", [11, 12, 13, 14, 15, 16, 17, 18]],
    ["First floor", [19, 20, 21, 22]], ["Second chamber", [23, 24, 25, 26, 27, 28, 29]], ["Governor and law", [30, 31, 32, 33]]];
  const OFFICE = { senate: "US Senate", house: "US House", governor: "Governor", ssen: "State senate", shouse: "State house" };
  const stepName = n => D.ms[n - 1];
  const isStepMode = m => /^s\d+$/.test(m);

  /* ---------- state ---------- */
  const params = new URLSearchParams(location.search);
  let view = OFFICE[params.get("view")] ? params.get("view") : "senate";
  let modes = (params.get("by") || "ai").split(",").filter(m => m === "party" || m === "ai" || /^s([1-9]|[12]\d|3[0-3])$/.test(m)).slice(0, 3);
  if (!modes.length) modes = ["ai"];
  let multi = modes.length > 1;
  let focus = D.names[params.get("st")] ? params.get("st") : "";
  let pick = "";
  let from = dateBox();
  let zoom = { s: 1, x: 0, y: 0 };
  let WHY = null;
  const SLD = {};     // state legislative districts and members, loaded per state
  const NAT = {};     // every state's districts for one chamber, for the zoomed-out map

  /* The date to count deadlines from: ?from= or the reader's day, kept between Nov 2026 and the end of 2027. */
  function dateBox() {
    const ok = d => /^\d{4}-\d{2}-\d{2}$/.test(d || "") && !isNaN(Date.parse(d));
    const clamp = d => d < "2026-11-01" ? "2026-11-01" : d > "2027-12-31" ? "2027-12-31" : d;
    const box = $("#from");
    if (box && ok(box.value)) return clamp(box.value);
    if (ok(params.get("from"))) return clamp(params.get("from"));
    const n = new Date();
    return clamp(new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())).toISOString().slice(0, 10));
  }

  /* ---------- data ---------- */
  const bills = D.bills.map((b, i) => ({ i, st: b[0], id: b[1], title: b[2], who: b[8] || [], level: b[4], status: b[5], url: b[7] }));
  const fbills = D.fbills.map((b, i) => ({ i, id: b[0], title: b[1], level: b[2], status: b[3], url: b[4], lead: b[5], n: b[6] }));
  const billsBy = {};
  bills.forEach(b => { (billsBy[b.st] = billsBy[b.st] || []).push(b); });
  /* Before or after the 2026 midterms: who holds federal seats and governorships. */
  let era = params.get("era") === "pre" ? "pre" : "post";
  let GOV, house, houseById, houseBy, senBy, SL = D.sl;
  const slAI = {};
  /* State legislators: 2026 members before, November 2026 winners after (D.sl2, raw.m2), with a flag:
     n newly elected, k kept because the district's 2026 result was not read. */
  const slRow = (m, st) => ({ id: m[0], st, name: m[1], party: m[2], ch: m[3], did: m[4], district: m[5], sb: m[6], flag: m[7] || "", kind: "sl" });
  function slMem(S) {
    const st = S.st, rows = era === "post" && S.raw.m2 ? S.raw.m2 : S.raw.m || [];
    S.mem = rows.map(m => slRow(m, st));
    S.byDid = {};
    S.mem.forEach(m => { if (m.did) (S.byDid[m.did] = S.byDid[m.did] || []).push(m); });
  }
  function natMem(N) {
    const src = era === "post" && N.raw.m2 ? N.raw.m2 : N.raw.m;
    Object.keys(N.units).forEach(id => {
      N.units[id].mem = (src[id] || []).map(m => ({ id: m[0], st: id.split(":")[0], name: m[1], party: m[2], nb: m[3], x: m[4] ? 3 : null, safe: m[4], flag: m[5] || "", kind: "sl" }));
    });
  }
  function setEra(e) {
    era = e;
    SL = e === "post" && D.sl2 ? D.sl2 : D.sl;
    const ai = e === "post" && D.slai2 ? D.slai2 : D.slai;
    Object.keys(slAI).forEach(k => delete slAI[k]);
    Object.entries(ai).forEach(([st, v]) => { slAI[st] = v.map(m => ({ id: m[0], st, name: m[1], party: m[2], ch: m[3], district: m[4], sb: m[5], kind: "sl" })); });
    if (typeof SLD !== "undefined") Object.keys(SLD).forEach(k => { if (k[0] !== "_" && SLD[k].raw) slMem(SLD[k]); });
    if (typeof NAT !== "undefined") Object.values(NAT).forEach(N => { if (N.raw) natMem(N); });
    const src = e === "pre" ? D.pre : { gov: D.gov, sen: D.sen, house: D.house };
    GOV = src.gov;
    house = Object.entries(src.house).map(([id, h]) => ({ id, st: id.split("-")[0], d: +id.split("-")[1], name: h[0], party: h[1], x: h[2], dc: h[5], pvi: h[6], pct: h[7], fb: h[8] || [], kind: "us" }));
    houseById = Object.fromEntries(house.map(h => [h.id, h]));
    houseBy = {};
    house.forEach(h => { (houseBy[h.st] = houseBy[h.st] || []).push(h); });
    Object.values(houseBy).forEach(a => a.sort((p, q) => p.d - q.d));
    senBy = {};
    Object.entries(src.sen).forEach(([st, v]) => { senBy[st] = v.map((x, k) => ({ id: "s-" + st + k, st, name: x[0], party: x[1], x: x[2], dc: x[5], pct: x[6], fb: x[7] || [], kind: "us" })); });
  }
  setEra(era);
  const sen = st => senBy[st] || [];
  const cal = {};
  Object.entries(D.cal).forEach(([st, rows]) => { cal[st] = {}; rows.forEach(r => { cal[st][r[0]] = { n: r[0], kind: r[1], cert: r[2], dates: r[3], start: r[4], end: r[5], text: r[6], src: r[7].map(i => D.srcs[i]) }; }); });
  const chamberOf = v => v === "ssen" ? "u" : v === "shouse" ? "l" : "";
  const chFor = st => { const c = chamberOf(view); return c && st === "NE" ? "u" : c; };   // Nebraska has one chamber

  /* A person's AI safety score: DC on AI's x-risk score, or 3 when they are on an AI safety bill and have no score. */
  const onSafety = p => (p.fb || []).some(([i]) => fbills[i].level >= 2) || (p.sb || []).some(([i]) => bills[i].level >= 2);
  const onAny = p => (p.fb || []).length + (p.sb || []).length > 0;
  function eff(p) {
    if (!p) return { v: null };
    if (p.x != null) return { v: p.x, src: "dc" };
    return onSafety(p) ? { v: 3, src: "bill" } : { v: null };
  }
  const bestOf = list => list.reduce((m, p) => { const e = eff(p).v; return e != null && (m == null || e > m) ? e : m; }, null);

  function deadline(st, n) {
    const r = (cal[st] || {})[n];
    if (!r) return { kind: "none" };
    if (r.kind === "open") return { kind: "open", date: r.end, r };
    const list = r.kind === "date" ? r.dates : [r.end];
    const next = list.find(d => d >= from);
    if (next) return { kind: "next", date: next, days: days(from, next), r };
    return { kind: "passed", date: list[list.length - 1], r };
  }
  const bin = d => BINS.findIndex(b => d <= b[0]);
  const topLevel = st => (billsBy[st] || []).reduce((m, b) => Math.max(m, b.level), -1);

  /* Colour of a state, or of one district's members, under one colour-by. */
  function fill(mode, st, unit) {
    const ch = chamberOf(view);
    if (mode === "party") {
      if (unit) { const d = unit.filter(m => m.party === "D").length, r = unit.filter(m => m.party === "R").length; return d > r ? "p-D" : r > d ? "p-R" : unit.length ? "p-S" : "nodata"; }
      if (view === "governor") return "p-" + (GOV[st] || [])[1];
      if (ch) { const c = (SL[st] || {})[ch]; if (!c) return "nodata"; return c[0] > c[1] ? "p-D" : c[1] > c[0] ? "p-R" : "p-S"; }
      if (view === "house") { const a = houseBy[st] || []; const d = a.filter(x => x.party === "D").length; return d * 2 > a.length ? "p-D" : d * 2 < a.length ? "p-R" : "p-S"; }
      const p = sen(st).map(s => s.party === "I" ? "D" : s.party);
      return p.length && p.every(x => x === p[0]) ? "p-" + p[0] : "p-S";
    }
    if (mode === "ai") {
      if (unit) { const v = bestOf(unit); return v != null ? "g" + Math.round(v) : ch ? (D.checked[st] ? "none" : "nodata") : "nodata"; }
      if (view === "governor") { if (!D.checked[st]) return "nodata"; const t = topLevel(st); return t < 1 ? "none" : "g" + (t + 1); }
      if (ch) {
        const c = (SL[st] || {})[ch];
        if (!D.checked[st] || !c) return "nodata";
        return c[4] >= 10 ? "g4" : c[4] >= 3 ? "g3" : c[4] >= 1 ? "g2" : "none";
      }
      const v = bestOf(view === "house" ? houseBy[st] || [] : sen(st));
      return v == null ? "nodata" : "g" + Math.round(v);
    }
    const dl = deadline(st, +mode.slice(1));
    return dl.kind === "next" ? "t" + bin(dl.days) : dl.kind === "passed" ? "passed" : dl.kind === "open" ? "open" : "nodata";
  }
  const VARS = { "p-D": "--dem", "p-R": "--rep", "p-I": "--ind", "p-S": "--ind", passed: "--passed", nodata: "--map-none", open: "--open", none: "--surface-2" };
  const cssVar = c => "var(" + (VARS[c] || "--" + c) + ")";

  /* ---------- geometry ---------- */
  let G = null, svg, world, defs, dlayer, natLayer, slayer2, llayer, callouts;
  const paths = {}, dpaths = {}, dpaths119 = {};
  let dlayer119 = null, geo119 = null;
  function load119() {
    if (geo119) return geo119;
    geo119 = fetch("policy-map-geo-119.json").then(r => r.json()).then(raw => {
      const pts = decode(raw);
      dlayer119 = el("g", { class: "districts", "clip-path": "url(#land)" });
      dlayer.after(dlayer119);
      for (const [id, g] of Object.entries(raw.districts)) {
        dpaths119[id] = el("path", { d: arcsToPath(g.a, pts), "data-d": id, "data-st": id.split("-")[0], class: "di" }, dlayer119);
        el("text", { x: g.c[0], y: g.c[1], class: "dl", "data-st": id.split("-")[0], "data-era": "pre" }, llayer).textContent = id.endsWith("-0") ? "AL" : id.split("-")[1];
      }
    });
    return geo119;
  }
  function arcsToPath(polys, pts) {
    let s = "";
    for (const poly of polys) for (const ring of poly) {
      let first = true;
      for (const r of ring) {
        const a = pts[r >= 0 ? r : ~r], seq = r >= 0 ? a : a.slice().reverse();
        for (let i = first ? 0 : 1; i < seq.length; i++) s += (first && i === 0 ? "M" : "L") + seq[i][0].toFixed(2) + " " + seq[i][1].toFixed(2);
        first = false;
      }
      s += "Z";
    }
    return s;
  }
  function decode(raw) {
    return raw.arcs.map(a => {
      let x = a[0], y = a[1];
      const out = [[x / raw.k, y / raw.k]];
      for (let i = 2; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; out.push([x / raw.k, y / raw.k]); }
      return out;
    });
  }
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };

  function draw() {
    svg = el("svg", { viewBox: "0 0 975 620", role: "img", "aria-label": "Map of the United States" });
    defs = el("defs", {}, svg);
    const pat = el("pattern", { id: "hatch", width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    el("rect", { width: 6, height: 6, class: "hatch-bg" }, pat);
    el("line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "hatch-ln" }, pat);
    const dots = el("pattern", { id: "dots", width: 5, height: 5, patternUnits: "userSpaceOnUse" }, defs);
    el("rect", { width: 5, height: 5, class: "dot-bg" }, dots);
    el("circle", { cx: 2.5, cy: 2.5, r: 1.1, class: "dot-fg" }, dots);
    const split = el("pattern", { id: "split", width: 8, height: 8, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    el("rect", { width: 4, height: 8, class: "sp-d" }, split);
    el("rect", { x: 4, width: 4, height: 8, class: "sp-r" }, split);
    const clip = el("clipPath", { id: "land" }, defs);
    world = el("g", { class: "world" }, svg);
    const slayer = el("g", { class: "states" }, world);
    dlayer = el("g", { class: "districts", "clip-path": "url(#land)" }, world);
    natLayer = el("g", { class: "nat", "clip-path": "url(#land)" }, world);
    slayer2 = el("g", { class: "sld", "clip-path": "url(#land)" }, world);
    const outline = el("g", { class: "outlines" }, world);
    llayer = el("g", { class: "labels" }, world);
    callouts = el("g", { class: "callouts" }, svg);
    for (const [st, g] of Object.entries(G.states)) {
      const d = arcsToPath(g.a, G.pts);
      paths[st] = el("path", { d, "data-st": st, class: "st" }, slayer);
      el("path", { d }, clip);
      el("path", { d }, outline);
      if (!SMALL.includes(st)) el("text", { x: g.c[0], y: g.c[1], class: "lb" }, llayer).textContent = st;
    }
    for (const [id, g] of Object.entries(G.districts)) {
      dpaths[id] = el("path", { d: arcsToPath(g.a, G.pts), "data-d": id, "data-st": id.split("-")[0], class: "di" }, dlayer);
      el("text", { x: g.c[0], y: g.c[1], class: "dl", "data-st": id.split("-")[0], "data-era": "post" }, llayer).textContent = id.endsWith("-0") ? "AL" : id.split("-")[1];
    }
    SMALL.forEach((st, i) => {
      const y = 150 + i * 26, c = G.states[st].c;
      el("line", { x1: c[0], y1: c[1], x2: 920, y2: y, class: "co-ln" }, callouts);
      const g = el("g", { class: "co", "data-st": st, transform: `translate(922 ${y - 10})` }, callouts);
      el("rect", { width: 40, height: 20, rx: 10, class: "st", "data-st": st }, g);
      el("text", { x: 20, y: 10, class: "co-t" }, g).textContent = st;
    });
    $("#atlasStage").prepend(svg);
    wire();
  }

  /* Several colour-bys at once: each shape is filled with one band per colour-by, top to bottom. */
  function paintShape(elm, key, classes) {
    if (classes.length === 1) { elm.style.fill = ""; return classes[0]; }
    let g = defs.querySelector(`[id="bd-${key}"]`);
    if (!g) g = el("linearGradient", { id: "bd-" + key, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    g.innerHTML = "";
    classes.forEach((c, i) => {
      el("stop", { offset: i / classes.length, style: `stop-color:${cssVar(c)}` }, g);
      el("stop", { offset: (i + 1) / classes.length, style: `stop-color:${cssVar(c)}` }, g);
    });
    elm.style.fill = `url(#bd-${key})`;
    return "band";
  }

  /* ---------- state legislature districts ---------- */
  const shortDistrict = n => String(n).replace(/^(State )?(Senate|House|Assembly|Legislative|Representative|General Assembly|Delegate)( District)?\s*/i, "").replace(/^(Sub)?district\s*/i, "").replace(/ (State )?(Senate|House|Senatorial|Representative|Legislative)?\s*District$/i, "").replace(/^0+(?=\d)/, "");
  function loadSLD(st) {
    if (SLD[st]) return Promise.resolve(SLD[st]);
    if (SLD["_" + st]) return SLD["_" + st];
    SLD["_" + st] = fetch("policy-map-sld/" + st + ".json?v=1216").then(r => r.json()).then(raw => {
      const pts = decode(raw);
      const g = el("g", { "data-sld": st }, slayer2), lab = el("g", { "data-sldl": st }, llayer);
      ["u", "l"].forEach(c => Object.entries(raw[c] || {}).forEach(([id, f]) => {
        el("path", { d: arcsToPath(f.a, pts), "data-sd": id, "data-st": st, "data-ch": c, class: "sd" }, g);
        el("text", { x: f.c[0], y: f.c[1], class: "dl sdl", "data-ch": c }, lab).textContent = shortDistrict(f.n);
      }));
      SLD[st] = { st, raw, g, lab };
      slMem(SLD[st]);
      return SLD[st];
    });
    return SLD["_" + st];
  }

  function loadNat(ch) {
    if (NAT[ch]) return NAT[ch].ready;
    const S = NAT[ch] = { units: {}, paths: [] };
    S.ready = fetch("policy-map-sld-" + ch + ".json?v=1216").then(r => r.json()).then(raw => {
      const pts = decode(raw), g = el("g", { "data-nat": ch }, natLayer);
      Object.entries(raw.d).forEach(([id, f]) => {
        const st = id.split(":")[0];
        S.paths.push(el("path", { d: arcsToPath(f.a, pts), "data-st": st, "data-nd": id, class: "sd" }, g));
        S.units[id] = { name: f.n, mem: [] };
      });
      S.raw = { m: raw.m || {}, m2: raw.m2 };
      natMem(S);
      S.g = g;
      return S;
    });
    return S.ready;
  }

  /* ---------- painting ---------- */
  function paint() {
    root.classList.toggle("zoomed", !!focus);
    const ch = chamberOf(view);
    const showUS = view === "house" && modes.some(m => m === "party" || m === "ai");
    if (era === "pre" && view === "house" && !dlayer119) { load119().then(paint); }
    const dl = era === "pre" ? dlayer119 : dlayer, dmap = era === "pre" ? dpaths119 : dpaths;
    dlayer.style.display = view === "house" && era === "post" ? "" : "none";
    if (dlayer119) dlayer119.style.display = view === "house" && era === "pre" ? "" : "none";
    if (dl) dl.classList.toggle("lines", !showUS);
    for (const st in paths) {
      const cls = modes.map(m => fill(m, st));
      paths[st].setAttribute("class", "st " + paintShape(paths[st], st, cls) + (focus && focus !== st ? " dim" : "") + (focus === st ? " on" : ""));
      callouts.querySelectorAll(`[data-st="${st}"] rect`).forEach(r => { r.setAttribute("class", "st " + paintShape(r, "co" + st, cls)); });
    }
    if (view === "house") for (const id in dmap) {
      const st = id.split("-")[0], h = houseById[id];
      const cls = showUS ? paintShape(dmap[id], era + id, modes.map(m => (m === "party" || m === "ai") && h ? fill(m, st, [h]) : fill(m, st))) : "clear";
      dmap[id].setAttribute("class", "di " + cls + (focus && focus !== st ? " dim" : "") + (pick === id ? " on" : ""));
    }
    Object.entries(NAT).forEach(([c, N]) => {
      if (!N.g) return;
      const on = c === ch;
      N.g.style.display = on ? "" : "none";
      if (!on) return;
      const detailed = focus && SLD[focus];
      N.paths.forEach(p => {
        const st = p.dataset.st;
        if (detailed && st === focus) { p.style.display = "none"; return; }
        p.style.display = "";
        const unit = N.units[p.dataset.nd].mem;
        const cls = paintShape(p, "n" + p.dataset.nd.replace(":", ""), modes.map(m => (m === "party" || m === "ai") ? fill(m, st, unit) : fill(m, st)));
        p.setAttribute("class", "sd " + cls + (focus && focus !== st ? " dim" : ""));
      });
    });
    if (ch && !NAT[ch]) loadNat(ch).then(paint);
    Object.entries(SLD).forEach(([st, S]) => {
      if (st[0] === "_") return;
      const show = !!ch && st === focus;
      S.g.style.display = show ? "" : "none";
      S.lab.style.display = show ? "" : "none";
      if (!show) return;
      S.g.querySelectorAll("path").forEach(p => {
        const on = p.dataset.ch === chFor(st);
        p.style.display = on ? "" : "none";
        if (!on) return;
        const unit = S.byDid[p.dataset.sd] || [];
        const cls = paintShape(p, "sd" + st + p.dataset.sd, modes.map(m => (m === "party" || m === "ai") ? fill(m, st, unit) : fill(m, st)));
        p.setAttribute("class", "sd " + cls + (unit.some(m => m.id === pick) ? " on" : ""));
      });
      S.lab.querySelectorAll("text").forEach(t => { t.style.display = t.dataset.ch === chFor(st) ? "" : "none"; });
    });
    llayer.querySelectorAll(".dl:not(.sdl)").forEach(t => { t.style.display = focus && view === "house" && t.dataset.st === focus && t.dataset.era === era ? "" : "none"; });
    document.querySelectorAll("#eraSwitch button").forEach(b => b.setAttribute("aria-pressed", b.dataset.era === era));
    llayer.querySelectorAll(".lb").forEach(t => { t.style.display = focus ? "none" : ""; });
    document.querySelectorAll("#atlasTabs button").forEach(b => b.setAttribute("aria-pressed", b.dataset.view === view));
    document.querySelectorAll("#atlasModes button[data-mode], #atlasKeys button").forEach(b => b.setAttribute("aria-pressed", modes.includes(b.dataset.mode)));
    $("#atlasMulti").setAttribute("aria-pressed", multi);
    const extra = modes.find(m => isStepMode(m) && !KEYS.includes(+m.slice(1)));
    const stepBox = $("#atlasStep");
    if (document.activeElement !== stepBox) stepBox.value = extra ? extra.slice(1) + ". " + stepName(+extra.slice(1)) : "";
    stepBox.classList.toggle("on", !!extra);
    $("#zoomAt").textContent = focus ? D.names[focus] : zoom.s > 1.01 ? "Zoomed in" : "United States";
    tally();
    legend();
    panel();
    timeline();
    const u = new URLSearchParams(location.search);
    u.set("view", view); u.set("by", modes.join(","));
    if (focus) u.set("st", focus); else u.delete("st");
    if (era === "pre") u.set("era", "pre"); else u.delete("era");
    if (view === "senate") u.delete("view");
    if (modes.join() === "ai") u.delete("by");
    const n = new Date(), today = new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())).toISOString().slice(0, 10);
    if (from === today) u.delete("from"); else u.set("from", from);
    try { history.replaceState(null, "", location.pathname + (u.toString() ? "?" + u.toString() : "") + location.hash); } catch (e) {}
  }

  function counts() {
    const c = { D: 0, R: 0, I: 0 }, ch = chamberOf(view);
    if (view === "governor") Object.values(GOV).forEach(g => c[g[1]]++);
    else if (view === "house") house.forEach(h => c[h.party]++);
    else if (ch) Object.entries(SL).forEach(([st, s]) => { if (s[ch] && !(st === "NE" && ch === "l")) { c.D += s[ch][0]; c.R += s[ch][1]; c.I += s[ch][2]; } });
    else Object.keys(D.sen).forEach(st => sen(st).forEach(s => c[s.party]++));
    return c;
  }
  function tally() {
    const t = $("#atlasTally");
    if (!modes.includes("party")) { t.innerHTML = ""; return; }
    const c = counts(), n = c.D + c.R + c.I, need = view === "house" ? 218 : view === "senate" ? 51 : null;
    t.innerHTML = `<span class="d"><span class="n">${c.D.toLocaleString()}</span> D${c.I ? `, ${c.I} I` : ""}</span><span></span><span class="r">R <span class="n">${c.R.toLocaleString()}</span></span>
      <div class="tbar" role="img" aria-label="${c.D} Democratic, ${c.I} independent or other, ${c.R} Republican"><i class="d" style="width:${c.D / n * 100}%"></i><i class="i" style="width:${c.I / n * 100}%"></i><i class="r" style="width:${c.R / n * 100}%"></i>${need ? `<b style="left:${need / n * 100}%" title="${need} for a majority"></b>` : ""}</div>`;
  }

  function legendFor(mode) {
    const sw = (c, txt) => `<span><i class="sw ${c}"></i>${txt}</span>`;
    const ch = chamberOf(view);
    if (mode === "party") return `<span class="lg-t">Party</span>` + sw("p-D", "Democrat") + sw("p-R", "Republican") + (view !== "governor" ? sw("p-S", view === "senate" ? "Split" : "Even") : "");
    if (mode === "ai") {
      if (view === "governor") return `<span class="lg-t">Strongest state AI bill</span>` + [3, 2, 1].map(k => sw("g" + (k + 1), D.levels[k])).join("") + sw("none", "None filed") + sw("nodata", "Bills not read yet");
      if (ch) return `<span class="lg-t">State legislators</span>` + sw("g3", "On an AI safety bill") + sw("none", "Not on one") + sw("nodata", "State's bills not read yet");
      return `<span class="lg-t">AI safety score</span>` + sw("g4", "4") + sw("g3", "3, or on an AI safety bill") + sw("g2", "2") + sw("g1", "1") + sw("g0", "0") + sw("nodata", "No score");
    }
    return `<span class="lg-t">${esc(stepName(+mode.slice(1)))}</span>` + BINS.map((b, i) => sw("t" + i, b[1])).join("") + sw("passed", "Passed") + sw("open", "No fixed deadline");
  }
  function legend() {
    const names = modes.length === 2 ? ["Top half", "Bottom half"] : ["Top band", "Middle band", "Bottom band"];
    $("#atlasLegend").innerHTML = modes.map((m, i) => `<div class="lg-g">${modes.length > 1 ? `<span class="band">${names[i]}</span>` : ""}${legendFor(m)}</div>`).join("");
  }

  /* ---------- side panel ---------- */
  const chip = p => `<span class="pc ${esc(p)}" title="${PARTY[p] || p}">${esc(p)}</span>`;
  function xs(p) {
    const e = eff(p);
    if (e.v == null) return `<span class="xs none">no score</span>`;
    return `<span class="xs g${Math.round(e.v)}" title="${e.src === "bill" ? "No DC on AI score; 3 for being on an AI safety bill" : "DC on AI x-risk score, 0 to 4"}">${e.v}${e.src === "bill" ? "*" : ""}</span>`;
  }
  const tag = c => `<small class="tag ${c}">${esc(CERT[c] || c)}</small>`;
  const lvl = l => `<i class="lv g${l + 1}" title="${esc(D.levels[l])}"></i>`;
  function billRow(b, showState) {
    const who = b.who.map(([id, name, chief]) => {
      const m = id && (slAI[b.st] || []).find(x => x.id === id);
      const safe = m && onSafety(m);
      return id ? `<button type="button" class="who-n${safe ? " g" : ""}${chief ? " chief" : ""}" data-sl="${esc(b.st + "|" + id)}">${esc(name)}</button>`
        : `<span class="who-n off" title="Not in the current roster; new members join in January">${esc(name)}</span>`;
    }).join(" ");
    return `<li>${lvl(b.level)}<div><a href="${esc(b.url)}">${showState ? esc(b.st) + " " : ""}${esc(b.id)}</a> ${esc(b.title)}<span class="who">${who}${b.status !== "Prefiled" && b.status !== "Introduced" ? `<em>${esc(b.status)}</em>` : ""}</span></div></li>`;
  }
  function when(st, n) {
    const d = deadline(st, n);
    if (d.kind === "next") return `<span class="when">${fmt(d.date)}</span><span class="in">${inDays(d.days)}</span>`;
    if (d.kind === "passed") return `<span class="when past">${fmt(d.date)}</span><span class="in">passed</span>`;
    if (d.kind === "open") return `<span class="when none">No fixed date</span>`;
    return "";
  }
  function dlRow(st, n, key) {
    const r = cal[st][n];
    const range = r.kind === "window" ? `${fmt(r.start)} to ${fmt(r.end)}. ` : "";
    const src = r.src.filter(u => /^https?:/.test(u)).map((u, i, a) => `<a href="${esc(u)}">source${a.length > 1 ? " " + (i + 1) : ""}</a>`).join(" ");
    return `<li class="${key ? "key" : ""}"><div class="dl-h"><b>${n}. ${esc(stepName(n))}</b>${when(st, n)}</div><div class="dl-t">${tag(r.cert)} ${esc(range)}${esc(r.text)} ${src}</div></li>`;
  }
  function billList(p) {
    const rows = (p.fb || []).map(([i, lead]) => { const b = fbills[i]; return `<li>${lvl(b.level)}<div><a href="${esc(b.url)}">${esc(b.id)}</a> ${esc(b.title)}<span class="who">${lead ? "Sponsor" : "Cosponsor"}. ${esc(b.status)}</span></div></li>`; })
      .concat((p.sb || []).map(([i, lead]) => { const b = bills[i]; return `<li>${lvl(b.level)}<div><a href="${esc(b.url)}">${esc(b.st)} ${esc(b.id)}</a> ${esc(b.title)}<span class="who">${lead ? "Lead sponsor" : "Cosponsor"}. ${esc(b.status)}</span></div></li>`; }));
    return rows.length ? `<h4>On ${rows.length} AI bill${rows.length > 1 ? "s" : ""}</h4><ul class="bl">${rows.join("")}</ul>` : "";
  }
  function person(p, opts) {
    const open = pick && pick === p.id;
    const n = (p.fb || []).length + (p.sb || []).length, safe = onSafety(p);
    const name = n ? `<mark class="hl${safe ? " g" : ""}">${esc(p.name)}</mark>` : esc(p.name);
    const badge = n ? `<span class="nb${safe ? " g" : ""}" title="On ${n} AI bill${n > 1 ? "s" : ""}">${n} bill${n > 1 ? "s" : ""}</span>` : "";
    const fresh = p.flag === "n" ? `<span class="tag new" title="Elected in November 2026, takes office in January">new</span>` : p.flag === "k" ? `<span class="tag" title="The 2026 result for this district was not read, so this is the member serving in 2026">2026</span>` : "";
    const row = `${opts.d != null ? `<span class="dn">${esc(opts.d)}</span>` : ""}<span class="nm">${name}${fresh}</span>${badge}${chip(p.party)}<span class="pvi">${esc(opts.extra || "")}</span>${opts.noScore ? "" : xs(p)}`;
    const cls = "pr" + (opts.d != null ? " hasd" : "");
    if (!p.dc && !n) return `<li class="${open ? "on" : ""}"><div class="${cls}">${row}</div></li>`;
    return `<li class="${open ? "on" : ""}"><details class="why" data-k="${esc(p.kind + "|" + p.st + "|" + p.id)}"${open ? " open" : ""}><summary class="${cls}" title="Why this score">${row}</summary><div class="whyb">${whyBody(p)}</div></details></li>`;
  }
  function whyBody(p) {
    let s = "";
    if (p.dc) {
      const w = WHY && WHY[p.dc];
      if (!WHY) s += `<p class="meta">Loading DC on AI...</p>`;
      else if (!w) s += `<p class="meta">No DC on AI profile yet.</p>`;
      else {
        const [summary, strength, n, ai, agi, x, china, reg] = w;
        const v = q => q == null ? "&ndash;" : q;
        s += `<p>${esc(summary || "No summary.")}</p><dl><div><dt>AI x-risk</dt><dd class="hi">${v(x)}</dd></div><div><dt>Regulation</dt><dd>${v(reg)}</dd></div><div><dt>AI overall</dt><dd>${v(ai)}</dd></div><div><dt>AGI</dt><dd>${v(agi)}</dd></div><div><dt>China race</dt><dd>${v(china)}</dd></div></dl>
          <p class="meta">${n} statements, ${esc(strength || "no")} evidence. Scores 0 to 4, model-made by DC on AI. <a href="https://www.dconai.org/#member-${encodeURIComponent(p.dc)}">See the quotes</a></p>`;
      }
    }
    if (eff(p).src === "bill") s += `<p class="note">No DC on AI score, so the map gives a 3 for being on an AI safety bill.</p>`;
    return s + billList(p);
  }
  function slMembers(st, ch) {
    const S = SLD[st];
    const list = (S ? S.mem : slAI[st] || []).filter(m => m.ch === ch);
    return list.slice().sort((a, b) => (onSafety(b) - onSafety(a)) || (onAny(b) - onAny(a)) || String(a.district).localeCompare(String(b.district), undefined, { numeric: true }));
  }
  function findPerson(st, id) {
    return houseById[id] || sen(st).find(s => s.id === id) || (SLD[st] && SLD[st].mem.find(m => m.id === id)) || (slAI[st] || []).find(m => m.id === id);
  }

  function panel() {
    const P = $("#atlasPanel");
    const steps = modes.filter(isStepMode).map(m => +m.slice(1));
    if (!focus) {
      const n = steps[0], soon = [];
      Object.keys(D.names).forEach(st => (n ? [n] : KEYS).forEach(k => { const d = deadline(st, k); if (d.kind === "next") soon.push({ st, k, d }); }));
      soon.sort((a, b) => a.d.days - b.d.days);
      const frontier = bills.filter(b => b.level === 3), ffront = fbills.filter(b => b.level === 3);
      P.innerHTML = `<h2>Next deadlines</h2><p class="meta">From ${fmt(from)}${n ? ", " + esc(stepName(n).toLowerCase()) : ""}.</p>
        <ol class="soon">${soon.slice(0, 8).map(s => `<li><button type="button" data-go="${s.st}">${esc(D.names[s.st])}</button><span class="when">${fmt(s.d.date)}</span><span class="ms">${esc(stepName(s.k))}</span><span class="in">${inDays(s.d.days)}</span></li>`).join("")}</ol>
        <h2>Frontier safety bills</h2><ul class="bl">${frontier.map(b => billRow(b, true)).join("")}</ul>
        <h3 class="sub">In Congress</h3><ul class="bl">${ffront.map(b => `<li>${lvl(b.level)}<div><a href="${esc(b.url)}">${esc(b.id)}</a> ${esc(b.title)}<span class="who">${esc(b.lead)}${b.n > 1 ? `, ${b.n - 1} cosponsor${b.n > 2 ? "s" : ""}` : ""}</span></div></li>`).join("")}</ul>`;
      return;
    }
    const st = focus, g = GOV[st] || [], ss = sen(st), hh = houseBy[st] || [], dc = hh.filter(h => h.party === "D").length;
    const ch = chamberOf(view), sb = billsBy[st] || [];
    const picked = pick && findPerson(st, pick);
    const extraSteps = steps.filter(n => !KEYS.includes(n));
    const slSection = c => {
      const s = (SL[st] || {})[c];
      if (!s) return "";
      const list = slMembers(st, c);
      return `<details class="hs" ${ch === c ? "open" : ""}><summary><h3>State ${c === "u" ? "senate" : "house"}</h3><span>${s[0] + s[1] + s[2]} seats, ${s[0]} D, ${s[1]} R${s[3] ? `, <b class="g">${s[3]} on AI bills</b>` : ""}</span></summary>
        <ul class="ppl">${list.map(m => person(m, { d: shortDistrict(m.district) })).join("")}</ul>${SLD[st] ? "" : `<p class="meta">Showing members on AI bills. Choose this chamber under Office to list everyone.</p>`}<p class="meta">${era === "pre" ? "Members serving in 2026, as listed by Open States on Dec 14. Where a new term has begun (Pennsylvania, California and others), this already shows the new members." : `Winners of the November 2026 elections: official results for Illinois, Indiana, Rhode Island, South Dakota and Vermont, Wikipedia (Dec 16) elsewhere. Members not up in 2026 carry on.${s[5] ? ` ${s[5]} new.` : ""}${(D.slnote[st] || []).includes(c) ? " Some 2026 results here were not available, so those seats show the 2026 member, marked 2026." : ""}`}</p></details>`;
    };
    P.innerHTML = `<div class="ph"><h2>${esc(D.names[st])}</h2><button type="button" class="ctl-btn" id="atlasBack">All states</button></div>
      ${picked ? `<section class="picked"><h3>${picked.kind === "sl" ? "State " + (picked.ch === "u" ? "senator" : "representative") : picked.d != null ? "US House, district " + (picked.d || "at large") : "US senator"}</h3><ul class="ppl">${person(picked, { d: picked.kind === "sl" ? shortDistrict(picked.district) : picked.d != null ? picked.d || "AL" : null, extra: picked.pvi || "" })}</ul></section>` : ""}
      <section><h3>Governor</h3><ul class="ppl">${person({ name: g[0], party: g[1], kind: "gov", st, id: "gov" }, { extra: era === "pre" ? "serving now" : g[3] ? g[2] + "%" : "no 2026 race", noScore: true })}</ul></section>
      <section><h3>US Senate</h3><ul class="ppl">${ss.map(s => person(s, {})).join("")}</ul></section>
      <details class="hs" ${view === "house" ? "open" : ""}><summary><h3>US House</h3><span>${hh.length} seats, ${dc} D, ${hh.length - dc} R</span></summary><ul class="ppl">${hh.map(h => person(h, { d: h.d || "AL", extra: h.pvi })).join("")}</ul></details>
      ${st === "NE" ? slSection("u").replace("State senate", "Legislature (one chamber)") : ch === "l" ? slSection("l") + slSection("u") : slSection("u") + slSection("l")}
      <section><h3>Key deadlines</h3><ol class="dls">${KEYS.concat(extraSteps).map(n => dlRow(st, n, true)).join("")}</ol>
        <details class="all"><summary>All 33 steps</summary><ol class="dls">${PHASES.map(([name, s]) => `<li class="ph-h">${esc(name)}</li>` + s.map(n => dlRow(st, n, false)).join("")).join("")}</ol></details></section>
      <section><h3>State AI bills</h3>${sb.length ? `<ul class="bl">${sb.map(b => billRow(b, false)).join("")}</ul>` : `<p class="meta">${D.checked[st] ? "None filed yet." : "Not read yet."}</p>`}
        ${D.checked[st] ? `<p class="meta">${esc(D.checked[st])}. Read ${fmt(D.built)}.</p>` : ""}</section>`;
    const open = P.querySelector(".picked") || P.querySelector("details.why[open]");
    if (open) open.scrollIntoView({ block: "nearest" });
  }

  /* ---------- timeline under the map ---------- */
  function timeline() {
    const box = $("#atlasTimeline"), W = box.clientWidth, H = box.clientHeight;
    if (!W) return;
    const narrow = W < 640, L = narrow ? 76 : 132, R = 16, T = 24;
    const step = +(modes.find(isStepMode) || "s8").slice(1);
    let t0, t1;
    if (focus) {
      const all = Object.values(cal[focus]).filter(r => r.n > 1 && r.n <= 32);
      t0 = all.reduce((m, r) => (r.start < m ? r.start : m), "2099-01-01");
      t1 = all.reduce((m, r) => (r.end > m ? r.end : m), "2000-01-01");
      if (t0 < "2026-09-01") t0 = "2026-09-01";
      if (t1 > "2028-02-01") t1 = "2028-02-01";
    } else { t0 = "2026-11-01"; t1 = "2027-06-30"; }
    const a = ms(t0) - 4 * DAY, b = ms(t1) + 10 * DAY;
    const x = d => L + (Math.min(Math.max(ms(d), a), b) - a) / (b - a) * (W - L - R);
    const lanes = focus ? PHASES : [[SHORT[step - 1], null]];
    const laneH = (H - T - 2) / lanes.length;
    let s = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">`;
    const NARROW = { "Before session": "Before", "Drafting and filing": "Filing", "First committee": "Committee", "First floor": "Floor", "Second chamber": "Chamber 2", "Governor and law": "Governor" };
    lanes.forEach((ln, i) => { s += `<rect class="tl-lane${i % 2 ? " alt" : ""}" x="0" y="${T + i * laneH}" width="${W}" height="${laneH}"/><text class="tl-ln" x="10" y="${T + i * laneH + laneH / 2}">${esc(narrow ? NARROW[ln[0]] || ln[0] : ln[0])}</text>`; });
    const every = Math.max(1, Math.ceil(56 / ((W - L - R) * 30.4 * DAY / (b - a))));
    const d0 = new Date(a);
    for (let k = 0; ; k++) {
      const t = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + k + 1, 1);
      if (t > b) break;
      const iso = new Date(t).toISOString().slice(0, 10), xx = x(iso), dt = new Date(t);
      s += `<line class="tl-tick" x1="${xx}" x2="${xx}" y1="${T}" y2="${H}"/>`;
      if (k % every === 0) s += `<text class="tl-ax" x="${xx + 3}" y="${T - 8}">${dt.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}${dt.getUTCMonth() === 0 ? " " + dt.getUTCFullYear() : ""}</text>`;
    }
    s += focus ? laneMarks(x, T, laneH) : stateMarks(x, T, laneH, step);
    if (ms(from) >= a && ms(from) <= b) {
      const xf = x(from);
      s += `<line class="tl-now" x1="${xf}" x2="${xf}" y1="${T - 2}" y2="${H}"/><rect class="tl-nowb" x="${xf - 26}" y="1" width="52" height="16" rx="8"/><text class="tl-nowt" x="${xf}" y="9.5">${fmt(from).replace(/, \d{4}$/, "")}</text>`;
    }
    box.innerHTML = s + "</svg>";
  }
  const markKey = n => KEYS.includes(n) || modes.includes("s" + n);
  function laneMarks(x, T, laneH) {
    const r1 = cal[focus][1];
    let s = `<rect class="tl-interim" x="${x(r1.start)}" y="${T}" width="${Math.max(0, x(r1.end) - x(r1.start))}" height="${laneH}"/>`;
    PHASES.forEach(([_, steps], li) => {
      const groups = [];
      steps.forEach(n => {
        if (n === 1) return;   // the interim is the wash behind the first lane
        const r = cal[focus][n], k = r.kind + "|" + r.start + "|" + r.end + "|" + r.dates.join(",");
        const g = groups.find(q => q.k === k);
        if (g) g.ns.push(n); else groups.push({ k, ns: [n], r });
      });
      groups.forEach(g => {
        const r = g.r;
        g.point = r.kind === "date" && r.dates.length === 1;
        g.x0 = x(r.kind === "date" ? r.dates[0] : r.start);
        g.x1 = g.point ? g.x0 : x(r.kind === "date" ? r.dates[r.dates.length - 1] : r.end);
        const names = [...new Set(g.ns.map(n => SHORT[n - 1]))];
        g.label = (names.length > 2 ? names[0] + " and " + (names.length - 1) + " more" : names.join(", ")) + (r.kind === "open" ? ", no deadline" : "");
        g.xl = (g.point ? g.x0 + 8 : g.x1 + 7);
        g.lw = g.label.length * 6.2 + 8;
      });
      groups.sort((p, q) => p.x0 - q.x0);
      // two rows per lane; a label with no room joins the nearest label already placed, so text never overlaps
      const rows = [-1e9, -1e9], rh = (laneH - 4) / 2, placed = [];
      groups.forEach(g => {
        const row = rows.findIndex(end => end < Math.min(g.x0, g.xl) - 6);
        if (row < 0 && placed.length) {
          const host = placed.reduce((m, q) => (Math.abs(q.xl - g.x0) < Math.abs(m.xl - g.x0) ? q : m));
          host.label += ", " + g.label;
          host.lw = host.label.length * 6.2 + 8;
          rows[host.row] = Math.max(rows[host.row], host.xl + host.lw);
          host.ns = host.ns.concat(g.ns);
          g.row = host.row; g.label = ""; g.lw = 0;
          return;
        }
        g.row = row < 0 ? 0 : row;
        rows[g.row] = Math.max(g.x1, g.xl + g.lw);
        placed.push(g);
      });
      groups.forEach(g => {
        const y = T + li * laneH + 2 + rh * g.row + rh / 2, r = g.r;
        const key = g.ns.some(markKey), last = r.kind === "date" ? r.dates[r.dates.length - 1] : r.end, past = last < from;
        s += `<g class="tl-m${key ? " key" : ""}${past ? " past" : ""}${r.kind === "open" ? " open" : ""}" data-steps="${g.ns.join(",")}">`;
        if (!g.point) s += `<rect class="tl-band" x="${g.x0}" y="${y - 3.5}" width="${Math.max(4, g.x1 - g.x0)}" height="7" rx="3.5"/>`;
        if (r.kind === "date") r.dates.forEach(d => { s += `<circle class="tl-dot" cx="${x(d)}" cy="${y}" r="4.5"/>`; });
        else s += `<line class="tl-end" x1="${g.x1}" x2="${g.x1}" y1="${y - 6}" y2="${y + 6}"/>`;
        s += `<text x="${g.xl}" y="${y}">${esc(g.label)}</text>`;
        s += `<rect class="tl-hit" x="${g.x0 - 6}" y="${y - rh / 2}" width="${Math.max(g.x1, g.xl + g.lw) - g.x0 + 8}" height="${rh}"/></g>`;
      });
    });
    return s;
  }
  function stateMarks(x, T, laneH, n) {
    const items = Object.keys(D.names).map(st => ({ st, d: deadline(st, n) })).filter(o => o.d.kind === "next" || o.d.kind === "passed");
    items.sort((p, q) => (p.d.date < q.d.date ? -1 : 1));
    const rows = [], w = 24, rh = 15;
    let s = "";
    items.forEach(o => {
      const xx = x(o.d.date) - w / 2;
      let row = rows.findIndex(end => end < xx);
      if (row < 0) { row = rows.length; rows.push(0); }
      rows[row] = xx + w + 1;
      const y = T + 6 + row * (rh + 2);
      if (y + rh > T + laneH) return;
      s += `<g class="tl-st" data-go="${o.st}"><rect class="${fill("s" + n, o.st)}" x="${xx}" y="${y}" width="${w}" height="${rh}" rx="4"/><text x="${xx + w / 2}" y="${y + rh / 2}">${o.st}</text></g>`;
    });
    return s;
  }

  /* ---------- zoom ---------- */
  function setZoom(z, animate) {
    zoom = z;
    world.style.transition = animate ? "transform .55s cubic-bezier(.2,.7,.2,1)" : "none";
    world.style.transform = `translate(${z.x}px, ${z.y}px) scale(${z.s})`;
    svg.style.setProperty("--s", z.s);
    root.classList.toggle("scaled", z.s > 1.01);
    $("#zoomAt").textContent = focus ? D.names[focus] : z.s > 1.01 ? "Zoomed in" : "United States";
  }
  function frame() {
    const r = svg.getBoundingClientRect(), k = Math.max(975 / r.width, 620 / r.height);
    return { k, ox: (r.width * k - 975) / 2, oy: (r.height * k - 620) / 2, r };
  }
  function zoomTo(st) {
    if (!st) { setZoom({ s: 1, x: 0, y: 0 }, true); return; }
    const b = paths[st].getBBox(), f = frame(), W = 975 + 2 * f.ox, H = 620 + 2 * f.oy;
    const s = Math.min(W * 0.86 / b.width, H * 0.86 / b.height, 40);
    setZoom({ s, x: 975 / 2 - s * (b.x + b.width / 2), y: 620 / 2 - s * (b.y + b.height / 2) }, true);
  }
  function choose(st, who) {
    const changed = st !== focus;
    focus = st || "";
    pick = who || "";
    if (changed || !focus) zoomTo(focus);
    const sel = $("#state");
    if (sel && changed && (!focus || [...sel.options].some(o => o.value === focus))) { sel.value = focus; sel.dispatchEvent(new Event("input")); }
    if (focus && chamberOf(view) && !SLD[focus]) loadSLD(focus).then(paint);
    paint();
  }
  function step(f) {
    const s = Math.max(1, Math.min(zoom.s * f, 80)), cx = (975 / 2 - zoom.x) / zoom.s, cy = (620 / 2 - zoom.y) / zoom.s;
    if (s <= 1.01) { choose(""); return; }
    setZoom({ s, x: 975 / 2 - s * cx, y: 620 / 2 - s * cy }, true);
  }
  function setModes(m, add) {
    if (add || multi) {
      modes = modes.includes(m) ? modes.filter(x => x !== m) : modes.concat(m).slice(-3);
      if (!modes.length) modes = [m];
      if (add) multi = true;
    } else modes = [m];
    paint();
  }

  /* ---------- search boxes ---------- */
  function combo(input, list, items, onPick) {
    let at = -1, shown = [];
    const close = () => { list.hidden = true; input.setAttribute("aria-expanded", "false"); at = -1; };
    const show = () => {
      const q = input.value.trim().toLowerCase();
      shown = items().filter(o => !q || o.label.toLowerCase().includes(q) || (o.also || "").toLowerCase().includes(q)).slice(0, 40);
      list.innerHTML = shown.length ? shown.map((o, i) => `<li role="option" id="${list.id}-${i}" data-i="${i}"><span>${o.mark ? `<mark class="hl${o.mark === "g" ? " g" : ""}">${esc(o.label)}</mark>` : esc(o.label)}</span><small>${esc(o.hint || "")}</small></li>`).join("") : `<li class="none">Nothing found</li>`;
      list.hidden = false; input.setAttribute("aria-expanded", "true"); at = -1;
    };
    const mark = () => list.querySelectorAll("[role=option]").forEach((li, i) => { li.classList.toggle("active", i === at); if (i === at) { li.scrollIntoView({ block: "nearest" }); input.setAttribute("aria-activedescendant", li.id); } });
    input.addEventListener("focus", show);
    input.addEventListener("input", show);
    input.addEventListener("keydown", e => {
      if (e.key === "ArrowDown") { e.preventDefault(); if (list.hidden) show(); at = Math.min(at + 1, shown.length - 1); mark(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); at = Math.max(at - 1, 0); mark(); }
      else if (e.key === "Enter") { e.preventDefault(); const o = shown[at < 0 ? 0 : at]; if (o) { onPick(o); close(); input.blur(); } }
      else if (e.key === "Escape") close();
    });
    list.addEventListener("mousedown", e => { const li = e.target.closest("[data-i]"); if (li) { e.preventDefault(); onPick(shown[+li.dataset.i]); close(); input.blur(); } });
    input.addEventListener("blur", () => setTimeout(close, 120));
  }
  function findItems() {
    const out = Object.keys(D.names).map(st => ({ label: D.names[st], hint: "State", st }));
    const mk = p => onAny(p) ? (onSafety(p) ? "g" : "a") : "";
    Object.entries(GOV).forEach(([st, g]) => out.push({ label: g[0], hint: `Governor, ${st}`, st }));
    Object.keys(D.sen).forEach(st => sen(st).forEach(s => out.push({ label: s.name, hint: `US senator, ${st}`, st, who: s.id, view: "senate", mark: mk(s) })));
    house.forEach(h => out.push({ label: h.name, hint: `US House, ${h.st} ${h.d || "at large"}`, st: h.st, who: h.id, view: "house", mark: mk(h) }));
    Object.values(slAI).flat().forEach(m => out.push({ label: m.name, hint: `State ${m.ch === "u" ? "senate" : "house"}, ${m.st} ${m.district}`, st: m.st, who: m.id, view: m.ch === "u" ? "ssen" : "shouse", mark: mk(m) }));
    bills.forEach(b => out.push({ label: `${b.st} ${b.id} ${b.title}`, also: b.who.map(w => w[1]).join(" "), hint: "State bill", st: b.st }));
    return out;
  }

  /* ---------- events ---------- */
  function wire() {
    const tip = $("#atlasTip"), stage = $("#atlasStage");
    let drag = null, moved = false;
    const place = (ev, html) => {
      const r = stage.getBoundingClientRect();
      tip.innerHTML = html; tip.hidden = false;
      const xx = ev.clientX - r.left, yy = ev.clientY - r.top;
      const below = yy + 14 + tip.offsetHeight < r.height + 230;
      tip.style.transform = `translate(${Math.max(4, Math.min(xx + 14, r.width - tip.offsetWidth - 4))}px, ${below ? yy + 14 : yy - tip.offsetHeight - 10}px)`;
    };
    svg.addEventListener("pointermove", ev => {
      if (drag) {
        const k = frame().k, dx = (ev.clientX - drag.x) * k, dy = (ev.clientY - drag.y) * k;
        if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
        setZoom({ s: zoom.s, x: drag.zx + dx, y: drag.zy + dy }, false);
        tip.hidden = true;
        return;
      }
      const t = ev.target.closest("[data-st]");
      if (!t) { tip.hidden = true; return; }
      place(ev, tipText(t.dataset.st, t.dataset.d && view === "house" ? t.dataset.d : null, t.dataset.sd, t.dataset.nd));
    });
    svg.addEventListener("pointerleave", () => { tip.hidden = true; });
    svg.addEventListener("pointerdown", ev => {
      if (zoom.s <= 1.01) return;
      drag = { x: ev.clientX, y: ev.clientY, zx: zoom.x, zy: zoom.y }; moved = false;
      svg.setPointerCapture(ev.pointerId);
    });
    svg.addEventListener("pointerup", ev => {
      const wasDrag = drag && moved;
      drag = null;
      if (wasDrag) return;
      const hit = document.elementFromPoint(ev.clientX, ev.clientY), t = hit && hit.closest && hit.closest("[data-st]");
      if (!t) return;
      const st = t.dataset.st;
      if (focus === st && t.dataset.d && view === "house") choose(st, t.dataset.d);
      else if (focus === st && t.dataset.sd && SLD[st]) { const u = SLD[st].byDid[t.dataset.sd] || []; choose(st, u.length ? u[0].id : ""); }
      else if (t.dataset.nd && NAT[chamberOf(view)]) { const u = NAT[chamberOf(view)].units[t.dataset.nd].mem; choose(st, u.length ? u[0].id : ""); }
      else choose(st, "");
    });
    /* The wheel zooms about the pointer. Like the industry map, it holds the page for a moment once the map is all the way out,
       and leaves alone a wheel that was already scrolling the page when the pointer came over the map. */
    let wheelOff = -1e9, outAt = -1e9;
    window.addEventListener("wheel", e => { if (!(e.target instanceof Node) || !svg.contains(e.target)) wheelOff = performance.now(); }, { passive: true, capture: true });
    svg.addEventListener("wheel", ev => {
      const now = performance.now(), pinch = ev.ctrlKey || ev.metaKey;
      if (!pinch && now - wheelOff < 350) { wheelOff = now; return; }
      const raw = ev.deltaY * (ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? 400 : 1);
      const dy = Math.max(-120, Math.min(120, raw));
      if (dy > 0 && zoom.s <= 1.01) { if (now - outAt < 700) ev.preventDefault(); return; }
      ev.preventDefault();
      tip.hidden = true;
      const f = frame(), mx = (ev.clientX - f.r.left) * f.k - f.ox, my = (ev.clientY - f.r.top) * f.k - f.oy;
      const s = Math.max(1, Math.min(zoom.s * Math.exp(-dy * (pinch ? 0.01 : 0.0022)), 80));
      if (s <= 1.01) { outAt = now; if (focus) choose(""); else setZoom({ s: 1, x: 0, y: 0 }, false); return; }
      const wx = (mx - zoom.x) / zoom.s, wy = (my - zoom.y) / zoom.s;
      setZoom({ s, x: mx - s * wx, y: my - s * wy }, false);
    }, { passive: false });
    $("#zoomIn").addEventListener("click", () => step(1.6));
    $("#zoomOut").addEventListener("click", () => step(1 / 1.6));
    $("#atlasAll").addEventListener("click", () => choose(""));
    document.querySelectorAll("#atlasTabs button").forEach(b => b.addEventListener("click", () => { view = b.dataset.view; pick = ""; if (chamberOf(view)) { loadNat(chamberOf(view)).then(paint); if (focus) loadSLD(focus).then(paint); } paint(); }));
    document.querySelectorAll("#atlasModes button[data-mode], #atlasKeys button").forEach(b => b.addEventListener("click", e => setModes(b.dataset.mode, e.shiftKey)));
    document.querySelectorAll("#eraSwitch button").forEach(b => b.addEventListener("click", () => { setEra(b.dataset.era); pick = ""; paint(); }));
    $("#atlasMulti").addEventListener("click", () => { multi = !multi; if (!multi) modes = modes.slice(0, 1); paint(); });
    combo($("#atlasFind"), $("#atlasFindList"), findItems, o => { $("#atlasFind").value = ""; if (o.view) view = o.view; choose(o.st, o.who || ""); });
    combo($("#atlasStep"), $("#atlasStepList"), () => D.ms.map((m, i) => ({ label: `${i + 1}. ${m}`, n: i + 1, hint: KEYS.includes(i + 1) ? "on a button" : "" })), o => setModes("s" + o.n, false));
    const P = $("#atlasPanel");
    P.addEventListener("click", e => {
      const go = e.target.closest("[data-go]");
      if (go) choose(go.dataset.go);
      if (e.target.closest("#atlasBack")) choose("");
      const sl = e.target.closest("[data-sl]");
      if (sl) {
        const [st, id] = sl.dataset.sl.split("|"), m = (slAI[st] || []).find(x => x.id === id);
        if (m) view = m.ch === "u" ? "ssen" : "shouse";
        choose(st, id);
      }
    });
    P.addEventListener("toggle", e => {
      const d = e.target;
      if (!d.classList || !d.classList.contains("why") || !d.open || !WHY) return;
      const [, st, id] = d.dataset.k.split("|"), p = findPerson(st, id);
      if (p) d.querySelector(".whyb").innerHTML = whyBody(p);
    }, true);
    const tl = $("#atlasTimeline");
    tl.addEventListener("pointermove", ev => {
      const m = ev.target.closest(".tl-m"), so = ev.target.closest(".tl-st");
      if (m && focus) {
        const ns = m.dataset.steps.split(",").map(Number), r = cal[focus][ns[0]];
        const span = r.kind === "date" ? r.dates.map(fmt).join(", ") : `${fmt(r.start)} to ${fmt(r.end)}`;
        place(ev, `<b>${ns.map(n => n + ". " + esc(stepName(n))).join("<br>")}</b><br>${span} <small>${esc(CERT[r.cert])}</small><br><small>${esc(r.text)}</small>`);
      } else if (so) {
        const n = +(modes.find(isStepMode) || "s8").slice(1), d = deadline(so.dataset.go, n);
        place(ev, `<b>${esc(D.names[so.dataset.go])}</b> ${fmt(d.date)}${d.kind === "next" ? ", " + inDays(d.days) : ", passed"} <small>${esc(CERT[d.r.cert])}</small>`);
      } else tip.hidden = true;
    });
    tl.addEventListener("pointerleave", () => { tip.hidden = true; });
    tl.addEventListener("click", ev => {
      const so = ev.target.closest(".tl-st");
      if (so) choose(so.dataset.go);
      const m = ev.target.closest(".tl-m");
      if (m) setModes("s" + m.dataset.steps.split(",")[0], ev.shiftKey);
    });
    /* A date box fires a change on every digit typed (year 0002 on the way to 2027), so the date applies only when the form is sent. */
    const form = $("#dateForm"), box = $("#from"), apply = $("#apply");
    if (form && box) {
      box.min = "2026-11-01"; box.max = "2027-12-31"; box.value = from;
      const pending = () => apply && apply.classList.toggle("ghost", box.value === from);
      box.addEventListener("input", pending);
      form.addEventListener("submit", ev => { ev.preventDefault(); from = dateBox(); box.value = from; pending(); paint(); });
      pending();
    }
    window.addEventListener("keydown", e => { if (e.key === "Escape" && focus && !e.target.closest("input, select, textarea")) choose(""); });
    if (window.ResizeObserver) new ResizeObserver(() => timeline()).observe(tl);
  }
  function tipText(st, id, sd, nd) {
    const lines = [];
    if (nd && NAT[chamberOf(view)]) {
      const u = NAT[chamberOf(view)].units[nd];
      lines.push(`<b>${esc(D.names[st])}, ${esc(u.name)}</b>`);
      u.mem.forEach(m => lines.push(`${esc(m.name)}${m.flag === "n" ? " (new)" : ""} ${chip(m.party)}${m.nb ? ` <span class="nb${m.safe ? " g" : ""}">${m.nb} AI bill${m.nb > 1 ? "s" : ""}</span>` : ""}`));
      if (!u.mem.length) lines.push("No member matched to this district");
      return lines.join("<br>");
    }
    if (id) {
      const h = houseById[id];
      if (h) { const e = eff(h); lines.push(`<b>${esc(st)} ${h.d || "at large"}</b> ${esc(h.name)} ${chip(h.party)}${onAny(h) ? ` <span class="nb${onSafety(h) ? " g" : ""}">${h.fb.length} AI bill${h.fb.length > 1 ? "s" : ""}</span>` : ""}`, `${h.pvi ? "PVI " + esc(h.pvi) + ", " : ""}AI safety score ${e.v == null ? "none" : e.v + (e.src === "bill" ? ", from a bill" : "")}`); }
    } else if (sd && SLD[st]) {
      const f = (SLD[st].raw[chFor(st)] || {})[sd], u = SLD[st].byDid[sd] || [];
      lines.push(`<b>${esc(f ? f.n : sd)}</b>`);
      u.forEach(m => lines.push(`${esc(m.name)}${m.flag === "n" ? " (new)" : ""} ${chip(m.party)}${onAny(m) ? ` <span class="nb${onSafety(m) ? " g" : ""}">${m.sb.length} AI bill${m.sb.length > 1 ? "s" : ""}</span>` : ""}`));
      if (!u.length) lines.push("No member matched to this district");
    } else {
      lines.push(`<b>${esc(D.names[st])}</b>`);
      modes.forEach(m => lines.push(tipLine(m, st)));
    }
    return lines.join("<br>");
  }
  function tipLine(mode, st) {
    const ch = chamberOf(view);
    if (mode === "party") {
      if (view === "governor") { const g = GOV[st]; return `${esc(g[0])} ${chip(g[1])}`; }
      if (view === "senate") return sen(st).map(s => esc(s.name) + " " + chip(s.party)).join(", ");
      if (ch) { const c = (SL[st] || {})[ch] || [0, 0, 0]; return `${c[0]} D, ${c[1]} R${c[2] ? ", " + c[2] + " other" : ""}`; }
      const a = houseBy[st] || [], d = a.filter(x => x.party === "D").length;
      return `${d} D, ${a.length - d} R`;
    }
    if (mode === "ai") {
      if (view === "governor") { const sb = billsBy[st] || []; return !D.checked[st] ? "State bills not read yet" : sb.length + " state AI bills"; }
      if (ch) { const c = (SL[st] || {})[ch]; return !D.checked[st] ? "State bills not read yet" : `${c ? c[4] : 0} on AI safety bills, ${c ? c[3] : 0} on any AI bill`; }
      const v = bestOf(view === "senate" ? sen(st) : houseBy[st] || []);
      return `Highest AI safety score ${v == null ? "none" : v}`;
    }
    const d = deadline(st, +mode.slice(1));
    return `${esc(SHORT[+mode.slice(1) - 1])}: ${d.kind === "next" ? fmt(d.date) + ", " + inDays(d.days) : d.kind === "passed" ? "passed " + fmt(d.date) : d.kind === "open" ? "no fixed deadline" : "no date"}`;
  }

  /* ---------- start ---------- */
  document.querySelectorAll("#atlasTabs button").forEach(b => {
    const ch = chamberOf(b.dataset.view);
    if (ch) { const n = Object.entries(SL).reduce((t, [st, s]) => t + (s[ch] && !(st === "NE" && ch === "l") ? s[ch][0] + s[ch][1] + s[ch][2] : 0), 0); b.querySelector("small").textContent = n.toLocaleString(); }
  });
  fetch("policy-map-geo.json").then(r => r.json()).then(raw => {
    G = raw; G.pts = decode(raw);
    draw();
    paint();
    if (focus) { const f = focus; focus = ""; choose(f); }
    if (chamberOf(view)) loadNat(chamberOf(view)).then(paint);
    return fetch("policy-map-people.json").then(r => r.json()).then(w => { WHY = w; paint(); });
  }).catch(err => { console.error(err); $("#atlasStage").insertAdjacentHTML("afterbegin", '<p class="meta">The map could not load.</p>'); });
})();
