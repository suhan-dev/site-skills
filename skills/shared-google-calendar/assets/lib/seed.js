// The official schedule (from the program's notice). The site puts it into the shared calendar by itself: the first time
// the Calendar tab is opened after a deploy with a new or longer list (autoSeed, from /api/status), once for everybody.
// There is no button, because nobody should have to know that one has to be pressed.
//   - Event ids are fixed (SEED_PREFIX + the date), so nothing is added twice. Google event ids use only the letters a–v
//     and the digits 0–9, 5 to 1024 characters: keep SEED_PREFIX to those. Two official events on one day need two ids:
//     give the second one an `id` of its own.
//   - `match` says what a hand-made event of the same kind looks like: if one is already on that day, that one stands.
//   - An official event that is in the calendar stays as it is (edit it there), and one that the team deleted stays
//     deleted. POST /api/seed brings deleted ones back, on purpose only.
//
// EXAMPLE DATA: replace the dates, titles and notes below with your program's own. Nothing else needs to change.
import { gcal, calPath, toGoogle, fromGoogle, listRange } from "./gcal.js";

export const SEED_PREFIX = "seed";
const OFFICIAL = { owner: "official", colorId: "11" };
const KIND = {
  kickoff: /kickoff|kick-off|orientation|interview/i,
  session: /session|meeting|class/i,
  last: /last day|final|closing/i,
};

// every 7 days from `from` to `to` (both YYYY-MM-DD, same weekday)
function weekly(from, to) {
  const out = [];
  const d = new Date(from + "T00:00:00Z");
  while (d.toISOString().slice(0, 10) <= to) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 7);
  }
  return out;
}

export function seedEvents() {
  const list = [
    {
      start: "2027-01-05",
      title: "Kickoff",
      match: KIND.kickoff,
      location: "Main hall, room 101",
      memo: "All members attend.\nThe exact time will be emailed to the team lead. When it arrives, set the time on this event.",
    },
  ];
  for (const day of weekly("2027-01-12", "2027-02-23")) {
    list.push({
      start: day,
      title: "Weekly session (Tue)",
      match: KIND.session,
      location: "",
      memo: "Every Tuesday during the program. Update the time and place once they are set.",
    });
  }
  list.push({
    start: "2027-03-02",
    title: "Last day",
    match: KIND.last,
    location: "",
    memo: "Program period: 2027-01-05 – 2027-03-02.",
  });
  return list.map((e) => ({
    id: SEED_PREFIX + e.start.replace(/-/g, ""),
    allDay: true,
    end: e.start,
    startTime: "",
    endTime: "",
    ...OFFICIAL,
    ...e,
  }));
}

const plain = ({ match, ...e }) => e; // regexes stay on the server
export { plain as seedPlain };

/** A short fingerprint of the list: a new or changed official date gives a new version. */
export function seedVersion(list = seedEvents()) {
  const str = JSON.stringify(list.map(plain));
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0");
}

// A Worker may make 50 requests to other servers per page request on the free plan; the token, the calendar's name and
// the list take a few of them. A longer schedule goes in over the next visits.
export const MOST_AT_ONCE = 30;

/** Put the official schedule into the shared calendar. restore: also bring back the events that were deleted. */
export async function applySeed(env, { restore = false, who = "" } = {}) {
  const list = seedEvents().sort((x, y) => x.start.localeCompare(y.start));
  const res = { added: 0, restored: 0, kept: 0, skipped: 0, left: 0 };
  if (!list.length) return res;
  // every event in the program's range, in one paged list call
  const have = (await listRange(env, list[0].start, list[list.length - 1].start, { showDeleted: "false" })).map(fromGoogle);
  const there = new Set(have.map((e) => e.id));
  let calls = 0;
  for (const s of list) {
    if (there.has(s.id)) { res.kept++; continue; }
    // a hand-made event of the same kind that covers that date
    if (have.some((e) => e.start <= s.start && s.start <= e.end && s.match && s.match.test(e.title))) { res.skipped++; continue; }
    if (calls >= MOST_AT_ONCE) { res.left++; continue; }
    calls++;
    const body = { id: s.id, ...toGoogle(plain(s), { who }) };
    try {
      await gcal(env, calPath(env, "/events"), { method: "POST", body: JSON.stringify(body) });
      res.added++;
    } catch (e) {
      if (e.google !== 409) throw e; // 409: that id exists. Not in the list above, so it was deleted (Google keeps the id) or moved away
      if (!restore) { res.kept++; continue; }
      calls += 2;
      const cur = await gcal(env, calPath(env, "/events/" + s.id));
      if (cur.status !== "cancelled") { res.kept++; continue; }
      await gcal(env, calPath(env, "/events/" + s.id), { method: "PATCH", body: JSON.stringify({ ...toGoogle(plain(s), { patch: true }), status: "confirmed" }) });
      res.restored++;
    }
  }
  return res;
}

// the version this isolate already knows is in, so most requests skip even the one D1 read
let known = "";
export const forgetSeedVersion = () => { known = ""; }; // tests

// the version D1 remembers: one row; the table is made only when D1 says that it is missing
async function seededVersion(env) {
  const q = () => env.DB.prepare("SELECT v FROM site_meta WHERE k = 'official_seed'").first();
  try {
    return await q();
  } catch (e) {
    if (!/no such table/i.test(String((e && e.message) || e))) throw e;
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS site_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID").run();
    return q();
  }
}

/**
 * Once per version of the list: put it in, and remember the version in D1. → what was done, or null.
 * Without a D1 binding it looks once per isolate (one list call to Google, side by side with the calendar's name).
 */
export async function autoSeed(env, version = seedVersion()) {
  if (known === version) return null;
  if (env.DB) {
    const row = await seededVersion(env);
    if (row && row.v === version) { known = version; return null; }
  }
  const res = await applySeed(env);
  if (res.left) return res; // the rest at the next visit
  if (env.DB) await env.DB.prepare("INSERT INTO site_meta (k, v) VALUES ('official_seed', ?1) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(version).run();
  known = version;
  return res.added ? res : null;
}
