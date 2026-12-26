// Catch up: every piece of the project's research in the order somebody can follow, and who has read what. Opens from the book
// icon in the header.
//
//   #catchup              the list: what is left and one button, the progress of all members, the path that everybody reads
//                         (its stage in hand open), "How to read" the other tabs, and a fold for each topic: its story, its reports, its
//                         papers by year
//   #catchup/<id>         the text of an item · #catchup/<id>/<n>  its n-th report "in detail"
//   #catchup/<group>      the list with that stage, topic or part of "How to read" (way-<tab>) open and in sight
//   #doc/<path>.md        any other text of the repository, where a link of one of these leads
//
//   const catchup = createCatchup({ host, team, me, renderMd, repo: "{{REPO}}", timeZone: "{{TIMEZONE}}" });
//   catchup.start();                                    // after the sign-in is known: the dot on the icon
//   addEventListener("hashchange", () => { if (!catchup.route(location.hash)) showOtherTab(); });
//
// Ticks and sending: ticks.js. The guide beside the text: catchup-guide.js. The reader's line: catchup-place.js and
// catchup-text.js. What comes next: catchup-data.js. The words: catchup-strings.js.
// Nothing on the page moves when an item is ticked: the list is drawn once for each visit, and after that only words, colours
// and ticks change in their places. The papers of a topic are drawn when their fold is opened: there can be hundreds.
// What did not come says so, with "Try again" (load.js of the design system), and asks by itself when the connection is back.
import { t, LANG } from "./i18n.js";
import { getData, notLoaded, LOADING } from "./load.js";
import { L, minutes, long, day } from "./catchup-strings.js";
import { createTicks, BACK } from "./ticks.js";
import { createTrail } from "./catchup-place.js";
import { createGuide, TICK, esc } from "./catchup-guide.js";
import { file, readText, reading, headOf, goTo, settling } from "./catchup-text.js";
import { flat, count, resume, mark, news, look, parse, kind, isAt, itemHref, docHref, whoOf, paperId } from "./catchup-data.js";

/**
 * host      the element of the tab (it is filled here) · app: the element around the page, for the guide
 * button    the book icon in the header; its .btn-dot says that something new has not been seen
 * team      { members: [{ id, name, colorId }] } in the order of the team file · me(): the signed-in member { id }
 * renderMd  the site's Markdown (md.js of lecture-notes-reader) · base: where the build puts the repository's files
 * textAt    (hash) => element | null, optional: the text on another page of the site that an item opens (#theory/…), so that
 *           its line is kept too; that page calls catchup.drawn(element) when it has drawn it
 */
