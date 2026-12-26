// Notifications for the installed app (web push): who gets what, and when.
//
//   New event      — an event appears on the shared Google Calendar for the first time, added on the site or in Google
//                    Calendar. Site-added events go out right away (notifyCreated, from POST /api/events); the rest are
//                    found by the minute tick with an incremental Google list (syncToken). The very first tick only
//                    records what is already there, so deploys and existing events never notify. The member who added it
//                    on the site is skipped. A recurring series is one event. More than BULK at once → one summary.
//   Event changed  — a member changes the title, day, time or place of an event on the site (notifyChanged, from PATCH
//                    /api/events/:id): one push to everyone else, with the new time and when it ends. It waits HOLD after the
//                    first change, so several changes to one event in that time are told once, with the last state; less when
//                    the event starts soon (SOON before it at the latest). Not for events that are over, nor for a new note,
//                    nor for changes made in Google Calendar itself. Kind 'chg', the switch of "New events".
//   Event cancelled — a member deletes an event that is still to come (notifyChanged with is = null, from DELETE
//                    /api/events/:id): one push to everyone else at once, and what waited about it is dropped. Also kind 'chg'.
//                    An event that has started (a timed one) or is over (an all-day one) is not told.
//   30 minutes     — timed events only: to everybody for an event of the whole team or an official one, for a member's own
//                    event to that member alone (memberOf, as the calendar shows whose it is). Each tick reads the next 31
//                    minutes from Google and queues one reminder per device for an event starting 24–30.5 minutes from now.
//                    The key (event, start, device) makes it once; a moved event has a new start, so it gets a new reminder;
//                    before sending, the start is checked again, so a moved or deleted event's old reminder is dropped.
//   Team news      — polls and whatever else the team's own tools have to say (group-poll). Two ways in, the same item:
//                    notifyMembers(env, item) sends one at once, because an API call made it; lib/due.js hands the minute tick
//                    what has come due, such as a reminder. An item goes to the members it names (or to everyone), not to the
//                    one who caused it, once per key, and not after it has expired. forgetMembers(env, key) takes back what
//                    still waits of one (a deleted chat message).
//   Chat messages  — an item like those, of kind "chat", with a switch of its own (team-chat).
//   Weekly log     — an item like those, of kind "log", with a switch of its own: lib/logs.js, listed in lib/due.js, finds the
//                    members whose log of the week that closes tonight is still empty (weekly-research-log).
//   Team notices   — an entry of site/data/notices.json (lib/notices.js) not sent yet: one push to every device of the
//                    members it names, within a minute of the deploy, and never again (notice_sent). Kind 'notice', no
//                    switch: a device with notifications on gets it.
//   Test           — the admin member's "Test notification" in the bell: one push to every device, now, never queued
//                    (lib/push-test.js).
//   Answers        — what the push service said last is kept per device (push_subs last_*) and per message (push_jobs
//                    code, reason, done_at), so a refusal and a success can be told apart afterwards. A device whose
//                    subscription is gone (404, 410) is forgotten; push_gone keeps that it was, without its address.
//   Tries          — each time a device turns notifications on: how far it got (push_tries, keepTry), so a phone that
//                    stops halfway can be helped. The member's id, no address, no keys. Read by the admin only (pushState).
//   Arrivals       — each push carries a number (n); the device's service worker sends it back once the notification is
//                    shown, so push_sent has when it left and when it arrived (keepArrival).
//   Language       — each device gets its words in the language the site has there (push_subs.lang, told by js/push.js when
//                    the device is registered, at each opening and when it changes): WORDS below. Notices and chat messages
//                    are sent as they were written.
//   Devices        — with the Google sign-in gate (lib/auth.js, skill google-signin-team-gate) a device belongs to the
//                    signed-in member; once that member is off ALLOWED_EMAILS, the next tick forgets the device.
//
// Needs lib/store.js and lib/site.js (skill cloudflare-free-plan), and from the calendar layer (lib/gcal.js, skill
// shared-google-calendar): gcal, calPath, configured, fromGoogle, zonedISO, TZ.
// Without the sign-in gate, replace the auth import with: const allowedMembers = () => null;
//
// Storage: the D1 database bound to the Pages project as DB. The tables are created on first use. It also keeps the
// VAPID key pair and the tick secret (made on first use), so nothing secret lives in the repository or in variables.
// The tick is POST /api/push/tick with the header X-Push-Tick, sent every minute by push-cron/ (Pages has no cron).
import { allowedMembers } from "./auth.js";
import { gcal, calPath, configured, fromGoogle, zonedISO, TZ } from "./gcal.js";
import { b64u, newVapidKeys, reasonOf, sendPush, vapidAuth } from "./webpush.js";
import { store } from "./store.js";
import { team } from "./site.js";
import { dueNews } from "./due.js";
import { currentNotices, noticeTables, pushUrl } from "./notices.js";

// VAPID "sub": RFC 8292 allows an https URL instead of a mailto address (no personal email anywhere)
export const SUBJECT = "{{SITE_ORIGIN}}";
export const ADMIN = "{{ADMIN_MEMBER}}"; // the member who looks after the notifications: pushState, the test notification
const MIN = 60_000;
const NEW_WINDOW = 12 * 60 * MIN; // a "new" event was created at most this long ago (a late tick never sends stale news)
const LEAD_MIN = 24 * MIN, LEAD_MAX = 30.5 * MIN; // reminder window before the start
const BULK = 3; // more new events than this in one pass → one "N new events" message
const HOLD = 5 * MIN; // a changed event waits this long for further changes
const SOON = 10 * MIN; // … but is told at the latest this long before it starts
const LEASE = 90_000; // a job being sent is held this long, so two ticks never send it twice
const MAX_TRIES = 4;

