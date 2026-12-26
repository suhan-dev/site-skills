// Tests of the choices that follow a member to every device: the server (lib/prefs.js, functions/api/prefs.js) on SQLite in memory,
// and the page (site/js/prefs.js) with a made-up browser whose network goes straight to that server.
//   node tools/test-prefs.mjs        (Node 22.13 or later: node:sqlite)
// store.js and api.js are taken from lib/ beside prefs.js, as in a site; in the library they come from the skill cloudflare-free-plan.
import { DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = resolve(dirname(fileURLToPath(import.meta.url)), ".."), PLAN = join(HERE, "../../cloudflare-free-plan/assets"), ORIGIN = "https://example-lab.pages.dev";
/** The text of a file as a module, its imports led to the modules given, else to the files beside it. */
function module(file, links = {}, roots = [HERE, PLAN]) {
  const at = roots.map((d) => join(d, file)).find(existsSync);
  if (!at) { console.error(`${file} is missing: copy it from the skill cloudflare-free-plan (assets/${file}).`); process.exit(1); }
  let s = readFileSync(at, "utf8").replaceAll("{{SITE_ORIGIN}}", ORIGIN);
  for (const [name, url] of Object.entries(links)) s = s.replaceAll(`"${name}"`, `"${url}"`);
  s = s.replace(/(from\s+)"(\.\.?\/[^"]+)"/g, (_, from, name) => `${from}"${pathToFileURL(resolve(dirname(at), name)).href}"`);
  return "data:text/javascript;base64," + Buffer.from(`${s}\n//# sourceURL=${file}`).toString("base64");
}

let done = 0, failed = 0;
const ok = (v, words) => { if (v) done++; else failed++; console.log(`  ${v ? "✓" : "✗"} ${words}`); }, section = (s) => console.log(`\n${s}`);

/* ---------- D1 on SQLite ---------- */
class Stmt {
  constructor(d, sql, args = []) { Object.assign(this, { d, sql, args }); }
  bind(...a) { return new Stmt(this.d, this.sql, a); }
  now() {
    const st = this.d.db.prepare(this.sql), select = /^\s*select/i.test(this.sql);
    const results = select ? st.all(...this.args).map((r) => ({ ...r })) : [], changes = select ? 0 : Number(st.run(...this.args).changes);
    this.d.written += changes;
    return { results, meta: { changes } };
  }
  async all() { return this.now(); }
  async first() { return this.now().results[0] || null; }
  async run() { return this.now(); }
}
class D1 {
  constructor() { this.db = new DatabaseSync(":memory:"); this.written = 0; }
  prepare(sql) { return new Stmt(this, sql); }
  async batch(list) { this.db.exec("BEGIN"); try { const out = list.map((s) => s.now()); this.db.exec("COMMIT"); return out; } catch (e) { this.db.exec("ROLLBACK"); throw e; } }
  rows(sql) { return this.db.prepare(sql).all().map((r) => ({ ...r })); }
}

const lib = module("lib/prefs.js", { "./store.js": module("lib/store.js") });
const api = await import(module("functions/api/prefs.js", { "../../lib/api.js": module("lib/api.js"), "../../lib/prefs.js": lib }));
const env = { DB: new D1() };
let online = true;
async function call(method, { member = "alex", body } = {}) {
  const res = await api.onRequest({ request: new Request(ORIGIN + "/api/prefs", { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) }), env, data: member ? { user: { member } } : {} });
  return { status: res.status, ...(await res.json()) };
}

