// The research graph: papers and our own questions, results and gaps as points, joined where there is a reason. In the first site it was
// the first view of its Map tab; the two other views there (Progress and Story) are not part of this file (references/screen.md).
// A point or a line opens a card: floating on the right of the picture, or at the bottom on phones. From there it goes on to the paper's
// note, the report, the code and the row that says how a result was checked.
// Data: research/map/*.json, checked and joined by build_graph.py into /data/map.json, /data/cited.json and /data/cited-names.json. Only
// those files change when the research moves on; nothing here holds a number or a sentence about it.
// Addresses (base "#map/graph" by default): <base> · <base>/<point> · <base>/topic/<topic> · <base>/report/<report> (the points of a
// report, lit together) · <base>/work/<OpenAlex number> (a paper that is not on our list: a small point).
// The picture: js/graph-space.js (WebGL, the circle "disc", the sphere and the shapes a site adds), or js/graph-flat.js, the earlier flat
// view ("Earlier 2D view" in the window). The words: js/graph-strings.js.
import { $, $$, esc, keepPairs, fileOf, notLoaded, waiting } from "./graph-util.js";
import { t, LANG } from "./i18n.js";
import { L } from "./graph-strings.js";
import { PHONE_Q, pullToClose } from "./sheet.js";
import { getPref, setPref } from "./theme.js";
import { createGraph, markIcon, kindOf, TUNE } from "./graph-flat.js";
import { createSpaceGraph, LOOK } from "./graph-space.js";
import { PALETTES } from "./graph-tones.js";
import { figures } from "./graph-shapes.js";
import { mine, keep } from "./prefs.js";

const enc = encodeURIComponent;
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const ext = `<span class="ext" aria-hidden="true">↗</span>`;
const RESULTS = ["confirmed", "mixed", "open", "withdrawn"], GAPS = ["literature", "ours"];
const LOOKS = { by: ["topic", "year", "links", "ours"], lay: ["flat", "radial"] };
const COLOURS = PALETTES;
const WORKS = { all: 1, shared: 2, none: 0 }; // the papers that are not on our list: all, only those joined to two or more of ours, none
const LINKS = { all: null, cited: (type) => type !== "related", similar: (type) => type === "related" };
const FORCE = ["centre", "repel", "link", "distance"], SET = { ...LOOK, ...Object.fromEntries(FORCE.map((k) => [k, 1])) }; // the sliders, as they are in the beginning
// the order in which a point's lines are listed: [type, seen from the point the line starts at]
const TIES = [["answers", 1], ["answers", 0], ["leads", 0], ["leads", 1], ["replaces", 1], ["replaces", 0], ["disagrees", 1], ["disagrees", 0], ["agrees", 1], ["agrees", 0], ["uses", 1], ["uses", 0], ["prior", 1], ["prior", 0], ["near", 1], ["near", 0], ["cites", 1], ["cites", 0], ["related", 1]];
// what is kept on this device, under these names (the look, colour by and layout, is kept per member: js/prefs.js)
const KEY = (k) => "site_graph_" + k;

/** The graph in #pane-map (markup: references/screen.md).
 *  repo, branch: where a link to the repository goes ("owner/name", "main"). base: the address of the graph. data: the folder of the three
 *  files. shapes: what "Shape" offers, the first one for a newcomer; a figure that is not "disc" or "sphere" has to be added first
 *  (js/graph-figure-ring.js). noteHref, reportHref, checkHref: where a paper's note, a report and a verification row open. */
