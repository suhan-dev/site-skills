// Prepares a member's own Codex and Claude Code conversations for the site's "AI log" tab.
// Written for the AI assistant that does it for a member; the steps are in conversations/FOR-LLM.md.
//
//   node tools/ailog_export.mjs list [--days 14 | --all] [--tool codex|claude-code]
//   node tools/ailog_export.mjs show <id>
//   node tools/ailog_export.mjs pack <id> [--title "…"] [--drop 3,7-9 | --keep-all]
//
// Reads ~/.codex and ~/.claude (or CODEX_HOME, CLAUDE_CONFIG_DIR), writes only to ~/<APP> (AILOG_OUT). Sends nothing.
// Needs Node 18 or later, no packages. The reading and the hiding of keys and passwords (and contacts, with MASK_CONTACTS)
// are the site's own (site/js/ailog-parse.js), so what is packed here is what the site would take from the same record.
// Times are shown in the team's zone ({{TIMEZONE}}; AILOG_TZ for another one).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { readRecord, hide, titleOf, TOOLS, MASK_CONTACTS } from "../site/js/ailog-parse.js";

const APP = "{{PAGES_PROJECT}}-ai-log"; // the same folder name as tools/ailog_push.mjs
const HOME = os.homedir();
const OUT = process.env.AILOG_OUT || path.join(HOME, APP);
const TZ = process.env.AILOG_TZ || "{{TIMEZONE}}";
const CHOICES = path.join(OUT, "choices.json"); // titles and left-out messages, so a later pack keeps them
const PLACES = {
  codex: [path.join(process.env.CODEX_HOME || path.join(HOME, ".codex"), "sessions"), path.join(process.env.CODEX_HOME || path.join(HOME, ".codex"), "archived_sessions")],
  "claude-code": [path.join(process.env.CLAUDE_CONFIG_DIR || path.join(HOME, ".claude"), "projects")],
};
const stop = (s) => { console.error(s); process.exit(1); };

function* records(dir) {
  let list = [];
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
  for (const d of list) {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) { if (d.name !== "subagents") yield* records(p); }
    else if (d.name.endsWith(".jsonl") && !d.name.startsWith("agent-")) yield p;
  }
}

