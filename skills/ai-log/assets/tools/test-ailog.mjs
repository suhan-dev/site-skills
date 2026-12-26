// Tests for the AI log: reading the records of Codex, Claude Code, Gemini CLI, ChatGPT and Claude project threads
// (site/js/ailog-parse.js, tools/ailog_read.mjs), storing them (lib/conversations.js, functions/api/conversations.js,
// ailog.js, ailog-key.js, pins.js), the upload key at the gate (lib/upload-gate.js) and the scripts on a member's
// computer (tools/ailog_push.mjs, tools/ailog_export.mjs).
//   node tools/test-ailog.mjs        (Node 22.13 or later: node:sqlite)
// Runs offline: D1 is SQLite in memory, the site is a local server on 127.0.0.1, and the scripts run on a copy of
// themselves in a temporary folder with a made-up home. store.js and api.js are taken from lib/ beside conversations.js,
// as in a site; in the library they come from the skill cloudflare-free-plan, and the sign-in gate from
// google-signin-team-gate. All records, names and addresses are made up.
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { execFile, execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LIBS = [HERE, path.join(HERE, "../../cloudflare-free-plan/assets"), path.join(HERE, "../../google-signin-team-gate/assets")];
const FILL = { "{{SITE_ORIGIN}}": "https://example-lab.pages.dev", "{{SITE_NAME}}": "Example Lab", "{{SITE_SHORT_NAME}}": "Lab", "{{PAGES_PROJECT}}": "example-lab", "{{TIMEZONE}}": "Asia/Seoul" };
/** The text of a file as a module, with the placeholders filled in and its imports led to the modules given, else to the files beside it. */
function module(file, links = {}) {
  const at = LIBS.map((d) => path.join(d, file)).find((f) => fs.existsSync(f));
  if (!at) { console.error(`${file} is missing: copy it from cloudflare-free-plan or google-signin-team-gate (assets/${file}).`); process.exit(1); }
  let s = fs.readFileSync(at, "utf8");
  for (const [k, v] of Object.entries(FILL)) s = s.replaceAll(k, v);
  for (const [name, url] of Object.entries(links)) s = s.replaceAll(`"${name}"`, `"${url}"`);
  s = s.replace(/(from\s+)"(\.\.?\/[^"]+)"/g, (_, from, name) => `${from}"${pathToFileURL(path.resolve(path.dirname(at), name)).href}"`);
  return "data:text/javascript;base64," + Buffer.from(`${s}\n//# sourceURL=${file}`).toString("base64");
}
const asModule = (s) => "data:text/javascript;base64," + Buffer.from(s).toString("base64");

// The test's own list of threads that are taken one by one: two of Alex's. Blair and Casey switch threads on in each thread.
const SOURCES = [
  { id: "heat-model", member: "alex", tool: "claude-code", project: "Heat flow in a rod", thread: "cmsg_01AlexHeatModelThreadAbCdEf" },
  { id: "bench-plan", member: "alex", tool: "claude-code", project: "Heat flow in a rod", thread: "cmsg_01AlexBenchPlanThreadXyZwVu" },
];
const sourcesJs = `export default ${JSON.stringify(SOURCES, null, 1)};\n`;
const parse = pathToFileURL(path.join(HERE, "site/js/ailog-parse.js")).href;
const { readRecord, hide, posts, rowKey, FORMAT, KEY_PREFIX, MASK_CONTACTS } = await import(parse);
const store = module("lib/store.js"), frame = module("lib/api.js");
const lib = module("lib/conversations.js", { "./store.js": store, "../conversations/sources.js": asModule(sourcesJs) });
const { MAX_ITEMS, MAX_KEYS, PAGE, DAY_ROWS, KEY_FORM } = await import(lib);
const links = { "../../lib/api.js": frame, "../../lib/conversations.js": lib };
const api = await import(module("functions/api/conversations.js", links));
const keyApi = await import(module("functions/api/ailog-key.js", links)), up = await import(module("functions/api/ailog.js", links));
const pinApi = await import(module("functions/api/pins.js", links));
const { uploadGate, UPLOAD } = await import(module("lib/upload-gate.js", { "./conversations.js": lib }));
// The site's own gate when it is beside this folder and already asks uploadGate; else the library's, with uploadGate in front.
const siteGate = path.join(HERE, "functions/_middleware.js");
const gate = fs.existsSync(siteGate) && fs.readFileSync(siteGate, "utf8").includes("uploadGate")
  ? await import(module("functions/_middleware.js", { "../lib/upload-gate.js": module("lib/upload-gate.js", { "./conversations.js": lib }) }))
  : { onRequest: await (async () => { const g = await import(module("functions/_middleware.js")); return async (ctx) => (await uploadGate(ctx)) || g.onRequest(ctx); })() };
const { readThread } = await import(pathToFileURL(path.join(HERE, "tools/ailog_read.mjs")).href);

let pass = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log("  ✓ " + msg); };
const section = (s) => console.log("\n" + s);
const jsonl = (list) => list.map((x) => JSON.stringify(x)).join("\n") + "\n";
const words = (r) => r.messages.map((m) => (m.by || m.type) + ": " + m.text);
const at = (s) => `2027-01-19T01:00:${String(s).padStart(2, "0")}.000Z`;
// values the privacy scan of the library would stop if they stood in this file as they are
const SK = "sk-" + "a1b2".repeat(6), PHONE = "01" + "0-1234-5678";
// on this site contacts may be shown (MASK_CONTACTS false) or hidden: what a test expects of them
const mail = (s) => (MASK_CONTACTS ? "[email]" : s), phone = (s) => (MASK_CONTACTS ? "[phone]" : s);

