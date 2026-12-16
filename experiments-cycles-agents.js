/* Experiment 02, sub-page: builds experiments-cycles-agents.html from window.WNF_AGENTS (cycles-agents-data.js)
   and window.WNF (cycles-data.js). Shows the article's numbers beside the book's cycles; draws no conclusions. */
(function () {
  "use strict";
  const A = window.WNF_AGENTS, W = window.WNF;
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const CYC = {}; W.cycles.forEach(c => { CYC[c.id] = c; });
  const FAIL = {}; A.failures.forEach(f => { FAIL[f.id] = f; });
  const grp = i => W.outcomes[i.out].group;
  const shockF = W.factors.find(f => f.key === "shock");
  const book = "experiments-cycles.html";
  const cycLink = id => `<a class="lnk" href="${book}#cycle=${id}">${esc(CYC[id].name)}</a>`;
  const incLink = i => `<a class="lnk" href="${book}#inc=${i.id}">${esc(i.name)}</a>`;
  const loop = stages => `<ol class="loop">${stages.map(s => `<li><span>${esc(s)}</span></li>`).join("")}</ol>`;
  const fitTag = f => `<span class="fit ${f}">${esc(A.fits[f])} fit</span>`;
  const resTag = r => `<span class="res ${r}">${esc(A.results[r])}</span>`;
  const pct = v => (Number.isInteger(v) ? v : v.toFixed(1)) + "%";

  /* ---------- tiles ---------- */
  const allRows = A.tests.flatMap(t => t.rows.filter(r => r.kind !== "none"));
  const worked = allRows.filter(r => r.res === "worked").length;
  const succ = W.incidents.filter(i => i.f.shock === "succession");
  $("#tiles").innerHTML = [
    [A.failures.length, "collective failures the article tests"],
    [A.failures.filter(f => f.seen).length, "seen in Anthropic's own agent teams"],
    [allRows.length, "interventions tried"],
    [worked, "worked in the article's own terms"]
  ].map(([n, l]) => `<div class="tile"><b>${n}</b><span>${esc(l)}</span></div>`).join("");

  /* ---------- five failures, set against the cycles ---------- */
  function bookRow(b) {
    let head, pp;
    if (b.cyc) { const c = CYC[b.cyc]; head = cycLink(b.cyc) + ` <span class="small">${c.kind === "loop" ? "Loop" : "Turn"}</span>`; pp = c.pages; }
    else if (b.shock) { head = `<a class="lnk" href="#fig-owner">Shock: ${esc(shockF.values[b.shock])}</a> <span class="small">${succ.length} incidents</span>`; pp = null; }
    else { head = `<b>${esc(b.passage)}</b>`; pp = b.pp; }
    return `<li class="bk">
      <div class="bk-h">${head}${fitTag(b.fit)}</div>
      <p>${esc(b.match)}</p>
      <p class="small"><span class="dif">Where it differs:</span> ${esc(b.differs)}${pp ? ` <span class="pp">pp. ${esc(pp)}</span>` : ""}</p>
    </li>`;
  }
  $("#failCards").innerHTML = A.failures.map(f => `
    <article class="card fail" id="f-${f.id}">
      <h3>${esc(f.name)}</h3>
      <p class="cterm">${esc(f.gloss)}. ${f.seen ? "Seen in Anthropic's systems." : "No clear case found in Anthropic's systems."}</p>
      ${loop(f.loop)}
      <dl class="facts">
        <dt>In Anthropic's systems</dt><dd>${esc(f.example)}</dd>
        <dt>In the test</dt><dd>${esc(f.test)}</dd>
      </dl>
      <h4>In the book</h4>
      <ul class="bks">${f.book.map(bookRow).join("")}</ul>
    </article>`).join("");

  /* ---------- every intervention, against its control ---------- */
  const tick = [0, 25, 50, 75, 100];
  $("#tests").innerHTML = A.tests.map(t => {
    const f = FAIL[t.failure];
    const rows = t.rows.map(r => {
      const k = A.kinds[r.kind];
      const has = r.value != null && r.base != null;
      const lo = has ? Math.min(r.base, r.value) : 0, hi = has ? Math.max(r.base, r.value) : 0;
      const track = has
        ? `<div class="trk" aria-hidden="true">${tick.map(x => `<i class="tk" style="left:${x}%"></i>`).join("")}
             <i class="span ${r.res}" style="left:${lo}%;width:${hi - lo}%"></i>
             <i class="pt base" style="left:${r.base}%"></i><i class="pt val ${r.res}" style="left:${r.value}%"></i></div>`
        : `<div class="trk none"><span class="small">No number in the text</span></div>`;
      const val = has ? `${pct(r.base)} to ${pct(r.value)}` : "";
      return `<div class="drow">
        <div class="nm">${esc(r.name)}<div class="small">${esc(k.label)}${r.cite ? ", after " + esc(r.cite) : ""}</div></div>
        ${track}
        <div class="val">${val}${r.baseLabel ? `<div class="small">from ${esc(r.baseLabel.toLowerCase())}</div>` : ""}</div>
        <div class="rs">${resTag(r.res)}</div>
        <p class="note small">${esc(r.note)}</p>
      </div>`;
    }).join("");
    return `<div class="card test">
      <h3>${esc(f.name)}</h3>
      <p class="small">${esc(t.metric)}, ${esc(t.model)}${t.control != null ? `. No guidance: ${pct(t.control)}` : ""}${t.lower ? ". Lower is better" : ""}. ${esc(t.ref)}</p>
      ${t.rows.some(r => r.value != null) ? `<div class="scale" aria-hidden="true"><span></span><span>${tick.map(x => `<i>${x}%</i>`).join("")}</span></div>` : ""}
      <div class="drows">${rows}</div>
    </div>`;
  }).join("");

  /* ---------- by kind, with the book's nearest mechanism ---------- */
  const order = ["worked", "partly", "failed", "worse", "unused"];
  const kindIds = Object.keys(A.kinds).filter(k => allRows.some(r => r.kind === k));
  $("#kinds").innerHTML = `<thead><tr><th>Kind</th><th>Tried</th><th>Results</th><th>The book's nearest mechanism</th><th>pp.</th></tr></thead><tbody>` +
    kindIds.map(k => {
      const rs = allRows.filter(r => r.kind === k);
      const counts = order.map(o => [o, rs.filter(r => r.res === o).length]).filter(x => x[1]);
      return `<tr><td><b>${esc(A.kinds[k].label)}</b><div class="small">${rs.map(r => esc(r.name)).join("; ")}</div></td>
        <td class="num">${rs.length}</td>
        <td><div class="otags">${counts.map(([o, n]) => `<span class="res ${o}">${esc(A.results[o])} ${n}</span>`).join("")}</div></td>
        <td>${A.kinds[k].book ? esc(A.kinds[k].book) : '<span class="muted">No counterpart in the book</span>'}</td>
        <td class="num">${A.kinds[k].pp ? esc(A.kinds[k].pp) : ""}</td></tr>`;
    }).join("") + "</tbody>";

  /* ---------- one intervention, three models ---------- */
  $("#spread").innerHTML = `<thead><tr><th>Condition and measure</th>${A.models.map(m => `<th>${esc(m)}</th>`).join("")}</tr></thead><tbody>` +
    A.spread.map(s => `<tr><td>${esc(s.what)}</td>${s.cells.map(c => c == null ? '<td class="nil">Not stated</td>' : `<td>${esc(c)}</td>`).join("")}</tr>`).join("") + "</tbody>";

  /* ---------- when the one in charge is gone ---------- */
  const gcount = g => succ.filter(i => grp(i) === g).length;
  $("#ownerBook").innerHTML = `
    <div class="sbar"><span class="nm">${succ.length} incidents</span>
      <span class="trk">${["inc", "ext", "brk"].map(g => gcount(g) ? `<i class="${g}" style="flex:${gcount(g)}" title="${esc(W.groups[g])}: ${gcount(g)}"></i>` : "").join("")}</span></div>
    <div class="legend">${["inc", "ext", "brk"].map(g => `<span><i class="dot ${g}"></i>${esc(W.groups[g])} ${gcount(g)}</span>`).join("")}</div>
    <table class="tbl"><thead><tr><th>Incident</th><th>Where, when</th><th>Outcome</th></tr></thead><tbody>
    ${succ.sort((a, b) => a.y0 - b.y0).map(i => `<tr><td>${incLink(i)}</td><td class="small">${esc(i.place)}, ${i.y0 < 0 ? -i.y0 + " BC" : i.y0}</td><td><span class="otag ${grp(i)}"><i class="dot ${grp(i)}"></i>${esc(W.outcomes[i.out].label)}</span></td></tr>`).join("")}
    </tbody></table>`;

  /* ---------- the fix-by-rule loop ---------- */
  $("#fixloop").innerHTML = A.fixloop.map((s, n) => `<li><b>${esc(s.step)}</b><span>${esc(s.fact)}</span></li>`).join("");
  $("#fixBook").innerHTML = ["juncture", "pathdep"].map(id => `<li>${cycLink(id)}: ${esc(CYC[id].gist)} <span class="pp">pp. ${esc(CYC[id].pages)}</span></li>`).join("");

  /* ---------- open questions ---------- */
  $("#questions").innerHTML = `<thead><tr><th>The article asks</th><th>The book, on the human version</th><th>pp.</th></tr></thead><tbody>` +
    A.questions.map(q => `<tr><td>${esc(q.q)}</td><td>${esc(q.book)}</td><td class="num">${esc(q.pp)}</td></tr>`).join("") + "</tbody>";
})();
