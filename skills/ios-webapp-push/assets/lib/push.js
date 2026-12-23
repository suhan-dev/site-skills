// Notifications for the installed app (web push): who gets what, and when.
//
//   New event      — an event appears on the shared Google Calendar for the first time, added on the site or in Google
//                    Calendar. Site-added events go out right away (notifyCreated, from POST /api/events); the rest are
//                    found by the minute tick with an incremental Google list (syncToken). The very first tick only
//                    records what is already there, so deploys and existing events never notify. The member who added it
//                    on the site is skipped. A recurring series is one event. More than BULK at once → one summary.
//   Event changed  — a member changes the title, day or time of an event on the site, or deletes it (notifyChanged): one push to
//                    everyone else, under the switch of new events. A change waits HOLD after the first one, so several
//                    changes in a row are told once, with the last state, and is told SOON before the start at the latest.
//                    A deleted event is told at once. Nothing for a new place or note, nor for an event that is over.
//   30 minutes     — timed events only. Each tick reads the next 31 minutes from Google and queues one reminder per
//                    device for an event starting 24–30.5 minutes from now. The key (event, start, device) makes it once;
//                    a moved event has a new start, so it gets a new reminder; before sending, the start is checked
//                    again, so a moved or deleted event's old reminder is dropped.
//   Team news      — polls and whatever else the team's own tools have to say (group-poll). Two ways in, the same item:
//                    notifyMembers(env, item) sends one at once, because an API call made it; lib/due.js hands the minute tick
//                    what has come due, such as a reminder. An item goes to the members it names (or to everyone), not to the
//                    one who caused it, once per key, and not after it has expired.
//   Chat messages  — an item like those, of kind "chat", with a switch of its own (team-chat).
//   Language       — each device gets its texts in the language its page is set to.
//   Devices        — with the Google sign-in gate (lib/auth.js, skill google-signin-team-gate) a device belongs to the
//                    signed-in member; once that member is off ALLOWED_EMAILS, the next tick forgets the device.
//
// Needs lib/store.js (skill cloudflare-free-plan), and from the calendar layer (lib/gcal.js, skill shared-google-calendar):
// gcal, calPath, configured, fromGoogle, zonedISO.
// Without the sign-in gate, replace the auth import with: const allowedMembers = () => null;
//
// Storage: the D1 database bound to the Pages project as DB. The tables are created on first use. It also keeps the
// VAPID key pair and the tick secret (made on first use), so nothing secret lives in the repository or in variables.
// The tick is POST /api/push/tick with the header X-Push-Tick, sent every minute by push-cron/ (Pages has no cron).
import { allowedMembers } from "./auth.js";
import { gcal, calPath, configured, fromGoogle, zonedISO, TZ } from "./gcal.js";
import { b64u, newVapidKeys, sendPush } from "./webpush.js";
import { store } from "./store.js";
import { dueNews } from "./due.js";

// VAPID "sub": RFC 8292 allows an https URL instead of a mailto address (no personal email anywhere)
export const SUBJECT = "{{SITE_ORIGIN}}";
const MIN = 60_000;
const NEW_WINDOW = 12 * 60 * MIN; // a "new" event was created at most this long ago (a late tick never sends stale news)
const LEAD_MIN = 24 * MIN, LEAD_MAX = 30.5 * MIN; // reminder window before the start
const BULK = 3; // more new events than this in one pass → one "N new events" message
const HOLD = 5 * MIN; // a changed event waits this long for further changes
const SOON = 10 * MIN; // … but is told at the latest this long before it starts
const LEASE = 90_000; // a job being sent is held this long, so two ticks never send it twice
const MAX_TRIES = 4;

// the switches of a device: name on the page, column in push_subs, the kinds of job it lets through
const SWITCHES = [["notifyNew", "notify_new", ["new", "chg"]], ["notifyBefore", "notify_before", ["rem"]], ["notifyTeam", "notify_team", ["team"]],
  ["notifyChat", "notify_chat", ["chat"]]];
