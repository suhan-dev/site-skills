// What each member has seen of the site guide (site/js/guide-state.js asks and sends; functions/api/guide.js). One row for each member in
// the database bound as DB, made with the first one (store.js, from the skill cloudflare-free-plan, lies beside this file).
//   { r: chapters read, at: { chapter: step } of those left open, web, app: the number of the newest feature seen on a computer and in the
//     installed app, null = the guide was never shown there }
// Two devices are joined: what one has seen stays seen, the open steps are those of the last one.
// On a busy day: a page that opens reads one row, a step of the guide reads and writes one.
import { store } from "./store.js";

const db = store(["CREATE TABLE IF NOT EXISTS guide_state (member TEXT PRIMARY KEY, value TEXT NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID"]);
const MOST = 60; // chapters
const EMPTY = { r: [], at: {}, web: null, app: null };
const id = (s) => typeof s === "string" && /^[a-z][a-z0-9-]{0,31}$/.test(s);
const num = (n) => (Number.isInteger(n) && n >= 0 && n < 10000 ? n : null);
const max = (a, b) => (a === null ? b : b === null ? a : Math.max(a, b));

/** What was sent, joined with what was kept, or null when it is not a state. */
export function joined(sent, had = EMPTY) {
  if (!sent || typeof sent !== "object" || !Array.isArray(sent.r)) return null;
  const at = sent.at && typeof sent.at === "object" ? Object.entries(sent.at).filter(([k, n]) => id(k) && num(n)) : [];
  return { r: [...new Set([...had.r, ...sent.r.filter(id)])].slice(0, MOST), at: Object.fromEntries(at.slice(0, MOST)), web: max(had.web, num(sent.web)), app: max(had.app, num(sent.app)) };
}

export async function guideFor(env, member) {
  const d = await db(env), row = await d.prepare("SELECT value FROM guide_state WHERE member = ?").bind(member).first();
  return row ? { ...EMPTY, ...JSON.parse(row.value) } : EMPTY;
}

/** Keeps it → what is kept now, or null when nothing was right in it. The same once more is not written again. */
export async function keepGuide(env, member, sent, now = Date.now()) {
  const had = await guideFor(env, member), v = joined(sent, had);
  if (!v) return null;
  const value = JSON.stringify(v);
  if (value !== JSON.stringify(had)) {
    const d = await db(env);
    await d.prepare("INSERT INTO guide_state (member, value, at) VALUES (?1, ?2, ?3) ON CONFLICT (member) DO UPDATE SET value = ?2, at = ?3").bind(member, value, now).run();
  }
  return v;
}
