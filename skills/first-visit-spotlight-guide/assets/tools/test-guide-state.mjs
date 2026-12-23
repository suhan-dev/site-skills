// Tests what the site guide keeps: the server (lib/guide.js, functions/api/guide.js) and the browser (site/js/guide-state.js).
//   node tools/test-guide-state.mjs        (Node 22.13 or later: node:sqlite)
// Offline, writes nothing: D1 is SQLite in memory, the two devices and the network are made up. store.js, api.js and site.js are taken
// from lib/ beside guide.js, as in a site; in the library they come from the skill cloudflare-free-plan.
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = resolve(dirname(fileURLToPath(import.meta.url)), ".."), PLAN = join(HERE, "../../cloudflare-free-plan/assets"), ORIGIN = "https://example-lab.pages.dev";
/** The text of a file as a module, with its placeholders filled in and its imports led to the modules given. */
function module(file, links = {}, more = "") {
  const at = [HERE, PLAN].map((d) => join(d, file)).find(existsSync);
  if (!at) { console.error(`${file} is missing: copy it from the skill cloudflare-free-plan (assets/${file}).`); process.exit(1); }
  let s = readFileSync(at, "utf8").replaceAll("{{SITE_ORIGIN}}", ORIGIN);
  for (const [name, url] of Object.entries(links)) s = s.replaceAll(`"${name}"`, `"${url}"`);
  s = s.replace(/(from\s+)"(\.\.?\/[^"]+)"/g, (_, from, name) => `${from}"${pathToFileURL(resolve(dirname(at), name)).href}"`);
  return "data:text/javascript;base64," + Buffer.from(`${s}\n${more}\n//# sourceURL=${file}`).toString("base64");
}
const lib = module("lib/guide.js", { "./store.js": module("lib/store.js") });
const { joined } = await import(lib);
const { onRequest } = await import(module("functions/api/guide.js", { "../../lib/api.js": module("lib/api.js", { "./site.js": module("lib/site.js") }), "../../lib/guide.js": lib }));

let pass = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log("  ✓ " + msg); };
const section = (s) => console.log("\n" + s);

class Stmt {
  constructor(d, sql, args = []) { Object.assign(this, { d, sql, args }); }
  bind(...a) { return new Stmt(this.d, this.sql, a); }
  now() {
    const st = this.d.db.prepare(this.sql), select = /^\s*select/i.test(this.sql);
    if (select) { this.d.asked++; return { results: st.all(...this.args).map((r) => ({ ...r })), meta: {} }; }
    const n = Number(st.run(...this.args).changes);
    if (/^\s*insert/i.test(this.sql)) this.d.written += n;
    return { results: [], meta: { changes: n } };
  }
  async all() { return this.now(); }
  async first() { return this.now().results[0] || null; }
  async run() { return this.now(); }
}
const D1 = { db: new DatabaseSync(":memory:"), asked: 0, written: 0, prepare(sql) { return new Stmt(this, sql); }, async batch(list) { return list.map((s) => s.now()); } };
const call = (member, method = "GET", body = undefined) => onRequest({ env: { DB: D1 }, data: { user: { member } }, params: {}, waitUntil() {},
  request: new Request(ORIGIN + "/api/guide", { method, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body), headers: { "Content-Type": "application/json" } }) });
const json = async (p) => { const r = await p; return [r.status, await r.json()]; };
const EMPTY = { r: [], at: {}, web: null, app: null };

section("The server");
eq(await json(call("alex")), [200, { member: "alex", state: EMPTY }], "nobody has seen anything: an empty state, null for both kinds of device");
eq(await json(call("alex", "POST", { member: "alex", state: { r: ["calendar"], at: { records: 1 }, web: 3 } })), [200, { member: "alex", state: { r: ["calendar"], at: { records: 1 }, web: 3, app: null } }], "what was sent is kept");
eq((await json(call("alex", "POST", { member: "alex", state: { r: ["refs"], at: {}, web: 1, app: 2 } })))[1].state, { r: ["calendar", "refs"], at: {}, web: 3, app: 2 }, "a second device: chapters are joined, the higher number stays, the open steps are the last ones");
eq((await json(call("blair")))[1].state, EMPTY, "each member has a state of their own");
const before = D1.written;
await call("alex", "POST", { member: "alex", state: { r: ["refs"], at: {}, web: 3, app: 2 } });
eq(D1.written, before, "the same once more is not written again");
eq((await json(call("blair", "POST", { member: "alex", state: EMPTY })))[0], 409, "the state of somebody who was signed in before is refused");
eq((await json(call("blair", "POST", { member: "blair", state: "x" })))[0], 400, "what is not a state is refused");
eq((await json(call("blair", "POST", "{")))[0], 400, "so is broken JSON");
eq((await call("blair", "DELETE")).status, 405, "only GET and POST");
eq(joined({ r: ["ok", "<b>", 7, "x".repeat(40)], at: { ok: 2, "no way": 1, records: -1, refs: 0 }, web: 1.5, app: "3" }), { r: ["ok"], at: { ok: 2 }, web: null, app: null }, "only names and whole numbers get in");
eq(joined({ r: Array.from({ length: 500 }, (_, i) => "c" + i), at: {} }).r.length, 60, "and not more than 60 chapters");

