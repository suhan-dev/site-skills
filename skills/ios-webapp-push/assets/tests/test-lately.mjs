// "Lately" in the bell's sheet: node tests/test-lately.mjs        (Node 22.13 or later: node:sqlite)
// Offline: a made-up clock, Google Calendar and members; D1 as SQLite in memory. lib/lately.js and functions/api/lately.js run as
// they are, of js/lately.js the parts that need no page.
// The code under test is copied into a temporary folder with {{TIMEZONE}} filled in, next to the calendar skill's lib/gcal.js
// (shared-google-calendar; tests/stubs/gcal.js when it is not there), the calendar's site/js/cal-config.js and the design
// system's i18n.js and theme.js (team-site-design-system), exactly as a project would have them.
import { DatabaseSync } from "node:sqlite";
import { generateKeyPairSync } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const HERE = dirname(fileURLToPath(import.meta.url)), ASSETS = join(HERE, ".."), SKILLS = join(ASSETS, "../..");
const TMP = mkdtempSync(join(tmpdir(), "lately-test-"));
const put = (rel, text) => { mkdirSync(dirname(join(TMP, rel)), { recursive: true }); writeFileSync(join(TMP, rel), text.replaceAll("{{TIMEZONE}}", "Asia/Seoul")); };
const first = (...at) => at.find(existsSync);
for (const f of ["lib/lately.js", "functions/api/lately.js", "site/js/lately.js", "site/js/push-util.js"]) put(f, readFileSync(join(ASSETS, f), "utf8"));
const realCal = first(join(ASSETS, "lib/gcal.js"), join(SKILLS, "shared-google-calendar/assets/lib/gcal.js"));
put("lib/gcal.js", readFileSync(realCal || join(HERE, "stubs/gcal.js"), "utf8"));
for (const [f, skill] of [["i18n.js", "team-site-design-system/assets"], ["theme.js", "team-site-design-system/assets"], ["cal-config.js", "shared-google-calendar/assets/site/js"]]) {
  const at = first(join(ASSETS, "site/js", f), join(SKILLS, skill, f));
  if (!at) { console.error(`site/js/${f} is missing: copy it from the skill ${skill.split("/")[0]}.`); process.exit(1); }
  put("site/js/" + f, readFileSync(at, "utf8"));
}
const load = (rel) => import(pathToFileURL(join(TMP, rel)).href);

let pass = 0;
const ok = (x, what) => { assert.ok(x, what); pass++; console.log("  ✓ " + what); };
const eq = (a, b, what) => { assert.deepEqual(a, b, what); pass++; console.log("  ✓ " + what); };
const NOW = Date.parse("2026-12-24T09:00:00+09:00"), H = 3600e3, D = 24 * H;
const iso = (ms) => new Date(ms).toISOString();

class Stmt {
  constructor(db, sql, args = []) { Object.assign(this, { db, sql, args }); }
  bind(...a) { return new Stmt(this.db, this.sql, a); }
  async all() { return { results: this.db.prepare(this.sql).all(...this.args).map((r) => ({ ...r })) }; }
}
class D1 { constructor() { this.db = new DatabaseSync(":memory:"); } prepare(sql) { return new Stmt(this.db, sql); } }

/* ---------- a made-up Google Calendar ---------- */
const timed = (day, from, to) => ({ start: { dateTime: `${day}T${from}:00+09:00` }, end: { dateTime: `${day}T${to}:00+09:00` } });
let CAL = [], asked = [], down = false;
globalThis.fetch = async (u) => {
  const url = new URL(u);
  if (url.pathname.endsWith("/token")) return Response.json({ access_token: "t", expires_in: 3600 });
  asked.push(url);
  if (down) return Response.json({ error: { message: "Backend Error" } }, { status: 500 });
  const q = url.searchParams, since = Date.parse(q.get("updatedMin")), i = Number(q.get("pageToken") || 0);
  const all = CAL.filter((g) => Date.parse(g.updated) >= since && (g.status !== "cancelled" || q.get("showDeleted") === "true")).sort((a, b) => (a.updated < b.updated ? -1 : 1));
  return Response.json({ items: all.slice(i, i + 3), ...(i + 3 < all.length ? { nextPageToken: String(i + 3) } : {}) });
};
// a key made for this run only, in the shape of a service-account file
const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const sa = { client_email: "calendar-site@example.test", private_key: privateKey.export({ type: "pkcs8", format: "pem" }) };
const env = { DB: new D1(), GOOGLE_SA_JSON: JSON.stringify(sa), GOOGLE_CALENDAR_ID: "made-up-calendar" };
const { lately, MAX } = await load("lib/lately.js");
const { onRequestGet } = await load("functions/api/lately.js");
const warn = console.warn; console.warn = () => {};