// the switches of a device: name on the page, column in push_subs, the kinds of job it lets through. A team notice ('notice')
// has none: a device with notifications on gets it.
const SWITCHES = [["notifyNew", "notify_new", ["new", "chg"]], ["notifyBefore", "notify_before", ["rem"]], ["notifyTeam", "notify_team", ["team"]],
  ["notifyChat", "notify_chat", ["chat"]], ["notifyLog", "notify_log", ["log"]]];
const columnOf = (kind) => (SWITCHES.find(([, , kinds]) => kinds.includes(kind)) || [])[1];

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
  // subscriptions a push service called gone: id = a hash of the address, so the page knows to make a new one
  `CREATE TABLE IF NOT EXISTS push_gone (id TEXT PRIMARY KEY, who TEXT NOT NULL, kind TEXT NOT NULL, code INTEGER NOT NULL,
    reason TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL)`,
  // turning notifications on, one row per try, brought up to date at each step
  `CREATE TABLE IF NOT EXISTS push_tries (id TEXT PRIMARY KEY, who TEXT NOT NULL, at INTEGER NOT NULL, step TEXT NOT NULL,
    error TEXT NOT NULL DEFAULT '', detail TEXT NOT NULL DEFAULT '', browser TEXT NOT NULL DEFAULT '', app INTEGER NOT NULL DEFAULT 0,
    auto INTEGER NOT NULL DEFAULT 0, ms INTEGER NOT NULL DEFAULT 0)`,
  // one row per push sent: when it left and when the device showed it (got_at, from site/sw.js); reason, service and
  // opened_at for the test notification (lib/push-test.js)
  `CREATE TABLE IF NOT EXISTS push_sent (n TEXT PRIMARY KEY, who TEXT NOT NULL, kind TEXT NOT NULL, event_id TEXT NOT NULL,
    sent_at INTEGER NOT NULL, code INTEGER, got_at INTEGER, reason TEXT, service TEXT, opened_at INTEGER)`,
];

// columns that push_subs and push_jobs got after rows were already saved in them (lib/store.js adds them where they are missing)
const tables = store(SCHEMA, [
  ["push_subs", "notify_team", "INTEGER NOT NULL DEFAULT 1"], ["push_subs", "notify_chat", "INTEGER NOT NULL DEFAULT 1"],
  ["push_subs", "lang", "TEXT NOT NULL DEFAULT 'en'"], ["push_subs", "notify_log", "INTEGER NOT NULL DEFAULT 1"],
  ["push_subs", "key_id", "TEXT"], // which VAPID key the device was registered with (keyId below); null: from before this was kept
  ["push_subs", "last_code", "INTEGER"], ["push_subs", "last_reason", "TEXT"], ["push_subs", "last_at", "INTEGER"], // the push service's last answer
  ["push_jobs", "code", "INTEGER"], ["push_jobs", "reason", "TEXT"], ["push_jobs", "done_at", "INTEGER"], // its answer to this message; no code: never sent (reason says why)
]);
export const ready = (env) => (env.DB ? tables(env) : null);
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

export async function vapid(d) {
  const v = JSON.parse(await once(d, "vapid", async () => JSON.stringify(await newVapidKeys())));
  return { subject: SUBJECT, publicKey: v.publicKey, privateJwk: v.privateJwk };
}
export async function publicKey(env) {
  const d = await ready(env);
  return d ? (await vapid(d)).publicKey : null;
}

const hashId = async (s, n) => b64u(new Uint8Array(await crypto.subtle.digest("SHA-256", typeof s === "string" ? new TextEncoder().encode(s) : s))).slice(0, n);
/** A short name of a VAPID public key (base64url), to see whether a device was registered with the current one. */
export const keyId = (key) => hashId(String(key || "").replace(/=+$/, ""), 12);

// One VAPID token per push service, kept in push_meta and used for 11 of its 12 hours: Apple asks not to make a new one
// more than once an hour ("Sending web push notifications in web apps and browsers"). → endpoint → the header
export async function authFor(d, endpoints, now) {
  const keys = await vapid(d), out = new Map();
  for (const aud of new Set(endpoints.map((e) => new URL(e).origin))) {
    let kept = null;
    try { kept = JSON.parse(await meta(d, "jwt:" + aud)); } catch (e) { /* made again */ }
    if (!kept || kept.key !== keys.publicKey || !(kept.exp > now + 3600e3 && kept.exp <= now + 12 * 3600e3)) {
      kept = { key: keys.publicKey, exp: now + 12 * 3600e3, auth: await vapidAuth({ endpoint: aud, ...keys, now }) };
      await setMeta(d, "jwt:" + aud, JSON.stringify(kept));
    }
    out.set(aud, kept.auth);
  }
  return (endpoint) => out.get(new URL(endpoint).origin);
}

