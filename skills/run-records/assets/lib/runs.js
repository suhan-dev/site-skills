// Run records: one simulation run each, sent by the code that ran it (functions/api/run.js) and compared on the Runs page
// (functions/api/runs.js, site/js/runs.js). The format, with an example: RUN-RECORD.md. What is special to this project (tasks,
// metric names, places of files): site/js/run-rules.js.
//
// One D1 table, sim_runs, made on first use: the list entry and the whole record as JSON. A record never changes after it came in;
// a corrected run gets a new id. A deleted one leaves a mark, so the same id is not used again.
// Everything here comes from outside: only known fields are kept, keys are hidden, sizes are limited, and the page shows it as
// plain text.
import { store } from "./store.js";
import { room } from "./conversations.js";
import { hide } from "../site/js/ailog-parse.js";
import { RULES, ruleOf } from "../site/js/run-rules.js";

// list: entries of model_on and model_off. runs: per member
export const MAX = { chars: 200_000, text: 4000, parameters: 200, metrics: 500, tables: 10, rows: 200, columns: 20, files: 30, list: 60, runs: 300 };
export const STATUS = ["check", "result"];
export const TEXTS = ["purpose", "target", "operation", "environment", "numerics", "repeat", "limits"]; // of `conditions`
export const RUN = ["script", "command", "commit", "versions", "hardware"];
const LINK = new RegExp(`^https://(${RULES.links.map((h) => h.replace(/\./g, "\\.")).join("|")})/\\S*$`);
const NOTE = new RegExp(`^(${RULES.notes.join("|")})/[\\w./-]{1,200}\\.md$`);

const db = store([
  `CREATE TABLE IF NOT EXISTS sim_runs (id TEXT PRIMARY KEY, member TEXT NOT NULL, saved INTEGER NOT NULL, item TEXT NOT NULL, body TEXT NOT NULL) WITHOUT ROWID`,
]);

/* ---------- a record in ---------- */
class Bad extends Error {}
const no = (s) => { throw new Bad(s); };
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const words = (v, where, max = MAX.text) => {
  if (typeof v !== "string" || !v.trim()) no(`${where}: missing`);
  if (v.length > max) no(`${where}: longer than ${max} characters`);
  return hide(v.trim()).text;
};
const maybe = (v, where, max) => (v === undefined || v === null || v === "" ? "" : words(v, where, max));
const num = (v, where) => (typeof v === "number" && Number.isFinite(v) ? v : no(`${where}: must be a number`));
const list = (v, where, max, min = 1) => {
  if (!Array.isArray(v) || v.length < min) no(`${where}: missing`);
  if (v.length > max) no(`${where}: more than ${max}`);
  return v;
};
const cell = (v, where) => (typeof v === "number" ? num(v, where) : typeof v === "string" ? (v ? words(v, where, 300) : "") : no(`${where}: a number or text`));

function metric(x, at) {
  if (!isObj(x)) no(`${at}: missing`);
  const o = { name: words(x.name, `${at}.name`, 60), case: maybe(x.case, `${at}.case`, 200), value: num(x.value, `${at}.value`), unit: words(x.unit, `${at}.unit`, 40) };
  for (const k of ["error", "limit"]) if (x[k] !== undefined) o[k] = num(x[k], `${at}.${k}`);
  const { rule } = ruleOf(o.name);
  if (!rule) return o;
  if (rule.noLimit && o.limit !== undefined) no(`${at}.limit: ${rule.noLimit}`);
  if (rule.cases && !rule.cases.some((c) => o.case === c || (o.case.startsWith(c) && /\W/.test(o.case[c.length])))) no(`${at}.case: start with ${rule.cases.map((c) => `"${c}"`).join(" or ")}${rule.casesWhy ? ", " + rule.casesWhy : ""}`);
  if (rule.versus) {
    const v = isObj(x.versus) ? x.versus : no(`${at}.versus: ${o.name} needs ${Object.keys(rule.versus).join(", ")}`);
    o.versus = {};
    for (const [k, form] of Object.entries(rule.versus)) {
      const here = `${at}.versus.${k}`;
      o.versus[k] = form === "number" ? num(v[k], here) : form === "text" ? words(v[k], here, 200) : form.includes(v[k]) ? v[k] : no(`${here}: ${form.map((c) => `"${c}"`).join(" or ")}`);
    }
  }
  return o;
}