const columnOf = (kind) => SWITCHES.find(([, , kinds]) => kinds.includes(kind))[1];

const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS push_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)",
  `CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL,
    who TEXT NOT NULL DEFAULT '', notify_new INTEGER NOT NULL DEFAULT 1, notify_before INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`,
  "CREATE TABLE IF NOT EXISTS push_seen (event_id TEXT PRIMARY KEY, at INTEGER NOT NULL)",
  // next_at > 0: waiting (or leased) · next_at = 0: done, kept until expires_at so it is never queued again
  `CREATE TABLE IF NOT EXISTS push_jobs (kind TEXT NOT NULL, event_id TEXT NOT NULL, start_ms INTEGER NOT NULL,
    endpoint TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, url TEXT NOT NULL, tag TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0, next_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
    PRIMARY KEY (kind, event_id, start_ms, endpoint))`,
  "CREATE INDEX IF NOT EXISTS push_jobs_next ON push_jobs (next_at)",
];

// columns that push_subs got after devices were already saved in it (lib/store.js adds them where they are missing)
const tables = store(SCHEMA, [["push_subs", "notify_team", "INTEGER NOT NULL DEFAULT 1"], ["push_subs", "notify_chat", "INTEGER NOT NULL DEFAULT 1"],
  ["push_subs", "lang", "TEXT NOT NULL DEFAULT 'en'"]]);
const ready = (env) => (env.DB ? tables(env) : null);
export const hasStore = (env) => !!env.DB;

