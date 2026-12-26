// The item list of Catch up (data/catchup.json, made by build_catchup.py from research/catchup.json): what comes next, what
// is left, what is new. No page and no network here, so tools/test-catchup.mjs can test it.
//   read    a function: has the member read this item? (id) → true | false
//   row     a member's tick as ticks.js gives it: [ms, version that was read], or undefined
const DAY = 86_400_000;
const RECENT = 14 * DAY;       // a browser that has never shown the list calls new what came in the last two weeks
const VISIT = 30 * 60_000;     // the list opened again within half an hour is the same look at it

/** All items in one row, each with its group. The groups: the stages of the path (path: true), the topics, those that rest last,
    behind them the papers of each topic (of: the topic), which are read and counted apart, and the parts of "How to read" (way: true),
    which are counted by themselves only: they are in nothing that says how far somebody is, and never new. */
export function flat(d) {
  const topics = [...d.topics].sort((a, b) => !!a.rest - !!b.rest);
  const papers = topics.filter((g) => (g.papers || []).length).map((g) => ({ id: g.id + ":papers", of: g.id, rest: g.rest, en: g.en, ko: g.ko, items: g.papers.filter((p) => !p.as).map(paper) }));
  const group = (g, k, path) => ({ ...g, k, path, items: g.items.map((x) => ({ ...x, group: k, path })) });
  const ways = (d.ways || []).map((g) => ({ ...g, way: true, items: g.items.map((x) => ({ ...x, way: true })) }));
  const groups = [...d.path.map((g, k) => group(g, k, true)), ...[...topics, ...papers, ...ways].map((g, k) => group(g, d.path.length + k, false))];
  return { groups, items: groups.flatMap((g) => g.items) };
}
/** A paper of a topic in the form of an item. Its title is its own in both languages. One that stands in the list as an item already
    (as: that item) is not repeated: the two share the tick. */
function paper(p) {
  const w = { title: p.title, text: whoOf(p) + ", " + p.year };
  return { ...p, en: w, ko: w };
}
export const whoOf = (p) => [p.by, p.venue].filter(Boolean).join(", ");
export const paperId = (p) => p.as || p.id;

const sameRow = (a, b) => (a.path ? b.path : a.group === b.group); // the path is one row, each topic its own, and its papers too

/** The next item that is still open: after `cur` in its row (the path, or the topic), else the first of that row. Skipping
    `cur` never leads back to it. null: nothing is left there. */
export function nextOpen(items, read, cur) {
  const c = items.find((x) => x.id === cur), row = c ? items.filter((x) => sameRow(c, x)) : items.filter((x) => x.path);
  const open = (x) => x.id !== cur && !read(x.id), at = row.indexOf(c);
  return row.slice(at + 1).find(open) || row.find(open) || null;
}

/** The item before this one in its row, or null. */
export function before(items, cur) {
  const c = items.find((x) => x.id === cur), row = c ? items.filter((x) => sameRow(c, x)) : [];
  return row[row.indexOf(c) - 1] || null;
}

/** { n, of, left }: how many are read, how many there are, and the minutes of the open ones. */
export function count(items, read) {
  const open = items.filter((x) => !read(x.id));
  return { n: items.length - open.length, of: items.length, left: open.reduce((a, x) => a + x.minutes, 0) };
}

/** Where a member goes on: the item they were at, while it is not read; else the first open one of the path. null: all is read. */
export const resume = (items, read, at = "") => items.find((x) => x.id === at && !read(at)) || items.find((x) => x.path && !read(x.id)) || null;

/* ---------- New and Updated ---------- */
// This browser remembers what the list has shown: { at: time of the last look, ids: { "item@rev": how often } }.
const key = (x) => `${x.id}@${x.rev}`;
const born = (x) => (x.added ? Date.parse(x.added + "T00:00:00Z") : 0);

/** "upd": the member read an older version. "new": it came later than the list (added), is not read, and the list has not been
    looked at twice since. row: the member's tick, seen: what the list has shown. */
export function mark(x, row, seen, now) {
  if (x.way) return "";
  if (row) return row[1] < x.rev ? "upd" : "";
  if (!x.added || (seen ? (seen.ids[key(x)] || 0) >= 2 : now - born(x) > RECENT)) return "";
  return "new";
}

/** Something new or updated that this member has not been shown in the list: the dot on the book icon. */
export const news = (items, rowOf, seen, now) => items.some((x) => mark(x, rowOf(x.id), seen, now) && !(seen && seen.ids[key(x)]));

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
const words = (s) => { try { return decodeURIComponent(s); } catch (e) { return s; } };
export const docHref = (path, hash = "") => "#doc/" + path.split("/").map(encodeURIComponent).join("/") + (hash && "#" + encodeURIComponent(words(hash.replace(/^#/, ""))));

/** What an address (location.hash) shows: { list } · { id, k }: an item's text, or its k-th report in detail (an id of a stage, a topic or
    a part of "How to read" is the list with that fold open: catchup.js) · { doc, sec }: any other text, reached by a link · null: another
    page of the site. */
export function parse(hash) {
  const h = words(String(hash).replace(/^#/, ""));
  if (h === "catchup") return { list: true };
  const i = h.match(/^catchup\/([a-z0-9-]{1,64})(?:\/([1-9]))?$/), d = h.match(/^doc\/([^#]+\.md)(?:#(.*))?$/i);
  return i ? { id: i[1], k: +(i[2] || 0) } : d ? { doc: d[1], sec: d[2] || "" } : null;
}

/** Where an item is read: "text" (a Markdown file, shown here), "place" (#…, another page of the site), "out" (https://…). */
export const kind = (to) => (/^https?:/.test(to) ? "out" : to[0] === "#" ? "place" : "text");
/** Does the address show this place? What is chosen there belongs to it: #calendar and #calendar/week. */
export const isAt = (to, hash) => kind(to) === "place" && (hash === to || hash.startsWith(to + "/"));
