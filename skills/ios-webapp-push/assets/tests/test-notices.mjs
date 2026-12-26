// Tests for the team notices (lib/notices.js, functions/api/notices.js, kind 'notice' in lib/push.js, tools/check-notices.mjs).
//   node tests/test-notices.mjs        (Node 22.13 or later: node:sqlite)
// Runs offline: a fake clock, fake push services (Apple) in place of fetch, D1 as SQLite in memory and a fake env.ASSETS that
// serves a made-up notices.json. Every push is decrypted with the device's own key, so what is asserted is what a phone would
// show. Devices and the address are made up. Nothing is sent anywhere. The code is copied into a temporary folder next to the
// stand-ins of tests/stubs, as tests/test-push.mjs does.
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url)), ASSETS = join(HERE, "..");
const ORIGIN = "https://example-lab.pages.dev";
const TMP = mkdtempSync(join(tmpdir(), "notices-test-"));
process.on("exit", () => rmSync(TMP, { recursive: true, force: true }));
const put = (rel, text) => { mkdirSync(dirname(join(TMP, rel)), { recursive: true }); writeFileSync(join(TMP, rel), text.replaceAll("{{SITE_ORIGIN}}", ORIGIN).replaceAll("{{ADMIN_MEMBER}}", "alex")); };
for (const f of ["lib/push.js", "lib/webpush.js", "lib/notices.js", "functions/api/push/index.js", "functions/api/notices.js"]) put(f, readFileSync(join(ASSETS, f), "utf8"));
for (const f of ["gcal.js", "auth.js"]) put("lib/" + f, readFileSync(join(HERE, "stubs", f), "utf8"));
for (const f of ["store.js", "site.js"]) {
  const at = [join(ASSETS, "lib", f), join(ASSETS, "../../cloudflare-free-plan/assets/lib", f)].find(existsSync);
  if (!at) { console.error(`lib/${f} is missing: copy it from the skill cloudflare-free-plan.`); process.exit(1); }
  put("lib/" + f, readFileSync(at, "utf8"));
}
put("lib/due.js", "export const dueNews = async () => [];");
const load = (rel) => import(pathToFileURL(join(TMP, rel)).href);
const { b64u, unb64u } = await load("lib/webpush.js");
const push = await load("lib/push.js");
const notices = await load("lib/notices.js");
const api = await load("functions/api/notices.js");
const pushApi = await load("functions/api/push/index.js");

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log("  ✓ " + msg); };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log("  ✓ " + msg); };
const section = (s) => console.log("\n" + s);
const enc = new TextEncoder();

/* ---------- D1 on SQLite (same shim as test-push.mjs) ---------- */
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

/* ---------- the fake world: clock and Apple's push service ---------- */
let NOW = Date.parse("2026-12-22T22:30:00+09:00"); // Tuesday evening in the demo zone (Asia/Seoul)
Date.now = () => NOW;
const HOUR = 3600e3;

const devices = new Map();
async function hmac(key, data) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}
const cat = (...p) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };
async function decrypt(dev, body) {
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
  const { n, ...msg } = JSON.parse(new TextDecoder().decode(pt.slice(0, end)));
  assert.match(n, /^[A-Za-z0-9_-]{16}$/, "every push carries the number of its delivery"); // site/sw.js sends it back
  return msg;
}
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === "string" ? input : input.url);
  if (url.hostname !== "web.push.apple.com") throw new Error("unexpected fetch " + url.href);
  const dev = devices.get(url.href);
  if (!dev) return new Response(null, { status: 410 });
  dev.inbox.push(await decrypt(dev, new Uint8Array(init.body)));
  return new Response(null, { status: 201 });
};
async function device(name) {
  const kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const pub = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const d = { name, endpoint: `https://web.push.apple.com/3/device/${name}`, priv: kp.privateKey, pub, auth, inbox: [] };
  d.json = { endpoint: d.endpoint, expirationTime: null, keys: { p256dh: b64u(pub), auth: b64u(auth) } };
  devices.set(d.endpoint, d);
  return d;
}
const inboxes = () => Object.fromEntries([...devices.values()].map((d) => [d.name, d.inbox.length]));
const clear = () => devices.forEach((d) => { d.inbox = []; });

