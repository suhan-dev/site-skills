// The team chat and page comments (functions/api/messages.js uses this).
//
// One D1 table, chat_messages, in the database bound as DB. It is created on first use.
// The author is the signed-in member (lib/auth.js). Nobody types a name, and no email address is stored or sent.
//
// rev is a change counter for the whole table. Each insert and each delete takes MAX(rev) + 1 inside the same single
// statement, so D1 (one writer at a time) never gives two changes the same rev. A page polls with ?since=REV and gets
// every row changed after REV: new messages, and deleted ones as { id, rev, deleted: true }.
// A delete is soft: the row stays as a marker with deleted = 1 and its words cleared (text, quote, prefix, suffix, title).
// An edit (edit(), the author only) writes the new words over the old ones, sets edited to its time and takes the next rev.
//
// cid is the page's own name for a message it sends (js/chat.js). A phone that got no answer sends the same message again:
// the same cid from the same member is the same message, and it is stored once.
// re is the id of the message that this one answers (0: none). Its words are not copied: they are read with the row, so they
// follow an edit and are gone after a delete.
// chat_read holds one row per member: they have read up to this message id, on whichever device.
//
// "Characters" here are Unicode code points, so a cut never splits an emoji in half.

export const MAX_TEXT = 4000;
export const RECENT = 500; // GET without since: the newest this many messages that are not deleted
export const SINCE_MAX = 1000; // GET with since: at most this many changed rows
// the other fields are cut to these lengths, not refused
export const LIMITS = { quote: 2000, title: 300, page: 200, anchor: 200, prefix: 80, suffix: 80 };
export const RE_TEXT = 160; // of the answered message this many characters come along

const COLS = "id, rev, ts, member, text, page, title, anchor, quote, prefix, suffix, deleted, cid, edited, re";
// a row as it is answered; told: who wrote the answered message, a new line, its first words
const ROW = `SELECT ${COLS}, CASE WHEN re > 0 THEN (SELECT o.member || char(10) || substr(o.text, 1, ${RE_TEXT}) FROM chat_messages o
  WHERE o.id = m.re AND o.deleted = 0) END AS told FROM chat_messages m`;