console.log(`The server: what happened in the last seven days (lib/gcal.js of ${realCal ? "shared-google-calendar" : "tests/stubs"})`);
CAL = [
  { id: "old", summary: "Made long ago", created: iso(NOW - 30 * D), updated: iso(NOW - 8 * D), ...timed("2026-12-30", "10:00", "11:00") },
  { id: "new1", summary: "Weekly sync", created: iso(NOW - 2 * D), updated: iso(NOW - 2 * D + 60e3), ...timed("2026-12-29", "15:00", "16:00") },
  { id: "chg1", summary: "Workshop visit", created: iso(NOW - 20 * D), updated: iso(NOW - 3 * H), ...timed("2026-12-26", "13:00", "14:30") },
  { id: "chg2", summary: "Made and moved", created: iso(NOW - 3 * D), updated: iso(NOW - 1 * D), start: { date: "2026-12-28" }, end: { date: "2026-12-30" } },
  { id: "gone", status: "cancelled", summary: "Dinner", created: iso(NOW - 9 * D), updated: iso(NOW - 5 * H), ...timed("2026-12-25", "18:00", "20:00") },
  { id: "ser", summary: "Reading group", recurrence: ["RRULE:FREQ=WEEKLY"], created: iso(NOW - 4 * D), updated: iso(NOW - 4 * D), ...timed("2026-12-23", "20:00", "21:00") },
  { id: "ser_1", status: "cancelled", recurringEventId: "ser", originalStartTime: { dateTime: "2026-12-30T20:00:00+09:00" }, updated: iso(NOW - 6 * H) },
  { id: "bare", status: "cancelled", updated: iso(NOW - 7 * H) },
];
let r = await lately(env, NOW);
eq(r.failed, false, "a database without a poll so far is no failure");
eq(r.items.map((x) => [x.kind, x.title, x.start]), [
  ["changed", "Workshop visit", "2026-12-26"], ["cancelled", "Dinner", "2026-12-25"], ["cancelled", "Reading group", "2026-12-30"],
  ["changed", "Made and moved", "2026-12-28"], ["new", "Weekly sync", "2026-12-29"], ["new", "Reading group", "2026-12-23"]],
  "one line for each event with the last thing that happened to it, newest first; older than a week, or without a name and a day: none");
eq(r.items.map((x) => x.id), ["chg1", "", "", "chg2", "new1", ""], "an event can be opened; a cancelled one and a series lead to their day");
eq([r.items[3].end, r.items[0].startTime, r.items[0].endTime, r.items[2].endTime], ["2026-12-29", "13:00", "14:30", ""], "days and times in the team's zone, as the calendar shows them");
const q = asked[0].searchParams;
eq([q.get("updatedMin"), q.get("showDeleted"), q.get("orderBy"), asked.length], [iso(NOW - 7 * D), "true", "updated", 3], "one question to Google Calendar, read to its last page (three made-up pages of three)");
ok(!/location|description|email|creator/.test(q.get("fields")), "and only for the name and the times: no notes, places or addresses");

// group-poll's table (lib/polls.js): ts when the poll was made, day_from and day_to the days it asks about
env.DB.db.exec("CREATE TABLE polls (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, member TEXT NOT NULL, title TEXT NOT NULL, day_from TEXT NOT NULL, day_to TEXT NOT NULL)");
env.DB.db.prepare("INSERT INTO polls (ts, member, title, day_from, day_to) VALUES (?, 'alex', 'Old poll', '2026-12-10', '2026-12-12'), (?, 'casey', 'When next week?', '2026-12-28', '2026-12-30')").run(NOW - 9 * D, NOW - 4 * H);
r = await lately(env, NOW);
eq(r.items.slice(0, 3).map((x) => [x.kind, x.title, x.id, x.start, x.end]), [["changed", "Workshop visit", "chg1", "2026-12-26", "2026-12-26"], ["poll", "When next week?", "2", "2026-12-28", "2026-12-30"], ["cancelled", "Dinner", "", "2026-12-25", "2026-12-25"]], "a new poll stands among them at its time, an old one doesn't");
CAL = Array.from({ length: 20 }, (_, i) => ({ id: "m" + i, summary: "Event " + i, created: iso(NOW - i * H), updated: iso(NOW - i * H), ...timed("2026-12-29", "10:00", "11:00") }));
r = await lately(env, NOW);
eq([MAX, r.items.length, r.items[0].title], [12, 12, "Event 0"], "at most 12 lines, the newest ones");
down = true;
r = await lately(env, NOW);
eq([r.failed, r.items.map((x) => x.kind)], [true, ["poll"]], "Google without an answer: the polls are still there, and the page is told that something is missing");
down = false;
r = await lately({ DB: env.DB }, NOW);
eq([r.failed, r.items.length], [false, 1], "a calendar that is not connected (local preview) is not a failure");
r = await lately({ ...env, DB: { prepare() { throw new Error("D1_ERROR"); } } }, NOW).catch(() => null);
ok(r && r.failed && r.items.length === 12, "a database without an answer leaves the events");
const realNow = Date.now; Date.now = () => NOW;
let res = await onRequestGet({ env, data: {} });
eq([res.status, (await res.json()).error], [401, "auth"], "nobody signed in: 401");
res = await onRequestGet({ env, data: { user: { member: "alex", email: "made-up-member@example.edu" } } });
const text = await res.text();
ok(res.status === 200 && JSON.parse(text).items.length === 12 && !text.includes("@"), "a member gets the list, without any address");
Date.now = realNow; console.warn = warn;

