// Sends new messages of AI conversations to the site's "AI log" tab by itself. It calls no AI, so it costs no tokens,
// and nothing is deployed. The guide for people and assistants: conversations/FOR-LLM.md.
//
//   node tools/ailog_push.mjs on --tool claude-code|codex|gemini-cli [--from 2027-01-04] [--no-hook]    switch it on (asks for a yes first)
//   node tools/ailog_push.mjs status         what is on, what went up last, the last error
//   node tools/ailog_push.mjs run [--dry]    send what is new now (without a hook: every 30 minutes, `on --no-hook` prints how)
//   node tools/ailog_push.mjs off            switch it off and forget the key
//   node tools/ailog_push.mjs hook <tool>    what the hook runs; returns at once
//
// What it sends: conversations held in this repository's folder that began after it was switched on, only what the
// person typed and what the tool answered (site/js/ailog-parse.js). A conversation in which the person wrote #no-log
// never goes up; a conversation deleted on the site is not sent again. Keys and passwords are hidden, and contacts
// when MASK_CONTACTS is on in site/js/ailog-parse.js.
// When: a conversation goes up when it has been quiet for three minutes, and every 30 minutes while it goes on.
// Threads of a Claude project in the cloud (hook cloud, tools/ailog_cloud.sh): tools/ailog_read.mjs reads them, and the
// key is a network secret of the environment that this script never sees. Of a member listed in conversations/sources.js
// the server takes only the threads listed there; every other member says yes in each thread.
// Needs Node 18 or later, no packages. It writes only to ~/.config/<APP> and the tool's own hook file.
// For tests: AILOG_SITE (the site's address), AILOG_DIR (instead of ~/.config/<APP>), AILOG_KEY (the key, instead of the clipboard).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { readRecord, posts, tag, TOOLS, FORMAT, KEY_PREFIX, MASK_CONTACTS } from "../site/js/ailog-parse.js";
import { readThread, THREAD_MARK } from "./ailog_read.mjs";
import sources from "../conversations/sources.js";

const APP = "{{PAGES_PROJECT}}-ai-log"; // the folder names on the member's computer, and the name of the scheduled task
const SELF = fileURLToPath(import.meta.url), REPO = path.resolve(path.dirname(SELF), "..");
const HOME = os.homedir(), DIR = process.env.AILOG_DIR || path.join(HOME, ".config", APP);
const OUT = process.env.AILOG_OUT || path.join(HOME, APP); // tools/ailog_export.mjs: what the member chose by hand
const SITE = process.env.AILOG_SITE || "{{SITE_ORIGIN}}";
const EVERY = 30 * 60e3; // while a conversation goes on
const KEY = new RegExp(`^${KEY_PREFIX}[A-Za-z0-9]{40}$`);
const TOOL = { // where a tool keeps its records, and which hook runs after an answer
  "claude-code": { places: [path.join(process.env.CLAUDE_CONFIG_DIR || path.join(HOME, ".claude"), "projects")], file: path.join(REPO, ".claude", "settings.local.json"), event: "Stop", timeout: 10 },
  codex: { places: ["sessions", "archived_sessions"].map((d) => path.join(process.env.CODEX_HOME || path.join(HOME, ".codex"), d)), file: path.join(process.env.CODEX_HOME || path.join(HOME, ".codex"), "hooks.json"), event: "Stop", timeout: 10 },
  "gemini-cli": { places: [path.join(HOME, ".gemini", "tmp")], file: path.join(REPO, ".gemini", "settings.json"), event: "AfterAgent", timeout: 10000 }, // Gemini counts milliseconds
  cloud: { places: [], file: path.join(HOME, ".claude", "settings.json"), event: "Stop", also: "SessionStart", timeout: 10 }, // a project thread reads only the user settings; its records are Claude Code's
};
const PRIVATE_MARK = /(^|\s)#no-log\b/i;

