// The files a tab is made of (/data/….json), and what stands in their place when one did not come. What could not be loaded never
// looks like an empty list: it says so, with a button that asks again. A failed ask is forgotten, so opening the tab again asks
// again, and so does the connection when it is back. What is here stays here.
//
//   const file = fileOf("/data/reports.json", (d) => Array.isArray(d.reports));   // asked for once, however many wait
//   waiting(host);                                                               // "Loading", only after half a second
//   const data = await file();
//   if (!data) { notLoaded(host, () => show()); return; }                         // "Couldn't load this." · Try again
//
// Styles: .loading and .no-load in components.css. Words: here, in both languages.
import { D, t } from "./i18n.js";

Object.assign(D.en, { "co.loading": "Loading", "co.fail": "Couldn't load this.", "co.again": "Try again" });
Object.assign(D.ko, { "co.loading": "불러오는 중", "co.fail": "불러오지 못했습니다.", "co.again": "다시 시도" });

let ended = false; // the last answer was "sign in first"
/** The JSON at `url`, or null: no connection, an error, or an answer that is not the data (a sign-in page). is(d): is this the data? */
export const getData = (url, is = () => true) => fetch(url, { cache: "no-cache" })
  .then((r) => { ended = r.status === 401; return r.ok ? r.json() : null; })
  .then((d) => (d && typeof d === "object" && is(d) ? d : null)).catch(() => null);

/** A file that is asked for once, however many wait for it: () => the data, or null when it did not come this time. */
export function fileOf(url, is) {
  let d = null, going = null;
  return () => (d ? Promise.resolve(d) : going || (going = getData(url, is).then((x) => { going = null; return (d = x); })));
}

/** While `el` holds nothing yet: "Loading", in the place of what comes. It shows after half a second (components.css), so a quick
 *  answer flashes nothing. */
export function waiting(el) { if (!el.firstElementChild) el.innerHTML = LOADING(); }
export const LOADING = () => `<p class="loading" data-i18n="co.loading">${t("co.loading")}</p>`;

const again = new Map(); // the places that say so → what asks again
/** Says in `el` that it could not be loaded. ask(): asks again and draws; by the button, and by itself once there is a connection. */
export function notLoaded(el, ask) {
  for (const x of again.keys()) if (!x.isConnected) again.delete(x);
  again.set(el, ask);
  if (el.querySelector(":scope>.no-load")) return; // it stands there already: nothing blinks
  el.innerHTML = `<div class="no-load" role="status"><p data-i18n="co.fail">${t("co.fail")}</p><button type="button" class="btn ghost small" data-i18n="co.again">${t("co.again")}</button></div>`;
  el.querySelector("button").addEventListener("click", () => { if (ended) location.reload(); else retry(el); }); // the session is over: a reload leads to the sign-in page
}
async function retry(el) {
  const b = el.querySelector(":scope>.no-load button");
  if (!b) { again.delete(el); return; } // the content is there by now
  if (b.disabled) return;
  b.disabled = true;
  await Promise.all([again.get(el)(), new Promise((r) => setTimeout(r, 400))]).catch(() => {}); // long enough to see that it was asked
  b.disabled = false;
}
// By itself with the connection, and in another language, which can be another file. Only what is in sight: a tab that is not open
// asks when it is opened. After the tabs' own listeners.
for (const ev of ["online", "site:lang"]) addEventListener(ev, () => setTimeout(() => { for (const el of [...again.keys()]) if (el.offsetParent) retry(el); }));
