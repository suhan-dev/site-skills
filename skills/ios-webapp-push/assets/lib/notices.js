// Team notices: a short message from the team to the members' devices ("please read this"), pushed once.
//
// The list is site/data/notices.json, served as /data/notices.json and read here through env.ASSETS (lib/site.js). A notice
// goes out with the deploy that adds it, so whoever may merge to main decides what is sent. One entry:
//   { "id": "2027-01-11-reading", "title": "…", "body": "…", "url": "/#records", "until": "2027-01-18", "to": ["alex"] }
//   id     letters, digits, '-' and '_', at most 64; a sent id is never sent again, so a new notice needs a new id
//   title  at most 60 characters, body at most 180 (one line each; a lock screen is public, so no names or numbers
//          that shouldn't be seen)
//   url    a path on this site ("/…"); a tap on the notification opens it
//   until  the last day (the team's time zone) on which it is sent and kept in the bell
//   to     optional: member ids from team.json; without it, every member
// The minute tick (lib/push.js, kind 'notice') pushes a notice it hasn't sent yet to every device of its members, once
// (table notice_sent). Notices don't follow the per-device switches. The bell lists the notices that are still current,
// with a dot until the member has opened the bell or the notification (table notice_read). Tests: tests/test-notices.mjs.
import { siteFile, team } from "./site.js";
import { store } from "./store.js";
import { zonedISO } from "./gcal.js";

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TITLE_MAX = 60, BODY_MAX = 180;
const line = (s) => String(s || "").replace(/\s+/g, " ").trim();

const tables = store([
  "CREATE TABLE IF NOT EXISTS notice_sent (id TEXT PRIMARY KEY, at INTEGER NOT NULL)",
  `CREATE TABLE IF NOT EXISTS notice_read (member TEXT NOT NULL, id TEXT NOT NULL, at INTEGER NOT NULL,
    PRIMARY KEY (member, id))`,
]);
export const noticeTables = (env) => tables(env);

/** 00:00 of the day after `until` in the team's zone: the notice is over from then on. NaN for a day that doesn't exist. */
export function endOf(until) {
  if (!DAY.test(String(until || ""))) return NaN;
  const noon = Date.parse(until + "T12:00:00Z");
  if (!isFinite(noon) || new Date(noon).toISOString().slice(0, 10) !== until) return NaN; // 2027-02-30
  return Date.parse(zonedISO(new Date(noon + 86400e3).toISOString().slice(0, 10)));
}

/** One entry of notices.json → a clean notice, or a reason it is refused (tests/test-notices.mjs prints these). */
export function check(n, members) {
  if (!n || typeof n !== "object" || Array.isArray(n)) return { error: "not an object" };
  const id = String(n.id || "");
  if (!ID.test(id)) return { error: "id: letters, digits, '-' and '_' only (at most 64)" };
  const title = line(n.title), body = line(n.body);
  if (!title || title.length > TITLE_MAX) return { error: `${id}: title of 1–${TITLE_MAX} characters` };
  if (!body || body.length > BODY_MAX) return { error: `${id}: body of 1–${BODY_MAX} characters` };
  const url = String(n.url || "");
  if (!/^\/(?!\/)[^\s\\]*$/.test(url) || url.length > 300) return { error: `${id}: url must be a path on this site, starting with one "/"` };
  if (!isFinite(endOf(n.until))) return { error: `${id}: until must be a day, YYYY-MM-DD` };
  let to = members.slice();
  if (n.to !== undefined) {
    if (!Array.isArray(n.to) || !n.to.length || n.to.some((m) => !members.includes(m))) return { error: `${id}: to must list member ids from team.json` };
    to = members.filter((m) => n.to.includes(m));
  }
  return { notice: { id, title, body, url, until: n.until, to } };
}

/** The notices of the list that are well formed, have a unique id and are not over yet (in file order). */
export function current(list, members, now) {
  const out = [], ids = new Set();
  for (const n of Array.isArray(list) ? list : []) {
    const c = check(n, members);
    if (!c.notice || ids.has(c.notice.id)) continue;
    ids.add(c.notice.id);
    if (now < endOf(c.notice.until)) out.push(c.notice);
  }
  return out;
}

/** The current notices of the deployed site (data/notices.json, data/team.json through env.ASSETS); [] without them. */
export async function currentNotices(env, now = Date.now()) {
  const [list, t] = await Promise.all([siteFile(env, "/data/notices.json"), team(env)]);
  return current(list, t.members.map((m) => m.id), now);
}

/** The link in the pushed notification: the notice's url with ?notice=<id>, so opening it marks it read. */
export function pushUrl(n) {
  const u = new URL(n.url, "https://site.local");
  u.searchParams.set("notice", n.id);
  return u.pathname + u.search + u.hash;
}

/** The member's current notices, newest first, each with read: true | false. */
export async function noticesFor(env, member, now = Date.now()) {
  const mine = (await currentNotices(env, now)).filter((n) => n.to.includes(member)).reverse();
  const out = ({ to, ...n }, read) => ({ ...n, read });
  if (!mine.length || !env.DB) return mine.map((n) => out(n, false));
  const d = await noticeTables(env);
  const { results } = await d.prepare("SELECT id FROM notice_read WHERE member = ?").bind(member).all();
  const read = new Set(results.map((r) => r.id));
  return mine.map((n) => out(n, read.has(n.id)));
}

/** Mark the member's notices read (ids that are current notices of theirs; others are ignored). → the ids marked. */
export async function markRead(env, member, ids, now = Date.now()) {
  const mine = new Set((await currentNotices(env, now)).filter((n) => n.to.includes(member)).map((n) => n.id));
  const pick = [...new Set(ids)].filter((id) => mine.has(id));
  if (!pick.length) return [];
  const d = await noticeTables(env);
  await d.batch(pick.map((id) => d.prepare("INSERT OR IGNORE INTO notice_read (member, id, at) VALUES (?, ?, ?)").bind(member, id, now)));
  return pick;
}
