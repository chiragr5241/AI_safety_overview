/* Experiment 05, the funding graph. Everything drawn here comes from experiments-graph-data.js (evidence/funding_graph). */
(function () {
  "use strict";
  const G = window.FGRAPH; if (!G) return;
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const money = v => v >= 1e9 ? "$" + (v / 1e9).toFixed(2) + "B" : v >= 1e6 ? "$" + (v >= 1e8 ? Math.round(v / 1e6) : (v / 1e6).toFixed(1)) + "M" : "$" + Math.max(1, Math.round(v / 1e3)) + "k";
  const pct = (x, d) => (x * 100).toFixed(d || 0) + "%";
  const NS = "http://www.w3.org/2000/svg", el = (n, a, p) => { const e = document.createElementNS(NS, n); Object.entries(a).forEach(([k, v]) => e.setAttribute(k, v)); if (p) p.appendChild(e); return e; };
  const th = cs => `<thead><tr>${cs.map(c => `<th>${c}</th>`).join("")}</tr></thead>`, tr = (cs, k) => `<tr${k ? ` class="${k}"` : ""}>${cs.map(c => `<td>${c}</td>`).join("")}</tr>`;
  const table = (id, head, rows) => { const t = document.getElementById(id); if (t) t.innerHTML = th(head) + "<tbody>" + rows.join("") + "</tbody>"; };
  const put = (id, v) => $$('[data-v="' + id + '"]').forEach(e => { e.textContent = v; });
  const short = i => (G.nodes[i] || {}).short || i, tip = $("#tip");
  function tipAt(e, html) {
    tip.innerHTML = html; tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.transform = `translate(${Math.max(8, Math.min(e.clientX + 14, window.innerWidth - w - 8))}px, ${e.clientY + 18 + h > window.innerHeight ? e.clientY - h - 12 : e.clientY + 18}px)`;
  }
  window.addEventListener("scroll", () => { tip.hidden = true; }, { passive: true });

  /* ---------- numbers in the text ---------- */
  const K = G.knock, A = G.importance.agree, C = G.communities, F = G.cofunding, L = G.link;
  put("nodes", G.meta.nodes.toLocaleString()); put("edges", G.meta.edges.toLocaleString()); put("usd", money(G.meta.grantUsd)); put("skip", G.meta.skipped[0].toLocaleString()); put("skipUsd", money(G.meta.skipped[1]));
  put("drawn", Object.keys(G.layout).length); put("drawnE", G.edges.length);
  put("k1", K.giver[0][2]); put("kn", K.n); put("k1left", pct(K.giver[0][1])); put("kcg", K.funder[0][2]); put("kcgleft", pct(K.funder[0][1])); put("k4", K.giver[3][2]); put("k4left", pct(K.giver[3][1]));
  put("r1", G.routes.one); put("rn", G.routes.n); put("r1usd", money(G.routes.usd_one));
  put("pAll", G.ppr.reached.all); put("pNo", G.ppr.reached["without stakes"]); put("pN", G.ppr.orgs);
  put("Q", C.Q.toFixed(3)); put("Qn", C.nullQ[0].toFixed(3)); put("Qz", C.z); put("ari", C.ari_seeds[0]); put("nmiL", C.nmi_lead); put("nmiG", C.nmi_group); put("nmiLn", C.nmi_lead_null); put("nmiGn", C.nmi_group_null);
  put("tr", F.transitivity[0].toFixed(2)); put("trn", F.transitivity[1].toFixed(2)); put("tri", F.triangles[0]); put("trin", F.triangles[1].toFixed(0)); put("pairs", F.tests); put("bonf", F.beyond_bonferroni);
  const sv = G.sensitivity.map(z => z[1]); put("sLo", pct(Math.min(...sv))); put("sHi", pct(Math.max(...sv)));
  const bl = L.summary.find(z => z[0].startsWith("Number of links")), bm = L.summary[0], bh = L.summary.find(z => z[1] === "heuristic");
  put("apBest", bm[3].toFixed(2)); put("apBestName", bm[0]); put("apBase", bl[3].toFixed(2)); put("apHeur", bh[3].toFixed(2)); put("apHeurName", bh[0].toLowerCase()); put("apRand", L.prevalence.toFixed(3)); put("p20", pct(bm[4]));
  put("cycT", G.cycles_transfers.n); put("transfers", G.cycles_transfers.transfers);

  /* ---------- the graph, seen through one measure at a time ---------- */
  const LENS = [
    ["usd", "Dollars", "Dollars given or received on record. The plain baseline for the rest.", null, () => true],
    ["betweenness", "Go-betweens", "Betweenness: how many giver to grantee routes run through a node.", "betweenness vs number of recipients", i => G.scores.betweenness[i] > 0],
    ["hub", "Hubs", "HITS hubs: gives to many places that other large givers also back.", "hub vs number of recipients", i => G.scores.hub[i] > 1e-6],
    ["authority", "Authorities", "HITS authorities: backed by the big hubs.", "authority vs number of funders", i => G.nodes[i].type === "org"],
    ["pagerank", "PageRank", "Money passed on in proportion, forever. Favours any grantee that is most of a small funder’s giving.", "pagerank vs dollars received", i => G.nodes[i].type === "org"],
    ["ppr", "Reach from labs", "A walk that starts at four labs and follows payments, access, stakes and roles.", null, i => G.nodes[i].type === "org"],
    ["routes", "Independent routes", "How many separate chains of givers reach an organisation, sharing no funder.", null, i => G.nodes[i].type === "org"]
  ];
  const HOLD = { betweenness: "betweenness_hold", hub: "hubs_hold", pagerank: "pagerank_hold" };
  const gbox = $("#gBox"), gsvg = $("svg", gbox), glb = $(".up-lbs", gbox), gside = $("#gSide");
  const ids = Object.keys(G.layout), nb = {}; ids.forEach(i => { nb[i] = []; });
  G.edges.forEach(([u, v, x, r]) => { nb[u].push([v, x, r, 1]); nb[v].push([u, x, r, 0]); });
  const kindOf = i => ({ lab: "lab", giver: "giver", gov: "giver", funder: "funder", org: "org" }[G.nodes[i].type] || "else");
  let lens = LENS[0], sel = null, ge = {};
  const RELN = { grant: "grant", backs: "pays in", invests: "stake", access: "access", commissions: "commission", compute: "credits", role: "role" };
  function drawG() {
    const w = gbox.clientWidth, h = gbox.clientHeight; if (!w || !h) return;
    gsvg.innerHTML = ""; gsvg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    const xs = ids.map(i => G.layout[i][0]), ys = ids.map(i => G.layout[i][1]);
    const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.round(p * (a.length - 1))];
    const x0 = q(xs, .01), x1 = q(xs, .99), y0 = q(ys, .01), y1 = q(ys, .99), m = 22;
    const P = {}; ids.forEach(i => { P[i] = [Math.max(8, Math.min(w - 8, m + (G.layout[i][0] - x0) / (x1 - x0) * (w - 2 * m))), Math.max(8, Math.min(h - 8, m + (G.layout[i][1] - y0) / (y1 - y0) * (h - 2 * m)))]; });
    const gl = el("g", {}, gsvg), gn = el("g", {}, gsvg);
    ge = { P, lines: G.edges.map(([u, v, x, r]) => { const e = el("line", { class: "ge" + (r.includes("invests") ? " st" : r.some(z => ["access", "commissions", "compute"].includes(z)) ? " ac" : ""), x1: P[u][0], y1: P[u][1], x2: P[v][0], y2: P[v][1] }, gl); return [u, v, e]; }), nodes: {} };
    ids.forEach(i => { const c = el("circle", { class: "gn", "data-k": kindOf(i), cx: P[i][0], cy: P[i][1], r: 4 }, gn); c.__i = i; ge.nodes[i] = c; });
    paint();
  }
  function paint() {
    const [k, , , , ok] = lens, s = G.scores[k], mx = Math.max(...ids.filter(ok).map(i => s[i])), w = gbox.clientWidth, R = w > 620 ? 21 : 12;
    ids.forEach(i => { const on = ok(i) && s[i] > 0; ge.nodes[i].setAttribute("r", on ? Math.max(2.4, R * Math.sqrt(s[i] / mx)) : 1.8); ge.nodes[i].classList.toggle("off", !on); });
    const rank = ids.filter(i => ok(i) && s[i] > 0).sort((a, b) => s[b] - s[a]);
    const lab = sel ? [sel].concat(nb[sel].sort((a, b) => b[1] - a[1]).slice(0, 12).map(z => z[0])) : rank.slice(0, w > 620 ? 11 : 6), taken = [];
    glb.innerHTML = lab.map(i => { const [x, y] = ge.P[i], r = +ge.nodes[i].getAttribute("r"), t = short(i), tw = t.length * 6.4 + 6; const right = x + r + tw < w; const bx = right ? x + r + 3 : x - r - 3 - tw; if (taken.some(b => bx < b[2] && bx + tw > b[0] && Math.abs(y - b[1]) < 13)) return ""; taken.push([bx, y, bx + tw]); return `<span class="ul gnm" style="left:${bx}px;top:${y}px;width:${tw}px"><b>${esc(t)}</b></span>`; }).join("");
    ge.lines.forEach(([u, v, e]) => e.classList.toggle("hot", !!sel && (u === sel || v === sel)));
    gbox.classList.toggle("sel", !!sel);
    ids.forEach(i => ge.nodes[i].classList.toggle("near", !sel || i === sel || nb[sel].some(z => z[0] === i)));
    const fmt = v => k === "usd" ? money(v) : k === "routes" ? v : k === "betweenness" ? Math.round(v).toLocaleString() : pct(v, 2), hold = G.importance[HOLD[k]];
    if (sel) {
      const ties = nb[sel].slice().sort((a, b) => b[1] - a[1]);
      gside.innerHTML = `<h3>${esc(G.nodes[sel].name)}</h3><p class="src">${ties.length} ties on the drawn graph. <button type="button" class="linkish" id="gClear">Back to the ranking</button></p><div class="rank">${ties.slice(0, 16).map(([o, x, r, out]) => `<div><span>${out ? "to" : "from"} ${esc(short(o))}</span><em>${r.map(z => RELN[z] || z).join(", ")}${x ? " " + money(x) : ""}</em></div>`).join("")}</div>`;
      $("#gClear").addEventListener("click", () => { sel = null; paint(); });
    } else {
      gside.innerHTML = `<h3>${lens[1]}</h3><p class="src">${lens[2]}${lens[3] ? ` Rank correlation with the plain count: ${A[lens[3]].toFixed(2)}.` : ""}</p><div class="rank">${rank.slice(0, 12).map(i => `<div><span>${esc(short(i))}</span><i style="--w:${(s[i] / mx).toFixed(4)}"></i><em>${fmt(s[i])}</em></div>`).join("")}</div>` +
        (hold ? `<p class="src">In the top ten in this share of 200 resamples of the grants: ${Object.entries(hold).slice(0, 10).map(([i, x]) => esc(short(i)) + " " + pct(x)).join(", ")}.</p>` : "");
    }
  }
  $("#gNav").innerHTML = LENS.map((l, j) => `<button type="button" class="chip" aria-pressed="${j === 0}" data-j="${j}">${l[1]}</button>`).join("");
  $$("#gNav button").forEach(b => b.addEventListener("click", () => { $$("#gNav button").forEach(z => z.setAttribute("aria-pressed", String(z === b))); lens = LENS[+b.dataset.j]; sel = null; paint(); }));
  gsvg.addEventListener("pointermove", e => { const i = e.target.__i; if (!i) { tip.hidden = true; return; } tipAt(e, `<b>${esc(G.nodes[i].name)}</b>${money(G.scores.usd[i] || 0)} on record, ${nb[i].length} ties`); });
  gsvg.addEventListener("pointerleave", () => { tip.hidden = true; });
  gsvg.addEventListener("click", e => { sel = e.target.__i && e.target.__i !== sel ? e.target.__i : null; paint(); });

  /* ---------- sensitivity ---------- */
  $("#senBars").innerHTML = G.sensitivity.map(([n, v], j) => `<div${j ? "" : ' class="base"'}><span>${esc(n)}</span><i style="--w:${v.toFixed(4)}"></i><em>${pct(v, 1)}</em></div>`).join("");

  /* ---------- knock-outs ---------- */
  const KN = { "cg-forecasting": "Coefficient Giving, forecasting", "germany-government": "German government", "canada-government-lawzero": "Canadian government", "audacious-project": "The Audacious Project", "future-of-life-institute": "Future of Life Institute", "lightcone-commons": "Lightcone Commons", moskovitz: "Moskovitz and Tuna", de: "German government", ca: "Canadian government", uk: "UK government", ftx: "FTX and Bankman-Fried", macro: "Macroscopic", tallinn: "Jaan Tallinn", buterin: "Vitalik Buterin", cg: "Coefficient Giving", sff: "Survival and Flourishing Fund" };
  function knock(f) {
    const ks = K[f];
    $("#koBars").innerHTML = `<div class="ko"><span>Nothing removed</span><i style="--w:1"></i><em>100%</em><em></em></div>` + ks.map((k, j) => `<div class="ko"><span>${j ? "and " : ""}${esc(KN[k[0]] || short(k[0]))}</span><i style="--w:${k[1]}"></i><em>${pct(k[1])}</em><em>${k[2]}</em></div>`).join("");
  }
  $$("#koNav button").forEach(b => b.addEventListener("click", () => { $$("#koNav button").forEach(z => z.setAttribute("aria-pressed", String(z === b))); knock(b.dataset.f); })); knock("giver");
  table("btTbl", ["Node", "Betweenness", "Without unnamed donors", "In the top ten, resampled"], G.importance.betweenness.slice(0, 9).map(([i, n, , v]) => { const o = G.importance.betweenness_named.find(z => z[0] === i); return tr([esc(n), Math.round(v).toLocaleString(), o ? Math.round(o[3]).toLocaleString() : "", pct((G.importance.betweenness_hold || {})[i] || 0)]); }));
  put("vcut", G.vcut.moskovitz.map(z => z.replace(/ \(.*\)/, "")).sort().join(", "));

  /* ---------- independent routes ---------- */
  const rmax = Math.max(...G.routes.dist.map(z => z[1]));
  $("#rtBars").innerHTML = G.routes.dist.map(([n, c]) => `<div><span>${n} ${n === 1 ? "route" : "routes"}</span><i style="--w:${(c / rmax).toFixed(4)}"></i><em>${c}</em></div>`).join("");
  put("rMetr", G.routes.four.metr); put("rApollo", G.routes.four.apollo); put("rRed", G.routes.four.redwood);

  /* ---------- reach from the labs ---------- */
  const rk = G.ppr.rank_under, cols = Object.keys(rk);
  $("#reBars").innerHTML = [["All ties", G.ppr.reached.all]].concat(cols.map(c => [c[0].toUpperCase() + c.slice(1), G.ppr.reached[c]])).map(([n, v]) => `<div><span>${esc(n)}</span><i style="--w:${(v / G.ppr.orgs).toFixed(4)}"></i><em>${v}</em></div>`).join("");
  table("reTbl", ["Organisation", "All ties"].concat(cols), G.ppr.top.slice(0, 12).map(([i, n], j) => tr([esc(short(i)), j + 1].concat(cols.map(c => rk[c][i] == null ? "not reached" : rk[c][i])))));

  /* ---------- paths ---------- */
  const PO = [["metr", "METR"], ["apollo", "Apollo Research"], ["redwood", "Redwood Research"], ["goodfire", "Goodfire"]], PL = [["anthropic", "Anthropic"], ["openai", "OpenAI"], ["deepmind", "Google DeepMind"]], PM = [["all", "Every tie"], ["no_access", "Without access"], ["money", "Money and stakes only"]];
  const st = { o: "metr", l: "anthropic", m: "no_access" };
  function paths() {
    const ps = G.paths[st.o][st.l][st.m];
    $("#pOut").innerHTML = ps.length ? ps.map(([ns, rs]) => `<li>${ns.map(([, n], j) => `<b>${esc(n)}</b>${j < rs.length ? `<span>${rs[j].map(r => RELN[r] || r).join(", ")}</span>` : ""}`).join("")}</li>`).join("") : "<li>No path of five steps or fewer.</li>";
  }
  const pnav = (id, list, key) => { const n = $(id); n.innerHTML = list.map(([v, t]) => `<button type="button" class="chip" aria-pressed="${st[key] === v}" data-x="${v}">${t}</button>`).join(""); $$("button", n).forEach(b => b.addEventListener("click", () => { $$("button", n).forEach(z => z.setAttribute("aria-pressed", String(z === b))); st[key] = b.dataset.x; paths(); })); };
  pnav("#pL", PL, "l"); pnav("#pO", PO, "o"); pnav("#pM", PM, "m"); paths();

  /* ---------- loops ---------- */
  $("#cyOut").innerHTML = G.cycles_transfers.list.map(c => c.map(l => `<li><b>${esc(l.from)}</b> to <b>${esc(l.to)}</b>: ${l.grants.length ? l.grants.length + " grants, " + l.grants[0][0].slice(0, 4) + " to " + l.grants[l.grants.length - 1][0].slice(0, 4) + ", " + money(l.grants.reduce((a, z) => a + z[1], 0)) : ""}${l.transfers.length ? "a " + money(l.transfers[0][1]) + " transfer in " + l.transfers[0][0] : ""}</li>`).join("")).join("");

  /* ---------- blocs and co-funding ---------- */
  const z = (o, m, s) => ((o - m) / s).toFixed(1);
  table("nuTbl", ["Measure", "Observed", "Random graphs with the same degrees", "Standard deviations apart"], [
    tr(["Leiden modularity, best of 60 runs", C.Q.toFixed(3), C.nullQ[0].toFixed(3) + " ± " + C.nullQ[1].toFixed(3), C.z.toFixed(1)]),
    tr(["Co-funding triangles", F.triangles[0], F.triangles[1].toFixed(0) + " ± " + F.triangles[2].toFixed(0), z(F.triangles[0], F.triangles[1], F.triangles[2])]),
    tr(["Co-funding transitivity", F.transitivity[0].toFixed(3), F.transitivity[1].toFixed(3) + " ± " + F.transitivity[2].toFixed(3), z(F.transitivity[0], F.transitivity[1], F.transitivity[2])])]);
  table("coTbl", ["Pair of funders", "Shared grantees", "Expected", "Standard deviations apart", "Jaccard"], F.more.slice(0, 5).concat(F.fewer.slice(0, 3)).map(x => tr([esc(x[2]) + " and " + esc(x[3]), x[4], x[5].toFixed(1), x[6].toFixed(1), x[7].toFixed(2)])));

  /* ---------- link prediction ---------- */
  const lm = Math.max(...L.summary.map(s => s[6]));
  $("#lpPlot").innerHTML = L.summary.map(s => `<div class="lp${s[1] === "model" ? " gnn" : ""}"><span>${esc(s[0])}</span><i><u style="--a:${(s[5] / lm).toFixed(4)};--b:${(s[6] / lm).toFixed(4)}"></u><s style="--m:${(s[3] / lm).toFixed(4)}"></s><q style="--p:${(L.prevalence / lm).toFixed(4)}"></q></i><em>${s[3].toFixed(3)}</em><em>${s[2].toFixed(2)}</em></div>`).join("");
  table("lpFold", ["Trained on grants before", "Candidate pairs", "New pairs that year", "Chance"], L.folds.map(f => tr([f.cut, f.pairs.toLocaleString(), f.pos, pct(f.prevalence, 1)])));
  table("hiTbl", ["Method", "Average percentile", "Lowest"], L.hidden.summary.map(h => tr([esc(h[0]), pct(h[1]), pct(h[2])])));
  put("hN", L.hidden.usable.length); put("hAsk", L.hidden.asked); put("hList", L.hidden.usable.map(u => u.join(" to ")).join(", ")); put("hBest", L.hidden.summary.length ? pct(L.hidden.summary[0][1]) : ""); put("hBestName", L.hidden.summary.length ? L.hidden.summary[0][0] : "");
  put("cand", L.hidden.cand.toLocaleString()); put("foldPos", L.folds.reduce((a, f) => a + f.pos, 0)); put("foldPairs", L.folds.reduce((a, f) => a + f.pairs, 0).toLocaleString());
  $("#nxOut").innerHTML = L.next.slice(0, 10).map(n => `<li>${esc(n[0])} to ${esc(n[1])}</li>`).join("");

  /* ---------- concentration by year ---------- */
  const Y = G.years.filter(y => y[0] >= 2015);
  table("yrTbl", ["Year", "Traced money", "Effective named givers", "Largest", "Its share", "Not named"], Y.map(y => tr([y[0], money(y[1]), y[2].toFixed(2), esc({ moskovitz: "Moskovitz and Tuna", tallinn: "Jaan Tallinn" }[y[3]] || y[3]), pct(y[4]), pct(y[5])])));
  function years() {
    const b = $("#yrBox"), w = b.clientWidth, h = b.clientHeight, s = $("svg", b); if (!w) return;
    s.innerHTML = ""; s.setAttribute("viewBox", `0 0 ${w} ${h}`);
    const mx = 3, l = 34, r = 16, t = 14, bt = 30, X = i => l + (w - l - r) * (i + .5) / Y.length, YY = v => t + (h - t - bt) * (1 - v / mx);
    let lb = "";
    [1, 2, 3].forEach(v => { el("line", { class: "gl", x1: l, x2: w - r, y1: YY(v), y2: YY(v) }, s); lb += `<span class="ul ax" style="left:${l - 14}px;top:${YY(v) - 6}px">${v}</span>`; });
    el("polyline", { class: "yl", points: Y.map((y, i) => X(i) + "," + YY(y[2])).join(" ") }, s);
    Y.forEach((y, i) => { const c = el("circle", { class: "yd", cx: X(i), cy: YY(y[2]), r: 5 }, s); c.__t = `<b>${y[0]}</b>${y[2].toFixed(2)} effective givers. Largest share ${pct(y[4])}; ${money(y[1])} traced.`; if (w > 620 || i % 2 === 1) lb += `<span class="ul ax" style="left:${X(i)}px;top:${h - 18}px">${y[0]}</span>`; });
    $(".up-lbs", b).innerHTML = lb;
  }
  $("#yrBox").addEventListener("pointermove", e => { if (e.target.__t) tipAt(e, e.target.__t); else tip.hidden = true; });
  $("#yrBox").addEventListener("pointerleave", () => { tip.hidden = true; });

  const all = () => { drawG(); years(); };
  all(); let rz = 0; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(all, 180); });
})();
