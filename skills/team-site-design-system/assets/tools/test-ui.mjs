#!/usr/bin/env node
// How the page and its windows behave under a finger and a mouse, without a browser: still.js, sheet.js and theme.js run
// against a few stand-in elements. Needs nothing but node 20.   node tools/test-ui.mjs
let pass = 0, failed = 0;
const eq = (a, b, name) => { const ok = JSON.stringify(a) === JSON.stringify(b); ok ? pass++ : failed++; if (!ok) console.log(`✗ ${name}\n    got  ${JSON.stringify(a)}\n    want ${JSON.stringify(b)}`); };

/* ---------- stand-ins for the few parts of the DOM that are used ---------- */
const classes = () => { const s = new Set(); return { add: (...c) => c.forEach((x) => s.add(x)), remove: (...c) => c.forEach((x) => s.delete(x)), contains: (c) => s.has(c), toggle: (c, on = !s.has(c)) => (on ? s.add(c) : s.delete(c), on), get all() { return [...s]; } }; };
class El extends EventTarget {
  constructor({ parent = null, h = 0, view = 0, top = 0, css = {}, tag = "div", rect = null } = {}) {
    super();
    Object.assign(this, { parentElement: parent, scrollHeight: h, clientHeight: view, scrollTop: top, scrollLeft: 0, scrollWidth: 0, clientWidth: 1000, css, tag, rect, dataset: {}, attrs: new Set(), classList: classes(), open: false,
      style: { setProperty() {}, transform: "", transition: "" } });
  }
  matches(sel) { return sel.split(",").some((s) => s.trim() === this.tag); }
  closest(sel) { for (let e = this; e; e = e.parentElement) if (sel.split(",").some((s) => { s = s.trim(); return s === e.tag || (s.startsWith("[") && e.attrs.has(s.slice(1, -1))); })) return e; return null; }
  contains(o) { for (; o; o = o.parentElement) if (o === this) return true; return false; }
  hasAttribute(a) { return this.attrs.has(a); }
  getBoundingClientRect() { return this.rect || { left: 0, right: 0, top: 0, bottom: 0 }; }
  scrollTo(x, y) { this.scrollTop = typeof x === "object" ? x.top ?? this.scrollTop : y; this.dispatchEvent(new Event("scroll")); }
  scrollBy(o) { this.scrollTo({ top: this.scrollTop + o.top }); }
  close() { this.open = false; }
}
const html = new El({ tag: "html", h: 800, view: 800 }), body = new El({ tag: "body", parent: html, h: 3000, view: 800 });
globalThis.window = globalThis;
const winEvents = new EventTarget();
for (const k of ["addEventListener", "removeEventListener", "dispatchEvent"]) globalThis[k] = winEvents[k].bind(winEvents);
globalThis.Element = El;
globalThis.scrollTo = () => {}; // the window's own
globalThis.innerWidth = 1015;
globalThis.getSelection = () => ({ isCollapsed: true });
globalThis.getComputedStyle = (el) => ({ overflowY: "visible", overflowX: "visible", overscrollBehaviorY: "auto", ...el.css });
globalThis.matchMedia = () => ({ matches: true, addEventListener() {} });
const doc = new EventTarget();
globalThis.document = Object.assign(doc, { documentElement: html, body, activeElement: null, scrollingElement: html, querySelector: () => null, querySelectorAll: () => [] });
const touch = (type, el, x, y, t = 0) => { const e = new Event(type, { cancelable: true, bubbles: true }); Object.defineProperties(e, { target: { value: el }, touches: { value: [{ clientX: x, clientY: y }] }, timeStamp: { value: t } }); return e; };

const W = await import("../sheet.js");
const T = await import("../theme.js");

/* ---------- nothing springs (still.js) ---------- */
// it is a classic script: it runs once here, as in <head> of a touch device
await import("../still.js");
body.scrollTop = 0;
eq([html.classList.contains("still"), document.scrollingElement === body], [true, true], "on a touch device <body> is what scrolls, and the styles know it");
let heard = 0;
window.addEventListener("scroll", () => heard++);
window.scrollTo(0, 500);
eq([body.scrollTop, window.scrollY, window.pageYOffset], [500, 500, 500], "scrollTo() moves <body>, scrollY tells where it is");
window.scrollBy(0, 40);
window.scrollTo({ top: 120, behavior: "auto" });
eq(window.scrollY, 120, "scrollTo({ top }) and scrollBy() too");
const told = (el) => { const e = new Event("scroll"); Object.defineProperty(e, "target", { value: el }); document.dispatchEvent(e); };
told(body);
eq(heard, 1, "the window hears the page scroll");
const hair = new El({ h: 301, view: 300, top: 1 }), long = new El({ h: 900, view: 300, top: 40 });
told(hair); told(long);
eq([heard, hair.scrollTop, long.scrollTop], [1, 0, 40], "a list does not count as the page; one that would move by a hair stays, a long one scrolls");

