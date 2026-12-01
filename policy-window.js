/* Policy window: federal lawmakers ranked by AI x-risk position and by the best bill date left in their state, from a date the reader picks.
   Data: policy-window-data.js (built by evidence/policy_window/build.py). The ranking is pure, so it can be tested in node. */
const PolicyRank = (function () {
  "use strict";
  const DAY = 86400000;
  const CONGRESS = "2027-01-03"; // the 120th Congress begins: departing members leave
  const STAGE = { request: 10, priority: 7, filing: 5, review: 3, committee: 3, crossover: 2, final: 1 };
  const SURE = { o: 1, t: 1, r: 0.75, p: 0.5 };
  const days = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);
  const timing = d => d <= 7 ? 40 : d <= 14 ? 30 : d <= 30 ? 20 : d <= 60 ? 10 : d <= 120 ? 5 : 0;
  /* A date is ahead until it, or the last day of its window, has passed. */
  const ahead = (e, from) => (e.end || e.date) >= from;
  /* The best window is the date ahead with the most points; the earlier one wins a tie. */
  function best(events, from) {
    let top = null;
    for (const e of events) {
      if (!(e.kind in STAGE) || !ahead(e, from)) continue;
      const d = Math.max(0, days(from, e.date)), points = Math.round((timing(d) + STAGE[e.kind]) * SURE[e.cert]);
      if (!top || points > top.points || (points === top.points && d < top.days)) top = { event: e, days: d, points };
    }
    return top;
  }
  const serves = (p, from) => !(p.term === "departing" && from >= CONGRESS);
  function rankPeople(D, from) {
    const win = {};
    D.states.forEach(s => { win[s] = best(D.byState[s], from); });
    return D.people.filter(p => serves(p, from)).map(p => {
      const w = win[p.state] || null, idea = D.ideas[p.state] ? 10 : 0, stance = p.x !== null && p.x >= 3 ? p.x * 10 : 0, window = w ? w.points : 0;
      return { p, win: w, idea, stance, window, score: stance + idea + window };
    }).sort((a, b) => b.score - a.score || (a.win ? a.win.days : 1e6) - (b.win ? b.win.days : 1e6) || a.p.name.localeCompare(b.p.name));
  }
  function load(raw) {
    const D = Object.assign({}, raw);
    D.events = raw.events.map(e => ({ st: e[0], date: e[1], end: e[2], kind: e[3], cert: e[4], title: e[5], note: e[6], src: e[7] }));
    D.people = raw.people.map(p => ({ id: p[0], name: p[1], state: p[2], chamber: p[3], district: p[4], party: p[5], term: p[6], x: p[7] }));
    D.byState = {};
    raw.states.forEach(s => { D.byState[s] = D.events.filter(e => e.st === s); });
    return D;
  }
  return { load, rankPeople, best, ahead, days, timing, serves, STAGE, SURE, CONGRESS };
})();
if (typeof module !== "undefined") module.exports = PolicyRank;

