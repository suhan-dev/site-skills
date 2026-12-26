// Theory tab: sub-tabs from theory/sections.json, each with chapters from theory/<section>/<label>-slug.md (h1-….md).
// The list is /data/theory.json, written by build_theory.py; each text is a file of its own, /data/theory/<section>/<chapter>.json,
// asked for when the chapter is opened. The chapter text is Markdown with KaTeX, numbered by chapter.js (sections, equations, figures). Each chapter also opens alone in the reader (reader.html).
// Deep links: #theory · #theory/<section> · #theory/<section>/<chapter>, e.g. #theory/heat/h1-heat-flow-in-a-rod.
// The page provides #pane-theory holding #th-tabs, #th-layout > (#th-toc, #th-body), and a sticky header .bar.
// "Open in reader" opens the reader at the section on screen; scrolled back to the top, at the place where reading
// stopped (kept per chapter while reading here, chapter.js keepPlace). On wide screens it opens in a new tab and the link
// also stays beside the text, under the chapter list; on phones and in the Home Screen app it opens in the same window
// (the reader's back link returns here).
// The words follow the header's EN | KO button in place (theory-strings.js word()): nothing is drawn again, nothing moves.
// Korean text: a chapter with a .ko.md shows its translated sections in Korean and the others in English, under the same anchors,
// and names the Korean ones under its title. Their titles and texts are files of their own (/data/theory-ko.json, /data/theory-ko/),
// which a page in English never loads; then the chapter is drawn again, at the same passage (text-place.js). /ko or /en at the end of an address asks for
// this one chapter in that language, whatever the site's (links of comments).
import { LANG } from "./i18n.js";
import { t, word } from "./theory-strings.js";
import { renderChapter, readerUrl, labelOf, fitWide, sectionAt, keepPlace, placeNow, goPlace, scrollToEl } from "./chapter.js";
import { fileOf, textsOf, meanwhile, notLoaded, waiting } from "./load.js";
import { copyLink } from "./link.js";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const aria = (k) => `data-i18n-aria="${k}" aria-label="${esc(t(k))}"`;

