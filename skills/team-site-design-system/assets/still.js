/* Nothing springs, and nothing scrolls that fits: the page stops dead at its top and its bottom, and so does every list,
 * sheet and panel in it. A classic script in <head>, before the stylesheets and the first paint, on every page:
 *
 *   <script src="/js/still.js"></script>
 *
 * It needs no call, and the rest of the site needs to know nothing of it.
 *
 * Why it takes more than one line of CSS
 *   overscroll-behavior:none on <html> stops the spring of a trackpad, and of a phone's browser. In an app on an iPhone's
 *   Home Screen the window keeps springing: a finger that pulls at an end can be stopped by a script, but after a flick
 *   the finger is gone, and the momentum still runs over the end. The page itself lies in a scroll view of the system,
 *   which a page cannot speak to. An element with a scroll of its own does obey the property, momentum included (iOS 16
 *   and later). So on touch devices the window does not scroll at all: <body> does (tokens.css, html.still). The header
 *   stays where it is, because it is sticky inside <body>.
 *
 * What the rest of the code sees
 *   scrollY, scrollTo(), scrollBy(), document.scrollingElement and the window's "scroll" event speak of <body> there, and
 *   of the window on a computer. Only the height of what scrolls is asked for differently: write
 *   document.scrollingElement.scrollHeight, never document.documentElement.scrollHeight (that one is the screen's).
 *
 * For a scroll area
 *   overscroll-behavior:none         a list, a sheet, a panel, a chat, a column beside the text. While it has something to
 *                                    scroll it keeps the wheel to itself; one that fits hands it on to the page (data-fits,
 *                                    set here, tokens.css)
 *   overscroll-behavior-x:none       what scrolls sideways only (a wide table, a row of tabs); up and down stay the page's
 *   data-on                          an area that fills the screen while the page goes on below it (the hours of the week
 *                                    calendar on a phone): while it stands at an end, and the page has room that way, it is let
 *                                    go (data-on="go", tokens.css), and the next pull there moves the page. Only between two
 *                                    touches: let go under the finger that is still down, the end would spring.
 *
 * What is lost on touch devices: a tap on the iPhone's clock no longer jumps to the top, and a reload does not bring back
 * the place (a page that keeps its place does it by itself). How it feels under a finger only a phone can show.
 */
