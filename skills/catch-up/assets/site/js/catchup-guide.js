// The guide of Catch up: it stays with the reader from text to text. From 900 px it stands at the right, under the header;
// below that it is a low bar at the bottom, which opens upwards as a sheet.
//
//   what it says    the stage or topic, the item, one line on it, the part to read, its sections in detail, questions to check, where it goes
//                   deeper, the rest of the stage
//   where it stands at an item, or at a section "in detail" of one: a section has a tick of its own
//   one main button "Read, next" ticks what is read and opens the next open one of the row it was opened in ("Done, next" where nothing is
//                   read: a video, a set-up). After a section that was opened in the middle of its item it says "Read, back", and leads to the
//                   line where the item was left. While something else is open (whatever a link has led to, a reload in the middle of
//                   it) it is the way back, to the same line
//   closed          it keeps the place, and comes back with "Continue reading" or a press on an item only
//
// Where the reader is: catchup-place.js. What is read: ticks.js. Going to an address: catchup.js.
import { t, LANG } from "./i18n.js";
import { L, minutes } from "./catchup-strings.js";
import { lockPage, unlockPage, pullToClose } from "./sheet.js";
import { nextOpen, before, count, rowOf, inStage, inGroup, unitHref, placeHref, kind, isAt } from "./catchup-data.js";

const WIDE = matchMedia("(min-width: 900px)");
export const TICK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8.4 7 11.2l5-6"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';
export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/**
 * app      the element that holds the page (.app)
 * rows()   the member's ticks: { item: [ms, version] } · list()  what flat() of catchup-data.js gives, or null before it is there
 * at()     the address that is shown, as { hash, ...parse(hash) }
 * go(id, from), visit(href), part(n)   catchup.js: opens an item, an address, the n-th part of the text
 */