const read = (f, or = {}) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return or; } };
const write = (f, v, mode) => { fs.mkdirSync(path.dirname(f), { recursive: true }); const t = `${f}.${process.pid}`; fs.writeFileSync(t, JSON.stringify(v, null, 1) + "\n", mode ? { mode } : {}); fs.renameSync(t, f); };
const CONFIG = path.join(DIR, "config.json"), STATE = path.join(DIR, "state.json"), LOCK = path.join(DIR, "lock");
const stop = (s) => { console.error(s); process.exit(1); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const same = (p) => { let r = path.resolve(p); try { r = fs.realpathSync(r); } catch (e) { /* gone: compare as written */ } return process.platform === "linux" ? r : r.toLowerCase(); };
const inRepo = (cwd) => { if (!cwd) return false; const a = same(cwd), b = same(REPO); return a === b || a.startsWith(b + path.sep); };

/* ---------- what there is to send ---------- */
function* records(dir) {
  let list = [];
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
  for (const d of list) {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) { if (d.name !== "subagents") yield* records(p); }
    else if (/\.jsonl$/.test(d.name) ? !d.name.startsWith("agent-") : /^session-.*\.json$/.test(d.name)) yield p;
  }
}
// Gemini CLI writes no folder into its records; it keeps it in a file beside them
const geminiRoot = (f) => { try { return fs.readFileSync(path.join(f.split(`${path.sep}chats${path.sep}`)[0], ".project_root"), "utf8").trim(); } catch (e) { return ""; } };