export function createResearchGraph({ repo = "", branch: ref = "main", base = "#map/graph", data = "/data", shapes = ["disc", "sphere"],
  noteHref = (id) => `#refs/papers/${enc(id)}`, reportHref = (id) => `#reports/${enc(id)}`, checkHref = (id) => `#ai/checks/${enc(id)}` } = {}) {
  const SHAPES = shapes.filter((x) => x === "disc" || figures().includes(x));
  let D = null, G = null, adj = new Map(), graph = null, spatial = null;
  const oneOf = (list, v) => (list.includes(v) ? v : list[0]);
  // A member who chose a set of colours by hand keeps it when the default changes: only a choice is stored, never the default
  // (the key stays empty until somebody presses a set). "neon" was a switch of its own before there were sets.
  let shape = oneOf(SHAPES, getPref(KEY("shape"))), activeShape, colours = oneOf(COLOURS, getPref(KEY("colours")) || (getPref(KEY("neon")) === "1" ? "neon" : "")), least = oneOf(Object.keys(WORKS), getPref(KEY("works"))), kinds = oneOf(Object.keys(LINKS), getPref(KEY("kinds")));
  let original = getPref(KEY("original")) === "1", labels = getPref(KEY("zone_labels")) !== "0";
  let spatialKey = "", spatialState = {}, spatialTheme, hint = "";
  let branch = "", branches = new Map(); // the part of the list on the left that is open: it stands alone in the picture
  let C = null, foundWorks = null; // the papers that are not on our list (cited.json, and their names once somebody asks), and those that the search found
  let view = "", key = "", drawn = {}; // view on screen ("graph" once it was shown), what is selected in it, language it was drawn in
  const f = { hide: new Set(), only: "", q: "", near: 0, until: 0, list: getPref(KEY("list")) === "1" }; // near: only so many lines around the chosen point; hide: kinds switched off; only: one state of ours, the rest faint
  const panel = $("#mp-panel"), pane = $("#pane-map");
  const phone = () => matchMedia(PHONE_Q).matches;
  const at = (id) => base + "/" + id.split("/").map(enc).join("/");

  /* ---------- the data ---------- */
  const file = fileOf(data + "/map.json", (d) => Array.isArray(d.papers)), citedFile = fileOf(data + "/cited.json", (d) => Array.isArray(d.by)), nameFile = fileOf(data + "/cited-names.json", (d) => Array.isArray(d.works));
  async function ensure() { // also asked for before the tab is pressed: warm(), from the tab's button (pointerdown)
    if (D) return true;
    const [d, cited] = await Promise.all([file(), citedFile()]);
    if (!d) return false;
    if (D) return true;
    D = d;
    takeWorks(cited || { year: [], by: [], to: [], next: [], missing: true }); // without them the picture shows ours, and they are asked for again
    const by = new Map(), topics = [];
    D.topics.forEach((words, i) => { // { en, ko }: the English name is the one in references/notes.csv
      const n = words.en, papers = D.papers.filter((p) => p.group === n);
      if (papers.length) topics.push({ id: "topic/" + slug(n), type: "topic", name: n, words, i, papers });
    });
    for (const x of topics) for (const p of x.papers) { p.type = "paper"; p.topic = x.id; }
    for (const o of D.ours) o.type = o.kind;
    for (const x of [...topics, ...D.papers, ...D.ours]) { by.set(x.id, x); adj.set(x.id, []); x.deg = 0; }
    const edges = D.edges.filter((e) => by.has(e.from) && by.has(e.to) && e.from !== e.to);
    for (const e of edges) { adj.get(e.from).push(e); adj.get(e.to).push(e); by.get(e.from).deg++; by.get(e.to).deg++; }
    for (const p of D.papers) p.r = 3.6 + 1.5 * Math.sqrt(Math.min(20, 2 * (p.used_by || 0) + (p.cited_in_library || 0)));
    for (const o of D.ours) o.r = (o.kind === "question" ? 12 : o.kind === "gap" ? 9 : 10) + Math.min(4, o.deg * 0.3);
    for (const x of topics) x.papers.sort((a, b) => b.r - a.r || (a.id < b.id ? -1 : 1));
    const years = D.papers.map((p) => p.year).filter(Boolean);
    G = { topics, papers: D.papers, ours: D.ours, edges, by, places: D.places, years: [Math.min(...years), Math.max(...years)], paperAt: new Map(D.papers.map((p, i) => [p.id, i])) };
    f.until = G.years[1];
    return true;
  }
  const takeWorks = (d) => { C = d; C.at = new Map(C.next.map((x) => [x.id, x.k])); };
  const lateWorks = () => { if (C?.missing) citedFile().then((d) => { if (!d || !C.missing) return; takeWorks(d); spatialKey = ""; if (spatial) { spaceData(); tree(); sceneMode(); } }); };
  addEventListener("online", () => { if (view === "graph" && !pane.hidden) lateWorks(); });
  // The names of the papers that are not on our list are a larger file: asked for when somebody points at one, searches, or opens a paper.
  // Both files have the same stamp. Another one means that the site was renewed while this page was open: the names would stand at the wrong points
  let naming = null;
  const names = () => naming || (naming = nameFile().then((d) => {
    if (d && d.stamp !== C.stamp && !C.missing) { C.renewed = true; return false; }
    const rows = d && d.stamp === C.stamp ? d.works : null;
    if (!rows) { naming = null; return false; }
    C.names = rows; C.at = new Map(rows.map((x, k) => [x[0], k]));
    if (f.q) found(); else updateSpace();
    return true;
  }));
  const workOf = (id) => (id?.startsWith("work/") ? C.at.get(id.slice(5)) ?? null : null);
  const nextAt = (k) => C.next.find((x) => x.k === k), workName = (k) => { if (!C.names) names(); return C.names?.[k][2] || nextAt(k)?.title || (C.renewed ? t("mp.renewed") : ""); };
  const pickWork = (k) => names().then((ok) => { if (ok) location.hash = at("work/" + C.names[k][0]); else if (C.renewed) location.reload(); });
  const topicName = (x) => L(x.words);
  const evidenceName = (k) => L(D.evidence?.[k]) || k; // the kinds of evidence are the team's own words (research/map/config.json)
  const title = (x) => (x.type === "topic" ? topicName(x) : x.type === "paper" ? x.title : L(x.title));
  // under a point there is little room: a paper is its first author and year, ours has a short name
  const short = (x) => {
    if (x.type === "topic") return topicName(x);
    if (x.type === "paper") { const y = x.id.match(/^(\d{4})-(\d{4})-/); if (y) return `${y[1]}–${y[2]}`; const m = x.id.match(/^(\d{4})[a-z]?-([a-z][^-]*)/); return m ? `${m[2][0].toUpperCase()}${m[2].slice(1)} ${m[1]}` : String(x.year); }
    return (x.short && L(x.short)) || L(x.title);
  };
  const what = (x) => (x.type === "paper" ? "paper" : kindOf(x));
  const repoLink = (path) => `https://github.com/${repo}/blob/${ref}/${path.split("/").map(enc).join("/")}`;
  function source(s) {
    if (!s) return "";
    const r = (D.report_of || []).map((x) => s.split("#")[0].match(new RegExp(x))).find(Boolean); // the report's own page, not its file
    if (r) return `<a href="${esc(reportHref(r[1]))}">${esc(t("mp.src.report"))}</a>`;
    const m = s.match(/^references\/notes\/([^/]+)\.md$/);
    if (m) return `<a href="${esc(noteHref(m[1]))}">${esc(t("mp.src.note"))}</a>`;
    if (/^https?:\/\//.test(s)) return `<a href="${esc(s)}" target="_blank" rel="noopener">${esc(new URL(s).hostname)}${ext}</a>`;
    if (repo && (/^(code|research|references|verification|theory|logs|report)\/\S+$|^[A-Z-]+\.md/.test(s))) return `<a href="${esc(repoLink(s.split("#")[0]))}" target="_blank" rel="noopener">${esc(t(s.startsWith("code/") ? "mp.openCode" : "mp.src.record"))}${ext}</a>`;
    return `<span>${esc(s)}</span>`;
  }

  /* ---------- the panel ---------- */
  let shown = "", shownWords = ""; // what the panel holds
  function open(html, id, keys) {
    const before = panel.hidden;
    if (!before && shown === id && shownWords === html) { if (keys) panel.querySelector(".mp-in").focus({ preventScroll: true }); return; } // it stands there: a screen reader does not say it twice
    shownWords = html;
    panel.innerHTML = `<button type="button" class="icon-btn mp-x" aria-label="${esc(t("close"))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button><div class="mp-in" tabindex="-1">${html}</div>`;
    keepPairs(panel);
    panel.hidden = false;
    pane.classList.add("side");
    if (before && (phone() || (view === "graph" && useSpace()))) { panel.classList.remove("up"); void panel.offsetWidth; panel.classList.add("up"); }
    if (shown !== id) panel.scrollTop = 0;
    shown = id;
    if (keys) panel.querySelector(".mp-in").focus({ preventScroll: true });
  }
  function shut() {
    const inside = panel.contains(document.activeElement);
    panel.hidden = true;
    pane.classList.remove("side");
    shown = shownWords = "";
    if (inside && view === "graph" && useSpace() && !f.list) $("#mg-space").focus({ preventScroll: true }); // the keyboard goes on in the picture
  }
  const close = () => { if (location.hash.startsWith(base + "/")) location.hash = base; else shut(); };
  let byKey = false; // the last thing pressed was a key: then the panel takes the focus
  addEventListener("keydown", (e) => {
    byKey = true;
    if (e.key === "Escape" && !pane.hidden && !panel.hidden && !document.querySelector("dialog[open]")) close();
  });
  addEventListener("pointerdown", () => { byKey = false; }, true);
  panel.addEventListener("click", (e) => { if (e.target.closest(".mp-x")) close(); });
  pullToClose(panel, { scroller: () => panel, close });
  // only what is around the chosen point: so many lines away (0: everything)
  const around = () => `<div class="mp-near"><span>${esc(t("mp.near"))}</span><span class="mw-seg" role="group" aria-label="${esc(t("mp.near"))}">${[0, 1, 2, 3].map((n) => `<button type="button" data-near="${n}" aria-pressed="${n === f.near}">${n || esc(t("mp.near.off"))}</button>`).join("")}</span></div>`;
  panel.addEventListener("click", (e) => {
    const b = e.target.closest("[data-near]");
    if (!b) return;
    f.near = +b.dataset.near;
    panel.querySelectorAll("[data-near]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    paint(true);
  });
  // a press on nothing lets go of the point, beside the picture too (on the picture: onClear)
  document.addEventListener("click", (e) => {
    if (pane.hidden || view !== "graph" || panel.hidden || !e.target.isConnected || document.querySelector("dialog[open]")) return;
    if (!e.target.closest("#mp-graph,.mp-panel,a,button,input,select,textarea,label,summary,dialog,[role=dialog],.chat")) close();
  });

  const kindLine = (x) => {
    const bits = [];
    if (x.type === "paper") bits.push(t("mp.k.paper"), topicName(G.by.get(x.topic)), (x.org || "").split(";").map((c) => c.trim()).join(", "), x.evidence && evidenceName(x.evidence));
    else bits.push(t(x.kind === "gap" ? "mp.k." + kindOf(x) : "mp.k1." + x.kind), G.topics.some((y) => y.name === x.group) ? topicName(G.topics.find((y) => y.name === x.group)) : "");
    return `<p class="mp-kind">${sign(x)}<span>${bits.filter(Boolean).map(esc).join(" · ")}</span></p>`;
  };
  /** The mark of a point in a list: a paper has the colour it has in the picture. */
  const sign = (x) => { const c = x.type === "paper" && useSpace() && look().by === "topic" && spatial?.tones().get(x.topic); return c ? `<i class="tc" data-topic="${esc(x.topic)}" style="--c:${c}" aria-hidden="true"></i>` : markIcon(what(x)); };
  const link = (x) => `<a href="${at(x.id)}" data-id="${esc(x.id)}">${x.type === "topic" ? "" : sign(x)}<span>${esc(title(x))}${x.type === "paper" ? ` <small>${esc(short(x))}</small>` : ""}</span></a>`;
  const why = (e) => `<p>${esc(L(e.why))}</p>${e.source ? `<small class="mp-src">${source(e.source)}</small>` : ""}`;
  function ties(id) {
    const all = adj.get(id) || [];
    return TIES.map(([type, start]) => {
      const list = all.filter((e) => e.type === type && (type === "related" || (e.from === id) === !!start)).sort((a, b) => (b.weight || 0) - (a.weight || 0));
      if (!list.length) return "";
      const li = (e) => `<li>${link(G.by.get(e.from === id ? e.to : e.from))}${why(e)}</li>`;
      return `<section><h3>${esc(t(`mp.e.${type}.${start}`))} <small>${list.length}</small></h3><ul class="mp-ties">${list.slice(0, 6).map(li).join("")}</ul>${list.length > 6 ? `<details><summary>${esc(t("mp.more", { n: list.length - 6 }))}</summary><ul class="mp-ties">${list.slice(6).map(li).join("")}</ul></details>` : ""}</section>`;
    }).join("");
  }
  // papers that are not on our list, those joined to most of ours first
  const workLink = (k) => `<a href="${at("work/" + C.names[k][0])}" data-id="work/${esc(C.names[k][0])}"><i class="mg-wk" aria-hidden="true"></i><span>${esc(C.names[k][2])} <small>${C.year[k] || ""}</small></span></a>`;
  const folds = (words, list, most) => (list.length ? `<section><h3>${esc(words)} <small>${list.length}</small></h3><ul class="mp-ties">${list.slice(0, most).join("")}</ul>${list.length > most ? `<details><summary>${esc(t("mp.more", { n: list.length - most }))}</summary><ul class="mp-ties">${list.slice(most).join("")}</ul></details>` : ""}</section>` : "");
  const besides = (id, side, words) => { const i = G.paperAt.get(id); return C.names ? folds(t(words), C[side].flatMap((l, k) => (l.includes(i) ? [`<li>${workLink(k)}</li>`] : [])), 4) : ""; };
  function workPanel(k) {
    const [id, doi, name] = C.names[k], next = nextAt(k), ours = (list) => list.map((i) => D.papers[i]).sort((a, b) => b.deg - a.deg).map((p) => `<li>${link(p)}</li>`);
    return `<p class="mp-kind"><i class="mg-wk" aria-hidden="true"></i><span>${esc(t("mp.work"))}</span></p><h2>${esc(name)}</h2><p class="mp-by">${C.year[k] || ""}</p>
      ${next ? `<section><h3>${esc(t("mp.work.why"))}</h3><p>${esc(next[LANG] || next.en)}</p></section>` : ""}<p class="mp-go">${go(doi ? `https://doi.org/${doi}` : `https://openalex.org/${id}`, t("mp.work.open"), true, true)}</p>
      ${folds(t("mp.work.by"), ours(C.by[k]), 8)}${folds(t("mp.work.to"), ours(C.to[k]), 8)}`;
  }
  const go = (href, words, first, out) => `<a class="btn${first ? " primary" : " quiet"}" href="${esc(href)}"${out ? ' target="_blank" rel="noopener"' : ""}>${esc(words)}${out ? ext : ""}</a>`;

  function pointPanel(x) {
    if (x.type === "topic") {
      const ours = [...oursOf(x)].map((id) => G.by.get(id));
      return `<p class="mp-kind"><span>${esc(t("mp.k.topic"))}</span></p><h2>${esc(topicName(x))}</h2><p class="mp-lead">${esc(t("mp.topicN", { n: x.papers.length }))}</p>
        ${ours.length ? `<section><h3>${esc(t("mp.topicOurs"))} <small>${ours.length}</small></h3><ul class="mp-ties">${ours.map((o) => `<li>${link(o)}</li>`).join("")}</ul></section>` : ""}
        <section><h3>${esc(t("mp.k.paper"))} <small>${x.papers.length}</small></h3><ul class="mp-ties">${x.papers.map((p) => `<li>${link(p)}<p>${esc(L(p.one))}</p></li>`).join("")}</ul></section>`;
    }
    if (x.type === "paper") {
      return `${kindLine(x)}<h2>${esc(x.title)}</h2><p class="mp-by">${esc(short(x))}${x.read && x.read !== "full text" ? ` · ${esc(t("mp.r." + x.read))}` : ""}</p>
        <p class="mp-lead">${esc(L(x.one))}</p>${x.cited_in_library ? `<p class="mp-by">${esc(t("mp.cited", { n: x.cited_in_library }))}</p>` : ""}<p class="mp-go">${go(noteHref(x.id), t("mp.openNote"), true)}</p>${around()}
        ${(x.notes || []).length ? `<section><h3>${esc(t("mp.otherNotes"))}</h3><p class="mp-ids">${x.notes.map((n) => `<a href="${esc(noteHref(n))}">${esc(n.split("-").slice(2).join(" "))}</a>`).join("")}</p></section>` : ""}${ties(x.id)}${besides(x.id, "by", "mp.work.cites")}${besides(x.id, "to", "mp.work.later")}`;
    }
    const k = x.links || {}, st = x.kind === "gap" ? "" : `<p class="mp-st s-${esc(x.status)}">${x.kind === "question" ? "" : markIcon(x.status)}<b>${esc(t((x.kind === "question" ? "mp.q." : "mp.s.") + x.status))}</b>${x.basis ? `<span>${esc(t("mp.b." + x.basis))}</span>` : ""}</p>`;
    const go1 = [k.report && go(reportHref(k.report), t("mp.openReport"), true), k.code && (repo || /^https?:/.test(k.code)) && go(/^https?:/.test(k.code) ? k.code : repoLink(k.code), t("mp.openCode"), false, true)].filter(Boolean).join("");
    return `${kindLine(x)}<h2>${esc(L(x.title))}</h2><p class="mp-lead">${esc(L(x.plain))}</p>
      ${st || x.why_status ? `<div class="mp-state">${st}${x.why_status ? `<p>${esc(L(x.why_status))}</p>` : ""}${x.assumed ? `<p class="mp-assumed">${esc(t("mp.assumed"))}</p>` : ""}</div>` : ""}
      ${go1 ? `<p class="mp-go">${go1}</p>` : ""}${around()}
      ${x.next ? `<section><h3>${esc(t("mp.next"))}</h3><p>${esc(L(x.next))}</p></section>` : ""}${ties(x.id)}
      ${(k.verification || []).length ? `<section><h3>${esc(t("mp.checked"))}</h3><p class="mp-ids">${k.verification.map((v) => `<a href="${esc(checkHref(v))}">${esc(v)}</a>`).join("")}</p></section>` : ""}`;
  }
  const edgePanel = (e) => `<p class="mp-kind"><span>${esc(t("mp.edge"))}</span></p><h2 class="mp-h">${esc(t(`mp.e.${e.type}.1`))}</h2>
    <ul class="mp-ties two"><li>${link(G.by.get(e.from))}</li><li>${link(G.by.get(e.to))}</li></ul><section><h3>${esc(t("mp.why"))}</h3>${why(e)}</section>`;
  const setPanel = (head, words, ids) => `<p class="mp-kind"><span>${esc(head)}</span></p><h2>${esc(words)}</h2><ul class="mp-ties">${ids.map((id) => { const x = G.by.get(id); return `<li>${link(x)}<p>${esc(L(x.plain))}</p></li>`; }).join("")}</ul>`;

  /* ---------- Graph ---------- */
  const oursOf = (x) => { const s = new Set(); for (const p of x.papers) for (const e of adj.get(p.id)) { const o = G.by.get(e.from === p.id ? e.to : e.from); if (o.type !== "paper") s.add(o.id); } return s; };
  const words = () => f.q.toLowerCase().split(/\s+/).filter(Boolean);
  function hits() {
    const ws = words();
    if (!ws.length) return null;
    const both = (v) => (v ? `${v.en} ${v.ko}` : ""); // a word of either language finds a point
    const text = (x) => [x.group, ...G.topics.filter((y) => y.name === x.group).map(topicName), ...(x.type === "paper" ? [x.title, short(x), x.org, both(x.one)] : [both(x.title), both(x.short), both(x.plain)])].join(" ").toLowerCase();
    return new Set([...D.ours, ...D.papers].filter((x) => { const s = text(x); return ws.every((w) => s.includes(w)); }).map((x) => x.id));
  }
  // how the picture looks: chosen by each member, the same on every device (prefs.js)
  const look = () => { const v = mine("map") || {}; return Object.fromEntries(Object.entries(LOOKS).map(([k, l]) => [k, l.includes(v[k]) ? v[k] : l[0]])); };
  const useSpace = () => phone() || !original;
  const tuned = () => { let v = {}; try { v = JSON.parse(getPref(KEY("set"))) || {}; } catch (e) { /* as in the beginning */ } return Object.fromEntries(Object.entries(SET).map(([k, x]) => [k, v[k] >= (k === "share" ? 0.05 : 0.4) && v[k] <= 2 ? v[k] : x])); };
  function updateSpace() {
    if (!spatial || !spatialTheme) return; // a report's address opened first: the lit points come with marks(), a moment after the first draw
    const s = spatialState, v = tuned(), x = G.by.get(key), many = lights(), some = f.until < G.years[1], open = branches.get(branch);
    const group = x?.type === "topic" ? { id: x.id } : branch && branch !== "next" && open ? { id: branch, ...(open.kind && { points: open.rows.map((y) => y.id) }) } : null;
    spatial.update({
      theme: { ...spatialTheme, palette: colours }, shade: look().by === "ours" ? "given" : look().by, labels, kinds: LINKS[kinds],
      look: { points: v.points, lines: v.lines, share: v.share, names: v.names }, forces: Object.fromEntries(FORCE.map((k) => [k, v[k]])),
      visible: s.hide || some ? (id) => !s.hide?.(id) && !(some && G.by.get(id).year > f.until) : null, until: some ? f.until : 0, least: WORKS[least],
      highlight: many && s.lit ? (id) => s.lit.has(id) : s.pass || null, selected: x && x.type !== "topic" ? x.id : null, focus: many ? null : group,
      hint: G.by.has(hint) ? hint : null, hintWork: workOf(hint), work: workOf(key), picks: f.q ? foundWorks : branch === "next" && !key ? C.next.map((y) => y.k) : null,
      cover: panel.hidden ? {} : phone() ? { b: panel.offsetHeight + 10 } : { r: panel.offsetWidth + 24 },
    });
    // the colours of the topics in the list are those of the picture
    if (!useSpace()) return;
    const tones = look().by === "topic" ? spatial.tones() : null, bar = $("#mg-win .mw-key"), by = look().by;
    if (bar) { // coloured by year or by links: from which to which
      bar.hidden = by !== "year" && by !== "links";
      if (!bar.hidden) { const [a, b] = $$("span", bar); [a.textContent, b.textContent] = by === "year" ? G.years : [0, spatial.full + "+"]; $("i", bar).style.background = `linear-gradient(90deg,${spatial.ramp().join()})`; }
    }
    $$("#mg-win .tc[data-topic]").forEach((i) => i.style.setProperty("--c", tones?.get(i.dataset.topic) || ""));
  }
  function spaceData() {
    if (!spatial) return;
    const theme = getComputedStyle($("#mp-graph")), tone = (id) => theme.getPropertyValue("--g-" + id).trim();
    spatialTheme = { background: tone("bg"), ink: tone("ink"), line: tone("line"), accent: tone("acc") };
    const nextKey = [LANG, tone("one"), tone("ink")].join("|");
    if (spatialKey !== nextKey) {
      spatialKey = nextKey;
      const state = { confirmed: "ok", mixed: "half", open: "open", withdrawn: "off" };
      const nodes = [...G.papers, ...G.ours].map((x) => {
        const paper = x.type === "paper", topic = paper && G.by.get(x.topic);
        return { id: x.id, group: topic?.id || "team", groupLabel: topic ? topicName(topic) : t("mp.space.team"), label: paper ? short(x) : title(x), own: !paper, year: paper ? x.year : 0, color: tone(paper ? "one" : state[x.status] || "research") };
      });
      const works = C.by.map((by, k) => ({ year: C.year[k], by: [...new Set([...by, ...C.to[k]])].map((i) => D.papers[i].id) }));
      spatial.setData({ nodes, works, edges: G.edges.map((e) => ({ a: e.from, b: e.to, w: e.weight, type: e.type })) });
    }
    updateSpace();
  }
  function sceneMode() {
    if (!spatial) return;
    const on = useSpace(), next = phone() ? "disc" : shape, visible = on && !f.list && view === "graph";
    $("#mg-space").hidden = !on;
    $("#mg-box").hidden = on;
    $("#mg-space").setAttribute("aria-label", t(next === "disc" ? "mp.space.flat" : "mp.space.aria", { p: D.papers.length, o: D.ours.length }));
    $("#mp-graph").dataset.spatial = String(on);
    pane.dataset.spatial = String(on);
    spatial.setVisible(visible);
    if (next !== activeShape) { activeShape = next; spatial.setShape(next); }
    if (visible) spatial.resize();
    else if (!on && view === "graph" && !f.list) graph.size();
    // only what does something in this view is there
    const off = { shape: phone() || !on || SHAPES.length < 2, colours: !on, share: !on, works: !on || !C.by.length, kinds: !on, until: !on, lay: on, labels: !on, original: phone(), forces: !on || (next !== "disc" && next !== "sphere") }; // a figure of the site's own has its places, not forces
    for (const [k, v] of Object.entries(off)) $$(`#mg-win [data-row="${k}"]`).forEach((el) => { el.hidden = v; });
    $$('#mg-win [data-seg="by:year"],#mg-win [data-seg="by:links"]').forEach((b) => { b.hidden = !on; });
    updateSpace();
  }
  function dress() {
    const v = look(), by = v.by === "ours" ? "ours" : "topic";
    $("#mp-graph").dataset.by = v.by;
    if (graph) { graph.look({ lay: v.lay, by }); graph.paint(); }
    const list = getComputedStyle($("#mp-graph")).getPropertyValue("--g-t").split(",").map((s) => s.trim());
    if (!useSpace()) $$("#mg-win .tc[data-topic]").forEach((i) => i.style.setProperty("--c", by === "ours" ? "" : list[+i.dataset.i] || ""));
    spaceData();
    pressed();
  }
  const folded = () => (phone() ? !f.open : getPref(KEY("win")) === "0"); // on a computer it stands open until somebody folds it
  function fold(on) {
    if (phone()) f.open = !on; else setPref(KEY("win"), on ? "0" : "1");
    windowState();
    pads();
    if (!phone()) graph.fit();
  }
  function windowState() {
    const on = folded();
    $("#mg-win").hidden = on;
    $("#mg-show").hidden = !on;
    if (on && phone()) $("#mg-q").blur();
  }
  const flatTune = () => { const v = tuned(); return { ...TUNE, size: v.points, line: v.lines, names: v.names }; };
  function buildGraph() {
    const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
    $("#mp-graph").innerHTML = `<div class="mg-box" id="mg-box" tabindex="0" role="group"></div>
      <canvas class="mg-space" id="mg-space" tabindex="0" role="application" hidden></canvas><p class="mg-say" id="mg-say" aria-live="polite"></p>
      <button type="button" class="mg-show" id="mg-show" hidden>${icon("M4 7.5h9m5 0h2M4 16.5h2m5 0h9M15.5 5v5M8.5 14v5")}</button>
      <div class="mg-win" id="mg-win"><div class="mw-top"><input type="search" id="mg-q" autocomplete="off" spellcheck="false"><button type="button" id="mg-fold">${icon("M14.5 6.5 9 12l5.5 5.5")}</button></div>
        <ul class="mw-hits" id="mg-hits" hidden></ul><div class="mw-in" id="mg-in"><section><h3 id="mg-tree-h"></h3><div class="mw-tree" id="mg-tree" aria-labelledby="mg-tree-h"></div></section><section id="mg-look"></section><section id="mg-show-what"></section><section id="mg-forces" data-row="forces"></section></div></div>
      <div class="mg-zoom"><button type="button" data-z="1.35">${icon("M12 6v12M6 12h12")}</button><button type="button" data-z="0.74">${icon("M6 12h12")}</button><button type="button" data-z="0">${icon("M5 9.5V5h4.5M14.5 5H19v4.5M19 14.5V19h-4.5M9.5 19H5v-4.5")}</button><button type="button" data-z="again">${icon("M19.2 12a7.2 7.2 0 1 1-1-3.7M18.6 4.2v4.3h-4.3")}</button></div>
      <div class="mg-list" id="mg-listing" hidden></div>`;
    graph = createGraph($("#mg-box"), {
      onOpen: (id) => { location.hash = at(id); },
      onEdge: (e) => { graph.state({ lit: new Set([e.from, e.to]), edges: [e], hide: hidden() }); open(edgePanel(e), "edge", false); pads(); },
      onClear: () => { if (phone() && f.open) fold(true); else if (!panel.hidden) close(); },
      name: (x) => (x.type === "paper" ? `${short(x)}. ${x.title}` : title(x)), short, tip: (e) => `${t(`mp.e.${e.type}.1`)}: ${L(e.why)}`,
    });
    activeShape = phone() ? "disc" : shape;
    spatial = createSpaceGraph($("#mg-space"), {
      shape: activeShape, workName, onWork: pickWork,
      onPick: (id, fromKeyboard) => { byKey = !!fromKeyboard; location.hash = at(id); },
      onSay: (words) => { $("#mg-say").textContent = words; },
      onTopic: (id) => {
        if (!G.by.has(id)) return;
        if (folded()) { location.hash = at(id); return; }
        showBranch(branch === id ? "" : id);
        if (key) location.hash = base; else paint();
      },
      onClear: () => { if (phone() && f.open) fold(true); else if (!panel.hidden) close(); else if (branch) { showBranch(""); paint(); } },
    });
    spatial.setVisible(false);
    matchMedia(PHONE_Q).addEventListener("change", () => { dress(); sceneMode(); pads(); });
    $("#mg-q").addEventListener("input", (e) => { f.q = e.target.value; found(); paint(); });
    $("#mg-q").addEventListener("keydown", (e) => { if (e.key === "Enter") { const a = $("#mg-hits a"); if (a) { a.click(); e.target.blur(); } } else if (e.key === "Escape" && f.q) { e.stopPropagation(); f.q = e.target.value = ""; found(); paint(); } else if (e.key === "ArrowDown") { const a = $("#mg-hits a"); if (a) { a.focus(); e.preventDefault(); } } });
    $("#mg-hits").addEventListener("click", (e) => { if (e.target.closest("a") && phone()) fold(true); }); // the list stays, for the next one
    $("#mg-in").addEventListener("click", (e) => { if (phone() && e.target.closest(".mw-rows a")) fold(true); }); // found: the search has done its work
    $("#mg-fold").addEventListener("click", () => fold(true));
    $("#mg-show").addEventListener("click", () => fold(false));
    $("#mg-in").addEventListener("change", (e) => {
      const k = e.target.dataset.show;
      if (!k) return;
      if (e.target.checked) f.hide.delete(k); else f.hide.add(k);
      paint();
      if (f.list) listing();
    });
    $("#mg-in").addEventListener("change", (e) => { const k = e.target.dataset.sw; if (k) switched(k, e.target.checked); });
    // a part of the list that is opened stands alone in the picture; closed again, everything is back
    $("#mg-tree").addEventListener("toggle", (e) => {
      const part = e.target, id = part.dataset.branch;
      if (!id) return;
      if (part.open) fill(part);
      if (part.open === (branch === id)) return;
      branch = part.open ? id : branch === id ? "" : branch;
      if (G.by.get(key)?.type === "topic" && branch !== key) { location.hash = base; return; }
      paint();
    }, true);
    // at the end of the list the wheel goes on in the window around it
    $("#mg-tree").addEventListener("wheel", (e) => {
      const l = $("#mg-tree"), end = e.deltaY > 0 ? l.scrollTop + l.clientHeight >= l.scrollHeight - 1 : l.scrollTop <= 0;
      if (end && !e.ctrlKey) $("#mg-in").scrollTop += e.deltaY * (e.deltaMode ? 16 : 1);
    }, { passive: true });
    // a row under the pointer shows its point
    const point = (e) => { const id = e?.target.closest?.("[data-id]")?.dataset.id || ""; if (id === hint || view !== "graph") return; hint = id; updateSpace(); };
    for (const el of [$("#mg-win"), panel]) { el.addEventListener("pointerover", point); el.addEventListener("pointerleave", () => point()); el.addEventListener("focusin", point); el.addEventListener("focusout", () => point()); }
    $("#mg-win").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.seg) { chosen(...b.dataset.seg.split(":")); return; }
      if ("default" in b.dataset) { setDefault(); return; }
      if (b.dataset.only) { f.only = f.only === b.dataset.only ? "" : b.dataset.only; marks(); if (!panel.hidden) close(); else paint(); if (f.list) listing(); return; }
    });
    $(".mg-zoom").addEventListener("click", (e) => {
      const b = e.target.closest("[data-z]");
      if (!b) return;
      const z = b.dataset.z, active = useSpace();
      if (z === "again") (active ? spatial : graph).replay();
      else if (+z) { if (active) spatial.zoom(+z); else graph.zoom(+z); }
      else (active ? spatial : graph).fit();
    });
    $("#mg-in").addEventListener("input", (e) => {
      if (e.target.dataset.tune) tune({ [e.target.dataset.tune]: +e.target.value });
      if ("year" in e.target.dataset) { f.until = +e.target.value; $("#mg-until").textContent = t("mp.until", { y: f.until }); updateSpace(); }
    });
    $("#mg-q").addEventListener("focus", names, { once: true });
    graph.tune(flatTune());
    new MutationObserver(dress).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    addEventListener("site:prefs", dress);
  }
  const groupOf = (x) => (x.type === "paper" ? "paper" : x.kind);
  const hidden = () => (f.hide.size ? (id) => f.hide.has(groupOf(G.by.get(id))) : null);
  // What the sliders change stays on this device; only what is not as it was in the beginning is kept
  function tune(v) {
    setPref(KEY("set"), JSON.stringify(Object.fromEntries(Object.entries({ ...tuned(), ...v }).filter(([k, x]) => x !== SET[k]))));
    graph.tune(flatTune());
    updateSpace();
  }
  function chosen(k, v) {
    if (k === "by" || k === "lay") { keep("map", { ...look(), [k]: v }); dress(); }
    if (k === "shape") { shape = v; setPref(KEY("shape"), v); }
    if (k === "colours") { colours = v; setPref(KEY("colours"), v); }
    if (k === "works") { least = v; setPref(KEY("works"), v); }
    if (k === "kinds") { kinds = v; setPref(KEY("kinds"), v); }
    pressed();
    sceneMode();
  }
  function switched(k, on) {
    if (k === "labels") { labels = on; setPref(KEY("zone_labels"), on ? "1" : "0"); }
    if (k === "original") { original = on; setPref(KEY("original"), on ? "1" : ""); dress(); paint(true); }
    if (k === "list") { f.list = on; setPref(KEY("list"), on ? "1" : ""); if (phone()) fold(true); listing(); return; }
    sceneMode();
  }
  /** The view as it is for somebody who comes for the first time: settings, forces and filters. */
  function setDefault() {
    for (const k of ["shape", "colours", "neon", "works", "kinds", "original", "zone_labels", "set", "list"]) setPref(KEY(k), "");
    [shape, colours, least, kinds, original, labels] = [SHAPES[0], COLOURS[0], "all", "all", false, true];
    f.hide.clear(); f.only = ""; f.list = false; f.until = G.years[1];
    keep("map", { by: LOOKS.by[0], lay: LOOKS.lay[0] });
    settings(); tune(SET); dress(); listing(); paint();
    spatial.fit();
    $("#mg-win [data-default]").focus({ preventScroll: true });
  }
  const pressed = () => { const now = { ...look(), shape, colours, works: least, kinds }; $$("#mg-win [data-seg]").forEach((b) => { const [k, v] = b.dataset.seg.split(":"); b.setAttribute("aria-pressed", String(now[k] === v)); }); };
  // the window: the topics and our entries, how the picture looks, what is shown. Everything stands open
  function settings() {
    const n = {}, v = tuned();
    for (const o of D.ours) { n[o.kind] = (n[o.kind] || 0) + 1; n["." + kindOf(o)] = (n["." + kindOf(o)] || 0) + 1; }
    n.paper = D.papers.length;
    const sw = (attr, k, words, on, count) => `<label class="mw-sw" data-row="${k}"><span>${esc(words)}</span>${count == null ? "" : `<small>${count}</small>`}<input type="checkbox" role="switch" data-${attr}="${k}"${on ? " checked" : ""}></label>`;
    const kind = (k) => sw("show", k, t("mp.k." + k), !f.hide.has(k), n[k] || 0);
    const only = (k) => `<button type="button" class="mw-row" data-only="${k}">${markIcon(k)}<span>${esc(t((GAPS.includes(k) ? "mp.k." : "mp.s.") + k))}</span><small>${n["." + k] || 0}</small></button>`;
    const pick = (k, word, list) => `<div class="mw-pick" data-row="${k}"><span>${esc(t(word))}</span><span class="mw-seg" role="group" aria-label="${esc(t(word))}">${list.map((x) => `<button type="button" data-seg="${k}:${x}">${esc(t(`${word}.${x}`))}</button>`).join("")}</span></div>`;
    const bar = (k, word, lo = 0.4, hi = 2, step = 0.1) => `<label class="mw-pick" data-row="${k}"><span>${esc(t(word))}</span><input type="range" data-tune="${k}" min="${lo}" max="${hi}" step="${step}" value="${v[k]}"></label>`;
    $("#mg-look").innerHTML = `<h3>${esc(t("mp.space.viewOptions"))}<button type="button" class="mw-default" data-default>${esc(t("mp.space.default"))}</button></h3>${pick("shape", "mp.space.shape", SHAPES)}${pick("colours", "mp.space.palette", COLOURS)}${pick("by", "mp.by", LOOKS.by)}<p class="mw-key" data-row="key" hidden><span></span><i aria-hidden="true"></i><span></span></p>${pick("lay", "mp.lay", LOOKS.lay)}
      ${bar("share", "mp.space.share", 0.05, 1, 0.05)}${bar("lines", "mp.t.line")}${bar("points", "mp.t.size")}${bar("names", "mp.t.names")}
      ${sw("sw", "labels", t("mp.space.labels"), labels)}${sw("sw", "original", t("mp.space.original"), original)}${sw("sw", "list", t("mp.list"), f.list)}`;
    $("#mg-show-what").innerHTML = `<h3>${esc(t("mp.space.filters"))}</h3>${kind("paper")}${kind("question")}${kind("result")}<div class="mw-two">${RESULTS.map(only).join("")}</div>${kind("gap")}<div class="mw-two">${GAPS.map(only).join("")}</div>
      <label class="mw-pick" data-row="until"><span id="mg-until">${esc(t("mp.until", { y: f.until }))}</span><input type="range" data-year min="${G.years[0]}" max="${G.years[1]}" value="${f.until}"></label>
      ${pick("works", "mp.works", Object.keys(WORKS))}${pick("kinds", "mp.space.kinds", Object.keys(LINKS))}`;
    $("#mg-forces").innerHTML = `<h3>${esc(t("mp.space.forces"))}</h3>${FORCE.map((k) => bar(k, "mp.space.f." + k)).join("")}`;
  }
  /** The list of the topics and of our own entries. Only the part that is open holds its rows. */
  function tree() {
    const box = $("#mg-tree"), scroll = box.scrollTop, row = (x) => ({ id: x.id, words: title(x) });
    branches = new Map([
      ...(C.next.length ? [["next", { words: t("mp.work.next"), sign: '<i class="mg-wk" aria-hidden="true"></i>', rows: C.next.map((x) => ({ id: "work/" + x.id, words: x.title })), most: 99 }]] : []),
      ...G.topics.map((x) => [x.id, { words: topicName(x), sign: `<i class="tc" data-topic="${esc(x.id)}" data-i="${x.i}" aria-hidden="true"></i>`, rows: x.papers.map(row), most: 12, all: at(x.id) }]),
      ...["question", "result", "gap"].map((k) => ["kind:" + k, { kind: k, words: t("mp.k." + k), sign: '<i class="tc" data-topic="team" aria-hidden="true"></i>', rows: D.ours.filter((o) => o.kind === k).map(row), most: 99 }]),
    ].filter(([, x]) => x.rows.length));
    box.innerHTML = [...branches].map(([id, x]) => `<details class="mw-topic" name="map-topics" data-branch="${esc(id)}"${id === branch ? " open" : ""}><summary>${x.sign}<span>${esc(x.words)}</span><small>${x.rows.length}</small></summary><div class="mw-rows"></div></details>`).join("");
    const part = $("details[open]", box);
    if (part) fill(part);
    box.scrollTop = scroll;
  }
  function fill(part) {
    const x = branches.get(part.dataset.branch), box = $(".mw-rows", part);
    if (!x || box.childElementCount) return;
    box.innerHTML = x.rows.slice(0, x.most).map((r) => `<a href="${at(r.id)}" data-id="${esc(r.id)}" title="${esc(r.words)}"${r.id === key ? ' aria-current="true"' : ""}><span>${esc(r.words)}</span></a>`).join("") + (x.all && x.rows.length > x.most ? `<a class="mw-all" href="${x.all}">${esc(t("mp.space.topicAll", { n: x.rows.length }))}</a>` : "");
  }
  function showBranch(id) {
    const stood = branch === id && !!$(`#mg-tree details[data-branch="${CSS.escape(id)}"]`)?.open; // open already: the list does not move under the pointer
    branch = id;
    $$("#mg-tree details").forEach((d) => { if (d.open !== (d.dataset.branch === id)) d.open = !d.open; });
    if (id && !stood) $(`#mg-tree details[data-branch="${CSS.escape(id)}"]`)?.scrollIntoView?.({ block: "nearest" });
  }
  function tools() {
    $("#mg-tree-h").textContent = t("mp.space.browse");
    tree();
    settings();
    $("#mg-q").placeholder = t("mp.find");
    $("#mg-q").setAttribute("aria-label", t("mp.find"));
    for (const [id, s] of [["#mg-fold", "mp.fold"], ["#mg-show", "mp.unfold"]]) { $(id).title = t(s); $(id).setAttribute("aria-label", t(s)); }
    $("#mg-box").setAttribute("aria-label", t("mp.graphAria", { p: D.papers.length, o: D.ours.length }));
    $$(".mg-zoom button").forEach((b, i) => { const s = t(["mp.zin", "mp.zout", "mp.zfit", "mp.again"][i]); b.title = s; b.setAttribute("aria-label", s); });
    dress();
    marks();
    windowState();
  }
  function marks() {
    $$("#mg-win [data-only]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.only === f.only)));
    $("#mg-in").classList.toggle("some", !!f.only);
    $$("#mg-tree a[data-id]").forEach((a) => { if (a.dataset.id === key) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
    const x = G.by.get(key), here = x?.type === "paper" ? x.topic : x && x.type !== "topic" ? "kind:" + x.kind : "";
    $$("#mg-tree details").forEach((d) => d.classList.toggle("here", d.dataset.branch === here));
    const list = $("#mg-win [data-sw=list]"); if (list) list.checked = f.list;
    $$("#mg-hits a").forEach((a) => { if (key && a.dataset.id === key) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
  }
  function found() {
    const h = hits(), box = $("#mg-hits");
    const list = h ? [...h].map((id) => G.by.get(id)).sort((a, b) => (a.type === "paper") - (b.type === "paper") || b.deg - a.deg).slice(0, 12) : [];
    const ws = words();
    if (h && !C.names) names(); // it comes back here
    foundWorks = null;
    if (h && C.names && f.q.trim().length > 2) { foundWorks = []; for (let k = 0; k < C.names.length && foundWorks.length < 60; k++) { const s = C.names[k][2].toLowerCase(); if (ws.every((w) => s.includes(w))) foundWorks.push(k); } }
    box.hidden = !h;
    $("#mg-in").hidden = !!h;
    const more = foundWorks?.length ? `<li class="head">${esc(t("mp.work"))}</li>${foundWorks.slice(0, 8).map((k) => `<li>${workLink(k)}</li>`).join("")}` : "";
    box.innerHTML = list.length || more ? list.map((x) => `<li>${link(x)}</li>`).join("") + more : `<li class="none">${esc(t("mp.space.none"))}</li>`;
    updateSpace();
  }
  // the parts of the picture that something lies over
  function pads() {
    const win = $("#mg-win"), side = !panel.hidden && !phone() ? panel.offsetWidth : 0, sheet = !panel.hidden && phone() ? panel.offsetHeight : 0;
    const inset = { t: phone() ? 14 : 8, r: side + 8, b: 10 + sheet, l: phone() || win.hidden ? 8 : win.offsetLeft + win.offsetWidth + 4 };
    graph.pads(inset);
    $("#mp-graph").style.setProperty("--side", side ? side + 14 + "px" : "0px"); // the buttons stand beside the details
    spatial?.setInsets({ t: !phone() ? 15 : win.hidden ? 56 : win.offsetHeight + 20, r: 16, b: 22, l: phone() || win.hidden ? 14 : win.offsetLeft + win.offsetWidth + 8 });
  }
  let last = null, shownTopic = ""; // what the picture was drawn for, and the topic in the address
  function paint(move) {
    const s = { lit: null, near: new Set(), edges: [], pass: null, topic: "", hide: hidden() };
    const x = G.by.get(key) || (!key && !useSpace() && G.by.get(branch)) || null, many = lights(); // the earlier view shows an open topic as a chosen one
    const other = (e, id) => (e.from === id ? e.to : e.from);
    if (many) {
      s.lit = new Set(many);
      s.edges = G.edges.filter((e) => s.lit.has(e.from) && s.lit.has(e.to));
    } else if (x && x.type === "topic") {
      s.topic = x.id;
      s.lit = new Set(x.papers.map((p) => p.id));
      s.near = oursOf(x);
      for (const p of x.papers) for (const e of adj.get(p.id)) if (s.near.has(other(e, p.id)) || (e.from === p.id && s.lit.has(e.to))) s.edges.push(e);
    } else if (x) {
      s.lit = new Set([x.id]);
      s.edges = adj.get(x.id);
      for (const e of s.edges) s.near.add(other(e, x.id));
      if (f.near) {
        const off = s.hide, only = new Set([x.id]);
        for (let i = 0; i < f.near; i++) for (const id of [...only]) for (const e of adj.get(id)) { const o = other(e, id); if (!off || !off(o)) only.add(o); }
        s.around = only;
        s.hide = (id) => !only.has(id);
      }
    } else {
      const h = hits();
      if (h || f.only) s.pass = (id) => (!h || h.has(id)) && (!f.only || what(G.by.get(id)) === f.only);
    }
    graph.state(s);
    spatialState = s;
    updateSpace();
    if (!move) return;
    pads();
    if (s.around) graph.reveal([...s.around], true);
    else if (s.lit) graph.reveal([...s.lit, ...(x && x.type === "topic" ? [] : s.near)]);
    else if (last && last !== "-") graph.fit();
    last = key || "-";
  }
  // several points lit at once: those of a report (the first site also lit those of a step of its Story)
  function lights() {
    let ids = null;
    if (key.startsWith("report/")) ids = D.ours.filter((o) => (o.links || {}).report === key.slice(7)).map((o) => o.id);
    return ids && ids.filter((id) => G.by.has(id));
  }
  // the same as a list, for a keyboard, a screen reader, or whoever prefers reading
  function listing() {
    const box = $("#mg-listing"), ok = (x) => !f.hide.has(groupOf(x)) && (!f.only || what(x) === f.only);
    $("#mp-graph").classList.toggle("as-list", f.list);
    box.hidden = !f.list;
    sceneMode();
    marks();
    if (!f.list) { box.innerHTML = ""; graph.size(); return; }
    const row = (x) => `<li${x.id === key ? ' class="on"' : ""}>${link(x)}<p>${esc(L(x.type === "paper" ? x.one : x.plain))}</p></li>`;
    const part = (h, list) => (list.length ? `<section><h2>${esc(h)} <small>${list.length}</small></h2><ul class="mp-ties">${list.map(row).join("")}</ul></section>` : "");
    const res = D.ours.filter((o) => o.kind === "result" && ok(o));
    box.innerHTML = `<div class="mg-listin">${part(t("mp.k.question"), D.ours.filter((o) => o.kind === "question" && ok(o)))}
      ${RESULTS.map((s) => part(`${t("mp.k.result")} · ${t("mp.s." + s)}`, res.filter((o) => o.status === s))).join("")}
      ${GAPS.map((g) => part(t("mp.k." + g), D.ours.filter((o) => o.kind === "gap" && kindOf(o) === g && ok(o)))).join("")}
      ${!f.only && !f.hide.has("paper") ? `<section><h2>${esc(t("mp.k.paper"))} <small>${D.papers.length}</small></h2>${G.topics.map((x) => `<details><summary>${esc(topicName(x))} <small>${x.papers.length}</small></summary><ul class="mp-ties">${x.papers.map(row).join("")}</ul></details>`).join("")}</section>` : ""}</div>`;
  }
  function showGraph(a, b) {
    if (!graph) buildGraph();
    const fresh = drawn.graph !== LANG;
    key = b != null ? `${a}/${b}` : D.alias[a] || a || ""; // a paper's second note leads to its one point
    const was = shownTopic, work = workOf(key);
    if (key && !G.by.has(key) && !lights() && !(work != null && C.names)) key = "";
    shownTopic = G.by.get(key)?.type === "topic" ? key : "";
    if (shownTopic) branch = key; else if (was && branch === was && !key) branch = "";
    if (fresh) { drawn.graph = LANG; tools(); graph.words(); if (f.list) listing(); }
    if (!G.at) { G.at = true; pads(); graph.set(G); }
    const x = G.by.get(key), many = lights();
    showBranch(branch);
    if (x) open(pointPanel(x), key, byKey);
    else if (key && work != null) open(workPanel(work), key, byKey);
    else if (many) open(setPanel(t("mp.fromReport"), L(D.reports?.[key.slice(7)]) || key.slice(7), many), key, byKey); else shut();
    marks();
    if (phone() && f.open && key) { f.open = false; windowState(); }
    paint(true);
    sceneMode();
    if (x?.type === "paper" && !C.names) names().then((ok) => { if (ok && key === x.id && !panel.hidden) { const y = panel.scrollTop; open(pointPanel(x), key, panel.contains(document.activeElement)); panel.scrollTop = y; } }); // what it cites besides
    if (f.list) $$("#mg-listing li").forEach((li) => li.classList.toggle("on", !!key && li.querySelector("a").getAttribute("href") === at(key)));
  }

  /* ---------- the tab ---------- */
  // show(a, b): the parts of the address after the base, as the site's router finds them: "#map/graph/topic/side" → show("topic", "side")
  let turn = 0;
  async function show(a, b) {
    const my = ++turn, box = $("#mp-graph");
    if (!D) { box.hidden = false; waiting(box); }
    const ok = await ensure();
    if (my !== turn) return; // something else was asked for while the data came
    if (!ok) { notLoaded(box, () => show(a, b)); return; }
    const moved = view !== "graph";
    view = "graph";
    box.hidden = false;
    pane.classList.add("full");
    pane.dataset.view = view;
    if (moved) { shut(); scrollTo(0, 0); }
    if (a === "work" && !C.names) { await names(); if (my !== turn) return; }
    showGraph(a, b);
    if (C.missing) setTimeout(lateWorks, moved ? 3000 : 0);
  }
  /** Another tab is open: nothing is drawn or calculated for the picture. */
  function hide() { spatial?.setVisible(false); }
  addEventListener("site:lang", () => {
    if (!D || !view || pane.hidden) return;
    drawn = {};
    const parts = decodeURIComponent(location.hash).startsWith(base + "/") ? decodeURIComponent(location.hash).slice(base.length + 1).split("/") : [];
    show(parts[0], parts[1]);
  });
  return { show, hide, warm: ensure };
}
