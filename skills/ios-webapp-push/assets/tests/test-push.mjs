// Offline tests for the notifications: lib/webpush.js (RFC 8291 / 8292), lib/push.js (who gets what, when),
// functions/api/push/*, and the tick's secret check that the sign-in gate (google-signin-team-gate) calls.
//   node tests/test-push.mjs        (Node 22.13 or later: node:sqlite)
// A fake clock, a fake Google Calendar and a fake Apple push service stand in for fetch, and D1 is SQLite in memory.
// Every push is decrypted with the device's own key and its VAPID signature checked, so what is asserted is what an
// iPhone would show. Nothing is sent anywhere.
// The code under test is copied into a temporary folder next to two stand-ins (tests/stubs/gcal.js, auth.js) for the
// calendar and sign-in skills, with {{SITE_ORIGIN}} filled in, exactly as a project would have it.
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url)), ASSETS = join(HERE, "..");
const ORIGIN = "https://example-lab.pages.dev";
const TMP = mkdtempSync(join(tmpdir(), "push-test-"));
const put = (rel, text) => { mkdirSync(dirname(join(TMP, rel)), { recursive: true }); writeFileSync(join(TMP, rel), text.replaceAll("{{SITE_ORIGIN}}", ORIGIN)); };
for (const f of ["lib/push.js", "lib/webpush.js", "lib/push-test.js", "lib/notices.js", "lib/logs.js", "lib/lately.js", "functions/api/push/index.js", "functions/api/push/tick.js",
  "functions/api/push/test.js", "functions/api/notices.js", "functions/api/lately.js"]) put(f, readFileSync(join(ASSETS, f), "utf8").replaceAll("{{ADMIN_MEMBER}}", "alex"));
for (const f of ["gcal.js", "auth.js"]) put("lib/" + f, readFileSync(join(HERE, "stubs", f), "utf8"));
for (const f of ["store.js", "site.js"]) {
  const at = [join(ASSETS, "lib", f), join(ASSETS, "../../cloudflare-free-plan/assets/lib", f)].find(existsSync);
  if (!at) { console.error(`lib/${f} is missing: copy it from the skill cloudflare-free-plan.`); process.exit(1); }
  put("lib/" + f, readFileSync(at, "utf8"));
}
put("lib/due.js", "export const dueNews = async (env) => { if (env.dueFails) throw new Error('made up'); return env.due || []; };"); // what lib/due.js would find
const load = (rel) => import(pathToFileURL(join(TMP, rel)).href);
const { encryptPayload, b64u, unb64u } = await load("lib/webpush.js");
const push = await load("lib/push.js");
const pushApi = await load("functions/api/push/index.js");
const tickApi = await load("functions/api/push/tick.js");

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log("  ✓ " + msg); };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log("  ✓ " + msg); };
const section = (s) => console.log("\n" + s);
const enc = new TextEncoder();

/* ---------- 1. RFC 8291 Appendix A ---------- */
section("RFC 8291 test vector");
{
  const asPub = unb64u("BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8");
  const out = await encryptPayload({
    p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
    auth: "BTBZMqHH6r4Tts7J_aSIgg",
    payload: unb64u("V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24"),
    salt: "DGv6ra1nlYgDCS1FRnbzlw",
    serverKey: { d: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw", x: b64u(asPub.slice(1, 33)), y: b64u(asPub.slice(33)) },
  });
  eq(b64u(out), "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
    "encrypting the RFC's message gives the RFC's bytes");
  ok(push.SUBJECT === ORIGIN, "the VAPID subject is the site's https origin (no email address)");
}

/* ---------- D1 on SQLite ---------- */
class Stmt {
  constructor(db, sql, args = []) { this.db = db; this.sql = sql; this.args = args; }
  bind(...a) { return new Stmt(this.db, this.sql, a.map((v) => (typeof v === "boolean" ? (v ? 1 : 0) : v === undefined ? null : v))); }
  async first() { return this.db.prepare(this.sql).get(...this.args) || null; }
  async all() { return { results: this.db.prepare(this.sql).all(...this.args).map((r) => ({ ...r })) }; }
  async run() { const r = this.db.prepare(this.sql).run(...this.args); return { meta: { changes: Number(r.changes) } }; }
  _exec() { const st = this.db.prepare(this.sql); return /^\s*select/i.test(this.sql) ? { results: st.all(...this.args) } : { meta: { changes: Number(st.run(...this.args).changes) } }; }
}
class D1 {
  constructor() { this.db = new DatabaseSync(":memory:"); }
  prepare(sql) { return new Stmt(this.db, sql); }
  async batch(list) {
    this.db.exec("BEGIN");
    try { const out = list.map((s) => s._exec()); this.db.exec("COMMIT"); return out; } catch (e) { this.db.exec("ROLLBACK"); throw e; }
  }
  rows(sql) { return this.db.prepare(sql).all().map((r) => ({ ...r })); }
}

/* ---------- the fake world: clock, Google Calendar, Apple's push service ---------- */
let NOW = Date.parse("2026-12-21T09:00:00+09:00"); // a Monday morning in the demo time zone (Asia/Seoul)
const realNow = Date.now;
Date.now = () => NOW;
const MIN = 60_000;
const local = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19) + "+09:00";

const G = { events: new Map(), instances: [], ver: 0, fail410: false, calls: 0 };
let nid = 0;
function gPut(e) { G.ver++; e._v = G.ver; e.updated = new Date(NOW).toISOString(); G.events.set(e.id, e); return e; }
function gAdd({ title, start, minutes = 60, allDay = false, author = "", created = NOW, id }) {
  id = id || "ev" + (++nid);
  const e = { id, status: "confirmed", summary: title, created: new Date(created).toISOString() };
  if (allDay) {
    const day = typeof start === "number" ? local(start).slice(0, 10) : start;
    e.start = { date: day };
    e.end = { date: new Date(Date.parse(day + "T00:00:00Z") + 86400e3).toISOString().slice(0, 10) }; // exclusive, as Google
  } else { e.start = { dateTime: local(start) }; e.end = { dateTime: local(start + minutes * MIN) }; }
  if (author) e.extendedProperties = { shared: { author, owner: author } };
  return gPut(e);
}
function gMove(id, start) { const e = G.events.get(id); e.start = { dateTime: local(start) }; e.end = { dateTime: local(start + 60 * MIN) }; gPut(e); }
function gDelete(id) { const e = G.events.get(id); e.status = "cancelled"; gPut(e); }
const startMs = (x) => Date.parse(x.dateTime || x.date + "T00:00:00+09:00");
const strip = (e) => { const { _v, ...o } = e; return o; };

function googleList(url) {
  G.calls++;
  const q = url.searchParams;
  const page = (items, extra) => {
    const at = +(q.get("pageToken") || 0), size = 3; // small pages, so paging is exercised
    const slice = items.slice(at, at + size).map(strip);
    return at + size < items.length ? { items: slice, nextPageToken: String(at + size) } : { items: slice, ...extra };
  };
  if (q.get("syncToken")) {
    if (G.fail410) return [410, { error: { message: "Sync token is no longer valid, a full sync is required." } }];
    const since = +q.get("syncToken").slice(1);
    return [200, page([...G.events.values()].filter((e) => e._v > since), { nextSyncToken: "t" + G.ver })];
  }
  if (q.get("singleEvents") === "true") {
    const lo = Date.parse(q.get("timeMin")), hi = Date.parse(q.get("timeMax"));
    const all = [...[...G.events.values()].filter((e) => !e.recurrence), ...G.instances]
      .filter((e) => e.status !== "cancelled" && startMs(e.end) > lo && startMs(e.start) < hi)
      .sort((a, b) => startMs(a.start) - startMs(b.start));
    return [200, { items: all.map(strip) }];
  }
  return [200, page([...G.events.values()].filter((e) => e.status !== "cancelled"), { nextSyncToken: "t" + G.ver })];
}