if (typeof document !== "undefined") (function () {
  "use strict";
  const R = PolicyRank, D = R.load(window.POLICY_WINDOW);
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const day = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const when = e => day(e.date) + (e.end ? " to " + day(e.end) : "") + (e.date.slice(0, 4) === "2027" ? "" : ", " + e.date.slice(0, 4));
  const url = e => esc(D.sources[e.src][1]);
  const CERT = { t: "tentative", r: "reported", p: "projected" };
  const TERM = { continuing: "Continuing", arriving: "Member-elect", departing: "Departing", pending: "Next term pending" };
  const note = e => e.note.charAt(0) === "!" ? "" : e.note;
  const tag = e => CERT[e.cert] ? ' <small class="cert"' + (note(e) ? ' title="' + esc(note(e)) + '"' : "") + ">" + CERT[e.cert] + "</small>" : "";
  const warn = e => e.note.charAt(0) === "!" ? ' <small class="cert warn">' + esc(e.note.slice(1)) + "</small>" : "";
  const FIRST = "2026-11-01", LAST = "2027-12-31";
  const clamp = d => d < FIRST ? FIRST : d > LAST ? LAST : d;
  const valid = d => /^\d{4}-\d{2}-\d{2}$/.test(d || "") && !isNaN(Date.parse(d)) && iso(Date.parse(d)) === d;

  /* The reader's own calendar day; a date in the address overrides it. */
  const now = new Date(), today = clamp(iso(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
  let from = today, before = "", limit = 12;
  const params = new URLSearchParams(location.search);
  if (valid(params.get("from"))) from = clamp(params.get("from"));

  const names = Object.keys(D.names).sort((a, b) => D.names[a].localeCompare(D.names[b]));
  names.forEach(c => $("#state").add(new Option(D.names[c], c)));
  if (D.names[params.get("state")]) $("#state").value = params.get("state");

  const line = e => '<li><span class="when">' + when(e) + '</span><span><a href="' + url(e) + '">' + esc(e.title) + "</a>" + tag(e) + warn(e) + "</span></li>";

  function render() {
    const st = $("#state").value, stance = $("#stance").value, term = $("#term").value, q = $("#query").value.trim().toLowerCase();
    const list = d => R.rankPeople(D, d).filter(r => (!st || r.p.state === st) && (!term || r.p.term === term) && r.p.name.toLowerCase().includes(q) &&
      (stance === "all" || (stance === "unknown" ? r.p.x === null : r.p.x !== null && r.p.x >= Number(stance))));
    const hits = list(from), was = {};
    if (before) list(before).forEach((r, i) => { was[r.p.id] = i; });
    const move = (id, i) => {
      const n = id in was ? was[id] - i : 0;
      return n ? '<small class="mv" aria-label="' + (n > 0 ? "up " : "down ") + Math.abs(n) + '">' + (n > 0 ? "▲" : "▼") + Math.abs(n) + "</small>" : "";
    };
    $("#count").textContent = hits.length + (hits.length === 1 ? " profile" : " profiles") + " from " + day(from) + ", " + from.slice(0, 4);
    $("#more").hidden = hits.length <= limit;
    $("#rows").innerHTML = hits.slice(0, limit).map((r, i) => {
      const p = r.p, e = r.win && r.win.event, idea = D.ideas[p.state];
      const seat = p.chamber === "s" ? "Senate" : "House" + (Number(p.district) > 0 ? ", district " + p.district : "");
      const status = p.term === "arriving" && from >= R.CONGRESS ? "New member" : TERM[p.term];
      return '<article class="entry"><div class="line"><div><h3>' + esc(p.name) + '</h3><p class="meta">' + esc(D.names[p.state]) + ", " + seat + ", " + status + '</p></div><span class="sc">' + move(p.id, i) + '<span class="score">' + r.score + "<small>/100</small></span></span></div>" +
        '<p class="event">' + (e ? '<span class="when">' + when(e) + "</span> " + esc(e.title) + tag(e) : "No date ahead") + "</p>" +
        '<p class="meta">X-risk ' + (p.x === null ? "unscored" : p.x + "/4") + (idea ? ", " + esc(idea[0]) : "") + "</p>" +
        "<details><summary>Details</summary><p class=\"meta\">Position " + r.stance + " + window " + r.window + " + idea " + r.idea + "</p>" + (idea ? '<p class="meta">' + esc(idea[1]) + "</p>" : "") +
        '<p class="meta"><a href="https://www.dconai.org/index.html#member-' + encodeURIComponent(p.id) + '">Statements</a>' + (e ? ', <a href="' + url(e) + '">state source</a>' : "") + "</p></details></article>";
    }).join("") || '<p class="empty">No matches</p>';

    const up = D.events.filter(e => R.ahead(e, from));
    const next = up.filter(e => st ? e.st === st : e.kind in R.STAGE && e.date >= from).slice(0, st ? 20 : 6);
    $("#next").innerHTML = next.map(e => '<li><b>' + when(e) + ", " + e.st + '</b><span><a href="' + url(e) + '">' + esc(e.title) + "</a>" + tag(e) + "</span></li>").join("") || "<li>No date ahead</li>";
    const ideas = Object.entries(D.ideas).filter(([c]) => !st || c === st);
    $("#ideasHead").hidden = !ideas.length;
    $("#ideas").innerHTML = ideas.map(([c, i]) => "<li><b>" + c + "</b><span>" + (i[2] ? '<a href="' + esc(i[2]) + '">' + esc(i[0]) + "</a>" : esc(i[0])) + "</span></li>").join("");

    $("#il").innerHTML = up.filter(e => e.st === "IL").map(line).join("");
    const open = new Set(Array.from(document.querySelectorAll("#directory details[open]")).map(d => d.dataset.code));
    $("#directory").innerHTML = D.states.filter(c => !st || c === st).map(c => {
      const evs = up.filter(e => e.st === c);
      return '<details data-code="' + c + '"' + (open.has(c) ? " open" : "") + "><summary><b>" + esc(D.names[c]) + "</b><span>" + (evs.length ? when(evs[0]) : "none") + '</span></summary><ol class="dates">' + evs.map(line).join("") + "</ol></details>";
    }).join("");

    const u = new URLSearchParams(location.search);
    if (from === today) u.delete("from"); else u.set("from", from);
    if (st) u.set("state", st); else u.delete("state");
    u.delete("projected");
    try { history.replaceState(null, "", location.pathname + (u.toString() ? "?" + u.toString() : "") + location.hash); } catch (err) {}
  }

  /* A date box fires a change on every digit typed (year 0002 on the way to 2027), so the date applies only when the form is sent. */
  const box = $("#from");
  box.min = FIRST; box.max = LAST; box.value = from;
  const pending = () => $("#apply").classList.toggle("ghost", box.value === from);
  box.addEventListener("input", pending);
  $("#dateForm").addEventListener("submit", ev => {
    ev.preventDefault();
    if (!valid(box.value)) return;
    if (box.value !== from) { before = from; from = clamp(box.value); limit = 12; }
    pending();
    render();
  });
  ["state", "stance", "term", "query"].forEach(id => $("#" + id).addEventListener("input", () => { limit = 12; render(); }));
  $("#more").addEventListener("click", () => { limit += 24; render(); });
  pending();
  render();
})();