/** Whose push service it is: all a subscription tells about the device. */
export function kindOf(endpoint) {
  const h = new URL(endpoint).hostname;
  return h.endsWith("push.apple.com") ? "apple" : h.endsWith("googleapis.com") ? "google" : h.endsWith("mozilla.com") ? "mozilla" : "microsoft";
}

/** Keep the push service's answer with the device. Gone (404, 410): the device is forgotten, with what still waited for it. */
export async function keepAnswer(d, sub, { status, reason }, now) {
  if (status === 401 || status === 403) await d.prepare("DELETE FROM push_meta WHERE k = ?").bind("jwt:" + new URL(sub.endpoint).origin).run(); // the next one gets a fresh token
  if (status !== 404 && status !== 410) {
    await d.prepare("UPDATE push_subs SET last_code = ?, last_reason = ?, last_at = ? WHERE endpoint = ?").bind(status, reason, now, sub.endpoint).run();
    return;
  }
  await d.batch([
    d.prepare("INSERT INTO push_gone (id, who, kind, code, reason, at) SELECT ?, who, ?, ?, ?, ? FROM push_subs WHERE endpoint = ? ON CONFLICT (id) DO UPDATE SET code = excluded.code, reason = excluded.reason, at = excluded.at")
      .bind(await hashId(sub.endpoint, 24), kindOf(sub.endpoint), status, reason, now, sub.endpoint),
    d.prepare("DELETE FROM push_jobs WHERE endpoint = ? AND next_at > 0").bind(sub.endpoint),
    d.prepare("DELETE FROM push_subs WHERE endpoint = ?").bind(sub.endpoint),
  ]);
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
// Only real push services: Apple (iPhone), Google (Chrome, Samsung Internet), Mozilla, Microsoft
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
const isLang = (v) => v === "ko" || v === "en";
const langOf = (s) => (s && s.lang === "ko" ? "ko" : "en"); // of a row of push_subs

export async function readSub(env, sub) {
  const d = await ready(env);
  const r = await d.prepare("SELECT * FROM push_subs WHERE endpoint = ? AND auth = ?").bind(sub.endpoint, sub.auth).first();
  return prefsOut(r);
}

/** Where a device stands, for the page: keyed: registered with the current VAPID key ("" when that isn't known), gone: its push service dropped it. */
export async function subState(env, sub) {
  const d = await ready(env);
  const [r, g] = await Promise.all([
    d.prepare("SELECT key_id FROM push_subs WHERE endpoint = ? AND auth = ?").bind(sub.endpoint, sub.auth).first(),
    d.prepare("SELECT 1 FROM push_gone WHERE id = ?").bind(await hashId(sub.endpoint, 24)).first(),
  ]);
  return { keyed: r && r.key_id ? r.key_id === (await keyId((await vapid(d)).publicKey)) : "", gone: !!g };
}

/**
 * Save a device (new or changed keys) and any of its settings: the switches, lang, and who. What is left out stays as it is.
 * key: the VAPID public key the browser registered it with. old: the address it had before (the browser or the page made
 * a new subscription): its switches and language move over and the old row goes, if it was the same member's.
 */
export async function saveSub(env, sub, b, now = Date.now()) {
  const d = await ready(env);
  if (typeof b.old === "string" && b.old !== sub.endpoint) {
    const was = await d.prepare("SELECT * FROM push_subs WHERE endpoint = ? AND who = ?").bind(b.old, whoOk(b.who)).first();
    if (was) {
      b = { ...Object.fromEntries(SWITCHES.map(([k, col]) => [k, !!was[col]])), lang: was.lang, ...b };
      await deleteSub(env, b.old);
    }
  }
  const key = typeof b.key === "string" && /^[A-Za-z0-9_-]{87}=?$/.test(b.key) ? await keyId(b.key) : null;
  const who = b.who === undefined ? null : whoOk(b.who), lang = isLang(b.lang) ? b.lang : null;
  const on = SWITCHES.map(([k]) => (typeof b[k] === "boolean" ? (b[k] ? 1 : 0) : null));
  const cols = SWITCHES.map(([, col], i) => [col, `?${i + 8}`]); // ?1–?7: endpoint, p256dh, auth, who, language, now, key; then one per switch
  await d.prepare(`INSERT INTO push_subs (endpoint, p256dh, auth, who, lang, created_at, updated_at, key_id, ${cols.map(([c]) => c).join(", ")})
      VALUES (?1, ?2, ?3, coalesce(?4, ''), coalesce(?5, 'en'), ?6, ?6, ?7, ${cols.map(([, p]) => `coalesce(${p}, 1)`).join(", ")})
      ON CONFLICT (endpoint) DO UPDATE SET p256dh = ?2, auth = ?3, who = coalesce(?4, who), lang = coalesce(?5, lang), updated_at = ?6,
        key_id = coalesce(?7, key_id), ${cols.map(([c, p]) => `${c} = coalesce(${p}, ${c})`).join(", ")}`)
    .bind(sub.endpoint, sub.p256dh, sub.auth, who, lang, now, key, ...on).run();
  await d.prepare("DELETE FROM push_gone WHERE id = ?").bind(await hashId(sub.endpoint, 24)).run();
  // a switch turned off also drops what is still waiting for that device
  const drop = SWITCHES.filter((_, i) => on[i] === 0).flatMap(([, , kinds]) => kinds.map((k) => `'${k}'`));
  if (drop.length) await d.prepare(`DELETE FROM push_jobs WHERE endpoint = ? AND kind IN (${drop.join(", ")}) AND next_at > 0`).bind(sub.endpoint).run();
  return readSub(env, sub);
}

/** The language the site has on this device, said along with ?read (at every opening); written only when it is another. */
export async function keepLang(env, sub, lang) {
  if (isLang(lang)) await (await ready(env)).prepare("UPDATE push_subs SET lang = ? WHERE endpoint = ? AND auth = ? AND lang IS NOT ?").bind(lang, sub.endpoint, sub.auth, lang).run();
}

export async function deleteSub(env, endpoint) {
  const d = await ready(env);
  await d.batch([
    d.prepare("DELETE FROM push_jobs WHERE endpoint = ?").bind(endpoint),
    d.prepare("DELETE FROM push_subs WHERE endpoint = ?").bind(endpoint),
  ]);
}

/* ---------- tries: how far turning on got ---------- */
const STEPS = new Set(["ask", "worker", "subscribe", "save", "on"]); // "on": registered
const TRIES_AN_HOUR = 40;
/** "Samsung Internet 28 · Android" from a User-Agent header. */
export function browserOf(ua) {
  ua = String(ua || "");
  const os = /iPhone|iPad|iPod/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux|CrOS/.test(ua) ? "Linux" : "";
  const named = [["SamsungBrowser", "Samsung Internet"], ["KAKAOTALK", "KakaoTalk"], ["Whale", "Whale"], ["EdgA?", "Edge"], ["OPR", "Opera"], ["Firefox", "Firefox"], ["CriOS", "Chrome"], ["Chrome", "Chrome"], ["Version", "Safari"]];
  for (const [mark, name] of named) {
    const m = ua.match(new RegExp(mark + "[/ ](\\d+)", "i"));
    if (m) return [`${name} ${m[1]}`, os].filter(Boolean).join(" · ");
  }
  return os;
}
/** One step of one try: { try, step, error, detail, app, auto, ms }. Unknown steps and more than TRIES_AN_HOUR new tries are dropped. */
export async function keepTry(env, who, b, ua, now = Date.now()) {
  const id = String((b && b.try) || ""), step = String((b && b.step) || "");
  if (!/^[a-f0-9]{24}$/.test(id) || !STEPS.has(step) || !whoOk(who)) return false;
  const d = await ready(env);
  const n = await d.prepare("SELECT count(*) AS n FROM push_tries WHERE who = ? AND at > ? AND id <> ?").bind(who, now - 3600e3, id).first();
  if (n && n.n >= TRIES_AN_HOUR) return false;
  const error = String(b.error || "").replace(/[^A-Za-z0-9 _.-]/g, "").slice(0, 40);
  const ms = Math.min(Math.max(0, Math.round(+b.ms || 0)), 3600e3);
  // the steps come one after another but may arrive out of order: an earlier moment never overwrites a later one
  await d.prepare(`INSERT INTO push_tries (id, who, at, step, error, detail, browser, app, auto, ms) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
      ON CONFLICT (id) DO UPDATE SET step = excluded.step, error = excluded.error, ms = excluded.ms,
        detail = CASE WHEN excluded.detail <> '' THEN excluded.detail ELSE detail END WHERE who = excluded.who AND ms <= excluded.ms`)
    .bind(id, who, now, step, error, reasonOf(b.detail), browserOf(ua), b.app ? 1 : 0, b.auto ? 1 : 0, ms).run();
  return true;
}
/** Every device, in the order the test window shows them, and a name for exactly this list (what is confirmed is what is sent to). */
export const deviceRows = async (d) => (await d.prepare("SELECT * FROM push_subs ORDER BY who, created_at, endpoint").all()).results;
export const listId = (subs) => hashId(subs.map((s) => s.endpoint).join("\n"), 16);

/** For the admin member: the devices (whose, which push service, its last answer; oldKey: registered with another server key),
 *  what each member lost last (gone), the last tries and the last pushes. No addresses, no keys. */
export async function pushState(env) {
  const d = await ready(env);
  const [subs, key, gone, tries, sent] = await Promise.all([
    deviceRows(d),
    vapid(d).then((v) => keyId(v.publicKey)),
    d.prepare("SELECT who, kind, code, reason, max(at) AS at FROM push_gone GROUP BY who ORDER BY who").all(),
    d.prepare("SELECT who, at, step, error, detail, browser, app, auto, ms FROM push_tries ORDER BY at DESC LIMIT 100").all(),
    d.prepare("SELECT who, kind, event_id, sent_at, code, got_at, reason, service, opened_at FROM push_sent ORDER BY sent_at DESC, who, n LIMIT 100").all(),
  ]);
  return {
    list: await listId(subs),
    devices: subs.map((s) => ({ who: s.who, kind: kindOf(s.endpoint), since: s.created_at, saved: s.updated_at, code: s.last_code, reason: s.last_reason, at: s.last_at, oldKey: !!s.key_id && s.key_id !== key })),
    gone: gone.results,
    tries: tries.results.map((r) => ({ ...r, app: !!r.app, auto: !!r.auto })),
    sent: sent.results,
  };
}
/** The device showed delivery n. Only its own member can say so, once. */
export async function keepArrival(env, who, n, now = Date.now()) {
  if (!/^[A-Za-z0-9_-]{16}$/.test(String(n || ""))) return false;
  const d = await ready(env);
  const r = await d.prepare("UPDATE push_sent SET got_at = ? WHERE n = ? AND who = ? AND got_at IS NULL").bind(now, n, whoOk(who)).run();
  return r.meta.changes > 0;
}

/* ---------- what a notification says, in the device's language ---------- */
const DOW = { en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], ko: ["일", "월", "화", "수", "목", "금", "토"] };
// the words of every kind of event news; short, because a lock screen shows little
export const WORDS = {
  en: { new: "New event", bulk: "New events", bulkBody: (n, day) => `${n} events added · from ${day}`, chg: "Event changed", off: "Event cancelled",
    rem: "In 30 minutes", untitled: "(no title)" },
  ko: { new: "새 일정", bulk: "새 일정", bulkBody: (n, day) => `일정 ${n}개 추가 · ${day}부터`, chg: "일정 변경", off: "일정 취소",
    rem: "30분 뒤 시작", untitled: "(제목 없음)" },
};
const say = (v, lang) => (v && typeof v === "object" ? v[lang] || v.en || "" : String(v || "")); // { en, ko } or a plain text
// "Tue 12/22 · 10:50 · Weekly sync" · "12/22 (화) · 10:50 · Weekly sync" (the team's zone, TZ). No location, notes or names: a lock
// screen is public.
export function dayText(ymd, lang = "en") {
  const [y, m, dd] = ymd.split("-").map(Number), w = DOW[lang][new Date(Date.UTC(y, m - 1, dd)).getUTCDay()];
  return lang === "ko" ? `${m}/${dd} (${w})` : `${w} ${m}/${dd}`;
}
const whenText = (ev, lang) => (ev.allDay ? dayText(ev.start, lang) : `${dayText(ev.start, lang)} · ${ev.startTime}`);
// a changed event also says when it ends: "Tue 12/22 · 10:50–11:30", "Tue 12/22 – Thu 12/24", "Tue 12/22 22:00 – Wed 12/23 01:00"
function spanText(ev, lang) {
  const day = (d) => dayText(d, lang);
  if (ev.allDay) return ev.end > ev.start ? `${day(ev.start)} – ${day(ev.end)}` : day(ev.start);
  return ev.end > ev.start ? `${day(ev.start)} ${ev.startTime} – ${day(ev.end)} ${ev.endTime}` : `${whenText(ev, lang)}–${ev.endTime}`;
}
const short = (s, lang = "en", n = 70) => {
  s = String(s || "").replace(/\s+/g, " ").trim();
  if (!s || s === WORDS.en.untitled) s = WORDS[lang].untitled; // lib/gcal.js fromGoogle names one without a title in English
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
};
// a tap opens the app on that day with the event open (the #calendar hash skips the intro)
const openUrl = (id, date) => `/?event=${encodeURIComponent(id)}&date=${date}#calendar`;
const tagOf = (s) => s.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);