const devices = new Map();
const tokens = []; // every VAPID header sent: { aud, auth, at }
async function hmac(key, data) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}
const cat = (...p) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };
async function decrypt(dev, body) {   // what the phone does: RFC 8291 in reverse, with the device's private key
  const salt = body.slice(0, 16), idlen = body[20], asPub = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
  const asKey = await crypto.subtle.importKey("raw", asPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: asKey }, dev.priv, 256));
  const ikm = await hmac(await hmac(dev.auth, ecdh), cat(enc.encode("WebPush: info\0"), dev.pub, asPub, new Uint8Array([1])));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(enc.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, cat(enc.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]);
  const pt = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce }, key, ct));
  let end = pt.length - 1;
  while (end >= 0 && pt[end] === 0) end--;
  assert.equal(pt[end], 2, "last-record delimiter");
  return JSON.parse(new TextDecoder().decode(pt.slice(0, end)));
}
async function pushService(url, init) {
  const dev = devices.get(url);
  if (!dev) return [404, null];
  const m = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(init.headers.Authorization || "");
  assert.ok(m, "VAPID header shape");
  const key = await crypto.subtle.importKey("raw", unb64u(m[4]), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  assert.ok(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, unb64u(m[3]), enc.encode(m[1] + "." + m[2])), "VAPID signature verifies");
  const claim = JSON.parse(new TextDecoder().decode(unb64u(m[2])));
  assert.equal(claim.aud, new URL(url).origin);
  assert.equal(claim.sub, ORIGIN);
  assert.ok(claim.exp * 1000 > NOW && claim.exp * 1000 <= NOW + 24 * 3600e3, "JWT exp within 24 h");
  assert.equal(init.headers["Content-Encoding"], "aes128gcm");
  const msg = await decrypt(dev, new Uint8Array(init.body));
  tokens.push({ aud: claim.aud, auth: init.headers.Authorization, at: NOW });
  // dev.replies: answers to give instead of 201, each a status or { status, title, body } (title: only for that kind of
  // message); status 0: the connection fails
  const i = dev.replies.findIndex((x) => typeof x === "number" || !x.title || x.title === msg.title);
  const got = i < 0 ? 201 : dev.replies.splice(i, 1)[0];
  const reply = typeof got === "number" ? got : got.status;
  if (!reply) throw new TypeError("fetch failed: " + url);
  if (got.body !== undefined) return [reply, got.body];
  if (reply === 201) dev.inbox.push({ ...msg, ttl: +init.headers.TTL, urgency: init.headers.Urgency, at: NOW });
  return [reply, null];
}

globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === "string" ? input : input.url);
  let status, body;
  if (["web.push.apple.com", "fcm.googleapis.com"].includes(url.hostname)) [status, body] = await pushService(url.href, init);
  else if (url.pathname.includes("/calendar/v3/calendars/") && url.pathname.endsWith("/events")) [status, body] = googleList(url);
  else throw new Error("unexpected fetch " + url.href);
  return new Response(body == null ? null : typeof body === "string" ? body : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
};

async function device(name, base = "https://web.push.apple.com/3/device/") {
  const kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const pub = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const d = { name, endpoint: base + name, priv: kp.privateKey, pub, auth, inbox: [], replies: [] };
  d.json = { endpoint: d.endpoint, expirationTime: null, keys: { p256dh: b64u(pub), auth: b64u(auth) } };
  devices.set(d.endpoint, d);
  return d;
}

const env = { DB: new D1(), GOOGLE_SA_JSON: "{}", GOOGLE_CALENDAR_ID: "demo-calendar" };
const db = env.DB;
const tick = async () => push.tick(env, NOW);
const inboxes = () => Object.fromEntries([...devices.values()].map((d) => [d.name, d.inbox.length]));
// reminders only (adding an event in these tests also sends "New event")
const reminders = () => Object.fromEntries([...devices.values()].map((d) => [d.name, d.inbox.filter((m) => m.title === "In 30 minutes").length]));
const clear = () => devices.forEach((d) => { d.inbox = []; });
const post = (path, body, headers = {}) => new Request(ORIGIN + path, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });

