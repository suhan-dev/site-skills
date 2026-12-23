// The site guide: a dim layer with a rounded hole over the real page (the light) and a small panel with a title and two or three
// sentences. On phones (≤ 760 px) the panel is a bottom sheet. One engine for three things:
//
//   list      all chapters, each with a tick when it was read to its end. By itself once for each member on a computer and once in
//             the installed app (auto), and with "Site guide" (menuItem). A site with one chapter goes straight into it
//   chapter   one for each tab. It opens the tab itself and each of its sub-tabs, with the light on the real part. "About this page"
//             (helpItems: the question mark in the header, on phones a line behind the bell) opens the one of the page that is open.
//             The step is kept, so that a chapter goes on where it was left
//   news      features that this member has not seen on this kind of device, in order, each shown at its own place. One that was
//             shown does not come again; the cross leaves the rest for the next opening
//
// The words are the site's (guide-text.js), the buttons' are in guide-strings.js and follow the header's EN | KO button. What a
// member has seen is kept by guide-state.js, in the browser and on the server.
// Read-only: the page under it can't be clicked, scrolled by the user or focused (inert), so nothing is changed by accident. When it
// closes, the page goes back to where it was opened.
// Keys: → and Enter go on, ← goes back, Esc closes; Tab stays inside the panel. Look: css/guide.css (tokens, light and dark).
//
// createGuide({ chapters, news, me, state, … }) → { auto, start, open, stop, isOpen }.
// A chapter: { id, en, ko, steps, more }. id: the tab, or what it is about. en, ko: its name.
//   more:  { go, en, ko }, a second button on the last step that leads on, e.g. to a reading suggestion of Catch up
// A step: { id, go, at, alt, tight, en: { title, text }, ko: { title, text } }
//   go:    the address it opens ("#records/todo"); none: the page stays where it is
//   at:    the elements the light falls on (the visible ones are joined into one hole)
//   alt:   a visible container when none of them shows (e.g. a button hidden on phones)
//   tight: the words, not the whole box (a header tab that is 52 px tall)
//   text:  a string, or a function (phone) → string for words that differ on a phone. One language: only en.
//   No `at`, or nothing visible: no hole, and the panel is centred.
// A feature: { n, day, step: "chapter/step", en: { title, text }, ko: { … } }. n only rises; the place is that of the step.
import { t, own, say } from "./guide-strings.js";

const PHONE = "(max-width: 760px)";
const EASE = 280; // the light's and the panel's movement between steps, ms
const PAD = 6; // around what the light falls on, px
const LOADS = 4000; // so long after a step begins its page may still be growing: the place is brought into view again
const TICK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8.4 7 11.2l5-6"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';

const $ = (q, root = document) => (typeof q === "string" ? root.querySelector(q) : q);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const phone = () => matchMedia(PHONE).matches;
const easeOut = (x) => 1 - (1 - x) ** 3;
const mix = (a, b, k) => a + (b - a) * k;
const point = (r) => { const x = (r.l + r.r) / 2, y = (r.t + r.b) / 2; return { l: x, t: y, r: x, b: y }; };

/** "records/todo" → [chapter, step], or null. */
export function find(chapters, ref) {
  const [c, k] = String(ref).split("/"), chapter = chapters.find((x) => x.id === c), step = chapter && chapter.steps.find((x) => x.id === k);
  return step ? [chapter, step] : null;
}

/* ---------- finding what to spotlight ---------- */
function rectOf(el, tight) {
  if (!el || !el.isConnected || getComputedStyle(el).visibility === "hidden") return null;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2 || r.right <= 0 || r.left >= innerWidth) return null;
  if (tight) {
    const rg = document.createRange();
    rg.selectNodeContents(el);
    const w = rg.getBoundingClientRect();
    if (w.width > 2 && w.height > 2) return { l: w.left - 2, t: w.top - 3, r: w.right + 2, b: w.bottom + 3 };
  }
  return { l: r.left, t: r.top, r: r.right, b: r.bottom };
}
function union(rs) {
  rs = rs.filter(Boolean);
  if (!rs.length) return null;
  return { l: Math.min(...rs.map((r) => r.l)), t: Math.min(...rs.map((r) => r.t)), r: Math.max(...rs.map((r) => r.r)), b: Math.max(...rs.map((r) => r.b)) };
}

