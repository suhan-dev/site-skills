// Lecture-notes reader: one chapter on its own page, at /theory/<sub-tab>/<chapter>.
// The server answers that address with reader.html (lib/reader-route.js); this script finds the chapter in
// /data/theory.json, asks for its text (/data/theory/<sub-tab>/<chapter>.json) and renders it with chapter.js (the same numbering as the Theory tab). Light / dark uses the main
// site's saved choice (localStorage THEME_KEY). The site name comes from <meta name="application-name">.
//   contents   every part (sub-tab: I Heat, II Oscillations, …) with its chapters; the open chapter is unfolded into its
//              sections, and the sections of the part being read (h2) unfold into their subsections. Beside the text on
//              wide screens; on phones a slim bar stays at the top with the section being read and opens the same list.
//   place      the address may name a section (#fouriers-law), as "Open in reader" in the Theory tab does: the reader
//              opens there. Without one it goes back to where this chapter was last read, here or in the Theory tab
//              (chapter.js keepPlace, per chapter).
//   parts      the part is named above the title, and previous / next say so when they cross into another part.
//   words      EN | KO in the top line, the same saved choice as the main site. They change in place (theory-strings.js word()):
//              the chapter is not drawn again, so the reader stays at the line.
//   Korean     a chapter with a .ko.md shows its translated sections in Korean while the site is in Korean, as the Theory tab does.
//              Then the text is drawn again and put back at the same passage (text-place.js). ?lang=ko or ?lang=en asks for this
//              one chapter in that language (links of comments).
// from the design system (team-site-design-system): the page held behind an open sheet, the colour of the strip with the clock
// in the installed app, and the words
import { lockPage, unlockPage } from "./sheet.js";
import { paintStatusBar, LANG_KEY } from "./theme.js";
import { LANG, setLang, wireLangButton } from "./i18n.js";
import { t, word } from "./theory-strings.js";
import { renderChapter, readerUrl, tabUrl, labelOf, findChapter, allChapters, fitWide, sectionAt, readPlace, keepPlace, placeEl, placeNow, goPlace } from "./chapter.js";
import { getData, fileOf, textsOf, notLoaded, waiting } from "./load.js";
import { copyLink } from "./link.js";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const root = document.documentElement;
const dec = (s) => { try { return decodeURIComponent(s); } catch (e) { return s; } };
const PHONE = matchMedia("(max-width:760px)");
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
const partNo = (i) => ROMAN[i] || String(i + 1);
const THEME_KEY = "site_theme"; // the main site's saved light / dark choice (design-system theme.js THEME_KEY)
const SITE = (document.querySelector('meta[name="application-name"]') || {}).content || document.title;
const HOME = "/#theory"; // the Theory tab of the main page

/* ---------- light / dark (same key and attribute as the main site) ---------- */
const isDark = () => root.dataset.theme === "dark"; // the script in <head> always sets it (theme.js PREPAINT)
const paintTheme = () => $("#rd-theme").setAttribute("aria-pressed", String(isDark()));
$("#rd-theme").addEventListener("click", () => {
  root.dataset.theme = isDark() ? "light" : "dark";
  try { localStorage.setItem(THEME_KEY, root.dataset.theme); } catch (e) { /* works without saving */ }
  paintTheme();
});
// a change in another tab of the site (the main page) follows here
window.addEventListener("storage", (e) => {
  if (e.key === LANG_KEY) { setLang(e.newValue); $("#lang-btn").textContent = LANG.toUpperCase(); return; }
  if (e.key !== THEME_KEY) return;
  if (e.newValue === "light" || e.newValue === "dark") root.dataset.theme = e.newValue;
  paintTheme();
});
paintTheme();
$("#rd-print").addEventListener("click", () => window.print());
wireLangButton();

/* ---------- the chapter ---------- */
const doc = $("#rd-doc");
const toc = $("#rd-toc");

function notFound(key) {
  const name = () => { document.title = `${t(key).replace(/\.$/, "")} · ${SITE}`; };
  name();
  window.addEventListener("site:lang", name);
  toc.hidden = true;
  doc.innerHTML = `<p class="rd-missing">${word(key)} <a href="${HOME}">${word("rd.back")}</a></p>`;
  doc.removeAttribute("aria-busy");
}

// the chapter's sections: h2 items, each holding its h3 items (shown for the section being read)
function outlineList(outline) {
  const item = (h) => `<a href="#${esc(h.id)}">${h.num ? `<span class="n">${esc(h.num)}</span>` : ""}<span>${h.html}</span></a>`;
  let out = "", open = false;
  for (const h of outline) {
    if (h.level === 2) { if (open) out += "</ol></li>"; out += `<li class="l2">${item(h)}<ol>`; open = true; }
    else out += `<li class="l3">${item(h)}</li>`;
  }
  if (open) out += "</ol></li>";
  return `<ol class="rd-ol">${out}</ol>`;
}