/** The person's folder is written as ~, so an account name never leaves the computer. */
const home = new RegExp(HOME.replace(/[\\/]/g, "[\\\\/]+").replace(/[.*+?^${}()|]/g, (c) => (c === "+" ? c : "\\" + c)), "gi");
const plain = (s) => s.replace(home, "~").replace(/([\\/](?:Users|home)[\\/]+)[^\\/\s"'`)]+/g, "$1…");

function find({ tool, since = 0, id }) {
  const out = new Map();
  for (const [name, dirs] of Object.entries(PLACES)) {
    if (tool && tool !== name) continue;
    for (const f of dirs.flatMap((d) => [...records(d)])) {
      if (fs.statSync(f).mtimeMs < since) continue;
      for (const r of readRecord(fs.readFileSync(f, "utf8"), path.basename(f))) {
        const was = out.get(r.id);
        if ((!id || r.id.startsWith(id)) && (!was || r.messages.length > was.messages.length)) out.set(r.id, r);
      }
    }
  }
  for (const r of out.values()) { r.title = plain(r.title); r.messages = r.messages.map((m) => ({ ...m, text: plain(m.text) })); }
  return [...out.values()].sort((a, b) => (a.messages.at(-1).at < b.messages.at(-1).at ? 1 : -1));
}
function one(id) {
  if (!id || id.length < 6) stop("give at least the first 6 characters of the id that `list` shows");
  const hit = find({ id });
  if (hit.length !== 1) stop(hit.length ? `${hit.length} conversations start with ${id}; give more characters` : `no conversation starts with ${id}`);
  return hit[0];
}
/** Without MASK_CONTACTS email addresses and phone numbers go up as they are, so `show` points them out. */
const CONTACT = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+|(?<![\w.+/-])(?:\+?\d{1,3}[ .-])?(?:\(\d{2,4}\)|\d{2,4})[ .-]\d{3,4}[ .-]\d{4}(?![\w-])|(?<![\d.-])(?:\+82[- ]?|0)1[016789]\d{7,8}(?![\d-])/;
const choices = () => { try { return JSON.parse(fs.readFileSync(CHOICES, "utf8")); } catch (e) { return {}; } };
const packed = (id) => { try { return JSON.parse(fs.readFileSync(path.join(OUT, id + ".json"), "utf8")); } catch (e) { return null; } };
const clock = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const day = (at) => clock.format(new Date(at)).replace(",", ""); // 2027-01-19 14:05, in the team's zone

/** "3,7-9" → {3, 7, 8, 9} */
function numbers(s, max) {
  const out = new Set();
  for (const x of s.split(",")) {
    const m = x.trim().match(/^(\d+)(?:-(\d+))?$/);
    if (!m || +m[1] < 1 || +(m[2] || m[1]) > max || +(m[2] || m[1]) < +m[1]) stop(`--drop ${x}: use message numbers from \`show\`, for example 3,7-9`);
    for (let i = +m[1]; i <= +(m[2] || m[1]); i++) out.add(i);
  }
  return out;
}

const [cmd, ...rest] = process.argv.slice(2);
const opt = {}, args = [];
for (let i = 0; i < rest.length; i++) {
  if (!rest[i].startsWith("--")) args.push(rest[i]);
  else if (["--all", "--keep-all"].includes(rest[i])) opt[rest[i].slice(2)] = true;
  else if (["--days", "--tool", "--title", "--drop"].includes(rest[i]) && rest[i + 1] !== undefined) opt[rest[i].slice(2)] = rest[++i];
  else stop(`unknown option ${rest[i]}`);
}
if (opt.tool && !TOOLS[opt.tool]) stop("--tool codex or --tool claude-code");

if (cmd === "list") {
  const days = opt.all ? 0 : Number(opt.days || 14);
  const list = find({ tool: opt.tool, since: days ? Date.now() - days * 86400e3 : 0 });
  for (const r of list) {
    const was = packed(r.id), saved = choices()[r.id], n = was ? r.messages.length - was.messages.length - (saved?.drop?.length || 0) : 0;
    console.log(`${r.id}  ${TOOLS[r.tool]}  ${day(r.messages[0].at)} to ${day(r.messages.at(-1).at)}  ${r.messages.length} messages  folder: ${r.folder || "-"}${was ? (n > 0 ? `  [packed, ${n} new]` : "  [packed]") : ""}\n    ${r.title}`);
  }
  console.log(`${list.length} conversations${days ? ` used in the last ${days} days (--all for every one)` : ""}. Times are ${TZ} time.`);
} else if (cmd === "show") {
  const r = one(args[0]);
  const left = new Set(choices()[r.id]?.drop || []);
  console.log(`${r.id}  ${TOOLS[r.tool]}  ${r.title}\n${r.hidden} ${MASK_CONTACTS ? "keys, passwords or contacts" : "keys or passwords"} already hidden${MASK_CONTACTS ? "" : "; email addresses and phone numbers are not"}\n`);
  r.messages.forEach((m, i) => console.log(`--- ${i + 1}  ${m.by === "user" ? "MEMBER" : "AI"}  ${day(m.at)}${left.has(m.at) ? "  (left out)" : ""}${!MASK_CONTACTS && CONTACT.test(m.text) ? "  HAS A CONTACT" : ""}\n${m.text}${m.files ? `\n[${m.files.length} file]` : ""}\n`));
} else if (cmd === "pack") {
  const r = one(args[0]), all = choices(), was = all[r.id] || {};
  if (opt.drop && opt["keep-all"]) stop("--drop or --keep-all, not both");
  const drop = opt["keep-all"] ? [] : opt.drop ? [...numbers(opt.drop, r.messages.length)].map((n) => r.messages[n - 1].at) : was.drop || [];
  const title = titleOf(hide(plain(opt.title || was.title || r.title)).text);
  const messages = r.messages.filter((m) => !drop.includes(m.at));
  if (!messages.length) stop("nothing left to pack");
  const { folder, cwd, hidden, ...doc } = { ...r, title, messages };
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, r.id + ".json"), JSON.stringify(doc, null, 1) + "\n");
  fs.writeFileSync(CHOICES, JSON.stringify({ ...all, [r.id]: { title, drop } }, null, 1) + "\n");
  console.log(`${path.join(OUT, r.id + ".json")}\n${title}\n${messages.length} of ${r.messages.length} messages, ${r.messages.length - messages.length} left out, ${hidden} ${MASK_CONTACTS ? "keys, passwords or contacts" : "keys or passwords"} hidden`);
} else {
  stop(fs.readFileSync(new URL(import.meta.url), "utf8").split("\n").filter((l) => l.startsWith("//   node")).map((l) => l.slice(5)).join("\n"));
}