/* ---------- 1. Codex ---------- */
section("Codex records");
const meta = (more = {}) => ({ timestamp: at(0), type: "session_meta", payload: { id: "0199-AbC", timestamp: at(0), cwd: "/Users/x/Desktop/heat-rod", cli_version: "0.149.0", ...more } });
const item = (s, role, ...text) => ({ timestamp: at(s), type: "response_item", payload: { type: "message", role, content: text.map((x) => ({ type: role === "assistant" ? "output_text" : "input_text", text: x })) } });
const ev = (s, type, message) => ({ timestamp: at(s), type: "event_msg", payload: { type, message } });
const [cx] = readRecord(jsonl([
  meta(),
  item(1, "developer", "<permissions instructions>\nno\n</permissions instructions>"),
  item(1, "user", "# AGENTS.md instructions for /Users/x\n\n<INSTRUCTIONS>\nrules\n</INSTRUCTIONS>", "<environment_context>\n  <cwd>/Users/x</cwd>\n</environment_context>"),
  item(2, "user", "Put the rod's end temperatures in a <b>table</b>"), ev(2, "user_message", "Put the rod's end temperatures in a <b>table</b>"),
  { timestamp: at(3), type: "response_item", payload: { type: "reasoning", summary: [] } },
  { timestamp: at(3), type: "response_item", payload: { type: "function_call", name: "shell", arguments: "{}", call_id: "c1" } },
  { timestamp: at(4), type: "response_item", payload: { type: "function_call_output", call_id: "c1", output: "secret file text" } },
  item(5, "assistant", "I'll read the bench notes first."), ev(5, "agent_message", "I'll read the bench notes first."),
  item(6, "assistant", "Here is the table."), ev(6, "agent_message", "Here is the table."),
]), "rollout-2027-01-19T10-00-00-0199-AbC.jsonl");
eq(words(cx), ["user: Put the rod's end temperatures in a <b>table</b>", "ai: I'll read the bench notes first.", "ai: Here is the table."], "commands and answers once each; no tool calls, rules or environment");
eq([cx.id, cx.tool, cx.kind, cx.folder, cx.title, cx.format], ["0199-abc", "codex", "chat", "heat-rod", "Put the rod's end temperatures in a <b>table</b>", FORMAT], "id, tool, folder and title");
eq(words(readRecord(jsonl([meta(), ev(2, "user_message", "one"), ev(3, "agent_message", "two")]), "a.jsonl")[0]), ["user: one", "ai: two"], "a version that keeps the words only in event_msg");
eq(words(readRecord(jsonl([meta(), item(2, "user", "one"), item(3, "user", "said while it worked"), ev(2, "user_message", "one"), item(4, "assistant", "two")]), "a.jsonl")[0]), ["user: one", "user: said while it worked", "ai: two"], "a message sent while Codex worked is kept");
eq(readRecord(jsonl([meta({ parent_thread_id: "p" }), item(2, "assistant", "sub")]), "a.jsonl"), [], "a sub-agent's own record is left out");
eq(words(readRecord(jsonl([meta(), item(1, "user", "# Context from my IDE setup:\n\n## Open tabs:\n- a.py\n\n## My request for Codex:\nExplain this function"), item(2, "assistant", "Sure")]), "a.jsonl")[0])[0], "user: Explain this function", "only the request from the editor extension's message");
eq(words(readRecord(jsonl([{ id: "old-1", timestamp: at(0), instructions: null }, { type: "message", role: "user", content: [{ type: "input_text", text: "old format" }] }, { type: "message", role: "assistant", content: [{ type: "output_text", text: "answer" }] }]), "rollout-old.jsonl")[0] || { messages: [] }), ["user: old format", "ai: answer"], "the old format without an envelope");

/* ---------- 2. Claude Code ---------- */
section("Claude Code records");
const cc = (s, type, content, more = {}) => ({ type, uuid: "u" + s + type, timestamp: at(s), sessionId: "11111111-2222", cwd: "C:\\Users\\x\\heat-rod", message: { role: type, content }, ...more });
const [cl] = readRecord(jsonl([
  { type: "file-history-snapshot" },
  cc(1, "user", "<system-reminder>rules</system-reminder>"),
  cc(1, "user", "Plot the temperature along the rod", { uuid: "a1" }), cc(1, "user", "Plot the temperature along the rod", { uuid: "a1" }),
  cc(2, "assistant", [{ type: "thinking", thinking: "hidden" }]), cc(2, "assistant", [{ type: "text", text: "Plotting it." }], { uuid: "a2" }),
  cc(3, "assistant", [{ type: "tool_use", name: "Bash", input: {} }], { uuid: "a3" }),
  cc(4, "user", [{ type: "tool_result", tool_use_id: "x", content: "file text" }]),
  { type: "attachment", uuid: "q1", timestamp: at(5), sessionId: "11111111-2222", attachment: { type: "queued_command", commandMode: "prompt", prompt: "log scale on y" } },
  { type: "attachment", uuid: "q2", timestamp: at(5), sessionId: "11111111-2222", attachment: { type: "queued_command", commandMode: "prompt", isMeta: true, prompt: "<system-note>x</system-note>" } },
  cc(6, "user", "<command-name>/compact</command-name>\n<command-message>compact</command-message>\n<command-args>short</command-args>", { uuid: "a6" }),
  cc(7, "user", "This session is being continued…", { isCompactSummary: true, uuid: "a7" }),
  cc(8, "assistant", [{ type: "text", text: "sub-agent" }], { isSidechain: true, uuid: "a8" }),
  cc(9, "assistant", [{ type: "text", text: "Done." }], { uuid: "a9" }),
  { type: "ai-title", aiTitle: "Rod temperature plot", sessionId: "11111111-2222" },
]), "11111111-2222.jsonl");
eq(words(cl), ["user: Plot the temperature along the rod", "ai: Plotting it.", "user: log scale on y", "user: /compact short", "ai: Done."], "commands and answers once each, in order");
eq([cl.id, cl.tool, cl.folder, cl.title], ["11111111-2222", "claude-code", "heat-rod", "Rod temperature plot"], "id, tool, folder (a Windows path) and title");
eq(readRecord(jsonl([{ type: "summary", summary: "x" }]), "s.jsonl"), [], "a record without messages gives nothing");
eq(readRecord("not a record\n", "x.jsonl"), [], "another file gives nothing");

section("Gemini CLI records");
const gm = (id, s, type, text) => ({ id, timestamp: at(s), type, content: [{ text }] });
const [ge] = readRecord(jsonl([{ sessionId: "s-77", projectHash: "h", startTime: at(0), kind: "main" }, gm("m1", 1, "user", "<session_context>\nrules\n</session_context>"), gm("m2", 2, "user", "Explain the Biot number"),
  { ...gm("m3", 3, "gemini", "The Biot number…"), toolCalls: [{ id: "t", name: "read_file", result: "file text" }], thoughts: [{ subject: "x" }] }, gm("m4", 4, "user", "typed by mistake"), gm("m5", 5, "gemini", "Sure"), { $rewindTo: "m4" }, gm("m6", 6, "user", "as a table"), { id: "i", timestamp: at(6), type: "info", content: "update" }, { $set: { lastUpdated: at(7) } }]), "session-2027-01-19T10-00-s77.jsonl");