export function createCatchup({ host, app = document.getElementById("app"), button = document.getElementById("catchup-btn"), team, me, renderMd,
  base = "/repo/", data = "/data/catchup.json", repo = "", branch = "main", timeZone = "UTC", textAt = () => null }) {
  host.innerHTML = '<div class="cu-list" hidden></div><article class="cu-text" hidden></article>';
  const [page, text] = host.children;
  let all = null, ticks = null, trail = null, guide = null, mine = ""; // all: { items, groups }
  let seen = null, marks = new Map(); // what the list has shown; New and Updated as they stood when it was opened, or a mark would go under the eyes
  let here = "", shown = null;  // the address, and what of it is ours (catchup-data.js parse)
  let stage = "", listY = 0;    // the stage in hand when the list was drawn; how far the list was scrolled
  let whole = false;            // on a phone: the table of the members is unfolded
  const open = new Set();       // the folds that are open: stages, topics, and "<topic>:papers"
  let drawn = "", lost = "", seq = 0; // the text on the page: its address and language; the one that did not come
  const $ = (s) => page.querySelector(s), $$ = (s) => [...page.querySelectorAll(s)];
  const item = (id) => all.items.find((x) => x.id === id);
  const rows = (m = mine) => ticks.all()[m] || {};      // a member's ticks: { item: [ms, version] }
  const has = (id, m = mine) => !!rows(m)[id];

  /* ---------- the list and who has read what ---------- */
  let wait = null;
  const isList = (d) => !!d && Array.isArray(d.path) && Array.isArray(d.topics); // not a sign-in page or an error in its place
  const got = () => file(data).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => (isList(d) ? d : getData(data, isList)));
  function load() {
    return wait || (wait = got().then((d) => {
      if (!d) throw new Error("no list");
      all = flat(d);
      mine = me().id;
      try { seen = JSON.parse(localStorage.getItem("catchup_seen:" + mine)); } catch (e) { /* as in a new browser */ }
      trail = createTrail({ member: mine });
      ticks = createTicks({ account: mine, inView: () => !!shown || guide.inView(), onChange: changed, onState: changed });
      guide = createGuide({ app, ticks, rows, trail, list: () => all, at: () => ({ hash: here, ...shown }), go, visit, part: (k) => goTo(body(), { part: k }, true) });
      const asked = ticks.ask(BACK);
      // a browser that knows how far this member was shows it at once; a new one gives the server a moment, or the list would begin anew
      if (!ticks.known()) return Promise.race([asked, new Promise((go1) => setTimeout(go1, 1500))]);
    }).then(adopt).catch((e) => { wait = null; throw e; }));
  }
  function changed() {
    adopt();
    if (!page.hidden && $(".cu-top")) update();
    guide.paint();
    dot();
    dispatchEvent(new Event("site:ticks")); // for the marks in the list of References
  }
  const dot = () => { const i = button && button.querySelector(".btn-dot"); if (i) i.hidden = !news(all.items, (id) => rows()[id], seen, Date.now()); };

  /** Another device has read on since: this one goes on from there, unless the guide stands beside a text here. */
  function adopt() {
    if (guide.inView() && !(shown && shown.list)) return;
    const p = ticks.elsewhere();
    if (!p || !item(p[0]) || (p[0] === trail.item && p[1] === trail.head)) return; // under the same heading the line here says more
    trail.take(p[0], p[1]);
  }
  /** Where a member goes on: the place the button leads to, and what the table says. "How to read" is not in the table. */
  const next = () => resume(all.items, has, trail.item);
  const nextOf = (m) => resume(all.items.filter((x) => !x.way), (id) => has(id, m), (m === mine ? [trail.item] : ticks.place(m) || [])[0]);

  /* ---------- drawing the list ---------- */
  const stages = () => all.groups.filter((g) => g.path);
  const order = () => [...team.members].sort((a, b) => (b.id === mine) - (a.id === mine));
  const others = () => team.members.filter((m) => m.id !== mine);
  const color = (m) => `--c:var(--gc-${Number(m.colorId) || 8})`;

  /** One item. p: as a paper of its topic, under its own title. */
  function row(x, p) {
    const w = p ? { title: p.title, text: whoOf(p) } : L(x), m = marks.get(x.id), k = kind(x.to);
    return `<li class="cu-row" data-id="${x.id}"><button type="button" class="cu-tick" role="checkbox" aria-checked="false" aria-label="${esc(w.title)}">${TICK}</button>
      <a class="cu-main" href="${esc(k === "out" ? x.to : itemHref(x.id))}"${k === "out" ? ' target="_blank" rel="noopener"' : ""}><span class="cu-t">${esc(w.title)}${k === "out" ? '<span class="ext" aria-hidden="true">↗</span>' : ""}${m ? `<em class="cu-mark">${esc(t("cu." + m))}</em>` : ""}</span><span class="cu-d">${esc(w.text)}</span></a>
      <span class="cu-end">${others().map((o) => `<i data-m="${esc(o.id)}" style="${color(o)}" title="${esc(t("cu.readBy", { m: o.name }))}"></i>`).join("")}<small>${esc(long(x))}</small></span></li>`;
  }
  const PAPERS = ":papers";
  const groupOf = (id) => all.groups.find((g) => g.id === id.replace(PAPERS, ""));
  const itemsOf = (id) => (id.endsWith(PAPERS) ? groupOf(id).papers.map((p) => item(paperId(p))) : groupOf(id).items);
  const fresh = (id) => (itemsOf(id).some((x) => marks.has(x.id)) ? '<em class="cu-mark"></em>' : ""); // how many of a fold are new
  const fold = (id, cls, head, inner) => `<details class="cu-fold${cls}" data-g="${esc(id)}"${open.has(id) ? " open" : ""}><summary>${head}<small class="cu-n"></small></summary>${inner}</details>`;
  const group = (g) => fold(g.id, g.rest ? " rest" : "", `${g.path ? `<b class="cu-no">${g.k + 1}</b>` : ""}
    <span class="cu-g"><span>${esc(L(g).title)}${fresh(g.id)}</span><span class="cu-goal">${esc(L(g).goal || "")}</span></span>${g.path || g.way ? "" : '<small class="cu-min"></small>'}`,
    `<ul>${g.items.map((x) => row(x)).join("")}</ul>${(g.papers || []).length ? papers(g) : ""}`);
  function papers(g) {
    const id = g.id + PAPERS, n = g.papers.length;
    return fold(id, " cu-papers", `<span class="cu-g"><span>${esc(t(n === 1 ? "cu.paper1" : "cu.papersN", { n }))}${fresh(id)}</span></span>`, `<div class="cu-years">${open.has(id) ? years(g) : ""}</div>`);
  }
  const years = (g) => [...new Set(g.papers.map((p) => p.year))].map((y) => `<h3>${esc(y)}</h3><ul>${g.papers.filter((p) => p.year === y).map((p) => row(item(paperId(p)), p)).join("")}</ul>`).join("");

  function draw() {
    const th = (s, attrs = "") => `<th scope="col"${attrs}>${s}</th>`, st = stages(), topics = all.groups.filter((g) => !g.path && !g.of && !g.way), ways = all.groups.filter((g) => g.way);
    page.innerHTML = `<header class="cu-top"><h1 class="page-h">${esc(t("catchup"))}</h1><p class="cu-left"></p><a class="btn primary cu-go"></a></header>
      <section class="cu-prog"><h2>${esc(t("cu.table"))}<small role="status"></small></h2>
      <button type="button" class="cu-lines" aria-expanded="${whole}">${order().map((m) => `<span data-m="${esc(m.id)}" style="${color(m)}"><i></i>${esc(m.name)}<b></b></span>`).join("")}</button>
      <table><thead><tr>${th(esc(t("cu.member")))}${st.map((g) => th(`<b class="cu-no">${g.k + 1}</b>${esc(L(g).title)}`)).join("")}${th(esc(t("cu.now")))}${th(esc(t("cu.last")))}</tr></thead>
      <tbody>${order().map((m) => `<tr data-m="${esc(m.id)}" style="${color(m)}"><th scope="row"><i></i>${esc(m.name)}</th>${st.map((g) => `<td class="cu-num" data-g="${esc(g.id)}" data-no="${g.k + 1}"></td>`).join("")}<td class="cu-now"></td><td class="cu-day"></td></tr>`).join("")}</tbody></table></section>
      <section><h2>${esc(t("cu.path"))}</h2>${st.map(group).join("")}</section>
      ${ways.length ? `<section class="cu-ways"><h2>${esc(t("cu.ways"))}</h2><p>${esc(t("cu.waysP"))}</p>${ways.map(group).join("")}</section>` : ""}
      ${topics.length ? `<section><h2>${esc(t("cu.topics"))}</h2>${topics.map(group).join("")}</section>` : ""}`;
    update();
  }

  /** Writes what has changed into the list as it stands: no line gets longer or shorter by it. */
  function update() {
    const put = (el, s) => { if (el && el.textContent !== s) el.textContent = s; };
    const today = (x) => !!rows()[x.id] && rows()[x.id][1] >= x.rev; // read, in the version of today
    const to = next(), path = count(all.items.filter((x) => x.path), has), left = path.of - path.n; // topics and papers are counted in their folds
    put($(".cu-left"), left ? t("cu.left", { n: left, t: minutes(path.left) }) : t("cu.done"));
    const go1 = $(".cu-go");
    go1.classList.toggle("off", !to); // the room stays
    if (to) { go1.href = itemHref(to.id); put(go1, t(trail.item || all.items.some((x) => has(x.id)) ? "cu.go" : "cu.start")); }
    put($(".cu-prog h2 small"), ticks.status() ? t("cu." + ticks.status()) : "");
    for (const m of team.members) {
      const tr = $(`tr[data-m="${CSS.escape(m.id)}"]`), at = nextOf(m.id), done = count(all.items.filter((x) => x.path), (id) => has(id, m.id));
      const last = Math.max(0, ...Object.entries(rows(m.id)).filter(([id]) => !id.startsWith("way-")).map(([, r]) => r[0]));
      put($(`.cu-lines [data-m="${CSS.escape(m.id)}"] b`), `${done.n} / ${done.of}`);
      for (const g of stages()) { const c = count(g.items, (id) => has(id, m.id)); put(tr.querySelector(`[data-g="${CSS.escape(g.id)}"]`), `${c.n} / ${c.of}`); }
      put(tr.querySelector(".cu-now"), at ? L(at).title : t("cu.done"));
      put(tr.querySelector(".cu-day"), last ? day(last, timeZone) : "–");
    }
    for (const d of $$(".cu-fold")) {
      const list = itemsOf(d.dataset.g), c = count(list, has), n = list.filter((x) => marks.has(x.id) && !today(x)).length;
      const head = d.querySelector("summary"), m = head.querySelector(".cu-mark");
      put(head.querySelector(".cu-n"), `${c.n} / ${c.of}`);
      put(head.querySelector(".cu-min"), c.left ? minutes(c.left) : "");
      if (m) { m.classList.toggle("off", !n); if (n) put(m, t("cu.newN", { n })); }
      d.classList.toggle("done", c.n === c.of);
    }
    for (const li of $$(".cu-row")) {
      const id = li.dataset.id, m = li.querySelector(".cu-mark");
      li.classList.toggle("at", !!to && to.id === id); // where the button leads
      li.querySelector(".cu-tick").setAttribute("aria-checked", String(has(id)));
      if (m) m.classList.toggle("off", today(item(id))); // hidden, not gone: the title keeps its lines
      for (const i of li.querySelectorAll("[data-m]")) i.classList.toggle("on", has(id, i.dataset.m));
    }
  }

  page.addEventListener("click", (e) => {
    const li = e.target.closest(".cu-row"), tick = e.target.closest(".cu-tick"), a = e.target.closest(".cu-main,.cu-go");
    const lines = e.target.closest(".cu-lines");
    if (lines) return lines.setAttribute("aria-expanded", String(whole = !whole));
    if (tick) { const x = item(li.dataset.id); return ticks.set(x.id, has(x.id) ? 0 : x.rev); }
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!a.target) e.preventDefault(); // an address elsewhere opens beside the site by itself
    const to = li ? item(li.dataset.id) : next();
    if (to) go(to.id);
  });
  page.addEventListener("toggle", (e) => {
    const d = e.target, id = d.dataset && d.dataset.g;
    if (!id) return;
    if (d.open) open.add(id); else open.delete(id);
    const box = d.open && id.endsWith(PAPERS) && d.querySelector(".cu-years");
    if (box && !box.firstChild) { box.innerHTML = years(groupOf(id)); update(); }
  }, true);

  /** group: the stage, topic or part of "How to read" that the address names: it is open and in sight. */
  function showList(group) {
    const stands = !page.hidden && $(".cu-top");
    seq++; // a text that is still on its way does not come any more
    text.hidden = true;
    page.hidden = false;
    adopt();
    if (!stands) {
      const s = stages().find((g) => count(g.items, has).n < g.items.length), x = trail.item && item(trail.item), g = x && !x.path && all.groups[x.group];
      if (s && s.id !== stage) { open.delete(stage); open.add(stage = s.id); } // the stage in hand is open, the one before it folds
      if (g) { open.add(g.of || g.id); open.add(g.id); } // the topic one comes from, and its papers
      if (group) open.add(group);
      marks = new Map(all.items.map((y) => [y.id, mark(y, rows()[y.id], seen, Date.now())]).filter(([, m]) => m)); // as they were, then the look counts
      draw();
      seen = look(all.items, seen, Date.now());
      try { localStorage.setItem("catchup_seen:" + mine, JSON.stringify(seen)); } catch (e) { /* for this visit only */ }
      dot();
      scrollTo(0, listY);
    }
    const d = group && $(`.cu-fold[data-g="${CSS.escape(group)}"]`);
    if (d) { d.open = true; d.scrollIntoView({ block: "start", behavior: "instant" }); }
    ticks.ask(BACK);
  }

  /* ---------- a text ---------- */
  const body = () => (shown && !shown.list ? text.querySelector(".cu-doc") : textAt(here));

  /** Shows a file. at: where to begin when the reader has no line in it yet: { part } or { sec }. */
  async function showText(path, part, at) {
    const key = here + " " + LANG, my = ++seq, was = !text.hidden && drawn;
    if (!page.hidden) { listY = scrollY; page.hidden = true; }
    text.hidden = false;
    if (was === key) return;
    // the other language opens at the line that is on the screen, everything else at the line it was left at
    const line = was && was.startsWith(here + " ") ? reading(body()) : trail.line;
    if (drawn === key) return goTo(body(), { ...at, place: line }); // it has been behind the list
    const empty = () => { text.innerHTML = `<a class="cu-up" href="#catchup">‹ ${esc(t("catchup"))}</a><div class="doc cu-doc" data-path="${esc(path || "")}"></div>`; drawn = ""; return text.querySelector(".cu-doc"); };
    // the text before stays until this one is here, half a second at most: then "Loading" stands in its place
    const said = lost === key && text.querySelector(".no-load"); // asked again: what it says stays until there is an answer
    const slow = said ? 0 : setTimeout(() => { if (my === seq) { empty().innerHTML = LOADING(); scrollTo(0, 0); } }, was ? 500 : 0);
    const d = path ? await readText(path, { lang: LANG, base, renderMd, repo, branch, part }) : null;
    clearTimeout(slow);
    if (my !== seq) return;
    const el = !d && said ? said.parentNode : empty();
    if (!d) { lost = key; return notLoaded(el, () => showText(path, part, at)); }
    lost = "";
    el.lang = d.ko ? "ko" : "en";
    el.append(d.body);
    own(el, path);
    drawn = key;
    goTo(el, { ...at, place: line });
  }
  /** Links of a text: to a heading of the same text, and to an item, which opens as a text and leaves the guide where it is. */
  function own(el, path) {
    for (const a of el.querySelectorAll('a[href^="#"]')) {
      const h = a.getAttribute("href"), to = parse(h), x = to && to.id && item(to.id), sec = parse(docHref(path, h)).sec;
      if (x && kind(x.to) === "text") a.setAttribute("href", docHref(x.to));
      else if (!to && [...el.querySelectorAll("[data-id]")].some((b) => b.dataset.id === sec)) a.setAttribute("href", docHref(path, h));
    }
  }

  // The reader's line is written down a moment after they stop scrolling, and once more before anything leads away.
  let calm = 0;
  function note() {
    clearTimeout(calm);
    calm = 0;
    const el = !settling() && trail && body();
    if (!el || !el.isConnected || !el.getClientRects().length) return;
    if (shown && drawn !== here + " " + LANG) return; // the text of this address is still on its way: this is no line in it
    const p = reading(el), head = headOf(el, p);
    trail.at(p, head);
    if (!trail.away && trail.open) ticks.move(trail.item, head);
  }
  addEventListener("scroll", () => { if (trail && body()) { clearTimeout(calm); calm = setTimeout(note, 200); } }, { passive: true });
  const leave = () => { if (calm) note(); };
  addEventListener("pagehide", leave, true);
  document.addEventListener("visibilitychange", leave, true);
  document.addEventListener("click", (e) => { // a link or a button: before the page is another one
    if (!trail || !e.target.closest) return;
    const a = e.target.closest('a[href^="#"]');
    if (!a && !e.target.closest(".cu-guide")) return;
    leave();
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const h = a.getAttribute("href"), to = parse(h);
    if (to && to.doc && body() && to.doc === body().dataset.path && to.sec) { e.preventDefault(); return goTo(body(), { sec: to.sec }, true); }
    if (to && (to.doc || to.k)) trail.forget(h);
  }, true);

  /* ---------- from place to place ---------- */
  /** Opens an item by hand or from the guide. from: the line to begin at; left out, an unread item opens where it was left. */
  function go(id, from) {
    const x = item(id), to = kind(x.to), same = trail.item === id;
    trail.go(id, from !== undefined ? from : same && !has(id) ? trail.place : null);
    ticks.move(id, trail.head);
    if (to === "out") { if (here !== "#catchup") visit("#catchup"); return guide.paint(); }
    visit(to === "place" ? x.to : itemHref(id), true);
  }
  /** Goes to an address, also to the one that is shown already (then at once, to the line). */
  function visit(href, again) {
    if (href !== here) { location.hash = href; return; }
    route(href);
    const el = again && body(), x = item(trail.item);
    if (el) goTo(el, { place: trail.line, part: x.part ? 0 : -1 });
  }

  /** The address has changed. → is it one of Catch up's? Then the tab of `host` is to be shown. */
  function route(hash) {
    here = hash;
    shown = parse(hash);
    if (!shown && !trail) return false;
    arrive(hash);
    return !!shown;
  }
  function arrive(hash) {
    if (shown && !all && !page.childElementCount) { page.hidden = false; page.innerHTML = LOADING(); }
    return load().then(() => {
      if (here !== hash) return;
      const at = trail.item && item(trail.item), x = shown && shown.id ? item(shown.id) : null;
      const g = shown && shown.id && !x && !shown.k && all.groups.find((y) => y.id === shown.id && !y.of);
      if (g) shown = { list: true, group: g.id };
      if (shown && shown.id && (!x || (shown.k && !(x.detail || [])[shown.k - 1]))) return location.replace("#catchup"); // an item that is gone
      if (x && !shown.k && kind(x.to) !== "text") return location.replace(kind(x.to) === "place" ? x.to : "#catchup");
      trail.route(hash, x && !shown.k ? x.id : !shown && at && isAt(at.to, hash) ? at.id : "");
      const deep = x && shown.k ? x.detail[shown.k - 1] : null;
      if (shown && shown.list) showList(shown.group);
      else if (deep) showText(deep.to, deep.part, { part: deep.part ? 0 : -1 });
      else if (x) showText(x.to, x.part, { part: x.part ? 0 : -1 });
      else if (shown) showText(shown.doc, null, { sec: shown.sec });
      else { seq++; drawn = ""; page.hidden = true; listY = 0; } // another tab: the next look at the list is a new one
      guide.paint();
    }).catch((e) => {
      console.warn("catchup", e);
      if (!shown || all) return;
      text.hidden = true;
      page.hidden = false;
      notLoaded(page, () => arrive(here));
    });
  }

  addEventListener("site:lang", () => {
    if (!all) return;
    if (shown && shown.list) draw(); else if (shown) route(here);
    guide.paint();
  });

  return {
    route,
    /** Once the member is known: the list and the progress, for the dot on the icon and a guide that was open. */
    start: () => load().then(() => { dot(); guide.paint(); }).catch(() => {}),
    /** Another page of the site has drawn the text at the address: to the reader's line in it. */
    drawn(el) { if (trail && trail.line && !trail.away) goTo(el, { place: trail.line }); },
    /** For the read marks of References ("reading" of createRefs): my ticks as they are here, { item: [ms, version] }, and a look at the
        server when they are older than ten minutes. The event "site:ticks" says that some have changed. */
    mine: () => (ticks ? rows() : {}),
    look: () => load().then(() => ticks.ask(6e5)).catch(() => {}),
  };
}