// every part with its chapters; this chapter unfolded into its sections. nameOf: a chapter's title in the language of the text
function contents(data, s, c, outline, nameOf) {
  return data.sections.map((x, i) => {
    const first = x.chapters[0], last = x.chapters[x.chapters.length - 1];
    const range = first ? `${labelOf(first)}${last !== first ? "–" + labelOf(last) : ""}` : "";
    const chs = x.chapters.map((y) => {
      const a = `<a href="${readerUrl(x.id, y.id)}"${y === c ? ' aria-current="page"' : ""}><span class="n">${esc(labelOf(y))}</span><span>${esc(nameOf(x, y))}</span></a>`;
      return y === c ? `<li class="cur">${a}${outline.length ? outlineList(outline) : ""}</li>` : `<li>${a}</li>`;
    }).join("");
    return `<details class="rd-part"${x === s ? " open" : ""}><summary><span class="pn">${partNo(i)}</span><span class="pt">${esc(x.title)}</span><span class="pr">${esc(range)}</span></summary><ol class="rd-chs">${chs}</ol></details>`;
  }).join("");
}

function pnLink(data, x, cls, here, nameOf) {
  if (!x) return "";
  const cross = x.s.id !== here.id; // the neighbour is in another part
  const head = cross ? `<small>${word(`rd.${cls}Part`)}</small><b>${partNo(data.sections.indexOf(x.s))} · ${esc(x.s.title)}</b>` : `<small>${word(`th.${cls}`)}</small>`;
  return `<a class="${cls}${cross ? " cross" : ""}" href="${readerUrl(x.s.id, x.c.id)}" rel="${cls}">${head}<span>${esc(labelOf(x.c))} · ${esc(nameOf(x.s, x.c))}</span></a>`;
}

// where the reading eye is: below the top bar on phones, a little below the top on wide screens
const readLine = () => (PHONE.matches ? 48 + 56 : 140);

/* the section being read: marked in both contents lists; its subsections unfold */
function spy(onMove, signal) {
  const lists = [...document.querySelectorAll(".rd-nav")];
  const links = lists.map((l) => [...l.querySelectorAll(".rd-ol a")]);
  const ids = (links[0] || []).map((a) => dec(a.hash.slice(1)));
  const where = $("#rd-where");
  const text = doc.querySelector(".rd-text");
  let last = null, ticking = false;
  const mark = () => {
    ticking = false;
    const at = text ? sectionAt(text, readLine()) : null;
    const cur = at ? ids.indexOf(at.id) : -1; // -1: the text before the first heading
    if (cur !== last) {
      last = cur;
      for (const ls of links) {
        ls.forEach((a, i) => { a.classList.toggle("on", i === cur); if (i === cur) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); });
        ls.forEach((a) => a.closest(".l2") && a.closest(".l2").classList.remove("open"));
        const on = ls[cur];
        if (on) on.closest(".l2") && on.closest(".l2").classList.add("open");
      }
      // keep the marked line inside the side list on wide screens (the list scrolls on its own, never the page)
      const on = links[0] && links[0][cur];
      if (on && toc.scrollHeight > toc.clientHeight) {
        const r = on.getBoundingClientRect(), t = toc.getBoundingClientRect();
        if (r.top < t.top + 24 || r.bottom > t.bottom - 24) toc.scrollTop += r.top - t.top - toc.clientHeight / 3;
      }
      if (where) {
        const a = links[1] && links[1][cur];
        where.innerHTML = a ? a.innerHTML : `<span class="n">${esc(where.dataset.label)}</span>${word("rd.toc")}`;
      }
    }
    if (onMove) onMove(at);
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(mark); } }, { passive: true, signal });
  PHONE.addEventListener("change", () => { last = null; mark(); }, { signal });
  mark();
}

/* ---------- where this chapter was last read ---------- */
// scroll so that `f` (0–1) of section `sec` is at the reading line; once more after the section has been laid out
function goTo(sec, f) {
  const put = () => window.scrollTo(0, Math.max(0, sec.getBoundingClientRect().top + scrollY - readLine() + 8 + f * sec.offsetHeight));
  put();
  requestAnimationFrame(() => requestAnimationFrame(put));
}