eq([words(ge), ge.tool, ge.id], [["user: Explain the Biot number", "ai: The Biot number…", "user: as a table"], "gemini-cli", "s-77"], "questions and answers; no context, tool calls or rewound messages");
eq(readRecord(JSON.stringify({ format: FORMAT, id: "c", tool: "chatgpt", kind: "chat", title: "t", messages: [{ at: at(1), by: "user", text: "x" }] }), "c.json")[0].tool, "chatgpt", "a chat of another tool in our own format");

section("ChatGPT export");
const gp = (id, parent, role, text, t, more = {}) => ({ [id]: { id, parent, children: [], message: text === null ? null : { author: { role }, create_time: t, content: { content_type: "text", parts: [text] }, ...more } } });
const [g1, g2] = readRecord(JSON.stringify([{ title: "Fin efficiency", conversation_id: "6777-aa", create_time: 1800000000, current_node: "d", mapping: { ...gp("r", null, "", null), ...gp("s", "r", "system", "rules", 1), ...gp("a", "s", "user", "What is fin efficiency?", 1800000001), ...gp("b", "a", "assistant", "old answer", 1800000002), ...gp("c", "a", "assistant", "new answer", 1800000003), ...gp("d", "c", "user", "thanks", null) } },
  { title: "Something else", conversation_id: "6777-bb", create_time: 1800000000, current_node: "a", mapping: gp("a", null, "user", "hello", 1800000001) }]), "conversations.json");
eq([words(g1), g1.tool, g1.title, g2.id], [["user: What is fin efficiency?", "ai: new answer", "user: thanks"], "chatgpt", "Fin efficiency", "6777-bb"], "each conversation, the branch that was on screen, no system text");

/* ---------- 3. our own format, and private values ---------- */
section("Claude project files and private values");
const [pj] = readRecord(JSON.stringify({ format: FORMAT, id: "Heat Model", tool: "claude-code", kind: "project", project: "Heat flow in a rod", title: "Heat model", state: "working", extra: 1, messages: [
  { at: at(1), by: "user", text: "start", html: "<script>" }, { at: at(2), type: "steps", text: "To do\n\n✱ one" }, { at: at(3), type: "ask", text: "Which one?", options: [{ label: "A", note: "n" }, { label: "B" }], chosen: 1, pick: 9 }, { at: "no", by: "ai", text: "x" }, { at: at(4), type: "odd", text: "x" }] }), "heat.json");
eq([pj.id, pj.kind, pj.project, pj.state, pj.messages.length], ["heat-model", "project", "Heat flow in a rod", "working", 3], "known entries are kept, others dropped");
eq(pj.messages[2], { at: at(3), type: "ask", text: "Which one?", options: [{ label: "A", note: "n" }, { label: "B", note: "" }], chosen: 1 }, "a decision card with known fields only");
const plainText = `mail someone@example.com, call ${PHONE} or +82 10 1234 5678 or (555) 123-4567, password: abcd1234!, 비밀번호: qwer5678, ${SK}, blog.example.com/sk-diving-and-hiking-guide, DOI 10.1109/ABC.2021.3055555, 2027-01-19 10:00, v1.20.3`;
const h = hide(plainText);
eq([h.text, h.n], [`mail ${mail("someone@example.com")}, call ${phone(PHONE)} or ${phone("+82 10 1234 5678")} or ${phone("(555) 123-4567")}, password: [password], 비밀번호: [password], [key], blog.example.com/sk-diving-and-hiking-guide, DOI 10.1109/ABC.2021.3055555, 2027-01-19 10:00, v1.20.3`, MASK_CONTACTS ? 7 : 3],
  `passwords and keys are always hidden, contacts ${MASK_CONTACTS ? "too (MASK_CONTACTS)" : "not (MASK_CONTACTS is off)"}; a link that starts with sk-, a DOI, a date and a version stay`);
eq(hide("mail someone@example.com, call " + PHONE, { contacts: false }).text, "mail someone@example.com, call " + PHONE, "with contacts: false (the source site's choice) addresses and phone numbers stay as they were written");

section("Project thread records (tools/ailog_read.mjs)");
{
  const TT = "cmsg_01BlairBenchThreadAbCdEfGhIj", T = "mcp__hearthbot__";
  const wake = (id, s, text, more = "") => ({ type: "user", timestamp: at(s), message: { content: `${more}<wake reason="mention"><project id="chan_x" name="Heat flow in a rod" type="project"><thread ts="${TT}"><message trigger="true" from="human" trust="principal" id="${id}" sent-at="${at(s)}">${text}</message></thread></project></wake>` } });
  const call = (s, id, name, input) => ({ type: "assistant", timestamp: at(s), message: { content: [{ type: "tool_use", id, name: T + name, input }] } });
  const result = (s, id, out = '{"message_id":"cmsg_r' + id + '"}') => ({ type: "user", timestamp: at(s), message: { content: [{ type: "tool_result", tool_use_id: id, content: out }] } });
  const rec = jsonl([
    wake("cmsg_h1", 1, "Which sleeve should we try first? &lt;foam&gt;", 'Thread title: "Sleeve choice"\n\n'),
    call(2, "t1", "update_progress_checklist", { text: "Sleeve\n\n✓ read the notes\n✱ compare" }), result(2, "t1", "{}"),
    call(3, "t2", "post_message", { text: "Foam first, then foil.", update_type: "progress" }), result(3, "t2"),
    call(4, "t3", "message_thread", { thread_id: "cmsg_other", text: "Please time the foil run.", context_message_ids: ["cmsg_h1"] }), result(4, "t3", "{}"),
    call(5, "t4", "request_decision", { question: "Which length?", options: [{ label: "20 cm", consequence: "fits the bench" }, { label: "40 cm", consequence: "needs the long clamp" }], recommended: 0, reason: "the bench" }), result(5, "t4"),
    call(6, "t5", "close_decision", { message_id: "cmsg_rt4", chose: 1 }), result(6, "t5", "{}"),
    call(7, "t6", "edit_message", { message_id: "cmsg_rt2", text: "Foam first, then foil (edited)." }), result(7, "t6", "{}"),
    { type: "assistant", timestamp: at(8), message: { content: [{ type: "tool_use", id: "b1", name: "Bash", input: { command: "cat secret.txt" } }] } }, result(8, "b1", "secret file text"),
    call(9, "t7", "post_message", { text: "Ready: foam sleeve, 40 cm.", update_type: "ready" }), result(9, "t7"),
  ]);
  const r = readThread(rec);
  eq([r.thread, r.project, r.title, r.state], [TT, "Heat flow in a rod", "Sleeve choice", "review"], "the thread, its project, its title, and its state from the last answer (ready → review)");
  eq(r.messages.map((m) => (m.by || m.type) + ": " + m.text), ["user: Which sleeve should we try first? <foam>", "steps: Sleeve\n\n✓ read the notes\n✱ compare", "ai: Foam first, then foil (edited).", "note: Please time the foil run.", "ask: Which length?", "ai: Ready: foam sleeve, 40 cm."],
    "what the person saw: their message, a checklist, the answers (with an edit), a note to another thread, a decision card; no shell call or its output");
  eq([r.messages[2].edited, r.messages[3].dir, r.messages[3].who, r.messages[3].attached, r.messages[4].options.map((o) => o.label), r.messages[4].chosen, r.messages[4].pick], [at(7), "out", "thread", 1, ["20 cm", "40 cm"], 1, 0], "the edit's time, the note's direction and attachment, the card's options, choice and recommendation");
  eq([r.messages.every((m) => /^\d{4}-.*Z~[a-z0-9]+$/.test(m.k)), readThread(rec).messages.map((m) => m.k).join() === r.messages.map((m) => m.k).join()], [true, true], "every message has a key, the same each time the record is read");
}

