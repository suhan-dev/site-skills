// Tests for the chat's live line: the Worker (live/worker.js, tools/live/worker.js in a site), the site's side of it
// (lib/chat-live.js, functions/api/chat-live.js), what the chat's API does with it, and the page's side (site/js/chat-live.js).
//   node tools/test-chat-live.mjs        (Node 22.13 or later: node:sqlite)
// Runs offline: the sockets and the Durable Object's surroundings are small stand-ins, D1 is SQLite in memory. The members are made up.
import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log("  ✓ " + msg); };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log("  ✓ " + msg); };
const section = (s) => console.log("\n" + s);
let clock = Date.parse("2027-01-05T12:00:00Z");
Date.now = () => clock;
const ORIGIN = "https://example-lab.pages.dev";

/* ---------- Cloudflare's part: a pair of sockets, hibernation, a 101 answer ---------- */
class Sock { // both ends of a socket in one: the server's calls, and what the page got
  got = []; closed = null; kept = null; tags = [];
  send(m) { if (this.closed) throw new Error("closed"); this.got.push(JSON.parse(m)); }
  close(code, why) { this.closed ||= [code, why]; }
  serializeAttachment(v) { this.kept = JSON.stringify(v); }
  deserializeAttachment() { return JSON.parse(this.kept); }
}
let last = null; // the socket opened last
globalThis.WebSocketPair = class { constructor() { this[0] = this[1] = last = new Sock(); } };
globalThis.WebSocketRequestResponsePair = class { constructor(a, b) { Object.assign(this, { a, b }); } };
const Plain = Response;
globalThis.Response = class extends Plain {
  constructor(body, init = {}) { super(body, init.status === 101 ? { ...init, status: 200 } : init); if (init.status === 101) Object.defineProperty(this, "status", { value: 101 }); }
};
const WORKER = ["./live/worker.js", "../live/worker.js"].map((f) => new URL(f, import.meta.url)).find(existsSync);
const { Live, default: outside } = await import(WORKER);
const line = await import("../lib/chat-live.js"), api = await import("../functions/api/messages.js"), open = await import("../functions/api/chat-live.js");

class Stmt {
  constructor(db, sql, args = []) { Object.assign(this, { db, sql, args }); }
  bind(...a) { return new Stmt(this.db, this.sql, a.map((v) => (v === undefined ? null : v))); }
  now() { const st = this.db.prepare(this.sql), read = /^\s*select|returning/i.test(this.sql); return read ? { results: st.all(...this.args).map((r) => ({ ...r })), meta: {} } : { results: [], meta: { changes: Number(st.run(...this.args).changes) } }; }
  async all() { return this.now(); }
  async first() { return this.now().results[0] || null; }
  async run() { return this.now(); }
}
class D1 {
  constructor() { this.db = new DatabaseSync(":memory:"); }
  prepare(sql) { return new Stmt(this.db, sql); }
  async batch(list) { return list.map((s) => s.now()); }
}
const DB = new D1();

function worker() {
  const all = [], auto = {};
  const live = new Live({
    acceptWebSocket: (ws, tags) => { ws.tags = tags; all.push(ws); },
    getWebSockets: (tag) => all.filter((w) => !w.closed && (!tag || w.tags.includes(tag))),
    setWebSocketAutoResponse: (p) => { auto[p.a] = p.b; },
  });
  const LIVE = { idFromName: (n) => n, get: () => ({ fetch: (url, init) => live.fetch(new Request(url, init)) }) };
  const page = async (member) => { await live.fetch(new Request("https://live/open", { headers: { "X-Member": member } })); return last; };
  return { live, LIVE, page, all, auto };
}
async function call(method, q = "", { member = "alex", body, env = { DB } } = {}) {
  const waiting = [];
  const res = await api.onRequest({ request: new Request(ORIGIN + "/api/messages" + q, { method, ...(body ? { body: JSON.stringify(body) } : {}) }), env, data: { user: { member } }, waitUntil: (p) => waiting.push(p) });
  await Promise.all(waiting);
  return { status: res.status, ...(await res.json()) };
}

