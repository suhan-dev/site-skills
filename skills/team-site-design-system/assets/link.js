// "Copy link" in the small line of a text (a report, a chapter, a paper note): the installed app has no address bar, so there is
// no other way to hand the page that one is reading to somebody else. Styles: .copy-link in components.css.
import { D, t } from "./i18n.js";

Object.assign(D.en, { "co.link": "Copy link", "co.linked": "Copied" });
Object.assign(D.ko, { "co.link": "링크 복사", "co.linked": "복사했습니다" });

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** The button. path: the address on this site, "/#reports/…". Both words lie in one place, so the line stays as it is when they change. */
export const copyLink = (path) => `<button type="button" class="copy-link" data-link="${esc(path)}"><span data-i18n="co.link">${esc(t("co.link"))}</span><span aria-live="polite" data-i18n="co.linked">${esc(t("co.linked"))}</span></button>`;

/** Puts words on the clipboard; true when they are there. */
export async function copyText(words) {
  try { await navigator.clipboard.writeText(words); return true; } catch (e) { /* an older browser, or not allowed: the way before */ }
  const box = Object.assign(document.createElement("textarea"), { value: words });
  box.style.cssText = "position:fixed;top:0;opacity:0";
  document.body.append(box);
  box.select();
  let done = false;
  try { done = document.execCommand("copy"); } catch (e) { /* no way */ }
  box.remove();
  return done;
}

document.addEventListener("click", async (e) => {
  const b = e.target.closest && e.target.closest("[data-link]");
  if (!b || !(await copyText(new URL(b.dataset.link, location.origin).href))) return;
  b.classList.add("done");
  clearTimeout(b._t);
  b._t = setTimeout(() => b.classList.remove("done"), 1800);
});
