// Tests for run records (lib/runs.js, functions/api/run.js, runs.js, the gate, js/run-rules.js) and tools/run_record.py.
//   node tools/test-runs.mjs      (Node 22.13 or later: node:sqlite; Python 3.9 or later)
// Runs offline: D1 is SQLite in memory, the site is a local server on 127.0.0.1. All numbers are made up. In a site it tests the files
// beside it; in the library, where the shared files lie in other skills, a copy put together by demo/site.mjs.
// The rules it checks are the example's in run-rules.js: when you change them, change section 2 with them.
import { DatabaseSync } from "node:sqlite";
import { execFile } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = fs.existsSync(path.join(HERE, "lib/conversations.js")) ? HERE : (await import("../demo/site.mjs")).site();
const from = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const { readRun, MAX } = await from("lib/runs.js");
const { RULES, nameOf, againstOf, ruleOf } = await from("site/js/run-rules.js");
const { makeKey, listKeys, DAY_ROWS } = await from("lib/conversations.js");
const { onRequest: gate } = await from("functions/_middleware.js");
const { onRequestPost: post } = await from("functions/api/run.js");
const { onRequest: runs } = await from("functions/api/runs.js");
const { KEY_PREFIX } = await from("site/js/ailog-parse.js");

let pass = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log("  ✓ " + msg); };
const ok = (a, msg) => eq(!!a, true, msg);
const section = (s) => console.log("\n" + s);

function d1() {
  const s = new DatabaseSync(":memory:");
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    run: async () => { const r = s.prepare(sql).run(...args); return { results: [], meta: { changes: Number(r.changes) } }; },
    all: async () => ({ results: s.prepare(sql).all(...args) }),
    first: async () => s.prepare(sql).get(...args) ?? null,
  });
  return { prepare: (sql) => stmt(sql), batch: async (l) => { const out = []; for (const x of l) out.push(await x.run()); return out; }, raw: s };
}
const env = { DB: d1(), GOOGLE_CLIENT_ID: "x", ALLOWED_EMAILS: "a@example.com" };

const run = (more = {}, cond = {}) => ({
  format: RULES.format, id: "2027-01-08_alex_toy", title: "Three points of a toy rod", task: RULES.tasks[0], status: "check",
  conditions: {
    purpose: "Method check", target: "one rod", model_on: ["conduction"], model_off: ["loss to the air"],
    parameters: [{ symbol: "alpha", meaning: "thermal diffusivity", value: 9.8e-5, unit: "m2/s", source: "assumed" }],
    operation: "none", environment: "20 C", numerics: "3 points", random: { seed: 7, generator: "NumPy PCG64", split: "one per rod" },
    run: { script: "code/x.py", command: "python3 x.py", commit: "abc1234", versions: "Python 3.13", hardware: "4 CPUs", seconds: 35 },
    repeat: "same numbers", limits: "toy rod", ...cond,
  },
  metrics: [{ name: "error_worst", case: "at the end", value: 0.2, unit: "K", limit: 0.1 }], ...more,
});
const why = (r, who = "alex") => readRun(JSON.stringify(r), who).error || "";