/* ---------- phones: the bar at the top and its contents sheet ---------- */
function phoneBar(signal) {
  const bar = $("#rd-bar");
  if (!bar) return;
  const btn = $("#rd-bar-btn"), sheet = $("#rd-sheet"), scrim = $("#rd-scrim");
  const set = (open) => {
    if (open === !sheet.hidden) return;
    // the page stands still under the sheet, so the sheet ends inside the window wherever the bar is
    if (open) {
      const r = bar.getBoundingClientRect();
      if (innerHeight - r.bottom < 320) window.scrollBy(0, r.top); // too low on the screen: the bar goes to the top first
      sheet.style.setProperty("--room", `${Math.round(innerHeight - bar.getBoundingClientRect().bottom - 12)}px`);
      lockPage();
    } else unlockPage();
    btn.setAttribute("aria-expanded", String(open));
    sheet.hidden = !open;
    scrim.hidden = !open;
    bar.classList.toggle("open", open);
    if (open) {
      // this chapter's line at the top of the sheet; further down only if the section being read would be out of sight
      const ch = sheet.querySelector('.rd-chs a[aria-current="page"]'), on = sheet.querySelector(".rd-ol a.on");
      let top = ch ? ch.offsetTop - 8 : 0;
      if (on && on.offsetTop + on.offsetHeight - top > sheet.clientHeight * 0.7) top = on.offsetTop - sheet.clientHeight / 3;
      sheet.scrollTop = Math.max(0, top);
    }
  };
  btn.addEventListener("click", () => set(sheet.hidden));
  scrim.addEventListener("click", () => set(false));
  sheet.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !sheet.hidden) { set(false); btn.focus(); } }, { signal });
  PHONE.addEventListener("change", () => { if (!PHONE.matches) set(false); }, { signal });
  signal.addEventListener("abort", () => set(false)); // drawn anew in the other language
}

