// Tests for Catch up: the server (lib/catchup.js, functions/api/catchup.js), the queue in the browser (site/js/ticks.js), the
// order of reading (site/js/catchup-data.js) and the way back to a line (site/js/catchup-place.js).
//   node tools/test-catchup.mjs        (Node 22.13 or later: node:sqlite)
// Runs offline and writes nothing: D1 is SQLite in memory, the devices, their clocks and the network are made up. store.js, api.js
// and site.js are taken from lib/ beside catchup.js, as in a site; in the library they come from the skill cloudflare-free-plan.
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = resolve(dirname(fileURLToPath(import.meta.url)), ".."), PLAN = join(HERE, "../../cloudflare-free-plan/assets"), ORIGIN = "https://example-lab.pages.dev";
/** The text of a file as a module, with the placeholders filled in and its imports led to the modules given, else to the files beside it. */
function module(file, links = {}) {
  const at = [HERE, PLAN].map((d) => join(d, file)).find(existsSync);
  if (!at) { console.error(`${file} is missing: copy it from the skill cloudflare-free-plan (assets/${file}).`); process.exit(1); }
  let s = readFileSync(at, "utf8").replaceAll("{{SITE_ORIGIN}}", ORIGIN);
  for (const [name, url] of Object.entries(links)) s = s.replaceAll(`"${name}"`, `"${url}"`);
  s = s.replace(/(from\s+)"(\.\.?\/[^"]+)"/g, (_, from, name) => `${from}"${pathToFileURL(resolve(dirname(at), name)).href}"`);
  return "data:text/javascript;base64," + Buffer.from(`${s}\n//# sourceURL=${file}`).toString("base64");
}
const store = module("lib/store.js"), site = module("lib/site.js"), frame = module("lib/api.js");
const lib = module("lib/catchup.js", { "./store.js": store, "./site.js": site });
const { MOST } = await import(lib);
const api = await import(module("functions/api/catchup.js", { "../../lib/api.js": frame, "../../lib/catchup.js": lib }));
const load = (f) => import(pathToFileURL(join(HERE, "site/js", f)).href);
const { flat, nextOpen, before, count, resume, rowOf, inStage, packPlace, unpackPlace, ALL, mark, news, look, parse, docHref, unitHref, placeHref, isAt, whoOf, paperId, headNames } = await load("catchup-data.js");
const { placeOf, heightOf, createTrail } = await load("catchup-place.js");

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log("  ✓ " + msg); };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log("  ✓ " + msg); };
const section = (s) => console.log("\n" + s);

/* ---------- D1 on SQLite, with D1's counting ---------- */
// D1 bills rows read and rows written. SQLite does not say either, so they are worked out from its query plan: a SCAN reads the whole
// table, a SEARCH by member all rows of the members it returns, a SEARCH by member and item one row for each change in the list.
class Stmt {
  constructor(d, sql, args = []) { Object.assign(this, { d, sql, args }); }
  bind(...a) { return new Stmt(this.d, this.sql, a); }
  now() {
    const { d, sql, args } = this, st = d.db.prepare(sql), select = /^\s*select/i.test(sql), into = (sql.match(/^\s*insert into (\w+)/i) || [])[1];
    const plan = select || into ? d.db.prepare("EXPLAIN QUERY PLAN " + sql).all(...args).map((r) => r.detail) : [];
    const list = args.map(String).filter((a) => a[0] === "[" && /json_each/.test(sql)).map((a) => JSON.parse(a).length)[0] || 1;
    const size = (t) => d.db.prepare(`SELECT count(*) AS n FROM ${t}`).get().n, was = plan.map((p) => (p.match(/^SCAN (progress\w*)/) ? size(p.match(/^SCAN (progress\w*)/)[1]) : 0));
    const results = select ? st.all(...args).map((r) => ({ ...r })) : [], changes = select ? 0 : Number(st.run(...args).changes);
    d.plans.push(...plan);
    d.queries++;
    for (const [i, p] of plan.entries()) d.read += was[i] || (/^SEARCH (p|progress) .*item=/.test(p) ? list : /^SEARCH progress /.test(p) ? results.length : /^SEARCH progress_last/.test(p) ? 1 : 0);
    if (into) d.read += into === "progress" ? list : 1; // is there a row already?
    d.written += changes; // both tables are their own index
    return { results, meta: { changes } };
  }
  async all() { return this.now(); }
  async first() { return this.now().results[0] || null; }
  async run() { return this.now(); }
}
class D1 {
  constructor() { this.db = new DatabaseSync(":memory:"); this.zero(); }
  zero() { this.read = this.written = this.queries = 0; this.plans = []; }
  prepare(sql) { return new Stmt(this, sql); }
  async batch(list) {
    this.db.exec("BEGIN");
    try { const out = list.map((s) => s.now()); this.db.exec("COMMIT"); return out; } catch (e) { this.db.exec("ROLLBACK"); throw e; }
  }
  rows(sql) { return this.db.prepare(sql).all().map((r) => ({ ...r })); }
}

/* ---------- a clock that is moved by hand, and the server ---------- */
const RealDate = Date;
let T = Date.parse("2027-01-21T01:00:00Z"), timers = [], tick = 0;
RealDate.now = () => T;
const turn = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setImmediate(r)); };
async function wait(ms) {
  const to = T + ms;
  for (;;) {
    const x = timers.reduce((a, b) => (b.at <= to && (!a || b.at < a.at || (b.at === a.at && b.n < a.n)) ? b : a), null);
    if (!x) break;
    timers = timers.filter((y) => y !== x);
    T = Math.max(T, x.at);
    if (x.every) timers.push(Object.assign(x, { at: x.at + x.every, n: tick++ }));
    x.f();
    await turn();
  }
  T = to;
  await turn();
}
const NAMES = [..."abcdefghijk"].concat(Array.from({ length: 450 }, (_, i) => "m" + i), "p-one");
let names = NAMES, env = null;
/** Another database, and with it a list of items that is read anew. */
function fresh(list = NAMES) {
  names = list;
  env = { DB: new D1(), ASSETS: { fetch: async (r) => (names && new URL(r.url).pathname === "/data/catchup-ids.json" ? new Response(JSON.stringify(names)) : new Response("", { status: 404 })) } };
}
fresh();
async function call(method, q = "", { member = "alex", body, raw, headers = {} } = {}) {
  const res = await api.onRequest({ request: new Request(ORIGIN + "/api/catchup" + q, { method, headers, body: raw !== undefined ? raw : body && JSON.stringify(body) }), env, data: member ? { user: { member } } : {} });
  return { status: res.status, h: res.headers, ...(await res.json()) };
}
const send = (ticks, { member = "alex", ...more } = {}) => call("POST", "", { member, body: { member, since: 0, ticks, ...more } });
const stored = () => env.DB.rows("SELECT member, item, done, rev FROM progress ORDER BY member, item").map((r) => Object.values(r).join(" "));

