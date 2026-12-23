// Tests for "Find a time": the server (lib/polls.js, functions/api/polls.js, lib/days.js), the arithmetic (site/js/poll-grid.js), the
// window (site/js/polls.js) on a made-up page, and the words.
//   node tools/test-polls.mjs        (Node 22.13 or later: node:sqlite)
// Runs offline: D1 is SQLite in memory, Google Calendar is a stand-in, the clock is set by hand. The code is copied into temporary
// folders with the placeholders filled in, as a site has it. What other skills bring (lib/gcal.js, store.js, api.js, site.js, the
// calendar's words, sheet.js) is taken from this site, and in the library from the skills beside this one.
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { fakePage } from "./fake-page.mjs";

const HERE = resolve(dirname(fileURLToPath(import.meta.url)), ".."), SKILLS = join(HERE, "../..");
const CAL = "shared-google-calendar/assets", PLAN = "cloudflare-free-plan/assets", DS = "team-site-design-system/assets";
const FILES = { // file of a site → where it lies in the library
  "lib/polls.js": "", "lib/days.js": "", "lib/news.js": "", "functions/api/polls.js": "",
  "site/js/polls.js": "", "site/js/poll-grid.js": "", "site/js/poll-strings.js": "", "site/polls.html": "",
  "lib/gcal.js": CAL, "functions/api/events/index.js": CAL, "site/js/cal-util.js": CAL, "site/js/cal-strings.js": CAL, "site/js/cal-config.js": CAL,
  "lib/store.js": PLAN, "lib/api.js": PLAN, "lib/meter.js": PLAN, "lib/site.js": PLAN,
  "site/js/i18n.js": DS + "/i18n.js", "site/js/sheet.js": DS + "/sheet.js", "site/js/theme.js": DS + "/theme.js",
};
function copy(tz) {
  const dir = mkdtempSync(join(tmpdir(), "polls-"));
  for (const [f, from] of Object.entries(FILES)) {
    const src = [join(HERE, f), join(SKILLS, from.endsWith(".js") ? from : join(from, f))].find(existsSync);
    if (!src) { console.error(`${f} is missing: copy it from the skill ${from.split("/")[0]}.`); process.exit(1); }
    let s = readFileSync(src, "utf8").replaceAll("{{TIMEZONE}}", tz).replaceAll("{{SITE_ORIGIN}}", "https://example-lab.pages.dev");
    if (f === "lib/news.js") s = "export const on = false, notifyCreated = async () => {}, notifyMembers = async (env, item) => { env.told.push(item); };"; // what ios-webapp-push would send
    mkdirSync(dirname(join(dir, f)), { recursive: true });
    writeFileSync(join(dir, f), s);
  }
  writeFileSync(join(dir, "package.json"), '{"type":"module"}');
  return (f) => import(pathToFileURL(join(dir, f)).href);
}

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log("  ✓ " + msg); };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log("  ✓ " + msg); };
const section = (s) => console.log("\n" + s);

/* ---------- D1, Google, a clock ---------- */
class Stmt {
  constructor(d, sql, args = []) { Object.assign(this, { d, sql, args }); }
  bind(...a) { return new Stmt(this.d, this.sql, a); }
  now() {
    const st = this.d.db.prepare(this.sql);
    this.d.plans.push(...(/^\s*select/i.test(this.sql) ? this.d.db.prepare("EXPLAIN QUERY PLAN " + this.sql).all(...this.args).map((r) => r.detail) : []));
    if (/^\s*select|returning/i.test(this.sql)) return { results: st.all(...this.args).map((r) => ({ ...r })), meta: {} };
    return { results: [], meta: { changes: Number(st.run(...this.args).changes) } };
  }
  async all() { return this.now(); }
  async first() { return this.now().results[0] || null; }
  async run() { return this.now(); }
}
class D1 {
  constructor() { this.db = new DatabaseSync(":memory:"); this.plans = []; }
  prepare(sql) { return new Stmt(this, sql); }
  async batch(list) {
    this.db.exec("BEGIN");
    try { const out = list.map((s) => s.now()); this.db.exec("COMMIT"); return out; } catch (e) { this.db.exec("ROLLBACK"); throw e; }
  }
}
let clock = Date.parse("2026-12-22T12:00:00+09:00");
Date.now = () => clock;
const set = (iso) => { clock = Date.parse(iso + "+09:00"); };

