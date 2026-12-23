// Light/dark, language, the phone viewport and the strip with the clock: what every page of the site needs first.
//
// 1. Put PREPAINT (below, minified) in an inline <script> in <head>, after the theme-color metas and BEFORE the stylesheets,
//    so the theme applies before anything is drawn (no flash of the wrong one). The metas lose their media and get the colour
//    of the site's own mode.
// 2. Import this module and call initTheme({ button }) and lockPhoneZoom() once the page is up.
//
// Light or dark stays as it was last seen, on every page and at the next opening: localStorage THEME_KEY ("light" | "dark").
// The device is asked once, at the very first opening, and what it says is kept like a choice; when its own setting changes
// later (at sunset, say) the site does not. Only the button changes it. tokens.css reads <html data-theme>; its media query
// is for a page without the script.

export const THEME_KEY = "site_theme";
export const LANG_KEY = "site_lang";

// Inline this in <head> (keep the keys in sync with the two constants above). The second try{} is sheet.js
// HOME_PREPAINT: room for the home indicator under bottom sheets in the iPhone Home Screen app (tokens.css --sab). Beside it
// in <head> stands <script src="/js/still.js"></script> (nothing springs at an end).
export const PREPAINT = `(function(d,t){try{t=localStorage.getItem("site_theme")}catch(e){}if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";try{localStorage.setItem("site_theme",t)}catch(e){}}d.setAttribute("data-theme",t);var m=[].slice.call(document.querySelectorAll('meta[name="theme-color"]')),c;m.forEach(function(x){if((x.media||"").indexOf(t)>0)c=x.content});if(c)m.forEach(function(x){x.content=c;x.removeAttribute("media")});try{if(localStorage.getItem("site_lang")==="ko")d.lang="ko"}catch(e){}})(document.documentElement);
try{if((matchMedia("(display-mode: standalone)").matches||navigator.standalone===true)&&/iPhone|iPod/.test(navigator.userAgent)&&Math.max(screen.width,screen.height)>=812)document.documentElement.style.setProperty("--home","34px")}catch(e){}`;

const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

export function isDark() {
  const root = document.documentElement;
  return root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
}

// The moon/sun button: aria-pressed=true means dark. One click flips it and keeps it; the site's other open tabs follow.
export function initTheme({ button } = {}) {
  const root = document.documentElement;
  // the browser's own bars (theme-color) go with the page and not with the device; in the installed app: paintStatusBar
  const paint = () => {
    if (button) button.setAttribute("aria-pressed", String(isDark()));
    if (!standalone() && document.body) for (const m of document.querySelectorAll('meta[name="theme-color"]')) m.content = getComputedStyle(document.body).backgroundColor;
  };
  const turn = (theme) => {
    root.dataset.theme = theme;
    paint();
    window.dispatchEvent(new CustomEvent("site:theme", { detail: theme }));
  };
  if (!root.dataset.theme) { root.dataset.theme = isDark() ? "dark" : "light"; set(THEME_KEY, root.dataset.theme); } // no PREPAINT in <head>
  paint();
  if (button) button.addEventListener("click", () => { const next = isDark() ? "light" : "dark"; set(THEME_KEY, next); turn(next); });
  window.addEventListener("storage", (e) => { if (e.key === THEME_KEY && (e.newValue === "light" || e.newValue === "dark")) turn(e.newValue); });
}

// The strip with the clock and the Dynamic Island, in the installed app. The page starts below it and the system paints
// it, so it gets the colour of what is under it: the dark intro, the page, or the page as it looks behind an open sheet.
// Without the last one the strip stays bright over a dimmed page.
//
// What the system takes the colour from is not written down and has changed with iOS: the theme-color, the page's own
// background, or an element fixed to the top edge. So all three say the same while something dims the page (html.dimmed
// and .strip-edge in tokens.css; .app keeps the page's colour below). In a browser this does nothing: the strip is the
// browser's.
//
//   paintStatusBar();                                       // once, after the dialogs are in the page
//   paintStatusBar({ dims: "dialog[open],.my-scrim" });     // what dims the page on this site

