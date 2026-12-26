// The few helpers the AI log needs. A site that already has them (shared-google-calendar's cal-util.js, team-chat's
// chat-util.js) can import from there instead; they behave the same.

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
// member colours: Google Calendar colorId → the design system's --gc-N token
export const GCOLORS = Object.fromEntries(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"].map((k) => [k, `var(--gc-${k})`]));

// JSON from our own API; a 401 "auth" means the session ended, so the page reloads into the sign-in screen
export async function api(path, opts = {}) {
  const r = await fetch(path, { credentials: "same-origin", ...opts, headers: { "Content-Type": "application/json", ...(opts.headers || {}) } })
    .catch((e) => { throw Object.assign(new Error((e && e.message) || "Offline."), { code: "offline" }); }); // no answer at all
  let d = null;
  try { d = await r.json(); } catch (e) { /* no body */ }
  if (r.status === 401 && d && d.error === "auth") { location.reload(); throw new Error("Signed out."); }
  if (!r.ok || !d) {
    const e = new Error((d && d.message) || (r.status === 404 ? "API not found." : "HTTP " + r.status));
    e.status = r.status;
    e.code = d && d.error;
    throw e;
  }
  return d;
}

// what couldn't be loaded says so, with "Try again" (load.js of the design system)
export { getData, fileOf, waiting, notLoaded } from "./load.js";