const S = { events: [], down: false }; // events[0] = null: deleted in the calendar
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === "string" ? input : input.url), res = (status, b) => new Response(JSON.stringify(b), { status });
  if (url.pathname.endsWith("/token")) return res(200, { access_token: "made-up", expires_in: 3600 });
  if (url.pathname.endsWith("/events") && init.method === "POST") {
    if (S.down) return res(403, { error: { message: "forbidden" } });
    const b = JSON.parse(init.body), zone = (x) => ({ dateTime: x.dateTime + "+09:00" });
    S.events.push(b);
    return res(200, { ...b, id: "ev" + S.events.length, status: "confirmed", start: zone(b.start), end: zone(b.end) });
  }
  const one = url.pathname.match(/\/events\/ev(\d+)$/);
  if (one) return S.events[one[1] - 1] ? res(200, { id: "ev" + one[1], status: "confirmed" }) : res(404, { error: { message: "Not Found" } });
  throw new Error("unexpected request " + url.href);
};
const TEAM = { members: [{ id: "alex", en: "Alex", colorId: "7" }, { id: "blair", en: "Blair", colorId: "10" }], owners: [{ id: "team", label: "Team", colorId: "9" }] };
const rsa = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign"]);
const pk8 = Buffer.from(await crypto.subtle.exportKey("pkcs8", rsa.privateKey)).toString("base64"), mark = (w) => `-----${w} ${"PRIVATE"} KEY-----`;
const env = {
  DB: new D1(), told: [],
  ASSETS: { fetch: async (r) => (new URL(r.url).pathname === "/data/team.json" ? new Response(JSON.stringify(TEAM)) : new Response("", { status: 404 })) },
  GOOGLE_SA_JSON: JSON.stringify({ client_email: "robot@example.com", private_key: `${mark("BEGIN")}\n${pk8}\n${mark("END")}\n` }),
  GOOGLE_CALENDAR_ID: "example-calendar",
};
const load = copy("Asia/Seoul");
const P = await load("lib/polls.js"), days = await load("lib/days.js"), API = await load("functions/api/polls.js"), G = await load("site/js/poll-grid.js");
async function call(method, q = "", { member = "alex", body, e = env } = {}) {
  const waiting = [], init = { method, headers: { "Content-Type": "application/json" } };
  if (body !== undefined) init.body = typeof body === "string" ? body : JSON.stringify(body);
  const res = await API.onRequest({ request: new Request("https://example-lab.pages.dev/api/polls" + q, init), env: e, data: member ? { user: { member } } : {}, waitUntil: (p) => waiting.push(p) });
  await Promise.all(waiting);
  return { status: res.status, ...(await res.json()) };
}
/** Who was told since the last time; a key only counts once, as in lib/push.js. */
const keys = new Set();
const got = () => env.told.splice(0).filter((x) => !keys.has(x.key) && keys.add(x.key)).flatMap((x) => (x.to || TEAM.members.map((m) => m.id)).filter((m) => m !== x.by)).sort();

section("Who may ask, and what");
eq((await call("GET", "", { member: "" })).error, "auth", "nobody without a signed-in member");
eq((await call("GET", "", { e: {} })).status, 503, "no database is said so");
eq((await call("PUT")).status, 405, "only GET, POST, PATCH and DELETE");
eq((await call("GET")).polls, [], "no polls yet: the tables made themselves");
for (const [b, why, msg] of [
  ["nonsense", "json", "a body that is not JSON"], [{ from: "2026-12-23", to: "2026-12-24" }, "title", "no title"],
  [{ title: "x", from: "2026-12-32", to: "2026-12-33" }, "date", "a day that does not exist"],
  [{ title: "x", from: "2026-12-24", to: "2026-12-23" }, "order", "an end before the start"],
  [{ title: "x", from: "2026-12-21", to: "2026-12-23" }, "past", "a first day that is over"],
  [{ title: "x", from: "2026-12-23", to: "2027-01-23" }, "long", "more than 31 days"]]) eq((await call("POST", "", { body: b })).error, why, msg + " is refused");

section("A new poll");
let r = await call("POST", "", { body: { title: "  Week 1\n planning ", from: "2026-12-23", to: "2026-12-25", member: "blair" } });
const id = r.poll.id;
eq([r.status, r.poll.title, r.poll.member, r.poll.t0, r.poll.t1, r.poll.step], [201, "Week 1 planning", "alex", 540, 1440, 30], "from the signed-in member, 9:00 to midnight in half hours");
eq([env.told[0].title.ko, env.told[0].body.en, env.told[0].url], ["일정 투표", "Week 1 planning · Dec 23 – Dec 25", `/?poll=${id}#calendar`], "the others hear of it in their language, and a tap opens it");
eq(got(), ["blair"], "not the one who asked");
eq((await call("GET", "", { member: "blair" })).polls.length, 1, "everyone sees it");

