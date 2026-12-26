// Small helpers shared by push.js, lately.js, notices.js and push-test.js (the bell and what it opens).
// Needs i18n.js from team-site-design-system (LANG) and cal-config.js from shared-google-calendar (TIMEZONE) next to this file.
import { LANG } from "./i18n.js";
import { TIMEZONE } from "./cal-config.js";

export const TZ = TIMEZONE; // the team's zone: the days and times in the bell are the calendar's, set once in cal-config.js
export const $ = (q, el = document) => el.querySelector(q);
export const $$ = (q, el = document) => [...el.querySelectorAll(q)];
export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const getPref = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
export const setPref = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode: this visit only */ } };

const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
/** Today (or the day of ms) in the team's zone, YYYY-MM-DD. */
export const todayYMD = (ms = Date.now()) => DAY.format(ms);
const DOW = { en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], ko: ["일", "월", "화", "수", "목", "금", "토"] };
/** "Tue 12/29" · "12/29 (화)": the one shape of a day, as the notifications have it (lib/push.js dayText). */
export function dayText(ymd, lang = LANG) {
  const [y, m, d] = String(ymd).split("-").map(Number), w = DOW[lang === "ko" ? "ko" : "en"][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return lang === "ko" ? `${m}/${d} (${w})` : `${w} ${m}/${d}`;
}
/** { en, ko } or a plain text, in the page's language. */
export const L = (v) => (v && typeof v === "object" ? v[LANG] || v.en || "" : String(v == null ? "" : v));

/**
 * fetch for the APIs: JSON in and out. A failure throws an Error with .status and .code (the server's error, "offline" when
 * there was no answer, "no-api" for a 404 without a body: a preview without functions). A sign-in that has ended (401 auth)
 * reloads the page once, into the sign-in page, which then says so (google-signin-team-gate reads sessionStorage site_out).
 */
export async function api(path, init = {}) {
  let r;
  try {
    r = await fetch(path, { credentials: "same-origin", ...init, headers: { "Content-Type": "application/json", ...(init.headers || {}) } });
  } catch (e) {
    throw Object.assign(new Error("offline"), { code: "offline", status: 0 });
  }
  const text = await r.text();
  let body = {};
  try { body = text ? JSON.parse(text) : {}; } catch (e) { /* not JSON */ }
  if (r.status === 401 && body.error === "auth") {
    try {
      if (!sessionStorage.getItem("site_out")) { sessionStorage.setItem("site_out", "1"); location.reload(); }
    } catch (e) { /* no storage: the next page load goes to the sign-in */ }
  }
  if (!r.ok) throw Object.assign(new Error(body.error || "HTTP " + r.status), { status: r.status, code: body.error || (r.status === 404 && !text ? "no-api" : "http") });
  return body;
}