// a sideways strip (the sub-tabs on phones): bring the selected item into view, and mark "at-end" when scrolled to the
// end, so the CSS stops fading the right edge
function sideStrip(el, sel) {
  if (!el) return;
  if (sel) {
    const a = sel.getBoundingClientRect(), b = el.getBoundingClientRect();
    if (a.right > b.right || a.left < b.left) el.scrollLeft += a.left - b.left - 16;
  }
  const upd = () => el.classList.toggle("at-end", el.scrollLeft + el.clientWidth >= el.scrollWidth - 2);
  if (!el.dataset.strip) {
    el.dataset.strip = "1";
    el.addEventListener("scroll", upd, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(upd).observe(el);
  }
  upd();
}

const link = (...ids) => "#" + ["theory", ...ids].map(encodeURIComponent).join("/");

// place(path): the address on this site of a file that is not a chapter (a report, a paper note), or null: then it opens on GitHub
export function createTheory({ place } = {}) {
  let data = null;
  let ko = null; // chapters with Korean sections by "section/chapter", null until they are asked for
  let only = ""; // "en" or "ko" when the address asks for one language
  let sec = null; // id of the sub-tab on screen
  const chap = {}; // last chapter shown in each sub-tab
  let drawn = ""; // what is on screen now ("section/chapter"), to skip needless redraws
  let drawnKo = false; // it is on screen with its Korean sections
  let seq = 0;
  let unfit = null; // stops fitWide for the chapter drawn before

  const file = fileOf("/data/theory.json", (d) => Array.isArray(d.sections)), fileKo = fileOf("/data/theory-ko.json");
  const texts = textsOf("theory"), textsKo = textsOf("theory-ko");
  const anyKo = () => data.sections.some((s) => s.chapters.some((c) => c.ko)); // no Korean text at all: never asked for
  /** The list, and in Korean the Korean titles; false: one of the two did not come. */
  async function ensure() {
    data = await file();
    if (data && (LANG === "ko" || only === "ko") && anyKo()) ko = await fileKo(); else ko = ko || {};
    return !!data && !!ko;
  }
  function gone(...at) {
    drawn = "";
    $("#th-toc").innerHTML = "";
    $("#th-layout").classList.remove("empty");
    notLoaded($("#th-body"), () => show(at[0], at[1], only));
  }
  const inKo = (s, c, lang) => (lang === "ko" && ko && ko[`${s.id}/${c.id}`]) || null;
  const titleOf = (s, c, lang = LANG) => (inKo(s, c, lang) || {}).title || c.title;

  function chapterList(s, cur) {
    return s.chapters.map((c) => `<a href="${link(s.id, c.id)}"${c.id === cur.id ? ' class="on" aria-current="page"' : ""}><span class="n">${esc(labelOf(c))}</span><span>${esc(titleOf(s, c))}</span></a>`).join("");
  }

  // the one word with a number in it: i18n.js cannot fill it in by itself
  const number = () => { const el = $("#th-no"); if (el) el.textContent = t("th.no", { n: el.dataset.n }); };

  async function render(force, stay) {
    const S = data.sections;
    const s = S.find((x) => x.id === sec) || S[0];
    const c = s && (s.chapters.find((x) => x.id === chap[s.id]) || s.chapters[0]);
    const key = `${s ? s.id : ""}/${c ? c.id : ""}`;
    const lang = only || LANG, k = c && inKo(s, c, lang);
    if (!force && key === drawn && !!k === drawnKo) return false;
    const my = ++seq;
    if (s) { sec = s.id; if (c) chap[s.id] = c.id; }

    const tabs = S.length ? `<nav class="th-tabs" role="tablist" ${aria("tab.theory")}>${S.map((x) =>
      `<a role="tab" href="${link(x.id)}" aria-selected="${x === s}"${x.short ? ` title="${esc(x.title)}"><span class="th-full">${esc(x.title)}</span><span class="th-short">${esc(x.short)}</span>` : `>${esc(x.title)}`}</a>`).join("")}</nav>` : "";
    let toc = "", body;
    if (!c) body = `<p class="th-empty">${word("th.empty")}</p>`;
    else {
      const i = s.chapters.indexOf(c);
      const prev = s.chapters[i - 1], next = s.chapters[i + 1];
      const pn = (x, cls, k) => (x ? `<a class="${cls}" href="${link(s.id, x.id)}"><small>${word(k)}</small><span>${esc(labelOf(x))} · ${esc(titleOf(s, x))}</span></a>` : "");
      const [en, koMd] = await meanwhile($("#th-body"), Promise.all([texts(key), k ? textsKo(key) : ""])); // in Korean both: the anchors are those of the English headings
      if (my !== seq) return false; // a newer render started while this one waited
      if (en === null || koMd === null) { gone(s.id, c.id); return false; }
      const { html: md, outline } = await renderChapter(data, s, { ...c, md: en }, { mode: "tab", ko: k && { ...k, md: koMd }, place });
      if (my !== seq) return false;
      const title = titleOf(s, c, lang), page = `theory/${esc(s.id)}/${esc(c.id)}`;
      const some = k && k.ko.length <= outline.length ? k.list : []; // the whole chapter in Korean needs no list
      toc = `<b>${word("th.chapters")}</b>${chapterList(s, c)}<a class="th-open th-open-side" href="${readerUrl(s.id, c.id)}" target="_blank" rel="noopener">${word("th.reader")}<span class="ext" aria-hidden="true">↗</span></a>`;
      body = `<details class="th-mtoc"><summary>${word("th.chapters")}</summary>${chapterList(s, c)}</details>
        <header><p class="eyebrow">${esc(s.title)} · <span id="th-no" data-n="${esc(labelOf(c))}"></span></p>
          <div class="th-title"><h1 class="page-h">${esc(title)}</h1><p class="th-acts">${copyLink("/" + link(s.id, c.id))}<a class="th-open" href="${readerUrl(s.id, c.id)}" target="_blank" rel="noopener">${word("th.reader")}<span class="ext" aria-hidden="true">↗</span></a></p></div>
          ${some.length ? `<p class="th-ko"><span>${word("th.ko")}</span>${some.map(([no, n]) => `<a href="#${esc(outline[n - 1].id)}">${esc(no)}</a>`).join("")}</p>` : ""}</header>
        <div class="doc th-doc" data-chat-page="${page}" data-chat-also="${page}/ko"${k ? " data-chat-mixed" : ""} data-chat-title="${esc(`${labelOf(c)} ${title}`)}">${md}</div>
        ${prev || next ? `<nav class="th-pn" ${aria("th.pn")}>${pn(prev, "prev", "th.prev")}${pn(next, "next", "th.next")}</nav>` : ""}`;
    }
    const at = stay ? placeNow($("#th-body .th-doc"), line()) : null;
    $("#th-tabs").innerHTML = tabs;
    sideStrip($("#th-tabs .th-tabs"), $("#th-tabs [aria-selected=true]"));
    $("#th-layout").classList.toggle("empty", !c);
    $("#th-toc").innerHTML = toc;
    $("#th-toc").dataset.i18nAria = "th.chapters";
    $("#th-toc").setAttribute("aria-label", t("th.chapters"));
    $("#th-body").innerHTML = body;
    number();
    if (unfit) unfit();
    const text = $("#th-body .th-doc");
    unfit = text ? fitWide(text) : null;
    if (at && text) goPlace(text, at, line);
    drawn = key;
    drawnKo = !!k;
    return true;
  }

  // section and chapter come from the address (#theory/<section>/<chapter>, with /ko or /en after it); missing parts keep the last choice
  async function show(sectionId, chapterId, lang) {
    only = lang === "en" || lang === "ko" ? lang : "";
    waiting($("#th-body"));
    if (sectionId && chapterId) texts(`${sectionId}/${chapterId}`); // the text together with the list: the address names it already
    if (!(await ensure())) { gone(sectionId, chapterId); return; }
    const before = drawn;
    if (sectionId && data.sections.some((x) => x.id === sectionId)) sec = sectionId;
    if (chapterId && sec) chap[sec] = chapterId;
    // a new chapter starts at the top of the page
    if ((await render()) && before) window.scrollTo(0, 0);
  }

  // links inside a chapter (#eq-B3.4, #fig-B3.1, #section-id) scroll there instead of changing the tab address
  $("#th-body").addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    let id = a.getAttribute("href").slice(1);
    try { id = decodeURIComponent(id); } catch (err) { /* keep as is */ }
    const el = id && !/^theory(\/|$)/.test(id) ? $("#th-body").querySelector(`[id="${CSS.escape(id)}"]`) : null;
    if (!el) return;
    e.preventDefault();
    scrollToEl(el);
    el.classList.remove("hit");
    void el.offsetWidth; // restart the highlight
    el.classList.add("hit");
  });

  // "Open in reader": point it at the section being read just before it is followed (click, middle click, long press)
  const SAME = matchMedia("(max-width:760px), (display-mode: standalone)");
  // the reading line: a quarter of the way down the part of the window under the site header
  const line = () => { const bar = document.querySelector(".bar"); const top = bar ? bar.getBoundingClientRect().bottom : 0; return top + (innerHeight - top) / 4; };
  const aim = (e) => {
    const a = e.target.closest && e.target.closest(".th-open");
    if (!a) return;
    const text = $("#th-body .th-doc");
    const at = text ? sectionAt(text, line()) : null;
    const [sid, cid] = drawn.split("/");
    a.href = readerUrl(sid, cid, (only && only !== LANG ? "?lang=" + only : "") + (at && at.id ? "#" + encodeURIComponent(at.id) : ""));
    if (SAME.matches || navigator.standalone === true) { a.removeAttribute("target"); a.removeAttribute("rel"); }
    else { a.target = "_blank"; a.rel = "noopener"; }
  };
  for (const ev of ["pointerdown", "click", "auxclick", "contextmenu", "focusin"]) $("#pane-theory").addEventListener(ev, aim, true);

  // keep the place while reading here (a moment after scrolling stops); the top of the chapter is not kept, so scrolling
  // back up to "Open in reader" still opens the reader where reading stopped
  let tm = 0;
  addEventListener("scroll", () => {
    clearTimeout(tm);
    tm = setTimeout(() => {
      const text = $("#th-body .th-doc");
      if (!text || !text.offsetParent || !drawn) return;
      const at = sectionAt(text, line());
      if (at) keepPlace(drawn, at, line());
    }, 700);
  }, { passive: true });

  window.addEventListener("site:lang", async () => {
    number(); // the words change in place; a text with a Korean version is drawn again, at the same passage
    if (!drawn || !data || !(anyKo() || only)) return;
    if (only) { only = ""; if (/^#theory\//.test(location.hash)) history.replaceState(history.state, "", link(...drawn.split("/"))); }
    if (await ensure()) render(true, true); else gone(...drawn.split("/"));
  });
  return { show, ensure };
}