const noLog = (r) => r.messages.some((m) => m.by === "user" && PRIVATE_MARK.test(m.text));
const listed = (thread) => sources.some((x) => x.thread === thread);
/** A thread of a listed member's project (its id starts like a listed one's) that is not on the list. The server checks it too. */
const unlisted = (thread) => !listed(thread) && sources.some((x) => x.thread.slice(0, 29) === thread.slice(0, 29));
/** The conversations of one record that may go up. */
function mine(file, conf) {
  const text = fs.readFileSync(file, "utf8");
  if (conf.cloud) {
    const r = readThread(text);
    if (r.thread) return unlisted(r.thread) || !r.messages.length || noLog(r) ? [] : [{ name: r.thread, conv: { format: FORMAT, tool: "claude-code", kind: "project", thread: r.thread, project: r.project, title: r.title, state: r.state, session: (process.env.CLAUDE_CODE_REMOTE_SESSION_ID || "").replace(/^cse_/, "session_"), messages: r.messages } }];
    // a cloud session outside a project is an ordinary Claude Code chat
    return text.includes(THREAD_MARK) ? [] : readRecord(text, path.basename(file)).filter((x) => !noLog(x)).map((x) => ({ name: x.id, conv: { ...x, messages: x.messages.map((m) => ({ ...m, text: plain(m.text) })) } }));
  }
  const left = read(path.join(OUT, "choices.json")); // titles and left-out messages of tools/ailog_export.mjs
  return readRecord(text, path.basename(file)).filter((r) => inRepo(r.cwd || geminiRoot(file)) && r.messages[0].at >= conf.since && !noLog(r))
    .map((r) => ({ name: r.id, conv: { ...r, title: left[r.id]?.title || r.title, messages: r.messages.filter((m) => !(left[r.id]?.drop || []).includes(m.at)).map((m) => ({ ...m, text: plain(m.text) })) } }));
}
/** The person's folder is written as ~, so an account name never leaves the computer. */
const home = new RegExp(HOME.split(/[\\/]+/).filter(Boolean).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[\\\\/]+").replace(/^/, "[\\\\/]?"), "gi");
const plain = (s) => s.replace(home, "~").replace(/([\\/](?:Users|home)[\\/]+)[^\\/\s"'`)]+/g, "$1…");

/* ---------- sending ---------- */
async function post(body, conf) {
  const res = await fetch(SITE + "/api/ailog", { method: "POST", headers: { "Content-Type": "application/json", ...(conf.key ? { Authorization: "Bearer " + conf.key } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(15e3) });
  const j = await res.json().catch(() => ({}));
  return { status: res.status, why: j.message || "" };
}
/** Every record changed since the last time → how many messages went up. An error is kept for `status`. */
async function sweep(conf, { dry = false } = {}) {
  const state = read(STATE, {});
  state.files ||= {}; state.sent ||= {};
  let sent = 0, error = "";
  for (const t of conf.tools) for (const f of TOOL[t].places.flatMap((d) => [...records(d)])) {
    const m = fs.statSync(f).mtimeMs;
    if (state.files[f] === m || m < Date.parse(conf.since)) continue;
    let ok = true;
    for (const { name, conv } of mine(f, conf)) {
      const had = (state.sent[name] ||= {});
      if (had.off) continue;
      // only what the server does not have yet: a message is known by its key and a tag of its content
      const fresh = posts(conv).all.filter((x) => had[x.k] !== tag(JSON.stringify(x))), st = `${conv.title}|${conv.state}`;
      if (!fresh.length && had.head === st) continue;
      if (dry) { console.log(`${TOOLS[conv.tool]}  ${conv.title || name}: ${fresh.length} new messages`); sent += fresh.length; ok = false; continue; }
      for (const body of posts({ ...conv, messages: fresh.length ? fresh : [conv.messages.at(-1)] }).bodies) {
        const r = await post(body, conf).catch((e) => ({ status: 0, why: String((e.cause && e.cause.code) || e.name) }));
        if (r.status === 410) { state.sent[name] = { off: "deleted on the site" }; break; }
        if (r.status === 403) { state.sent[name] = { off: r.why }; break; }
        if (r.status !== 200) { ok = false; error = `${r.status || "no answer"}: ${r.why}`; break; }
        for (const x of body.messages) had[x.k] = tag(JSON.stringify(x));
        sent += body.messages.length;
      }
      if (ok && !had.off) had.head = st;
    }
    if (ok) state.files[f] = m;
    if (error) break;
  }
  if (!dry) { state.last = new Date().toISOString(); state.error = error; if (sent) state.wrote = { at: state.last, n: sent }; write(STATE, state); }
  return { sent, error };
}

/* ---------- one sender at a time ---------- */
function lock() {
  const pid = Number(read(LOCK, 0)), old = pid && Date.now() - fs.statSync(LOCK).mtimeMs > 2 * 60e3; // a number may belong to another program after a restart
  if (pid && pid !== process.pid && !old) { try { process.kill(pid, 0); return false; } catch (e) { /* it ended without clearing up */ } }
  write(LOCK, process.pid);
  return Number(read(LOCK, 0)) === process.pid;
}
const unlock = () => { try { if (Number(read(LOCK, 0)) === process.pid) fs.unlinkSync(LOCK); } catch (e) { /* already gone */ } };
const newest = (conf) => Math.max(0, ...conf.tools.flatMap((t) => TOOL[t].places.flatMap((d) => [...records(d)])).map((f) => { try { return fs.statSync(f).mtimeMs; } catch (e) { return 0; } }));

/** Runs beside the tool after an answer: waits until it is quiet, or half an hour has passed, and sends.
 *  A cloud thread's machine stops about a minute after the answer, so there it sends at once; what fails goes up at the next start. */
async function watch(conf) {
  if (!lock()) return;
  if (conf.cloud) {
    try { for (let i = 0; i < 4; i++) { await sleep(3e3); if (!(await sweep(conf)).error) return; } } finally { unlock(); }
    return;
  }
  const quiet = 3 * 60e3, end = Date.now() + 12 * 3600e3;
  try {
    for (let tries = 0; Date.now() < end;) {
      const calm = Date.now() - newest(conf) >= quiet;
      if (calm || Date.now() - Date.parse(read(STATE, {}).last || 0) >= EVERY) {
        const r = await sweep(conf);
        if (r.error && ++tries > 3) return; // the next answer starts another try
        if (calm && !r.error) return;
      }
      await sleep(15e3);
      write(LOCK, process.pid); // still here
    }
  } finally { unlock(); }
}

/* ---------- commands ---------- */
const [cmd, ...rest] = process.argv.slice(2);
const flag = (f) => { const i = rest.indexOf(f); return i < 0 ? "" : rest[i + 1] && !rest[i + 1].startsWith("--") ? rest[i + 1] : "yes"; };
const config = () => {
  if (rest[0] === "cloud") return { cloud: true, key: process.env.AILOG_KEY || "", tools: ["claude-code"], since: "1970-01-01T00:00:00.000Z" }; // a thread goes up whole
  const c = read(CONFIG, null);
  return c && c.key && Array.isArray(c.tools) && c.tools.length ? c : null;
};
const slash = (p) => p.replace(/\\/g, "/"); // Windows: the hook may run in Git Bash
const hookLine = (tool) => `"${slash(process.execPath)}" "${slash(SELF)}" hook ${tool}`;
// every 30 minutes from the computer's own clock, for a tool without hooks: [the line that adds it, the line that removes it].
// Adding it again replaces any older line of this script (an earlier version ran once an hour).
const byClock = () => process.platform === "win32"
  ? [`schtasks /Create /F /SC MINUTE /MO 30 /TN "${APP}" /TR "\\"${process.execPath}\\" \\"${SELF}\\" run"`, `schtasks /Delete /F /TN "${APP}"`]
  : [`(crontab -l 2>/dev/null | grep -v ailog_push.mjs; echo '7,37 * * * * "${process.execPath}" "${SELF}" run >/dev/null 2>&1') | crontab -`, "crontab -l | grep -v ailog_push.mjs | crontab -"];
const isOurs = (g) => JSON.stringify(g).includes("ailog_push.mjs");

function clipboard() {
  const ways = process.platform === "darwin" ? [["pbpaste", []]] : process.platform === "win32" ? [["powershell", ["-NoProfile", "-Command", "Get-Clipboard"]]] : [["wl-paste", ["-n"]], ["xclip", ["-o", "-selection", "clipboard"]]];
  for (const [c, a] of ways) try { return execFileSync(c, a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch (e) { /* the next way */ }
  return "";
}

// What the member reads before saying yes, in English and then in Korean (the source site's team read both). The assistant
// shows it word for word. A team without Korean readers sets KOREAN to false and gets the English text alone.
const KOREAN = true;
const HIDDEN = MASK_CONTACTS
  ? ["- Keys, tokens, passwords, email addresses and phone numbers are hidden.", "- 키, 토큰, 비밀번호, 이메일 주소와 전화번호는 가려집니다."]
  : ["- Keys, tokens and passwords are hidden. Email addresses and phone numbers are NOT hidden: they are shown as they were written.", "- 키, 토큰, 비밀번호는 가려집니다. 이메일과 전화번호는 가려지지 않고 그대로 보입니다."];
const SAY = `Turning on automatic upload:
- Only conversations held in this repository's folder go up to the site's AI log, starting with those begun after it is switched on. Only the signed-in members of the site can see them.
- What goes up: what you typed and what the AI answered. What does not: file contents, command output, the AI's reasoning.
${HIDDEN[0]}
- Write #no-log in a conversation that must not go up. From then on nothing of it goes up. A part that is up already can be deleted on the site, and a deleted conversation never comes back.
- Off: node tools/ailog_push.mjs off
` + (!KOREAN ? "" : `
자동 올리기를 켜면:
- 이 저장소 폴더에서 나눈 대화만, 켠 뒤에 새로 시작한 대화부터 사이트의 AI log에 올라갑니다. 로그인한 팀원만 볼 수 있습니다.
- 올라가는 것: 내가 쓴 글과 AI의 답. 올라가지 않는 것: 파일 내용, 명령 실행 결과, AI의 생각 과정.
${HIDDEN[1]}
- 올리고 싶지 않은 대화에는 #no-log 라고 쓰세요. 그때부터 아무것도 올라가지 않습니다. 이미 올라간 부분은 사이트에서 지우면 되고, 지운 대화는 다시 올라오지 않습니다.
- 끄기: node tools/ailog_push.mjs off
`);

const SAY_CLOUD = `Turning on automatic upload in this thread:
- This thread goes up to the site's AI log from its first message, and after every answer its new messages. Only the signed-in members of the site can see it.
- What goes up: what you typed, the AI's answers, checklists, messages between threads. What does not: file contents, command output, the AI's reasoning.
${HIDDEN[0]}
- Write #no-log in this thread to keep it off. From then on nothing of it goes up. A part that is up already can be deleted on the site, and a deleted conversation never comes back.
- Off: write "switch off the AI log upload" in this thread, or delete the upload key on the site.
` + (!KOREAN ? "" : `
이 스레드에서 자동 올리기를 켜면:
- 이 스레드의 대화가 처음부터 전부, 그리고 앞으로의 답변마다 새 메시지가 사이트의 AI log에 올라갑니다. 로그인한 팀원만 볼 수 있습니다.
- 올라가는 것: 내가 쓴 글, AI의 답, 체크리스트, 스레드끼리 주고받은 메시지. 올라가지 않는 것: 파일 내용, 명령 실행 결과, AI의 생각 과정.
${HIDDEN[1]}
- 이 스레드를 올리고 싶지 않으면 #no-log 라고 쓰세요. 그때부터 아무것도 올라가지 않습니다. 이미 올라간 부분은 사이트에서 지우면 되고, 지운 대화는 다시 올라오지 않습니다.
- 끄기: 이 스레드에 "AI log 올리기 꺼 줘"라고 쓰거나, 사이트에서 업로드 키를 지웁니다.
`);
/** Node's fetch in a cloud container: through the network's proxy, which adds the key. */
const cloudEnv = () => ({ ...process.env, NODE_USE_ENV_PROXY: "1", NODE_NO_WARNINGS: "1", ...(!process.env.NODE_EXTRA_CA_CERTS && process.env.SSL_CERT_FILE ? { NODE_EXTRA_CA_CERTS: process.env.SSL_CERT_FILE } : {}) });

if (cmd === "hook") {
  // The tool waits for this, so it only starts the sender and leaves. Whatever goes wrong here must not reach the tool.
  try {
    const conf = config();
    if (conf && (conf.cloud || conf.tools.includes(rest[0]))) {
      spawn(process.execPath, [SELF, "watch", ...rest], { detached: true, stdio: "ignore", env: conf.cloud ? cloudEnv() : { ...process.env, NODE_USE_ENV_PROXY: "1" }, cwd: HOME, windowsHide: true }).unref();
    }
  } catch (e) { /* nothing to tell */ }
  process.exit(0);
} else if (cmd === "watch") {
  const conf = config();
  if (conf) await watch(conf);
} else if (cmd === "run") {
  const conf = config() || stop("not switched on: node tools/ailog_push.mjs on --tool <tool>");
  if (conf.cloud && process.env.CLAUDE_CODE_REMOTE === "true" && process.env.NODE_USE_ENV_PROXY !== "1") process.exit(spawnSync(process.execPath, [SELF, ...process.argv.slice(2)], { stdio: "inherit", env: cloudEnv() }).status ?? 1);
  if (rest.includes("--dry")) { const r = await sweep(conf, { dry: true }); console.log(`${r.sent} new messages, nothing sent`); process.exit(0); }
  if (!lock()) stop("another upload is running");
  const r = await sweep(conf).finally(unlock);
  if (r.error) stop(`stopped after ${r.sent} messages: ${r.error}${conf.cloud && /^(401|no answer)/.test(r.error) ? "\nThe upload key is not saved as a network secret of this environment yet: conversations/FOR-LLM.md, section F." : ""}`);
  console.log(`${r.sent} new messages sent`);
} else if (cmd === "on") {
  const tool = flag("--tool");
  if (!TOOL[tool]) stop("--tool claude-code | codex | gemini-cli");
  const cloud = tool === "cloud"; // no key here: the network adds it
  if (cloud) {
    if (process.env.CLAUDE_CODE_REMOTE !== "true") stop("only in a cloud thread (tools/ailog_cloud.sh)");
    const threads = TOOL["claude-code"].places.flatMap((d) => [...records(d)]).map((f) => readThread(fs.readFileSync(f, "utf8")).thread).filter(Boolean);
    if (threads.some(unlisted)) stop("This thread is not on the list of shared threads (conversations/sources.js). The member whose list it is decides what is on it.");
    if (!rest.includes("--agreed") && !threads.some(listed)) { // the listed ones were chosen by their member already
      console.log(SAY_CLOUD + "\nNothing is switched on yet. Show the member the lines above. When they agree, run the same line again, now ending in: | sh -s -- --agreed   (conversations/FOR-LLM.md, section F)");
      process.exit(0);
    }
  }
  const { file, event, also, timeout } = TOOL[tool];
  if (!cloud) {
    if (!rest.includes("--agreed")) {
      console.log(SAY + `\nNothing is switched on yet. Show the member the lines above. When they agree:\n1. The member opens ${SITE}/#ai, then "Add conversations" → "Automatic" → "Copy a new key".\n2. Run this right after: node tools/ailog_push.mjs on --tool ${tool} --agreed`);
      process.exit(0);
    }
    const c = read(CONFIG, {});
    const key = [process.env.AILOG_KEY || "", c.key ? "" : clipboard(), c.key || ""].find((k) => KEY.test(k));
    if (!key) stop(`No upload key on the clipboard. The member presses "Copy a new key" at ${SITE}/#ai → Add conversations → Automatic, then run this again. Never type or paste the key into a chat.`);
    const from = flag("--from");
    if (from && !/^\d{4}-\d\d-\d\d$/.test(from)) stop("--from 2027-01-04");
    // --from: midnight of that day on this computer's clock
    write(CONFIG, { key, since: from ? new Date(from + "T00:00:00").toISOString() : c.since || new Date().toISOString(), tools: [...new Set([...(c.tools || []), tool])] }, 0o600);
    if (rest.includes("--no-hook") || !file) {
      const [add, del] = byClock();
      console.log(`On for ${TOOLS[tool]}, without a hook. To send every 30 minutes, run:\n  ${add}\nTo stop that later:\n  ${del}\nSend once now: node tools/ailog_push.mjs run`);
      process.exit(0);
    }
  }
  let set = {};
  if (fs.existsSync(file)) { set = read(file, null); if (!set) stop(`${file} is not plain JSON. Add this hook for ${event} by hand: ${hookLine(tool)}`); }
  set.hooks ||= {};
  for (const e of [event, also].filter(Boolean)) set.hooks[e] = [...(set.hooks[e] || []).filter((g) => !isOurs(g)), { hooks: [{ type: "command", command: hookLine(tool), timeout }] }];
  write(file, set);
  if (cloud) { console.log(`On: hook "${event}" in ${file}. Sending what is there:`); process.exit(spawnSync(process.execPath, [SELF, "run", "cloud"], { stdio: "inherit", env: cloudEnv() }).status ?? 1); }
  console.log(`On for ${TOOLS[tool]}: hook "${event}" in ${file}.${tool === "codex" ? "\nCodex runs a new hook only after the member trusts it: open Codex, type /hooks and approve it." : ""}\nIt starts with the next session of ${TOOLS[tool]}. Check: node tools/ailog_push.mjs run --dry, later node tools/ailog_push.mjs status`);
} else if (cmd === "off") {
  for (const { file, event, also } of Object.values(TOOL)) {
    const set = fs.existsSync(file) && read(file, null), on = [event, also].filter((e) => e && set?.hooks?.[e]?.some(isOurs));
    if (!on.length) continue;
    for (const e of on) {
      set.hooks[e] = set.hooks[e].filter((g) => !isOurs(g));
      if (!set.hooks[e].length) delete set.hooks[e];
    }
    if (!Object.keys(set.hooks).length) delete set.hooks;
    write(file, set);
    console.log(`hook removed from ${file}`);
  }
  try { fs.unlinkSync(CONFIG); } catch (e) { /* it was off */ }
  console.log(`If the computer's clock ran it without a hook, stop that too: ${byClock()[1]}`);
  console.log(`Off. The key is gone from this computer; the member can also delete it at ${SITE}/#ai → Add conversations → Automatic. Conversations on the site stay until the member deletes them there.`);
} else if (cmd === "status") {
  const c = config(), s = read(STATE, {});
  console.log(c ? `on for ${c.tools.map((t) => TOOLS[t]).join(", ")}, conversations from ${c.since}` : "off");
  if (s.last) console.log(`last look ${s.last}${s.wrote ? `, last upload ${s.wrote.at} (${s.wrote.n} messages)` : ""}${s.error ? `\nlast error ${s.error}` : ""}`);
  for (const [n, v] of Object.entries(s.sent || {})) if (v.off) console.log(`not sent: ${n} (${v.off})`);
} else {
  stop(fs.readFileSync(SELF, "utf8").split("\n").filter((l) => l.startsWith("//   node")).map((l) => l.slice(5)).join("\n"));
}
