// Reports tab: the team's reports, one folder each: report/YYYY-MM-DD_<topic>/report.md, or report/final/report.md.
// The list is /data/reports.json, written by build_reports.py (the texts to begin with first, then the final report, then the newest);
// each text is a file of its own, /data/reports/<id>.json, asked for when the report is opened.
// The text is Markdown with KaTeX, numbered by renderReport() of the lecture-notes reader (1, 1.1, equation (1), Figure 1). A source
// by its number, "[3]", leads to number 3 of the report's References, and an arrow there leads back to the sentence.
// Korean: while the site is in Korean, a report with a report.ko.md shows that, its title in the list included; one without it stays
// in English and says so. Its titles and texts are files of their own (/data/reports-ko.json, /data/reports-ko/<id>.json), so a page
// in English never loads them.
// Both texts have the same headings (build_reports.py --check), so a change of the language keeps the reader's place. An address may
// end in /en or /ko (#reports/<id>/ko): this one report in that language, whatever the site's; links of comments use it.
// Deep links: #reports · #reports/<id>, the id being the folder name (#reports/2026-03-09_cooling-rod) · #reports/runs…, see runs.
// The page provides #pane-reports with #rp-layout > (#rp-toc, #rp-body) and a sticky header .bar; the layout is the Theory tab's
// (theory.css). reports.css adds the line under the title and the print styles.
import { t, LANG, day, state } from "./report-strings.js";
import { renderReport, fitWide, placeNow, goPlace, scrollToEl, textPlaces } from "./chapter.js";
import { fileOf, textsOf, meanwhile, notLoaded, waiting } from "./load.js";
import { copyLink } from "./link.js";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const reportUrl = (id) => "#reports/" + encodeURIComponent(id);

/** place(path, hash): the address on this site of a repository file that is not a report (a chapter, a paper note), or null: then the
 *  link opens on GitHub. more(report): further links for the line under a title, [{ href, text }] (its item in Catch up, its point in
 *  the graph). runs: a second page of the tab at #reports/runs, { show(rest), hide(), ready() } (ready: is there anything to show). */