function newMessage(g, lang) {
  const ev = fromGoogle(g);
  return { title: WORDS[lang].new, body: `${whenText(ev, lang)} · ${short(ev.title, lang)}`, url: openUrl(ev.id, ev.start), tag: tagOf("new-" + ev.id) };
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
      title: WORDS[lang].bulk, body: WORDS[lang].bulkBody(events.length, dayText(first.start, lang)),
      url: `/?date=${first.start}#calendar`, tag: tagOf("new-bulk-" + now) }) }];
  } else {
    items = events.map((g) => ({ id: g.id, author: (g.extendedProperties && g.extendedProperties.shared && g.extendedProperties.shared.author) || "", msg: (lang) => newMessage(g, lang) }));
  }
  const stmts = [];
  for (const it of items) {
    for (const s of subs) {
      if (it.author && s.who && it.author === s.who) continue; // the member who added it on the site
      const m = it.msg(langOf(s));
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
export async function prune(env, d) {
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

/* ---------- changed and cancelled events ---------- */
const TOLD = ["title", "allDay", "start", "end", "startTime", "endTime", "location"]; // a new note or colour tells nobody
const nextDay = (ymd) => new Date(Date.parse(ymd + "T12:00:00Z") + 86400e3).toISOString().slice(0, 10);
const at = (ymd, hm) => Date.parse(zonedISO(ymd, hm || "00:00")); // in the team's zone
const startOf = (ev) => at(ev.start, ev.startTime);
const endOf = (ev) => (ev.allDay ? at(nextDay(ev.end)) : at(ev.end, ev.endTime));
// a job of this kind has the time it is due in its key (start_ms), so one that still waits has next_at = start_ms; one that is
// being sent has its lease there. A change takes the waiting ones away and puts new ones in their place.
const WAITING = "kind = 'chg' AND event_id = ? AND next_at = start_ms";
/**
 * A member (by) changed an event on the site, or deleted it (is = null). was, is: before and after, as Google gives them. Never
 * throws. One push to every device of the others whose "New events" switch is on, HOLD after the first change, with the state
 * of the last one. The member who changed it last knows it: nothing goes to them, also not what an earlier change by someone
 * else had waiting.
 */
export async function notifyChanged(env, was, is, by = "", now = Date.now()) {
  try {
    if (!was || !was.id) return;
    if (!is) { await notifyCancelled(env, fromGoogle(was), by, now); return; }
    const d = await ready(env);
    const a = fromGoogle(was), b = fromGoogle(is);
    if (!d || TOLD.every((k) => a[k] === b[k])) return;
    await prune(env, d);
    const { results: jobs } = await d.prepare("SELECT DISTINCT start_ms AS due, next_at = start_ms AS waits FROM push_jobs WHERE kind = 'chg' AND event_id = ?").bind(b.id).all();
    const drop = d.prepare(`DELETE FROM push_jobs WHERE ${WAITING}`).bind(b.id), end = endOf(b);
    if (end <= now) { await drop.run(); return; } // over
    const starts = [startOf(a), startOf(b)].filter((t) => t > now).map((t) => t - SOON);
    let due = Math.max(now, Math.min(now + HOLD, ...jobs.filter((j) => j.waits && j.due > now).map((j) => j.due), ...starts));
    while (jobs.some((j) => !j.waits && j.due === due)) due--; // the key of one that was sent before
    const { results: subs } = await d.prepare("SELECT endpoint, lang FROM push_subs WHERE notify_new = 1 AND (who = '' OR who <> ?)").bind(whoOk(by)).all();
    await d.batch([drop, ...subs.map((s) => tellChange(d, s, b, "chg", due))]);
    if (due <= now) await deliver(env, d, now, null); // else the minute tick
  } catch (e) { console.warn("event news", e && e.message); }
}
// what: "chg", or "off" for one that was deleted: there is no event to open any more, so a tap opens its day
function tellChange(d, s, ev, what, due) {
  const lang = langOf(s);
  return d.prepare(INSERT_JOB).bind("chg", ev.id, due, s.endpoint, WORDS[lang][what], `${spanText(ev, lang)} · ${short(ev.title, lang)}`,
    what === "off" ? `/?date=${ev.start}#calendar` : openUrl(ev.id, ev.start), tagOf("chg-" + ev.id), due, Math.min(endOf(ev), due + 2 * 86400e3));
}
/**
 * A member (by) deleted an event on the site; was: as it was (fromGoogle). What waits about it is not sent. If it was still to
 * come (a timed one not started, an all-day one not over), every device of the others whose "New events" switch is on hears of it
 * at once.
 */
export async function notifyCancelled(env, was, by = "", now = Date.now()) {
  const d = await ready(env);
  if (!d || !was || !was.id) return;
  await forgetChanged(env, was.id);
  if ((was.allDay ? endOf(was) : startOf(was)) <= now) return;
  await prune(env, d);
  const { results: subs } = await d.prepare("SELECT endpoint, lang FROM push_subs WHERE notify_new = 1 AND (who = '' OR who <> ?)").bind(whoOk(by)).all();
  if (!subs.length) return;
  const { results: jobs } = await d.prepare("SELECT DISTINCT start_ms AS due FROM push_jobs WHERE kind = 'chg' AND event_id = ?").bind(was.id).all();
  let due = now;
  while (jobs.some((j) => j.due === due)) due--; // the key of one that was sent before
  await d.batch(subs.map((s) => tellChange(d, s, was, "off", due)));
  await deliver(env, d, now, null);
}
/** The event was deleted on the site: what waits about it is not sent. */
export async function forgetChanged(env, id) {
  const d = await ready(env);
  if (d) await d.prepare(`DELETE FROM push_jobs WHERE ${WAITING}`).bind(String(id)).run();
}

/* ---------- the team's own news ---------- */
// item = { key, kind, to, by, title, body, url, tag, expires }
//   kind     "team" (when it is left out), "chat" or "log": the switch that it follows
//   key      what it is, e.g. "poll:new:12": a device gets an item with the same key once
//   to       member ids, or null for everyone; by: who caused it and hears nothing
//   title    and body: a text, or { en, ko }      url: where a tap leads, a path of this site      expires: epoch ms, not sent after it
//   tag      a newer notification with the same tag takes the place of the older one on the device; the key when it is left out
const kindOfItem = (it) => (it.kind === "chat" || it.kind === "log" ? it.kind : "team");
async function queueTeam(d, items, now) {
  const list = items.filter((x) => x && x.key && /^\/(?!\/)/.test(x.url || "/") && !(x.expires <= now));
  if (!list.length) return 0;
  const { results: subs } = await d.prepare(`SELECT endpoint, who, lang, ${SWITCHES.map(([, col]) => col).join(", ")} FROM push_subs`).all();
  const stmts = [];
  for (const it of list) {
    const kind = kindOfItem(it);
    for (const s of subs) {
      if (!s[columnOf(kind)] || (it.by && it.by === s.who) || (it.to && !it.to.includes(s.who))) continue;
      const lang = langOf(s);
      stmts.push(d.prepare(INSERT_JOB).bind(kind, it.key, 0, s.endpoint, short(say(it.title, lang), lang), short(say(it.body, lang), lang, 140), it.url || "/",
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

/** What an item was about is gone (a deleted chat message): nothing of it waits or stays here (what a phone already shows
 *  stays there). Never throws. */
export async function forgetMembers(env, key) {
  try {
    const d = await ready(env);
    if (d) await d.prepare("DELETE FROM push_jobs WHERE event_id = ? AND kind IN ('team', 'chat', 'log')").bind(String(key)).run();
  } catch (e) { console.warn("team news", e && e.message); }
}

/** The members with at least one device that gets notifications (the bell says who has them on). */
export async function pushReach(env) {
  const d = await ready(env);
  if (!d) return [];
  await prune(env, d);
  const { results } = await d.prepare("SELECT DISTINCT who FROM push_subs WHERE who <> '' ORDER BY who").all();
  return results.map((r) => r.who);
}

/* ---------- team notices (lib/notices.js) ---------- */
// A notice is queued for the devices of its members that exist when it is first seen, then marked sent. The job key
// (kind "notice", its id) keeps a device from getting it twice while the job is kept; notice_sent keeps it from being
// queued again after that. A device that subscribes later sees it in the bell only.
async function queueNotices(env, d, now) {
  const list = await currentNotices(env, now);
  if (!list.length) return [];
  await noticeTables(env);
  const out = [];
  for (const n of list) {
    if (await d.prepare("SELECT 1 FROM notice_sent WHERE id = ?").bind(n.id).first()) continue;
    const { results: subs } = await d.prepare(`SELECT endpoint FROM push_subs WHERE who IN (${n.to.map(() => "?").join(", ")})`).bind(...n.to).all();
    if (subs.length) {
      await d.batch(subs.map((s) => d.prepare(INSERT_JOB).bind("notice", n.id, 0, s.endpoint, n.title, n.body, pushUrl(n), tagOf("notice-" + n.id), now, now + 2 * 86400e3)));
    }
    await d.prepare("INSERT OR IGNORE INTO notice_sent (id, at) VALUES (?, ?)").bind(n.id, now).run();
    out.push(n.id);
  }
  return out;
}

/** A new notice right after a deploy, from the first page that is opened (functions/api/notices.js). The job's key and its
 *  lease keep it to one push per device, also when the minute tick or another page does the same at that moment. */
export async function sendNotices(env, now = Date.now()) {
  const d = await ready(env);
  if (!d) return [];
  const list = await currentNotices(env, now);
  if (!list.length) return [];
  await noticeTables(env);
  const { results } = await d.prepare(`SELECT id FROM notice_sent WHERE id IN (${list.map(() => "?").join(", ")})`).bind(...list.map((n) => n.id)).all();
  if (results.length >= list.length) return [];
  await prune(env, d);
  const ids = await queueNotices(env, d, now);
  if (ids.length) await deliver(env, d, now, null);
  return ids;
}

/* ---------- reminders ---------- */
/** Whose event it is, as the calendar shows it (shared-google-calendar calendar.js ownerOf: the owner, else the colour): a
    member's id, or "" for the whole team, an official one and one nobody can tell. t: team(env) of lib/site.js */
export function memberOf(ev, t) {
  const members = (t && t.members) || [], all = [...((t && t.owners) || []), ...members];
  const o = all.find((x) => x.id === ev.owner) || (ev.colorId && all.find((x) => x.colorId === ev.colorId));
  return o && members.includes(o) ? o.id : "";
}
async function queueReminders(env, d, now) {
  const q = new URLSearchParams({
    timeMin: new Date(now).toISOString(), timeMax: new Date(now + 31 * MIN).toISOString(),
    singleEvents: "true", orderBy: "startTime", maxResults: "100", timeZone: TZ,
    fields: "items(id,status,summary,start,end,recurringEventId,colorId,extendedProperties/shared)",
  });
  const r = await gcal(env, calPath(env, "/events?" + q));
  const upcoming = new Map(); // event id → start (ms), timed events only: what a waiting reminder is checked against
  const due = [];
  for (const g of (r && r.items) || []) {
    if (g.status === "cancelled" || !g.start || !g.start.dateTime) continue; // all-day events get no reminder
    const t = Date.parse(g.start.dateTime);
    if (!isFinite(t)) continue;
    upcoming.set(g.id, t);
    if (t - now > LEAD_MIN && t - now <= LEAD_MAX) due.push([g, t]);
  }
  const { results: subs } = due.length ? await d.prepare("SELECT endpoint, who, lang FROM push_subs WHERE notify_before = 1").all() : { results: [] };
  const who = subs.length ? await team(env).catch(() => null) : null;
  const stmts = [];
  for (const [g, t] of due) {
    const ev = fromGoogle(g), only = memberOf(ev, who);
    for (const s of subs) {
      if (only && s.who !== only) continue; // a member's own event concerns nobody else
      const lang = langOf(s);
      stmts.push(d.prepare(INSERT_JOB).bind("rem", g.id, t, s.endpoint, WORDS[lang].rem, `${whenText(ev, lang)} · ${short(ev.title, lang)}`,
        openUrl(ev.id, ev.start), tagOf(`rem-${ev.id}-${t}`), now, t + 60 * MIN));
    }
  }
  if (stmts.length) await d.batch(stmts);
  return { upcoming, due: due.length };
}

/* ---------- sending ---------- */
// how long the push service keeps trying (seconds): a reminder until the event starts, everything else until it expires
// (a changed event: when it is over; the weekly log: that midnight), at most a day
const ttlOf = (j, now) => Math.max(60, Math.min(86400, ((j.kind === "rem" ? j.start_ms : j.expires_at) - now) / 1000));
// upcoming: the map from queueReminders (reminders are sent only when it is there, so their start can be checked)
async function deliver(env, d, now, upcoming) {
  const { results: jobs } = await d.prepare(`SELECT j.*, s.who, s.p256dh, s.auth, ${SWITCHES.map(([, col]) => "s." + col).join(", ")} FROM push_jobs j
      JOIN push_subs s ON s.endpoint = j.endpoint WHERE j.next_at > 0 AND j.next_at <= ?1 AND (j.kind <> 'rem' OR ?2) AND (j.expires_at >= ?1 OR j.kind = 'chg')
      ORDER BY j.next_at LIMIT 60`).bind(now, upcoming ? 1 : 0).all();
  if (!jobs.length) return { sent: 0, failed: 0, dropped: 0 };
  const auth = await authFor(d, jobs.map((j) => j.endpoint), now);
  const out = { sent: 0, failed: 0, dropped: 0 };
  await Promise.allSettled(jobs.map(async (j) => {
    const where = "WHERE kind = ? AND event_id = ? AND start_ms = ? AND endpoint = ?";
    const pk = [j.kind, j.event_id, j.start_ms, j.endpoint];
    const lease = now + LEASE;
    const got = await d.prepare(`UPDATE push_jobs SET next_at = ? ${where} AND next_at = ?`).bind(lease, ...pk, j.next_at).run();
    if (!got.meta.changes) return; // another tick has it
    // finished, with the answer kept: a code means it was sent, no code that it never was
    const done = (code, reason) => d.prepare(`UPDATE push_jobs SET next_at = 0, code = ?, reason = ?, done_at = ? ${where} AND next_at = ?`).bind(code, reason, now, ...pk, lease).run();
    const reminder = j.kind === "rem";
    const on = j.kind === "notice" ? 1 : j[columnOf(j.kind) || "notify_new"]; // team notices have no switch
    const late = j.kind === "chg" && j.expires_at <= now;
    if (!on || late || (reminder && (j.start_ms <= now || upcoming.get(j.event_id) !== j.start_ms))) {
      out.dropped++;
      await done(null, !on ? "not sent: switched off on this device" : late ? "not sent: the event is over" : "not sent: the event moved, was deleted or has started");
      return;
    }
    // written before it is sent: the device may answer sooner than this request goes on
    const n = b64u(crypto.getRandomValues(new Uint8Array(12)));
    await d.prepare("INSERT INTO push_sent (n, who, kind, event_id, sent_at) VALUES (?, ?, ?, ?, ?)").bind(n, j.who, j.kind, j.event_id, Date.now()).run();
    let answer = { status: 0, reason: "" };
    try {
      answer = await sendPush({ endpoint: j.endpoint, p256dh: j.p256dh, auth: j.auth }, { title: j.title, body: j.body, url: j.url, tag: j.tag, n }, {
        authorization: auth(j.endpoint),
        ttl: ttlOf(j, now),
        urgency: "high", // every kind: an iPhone in Low Power Mode, or an Android phone at rest, may hold back "normal" ones
      });
    } catch (e) {
      answer.reason = String((e && e.message) || "").slice(0, 200); // the device's keys or the message, before anything was sent
    }
    const { status, reason } = answer;
    const sent = status >= 200 && status < 300, gone = status === 404 || status === 410;
    const next = now + 2 ** j.attempts * 60_000; // 1, 2, 4, 8 minutes
    // 401 and 403 get one more try, with a fresh token (keepAnswer drops the kept one)
    const over = sent || gone || j.attempts + 1 >= MAX_TRIES || [400, 413].includes(status) || ([401, 403].includes(status) && j.attempts > 0) || (reminder && next >= j.start_ms);
    if (over) await done(status, reason);
    else await d.prepare(`UPDATE push_jobs SET attempts = attempts + 1, next_at = ?, code = ?, reason = ? ${where} AND next_at = ?`).bind(next, status, reason, ...pk, lease).run();
    out[sent ? "sent" : gone ? "dropped" : "failed"]++;
    if (!sent) console.warn("push not accepted", status, reason);
    await d.prepare("UPDATE push_sent SET code = ? WHERE n = ?").bind(status, n).run();
    await keepAnswer(d, j, answer, now);
  }));
  return out;
}

/** The minute tick: find new events, queue reminders, team news and notices, send what is due, forget old rows. `now` is for tests. */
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
  try { out.notices = await queueNotices(env, d, now); } catch (e) { out.noticeError = String(e.message || e); }
  out.delivery = await deliver(env, d, now, upcoming);
  // Old rows go once an hour, not every minute. These read whole tables, and the free plan counts every row that is read, for
  // all sites of the account together: every minute it would be 1,440 times a day (deliver() leaves out by itself what has
  // expired).
  if (Math.floor(now / MIN) % 60 === 0) {
    await d.batch([
      d.prepare("DELETE FROM push_jobs WHERE expires_at < ?").bind(now),
      d.prepare("DELETE FROM push_jobs WHERE next_at > 0 AND endpoint NOT IN (SELECT endpoint FROM push_subs)"),
      d.prepare("DELETE FROM push_gone WHERE at < ?").bind(now - 60 * 86400e3),
      d.prepare("DELETE FROM push_tries WHERE at < ?").bind(now - 60 * 86400e3),
      d.prepare("DELETE FROM push_sent WHERE sent_at < ?").bind(now - 60 * 86400e3),
    ]);
  }
  return out;
}
