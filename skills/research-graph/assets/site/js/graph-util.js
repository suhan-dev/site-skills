// Small helpers for the research graph. If your site already has these (a util.js, references-library's refs-util.js), import from
// there instead. The first part is the same as references-library's refs-util.js; the second is the site's file loader.
import { t } from "./i18n.js";
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Line breaks: keep a number with its label or unit on one line ("Task 3", "260 °C", "40 nm").
// The spaces between them become no-break spaces; code, math and SVG are left alone. Add your own units to UNITS.
const UNITS = "°C|°|%|K|V|mV|kV|nm|µm|um|mm|cm|m|ms|µs|us|ns|s|h|min|kB|MB|GB|Hz|kHz|MHz|GHz|W|mW";
const NB_BEFORE = /([\p{L}\p{N}]) (?=[\d₩$€£])/gu;
const NB_AFTER = new RegExp(`(\\d[\\d.,]*) (?=(?:${UNITS})(?![\\p{L}\\p{N}]))`, "gu");
export const nb = (s) => String(s).replace(NB_BEFORE, "$1 ").replace(NB_AFTER, "$1 ");
export function keepPairs(root) {
  if (!root) return;
  const skip = "code,pre,kbd,script,style,svg,textarea,input,.katex";
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement && n.parentElement.closest(skip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const s = nb(n.nodeValue);
    if (s !== n.nodeValue) n.nodeValue = s;
  }
}

/* ---------- the files of the graph (/data/map.json and the two of the cited works) ---------- */
// What couldn't be loaded never looks like an empty graph: it says so, with a button that asks again. A failed ask is forgotten, so
// opening the tab again asks again, and so does the connection when it is back. What is here stays here.
let ended = false; // the last answer was "sign in first"
/** The JSON at `url`, or null: no connection, an error, or an answer that isn't the data (a sign-in page). is(d): is this the data? */
export const getData = (url, is = () => true) => fetch(url, { cache: "no-cache" })
  .then((r) => { ended = r.status === 401; return r.ok ? r.json() : null; })
  .then((d) => (d && typeof d === "object" && is(d) ? d : null)).catch(() => null);

/** A file that is asked for once, however many wait for it: () => the data, or null when it didn't come this time. */
export function fileOf(url, is) {
  let d = null, going = null;
  return () => (d ? Promise.resolve(d) : going || (going = getData(url, is).then((x) => { going = null; return (d = x); })));
}

/** While `el` holds nothing yet: "Loading", in the place of what comes. It shows after half a second (css/graph.css), so a quick
 *  answer flashes nothing. */
export function waiting(el) { if (!el.firstElementChild) el.innerHTML = `<p class="mp-loading">${esc(t("mp.loading"))}</p>`; }

const again = new Map(); // the places that say so → what asks again
/** Says in `el` that it couldn't be loaded. ask(): asks again and draws; with the button, and by itself once there is a connection. */
export function notLoaded(el, ask) {
  for (const x of again.keys()) if (!x.isConnected) again.delete(x);
  again.set(el, ask);
  if (el.querySelector(":scope>.mp-noload")) return; // it stands there already: nothing blinks
  el.innerHTML = `<div class="mp-noload" role="status"><p>${esc(t("mp.fail"))}</p><button type="button" class="btn ghost">${esc(t("mp.retry"))}</button></div>`;
  el.querySelector("button").addEventListener("click", () => { if (ended) location.reload(); else retry(el); }); // the session is over: the sign-in page
}
async function retry(el) {
  const b = el.querySelector(":scope>.mp-noload button");
  if (!b) { again.delete(el); return; } // the content is there by now
  if (b.disabled) return;
  b.disabled = true;
  await Promise.all([again.get(el)(), new Promise((r) => setTimeout(r, 400))]).catch(() => {}); // long enough to see that it was asked
  b.disabled = false;
}
// By itself with the connection. Only what is in sight: a tab that isn't open asks when it is opened.
addEventListener("online", () => setTimeout(() => { for (const el of [...again.keys()]) if (el.offsetParent) retry(el); }));