/* ---------- meta: keys, secret, sync state ---------- */
async function meta(d, k) {
  const r = await d.prepare("SELECT v FROM push_meta WHERE k = ?").bind(k).first();
  return r ? r.v : null;
}
async function setMeta(d, k, v) {
  await d.prepare("INSERT INTO push_meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(k, String(v)).run();
}
// made once: whoever inserts first wins, everyone reads the same value
async function once(d, k, make) {
  const have = await meta(d, k);
  if (have != null) return have;
  await d.prepare("INSERT OR IGNORE INTO push_meta (k, v) VALUES (?, ?)").bind(k, await make()).run();
  return meta(d, k);
}
const randomToken = () => b64u(crypto.getRandomValues(new Uint8Array(32)));

async function vapid(d) {
  const v = JSON.parse(await once(d, "vapid", async () => JSON.stringify(await newVapidKeys())));
  return { subject: SUBJECT, publicKey: v.publicKey, privateJwk: v.privateJwk };
}
export async function publicKey(env) {
  const d = await ready(env);
  return d ? (await vapid(d)).publicKey : null;
}

function same(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}
/** The minute tick's header matches the secret in D1 (constant-time). push-cron/worker.js reads the same row. */
export async function tickAllowed(env, request) {
  const given = request.headers.get("X-Push-Tick") || "";
  if (!given || request.method !== "POST") return false;
  const d = await ready(env);
  if (!d) return false;
  return same(given, await once(d, "tick_secret", async () => randomToken()));
}

/* ---------- subscriptions ---------- */
// Only real push services: Apple (iPhone), Google (Chrome), Mozilla, Microsoft
export function pushHostOk(endpoint) {
  try {
    const u = new URL(endpoint);
    const h = u.hostname;
    const known = h === "web.push.apple.com" || h.endsWith(".push.apple.com") || h === "fcm.googleapis.com" || h === "android.googleapis.com"
      || h === "updates.push.services.mozilla.com" || h.endsWith(".notify.windows.com");
    return known && u.protocol === "https:" && !u.port && !u.username && !u.password && endpoint.length <= 1400;
  } catch (e) {
    return false;
  }
}
/** { endpoint, p256dh, auth } from a PushSubscription's JSON, or null. */
export function subFrom(b) {
  const endpoint = b && typeof b.endpoint === "string" ? b.endpoint : "";
  const k = (b && b.keys) || {};
  if (!pushHostOk(endpoint) || !/^[A-Za-z0-9_-]{87}$/.test(k.p256dh || "") || !/^[A-Za-z0-9_-]{22}$/.test(k.auth || "")) return null;
  return { endpoint, p256dh: k.p256dh, auth: k.auth };
}
const prefsOut = (r) => ({ registered: !!r, ...Object.fromEntries(SWITCHES.map(([k, col]) => [k, r ? !!r[col] : true])) });
const whoOk = (w) => (/^[a-z0-9_-]{1,32}$/.test(String(w || "")) ? String(w) : "");

export async function readSub(env, sub) {
  const d = await ready(env);
  const r = await d.prepare("SELECT * FROM push_subs WHERE endpoint = ? AND auth = ?").bind(sub.endpoint, sub.auth).first();
  return prefsOut(r);
}

/** Save a device (new or changed keys) and any of its settings: the switches, who, lang. What is left out stays as it is. */
export async function saveSub(env, sub, b, now = Date.now()) {
  const d = await ready(env);
  const who = b.who === undefined ? null : whoOk(b.who), lang = b.lang === "ko" || b.lang === "en" ? b.lang : null;
  const on = SWITCHES.map(([k]) => (typeof b[k] === "boolean" ? (b[k] ? 1 : 0) : null));
  const cols = SWITCHES.map(([, col], i) => [col, `?${i + 7}`]);
  await d.prepare(`INSERT INTO push_subs (endpoint, p256dh, auth, who, lang, created_at, updated_at, ${cols.map(([c]) => c).join(", ")})
      VALUES (?1, ?2, ?3, coalesce(?4, ''), coalesce(?5, 'en'), ?6, ?6, ${cols.map(([, p]) => `coalesce(${p}, 1)`).join(", ")})
      ON CONFLICT (endpoint) DO UPDATE SET p256dh = ?2, auth = ?3, who = coalesce(?4, who), lang = coalesce(?5, lang), updated_at = ?6,
        ${cols.map(([c, p]) => `${c} = coalesce(${p}, ${c})`).join(", ")}`)
    .bind(sub.endpoint, sub.p256dh, sub.auth, who, lang, now, ...on).run();
  // a switch turned off also drops what is still waiting for that device
  const drop = SWITCHES.filter((_, i) => on[i] === 0).flatMap(([, , kinds]) => kinds.map((k) => `'${k}'`));
  if (drop.length) await d.prepare(`DELETE FROM push_jobs WHERE endpoint = ? AND kind IN (${drop.join(", ")}) AND next_at > 0`).bind(sub.endpoint).run();
  return readSub(env, sub);
}

export async function deleteSub(env, endpoint) {
  const d = await ready(env);
  await d.batch([
    d.prepare("DELETE FROM push_jobs WHERE endpoint = ?").bind(endpoint),
    d.prepare("DELETE FROM push_subs WHERE endpoint = ?").bind(endpoint),
  ]);
}

/* ---------- what a notification says, in the device's language ---------- */
const DOW = { en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], ko: ["일", "월", "화", "수", "목", "금", "토"] };
const WORDS = {
  en: { one: "New event", many: "New events", manyBody: (n, from) => `${n} events added · from ${from}`, rem: "In 30 minutes",
    chg: "Event changed", gone: "Event cancelled" },
  ko: { one: "새 일정", many: "새 일정", manyBody: (n, from) => `${n}개 추가됨 · ${from}부터`, rem: "30분 후",
    chg: "일정 변경", gone: "일정 취소" },
};
const wordsOf = (lang) => WORDS[lang] || WORDS.en;
const say = (v, lang) => (v && typeof v === "object" ? v[lang] || v.en || "" : String(v || "")); // { en, ko } or a plain text
// "Tue 12/22 · 10:50 · Weekly sync" · "12/22 (화) 10:50 · 주간 회의" (the team's zone, TZ). No location, notes or names: a lock
// screen is public.
function whenText(ev, lang) {
  const [y, m, dd] = ev.start.split("-").map(Number), w = new Date(Date.UTC(y, m - 1, dd)).getUTCDay();
  const day = lang === "ko" ? `${m}/${dd} (${DOW.ko[w]})` : `${DOW.en[w]} ${m}/${dd}`;
  return ev.allDay ? day : lang === "ko" ? `${day} ${ev.startTime}` : `${day} · ${ev.startTime}`;
}
const short = (s, n = 70) => { s = String(s || "").replace(/\s+/g, " ").trim() || "(no title)"; return s.length > n ? s.slice(0, n - 1) + "…" : s; };
// a tap opens the app on that day with the event open (the #calendar hash skips the intro)
const openUrl = (id, date) => `/?event=${encodeURIComponent(id)}&date=${date}#calendar`;
const tagOf = (s) => s.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);