/* ---------- 4. the scripts are run from a copy, with a made-up home ---------- */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ailog-"));
const REPO = path.join(tmp, "repo");
for (const f of ["tools/ailog_push.mjs", "tools/ailog_read.mjs", "tools/ailog_export.mjs", "site/js/ailog-parse.js"]) {
  fs.mkdirSync(path.dirname(path.join(REPO, f)), { recursive: true });
  fs.copyFileSync(path.join(HERE, f), path.join(REPO, f));
}
fs.mkdirSync(path.join(REPO, "conversations"), { recursive: true });
fs.writeFileSync(path.join(REPO, "conversations/sources.js"), sourcesJs);

section("Export script (conversations/FOR-LLM.md, section E)");
{
  const home = path.join(tmp, "export-home"), out = path.join(home, "ai-log-out");
  const dir = path.join(home, ".codex", "sessions", "2027", "01", "19");
  fs.mkdirSync(dir, { recursive: true });
  const rec = (more = []) => fs.writeFileSync(path.join(dir, "rollout-a.jsonl"), jsonl([meta(), item(1, "user", `Sum up the bench notes, someone@example.com, ${SK}`), item(2, "assistant", `${home}/heat-rod/a.md and /Users/other/b.md`), item(3, "user", "a private matter"), item(4, "assistant", "Sure"), ...more]));
  const run = (...a) => execFileSync(process.execPath, [path.join(REPO, "tools/ailog_export.mjs"), ...a], { env: { PATH: process.env.PATH, HOME: home, USERPROFILE: home, AILOG_OUT: out, AILOG_TZ: "UTC" }, encoding: "utf8" });
  const file = path.join(out, "0199-abc.json");
  const again = () => readRecord(fs.readFileSync(file, "utf8"), "0199-abc.json")[0];
  rec();
  assert.match(run("list", "--all"), /0199-abc {2}Codex {2}2027-01-19 01:00 to 2027-01-19 01:00 {2}4 messages/);
  assert.match(run("show", "0199-abc"), MASK_CONTACTS ? /--- 1 .*\n.*\[email\], \[key\]/ : /--- 1 .*HAS A CONTACT\n[\s\S]*--- 2 (?!.*CONTACT)/);
  run("pack", "0199-abc", "--drop", "3-4", "--title", "Bench notes summed up");
  eq([again().title, again().kind, words(again())], ["Bench notes summed up", "chat", [`user: Sum up the bench notes, ${mail("someone@example.com")}, [key]`, "ai: ~/heat-rod/a.md and /Users/…/b.md"]], "keys and account names hidden, the chosen messages left out, readable by the site");
  rec([item(5, "user", "and then?")]);
  assert.match(run("list", "--all"), /\[packed, 1 new\]/);
  run("pack", "0199-abc");
  eq([again().title, words(again()).slice(2)], ["Bench notes summed up", ["user: and then?"]], "a later pack keeps the title and the left-out messages and adds the new one");
}

