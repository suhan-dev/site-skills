// Reads one Claude Code record (~/.claude/projects/*/*.jsonl) of a project thread (a Claude project in the cloud:
// claude.ai/code or the Claude app) and gives what the person in the thread was shown, in the format of
// conversations/README.md. Used by tools/ailog_push.mjs.
// A thread talks to its person through tools of the project app; THREAD_TOOLS is their prefix in the record. It was
// mcp__hearthbot__ in December 2026. If nothing comes out of a real record, look the name up there:
//   grep -o 'mcp__[a-z_]*__post_message' <record>.jsonl | sort -u
//
// Kept: the person's messages, the replies and their edits, decision cards, checklists, and what the thread and other
// threads told each other (the note only). Everything else stays on the machine: system text, tool calls and their
// results, thinking, summaries, memory. A shape this file does not know is left out and counted in `skipped`.
// The id of a message leaves only as a short tag (`k`), the session or thread a note came from as `via`: the server
// turns it into a link and drops it.
import { hide, rowKey } from "../site/js/ailog-parse.js";

export const THREAD_TOOLS = /^mcp__hearthbot__/;
export const THREAD_MARK = THREAD_TOOLS.source.slice(1); // the prefix as plain text, to look for before parsing a line
const HB = THREAD_TOOLS, MARK = THREAD_MARK;
const unesc = (s) => s.replace(/&(?:#(\d+)|#x([\da-f]+)|(amp|lt|gt|quot|apos));/gi, (_, d, x, n) => (n ? { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[n.toLowerCase()] : String.fromCodePoint(parseInt(d || x, d ? 10 : 16))));
const attr = (s, name) => (new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(s) || [])[1] || "";
const flat = (c) => (typeof c === "string" ? c : Array.isArray(c) ? c.filter((b) => b && b.type === "text").map((b) => b.text).join("\n") : "");
// the text of a note is indented under its tag
const dedent = (s) => { const l = s.replace(/^\s*\n|\s+$/g, "").split("\n"), n = Math.min(...l.filter((x) => x.trim()).map((x) => /^ */.exec(x)[0].length)); return l.map((x) => x.slice(n)).join("\n").trim(); };
const UPLOADS = /\s*<untrusted-uploads\b[\s\S]*?<\/untrusted-uploads[^>]*>\s*/g;

/** The record as text → { thread, project, title, state, messages, skipped, hidden }. `messages` are in order; each has a stable key `k`. */
export function readThread(text) {
  const out = [], byId = new Map(), calls = new Map();
  let thread = "", project = "", title = "", state = "working", skipped = 0;
  const add = (m, key, at) => { if (!byId.has(key)) { const x = { k: rowKey(at, key), at, ...m }; byId.set(key, x); out.push(x); } };

  function told(t, at) { // what reached the thread from outside: a person's message, or a note of another Claude
    if (!project) project = attr(/<project\b([^>]*\bname="[^>]*)>/.exec(t)?.[1] || "", "name");
    if (!title) title = /^Thread title: "(.+)"$/m.exec(t)?.[1] || ""; // the name it was given; a later rename_thread wins
    for (const w of t.matchAll(/<wake\b[^>]*>([\s\S]*?)<\/wake>/g)) {
      const th = /<thread\b[^>]*\bts="(cmsg_\w+)"/.exec(w[1]);
      if (th && !thread) thread = th[1];
      for (const m of w[1].matchAll(/<message\b([^>]*)>([\s\S]*?)<\/message>/g)) {
        if (attr(m[1], "trust") !== "principal" || attr(m[1], "from") !== "human") continue;
        const id = attr(m[1], "id"), was = byId.get(id), said = unesc(m[2].replace(UPLOADS, "")).trim();
        if (was) { if (said && said !== was.text) { was.text = said; was.edited = at; } continue; }
        if (id) { add({ by: "user", text: said }, id, attr(m[1], "sent-at") || at); state = "working"; }
      }
    }
    for (const r of t.matchAll(/<relay\b([^>]*)>([\s\S]*?)<\/relay>/g)) {
      const from = attr(r[1], "from"), note = /<note>([\s\S]*?)<\/note>/.exec(r[2]), n = (r[2].match(/<cited\b[^>]*author="user"/g) || []).length;
      if (!["coordinator", "thread"].includes(from) || (!note && !n)) { skipped++; continue; }
      add({ type: "note", dir: "in", who: from, text: note ? unesc(dedent(note[1])) : "", ...(n ? { attached: n } : {}), via: attr(r[1], "session") }, `in:${attr(r[1], "current-time")}:${from}:${attr(r[1], "session")}`, attr(r[1], "current-time") || at);
    }
  }

  function did(name, a, id, at, result) { // a finished tool call that the person can see
    const res = /\{[\s\S]*\}/.exec(result), r = (() => { try { return JSON.parse(res[0]); } catch (e) { return {}; } })();
    if (name === "rename_thread") title = String(a.title || "");
    else if (name === "set_thread_resolved") state = a.resolved ? "done" : "working";
    if (["post_message", "request_decision"].includes(name)) state = { needs_you: "waiting", ready: "review", result: "done" }[a.update_type] || "working";
    if (name === "post_message") add({ by: "ai", text: String(a.text || ""), ...(files(a.attached_outputs)) }, r.message_id || id, at);
    else if (name === "edit_message") { const m = byId.get(a.message_id); if (m) { m.text = String(a.text || ""); m.edited = at; } else skipped++; }
    else if (name === "update_progress_checklist") add({ type: "steps", text: String(a.text || "") }, id, at);
    else if (name === "message_thread" || name === "message_coordinator") {
      const n = (a.context_message_ids || []).length;
      add({ type: "note", dir: "out", who: name === "message_thread" ? "thread" : "coordinator", text: String(a.text || ""), ...(n ? { attached: n } : {}), ...(a.thread_id ? { via: a.thread_id } : {}) }, id, at);
    } else if (name === "request_decision") {
      add({ type: "ask", text: String(a.question || ""), options: (a.options || []).map((o) => ({ label: String(o.label || ""), note: String(o.consequence || "") })), pick: a.recommended, reason: String(a.reason || "") }, r.message_id || id, at);
    } else if (name === "close_decision") {
      const m = byId.get(a.message_id);
      if (m && Number.isInteger(a.chose)) m.chosen = a.chose;
    }
  }
  const files = (l) => (Array.isArray(l) && l.length ? { files: l.map((f) => ({ name: String(f.title || String(f.ref || "").split("/").pop() || "file"), ...(/^https:\/\//.test(f.ref || "") ? { href: f.ref } : {}) })) } : {});

  for (const line of lines(text)) {
    // most lines are tool output: look before parsing
    if (!line.includes(MARK) && !line.includes("<wake") && !line.includes("<relay") && ![...calls.keys()].some((k) => line.includes(k))) continue;
    let d;
    try { d = JSON.parse(line); } catch (e) { continue; } // a line still being written
    if (!d || d.isSidechain || d.isCompactSummary) continue;
    const at = d.timestamp || "";
    if (d.type === "attachment") { if (d.attachment && d.attachment.type === "queued_command") told(flat(d.attachment.prompt), at); continue; }
    const c = d.message && d.message.content;
    if (d.type === "assistant") {
      for (const b of Array.isArray(c) ? c : []) if (b.type === "tool_use" && HB.test(b.name)) calls.set(b.id, { name: b.name.replace(HB, ""), input: b.input || {}, at });
    } else if (d.type === "user") {
      for (const b of Array.isArray(c) ? c : []) {
        const u = b.type === "tool_result" && calls.get(b.tool_use_id);
        if (!u) continue;
        calls.delete(b.tool_use_id);
        if (!b.is_error) did(u.name, u.input, b.tool_use_id, u.at, flat(b.content));
      }
      told(flat(c), at);
    }
  }
  out.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  let hidden = 0;
  for (const m of out) {
    const f = (s) => { const h = hide(s); hidden += h.n; return h.text; };
    m.text = f(m.text);
    if (m.reason) m.reason = f(m.reason);
    for (const o of m.options || []) { o.label = f(o.label); o.note = f(o.note); }
  }
  return { thread, project: hide(project).text, title: hide(title).text, state, messages: out.filter((m) => m.text || m.files || m.attached), skipped, hidden };
}
function* lines(text) { for (let i = 0; i < text.length;) { let j = text.indexOf("\n", i); if (j < 0) j = text.length; yield text.slice(i, j); i = j + 1; } }
