// "Find a time": polls that ask the team when they are free (functions/api/polls.js uses this; the page is site/js/polls.js).
//
// A poll has a title, a run of days and the hours of a day it asks about. Every member marks half-hour slots; the marks are
// kept as one string of 0s and 1s, day after day, so an answer is one row however long the poll is. "No time works for me" is an
// answer of its own, the word "none" in place of that string; a grid with nothing marked is no answer. Anyone on the team can
// put a time from it on the shared Google Calendar. Who asked can change the title while the poll is open; the days and the hours
// stay, because the answers are marked on them.
// Nothing ends a poll by itself: not a time on the calendar, not that everybody has answered, not its last day. A member
// ends it, with the time that is on the calendar or without one, and can open it again. Only who asked can delete it.
//
// Two D1 tables in the database bound as DB, made on first use (lib/store.js). The members come from the signed-in session;
// no name or address is typed or stored. Days and times are the team's (lib/days.js).
import { store } from "./store.js";
import { HOUR, isDay, addDays, daysFrom, clockAt, at, dayWords } from "./days.js";

export const STEP = 30; // minutes in a slot
// The hours a poll asks about when the member who makes it says nothing else: 9:00 to midnight. The page's form starts with them.
// Every poll keeps the hours it was made with, so changing these two changes new polls only.
export const DAY_FROM = 9 * 60, DAY_TO = 24 * 60;
export const MAX_DAYS = 31, MAX_TITLE = 120, AHEAD = 366;
export const KEEP_DAYS = 14; // so long after its last day a poll that nobody has ended is still in the list
export const NONE = "none"; // an answer: no time works. The page has the same word (site/js/poll-grid.js)
const GRACE = 60_000; // two answers of one member this close together: the one that arrives last counts
const CLAIM = 60_000; // while an event is being made nobody else can take a time; longer than this, and that had failed

const db = store([
  `CREATE TABLE IF NOT EXISTS polls (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, member TEXT NOT NULL,
    title TEXT NOT NULL, day_from TEXT NOT NULL, day_to TEXT NOT NULL, t0 INTEGER NOT NULL, t1 INTEGER NOT NULL,
    done INTEGER NOT NULL DEFAULT 0, claim INTEGER NOT NULL DEFAULT 0,
    pick_day TEXT NOT NULL DEFAULT '', pick_t0 INTEGER NOT NULL DEFAULT 0, pick_t1 INTEGER NOT NULL DEFAULT 0,
    event_id TEXT NOT NULL DEFAULT '')`,
  // only the open polls: the question every page asks once a minute reads these and never the old ones
  "CREATE INDEX IF NOT EXISTS polls_open ON polls (day_to) WHERE done = 0",
  `CREATE TABLE IF NOT EXISTS poll_votes (poll_id INTEGER NOT NULL, member TEXT NOT NULL, ts INTEGER NOT NULL,
    slots TEXT NOT NULL, PRIMARY KEY (poll_id, member)) WITHOUT ROWID`,
]);

const CONTROL = /[\u0000-\u001F\u007F-\u009F]/g;
const oneLine = (v) => (typeof v === "string" ? v.replace(CONTROL, " ").replace(/\s+/g, " ").trim() : "");
const length = (p) => (daysFrom(p.from, p.to) + 1) * ((p.t1 - p.t0) / STEP);

const titleOf = (v) => [...oneLine(v)].slice(0, MAX_TITLE).join("");

/** A posted body → { poll: { title, from, to, t0, t1 } } or { error }. Hours: hourFrom and hourTo, whole ones from 0 to 24; without
 *  them (an older page) DAY_FROM and DAY_TO. */
export function readPoll(b, now = Date.now()) {
  const title = titleOf(b.title), { from, to, hourFrom = DAY_FROM / 60, hourTo = DAY_TO / 60 } = b, today = clockAt(now).day;
  if (!title) return { error: "title" };
  if (!isDay(from) || !isDay(to)) return { error: "date" };
  if (to < from) return { error: "order" };
  if (from < today) return { error: "past" };
  if (daysFrom(from, to) + 1 > MAX_DAYS || to > addDays(today, AHEAD)) return { error: "long" };
  if (![hourFrom, hourTo].every((h) => Number.isInteger(h) && h >= 0 && h <= 24) || hourTo <= hourFrom) return { error: "hours" };
  return { poll: { title, from, to, t0: hourFrom * 60, t1: hourTo * 60 } };
}

/** The answer fits the poll: one 0 or 1 for every slot, or NONE. */
export const slotsOk = (p, s) => s === NONE || (typeof s === "string" && s.length === length(p) && /^[01]*$/.test(s));