function newMessage(g, lang) {
  const ev = fromGoogle(g);
  return { title: wordsOf(lang).one, body: `${whenText(ev, lang)} · ${short(ev.title)}`, url: openUrl(ev.id, ev.start), tag: tagOf("new-" + ev.id) };
}

/* ---------- queue ---------- */
const INSERT_JOB = `INSERT OR IGNORE INTO push_jobs (kind, event_id, start_ms, endpoint, title, body, url, tag, attempts, next_at, expires_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`;

async function queueNew(d, events, now) {
  if (!events.length) return 0;
  const { results: subs } = await d.prepare("SELECT endpoint, who, lang FROM push_subs WHERE notify_new = 1").all();
  if (!subs.length) return 0;
  let items;
  if (events.length > BULK) {
    // e.g. the official schedule added at once: one message, opening the earliest day
    const evs = events.map(fromGoogle).sort((a, b) => a.start.localeCompare(b.start));
    const first = evs[0];
    items = [{ id: "bulk-" + first.id, author: "", msg: (lang) => ({
      title: wordsOf(lang).many, body: wordsOf(lang).manyBody(events.length, whenText({ ...first, allDay: true }, lang)),
      url: `/?date=${first.start}#calendar`, tag: tagOf("new-bulk-" + now) }) }];
  } else {
    items = events.map((g) => ({ id: g.id, author: (g.extendedProperties && g.extendedProperties.shared && g.extendedProperties.shared.author) || "", msg: (lang) => newMessage(g, lang) }));
  }
  const stmts = [];
  for (const it of items) {
    for (const s of subs) {
      if (it.author && s.who && it.author === s.who) continue; // the member who added it on the site
      const m = it.msg(s.lang);
      stmts.push(d.prepare(INSERT_JOB).bind("new", it.id, 0, s.endpoint, m.title, m.body, m.url, m.tag, now, now + 2 * 86400e3));
    }
  }
  if (stmts.length) await d.batch(stmts);
  return items.length;
}

// record events as seen; returns the ones seen for the first time (in order)
async function markSeen(d, events, now) {
  if (!events.length) return [];
  const res = await d.batch(events.map((g) => d.prepare("INSERT OR IGNORE INTO push_seen (event_id, at) VALUES (?, ?)").bind(g.id, now)));
  return events.filter((_, i) => res[i] && res[i].meta && res[i].meta.changes > 0);
}

/* ---------- new events found in Google Calendar ---------- */
const SYNC_FIELDS = "nextPageToken,nextSyncToken,items(id,status,summary,start,end,created,recurringEventId,extendedProperties/shared)";

async function listChanges(env, token) {
  const items = [];
  let page = "";
  for (let i = 0; i < 40; i++) {
    const q = new URLSearchParams({ maxResults: "250", fields: SYNC_FIELDS });
    if (token) q.set("syncToken", token);
    if (page) q.set("pageToken", page);
    const r = await gcal(env, calPath(env, "/events?" + q));
    items.push(...((r && r.items) || []));
    if (r && r.nextPageToken) { page = r.nextPageToken; continue; }
    return { items, next: (r && r.nextSyncToken) || "" };
  }
  throw new Error("too many pages");
}