const area = (o, css) => new El({ parent: body, h: 900, view: 300, css: { overflowY: "auto", overscrollBehaviorY: "none", ...css }, ...o });
const inside = (a, tag) => new El({ parent: a, tag });
let clock = 0;
const drag = (el, from, ...to) => { document.dispatchEvent(touch("touchstart", el, 100, from, clock)); let stopped = false; for (const y of to) { const m = touch("touchmove", el, 100, y, clock += 16); document.dispatchEvent(m); stopped = m.defaultPrevented; } return stopped; };
window.scrollTo(0, 0);
eq(drag(inside(body), 100, 140), true, "a finger that pulls the page at its top is stopped");
eq(drag(inside(body), 140, 100), false, "a finger that scrolls it is not");
eq(drag(inside(body), 100, 102), false, "nor one that only trembles");
eq(drag(inside(body, 'input[type="range"]'), 100, 140), false, "a slider keeps its drag");
window.scrollTo(0, 2200);
eq([drag(inside(body), 140, 100), drag(inside(body), 100, 140)], [true, false], "at the page's end it is the other way round");
eq(drag(inside(area({ top: 600 })), 100, 60), true, "a list at its end, pushed on: stopped");
window.scrollTo(0, 800);
eq(drag(inside(area({ top: 600 })), 100, 60), true, "also where the page has room: it does not take over");
eq(window.scrollY, 800, "and stays where it was");
eq(drag(inside(area({ top: 200 })), 100, 60), false, "in the middle the list scrolls");
eq(drag(inside(area({ top: 600 }, { overscrollBehaviorY: "auto" })), 100, 60), false, "one that keeps nothing to itself lets the page go on");
eq(drag(inside(area({ h: 300 })), 100, 60), false, "a list whose content fits is no scroll area: the page scrolls");
// the hours of the calendar fill a phone's screen while the page goes on below them (data-on)
const hours = area({ top: 200 });
hours.toggle = {};
hours.setAttribute = (k, v) => (hours.toggle[k] = v);
document.querySelectorAll = (q) => (q === "[data-on]" ? [hours] : []);
const to = (y, page = window.scrollY) => { hours.scrollTop = y; body.scrollTop = page; told(hours); return hours.toggle["data-on"]; };
const lift = (type) => { const e = new Event(type); Object.defineProperties(e, { target: { value: inside(hours) }, touches: { value: type === "touchstart" ? [{ clientX: 100, clientY: 100 }] : [] } }); document.dispatchEvent(e); return hours.toggle["data-on"]; };
lift("touchend");
eq([to(0, 0), to(200, 0), to(600, 0)], ["", "", "go"], "at its top with the page at the top, and in the middle, it keeps to itself; at its end, with the page going on below, it is let go");
eq([to(599.4, 0), to(300, 0)], ["go", ""], "half a pixel before the end counts as the end, and it is taken back as soon as it leaves it");
lift("touchstart");
eq(to(600, 0), "", "a finger that brings it to its end is not let go under way: the end would spring");
eq(lift("touchend"), "go", "once it is lifted the next pull goes on");
lift("touchstart");
eq(to(300, 0), "", "a finger that leaves the end takes it back at once");
lift("touchcancel");
eq([to(0, 250), to(600, 2200)], ["go", ""], "at its top with the page scrolled down it goes back up; at the page's own end nothing is left to hand on");
document.querySelectorAll = () => [];

// a mouse over a list
const over = (el) => { const e = new Event("pointerover"); Object.defineProperty(e, "target", { value: el }); document.dispatchEvent(e); };
const list = (o) => { const el = area(o); el.toggleAttribute = (k, on) => (on ? el.attrs.add(k) : el.attrs.delete(k)); el.nodeType = 1; return el; };
const short = list({ h: 300 }), tall = list({}), word = inside(short);
word.nodeType = 1;
over(word); over(tall);
eq([short.hasAttribute("data-fits"), tall.hasAttribute("data-fits"), word.hasAttribute("data-fits")], [true, false, false], "a list that fits hands the wheel on to the page, a longer one keeps it");
window.scrollTo(0, 2200);
html.classList.add("fits");
window.scrollTo(0, 100);
eq(drag(inside(body), 140, 100), true, "a page that fits cannot be dragged");
html.classList.remove("fits");
window.scrollTo(0, 0);

