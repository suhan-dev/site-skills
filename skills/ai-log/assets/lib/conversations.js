// The AI log's conversations (functions/api/conversations.js, functions/api/ailog.js, functions/api/pins.js,
// functions/api/ailog-key.js, lib/upload-gate.js).
//
// Five D1 tables in the database bound as DB, made on first use (store.js of cloudflare-free-plan, beside this file):
//   ai_conversations  one row per conversation: the list entry (JSON) and when it last changed (`saved`, ms)
//   ai_messages       one row per message. `k` = its time and a short tag, so the key order is the reading order and the
//                     same message sent twice lands on the same row. `rev` = when the row was written (ms).
//   upload_keys       upload keys: only the SHA-256 of a key, whose it is, what it may add (`scope`: one or more of
//                     SCOPES), when it was made and last used
//   ai_pins           what each member keeps on top of the list: `conv` = "<member>/<id>", in the order they were pinned
//                     (`at`, ms). Everyone has their own pins, also on a teammate's conversation
//   ai_usage          rows written by automatic uploads per UTC day (DAY_ROWS is the limit: the free plan stops the whole
//                     database, notifications and chat included, at 100,000 rows a day)
// New messages are added and changed ones replaced; nothing is written twice, so an update costs a row per new message
// and one for the list entry. A sender cuts a long conversation into requests (js/ailog-parse.js, `posts`), because a
// request may use 10 ms of CPU time.
// A conversation belongs to one member. A member named in conversations/sources.js has only the project threads listed
// there taken; every other member switches each thread on in the thread itself (conversations/FOR-LLM.md, section F).
import { store } from "./store.js";
import { FORMAT, KEY_PREFIX, TOOLS, STATES, idOf, titleOf, hide } from "../site/js/ailog-parse.js";
import sources from "../conversations/sources.js";

export const MAX_CHARS = 1_000_000; // one request; a sender stays far below (`posts`)
export const MAX_ITEMS = 500; // conversations per member
export const MAX_TEXT = 400_000; // one message; a D1 row holds 2 MB. The rest is cut, and the message says so
export const PAGE = 150; // messages per answer, from the end
export const DAY_ROWS = 20_000; // rows automatic uploads may write in a day
// what each refusal says, with its status (functions/api/conversations.js and ailog.js answer with these)
export const WHY = {
  size: [413, "This conversation is too long to add."],
  json: [400, "A JSON body is required."],
  format: [400, "This is not a conversation file."],
  id: [400, "The conversation has no usable id."],
  messages: [400, "The conversation has no messages, or one of them is not readable."],
  thread: [403, "This project thread is not on the list of shared threads."],
  full: [409, "You have added as many conversations as the site can hold."],
  gone: [410, "The member deleted this conversation on the site."],
  limit: [429, "The site has written enough for today. Send it again after 00:00 UTC."],
};
const ROWS = 20; // messages per INSERT: 5 values each, D1 takes 100 per statement

export const db = store([
  `CREATE TABLE IF NOT EXISTS ai_conversations (member TEXT NOT NULL, id TEXT NOT NULL, item TEXT NOT NULL, saved INTEGER NOT NULL, PRIMARY KEY (member, id))`,
  `CREATE TABLE IF NOT EXISTS ai_messages (member TEXT NOT NULL, id TEXT NOT NULL, k TEXT NOT NULL, rev INTEGER NOT NULL, body TEXT NOT NULL, PRIMARY KEY (member, id, k)) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS ai_pins (member TEXT NOT NULL, conv TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (member, conv)) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS ai_usage (day TEXT PRIMARY KEY, n INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS upload_keys (hash TEXT PRIMARY KEY, member TEXT NOT NULL, scope TEXT NOT NULL, name TEXT NOT NULL, made INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0)`,
]);