export function createGuide({ app, ticks, rows, trail, list, at, go, visit, part }) {
  const el = (tag, cls) => Object.assign(document.createElement(tag), { className: cls });
  const box = el("aside", "cu-guide"), scrim = el("div", "cu-scrim"), say = el("p", "cu-sr"), inner = el("div", "cu-in");
  say.setAttribute("aria-live", "polite"); // the next item is said aloud: only the words beside the button change
  box.append(say, inner);
  box.hidden = scrim.hidden = true;
  app.append(scrim, box);
  let up = false, held = false, drawn = "", shown = ""; // shown: the item in it

  const item = () => list() && list().units.find((x) => x.id === trail.item); // an item, or a section of one
  const row = (u) => rowOf(list(), u, trail.row, trail.order);
  const has = (id) => !!rows()[id];
  /** A text, the item's own page of the site, or the list while an address elsewhere is being read. */
  function inView() {
    const x = trail.open && item(), a = at();
    return !!x && (a.id !== undefined || a.doc !== undefined || isAt(x.to, a.hash) || (!!a.list && kind(x.to) === "out"));
  }

  /* ---------- drawing ---------- */
  const btn = (a, cls, text) => `<button type="button" class="${cls}" data-a="${a}">${esc(text)}</button>`;
  const link = (href, attrs, inner, out) => `<li><a href="${esc(href)}"${attrs}${out ? ' target="_blank" rel="noopener"' : ""}>${inner}</a></li>`;
  const sec = (head, inner) => (inner ? `<section><h3>${esc(head)}</h3>${inner}</section>` : "");

  /** The longer texts behind an item, and what a question rests on: an address, and one line why. */
  const wayTo = (p, words) => `<a href="${esc(placeHref(p, LANG))}"${kind(p.to) === "out" ? ' target="_blank" rel="noopener"' : ""}>${words}</a>`;

  function html(u) {
    const all = list(), x = u.item || u, r = row(u), order = r in all.orders, a = at(), w = L(u), sec1 = u !== x;
    const g = order ? all.groups[x.stage] : all.groups.find((y) => !y.path && y.id === r), own = order ? inStage(g, r) : inGroup(all, g), n = count(own, has);
    const name = g.of ? t("cu.papersOf", { s: L(g).title }) : g.way ? t("cu.wayOf", { s: L(g).title }) : L(g).title;
    const same = x.detail.filter((d) => !d.optional === !u.optional), no = sec1 ? t("cu.detailNo", { i: same.indexOf(u) + 1, n: same.length }) : "";
    const to = nextOpen(all, has, u, r), home = sec1 && to === x; // it leads back to the item that is not read yet
    const read = has(u.id) && rows()[u.id][1] >= u.rev, away = trail.away && kind(u.to) !== "out", low = !WIDE.matches && !up;
    const st = ticks.status(), note = st === "none" ? t("cu.none") : st === "here" ? t("cu.later") : w.text;
    const done = t(home ? "cu.readBack" : u.do && u.do !== "read" ? "cu.did" : "cu.read"), on = t(home ? "cu.backS" : "cu.next");
    const go1 = read ? btn("onward", "btn primary", on) : btn("finish", "btn primary", done);
    const main = away ? btn("back", "btn primary", t(low ? "cu.backS" : "cu.back")) : go1;
    const step = (y, words) => link(kind(y.to) === "out" ? y.to : unitHref(y), `${y === u ? ' aria-current="step"' : ""} data-item="${y.id}"`,
      `<i class="cu-dot${has(y.id) ? " on" : ""}">${TICK}</i><span>${words}</span><small>${esc(y.minutes ? minutes(y.minutes) : "")}</small>`, kind(y.to) === "out");
    const deep = x.detail.map((d) => step(d, esc(L(d).title) + (d.optional ? `<em>${esc(t("cu.optional"))}</em>` : ""))).join("");
    const asks = (x.check || []).map((c) => (c.answer ? `<details class="cu-q"><summary>${esc(L(c))}</summary><p>${esc(L(c.answer))}${c.to ? " " + wayTo(c, esc(t("cu.source"))) : ""}</p></details>` : `<p class="cu-q">${esc(L(c))}</p>`)).join("");
    const more = (x.more || []).map((m) => `<li>${wayTo(m, `<span>${esc(L(m))}${m.why ? `<small>${esc(L(m.why))}</small>` : ""}</span>`)}</li>`).join("");
    const rest = (r === "" || !order ? own : g.all).filter((y) => !y.item).map((y) => step(y, esc(L(y).title))).join("");
    return `<button type="button" class="cu-grab" data-a="up" aria-expanded="${up}" aria-label="${esc(t(up ? "cu.less" : "cu.more"))}"></button>
      <div class="cu-gin">
      <header><a href="#catchup">${esc(t("catchup"))}</a><button type="button" class="icon-btn" data-a="close" title="${esc(t("close"))}" aria-label="${esc(t("close"))}">${CROSS}</button></header>
      <div class="cu-say"${low ? ' data-a="up"' : ""}><p class="cu-where">${g.path ? `<b class="cu-no">${g.no || "+"}</b>` : ""}<span>${esc((sec1 ? [...(u.optional ? [t("cu.optional")] : []), no, L(x).title] : [name, ...(low && u.part ? u.part.map(L) : [])]).join(" · "))}</span><small>${n.n} / ${n.of}</small></p>
        <h2>${esc(w.title)}</h2><p class="cu-line${note === w.text ? "" : " cu-note"}">${esc(note)}</p></div>
      <div class="cu-act">${main}</div>
      <p class="cu-side">${before(all, u, r) && !home ? btn("prev", "", t("cu.prev")) : "<span></span>"}${away ? btn(read ? "onward" : "finish", "", read ? on : done) : !read && to ? btn("onward", "", t(home ? "cu.backS" : "cu.skip")) : ""}</p>
      <div class="cu-more">
      ${sec(t("cu.part"), u.part && `<ul>${u.part.map((p, k) => `<li><button type="button" data-part="${k}">${esc(L(p))}</button></li>`).join("")}</ul>`)}
      ${sec(t("cu.detail"), deep && `<ul>${deep}</ul>`)}
      ${sec(t("cu.check"), asks)}
      ${sec(t("cu.deeper"), more && `<ul class="cu-deeper">${more}</ul>`)}
      ${sec(name, `<ul>${rest}</ul>`)}</div></div>`;
  }

  function paint() {
    const x = item(), on = inView(), root = document.documentElement;
    if (!on || WIDE.matches) up = false;
    root.classList.toggle("cu-on", on);
    box.hidden = !on;
    box.classList.toggle("up", up);
    box.classList.toggle("way", !!x && !!x.way); // the suggestion is read here, so the low bar shows it whole
    box.toggleAttribute("data-keep", !up); // sheet.js pullToClose: the low bar is not pulled
    scrim.hidden = !up;
    if (up !== held) { held = up; if (up) lockPage(); else unlockPage(); } // the page behind the sheet stands still
    if (!on) return;
    box.setAttribute("aria-label", t("catchup"));
    const now = html(x);
    if (now === drawn) return;
    const f = document.activeElement, was = box.contains(f) ? f.dataset.a || "" : null, sc = box.querySelector(".cu-gin"), y = sc && shown === x.id ? sc.scrollTop : 0;
    const asked = shown === x.id ? [...box.querySelectorAll("details.cu-q")].map((d) => d.open) : []; // an answer that was opened stays open
    inner.innerHTML = drawn = now;
    if (shown !== x.id) say.textContent = L(x).title;
    shown = x.id;
    box.querySelectorAll("details.cu-q").forEach((d, i) => { d.open = !!asked[i]; });
    box.querySelector(".cu-gin").scrollTop = y;
    if (was !== null) (box.querySelector(`[data-a="${was}"]`) || box.querySelector(".btn.primary")).focus({ preventScroll: true });
  }

  /* ---------- pressing ---------- */
  function onward() {
    const u = item(), r = row(u), n = nextOpen(list(), has, u, r);
    if (n) return go(n.id, n === u.item ? undefined : null); // back in its item: at the line that was left
    trail.close(); // the path or the topic is read
    visit("#catchup");
    paint();
  }
  const plain = (e) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-a]"), i = e.target.closest("[data-item]"), p = e.target.closest("[data-part]"), x = item();
    if (i && plain(e)) { up = false; if (!i.target) e.preventDefault(); return go(i.dataset.item); }
    if (e.target.closest(".cu-more a")) { up = false; return paint(); } // a source or a longer text: a link like any other, and the guide stays
    if (p) { // from another text it leads back to the item first
      up = false;
      paint();
      return trail.away ? go(x.id, { h: x.part[p.dataset.part].n, b: 0, n: 1, f: 0 }) : part(+p.dataset.part);
    }
    if (!b) return;
    const a = b.dataset.a;
    if (a === "up") { up = !up && !WIDE.matches; return paint(); }
    up = false;
    if (a === "close") { trail.close(); return paint(); }
    if (a === "back") return go(x.id, trail.place);
    if (a === "prev") { const b1 = before(list(), x, row(x)); return go(b1.id, b1 === x.item ? undefined : null); }
    if (a === "finish") ticks.set(x.id, x.rev);
    if (a === "finish" || a === "onward") onward();
  });
  const shut = () => { up = false; paint(); };
  scrim.addEventListener("click", shut);
  addEventListener("keydown", (e) => { if (up && e.key === "Escape") shut(); });
  pullToClose(box, { scroller: () => box.querySelector(".cu-gin"), close: () => { if (up) shut(); } });
  WIDE.addEventListener("change", paint);

  return { paint, inView };
}
