// The item list of Catch up (data/catchup.json, made by build_catchup.py from research/catchup.json): what comes next, what
// is left, what is new. No page and no network here, so tools/test-catchup.mjs can test it.
//   read    a function: has the member read this item? (id) → true | false
//   row     a member's tick as ticks.js gives it: [ms, version that was read], or undefined
import { RECENT, key, born } from "./catchup-dot.js";
export { mark, news } from "./catchup-dot.js"; // the header needs them before the rest of Catch up is there
const DAY = 86_400_000;
const VISIT = 30 * 60_000;     // the list opened again within half an hour is the same look at it

/** The two orders over the same stages and the same ticks: "" is the path, what everybody reads ("Essentials"), ALL is every text of every
    stage and after each one its sections "in detail" ("Everything"). */
export const ALL = "*";

/** The list as the page needs it → { groups, items, units, orders }.
    groups  the stages (path: true), the topics, those that rest last, behind them the papers of each topic (of: the topic), which are read
            and counted apart, and the parts of "How to read" (way: true), which are counted by themselves only: they are in nothing that
            says how far somebody is, and never new. A stage has items (on the path), all (also those that are not: items of a topic that
            the stage names, { as: id }) and no, its number; a stage with nothing on the path has none
    items   every item once · units: the items, and every section "in detail" with its item (item), its number (k) and a tick of its own
    orders  { "": the path, "*": everything }, each as one row of units. An optional section stands in neither */
export function flat(d) {
  const byId = new Map(), topics = [...d.topics].sort((a, b) => !!a.rest - !!b.rest), first = d.path.length;
  const item = (x, more) => {
    const y = { ...x, ...more };
    y.detail = (x.detail || []).map((s, i) => ({ ...s, id: `${x.id}--${s.id}`, item: y, k: i + 1, rev: y.rev, en: { title: s.en, text: (s.why || {}).en || "" }, ko: { title: s.ko, text: (s.why || {}).ko || "" } }));
    byId.set(y.id, y);
    return y;
  };
  const papers = topics.filter((g) => (g.papers || []).length).map((g) => ({ id: g.id + ":papers", of: g.id, rest: g.rest, en: g.en, ko: g.ko, items: g.papers.filter((p) => !p.as).map(paper) }));
  const ways = (d.ways || []).map((g) => ({ ...g, way: true, items: g.items.map((x) => ({ ...x, way: true })) }));
  const others = [...topics, ...papers, ...ways].map((g, i) => ({ ...g, k: first + i, path: false, items: g.items.map((x) => item(x, { group: first + i, path: false })) }));
  let no = 0;
  const stages = d.path.map((g, k) => {
    const all = g.items.map((x) => (x.as ? byId.get(x.as) : item(x, { group: k, path: true }))).filter(Boolean), items = all.filter((x) => x.path);
    for (const x of all) x.stage = k;
    return { ...g, k, path: true, items, all, no: items.length ? ++no : 0 };
  });
  const groups = [...stages, ...others], items = groups.flatMap((g) => g.items);
  return { groups, items, units: [...items, ...items.flatMap((x) => x.detail)], orders: { "": stages.flatMap((g) => g.items), [ALL]: stages.flatMap((g) => inAll(g)) } };
}
/** What a stage has in the order "Everything", and in an order as it is called. */
const inAll = (g) => g.all.flatMap((x) => [x, ...x.detail.filter((s) => !s.optional)]);
export const inStage = (g, order) => (order === ALL ? inAll(g) : g.items);
/** A paper of a topic in the form of an item. Its title is its own in both languages. One that stands in the list as an item already
    (as: that item) is not repeated: the two share the tick. */
function paper(p) {
  const w = { title: p.title, text: whoOf(p) + ", " + p.year };
  return { ...p, en: w, ko: w };
}
export const whoOf = (p) => [p.by, p.venue].filter(Boolean).join(", ");
export const paperId = (p) => p.as || p.id;

/** The row in which one goes on from `u`. row: where it was opened: an order ("" or ALL), or the id of a topic, of its papers or of a part of "How
    to read". order: the one chosen now; an item opened in one order goes on in the other when that was chosen since. A row that is gone, or
    that does not hold the item: the order, else the group in which the item stands. */
export function rowOf(all, u, row, order = "") {
  const x = u.item || u, g = all.groups.find((y) => !y.path && y.id === row);
  if (g && inGroup(all, g).includes(x)) return row;
  return all.orders[order].includes(x) ? order : x.path ? "" : all.groups[x.group].id;
}
/** What a topic, its papers or a part of "How to read" holds; a paper that is an item already is that item. */
export const inGroup = (all, g) => (g.of ? all.groups.find((y) => y.id === g.of).papers.map((p) => all.items.find((x) => x.id === paperId(p))) : g.items);
const unitsOf = (all, row) => all.orders[row] || inGroup(all, all.groups.find((g) => !g.path && g.id === row));
/** Sections beside `u` that one goes on to when it was opened by hand; in "Everything" they stand in the row, but for the optional ones. */
const beside = (u, row) => (u.item && (row !== ALL || u.optional) ? u.item.detail.filter((s) => !s.optional === !u.optional) : null);

/** The next one that is still open: after `u` in its row, else the first of that row. Skipping `u` never leads back to it. A section that was
    opened by hand leads back to its item while that is not read (one was in the middle of it), then on to the next section, then on from the
    item. null: nothing is left there. */
export function nextOpen(all, read, u, row = "") {
  const open = (y) => y !== u && !read(y.id), own = beside(u, row);
  if (own && !read(u.item.id)) return u.item;
  if (own) return own.slice(own.indexOf(u) + 1).find(open) || nextOpen(all, read, u.item, row);
  const list = unitsOf(all, row);
  return list.slice(list.indexOf(u) + 1).find(open) || list.find(open) || null;
}