section("Who may open the line (GET /api/chat-live)");
{
  const { LIVE, all } = worker();
  const ask = async ({ member = "alex", headers = {}, env = { LIVE } } = {}) => (await open.onRequestGet({
    request: new Request(ORIGIN + "/api/chat-live", { headers: { Origin: ORIGIN, Upgrade: "websocket", ...headers } }), env, data: member ? { user: { member } } : {} })).status;
  eq(await ask({ member: "" }), 401, "not signed in: 401");
  eq(await ask({ headers: { Origin: "https://evil.example" } }), 403, "from another site, with the member's cookie: 403");
  eq(await ask({ headers: { Origin: "" } }), 403, "without an Origin: 403");
  eq(await ask({ headers: { Upgrade: "" } }), 426, "not a WebSocket: 426");
  eq(await ask({ env: {} }), 503, "no line on this server: 503");
  eq(all.length, 0, "none of them got a socket");
  eq(await ask({ member: "blair", headers: { "X-Member": "alex" } }), 101, "signed in, from this site: 101");
  eq(all[0].tags, ["blair"], "the socket belongs to the signed-in member, whatever the page says");
  eq((await outside.fetch(new Request("https://example-lab-live.example/tell", { method: "POST" }))).status, 404, "the Worker has nothing at an address of its own");
}

section("The Worker");
{
  const { live, page, auto } = worker();
  const tell = async (b) => (await live.fetch(new Request("https://live/tell", { method: "POST", body: JSON.stringify(b) }))).json();
  eq(auto, { ping: "pong" }, "a ping is answered without waking it");
  const a = await page("alex"), b = await page("blair");
  eq(await tell({ chat: 1 }), { sent: 2 }, "every open page gets the news");
  eq([a.got, b.got], [[{ chat: 1 }], [{ chat: 1 }]], "as it is");
  live.webSocketMessage(b, '{"chat":{"messages":[{"text":"forged"}]}}');
  eq(a.got.length, 1, "what a page says never reaches another page");
  live.webSocketClose(b);
  eq(await tell({ chat: 2 }), { sent: 1 }, "a page that has gone is left out");
  clock += 3600e3 + 1;
  await tell({ chat: 3 });
  eq([a.got.length, a.closed[0]], [3, 4001], "after an hour a page gets the news and has to come in through the sign-in again");
  const many = [];
  for (let i = 0; i < 22; i++) { clock++; many.push(await page("alex")); }
  eq([many.filter((w) => w.closed).length, !!many[0].closed, !!many[1].closed, !!many[2].closed], [2, true, true, false], "a member holds 20 sockets at most; the oldest go");
}

section("The chat with the line");
{
  const { LIVE, page } = worker(), env = { DB, LIVE };
  eq((await call("GET", "", { env })).live, true, "the page is told that there is a line");
  eq("live" in (await call("GET")), false, "and nothing where there is none");
  const mine = await page("alex"), other = await page("blair");
  const r = await call("POST", "", { env, body: { text: "hello" } });
  eq([other.got[0].chat, mine.got.length], [{ messages: [r.message], rev: r.rev }, 1], "a new message is on every page's line, as the API gives it");
  const e = await call("PATCH", "?id=" + r.message.id, { env, body: { text: "hello again" } });
  eq(other.got[1].chat, { messages: [e.message], rev: e.rev }, "an edit too, with its new words");
  const once = { text: "once", cid: "c-line-once" };
  await call("POST", "", { env, body: once });
  await call("POST", "", { env, body: once });
  eq(other.got.length, 3, "a message sent twice (the same cid) is on the line once");
  const d = await call("DELETE", "?id=" + r.message.id, { env });
  eq(other.got[3].chat, { messages: [{ id: r.message.id, rev: d.rev, deleted: true }], rev: d.rev }, "a deletion goes the same way");
  await call("DELETE", "?id=" + r.message.id, { member: "blair", env });
  await call("PATCH", "?id=" + r.message.id, { member: "blair", env, body: { text: "not mine" } });
  eq(other.got.length, 4, "one that is refused says nothing");
}

