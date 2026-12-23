// Tests for the shared parts of a site's own APIs: lib/store.js (tables), lib/api.js (the frame), lib/site.js (the deployed files),
// lib/meter.js (what a request costs) and tools/cost.mjs (what a day costs).
//   node tools/test-free-plan.mjs        (Node 22.13 or later: node:sqlite)
// Runs offline: D1 is SQLite in memory, and writes nothing.
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { store } from "../lib/store.js";
import { memberApi, refuse } from "../lib/api.js";
import { meter } from "../lib/meter.js";
import { day, share, FREE } from "./cost.mjs";

let pass = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log("  ✓ " + msg); };
const section = (s) => console.log("\n" + s);

class Stmt {
  constructor(d, sql, args = []) { Object.assign(this, { d, sql, args }); }
  bind(...a) { return new Stmt(this.d, this.sql, a); }
  now() {
    this.d.asked.push(this.sql);
    if (this.d.down) throw new Error("D1_ERROR: made up");
    const st = this.d.db.prepare(this.sql), read = /^\s*select|returning/i.test(this.sql), rows = read ? st.all(...this.args).map((r) => ({ ...r })) : [];
    const changes = read ? 0 : Number(st.run(...this.args).changes);
    return { results: rows, meta: { changes, rows_read: rows.length, rows_written: changes } };
  }
  async all() { return this.now(); }
  async first() { return this.now().results[0] || null; }
  async run() { return this.now(); }
}
class D1 {
  constructor() { this.db = new DatabaseSync(":memory:"); this.asked = []; this.trips = 0; }
  prepare(sql) { return new Stmt(this, sql); }
  async batch(list) { this.trips++; return list.map((s) => s.now()); }
}
const NOTES = ["CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY, member TEXT NOT NULL, text TEXT NOT NULL)", "CREATE INDEX IF NOT EXISTS notes_member ON notes (member)"];

section("Tables that make themselves (lib/store.js)");
{
  const db = store(NOTES), env = { DB: new D1() };
  await Promise.all([db(env), db(env), db(env)]);
  await db(env);
  eq([env.DB.trips, env.DB.asked.length], [1, 2], "once per isolate, in one round trip, however many requests ask at once");
  const other = { DB: new D1() };
  await db(other);
  eq(other.DB.trips, 1, "and again for another database");
  const broken = { DB: new D1() };
  broken.DB.down = true;
  await assert.rejects(db(broken));
  broken.DB.down = false;
  await db(broken);
  eq(broken.DB.trips, 2, "a failure is not remembered: the next request makes them");
  const old = { DB: new D1() };
  old.DB.db.exec(NOTES[0]);
  old.DB.db.exec("INSERT INTO notes VALUES (1, 'alex', 'kept')");
  const added = [["notes", "color", "TEXT NOT NULL DEFAULT 'blue'"]];
  await store(NOTES, added)(old);
  await store(NOTES, added)(old);
  eq(old.DB.db.prepare("SELECT * FROM notes").all().map((r) => ({ ...r })), [{ id: 1, member: "alex", text: "kept", color: "blue" }], "a new column comes to a table with rows, once, and the rows stay");
}

