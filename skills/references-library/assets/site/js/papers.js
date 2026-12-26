// References tab, "Papers" and "Surveys" (refs.js draws "Overview" and switches between the three).
// Papers: every paper of references/papers.csv, with its note (references/notes/<id>.md) when there is one, and every paper that has
// only a note. Topic, evidence and organisation come from references/notes.csv; the search also looks inside the notes. Surveys:
// references/surveys/<id>.md, a longer text over many papers, laid out like a report. build_refs.py writes the list into
// /data/refs.json and the texts into /data/notes.json, which only the search needs, and once more as a small file each
// (/data/notes/<id>.json, /data/surveys/<id>.json), which is all that opening one asks for.
// What one has read (skill catch-up) or opened here has a mark in the list, and filters of its own: "Recently opened" is kept in
// this browser, the newest 50.
// Korean: while the site is in Korean, a note or a survey with a Korean version (<name>.ko.md beside the English file)
// shows that, its line in the list included; one without it stays in English and says so. The Korean texts are files of
// their own, /data/refs-ko.json (the lines of the list) and /data/notes-ko.json (the texts), so a page in English never
// loads them. Both texts have the same headings (build_refs.py --check): the Korean ones get the ids of the English ones, and
// changing the language keeps the reader's place. An address may end in /en or /ko: this one text in that language,
// whatever the site's; comments use it to open the text they were made on (skill team-chat).
// Deep links: #refs/papers · #refs/papers/<note> · #refs/surveys · #refs/surveys/<survey>.
import { $, $$, esc, keepPairs } from "./refs-util.js";
import { getPref, setPref } from "./theme.js";
import { LANG } from "./i18n.js";
import { t, L } from "./refs-strings.js";
import { renderReport, fitWide, placeNow, goPlace, scrollToEl, textPlaces } from "./chapter.js";
import { getData, notLoaded, waiting, LOADING } from "./load.js";
import { copyLink } from "./link.js";

const enc = encodeURIComponent;
const LIST = "#refs/papers";
export const paperUrl = (id) => `${LIST}/${enc(id)}`;
export const surveyUrl = (id) => `#refs/surveys/${enc(id)}`;
/** The address on this site of a file under references/, or null: a note or a survey opens in the tab, and so does references/ itself. */
export function refsLink(path) {
  const m = /^references\/(notes|surveys)\/([^/]+?)(?:\.ko)?\.md$/.exec(path);
  if (m && !/^(readme|_.*)$/i.test(m[2])) return m[1] === "notes" ? paperUrl(m[2]) : surveyUrl(m[2]);
  return /^references(\/(README(\.ko)?\.md)?)?$/.test(path) ? "#refs" : /^references\/notes\/?$/.test(path) ? LIST : null;
}
const RECENT = "site_recent";
const TICK = `<svg viewBox="0 0 16 16"><path d="m3.6 8.4 2.9 2.9 5.9-6.4"/></svg>`;
const ext = `<span class="ext" aria-hidden="true">↗</span>`;

/** The papers opened last, the newest first, with this one: at most 50. */
export const newest = (list, id) => [id, ...list.filter((x) => x !== id)].slice(0, 50);