export function createReports({ place = () => null, more = () => [], runs = null } = {}) {
  let data = null;
  let ko = null; // Korean titles by report id, null until they are asked for
  let only = ""; // "en" or "ko" when the address asks for one language
  let cur = null; // id of the report on screen
  let drawn = "";
  let page = ""; // "runs/…" while the second page of the tab is open
  let seq = 0;
  let unfit = null; // stops fitWide for the report drawn before

  const file = fileOf("/data/reports.json", (d) => Array.isArray(d.reports)), fileKo = fileOf("/data/reports-ko.json");
  const texts = { en: textsOf("reports"), ko: textsOf("reports-ko") };
  /** The list, and in Korean the Korean titles; false: one of the two did not come. Call it early (when the pointer is on the
   *  tab, or once the first tab is drawn) and the press shows the report at once. */
  async function ensure() {
    data = await file();
    if (data && (LANG === "ko" || only === "ko") && data.reports.some((r) => r.ko)) ko = await fileKo(); else ko = ko || {};
    return !!data && !!ko;
  }
  function gone(id) {
    drawn = "";
    $("#rp-toc").innerHTML = "";
    $("#rp-layout").classList.remove("empty");
    notLoaded($("#rp-body"), () => show(id, only));
  }
  // the report in a language: its Korean text over the English record, or the English one when there is none
  const inLang = (r, lang) => (lang === "ko" && ko && ko[r.id] ? { ...r, ...ko[r.id], lang: "ko" } : { ...r, lang: "en" });

  // "Mar 9, 2026 · draft · Alex, Blair": only what the report states
  const meta = (r) => [day(r.date), state(r.status), r.authors].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join("");
  const list = (c) => data.reports.map((r) => `<a href="${reportUrl(r.id)}"${r === c ? ' class="on" aria-current="page"' : ""}><span>${esc(inLang(r, LANG).title)}<small>${esc(r.id === "final" ? t("rp.final") : day(r.date))}</small></span></a>`).join("");
  const sections = (outline) => outline.filter((h) => h.level === 2)
    .map((h) => `<a href="#${esc(h.id)}" data-sec>${h.num ? `<span class="n">${esc(h.num)}</span>` : ""}<span>${h.html}</span></a>`).join("");
  // a link from one report to another stays in the tab
  const here = (path, hash) => {
    const m = path.startsWith(data.root + "/") ? /^([^/]+)(?:\/(?:report(?:\.ko)?\.md)?)?$/.exec(path.slice(data.root.length + 1)) : null;
    return m && data.reports.some((r) => r.id === m[1]) ? reportUrl(m[1]) : place(path, hash);
  };

  // the reading line: a quarter of the way down the part of the window under the site header and the sub-tabs
  const line = () => { const bar = $(".bar"), sub = $("#rp-tabs"); const top = (bar ? bar.getBoundingClientRect().bottom : 0) + (sub ? sub.offsetHeight : 0); return top + (innerHeight - top) / 4; };
  // a report opened again starts where it was left, the first time at its top (text-place.js)
  const start = textPlaces({ text: () => $("#rp-body .th-doc"), key: () => (drawn && drawn !== "-" ? "report/" + drawn.slice(0, drawn.lastIndexOf("/")) : ""), line }); // drawn, not cur: while the next text is on its way the old one is still read

  async function render(force, stay) {
    const R = data.reports, en = R.find((x) => x.id === cur) || R[0], r = en && inLang(en, only || LANG);
    const key = r ? `${r.id}/${r.lang}` : "-";
    if (!force && key === drawn) return false;
    const my = ++seq;
    let toc = "", body = `<p class="th-empty">${esc(t("rp.empty"))}</p>`;
    if (r) {
      cur = r.id;
      const md = await meanwhile($("#rp-body"), texts[r.lang](r.id));
      if (my !== seq) return false; // a newer render started while this one waited
      if (md === null) { gone(r.id); return false; }
      const { html, outline } = await renderReport({ ...r, md }, { repo: data.repo, branch: data.branch, base: data.base, place: here, sources: true });
      if (my !== seq) return false;
      const secs = sections(outline);
      toc = (R.length > 1 ? `<b>${esc(t("rp.list"))}</b><div class="rp-list">${list(en)}</div>` : "") + (secs ? `<b>${esc(t("rp.contents"))}</b>${secs}` : "");
      const pages = { en: `report/${esc(r.id)}`, ko: `report/${esc(r.id)}/ko` }; // where the comments of each text live
      const i = R.indexOf(en), prev = R[i - 1], next = R[i + 1];
      const near = (x, k) => (x ? `<a class="${k}" href="${reportUrl(x.id)}"><small>${esc(t("rp." + k))}</small><span>${esc(inLang(x, LANG).title)}</span></a>` : "");
      const out = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(text)}<span class="ext" aria-hidden="true">↗</span></a>`;
      const src = data.repo ? out(`https://github.com/${data.repo}/tree/${data.branch}/${r.dir.split("/").map(encodeURIComponent).join("/")}`, t("rp.source")) : "";
      body = `${toc ? `<details class="th-mtoc"><summary>${esc(R.length > 1 ? t("rp.fold", { n: R.length }) : t("rp.contents"))}</summary>${toc}</details>` : ""}
        <header class="rp-head"><h1 class="page-h" lang="${r.lang}">${esc(r.title)}</h1>
          <p class="rp-meta">${meta(r)}${(only || LANG) === "ko" && r.lang === "en" ? `<span>${esc(t("rp.noKo"))}</span>` : ""}<button type="button" class="rp-print">${esc(t("rp.print"))}</button>${copyLink("/" + reportUrl(r.id))}${src}${more(en).map((x) => `<a href="${esc(x.href)}">${esc(x.text)}</a>`).join("")}</p></header>
        <div class="doc th-doc" lang="${r.lang}" data-chat-page="${pages[r.lang]}" data-chat-also="${pages[r.lang === "ko" ? "en" : "ko"]}" data-chat-title="${esc(r.title)}">${html}</div>${prev || next ? `
        <nav class="th-pn" aria-label="${esc(t("rp.pn"))}">${near(prev, "prev")}${near(next, "next")}</nav>` : ""}`;
    }
    const at = stay ? placeNow($("#rp-body .th-doc"), line()) : null;
    $("#rp-layout").classList.toggle("empty", !r);
    $("#rp-toc").innerHTML = toc;
    $("#rp-toc").setAttribute("aria-label", t("rp.contents"));
    $("#rp-body").innerHTML = body;
    if (unfit) unfit();
    const text = $("#rp-body .th-doc");
    unfit = text ? fitWide(text) : null;
    if (at && text) goPlace(text, at, line);
    drawn = key;
    return true;
  }

  async function show(id, sub) {
    const other = !!runs && id === "runs", from = page;
    page = other ? `runs/${sub || ""}` : "";
    if (runs) {
      $("#rp-layout").hidden = other;
      $("#rp-runs").hidden = !other;
      document.querySelectorAll("#rp-tabs a").forEach((a, i) => a.setAttribute("aria-selected", !!i === other));
      if (other) { await runs.show(sub); await runs.ready(); if (from !== page) window.scrollTo(0, 0); return; }
      runs.hide();
    }
    only = sub === "en" || sub === "ko" ? sub : "";
    waiting($("#rp-body"));
    if (id) texts[only || LANG](id); // the text together with the list: the address names it already
    // whether there is the row "Reports · Runs" is known before the report is drawn, or it would push the text down; an answer
    // that takes longer than a second is not waited for
    const [ok] = await Promise.all([ensure(), runs && Promise.race([runs.ready(), new Promise((go) => setTimeout(go, 1000))])]);
    if (!ok) { gone(id); return; }
    if (id && data.reports.some((x) => x.id === id)) cur = id;
    if ((await render()) || from || scrollY < 1) start("report/" + cur);
  }

  // links inside the report (sections, #eq-3, #fig-1, #ref-2) scroll there and leave the tab's address alone
  let cited = null; // the "[2]" that was pressed. The arrow at its source leads back to it; reports.css draws the arrow, so the words
  // of the text stay the ones that comments hang on
  const back = Object.assign(document.createElement("a"), { className: "src-back" });
  back.setAttribute("href", "#cited");
  $("#pane-reports").addEventListener("click", (e) => {
    if (e.target.closest(".rp-print")) { window.print(); return; }
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    let id = a.getAttribute("href").slice(1);
    try { id = decodeURIComponent(id); } catch (err) { /* keep as is */ }
    const fold = a.closest("details.th-mtoc"), text = $("#rp-body .th-doc");
    if (fold) fold.open = false;
    const el = a === back ? cited : id && text && !/^[a-z]+\//.test(id) ? text.querySelector(`[id="${CSS.escape(id)}"]`) : null;
    if (!el) return;
    e.preventDefault();
    if (a.matches(".src")) {
      cited = a;
      back.setAttribute("aria-label", t("rp.back"));
      (el.querySelector(":scope>p:last-of-type") || el).append(back);
      back.hidden = false;
    }
    if (a === back) back.hidden = true;
    scrollToEl(el);
    if (a.matches("[data-sec]")) return;
    el.classList.remove("hit");
    void el.offsetWidth; // restart the highlight
    el.classList.add("hit");
  });

  window.addEventListener("site:lang", async () => {
    if (!drawn) return;
    if (only) { only = ""; if (/^#reports\//.test(location.hash)) history.replaceState(history.state, "", reportUrl(cur)); }
    if (await ensure()) render(true, true); else gone(cur);
  });
  return { show, warm: ensure };
}
