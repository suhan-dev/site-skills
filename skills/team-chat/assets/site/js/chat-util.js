// The few helpers chat.js needs. If your site already has util.js (shared-google-calendar), import from there instead.
import { LANG } from "./i18n.js";

export const TIMEZONE = "Asia/Seoul"; // {{TIMEZONE}}: day labels and times in the chat use the team's zone
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
// member colours: Google Calendar colorId → the design system's --gc-N token
export const GCOLORS = Object.fromEntries(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"].map((k) => [k, `var(--gc-${k})`]));

// The session has ended (it lasts as long as the gate says, or the member signed out in another tab): the server answers 401
// and the page is loaded again, which shows the sign-in page. site_out lets that page say why it is there (the "Your session
// ended" line of google-signin-team-gate); the address stays the same, so signing in leads back to it. What the chat has not
// sent yet is in site_unsent already, which the sign-in page keeps for the same member. With the calendar on the site, call
// its forgetKept() here first: what it keeps is for members.
let leaving = false;
export function signedOut() {
  if (leaving) return;
  leaving = true;
  try { window.sessionStorage.setItem("site_out", "1"); } catch (e) { /* the page says it in general */ }
  location.reload();
}

// fetch JSON from our own API. No answer at all is code "offline"; a 401 "auth" means the session ended.
export async function api(path, opts = {}) {
  const r = await fetch(path, { credentials: "same-origin", ...opts, headers: { "Content-Type": "application/json", ...(opts.headers || {}) } })
    .catch((e) => { throw Object.assign(new Error((e && e.message) || "Offline."), { code: "offline", name: (e && e.name) || "Error" }); });
  let d = null;
  try { d = await r.json(); } catch (e) { /* no body */ }
  if (r.status === 401 && d && d.error === "auth") { signedOut(); throw new Error("Signed out."); }
  if (!r.ok || !d) {
    const e = new Error((d && d.message) || (r.status === 404 ? "API not found." : "HTTP " + r.status));
    e.status = r.status;
    e.code = d ? d.error : r.status === 404 ? "no-api" : "";
    throw e;
  }
  return d;
}

// localStorage can be blocked (private windows): then quietly do without
export function getPref(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
export function setPref(key, val) { try { localStorage.setItem(key, val); } catch (e) { /* works without saving */ } }

// "Mon, Dec 22" / "12월 22일 (월)" for a YYYY-MM-DD day
const DOW_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], DOW_KO = ["일", "월", "화", "수", "목", "금", "토"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function dLong(s) {
  const [y, m, d] = s.split("-").map(Number);
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return LANG === "ko" ? `${m}월 ${d}일 (${DOW_KO[w]})` : `${DOW_EN[w]}, ${MON[m - 1]} ${d}`;
}