/** The time asked for lies inside the poll: { day, t0, t1 } in minutes after midnight, on the half hour. */
export const pickOk = (p, k) => !!k && isDay(k.day) && k.day >= p.from && k.day <= p.to
  && [k.t0, k.t1].every((v) => Number.isInteger(v) && v % STEP === 0) && k.t0 >= p.t0 && k.t1 <= p.t1 && k.t0 < k.t1;

// done in the table: 0 open, 1 ended with the time that is on the calendar (pick_…), 2 ended without one
function shape(r, votes) {
  const p = {
    id: Number(r.id), ts: Number(r.ts), member: String(r.member), title: String(r.title), from: String(r.day_from), to: String(r.day_to),
    t0: Number(r.t0), t1: Number(r.t1), step: STEP, done: !!Number(r.done), timed: Number(r.done) === 1, pick: null, votes: {},
  };
  if (r.pick_day) p.pick = { day: String(r.pick_day), t0: Number(r.pick_t0), t1: Number(r.pick_t1), event: String(r.event_id) };
  for (const v of votes) if (Number(v.poll_id) === p.id) p.votes[v.member] = String(v.slots);
  return p;
}

/** The polls that nobody has ended, the oldest first; not those whose last day was over KEEP_DAYS ago. */
export async function open(env, now = Date.now()) {
  const d = await db(env), since = addDays(clockAt(now).day, -KEEP_DAYS);
  const [a, b] = await d.batch([
    d.prepare("SELECT * FROM polls WHERE done = 0 AND day_to >= ?").bind(since),
    d.prepare("SELECT v.* FROM polls p JOIN poll_votes v ON v.poll_id = p.id WHERE p.done = 0 AND p.day_to >= ?").bind(since),
  ]);
  return a.results.map((r) => shape(r, b.results)).sort((x, y) => x.id - y.id);
}

export async function get(env, id) {
  const d = await db(env);
  const [a, b] = await d.batch([
    d.prepare("SELECT * FROM polls WHERE id = ?").bind(id),
    d.prepare("SELECT * FROM poll_votes WHERE poll_id = ?").bind(id),
  ]);
  return a.results.length ? shape(a.results[0], b.results) : null;
}

export async function add(env, member, p, now = Date.now()) {
  const d = await db(env);
  const r = await d.prepare("INSERT INTO polls (ts, member, title, day_from, day_to, t0, t1) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *")
    .bind(now, member, p.title, p.from, p.to, p.t0, p.t1).first();
  return shape(r, []);
}

/** Another title for an open poll, by the member who asked. → "" when it is changed, "title", or why not: "maker", "done", "none". */
export async function rename(env, member, id, title) {
  const d = await db(env), to = titleOf(title);
  if (!to) return "title";
  const r = await d.prepare("UPDATE polls SET title = ? WHERE id = ? AND member = ? AND done = 0").bind(to, id, member).run();
  if (r.meta.changes > 0) return "";
  const p = await d.prepare("SELECT member FROM polls WHERE id = ?").bind(id).first();
  return !p ? "none" : p.member !== member ? "maker" : "done";
}

/**
 * A member's answer, the whole of it; only while the poll is open. Nothing marked takes the answer back: the member is asked
 * again. → "" when it is kept, "done" when the poll was ended meanwhile, "newer" when it waited in a browser for a connection
 * (age: how long, in ms) and the member has answered since, on another device: it never takes the place of that answer.
 */
export async function vote(env, id, member, slots, now = Date.now(), age = 0) {
  const d = await db(env);
  if (age > 0) {
    const was = await d.prepare("SELECT ts FROM poll_votes WHERE poll_id = ? AND member = ?").bind(id, member).first();
    if (was && Number(was.ts) > now - age + GRACE) return "newer";
  }
  if (slots !== NONE && !slots.includes("1")) {
    const [, open] = await d.batch([
      d.prepare("DELETE FROM poll_votes WHERE poll_id = ?1 AND member = ?2 AND EXISTS (SELECT 1 FROM polls WHERE id = ?1 AND done = 0)").bind(id, member),
      d.prepare("SELECT id FROM polls WHERE id = ? AND done = 0").bind(id),
    ]);
    return open.results.length > 0 ? "" : "done";
  }
  const r = await d.prepare(
    `INSERT INTO poll_votes (poll_id, member, ts, slots) SELECT id, ?, ?, ? FROM polls WHERE id = ? AND done = 0
     ON CONFLICT (poll_id, member) DO UPDATE SET ts = excluded.ts, slots = excluded.slots`
  ).bind(member, now, slots, id).run();
  return r.meta.changes > 0 ? "" : "done";
}