export function createGuide({
  chapters,
  news = [],
  me = () => null, // → { id, name } of the member, or null
  state, // guide-state.js createGuideState(): { get, save, ready }
  page = () => (location.hash.slice(1) || chapters[0].id).split("/")[0], // the chapter of the page that is open
  noAuto = [], // member ids that never get anything by itself
  app = "#app", // the page under the guide: made inert while it is open
  bar = ".bar", // the sticky header: the light never falls under it
  home = "", // the address the site opens with, where location.hash is empty: "#calendar"
  returnFocus = "#help-btn,#push-btn,#me-btn", // focus goes here when what opened the guide is gone
  menuItem = null, // "Site guide": opens the list. It may stand hidden until there is a guide
  helpItems = [], // "About this page": buttons that open the chapter of the page that is open; hidden in the same way
  blocked = () => document.documentElement.classList.contains("intro-on") || !!document.querySelector("dialog[open]"),
  // never by itself over something half written, or beside an open chat: the next opening will do
  typing = () => { const f = document.activeElement; return document.documentElement.classList.contains("chat-open") || !!(f && /^(INPUT|TEXTAREA)$/.test(f.tagName) && f.value); },
  delay = 400,
} = {}) {
  const NEWS = news.filter((x) => find(chapters, x.step)), TOP = Math.max(0, ...news.map((x) => x.n)), NO_AUTO = new Set(noAuto);
  let root = null, hole, panel, kEl, hEl, pEl, listEl, closeB, backB, nextB, goB;
  let active = false, raf = 0, t0 = 0, timer = 0, looked = false, moved = 0;
  // what is on. kind: "list" | "chapter" | "news"; steps: [step, feature]; i: the step, -1 is the first panel of the news
  let run = null, i = 0;
  let self = null; // { where, kind: "guide" | "news" } while what auto() started is on
  let from = null, cur = null, pFrom = null, pCur = null, memo = null;

  const step = () => (run.kind === "list" || i < 0 ? {} : run.steps[i][0]);

  /** The step's target: its rectangle (viewport px) and whether it sits in the header. */
  function target(s) {
    if (!s.at) return null;
    const els = s.at.map((q) => $(q));
    let r = union(els.map((el) => rectOf(el, s.tight)));
    let el = els.find((e) => rectOf(e));
    if (!r && s.alt) { el = $(s.alt); r = rectOf(el); }
    return r ? { ...r, inBar: !!(bar && el.closest(bar)) } : null;
  }
  /** Bottom of the header while it stays on screen (sticky or fixed). */
  function barBottom() {
    const b = bar && $(bar);
    if (!b || !/sticky|fixed/.test(getComputedStyle(b).position)) return 0;
    return Math.max(0, b.getBoundingClientRect().bottom);
  }

  /* ---------- panel ---------- */
  function build() {
    root = document.createElement("div");
    root.className = "guide is-off";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "guide-h");
    root.setAttribute("aria-describedby", "guide-p");
    root.innerHTML = `<div class="guide-hole none" aria-hidden="true"></div>
      <section class="guide-panel">
        <div class="guide-top"><p class="guide-k"></p><button type="button" class="guide-x">${CROSS}</button></div>
        <h2 class="guide-h" id="guide-h"></h2>
        <p class="guide-p" id="guide-p" aria-live="polite"></p>
        <ol class="guide-list" hidden></ol>
        <div class="guide-foot">
          <button type="button" class="guide-back"></button><span class="guide-gap"></span>
          <button type="button" class="guide-go" hidden></button>
          <button type="button" class="guide-next"></button>
        </div>
      </section>`;
    [hole, panel, kEl, hEl, pEl, listEl, closeB, backB, nextB, goB] = ["hole", "panel", "k", "h", "p", "list", "x", "back", "next", "go"].map((c) => $(".guide-" + c, root));
    closeB.addEventListener("click", () => stop());
    backB.addEventListener("click", back);
    nextB.addEventListener("click", next);
    goB.addEventListener("click", aside);
    listEl.addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (b) chapter(b.dataset.c, true); });
    // the page under the guide neither scrolls nor takes clicks, and the dim layer never takes focus
    const still = (e) => { if (!(panel.contains(e.target) && panel.scrollHeight > panel.clientHeight)) e.preventDefault(); };
    root.addEventListener("wheel", still, { passive: false });
    root.addEventListener("touchmove", still, { passive: false });
    root.addEventListener("pointerdown", (e) => { if (!e.target.closest("button")) e.preventDefault(); });
    document.body.appendChild(root);
  }

  /* ---------- what is on ---------- */
  const firstOpen = () => chapters.find((c) => !state.get().r.includes(c.id)) || chapters[0];
  function list(first) {
    if (chapters.length < 2) return chapter(chapters[0].id, false, first ? 0 : undefined);
    run = { kind: "list", first, steps: [] };
    show(0);
  }
  /** inList: it was chosen in the list, which comes again after it. n: the step to begin with; without it where it was left. */
  function chapter(id, inList, n) {
    const c = chapters.find((x) => x.id === id) || chapters[0], at = state.get().at[c.id] || 0;
    run = { kind: "chapter", c, inList, steps: c.steps.map((x) => [x]) };
    show(n === undefined ? (at < c.steps.length ? at : 0) : n);
  }
  function features(items) {
    run = { kind: "news", items, steps: items.map((x) => [{ ...find(chapters, x.step)[1], en: x.en, ko: x.ko }, x]) };
    show(-1);
  }
  function back() {
    if (i > 0) show(i - 1);
    else if (run.kind === "news") { if (i < 0) { if (self) state.save({ [self.where]: TOP }); stop(); } } // "Skip all"
    else if (run.inList) list();
  }
  function next() {
    if (run.kind === "list") return chapter(firstOpen().id, true);
    if (i < run.steps.length - 1) return show(i + 1);
    if (run.kind === "chapter") {
      const s = state.get(), at = { ...s.at };
      delete at[run.c.id];
      state.save({ r: [...new Set([...s.r, run.c.id])], at });
      if (run.inList) return list();
    }
    stop();
  }
  /** The second button: from a feature into the chapter of its page, from the end of a chapter to where it leads on. */
  function aside() {
    if (run.kind === "news") return chapter(find(chapters, run.steps[i][1].step)[0].id, false, 0);
    memo.hash = run.c.more.go;
    memo.y = 0;
    run.inList = false;
    next();
  }

  /** The words of what is shown. Also after a change of the language in the middle of it. */
  function speak() {
    const { kind } = run, x = step(), cover = kind === "news" && i < 0, last = i === run.steps.length - 1, s = state.get(), m = me(), ph = phone();
    kEl.textContent = kind === "list" ? t("guide.open") : cover ? t("guide.news") : `${kind === "news" ? t("guide.news") : own(run.c)} ${i + 1} / ${run.steps.length}`;
    hEl.textContent = kind === "list" ? (run.first ? t(m && m.name ? "guide.hello" : "guide.hello0", { name: m ? m.name : "" }) : t("guide.pick"))
      : cover ? t(run.items.length === 1 ? "guide.news1" : "guide.newsN", { n: run.items.length }) : own(x).title;
    pEl.textContent = kind === "list" ? t(run.first ? (ph ? "guide.firstPhone" : "guide.first") : "guide.again") : cover ? run.items.map((f) => own(f).title).join(", ") : say(own(x).text, ph);
    listEl.hidden = kind !== "list";
    if (kind === "list") {
      listEl.replaceChildren(...chapters.map((c) => {
        const li = document.createElement("li"), read = s.r.includes(c.id);
        li.innerHTML = `<button type="button"><i class="${read ? "on" : ""}">${TICK}</i><span></span><small></small></button>`;
        $("button", li).dataset.c = c.id;
        $("span", li).textContent = own(c);
        $("small", li).textContent = read ? t("guide.read") : s.at[c.id] ? `${s.at[c.id] + 1} / ${c.steps.length}` : t("guide.steps", { n: c.steps.length });
        return li;
      }));
      nextB.textContent = t(s.r.length || Object.keys(s.at).length ? "guide.more" : "guide.start");
    } else nextB.textContent = t(cover ? "guide.show" : last ? "guide.done" : "guide.next");
    root.classList.toggle("has-list", kind === "list");
    closeB.title = t("guide.close");
    closeB.setAttribute("aria-label", t("guide.close"));
    backB.textContent = t(cover ? "guide.skipAll" : "guide.back");
    backB.disabled = !(cover || i > 0 || run.inList);
    goB.hidden = !(kind === "news" && !cover) && !(kind === "chapter" && last && run.c.more);
    if (!goB.hidden) goB.textContent = kind === "news" ? t("guide.about") : own(run.c.more);
  }

  function show(n) {
    i = n;
    const x = step();
    if (x.go && location.hash !== x.go) location.replace(x.go); // no step of the browser's own way back
    if (run.kind === "chapter") { const s = state.get(); if ((s.at[run.c.id] || 0) !== n) state.save({ at: { ...s.at, [run.c.id]: n } }); }
    if (run.kind === "news" && n >= 0 && self) state.save({ [self.where]: Math.max(state.get()[self.where] || 0, run.steps[n][1].n) }); // shown is seen
    speak();
    panel.scrollTop = 0;
    from = cur && { ...cur };
    pFrom = pCur && { ...pCur };
    t0 = performance.now();
    looked = false;
    moved = 0;
    look(t0);
    nextB.focus({ preventScroll: true });
  }

  /** Brings the light's place into view, and again while its page still grows. */
  function look(now) {
    const tg = target(step());
    if (!tg || tg.inBar || (looked && (now - moved < 350 || now - t0 > LOADS))) return;
    const top = barBottom(), end = phone() ? panel.getBoundingClientRect().top : innerHeight, tall = tg.b - tg.t > end - top;
    if (looked && (tall ? tg.t >= top && tg.t < top + (end - top) * 0.5 : tg.t >= top && tg.b <= end)) return;
    looked = true;
    moved = now;
    reveal(tg);
  }

  /** Scroll the page so the target sits between the header and the panel (the sheet on phones). */
  function reveal(tg) {
    const top = barBottom() + 12;
    const bottom = (phone() ? panel.getBoundingClientRect().top : innerHeight) - 12;
    // a little more air than needed, so the next step's neighbour fits too
    const room = bottom - top, h = tg.b - tg.t, air = Math.min(16, (room - h) / 2);
    let dy = 0;
    if (h <= room) { if (tg.t < top) dy = tg.t - top - air; else if (tg.b > bottom) dy = tg.b - bottom + air; }
    else if (tg.t < top || tg.t > top + room * 0.4) dy = tg.t - top; // taller than the room: show its top part
    if (Math.abs(dy) > 1) window.scrollBy({ top: dy, behavior: reduced() ? "auto" : "smooth" });
  }

  /** Desktop: the first place next to the hole where the whole panel fits without covering it (below or above
      first, above first when the hole is in the lower half; then right, then left). If there is none, the panel sits
      at the bottom and the hole ends above it (a target as tall as the screen, like a calendar). No hole: centred. */
  function place(h, W, H) {
    const M = 16, G = 14, bw = panel.offsetWidth, bh = panel.offsetHeight;
    const cx = (v) => clamp(v, M, W - bw - M), cy = (v) => clamp(v, M, H - bh - M);
    if (!h) return { x: cx((W - bw) / 2), y: cy((H - bh) / 2), h };
    const o = { l: h.l - 8, t: h.t - 8, r: h.r + 8, b: h.b + 8 };
    const fits = ([x, y]) => x >= M && y >= M && x + bw <= W - M && y + bh <= H - M && !(x < o.r && x + bw > o.l && y < o.b && y + bh > o.t);
    const hx = (h.l + h.r) / 2, hy = (h.t + h.b) / 2;
    const below = [cx(hx - bw / 2), h.b + G], above = [cx(hx - bw / 2), h.t - G - bh];
    const right = [h.r + G, cy(hy - bh / 2)], left = [h.l - G - bw, cy(hy - bh / 2)];
    const p = (hy > H / 2 ? [above, below, right, left] : [below, above, right, left]).find(fits);
    if (p) return { x: p[0], y: p[1], h };
    const y = H - M - bh;
    if (y - G - h.t >= 40) return { x: cx(hx - bw / 2), y, h: { ...h, b: Math.min(h.b, y - G) } };
    return { x: cx((W - bw) / 2), y: cy((H - bh) / 2), h: null };
  }

  /* ---------- every frame: follow the target (it may move while the page scrolls), ease between steps ---------- */
  function frame(now) {
    if (!active) return;
    raf = requestAnimationFrame(frame);
    const W = innerWidth, H = innerHeight, ph = phone();
    look(now);
    const tg = target(step());
    let want = null;
    if (tg) {
      const top = tg.inBar ? 4 : barBottom() + 4;
      const bottom = ph ? panel.getBoundingClientRect().top - 10 : H - 4;
      want = { l: Math.max(4, tg.l - PAD), t: Math.max(top, tg.t - PAD), r: Math.min(W - 4, tg.r + PAD), b: Math.min(bottom, tg.b + PAD) };
      if (want.r - want.l < 16 || want.b - want.t < 16) want = null;
    }
    let pos = null;
    if (!ph) { const p = place(want, W, H); pos = { x: p.x, y: p.y }; want = p.h; }

    const k = reduced() ? 1 : easeOut(clamp((now - t0) / EASE, 0, 1));
    if (!from || (want && from.r - from.l < 1)) from = want ? point(want) : point({ l: 0, t: 0, r: W, b: H }); // open from the target's centre
    const goal = want || point(from); // no target: the hole closes where it was
    cur = { l: mix(from.l, goal.l, k), t: mix(from.t, goal.t, k), r: mix(from.r, goal.r, k), b: mix(from.b, goal.b, k) };
    const w = cur.r - cur.l, h = cur.b - cur.t;
    hole.style.transform = `translate(${cur.l.toFixed(1)}px,${cur.t.toFixed(1)}px)`;
    hole.style.width = `${w.toFixed(1)}px`;
    hole.style.height = `${h.toFixed(1)}px`;
    hole.style.borderRadius = `${Math.min(12, w / 2, h / 2).toFixed(1)}px`;
    hole.classList.toggle("none", w < 4 || h < 4);

    if (pos) {
      const pf = pFrom || pos;
      pCur = { x: mix(pf.x, pos.x, k), y: mix(pf.y, pos.y, k) };
      panel.style.transform = `translate(${Math.round(pCur.x)}px,${Math.round(pCur.y)}px)`;
    } else {
      pCur = null;
      panel.style.transform = "";
    }
  }


  /* ---------- keys and focus ---------- */
  function onKey(e) {
    if (!active) return;
    if (root) root.classList.add("kbd"); // Next is focused from the start; its ring shows once the keyboard is in use
    const btn = e.target instanceof Element && e.target.closest(".guide button");
    const eat = () => { e.preventDefault(); e.stopPropagation(); };
    switch (e.key) {
      case "Escape": eat(); stop(); return;
      case "ArrowRight": eat(); if (run.kind !== "list" && i < run.steps.length - 1) show(i + 1); return;
      case "ArrowLeft": eat(); if (i > 0) show(i - 1); return;
      case "Enter": if (btn) { e.stopPropagation(); return; } eat(); nextB.click(); return;
      case " ": if (btn) { e.stopPropagation(); return; } eat(); return;
      case "Tab": {
        eat();
        const f = [closeB, ...listEl.querySelectorAll("button"), backB, goB, nextB].filter((b) => !b.disabled && !b.hidden && !b.closest("[hidden]"));
        const at = f.indexOf(document.activeElement);
        f[at < 0 ? 0 : (at + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
        return;
      }
      case "ArrowUp": case "ArrowDown": if (run.kind === "list") { e.stopPropagation(); return; } eat(); return; // a long list may scroll
      case "PageUp": case "PageDown": case "Home": case "End": eat(); return;
      default: e.stopPropagation(); // the page's own shortcuts stay quiet while the guide is open
    }
  }
  function onFocus(e) {
    if (active && root && !root.contains(e.target)) nextB.focus({ preventScroll: true });
  }

  function begin(what, by = null) {
    clearTimeout(timer);
    if (active || blocked()) return;
    active = true;
    self = by;
    from = cur = pFrom = pCur = null;
    const a = $(app);
    memo = { hash: location.hash || home, y: scrollY, inert: a ? a.inert : false, back: document.activeElement };
    build();
    if (a) a.inert = true;
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("focusin", onFocus);
    what();
    raf = requestAnimationFrame(frame);
    requestAnimationFrame(() => root && root.classList.remove("is-off"));
  }

  /** Every way out ends here. */
  function stop() {
    if (!active) return;
    active = false;
    if (self && self.kind === "guide") state.save({ [self.where]: TOP }); // the guide itself has shown all there is today
    self = null;
    cancelAnimationFrame(raf);
    window.removeEventListener("keydown", onKey, true);
    document.removeEventListener("focusin", onFocus);
    const a = $(app);
    if (a) a.inert = memo.inert;
    const r = root;
    root = null;
    if (reduced()) r.remove();
    else { r.classList.add("is-off"); setTimeout(() => r.remove(), 240); }
    // back to the tab and the place the page was at (after the router has switched the tab back)
    const y = memo.y, there = () => window.scrollTo({ top: y, behavior: "auto" });
    if (memo.hash !== location.hash) {
      window.addEventListener("hashchange", () => requestAnimationFrame(there), { once: true });
      location.replace(memo.hash || "#");
    } else there();
    const shown = (el) => el && el.isConnected && el !== document.body && el.getClientRects().length;
    const f = shown(memo.back) ? memo.back : returnFocus.split(",").map((q) => $(q.trim())).find(shown);
    if (f) f.focus({ preventScroll: true });
  }

  /** By itself, for the member who is here. where: "web" is a computer, "app" the installed app. The guide once on each, later the
      features that came since; those only when the server has said what this member has seen. → true when something will start. */
  async function auto(where) {
    clearTimeout(timer);
    const m = me();
    if (!m || NO_AUTO.has(m.id) || (where !== "web" && where !== "app")) return false;
    const known = await state.ready, had = state.get()[where], items = had === null || !known ? [] : NEWS.filter((x) => x.n > had);
    if (active || (had !== null && !items.length)) return false;
    timer = setTimeout(() => {
      if (typing()) return;
      if (had === null) begin(() => list(true), { where, kind: "guide" });
      else begin(() => features(items), { where, kind: "news" });
    }, delay);
    return true;
  }

  /** The list of chapters. */
  const start = () => begin(() => list());
  /** The chapter of a page, at the sub-tab that is open; at its first view where it was left. */
  function open(id = page()) {
    const c = chapters.find((x) => x.id === id), n = c ? c.steps.findIndex((x) => x.go && x.go === location.hash) : -1;
    begin(() => chapter(id, false, n > 0 ? n : undefined));
  }

  window.addEventListener("site:lang", () => { if (active) speak(); });

  function wire(q, act) {
    const item = $(q);
    if (!item) return;
    item.hidden = false;
    item.addEventListener("click", () => {
      const d = item.closest("dialog");
      if (d && d.open) d.close();
      clearTimeout(timer);
      if (d) timer = setTimeout(act, 120); // after the sheet has closed
      else act();
    });
  }
  if (menuItem) wire(menuItem, start);
  for (const q of helpItems) wire(q, () => open());

  return { auto, start, open, stop, isOpen: () => active };
}