const NEXT_REV = "(SELECT COALESCE(MAX(rev), 0) + 1 FROM chat_messages)";
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS chat_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, rev INTEGER NOT NULL,
    ts INTEGER NOT NULL, member TEXT NOT NULL, text TEXT NOT NULL, page TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL DEFAULT '', anchor TEXT NOT NULL DEFAULT '', quote TEXT NOT NULL DEFAULT '',
    prefix TEXT NOT NULL DEFAULT '', suffix TEXT NOT NULL DEFAULT '', deleted INTEGER NOT NULL DEFAULT 0,
    cid TEXT NOT NULL DEFAULT '', edited INTEGER NOT NULL DEFAULT 0, re INTEGER NOT NULL DEFAULT 0)`,
  "CREATE INDEX IF NOT EXISTS chat_messages_rev ON chat_messages (rev)",
  "CREATE TABLE IF NOT EXISTS chat_read (member TEXT PRIMARY KEY, upto INTEGER NOT NULL)",
];
// columns a table from before does not have yet (CREATE TABLE IF NOT EXISTS leaves it as it is): added once. The chat keeps
// this here and does not need store.js (cloudflare-free-plan), which does the same for the tables of other skills.
const ADDED = [["cid", "TEXT NOT NULL DEFAULT ''"], ["edited", "INTEGER NOT NULL DEFAULT 0"], ["re", "INTEGER NOT NULL DEFAULT 0"]];
async function tables(d) {
  await d.batch(SCHEMA.map((s) => d.prepare(s)));
  const { results } = await d.prepare("PRAGMA table_info(chat_messages)").all();
  const have = new Set(results.map((r) => r.name));
  for (const [col, type] of ADDED) {
    if (have.has(col)) continue;
    try {
      await d.prepare(`ALTER TABLE chat_messages ADD COLUMN ${col} ${type}`).run();
    } catch (e) {
      if (!/duplicate column/i.test(String(e && e.message))) throw e; // another isolate was a moment earlier
    }
  }
}

// the tables once per isolate (and again for another DB, or after a failure)
let made = null;
async function db(env) {
  if (!made || made.db !== env.DB) {
    const m = { db: env.DB, p: tables(env.DB) };
    m.p.catch(() => { if (made === m) made = null; });
    made = m;
  }
  await made.p;
  return env.DB;
}

/* ---------- fields ---------- */

// control characters (C0, DEL, C1) except new line and tab
const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g;

/** Any value → a string without control characters (a non-string is ""). */
export function clean(v) {
  return typeof v === "string" ? v.replace(CONTROL, "") : "";
}

// n code points take at most 2n UTF-16 units, so the cheap slice first keeps Array.from small on a huge input
/** The first n characters. */
export function keepStart(s, n) {
  if (s.length <= n) return s;
  return Array.from(s.slice(0, 2 * n)).slice(0, n).join("");
}
/** The last n characters. */
export function keepEnd(s, n) {
  if (s.length <= n) return s;
  const a = Array.from(s.slice(-2 * n));
  return a.slice(Math.max(0, a.length - n)).join("");
}

/**
 * A posted body → { msg } ready to store, or { error } (the text is empty or too long).
 * text is trimmed; the other fields are cut. prefix keeps its end and suffix its start: they are the words just
 * before and just after a quote. A cid or re that is not one is left out. Unknown fields are ignored.
 */
export function readMessage(b) {
  const text = clean(b.text).trim();
  if (!text) return { error: "The message is empty." };
  if (keepStart(text, MAX_TEXT) !== text) return { error: `The message is longer than ${MAX_TEXT} characters.` };
  return {
    msg: {
      text,
      page: keepStart(clean(b.page), LIMITS.page),
      title: keepStart(clean(b.title), LIMITS.title),
      anchor: keepStart(clean(b.anchor), LIMITS.anchor),
      quote: keepStart(clean(b.quote), LIMITS.quote),
      prefix: keepEnd(clean(b.prefix), LIMITS.prefix),
      suffix: keepStart(clean(b.suffix), LIMITS.suffix),
      cid: typeof b.cid === "string" && /^[A-Za-z0-9_-]{8,40}$/.test(b.cid) ? b.cid : "",
      re: Number.isSafeInteger(b.re) && b.re > 0 ? b.re : 0,
    },
  };
}

/* ---------- rows → answers ---------- */
const str = (v) => (v == null ? "" : String(v));

/** A stored row (ROW) → Msg, or Gone for a deleted one. cid, edited and re are there only when they are set. */
export function shape(r) {
  if (Number(r.deleted)) return { id: Number(r.id), rev: Number(r.rev), deleted: true };
  return {
    id: Number(r.id), rev: Number(r.rev), ts: Number(r.ts), member: str(r.member), text: str(r.text),
    page: str(r.page), title: str(r.title), anchor: str(r.anchor), quote: str(r.quote), prefix: str(r.prefix), suffix: str(r.suffix),
    ...(r.cid ? { cid: str(r.cid) } : {}),
    ...(Number(r.edited) ? { edited: Number(r.edited) } : {}),
    ...(Number(r.re) ? { re: answered(r) } : {}),
  };
}
// { id, member, text } of the answered message; without words when it was deleted
function answered(r) {
  const s = str(r.told), i = s.indexOf("\n");
  return { id: Number(r.re), member: s.slice(0, Math.max(0, i)), text: s.slice(i + 1) };
}

const maxRev = (d) => d.prepare("SELECT COALESCE(MAX(rev), 0) AS rev FROM chat_messages");
const readBy = (d, member) => d.prepare("SELECT upto FROM chat_read WHERE member = ?").bind(member);
const upto = (r) => (r.results.length ? { read: Number(r.results[0].upto) } : {});

/**
 * { messages, rev, read? }: the newest RECENT messages that are not deleted, oldest first; rev is the highest in the table;
 * read is the id up to which this member has read, once that was told.
 */
export async function recent(env, member = "") {
  const d = await db(env);
  // one batch is one transaction, so the rows and rev agree
  const [rows, top, read] = await d.batch([
    d.prepare(`${ROW} WHERE deleted = 0 ORDER BY id DESC LIMIT ?`).bind(RECENT),
    maxRev(d),
    readBy(d, member),
  ]);
  return { messages: rows.results.reverse().map(shape), rev: Number(top.results[0].rev), ...upto(read) };
}

/**
 * { messages, rev, read? }: every row with rev > since, by rev, at most SINCE_MAX; deleted rows as Gone.
 * rev is the highest in the table. When the answer is cut at SINCE_MAX rows, it is the last row's rev instead, so the
 * next poll with since = rev picks up where this one stopped and nothing is skipped.
 */
export async function since(env, after, member = "") {
  const d = await db(env);
  const [rows, top, read] = await d.batch([
    d.prepare(`${ROW} WHERE rev > ? ORDER BY rev LIMIT ?`).bind(after, SINCE_MAX),
    maxRev(d),
    readBy(d, member),
  ]);
  const list = rows.results;
  const rev = list.length >= SINCE_MAX ? Number(list[list.length - 1].rev) : Number(top.results[0].rev);
  return { messages: list.map(shape), rev, ...upto(read) };
}

// the member's message with this cid, looked for among the last 500 only: a page sends again within minutes, not weeks
const SAME = "id > (SELECT COALESCE(MAX(id), 0) - 500 FROM chat_messages) AND member = ? AND cid = ? AND cid <> ''";

/** Store a message from readMessage → { message: Msg as stored, again }. again: it was there already (the same cid). */
export async function add(env, member, msg, now = Date.now()) {
  const d = await db(env), { cid = "" } = msg;
  // an answer to a message that is gone, or never was there, is a plain message
  const to = msg.re ? await d.prepare("SELECT id, member, text FROM chat_messages WHERE id = ? AND deleted = 0").bind(msg.re).first() : null;
  const row = await d.prepare(
    `INSERT INTO chat_messages (rev, ts, member, text, page, title, anchor, quote, prefix, suffix, cid, re)
     SELECT ${NEXT_REV}, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM chat_messages WHERE ${SAME}) RETURNING ${COLS}`
  ).bind(now, member, msg.text, msg.page, msg.title, msg.anchor, msg.quote, msg.prefix, msg.suffix, cid, to ? to.id : 0, member, cid).first();
  if (!row) return { message: shape(await d.prepare(`${ROW} WHERE ${SAME}`).bind(member, cid).first()), again: true };
  return { message: shape({ ...row, told: to && to.member + "\n" + keepStart(to.text, RE_TEXT) }), again: false };
}

/** New words for the member's own message → { message: Msg } or { error: "none" | "owner" }. The same words change nothing. */
export async function edit(env, member, id, text, now = Date.now()) {
  const d = await db(env);
  await d.prepare(
    `UPDATE chat_messages SET text = ?, edited = ?, rev = ${NEXT_REV} WHERE id = ? AND member = ? AND deleted = 0 AND text <> ?`
  ).bind(text, now, id, member, text).run();
  const row = await d.prepare(`${ROW} WHERE id = ?`).bind(id).first();
  if (!row || Number(row.deleted)) return { error: "none" };
  return row.member === member ? { message: shape(row) } : { error: "owner" };
}

/** The member has read up to this id (never back, never past the last message) → the number that stands now. */
export async function read(env, member, id) {
  const d = await db(env);
  const row = await d.prepare(
    `INSERT INTO chat_read (member, upto) SELECT ?, MIN(?, (SELECT COALESCE(MAX(id), 0) FROM chat_messages)) WHERE true
     ON CONFLICT (member) DO UPDATE SET upto = excluded.upto WHERE excluded.upto > chat_read.upto RETURNING upto`
  ).bind(member, id).first();
  return Number((row || await readBy(d, member).first()).upto);
}

/** Delete the member's own message → { rev } or { error: "none" | "owner" }. */
export async function remove(env, member, id) {
  const d = await db(env);
  const row = await d.prepare(
    `UPDATE chat_messages SET deleted = 1, text = '', quote = '', prefix = '', suffix = '', title = '', re = 0, rev = ${NEXT_REV}
     WHERE id = ? AND member = ? AND deleted = 0 RETURNING rev`
  ).bind(id, member).first();
  if (row) return { rev: Number(row.rev) };
  const was = await d.prepare("SELECT deleted FROM chat_messages WHERE id = ?").bind(id).first();
  return { error: !was || Number(was.deleted) ? "none" : "owner" };
}