// A time for the calendar: claim → make the event → put (or release when the calendar refused). Two members who press the
// button in the same second make one event. The poll goes on.
export async function claim(env, id, now = Date.now()) {
  const d = await db(env);
  const r = await d.prepare("UPDATE polls SET claim = ? WHERE id = ? AND done = 0 AND claim < ?").bind(now, id, now - CLAIM).run();
  return r.meta.changes > 0;
}
export async function release(env, id) {
  const d = await db(env);
  await d.prepare("UPDATE polls SET claim = 0 WHERE id = ?").bind(id).run();
}
export async function put(env, id, k, eventId) {
  const d = await db(env);
  await d.prepare("UPDATE polls SET claim = 0, pick_day = ?, pick_t0 = ?, pick_t1 = ?, event_id = ? WHERE id = ?")
    .bind(k.day, k.t0, k.t1, String(eventId || ""), id).run();
}

/** Ends a poll (timed: with the time that is on the calendar, if there is one) or opens it again. */
export async function setDone(env, id, done, timed) {
  const d = await db(env);
  await d.prepare("UPDATE polls SET claim = 0, done = CASE WHEN ?1 = 0 THEN 0 WHEN ?2 = 1 AND pick_day <> '' THEN 1 ELSE 2 END WHERE id = ?3")
    .bind(done ? 1 : 0, timed ? 1 : 0, id).run();
}

/** → "" when it is gone, "owner" when somebody else asked, "none" when there is no such poll. */
export async function remove(env, member, id) {
  const d = await db(env);
  const r = await d.prepare("DELETE FROM polls WHERE id = ? AND member = ?").bind(id, member).run();
  if (r.meta.changes > 0) { await d.prepare("DELETE FROM poll_votes WHERE poll_id = ?").bind(id).run(); return ""; }
  return (await d.prepare("SELECT id FROM polls WHERE id = ?").bind(id).first()) ? "owner" : "none";
}

/* ---------- what the others hear ---------- */
// An item for lib/news.js notifyMembers: { key, to, by, title, body, url, expires }. key: once per key, whoever asks for it.
// to: member ids, or null for everyone. by: who caused it and hears nothing. No names and no answers: a lock screen is public.
function span(p) {
  const a = dayWords(p.from), b = dayWords(p.to);
  return p.from === p.to ? a : { en: `${a.en} – ${b.en}`, ko: `${a.ko} – ${b.ko}` };
}
export const openPath = (id) => `/?poll=${id}#calendar`;
const item = (p, key, to, by, title, body) => ({ key, to, by, title, body, url: openPath(p.id), expires: at(p.to, p.t1) });
const both = (f) => ({ en: f("en"), ko: f("ko") });

/** To everyone but the member who asked: a new poll. */
export const newsAsked = (p) => item(p, `poll:new:${p.id}`, null, p.member,
  { en: "Find a time", ko: "일정 투표" }, both((l) => `${p.title} · ${span(p)[l]}`));

/** To the member who asked, once everyone on the team has answered; null before that. by: whose answer was the last. */
export function newsAnswered(p, ids, by) {
  if (!ids.length || !ids.every((m) => m in p.votes)) return null;
  return item(p, `poll:all:${p.id}`, [p.member], by, { en: "Everyone has answered", ko: "모두 답함" }, { en: p.title, ko: p.title });
}

// One reminder to a member who has not answered: a day after the poll was made, or the evening before its first day if that
// comes sooner, but never within three hours of the poll itself, and only between 9:00 and 22:00.
export function remindAt(p) {
  const t = Math.max(p.ts + 3 * HOUR, Math.min(p.ts + 24 * HOUR, at(p.from, -4 * 60))), { day, min } = clockAt(t);
  if (min < 9 * 60) return at(day, 9 * 60);
  return min >= 22 * 60 ? at(addDays(day, 1), 9 * 60) : t;
}
/** For lib/due.js of ios-webapp-push: polls: async (env, now) => reminders(await open(env, now), await memberIds(env), now) */
export function reminders(polls, ids, now = Date.now()) {
  const out = [];
  for (const p of polls) {
    if (now < remindAt(p) || now >= at(p.to, p.t1)) continue;
    for (const m of ids) {
      if (m in p.votes) continue;
      out.push(item(p, `poll:remind:${p.id}:${m}`, [m], "", { en: "When are you free?", ko: "되는 시간 표시하기" }, both((l) => `${p.title} · ${span(p)[l]}`)));
    }
  }
  return out;
}