/* ---------- a press outside closes, a drag that ends outside does not (sheet.js) ---------- */
const mouse = (type, el, x, y) => { const e = new Event(type); Object.defineProperties(e, { target: { value: el }, clientX: { value: x }, clientY: { value: y } }); return e; };
const make = () => { const d = new El({ tag: "dialog", rect: { left: 100, right: 500, top: 100, bottom: 400 } }); d.open = true; W.closeOutside(d); d.send = (type, el, x, y) => { const e = mouse(type, el, x, y); d.dispatchEvent(e); }; return d; };
let d = make(), cell = new El({ parent: d });
d.send("pointerdown", d, 20, 20); d.send("click", d, 22, 21);
eq(d.open, false, "a press that begins and ends outside closes");
d = make(); cell = new El({ parent: d });
d.send("pointerdown", cell, 300, 200); d.send("click", d, 620, 200);
eq(d.open, true, "a drag from a field to the outside does not (its click has the dialog as target)");
d.send("pointerdown", d, 20, 20); d.send("click", d, 300, 105);
eq(d.open, true, "nor a press that begins outside and ends inside");
d.send("pointerdown", d, 300, 102); d.send("click", d, 300, 102);
eq(d.open, true, "nor a press on the dialog's own padding");
d.attrs.add("data-keep");
let blurred = 0;
document.activeElement = Object.assign(new El({ parent: d }), { blur: () => blurred++ });
d.send("pointerdown", d, 20, 20); d.send("click", d, 20, 20);
eq([d.open, blurred], [true, 1], "while something is not saved (data-keep) a press outside only puts the keyboard away");
document.activeElement = null;

/* ---------- pull a sheet down ---------- */
globalThis.setTimeout = (f) => { f(); return 0; };
const pull = (from, moves, { t = 400, keep = false, top = 0, on = "div" } = {}) => {
  let closed = 0;
  const s = new El({ tag: "dialog", top }), tg = new El({ parent: s, tag: on });
  if (keep) s.attrs.add("data-keep");
  if (on === "slots") tg.attrs.add("data-nopull");
  W.pullToClose(s, { close: () => closed++ });
  s.dispatchEvent(touch("touchstart", tg, 50, from, 0));
  for (const y of moves) s.dispatchEvent(touch("touchmove", tg, 50, y, t));
  const e = touch("touchend", tg, 50, moves.at(-1), t);
  s.dispatchEvent(e);
  return closed;
};
eq(pull(100, [120, 180, 230]), 1, "pulled 130 px: closes");
eq(pull(100, [120, 150]), 0, "pulled 50 px slowly: springs back");
eq(pull(100, [120, 150], { t: 60 }), 1, "a flick of 50 px: closes");
eq(pull(100, [80, 230]), 0, "a drag that began upwards is a scroll");
eq(pull(100, [150, 260], { top: 40 }), 0, "a sheet that is scrolled down scrolls first");
eq(pull(100, [150, 260], { on: "textarea" }), 0, "never from a text field");
eq(pull(100, [150, 260], { on: "slots" }), 0, "never from a part that is drawn on with the finger (data-nopull)");
eq(pull(100, [150, 260], { keep: true }), 0, "never while something is not saved");

/* ---------- the page behind ---------- */
html.clientWidth = 1000;
W.lockPage(); W.lockPage();
eq([html.classList.contains("locked"), html.classList.contains("sbar")], [true, true], "locked, and the scrollbar's 15 px stay");
W.unlockPage();
eq(html.classList.contains("locked"), true, "two windows: still locked after one closes");
W.unlockPage();
eq(html.classList.contains("locked"), false, "free again after both");
W.unlockPage();
W.lockPage();
eq(html.classList.contains("locked"), true, "one unlock too many does no harm");
W.unlockPage();