section("Who may ask, and what is refused");
for (const m of ["GET", "POST"]) { const x = await call(m, "", { member: "", raw: m === "POST" ? "{}" : undefined }); eq([x.status, x.error], [401, "auth"], `${m} without a signed-in member: 401`); }
eq(env.DB.rows("SELECT name FROM sqlite_master").length, 0, "and no table is made for it");
let r = await call("DELETE");
eq([r.status, r.h.get("Allow")], [405, "GET, POST"], "only GET and POST");
r = await call("GET");
eq([r.me, r.now, r.since, r.read, r.places, r.h.get("Cache-Control")], ["alex", T, 0, {}, {}, "no-store"], "nothing read yet, and nothing is cached");
eq([(await send([])).status, (await send("a")).status, (await send(Array(MOST + 1).fill(["a", T, 1]))).status, (await call("POST", "", { raw: "{" })).status], [400, 400, 400, 400], "no change, no list, more than 200, no JSON: 400");
eq((await call("POST", "", { member: "blair", body: { member: "alex", ticks: [["a", T, 1]] } })).status, 409, "ticks of another member's browser are not taken for one's own");
fresh(null);
eq((await send([["a", T, 1]])).status, 503, "without the list of items nothing is refused for good: the browser keeps its ticks");
names = NAMES;
r = await send([["a", T - 5000, 2], ["zzz", T, 1], ["b", "soon", 1], ["c", T + 1e9, 1], ["d", T, -1], null], { place: ["c", "Results", T] });
eq([r.status, r.got, r.refused, r.places.alex], [200, { a: [T - 5000, 2], c: [T, 1] }, ["zzz", "b", "d", "undefined"], ["c", "Results", T]], "the list is asked for again. An unknown item, a wrong time or version is refused, the good ones stay, and a clock that is ahead counts as now");
r = await call("POST", "", { raw: JSON.stringify({ member: "alex", since: 0, ticks: [["b", T, 1]] }), headers: { "Content-Type": "text/plain;charset=UTF-8" } });
eq([r.status, r.got.b], [200, [T, 1]], "a body from navigator.sendBeacon (plain text) counts too");

section("The later change stays");
fresh();
await send([["a", T, 1]]);
eq((await send([["a", T - 5000, 0]])).got.a, [T, 1], "two changes in the wrong order: the older one, arriving later, changes nothing");
T += 60_000;
eq([(await send([["a", T, 0]])).got.a, (await send([["a", T - 30_000, 1]])).got.a, stored()], [[T, 0], [T, 0], ["alex a 0 0"]], "taken back: the row stays, so an older tick of another device does not bring it back");
await send([["b", T - 1, 0], ["b", T - 2, 1]]);
eq(stored()[1], "alex b 0 0", "in one body too");
T += 1000;
await send([["b", T, 3]]);
eq(stored()[1], "alex b 1 3", "with the version that was read");

section("What is new since …");
let n0 = (await call("GET")).since;
r = await call("GET", "?since=" + n0);
eq([r.read, r.since], [{}, n0], "nothing changed: no rows");
T += 60_000;
await send([["a", T - 40_000_000, 1]], { member: "blair" });
r = await call("GET", "?since=" + n0);
eq([r.read, r.since > n0], [{ blair: { a: [T - 40_000_000, 1] } }, true], "a tick made offline eleven hours ago is new to everybody when it arrives, and only that member's rows are sent");
eq((await call("GET", "?since=" + r.since)).read, {}, "and only once");
eq(Object.keys((await call("GET", "?since=" + (T + 1e9))).read).sort(), ["alex", "blair"], "a page that knows more than the database (it was restored): everything");
n0 = r.since;
const twice = [["c", T, 1]];
r = await send(twice, { since: n0 });
eq([Object.keys(r.read), Object.keys(r.got)], [[], ["c"]], "whoever sends has only their own change back");
env.DB.zero();
const again = await send(twice, { since: r.since, place: ["c", "", T] });
eq([again.since, again.got], [r.since, r.got], "a body that arrives twice moves no number, so no other page reads for it");
eq(env.DB.written, 1, "and writes nothing the second time but the place that came with it");
await send([["d", T, 1]], { since: r.since }); // the phone
const back0 = await send([], { since: r.since, place: ["a", "Results", T + 1] });
ok(back0.read.alex && back0.read.alex.d, "a laptop that sends only its place learns what the phone did meanwhile");
r = await send([["e", T, 1]], { since: n0 });
eq(Object.keys(r.read.alex).sort(), ["a", "b", "c", "d", "e"], "and so does one that sends a tick");