section("The browser");
let online = true, who = "casey", timers = [], late = null;
const turn = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setImmediate(r)); };
const tick = async () => { const now = timers; timers = []; now.forEach((f) => f()); await turn(); };
globalThis.device = null;
/** One browser: its own storage, and guide-state.js as a fresh page would load it. */
let pages = 0;
async function open(kept, opt = {}) {
  const box = { localStorage: { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { if (opt.full) throw new Error("full"); kept[k] = v; } }, leave: [] };
  box.fetch = async (url, o = {}) => {
    if (!online) throw new TypeError("offline");
    if (late && o.method === "POST") await late;
    return call(who, o.method || "GET", o.body);
  };
  box.setTimeout = (f) => { timers.push(f); return f; };
  box.clearTimeout = (f) => { timers = timers.filter((x) => x !== f); };
  box.addEventListener = (type, f) => { if (type === "pagehide") box.leave.push(f); };
  globalThis.device = box;
  const { createGuideState } = await import(module("site/js/guide-state.js", {}, `const { localStorage, fetch, setTimeout, clearTimeout, addEventListener } = globalThis.device; // page ${++pages}`));
  const s = createGuideState({ member: "casey", ...opt });
  return { ...s, leave: () => box.leave.forEach((f) => f()) };
}
const laptop = {}, phone = {};
const kept = async () => (await json(call("casey")))[1].state;
let a = await open(laptop);
eq([await a.ready, a.get()], [true, EMPTY], "a first opening: nothing seen, and the server has said so");
a.save({ at: { records: 1 } }); a.save({ at: { records: 2 } });
eq([a.get().at, timers.length], [{ records: 2 }, 1], "kept here at once, one request for a run of steps");
await tick();
eq((await kept()).at, { records: 2 }, "and a moment later on the server");
let b = await open(phone);
await b.ready;
eq(b.get(), { r: [], at: { records: 2 }, web: null, app: null }, "a second device goes on where the first one stopped");
online = false;
b.save({ r: ["records"], at: {}, app: 3 }); await tick();
eq([b.get().app, (await kept()).app], [3, null], "without a connection it waits here");
b = await open(phone);
eq([await b.ready, b.get().r], [false, ["records"]], "also over an opening; ready says that the server has not answered, so no new feature is shown");
online = true;
b = await open(phone); await b.ready; await turn();
eq(await kept(), { r: ["records"], at: {}, web: null, app: 3 }, "and goes with the next one that has a connection");
a.save({ web: 3 }); a.leave(); await turn();
eq([(await kept()).web, timers.length], [3, 0], "a page that closes sends at once");
let go; late = new Promise((r) => { go = r; });
a.save({ r: ["records", "refs"] }); const first = tick(); a.save({ web: 4 }); go(); late = null; await first; await turn(); await tick();
eq([a.get().web, (await kept()).web, (await kept()).r], [4, 4, ["records", "refs"]], "a change during the sending is not lost");
who = "blair";
a = await open({});
eq([await a.ready, a.get()], [false, EMPTY], "somebody else is signed in: nothing of theirs is taken");
a.save({ web: 9 }); await tick();
eq((await json(call("blair")))[1].state, EMPTY, "and nothing is sent");
who = "casey";
eq((await open({}, { had: true, member: "alex" })).get(), { ...EMPTY, web: 0, app: 0 }, "had: a member who knows the guide from an older version gets only what is new");
a = await open({}, { full: true, member: "" }); a.save({ web: 1 });
eq([await a.ready, a.get().web], [false, 1], "nobody is known, or the browser keeps nothing: it stays on this page");

console.log(`\n✓ ${pass} passed`);