section("When the Worker fails");
{
  const warn = console.warn, said = [];
  console.warn = (...a) => said.push(a.join(" "));
  const broken = (fetch) => ({ DB, LIVE: { idFromName: (n) => n, get: () => ({ fetch }) } });
  eq((await call("POST", "", { env: broken(async () => { throw new Error("over the daily limit"); }), body: { text: "one" } })).status, 201, "it throws: the message is stored all the same");
  eq((await call("POST", "", { env: broken(async () => new Response("no", { status: 500 })), body: { text: "two" } })).status, 201, "it answers 500: the same");
  const t = performance.now();
  await line.tell(broken(() => new Promise(() => {})), { messages: [], rev: 0 });
  const ms = performance.now() - t;
  ok(ms > 2400 && ms < 3500, "it never answers: 2.5 seconds, no longer");
  eq(said.length, 3, "each time one line in the log");
  await line.tell({}, { messages: [], rev: 0 });
  eq(said.length, 3, "no line at all: nothing is tried");
  console.warn = warn;
}

section("The page's side (site/js/chat-live.js)");
{
  let timers = new Map(), n = 0;
  const run = (ms) => { for (const [id, [f, at]] of [...timers]) if (at <= clock + ms) { timers.delete(id); f(); } clock += ms; };
  const real = { setTimeout, clearTimeout, setInterval, clearInterval };
  globalThis.setTimeout = (f, ms) => { timers.set(++n, [f, clock + ms]); return n; };
  globalThis.setInterval = globalThis.setTimeout;
  globalThis.clearTimeout = globalThis.clearInterval = (id) => timers.delete(id);
  const on = {}, sockets = [];
  globalThis.document = { hidden: false, addEventListener: (k, f) => { on[k] = f; } };
  globalThis.addEventListener = (k, f) => { on[k] = f; };
  globalThis.location = { origin: ORIGIN };
  globalThis.matchMedia = () => ({ matches: true }); // a phone
  globalThis.WebSocket = class { constructor(url) { this.url = url; this.readyState = 0; this.sent = []; sockets.push(this); } send(m) { this.sent.push(m); } close() { this.readyState = 3; } };
  const { createLine } = await import("../site/js/chat-live.js");
  const news = [], ups = [], L = createLine({ onChat: (d) => news.push(d), onUp: (v) => ups.push(v) });
  const up = () => { const s = sockets.at(-1); s.readyState = 1; s.onopen(); return s; };
  eq(sockets.length, 0, "it opens nothing by itself");
  L.want(true);
  let s = up();
  eq([s.url, L.up(), ups], ["wss://example-lab.pages.dev/api/chat-live", true, [true]], "wanted: the line comes up");
  s.onmessage({ data: '{"chat":{"messages":[],"rev":7}}' }); s.onmessage({ data: "pong" }); s.onmessage({ data: "not JSON" });
  eq(news, [{ messages: [], rev: 7 }], "news is handed on, everything else is not");
  run(25_000);
  eq(s.sent, ["ping"], "a ping every 25 seconds");
  run(10_000);
  eq([L.up(), ups], [false, [true, false]], "no answer to it: the line counts as dead");
  run(60_000);
  s = up();
  s.onclose({ code: 4001 });
  eq(sockets.length, 3, "closed to be opened again: it is, at once");
  s = up();
  document.hidden = true; on.visibilitychange();
  run(120_000);
  eq([L.up(), sockets.length], [false, 3], "a phone in the background lets it go and does not come back by itself");
  document.hidden = false; on.visibilitychange();
  eq(sockets.length, 4, "but on return");
  sockets.at(-1).onclose({ code: 1006 });
  run(1000);
  eq(sockets.length, 5, "a line that breaks is tried again after a second, then after longer and longer");
  Object.assign(globalThis, real);
}
console.log(`\n✓ all ${pass} live line tests passed`);
process.exit(0);