section("Answers");
const N = 3 * 30, marks = (f) => Array.from({ length: N }, (_, i) => (f(Math.floor(i / 30), i % 30) ? 1 : 0)).join("");
for (const s of ["01", marks(() => 1) + "1", marks(() => 1).replace("1", "2"), null]) eq((await call("PATCH", "?id=" + id, { body: { slots: s } })).error, "slots", "marks that do not fit are refused");
for (const s of ["None", "none ", "nonenone"]) eq((await call("PATCH", "?id=" + id, { body: { slots: s } })).error, "slots", `"${s}" is not the word`);
eq((await call("PATCH", "?id=99", { body: { slots: "" } })).status, 404, "so is a poll that does not exist");
r = await call("PATCH", "?id=" + id, { body: { slots: marks((d, s) => d === 0 && s < 6) } });
eq(Object.keys(r.poll.votes), ["alex"], "my marks are kept under my name");
eq(got(), [], "nobody is told while an answer is missing");
await call("PATCH", "?id=" + id, { member: "blair", body: { slots: marks((d, s) => d === 0 && s >= 4 && s < 10) } });
eq(got(), ["alex"], "once everyone has answered, the member who asked hears it");
await call("PATCH", "?id=" + id, { member: "blair", body: { slots: marks((d, s) => d === 0 && s >= 2 && s < 10) } });
eq(got(), [], "and only once, also when an answer changes later");

section("No time works for me");
{
  const n = (await call("POST", "", { body: { title: "Hike", from: "2026-12-23", to: "2026-12-25" } })).poll.id, say = (slots, member = "alex") => call("PATCH", "?id=" + n, { member, body: { slots } });
  got();
  eq((await say("0".repeat(N))).poll.votes, {}, "nothing marked is no answer");
  eq((await say("none")).poll.votes, { alex: "none" }, "the word is an answer of its own");
  eq(got(), [], "nobody is told while an answer is missing");
  await say("none", "blair");
  eq(got(), ["alex"], "it counts for everyone has answered");
  eq((await say(marks((d) => d === 1), "blair")).poll.votes.blair, marks((d) => d === 1), "marks take its place");
  eq(Object.keys((await say("0".repeat(N), "blair")).poll.votes), ["alex"], "and clearing them takes the answer back");
  eq((await say("0".repeat(N))).poll.votes, {}, "as it does for the word");
  await say("none");
  env.DB.db.prepare("INSERT INTO poll_votes (poll_id, member, ts, slots) VALUES (?, 'blair', 1, ?)").run(n, "0".repeat(N));
  eq(Object.keys((await call("GET", "?id=" + n)).poll.votes).sort(), ["alex", "blair"], "a row of zeros from an earlier version stays an answer, without a time and without the word");
  await call("PATCH", "?id=" + n, { body: { done: true } });
  eq([(await say("none")).error, (await say("0".repeat(N))).error], ["done", "done"], "not after the poll has ended");
  eq(await P.vote(env, n, "alex", "0".repeat(N)), false, "nor when it ends in the same moment");
  eq(Object.keys((await call("GET", "?id=" + n)).poll.votes).length, 2, "the answers stay as they were");
}

section("A time for the calendar");
const pick = (k, member = "alex") => call("PATCH", "?id=" + id, { member, body: { pick: k } }), ten = { day: "2026-12-23", t0: 600, t1: 720 };
for (const k of [{ day: "2026-12-26", t0: 600, t1: 660 }, { day: "2026-12-23", t0: 610, t1: 660 }, { day: "2026-12-23", t0: 660, t1: 660 }, { day: "2026-12-23", t0: 480, t1: 600 }, { day: "2026-12-23", t0: 1410, t1: 1470 }]) {
  eq((await pick(k)).error, "pick", `${k.day.slice(8)}. ${k.t0}–${k.t1} is not inside the poll`);
}
S.down = true;
eq((await pick(ten)).error, "google-403", "the calendar's own error comes back");
eq((await call("GET", "?id=" + id)).poll.pick, null, "and the poll says nothing of a time");
S.down = false;
const two = await Promise.all(["alex", "blair"].map((member) => pick(ten, member)));
eq(two.map((x) => x.error || "added").sort(), ["added", "busy"], "two members at once: one of them adds it");
eq(S.events.length, 1, "and one event is made");
eq([S.events[0].summary, S.events[0].start.dateTime, S.events[0].end.dateTime, S.events[0].colorId, S.events[0].extendedProperties.shared.owner], ["Week 1 planning", "2026-12-23T10:00:00", "2026-12-23T12:00:00", "9", "team"], "with the poll's title, in the team's colour");
r = (await call("GET")).polls;
eq([r.length, r[0].done, r[0].pick], [1, false, { ...ten, event: "ev1" }], "the poll goes on for everybody, and says which time is on the calendar");
r = await pick(ten, "blair");
eq([r.status, r.event, S.events.length], [200, undefined, 1], "the same time once more makes no second event");
S.events[0] = null;
eq([(await pick(ten)).event.id, S.events.length], ["ev2", 2], "but does when somebody has deleted it from the calendar");
eq((await pick({ ...ten, t0: 660 })).poll.pick.event, "ev3", "another time is another event");
eq((await call("PATCH", "?id=" + id, { member: "blair", body: { slots: marks((d, s) => d === 0 && s >= 2 && s < 9) } })).status, 200, "and answers can still change");
r = await call("POST", "", { body: { title: "Late", from: "2026-12-31", to: "2026-12-31" } });
const late = r.poll.id;
await call("PATCH", "?id=" + late, { body: { pick: { day: "2026-12-31", t0: 1380, t1: 1440 } } });
eq([S.events[3].start.dateTime, S.events[3].end.dateTime], ["2026-12-31T23:00:00", "2027-01-01T00:00:00"], "a time up to midnight ends at 00:00 of the next day");
got();