/* ---------- the site's files and the endpoints ---------- */
const TEAM = { members: [{ id: "alex", name: "Alex" }, { id: "blair", name: "Blair" }, { id: "casey", name: "Casey" }] };
const MEMBERS = TEAM.members.map((m) => m.id);
let LIST = [];
// a new ASSETS object at each look: lib/site.js keeps a file for five minutes per ASSETS (a deploy brings new ones), and this
// list changes within one test
const assets = { fetch: async (req) => { const p = new URL(req.url).pathname; return p === "/data/notices.json" ? Response.json(LIST) : p === "/data/team.json" ? Response.json(TEAM) : new Response("", { status: 404 }); } };
const EMAIL = "made-up-member@example.edu"; // must never come back or be stored
const seen = [];
async function call(env, method, path, { member = "alex", body } = {}) {
  const init = { method, headers: {} };
  if (body !== undefined) { init.body = typeof body === "string" ? body : JSON.stringify(body); init.headers["Content-Type"] = "application/json"; }
  const fn = method === "GET" ? api.onRequestGet : api.onRequestPost;
  const res = await fn({ request: new Request(ORIGIN + path, init), env, data: member ? { user: { email: EMAIL, member } } : {} });
  const text = await res.text();
  seen.push(text);
  return { status: res.status, j: JSON.parse(text) };
}
const subscribe = async (env, dev, who, extra = {}) => (await pushApi.onRequestPost({
  request: new Request(ORIGIN + "/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...dev.json, ...extra }) }),
  env, data: { user: { email: EMAIL, member: who } },
})).json();
const at = (s) => Date.parse(s + "+09:00");
const GOOD = { id: "2026-12-22-reading", title: "Reading for this week", body: "Please read the note on the Records tab.", url: "/#records", until: "2026-12-29" };

/* ---------- 1. the rules of an entry, the same in lib/notices.js and build.py ---------- */
section("What a notice may be");
eq(notices.check(GOOD, MEMBERS), { notice: { ...GOOD, to: MEMBERS } }, "a good entry; without `to` it goes to every member");
eq(notices.check({ ...GOOD, title: "  Reading for\nthis week " }, MEMBERS).notice.title, "Reading for this week", "title and body become one line");
const BAD = [
  [{ ...GOOD, id: "has space" }, "an id with a space"],
  [{ ...GOOD, id: "x".repeat(65) }, "an id of 65 characters"],
  [{ ...GOOD, title: "" }, "no title"],
  [{ ...GOOD, title: "a".repeat(61) }, "a title of 61 characters"],
  [{ ...GOOD, body: "b".repeat(181) }, "a body of 181 characters"],
  [{ ...GOOD, url: "https://example.com/" }, "a url on another site"],
  [{ ...GOOD, url: "//example.com/x" }, "a protocol-relative url"],
  [{ ...GOOD, url: "reports" }, "a url without the leading /"],
  [{ ...GOOD, until: "2026-02-30" }, "a day that doesn't exist"],
  [{ ...GOOD, until: "12/29" }, "a day in another format"],
  [{ ...GOOD, to: ["alex", "someone"] }, "an unknown member in to"],
  [{ ...GOOD, to: [] }, "an empty to"],
  ["just text", "not an object"],
];
for (const [n, what] of BAD) ok(notices.check(n, MEMBERS).error, `refused: ${what}`);
{
  // tools/check-notices.mjs (before a deploy, or in CI) takes and refuses the same entries
  const cases = [GOOD, { ...GOOD, to: ["alex"] }, { ...GOOD, url: "/?date=2026-12-24#calendar" }, { ...GOOD, title: "😀".repeat(30) }, { ...GOOD, title: "😀".repeat(31) }, ...BAD.map(([n]) => n)];
  const site = join(TMP, "site"); // lib/ of the copy stands beside it, as in a project
  mkdirSync(join(site, "data"), { recursive: true });
  writeFileSync(join(site, "data/team.json"), JSON.stringify(TEAM));
  const tool = join(ASSETS, "tools/check-notices.mjs");
  const run = (list) => { writeFileSync(join(site, "data/notices.json"), JSON.stringify(list)); try { execFileSync("node", [tool, site], { encoding: "utf8", stdio: "pipe" }); return true; } catch (e) { return false; } };
  eq(cases.map((n) => run([n])), cases.map((n) => !!notices.check(n, MEMBERS).notice), "tools/check-notices.mjs takes and refuses the same entries as the server");
  eq([run([GOOD, GOOD]), run({ not: "a list" }), run([])], [false, false, true], "it also refuses an id used twice and a file that is not a list; an empty list is fine");
}
eq([notices.endOf("2026-12-29"), notices.endOf("2026-02-30")], [at("2026-12-30T00:00:00"), NaN], "a notice is over at 00:00 after its last day, in the team's zone");
eq([notices.pushUrl(GOOD), notices.pushUrl({ id: "a", url: "/notes/x/y" }), notices.pushUrl({ id: "b", url: "/?date=2026-12-24#calendar" })],
  ["/?notice=2026-12-22-reading#records", "/notes/x/y?notice=a", "/?date=2026-12-24&notice=b#calendar"], "the pushed link carries ?notice=<id>");
eq(notices.current([GOOD, { ...GOOD, title: "second copy" }, { ...GOOD, id: "old", until: "2026-12-21" }, { id: "broken" }], MEMBERS, NOW).map((n) => [n.id, n.title]),
  [[GOOD.id, GOOD.title]], "current: the first of a repeated id; not one that is over; not a broken one");

/* ---------- 2. the push: once, to the members it names, whatever the switches ---------- */
section("Pushed once");
const env = { DB: new D1(), get ASSETS() { return { ...assets }; } };
const [S1, J1, J2, H1] = [await device("S1"), await device("J1"), await device("J2"), await device("H1")];
await subscribe(env, S1, "alex");
await subscribe(env, J1, "blair");
await subscribe(env, J2, "blair");
const hOff = await subscribe(env, H1, "casey", { notifyNew: false, notifyBefore: false, notifyTeam: false, notifyLog: false });
eq([hOff.notifyNew, hOff.notifyTeam, hOff.notifyLog], [false, false, false], "casey's device has every switch off");
let t = await push.tick(env, NOW);
eq([t.notices, inboxes()], [[], { S1: 0, J1: 0, J2: 0, H1: 0 }], "an empty list sends nothing");

LIST = [{ ...GOOD, to: ["alex"] , id: "test-alex-only" }];
t = await push.tick(env, NOW);
eq([t.notices, inboxes()], [["test-alex-only"], { S1: 1, J1: 0, J2: 0, H1: 0 }], "a notice with to: [\"alex\"] reaches only alex's device (how to test on the real site)");

LIST.push(GOOD);
NOW += 60e3;
t = await push.tick(env, NOW);
eq([t.notices, inboxes()], [[GOOD.id], { S1: 2, J1: 1, J2: 1, H1: 1 }], "the next tick: the new notice goes to every device, casey's too (no switch for notices)");
eq(J1.inbox[0], { title: GOOD.title, body: GOOD.body, url: "/?notice=2026-12-22-reading#records", tag: "notice-2026-12-22-reading" }, "what the phone shows, and the link it opens");
for (const step of [60e3, 3600e3, 3 * 86400e3]) { NOW += step; await push.tick(env, NOW); }
eq(inboxes(), { S1: 2, J1: 1, J2: 1, H1: 1 }, "later ticks, also after the sent jobs are gone (3 days), never send it again");
LIST[1] = { ...GOOD, title: "Reading for this week: new name", body: "Mended words" };
NOW += 60e3;
eq([(await push.tick(env, NOW)).notices, inboxes()], [[], { S1: 2, J1: 1, J2: 1, H1: 1 }], "words that were mended under the same id tell nobody again; only the bell shows them");
eq((await notices.noticesFor(env, "blair", NOW)).map((n) => n.title), ["Reading for this week: new name"], "(as the bell has them)");
LIST[1] = GOOD;
const J3 = await device("J3");
await subscribe(env, J3, "blair");
NOW += 60e3;
await push.tick(env, NOW);
eq(J3.inbox.length, 0, "a device added later doesn't get an old notice pushed (the bell shows it)");
LIST = [{ ...GOOD, id: "over", until: "2026-12-21" }];
await push.tick(env, NOW);
eq(inboxes(), { S1: 2, J1: 1, J2: 1, H1: 1, J3: 0 }, "a notice that is already over is never sent");
eq((await push.tick({ DB: new D1() }, NOW)).notices, [], "without ASSETS (tests, local) nothing is read and nothing is sent");
eq(await push.pushReach(env), ["alex", "blair", "casey"], "pushReach: the members with a device (casey counts: notifications on, switches off)");

section("Right after a deploy");
LIST = [{ ...GOOD, id: "at-once" }];
const before = inboxes();
eq(await Promise.all([push.sendNotices(env, NOW), push.sendNotices(env, NOW), push.tick(env, NOW)]).then(() => inboxes()), Object.fromEntries(Object.entries(before).map(([k, n]) => [k, n + 1])),
  "two pages and the tick at the same moment: each device gets the notice once");
await push.sendNotices(env, NOW + 60e3);
eq(inboxes(), Object.fromEntries(Object.entries(before).map(([k, n]) => [k, n + 1])), "and never again");

/* ---------- 3. the bell: GET and POST /api/notices ---------- */
section("The bell");
NOW = at("2026-12-23T09:00:00");
LIST = [GOOD, { ...GOOD, id: "test-alex-only", title: "Test", to: ["alex"] }];
let r = await call(env, "GET", "/api/notices", { member: "" });
eq([r.status, r.j.error], [401, "auth"], "GET without a signed-in member → 401");
r = await call(env, "GET", "/api/notices", { member: "blair" });
eq(r.j, { notices: [{ id: GOOD.id, title: GOOD.title, body: GOOD.body, url: GOOD.url, until: GOOD.until, read: false }], on: ["alex", "blair", "casey"] },
  "blair sees the notice for everyone (not alex's test), unread, and who has notifications on");
r = await call(env, "GET", "/api/notices");
eq(r.j.notices.map((n) => n.id), ["test-alex-only", GOOD.id], "alex sees both, newest (last in the file) first");
r = await call(env, "POST", "/api/notices", { member: "blair", body: { read: [GOOD.id, "test-alex-only", "nope"] } });
eq([r.status, r.j.read, r.j.notices.map((n) => n.read)], [200, [GOOD.id], [true]], "POST read: only the member's own current notices are marked");
r = await call(env, "GET", "/api/notices", { member: "blair" });
eq(r.j.notices[0].read, true, "read stays read (every device of that member)");
r = await call(env, "GET", "/api/notices", { member: "casey" });
eq(r.j.notices[0].read, false, "another member's read is their own");
r = await call(env, "POST", "/api/notices", { member: "casey", body: { read: "all" } });
eq([r.status, r.j.error], [400, "json"], "POST with read that isn't a list → 400");
r = await call({ get ASSETS() { return { ...assets }; } }, "POST", "/api/notices", { member: "casey", body: { read: [GOOD.id] } });
eq([r.status, r.j.error], [503, "db"], "POST without D1 → 503");
r = await call({ get ASSETS() { return { ...assets }; } }, "GET", "/api/notices", { member: "casey" });
eq([r.j.notices.length, r.j.on], [1, []], "GET without D1 still lists the notices (all unread)");
NOW = at("2026-12-30T00:00:00");
r = await call(env, "GET", "/api/notices", { member: "casey" });
eq(r.j.notices, [], "after its last day it leaves the bell");

/* ---------- 4. no email address anywhere ---------- */
section("Privacy");
ok(seen.every((x) => !x.includes(EMAIL)), "no answer contains the signed-in email address");
ok(!JSON.stringify([env.DB.rows("SELECT * FROM notice_sent"), env.DB.rows("SELECT * FROM notice_read"), env.DB.rows("SELECT * FROM push_jobs")]).includes(EMAIL), "nothing stored contains it");

console.log(`\n${pass} checks passed`);