async function syncNew(env, d, now) {
  const first = !(await meta(d, "baseline_at"));
  let token = first ? "" : (await meta(d, "sync_token")) || "";
  let got;
  try {
    got = await listChanges(env, token);
  } catch (e) {
    if (e.google !== 410 || !token) throw e;
    got = await listChanges(env, ""); // the token expired: list everything again; the seen table still knows the old ones
  }
  // a recurring series counts once: its master event, never the changed single dates (recurringEventId)
  const live = got.items.filter((g) => g.id && g.status !== "cancelled" && !g.recurringEventId);
  const fresh = (await markSeen(d, live, now)).filter((g) => !first && now - (Date.parse(g.created || "") || 0) <= NEW_WINDOW);
  const queued = await queueNew(d, fresh, now);
  if (got.next && got.next !== token) await setMeta(d, "sync_token", got.next);
  if (first) await setMeta(d, "baseline_at", now);
  return { baseline: first, found: fresh.length, queued };
}

/** With Google sign-in a device belongs to a member on ALLOWED_EMAILS; one whose member left the list is forgotten. */
async function prune(env, d) {
  const keep = allowedMembers(env);
  if (!keep) return;
  const list = [...keep];
  if (!list.length) { await d.prepare("DELETE FROM push_subs").run(); return; }
  await d.prepare(`DELETE FROM push_subs WHERE who NOT IN (${list.map(() => "?").join(", ")})`).bind(...list).run();
}

/** POST /api/events made a new event: tell everyone else right away (the tick would find it within a minute anyway). */
export async function notifyCreated(env, g, now = Date.now()) {
  const d = await ready(env);
  if (!d || !g || !g.id) return;
  await prune(env, d);
  const fresh = await markSeen(d, [g], now);
  if (!fresh.length) return;
  await queueNew(d, fresh, now);
  await deliver(env, d, now, null);
}

/* ---------- changed and deleted events ---------- */
const msOf = (t) => Date.parse(t.dateTime || zonedISO(t.date)); // of a day: its midnight in the team's zone
const told = (g) => JSON.stringify([g.summary || "", !!g.start.date, msOf(g.start), msOf(g.end)]); // a new place or note tells nobody
/**
 * A member (by) changed an event on the site, or deleted it (is = null). was, is: before and after, as Google gives them. Never
 * throws. A waiting job has the time it is due in its key (start_ms), so it has next_at = start_ms until it is being sent. A
 * further change takes the waiting ones away and puts new ones in their place. Whoever changed it last hears nothing, also
 * not of what somebody else had changed just before.
 */
export async function notifyChanged(env, was, is, by = "", now = Date.now()) {
  try {
    const d = await ready(env);
    if (!d || !was || !was.id || (is && told(was) === told(is))) return;
    await prune(env, d);
    const { results: jobs } = await d.prepare("SELECT DISTINCT start_ms AS due, next_at = start_ms AS waits FROM push_jobs WHERE kind = 'chg' AND event_id = ?").bind(was.id).all();
    const drop = d.prepare("DELETE FROM push_jobs WHERE kind = 'chg' AND event_id = ? AND next_at = start_ms").bind(was.id);
    const g = is || was, end = msOf(g.end);
    if (end <= now) { await drop.run(); return; } // over
    let due = now;
    if (is) {
      const starts = [was, is].map((x) => msOf(x.start)).filter((t) => t > now).map((t) => t - SOON);
      due = Math.max(now, Math.min(now + HOLD, ...jobs.filter((j) => j.waits && j.due > now).map((j) => j.due), ...starts));
    }
    while (jobs.some((j) => !j.waits && j.due === due)) due++; // the key of one that was sent before
    const { results: subs } = await d.prepare("SELECT endpoint, lang FROM push_subs WHERE notify_new = 1 AND (who = '' OR who <> ?)").bind(whoOk(by)).all();
    const ev = fromGoogle(g);
    await d.batch([drop, ...subs.map((s) => d.prepare(INSERT_JOB).bind("chg", ev.id, due, s.endpoint, wordsOf(s.lang)[is ? "chg" : "gone"],
      `${whenText(ev, s.lang)} · ${short(ev.title)}`, is ? openUrl(ev.id, ev.start) : `/?date=${ev.start}#calendar`, tagOf("chg-" + ev.id), due, Math.min(end, due + 2 * 86400e3)))]);
    if (due <= now) await deliver(env, d, now, null); // else the minute tick
  } catch (e) { console.warn("event news", e && e.message); }
}