section("Ending a poll is a step of its own");
const done = (n, body, member = "alex") => call("PATCH", "?id=" + n, { member, body });
r = await done(id, { done: true, timed: true }, "blair");
eq([r.poll.done, r.poll.timed, r.poll.pick.event], [true, true, "ev3"], "with the time on the calendar, by any member");
eq((await call("GET")).polls.map((x) => x.id), [late], "it is not in the list any more");
eq([(await done(id, { slots: marks(() => 1) })).error, (await pick(ten)).error], ["done", "done"], "no answers and no times after that");
r = await done(id, { done: false });
eq([r.poll.done, r.poll.timed, r.poll.pick.event, Object.keys(r.poll.votes).length], [false, false, "ev3", 2], "it can be opened again, with everything that was in it");
r = await done(id, { done: true });
eq([r.poll.done, r.poll.timed], [true, false], "without a time it just ends");
r = await done((await call("POST", "", { body: { title: "Empty", from: "2026-12-23", to: "2026-12-23" } })).poll.id, { done: true, timed: true });
eq([r.poll.done, r.poll.timed, r.poll.pick], [true, false, null], "a time that is not on the calendar is not made up");
eq((await done(late, { done: "yes" })).error, "slots", "only true and false end or open one");
got();
await done(late, { done: true });
eq(got(), [], "nobody is told about an end");

section("Deleting");
r = await call("POST", "", { body: { title: "Oops", from: "2026-12-23", to: "2026-12-23" } });
eq((await call("DELETE", "?id=" + r.poll.id, { member: "blair" })).error, "owner", "only the member who asked can delete it");
await call("PATCH", "?id=" + r.poll.id, { body: { slots: "1".repeat(30) } });
eq((await call("DELETE", "?id=" + r.poll.id)).deleted, r.poll.id, "who asked can");
eq(env.DB.db.prepare("SELECT count(*) n FROM poll_votes WHERE poll_id = ?").get(r.poll.id).n, 0, "the answers go with it");
eq((await call("GET", "?id=" + r.poll.id)).status, 404, "it is gone");

section("One reminder");
const ask = (from, to) => call("POST", "", { body: { title: "Retro", from, to } }).then((x) => x.poll);
const p = await ask("2026-12-28", "2026-12-30");
const when = (q, D = days) => { const c = D.clockAt(P.remindAt(q)); return `${c.day} ${D.hm(c.min)}`; };
eq(when(p), "2026-12-23 12:00", "a day after the poll");
eq(when({ ...p, from: "2026-12-23" }), "2026-12-22 20:00", "the evening before the first day, if that is sooner");
eq(when({ ...p, from: "2026-12-22" }), "2026-12-22 15:00", "not within three hours of the poll");
eq(when({ ...p, ts: Date.parse("2026-12-22T02:00:00+09:00") }), "2026-12-23 09:00", "a night poll waits for the morning");
eq(when({ ...p, ts: Date.parse("2026-12-22T23:30:00+09:00") }), "2026-12-24 09:00", "and so does a late evening");
await call("PATCH", "?id=" + p.id, { body: { slots: "none" } });
const ids = TEAM.members.map((m) => m.id), due = async () => P.reminders(await P.open(env, clock), ids, clock);
eq((await due()).length, 0, "nothing at first");
set("2026-12-23T13:00:00");
eq((await due()).map((x) => [x.to, x.key, x.url]), [[["blair"], `poll:remind:${p.id}:blair`, `/?poll=${p.id}#calendar`]], "only to who has not answered; that no time works is an answer too");