/* ---------- 5. storage ---------- */
section("Storage");
class Stmt {
  constructor(db, sql, args = []) { this.db = db; this.sql = sql; this.args = args; }
  bind(...a) { assert.ok(a.length <= 100, "D1 takes 100 values per statement"); return new Stmt(this.db, this.sql, a); }
  async first() { return this.db.prepare(this.sql).get(...this.args) || null; }
  async all() { return { results: this.db.prepare(this.sql).all(...this.args).map((r) => ({ ...r })) }; }
  async run() { return this._exec(); }
  _exec() { return { meta: { changes: Number(this.db.prepare(this.sql).run(...this.args).changes) } }; }
}
class D1 {
  constructor() { this.db = new DatabaseSync(":memory:"); }
  prepare(sql) { return new Stmt(this.db, sql); }
  async batch(list) { this.db.exec("BEGIN"); try { const out = list.map((s) => s._exec()); this.db.exec("COMMIT"); return out; } catch (e) { this.db.exec("ROLLBACK"); throw e; } }
}
const env = { DB: new D1() };
const ask = async (f, p, method, { body, e = env, data = {}, auth } = {}) => {
  const res = await f({ request: new Request("https://x.test" + p, { method, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body), headers: auth ? { Authorization: auth } : {} }), env: e, data });
  return { status: res.status, j: await res.json(), h: res.headers };
};
const call = (method, q = "", { member = "blair", ...o } = {}) => ask(api.onRequest, "/api/conversations" + q, method, { data: member ? { user: { member } } : {}, ...o });
/** What the page does: the parts in order, the last one with the keys of all rows. */
async function send(conv, member = "blair") {
  const { all, bodies } = posts(conv);
  bodies.at(-1).keep = all.map((m) => m.k);
  let r;
  for (const body of bodies) r = await call("PUT", "", { member, body });
  return r;
}
const { folder, hidden, ...conv } = cx;
eq((await call("GET", "", { member: "" })).status, 401, "signed out → 401");
eq((await call("GET", "", { e: {} })).status, 503, "no database → 503");
let r = await send({ ...conv, member: "alex" });
eq([r.status, r.j.item.member, r.j.item.count, r.j.item.tool, r.j.item.updated], [200, "blair", 3, "codex", "2027-01-19T01:00:06Z"], "add: the owner is the signed-in member, whatever the body says");
r = await call("GET", "?member=blair&id=0199-abc", { member: "casey" });
eq([r.status, r.j.messages.map((m) => m.text), r.j.more, r.h.get("Cache-Control")], [200, conv.messages.map((m) => m.text), false, "no-store"], "a teammate can read it, in order");
const rev0 = r.j.rev;
await send(conv);
eq((await call("GET")).j.rev, rev0, "the same again writes nothing");
const more = { ...conv, messages: [...conv.messages, { at: at(9), by: "ai", text: "four" }] };
await send(more);
r = await call("GET", `?member=blair&id=0199-abc&after=${rev0}`);
eq(r.j.messages.map((m) => m.text), ["four"], "grown: only the new message is written and given");
await send({ ...more, messages: more.messages.filter((_, i) => i !== 1) });
eq((await call("GET", "?member=blair&id=0199-abc")).j.messages.map((m) => m.text), [conv.messages[0].text, conv.messages[2].text, "four"], "added again without a message: it goes");
await send({ ...conv, id: "long", messages: Array.from({ length: 170 }, (_, i) => ({ at: new Date(Date.parse(at(0)) + i * 1000).toISOString(), by: i % 2 ? "ai" : "user", text: "line " + i })) });
r = await call("GET", "?member=blair&id=long");
eq([r.j.count, r.j.messages.length, r.j.more, r.j.messages.at(-1).text], [170, PAGE, true, "line 169"], "a long one is given from the end");
r = await call("GET", `?member=blair&id=long&before=${encodeURIComponent(r.j.messages[0].k)}`);
eq([r.j.messages.length, r.j.more, r.j.messages[0].text], [170 - PAGE, false, "line 0"], "and the part before it");
r = await call("GET", `?since=${r.j.rev}`);
eq([r.j.n, r.j.items.length >= 1], [2, true], "the list: how many in all, and what changed");
await send({ ...conv, id: "big", messages: [{ at: at(1), by: "ai", text: "😀".repeat(250_000) }] });
r = await call("GET", "?member=blair&id=big");
eq([r.j.messages[0].text.length, /\[cut here: 100000 more characters\]$/.test(r.j.messages[0].text)], [400_000 + "\n\n[cut here: 100000 more characters]".length, true], "a message over 400,000 characters is cut and says so");
eq((await call("DELETE", "?id=0199-abc", { member: "casey" })).status, 404, "only the owner can delete it");
eq([(await call("DELETE", "?id=0199-abc")).status, (await call("GET", "?member=blair&id=0199-abc")).status, (await call("GET")).j.n, (await call("DELETE", "?id=0199-abc")).status], [200, 404, 2, 404], "deleted with its text");
await send(conv);
eq((await call("GET", "?member=blair&id=0199-abc")).j.count, 3, "the member can add it again");

section("Pins");
{
  const pin = (method, c, member = "alex") => ask(pinApi.onRequest, "/api/pins?conv=" + encodeURIComponent(c), method, { data: member ? { user: { member } } : {} });
  eq([(await pin("PUT", "blair/long")).j.pins, (await pin("PUT", "blair/big")).j.pins, (await pin("PUT", "blair/long")).j.pins], [["blair/long"], ["blair/long", "blair/big"], ["blair/long", "blair/big"]], "pinned in order, the first pinned first; pinning again keeps the place");
  eq([(await call("GET", "", { member: "alex" })).j.pins, (await call("GET", "", { member: "blair" })).j.pins], [["blair/long", "blair/big"], []], "the list gives the member's own pins, nobody else's");
  await send({ ...conv, id: "big", messages: [{ at: at(30), by: "ai", text: "a new message" }] });
  eq((await call("GET", "", { member: "alex" })).j.pins, ["blair/long", "blair/big"], "a new message changes nothing in the order");
  eq([(await pin("DELETE", "blair/long")).j.pins, (await pin("DELETE", "blair/long")).status], [["blair/big"], 200], "unpinned; twice is fine");
  eq([(await pin("PUT", "blair/none")).status, (await pin("PUT", "../x")).status, (await pin("PUT", "blair/big", "")).status, (await pin("GET", "blair/big")).status], [404, 400, 401, 405], "no such conversation, a strange name, signed out, another method");
  await send({ ...conv, id: "temp" });
  await pin("PUT", "blair/temp");
  await call("DELETE", "?id=temp");
  eq((await call("GET", "", { member: "alex" })).j.pins, ["blair/big"], "a deleted conversation is not pinned any more");
}
const one = posts(conv).bodies[0];
for (const [body, status, what] of [["{", 400, "not JSON"], [{ ...one, format: "x" }, 400, "another format"], [{ ...one, tool: "toString" }, 400, "an unknown tool"], [{ ...one, id: "../x" }, 400, "an id with a path"], [{ ...one, messages: [] }, 400, "no messages"], [{ ...one, messages: [{ at: at(1), by: "ai", text: "x" }] }, 400, "a message without a key"], [{ ...one, messages: [{ ...one.messages[0], k: rowKey(at(8), "x") }] }, 400, "a key of another time"], [{ ...one, messages: [{ ...one.messages[0], text: "x".repeat(1_000_001) }] }, 413, "too long"]]) eq((await call("PUT", "", { body })).status, status, `${what} → ${status}`);
eq((await call("POST", "", { body: "{}" })).status, 405, "POST → 405");
r = await call("PUT", "", { body: { ...one, id: "x1", messages: [{ ...one.messages[0], text: `key ${SK}, mail someone@example.com`, html: "<script>", type: "odd" }] } });
eq([r.status, (await call("GET", "?member=blair&id=x1")).j.messages[0]], [200, { k: one.messages[0].k, at: "2027-01-19T01:00:02Z", by: "user", text: `key [key], mail ${mail("someone@example.com")}` }], "the server hides keys (and contacts) itself and keeps only the fields it knows");
eq(posts(conv).all.map((m) => m.k), posts(more).all.slice(0, 3).map((m) => m.k), "a message keeps its key when the conversation grows");