console.log("\nThe page: lines, links and the room they take");
const store = new Map();
globalThis.window = globalThis; globalThis.addEventListener = globalThis.dispatchEvent = () => {};
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
globalThis.document = { documentElement: { classList: { contains: () => false } }, querySelectorAll: () => [], querySelector: () => null, addEventListener() {} };
const I = await load("site/js/i18n.js"), L = await load("site/js/lately.js");
I.setLang("ko");
eq([{ start: "2026-12-29", end: "2026-12-29", startTime: "15:00", endTime: "16:00" }, { start: "2026-12-29", end: "2026-12-31", startTime: "", endTime: "" }, { start: "2026-12-29", end: "2026-12-30", startTime: "22:00", endTime: "01:00" }, { start: "2026-12-29", end: "2026-12-29", startTime: "15:00", endTime: "" }, { start: "" }].map(L.whenOf),
  ["12/29 (화) 15:00–16:00", "12/29 (화) – 12/31 (목)", "12/29 (화) 22:00 – 12/30 (수) 01:00", "12/29 (화) 15:00", ""], "when an event is, in the one shape of dates (Korean)");
I.setLang("en");
eq(L.whenOf({ start: "2026-12-29", end: "2026-12-31", startTime: "", endTime: "" }), "Tue 12/29 – Thu 12/31", "and in English");
eq([{ kind: "new", id: "a b", start: "2026-12-29" }, { kind: "cancelled", id: "", start: "2026-12-25" }, { kind: "poll", id: "2", start: "2026-12-28" }, { kind: "own", href: "#records/3" }, { kind: "own" }].map(L.hrefOf),
  ["/?event=a%20b&date=2026-12-29#calendar", "/?date=2026-12-25#calendar", "/?poll=2#calendar", "#records/3", "/"], "every line leads to its event, day, poll or the site's own page");
const own = (date, href) => ({ href, date, title: { en: href, ko: href }, label: { en: "New page", ko: "새 페이지" } });
const mixed = L.mix([{ kind: "new", title: "e", at: NOW - 1 * H }, { kind: "poll", title: "p", at: NOW - 30 * H }], [own("2026-12-23", "#b"), own("2026-12-22", "#c"), own("2026-12-22", "#d"), own("2026-12-22", "#e"), own("2026-12-10", "#z")], NOW);
eq(mixed.map((x) => [x.kind, x.n || x.href || x.title]), [["new", "e"], ["poll", "p"], ["own", "#b"], ["own", 3]], "the site's own lines of the week among them, under the events of their day; three of one day are one line, or nothing else would have room");
eq([mixed[3].href, mixed[3].titles.map((x) => x.en)], ["#c", ["#c", "#d", "#e"]], "that line leads where the first of them does and names them all");
eq(L.mix(null, undefined, NOW), [], "no lines of either kind: nothing is missing");
eq([[1, 4], [4, 4], [5, 4], [12, 4], [3, 2]].map(([n, room]) => L.share(n, room, false)), [[1, 0], [4, 0], [3, 2], [3, 9], [1, 2]], "no more lines than the room that was kept, the button takes the last one: what is under the list never moves");
eq(L.share(12, 4, true), [12, 0], "all of them after a press");
{
  const css = readFileSync(join(ASSETS, "site/css/push.css"), "utf8");
  ok(/\.push-late ol\{min-height:calc\(var\(--n,2\)\*var\(--h\)\)\}/.test(css) && /\.push-late li\{height:var\(--h\)/.test(css) && /\.late-more\{height:var\(--h\)\}/.test(css), "every line and the button have one height, and the list keeps its room while it waits");
}
rmSync(TMP, { recursive: true, force: true });
console.log(`\n${pass} checks passed`);
