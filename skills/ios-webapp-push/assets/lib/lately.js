// What happened in the last seven days, for "Lately" in the bell's sheet (functions/api/lately.js, js/lately.js): events that
// are new, changed or cancelled, and new polls (group-poll). A site can add lines of its own on the page (lately.setOwn).
//
// lib/push.js keeps what it sent for two or three days only, only for devices with notifications on, and says nothing about a
// cancelled event. Google Calendar itself remembers when each event was made, last changed or cancelled, whoever did it and
// wherever, so it is asked once when the sheet opens. One line for each event, with the last thing that happened to it.
// Tests: tests/test-lately.mjs (offline).
import { gcal, calPath, configured, fromGoogle } from "./gcal.js";

export const DAYS = 7, MAX = 12;
const SETTLE = 10 * 60e3; // changed so soon after it was made: still the new event
const FIELDS = "nextPageToken,items(id,status,summary,start,end,created,updated,recurrence,recurringEventId,originalStartTime)";
const startOf = (x) => (x && (x.date || x.dateTime) ? { start: x, end: x } : null);

function eventLine(g, titles) {
  const at = Date.parse(g.updated || "") || 0, made = Date.parse(g.created || "") || 0;
  const when = g.start && (g.start.date || g.start.dateTime) ? g : startOf(g.originalStartTime); // one cancelled date of a series says only which
  const e = when ? fromGoogle({ start: when.start, end: when.end }) : null;
  const off = g.status === "cancelled", fresh = !off && at - made < SETTLE;
  return {
    kind: off ? "cancelled" : fresh ? "new" : "changed", at: fresh ? made : at,
    title: String(g.summary || titles.get(g.recurringEventId) || "").slice(0, 300),
    id: off || g.recurrence ? "" : g.id, // the event the line opens; a series and a cancelled one open their day
    ...(e && e.start ? { start: e.start, end: when === g ? e.end : e.start, startTime: e.startTime, endTime: when === g ? e.endTime : "" } : { start: "", end: "", startTime: "", endTime: "" }),
  };
}

async function events(env, since) {
  const q = new URLSearchParams({ updatedMin: new Date(since).toISOString(), showDeleted: "true", orderBy: "updated", maxResults: "250", fields: FIELDS });
  const items = [];
  for (let i = 0; i < 10; i++) { // oldest first, so it has to be read to its end; a week is one page
    const r = await gcal(env, calPath(env, "/events?" + q));
    items.push(...((r && r.items) || []));
    if (!r || !r.nextPageToken) break;
    q.set("pageToken", r.nextPageToken);
  }
  const titles = new Map(items.filter((g) => g.summary).map((g) => [g.id, g.summary]));
  return items.map((g) => eventLine(g, titles)).filter((x) => x.at > since && (x.title || x.start));
}

async function polls(env, since) {
  // group-poll's table (lib/polls.js): ts is when the poll was made, day_from and day_to the days it asks about
  const { results } = await env.DB.prepare("SELECT id, title, ts, day_from, day_to FROM polls WHERE ts > ? ORDER BY ts DESC LIMIT ?").bind(since, MAX).all()
    .catch((e) => { if (/no such table/i.test(String(e && e.message))) return { results: [] }; throw e; }); // no polls on this site, or nobody has asked anything yet
  return results.map((r) => ({ kind: "poll", at: Number(r.ts), title: String(r.title), id: String(r.id), start: r.day_from, end: r.day_to, startTime: "", endTime: "" }));
}

/** → { items: [{ kind: "new" | "changed" | "cancelled" | "poll", at, title, id, start, end, startTime, endTime }], failed }: newest
 *  first, at most MAX. failed: a source gave no answer, so something may be missing; what the other one said is there. */
export async function lately(env, now = Date.now()) {
  const since = now - DAYS * 86400e3;
  let failed = false;
  const ask = (on, f) => (on ? f(env, since).catch((e) => { console.warn("lately", e && e.message); failed = true; return []; }) : []);
  const [a, b] = await Promise.all([ask(configured(env), events), ask(!!env.DB, polls)]);
  return { items: [...a, ...b].sort((x, y) => y.at - x.at).slice(0, MAX), failed };
}