section("1. What the server refuses in every project");
eq(why(run()), "", "a complete record passes");
const drop = (k) => { const r = run(); delete r.conditions[k]; return r; };
eq(["purpose", "target", "model_on", "model_off", "parameters", "operation", "environment", "numerics", "random", "run", "repeat", "limits"].filter((k) => !why(drop(k)).startsWith("conditions." + k)), [], "every part of the conditions is required, and the message names it");
ok(/key belongs to alex/.test(why(run({ id: "2027-01-08_blair_x" }))), "another member's id");
ok(/^id/.test(why(run({ id: "2027-02-30_alex_x" }))) && /^id/.test(why(run({ id: "../x" }))), "an id that is no date, member and topic");
ok(/^task/.test(why(run({ task: "T99" }))) && /^status/.test(why(run({ status: "final" }))) && /^format/.test(why(run({ format: "other/1" }))), "an unknown task, status or format");
ok(/source/.test(why(run({}, { parameters: [{ symbol: "a", meaning: "b", value: 1, unit: "V" }] }))), "a parameter without its source");
ok(/twice/.test(why(run({}, { parameters: [1, 2].map((value) => ({ symbol: "a", meaning: "b", value, unit: "K", source: "assumed" })) }))), "a symbol with two values");
ok(/seed/.test(why(run({}, { random: { generator: "x", split: "y" } }))), "random numbers without a seed");
eq(why(run({}, { random: "none" })), "", "a run without random numbers says so");
ok(/commit/.test(why(run({}, { run: { ...run().conditions.run, commit: "" } }))), "a run without its commit");
const m = (x) => why(run({ metrics: [x] }));
ok(/value/.test(m({ name: "a", value: "0.1", unit: "-" })) && /value/.test(m({ name: "a", value: null, unit: "-" })), "a metric that is not a number");
ok(/twice/.test(why(run({ metrics: [1, 2].map((value) => ({ name: "a", case: "b", value, unit: "K" })) }))), "two values for the same name and case");
ok(/drive\.google\.com/.test(why(run({ files: [{ name: "a", url: "https://example.com/a", sha256: "0".repeat(64) }] }))) && /url/.test(why(run({ files: [{ name: "a", url: "javascript:alert(1)//https://github.com/", sha256: "0".repeat(64) }] }))), "a file anywhere but in the team's own places");
ok(/cells/.test(why(run({ tables: [{ title: "a", columns: ["x", "y"], rows: [[1]] }] }))), "a table row of another length");
ok(/note/.test(why(run({ note: "research/../../x.md" }))) && !why(run({ note: "research/notes/air-loss.md" })), "a note outside the folders for notes");
ok(/baseline/.test(why(run({ baseline: { a: 1 } }))) && /note/.test(why(run({ note: 5 }))), "a baseline or a note that is no text");
eq(readRun("x".repeat(MAX.chars + 1), "alex").error.slice(0, 6), "longer", "more than 200 KB");
const messy = readRun(JSON.stringify(run({ extra: 1, title: "key sk-" + "ant-api03-" + "a1".repeat(30) }, { more: 2 })), "alex").run;
ok(!("extra" in messy) && !("more" in messy.conditions) && !messy.title.includes("a1a1"), "unknown fields are dropped and keys hidden");
const big = JSON.stringify(run({ metrics: Array.from({ length: 500 }, (_, i) => ({ name: "gap", case: "point " + i, value: i / 7, unit: "K" })), tables: Array.from({ length: 5 }, (_, i) => ({ title: "t" + i, columns: ["a", "b", "c", "d"], rows: Array.from({ length: 200 }, (_, j) => [j, j / 3, "text", ""]) })) }));
const once = () => { const t0 = performance.now(); readRun(big, "alex"); return performance.now() - t0; };
const ms = Math.min(...Array.from({ length: 12 }, once)); // the best of twelve: other programs on the machine take their share
ok(ms < 10, `a big record (${Math.round(big.length / 1000)} KB) is read in ${ms.toFixed(1)} ms, less than the 10 ms of a request on the free plan`);

section("2. The project's own rules (run-rules.js)");
ok(/not the mean/.test(m({ name: "error_mean", value: 1e-3, unit: "K", limit: 0.1 })) && !m({ name: "error_mean", value: 1e-3, unit: "K" }), "a mean held against a limit that is meant for every point");
ok(/"model" or "measured"/.test(m({ name: "time_to_1K", value: 80, unit: "s" })) && /"model"/.test(m({ name: "time_to_1K", case: "modelled", value: 80, unit: "s" })) && !m({ name: "time_to_1K", case: "model, middle", value: 80, unit: "s" }), "a time that does not say where it comes from");
const versus = { reference: "explicit scheme", unknowns: 39, error: "both within 0.1 K", cores: 1 };
ok(/versus/.test(m({ name: "speedup", value: 100, unit: "-" })) && /cores/.test(m({ name: "speedup", value: 100, unit: "-", versus: { ...versus, cores: undefined } })) && /explicit scheme/.test(m({ name: "speedup", value: 100, unit: "-", versus: { ...versus, reference: "my old laptop" } })) && !m({ name: "speedup", value: 100, unit: "-", versus }), "a speedup without what it is measured against");
eq([nameOf("time_to_5K", "en"), nameOf("error_mean", "ko"), nameOf("tau", "en")], ["Time until within 5 K", "평균 오차", "tau"], "names in words, in both languages; an unknown name stays as it is");
eq(againstOf({ name: "speedup", versus }, "en"), "against the explicit scheme, 39 unknowns, both within 0.1 K, cores: 1", "what a speedup is measured against, in words");
eq(RULES.metrics.filter((r) => !r.en || !r.ko || ruleOf(r.name.replace(/<\w+>/g, "1")).rule !== r).map((r) => r.name), [], "every rule has both names and is found by its own name");
const guide = [path.join(HERE, "RUN-RECORD.md"), path.join(ROOT, "RUN-RECORD.md")].find((f) => fs.existsSync(f));
if (guide) {
  const text = fs.readFileSync(guide, "utf8"), example = JSON.parse(/```json\n([\s\S]+?)\n```/.exec(text)[1]);
  eq(why(example, example.id.split("_")[1]), "", "the example of RUN-RECORD.md is a record that passes");
  eq(RULES.metrics.map((r) => r.name).filter((n) => !text.includes("`" + n + "`")), [], "and it explains every name that has a rule");
}
const demo = path.join(HERE, "demo/records");
if (fs.existsSync(demo)) eq(fs.readdirSync(demo).map((f) => { const r = JSON.parse(fs.readFileSync(path.join(demo, f), "utf8")); return why(r, r.id.split("_")[1]) || (f === r.id + ".json" ? "" : f); }).filter(Boolean), [], "the demo's records pass");