(function () {
  "use strict";
  var w = window, d = document, root = d.documentElement, touch = false;
  try { touch = w.matchMedia("(pointer: coarse)").matches; } catch (e) { /* an old browser: the window scrolls */ }
  var page = function () { return (touch && d.body) || d.scrollingElement || root; };

  /* ---------- touch devices: <body> scrolls ---------- */
  if (touch) {
    var to = function (by) {
      return function (a, b) {
        var o = a && typeof a === "object" ? a : { left: a, top: b }, el = d.body || root;
        if (el[by]) el[by](o); else if (by === "scrollTo") el.scrollTop = o.top; else el.scrollTop += o.top;
      };
    };
    var back = w.scrollTo.bind(w); // the window's own
    root.classList.add("still");
    ["scrollY", "pageYOffset"].forEach(function (k) { Object.defineProperty(w, k, { configurable: true, get: function () { return (d.body || root).scrollTop; } }); });
    w.scrollTo = w.scroll = to("scrollTo");
    w.scrollBy = to("scrollBy");
    Object.defineProperty(d, "scrollingElement", { configurable: true, get: function () { return d.body || root; } });
    // an element's scroll does not bubble: say it for the window
    d.addEventListener("scroll", function (e) { if (e.target === d.body) w.dispatchEvent(new Event("scroll")); }, { capture: true, passive: true });
    // an iPhone moves the window all the same, to show the field that is typed in: put it back when the keyboard goes
    d.addEventListener("focusout", function () {
      setTimeout(function () { if (root.scrollTop && !/^(INPUT|TEXTAREA|SELECT)$/.test((d.activeElement || {}).tagName)) back(0, 0); }, 120);
    });
  }

  /* ---------- everywhere: what fits does not scroll ---------- */
  // The page fits when it is taller than the screen by no more than the empty room under its last line (html.fits).
  function look() {
    var s = page(), main = d.querySelector(".main,.rd-main"), over = s.scrollHeight - s.clientHeight;
    var room = main ? parseFloat(getComputedStyle(main).paddingBottom) || 0 : 0;
    var is = over > 0 && over <= Math.max(room, 2); // 2: a height that is not a whole number of pixels
    if (is === root.classList.contains("fits")) return;
    root.classList.toggle("fits", is);
    if (is) s.scrollTop = 0;
  }
  d.addEventListener("DOMContentLoaded", function () {
    var box = d.querySelector(".app,.main,.rd-main");
    if (!box || !w.ResizeObserver) return;
    new ResizeObserver(look).observe(box);
    w.addEventListener("resize", look);
  });
  // an area that would move by a hair, because its height is not a whole number of pixels, stays where it is
  d.addEventListener("scroll", function (e) {
    var el = e.target;
    if (el === d || el === d.body || el === root || !el.style) return;
    if (el.scrollTop && el.scrollHeight - el.clientHeight <= 2) el.scrollTop = 0;
    if (el.scrollLeft && el.scrollWidth - el.clientWidth <= 2) el.scrollLeft = 0;
  }, { capture: true, passive: true });

  // a list keeps the wheel to itself while it has something to scroll; one that fits hands it on to the page
  var lists = new WeakMap(); // element → does it scroll up and down by its styles?
  d.addEventListener("pointerover", function (e) {
    for (var el = e.target; el && el !== d.body && el !== root && el.nodeType === 1; el = el.parentElement) {
      if (!lists.has(el)) lists.set(el, /(auto|scroll)/.test(getComputedStyle(el).overflowY));
      if (lists.get(el)) el.toggleAttribute("data-fits", el.scrollHeight - el.clientHeight <= 2);
    }
  }, { capture: true, passive: true });

  /* ---------- the finger ---------- */
  // Also for iOS before 16: a drag that could only pull at an end is cancelled, move by move. Left alone: sideways drags,
  // two fingers, the field being typed in, a slider, selected text, a zoomed-in page. The first few pixels do not count,
  // so a finger that trembles before it scrolls is not stopped. While a sheet is open sheet.js lockPage() does this.
  var TREMBLE = 4, at = null;
  function pageRoom(dy) { // can the page itself still move this way? dy: the finger's way, down is positive
    if (root.classList.contains("fits")) return false;
    var p = page();
    return dy > 0 ? p.scrollTop > 0.5 : p.scrollTop + p.clientHeight < p.scrollHeight - 1;
  }
  function onlyPulls(el, dy) {
    for (; el && el !== d.body && el !== root; el = el.parentElement) {
      var s = getComputedStyle(el);
      if (!/(auto|scroll)/.test(s.overflowY) || el.scrollHeight <= el.clientHeight + 1) continue;
      if (dy > 0 ? el.scrollTop > 0.5 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return false; // it has room
      if (s.overscrollBehaviorY !== "auto") return true;                                                     // it keeps to itself
    }
    return !pageRoom(dy);
  }
  d.addEventListener("touchstart", function (e) {
    at = null;
    if (e.touches.length !== 1 || (w.visualViewport && w.visualViewport.scale > 1.01)) return;
    var el = e.target.closest ? e.target : e.target.parentElement, sel = w.getSelection && w.getSelection();
    if (!el || el.closest('input[type="range"]') || (el === d.activeElement && el.matches("input,textarea")) || (sel && !sel.isCollapsed)) return;
    at = { x: e.touches[0].clientX, y: e.touches[0].clientY, el: el, moved: false };
  }, { passive: true, capture: true });
  d.addEventListener("touchmove", function (e) {
    if (!at || root.classList.contains("locked")) return;
    if (e.touches.length !== 1) { at = null; return; }
    var x = e.touches[0].clientX, y = e.touches[0].clientY, dx = x - at.x, dy = y - at.y;
    if (!at.moved && Math.sqrt(dx * dx + dy * dy) < TREMBLE) return;
    at.x = x; at.y = y; at.moved = true;
    if (!dy || Math.abs(dy) < Math.abs(dx) || !e.cancelable || !onlyPulls(at.el, dy)) return;
    e.preventDefault();
  }, { passive: false, capture: true });

  /* ---------- an area that hands the finger on to the page (data-on) ---------- */
  if (!touch) return;
  var down = false;
  var hand = function () {
    d.querySelectorAll("[data-on]").forEach(function (el) {
      var go = (el.scrollTop <= 0.5 && pageRoom(1)) || (el.scrollTop + el.clientHeight >= el.scrollHeight - 1 && pageRoom(-1));
      if (!go || !down) el.setAttribute("data-on", go ? "go" : "");
    });
  };
  d.addEventListener("scroll", hand, { capture: true, passive: true });
  d.addEventListener("touchstart", function () { hand(); down = true; }, { capture: true, passive: true });
  ["touchend", "touchcancel"].forEach(function (k) {
    d.addEventListener(k, function (e) { down = e.touches.length > 0; hand(); }, { capture: true, passive: true });
  });
})();
