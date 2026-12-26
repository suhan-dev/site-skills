// References tab. "Overview": the project at a glance (site/data/problem.json, optional), the link lists and texts of
// references/README.md; in Korean references/README.ko.md (it comes with /data/refs-ko.json), or the English text with a line that
// says so. "Papers" and "Surveys" are papers.js. Data: build_refs.py and problem.json. A contents column on the left follows the
// reading; on phones the same list folds out above the text.
// Deep links: #refs · #refs/papers/<note> · #refs/surveys/<survey>, and /ko or /en at the end for one language.
import { $, $$, esc, keepPairs } from "./refs-util.js";
import { LANG } from "./i18n.js";
import { t, L } from "./refs-strings.js";
import { renderMd } from "./md.js";
import { createPapers, refsLink } from "./papers.js";
import { fileOf, notLoaded, waiting } from "./load.js";

// Split by "## Title". A section whose items are all "- [Name](url) — description" becomes a link list, any other
// section is rendered as Markdown text.
export function sections(src) {
  const out = [];
  let curSec = null;
  for (const line of String(src || "").split("\n")) {
    const h = line.match(/^##\s+(.+)$/);
    if (h) {
      curSec = { title: h[1].trim(), lines: [] };
      out.push(curSec);
    } else if (curSec) curSec.lines.push(line);
  }
  for (const s of out) {
    const body = s.lines.join("\n").trim();
    const items = [];
    const lead = [];
    let allLinks = true;
    for (const l of s.lines) {
      const tt = l.trim();
      if (!tt) continue;
      const m = tt.match(/^[-*]\s+\[(.+?)\]\((\S+?)\)\s*(?:[—–-]\s*(.*))?$/);
      if (m) items.push({ title: m[1], url: m[2], desc: (m[3] || "").trim() });
      else if (!items.length && !/^[-*]\s/.test(tt)) lead.push(tt); // a sentence before the list is its lead
      else allLinks = false;
    }
    s.cards = allLinks && items.length ? items : null;
    s.lead = lead.join(" ");
    s.md = body;
    s.id = "sec-" + s.title.replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase();
  }
  return out;
}

// "(unverified)" or "(verified)" at the end of a description becomes a small coloured word after the title
export const TAG_RE = /\s*\((unverified|inferred|verified)\)\s*/gi;
export function tagOf(desc) {
  if (/\((unverified|inferred)\)/i.test(desc)) return ["guess", t("refs.guess")];
  if (/\(verified\)/i.test(desc)) return ["ok", t("refs.ok")];
  return null;
}

// ctx: { team, dataUrl, overviewUrl, highlight, reading, place, base, mapUrl, pane, tab, lang }
//   team        team.json: repo ("owner/name"), branch
//   dataUrl     "/data": the folder of refs.json, notes.json, notes/<id>.json … (build_refs.py)
//   overviewUrl "/data/problem.json", or null for no Overview and Tasks sections
//   highlight   { names: ["A. Author"], label: "our advisors" }: names shown bold in author lists, with a tooltip.
//               The label may be { en, ko }.
//   reading     what one has read (skill catch-up): the object createCatchup() returns, or a promise of it: mine() → { tick: … },
//               look() asks the server for newer ones. Left out: no ticks in the list, and the filter "Read" stays empty
//   place       (path, hash) → the address on this site of a repository file outside references/ (a chapter, a report), or null:
//               then the link opens on GitHub
//   base        where the build copied the images ("/repo/")
//   mapUrl      "#map/graph": the address of the research graph (skill research-graph), for notes that have a point on it
//   pane        the tab's element ("#pane-refs"); the contents only follow the reading while it is shown
//   tab         the tab's link in the header: pressed from another tab it opens what was open here last, pressed again the overview
//   lang        () => "en" | "ko" …: which language block of problem.json to show (default: the header's EN | KO button)
export function createRefs(ctx) {
  const { team, dataUrl = "/data", overviewUrl = "/data/problem.json", highlight = null, base = "/repo/", pane = "#pane-refs", tab = '.tabs a[href^="#refs"]' } = ctx;
  const lang = ctx.lang || (() => LANG);
  const hlNames = (highlight && highlight.names) || [];
  let data = null;
  const files = {}, load = (name) => (files[name] = files[name] || fileOf(`${dataUrl}/${name}.json`))(); // null when it didn't come
  const refs = () => load("refs");
  // no such file (404): this site has no overview. Anything else that goes wrong is said
  const problem = fileOf(overviewUrl), overview = async () => (overviewUrl ? (await problem()) || ((await fetch(overviewUrl).then((r) => r.status === 404, () => false)) ? {} : null) : {});

  // names of highlight in bold, with what they are as the tooltip
  function bold(a) {
    if (!hlNames.length) return esc(a);
    const re = new RegExp(hlNames.map((n) => esc(n).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s")).join("|"), "g");
    return esc(a).replace(re, (m) => `<b title="${esc(L(highlight.label))}">${m}</b>`);
  }
  const papers = createPapers({ ...ctx, dataUrl, base, refs, load, bold });

  async function ensure() {
    if (data) return data;
    const [a, b] = await Promise.all([refs(), overview()]);
    return a && b ? (data = { ...a, problem: b, secs: sections(a.readme) }) : null;
  }
  // the sections of the README in the language of the site, and whether they are Korean. Section n is section n in both
  // (build_refs.py --check), so a Korean one has the address of the English one. null: the Korean one didn't come.
  async function readme() {
    const k = LANG === "ko" ? await load("refs-ko") : {};
    if (!k) return null;
    if (!k.readme) return [data.secs, false];
    return [sections(k.readme).map((s, i) => ({ ...s, id: (data.secs[i] || s).id })), true];
  }

  // Changing the language draws the page again. The block at the reading line (a quarter of the way down the window), found
  // by its number, comes back to it. Returns what puts it back.
  function place() {
    const body = $("#refs-body");
    if ($(pane).hidden || $("#rf-over").hidden || !body.childElementCount) return () => {};
    const top = $("#pane-refs .stick").getBoundingClientRect().bottom, line = top + (innerHeight - top) / 4;
    const secs = () => $$(".refs-sec", body), blocks = (sec) => $$("h2, h3, p, li, tr, dt, .link-row", sec);
    const last = (els) => els.reduce((n, x, i) => ((!x.checkVisibility || x.checkVisibility()) && x.getBoundingClientRect().top <= line ? i : n), -1);
    const s = scrollY > 80 ? last(secs()) : -1; // at the top of the page: it stays there
    const were = s < 0 ? [] : blocks(secs()[s]), n = last(were);
    const f = n < 0 ? 0 : (line - were[n].getBoundingClientRect().top) / Math.max(1, were[n].getBoundingClientRect().height);
    return () => {
      const sec = secs()[s], b = sec && ((blocks(sec).length === were.length && blocks(sec)[n]) || sec);
      if (b) scrollTo({ top: b.getBoundingClientRect().top + scrollY - line + (b === sec ? 0 : Math.min(1, f) * b.getBoundingClientRect().height), behavior: "instant" });
    };
  }

  let seq = 0, shown = false, last = 0, was = "#refs"; // last: the part of the tab that was open last; was: its address
  async function render(stay) {
    const my = ++seq;
    waiting($("#refs-body"));
    const read = (await ensure()) && (await readme());
    if (!read) { // nothing here looks like an empty page: it says so, and the next opening asks again
      if (my !== seq) return;
      shown = false;
      $("#refs-toc").innerHTML = "";
      notLoaded($("#refs-body"), over);
      return;
    }
    const P = data.problem[lang()] || data.problem.en, [secs, ko] = read, steps = P && P.steps && P.steps.length;
    let toc = "";
    if (P) toc += `<b>${esc(t("refs.comp"))}</b><a href="#refs" data-jump="sec-overview">${esc(t("refs.overview"))}</a>${steps ? `<a href="#refs" data-jump="sec-steps">${esc(t("refs.steps"))}</a>` : ""}`;
    if (secs.length) toc += `<b>${esc(t("refs.links"))}</b>` + secs.map((s) => `<a href="#refs" data-jump="${s.id}">${esc(s.title)}</a>`).join("");

    let html = "";
    if (P) {
      // facts as label · value rows; a fact with "kpi" becomes a row of numbers
      const prize = (P.facts || []).find((x) => x.kpi);
      html += `<section class="refs-sec" id="sec-overview">${P.eyebrow ? `<p class="eyebrow">${esc(P.eyebrow)}</p>` : ""}<h2>${esc(P.title)}</h2>
        <dl class="facts">${(P.facts || []).filter((x) => !x.kpi).map((x) => `<div class="fact"><dt>${esc(x.k)}</dt><dd>${esc(x.v)}</dd></div>`).join("")}</dl>
        ${prize ? `<div class="prize"><p class="prize-l">${esc(prize.k)}</p><div class="kpis">${prize.kpi.map(([l, n]) => `<div class="kpi"><div class="kpi-l">${esc(l)}</div><div class="kpi-v"><b>${esc(n)}</b><small>${esc(prize.unit || "")}</small></div></div>`).join("")}</div></div>` : ""}
        <div class="doc">${P.background ? `<p>${esc(P.background)}</p>` : ""}${P.premises && P.premises.length ? `<h3>${esc(t("refs.premises"))}</h3><ul>${P.premises.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}</div></section>`;
      if (steps) {
        html += `<section class="refs-sec" id="sec-steps"><h2>${esc(t("refs.stepsH"))}</h2>${P.grading ? `<p class="lead">${esc(P.grading)}</p>` : ""}
        <ol class="steps">${P.steps.map((s) => `<li class="step"><div class="step-h"><span class="no">${esc(t("refs.step", { n: s.no }))}</span><b>${esc(s.name)}</b></div><p>${esc(s.q)}</p></li>`).join("")}</ol></section>`;
      }
    }
    if (LANG === "ko" && !ko && secs.length) html += `<p class="pp-noko">${esc(t("pp.noKo"))}</p>`;
    for (const s of secs) {
      html += `<section class="refs-sec" id="${s.id}"><h2>${esc(s.title)}</h2>`;
      if (s.cards) {
        if (s.lead) html += `<p class="lead">${esc(s.lead)}</p>`;
        html += `<div class="links">${s.cards.map((c) => {
          const tg = tagOf(c.desc);
          const desc = c.desc.replace(TAG_RE, " ").trim();
          let host = "";
          try { host = new URL(c.url).host.replace(/^www\./, ""); } catch (e) { host = c.url; }
          return `<a class="link-row" href="${esc(c.url)}" target="_blank" rel="noopener"><b>${esc(c.title)}${tg ? `<span class="tag ${tg[0]}">${esc(tg[1])}</span>` : ""}</b>${desc ? `<span class="d">${esc(desc)}</span>` : ""}<span class="u">${esc(host)}</span></a>`;
        }).join("")}</div>`;
      } else {
        html += `<div class="doc">${await renderMd(s.md, { dir: "references", repo: team.repo, branch: team.branch || "main", base, link: (path, hash) => refsLink(path) || (ctx.place ? ctx.place(path, hash) : null) })}</div>`;
      }
      html += `</section>`;
    }
    if (my !== seq) return; // the language changed again meanwhile
    const back = stay ? place() : null;
    $("#refs-toc").innerHTML = toc;
    // phones (the contents column is hidden there): the same list folds out above the text
    $("#refs-body").innerHTML = (toc ? `<details class="th-mtoc"><summary>${esc(t("refs.toc"))}</summary>${toc}</details>` : "") + html;
    keepPairs($("#refs-body"));
    if (back) back();
  }

  document.addEventListener("click", (e) => {
    const j = e.target.closest("[data-jump]");
    if (!j) return;
    e.preventDefault();
    const fold = j.closest("details.th-mtoc");
    if (fold) fold.open = false;
    const el = document.getElementById(j.dataset.jump);
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (el) el.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
    $$("#refs-toc a").forEach((a) => a.classList.toggle("on", a.dataset.jump === j.dataset.jump));
  });

  // The contents follow the reading: the last section whose top has reached the line just under the sub-tabs (where a
  // jump from the contents puts it); at the very bottom of the page, the last section.
  let raf = 0;
  function spy() {
    raf = 0;
    if ($(pane).hidden || $("#rf-over").hidden) return;
    const secs = $$("#refs-body .refs-sec");
    if (!secs.length) return;
    const line = $("#pane-refs .stick").getBoundingClientRect().bottom + 48;
    let cur = secs[0];
    for (const s of secs) if (s.getBoundingClientRect().top <= line) cur = s;
    if (scrollY > 0 && innerHeight + scrollY >= document.scrollingElement.scrollHeight - 2) cur = secs[secs.length - 1];
    $$("#refs-toc a").forEach((a) => a.classList.toggle("on", a.dataset.jump === cur.id));
  }
  addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(spy); }, { passive: true });

  async function over() { if (!shown) { shown = true; await render(); } spy(); }
  window.addEventListener("site:lang", async () => { if (shown) { await render(true); spy(); } });

  // before the browser follows the link, so there is one step in the history and one route
  document.addEventListener("click", (e) => {
    const a = e.target.closest(tab);
    if (a) a.setAttribute("href", $(pane).hidden ? was : "#refs");
  }, true);

  /** Shows what an address asks for: show(...location.hash.slice(2).split("/").slice(1)), #refs/<part>/<id>/<language>. part: "papers",
   *  "surveys" or nothing for the overview. */
  async function show(part, id, only) {
    const n = ["papers", "surveys"].indexOf(part) + 1;
    ["#rf-over", "#rf-papers", "#rf-surveys"].forEach((s, i) => { $(s).hidden = i !== n; });
    const tabs = $$("#rf-tabs a");
    tabs.forEach((a, i) => a.setAttribute("aria-selected", String(i === n)));
    refs().then((d) => { if (d) tabs[2].hidden = !d.surveys.length; });
    const from = last;
    last = n;
    was = ["#refs", part, id, only].slice(0, n ? 4 : 1).filter(Boolean).map((x, i) => (i ? encodeURIComponent(x) : x)).join("/");
    if (n === 1) await papers.showPapers(id, only, from === n);
    else if (n === 2) await papers.showSurvey(id, only, false, from === n);
    else { if (from) scrollTo(0, 0); await over(); }
  }
  return { show, warm: refs };
}