/* ---------- devices ---------- */
// ticks.js and catchup-dot.js as they are, each time with a window, a document, a clock and a connection of their own
const bare = (f) => readFileSync(join(HERE, "site/js", f), "utf8").replace(/^(import .*|export \{.*)$/gm, "").replace(/^export /gm, "");
const code = `const { keyFor, ticksWait, catchupNew, catchupBusy } = (() => {\n${bare("catchup-dot.js")}\nreturn { keyFor, ticksWait, catchupNew, catchupBusy }; })();
${bare("ticks.js")}\nreturn { createTicks, ticksWait, keyFor, catchupNew, catchupBusy, EVERY };`;
const parts = ["Date", "localStorage", "document", "navigator", "addEventListener", "fetch", "setTimeout", "clearTimeout", "setInterval", "Request"];
const build = new Function(...parts, code);
const pages = [];
/** One window of a browser. disk: what the browser keeps, shared by its windows. */
function open(member, { disk = new Map(), skew = 0, view = true, old = false, delay = null } = {}) {
  const on = {}, onDoc = {}, listen = (map) => (k, f) => (map[k] = map[k] || []).push(f), fire = (map, k, e = {}) => { for (const f of map[k] || []) f(e); return turn(); };
  const p = { disk, view, net: "on", as: member, delay, log: [], said: [], news: 0, gone: false, bodies: [], files: null, asked: [] };
  const doc = { hidden: false, addEventListener: listen(onDoc) }, nav = { onLine: true, sendBeacon: (u, blob) => { p.log.push("beacon"); blob.text().then((raw) => call("POST", "", { member, raw })); return true; } };
  const keep = { getItem: (k) => disk.get(k) ?? null, setItem(k, v) { if (disk.full) throw new Error("QuotaExceededError"); disk.set(k, String(v)); for (const o of pages) if (o !== p && o.disk === disk && !o.gone) o.late.push([k, String(v)]); } };
  const later = (ms) => new Promise((f) => timers.push({ at: T + ms, n: tick++, f }));
  async function fetch(url, o = {}) {
    const method = o.method || "GET";
    if (!url.startsWith("/api/")) { p.asked.push(url); return p.files ? new Response(typeof p.files === "string" ? p.files : JSON.stringify(p.files)) : new Response("", { status: 404 }); }
    p.log.push(method + (o.keepalive ? " keepalive" : ""));
    if (p.delay) await later(p.delay()); else await turn();
    if (p.net === "off") throw new TypeError("Failed to fetch");
    if (p.net === "refuse") return new Response("{}", { status: 500 });
    const { status, h, ...j } = await call(method, url.replace("/api/catchup", ""), { member: p.as, raw: o.body });
    if (method === "POST") p.bodies.push(JSON.parse(o.body).ticks.length);
    if (p.net === "deaf") throw new TypeError("connection lost"); // it arrived, the answer did not
    if (p.delay) await later(p.delay());
    return new Response(JSON.stringify(j), { status });
  }
  const timer = (every) => (f, ms) => { const x = { at: T + ms, every: every && ms, n: tick++, f: () => { if (!p.gone) f(); } }; timers.push(x); return x; };
  const M = build(class extends RealDate { static now() { return T + skew; } }, keep, doc, nav, listen(on), fetch, timer(false), (x) => { timers = timers.filter((y) => y !== x); }, timer(true), old ? class {} : Request);
  Object.assign(p, M, { late: [], M });
  p.t = M.createTicks({ account: member, inView: () => p.view, onChange: () => { p.news++; }, onState: (v) => p.said.push(v) });
  p.has = (id, m = member) => !!(p.t.all()[m] || {})[id];
  p.done = (m = member) => Object.keys(p.t.all()[m] || {}).sort();
  p.queue = () => Object.keys(JSON.parse(disk.get(M.keyFor(member)) || '{"q":{}}').q);
  p.win = (k, e) => fire(on, k, e);
  p.hear = async () => { for (const [key, newValue] of p.late.splice(0)) await fire(on, "storage", { key, newValue }); };
  p.hide = async () => { doc.hidden = true; await fire(onDoc, "visibilitychange"); };
  p.show = async () => { doc.hidden = false; await fire(onDoc, "visibilitychange"); };
  p.close = async () => { await p.hide(); await fire(on, "pagehide"); p.gone = true; };
  p.online = async (v) => { nav.onLine = v; p.net = v ? "on" : "off"; await fire(on, v ? "online" : "offline"); };
  pages.push(p);
  return p;
}
const opened = async (...a) => { const p = open(...a); await p.t.ask(); await turn(); return p; };
const EVERY = 30_000, SOON = 2_000;

section("Tick, take back, reload");
fresh();
let a = await opened("alex");
a.t.set("a", 2);
eq([a.has("a"), a.queue(), a.t.status(), a.log], [true, ["a"], "", ["GET"]], "a tick shows at once and stands in the browser; nothing is sent yet");
await wait(1000);
a.t.set("b", 1);
await wait(SOON);
eq([stored(), a.queue(), a.log.at(-1), a.log.length], [["alex a 1 2", "alex b 1 1"], [], "POST keepalive", 2], "2 s after the last one everything goes together");
a.t.set("b", 0);
eq([a.done(), (await wait(SOON), stored()[1])], [["a"], "alex b 0 0"], "taken back");
await a.close();
a = open("alex", { disk: a.disk });
eq([a.done(), a.t.known()], [["a"], true], "after a reload it is there before the server has answered");

section("A second device, a second member");
await a.t.ask();
const phone = await opened("alex"), blair = await opened("blair");
eq([phone.has("a"), blair.has("a", "alex"), blair.has("a")], [true, true, false], "both see it; it is Alex's tick only");
phone.t.set("c", 1);
blair.t.set("a", 1);
await wait(SOON);
ok(!a.has("c") && !a.has("a", "blair"), "the laptop does not know yet");
await wait(EVERY + 5000);
ok(a.has("c") && a.has("a", "blair"), "within half a minute it does");
phone.t.set("d", 1);
await phone.hide();
let n = a.log.length;
T += 3000;
await a.win("focus"); await a.win("pageshow"); await a.show();
eq([a.has("d"), a.log.length - n], [true, 1], "coming back to the page asks at once, and once, though the browser says it three times");
a.view = blair.view = false;
n = a.log.length;
await wait(5 * EVERY);
eq(a.log.length, n, "out of view nothing is asked");
a.view = true;
await a.hide();
await wait(5 * EVERY);
eq(a.log.length, n, "nor from a page in the background");
await a.show();
await phone.close(); await blair.close();

section("Offline and back, and the server refusing");
await a.online(false);
a.t.set("e", 1);
eq([a.has("e"), a.t.status(), a.said.at(-1)], [true, "here", "here"], "without a connection ticking works, and the page can say that it is on this device only");
a.view = false; // only the repeats
await wait(SOON);
a.log.length = 0;
await wait(5000); const w1 = a.log.length;
await wait(30_000); const w2 = a.log.length;
await wait(300_000); const w3 = a.log.length;
await wait(3_600_000);
eq([w1, w2, w3, a.log.length], [1, 2, 3, 3], "again after 5 s, 30 s and 5 min, then no more by itself");
await a.online(true);
await turn();
eq([a.t.status(), a.said.at(-1), stored().includes("alex e 1 1")], ["", "", true], "the connection is back: sent at once");
a.view = true;
a.net = "off";
a.t.set("f", 1);
await wait(400_000);
a.net = "on";
await wait(300_000 + EVERY);
eq([a.t.status(), stored().includes("alex f 1 1")], ["", true], "also when the browser never said “online”: the next question that is answered sends it, five minutes later at most");
a.net = "refuse";
a.t.set("g", 1);
await wait(SOON);
eq([a.t.status(), a.has("g"), a.queue()], ["here", true, ["g"]], "the server refuses: the tick stays shown and stays in the browser");
a.log.length = 0;
await wait(10 * 60_000);
ok(a.log.filter((x) => x === "GET").length <= 5, `and it is asked less and less often (${a.log.filter((x) => x === "GET").length} questions in ten minutes, 20 while it answers)`);
a.net = "on";
n = a.log.length;
T += 3000;
await a.win("online");
eq(a.log.slice(n).includes("GET"), true, "at once when the browser says that the connection is back");
a.net = "refuse";
a.t.set("g", 0); a.t.set("g", 1);
await wait(SOON);
await a.close();
eq(a.M.ticksWait("alex"), true, "a site that loads Catch up later knows that ticks wait");
a = open("alex", { disk: a.disk });
eq([a.t.status(), (await wait(SOON), a.t.status()), stored().includes("alex g 1 1"), a.M.ticksWait("alex")], ["here", "", true, false], "the next opening sends it");
a.net = "deaf";
a.t.set("h", 1);
await wait(SOON);
n = (await call("GET", "", { member: "blair" })).since;
a.net = "on";
env.DB.zero();
await wait(5000);
eq([a.t.status(), a.queue(), env.DB.written, (await call("GET", "", { member: "blair" })).since], ["", [], 0, n], "an answer that got lost: sent again, not written again, and nobody has to read for it");
fresh(null);
a.t.set("i", 1);
await wait(SOON);
eq([a.t.status(), a.queue().includes("i")], ["here", true], "the server can't read its list of items: the tick waits");
names = NAMES;
await wait(5000);
eq([a.t.status(), stored().includes("alex i 1 1")], ["", true], "and goes with the next try");
await wait(2 * SOON);
eq([a.queue(), stored().includes("alex a 1 2")], [[], true], "this database was empty: the answer to a tick shows it, and the browser sends its others again");
fresh();
await a.t.ask();
await wait(SOON);
ok(stored().includes("alex i 1 1") && stored().includes("alex a 1 2"), "what a database that was put back has lost comes back from the browser");
names = NAMES.filter((x) => x !== "i");
await wait(6 * 60_000); // the server keeps the list for five minutes
a.t.set("i", 0);
await wait(SOON);
eq([a.t.status(), a.queue()], ["", []], "an item that has left the site does not stay in the queue for ever");
await a.close();

section("Answers in the wrong order, a database that was put back");
{
  fresh();
  const K = await opened("alex"), L = await opened("blair");
  const at = (m) => env.DB.db.prepare("SELECT at FROM progress_last WHERE member = ?").get(m)?.at || 0;
  eq((await call("GET", "", { member: "alex" })).at, {}, "an answer names everybody's own number: nobody has ticked yet");
  let first = true;
  T += EVERY;
  K.delay = () => { const ms = first ? 50 : 6000; first = false; return ms; }; // asked first, answered last
  K.t.ask();
  await wait(100); // the question is with the server, its answer on the way
  K.delay = null;
  L.t.set("b", 1);
  await wait(SOON);
  K.t.set("a", 1);
  await wait(SOON); // this answer has Blair's tick
  const since = JSON.parse(K.disk.get(K.M.keyFor("alex"))).since;
  eq([K.done("blair"), since], [["b"], at("alex")], "a tick was sent after the question and answered before it");
  await wait(6000);
  eq([K.done("blair"), JSON.parse(K.disk.get(K.M.keyFor("alex"))).since], [["b"], since], "the earlier answer that arrives later takes nothing back");
  K.t.set("c", 1); L.t.set("d", 1);
  await wait(SOON + EVERY + 5000);
  const had = K.done(), theirs = L.done();
  env.DB.db.exec("DELETE FROM progress; DELETE FROM progress_last");
  K.view = false; // Alex is away while the database fills again
  await wait(EVERY + 5000 + SOON);
  L.t.set("e", 1);
  await wait(SOON);
  ok(at("blair") > since, "an emptied database: Blair's browser has sent hers again, so the numbers have passed the one Alex's browser knows");
  K.view = true;
  await wait(2 * EVERY + 5000 + SOON);
  eq([K.done(), stored().filter((x) => x.startsWith("alex")).length], [had, had.length], "Alex's own number is lower than it was: that browser sends its ticks again too");
  eq(K.done("blair"), [...theirs, "e"], "and has everybody's");
  const M = await opened("alex");
  eq(M.done(), had, "a new device gets them");
  for (const x of [K, L, M]) await x.close();
}

section("Closed right after a tick, two changes in the wrong order");
fresh();
a = await opened("alex");
a.log.length = 0;
a.t.set("a", 1);
await a.close();
eq([stored(), a.log], [["alex a 1 1"], ["POST keepalive"]], "it is sent when the page is hidden, not 2 s later, once, and outlives the page");
a = await opened("alex", { old: true });
a.t.set("b", 1);
await a.close();
eq([a.log.at(-1), stored().includes("alex b 1 1")], ["beacon", true], "a browser without keepalive sends a beacon");
a = await opened("alex");
a.net = "off";
a.t.set("c", 1);
await a.close();
a = open("alex", { disk: a.disk });
await wait(SOON);
ok(stored().includes("alex c 1 1"), "without a connection the next opening sends it");
const b = await opened("alex");
a.net = "off";
a.t.set("d", 1);
a.t.set("e", 1); // 1. offline
await wait(20_000);
b.t.set("d", 1);
await wait(1000);
b.t.set("d", 0); // 2. later, elsewhere, and there first
await wait(SOON);
a.net = "on";
await a.win("online");
await wait(EVERY + 5000);
eq([a.done(), b.done()], [["a", "b", "c", "e"], ["a", "b", "c", "e"]], "the later change stays on both, whichever arrives first");
await b.close();

section("Another member signed in, clocks, windows, a full storage");
a.as = "blair";
a.t.set("f", 1);
await wait(SOON);
eq([a.t.status(), a.queue(), stored().some((x) => x.startsWith("blair"))], ["here", ["f"], false], "somebody else has signed in in this browser: the tick waits for its owner");
await a.close();
a = open("alex", { disk: a.disk });
await wait(SOON);
a.as = "blair";
T += 3000;
await a.win("focus");
a.t.set("g", 1);
await wait(SOON);
eq([a.t.status(), a.queue()], ["here", ["g"]], "and the page says so also when it was the question that told of it");
await a.close();
a = open("alex", { disk: a.disk });
await wait(SOON);
eq(stored().filter((x) => /[fg]/.test(x)), ["alex f 1 1", "alex g 1 1"], "both go when Alex is back");
await a.close();
const slow = await opened("alex", { skew: -3 * 3_600_000 }), right = await opened("alex"), fast = await opened("alex", { skew: 3 * 3_600_000 });
right.t.set("h", 1);
await wait(SOON);
await slow.t.ask();
slow.t.set("h", 0);
await wait(SOON);
eq(stored().find((x) => x.includes(" h ")), "alex h 0 0", "a device whose clock is three hours slow still makes the later change");
fast.net = "off";
fast.t.set("h", 1);
await wait(60_000);
right.t.set("h", 1);
await wait(SOON);
right.t.set("h", 0);
await wait(SOON);
fast.net = "on";
await fast.win("online");
await turn();
eq(stored().find((x) => x.includes(" h ")), "alex h 0 0", "and one whose clock is three hours fast does not win with an offline tick that was made before");
await slow.close(); await right.close(); await fast.close();
const one = await opened("alex"), two = await opened("alex", { disk: one.disk });
one.t.set("i", 1);
await two.hear();
eq([two.has("i"), two.t.status()], [true, ""], "another window of the same browser shows the tick at once");
two.log.length = one.log.length = 0;
await wait(SOON);
await two.hear();
eq([two.queue(), one.log.length + two.log.length], [[], 1], "and it is sent once");
await wait(10 * EVERY);
ok(one.log.length + two.log.length <= 12, `the two windows share one question every half minute (${one.log.length + two.log.length - 1} in five minutes)`);
await one.close(); await two.close();
// 1 asks, its answer is long on the way; Blair ticks again; 2 asks and hears of it, and asks once more; now the old answer arrives, then the last
const plan1 = [1, 9000], plan2 = [1, 1, 1, 15_000], disk2 = new Map();
const slow1 = await opened("alex", { disk: disk2 }), quick = await opened("alex", { disk: disk2 }), bl = await opened("blair");
await quick.hear();
for (const [p, plan] of [[slow1, plan1], [quick, plan2]]) p.delay = () => plan.shift() ?? 1;
bl.t.set("a", 1); await wait(SOON);
slow1.t.ask(); await wait(100);
bl.t.set("b", 1); await wait(SOON);
quick.t.ask(); await wait(100);
await send([["a", T, 1]], { member: "casey" });
quick.t.ask(); await wait(100);
for (let i = 0; i < 20; i++) { await wait(1000); await slow1.hear(); await quick.hear(); }
eq([slow1.done("blair"), quick.done("blair")], [["a", "b"], ["a", "b"]], "two answers that overtake each other lose nothing");
await slow1.close(); await quick.close(); await bl.close();
const full = await opened("casey", { disk: Object.assign(new Map(), { full: true }) });
full.net = "off";
full.t.set("a", 1);
await wait(SOON);
eq([full.has("a"), full.t.status()], [true, "none"], "a browser that keeps nothing: the tick lives in the page, which must stay open");
full.net = "on";
await wait(5000);
eq(full.t.status(), "", "until the server has it");
await full.close();
const many = await opened("casey");
env.DB.zero();
for (let i = 0; i < 450; i++) many.t.set("m" + i, 1);
await wait(4 * SOON);
eq([many.queue().length, many.bodies, env.DB.rows("SELECT count(*) AS n FROM progress WHERE member = 'casey'")[0].n], [0, [200, 200, 50], 451], "450 ticks go in three bodies");
ok(env.DB.queries <= 3 * 10, "each of them in at most 10 queries of the 50 that a request may make on the free plan");
await many.close();

section("Where the reader is, on another device");
fresh();
a = await opened("alex");
const other = await opened("alex"), third = await opened("blair");
a.t.move("e", "Results");
await a.hide();
await other.win("focus"); await third.win("focus"); T += 3000; await other.win("focus"); await third.win("focus");
eq([other.t.place().slice(0, 2), third.t.place("alex").slice(0, 2), third.t.place()], [["e", "Results"], ["e", "Results"], null], "item and heading go to the server when the page is left, and everybody sees where one is");
eq([other.t.elsewhere().slice(0, 2), other.t.elsewhere(), a.t.elsewhere()], [["e", "Results"], null, null], "the other device takes the place over once");
await a.show();
a.t.move("f");
a.t.set("e", 1);
await wait(SOON + EVERY + 5000);
eq(other.t.place()[0], "f", "a place goes along with the ticks");
other.t.move("g", "Method");
eq(other.t.place().slice(0, 2), ["g", "Method"], "what is later here counts here");
await a.close(); await other.close(); await third.close();

section("Whatever happens to the connection, in the end all agree");
// Four windows of two members, answers that come late, get lost or overtake each other, a server that refuses: forty made-up mornings
let same = 0;
for (let seed = 1; seed <= 40; seed++) {
  let x = seed * 7919;
  const rnd = () => (x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, pick = (l) => l[Math.floor(rnd() * l.length)], delay = () => 1 + Math.floor(rnd() * 4000);
  fresh(); timers = [];
  const d = new Map(), all = [open("alex", { disk: d, delay }), open("alex", { disk: d, delay }), open("alex", { delay, skew: -7_200_000 }), open("blair", { delay, skew: 7_200_000 })], last = {};
  all.forEach((p) => p.t.ask());
  await wait(9000);
  for (let i = 0; i < 50; i++) {
    const p = pick(all), what = rnd(), id = pick([..."abcde"]);
    for (const q of all) await q.hear();
    if (what < 0.45) { const v = pick([0, 1, 1, 2]); p.t.set(id, v); last[p.as + " " + id] = v; await wait(9000); } // two people are never quicker than an answer
    else if (what < 0.55) p.net = pick(["on", "on", "on", "off", "deaf", "refuse"]);
    else if (what < 0.7) { await p.hide(); await p.show(); await p.win("focus"); }
    else if (what < 0.85) p.t.move(id, pick(["", "Results"]));
    await wait(pick([10, 200, 1500, 2500, 7000, 40_000]));
  }
  for (const p of all) p.net = "on";
  for (let i = 0; i < 6; i++) { for (const p of all) { await p.hear(); await p.win("online"); } await wait(31_000); }
  const want = Object.entries(last).filter(([, v]) => v).map(([k, v]) => k + " " + v).sort();
  const shown = (p) => Object.entries(p.t.all()).flatMap(([m, l]) => Object.entries(l).map(([k, v]) => `${m} ${k} ${v[1]}`)).sort();
  assert.deepEqual(env.DB.rows("SELECT member, item, rev FROM progress WHERE done").map((y) => Object.values(y).join(" ")).sort(), want, `morning ${seed}: the database`);
  for (const p of all) { assert.deepEqual(shown(p), want, `morning ${seed}: a page`); assert.equal(p.t.status(), "", `morning ${seed}: something waits`); p.gone = true; }
  same++;
}
eq(same, 40, "forty times the database and all four windows end with everybody's last change, and nothing waits");

section("What it costs");
fresh();
timers = [];
const people = ["alex", "blair", "casey"], M = people.length, N = 200, day = [];
for (const m of people) await send(Array.from({ length: N }, (_, i) => ["m" + (i + 100), T - 1000, 1]), { member: m }); // everybody has read 200 items before
for (const m of people) for (let i = 0; i < 2; i++) day.push(await opened(m));
const top = (await call("GET")).since;
env.DB.zero();
r = await call("GET", "?since=" + top);
eq([env.DB.read, env.DB.written, r.read], [M, 0, {}], "the question when nothing has changed: one row for each member, nothing written");
ok(!env.DB.plans.some((p) => /progress\b(?!_)/.test(p)), "the table of ticks is not touched for it");
T += 1000;
env.DB.zero();
r = await send([["a", T, 1]], { since: top, place: ["b", "", T] });
eq(env.DB.written, 3, "a tick with the place writes 3 rows: the tick, and the member's own row twice");
ok(env.DB.read <= 2 * M + 8, `and reads ${env.DB.read}`);
env.DB.zero();
await call("GET", "?since=" + top);
eq(env.DB.read, M + N + 1, "each other page then reads the rows of that one member");
ok(!env.DB.plans.some((p) => /^SCAN progress( |$)/.test(p)), "never the whole table");
// a busy day: everybody on two devices for four hours, 40 ticks and 120 new headings each
env.DB.zero();
day.forEach((p) => { p.log.length = 0; });
for (let q = 0; q < 480; q++) {
  day.forEach((p, i) => { if (i % 2) return; if (q % 12 === 0) p.t.set("m" + q / 12, 1); if (q % 4 === 0) p.t.move("m" + Math.floor(q / 12), "Heading " + q); });
  await wait(EVERY);
}
const asked = day.reduce((s, p) => s + p.log.length, 0), share = (v, of) => Math.round((v / of) * 1000) / 10;
console.log(`    a day of ${M} members with ${N} read items each: ${asked} requests (${share(asked, 1e5)} %), ${env.DB.read} rows read (${share(env.DB.read, 5e6)} %), ${env.DB.written} rows written (${share(env.DB.written, 1e5)} %) of the free limits`);
ok(env.DB.read < 250_000 && env.DB.written < 5_000 && asked < 5_000, "a busy day stays under 5 % of the free daily rows, and of the requests");
for (const p of day) await p.close();

/* ---------- the list ---------- */
section("What comes next");
const it = (id, minutes = 2, more = {}) => ({ id, to: `research/${id}.md`, minutes, rev: 1, ...more }), paper = (id, year, more = {}) => ({ id, to: `references/notes/${id}.md`, title: "On " + id, by: "Quill et al.", venue: "Annals", year, minutes: 1, rev: 1, ...more });
const word = { en: { title: "Topic" }, ko: { title: "주제" } };
const all1 = flat({ path: [{ id: "s1", items: [it("a"), it("b")] }, { id: "s2", items: [it("c", 5)] }],
  topics: [{ id: "old", rest: true, items: [it("o")] }, { id: "t", ...word, items: [it("k"), it("l", 7)], papers: [paper("p1", 2009), { as: "k", title: "On k", by: "Oster", venue: "", year: 2011 }, paper("p2", 2014)] }] });
const { groups, items } = all1, read = (...x) => (id) => x.includes(id), id = (x) => x && x.id, unit = (all, u) => all.units.find((x) => x.id === u);
const nextOf = (u, r, row = "", all = all1) => id(nextOpen(all, r, unit(all, u), row)), prevOf = (u, row = "", all = all1) => id(before(all, unit(all, u), row)), goOn = (r, at, more, all = all1) => id(resume(all, r, { at, ...more }));
eq(groups.map((g) => [g.id, g.items.length]), [["s1", 2], ["s2", 1], ["t", 2], ["old", 1], ["t:papers", 2]], "stages, topics, what rests last, and behind them the papers of a topic");
eq([nextOf("a", read()), nextOf("a", read("b")), nextOf("c", read("b", "c"))], ["b", "c", "a"], "along the path; what was skipped comes at the end");
eq([nextOf("c", read("a", "b")), nextOf("k", read("k"), "t"), nextOf("l", read("k", "l"), "t"), nextOf("p1", read("p1"), "t:papers")], [null, "l", null, "k"], "skipping the last one does not lead back to it; a topic goes on within itself, and so do its papers");
eq([prevOf("c"), prevOf("a"), prevOf("k", "t"), prevOf("p1", "t:papers")], ["b", null, null, null], "one back, never out of the path, the topic or its papers");
eq(count(all1.orders[""], read("a", "p1")), { n: 1, of: 3, left: 7 }, "how many, and the minutes that are left");
eq([goOn(read()), goOn(read(), "k"), goOn(read("k"), "k"), goOn(read("a"), "p1"), goOn(read("a", "b", "c"), "c"), goOn(read("a"), "gone")], ["a", "k", "a", "p1", null, "b"], "Continue: the item one was at while it is not read, else the first open one of the path, or nothing");
const p1 = items.find((x) => x.id === "p1"), listed = groups[2].papers;
eq([p1.en.title, p1.ko.text, listed.map(paperId), whoOf(listed[1])], ["On p1", "Quill et al., Annals, 2009", ["p1", "k", "p2"], "Oster"], "a paper has its own title in both languages, and who, where and when; one that is an item already shares that item's tick");
eq([rowOf(all1, unit(all1, "k"), "t:papers"), rowOf(all1, unit(all1, "k"), "gone"), rowOf(all1, unit(all1, "a"), "t")], ["t:papers", "t", ""], "one goes on in the row it was opened in; a row that is gone, or does not hold it: the group where it stands");

section("Two orders over the same ticks: Essentials and Everything");
{
  const sec = (id, minutes, more = {}) => ({ id, to: "research/r.md", minutes, en: id, ko: id, ...more });
  const list = (more = {}) => flat({ path: [{ id: "ask", items: [it("a")] }, { id: "read", items: [{ as: "x" }] },
      { id: "work", items: [it("b", 10, { detail: [sec("one", 5), sec("o", 9, { optional: true }), sec("two", 4)] }), { as: "y" }, it("c", 8, more)] }],
    topics: [{ id: "t", ...word, items: [it("x", 20), it("y", 6, { detail: [sec("in", 3)] })] }] });
  const two = list(), ids = (l) => l.map(id), E = { order: ALL, row: ALL };
  eq([ids(two.orders[""]), ids(two.orders[ALL])], [["a", "b", "c"], ["a", "x", "b", "b--one", "b--two", "y", "y--in", "c"]], "the path, and everything: the texts off the path in their stage, after each text its sections; an optional one is in neither");
  eq([two.groups.filter((g) => g.path).map((g) => [g.no, inStage(g, "").length, inStage(g, ALL).length]), two.items.length, two.units.length], [[[1, 1, 1], [0, 0, 1], [2, 2, 6]], 5, 9], "a stage with nothing on the path has no number there; every text is an item once, every section a unit");
  eq([count(two.orders[""], read("a", "x", "b--one")), count(two.orders[ALL], read("a", "x", "b--one"))], [{ n: 1, of: 3, left: 18 }, { n: 3, of: 8, left: 31 }], "what is left, in items and minutes, is counted in the order chosen, from the same ticks");
  // the walk with “Read, next” through each order
  const walk = (all, row, from, done = []) => { const way = [from]; for (let u = unit(all, from); (done.push(u.id), u = nextOpen(all, read(...done), u, row));) way.push(u.id); return way; };
  eq([walk(two, "", "a"), walk(two, ALL, "a")], [ids(two.orders[""]), ids(two.orders[ALL])], "“Read, next” from the first to the last, in both");
  eq([nextOf("b", read("a", "x"), ALL, two), prevOf("y", ALL, two), nextOf("c", read("a", "b", "c"), ALL, two)], ["b--one", "b--two", "x"], "Skip leads to the first section, Previous to the last one of the text before; what was left out comes at the end");
  // a section opened by hand, from the path
  eq([nextOf("b--one", read("b--one"), "", two), prevOf("b--two", "", two)], ["b", "b"], "a section opened in the middle of its text: back to the text");
  eq([nextOf("b--one", read("b", "b--one"), "", two), nextOf("b--two", read("a", "b", "b--one", "b--two"), "", two)], ["b--two", "c"], "with the text read: the next section, then on along the path");
  eq([nextOf("b--o", read("a", "x", "b", "b--one", "b--o"), ALL, two), nextOf("b--o", read("b--o"), ALL, two)], ["b--two", "b"], "an optional one is opened by hand in Everything, too, and leads back the same way");
  // the place, with the order it was opened in and the order chosen since
  const at = (r, at, more) => goOn(r, at, more, two);
  eq([at(read("a"), "x", E), at(read("a", "b"), "b--two", E), at(read("a", "b"), "b--o", E)], ["x", "b--two", "b--o"], "Continue in Everything: a text off the path, a section, also an optional one");
  eq([at(read("a"), "b--two", { row: ALL }), at(read("a", "b"), "b--two", { row: ALL }), at(read("a"), "x", { row: ALL })], ["b", "c", "b"], "Essentials chosen since: the section's text, or what is open first; a text off the path is not in it");
  eq([at(read(), "x", { row: "t" }), at(read("a"), "b--one", {})], ["x", "b--one"], "opened by hand from its topic or its text it stays, whatever the order");
  eq([rowOf(two, unit(two, "b"), "", ALL), rowOf(two, unit(two, "b--one"), ALL, ""), rowOf(two, unit(two, "x"), ALL, ""), rowOf(two, unit(two, "x"), "t", ALL)], [ALL, "", "t", "t"], "the row follows the order chosen, a text off the path goes on in its topic, and one opened there stays there");
  // what came while the reader was away
  const born = "2027-01-21", then = Date.parse("2027-01-20T12:00:00Z"), later = flat({ path: [{ id: "ask", items: [it("a")] }, { id: "new", items: [it("n", 2, { added: born }), { as: "m" }] }, { id: "work", items: [it("b"), it("c")] }],
    topics: [{ id: "t", ...word, items: [it("m", 2, { added: born })] }] });
  const back = (since, more = {}) => goOn(read("a"), "c", { since, ...more }, later);
  eq([back(then), back(Date.parse("2027-01-22T11:00:00Z")), back(Date.parse("2027-01-22T13:00:00Z"))], ["n", "n", "c"], "a stage that came before the place goes first for who was here before it, until its day is over everywhere");
  eq([goOn(read("a", "n"), "c", { since: then }, later), goOn(read("a", "n"), "c", { since: then, ...E }, later), goOn(read("n"), "c", { since: then }, later)], ["c", "m", "c"], "read, it is done with; its texts off the path count in Everything; what was skipped long ago does not call");
  eq(goOn(read("a", "b"), "n", { since: 0 }, later), "n", "nothing behind the place goes before it");
  // the word that goes to the server, and what an unknown one means
  eq([packPlace(ALL, "What a run is"), unpackPlace(two, "*|What a run is"), unpackPlace(two, "t|"), unpackPlace(two, "|a | b")], ["*|What a run is", { row: ALL, head: "What a run is" }, { row: "t", head: "" }, { row: "", head: "a | b" }], "the place goes to the other devices with its row and its heading");
  eq([unpackPlace(two, "What a run is"), unpackPlace(two, "gone|Results"), unpackPlace(two)], [{ row: null, head: "What a run is" }, { row: null, head: "Results" }, { row: null, head: "" }], "a word from before there were two orders, and a row nobody knows: the order here stays");
  eq([unitHref(unit(two, "b--two")), unitHref(unit(two, "b")), placeHref({ to: "research/r.md", sec: { en: "how", ko: "방법" } }, "ko"), placeHref({ to: "research/r.md" }, "en"), placeHref({ to: "#calendar" }, "en")], ["#catchup/b/3", "#catchup/b", "#doc/research/r.md#" + encodeURIComponent("방법"), "#doc/research/r.md", "#calendar"], "a section has an address under its text; a source is opened at its heading, in the reader's language");
  const plain = flat({ path: [{ id: "s", items: [it("a"), it("b")] }], topics: [] });
  eq(ids(plain.orders[ALL]), ids(plain.orders[""]), "a list without sections and without texts off the path: one order, and the page offers no choice");
}

section("“How to read” is counted apart");
{
  const w = flat({ path: [{ id: "s1", items: [it("a")] }], topics: [{ id: "t", ...word, items: [it("k")] }],
    ways: [{ id: "way-refs", ...word, items: [it("way-refs-list", 2, { to: "#refs/papers", do: "open", added: "2027-01-20" }), it("way-refs-note")] }] });
  eq([w.groups.map((g) => [g.id, !!g.way]), w.items.filter((x) => x.way).map(id)], [[["s1", false], ["t", false], ["way-refs", true]], ["way-refs-list", "way-refs-note"]], "a part for a tab stands behind the topics, its places marked");
  eq([nextOf("way-refs-list", read("way-refs-list"), "way-refs", w), nextOf("way-refs-note", read("way-refs-list", "way-refs-note"), "way-refs", w)], ["way-refs-note", null], "it goes on within itself");
  eq([count(w.orders[""], read("way-refs-list")), count(w.orders[ALL], read("way-refs-list")), goOn(read("way-refs-list"), "way-refs-list", {}, w)], [{ n: 0, of: 1, left: 2 }, { n: 0, of: 1, left: 2 }, "a"], "nothing of it is in what is left, in neither order");
  eq([mark(w.items[2], undefined, null, T), mark(w.items[2], [T, 0], null, T), news(w.items, () => undefined, null, T)], ["", "", false], "and it is never New");
  eq(flat({ path: [], topics: [] }).groups, [], "a list without it is as before");
}

section("New and Updated");
const DAY = 86_400_000, tick1 = [T, 1], young = it("n", 1, { added: "2027-01-20" }), aged = it("m", 1, { added: "2026-11-02" });
eq([mark(young, undefined, null, T), mark(aged, undefined, null, T), mark(it("a"), undefined, null, T), mark(young, tick1, null, T), mark(it("a", 1, { rev: 2 }), tick1, null, T)], ["new", "", "", "", "upd"], "New: came later and is not read. Updated: an older version was read");
let seen = null;
const rows = () => undefined, list = [young, aged, it("a")], marks = () => mark(young, undefined, seen, T);
eq(news(list, rows, seen, T), true, "the dot");
seen = look(list, seen, T);
eq([news(list, rows, seen, T), marks(), mark(aged, undefined, seen, T)], [false, "new", ""], "seen once: no dot, still New");
T += 60_000; seen = look(list, seen, T);
eq(marks(), "new", "a minute later it is the same look");
T += DAY; seen = look(list, seen, T);
eq(marks(), "", "seen twice: no longer");
eq([news([...list, it("p", 1, { added: "2027-01-22" })], rows, seen, T), news([it("a", 1, { rev: 2 })], () => tick1, seen, T)], [true, true], "the next new one, or a new version of what was read, brings the dot back");

section("The dot on the icon, without the rest of Catch up");
{
  const list1 = [{ id: "n", rev: 1, added: "2027-01-20" }, { id: "a", rev: 2 }], disk = new Map(), p = open("alex", { disk }), real = T;
  T = Date.parse("2027-01-22T10:00:00Z");
  const site = (d) => { p.files = d; }, dot = () => p.M.catchupNew("alex", "/data/catchup-new.json");
  site(null); eq(await dot(), false, "the small file did not come: no dot");
  site("<html>"); eq(await dot(), false, "nor with a sign-in page in its place");
  site(list1); eq([await dot(), p.asked], [true, ["/data/catchup-new.json", "/data/catchup-new.json", "/data/catchup-new.json"]], "something came within two weeks: the dot, from the small file alone");
  disk.set("catchup_seen:alex", JSON.stringify(look(list1, null, T)));
  eq([await dot(), await p.M.catchupNew("blair", "/data/catchup-new.json")], [false, true], "seen in the list: no dot, for this member");
  disk.set("site_ticks_alex", JSON.stringify({ read: { alex: { a: [T, 1] } }, q: {} })); disk.delete("catchup_seen:alex");
  site([{ id: "a", rev: 2 }]); eq(await dot(), true, "a new version of what was read");
  disk.set("site_ticks_alex", JSON.stringify({ read: { alex: { a: [T, 1] } }, q: { a: [T, 2] } }));
  eq([await dot(), p.M.ticksWait("alex"), p.M.catchupBusy("alex"), p.M.catchupBusy("blair")], [false, true, true, false], "a tick that has not been sent yet counts, and says that Catch up is needed now");
  disk.set("catchup_place:blair", JSON.stringify({ item: "a", open: true }));
  eq([p.M.catchupBusy("blair"), p.M.catchupBusy("casey")], [true, false], "so does a guide that stands beside a text");
  p.gone = true; T = real;
}

section("Addresses and headings");
eq([parse("#catchup"), parse("#catchup/a-b"), parse("#catchup/a/2"), parse("#calendar"), parse("#catchup/A b")], [{ list: true }, { id: "a-b", k: 0 }, { id: "a", k: 2 }, null, null], "the list, an item, its second section");
eq(parse(docHref("research/노트/x y.md", "#나온-결과")), { doc: "research/노트/x y.md", sec: "나온-결과" }, "any other text, with a heading");
ok(isAt("#theory/heat", "#theory/heat/2") && !isAt("#theory/heat", "#theory/heater"), "a page of the site as the place of an item");
eq(headNames("# T\n\n## What *came* out\n```\n## no heading\n```\n### See [the note](x.md) ##\n> ## quoted\n##### small"), ["What came out", "See the note"], "the headings of a text by their English words: level 2 to 4, not in code");

section("Return from a long report, to the same line");
const blocks = (heights, heads) => { let y = 100; const l = heights.map((h, i) => { const x = { y, head: heads.includes(i) }; y += h; return x; }); return [l, y]; };
const [en, enEnd] = blocks([40, 120, 60, 30, 300, 90, 30, 200], [0, 3, 6]);
let exact = true;
for (let y = 100; y < enEnd; y += 7) exact = exact && Math.abs(heightOf(en, enEnd, placeOf(en, enEnd, y)) - y) < 1e-6;
ok(exact, "every line is found again to the pixel");
eq(placeOf(en, enEnd, 50), null, "above the text is its beginning");
const l1 = placeOf(en, enEnd, 500), [wide, wideEnd] = blocks([30, 80, 40, 20, 150, 60, 20, 100], [0, 3, 6]), [ko, koEnd] = blocks([50, 100, 90, 35, 200, 80, 110, 35, 240], [0, 3, 7]);
eq(l1, { h: 2, b: 1, n: 3, f: (500 - 350) / 300 }, "kept as heading, block and how far into it");
eq(heightOf(wide, wideEnd, l1), wide[4].y + 0.5 * 150, "another window: the same words");
ok(heightOf(ko, koEnd, l1) > ko[3].y && heightOf(ko, koEnd, l1) < ko[7].y, "the other language, with one paragraph more: the same section");
ok(heightOf(en, enEnd, { h: 9, b: 4, n: 5, f: 0.5 }) <= enEnd, "a text that has become shorter");

const shelf = { m: new Map(), getItem(k) { return this.m.get(k) ?? null; }, setItem(k, v) { this.m.set(k, v); } }, I = "#catchup/run", D = "#catchup/run/1", R = "#doc/research/reports/r.md", L = "#doc/references/notes/x.md";
let trail = createTrail({ member: "alex", storage: shelf });
trail.go("run"); trail.route(I, "run");
eq([trail.open, trail.away, trail.line], [true, false, null], "an item from its beginning");
trail.at(l1, "Method");
trail.route(D, "run--one");
eq([trail.away, trail.item, trail.line, trail.left("run")], [false, "run--one", null, l1], "a section in detail: the guide goes with the reader, and the line of the item is kept");
trail.go("run", trail.left("run")); trail.route(I, "run");
eq([trail.item, trail.line], ["run", l1], "“Read, back”: the item, at that line");
trail.at(l1, "Method");
trail.route(R);
eq([trail.away, trail.item, trail.line], [true, "run", null], "a longer text behind a link: the guide stays with its item");
const l2 = { h: 4, b: 0, n: 2, f: 0.25 };
trail.at(l2);
trail.route(L);
trail.at({ h: 1, b: 0, n: 1, f: 0 });
eq([trail.away, trail.item], [true, "run"], "a link inside the report leads on; the guide does not move");
trail = createTrail({ member: "alex", storage: shelf });
trail.route(L);
eq([trail.open, trail.item, trail.away, trail.line], [true, "run", true, { h: 1, b: 0, n: 1, f: 0 }], "a reload in the middle of it: everything is where it was");
trail.route(R);
eq(trail.line, l2, "the browser's own Back: the report at its line");
trail.forget(R);
eq(trail.line, null, "a link to it pressed again: from its beginning");
trail.go("run", trail.place); trail.route(I, "run");
eq([trail.away, trail.line, trail.head], [false, l1, "Method"], "Back to Catch up: the item, at the line that was left");
trail.close();
trail.route("#catchup/other", "other");
trail.at(l2);
eq([trail.item, trail.open, trail.place], ["run", false, l1], "closed, it keeps the place, whatever else is read");
trail.go("run");
eq([trail.open, trail.place], [true, l1], "and Continue brings it back there");
trail.route("#catchup/other", "other");
eq([trail.item, trail.line, trail.head], ["other", null, ""], "an item's own address moves an open guide");
trail.take("run", "Results");
eq([trail.item, trail.place, trail.open], ["run", { head: "Results" }, true], "another device has read on: that item, at the heading that was left there");
trail.order = ALL; trail.go("run", null, ALL);
eq((({ row, order }) => [row, order])(createTrail({ member: "alex", storage: shelf })), [ALL, ALL], "the order chosen and the row of the place are kept in the browser");
trail.take("other", "Results", "t"); trail.order = "backwards";
eq([trail.row, trail.order], ["t", ""], "a place from another device brings its row; an order that nobody knows is the path");
shelf.setItem("catchup_place:alex", JSON.stringify({ item: "run", open: true, order: "odd" }));
eq((({ item, order, row }) => [item, order, row])(createTrail({ member: "alex", storage: shelf })), ["run", "", ""], "also one that was kept, by whatever version");
eq(createTrail({ member: "blair", storage: shelf }).item, "", "another member in the same browser has a place of their own");

console.log(`\n✓ all ${pass} Catch up tests passed`);