/** The posted JSON (text) → { run, id } with the known fields only, or { error: "what is wrong" }. */
export function readRun(raw, member) {
  if (raw.length > MAX.chars) return { error: `longer than ${MAX.chars} characters. Put raw output into the team's folder and link it` };
  let d;
  try { d = JSON.parse(raw); } catch (e) { return { error: "not JSON" }; }
  try {
    if (!isObj(d) || d.format !== RULES.format) no(`format: must be "${RULES.format}"`);
    const m = /^(\d{4}-\d\d-\d\d)_([a-z0-9-]+)_[A-Za-z0-9][A-Za-z0-9.-]{0,59}$/.exec(typeof d.id === "string" ? d.id : "");
    if (!m || Number.isNaN(Date.parse(m[1])) || new Date(m[1]).toISOString().slice(0, 10) !== m[1]) no("id: <YYYY-MM-DD>_<member>_<topic>");
    if (m[2] !== member) no(`id: this key belongs to ${member}`);
    if (!RULES.tasks.includes(d.task)) no(`task: one of ${RULES.tasks.join(", ")}`);
    if (!STATUS.includes(d.status)) no(`status: "check" (assumed values, tests the method) or "result"`);
    const c = d.conditions;
    if (!isObj(c)) no("conditions: missing");
    const cond = {};
    for (const k of TEXTS) cond[k] = words(c[k], `conditions.${k}`);
    for (const k of ["model_on", "model_off"]) cond[k] = list(c[k], `conditions.${k}`, MAX.list).map((x, i) => words(x, `conditions.${k}[${i}]`, 300));
    cond.parameters = list(c.parameters, "conditions.parameters", MAX.parameters).map((p, i) => {
      const at = `conditions.parameters[${i}]`;
      if (!isObj(p)) no(`${at}: missing`);
      return { symbol: words(p.symbol, `${at}.symbol`, 60), meaning: words(p.meaning, `${at}.meaning`, 300), value: typeof p.value === "number" ? num(p.value, `${at}.value`) : words(p.value, `${at}.value`, 300), unit: words(p.unit, `${at}.unit`, 40), source: words(p.source, `${at}.source`, 600) };
    });
    if (new Set(cond.parameters.map((p) => p.symbol)).size !== cond.parameters.length) no("conditions.parameters: a symbol appears twice");
    if (c.random === "none") cond.random = "none";
    else {
      if (!isObj(c.random)) no('conditions.random: seed, generator and split, or "none"');
      const seed = c.random.seed;
      cond.random = { seed: typeof seed === "number" ? num(seed, "conditions.random.seed") : words(Array.isArray(seed) ? JSON.stringify(seed) : seed, "conditions.random.seed", 600), generator: words(c.random.generator, "conditions.random.generator", 300), split: words(c.random.split, "conditions.random.split", 600) };
    }
    if (!isObj(c.run)) no("conditions.run: missing");
    cond.run = {};
    for (const k of RUN) cond.run[k] = words(c.run[k], `conditions.run.${k}`, 1000);
    cond.run.seconds = num(c.run.seconds, "conditions.run.seconds");

    const metrics = list(d.metrics, "metrics", MAX.metrics).map((x, i) => metric(x, `metrics[${i}]`));
    if (new Set(metrics.map((x) => x.name + "|" + x.case)).size !== metrics.length) no("metrics: the same name and case appear twice");
    const tables = d.tables === undefined ? [] : list(d.tables, "tables", MAX.tables, 0).map((x, i) => {
      const at = `tables[${i}]`;
      if (!isObj(x)) no(`${at}: missing`);
      const columns = list(x.columns, `${at}.columns`, MAX.columns).map((v, j) => words(v, `${at}.columns[${j}]`, 120));
      return { title: words(x.title, `${at}.title`, 200), columns, rows: list(x.rows, `${at}.rows`, MAX.rows).map((r, j) => (Array.isArray(r) && r.length === columns.length ? r.map((v) => cell(v, `${at}.rows[${j}]`)) : no(`${at}.rows[${j}]: ${columns.length} cells`))) };
    });
    const files = d.files === undefined ? [] : list(d.files, "files", MAX.files, 0).map((x, i) => {
      const at = `files[${i}]`;
      if (!isObj(x) || !LINK.test(x.url || "") || x.url.length > 500) no(`${at}.url: a link to ${RULES.links.join(", ")}`);
      if (!/^[0-9a-f]{64}$/.test(x.sha256 || "")) no(`${at}.sha256: 64 hexadecimal digits`);
      return { name: words(x.name, `${at}.name`, 200), url: x.url, sha256: x.sha256, ...(x.bytes === undefined ? {} : { bytes: num(x.bytes, `${at}.bytes`) }) };
    });
    const run = { format: RULES.format, id: d.id, member, title: words(d.title, "title", 80), task: d.task, status: d.status, conditions: cond, metrics, tables, files };
    if (d.baseline !== undefined) run.baseline = typeof d.baseline === "string" && /^[\w.-]{1,120}$/.test(d.baseline) ? d.baseline : no("baseline: the id of a run");
    if (d.note !== undefined) run.note = typeof d.note === "string" && NOTE.test(d.note) && !d.note.includes("..") ? d.note : no(`note: the path of a .md file in ${RULES.notes.map((x) => x + "/").join(", ")}`);
    return { run, id: d.id };
  } catch (e) {
    if (e instanceof Bad) return { error: e.message };
    throw e;
  }
}

