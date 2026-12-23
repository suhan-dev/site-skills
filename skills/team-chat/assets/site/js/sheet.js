// Dialogs, and the bottom sheets they become on phones: the page behind stays still on every screen, and nothing closes
// unless somebody means it: the cross, Esc, a press that begins and ends outside, a pull down on a phone.
//
// Every <dialog class="dlg"> becomes a bottom sheet at <= 760 px (components.css). The team chat is a sheet too, but
// not a <dialog> (it stays open beside the page on a laptop), so it calls lockPage / pullToClose itself.
//
//   import { sheetDialogs } from "./sheet.js";
//   sheetDialogs();               // once, after the dialogs are in the page
//
// Two attributes a page sets by itself:
//   data-keep     on the dialog, while something typed or marked is not saved: neither a press outside nor a pull closes it
//   data-nopull   on a part of a sheet where a finger draws or scrolls (a poll's grid): no pull starts there
//
// Why each piece exists is in references/mobile.md §2 and §3.

export const PHONE_Q = "(max-width: 760px)";

// In <head>, with the theme's pre-paint script (theme.js PREPAINT already contains it). The iPhone Home Screen app
// runs under the home indicator, but env(safe-area-inset-bottom) stays 0 there because the page does not use
// viewport-fit=cover. --home gives the sheets' last row room for the indicator (tokens.css: --sab).
// Safari, iPads and phones with a home button: nothing is set.
export const HOME_PREPAINT = `try{if((matchMedia("(display-mode: standalone)").matches||navigator.standalone===true)&&/iPhone|iPod/.test(navigator.userAgent)&&Math.max(screen.width,screen.height)>=812)document.documentElement.style.setProperty("--home","34px")}catch(e){}`;

/* ---------- hold the page behind a dialog or a sheet ---------- */
// overflow:hidden on <html> (html.locked, tokens.css) is not enough: iPhone Safari and the Home Screen app still
// scroll the page under a finger. So every touchmove is stopped too, unless it scrolls something inside the sheet
// that still has room to move that way. Counted, so two sheets can overlap (a dialog over the chat).
// Chosen over body{position:fixed}, which jumps the page to the top and moves the sticky header.
let locks = 0, lastY = 0, lastX = 0;
const canScroll = (el, dy, dx) => {
  for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (el.matches("input,textarea,select")) return true; // the caret and text selection
    const s = getComputedStyle(el);
    if (Math.abs(dx) > Math.abs(dy)) {
      if (/(auto|scroll)/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1) return true;
      continue;
    }
    if (/(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1) {
      if (dy > 0 && el.scrollTop <= 0) return false; // at the top, pulled down: nothing to scroll here
      if (dy < 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 1) return false; // at the bottom
      return true;
    }
  }
  return false;
};
function touchStart(e) { if (e.touches.length === 1) { lastY = e.touches[0].clientY; lastX = e.touches[0].clientX; } }
function touchMove(e) {
  if (e.touches.length !== 1) return; // two fingers: leave pinch alone (lockPhoneZoom decides about zoom)
  const t = e.touches[0], dy = t.clientY - lastY, dx = t.clientX - lastX;
  lastY = t.clientY; lastX = t.clientX;
  const el = e.target instanceof Element ? e.target : e.target.parentElement;
  if (!canScroll(el, dy, dx) && e.cancelable) e.preventDefault();
}
export function lockPage() {
  if (locks++) return;
  const root = document.documentElement, bar = innerWidth - root.clientWidth;
  // a computer whose scrollbar takes room (Windows, a Mac with a mouse): the room stays, so nothing moves sideways
  root.style.setProperty("--sbar", `${Math.max(0, bar)}px`);
  root.classList.toggle("sbar", bar > 0);
  root.classList.add("locked");
  document.addEventListener("touchstart", touchStart, { passive: true, capture: true });
  document.addEventListener("touchmove", touchMove, { passive: false, capture: true });
}
export function unlockPage() {
  if (!locks || --locks) return;
  document.documentElement.classList.remove("locked", "sbar");
  document.removeEventListener("touchstart", touchStart, { capture: true });
  document.removeEventListener("touchmove", touchMove, { capture: true });
}