// ctx, from refs.js: team · refs() the list, load(name) another file of the data folder, once · dataUrl · bold(authors) the highlighted
// names · reading, place, base, mapUrl: see createRefs
export function createPapers(ctx) {
  const { team, refs, load, reading, dataUrl = "/data", base = "/repo/", mapUrl = "#map/graph" } = ctx;
  const bold = ctx.bold || esc, branch = team.branch || "main";
  let D = null, T = null; // the list; the texts by language, { en, ko }, once they are here
  let K = null; // what the list needs in Korean, null until it is asked for
  let only = ""; // "en" or "ko" when the address asks for one language
  const f = { topic: "", org: "", mine: "", q: "" };
  let drawn = ""; // the note on screen, "" for the list
  let drawnKo = false; // it is on screen in Korean
  let listY = 0; // where the list was left (kept while it is on screen)
  addEventListener("scroll", () => { if (!drawn && $("#pp-list") && $("#pp-list").offsetParent) listY = scrollY; }, { passive: true });
  let seq = 0;
  let unfit = null;

  const wantKo = () => (only || LANG) === "ko"; // the text on screen
  const inKo = (part, id) => !!K && (part === "notes" ? K.notes.includes(id) : id in K.surveys); // it has a Korean version
  /** The list, and what it needs in Korean; false: one of them didn't come. */
  async function ensure() {
    const ko = LANG === "ko" || only === "ko";
    [D, K] = await Promise.all([refs(), ko ? load("refs-ko") : K]);
    return !!D && (!ko || !!K);
  }
  /** The texts in the languages asked for, or null when they didn't come. */
  async function texts() {
    const lang = LANG, both = lang === "ko" || only === "ko";
    const [en, ko] = await Promise.all([load("notes"), both ? load("notes-ko") : null]);
    if (lang !== LANG) return texts(); // changed meanwhile
    if (!en || (both && !ko)) return null;
    const x = { en, ko: ko || { notes: {}, surveys: {} } };
    // the words the search looks in: in Korean the Korean note, then the English one
    if (!(T && T.lang === lang)) for (const p of D.papers) p.text = p.notes.flatMap((n) => [lang === "ko" ? x.ko.notes[n.id] : "", x.en.notes[n.id]]).filter(Boolean).join("\n").toLowerCase();
    T = { ...x, lang };
    return x;
  }
  const small = new Map(); // "<part>/<id>" → the text, as far as it was opened here
  /** One text in the languages on screen, as texts() gives all, or null when it didn't come. The big files help out when they are here, or when a small one isn't. */
  async function one(part, id) {
    const get = async (g) => {
      const key = `${part}${g}/${id}`, had = small.get(key) ?? (T && T[g ? "ko" : "en"][part][id]);
      if (had !== undefined && had !== null) return had;
      const d = await getData(`${dataUrl}/${part}${g}/${enc(id)}.json`, (x) => typeof x.md === "string");
      if (d) { small.set(key, d.md); return d.md; }
      const all = await load("notes" + g);
      return all ? all[part][id] || "" : null;
    };
    const [en, ko] = await Promise.all([get(""), wantKo() && inKo(part, id) ? get("-ko") : ""]);
    return en === null || ko === null ? null : { en: { [part]: { [id]: en } }, ko: { [part]: { [id]: ko } } };
  }

  /* ---------- what one has read, and what was opened here ---------- */
  const pid = (p) => (p.notes.length ? p.notes[0].id : p.doi || p.title);
  const recentOf = () => { try { const v = JSON.parse(getPref(RECENT)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  let recent = recentOf(), order = recent; // the newest first; order: as it was when the list was drawn, so "next" stays the next one
  function opened(p) {
    const id = pid(p);
    if (recent[0] === id) return;
    recent = newest(recentOf(), id);
    setPref(RECENT, JSON.stringify(recent));
  }
  let ticks = () => ({}), look = () => {}; // my ticks of "Catch up"; look: what they are on the server, asked for when this tab opens
  if (reading) Promise.resolve(reading).then((c) => { ticks = c.mine; look = c.look || look; if (D) { look(); marks(); } });
  const isRead = (p) => { const m = ticks(); return p.notes.some((n) => m["note-" + n.id] || (n.tick && m[n.tick])); };
  const mark = (p) => { const k = isRead(p) ? "isRead" : recent.includes(pid(p)) ? "isOpen" : ""; return k ? `<span class="pp-mk ${k}" role="img" aria-label="${esc(t(k === "isRead" ? "pp.isRead" : "pp.isOpen"))}" title="${esc(t(k === "isRead" ? "pp.isRead" : "pp.isOpen"))}">${k === "isRead" ? TICK : ""}</span>` : ""; };
  function marks() {
    if (!D || drawn || !$("#pp-list")) return;
    side();
    $("#pp-picks").innerHTML = picks();
    const by = new Map(D.papers.map((p) => [pid(p), p]));
    for (const li of $$("#pp-list [data-p]")) { const el = $(".yr", li), html = `${esc(by.get(li.dataset.p).year)}${mark(by.get(li.dataset.p))}`; if (el.innerHTML !== html) el.innerHTML = html; }
  }
  addEventListener("site:ticks", marks);

  // A text in the language asked for. The Korean headings get the ids of the English ones by position, so that a link to a
  // section leads there in both. num: with the section numbers of a report (surveys); a note has none.
  const heads = (md) => (md.replace(/```[\s\S]*?```/g, "").match(/^#{2,3}[ \t]+.+$/gm) || []).join("\n\n");
  const place = (path, hash) => refsLink(path) || (ctx.place ? ctx.place(path, hash) : null);
  async function draw(part, id, x, num) {
    const how = { repo: team.repo, branch, base, place }, dir = `references/${part}`;
    const en = x.en[part][id] || "", ko = wantKo() && x.ko[part][id];
    const { html, outline } = await renderReport({ md: ko || en, dir }, how);
    if (num && !ko) return { html, outline, ko: false };
    const doc = document.createElement("template");
    doc.innerHTML = html;
    if (!num && !/^#{2,3}[ \t]+[A-Za-z]?\d+\./m.test(en)) doc.content.querySelectorAll(".hn").forEach((n) => { n.nextSibling.data = n.nextSibling.data.trimStart(); n.remove(); });
    if (ko) {
      const ids = (await renderReport({ md: heads(en), dir }, how)).outline;
      doc.content.querySelectorAll("h2, h3").forEach((h, i) => { if (ids[i]) h.id = outline[i].id = ids[i].id; });
    }
    return { html: doc.innerHTML, outline, ko: !!ko };
  }
  const noKo = (part, id) => (LANG === "ko" && !inKo(part, id) ? `<p class="pp-noko">${esc(t("pp.noKo"))}</p>` : "");
  // what the comments need to know about the text (skill team-chat): each language has its own
  const chat = (page, ko, title) => `lang="${ko ? "ko" : "en"}" data-chat-page="${esc(page)}${ko ? "/ko" : ""}" data-chat-also="${esc(page)}${ko ? "" : "/ko"}" data-chat-title="${esc(title)}"`;

  const topicName = (x) => L(D.topics.find((y) => y.en === x) || x);
  const evidence = (x) => L(D.evidence[x] || x);
  const reads = { "full text": () => t("pp.r.full text"), part: () => t("pp.r.part"), abstract: () => t("pp.r.abstract") };
  const readTo = (x) => (reads[x] ? reads[x]() : x); // another word of words.json shows as it is written
  const github = (path) => (team.repo ? `<a href="https://github.com/${esc(team.repo)}/blob/${esc(branch)}/${path.split("/").map(enc).join("/")}" target="_blank" rel="noopener">GitHub${ext}</a>` : "");
  const authors = (a, all) => { const list = a.split(/,\s*/); return bold(all || list.length <= 3 ? a : `${list.slice(0, 2).join(", ")} et al.`); };

  /* ---------- the list ---------- */
  const lineOf = (p) => (LANG === "ko" && K && K.papers[p.doi.toLowerCase() || p.title]) || p.line;
  const words = () => f.q.toLowerCase().split(/\s+/).filter(Boolean);
  // 2: every word is in the line you see · 1: some are only in the note · 0: no
  function match(p, ws) {
    if (!ws.length) return 2;
    if (!p.head) p.head = [p.title, p.authors, p.venue, p.year, p.doi, p.line, lineOf(p), p.read_by, ...p.topic, ...p.topic.map(topicName), ...p.org].join(" ").toLowerCase();
    if (ws.every((w) => p.head.includes(w))) return 2;
    return p.text && ws.every((w) => p.head.includes(w) || p.text.includes(w)) ? 1 : 0;
  }
  const KEYS = ["topic", "org", "mine"];
  const has = (p, k, v) => !v || (v === "recent" ? order.includes(pid(p)) : v === "read" ? isRead(p) : p[k].includes(v));
  const passes = (p, but) => KEYS.every((k) => k === but || has(p, k, f[k]));
  function found() {
    const ws = words();
    const rows = D.papers.filter((p) => passes(p)).map((p) => [match(p, ws), p]).filter((x) => x[0]);
    if (f.mine === "recent") rows.sort((a, b) => order.indexOf(pid(a[1])) - order.indexOf(pid(b[1])));
    return ws.length ? rows.sort((a, b) => b[0] - a[0]).map((x) => x[1]) : rows.map((x) => x[1]); // stable: newest first inside each
  }
  // the words around the first hit inside a note, for a row whose own line does not show it
  function around(p, ws) {
    if (!T || match(p, ws) !== 1) return "";
    const w = ws.find((x) => !p.head.includes(x));
    const text = p.notes.flatMap((n) => [LANG === "ko" ? T.ko.notes[n.id] : "", T.en.notes[n.id]]).filter(Boolean).join(" ").replace(/\]\([^)]*\)/g, "").replace(/[#*|`$[\]]+/g, " ").replace(/\s+/g, " ");
    const at = text.toLowerCase().indexOf(w);
    if (at < 0) return "";
    const a = Math.max(0, at - 60);
    return `<p class="pp-hit">${a ? "…" : ""}${esc(text.slice(a, at))}<b>${esc(text.slice(at, at + w.length))}</b>${esc(text.slice(at + w.length, at + 100))}…</p>`;
  }

  function row(p, ws) {
    const n = p.notes[0];
    const open = n ? `href="${paperUrl(n.id)}"` : p.url ? `href="${esc(p.url)}" target="_blank" rel="noopener"` : "";
    const facts = [authors(p.authors), esc(p.venue), ...p.org.map(esc), n && n.evidence ? esc(evidence(n.evidence)) : "", n && n.read && n.read !== "full text" ? esc(readTo(n.read)) : "", p.read_by ? esc(t("refs.readBy", { n: p.read_by })) : ""];
    return `<li class="pp-row" data-p="${esc(pid(p))}"><span class="yr">${esc(p.year)}${mark(p)}</span><div><a class="ti" ${open}>${esc(p.title)}${n ? "" : ext}</a>
      ${lineOf(p) ? `<p>${esc(lineOf(p))}</p>` : ""}${around(p, ws)}<div class="ve">${facts.filter(Boolean).map((x) => `<span>${x}</span>`).join("")}</div></div></li>`;
  }

  const count = (k, v) => { const ws = words(); return D.papers.filter((p) => passes(p, k) && has(p, k, v) && match(p, ws)).length; };
  const options = (k) => (k === "mine" ? ["recent", "read"] : (k === "topic" ? D.topics.map((x) => x.en) : D.orgs).filter((v) => D.papers.some((p) => p[k].includes(v))));
  const shown = () => ["mine", "topic", "org"].filter((k) => options(k).length); // a project without notes.csv has no organisations
  const nameOf = (k) => (k === "topic" ? t("pp.topic") : k === "org" ? t("pp.org") : t("pp.mine"));
  const label = (k, v) => (!v ? t("pp.all") : k === "topic" ? topicName(v) : v === "recent" ? t("pp.m.recent") : v === "read" ? t("pp.m.read") : v);

  function side() {
    const part = (k) => `<b>${esc(nameOf(k))}</b>${["", ...options(k)].map((v) => { const n = count(k, v); return `<button type="button" data-k="${k}" data-v="${esc(v)}" aria-pressed="${f[k] === v}"${n ? "" : " disabled"}><span>${esc(label(k, v))}</span><small>${n}</small></button>`; }).join("")}`;
    $("#pp-side").innerHTML = shown().map(part).join("");
    $("#pp-side").setAttribute("aria-label", t("pp.filter"));
  }
  const pick = (k) => `<label class="pp-pick${f[k] ? " on" : ""}"><span>${esc(nameOf(k))}</span><b>${esc(f[k] ? label(k, f[k]) : nameOf(k))}</b><select data-k="${k}">${["", ...options(k)].map((v) => `<option value="${esc(v)}"${f[k] === v ? " selected" : ""}>${esc(label(k, v))} (${count(k, v)})</option>`).join("")}</select></label>`;
  const picks = () => KEYS.filter((k) => shown().includes(k)).map(pick).join("");

  function list() {
    const rows = found(), ws = words();
    $("#pp-n").textContent = t("refs.count", { n: rows.length, t: D.papers.length });
    $("#pp-picks").innerHTML = picks();
    $("#pp-list").innerHTML = rows.length ? rows.map((p) => row(p, ws)).join("") : `<li class="none">${esc(t("refs.none"))}</li>`;
    if (!rows.length && lost) notLoaded($("#pp-list .none"), searchTexts); // it may be inside a note
    keepPairs($("#pp-list"));
  }
  function drawList() {
    $("#pp-body").innerHTML = `<div class="pp-tools"><input type="search" id="pp-q" placeholder="${esc(t("pp.search"))}" aria-label="${esc(t("pp.search"))}" value="${esc(f.q)}" autocomplete="off" spellcheck="false">
      <div class="pp-picks" id="pp-picks"></div><span class="paper-count" id="pp-n" aria-live="polite"></span></div><ol class="pp-list" id="pp-list"></ol>`;
    list();
  }
  function set(k, v) {
    f[k] = v;
    order = recent;
    side();
    if (drawn) { listY = 0; if (location.hash !== LIST) location.hash = LIST; else showPapers(); return; }
    list();
    const top = $("#pp-body").getBoundingClientRect().top + scrollY - barBottom() - 16;
    if (scrollY > top) scrollTo(0, top);
  }
  const barBottom = () => { const s = $("#pane-refs .stick"); return s ? s.getBoundingClientRect().height + ($(".bar") ? $(".bar").getBoundingClientRect().height : 0) : 0; };

  /* ---------- one note ---------- */
  // the reading line: changing the language keeps what is there (text-place.js placeNow)
  const line = () => { const top = barBottom(); return top + (innerHeight - top) / 4; };
  // a note opened again starts where it was left, the first time at its top (text-place.js)
  const start = textPlaces({ text: () => $("#pp-body .th-doc"), key: () => (drawn && drawn !== "-" ? "note/" + drawn : ""), line });
  async function drawNote(id, stay) {
    const my = ++seq, lang = LANG, body = $("#pp-body");
    const p = D.papers.find((x) => x.notes.some((n) => n.id === id)), n = p.notes.find((y) => y.id === id), ko = wantKo() && inKo("notes", id);
    const path = `references/notes/${id}${ko ? ".ko" : ""}.md`;
    const rows = found(), i = rows.indexOf(p);
    const near = (q, cls, k) => { while (q && !q.notes.length) q = rows[rows.indexOf(q) + (cls === "prev" ? -1 : 1)]; return q ? `<a class="${cls}" href="${paperUrl(q.notes[0].id)}"><small>${esc(k)}</small><span>${esc(q.title)}</span></a>` : ""; };
    const prev = i < 0 ? "" : near(rows[i - 1], "prev", t("pp.prev")), next = i < 0 ? "" : near(rows[i + 1], "next", t("pp.next"));
    // the organisation leads to its survey, when there is one
    const org = (c) => { const d = D.surveys.find((y) => y.org === c); return d ? `<a href="${surveyUrl(d.id)}">${esc(c)}</a>` : `<span>${esc(c)}</span>`; };
    // several notes on one paper: the last words of the file name tell them apart
    const word = (y) => y.id.split("-").slice(2).join(" ") || y.id;
    const more = p.notes.length > 1 ? `<p class="pp-more"><span>${esc(t("pp.notes"))}</span>${p.notes.map((y) => (y.id === id ? `<b>${esc(word(y))}</b>` : `<a href="${paperUrl(y.id)}">${esc(word(y))}</a>`)).join("")}</p>` : "";
    const head = `<a class="pp-back" href="${LIST}"><span aria-hidden="true">‹</span> ${esc(t("pp.back"))}</a>
      <header class="pp-head"><h1 class="page-h">${esc(p.title)}</h1><p class="pp-by">${authors(p.authors, true)}<br>${[p.venue, p.year].filter(Boolean).map(esc).join(" · ")}</p>
        <p class="pp-meta">${p.org.map(org).join("")}${p.topic.map((y) => `<span>${esc(topicName(y))}</span>`).join("")}${n.evidence ? `<span>${esc(evidence(n.evidence))}</span>` : ""}${n.read ? `<span>${esc(readTo(n.read))}</span>` : ""}</p>
        <p class="pp-meta">${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(t("pp.paper"))}${ext}</a>` : ""}${github(path)}${n.map ? `<a href="${mapUrl}/${enc(id)}">${esc(t("pp.map"))}</a>` : ""}${copyLink("/" + paperUrl(id))}</p>${more}${noKo("notes", id)}</header>
      <div class="pp-text">${LOADING()}</div>`;
    opened(p);
    // the title answers the press at once; the text takes its place when it is here
    if (!stay) { body.innerHTML = head; if (body.offsetParent) scrollTo(0, 0); }
    const fill = async () => {
      const x = await one("notes", id);
      if (my !== seq) return;
      if (!x) {
        if (stay) body.innerHTML = head;
        stay = false;
        drawn = "-";
        notLoaded($(".pp-text", body), () => (lang === LANG ? fill() : showPapers(id, only, true)));
        return;
      }
      const { html } = await draw("notes", id, x);
      if (my !== seq) return;
      const at = stay ? placeNow($(".th-doc", body), line()) : null;
      if (stay) body.innerHTML = head;
      $(".pp-text", body).outerHTML = `<div class="doc th-doc" ${chat("note/" + id, ko, p.title)}>${html}</div>
      ${prev || next ? `<nav class="th-pn" aria-label="${esc(t("pp.pn"))}">${prev}${next}</nav>` : ""}`;
      if (unfit) unfit();
      unfit = fitWide($(".th-doc", body));
      drawn = id;
      drawnKo = ko;
      if (at) goPlace($(".th-doc", body), at, line); else if (!stay) start("note/" + id);
    };
    await fill();
  }

  let want = ""; // the note asked for last, "" for the list
  /** The list didn't come: the next opening asks again. */
  function gone() { drawn = "-"; notLoaded($("#pp-body"), () => showPapers(want, only, true)); }

  // here: this part of the tab was the last one open, so the same text is still where it was left (the site's places.js)
  async function showPapers(id, lang, here) {
    only = lang === "en" || lang === "ko" ? lang : "";
    want = id || "";
    waiting($("#pp-body"));
    if (!(await ensure())) { gone(); return; }
    look();
    const known = id && D.papers.some((x) => x.notes.some((n) => n.id === id));
    if (known) {
      if (drawn === id && drawnKo === (wantKo() && inKo("notes", id))) { if (!here || scrollY < 1) start("note/" + id); return; }
      drawn = id;
      side();
      await drawNote(id);
      return;
    }
    const back = !!drawn;
    seq++;
    if (back || !$("#pp-list")) { drawn = ""; order = recent; side(); drawList(); }
    if (lost && f.q.trim()) searchTexts();
    if ($("#pp-list").offsetParent) scrollTo(0, listY);
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("#pp-side [data-k]");
    if (b) return set(b.dataset.k, b.dataset.v);
    const c = e.target.closest("[data-papers-of]"); // "Papers: 3" in a survey: the list with that one filter
    if (c) { f.topic = f.org = f.mine = f.q = ""; f[c.dataset.papersBy] = c.dataset.papersOf; drawn = drawn || "-"; listY = 0; }
    const out = e.target.closest("#pp-list .ti[target]"); // a paper without a note: its own page is what was opened
    if (out) { const id = out.closest("[data-p]").dataset.p; opened(D.papers.find((p) => pid(p) === id)); marks(); }
  });
  document.addEventListener("change", (e) => {
    const s = e.target.closest("#pp-picks select");
    if (s) set(s.dataset.k, s.value);
  });
  document.addEventListener("input", (e) => {
    if (e.target.id !== "pp-q") return;
    f.q = e.target.value;
    side();
    list();
    if (f.q.trim() && !T && !lost) searchTexts();
  });
  let lost = false; // the texts to search in didn't come: the button asks again, not every letter
  const searchTexts = () => texts().then((x) => { lost = !x; if (!drawn) { side(); list(); } });

  /* ---------- surveys ---------- */
  let sv = "", svDrawn = "", svUnfit = null, svSeq = 0;
  const svStart = textPlaces({ text: () => $("#sv-body .th-doc"), key: () => (svDrawn ? "survey/" + sv : ""), line });
  const svTitle = (c, ko = LANG === "ko") => (ko && K && K.surveys[c.id]) || c.title;
  async function showSurvey(id, lang, stay, here) {
    only = lang === "en" || lang === "ko" ? lang : "";
    const none = () => { svDrawn = ""; $("#sv-toc").innerHTML = ""; notLoaded($("#sv-body"), () => showSurvey(id, only, false, here)); };
    waiting($("#sv-body"));
    if (!(await ensure())) return none();
    const all = D.surveys;
    if (id && all.some((x) => x.id === id)) sv = id;
    const c = all.find((x) => x.id === sv) || all[0];
    if (!c) return;
    const key = `${c.id}/${wantKo() && inKo("surveys", c.id) ? "ko" : "en"}`;
    if (svDrawn === key) { if (!here || scrollY < 1) svStart("survey/" + c.id); return; }
    sv = c.id;
    const my = ++svSeq;
    const x = await one("surveys", c.id);
    if (!x) { if (my === svSeq) none(); return; }
    const { html, outline, ko } = await draw("surveys", c.id, x, true);
    if (my !== svSeq) return;
    const at = stay ? placeNow($("#sv-body .th-doc"), line()) : null, title = svTitle(c, ko);
    const by = c.org ? "org" : "topic", n = D.papers.filter((p) => c[by] && p[by].includes(c[by])).length;
    const toc = `<b>${esc(t("refs.surveys"))}</b><div class="pp-surveys">${all.map((y) => `<a href="${surveyUrl(y.id)}"${y === c ? ' class="on" aria-current="page"' : ""}><span>${esc(svTitle(y))}</span></a>`).join("")}</div>
      <b>${esc(t("refs.toc"))}</b>${outline.filter((h) => h.level === 2).map((h) => `<a href="#${esc(h.id)}" data-sec>${h.num ? `<span class="n">${esc(h.num)}</span>` : ""}<span>${h.html}</span></a>`).join("")}`;
    $("#sv-toc").innerHTML = toc;
    $("#sv-toc").setAttribute("aria-label", t("refs.toc"));
    $("#sv-body").innerHTML = `<details class="th-mtoc"><summary>${esc(title)}</summary>${toc}</details>
      <header class="pp-head"><h1 class="page-h">${esc(title)}</h1>
        <p class="pp-meta">${n ? `<a href="${LIST}" data-papers-by="${by}" data-papers-of="${esc(c[by])}">${esc(t("pp.of", { n }))}</a>` : ""}${github(`references/surveys/${c.id}${ko ? ".ko" : ""}.md`)}${copyLink("/" + surveyUrl(c.id))}</p>${noKo("surveys", c.id)}</header>
      <div class="doc th-doc" ${chat("survey/" + c.id, ko, title)}>${html}</div>`;
    if (svUnfit) svUnfit();
    svUnfit = fitWide($("#sv-body .th-doc"));
    svDrawn = key;
    if (at) goPlace($("#sv-body .th-doc"), at, line);
    else if (!stay) svStart("survey/" + c.id);
  }
  // links inside the text (its sections and equations) scroll there and leave the tab's address alone
  $("#pane-refs").addEventListener("click", (e) => {
    const a = e.target.closest('#rf-papers a[href^="#"], #rf-surveys a[href^="#"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const fold = a.closest("details.th-mtoc");
    if (fold) fold.open = false;
    const id = decodeURIComponent(a.getAttribute("href").slice(1));
    const text = $(a.closest("#rf-surveys") ? "#sv-body .th-doc" : "#pp-body .th-doc");
    const el = id && text ? text.querySelector(`[id="${CSS.escape(id)}"]`) : null; // no such id: an address of the site
    if (!el) return;
    e.preventDefault();
    scrollToEl(el);
  });

  window.addEventListener("site:lang", async () => {
    if (!D) return;
    if (only) { only = ""; if (/^#refs\//.test(location.hash)) history.replaceState(history.state, "", location.hash.replace(/\/(en|ko)$/, "")); }
    const here = await ensure();
    T = null;
    if (!here) { // the Korean list didn't come: what was drawn says so
      if ($("#pp-body").childElementCount) gone();
      if (svDrawn) showSurvey();
      return;
    }
    for (const p of D.papers) p.head = p.text = ""; // the names of the topics and the lines changed
    if ($("#pp-body").childElementCount && drawn !== "-") {
      if (drawn) { side(); drawNote(drawn, true); } else {
        // the lines are longer or shorter now: the paper at the top of the window stays where it is
        const y = (el) => el.getBoundingClientRect().top, bar = barBottom(), on = $("#pp-list").offsetParent && scrollY > 80 ? $$("#pp-list [data-p]").find((li) => y(li) >= bar) : null, was = on && [on.dataset.p, y(on)];
        const typing = document.activeElement && document.activeElement.id === "pp-q";
        side();
        drawList();
        const now = was && $(`#pp-list [data-p="${CSS.escape(was[0])}"]`), put = () => { if (now.isConnected) scrollBy({ top: y(now) - was[1], behavior: "instant" }); };
        if (now) { put(); requestAnimationFrame(() => requestAnimationFrame(put)); } // rows far away get their real height only when they are near
        if (typing) $("#pp-q").focus({ preventScroll: true });
        if (f.q.trim()) searchTexts();
      }
    }
    if (svDrawn) { svDrawn = ""; showSurvey("", "", true); }
  });
  return { showPapers, showSurvey };
}
