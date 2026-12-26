// One text of Catch up on the page: an item, a section "in detail", or whatever a link in them leads to. The Markdown file is
// fetched in the language of the site (X.ko.md beside X.md), rendered by the site's own md.js, and gets
//   headings   ids like GitHub's, so that a link can name one
//   Context    its seven lines in two columns, label and sentence (references/writing.md)
//   the part   the headings an item asks for, with a thin line at the edge from the first line to the last
// and the reader's line: reading() says where they are, goTo() brings them there again. Headings keep their English words in both
// languages (data-en): under them another device finds the place.
import { placeOf, heightOf } from "./catchup-place.js";
import { docHref, headNames } from "./catchup-data.js";

const HEADS = "h2,h3,h4"; // what the build counts too: a part is the n-th of them, in both languages
const STILL = 2_500;      // a text keeps to its place for so long, while pictures and formulas above it arrive

const barOf = () => { const b = document.querySelector(".bar"); return b ? b.getBoundingClientRect().height : 0; };
const isHead = (el) => el.matches(HEADS);
const blocksIn = (el) => [...el.children].flatMap((x) => (x.classList.contains("cu-part") ? [...x.children] : [x]));
const slug = (s) => s.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-") || "section";

/** Seven list items that begin in bold: label and sentence side by side. */
function context(root) {
  const h = blocksIn(root).find((x) => x.tagName === "H2"), ul = h && h.nextElementSibling;
  if (!ul || ul.tagName !== "UL" || ul.children.length !== 7) return;
  for (const li of ul.children) {
    const b = li.querySelector("strong"), rest = document.createElement("span");
    if (!b) return;
    b.textContent = b.textContent.replace(/[\s:：]+$/, "");
    rest.append(...[...li.childNodes].filter((x) => x !== b));
    li.replaceChildren(b, rest);
  }
  ul.className = "cu-ctx";
}

/** Puts the n-th headings and what stands under them into <div class="cu-part">. */
function parts(root, list) {
  const hs = [...root.children].filter(isHead);
  for (const { n } of list || []) {
    const h = hs[n - 1];
    if (!h || h.parentNode !== root) continue; // inside another part already
    const box = document.createElement("div"), end = hs.slice(n).find((x) => x.tagName <= h.tagName);
    box.className = "cu-part";
    h.before(box);
    while (box.nextSibling && box.nextSibling !== end) box.append(box.nextSibling);
  }
}

/** A file as it is now, or without a connection as this browser has it from last time. */
export const file = (url) => fetch(url, { cache: "no-cache" }).catch(() => fetch(url, { cache: "force-cache" }));

/** The text of a file as a fragment → { body, ko }, or null when it did not come. */
export async function readText(path, { lang, base, renderMd, repo, branch, part }) {
  // false: there is no such file (some servers send the page of the site in its place); null: it did not come. A Korean text that did not
  // come is not shown in English as if there were none
  const get = (p) => file(base + p.split("/").map(encodeURIComponent).join("/"))
    .then((r) => (r.status === 404 || (r.ok && /html/.test(r.headers.get("content-type") || "")) ? false : r.ok ? r.text() : null)).catch(() => null);
  const [en, own] = await Promise.all([get(path), lang === "ko" ? get(path.replace(/\.md$/i, ".ko.md")) : false]);
  const md = own === false ? en : own;
  if (typeof md !== "string") return null;
  const link = (p, hash) => (/\.md$/i.test(p) ? docHref(p.replace(/\.ko\.md$/i, ".md"), hash) : null); // one address for both languages
  const tpl = document.createElement("template"), seen = {};
  tpl.innerHTML = await renderMd(md.replace(/^\uFEFF/, ""), { dir: path.split("/").slice(0, -1).join("/"), repo, branch, base, link });
  for (const h of tpl.content.querySelectorAll("h1,h2,h3,h4,h5,h6")) {
    const id = slug(h.textContent), k = (seen[id] = (seen[id] ?? -1) + 1);
    h.dataset.id = k ? `${id}-${k}` : id; // not id=…: the address of the page is ours, and the browser would jump by itself
  }
  const names = headNames(en || ""), hs = [...tpl.content.children].filter(isHead);
  if (hs.length === names.length) hs.forEach((h, i) => { h.dataset.en = names[i]; });
  context(tpl.content);
  parts(tpl.content, part);
  return { body: tpl.content, ko: own !== false };
}

/* ---------- the reader's line ---------- */
// a quarter down the free part of the window: what somebody is looking at
const eye = () => { const top = barOf(); return top + (innerHeight - top) / 4; };
function shape(el) {
  const blocks = blocksIn(el);
  return { blocks: blocks.map((x) => ({ y: x.getBoundingClientRect().top + scrollY, head: isHead(x) })), end: el.getBoundingClientRect().bottom + scrollY };
}

/** Where the reader is in the text (catchup-place.js); null: at its beginning. */
export function reading(el) {
  if (scrollY < 4) return null;
  const { blocks, end } = shape(el);
  return placeOf(blocks, end, scrollY + eye());
}

const headsIn = (el) => blocksIn(el).filter(isHead);
const nameOf = (h) => h.dataset.en || h.textContent.trim();
/** The heading over a line, in its English words, or "" before the first one. */
export const headOf = (el, p) => { const h = p && p.h && headsIn(el)[p.h - 1]; return h ? nameOf(h) : ""; };

let still = 0, watch = null;
const free = () => { still = 0; if (watch) watch.disconnect(); watch = null; };
for (const k of ["wheel", "touchmove", "keydown", "pointerdown"]) addEventListener(k, free, { passive: true });
/** The text is on its way to a place: scrolling is ours, not the reader's. */
export const settling = () => Date.now() < still;

/** Goes to a line, a part (its number in the item) or a heading, else to the top, and stays there while the text still grows.
    place: a line, or { head } when only its heading is known (it was left on another device). */
export function goTo(el, { place = null, part = -1, sec = "" } = {}, soft = false) {
  const head = () => (place && headsIn(el).find((h) => nameOf(h) === place.head)) || (part >= 0 ? el.querySelectorAll(".cu-part")[part] : sec && [...el.querySelectorAll("[data-id]")].find((h) => h.dataset.id === sec));
  const top = () => {
    if (place && !place.head) { const { blocks, end } = shape(el); return heightOf(blocks, end, place) - eye(); }
    const h = head();
    return h ? h.getBoundingClientRect().top + scrollY - barOf() - 18 : 0;
  };
  free();
  if (soft && !matchMedia("(prefers-reduced-motion: reduce)").matches) return scrollTo({ top: top(), behavior: "smooth" });
  const go = () => { if (Date.now() < still) scrollTo(0, Math.max(0, Math.round(top()))); else free(); };
  still = Date.now() + STILL;
  go();
  watch = new ResizeObserver(go);
  watch.observe(el);
}