/* ---------- the team's own news ---------- */
// item = { key, kind, to, by, title, body, url, tag, expires }
//   kind     "team" (when it is left out) or "chat": the switch that it follows
//   key      what it is, e.g. "poll:new:12": a device gets an item with the same key once
//   to       member ids, or null for everyone; by: who caused it and hears nothing
//   title    and body: a text, or { en, ko }      url: where a tap leads, a path of this site      expires: epoch ms, not sent after it
//   tag      a newer notification with the same tag takes the place of the older one on the device; the key when it is left out
async function queueTeam(d, items, now) {
  const list = items.filter((x) => x && x.key && /^\/(?!\/)/.test(x.url || "/") && !(x.expires <= now));
  if (!list.length) return 0;
  const { results: subs } = await d.prepare("SELECT endpoint, who, lang, notify_team, notify_chat FROM push_subs").all();
  const stmts = [];
  for (const it of list) {
    for (const s of subs) {
      const kind = it.kind === "chat" ? "chat" : "team";
      if (!s[columnOf(kind)] || (it.by && it.by === s.who) || (it.to && !it.to.includes(s.who))) continue;
      stmts.push(d.prepare(INSERT_JOB).bind(kind, it.key, 0, s.endpoint, short(say(it.title, s.lang)), short(say(it.body, s.lang), 140), it.url || "/",
        tagOf(it.tag || it.key), now, Math.min(it.expires || Infinity, now + 28 * 86400e3)));
    }
  }
  if (stmts.length) await d.batch(stmts);
  return list.length;
}

/** News from an API call, sent right away to the members it names. Never throws: the API's own answer has gone out already. */
export async function notifyMembers(env, item, now = Date.now()) {
  try {
    const d = await ready(env);
    if (!d) return;
    await prune(env, d);
    if (await queueTeam(d, [item], now)) await deliver(env, d, now, null);
  } catch (e) { console.warn("team news", e && e.message); }
}

/* ---------- reminders ---------- */
async function queueReminders(env, d, now) {
  const q = new URLSearchParams({
    timeMin: new Date(now).toISOString(), timeMax: new Date(now + 31 * MIN).toISOString(),
    singleEvents: "true", orderBy: "startTime", maxResults: "100", timeZone: TZ,
    fields: "items(id,status,summary,start,end,recurringEventId)",
  });
  const r = await gcal(env, calPath(env, "/events?" + q));
  const upcoming = new Map(); // event id → start (ms), timed events only: what a waiting reminder is checked against
  const due = [];
  for (const g of (r && r.items) || []) {
    if (g.status === "cancelled" || !g.start || !g.start.dateTime) continue; // all-day events get no reminder
    const at = Date.parse(g.start.dateTime);
    if (!isFinite(at)) continue;
    upcoming.set(g.id, at);
    if (at - now > LEAD_MIN && at - now <= LEAD_MAX) due.push([g, at]);
  }
  const { results: subs } = due.length ? await d.prepare("SELECT endpoint, lang FROM push_subs WHERE notify_before = 1").all() : { results: [] };
  const stmts = [];
  for (const [g, at] of due) {
    const ev = fromGoogle(g);
    for (const s of subs) {
      stmts.push(d.prepare(INSERT_JOB).bind("rem", g.id, at, s.endpoint, wordsOf(s.lang).rem, `${whenText(ev, s.lang)} · ${short(ev.title)}`,
        openUrl(ev.id, ev.start), tagOf(`rem-${ev.id}-${at}`), now, at + 60 * MIN));
    }
  }
  if (stmts.length) await d.batch(stmts);
  return { upcoming, due: due.length };
}

