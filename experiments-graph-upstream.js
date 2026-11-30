/* The upstream trace of Experiment 05: four organisations traced to the money behind their funders, then every third party with money on record.
   Data: dependency-data.js (evidence/dependency/build.py). A path's share is the product of the shares along it; nothing is drawn that the data does not hold. */
(function () {
  "use strict";
  const D = window.DEPEND, F = window.FIELD, R = window.REPORT, root = document.getElementById("q-trace");
  if (!D || !root) return;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const money = v => v >= 1e9 ? "$" + (v / 1e9).toFixed(1) + "B" : v >= 1e6 ? "$" + (v >= 1e8 ? Math.round(v / 1e6) : (v / 1e6).toFixed(1)) + "M" : "$" + Math.max(1, Math.round(v / 1e3)) + "k";
  const pct = x => x <= 0 ? "0%" : x < 0.0095 ? "under 1%" : x > 0.9905 && x < 1 ? "over 99%" : Math.round(x * 100) + "%";
  const pct1 = x => (x * 100).toFixed(1) + "%";
  const NS = "http://www.w3.org/2000/svg";
  const CLS = ["lab", "stake", "none", "unknown"];
  const CLSNAME = { lab: "A lab pays", stake: "Giver named as an investor in a lab", none: "No lab tie on record", unknown: "Donors not named" };
  const orgOf = Object.fromEntries(D.orgs.map(o => [o.k, o]));
  const entOf = Object.fromEntries(F.entries.map(e => [e.id.replace(/^f_/, ""), e]));
  const name = k => (entOf[k] || {}).name || k, short = k => (entOf[k] || {}).short || k;
  const T = D.meta.usd, tip = $("#tip");

  /* ---------- figures in the text ---------- */
  const mtOf = o => o.s.reduce((a, [so, c, x]) => a + (so === "moskovitz" && c === "stake" ? x : 0), 0);
  const mtUsd = D.orgs.reduce((a, o) => a + o.usd * mtOf(o), 0);
  const linked = o => o.c[0] + o.c[1];
  const put = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  put("uN", D.orgs.length); put("uOver", D.orgs.filter(o => linked(o) > 0.5).length); put("uOf", D.meta.of);
  put("uStake0", pct1(D.meta.tot[1] / T)); put("uStake", pct1(D.meta.tot[1] / T)); put("uNoMT", pct1((D.meta.tot[1] - mtUsd) / T)); put("uLab", pct1(D.meta.tot[0] / T)); put("uMT", pct1(mtUsd / T));
  put("uNone", pct1(D.meta.tot[2] / T)); put("uUnk", pct1(D.meta.tot[3] / T)); put("uUsd", money(T));
  put("uOver2", D.orgs.filter(o => linked(o) - mtOf(o) > 0.5).length);

  /* ---------- a path in words ---------- */
  function pathText(k, p) {
    const [so, c, fs] = p, S = D.sources[so];
    const chain = [S.name].concat(fs.filter(f => f !== "investment").map(f => f.startsWith("@") ? short(f.slice(1)) : D.funders[f] || f), [short(k)]);
    const uniq = chain.filter((v, i) => i === 0 || v !== chain[i - 1]);
    return (c === "stake" ? "Stake in " + (S.lab === "anthropic" ? "Anthropic" : "a lab") + ", held by " : "") + uniq.join(" → ");
  }

  /* ---------- the stage: three scenes ---------- */
  const A = $("#upA"), B = $("#upB"), C = $("#upC");
  [A, B].forEach(z => { z.innerHTML = `<svg aria-hidden="true"></svg><div class="up-lbs"></div>`; });
  const size = z => { z.classList.toggle("compact", z.clientWidth <= 620); return [z.clientWidth, z.clientHeight]; };
  const el = (n, a, p) => { const e = document.createElementNS(NS, n); Object.entries(a).forEach(([k, v]) => e.setAttribute(k, v)); if (p) p.appendChild(e); return e; };

  /* ---------- scene A: the four, traced upstream ---------- */
  const FOUR = ["redwood_research", "apollo", "metr", "goodfire"];
  const FUND_ORDER = ["coefficient-giving", "sff", "frontier-model-forum-ai-safety-fund", "advanced-research-invention-agency", "manifund", "longview-philanthropy", "future-of-life-institute", "audacious-project", "commit", "gfA", "gfB"];
  const FUND_NAME = { commit: "METR’s $71M of commitments, 2026", gfA: "Goodfire’s Series A, 2025", gfB: "Goodfire’s Series B, 2026", sff: "Survival and Flourishing Fund" };
  const GIVERS = ["moskovitz", "tallinn", "schmidt", "macro", "fmf", "uk", "unk", "buterin", "packard", "g_aud", "g_metr", "anthropic", "g_gfa", "g_gfb"];
  const GIVER_NAME = { unk: "Donors not named", g_aud: "Audacious donors, a named group", g_metr: "Supporters METR names, no amounts", g_gfa: "Menlo, Lightspeed and four others", g_gfb: "B Capital, Lightspeed and seven others", fmf: "The labs, through their forum", anthropic: "Anthropic, as an investor", macro: "Macroscopic", moskovitz: "Dustin Moskovitz and Cari Tuna", schmidt: "Eric Schmidt" };
  const LABS = [["openai", "OpenAI"], ["anthropic", "Anthropic"], ["deepmind", "Google DeepMind"], ["meta", "Meta"], ["amazon", "Amazon"]];
  /* named by the organisation itself, with no amount */
  const NAMED = [["schmidt", "metr", "METR names Schmidt Sciences among the donors to its $71M. No amount."], ["schmidt", "goodfire", "Goodfire names Eric Schmidt in its Series B. No amount."], ["macro", "apollo", "Apollo names Macroscopic Ventures in its seed round. No amount."]];
  /* access, not money */
  const ACCESS = [["openai", "metr"], ["anthropic", "metr"], ["deepmind", "metr"], ["meta", "metr"], ["amazon", "metr"], ["openai", "apollo"], ["anthropic", "apollo"], ["openai", "redwood_research"], ["anthropic", "redwood_research"]];
  const HELD = { moskovitz: 1, tallinn: 1, schmidt: 1, macro: 1 };

  const ribbons = [];
  FOUR.forEach(k => orgOf[k].paths.forEach(p => {
    const [so, c, fs, x] = p;
    const f = so === "g_metr" || so === "packard" ? "commit" : so === "g_gfb" ? "gfB" : fs[0] === "investment" ? "gfA" : fs[fs.length - 1];
    /* a group whose split is not published is drawn in two parts, the estimated share with a lab stake and the rest */
    if (c === "group") { const m = D.groups[so].sim[0]; [["stake", m], ["none", 1 - m]].forEach(([cc, w]) => { if (w > 0) ribbons.push({ k, g: so, f, c: cc, x: x * w, p, est: true }); }); }
    else ribbons.push({ k, g: c === "unknown" ? "unk" : so, f, c, x, p });
  }));
  const sum = (key, v) => ribbons.filter(r => r[key] === v).reduce((a, r) => a + r.x, 0);

  let hot = null;
  function drawA() {
    const [w, h] = size(A);
    if (!w || !h) return;
    const wide = w > 620, svg = $("svg", A), lbs = $(".up-lbs", A);
    svg.innerHTML = ""; lbs.innerHTML = "";
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    const top = wide ? 34 : 24, nw = wide ? 10 : 7, H = h - top - 8, gap = wide ? 8 : 4, slot = wide ? 30 : 22;
    const X = wide ? { lab: 8, g: w * 0.235, f: w * 0.53, o: w * 0.845 } : { lab: 5, g: w * 0.21, f: w * 0.5, o: w * 0.79 };
    const colW = { lab: X.g - X.lab - 22, g: X.f - X.g - nw - 14, f: X.o - X.f - nw - 14, o: w - X.o - nw - 8 };
    const cols = {
      o: FOUR.map(k => ({ id: k, v: 1, label: short(k), sub: money(orgOf[k].usd) })),
      f: FUND_ORDER.map(f => ({ id: f, v: sum("f", f), label: FUND_NAME[f] || D.funders[f] || f })).filter(n => n.v > 0),
      g: GIVERS.map(g => ({ id: g, v: sum("g", g), label: GIVER_NAME[g] || D.sources[g].name }))
    };
    const need = (c, k) => c.reduce((a, n) => a + Math.max(n.v * k, slot), 0) + gap * (c.length - 1);
    let lo = 0, hi = H;
    for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (Object.values(cols).every(c => need(c, m) <= H)) lo = m; else hi = m; }
    const k = lo, at = { o: {}, f: {}, g: {} };
    Object.entries(cols).forEach(([c, ns]) => {
      const extra = (H - need(ns, k)) / Math.max(1, ns.length - 1), g = Math.min(gap + extra, c === "o" ? 60 : gap + extra);
      let y = top + (H - (need(ns, k) + (g - gap) * (ns.length - 1))) / 2;
      ns.forEach(n => { const s = Math.max(n.v * k, slot), nh = Math.max(n.v * k, 3); n.y = y + (s - nh) / 2; n.h = nh; n.mid = y + s / 2; at[c][n.id] = n; y += s + g; });
    });
    /* stack the ribbons at every node */
    const ord = { k: FOUR, f: FUND_ORDER, g: GIVERS };
    const stack = (col, key, by1, by2, prop) => Object.values(at[col]).forEach(n => {
      let y = n.y;
      ribbons.filter(r => r[key] === n.id).sort((a, b) => ord[by1].indexOf(a[by1]) - ord[by1].indexOf(b[by1]) || ord[by2].indexOf(a[by2]) - ord[by2].indexOf(b[by2])).forEach(r => { r[prop] = y + r.x * k / 2; y += r.x * k; });
    });
    stack("o", "k", "f", "g", "yo"); stack("f", "f", "k", "g", "yf2"); stack("f", "f", "g", "k", "yf1"); stack("g", "g", "f", "k", "yg");
    const curve = (x0, y0, x1, y1) => { const c = (x0 + x1) / 2; return `M${x0} ${y0}C${c} ${y0} ${c} ${y1} ${x1} ${y1}`; };
    const gR1 = el("g", { class: "c-g" }, svg), gR2 = el("g", {}, svg);
    ribbons.forEach(r => {
      const sw = Math.max(r.x * k, 1.4);
      r.e1 = el("path", { class: "rb r1" + (r.est ? " est" : ""), "data-c": r.c, d: curve(X.g + nw, r.yg, X.f, r.yf1), "stroke-width": sw }, gR1);
      r.e2 = el("path", { class: "rb r2" + (r.est ? " est" : ""), "data-c": r.c, d: curve(X.f + nw, r.yf2, X.o, r.yo), "stroke-width": sw }, gR2);
      [r.e1, r.e2].forEach(e => { e.__r = r; });
    });
    /* stakes and named givers: lines, not flows */
    const gS = el("g", { class: "c-lab" }, svg), gN = el("g", { class: "c-named" }, svg), gAcc = el("g", { class: "c-acc" }, svg);
    const labY = i => top + H * (wide ? 0.1 + 0.2 * i : 0.08 + 0.21 * i);
    const LY = Object.fromEntries(LABS.map(([id], i) => [id, labY(i)]));
    const tie = (g, id, cls, txt) => { const n = at.g[g], e = el("path", { class: "tie " + cls, d: curve(X.lab + 14, LY[id], X.g, n.mid) }, gS); e.__t = txt; };
    GIVERS.filter(g => HELD[g]).forEach(g => tie(g, "anthropic", "stk", `<b>${esc(GIVER_NAME[g] || D.sources[g].name)}</b>${esc(D.sources[g].why)}`));
    ["openai", "anthropic", "deepmind"].forEach(id => tie("fmf", id, "pay", `<b>AI Safety Fund</b>${esc(D.sources.fmf.why)}`));
    tie("anthropic", "anthropic", "pay", `<b>Anthropic’s stake in Goodfire</b>${esc(D.sources.anthropic.why)}`);
    NAMED.forEach(([g, o, txt]) => {
      const n = at.g[g], e = el("path", { class: "tie nam", d: curve(X.g + nw, n.mid, X.o, at.o[o].y + at.o[o].h * (g === "schmidt" ? 0.9 : 0.5)) }, gN);
      e.__t = `<b>${esc(GIVER_NAME[g])}</b>${esc(txt)}`;
    });
    const seen = {}, cnt = {};
    ACCESS.forEach(([, o]) => { cnt[o] = (cnt[o] || 0) + 1; });
    ACCESS.forEach(([l, o]) => {
      const i = seen[o] = (seen[o] || 0) + 1, n = at.o[o], y = n.y + n.h * i / (cnt[o] + 1);
      const e = el("path", { class: "tie acc", d: curve(X.lab + 14, LY[l], X.o, y) }, gAcc);
      e.__t = `<b>${esc(LABS.find(z => z[0] === l)[1])} and ${esc(short(o))}</b>Model access, tokens, data or staff time. Not money.`;
    });
    /* nodes and names */
    const gG = el("g", { class: "c-g" }, svg), gF = el("g", {}, svg), gL = el("g", { class: "c-lab" }, svg);
    const tag = (cls, x, y, wd, t, sub) => `<span class="ul ${cls}" style="left:${x}px;top:${y}px;width:${wd}px"><b>${esc(t)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span>`;
    let out = "";
    cols.o.forEach(n => {
      el("rect", { class: "nd", x: X.o, y: n.y, width: nw, height: n.h, rx: 2 }, gF);
      out += tag("o", X.o + nw + 8, n.mid, colW.o, n.label, n.sub);
      const c = cnt[n.id] || 0;
      out += `<span class="ul acct" style="left:${X.o + nw + 8}px;top:${n.mid + (wide ? 30 : 24)}px;width:${colW.o}px"><small>${c ? c + " labs give access" : "None on record"}</small></span>`;
    });
    cols.f.forEach(n => { el("rect", { class: "nd", x: X.f, y: n.y, width: nw, height: n.h, rx: 2 }, gF); out += tag("f", X.f + nw + 7, n.mid, colW.f, n.label); });
    cols.g.forEach(n => {
      const z = HELD[n.id] && !n.v;
      if (z) el("circle", { class: "nd named", cx: X.g + nw / 2, cy: n.mid, r: 4 }, gN); else el("rect", { class: "nd", x: X.g, y: n.y, width: nw, height: n.h, rx: 2 }, gG);
      out += tag("g" + (z ? " nm" : ""), X.g + nw + 7, n.mid, colW.g, n.label, z ? "named, no amount" : /^g_/.test(n.id) ? (D.groups[n.id].sim[0] ? "about " + pct(D.groups[n.id].sim[0]) + " with a lab stake, estimated" : "no lab stake on record") : "");
    });
    LABS.forEach(([id, t]) => { el("circle", { class: "nd labn", "data-lab": id, cx: X.lab + 7, cy: LY[id], r: wide ? 7 : 5 }, gL); out += tag("l" + (id === "meta" || id === "amazon" ? " late" : ""), X.lab + 20, LY[id], colW.lab, t); });
    $$('[data-lab="meta"],[data-lab="amazon"]', gL).forEach(e => e.classList.add("late"));
    out += `<span class="ul hd l" style="left:${X.lab}px">Lab</span><span class="ul hd g" style="left:${X.g}px">Whose money</span><span class="ul hd f" style="left:${X.f}px">Who gives it</span><span class="ul hd o" style="left:${X.o}px">${wide ? "Organisation" : "Who gets it"}</span>`;
    lbs.innerHTML = out;
  }
  A.addEventListener("pointermove", e => {
    const p = e.target.closest && e.target.closest("path"), r = p && p.__r, st = +A.dataset.s;
    if (r && st !== 3) {
      if (hot !== r) { hot = r; A.classList.add("hov"); ribbons.forEach(z => [z.e1, z.e2].forEach(x => x.classList.toggle("hot", z === r))); }
      const gr = r.est && D.groups[r.p[0]];
      if (gr && st > 0) { tipAt(e, `<b>${esc(D.sources[r.p[0]].name)}: ${esc(pct(r.p[3]))} of ${esc(short(r.k))}’s recorded money</b>${esc(gr.members.map(m => m[0] + (m[1] ? " (lab stake)" : "")).join(", "))}. Split not published. Estimated part with a stake: ${pct(gr.sim[0])}, range ${pct(gr.sim[1])} to ${pct(gr.sim[2])}.`); return; }
      const body = st === 0 ? (FUND_NAME[r.f] || D.funders[r.f] || r.f) + " → " + short(r.k) : pathText(r.k, r.p);
      tipAt(e, `<b>${esc(pct(st === 0 ? ribbons.filter(z => z.k === r.k && z.f === r.f).reduce((a, z) => a + z.x, 0) : r.x))} of ${esc(short(r.k))}’s recorded money</b>${esc(body)}${st > 0 && r.c === "stake" ? ". Inferred, " + (r.p[2].length + 1) + " steps." : ""}`);
    } else if (p && p.__t) tipAt(e, p.__t); else clearA();
  });
  const clearA = () => { if (hot) { hot = null; A.classList.remove("hov"); ribbons.forEach(z => [z.e1, z.e2].forEach(x => x.classList.remove("hot"))); } tip.hidden = true; };
  A.addEventListener("pointerleave", clearA);
  function tipAt(e, html) {
    tip.innerHTML = html; tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.transform = `translate(${Math.max(8, Math.min(e.clientX + 14, window.innerWidth - w - 8))}px, ${e.clientY + 18 + h > window.innerHeight ? e.clientY - h - 12 : e.clientY + 18}px)`;
  }

  /* ---------- scene B: every third party with money on record ---------- */
  const groupOf = k => { if (R.home[k]) return R.home[k][0]; const e = entOf[k]; return R.groups.find(g => e.cats.includes(g)) || "other"; };
  const catLabel = Object.fromEntries(F.cats.map(c => [c.id, c.label]));
  const rows = R.groups.concat(["other"]).map(g => ({ g, items: D.orgs.filter(o => groupOf(o.k) === g) })).filter(r => r.items.length);
  const dom = (o, mode) => { const c = o.e.slice(), m = mode ? mtOf(o) : 0; c[1] -= m; c[2] += m; return CLS[c.indexOf(Math.max(...c))]; };
  const val = (o, mode) => Math.max(0, o.e[0] + o.e[1] - (mode ? mtOf(o) : 0));
  let dots = [];
  function drawB() {
    const [w, h] = size(B);
    if (!w || !h) return;
    const wide = w > 620, svg = $("svg", B), lbs = $(".up-lbs", B);
    svg.innerHTML = ""; svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    const left = wide ? 148 : 14, right = wide ? 26 : 14, top = 10, bot = wide ? 58 : 52, H = h - top - bot;
    const px = v => left + v * (w - left - right);
    const wt = rows.map(r => Math.sqrt(r.items.length) + 1.2), tw = wt.reduce((a, b) => a + b, 0);
    let y = top, out = "";
    const kr = (wide ? 17 : 11) /Math.sqrt(Math.max(...D.orgs.map(o => o.usd)));
    const rad = o => Math.max(Math.sqrt(o.usd) * kr, wide ? 3 : 2.2);
    [0, 0.25, 0.5, 0.75, 1].forEach(v => { el("line", { class: "gl", x1: px(v), x2: px(v), y1: top, y2: top + H }, svg); out += `<span class="ul ax" style="left:${px(v)}px;top:${top + H + 6}px">${v * 100}%</span>`; });
    out += `<span class="ul axt" style="left:${left}px;width:${w - left - right}px;top:${top + H + 26}px">Share of recorded money that traces to a lab, or to a giver named as an investor in one</span>`;
    dots = [];
    rows.forEach((r, i) => {
      const rh = H * wt[i] / tw, cy = y + rh / 2;
      if (i) el("line", { class: "rl", x1: 0, x2: w, y1: y, y2: y }, svg);
      out += wide ? `<span class="ul rw" style="left:0;top:${cy}px;width:${left - 22}px"><b>${esc(r.g === "other" ? "Other" : catLabel[r.g])}</b><small>${r.items.length}</small></span>` : `<span class="ul rw s" style="left:${left}px;top:${y + 2}px;width:${w - left - right}px"><b>${esc(r.g === "other" ? "Other" : catLabel[r.g])}</b></span>`;
      const pos = [0, 1].map(mode => {
        const placed = [], at = new Map();
        r.items.slice().sort((a, b) => b.usd - a.usd).forEach(o => {
          const q = rad(o), x0 = Math.min(w - right, Math.max(left, px(val(o, mode))));
          let best = null;
          for (let s = 0; s < 2400 && !best; s++) {
            const ring = Math.floor(Math.sqrt(s)), a = s * 2.399963, d = ring * 1.5;
            const x = Math.min(w - 4 - q, Math.max(left - 12 + Math.min(q, 12), x0 + Math.cos(a) * d * 0.8)), yy = cy + Math.sin(a) * d;
            if (yy - q < y + (wide ? 1 : 14) || yy + q > y + rh - 1) continue;
            if (placed.every(p => Math.hypot(p.x - x, p.y - yy) >= p.q + q + 1)) best = { x, y: yy, q };
          }
          best = best || { x: x0, y: cy, q };
          placed.push(best); at.set(o.k, best);
        });
        return at;
      });
      r.items.forEach(o => {
        const g = el("g", { class: "dot" + (FOUR.includes(o.k) ? " pk" : "") + (o.lv[1] > 0.5 ? " est" : "") }, svg), c = el("circle", { r: rad(o) }, g);
        g.__o = o; dots.push({ o, g, c, p: [pos[0].get(o.k), pos[1].get(o.k)] });
      });
      y += rh;
    });
    lbs.innerHTML = out + FOUR.map(k => `<span class="ul pkn" data-k="${k}">${esc(short(k))}</span>`).join("");
    placeB(true);
  }
  function placeB() {
    const mode = +B.dataset.m;
    dots.forEach(d => { d.g.style.transform = `translate(${d.p[mode].x}px, ${d.p[mode].y}px)`; d.g.setAttribute("data-c", dom(d.o, mode)); });
    /* names sit beside their bubble, and step down a line when another name is already there */
    const taken = [];
    FOUR.forEach(k => {
      const d = dots.find(z => z.o.k === k), e = $(`.pkn[data-k="${k}"]`, B), p = d && d.p[mode];
      if (!p) return;
      const right = p.x < B.clientWidth * 0.6, wd = e.offsetWidth, x = right ? p.x + p.q + 5 : p.x - p.q - 5 - wd;
      let yy = p.y;
      const hits = () => taken.some(t => x < t[1] && x + wd > t[0] && Math.abs(yy - t[2]) < 15) || dots.some(z => z.o.k !== k && FOUR.includes(z.o.k) && Math.abs(z.p[mode].y - yy) < z.p[mode].q + 8 && z.p[mode].x + z.p[mode].q > x && z.p[mode].x - z.p[mode].q < x + wd);
      for (let n = 0; n < 4 && hits(); n++) yy = p.y + (n % 2 ? -1 : 1) * (p.q + 9 + 7 * n);
      taken.push([x, x + wd, yy]);
      e.style.transform = `translate(${x}px, ${yy}px) translate(0, -50%)`;
    });
  }
  B.addEventListener("pointermove", e => {
    const g = e.target.closest && e.target.closest(".dot");
    if (!g) { tip.hidden = true; return; }
    const o = g.__o, mode = +B.dataset.m;
    const best = o.paths.filter(p => p[1] !== "unknown").slice(0, 2).map(p => `${pct(p[3])}: ${pathText(o.k, p)}`);
    tipAt(e, `<b>${esc(name(o.k))}, ${money(o.usd)}</b>${mode ? pct(val(o, 1)) + " without Moskovitz and Tuna" : pct(val(o, 0)) + " traces to a lab or a stakeholder"}${o.lv[1] > 0.05 ? ", estimated, range " + pct(Math.max(0, o.r[0] - (mode ? mtOf(o) : 0))) + " to " + pct(Math.max(0, o.r[1] - (mode ? mtOf(o) : 0))) : ""}. Givers named with amounts ${pct(o.lv[0])}, named without ${pct(o.lv[1])}, decider only ${pct(o.lv[2] + o.lv[3])}.${best.length ? "<br>" + best.map(esc).join("<br>") : ""}`);
  });
  B.addEventListener("pointerleave", () => { tip.hidden = true; });

  /* ---------- scene C: all of it, by giver ---------- */
  const LATE = { moskovitz: { stake: "Dustin Moskovitz and Cari Tuna, since May 2021", none: "Dustin Moskovitz and Cari Tuna, before the stake" }, tallinn: { stake: "Jaan Tallinn, since May 2021", none: "Jaan Tallinn, before the stake" }, cgother: { unknown: "Other Coefficient Giving donors, not named" } };
  function drawC() {
    const top = D.meta.src.filter(z => z[2] / T >= 0.0035), labRow = [["labs", "lab", D.meta.tot[0]]];
    const list = top.filter(z => z[1] !== "lab").concat(labRow).sort((a, b) => b[2] - a[2]);
    const rest = {}; D.meta.src.filter(z => z[1] !== "lab" && z[2] / T < 0.0035).forEach(z => { rest[z[1]] = (rest[z[1]] || 0) + z[2]; });
    const max = list[0][2], tot = D.meta.tot, grp = D.meta.src.filter(z => z[1] === "group").reduce((a, z) => a + z[2], 0);
    const seg = [["lab", tot[0], "a lab pays"], ["stake", tot[1], "giver named as an investor in a lab"], ["none", tot[2], "no lab tie on record"], ["group", grp, "givers named, split not published"], ["unknown", tot[3] - grp, "donors not named"]];
    C.innerHTML = `<p class="mcap"><b>${money(T)} on record to ${D.orgs.length} third parties, by what it traces to.</b></p>` +
      `<div class="uband">${seg.map(z => `<i data-c="${z[0]}" style="--w:${(z[1] / T * 100).toFixed(2)}"></i>`).join("")}</div>` +
      `<div class="ukey">${seg.map(z => `<span><i data-c="${z[0]}"></i><b>${pct1(z[1] / T)}</b> ${z[2]}</span>`).join("")}</div>` +
      `<div class="ubars">${list.map(([so, c, v]) => `<div><span>${esc(so === "labs" ? "The labs themselves" : (LATE[so] && LATE[so][c]) || D.sources[so].name)}</span><i data-c="${c}" style="--w:${(v / max).toFixed(4)}"></i><em>${pct1(v / T)}</em></div>`).join("")}</div>` +
      `<p class="mcap">Givers under 0.35% are left out of the bars and kept in the totals. Fees that labs pay for evaluations and benchmarks are not published, so the labs’ share is a lower bound.</p>`;
  }

  /* ---------- how well each is traced ---------- */
  const LV = [["A", "Giver named, amount published"], ["B", "Givers named, split not published"], ["C", "Only the decider named"], ["D", "Nothing named"]];
  const bar = (lab, lv, note) => `<div class="lvrow"><span>${esc(lab)}</span><i>${lv.map((v, i) => v > 0 ? `<u data-l="${LV[i][0]}" style="--w:${(v * 100).toFixed(3)}"></u>` : "").join("")}</i><em>${note}</em></div>`;
  const over = n => D.orgs.filter(o => o.lv.slice(0, n).reduce((a, b) => a + b, 0) > 0.5).length;
  $("#lvBars").innerHTML = FOUR.map(k => { const o = orgOf[k]; return bar(short(k), o.lv, pct(o.lv[0] + o.lv[1])); }).join("") + bar("All " + D.orgs.length + ", by money", D.meta.ltot.map(v => v / T), pct((D.meta.ltot[0] + D.meta.ltot[1]) / T));
  $("#lvKey").innerHTML = LV.map(z => `<span><i data-l="${z[0]}"></i>${z[1]}</span>`).join("");
  put("ovA", over(1)); put("ovB", over(2)); put("ovC", over(3)); put("ovN", D.orgs.length);
  const rest = D.orgs.filter(o => o.lv[0] + o.lv[1] <= 0.5); put("ovR", rest.length); put("ovRusd", money(rest.reduce((a, o) => a + o.usd, 0))); put("ovRn", rest.map(o => short(o.k)).join(", "));
  put("uEst", pct1((D.meta.etot[1]) / T)); put("uEr0", pct1(D.meta.erange[0] / T)); put("uEr1", pct1(D.meta.erange[1] / T));
  put("gfS", pct(orgOf.goodfire.e[1])); put("gfR0", pct(orgOf.goodfire.r[0])); put("gfR1", pct(orgOf.goodfire.r[1])); put("mtS", pct(orgOf.metr.e[1])); put("mtR0", pct(orgOf.metr.r[0])); put("mtR1", pct(orgOf.metr.r[1]));
  $("#grTbl").innerHTML = `<thead><tr><th>Group</th><th>Who is named, lab stakes marked</th><th>Where the stake is on record</th><th>Estimated part with a stake</th></tr></thead><tbody>` + Object.entries(D.groups).map(([g, v]) => `<tr><td>${esc(D.sources[g].name)}${D.sources[g].url ? ` <a href="${esc(D.sources[g].url)}">Source</a>` : ""}</td><td>${v.members.map(m => (m[1] ? "<b>" + esc(m[0]) + "</b>" : esc(m[0])) + (v.lead.includes(m[0]) ? " (lead)" : "")).join(", ")}. ${esc(v.note)}</td><td>${esc(v.members.filter(m => m[1]).map(m => m[0] + ": " + m[2]).join("; ") || "None found in the sources read")}</td><td>${pct(v.sim[0])}, range ${pct(v.sim[1])} to ${pct(v.sim[2])}</td></tr>`).join("") + "</tbody>";

  /* ---------- the controls ---------- */
  const pick = (nav, fn) => { const bs = $$("button", nav); bs.forEach(b => b.addEventListener("click", () => { bs.forEach(z => z.setAttribute("aria-pressed", String(z === b))); fn(+b.dataset.v); })); };
  const NOTE = ["Who pays the four, on record. Every bar on the right is one organisation’s money, drawn the same height.", "The people, firms and governments behind the funders. Striped bands are givers who are named with no published split; their colours are estimates. Grey donors are not named.", "Dashed lines are stakes in a lab, or gifts with no published amount. No money comes down them from a lab.", "Access is not money: models, tokens, data and staff time. The money fades so the two are not added."];
  const setA = v => { A.dataset.s = v; $("#upNote").textContent = NOTE[v]; clearA(); };
  pick($("#upNavA"), setA); pick($("#upNavB"), v => { B.dataset.m = v; placeB(); });
  const build = () => { drawA(); drawB(); drawC(); };
  $$(".upKey:not(.gkey)").forEach(k => { k.innerHTML = CLS.map(c => `<span><i data-c="${c}"></i>${CLSNAME[c]}</span>`).join("") + `<span><i class="est"></i>Striped or pale: givers named, split estimated</span>`; });
  setA(1); build();
  let rz = 0;
  window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(build, 180); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);

  /* ---------- tables ---------- */
  const th = cs => `<thead><tr>${cs.map(c => `<th>${c}</th>`).join("")}</tr></thead>`, tr = cs => `<tr>${cs.map(c => `<td>${c}</td>`).join("")}</tr>`;
  const rng = (lo, hi) => lo.toFixed(2) === hi.toFixed(2) ? lo.toFixed(2) : lo.toFixed(2) + " to " + hi.toFixed(2);
  $("#upB2").innerHTML = th(["Organisation", "Named, with amounts", "Named, no amounts", "Decider only", "Stake, published", "Stake, estimated", "Range", "Budget score B, recorded lab money", "B, a stake counted in full"]) + "<tbody>" +
    FOUR.map(k => { const c = orgOf[k].c, [l, s, , u] = c; const o = orgOf[k]; return tr([esc(name(k)), pct(o.lv[0]), pct(o.lv[1]), pct(o.lv[2] + o.lv[3]), pct(s), pct(o.e[1]), pct(o.r[0] - l) + " to " + pct(o.r[1] - l), (1 - l).toFixed(2), rng(Math.max(0, 1 - o.r[1]), 1 - o.r[0])]); }).join("") + "</tbody>";
  $("#upSrc").innerHTML = th(["Giver", "Class", "Why"]) + "<tbody>" + Object.entries(D.sources).filter(([, s]) => s.why).map(([, s]) => tr([esc(s.name), CLSNAME[s.cls] + (s.cls === "stake" ? ", from " + s.since : ""), esc(s.why) + (s.url ? ` <a href="${esc(s.url)}">Source</a>` : "")])).join("") + "</tbody>";
  $("#upTbl").innerHTML = th(["Organisation", "On record", "Named, with amounts", "Named, no amounts", "Decider only", "Lab", "Stake, published", "Stake, estimated", "Largest path"]) + "<tbody>" +
    D.orgs.map(o => tr([esc(name(o.k)), money(o.usd), pct(o.lv[0]), pct(o.lv[1]), pct(o.lv[2] + o.lv[3]), pct(o.c[0]), pct(o.c[1]), pct(o.e[1])].concat([o.paths.length ? pct(o.paths[0][3]) + ": " + esc(pathText(o.k, o.paths[0])) + (o.paths[0][1] === "stake" ? " (inferred)" : "") : ""]))).join("") + "</tbody>";
})();