section("The server");
for (const m of ["GET", "POST"]) { const x = await call(m, { member: "", body: m === "POST" ? { prefs: { map: { by: "year" } } } : undefined }); ok(x.status === 401, `${m} without a signed-in member: 401`); }
let x = await call("GET");
ok(x.status === 200 && x.me === "alex" && JSON.stringify(x.prefs) === "{}", "a member who chose nothing gets nothing: the page keeps its defaults");
x = await call("POST", { body: { prefs: { map: { by: "year", lay: "radial" } } } });
ok(x.status === 200 && x.kept.map.by === "year" && x.kept.map.lay === "radial", "a choice is kept");
ok((await call("GET")).prefs.map.by === "year" && JSON.stringify((await call("GET", { member: "blair" })).prefs) === "{}", "it comes back for this member, and for nobody else");
x = await call("POST", { body: { prefs: { map: { by: "colour of the sky", lay: "radial" } } } });
ok(x.status === 200 && x.kept.map.by === "topic", "a value the page does not know becomes the first one, not a stored mistake");
x = await call("POST", { body: { prefs: { theme: "dark", whatever: 1 } } });
ok(x.status === 400 && x.error === "prefs", "nothing that is a choice: 400, and nothing written");
ok(env.DB.rows("SELECT what FROM member_prefs").every((r) => r.what === "map"), "only the choices in CHOICES are ever written");
const before = env.DB.written; await call("POST", { body: { prefs: { map: { by: "topic", lay: "radial" } } } });
ok(env.DB.written === before, "the same choice again writes no row");

section("The page");
// a browser: storage, events, a clock that is run by hand, and fetch led to the server above
const store = new Map(), events = new EventTarget(), later = [];
let clock = 0;
globalThis.addEventListener = events.addEventListener.bind(events); globalThis.dispatchEvent = events.dispatchEvent.bind(events);
globalThis.setTimeout = (f, ms = 0) => { const t = { f, at: clock + ms }; later.push(t); return t; };
globalThis.clearTimeout = (t) => { const i = later.indexOf(t); if (i >= 0) later.splice(i, 1); };
const run = async (ms) => { clock += ms; for (const t of later.filter((t) => t.at <= clock)) { later.splice(later.indexOf(t), 1); t.f(); } for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };
let sent = 0;
globalThis.fetch = async (url, opt = {}) => {
  if (!online) throw new TypeError("Failed to fetch");
  sent++;
  const res = await api.onRequest({ request: new Request(ORIGIN + url, opt), env, data: { user: { member: "casey" } } });
  return res;
};
const theme = "data:text/javascript;base64," + Buffer.from(`const s = globalThis.__store; export const getPref = (k) => s.get(k) ?? null; export const setPref = (k, v) => { if (v === "" || v == null) s.delete(k); else s.set(k, v); };`).toString("base64");
globalThis.__store = store;
const page = await import(module("site/js/prefs.js", { "./theme.js": theme }));
let told = 0; addEventListener("site:prefs", () => { told++; });

page.keep("map", { by: "links", lay: "flat" }); await run(1000);
ok(page.mine("map").by === "links" && JSON.parse(store.get("site_prefs")).map.by === "links" && sent === 0, "before the server has answered, a choice stays in this browser and nothing is sent");
await call("POST", { member: "casey", body: { prefs: { map: { by: "year", lay: "radial" } } } }); // chosen on another device before
page.fromServer((await call("GET", { member: "casey" })).prefs); await run(1000);
ok(page.mine("map").by === "links" && (await call("GET", { member: "casey" })).prefs.map.by === "links", "a choice made here meanwhile wins over the one from the server, and is sent");
page.keep("map", { by: "ours", lay: "flat" }); page.keep("map", { by: "year", lay: "flat" }); const was = sent; await run(300);
ok(sent === was, "a moment after a choice nothing is sent yet"); await run(400);
ok(sent === was + 1 && (await call("GET", { member: "casey" })).prefs.map.by === "year", "600 ms later the last one goes, once");
online = false; page.keep("map", { by: "topic", lay: "radial" }); await run(1000);
ok(page.mine("map").by === "topic" && (await call("GET", { member: "casey" })).prefs.map.by === "year", "without a connection it stays here");
online = true; page.keep("map", { by: "topic", lay: "flat" }); await run(1000);
ok((await call("GET", { member: "casey" })).prefs.map.lay === "flat", "and goes with the next one");
told = 0; page.fromServer({ map: { by: "links", lay: "flat" } }); await run(10);
ok(told === 1 && page.mine("map").by === "links", "a change from the server tells the page (site:prefs), so the graph is drawn again");
told = 0; page.fromServer({ map: { by: "links", lay: "flat" } }); await run(10);
ok(told === 0, "the same answer again tells nothing");

console.log(`\n${done} checks passed${failed ? `, ${failed} failed` : ""}.`);
process.exit(failed ? 1 : 0);
