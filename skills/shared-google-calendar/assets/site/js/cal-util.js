// Small helpers: DOM, dates in the team's zone (strings YYYY-MM-DD), the API call, saved preferences, colours.
import { TIMEZONE, PREF_PREFIX } from "./cal-config.js";

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const hmFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const todayYMD = () => dayFmt.format(new Date());
export const zoneDay = (ms) => dayFmt.format(new Date(ms)); // the team's date at that instant
export const mins = (hm) => { const [h, m] = String(hm || "0:0").split(":").map(Number); return (h || 0) * 60 + (m || 0); };
// a clock time in the team's zone: "14:20", in both languages, as the hours of the week view and every event have it
export const clock = (ms) => hmFmt.format(new Date(ms));
export const nowHM = () => clock(Date.now());
// minutes since midnight, now, in the team's zone
export const nowMins = () => mins(nowHM()) % 1440;

// plain calendar arithmetic on YYYY-MM-DD strings (UTC inside, so no zone or DST can shift a day)
export const ymd = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
export const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return { y, m: m - 1, d }; };
export const dow = (s) => new Date(s + "T00:00:00Z").getUTCDay();
export function addDays(s, n) { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
export const diffDays = (a, b) => Math.round((new Date(b + "T00:00:00Z") - new Date(a + "T00:00:00Z")) / 864e5);
export const pad2 = (n) => String(n).padStart(2, "0");

// Google Calendar colour ids → the site's own calm palette (CSS variables --gc-1 … --gc-11, light and dark, in tokens.css)
export const GCOLORS = Object.fromEntries(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"].map((k) => [k, `var(--gc-${k})`]));

// The calendar's last answer, kept in this browser so that the next opening draws at once (calendar.js). It holds the
// team's events, so it goes when the member signs out (call this on the Sign out link) and when the sign-in has expired.
export const KEPT = PREF_PREFIX + "kept";
// What a member wrote that the server has not got: the event window (calendar.js; sessionStorage, for as long as the tab is open)
// and the marks of a poll (group-poll; localStorage, UNSENT + "_polls"). Both have the member's id beside them, so nobody else
// gets them. They go on sign-out, but outlive a session that only ended, or what was typed would be lost.
export const DRAFT = PREF_PREFIX + "draft", UNSENT = PREF_PREFIX + "unsent";
/** ended: true when only the session is over (a 401), and the same member signs in again. */
export function forgetKept(ended) {
  const all = ended !== true; // called with nothing, or as a click handler: the member signs out
  try { if (all) window.sessionStorage.removeItem(DRAFT); } catch (e) { /* nothing was kept */ }
  try {
    const s = window.localStorage;
    for (const k of Object.keys(s)) if (k.startsWith(KEPT) || (all && k.startsWith(UNSENT))) s.removeItem(k);
  } catch (e) { /* nothing was kept */ }
}

// The session has ended (a 401): the page is loaded again, and the sign-in page shows. site_out lets it say why it is there
// (google-signin-team-gate). The reload is a pagehide, so a window with something typed in it puts that away first (calendar.js).
let leaving = false;
function signedOut() {
  if (leaving) return;
  leaving = true;
  forgetKept(true);
  try { window.sessionStorage.setItem("site_out", "1"); } catch (e) { /* the page says it in general */ }
  location.reload();
}

// fetch JSON from our own API. A 401 {error:"auth"} means the sign-in expired. boot: a question that the page may have asked
// already, while the scripts were still on their way (fast-first-screen, head-start.html): then its answer is taken, once.
export async function api(path, { boot = false, ...opts } = {}) {
  const r = await ((boot && window.siteEarly && window.siteEarly(path)) || fetch(path, { credentials: "same-origin", ...opts, headers: { "Content-Type": "application/json", ...(opts.headers || {}) } }))
    .catch((e) => { throw Object.assign(new Error((e && e.message) || "Offline."), { code: "offline", name: (e && e.name) || "Error" }); }); // no answer at all
  let d = null;
  try { d = await r.json(); } catch (e) { /* no body */ }
  if (r.status === 401 && d && d.error === "auth") { signedOut(); throw new Error("Signed out."); }
  if (!r.ok || !d) {
    const e = new Error((d && d.message) || (r.status === 404 ? "API not found." : "HTTP " + r.status));
    e.status = r.status;
    e.code = d && d.error;
    throw e;
  }
  return d;
}

// localStorage can be blocked (private windows etc.): then quietly do without
export function getPref(key) {
  try { return window.localStorage.getItem(key); } catch (e) { return null; }
}
export function setPref(key, val) {
  try { window.localStorage.setItem(key, val); } catch (e) { /* works without saving */ }
}