section("Nothing ends a poll by itself");
await call("PATCH", "?id=" + p.id, { member: "blair", body: { slots: "1".repeat(90) } });
const there = async (t) => { set(t); const x = (await call("GET")).polls.find((y) => y.id === p.id); return x ? x.done : "gone"; };
eq([await there("2026-12-30T08:59:00"), await there("2026-12-30T09:01:00"), await there("2026-12-30T23:59:00")], [false, false, false], "not that everybody has answered, nor midnight in London on its last day");
eq([await there("2026-12-31T00:01:00"), (await due()).length], [false, 0], "not the end of its last day here; it is only silent from then on");
eq((await call("PATCH", "?id=" + p.id, { body: { slots: "1".repeat(90) } })).status, 200, "marks that come a minute late are taken");
eq([await there("2027-01-13T23:59:00"), await there("2027-01-14T00:01:00")], [false, "gone"], "two weeks later it leaves the list");
eq((await call("GET", "?id=" + p.id)).poll.done, false, "and its own address still opens it");

section("Days in a zone with summer time");
{
  const NY = await copy("America/New_York")("lib/days.js");
  const utc = (ms) => new Date(ms).toISOString().slice(0, 16);
  eq([utc(NY.at("2027-03-13", 600)), utc(NY.at("2027-03-14", 600))], ["2027-03-13T15:00", "2027-03-14T14:00"], "10:00 is 10:00 on both sides of the change");
  eq(utc(NY.at("2027-03-14", 1440)), "2027-03-15T04:00", "the end of the short day is the next midnight");
  eq(utc(NY.at("2027-03-14", -240)), "2027-03-14T01:00", "the evening before at 20:00");
  eq(NY.clockAt(Date.parse("2027-11-07T05:30:00Z")), { day: "2027-11-07", min: 90 }, "and the clock is read in that zone");
}

section("What the minute question reads");
{
  const old = "INSERT INTO polls (ts, member, title, day_from, day_to, t0, t1, done) VALUES (1, 'alex', 'Old', '2026-01-05', '2026-01-06', 540, 1440, 1)";
  for (let i = 0; i < 300; i++) env.DB.db.exec(old);
  env.DB.plans = [];
  await call("GET");
  ok(env.DB.plans.length && !env.DB.plans.some((x) => /^SCAN/.test(x) && !/USING (COVERING )?INDEX polls_open/.test(x)), "only the open polls and their answers, however many old ones there are: " + [...new Set(env.DB.plans)].join(" · "));
}

section("The page's arithmetic");
const q = { from: "2026-12-28", to: "2027-01-08", t0: 540, t1: 1440, step: 30, votes: {} };
eq([G.rows(q), G.dayCount(q), G.blank(q).length, G.dayAt(q, 4)], [30, 12, 360, "2027-01-01"], "30 slots a day, 12 days over New Year");
eq(G.pages(q).map((x) => x.length), [7, 5], "shown in sevens");
ok(P.slotsOk(q, G.blank(q)), "the page and the server count the same slots");
let m = G.paint(q, G.blank(q), { d: 2, s: 5 }, { d: 1, s: 3 }, true);
eq([...m].filter((x) => x === "1").length, 6, "a drag marks a rectangle, whichever corner it starts from");
eq([m[30 + 3], m[60 + 5], m[30 + 6]], ["1", "1", "0"], "exactly its slots");
m = G.wholeDay(q, m, 1);
eq(m.slice(30, 60), "1".repeat(30), "a day's name marks all of it");
eq(G.wholeDay(q, m, 1).slice(30, 60), "0".repeat(30), "and clears a day that was full");
const votes = { a: G.paint(q, G.blank(q), { d: 0, s: 0 }, { d: 0, s: 5 }, true), b: G.paint(q, G.blank(q), { d: 0, s: 4 }, { d: 0, s: 9 }, true) };
eq([G.free(q, votes, ["a", "b", "c"], 0, 4), G.free(q, votes, ["a", "b", "c"], 0, 4, 6), G.free(q, votes, ["a", "b", "c"], 1, 4)], [["a", "b"], ["b"], []], "who can make a slot, and a whole stretch");
eq([G.free(q, { ...votes, c: "none" }, ["a", "b", "c"], 0, 4), G.free(q, { ...votes, c: "none" }, ["c"], 1, 4), G.never({ ...votes, c: "none" }, ["a", "b", "c"])], [["a", "b"], [], ["c"]], "who can make no time is free at none");
eq([G.NONE, P.slotsOk(q, G.NONE)], [P.NONE, true], "the page and the server have the same word for it");
eq(G.pickOf(q, G.span(q, { d: 1, s: 8 })), { day: "2026-12-29", t0: 780, t1: 840 }, "a press asks for an hour");
eq(G.pickOf(q, G.span(q, { d: 1, s: 29 })), { day: "2026-12-29", t0: 1380, t1: 1440 }, "the last one ends at midnight");
eq(G.pickOf(q, G.span(q, { d: 1, s: 9 }, { d: 1, s: 6 })), { day: "2026-12-29", t0: 720, t1: 840 }, "a drag asks for what it covers");

