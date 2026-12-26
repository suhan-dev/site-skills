// What the header has to know about Catch up on every page, without the rest of it: whether the book icon gets its dot, and whether
// somebody here is in the middle of reading. For a site that loads a tab's code only when the tab is opened. No page and no server here:
// it reads what this browser has kept, and one small file of the build.
//
//   import { catchupNew, catchupBusy } from "./catchup-dot.js";
//   catchupNew(member).then((yes) => { button.querySelector(".btn-dot").hidden = !yes; });
//   if (catchupBusy(member)) loadCatchup();     // its guide stands beside a text, or ticks wait to be sent: load it now, not on the press
//
// A tick made on another device is not known before Catch up itself has asked the server; until then the dot may stand for something
// that was read there. The rest of Catch up takes mark(), news() and the names of the kept things from here, so that both say the same.
const DAY = 86_400_000;
export const RECENT = 14 * DAY; // a browser that has never shown the list calls new what came in the last two weeks
const PREFIX = "site_ticks_";   // one key in localStorage for each member; two sites on one address need two words
export const keyFor = (member) => PREFIX + member;
export const placeKey = (member) => "catchup_place:" + member;
export const seenKey = (member) => "catchup_seen:" + member;
const kept = (key) => { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (e) { return null; } };

/* ---------- New and Updated ---------- */
// This browser remembers what the list has shown: { at: time of the last look, ids: { "item@rev": how often } }.
export const key = (x) => `${x.id}@${x.rev}`;
export const born = (x) => (x.added ? Date.parse(x.added + "T00:00:00Z") : 0);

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

/** The same from the small file of the build (catchup_new() in build_catchup.py: what has a day or a second version). No answer: false. */
export async function catchupNew(member, url = "/data/catchup-new.json") {
  const list = await fetch(url, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null), s = kept(keyFor(member)) || {};
  const rows = { ...(s.read || {})[member], ...s.q };
  return Array.isArray(list) && news(list, (id) => (rows[id] && rows[id][1] ? rows[id] : undefined), kept(seenKey(member)), Date.now());
}

/** Does this browser hold ticks that the server does not have? */
export const ticksWait = (member) => Object.keys((kept(keyFor(member)) || {}).q || {}).length > 0;
/** Is somebody in the middle of reading here (the guide stands beside a text), or do ticks wait? Then Catch up is needed at once. */
export const catchupBusy = (member) => !!(kept(placeKey(member)) || {}).open || ticksWait(member);
