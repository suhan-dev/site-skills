// A page left open for days takes the new version of the site when it comes back to the front. An app on the Home Screen
// is rarely closed: the phone shows the same page again, with the code of last week. Files themselves are never old
// (Pages answers with Cache-Control: max-age=0, must-revalidate), so one reload is enough.
//
//   import { keepFresh } from "./fresh.js";
//   keepFresh();            // once; build.py writes /data/build.json ({ commit, time }) at every deploy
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

export async function keepFresh({ open, reload = () => location.reload() } = {}) {
  let last = Date.now();
  const mine = idOf(await ask());
  if (!mine.trim()) return;
  const look = async () => {
    if (document.visibilityState !== "visible" || Date.now() - last < 60e3) return;
    last = Date.now();
    if (navigator.serviceWorker) navigator.serviceWorker.getRegistration("/").then((r) => r && r.update()).catch(() => {});
    const now = idOf(await ask());
    if (!now.trim() || now === mine) return;
    try {
      if (sessionStorage.getItem(KEY) === now) return;
      if (busy(open)) { last = 0; return; } // the next time
      sessionStorage.setItem(KEY, now);
    } catch (e) { return; }
    reload();
  };
  document.addEventListener("visibilitychange", look);
  window.addEventListener("pageshow", look);
}