section("The window: nothing closes it, or ends the poll, by itself");
{
  set("2027-01-04T10:00:00");
  const html = readFileSync(join(HERE, "site/polls.html"), "utf8").match(/<dialog[\s\S]*<\/dialog>/)[0] + '<button id="cal-poll"></button><button id="poll-bar" hidden></button><ol id="up-list"></ol>';
  const page = fakePage(html), google = globalThis.fetch, opened = [];
  let offline = false;
  globalThis.fetch = async (u, init = {}) => {
    if (typeof u !== "string" || !u.startsWith("/api/polls")) return google(u, init);
    if (offline) throw new TypeError("Failed to fetch");
    const { status, ...body } = await call(init.method || "GET", u.slice("/api/polls".length), { body: init.body });
    return new Response(JSON.stringify(body), { status });
  };
  let signedIn = "alex", lines = [];
  const start = async () => { // the scripts of a page that has just been opened: a copy of their own each time
    const mod = copy("Asia/Seoul"), { closeOutside } = await mod("site/js/sheet.js"), { createPolls } = await mod("site/js/polls.js");
    closeOutside(page.$("#poll-dlg"));
    let polls = null;
    const cal = { eventsOn: () => [], onCalendar: (day, ev) => !!S.events[ev.slice(2) - 1], added: async () => {}, focus: (day, ev) => opened.push(ev), renderSide: () => { lines = polls ? polls.lines() : []; } };
    polls = createPolls({ team: TEAM, me: () => ({ id: signedIn }), nameOf: (x) => TEAM.members.find((y) => y.id === x).en, cal });
    await polls.load();
    return { polls, forgetKept: (await mod("site/js/cal-util.js")).forgetKept };
  };
  const dlg = () => page.$("#poll-dlg"), keeps = () => dlg().hasAttribute("data-keep"), text = (s) => (page.$(s) || { textContent: "" }).textContent;
  const mine = () => page.doc.querySelectorAll("[data-g=mine] .pg-c i").filter((i) => i.classList.contains("on")).length;
  const beside = async () => { for (const k of ["pointerdown", "click"]) dlg().fire(k, { clientX: 90, clientY: 90 }); await page.wait(); return dlg().open; };
  const later = async (s = 9) => { clock += s * 1000; page.timers.forEach((f) => f()); await page.wait(40); };
  const asked = async (title) => (await call("POST", "", { member: "blair", body: { title, from: "2027-01-05", to: "2027-01-06" } })).poll.id;
  const now = async (n) => (await call("GET", "?id=" + n)).poll;
  const choose = () => { const g = page.$("[data-g=all] .pg-b"); g.fire("keydown", { key: "ArrowDown" }); g.fire("keydown", { key: "Enter" }); };

  const n = await asked("Kick-off");
  let { polls } = await start();
  eq([lines.map((x) => /Kick-off/.test(x)), page.$("#poll-bar").hidden, text("#poll-bar b")], [[true, false], false, "Kick-off"], "the poll that waits for me stands first in Upcoming, before one whose days are over, and on a phone above the calendar");
  await polls.show(n);
  eq([dlg().open, text("#poll-h"), keeps()], [true, "Kick-off", false], "a poll opens; with nothing marked a press beside it would close it");
  await page.press("[data-g=mine] .pg-d");
  eq([mine(), keeps(), await beside()], [30, true, true], "marks that are not saved keep it open");
  page.reload(html);
  ({ polls } = await start());
  await polls.show(n);
  eq([mine(), keeps(), (await now(n)).votes], [30, true, {}], "and are still there after a reload");
  offline = true;
  await page.press("[data-do=save]");
  eq([dlg().open, keeps(), text(".dlg-err")], [true, true, "No connection. Your marks are kept in this browser."], "without a connection Save says so, and nothing is lost");
  offline = false;
  await page.press("[data-do=save]");
  eq([Object.keys((await now(n)).votes), keeps(), dlg().open, page.$("#poll-bar").hidden], [["alex"], false, true, true], "Save sends them and leaves the window open");

  const before = S.events.length;
  choose();
  await page.press("[data-do=take]");
  eq([S.events.length, (await now(n)).done, dlg().open, text(".pg-put b"), text("[data-do=with]")], [before + 1, false, true, "On the calendar", "End poll with this time"], "Add to calendar makes the event, leaves the poll open and offers to end it");
  await page.press("[data-do=end]");
  eq([text("[data-do=end]"), (await now(n)).done], ["End for all?", false], "End poll asks once more");
  await page.press("button[data-v=all]");
  eq(text("[data-do=end]"), "End poll", "and forgets it when something else is pressed");
  await page.press("[data-do=with]");
  await page.press("[data-do=with]");
  eq([(await now(n)).timed, dlg().open, text(".pg-put b"), !!page.$("[data-do=end]"), opened], [true, true, "Picked", false, []], "ended with its time: the window says so and stays");
  await page.press("[data-do=open]");
  eq([(await now(n)).done, text("[data-do=end]")], [false, "End poll"], "Open again takes it back");

  await page.press("[data-g=mine] .pg-d");
  await call("PATCH", "?id=" + n, { member: "blair", body: { done: true } });
  await later();
  eq([dlg().open, text(".pg-put b"), keeps(), opened], [true, "Ended", false, []], "somebody else ends it while I mark: my window stays and says so");
  await call("PATCH", "?id=" + n, { member: "blair", body: { done: false } });
  await later();
  eq([dlg().open, text("[data-do=end]")], [true, "End poll"], "and goes on when they open it again");
  await call("DELETE", "?id=" + n, { member: "blair" });
  await later();
  eq([dlg().open, text("#poll-body")], [true, "This poll was deleted."], "deleted: the same");

  const k = await asked("Review");
  await polls.show(k);
  await page.press("[data-g=mine] .pg-d");
  await page.press("[data-do=close]");
  eq([Object.keys((await now(k)).votes), (await now(k)).done, dlg().open], [["alex"], false, false], "Done closes the window only: what was marked is sent, the poll goes on");
  await polls.show(k);
  eq([dlg().open, await beside()], [true, false], "with everything saved a press beside it closes it");
  await call("PATCH", "?id=" + k, { body: { pick: { day: "2027-01-05", t0: 600, t1: 660 } } });
  await call("PATCH", "?id=" + k, { body: { done: true, timed: true } });
  await later(61);
  await polls.show(k);
  eq([dlg().open, opened.length], [false, 1], "a link to a poll that has ended with a time opens its event");

  await polls.start("Dinner");
  eq([dlg().dataset.face, keeps(), await beside()], ["new", true, true], "a new poll with a title keeps its window open too");
  page.$("[name=to]").value = "2027-01-06";
  page.win.dispatch("site:lang");
  eq([page.$("[name=title]").value, page.$("[name=to]").value], ["Dinner", "2027-01-06"], "another language leaves what was typed");
  await page.press("[data-close]");
  eq(dlg().open, false, "the cross closes it");

  const w = await asked("Hike"), say = () => page.doc.querySelectorAll(".pg-say").map((x) => x.textContent), pressed = () => page.$("[data-do=none]").getAttribute("aria-pressed");
  const faint = () => page.$("[data-g=mine]").classList.contains("no"), votesOf = async () => (await now(w)).votes;
  await polls.load();
  await polls.show(w);
  eq([text("[data-do=none]"), pressed(), page.$("[data-do=save]").disabled, page.$("#poll-bar").hidden], ["No time works", "false", true, false], "a grid without a mark cannot be saved: it is no answer, and the poll waits");
  await page.press("[data-do=none]");
  eq([await votesOf(), pressed(), faint(), say(), keeps(), dlg().open, page.$("#poll-bar").hidden], [{ alex: "none" }, "true", true, ["You said that no time works. Mark a time to change it.", "No time works: Alex"], false, true, true], "No time works is sent with one press, and the window says so and stays");
  await page.press("[data-do=none]");
  eq([await votesOf(), pressed(), faint(), say(), page.$("#poll-bar").hidden], [{}, "false", false, ["", ""], false], "pressed again it is taken back, and the poll waits again");
  await page.press("[data-do=none]");
  await page.press("[data-g=mine] .pg-d");
  eq([await votesOf(), mine(), pressed(), faint(), say(), keeps()], [{ alex: "none" }, 30, "false", false, ["", ""], true], "a time that is marked ends it on the screen, and waits for Save like every mark");
  await page.press("[data-do=save]");
  eq((await votesOf()).alex.slice(0, 31), "1".repeat(30) + "0", "Save puts the marks in its place");
  await page.press("[data-do=none]");
  eq([text("[data-do=none]"), mine(), (await votesOf()).alex === "none"], ["Clear my times?", 30, false], "with times marked it asks first");
  await page.press("button[data-v=mine]");
  eq([text("[data-do=none]"), mine()], ["No time works", 30], "and forgets it when something else is pressed");
  offline = true;
  await page.press("[data-do=none]");
  await page.press("[data-do=none]");
  eq([mine(), pressed(), keeps(), text(".dlg-err"), page.$("[data-do=save]").disabled], [0, "true", true, "No connection. Your marks are kept in this browser.", false], "without a connection the answer waits in this browser, and Save sends it later");
  await page.press("[data-do=none]");
  eq([mine(), pressed(), keeps(), text(".dlg-err")], [30, "false", false, ""], "pressed again before that, the saved times are back");
  offline = false;
  await page.press("[data-do=none]");
  await page.press("[data-do=none]");
  eq(await votesOf(), { alex: "none" }, "the second press clears them and sends the answer");
  await call("PATCH", "?id=" + w, { member: "blair", body: { slots: "1".repeat(60) } });
  await later();
  await page.press("button[data-v=all]");
  choose();
  eq([page.$(".pg-line").textContent.includes("Everyone but Alex"), say()[1]], [true, "No time works: Alex"], "a time that all the others can make reads: everyone but Alex");
  await call("PATCH", "?id=" + w, { member: "blair", body: { slots: "none" } });
  await later();
  eq([page.$(".pg-line").textContent.includes("Nobody"), say()[1]], [true, "No time works for anyone."], "and when nobody can make any, that");
  page.reload(html);
  ({ polls } = await start());
  await polls.show(w);
  eq([pressed(), faint(), keeps()], ["true", true, false], "it is still my answer after a reload");
  const v = await asked("Picnic");
  await polls.load();
  page.reload(html);
  offline = true;
  await start();
  eq([lines.some((x) => /Picnic/.test(x)), page.$("#poll-bar").hidden], [true, false], "the polls of last time stand there before the server has answered, so they push nothing down when it does");
  offline = false;
  await call("DELETE", "?id=" + v, { member: "blair" });
  page.reload(html);
  ({ polls } = await start());
  eq(lines.some((x) => /Picnic/.test(x)), false, "and what is gone goes with the answer");
  await polls.show(w);
  await call("PATCH", "?id=" + w, { member: "blair", body: { done: true } });
  await later();
  eq([!!page.$("[data-do=none]"), say()[1]], [false, "No time works for anyone."], "an ended poll shows it, without the button");
  await page.press("[data-close]");

  const z = await asked("Hand-over");
  await polls.show(z);
  await page.press("[data-g=mine] .pg-d");
  page.reload(html);
  signedIn = "blair";
  let again = await start();
  await again.polls.show(z);
  eq(mine(), 0, "marks that wait in a browser are never shown to another member");
  page.reload(html);
  signedIn = "alex";
  again = await start();
  await again.polls.show(z);
  await page.press("[data-g=mine] .pg-d");
  again.forgetKept();
  eq(Object.keys(page.storage).filter((x) => /poll/.test(x)), [], "and go when the member signs out");
}

section("Words");
{
  const { D } = await load("site/js/i18n.js");
  await load("site/js/poll-strings.js");
  const of = (l) => Object.keys(D[l]).filter((x) => x.startsWith("poll.")).sort();
  eq(of("en"), of("ko"), `the same ${of("en").length} words in both languages`);
  const used = [...readFileSync(join(HERE, "site/js/polls.js"), "utf8").matchAll(/"(poll\.[a-zA-Z.]*[a-zA-Z])"/g)].map((x) => x[1]);
  eq([...new Set(used)].filter((x) => !(x in D.en)), [], "every word the window asks for is there");
  eq([...readFileSync(join(HERE, "site/polls.html"), "utf8").matchAll(/data-i18n[a-z-]*="(poll\.[^"]+)"/g)].map((x) => x[1]).filter((x) => !(x in D.en)), [], "and every key of the markup");
  eq(of("ko").filter((x) => /[!！]|요\./.test(D.ko[x]) && !/주세요\./.test(D.ko[x])), [], "Korean without exclamation marks or 해요");
}

console.log(`\n✓ all ${pass} poll tests passed`);
process.exit(0);