try {
/* ---------- 2. first tick: a baseline only ---------- */
section("First run");
gAdd({ title: "Kickoff meeting", start: Date.parse("2026-12-22T10:50:00+09:00") });
for (let i = 0; i < 4; i++) gAdd({ title: "Lab session", start: Date.parse("2026-12-29T00:00:00+09:00") + i * 7 * 86400e3, allDay: true });
const [A, B, C] = [await device("A"), await device("B"), await device("C")];
let r = await tick();
ok(r.sync.baseline && r.sync.found === 0, "the first tick records the existing events and finds nothing new");
eq(db.rows("SELECT count(*) n FROM push_seen")[0].n, 5, "all five existing events are in the seen list (read across pages)");

/* ---------- 3. subscribing through the API ---------- */
section("Subscribing (POST /api/push)");
let res = await pushApi.onRequestGet({ env });
let j = await res.json();
ok(j.ready && /^[\w-]{87}$/.test(j.publicKey), "GET /api/push gives a VAPID public key (made on first use, kept in D1)");
res = await pushApi.onRequestPost({ request: post("/api/push", { ...A.json, who: "alex", notifyNew: true, notifyBefore: true }), env });
eq(await res.json(), { registered: true, notifyNew: true, notifyBefore: true, notifyTeam: true, notifyChat: true, notifyLog: true }, "device A (alex) is saved with every switch on");
await pushApi.onRequestPost({ request: post("/api/push", { ...B.json, who: "blair" }), env });
await pushApi.onRequestPost({ request: post("/api/push", { ...C.json, who: "casey", notifyNew: false }), env });
res = await pushApi.onRequestPost({ request: post("/api/push?read", C.json), env });
eq(await res.json(), { registered: true, notifyNew: false, notifyBefore: true, notifyTeam: true, notifyChat: true, notifyLog: true, keyed: "", gone: false }, "?read returns device C's switches (new events off), and where it stands: no key known yet, not gone");
res = await pushApi.onRequestPost({ request: post("/api/push", { endpoint: "https://evil.example/x", keys: A.json.keys }), env });
eq(res.status, 400, "an endpoint that isn't a known push service is refused");
res = await pushApi.onRequestPost({ request: post("/api/push", { ...A.json, who: "mallory" }), env, data: { user: { member: "alex" } } });
eq(db.rows("SELECT who FROM push_subs WHERE endpoint = 'https://web.push.apple.com/3/device/A'")[0].who, "alex", "signed in, the device belongs to the session's member, whatever the body says");
res = await pushApi.onRequestGet({ env: {} });
j = await res.json();
eq([j.ready, j.publicKey], [false, null], "without the DB binding GET says not ready (the sheet: \"aren't set up on the server yet\")");
res = await pushApi.onRequestPost({ request: post("/api/push", A.json), env: {} });
eq(res.status, 503, "and POST answers 503");
r = await tick();
eq(inboxes(), { A: 0, B: 0, C: 0 }, "a tick with nothing new sends nothing (a deploy never notifies)");

/* ---------- 4. new events ---------- */
section("New event added in Google Calendar");
NOW += 5 * MIN;
gAdd({ title: "Design review", start: Date.parse("2026-12-23T14:00:00+09:00") });
r = await tick();
eq(inboxes(), { A: 1, B: 1, C: 0 }, "A and B get one notification; C (new events off) gets none");
eq([A.inbox[0].title, A.inbox[0].body], ["New event", "Wed 12/23 · 14:00 · Design review"], "title and body read 'New event' / 'Wed 12/23 · 14:00 · Design review'");
ok(A.inbox[0].url.startsWith("/?event=ev6&date=2026-12-23#"), "the tap opens that day with the event (and skips the intro)");
await tick(); NOW += MIN; await tick();
eq(inboxes(), { A: 1, B: 1, C: 0 }, "later ticks never send it again");
clear();

section("New event added on the site (the events API calls notifyCreated)");
const site = gAdd({ title: "Reading group", start: Date.parse("2026-12-24T19:00:00+09:00"), author: "alex" });
await push.notifyCreated(env, strip(site), NOW);
eq(inboxes(), { A: 0, B: 1, C: 0 }, "it goes out right away to B; A (alex) added it, so A gets nothing");
eq(B.inbox[0].body, "Thu 12/24 · 19:00 · Reading group", "body 'Thu 12/24 · 19:00 · Reading group'");
NOW += MIN; await tick();
eq(inboxes(), { A: 0, B: 1, C: 0 }, "the next tick sees it in Google and does not send it again");
clear();

section("A site-added event the tick finds first");
gAdd({ title: "Blair adds this", start: Date.parse("2026-12-26T11:00:00+09:00"), author: "blair" });
await tick();
eq(inboxes(), { A: 1, B: 0, C: 0 }, "the author (blair, device B) is still skipped");
clear();

section("Recurring series and bulk adds");
const master = gAdd({ title: "Weekly sync", start: Date.parse("2026-12-28T21:00:00+09:00") });
master.recurrence = ["RRULE:FREQ=WEEKLY;COUNT=3"];
for (let i = 0; i < 3; i++) G.instances.push({ id: `${master.id}_2026122${8 + i}T120000Z`, recurringEventId: master.id, status: "confirmed", summary: "Weekly sync", start: { dateTime: local(startMs(master.start) + i * 7 * 86400e3) }, end: { dateTime: local(startMs(master.start) + i * 7 * 86400e3 + 3600e3) } });
await tick();
eq(inboxes(), { A: 1, B: 1, C: 0 }, "a recurring series is one notification");
clear();
for (let i = 0; i < 5; i++) gAdd({ title: "Imported " + i, start: Date.parse("2027-01-05T00:00:00+09:00") + i * 86400e3, allDay: true });
await tick();
eq(inboxes(), { A: 1, B: 1, C: 0 }, "five events at once are one summary");
eq([A.inbox[0].title, A.inbox[0].body], ["New events", "5 events added · from Tue 1/5"], "summary reads 'New events' / '5 events added · from Tue 1/5'");
clear();

section("Old events and an expired sync token");
gAdd({ title: "Made two days ago", start: Date.parse("2027-01-12T10:00:00+09:00"), created: NOW - 2 * 86400e3 });
await tick();
eq(inboxes(), { A: 0, B: 0, C: 0 }, "an event first seen now but created days ago is not news");
G.fail410 = true;
gAdd({ title: "During the reset", start: Date.parse("2027-01-13T10:00:00+09:00") });
await tick();
G.fail410 = false;
eq(inboxes(), { A: 1, B: 1, C: 0 }, "after Google drops the sync token, a full list still finds only the one new event");
clear();

/* ---------- 5. reminders ---------- */
section("30 minutes before");
NOW = Date.parse("2026-12-22T09:30:00+09:00"); // Tuesday; the kickoff is at 10:50
for (let m = 0; m <= 80; m++) { await tick(); NOW += MIN; }
eq(inboxes(), { A: 1, B: 1, C: 1 }, "one reminder per device across 80 one-minute ticks (C too: only its new-event switch is off)");
const first = A.inbox[0];
eq([first.title, first.body], ["In 30 minutes", "Tue 12/22 · 10:50 · Kickoff meeting"], "title and body read 'In 30 minutes' / 'Tue 12/22 · 10:50 · Kickoff meeting'");
eq(local(first.at).slice(11, 16), "10:20", "it is sent at 10:20, thirty minutes before");
ok(first.ttl > 0 && first.ttl <= 30 * 60 && first.urgency === "high", "its TTL ends at the start time and urgency is high");
ok(!/location|notes|@/.test(JSON.stringify(first)), "the message carries no place, notes or address");
clear();

section("Moved, deleted, all-day and switched-off events");
const mv = gAdd({ title: "Moves later", start: NOW + 29 * MIN });
await tick();
eq(reminders(), { A: 1, B: 1, C: 1 }, "an event 29 minutes away gets its reminder");
clear();
gMove(mv.id, NOW + 120 * MIN);
for (let m = 0; m < 95; m++) { NOW += MIN; await tick(); }
eq(reminders(), { A: 1, B: 1, C: 1 }, "moved two hours later, it gets one new reminder at the new time");
eq(local(A.inbox.filter((m) => m.title === "In 30 minutes")[0].at).slice(11, 16), local(startMs(G.events.get(mv.id).start) - 30 * MIN).slice(11, 16), "at the new start minus 30 minutes");
clear();
const fl = gAdd({ title: "Flaky", start: NOW + 29 * MIN });
A.replies.push({ status: 500, title: "In 30 minutes" }); // Apple fails once for A's reminder
await tick();
eq(reminders(), { A: 0, B: 1, C: 1 }, "A's send fails once and waits to retry");
gMove(fl.id, NOW + 240 * MIN);
NOW += MIN; await tick(); NOW += MIN; await tick();
eq(reminders(), { A: 0, B: 1, C: 1 }, "the event moved before the retry: the old reminder is dropped, not sent late");
clear();
const del = gAdd({ title: "Deleted", start: NOW + 45 * MIN });
NOW += 5 * MIN; await tick();
gDelete(del.id);
for (let m = 0; m < 20; m++) { NOW += MIN; await tick(); }
eq(reminders(), { A: 0, B: 0, C: 0 }, "a deleted event gets no reminder");
gAdd({ title: "All day", start: NOW, allDay: true });
gAdd({ title: "Timed, but B is off", start: NOW + 40 * MIN });
await pushApi.onRequestPost({ request: post("/api/push", { ...B.json, notifyBefore: false }), env });
for (let m = 0; m < 20; m++) { NOW += MIN; await tick(); }
eq(reminders(), { A: 1, B: 0, C: 1 }, "all-day events get none; B with the switch off gets none");
clear();

/* ---------- 6. the team's own news, and languages ---------- */
section("Team news (notifyMembers, and what lib/due.js finds)");
{
  const poll = (o) => ({ key: "poll:new:1", to: null, by: "alex", title: { en: "Find a time", ko: "일정 투표" }, body: { en: "Kick-off · Jan 5", ko: "Kick-off · 1월 5일" }, url: "/?poll=1#calendar", expires: NOW + 5 * 3600e3, ...o });
  await pushApi.onRequestPost({ request: post("/api/push", { ...C.json, lang: "ko" }), env });
  clear();
  await push.notifyMembers(env, poll(), NOW);
  eq(inboxes(), { A: 0, B: 1, C: 1 }, "a poll that alex asks goes to the others at once");
  eq([B.inbox[0].title, B.inbox[0].body, B.inbox[0].url, C.inbox[0].title, C.inbox[0].body], ["Find a time", "Kick-off · Jan 5", "/?poll=1#calendar", "일정 투표", "Kick-off · 1월 5일"], "each device in its own language");
  eq(B.inbox[0].ttl, 5 * 3600, "and the push service gives it up when the poll is over");
  await push.notifyMembers(env, poll(), NOW);
  eq(inboxes(), { A: 0, B: 1, C: 1 }, "the same key again: nothing");
  await push.notifyMembers(env, poll({ key: "poll:old", expires: NOW }), NOW);
  await push.notifyMembers(env, poll({ key: "poll:away", url: "https://example.com/" }), NOW);
  eq(inboxes(), { A: 0, B: 1, C: 1 }, "nothing that is over, and no address outside the site");
  env.due = [poll({ key: "poll:remind:1:blair", to: ["blair"], by: "" })];
  await tick(); await tick();
  eq(inboxes(), { A: 0, B: 2, C: 1 }, "a reminder that the tick finds minute after minute goes out once, to the member it names");
  env.dueFails = true;
  r = await tick();
  eq([r.teamError, !!r.delivery], ["made up", true], "a tool that fails does not stop the rest of the tick");
  env.due = null; env.dueFails = false;
  await pushApi.onRequestPost({ request: post("/api/push", { ...B.json, notifyTeam: false }), env });
  await push.notifyMembers(env, poll({ key: "poll:new:2" }), NOW);
  eq(inboxes(), { A: 0, B: 2, C: 2 }, "a device with the switch off gets none");
  await pushApi.onRequestPost({ request: post("/api/push", { ...B.json, notifyTeam: true }), env });
  await pushApi.onRequestPost({ request: post("/api/push", { ...C.json, notifyNew: true }), env });
  clear();
  gAdd({ title: "Lab tour", start: Date.parse("2027-01-19T10:00:00+09:00") });
  NOW += MIN; await tick();
  eq([B.inbox.at(-1).title, B.inbox.at(-1).body, C.inbox.at(-1).title, C.inbox.at(-1).body], ["New event", "Tue 1/19 · 10:00 · Lab tour", "새 일정", "1/19 (화) · 10:00 · Lab tour"], "events are worded in the device's language too");
  await pushApi.onRequestPost({ request: post("/api/push", { ...C.json, lang: "en" }), env });
}
section("Changed and deleted events (notifyChanged)");
{
  const e = gAdd({ title: "Dry run", start: Date.parse("2027-01-20T14:00:00+09:00"), author: "alex" });
  const wait = async (min) => { for (let i = 0; i < min; i++) { NOW += MIN; await tick(); } };
  const change = async (by, f, ev = e) => { const was = structuredClone(strip(ev)); f(ev); gPut(ev); await push.notifyChanged(env, was, structuredClone(strip(ev)), by, NOW); };
  await push.notifyCreated(env, strip(e), NOW);
  clear();
  await change("alex", () => gMove(e.id, Date.parse("2027-01-20T15:00:00+09:00")));
  await wait(2);
  await change("alex", (x) => { x.summary = "Dry run, room 2"; });
  await wait(2);
  eq(inboxes(), { A: 0, B: 0, C: 0 }, "a change waits five minutes for the next one");
  await wait(1);
  eq([inboxes(), B.inbox[0].title, B.inbox[0].body, B.inbox[0].url], [{ A: 0, B: 1, C: 1 }, "Event changed", "Wed 1/20 · 15:00–16:00 · Dry run, room 2", `/?event=${e.id}&date=2027-01-20#calendar`], "then the others hear of both at once, with the last state and when it ends");
  await wait(8);
  await change("alex", (x) => { x.description = "Bring the slides"; });
  await wait(6);
  eq(inboxes(), { A: 0, B: 1, C: 1 }, "never twice, and nobody hears of a new note");
  await change("alex", (x) => { x.location = "Room 101"; });
  await wait(6);
  eq([inboxes(), B.inbox[1].title], [{ A: 0, B: 2, C: 2 }, "Event changed"], "a new place is told, like a new time");
  clear();
  await change("alex", (x) => { x.summary = "Dry run A"; });
  await change("blair", (x) => { x.summary = "Dry run B"; });
  await wait(6);
  eq([inboxes(), A.inbox[0].body], [{ A: 1, B: 0, C: 1 }, "Wed 1/20 · 15:00–16:00 · Dry run B"], "two members one after the other: the last one to change it hears nothing");
  clear();
  const near = gAdd({ title: "Stand-up", start: NOW + 13 * MIN, author: "alex" });
  await push.notifyCreated(env, strip(near), NOW);
  clear();
  await change("alex", (x) => { x.summary = "Stand-up, online"; }, near);
  await wait(2);
  eq(inboxes().B, 0, "one that starts soon");
  await wait(1);
  eq(inboxes().B, 1, "is told ten minutes before it starts at the latest");
  clear();
  await change("alex", (x) => { x.summary = "Dry run C"; });
  await push.notifyChanged(env, structuredClone(strip(e)), null, "casey", NOW);
  eq([inboxes(), B.inbox[0].title, B.inbox[0].body], [{ A: 1, B: 1, C: 0 }, "Event cancelled", "Wed 1/20 · 15:00–16:00 · Dry run C"], "a deleted event is told at once");
  eq(B.inbox[0].url, "/?date=2027-01-20#calendar", "and a tap opens its day, as there is no event to open");
  gDelete(e.id);
  await wait(6);
  eq(inboxes(), { A: 1, B: 1, C: 0 }, "and what waited about it is not sent any more");
  const past = gAdd({ title: "Over", start: NOW - 3 * 3600e3, author: "alex" });
  await wait(1);
  clear();
  await change("alex", (x) => { x.summary = "Was over"; }, past);
  await wait(6);
  eq(inboxes(), { A: 0, B: 0, C: 0 }, "nothing about an event that is over");
  const going = gAdd({ title: "Going on", start: NOW - 10 * MIN, author: "alex" });
  await push.notifyChanged(env, structuredClone(strip(going)), null, "alex", NOW);
  const today = new Date(NOW + 9 * 3600e3).toISOString().slice(0, 10);
  const allDay = gAdd({ title: "Open day", start: Date.parse(today + "T00:00:00+09:00"), allDay: true, author: "alex" });
  await push.notifyChanged(env, structuredClone(strip(allDay)), null, "alex", NOW);
  eq([inboxes(), B.inbox.map((m) => m.title)], [{ A: 0, B: 1, C: 1 }, ["Event cancelled"]], "a deleted event: not once it has started, but an all-day one until its day is over");
  clear();
}
section("Chat messages");
{
  const say = (id, o) => ({ key: "chat:" + id, kind: "chat", to: null, by: "alex", title: "Alex", body: "Have a look at eq. 3", url: "/?chat=" + id, tag: "chat", expires: NOW + 3600e3, ...o });
  clear();
  await push.notifyMembers(env, say(1), NOW);
  eq([inboxes(), B.inbox[0].title, B.inbox[0].body, B.inbox[0].tag], [{ A: 0, B: 1, C: 1 }, "Alex", "Have a look at eq. 3", "chat"], "who wrote it and the first words, under one tag");
  await pushApi.onRequestPost({ request: post("/api/push", { ...B.json, notifyChat: false }), env });
  await push.notifyMembers(env, say(2), NOW);
  await push.notifyMembers(env, { key: "poll:new:9", to: null, by: "alex", title: "Find a time", body: "x", url: "/", expires: NOW + 3600e3 }, NOW);
  eq([B.inbox.map((m) => m.title), C.inbox.map((m) => m.title)], [["Alex", "Find a time"], ["Alex", "Alex", "Find a time"]], "its switch stops the chat and nothing else");
  await pushApi.onRequestPost({ request: post("/api/push", { ...B.json, notifyChat: true }), env });
}
section("A database from before the switch and the language");
{
  const old = new D1();
  old.db.exec("CREATE TABLE push_subs (endpoint TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL, who TEXT NOT NULL DEFAULT '', notify_new INTEGER NOT NULL DEFAULT 1, notify_before INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)");
  old.db.exec(`INSERT INTO push_subs VALUES ('${A.endpoint}', '${A.json.keys.p256dh}', '${A.json.keys.auth}', 'alex', 0, 1, 1, 1)`);
  const again = await import(pathToFileURL(join(TMP, "lib/push.js")).href + "?old");
  eq(await again.readSub({ DB: old }, { endpoint: A.endpoint, auth: A.json.keys.auth }), { registered: true, notifyNew: false, notifyBefore: true, notifyTeam: true, notifyChat: true, notifyLog: true }, "the devices stay, with what they had chosen");
}

/* ---------- 7. gone devices and members ---------- */
section("Unsubscribed devices and members who left");
C.replies.push({ status: 410, title: "In 30 minutes" });
gAdd({ title: "C is gone", start: Date.parse("2027-01-20T10:00:00+09:00") });
NOW += MIN; await tick();
eq(db.rows("SELECT count(*) n FROM push_subs WHERE who = 'casey'")[0].n, 1, "C still exists while it has nothing to receive");
gAdd({ title: "Soon", start: NOW + 29 * MIN });
await tick();
eq(db.rows("SELECT count(*) n FROM push_subs WHERE who = 'casey'")[0].n, 0, "Apple answers 410 for C: the device is forgotten");
const D2 = await device("D");
await pushApi.onRequestPost({ request: post("/api/push", { ...D2.json, who: "casey" }), env });
const signed = { ...env, GOOGLE_CLIENT_ID: "test-client", ALLOWED_EMAILS: "alex@example.com=alex, blair@example.com=blair" };
await push.tick(signed, NOW);
eq(db.rows("SELECT who FROM push_subs ORDER BY who").map((x) => x.who), ["alex", "blair"], "casey is off ALLOWED_EMAILS: the next tick forgets casey's new device");
res = await pushApi.onRequestDelete({ request: new Request(ORIGIN + "/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: B.endpoint }) }), env });
eq(db.rows("SELECT count(*) n FROM push_subs")[0].n, 1, "DELETE /api/push forgets device B");

/* ---------- 7. what the push service said, and how far a device got ---------- */
section("Answers of the push service");
{
  const { reasonOf } = await load("lib/webpush.js");
  eq(reasonOf('{"reason":"BadJwtToken"}'), "BadJwtToken", "Apple's reason is read from the JSON");
  eq(reasonOf('{"error":{"code":403,"message":"the VAPID credentials do not correspond","status":"PERMISSION_DENIED"}}'), "PERMISSION_DENIED: the VAPID credentials do not correspond", "Google's too");
  eq(reasonOf("<HTML><TITLE>Unauthorized</TITLE><BODY><H1>push subscription has unsubscribed</H1></BODY>"), "push subscription has unsubscribed", "or plain text without its tags");
  const leak = reasonOf(`no device at ${A.endpoint} with key ${A.json.keys.p256dh} or ${A.json.keys.p256dh.slice(0, 30)}`);
  ok(leak === "no device at … with key … or …" && reasonOf("x ".repeat(400)).length <= 200, "addresses, keys and tokens are taken out, and it is cut to 200 characters");
  eq([reasonOf(""), reasonOf("null"), reasonOf("{}")], ["", "", ""], "an empty answer is an empty reason");

  // one message to a device that answers like this; → the job and the device afterwards
  const H = await device("H", "https://fcm.googleapis.com/fcm/send/"), I = await device("I");
  const save = (d, who, more = {}) => pushApi.onRequestPost({ request: post("/api/push", { ...d.json, who, ...more }), env });
  await save(H, "casey", { notifyBefore: false }); await save(I, "blair", { notifyBefore: false });
  const job = (d) => db.rows(`SELECT code, reason, attempts, next_at, done_at FROM push_jobs WHERE endpoint = '${d.endpoint}' AND kind = 'new' ORDER BY rowid DESC`)[0];
  const row = (d) => db.rows(`SELECT last_code, last_reason, last_at FROM push_subs WHERE endpoint = '${d.endpoint}'`)[0];
  const event = async () => { NOW += 5 * MIN; clear(); gAdd({ title: "Answer", start: NOW + 40 * 86400e3 }); await tick(); };

  await event();
  eq([job(I), row(I)], [{ code: 201, reason: "", attempts: 0, next_at: 0, done_at: NOW }, { last_code: 201, last_reason: "", last_at: NOW }], "201: the message and the device both say so, with the time");
  for (const [status, reason] of [[400, "BadWebPushTopic"], [413, "PayloadTooLarge"]]) {
    I.replies.push({ status, body: { reason } });
    await event();
    eq([job(I), row(I)], [{ code: status, reason, attempts: 0, next_at: 0, done_at: NOW }, { last_code: status, last_reason: reason, last_at: NOW }], `${status} ${reason}: finished, and not to be mistaken for a success`);
  }
  const before = tokens.at(-1).auth;
  I.replies.push({ status: 403, body: { reason: "BadJwtToken" } });
  await event();
  eq([job(I).code, job(I).reason, job(I).attempts, job(I).next_at - NOW, row(I).last_code], [403, "BadJwtToken", 1, MIN, 403], "403 BadJwtToken: kept, and tried once more a minute later");
  I.replies.push({ status: 403, body: { reason: "BadJwtToken" } });
  NOW += MIN; await tick();
  eq([job(I).code, job(I).next_at], [403, 0], "refused again: that was the last try");
  ok(tokens.filter((x) => x.aud.includes("apple")).at(-1).auth !== before, "the second try had a fresh token");
  for (const status of [429, 503]) {
    I.replies.push({ status, body: { reason: status === 429 ? "TooManyRequests" : "ServiceUnavailable" } });
    await event();
    eq([job(I).code, job(I).attempts, job(I).next_at > NOW, I.inbox.length], [status, 1, true, 0], `${status}: kept, and tried again later`);
    NOW += MIN; await tick();
    eq([job(I).code, job(I).next_at, I.inbox.length, row(I).last_code], [201, 0, 1, 201], "then it goes through and the answer is 201");
  }
  I.replies.push(0);
  await event();
  eq([job(I).code, job(I).reason, job(I).attempts], [0, "TypeError", 1], "no connection: code 0 and only the error's name (its text could hold the address)");
  NOW += MIN; await tick();
  I.replies.push({ status: 404, body: { reason: "BadPath" } });
  await event();
  eq([job(I).code, job(I).reason, job(I).next_at, row(I)], [404, "BadPath", 0, undefined], "404: the message keeps it, the device is forgotten");
  await save(H, "casey", { notifyNew: false }); // switched off after something was queued
  db.prepare("INSERT INTO push_jobs (kind, event_id, start_ms, endpoint, title, body, url, tag, attempts, next_at, expires_at) VALUES ('new', 'byhand', 0, ?, 't', 'b', '/', 'x', 0, 1, ?)").bind(H.endpoint, NOW + 86400e3).run();
  NOW += MIN; await tick();
  eq([job(H).code, job(H).reason], [null, "not sent: switched off on this device"], "a message that was never sent says why, and has no code");

  section("One token per push service");
  tokens.length = 0;
  await save(I, "blair"); await save(H, "casey", { notifyNew: true });
  for (let i = 0; i < 5; i++) { NOW += 100 * MIN; await event(); }
  const by = (h) => new Set(tokens.filter((x) => x.aud.includes(h)).map((x) => x.auth)).size;
  eq([tokens.length >= 10, by("apple"), by("google")], [true, 1, 1], "almost nine hours of messages use one token each for Apple and Google (Apple: no new one more than once an hour)");
  NOW += 3 * 60 * MIN; await event();
  eq(by("apple"), 2, "a new one before the old one ends");

  section("A device's key and address");
  const cur = (await (await pushApi.onRequestGet({ request: new Request(ORIGIN + "/api/push"), env })).json()).publicKey, other = b64u(crypto.getRandomValues(new Uint8Array(65)));
  const read = async (d) => (await pushApi.onRequestPost({ request: post("/api/push?read", d.json), env })).json();
  await save(I, "blair", { key: cur });
  eq((await read(I)).keyed, true, "registered with the current VAPID key");
  await save(I, "blair", { key: other });
  eq((await read(I)).keyed, false, "registered with another one: the page makes a new subscription");
  await save(I, "blair", { key: "not a key" });
  eq((await read(I)).keyed, false, "something that isn't a key changes nothing");
  ok(db.rows("SELECT key_id FROM push_subs").every((x) => !x.key_id || x.key_id.length === 12), "only a short name of the key is kept");
  const J = await device("J");
  await save(I, "blair", { notifyTeam: false });
  await save(J, "casey", { key: cur, old: I.endpoint });
  ok((await read(I)).registered, "another member can't replace the device");
  await save(J, "blair", { key: cur, old: I.endpoint });
  eq([(await read(I)).registered, (await read(J)).notifyTeam, (await read(J)).keyed], [false, false, true], "the new address takes the old one's place and its switches");
  await save(I, "blair");
  eq((await read(I)).gone, false, "a subscription that is saved again is no longer gone");
  for (const d of [H, I, J]) { devices.delete(d.endpoint); await pushApi.onRequestDelete({ request: new Request(ORIGIN + "/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: d.endpoint }) }), env }); }
  clear();
}

/* ---------- 7b. how fast, how far ---------- */
{
  const env = { DB: new D1() }, db = env.DB;
  const A = await device("A2"), B = await device("B2");
  const post = (path, body, ua = "") => new Request(ORIGIN + path, { method: "POST", headers: { "Content-Type": "application/json", "User-Agent": ua }, body: JSON.stringify(body) });
  const api = async (path, body, member, ua) => (await pushApi.onRequestPost({ request: post(path, body, ua), env, data: { user: { member } } })).json();
  await api("/api/push", A.json, "alex"); await api("/api/push", B.json, "casey");

  section("Arrival times");
  await push.notifyMembers(env, { key: "p1", title: "New poll", body: "x", url: "/", tag: "t", by: "alex", expires: NOW + 2 * 86400e3 }, NOW);
  eq([A.inbox.length, B.inbox.length], [0, 1], "team news goes out within the request, without a tick");
  const got = B.inbox[0];
  eq([got.urgency, got.ttl], ["high", 86400], "at once (urgency high), and for a day while the phone is off");
  let [row] = db.rows("SELECT * FROM push_sent");
  eq([row.n, row.who, row.kind, row.event_id, row.sent_at, row.code, row.got_at], [got.n, "casey", "team", "p1", NOW, 201, null], "the delivery is kept: whose, what, when, the answer");
  NOW += 2000;
  eq(await api("/api/push?got", { n: got.n }, "alex"), { kept: false }, "another member can't say that it arrived");
  eq(await api("/api/push?got", { n: got.n }, "casey"), { kept: true }, "the device says that it showed it");
  NOW += 5000;
  eq([await api("/api/push?got", { n: got.n }, "casey"), db.rows("SELECT got_at - sent_at AS d FROM push_sent")[0].d], [{ kept: false }, 2000], "once; two seconds after it was sent");
  eq([await api("/api/push?got", { n: "x' OR 1" }, "casey"), await api("/api/push?got", {}, "casey")], [{ kept: false }, { kept: false }], "anything else is not a number");

  section("Turning on, step by step");
  const SAMSUNG = "Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36";
  const id = "0123456789abcdef01234567", step = (b, member = "casey") => api("/api/push?try", { try: id, app: true, auto: false, ...b }, member, SAMSUNG);
  await step({ step: "ask", ms: 0 }); await step({ step: "subscribe", ms: 900 }); await step({ step: "worker", ms: 800 });
  await step({ step: "subscribe", error: "AbortError", detail: "no answer from https://fcm.googleapis.com/wp/secret-token " + "k".repeat(60), ms: 21000 });
  const tries = () => db.rows("SELECT * FROM push_tries");
  eq(tries().map((x) => [x.who, x.step, x.error, x.browser, x.app, x.ms]), [["casey", "subscribe", "AbortError", "Samsung Internet 28 · Android", 1, 21000]], "one row per try: where it stopped, the error, the browser; a step that arrives late changes nothing");
  ok(!/https|secret|kkkk/.test(tries()[0].detail), "no address and no key in it");
  await step({ step: "on", ms: 22000 }, "blair");
  eq(tries()[0].step, "subscribe", "another member can't change it");
  eq(await step({ step: "drop table", ms: 1 }), { kept: false }, "an unknown step is refused");
  const asked = "permission default, then denied, query denied, visible, focus, was in the background, Android 16.0.0"; // askState in site/js/push.js
  await step({ try: "f".repeat(24), step: "ask", error: "denied", detail: asked, ms: 9000 });
  eq(tries().at(-1).detail, asked, "a question that failed keeps the permission before and after it, word for word");
  for (let i = 0; i < 60; i++) await api("/api/push?try", { try: i.toString(16).padStart(24, "0"), step: "ask", ms: 0 }, "casey", SAMSUNG);
  eq(tries().length, 40, "at most 40 tries an hour are kept");
  eq(["Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Mobile Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1", ""].map(push.browserOf), ["Chrome 155 · Android", "Safari 18 · iPhone", ""], "the browser's name and version");

  section("What the admin member can see (GET /api/push?state)");
  const state = (member) => pushApi.onRequestGet({ request: new Request(ORIGIN + "/api/push?state"), env, data: member ? { user: { member } } : {} });
  eq([(await state("casey")).status, (await state("")).status], [403, 403], "nobody else");
  const st = await state("alex"), j = await st.json();
  eq([st.status, j.devices.map((x) => [x.who, x.kind, x.code]), j.sent.length, j.tries.length], [200, [["alex", "apple", null], ["casey", "apple", 201]], 1, 40], "the admin: the devices with the last answer, the pushes and the tries");
  ok(!JSON.stringify(j).includes("googleapis") && !JSON.stringify(j).includes("push.apple.com") && !JSON.stringify(j).includes(A.json.keys.auth), "no address and no key");
  for (const d of [A, B]) devices.delete(d.endpoint);
}

/* ---------- 7c. whose reminder, in which language, the weekly log, taking news back ---------- */
section("30 minutes before: the team's events and one's own");
{
  const was = [...devices.entries()];
  const TEAM = { members: [{ id: "alex", name: "Alex", colorId: "7" }, { id: "blair", name: "Blair", colorId: "10" }, { id: "casey", name: "Casey", colorId: "6" }],
    owners: [{ id: "team", colorId: "9" }, { id: "official", colorId: "11" }] }; // as team-site-setup's site/data/team.json
  const files = { "/data/team.json": TEAM };
  const e3 = { ...env, DB: new D1(), ASSETS: { fetch: async (q) => (files[new URL(q.url).pathname] ? Response.json(files[new URL(q.url).pathname]) : new Response("", { status: 404 })) } };
  devices.clear();
  NOW = Date.parse("2027-02-01T10:00:00+09:00");
  const S = await device("own-alex"), J = await device("own-blair"), H = await device("own-casey");
  for (const [d, who, lang] of [[S, "alex", "ko"], [J, "blair", undefined], [H, "casey", "en"]]) await push.saveSub(e3, push.subFrom(d.json), { who, lang }, NOW);
  await push.tick(e3, NOW);
  const own = async (shared, colorId) => {
    clear();
    const g = gAdd({ title: "Who", start: NOW + 32 * MIN });
    if (shared) g.extendedProperties = { shared };
    if (colorId) g.colorId = colorId;
    for (let i = 0; i < 4; i++) { NOW += MIN; await push.tick(e3, NOW); }
    return [S, J, H].map((d) => d.inbox.filter((m) => /^(In 30 minutes|30분 뒤 시작)$/.test(m.title)).length);
  };
  eq([await own({ owner: "team" }, "9"), await own({ owner: "official" }, "11")], [[1, 1, 1], [1, 1, 1]], "an event of the whole team or an official one: everybody");
  eq([await own({ owner: "blair" }, "10"), await own({ owner: "alex" })], [[0, 1, 0], [1, 0, 0]], "a member's own event: that member alone");
  eq([await own(null, "6"), await own(null, null), await own({ owner: "gone" }, "3")], [[0, 0, 1], [1, 1, 1], [1, 1, 1]], "made in Google Calendar: by its colour, as the calendar shows it; an owner nobody can tell: everybody");

  section("In the language of the device");
  const api = async (path, d, more, member) => (await pushApi.onRequestPost({ request: post(path, { ...d.json, ...more }), env: e3, data: { user: { member } } })).json();
  const langs = () => e3.DB.rows("SELECT who, lang FROM push_subs ORDER BY who").map((x) => x.lang);
  eq(langs(), ["ko", "en", "en"], "kept with the device; English where the page never said");
  eq(Object.keys(await api("/api/push?read", J, { lang: "ko" }, "blair")).includes("lang"), false, "the page tells it at its next opening, in the request it makes anyway");
  eq(langs(), ["ko", "ko", "en"], "and the server keeps it");
  await api("/api/push?read", J, { lang: "fr" }, "blair"); await api("/api/push", J, { notifyLog: true }, "blair");
  eq(langs(), ["ko", "ko", "en"], "another word, or none, changes nothing");
  await api("/api/push", H, { lang: "ko" }, "casey"); await api("/api/push", H, { lang: "en" }, "casey");
  const J2 = await device("own-blair-2");
  await api("/api/push", J2, { old: J.endpoint }, "blair");
  eq(langs(), ["ko", "ko", "en"], "a changed address keeps the language");
  clear();
  const lines = () => { const o = [H, J2].map((d) => d.inbox.map((m) => `${m.title} | ${m.body}`)); clear(); return o; };
  const g1 = gAdd({ title: "Group meeting", start: Date.parse("2027-02-04T14:00:00+09:00"), author: "alex" });
  await push.notifyCreated(e3, strip(g1), NOW);
  eq(lines(), [["New event | Thu 2/4 · 14:00 · Group meeting"], ["새 일정 | 2/4 (목) · 14:00 · Group meeting"]], "a new event");
  const f = (start, end) => ({ id: "x1", summary: "", start, end });
  await push.notifyChanged(e3, f({ dateTime: "2027-02-04T14:00:00+09:00" }, { dateTime: "2027-02-04T15:00:00+09:00" }),
    f({ dateTime: "2027-02-04T14:30:00+09:00" }, { dateTime: "2027-02-04T15:00:00+09:00" }), "alex", NOW);
  NOW += 5 * MIN; await push.tick(e3, NOW);
  eq(lines(), [["Event changed | Thu 2/4 · 14:30–15:00 · (no title)"], ["일정 변경 | 2/4 (목) · 14:30–15:00 · (제목 없음)"]], "a changed one");
  await push.notifyChanged(e3, f({ date: "2027-02-04" }, { date: "2027-02-06" }), null, "alex", NOW);
  eq(lines(), [["Event cancelled | Thu 2/4 – Fri 2/5 · (no title)"], ["일정 취소 | 2/4 (목) – 2/5 (금) · (제목 없음)"]], "a cancelled one");
  for (let i = 0; i < 5; i++) gAdd({ title: "Imported " + i, start: Date.parse("2027-02-09T00:00:00+09:00") + i * 86400e3, allDay: true });
  await push.tick(e3, NOW += MIN);
  eq(lines(), [["New events | 5 events added · from Tue 2/9"], ["새 일정 | 일정 5개 추가 · 2/9 (화)부터"]], "many at once");
  gAdd({ title: "Soon", start: NOW + 29 * MIN });
  await push.tick(e3, NOW += MIN);
  const soon = lines().map((l) => l.find((x) => /^(In 30 minutes|30분)/.test(x))?.split(" · ")[0]); // its own "New event" comes too, in either order
  eq(soon, ["In 30 minutes | Mon 2/1", "30분 뒤 시작 | 2/1 (월)"], "30 minutes before");
  await push.notifyMembers(e3, { key: "poll:new:9", by: "alex", title: { en: "New poll", ko: "새 투표" }, body: { en: "Weekly · Thu 2/4 – Fri 2/5", ko: "Weekly · 2/4 (목) – 2/5 (금)" }, url: "/?poll=9#calendar", expires: NOW + 86400e3 }, NOW);
  eq(lines(), [["New poll | Weekly · Thu 2/4 – Fri 2/5"], ["새 투표 | Weekly · 2/4 (목) – 2/5 (금)"]], "team news: { en, ko } in the device's language");
  await push.notifyMembers(e3, { key: "chat:1", kind: "chat", by: "alex", title: "Alex", body: "Hi", url: "/?chat=1", tag: "chat", expires: NOW + 3600e3 }, NOW);
  eq(lines(), [["Alex | Hi"], ["Alex | Hi"]], "the chat: the name and the words as they are");
  const W = push.WORDS;
  eq(Object.keys(W.ko), Object.keys(W.en), "every word there is in both languages");
  ok(Object.values(W.ko).every((v) => /[가-힣]/.test(typeof v === "function" ? v(1, "") : v)), "and the Korean ones are Korean");

  section("Weekly log (lib/logs.js through lib/due.js)");
  const logs = await load("lib/logs.js");
  files["/data/records.json"] = { weeks: [
    { no: 2, end: "2027-01-25", dir: "logs/week02_0119", people: {} },
    { no: 3, end: "2027-02-01", dir: "logs/week03_0126", people: { alex: { md: "# Week 3\n\n- Done:\n- Next:\n\n<!-- write here -->\n" }, blair: { md: "# Week 3\n\nThe solver runs on the coarse grid." } } },
  ] };
  const at = (hm) => Date.parse(`2027-02-01T${hm}:00+09:00`);
  eq(await logs.logReminders(e3, at("20:59")), [], "not before 21:00 of the week's last day");
  const [item] = await logs.logReminders(e3, at("21:00"));
  eq([item.kind, item.key, item.to, item.url, item.expires], ["log", "log:logs/week03_0126", ["alex", "casey"], "/#records/3", Date.parse("2027-02-02T00:00:00+09:00")], "at 21:00: the members whose log is missing or still the template");
  eq([await logs.logReminders(e3, Date.parse("2027-02-02T00:00:00+09:00")), await logs.logReminders(e3, Date.parse("2027-01-31T21:30:00+09:00"))], [[], []], "nothing once the week has closed, nor on another day");
  await api("/api/push", H, { notifyLog: false }, "casey");
  clear();
  NOW = at("21:01");
  e3.due = await logs.logReminders(e3, NOW);
  await push.tick(e3, NOW); await push.tick(e3, NOW += MIN);
  const log = (d) => d.inbox.filter((m) => m.tag === "log-3");
  eq([log(S).length, log(J2).length, log(H).length], [1, 0, 0], "once to alex's device; blair has written, casey's switch is off");
  eq([log(S)[0].title, log(S)[0].body, log(S)[0].ttl], ["3주차 일지", "이번 주 일지가 아직 비어 있습니다. 오늘 자정에 마감됩니다.", Math.round((Date.parse("2027-02-02T00:00:00+09:00") - at("21:01")) / 1000)], "in the device's language, and the push service gives it up at midnight");
  e3.due = null;

  section("Taking news back (forgetMembers)");
  clear();
  H.replies.push(500);
  await api("/api/push", H, { notifyChat: true }, "casey");
  await push.notifyMembers(e3, { key: "chat:2", kind: "chat", by: "alex", title: "Alex", body: "Wrong room", url: "/?chat=2", tag: "chat", expires: NOW + 3600e3 }, NOW);
  eq([J2.inbox.length, H.inbox.length], [1, 0], "one device got it, the other one is to be tried again");
  await push.forgetMembers(e3, "chat:2");
  for (let i = 0; i < 3; i++) await push.tick(e3, NOW += MIN);
  eq([H.inbox.length, e3.DB.rows("SELECT count(*) n FROM push_jobs WHERE event_id = 'chat:2'")[0].n], [0, 0], "the message was deleted: what waited is not sent, and nothing of it stays");
  const news = await load("lib/news.js").catch(() => null);
  ok(!news || typeof news.forgetMembers === "function", "lib/news.js passes forgetMembers on, for team-chat");
  devices.clear();
  for (const [k, d] of was) devices.set(k, d);
  clear();
}

/* ---------- 7d. the test notification (lib/push-test.js) ---------- */
section("Test notification (only the admin member, {{ADMIN_MEMBER}} = alex here)");
{
  const testApi = await load("functions/api/push/test.js");
  const tests = () => Object.fromEntries([...devices.values()].map((d) => [d.name, d.inbox.filter((m) => /^(Test notification|알림 시험)$/.test(m.title)).length]));
  const me = (member) => ({ user: { member } });
  const ask = (member) => pushApi.onRequestGet({ request: new Request(ORIGIN + "/api/push?state"), env, data: me(member) });
  // the last test out of the state, as js/push-test.js reads it
  const last = (s) => { const all = s.sent.filter((x) => x.kind === "test"); return all.filter((x) => x.event_id === all[0].event_id); };
  const send = (member, b) => testApi.onRequestPost({ request: post("/api/push/test", b), env, data: me(member) });
  const T1 = await device("T1", "https://fcm.googleapis.com/fcm/send/"), T2 = await device("T2"), T3 = await device("T3", "https://fcm.googleapis.com/fcm/send/");
  await pushApi.onRequestPost({ request: post("/api/push", { ...T1.json, who: "blair", notifyNew: false, notifyLog: false }), env });
  await pushApi.onRequestPost({ request: post("/api/push", { ...T2.json, who: "casey" }), env });
  NOW += 1000;
  await pushApi.onRequestPost({ request: post("/api/push", { ...T3.json, who: "casey", lang: "ko" }), env });
  clear();
  const none = { A: 0, B: 0, C: 0, D: 0, T1: 0, T2: 0, T3: 0 };

  eq([(await ask("blair")).status, (await ask("casey")).status, (await send("casey", { send: "x" })).status], [403, 403, 403], "only the admin may list or send; the others get 403");
  eq([(await testApi.onRequestPost({ request: post("/api/push/test", { send: "x" }), env, data: {} })).status, (await testApi.onRequestPost({ request: post("/api/push/test", { send: "x" }), env: {}, data: me("alex") })).status], [401, 503], "signed out 401, no database 503");
  let st = await (await ask("alex")).json();
  eq(st.devices.map((d) => [d.who, d.kind]), [["alex", "apple"], ["blair", "google"], ["casey", "apple"], ["casey", "google"]], "the list says whose device and which push service");
  ok(!st.sent.some((x) => x.kind === "test") && st.devices.every((d) => d.since <= NOW), "with the day it was registered, and no test yet");
  ok(!/https:|p256dh|auth/.test(JSON.stringify(st)), "no endpoint or key is sent to the page");
  NOW += MIN; await tick();
  eq(tests(), none, "looking at the list and the minute tick send nothing");

  clear(); // the tick's own reminders
  eq((await send("alex", { send: "not-this-list" })).status, 409, "a list other than the one shown is refused");
  eq((await send("alex", {})).status, 400, "a press without a list is refused");
  eq(tests(), none, "and nothing went out");

  T2.replies.push({ status: 410, body: { reason: "Unregistered" } }); T3.replies.push({ status: 503, body: "" });
  const [r1, r2] = await Promise.all([send("alex", { send: st.list }), send("alex", { send: st.list })]);
  eq([r1.status, r2.status].sort(), [200, 429], "two presses at once: one goes out, the other waits");
  const sent = await (r1.status === 200 ? r1 : r2).json();
  eq(tests(), { ...none, A: 1, T1: 1 }, "one push per device, also with its switches off");
  eq([T1.inbox[0].title, T1.inbox[0].body], ["Test notification", "If you can see this, tap it to open it."], "title and body, in the device's language");
  ok(T1.inbox[0].url === `/?test=${T1.inbox[0].n}#calendar` && /^[\w-]{16}$/.test(T1.inbox[0].n) && T1.inbox[0].n !== A.inbox[0].n, "each link carries the number of its own delivery");
  eq([T1.inbox[0].ttl, T1.inbox[0].urgency], [86400, "high"], "sent the way the real ones are");
  eq(last(sent).map((d) => [d.who, d.service, d.code, d.reason, d.got_at, d.opened_at]).sort(), [["alex", "apple", 201, "", null, null], ["blair", "google", 201, "", null, null], ["casey", "apple", 410, "Unregistered", null, null], ["casey", "google", 503, "", null, null]], "the result keeps the push service's answer per device");
  ok(last(sent).every((d) => d.sent_at === NOW) && !JSON.stringify(sent).includes(T1.inbox[0].n), "with the time, without the numbers");
  eq([sent.gone.find((g) => g.who === "casey").code, sent.devices.find((d) => d.who === "casey").code], [410, 503], "the list shows what was lost and the last answer of what is left");
  eq(sent.devices.length, 3, "the expired device (410) is forgotten, the busy one (503) stays");

  const n = T1.inbox[0].n, got = (member, n) => pushApi.onRequestPost({ request: post("/api/push?got", { n }), env, data: me(member) });
  eq((await (await send("casey", { opened: n })).json()).ok, false, "someone else's number does not count");
  await got("blair", n);
  NOW += 20_000;
  eq((await (await send("blair", { opened: n })).json()).ok, true, "the member pressed it on their own device");
  const at = NOW;
  NOW += 5_000;
  await send("blair", { opened: n });
  await got("blair", n);
  st = await (await ask("alex")).json();
  eq(last(st).filter((d) => d.who === "blair").map((d) => [d.got_at, d.opened_at]), [[at - 20_000, at]], "when it was put up and when it was pressed are kept, the first time each");
  eq((await (await send("blair", { opened: "' OR 1=1" })).json()).ok, false, "anything but a number of that form is ignored");

  eq((await send("alex", { send: st.list })).status, 429, "less than a minute after the last test: wait");
  NOW += MIN; clear();
  eq((await send("alex", { send: st.list })).status, 200, "a minute later it can go out again");
  eq(tests(), { ...none, A: 1, T1: 1, T3: 1 }, "to the devices that are left");
  eq(T3.inbox[0].title, "알림 시험", "a device whose page is in Korean gets it in Korean");
  ok(!db.rows("SELECT * FROM push_sent").some((x) => /https:/.test(JSON.stringify(x))), "the table keeps no endpoint");
  clear();
}

/* ---------- 8. the minute tick and the sign-in gate ---------- */
section("Tick secret (the gate's MACHINE entry: \"/api/push/tick\": { header: \"X-Push-Tick\", allowed: tickAllowed })");
const tickReq = (init) => new Request(ORIGIN + "/api/push/tick", init);
eq(await push.tickAllowed(env, tickReq({ method: "POST", headers: { "X-Push-Tick": "wrong" } })), false, "the tick with a wrong secret is refused");
eq(await push.tickAllowed(env, tickReq({ method: "POST" })), false, "the tick without the header is refused (the gate then asks for a session)");
const secret = db.rows("SELECT v FROM push_meta WHERE k = 'tick_secret'")[0]?.v;
ok(secret && secret.length >= 43, "the tick secret was made on first use (32 random bytes)");
eq(await push.tickAllowed(env, tickReq({ method: "POST", headers: { "X-Push-Tick": secret } })), true, "the tick with the secret passes");
eq(await push.tickAllowed(env, tickReq({ method: "GET", headers: { "X-Push-Tick": secret } })), false, "only POST");
// in this library the sign-in gate skill sits next door: it must leave the web app's files open
const GATE = join(ASSETS, "..", "..", "google-signin-team-gate", "assets", "functions", "_middleware.js");
if (existsSync(GATE)) {
  const src = readFileSync(GATE, "utf8");
  const pub = /const PUBLIC = new Set\(\[([^\]]*)\]\)/.exec(src)?.[1] || "";
  const icon = /const PUBLIC_ICON = (\/.+\/);/.exec(src)?.[1] || "";
  ok(pub.includes('"/manifest.webmanifest"') && pub.includes('"/sw.js"') && new RegExp(icon.slice(1, -1)).test("/icons/apple-touch-icon.png"),
    "the sign-in gate opens the manifest, the service worker and /icons/*.png without signing in");
}
res = await tickApi.onRequestPost({ request: new Request(ORIGIN + "/api/push/tick", { method: "POST", headers: { "X-Push-Tick": secret } }), env });
eq(res.status, 200, "and the tick endpoint runs");
res = await tickApi.onRequestPost({ request: new Request(ORIGIN + "/api/push/tick", { method: "POST", headers: { "X-Push-Tick": "nope" } }), env });
eq(res.status, 403, "the endpoint checks the secret again");
} finally {
  Date.now = realNow;
  rmSync(TMP, { recursive: true, force: true });
}
console.log(`\n${pass} checks passed (Google was asked ${G.calls} times)`);