/* ---------- light or dark (theme.js) ---------- */
{
  let device = "light", kept = {}, blocked = false; // the device's own setting, localStorage, and whether that is closed
  const real = globalThis.matchMedia;
  globalThis.matchMedia = (q) => ({ matches: q.includes("dark") ? device === "dark" : false, addEventListener() {} });
  globalThis.localStorage = { getItem: (k) => { if (blocked) throw new Error("blocked"); return k in kept ? kept[k] : null; }, setItem: (k, v) => { if (blocked) throw new Error("blocked"); kept[k] = v; } };
  html.setAttribute = (k, v) => { html.dataset[k.slice(5)] = v; };
  const button = Object.assign(new El({ tag: "button" }), { setAttribute(k, v) { this[k] = v; } });
  const open = () => { delete html.dataset.theme; new Function(T.PREPAINT)(); return html.dataset.theme; }; // a new page
  eq([open(), kept.site_theme], ["light", "light"], "the first opening looks like the device, and that is kept");
  device = "dark";
  eq([open(), kept.site_theme], ["light", "light"], "the device turns dark: the site stays light, also at the next opening");
  T.initTheme({ button });
  button.dispatchEvent(new Event("click"));
  eq([html.dataset.theme, kept.site_theme, button["aria-pressed"]], ["dark", "dark", "true"], "the button turns it");
  device = "light";
  eq(open(), "dark", "left dark, it opens dark, whatever the device says");
  button.dispatchEvent(new Event("click"));
  device = "dark";
  eq(open(), "light", "left light, it opens light");
  const other = (key, newValue) => window.dispatchEvent(Object.assign(new Event("storage"), { key, newValue }));
  other("site_theme", "dark");
  eq(html.dataset.theme, "dark", "turned in another tab: this one follows");
  other("site_theme", null);
  eq(html.dataset.theme, "dark", "a cleared storage changes nothing on the screen");
  kept = { site_theme: "purple" };
  device = "light";
  eq([open(), kept.site_theme], ["light", "light"], "nonsense counts as nothing");
  blocked = true;
  device = "dark";
  eq(open(), "dark", "with the storage closed it looks like the device, and the page still opens");
  blocked = false;
  kept = {};
  delete html.dataset.theme;
  T.initTheme({ button });
  eq([html.dataset.theme, kept.site_theme], ["dark", "dark"], "a page without the script in its head keeps it as well");
  globalThis.matchMedia = real;
  html.dataset.theme = "light";
}

/* ---------- the place in each tab (places.js) ---------- */
{
  const { createPlaces } = await import("../places.js"), p = createPlaces(["refs"]);
  eq(p.of("theory", "theory"), 0, "a tab that was never open starts at its top");
  p.leave("theory", "theory/a/2", 812.4);
  eq([p.of("theory", "theory/a/2"), p.of("theory", "theory"), p.of("theory", "theory/b")], [812, 812, 0], "it opens where it was left, and at the top when it shows something else");
  p.leave("refs", "refs/papers", 300);
  eq([p.of("refs", "refs"), p.of("refs", "refs/papers")], [0, 300], "a tab whose bare address opens its first view starts that at the top");
  p.leave("theory", "theory/a/2", -40);
  eq(p.of("theory", "theory/a/2"), 0, "never above the page");
  p.leave("theory", "theory/a/2", 90);
  p.forget();
  eq(p.of("theory", "theory/a/2"), 0, "another language: every tab starts at its top");
}

/* ---------- the strip with the clock (theme.js) ---------- */
eq(T.rgba("rgba(0, 0, 0, 0.28)"), [0, 0, 0, 0.28], "rgba()");
eq(T.rgba("transparent"), [0, 0, 0, 0], "no colour");
eq(T.over("rgb(255, 255, 255)", ["rgba(0, 0, 0, 0.28)"]), "rgb(184, 184, 184)", "a white page under a sheet");
eq(T.over("rgb(28, 28, 30)", ["rgba(0, 0, 0, 0.28)", "rgba(0, 0, 0, 0.28)"]), "rgb(15, 15, 16)", "a dark page under two");
eq(T.PREPAINT.includes(W.HOME_PREPAINT) && T.PREPAINT.includes(T.THEME_KEY) && T.PREPAINT.includes(T.LANG_KEY), true, "the pre-paint script holds all its parts");
eq((() => { try { new Function(T.PREPAINT); return true; } catch { return false; } })(), true, "and is valid");

console.log(failed ? `✗ ${failed} failed, ${pass} passed` : `✓ all ${pass} interface tests passed`);
process.exit(failed ? 1 : 0);