/* ---------- a press outside ---------- */
// A press on the dimmed page closes a dialog only when it begins and ends there. A drag that begins inside (marking free
// times, selecting the words of a title) and is let go outside also makes a click whose target is the dialog, the one
// element that holds both ends; with a plain "click on the dialog closes it" such a drag closed the window in the
// middle of the work. While what was written is not saved (data-keep) a press outside only puts the keyboard away.
export function closeOutside(d, close = () => d.close()) {
  let began = false;
  const outside = (e) => {
    if (e.target !== d) return false;
    const r = d.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  d.addEventListener("pointerdown", (e) => { began = outside(e); });
  d.addEventListener("click", (e) => {
    const both = began && outside(e);
    began = false;
    if (!both) return;
    if (d.hasAttribute("data-keep")) { const f = document.activeElement; if (f && d.contains(f)) f.blur(); return; }
    close();
  });
}

/* ---------- pull down to close ---------- */
// As on iPhone: from the sheet's top bar, or from anywhere when what is under the finger is scrolled to the top.
// The gesture is decided after 8 px: down only (up or sideways is a scroll), never while text is selected (the finger
// is moving a selection handle), never from inside a text field. Past 110 px, or a flick (> 36 px at > 0.55 px/ms,
// timed with event.timeStamp), closes; less springs back. No half-height state: a sheet is open or closed.
export function pullToClose(sheet, { scroller, close }) {
  let y0 = 0, x0 = 0, t0 = 0, dy = 0, on = false, decided = false;
  const ease = "transform .26s cubic-bezier(.2,.8,.2,1)";
  sheet.addEventListener("touchstart", (e) => {
    on = false;
    if (!matchMedia(PHONE_Q).matches || e.touches.length !== 1 || sheet.hasAttribute("data-keep")) return;
    const tg = e.target;
    if (tg.closest("input,textarea,select,[contenteditable],[data-nopull]")) return;
    const sc = scroller ? scroller() : sheet;
    if (sc && sc.contains(tg) && sc.scrollTop > 0) return;
    if (sc !== sheet && sheet.scrollTop > 0) return;
    on = true; decided = false; dy = 0;
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; t0 = e.timeStamp;
  }, { passive: true });
  sheet.addEventListener("touchmove", (e) => {
    if (!on) return;
    const d = e.touches[0].clientY - y0, dx = e.touches[0].clientX - x0;
    if (!decided) {
      if (Math.abs(d) < 8 && Math.abs(dx) < 8) return;
      decided = true;
      if (d <= 0 || Math.abs(dx) > Math.abs(d)) { on = false; return; } // up or sideways: not a pull
      const sel = getSelection();
      if (sel && !sel.isCollapsed) { on = false; return; }
    }
    dy = Math.max(0, d);
    if (e.cancelable) e.preventDefault();
    sheet.style.transition = "none";
    sheet.style.transform = `translateY(${dy}px)`;
  }, { passive: false });
  const end = (e) => {
    if (!on) return;
    on = false;
    if (!decided) return;
    const v = dy / Math.max(1, e.timeStamp - t0); // px per ms
    if (dy > 110 || (dy > 36 && v > 0.55)) {
      sheet.style.transition = ease;
      sheet.style.transform = "translateY(100%)";
      setTimeout(() => { close(); sheet.style.transition = ""; sheet.style.transform = ""; }, 240);
    } else {
      sheet.style.transition = ease;
      sheet.style.transform = "";
      setTimeout(() => { sheet.style.transition = ""; }, 280);
    }
  };
  sheet.addEventListener("touchend", end);
  sheet.addEventListener("touchcancel", end);
}

/* ---------- every dialog.dlg ---------- */
// While a dialog is open the page behind it is held, on a computer too: a wheel over the dimmed part scrolled the page
// under the window. Safe to call twice: a dialog is wired once. A dialog added later is wired by another call.
export function sheetDialogs(selector = "dialog.dlg") {
  document.querySelectorAll(selector).forEach((d) => {
    if (d.dataset.sheet) return;
    d.dataset.sheet = "1";
    let held = false;
    const sync = () => {
      if (d.open && !held) { held = true; lockPage(); } else if (!d.open && held) { held = false; unlockPage(); }
    };
    new MutationObserver(sync).observe(d, { attributes: true, attributeFilter: ["open"] });
    d.addEventListener("close", sync);
    closeOutside(d);
    pullToClose(d, { close: () => d.close() });
    sync();
  });
}