/** "rgb(…)" or "rgba(…)" → [red, green, blue, opacity] */
export const rgba = (s) => { const n = (String(s).match(/[\d.]+/g) || []).map(Number); return n.length < 3 ? [0, 0, 0, 0] : [n[0], n[1], n[2], n.length > 3 ? n[3] : 1]; };
/** The colour one sees where layers lie over a page: over("rgb(255,255,255)", ["rgba(0,0,0,.28)"]) → "rgb(184, 184, 184)" */
export const over = (page, layers) => `rgb(${layers.map(rgba).reduce((c, [r, g, b, a]) => [r, g, b].map((v, i) => v * a + c[i] * (1 - a)), rgba(page).slice(0, 3)).map(Math.round).join(", ")})`;

export const DIMS = "dialog[open],.chat-scrim:not([hidden]),.rd-scrim:not([hidden]),.guide";
// the dim layer: a dialog's backdrop, the shadow around the guide's hole, or the scrim itself
const layerOf = (el) => (el.matches("dialog") ? getComputedStyle(el, "::backdrop").backgroundColor
  : el.matches(".guide") ? (getComputedStyle(el.querySelector(".guide-hole") || el).boxShadow.match(/rgba?\([^)]*\)/g) || []).pop()
  : getComputedStyle(el).backgroundColor);
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

export function paintStatusBar({ dims = DIMS, darkClass = "intro-on", darkColor = "rgb(17, 18, 22)", installed = standalone() } = {}) {
  if (!installed) return;
  const root = document.documentElement, all = (s) => [...document.querySelectorAll(s)];
  const metas = all('meta[name="theme-color"]');
  const bar = metas[0] || document.head.appendChild(document.createElement("meta"));
  bar.name = "theme-color";
  bar.removeAttribute("media");
  metas.slice(1).forEach((m) => m.remove());
  // the element at the top edge: 4 px of the same colour above every sheet, on iPhone and iPad only
  let edge = null;
  if (navigator.standalone === true && "popover" in HTMLElement.prototype) {
    edge = Object.assign(document.createElement("div"), { className: "strip-edge", popover: "manual" });
    edge.setAttribute("aria-hidden", "true");
    document.body.append(edge);
  }
  let open = []; // what dims the page, from the first opened to the last
  const paint = () => {
    root.classList.remove("dimmed"); // the page's own colour is asked for next
    const page = root.classList.contains(darkClass) ? darkColor : getComputedStyle(document.body).backgroundColor;
    const colour = over(page, open.map(layerOf));
    root.style.setProperty("--strip", colour);
    root.classList.toggle("dimmed", open.length > 0);
    bar.content = colour;
    if (!edge) return;
    if (edge.matches(":popover-open")) edge.hidePopover();
    if (open.length) edge.showPopover(); // again each time: what opened last lies on top
  };
  const look = () => {
    const now = all(dims);
    if (now.length === open.length && now.every((el) => open.includes(el))) return;
    open = [...open.filter((el) => now.includes(el)), ...now.filter((el) => !open.includes(el))];
    paint();
  };
  new MutationObserver(look).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open", "hidden"] });
  new MutationObserver(look).observe(document.body, { childList: true });
  const looks = () => `${root.dataset.theme || ""} ${root.classList.contains(darkClass)}`;
  let was = looks();
  new MutationObserver(() => { if (looks() !== was) { was = looks(); paint(); } }).observe(root, { attributes: true, attributeFilter: ["class", "data-theme"] });
  look();
  paint();
}

// A phone held upright does not zoom (no pinch, no double tap): the layout is made for its width. iOS ignores
// user-scalable, so pinches are also stopped at gesturestart; components.css sets touch-action. Landscape and wider
// screens keep zoom for accessibility.
export function lockPhoneZoom() {
  const m = document.querySelector('meta[name="viewport"]');
  if (!m) return;
  const q = matchMedia("(max-width:760px) and (orientation:portrait)");
  const base = "width=device-width,initial-scale=1";
  const apply = () => m.setAttribute("content", q.matches ? base + ",maximum-scale=1,user-scalable=no" : base);
  apply();
  q.addEventListener("change", apply);
  document.addEventListener("gesturestart", (e) => { if (q.matches) e.preventDefault(); }, { passive: false });
}

export const getPref = get;
export const setPref = set;