/** What the list shows of a run: up to three of its main metric (the lowest `main` in run-rules.js), else its first ones. */
const entry = (r) => {
  const rank = (m) => { const { rule } = ruleOf(m.name); return (rule && rule.main) || Infinity; };
  const best = Math.min(...r.metrics.map(rank));
  return { id: r.id, member: r.member, title: r.title, task: r.task, status: r.status, date: r.id.slice(0, 10), main: (best < Infinity ? r.metrics.filter((m) => rank(m) === best) : r.metrics).slice(0, 3) };
};

/** Store a run → { id, same } or { error: "exists" | "gone" | "limit" | "full" }. */
export async function saveRun(env, run, now = Date.now()) {
  const d = await db(env), body = JSON.stringify(run);
  const was = await d.prepare("SELECT item, body FROM sim_runs WHERE id = ?").bind(run.id).first();
  if (was) return was.item === "" ? { error: "gone" } : was.body === body ? { id: run.id, same: true } : { error: "exists" };
  if ((await room(env, now)) < 2) return { error: "limit" }; // the day's allowance for automatic uploads, shared with the AI log
  if (Number((await d.prepare("SELECT COUNT(*) AS n FROM sim_runs WHERE member = ?").bind(run.member).first()).n) >= MAX.runs) return { error: "full" };
  await d.batch([
    d.prepare("INSERT INTO sim_runs (id, member, saved, item, body) VALUES (?, ?, ?, ?, ?)").bind(run.id, run.member, now, JSON.stringify(entry(run)), body),
    d.prepare("INSERT INTO ai_usage (day, n) VALUES (?, 2) ON CONFLICT (day) DO UPDATE SET n = n + 2").bind(new Date(now).toISOString().slice(0, 10)),
  ]);
  return { id: run.id, same: false };
}
/** Every run's list entry, the newest first. */
export async function listRuns(env) {
  const d = await db(env);
  return (await d.prepare("SELECT item, saved FROM sim_runs WHERE item <> '' ORDER BY saved DESC").all()).results.map((r) => ({ ...JSON.parse(r.item), saved: Number(r.saved) }));
}
/** The whole records of up to four ids, as JSON text: they are stored as JSON and need no second reading. */
export async function getRuns(env, ids) {
  const d = await db(env), l = ids.slice(0, 4);
  if (!l.length) return "[]";
  const rows = (await d.prepare(`SELECT id, body FROM sim_runs WHERE item <> '' AND id IN (${l.map(() => "?").join(", ")})`).bind(...l).all()).results;
  return `[${l.map((id) => rows.find((r) => r.id === id)).filter(Boolean).map((r) => r.body).join(",")}]`;
}
/** Delete the member's own run → true if there was one. */
export async function removeRun(env, member, id) {
  const d = await db(env);
  const [r] = await d.batch([d.prepare("UPDATE sim_runs SET item = '', body = '' WHERE id = ? AND member = ? AND item <> ''").bind(id, member)]);
  return r.meta.changes > 0;
}