const fileKo = fileOf("/data/theory-ko.json"); // the chapters with Korean sections by "part/chapter": titles, and which sections
const mdOf = textsOf("theory"), mdKo = textsOf("theory-ko"); // the texts, one file for each chapter
async function main() {
  const parts = location.pathname.split("/").filter(Boolean).map(dec); // ["theory", sub-tab, chapter]
  let asked = new URLSearchParams(location.search).get("lang"); // one language for this chapter, whatever the site's
  if (asked !== "ko" && asked !== "en") asked = "";
  waiting(doc);
  if (parts.length >= 3) mdOf(`${parts[1]}/${parts[2]}`); // the text together with the list: the address names it already
  const data = await getData("/data/theory.json", (d) => Array.isArray(d.sections));
  const anyKo = !!data && data.sections.some((x) => x.chapters.some((y) => y.ko)); // no Korean text at all: never asked for
  const koTexts = () => (anyKo ? fileKo() : Promise.resolve({}));
  let texts = (asked || LANG) === "ko" ? await koTexts() : {}; // the Korean ones, none while the text is in English
  if (!data || !texts) { doc.removeAttribute("aria-busy"); notLoaded(doc, main); return; }
  const hit = parts[0] === "theory" && parts.length >= 3 ? findChapter(data, parts[1], parts[2]) : null;
  if (!hit) return notFound("rd.noChapter");
  const { s, c } = hit;
  const label = labelOf(c), key = `${s.id}/${c.id}`;
  const part = data.sections.indexOf(s);
  const [md, first] = await Promise.all([mdOf(key), texts[key] ? mdKo(key) : ""]);
  if (md === null || first === null) { doc.removeAttribute("aria-busy"); notLoaded(doc, main); return; }
  const nameOf = (x, y) => (texts[`${x.id}/${y.id}`] || {}).title || y.title;
  const all = allChapters(data);
  const i = all.findIndex((x) => x.c === c);
  const prev = all[i - 1], next = all[i + 1];

  const back = tabUrl(s.id, c.id);
  $("#rd-crumbs").insertAdjacentHTML("beforeend", `<i aria-hidden="true">·</i><a href="/${back}">${esc(s.title)}</a>`);
  const bk = $("#rd-back");
  bk.href = "/" + back;
  // back to the Theory tab: when this page was opened from it in the same window, go back to the very spot
  bk.addEventListener("click", (e) => {
    let ref = null;
    try { ref = document.referrer ? new URL(document.referrer) : null; } catch (err) { /* none */ }
    if (ref && ref.origin === location.origin && ref.pathname === "/" && history.length > 1) { e.preventDefault(); history.back(); }
  });
  document.body.insertAdjacentHTML("beforeend", '<div class="rd-scrim" id="rd-scrim" hidden></div>');

  const aria = (k) => `data-i18n-aria="${k}" aria-label="${esc(t(k))}"`;
  // the one word with a number in it: i18n.js cannot fill it in by itself
  const number = () => { $("#rd-part").textContent = t("rd.part", { n: partNo(part) }); };
  let text = null, unfit = null, on = null, moved = () => {}; // on: the listeners of what is drawn now
  async function draw(at) {
    const ko = texts[key] ? { ...texts[key], md: await mdKo(key) } : null, title = nameOf(s, c), chat = `theory/${esc(s.id)}/${esc(c.id)}`;
    const { html, outline } = await renderChapter(data, s, { ...c, md }, { mode: "reader", ko });
    if (on) on.abort();
    if (unfit) unfit();
    on = new AbortController();
    document.title = `${label} · ${title} · ${SITE}`;
    const list = contents(data, s, c, outline, nameOf);
    toc.innerHTML = `<p class="rd-toc-h">${word("rd.toc")}</p>${list}`;
    toc.classList.add("rd-nav");
    doc.innerHTML = `
    <header class="rd-head">
      <p class="rd-part-h"><span class="pn" id="rd-part"></span><a href="/${back}">${esc(s.title)}</a></p>
      <h1><span class="hn">${esc(label)}</span>${esc(title)}</h1>
      <p class="rd-acts">${copyLink(readerUrl(s.id, c.id))}</p>
    </header>
    <div class="rd-bar" id="rd-bar">
      <button class="rd-bar-btn" type="button" id="rd-bar-btn" aria-expanded="false" aria-controls="rd-sheet" ${aria("rd.toc")}>
        <span class="rd-where" id="rd-where" data-label="${esc(label)}"></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>
      </button>
      <nav class="rd-sheet rd-nav" id="rd-sheet" ${aria("rd.toc")} hidden>${list}</nav>
    </div>
    <div class="doc rd-text" data-chat-page="${chat}" data-chat-also="${chat}/ko"${ko ? " data-chat-mixed" : ""} data-chat-title="${esc(`${label} ${title}`)}">${html}</div>
    ${prev || next ? `<nav class="rd-pn" ${aria("th.pn")}>${pnLink(data, prev, "prev", s, nameOf)}${pnLink(data, next, "next", s, nameOf)}</nav>` : ""}`;
    number();
    doc.removeAttribute("aria-busy");
    text = doc.querySelector(".rd-text");
    unfit = fitWide(text);
    phoneBar(on.signal);
    if (at) goPlace(text, at, readLine);
    moved();
  }
  await draw();
  paintStatusBar();

  // the button of the site's language: the words change in place; the text too, when it has a Korean version, and what was under
  // the eye stays there
  window.addEventListener("site:lang", async () => {
    number();
    if (!anyKo) return;
    const now = LANG === "ko" ? await koTexts() : {};
    if (!now || (now[key] && (await mdKo(key)) === null)) { say("rd.noKo"); return; } // no connection: the text stays as it is
    if (asked) { asked = ""; history.replaceState(history.state, "", location.pathname + location.hash); }
    texts = now;
    await draw(placeNow(text, readLine()));
  });

  // the place to open at: a section (or equation, figure) named in the address, else where this chapter was last read
  const target = location.hash.length > 1 && document.getElementById(dec(location.hash.slice(1)));
  if (target) {
    location.replace(location.hash);
  } else {
    const at = readPlace(key);
    const sec = placeEl(text, at);
    if (sec) goTo(sec, Math.min(1, Math.max(0, +at.f || 0)));
  }

  // remember the place while reading (a moment after scrolling stops, and when the page is left)
  let tm = 0, now = null;
  const keep = () => {
    clearTimeout(tm);
    keepPlace(key, now && scrollY >= 80 ? now : null, readLine()); // back at the top: nothing to come back to
  };
  let ready = false;
  setTimeout(() => { ready = true; }, 600); // the jump at load is not reading
  moved = () => spy((at) => { now = at; if (ready) { clearTimeout(tm); tm = setTimeout(keep, 400); } }, on.signal);
  moved();
  addEventListener("pagehide", () => { if (ready) keep(); });
  document.addEventListener("visibilitychange", () => { if (ready && document.hidden) keep(); });
}

// one line at the foot of the window for a few seconds
function say(k) {
  const p = $("#rd-say") || document.body.appendChild(Object.assign(document.createElement("p"), { id: "rd-say", className: "rd-say" }));
  p.setAttribute("role", "status");
  p.innerHTML = word(k);
  p.hidden = false;
  clearTimeout(say.tm);
  say.tm = setTimeout(() => { p.hidden = true; }, 4000);
}

main();
