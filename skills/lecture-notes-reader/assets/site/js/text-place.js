// The place of the reader in a long text that is cut into sections (chapter.js sectionize(): <section class="cs"> per heading).
// Three uses, one file, because all of them measure the same way:
//   sectionAt    which section is under the reading line (the outline that follows, "Open in reader")
//   placeNow     the section, the block in it and how far into both, by number. goPlace() puts that place back in a text drawn
//                anew: after a change of the language it is the same passage, however long it is in the other one
//   readPlace, keepPlace (the chapters) and textPlaces (any other text): where a text was left, kept in this browser
// Measure sections, not headings: a section far from the screen has no layout of its own (content-visibility), and measuring a
// heading inside it would make the browser lay out the whole text.
// Nothing here knows about Markdown, so any page whose text has .cs sections can use it.

// the section being read: the last section of the text whose top is above `line` (px from the top of the window).
// Returns { el, id } (id of its heading, "" for the text before the first heading) or null above the first one.
export function sectionAt(root, line) {
  const secs = root.querySelectorAll(".cs");
  let hit = null;
  for (const sec of secs) {
    if (sec.getBoundingClientRect().top >= line) break;
    hit = sec;
  }
  if (!hit) return null;
  const h = hit.firstElementChild;
  return { el: hit, id: h && /^H[23]$/.test(h.tagName) ? h.id : "" };
}

// Scrolls to a heading, formula or figure. Sections on the way get their real height only when they pass by, so it is
// put right once more when the scroll has ended, unless the reader has moved on.
export function scrollToEl(el, behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth") {
  const to = (how) => el.scrollIntoView({ behavior: how, block: el.matches("h2, h3") ? "start" : "center" });
  const c = new AbortController(), once = { once: true, passive: true, signal: c.signal };
  addEventListener("scrollend", () => { c.abort(); to("instant"); }, once);
  for (const ev of ["wheel", "touchstart", "keydown"]) addEventListener(ev, () => c.abort(), once);
  setTimeout(() => c.abort(), 2500);
  to(behavior);
}

/* ---------- the same passage in the other language ---------- */
const into = (el, line) => { const b = el.getBoundingClientRect(); return Math.min(1, Math.max(0, (line - b.top) / Math.max(1, b.height))); };
/** The place being read, by number: { s: section, n: blocks in it, k: block, f: how far into the block, all: into the section }.
 *  null at the top of the page: there the page stays at its top. */
export function placeNow(root, line) {
  const at = root && root.offsetParent && scrollY > 80 ? sectionAt(root, line) : null;
  if (!at) return null;
  const kids = [...at.el.children];
  let k = kids.length - 1;
  // a block that is not shown (the number of a formula that fits) has no place
  while (k > 0 && (!kids[k].getClientRects().length || kids[k].getBoundingClientRect().top > line)) k--;
  return { s: [...root.querySelectorAll(".cs")].indexOf(at.el), n: kids.length, k, f: into(kids[k], line), all: into(at.el, line) };
}
/** Puts a place back at `line` (px from the top of the window), once. A section with another number of blocks than before goes by
 *  how far one was into the section. */
export function putPlace(root, at, line) {
  const sec = root.querySelectorAll(".cs")[at.s];
  if (!sec) return;
  const same = sec.children.length === at.n, b = (same ? sec.children[at.k] : sec).getBoundingClientRect();
  window.scrollTo({ top: Math.max(0, b.top + scrollY - line + (same ? at.f : at.all) * b.height), behavior: "instant" });
}
export function goPlace(root, at, line) {
  const put = () => putPlace(root, at, line());
  put(); // sections far away get their real height only when they are near: look again once they are laid out
  requestAnimationFrame(() => requestAnimationFrame(put));
}

/* ---------- where a text was left, in this browser ---------- */
// { id: heading id of the section ("" before the first heading), f: how far into that section, 0–1, t: when }. The headings have the
// same ids in both languages. The chapters ("<part>/<chapter>") are shared by the Theory tab and the reader; reports, notes and
// other texts ("report/<id>", "note/<id>") have a list of their own.
const placesIn = (KEY, most) => {
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } };
  return {
    of: (key) => read()[key] || null,
    keep(key, at, line) {
      try {
        const all = read();
        if (!at && !all[key]) return;
        if (at) all[key] = { id: at.id, f: +into(at.el, line).toFixed(3), t: Date.now() }; else delete all[key];
        localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries(all).sort((a, b) => (b[1].t || 0) - (a[1].t || 0)).slice(0, most))));
      } catch (e) { /* works without saving */ }
    },
  };
};
export const AT_KEY = "rd_at", TEXT_KEY = "site_text_at";
const CHAPTERS = placesIn(AT_KEY, 60), TEXTS = placesIn(TEXT_KEY, 30);
export const readPlace = CHAPTERS.of, keepPlace = CHAPTERS.keep;
/** The section of a kept place in `root`, or null. */
export function placeEl(root, at) {
  if (!at) return null;
  const h = at.id ? root.querySelector(`[id="${CSS.escape(at.id)}"]`) : null;
  return h ? h.closest(".cs") : at.id === "" ? root.querySelector(".cs") : null;
}

/** The place in the texts of a tab: text() is the one on screen, key() its name, line() the reading line. Keeps the place while it
 *  is read; read to its end, or back at its top, there is none. Returns start(key): puts the text where it was left, else at its top. */
export function textPlaces({ text, key, line }) {
  let tm = 0;
  const save = () => {
    clearTimeout(tm);
    tm = 0;
    const el = text(), k = key();
    if (!k || !el || !el.offsetParent) return;
    TEXTS.keep(k, scrollY < 80 || el.getBoundingClientRect().bottom <= innerHeight ? null : sectionAt(el, line()), line());
  };
  const now = () => { if (tm) save(); };
  addEventListener("scroll", () => { clearTimeout(tm); tm = setTimeout(save, 400); }, { passive: true });
  document.addEventListener("click", now, true); // before a link leads away
  addEventListener("pagehide", now);
  return (k) => {
    const el = text(), at = TEXTS.of(k), sec = el && placeEl(el, at);
    if (el && !el.offsetParent) return; // another tab is open by now
    if (!sec) { scrollTo(0, 0); return; }
    const put = () => { const r = sec.getBoundingClientRect(); window.scrollTo({ top: Math.max(0, r.top + scrollY - line() + at.f * r.height), behavior: "instant" }); };
    put();
    // sections get their real height only when they are near: once more, unless something else has moved the page (a comment, a guide)
    const y = scrollY;
    requestAnimationFrame(() => requestAnimationFrame(() => { if (sec.isConnected && Math.abs(scrollY - y) < 3) put(); }));
  };
}
