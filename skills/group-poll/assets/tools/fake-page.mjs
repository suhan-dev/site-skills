// A made-up page for tests that run a part of the site itself without a browser (test-polls.mjs): elements out of HTML text, the
// selectors the site uses, events that bubble, a <dialog> whose "close" comes late, as in a browser. No layout: every box is empty.
//   const page = fakePage(html);          sets document, window, localStorage, matchMedia, … and gives
//   page.$(sel)   page.press(sel)         a click, as a pointer makes it: not on a disabled button
//   page.reload(html)                     a new page over the same localStorage (page.storage)
//   page.timers.forEach((f) => f())       time has passed: what setInterval would have called
//   page.win.dispatch("site:lang")        an event of the window
const VOID = new Set(["input", "img", "br", "path", "circle"]);
const unesc = (s) => s.replace(/&(amp|lt|gt|quot|#39);/g, (_, k) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" })[k]);
const dash = (s) => s.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());

class El {
  constructor(tag) { Object.assign(this, { tag, attrs: new Map(), kids: [], parentElement: null, on: {}, style: { setProperty() {}, removeProperty() {} }, scrollTop: 0 }); }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  hasAttribute(k) { return this.attrs.has(k); }
  removeAttribute(k) { this.attrs.delete(k); }
  toggleAttribute(k, v = !this.attrs.has(k)) { if (v) this.attrs.set(k, ""); else this.attrs.delete(k); return v; }
  get id() { return this.getAttribute("id") || ""; }
  get name() { return this.getAttribute("name") || ""; }
  get className() { return this.getAttribute("class") || ""; }
  set className(v) { this.setAttribute("class", v); }
  get classList() {
    const all = () => this.className.split(/\s+/).filter(Boolean), has = (c) => all().includes(c);
    const toggle = (c, v = !has(c)) => { this.className = [...all().filter((x) => x !== c), ...(v ? [c] : [])].join(" "); return v; };
    return { contains: has, add: (c) => toggle(c, true), remove: (c) => toggle(c, false), toggle };
  }
  get dataset() { return new Proxy(this, { get: (t, k) => t.attrs.get("data-" + dash(k)), set: (t, k, v) => { t.attrs.set("data-" + dash(k), String(v)); return true; } }); }
  get children() { return this.kids.filter((k) => k instanceof El); }
  get textContent() { return this.kids.map((k) => (k instanceof El ? k.textContent : k)).join(""); }
  set textContent(v) { this.empty(); if (v !== "") this.kids = [String(v)]; }
  set innerHTML(html) {
    this.empty();
    let at = this;
    for (const m of String(html).matchAll(/<(\/?)([a-z][a-z0-9]*)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*(\/?)>|[^<]+/gi)) {
      if (!m[2]) { at.kids.push(unesc(m[0])); continue; }
      const tag = m[2].toLowerCase();
      if (m[1]) { while (at !== this && at.tag !== tag) at = at.parentElement; if (at !== this) at = at.parentElement; continue; }
      const el = new El(tag);
      for (const [, k, , v = ""] of m[3].matchAll(/([\w-]+)(="([^"]*)")?/g)) el.attrs.set(k, unesc(v));
      el.parentElement = at;
      at.kids.push(el);
      if (!m[4] && !VOID.has(tag)) at = el;
    }
  }
  empty() { for (const k of this.children) k.parentElement = null; this.kids = []; }
  *all() { for (const k of this.children) { yield k; yield* k.all(); } }
  matches(sel) { return cut(sel, ",").some((s) => chain(this, s.trim())); }
  closest(sel) { for (let e = this; e; e = e.parentElement) if (e.matches(sel)) return e; return null; }
  querySelectorAll(sel) { return [...this.all()].filter((e) => e.matches(sel)); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  contains(x) { for (; x; x = x.parentElement) if (x === this) return true; return false; }
  addEventListener(k, f) { (this.on[k] ||= []).push(f); }
  fire(type, more = {}) { // bubbles up to the document
    let stop = false;
    const e = { type, target: this, preventDefault() {}, stopPropagation() { stop = true; }, ...more };
    for (let x = this; x && !stop; x = x.parentElement || (x === document ? null : x === document.root ? document : null)) for (const f of (x.on[type] || []).slice()) f(e);
  }
  getBoundingClientRect() { return { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 }; }
  focus() { document.activeElement = this; }
  blur() {}
  select() {}
  setPointerCapture() {}
  showModal() { if (this.open) throw new Error("already open"); this.open = true; }
  close() { if (this.open) { this.open = false; setTimeout(() => (this.on.close || []).forEach((f) => f({ target: this })), 0); } }
  get elements() { return new Proxy(this, { get: (t, k) => t.querySelector(`[name=${String(k)}]`) }); }
  get form() { return this.closest("form"); }
}
for (const k of ["hidden", "disabled"]) Object.defineProperty(El.prototype, k, { get() { return this.attrs.has(k); }, set(v) { this.toggleAttribute(k, !!v); } });
Object.defineProperty(El.prototype, "value", { get() { return this.val ?? this.getAttribute("value") ?? (this.tag === "select" ? (this.querySelector("option[selected]") || this.querySelector("option") || {}).value : "") ?? ""; }, set(v) { this.val = String(v); } });

/** A selector cut at a character that is not inside brackets. */
function cut(s, at) {
  const out = [""];
  let deep = 0;
  for (const c of s) { if ("([".includes(c)) deep++; if (")]".includes(c)) deep--; if (c === at && !deep) out.push(""); else out[out.length - 1] += c; }
  return out;
}
function chain(el, sel) { // "a>b c": from the right
  const parts = cut(sel.replace(/\s*>\s*/g, " >"), " ").filter(Boolean), last = parts.pop(), child = last.startsWith(">");
  if (!one(el, last.replace(/^>/, ""))) return false;
  if (!parts.length) return true;
  const up = parts.join(" ").replace(/ >/g, ">");
  for (let e = el.parentElement; e; e = e.parentElement) { if (chain(e, up)) return true; if (child) return false; }
  return false;
}
const one = (el, s) => [...s.matchAll(/^[a-z][\w-]*|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:="?([^"\]]*)"?)?\]|:(not|is)\(((?:[^()]|\([^()]*\))*)\)/gi)].every(([all, id, cls, k, v, pseudo, inner]) =>
  (id ? el.id === id : cls ? el.classList.contains(cls) : k ? (v === undefined ? el.hasAttribute(k) : el.getAttribute(k) === v) : pseudo ? el.matches(inner) === (pseudo === "is") : el.tag === all.toLowerCase()));

export function fakePage(html, { media = () => false } = {}) {
  // the keys are the object's own, as in a browser: Object.keys(localStorage) lists them
  const storage = Object.create({ getItem(k) { return Object.hasOwn(this, k) ? this[k] : null; }, setItem(k, v) { this[k] = String(v); }, removeItem(k) { delete this[k]; } });
  const page = { storage, timers: [] };
  const set = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  page.reload = (again) => {
    const doc = new El("#document"), root = new El("html"), body = new El("body"), win = new El("window");
    root.kids = [body]; body.parentElement = root; root.parentElement = null; doc.kids = [root];
    Object.assign(doc, { root, documentElement: root, body, activeElement: body, scrollingElement: root, visibilityState: "visible", hidden: false });
    body.innerHTML = again;
    page.timers = [];
    const D = page.Date ||= class extends Date { constructor(...a) { if (a.length) super(...a); else super(Date.now()); } }; // new Date() follows a clock set by hand
    set("Date", D); set("window", globalThis); set("document", doc); set("Element", El); set("HTMLDialogElement", El);
    set("innerWidth", 1200); set("innerHeight", 800); set("location", { hash: "", reload() {} }); set("navigator", {});
    set("matchMedia", (q) => ({ matches: media(q), addEventListener() {} }));
    set("localStorage", storage);
    set("addEventListener", win.addEventListener.bind(win));
    set("setInterval", (f) => page.timers.push(f));
    win.dispatch = (type) => (win.on[type] || []).slice().forEach((f) => f({ type }));
    Object.assign(page, { doc, win });
  };
  page.reload(html);
  page.$ = (sel) => page.doc.querySelector(sel);
  page.wait = (ms = 15) => new Promise((r) => setTimeout(r, ms));
  page.press = async (sel) => {
    const el = typeof sel === "string" ? page.$(sel) : sel;
    if (!el) throw new Error("not on the page: " + sel);
    if (el.disabled) throw new Error("cannot be pressed: " + sel);
    el.fire("pointerdown", { button: 0, clientX: 1, clientY: 1 });
    el.fire("click", { button: 0, clientX: 1, clientY: 1 });
    await page.wait();
  };
  return page;
}