section("3. Sending");
const key = await makeKey(env, "alex", "Mac", ["sim"]), other = await makeKey(env, "alex", "Mac 2", ["ailog"]);
eq((await listKeys(env, "alex")).map((k) => k.scope), ["sim", "ailog"], "a key for runs and one for conversations");
// with `data` the call is a signed-in one; without, it goes through the gate as a script's would
const call = async (handler, url, init = {}, data) => {
  const ctx = { request: new Request("https://site.example" + url, init), env, data };
  if (!data) ctx.next = () => handler(ctx);
  const r = await (data ? handler : gate)(ctx);
  return { status: r.status, body: JSON.parse(await r.text()) };
};
const send = (r, k, q = "") => call(post, "/api/run" + q, { method: "POST", headers: k ? { Authorization: "Bearer " + k } : {}, body: JSON.stringify(r) });
eq([(await send(run())).status, (await send(run(), other)).status, (await send(run(), KEY_PREFIX + "a".repeat(40))).status], [401, 401, 401], "no key, a key for conversations only, and a wrong key are refused");
eq((await call(post, "/api/run", { headers: { Authorization: "Bearer " + key } })).status, 401, "a key opens nothing but POST");
eq((await send(run(), key, "?check=1")).body, { ok: true }, "a check stores nothing …");
const me = { user: { member: "alex" } }, mate = { user: { member: "blair" } };
eq((await call(runs, "/api/runs", {}, me)).body, { items: [] }, "… the list is empty");
eq((await send(run(), key)).body, { id: run().id, same: false }, "a run is stored");
eq((await send(run(), key)).body, { id: run().id, same: true }, "the same again changes nothing");
const twice = await send(run({ title: "Other words" }), key);
eq([twice.status, twice.body.error], [409, "exists"], "a record does not change");
ok((await send(run({ id: "2027-01-08_blair_x" }), key)).status === 400, "a run in another member's name is refused");

section("4. Reading and deleting");
await new Promise((r) => setTimeout(r, 5));
await send(run({ id: "2027-01-09_alex_mean", metrics: [{ name: "error_mean", value: 1e-3, unit: "K" }, { name: "gap", value: 3, unit: "K" }] }), key);
await new Promise((r) => setTimeout(r, 5));
await send(run({ id: "2027-01-09_alex_own", metrics: ["a", "b", "c", "d"].map((name) => ({ name, value: 1, unit: "K" })) }), key);
const list = (await call(runs, "/api/runs", {}, mate)).body.items;
eq(list.map((x) => [x.id, x.main.map((y) => y.name)]), [["2027-01-09_alex_own", ["a", "b", "c"]], ["2027-01-09_alex_mean", ["error_mean"]], [run().id, ["error_worst"]]], "every member sees the list, the newest first, with the main number of each; without one its first three");
eq((await call(runs, "/api/runs?id=2027-01-08_alex_toy&id=nothing", {}, mate)).body.runs.map((r) => r.conditions.random.seed), [7], "the whole record");
eq((await call(runs, "/api/runs?id=%27", {}, mate)).body, { runs: [] }, "an id that can't be one finds nothing");
eq([(await call(runs, "/api/runs", {}, {})).status, (await call(runs, "/api/runs", {}, { upload: "alex" })).status, (await call(runs, "/api/runs", { headers: { Authorization: "Bearer " + key } })).status], [401, 401, 401], "not without signing in, also not with a key");
eq((await call(runs, "/api/runs?id=" + run().id, { method: "DELETE" }, mate)).status, 404, "a member can't delete another's run");
eq((await call(runs, "/api/runs?id=" + run().id, { method: "DELETE" }, me)).body, { deleted: run().id }, "but their own");
eq([(await send(run(), key)).status, (await call(runs, "/api/runs", {}, me)).body.items.length], [410, 2], "a deleted id is not used again");
env.DB.raw.prepare("UPDATE ai_usage SET n = ?").run(DAY_ROWS);
eq((await send(run({ id: "2027-01-10_alex_x" }), key)).status, 429, "the daily limit it shares with the AI log");
env.DB.raw.prepare("UPDATE ai_usage SET n = 0").run();