section("The frame of an API (lib/api.js)");
{
  const db = store(NOTES), env = { DB: new D1() }, done = [];
  const api = memberApi({
    GET: async ({ env, me, id, one }) => { const d = await db(env); return one ? { id, note: await d.prepare("SELECT * FROM notes WHERE id = ?").bind(id).first() } : { me, notes: (await d.prepare("SELECT * FROM notes").all()).results }; },
    POST: async ({ env, me, body, later }) => {
      const b = await body(), d = await db(env);
      if (!b.text) throw refuse(400, "text", "Write something.");
      later(Promise.reject(new Error("the push failed")));
      await d.prepare("INSERT INTO notes (member, text) VALUES (?, ?)").bind(me, b.text).run();
      return [201, { stored: true }];
    },
    DELETE: async () => { throw new Error("SQLITE_ERROR: no such column: secret"); },
  });
  const call = async (method, q = "", { member = "alex", body, e = env, headers = {} } = {}) => {
    const waiting = [];
    const r = await api({ request: new Request("https://example-lab.pages.dev/api/notes" + q, { method, headers, ...(body === undefined ? {} : { body }) }), env: e, data: member ? { user: { member } } : {}, waitUntil: (p) => waiting.push(p) });
    await Promise.all(waiting);
    done.push(r);
    return { status: r.status, h: r.headers, ...(await r.json()) };
  };
  const warn = console.warn, said = [];
  console.warn = (...a) => said.push(a.join(" "));
  eq((await call("GET", "", { member: "" })).status, 401, "nobody without a signed-in member");
  eq((await call("GET", "", { e: {} })).status, 503, "no database is said so");
  const no = await call("PATCH");
  eq([no.status, no.h.get("Allow")], [405, "GET, POST, DELETE"], "another method: 405, with those that there are");
  eq((await call("toString")).status, 405, "also one that is a word of JavaScript");
  eq((await call("POST", "", { body: "[1]" })).error, "json", "a body that is no JSON object is refused");
  eq((await call("POST", "", { body: "{}" })).error, "text", "refuse() gives its code to the page");
  eq((await call("POST", "", { body: JSON.stringify({ text: "x".repeat(70_000) }) })).status, 413, "nothing bigger than 64 KB is parsed");
  eq((await call("POST", "", { body: '{"text":"hello","member":"blair"}', headers: { "Content-Type": "text/plain" } })).status, 201, "a beacon has no JSON content type and is read all the same");
  eq((await call("GET")).notes.map((n) => n.member), ["alex"], "written by the signed-in member, whatever the body says");
  eq(said.filter((x) => /the push failed/.test(x)).length, 1, "work after the answer that fails is logged, and the answer stands");
  eq([(await call("GET", "?id=1")).note.text, (await call("GET", "?id=1e3")).id], ["hello", 0], "?id= is a whole number or 0");
  const bad = await call("DELETE");
  eq([bad.status, bad.error, /secret/.test(bad.message)], [500, "server", false], "an error of the database tells the page nothing of the database");
  eq(done.every((r) => r.headers.get("Cache-Control") === "no-store" || r.status === 405), true, "no answer is cached");
  console.warn = warn;

  const metered = { ...env, METER: "1" }, trips = env.DB.trips;
  const priced = await call("GET", "", { e: metered });
  eq([priced.h.get("Server-Timing"), env.DB.trips], ['rows;desc="read 1, written 0, queries 1"', trips], "with METER set the answer carries its price, and the tables are not made again");
  eq((await call("GET")).h.get("Server-Timing"), null, "without it, not");
}

section("What a request costs (lib/meter.js)");
{
  const DB = new D1(), m = meter(DB);
  for (const s of NOTES) await m.db.prepare(s).run();
  await m.db.batch([m.db.prepare("INSERT INTO notes (member, text) VALUES (?, ?)").bind("alex", "a"), m.db.prepare("INSERT INTO notes (member, text) VALUES (?, ?)").bind("blair", "b")]);
  eq([await m.db.prepare("SELECT text FROM notes WHERE member = ?").bind("blair").first("text"), await m.db.prepare("SELECT * FROM notes WHERE id = 9").first()], ["b", null], "it stands in for the database");
  eq(m.sum(), { read: 1, written: 2, queries: 6 }, "and adds up what every answer says of its rows");
}

section("The deployed files (lib/site.js)");
{
  const src = readFileSync(new URL("../lib/site.js", import.meta.url), "utf8").replaceAll("{{SITE_ORIGIN}}", "https://example-lab.pages.dev");
  const { siteFile, team, memberIds } = await import("data:text/javascript;base64," + Buffer.from(src).toString("base64"));
  let asked = 0, files = {};
  const env = { ASSETS: { fetch: async (r) => { asked++; const f = files[new URL(r.url).pathname]; return f ? new Response(JSON.stringify(f)) : new Response("", { status: 404 }); } } };
  eq([await siteFile(env, "/data/team.json"), await memberIds(env)], [null, []], "a file that is not there is nothing, not an error");
  files = { "/data/team.json": { members: [{ id: "alex" }, { id: "blair" }, { name: "without an id" }], owners: [{ id: "team", colorId: "9" }] } };
  eq([await memberIds(env), (await team(env)).owners.length], [["alex", "blair"], 1], "and is looked for again");
  const n = asked;
  await team(env); await team(env);
  eq(asked, n, "one that was read is kept for five minutes");
  eq(await siteFile({}, "/data/other.json"), null, "without the files (a local run) there is nothing either");
}

section("What a day costs (tools/cost.mjs)");
{
  const { all, lines } = day(), live = day({ live: 1 }), six = day({ members: 6 });
  eq(Object.keys(FREE).every((k) => all[k] / FREE[k] < 0.25), true, `three members: under a quarter of every limit (${share(all.requests, FREE.requests)} requests, ${share(all.read, FREE.read)} rows read, ${share(all.written, FREE.written)} written)`);
  eq([lines.every((l) => Object.values(l).every((v) => typeof v === "string" || Number.isFinite(v))), live.lines.find((l) => l.name === "chat").requests * 4 < lines.find((l) => l.name === "chat").requests], [true, true], "the live line takes away more than three quarters of what the chat asks");
  eq(six.all.read > 4 * all.read * 0.8, true, "rows read grow with the square of the team, requests with the team");
}
console.log(`\n✓ all ${pass} free plan tests passed`);
process.exit(0);