/* ---------- sending ---------- */
// upcoming: the map from queueReminders (reminders are sent only when it is there, so their start can be checked)
async function deliver(env, d, now, upcoming) {
  const { results: jobs } = await d.prepare(`SELECT j.*, s.p256dh, s.auth, ${SWITCHES.map(([, col]) => "s." + col).join(", ")} FROM push_jobs j
      JOIN push_subs s ON s.endpoint = j.endpoint WHERE j.next_at > 0 AND j.next_at <= ? AND (j.kind <> 'rem' OR ?)
      ORDER BY j.next_at LIMIT 60`).bind(now, upcoming ? 1 : 0).all();
  if (!jobs.length) return { sent: 0, failed: 0, dropped: 0 };
  const keys = await vapid(d);
  const out = { sent: 0, failed: 0, dropped: 0 };
  await Promise.allSettled(jobs.map(async (j) => {
    const where = "WHERE kind = ? AND event_id = ? AND start_ms = ? AND endpoint = ?";
    const pk = [j.kind, j.event_id, j.start_ms, j.endpoint];
    const lease = now + LEASE;
    const got = await d.prepare(`UPDATE push_jobs SET next_at = ? ${where} AND next_at = ?`).bind(lease, ...pk, j.next_at).run();
    if (!got.meta.changes) return; // another tick has it
    const done = () => d.prepare(`UPDATE push_jobs SET next_at = 0 ${where} AND next_at = ?`).bind(...pk, lease).run();
    const reminder = j.kind === "rem";
    const on = j[columnOf(j.kind)];
    if (!on || (reminder && (j.start_ms <= now || upcoming.get(j.event_id) !== j.start_ms))) {
      out.dropped++;
      await done(); // switched off, moved, deleted or already started
      return;
    }
    let status = 0;
    try {
      status = await sendPush({ endpoint: j.endpoint, p256dh: j.p256dh, auth: j.auth }, { title: j.title, body: j.body, url: j.url, tag: j.tag }, {
        vapid: keys,
        ttl: Math.max(60, Math.min(86400, ((reminder ? j.start_ms : j.expires_at) - now) / 1000)),
        urgency: reminder ? "high" : "normal",
      });
    } catch (e) {
      console.warn("push send failed", e && e.name);
    }
    if (status >= 200 && status < 300) { out.sent++; await done(); return; }
    if (status === 404 || status === 410) { out.dropped++; await deleteSub(env, j.endpoint); return; } // the device unsubscribed
    out.failed++;
    const next = now + 2 ** j.attempts * 60_000; // 1, 2, 4 minutes
    if (j.attempts + 1 >= MAX_TRIES || [400, 403, 413].includes(status) || (reminder && next >= j.start_ms)) { await done(); return; }
    await d.prepare(`UPDATE push_jobs SET attempts = attempts + 1, next_at = ? ${where} AND next_at = ?`).bind(next, ...pk, lease).run();
  }));
  return out;
}

/** The minute tick: find new events, queue reminders, send what is due, forget old jobs. `now` is for tests. */
export async function tick(env, now = Date.now()) {
  const d = await ready(env);
  const out = { now };
  let upcoming = null;
  await prune(env, d);
  if (configured(env)) {
    try { out.sync = await syncNew(env, d, now); } catch (e) { out.syncError = String(e.message || e); }
    try {
      const r = await queueReminders(env, d, now);
      upcoming = r.upcoming;
      out.reminders = r.due;
    } catch (e) { out.reminderError = String(e.message || e); }
  }
  try { out.team = await queueTeam(d, await dueNews(env, now), now); } catch (e) { out.teamError = String(e.message || e); }
  out.delivery = await deliver(env, d, now, upcoming);
  // Once an hour, not every minute: both read the whole table, and a tick runs 1,440 times a day
  if (Math.floor(now / MIN) % 60 === 0) {
    await d.batch([
      d.prepare("DELETE FROM push_jobs WHERE expires_at < ?").bind(now),
      d.prepare("DELETE FROM push_jobs WHERE endpoint NOT IN (SELECT endpoint FROM push_subs)"),
    ]);
  }
  return out;
}
