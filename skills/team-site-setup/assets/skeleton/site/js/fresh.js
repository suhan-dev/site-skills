// A page left open for days takes the new version of the site when it comes back to the front. An app on the Home Screen
// is rarely closed: the phone shows the same page again, with the code of last week. The page itself is never old (Pages
// answers with Cache-Control: max-age=0, must-revalidate, and with fast-first-screen it names its scripts by their content),
// so one reload is enough.
//
//   import { keepFresh } from "./fresh.js";
//   keepFresh();            // once; build.py writes /data/build.json ({ commit, time }) at every deploy
//   keepFresh({ mine });    // the build, where the page carries it itself: nothing is asked for at the start
//   await renew();          // a part of the site did not come: true when the page starts again with a newer version
//
// It asks only when the page comes to the front, at most once a minute, and it waits while something is open or half
// written: nobody loses a sentence to a deploy.
const KEY = "site_fresh"; // the version this tab was already reloaded for: a slow deploy cannot reload it again and again
const idOf = (b) => (b ? `${b.commit || ""} ${b.time || ""}` : "");
const ask = () => fetch("/data/build.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

const TYPED = "textarea,input:not([type=hidden],[type=checkbox],[type=radio],[type=button],[type=submit]),[contenteditable=true]";
/** Something is open, playing or half written. open: a selector for what counts as open on this site. */
export const busy = (open = "dialog[open],.guide,html.chat-open") => !!document.querySelector(open) || document.documentElement.matches(".intro-on")
  || [...document.querySelectorAll(TYPED)].some((el) => ("value" in el ? el.value !== el.defaultValue && el.value.trim() !== "" : el.textContent.trim() !== ""));

let own = null; // of this page: { id, open, reload }
/** Again, with that version: once for each, so it never goes round in circles. */
function start(now) {
  try {
    if (sessionStorage.getItem(KEY) === now) return false;
    sessionStorage.setItem(KEY, now);
  } catch (e) { return false; }
  own.reload();
  return true;
}
/** A script of the site did not come. Is another version live by now? Then the page starts again with it, and this says true;
 *  not while something is open or half written, and not when the same version is live (then it is the connection). */
export async function renew() {
  const now = own ? idOf(await ask()) : "";
  return !!now.trim() && now !== own.id && !busy(own.open) && start(now);
}

export async function keepFresh({ open, reload = () => location.reload(), mine: built = null } = {}) {
  let last = Date.now();
  const mine = idOf(built || await ask());
  if (!mine.trim()) return;
  own = { id: mine, open, reload };
  const look = async () => {
    if (document.visibilityState !== "visible" || Date.now() - last < 60e3) return;
    last = Date.now();
    if (navigator.serviceWorker) navigator.serviceWorker.getRegistration("/").then((r) => r && r.update()).catch(() => {});
    const now = idOf(await ask());
    if (!now.trim() || now === mine) return;
    if (busy(open)) { last = 0; return; } // the next time
    start(now);
  };
  document.addEventListener("visibilitychange", look);
  window.addEventListener("pageshow", look);
}