/* ---------- 6. upload keys and automatic uploads ---------- */
section("Upload keys and automatic uploads");
const keys = (method, q = "", o = {}) => ask(keyApi.onRequest, "/api/ailog-key" + q, method, { data: { user: { member: o.member || "alex" } }, ...o });
const { key } = (await keys("POST", "", { body: { name: "cloud" } })).j;
assert.match(key, KEY_FORM);
eq([key.startsWith(KEY_PREFIX), hide("my key is " + key).text], [true, "my key is [key]"], "a key starts with its prefix, and one pasted into a conversation is hidden");
const stored = JSON.stringify(env.DB.db.prepare("SELECT * FROM upload_keys").all());
eq([stored.includes(key), (await keys("GET")).j.keys.map((k) => [k.name, k.scope, k.used]), (await keys("GET", "", { member: "blair" })).j.keys], [false, [["cloud", "ailog", 0]], []], "D1 has only its hash; the list shows the name to its owner");
/** Through the gate, as from outside: no cookie, no Origin. */
const viaGate = async (p, method, auth, body) => {
  const ctx = { request: new Request("https://x.test" + p, { method, headers: auth ? { Authorization: "Bearer " + auth } : {}, body: body && JSON.stringify(body) }), env: { ...env, GOOGLE_CLIENT_ID: "x", ALLOWED_EMAILS: "alex@example.edu=alex" }, data: {} };
  ctx.next = async () => (p === "/api/ailog" ? up.onRequestPost(ctx) : new Response("open", { status: 299 }));
  const res = await gate.onRequest(ctx);
  return { status: res.status, j: await res.json().catch(() => null) };
};
const TH = SOURCES[0].thread, note = (s, text, extra = {}) => ({ k: rowKey(at(s), "m" + s), at: at(s), by: "ai", text, ...extra });
const auto = (messages, extra = {}) => ({ format: FORMAT, tool: "claude-code", kind: "project", thread: TH, title: "", state: "working", messages, ...extra });
const ko = (await keys("POST", "", { member: "blair", body: { name: "other", kinds: ["runs", "admin"] } })).j.key;
UPLOAD["/api/other"] = "runs"; // another kind of record, as a site with more of them adds it
eq([(await keys("GET", "", { member: "blair" })).j.keys[0].scope, (await viaGate("/api/other", "POST", ko, {})).status, (await viaGate("/api/other", "POST", key, {})).status], ["ailog", 401, 401], "unknown kinds are dropped (then the key adds conversations), and a key opens only the addresses of its kinds");
delete UPLOAD["/api/other"];
await keys("DELETE", "?id=" + (await keys("GET", "", { member: "blair" })).j.keys[0].id, { member: "blair" });
r = await viaGate("/api/ailog", "POST", key, auto([note(1, "one")], { session: "session_01AAAAAAAAAA" }));
eq([r.status, r.j], [200, { item: { id: SOURCES[0].id, count: 1 }, changed: true }], "a key adds to a listed thread without signing in");
eq((await viaGate("/api/ailog", "POST", key, auto([note(1, "one")]))).j.changed, false, "the same again: nothing changed");
eq([(await viaGate("/api/ailog", "POST", KEY_PREFIX + "a".repeat(40), auto([note(1, "x")]))).status, (await viaGate("/api/ailog", "POST", "", auto([note(1, "x")]))).status, (await viaGate("/api/ailog", "GET", key)).status], [401, 401, 401], "a wrong key, no key, or reading → 401");
eq([(await viaGate("/api/conversations", "GET", key)).status, (await viaGate("/api/conversations?id=x1", "DELETE", key)).status, (await viaGate("/data/team.json", "GET", key)).status], [401, 401, 401], "the key opens nothing else");
eq([(await viaGate("/api/ailog", "POST", key, auto([note(1, "x")], { thread: "cmsg_notlisted" }))).status, (await viaGate("/api/ailog", "POST", key, { ...auto([note(1, "x")]), thread: undefined, id: SOURCES[0].id })).status], [403, 403], "a thread of a listed member that is not on the list → 403, also under a listed name");
const kc = (await keys("POST", "", { member: "casey", body: { name: "Mac" } })).j.key;
eq((await viaGate("/api/ailog", "POST", kc, auto([note(1, "x")]))).status, 403, "another member's key cannot add to this thread");
await viaGate("/api/ailog", "POST", kc, { ...one, member: "alex" });
eq((await call("GET", "?member=casey&id=0199-abc")).j.member, "casey", "a key adds to its own member's conversations only");
await viaGate("/api/ailog", "POST", kc, { ...one, messages: one.messages.slice(0, 1), keep: [] });
eq((await call("GET", "?member=casey&id=0199-abc")).j.count, 3, "a key cannot take messages away");
await call("DELETE", "?id=0199-abc", { member: "casey" });
eq((await viaGate("/api/ailog", "POST", kc, one)).status, 410, "deleted on the site: an automatic upload does not bring it back");
await viaGate("/api/ailog", "POST", key, auto([note(2, "links [a](#" + SOURCES[1].thread + ") [b](#cmsg_x) [c](/mnt/project-files/a.md)"), { k: rowKey(at(3), "n"), at: at(3), type: "note", dir: "in", who: "thread", text: "here it is", via: "session_01AAAAAAAAAA" }]));
r = (await call("GET", `?member=alex&id=${SOURCES[0].id}`)).j;
eq([r.messages[1].text, r.messages[2].conv, r.messages[2].via, r.session], [`links [a](#ai/alex/${SOURCES[1].id}) b c`, `alex/${SOURCES[0].id}`, undefined, undefined], "links go to the site's own pages; session ids are not given out");