const str = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
const bad = (error) => ({ error });
const TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d{1,3})?)?Z$/;
const sec = (at) => new Date(at).toISOString().slice(0, 19) + "Z";
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/* ---------- which project thread is which conversation ---------- */
const byThread = new Map(sources.map((s) => [s.thread, s]));
export const sourceOf = (thread, member) => { const s = byThread.get(thread); return s && s.member === member ? s : null; };
const picked = new Set(sources.map((s) => s.member)); // whose threads are listed one by one
const ownThread = (d, member) => (!picked.has(member) && !byThread.has(d.thread) && /^cmsg_\w{8,75}$/.test(d.thread) ? { id: idOf(d.thread), tool: "claude-code", project: str(d.project, 120) } : null);
/** Links to threads → links on this site when the thread is on the list, else only the words. File paths: only the words. */
export function relink(text) {
  return text
    .replace(/\[([^\]\n]+)\]\(#(cmsg_\w+)(?:\/cmsg_\w+)?\)/g, (_, words, th) => { const s = byThread.get(th); return s ? `[${words}](#ai/${s.member}/${s.id})` : words; })
    .replace(/\[([^\]\n]+)\]\(\/mnt\/project-files\/[^)\s]*\)/g, "$1");
}

/* ---------- messages in ---------- */
const clean = (s, link) => {
  let x = hide(typeof s === "string" ? s : "").text; // the sender did this already; the server does not rely on it
  if (link) x = relink(x);
  if (x.length > MAX_TEXT) { let n = MAX_TEXT; if (/[\uD800-\uDBFF]/.test(x.charAt(n - 1))) n--; x = `${x.slice(0, n)}\n\n[cut here: ${x.length - n} more characters]`; }
  return x;
};
/** One message from outside → the known fields only, or null. */
function message(m, link) {
  if (!isObj(m) || typeof m.text !== "string" || !TIME.test(m.at)) return null;
  const out = { at: sec(m.at) };
  if (m.by === "user" || m.by === "ai") out.by = m.by;
  else if (["steps", "event", "ask", "note"].includes(m.type)) out.type = m.type;
  else return null;
  if (out.type === "note") { out.dir = m.dir === "out" ? "out" : "in"; out.who = ["coordinator", "thread", "computer"].includes(m.who) ? m.who : "thread"; if (/^[a-z0-9_-]+\/[\w.-]{1,80}$/.test(m.conv || "")) out.conv = m.conv; }
  out.text = clean(m.text, link);
  if (out.type === "ask") {
    out.options = (Array.isArray(m.options) ? m.options : []).slice(0, 8).filter(isObj).map((o) => ({ label: clean(o.label), note: clean(o.note) }));
    if (m.reason) out.reason = clean(m.reason);
    for (const f of ["pick", "chosen"]) if (Number.isInteger(m[f]) && m[f] >= 0 && m[f] < out.options.length) out[f] = m[f];
  }
  if (Number.isInteger(m.attached) && m.attached > 0) out.attached = m.attached;
  if (TIME.test(m.edited || "")) out.edited = sec(m.edited);
  const files = fileList(m.files);
  if (files.length) out.files = files;
  if (Array.isArray(m.reactions)) out.reactions = m.reactions.filter((r) => typeof r === "string").slice(0, 12).map((r) => r.slice(0, 40));
  return out;
}
const fileList = (l) => (Array.isArray(l) ? l : []).filter((f) => isObj(f) && f.name).slice(0, 40).map((f) => ({ name: str(f.name, 200), ...(/^https:\/\//.test(f.href || "") ? { href: str(f.href, 500) } : {}) }));

/** The sender's row key: the time to the millisecond and a tag (`rowKey` in js/ailog-parse.js). It must agree with `at`. */
const KEY = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)~[a-z0-9]{1,14}$/;
const keyOf = (m) => { const x = KEY.exec(str(m.k, 60)); return x && sec(x[1]) === sec(m.at) ? m.k : ""; };

/** The posted document (text) → { head, rows: [{ k, m, via }], session, keep } ready to store, or { error }. */
export function readConversation(raw, member) {
  if (raw.length > MAX_CHARS) return bad("size");
  let d = null;
  try { d = JSON.parse(raw); } catch (e) { return bad("json"); }
  if (!isObj(d) || d.format !== FORMAT || !Object.hasOwn(TOOLS, d.tool) || !["chat", "project"].includes(d.kind)) return bad("format");
  let id = str(d.id, 80), src = null;
  if (d.thread !== undefined) { src = sourceOf(d.thread, member) || ownThread(d, member); if (!src) return bad("thread"); id = src.id; }
  else if (d.kind === "project" && sources.some((s) => s.member === member && s.id === id)) return bad("thread"); // a listed thread only through its own address
  if (!id || idOf(id) !== id) return bad("id");
  const list = d.messages;
  if (!Array.isArray(list) || !list.length) return bad("messages");
  const rows = list.map((m) => { const c = message(m, !!src); return c && { k: keyOf(m), m: c, via: str(m.via, 80) }; });
  if (rows.some((r) => !r || !r.k)) return bad("messages");
  const title = titleOf(hide(str(d.title, 300)).text), files = fileList(d.files);
  const head = { format: FORMAT, id, member, tool: src ? src.tool : d.tool, kind: src ? "project" : d.kind, project: src ? src.project : str(d.project, 120), title, state: STATES.includes(d.state) ? d.state : "", ...(files.length ? { files } : {}) };
  return { head, rows, session: /^session_\w{8,60}$/.test(d.session || "") ? d.session : "", keep: Array.isArray(d.keep) ? new Set(d.keep) : null };
}

/* ---------- storage ---------- */
// what the page gets of a list entry: not the thread's session
const open = ({ session, ...x }, rev) => ({ ...x, rev });

/** Rows automatic uploads may still write today. */
export async function room(env, now = Date.now()) {
  const d = await db(env), r = await d.prepare("SELECT n FROM ai_usage WHERE day = ?").bind(new Date(now).toISOString().slice(0, 10)).first();
  return DAY_ROWS - Number(r ? r.n : 0);
}

/**
 * Store (part of) a conversation → { item, changed } or { error }.
 * From the signed-in page: `keep`, sent with the last part, names every row of the conversation; the others go.
 * `auto` (an upload key): only adds and corrects. It stops at the day's limit ("limit") and leaves a conversation the
 * member deleted on the site alone ("gone").
 */
export async function save(env, { head, rows, session, keep }, { auto = false, now = Date.now() } = {}) {
  const d = await db(env), { member, id } = head;
  const row = await d.prepare("SELECT item, saved FROM ai_conversations WHERE member = ? AND id = ?").bind(member, id).first();
  const saved = row ? Number(row.saved) : 0, had = row ? JSON.parse(row.item) : null, was = had && !had.gone ? had : null;
  if (auto && had && had.gone) return bad("gone");
  if (auto && (await room(env, now)) < rows.length + 2) return bad("limit");
  if (!had && Number((await d.prepare("SELECT COUNT(*) AS n FROM ai_conversations WHERE member = ?").bind(member).first()).n) >= MAX_ITEMS) return bad("full");
  // a note of another thread names its session or its thread: link it when that thread is on this site
  const sess = rows.some((r) => /^session_/.test(r.via)) ? (await d.prepare("SELECT item FROM ai_conversations").all()).results.map((r) => JSON.parse(r.item)).filter((x) => x.session) : [];
  for (const r of rows) {
    const s = r.via && r.m.type === "note" && (byThread.get(r.via) || sess.find((x) => x.session === r.via));
    if (s) r.m.conv = `${s.member}/${s.id}`;
  }
  const rev = Math.max(now, saved + 1), out = [];
  for (let i = 0; i < rows.length; i += ROWS) {
    const part = rows.slice(i, i + ROWS);
    out.push(d.prepare(`INSERT INTO ai_messages (member, id, k, rev, body) VALUES ${part.map(() => "(?, ?, ?, ?, ?)").join(", ")} ON CONFLICT (member, id, k) DO UPDATE SET rev = excluded.rev, body = excluded.body WHERE body <> excluded.body`)
      .bind(...part.flatMap((r) => [member, id, r.k, rev, JSON.stringify(r.m)])));
  }
  if (keep && !auto && was) for (const { k } of (await d.prepare("SELECT k FROM ai_messages WHERE member = ? AND id = ?").bind(member, id).all()).results) if (!keep.has(k)) out.push(d.prepare("DELETE FROM ai_messages WHERE member = ? AND id = ? AND k = ?").bind(member, id, k));
  const res = out.length ? await d.batch(out) : [];
  const written = res.reduce((n, r) => n + Number(r.meta.rows_written ?? r.meta.changes), 0);
  const n = await d.prepare("SELECT COUNT(*) AS n, MIN(k) AS a, MAX(k) AS b FROM ai_messages WHERE member = ? AND id = ?").bind(member, id).first();
  if (!Number(n.n)) return bad("messages");
  const { format, ...rest } = head;
  const item = { ...rest, title: rest.title || (was && was.title) || id, state: rest.state || (was && was.state) || "", ...(!rest.files && was && was.files ? { files: was.files } : {}),
    synced: sec(now), count: Number(n.n), started: sec(n.a.split("~")[0]), updated: sec(n.b.split("~")[0]) };
  const s = session || (was && was.session);
  if (s) item.session = s;
  const changed = !was || written > 0 || ["title", "state", "session"].some((k) => was[k] !== item[k]);
  if (changed) {
    const l = [d.prepare("INSERT INTO ai_conversations (member, id, item, saved) VALUES (?, ?, ?, ?) ON CONFLICT (member, id) DO UPDATE SET item = excluded.item, saved = excluded.saved").bind(member, id, JSON.stringify(item), rev)];
    if (auto) l.push(d.prepare("INSERT INTO ai_usage (day, n) VALUES (?, ?) ON CONFLICT (day) DO UPDATE SET n = n + excluded.n").bind(new Date(now).toISOString().slice(0, 10), written + 2));
    await d.batch(l);
  }
  return { item: open(changed ? item : was, changed ? rev : saved), changed };
}

/**
 * The list → { items, n, rev }: the entries changed since `since` (all without it), the newest first; how many there are
 * in all (another number than expected = something was deleted); the time of the last change. A few seconds before
 * `since` are given again, because two servers' clocks may differ.
 */
export async function list(env, since = 0) {
  const d = await db(env);
  const all = (await d.prepare("SELECT item, saved FROM ai_conversations").all()).results.map((r) => [JSON.parse(r.item), Number(r.saved)]).filter(([x]) => !x.gone);
  return { items: all.filter(([, v]) => v > since - 5000).map(([x, v]) => open(x, v)).sort((a, b) => (a.updated < b.updated ? 1 : -1)), n: all.length, rev: all.reduce((m, [, v]) => Math.max(m, v), 0) };
}

/**
 * Part of one conversation as JSON text, or null: { …list entry, more, messages }, each message with its key `k`.
 * No option: the last PAGE messages. `before`: the PAGE before that key. `after`: every row written after that `rev`.
 * The rows are JSON already and are put together as text, so a long page costs little CPU time.
 */
export async function get(env, member, id, { before = "", after = 0 } = {}) {
  const d = await db(env);
  const r = await d.prepare("SELECT item, saved FROM ai_conversations WHERE member = ? AND id = ?").bind(member, id).first();
  const item = r && JSON.parse(r.item);
  if (!item || item.gone) return null;
  const q = after ? d.prepare("SELECT k, body FROM ai_messages WHERE member = ? AND id = ? AND rev > ? ORDER BY k").bind(member, id, after)
    : d.prepare(`SELECT k, body FROM ai_messages WHERE member = ? AND id = ? AND k < ? ORDER BY k DESC LIMIT ${PAGE + 1}`).bind(member, id, before || "~");
  let rows = (await q.all()).results;
  const more = !after && rows.length > PAGE;
  if (!after) rows = rows.slice(0, PAGE).reverse();
  return `${JSON.stringify({ format: FORMAT, ...open(item, Number(r.saved)), more }).slice(0, -1)},"messages":[${rows.map((x) => `{"k":${JSON.stringify(x.k)},${x.body.slice(1)}`).join(",")}]}`;
}

/** Delete the member's own conversation → true if there was one. A mark stays, so automatic uploads don't bring it back. */
export async function remove(env, member, id, now = Date.now()) {
  const d = await db(env);
  const was = await d.prepare("SELECT item FROM ai_conversations WHERE member = ? AND id = ?").bind(member, id).first();
  if (!was || JSON.parse(was.item).gone) return false;
  await d.batch([
    d.prepare("DELETE FROM ai_messages WHERE member = ? AND id = ?").bind(member, id),
    d.prepare("DELETE FROM ai_pins WHERE conv = ?").bind(`${member}/${id}`),
    d.prepare("UPDATE ai_conversations SET item = ?, saved = ? WHERE member = ? AND id = ?").bind('{"gone":1}', now, member, id),
  ]);
  return true;
}

/* ---------- pins: each member's own, the same on every device ---------- */
export const MAX_PINS = 50; // per member
/** The member's pins, the first pinned first: ["<member>/<id>", …]. */
export async function pins(env, member) {
  const d = await db(env);
  return (await d.prepare("SELECT conv FROM ai_pins WHERE member = ? ORDER BY at, conv").bind(member).all()).results.map((r) => r.conv);
}
/** Pin or unpin one conversation → the member's pins afterwards, or { error }. Pinning again keeps its place. */
export async function setPin(env, member, conv, on, now = Date.now()) {
  const d = await db(env), i = conv.indexOf("/");
  if (!on) await d.prepare("DELETE FROM ai_pins WHERE member = ? AND conv = ?").bind(member, conv).run();
  else {
    const was = await d.prepare("SELECT item FROM ai_conversations WHERE member = ? AND id = ?").bind(conv.slice(0, i), conv.slice(i + 1)).first();
    if (!was || JSON.parse(was.item).gone) return bad("none");
    const have = await pins(env, member);
    if (have.includes(conv)) return have;
    if (have.length >= MAX_PINS) return bad("pins");
    // always later than the last pin, so two in the same millisecond keep their order
    await d.prepare("INSERT INTO ai_pins (member, conv, at) SELECT ?1, ?2, MAX(?3, COALESCE(MAX(at), 0) + 1) FROM ai_pins WHERE member = ?1 ON CONFLICT (member, conv) DO NOTHING").bind(member, conv, now).run();
  }
  return pins(env, member);
}

/* ---------- upload keys: they add to one's own records of one kind, and nothing else ---------- */
export const KEY_FORM = new RegExp(`^${KEY_PREFIX}[A-Za-z0-9]{40}$`);
export const MAX_KEYS = 5; // per member
// The kinds of record a key may add, each through its own address (lib/upload-gate.js, UPLOAD). "ailog" = conversations.
// A site that sends other records with the same keys (simulation runs: the skill run-records) adds their kind here.
export const SCOPES = ["ailog"];
const hex = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");

/** A new key for the member → the key itself (it is never given out again), or null when they have MAX_KEYS. */
export async function makeKey(env, member, name, kinds, now = Date.now()) {
  const scope = SCOPES.filter((s) => (Array.isArray(kinds) ? kinds : ["ailog"]).includes(s)).join(" ") || "ailog";
  const d = await db(env);
  if (Number((await d.prepare("SELECT COUNT(*) AS n FROM upload_keys WHERE member = ?").bind(member).first()).n) >= MAX_KEYS) return null;
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", pick = [];
  while (pick.length < 40) for (const b of crypto.getRandomValues(new Uint8Array(60))) if (b < 248 && pick.length < 40) pick.push(abc[b % 62]); // 248 = 4 × 62: no letter more likely than another
  const key = KEY_PREFIX + pick.join("");
  await d.prepare("INSERT INTO upload_keys (hash, member, scope, name, made) VALUES (?, ?, ?, ?, ?)").bind(await hex(key), member, scope, str(name, 40).trim() || "key", now).run();
  return key;
}
/** The member's keys: a short id (the start of the hash), name, scope, when made and last used. */
export async function listKeys(env, member) {
  const d = await db(env);
  return (await d.prepare("SELECT hash, name, scope, made, used FROM upload_keys WHERE member = ? ORDER BY made").bind(member).all()).results.map((r) => ({ id: r.hash.slice(0, 12), name: r.name, scope: r.scope, made: Number(r.made), used: Number(r.used) }));
}
export async function dropKey(env, member, id) {
  if (!/^[0-9a-f]{12}$/.test(id)) return false;
  const d = await db(env);
  const r = await d.batch([d.prepare("DELETE FROM upload_keys WHERE member = ? AND substr(hash, 1, 12) = ?").bind(member, id)]);
  return r[0].meta.changes > 0;
}
/** The request's upload key → the member it belongs to when it may add this kind of record, or "". */
export async function keyMember(env, request, scope, now = Date.now()) {
  const m = /^Bearer (\S+)$/.exec(request.headers.get("Authorization") || "");
  if (!m || !KEY_FORM.test(m[1]) || !env || !env.DB) return "";
  const d = await db(env), hash = await hex(m[1]);
  const r = await d.prepare("SELECT member, used FROM upload_keys WHERE hash = ? AND instr(' ' || scope || ' ', ?) > 0").bind(hash, ` ${scope} `).first();
  if (!r) return "";
  if (now - Number(r.used) > 3600e3) await d.prepare("UPDATE upload_keys SET used = ? WHERE hash = ?").bind(now, hash).run(); // at most once an hour
  return r.member;
}