/** The one before it in its row, or null; before a section that was opened by hand its item. */
export function before(all, u, row = "") {
  if (beside(u, row)) return u.item;
  const list = unitsOf(all, row);
  return list[list.indexOf(u) - 1] || null;
}

/** { n, of, left }: how many are read, how many there are, and the minutes of the open ones. */
export function count(units, read) {
  const open = units.filter((x) => !read(x.id));
  return { n: units.length - open.length, of: units.length, left: open.reduce((a, x) => a + x.minutes, 0) };
}

/**
 * Where a member goes on: at the place they were at (at), while it is not read; else at the first open one of the order. null: all is read.
 * row: the list the place was opened in. When that was "Everything" and the path is chosen now, a section stands for its item, and an item off
 * the path for nothing. since: when they were there. What came into an earlier stage after that goes first: the later ones build on it. A day has
 * no hour, so it counts until it is over everywhere.
 */
export function resume(all, read, { at = "", row = "", order = "", since = 0 } = {}) {
  const list = all.orders[order], left = list.filter((y) => !read(y.id));
  let u = all.units.find((y) => y.id === at) || null;
  if (u && row === ALL && order !== ALL) u = list.find((y) => y === (u.item || u)) || null;
  if (!u || read(u.id)) return left[0] || null;
  const x = u.item || u; // a paper note or a place of "How to read" is in no stage: nothing is earlier
  return left.map((y) => [y, y.item || y]).filter(([, z]) => z.stage < x.stage && born(z) && born(z) + 1.5 * DAY > since).map(([y]) => y)[0] || u;
}

/* ---------- the place, for other devices ---------- */
// ticks.js keeps the item and one word with it. The word is the row and the heading: "*|What a run is".
export const packPlace = (row, head = "") => `${row}|${head}`;
/** → { row, head }. row null: nothing is said about it (it was written before there were two orders), or nobody here knows that row. */
export function unpackPlace(all, word = "") {
  const m = /^(\*|[a-z0-9:-]*)\|(.*)$/s.exec(word);
  if (!m) return { row: null, head: word };
  return { row: m[1] in all.orders || all.groups.some((g) => !g.path && g.id === m[1]) ? m[1] : null, head: m[2] };
}

/* ---------- New and Updated: mark() and news() are in catchup-dot.js ---------- */
/** The list has been looked at: what the browser remembers from now on. */
export function look(items, seen, now) {
  if (seen && now - seen.at < VISIT && items.every((x) => seen.ids[key(x)])) return seen;
  const first = !seen, again = !seen || now - seen.at >= VISIT;
  const ids = {};
  for (const x of items) {
    const was = seen && seen.ids[key(x)];
    // on the first look only what is recent counts as new; the rest has been there all along
    ids[key(x)] = first ? (x.added && now - born(x) <= RECENT ? 1 : 2) : !was ? 1 : again ? Math.min(2, was + 1) : was;
  }
  return { at: again ? now : seen.at, ids };
}

/* ---------- headings ---------- */
/** The English words of the headings of level 2 to 4, from the Markdown itself. A place in a text is kept under them, so that it is the
    same in both languages and on every device. */
export function headNames(md) {
  let fence = "";
  return md.split("\n").flatMap((line) => {
    const f = line.match(/^(```|~~~)/), h = !fence && !f && line.match(/^#{2,4}\s+(.+?)\s*#*\s*$/);
    if (f && (!fence || fence === f[1])) fence = fence ? "" : f[1];
    return h ? [h[1].replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`]/g, "")] : [];
  });
}

/* ---------- addresses ---------- */
export const LIST = "#catchup";
export const itemHref = (id, k = 0) => `${LIST}/${id}${k ? "/" + k : ""}`;
/** The address of an item or a section in Catch up. */
export const unitHref = (u) => (u.item ? itemHref(u.item.id, u.k) : itemHref(u.id));
const words = (s) => { try { return decodeURIComponent(s); } catch (e) { return s; } };
export const docHref = (path, hash = "") => "#doc/" + path.split("/").map(encodeURIComponent).join("/") + (hash && "#" + encodeURIComponent(words(hash.replace(/^#/, ""))));

/** What an address (location.hash) shows: { list } · { id, k }: an item's text, or its k-th section in detail (an id of a stage, a topic or
    a part of "How to read" is the list with that fold open: catchup.js) · { doc, sec }: any other text, reached by a link · null: another
    page of the site. */
export function parse(hash) {
  const h = words(String(hash).replace(/^#/, ""));
  if (h === "catchup") return { list: true };
  const i = h.match(/^catchup\/([a-z0-9-]{1,64})(?:\/([1-9]\d?))?$/), d = h.match(/^doc\/([^#]+\.md)(?:#(.*))?$/i);
  return i ? { id: i[1], k: +(i[2] || 0) } : d ? { doc: d[1], sec: d[2] || "" } : null;
}

/** Where a source or a longer text is opened: at its heading, which has a name of its own in each language (sec, made by the build). */
export const placeHref = (p, lang) => (kind(p.to) === "text" ? docHref(p.to, p.sec ? p.sec[lang] || p.sec.en : "") : p.to);

/** Where an item is read: "text" (a Markdown file, shown here), "place" (#…, another page of the site), "out" (https://…). */
export const kind = (to) => (/^https?:/.test(to) ? "out" : to[0] === "#" ? "place" : "text");
/** Does the address show this place? What is chosen there belongs to it: #calendar and #calendar/week. */
export const isAt = (to, hash) => kind(to) === "place" && (hash === to || hash.startsWith(to + "/"));