/* ---------- 7. the upload script: tools/ailog_push.mjs, against this server ---------- */
section("Upload script");
{
  const srv = http.createServer(async (q, a) => { let b = ""; for await (const c of q) b += c; const x = await viaGate(q.url, q.method, (q.headers.authorization || "").slice(7), b ? JSON.parse(b) : undefined); a.writeHead(x.status, { "Content-Type": "application/json" }).end(JSON.stringify(x.j)); });
  await new Promise((res) => srv.listen(0, "127.0.0.1", res));
  const home = path.join(tmp, "push-home"), self = path.join(REPO, "tools", "ailog_push.mjs");
  fs.mkdirSync(home, { recursive: true });
  const kb = (await keys("POST", "", { member: "casey", body: { name: "PC" } })).j.key;
  const base = { PATH: process.env.PATH, HOME: home, USERPROFILE: home, AILOG_DIR: path.join(home, "cfg"), AILOG_OUT: path.join(home, "out"), AILOG_SITE: `http://127.0.0.1:${srv.address().port}` };
  const run = (args, extra = {}) => new Promise((done) => execFile(process.execPath, [self, ...args], { env: { ...base, ...extra }, encoding: "utf8" }, (e, out, err) => done({ code: e ? e.code : 0, out: out + err })));
  const dir = path.join(home, ".codex", "sessions"), rec = (id, cwd, list) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, `rollout-${id}.jsonl`), jsonl([meta({ id, cwd }), ...list])); };
  const said = MASK_CONTACTS ? /email addresses and phone numbers are hidden[\s\S]*이메일 주소와 전화번호는 가려집니다[\s\S]*Nothing is switched on yet/ : /Email addresses and phone numbers are NOT hidden[\s\S]*이메일과 전화번호는 가려지지 않고[\s\S]*Nothing is switched on yet/;
  let x = await run(["on", "--tool", "codex"]);
  assert.match(x.out, said);
  eq([x.code, fs.existsSync(path.join(home, "cfg")), (await run(["run"])).code], [0, false, 1], "without a yes: the member is told what goes up, contacts included, and nothing is switched on");
  x = await run(["on", "--tool", "codex", "--agreed", "--from", "2020-01-01"], { AILOG_KEY: kb }); // the files are written today, the made-up messages may lie ahead
  const hooks = JSON.parse(fs.readFileSync(path.join(home, ".codex", "hooks.json"), "utf8"));
  eq([x.code, /ailog_push\.mjs" hook codex$/.test(hooks.hooks.Stop[0].hooks[0].command), JSON.stringify(hooks).includes(kb), x.out.includes(kb)], [0, true, false, false], "on: a Stop hook without the key in it");
  if (process.platform !== "win32") eq(fs.statSync(path.join(home, "cfg", "config.json")).mode & 0o777, 0o600, "only the member can read the file with the key");
  // without a hook: the printed lines, run against a made-up crontab that still has the hourly line of an older version
  x = await run(["on", "--tool", "codex", "--no-hook", "--agreed"], { AILOG_KEY: kb, AILOG_DIR: path.join(home, "cfg2") });
  const lines = x.out.split("\n").filter((l) => l.startsWith("  ")).map((l) => l.trim());
  eq([x.code, /To send every 30 minutes/.test(x.out), lines.length], [0, true, 2], "on --no-hook: one line that adds the job, one that removes it");
  if (process.platform === "win32") assert.match(lines[0], /^schtasks \/Create \/F \/SC MINUTE \/MO 30 /);
  else {
    const tab = path.join(home, "crontab.txt"), other = "0 9 * * 1 /usr/bin/true";
    // a shell function in the command's place, so this computer's own crontab is never touched
    const fake = `crontab() { if [ "$1" = -l ]; then cat "${tab}"; else new=$(cat); printf '%s\\n' "$new" > "${tab}"; fi; }\n`;
    fs.writeFileSync(tab, `${other}\n7 * * * * "${process.execPath}" "${self}" run >/dev/null 2>&1\n`);
    const sh = (line) => new Promise((done) => execFile("/bin/sh", ["-c", fake + line], { env: base }, () => done(fs.readFileSync(tab, "utf8").trim().split("\n"))));
    const job = `7,37 * * * * "${process.execPath}" "${self}" run >/dev/null 2>&1`;
    eq([await sh(lines[0]), await sh(lines[0])], [[other, job], [other, job]], "every 30 minutes; the hourly line of before is replaced, a second time adds nothing, other jobs stay");
    eq(await sh(lines[1]), [other], "and the other line removes it");
  }
  rec("a1", REPO, [item(1, "user", "Sum up the bench notes"), item(2, "assistant", `Saved in ${home}/x.md, ${SK}`)]);
  rec("b1", "/somewhere/else", [item(1, "user", "another course"), item(2, "assistant", "Sure")]);
  rec("c1", REPO, [item(1, "user", "leave this out #no-log"), item(2, "assistant", "Sure")]);
  rec("d1", path.join(REPO, "code"), [item(1, "user", "a folder inside"), item(2, "assistant", "Sure")]);
  eq((await run(["run", "--dry"])).out.trim().split("\n").at(-1), "4 new messages, nothing sent", "--dry shows what would go up");
  eq((await run(["run"])).out.trim(), "4 new messages sent", "only conversations of this folder, without #no-log");
  const seen = async (id) => (await call("GET", `?member=casey&id=${id}`)).j;
  eq([(await seen("a1")).messages.map((m) => m.text), (await seen("b1")).error, (await seen("c1")).error, (await seen("d1")).count], [["Sum up the bench notes", "Saved in ~/x.md, [key]"], "none", "none", 2], "they are on the site; the home folder is ~ and the key hidden");
  eq((await run(["run"])).out.trim(), "0 new messages sent", "nothing new → nothing sent");
  rec("a1", REPO, [item(1, "user", "Sum up the bench notes"), item(2, "assistant", `Saved in ${home}/x.md, ${SK}`), item(3, "user", "as a table")]);
  eq([(await run(["run"])).out.trim(), (await seen("a1")).count], ["1 new messages sent", 3], "one new message → one message sent");
  fs.unlinkSync(path.join(home, "cfg", "state.json"));
  await run(["run"]);
  eq((await seen("a1")).count, 3, "a lost memory of what was sent makes no doubles");
  await call("DELETE", "?id=a1", { member: "casey" });
  rec("a1", REPO, [item(1, "user", "Sum up the bench notes"), item(4, "user", "more")]);
  await run(["run"]);
  eq([(await seen("a1")).error, /not sent: a1 \(deleted on the site\)/.test((await run(["status"])).out)], ["none", true], "deleted on the site → never sent again");
  const t0 = Date.now(), hk = await run(["hook", "codex"], { AILOG_SITE: "http://127.0.0.1:9" });
  eq([hk.code, hk.out, Date.now() - t0 < 2000], [0, "", true], "the hook returns at once and says nothing, also when the site is away");
  try { process.kill(Number(fs.readFileSync(path.join(home, "cfg", "lock"), "utf8"))); } catch (e) { /* it may not have started yet */ }
  x = await run(["off"]);
  eq([x.code, fs.existsSync(path.join(home, "cfg", "config.json")), fs.readFileSync(path.join(home, ".codex", "hooks.json"), "utf8").trim(), (await run(["hook", "codex"])).code], [0, false, "{}", 0], "off: the hook and the key are gone");
  fs.rmSync(path.join(home, "cfg", "lock"), { force: true });
  const user = path.join(home, ".claude", "settings.json");
  fs.mkdirSync(path.dirname(user), { recursive: true });
  fs.writeFileSync(user, JSON.stringify({ model: "x", hooks: { Stop: [{ hooks: [{ type: "command", command: "other" }] }] } }));
  const codes = [(await run(["on", "--tool", "cloud"])).code, (await run(["on", "--tool", "cloud", "--agreed"], { CLAUDE_CODE_REMOTE: "true" })).code, (await run(["on", "--tool", "cloud", "--agreed"], { CLAUDE_CODE_REMOTE: "true" })).code];
  const us = JSON.parse(fs.readFileSync(user, "utf8"));
  eq([codes, us.model, us.hooks.Stop.map((g) => /hook cloud$|^other$/.exec(g.hooks[0].command)?.[0]), us.hooks.SessionStart.length], [[1, 0, 0], "x", ["other", "hook cloud"], 1], "a cloud thread: one hook each for answer and start in the user settings, what was there stays; elsewhere it refuses");
  await run(["off"]);
  eq(JSON.parse(fs.readFileSync(user, "utf8")), { model: "x", hooks: { Stop: [{ hooks: [{ type: "command", command: "other" }] }] } }, "off: only our hooks go");
  // a thread of a teammate's Claude project in the cloud
  const TT = "cmsg_01BlairProjectThreadAbCdEfGh", tdir = path.join(home, ".claude", "projects", "-home-user"), cloud = { CLAUDE_CODE_REMOTE: "true", AILOG_KEY: kb };
  const wake = (id, s, text) => ({ type: "user", timestamp: at(s), message: { content: `<wake reason="mention"><project id="chan_x" name="Heat flow in a rod" type="project"><thread ts="${TT}"><message trigger="true" from="human" trust="principal" id="${id}" sent-at="${at(s)}">${text}</message></thread></project></wake>` } });
  const thread = (list) => { fs.mkdirSync(tdir, { recursive: true }); fs.writeFileSync(path.join(tdir, "s1.jsonl"), jsonl(list)); };
  const first = wake("cmsg_h1", 1, "Sum up the sleeve tests"), start = [first];
  first.message.content = 'Thread title: "Sleeve tests"\n\n' + first.message.content;
  thread(start);
  fs.rmSync(path.join(home, "cfg"), { recursive: true, force: true });
  x = await run(["on", "--tool", "cloud"], cloud);
  eq([x.code, said.test(x.out), JSON.parse(fs.readFileSync(user, "utf8")).hooks.Stop.length], [0, true, 1], "a teammate's cloud thread: first the text, nothing is switched on");
  x = await run(["on", "--tool", "cloud", "--agreed"], cloud);
  const tid = TT.toLowerCase(), th = await seen(tid);
  eq([x.code, /1 new messages sent/.test(x.out), th.kind, th.project, th.title, th.messages.map((m) => m.text)], [0, true, "project", "Heat flow in a rod", "Sleeve tests", ["Sum up the sleeve tests"]], "after the yes the thread is on the site under their name, without a list and a deploy");
  thread([...start, wake("cmsg_h2", 5, "leave this out from here #no-log")]);
  eq([(await run(["run", "cloud"], cloud)).out.trim(), (await seen(tid)).count], ["0 new messages sent", 1], "#no-log holds in a thread too");
  thread([{ type: "user", timestamp: at(0), message: { content: `<wake><thread ts="${TH.slice(0, 29)}notOnTheList"><message from="human" trust="principal" id="cmsg_h9">x</message></thread></wake>` } }]);
  x = await run(["on", "--tool", "cloud", "--agreed"], cloud);
  eq([x.code, /not on the list/.test(x.out)], [1, true], "a thread of a listed member that is not on the list: nothing is switched on or sent");
  fs.rmSync(tdir, { recursive: true });
  await run(["off"]);
  fs.mkdirSync(path.join(home, "cfg"), { recursive: true });
  fs.writeFileSync(path.join(home, "cfg", "lock"), String(process.pid));
  const locked = (await run(["run"], {})).out;
  fs.utimesSync(path.join(home, "cfg", "lock"), new Date(Date.now() - 180e3), new Date(Date.now() - 180e3));
  await run(["on", "--tool", "codex", "--agreed"], { AILOG_KEY: kb });
  eq([/not switched on/.test(locked), /[0-9]+ new messages sent/.test((await run(["run"])).out)], [true, true], "a lock left by a stopped machine does not block for ever");
  await run(["off"]);
  srv.close();
  await new Promise((res) => setTimeout(res, 300));
  try { process.kill(Number(fs.readFileSync(path.join(home, "cfg", "lock"), "utf8"))); } catch (e) { /* not running */ }
}

section("Limits");
env.DB.db.prepare("INSERT INTO ai_usage (day, n) VALUES (?, ?) ON CONFLICT (day) DO UPDATE SET n = excluded.n").run(new Date().toISOString().slice(0, 10), DAY_ROWS);
eq((await viaGate("/api/ailog", "POST", key, auto([note(9, "late")]))).status, 429, "over the day's limit → 429");
const [k1] = (await keys("GET")).j.keys;
eq([k1.used > 0, (await keys("DELETE", "?id=" + k1.id, { member: "blair" })).status, (await keys("DELETE", "?id=" + k1.id)).status, (await viaGate("/api/ailog", "POST", key, auto([note(1, "x")]))).status], [true, 404, 200, 401], "the owner turns a key off and it stops at once");
for (let i = 0; i < MAX_KEYS; i++) await keys("POST", "", { body: {} });
eq((await keys("POST", "", { body: {} })).status, 409, `more than ${MAX_KEYS} keys → 409`);
for (let i = 0; i < MAX_ITEMS; i++) env.DB.db.prepare("INSERT INTO ai_conversations VALUES ('blair', ?, '{}', 0)").run("n" + i);
eq((await call("PUT", "", { body: { ...one, id: "n-new" } })).status, 409, `more than ${MAX_ITEMS} → 409`);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n✓ all ${pass} AI log tests passed`);