section("5. tools/run_record.py");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "runs-")), file = path.join(dir, "a.json"), tool = path.join(ROOT, "tools/run_record.py");
const py = (args, more = {}) => new Promise((go) => execFile("python3", args, { encoding: "utf8", env: { ...process.env, HOME: dir, PYTHONDONTWRITEBYTECODE: "1", ...more } }, (e, out, err) => go({ code: e ? e.code : 0, out, err })));
fs.writeFileSync(file, JSON.stringify(run()));
const { out: text } = await py([tool, "md", file]);
eq([/^## Simulation conditions\n/.test(text), (text.match(/^\d+\. \*\*/gm) || []).length, text.includes("| alpha | thermal diffusivity | 9.8e-05 | m2/s | assumed |"), text.includes("seed 7")], [true, 11, true, true], "md prints the eleven points");
const info = JSON.parse((await py(["-c", `import json,sys,time;sys.path.insert(0,${JSON.stringify(path.dirname(tool))});import run_record;print(json.dumps(run_record.run_info("x.py", time.perf_counter(), ["json"])))`])).out);
eq(Object.keys(info).sort(), ["command", "commit", "hardware", "script", "seconds", "versions"], "run_info fills in the run by itself");
// against a local site: the gate and the function answer as they do online
const server = http.createServer(async (q, a) => {
  const chunks = [];
  for await (const c of q) chunks.push(c);
  const ctx = { env, request: new Request("http://127.0.0.1" + q.url, { method: q.method, headers: q.headers, body: Buffer.concat(chunks) }) };
  ctx.next = () => post(ctx);
  const r = await gate(ctx);
  a.writeHead(r.status, { "Content-Type": "application/json" }).end(await r.text());
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const RUN_SITE = "http://127.0.0.1:" + server.address().port, proxy = { NO_PROXY: "127.0.0.1", no_proxy: "127.0.0.1", RUN_SITE };
fs.writeFileSync(file, JSON.stringify(run({ id: "2027-01-12_alex_tool" })));
const none = await py([tool, "send", file], proxy);
eq([none.code, /no upload key/.test(none.out)], [1, true], "without a key it says so and stops with an error");
const conf = path.join(dir, ".config", /DIR = Path\.home\(\) \/ "\.config" \/ "([^"]+)"/.exec(fs.readFileSync(tool, "utf8"))[1]);
fs.mkdirSync(conf, { recursive: true });
fs.writeFileSync(path.join(conf, "runs.json"), JSON.stringify({ key }));
eq([(await py([tool, "check", file], proxy)).out.trim().split(": ").pop(), /sent: .*#reports\/runs\/2027-01-12_alex_tool/.test((await py([tool, "send", file], proxy)).out), (await py([tool, "send", file], proxy)).out.trim().split(": ").pop()], ["complete", true, "already there"], "check, send, and send again");
fs.writeFileSync(file, JSON.stringify(run({ id: "2027-01-12_alex_bad" }, { limits: "" })));
const bad = await py([tool, "send", file], proxy);
eq([bad.code, bad.out.includes("conditions.limits: missing"), (await py([tool, "send"], proxy)).code], [1, true, 1], "a refused record prints what is wrong");
ok(!(none.out + none.err + bad.out + bad.err).includes(key), "the key is never printed");
server.close();
fs.rmSync(dir, { recursive: true });

console.log(`\n✓ all ${pass} run record tests passed`);
