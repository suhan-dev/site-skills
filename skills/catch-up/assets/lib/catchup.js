// Catch up: who has read what, and where everybody is. functions/api/catchup.js uses this; site/js/ticks.js keeps the ticks in the
// browser until they are here. Two tables in the database bound as DB, made on first use (store.js):
//   progress       one row for each member and item that was ever ticked. at: when the member did it, by the server's clock; of two
//                  changes the later one stays. rev: the version of the item that was read. A tick taken back stays as done = 0,
//                  so that an older tick of another device does not bring it back
//   progress_last  one row for each member. at: a number that goes up with every change of theirs, across all members, so "what is
//                  new since N?" is answered from these few rows. place: the item or section they are at, and one word with its row and
//                  the heading (catchup-data.js packPlace); placed: since when
// The items are those of /data/catchup-ids.json, which build_catchup.py writes.
// store.js, api.js and site.js come from the skill cloudflare-free-plan and lie beside this file.
import { store } from "./store.js";
import { siteFile } from "./site.js";

export const MOST = 200; // ticks in one request
const db = store([
  "CREATE TABLE IF NOT EXISTS progress (member TEXT NOT NULL, item TEXT NOT NULL, done INTEGER NOT NULL, at INTEGER NOT NULL, rev INTEGER NOT NULL, PRIMARY KEY (member, item)) WITHOUT ROWID",
  "CREATE TABLE IF NOT EXISTS progress_last (member TEXT PRIMARY KEY, at INTEGER NOT NULL, place TEXT NOT NULL DEFAULT '', placed INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID",
]);

/** The ids of all items on the site, or null while the list can't be read. */
export async function itemIds(env) {
  const list = await siteFile(env, "/data/catchup-ids.json");
  return Array.isArray(list) ? new Set(list) : null;
}

const row = (r) => [r.at, r.done ? r.rev : 0]; // [ms, version that was read], version 0 = not read after all
const parsed = (s) => { try { const v = JSON.parse(s); return Array.isArray(v) ? v : null; } catch (e) { return null; } };

const LAST = "SELECT member, at, place, placed FROM progress_last";
/** What has changed since the number `since`, seen from the rows of progress_last. skip: a member whose rows the page has already. */
async function news(d, last, since, skip = "") {
  const top = last.reduce((a, r) => Math.max(a, r.at), 0), all = !(since > 0 && since <= top);
  const who = last.filter((r) => all || (r.at > since && r.member !== skip)).map((r) => r.member), read = Object.fromEntries(who.map((m) => [m, {}]));
  const rows = who.length ? (await d.prepare("SELECT member, item, done, at, rev FROM progress WHERE member IN (SELECT value FROM json_each(?))").bind(JSON.stringify(who)).all()).results : [];
  for (const r of rows) read[r.member][r.item] = row(r);
  return { since: top, read, at: Object.fromEntries(last.map((r) => [r.member, r.at])), places: Object.fromEntries(last.filter((r) => parsed(r.place)).map((r) => [r.member, [...parsed(r.place), r.placed]])) };
}

/** { since, read, at, places }: what is new since the number `since` that an earlier answer gave: all rows of the members with a change,
    everybody's own number (one that is lower than before tells a browser that the database was put back), and where everybody is. 0, or a number this database has not reached (it was restored): everybody's rows. */
export async function changes(env, since = 0) {
  const d = await db(env);
  return news(d, (await d.prepare(LAST).all()).results, since);
}

const whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const v = (i) => `json_extract(value, '$[${i}]')`; // of one change in the list: [item, done, ms, version]
const BEFORE = "SELECT at FROM progress_last WHERE member = ?1";
// a new number, but only when one of the changes is new to the table
const NUMBER = `INSERT INTO progress_last (member, at)
  SELECT ?1, max(?2, (SELECT coalesce(max(at), 0) + 1 FROM progress_last))
  WHERE EXISTS (SELECT 1 FROM json_each(?3) LEFT JOIN progress p ON p.member = ?1 AND p.item = ${v(0)} WHERE p.at IS NULL OR p.at < ${v(2)})
  ON CONFLICT (member) DO UPDATE SET at = excluded.at`;
const STORE = `INSERT INTO progress (member, item, done, at, rev) SELECT ?1, ${v(0)}, ${v(1)}, ${v(2)}, ${v(3)} FROM json_each(?2) WHERE true
  ON CONFLICT (member, item) DO UPDATE SET done = excluded.done, at = excluded.at, rev = excluded.rev WHERE excluded.at > progress.at`;
const GOT = `SELECT item, done, at, rev FROM progress WHERE member = ?1 AND item IN (SELECT ${v(0)} FROM json_each(?2))`;
const PLACE = `INSERT INTO progress_last (member, at, place, placed) VALUES (?1, 0, ?2, ?3)
  ON CONFLICT (member) DO UPDATE SET place = excluded.place, placed = excluded.placed WHERE excluded.placed > progress_last.placed`;

/**
 * Keeps changes of one member. ticks: [[item, ms, rev], …], rev 0 = not read after all. place: [item, heading, ms] or null.
 * → what changes() gives, and got: what the table now holds for these items (another device may have been later), refused: the names
 * it does not know. The same changes sent twice write nothing the second time, and move no number, so no other page reads for them.
 */
export async function save(env, member, known, { ticks = [], place = null, since = 0 }, now = Date.now()) {
  const last = new Map(), refused = [];
  for (const t of ticks) {
    const [item, at, rev] = Array.isArray(t) ? t : [];
    if (typeof item !== "string" || !known.has(item) || !whole(at, 1, 1e14) || !whole(rev, 0, 9999)) { refused.push(String(item).slice(0, 100)); continue; }
    const ms = Math.min(at, now); // a clock that is ahead must not win for ever
    if (!last.has(item) || last.get(item)[2] <= ms) last.set(item, [item, rev ? 1 : 0, ms, rev]);
  }
  const d = await db(env), list = JSON.stringify([...last.values()]);
  const todo = [d.prepare(BEFORE).bind(member)]; // always, also for a place alone: another device may have ticked in the meantime
  if (last.size) todo.push(d.prepare(NUMBER).bind(member, now, list), d.prepare(STORE).bind(member, list), d.prepare(GOT).bind(member, list));
  const [item, head, at] = Array.isArray(place) ? place : [];
  if (typeof item === "string" && known.has(item) && typeof head === "string" && whole(at, 1, 1e14))
    todo.push(d.prepare(PLACE).bind(member, JSON.stringify([item, head.slice(0, 200)]), Math.min(at, now)));
  const out = await d.batch([...todo, d.prepare(LAST)]); // one transaction: nothing of another device falls between the change and the answer
  const before = out[0].results.length ? out[0].results[0].at : 0;
  const got = last.size ? Object.fromEntries(out[3].results.map((r) => [r.item, row(r)])) : {};
  // one's own rows go back whole when another device had changed them since, or when none were here (a database that was emptied: the
  // browser sees what is missing and sends it again); else what was sent is all that is new
  return { ...(await news(d, out.at(-1).results, since, since && before && before <= since ? member : "")), got, refused };
}
