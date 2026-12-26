// AI log: reads a member's own records of AI tools, in the browser (js/ailog.js, "Add conversations"), in the scripts
// (tools/ailog_push.mjs, tools/ailog_export.mjs) and on the server (lib/conversations.js), so all three keep the same.
// Only what the member typed and what the AI answered is kept; tool calls, file contents, reasoning and the text the
// tools put in front of a message are left out. Nothing is sent from here. Tests: tools/test-ailog.mjs.
//
// readRecord(text, name) → [{ format, id, tool, kind, project, title, folder, hidden, messages }]
//   Codex        ~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl   lines { timestamp, type, payload }
//   Claude Code  ~/.claude/projects/<folder>/<session>.jsonl    lines { type: "user" | "assistant" | …, message, timestamp }
//   Gemini CLI   ~/.gemini/tmp/<project>/chats/session-*.jsonl  (or one JSON document, before)
//   ChatGPT      conversations.json of its data export (a list of message trees)
//   our own      a JSON file in FORMAT (conversations/README.md): a Claude project's threads, chats of any other tool

export const FORMAT = "site-ai-log/1";
// The word every upload key starts with (lib/conversations.js makes them). Listed here too, so a key that someone pasted
// into a conversation is hidden like any other key.
export const KEY_PREFIX = "sitelog_";
// Email addresses and phone numbers: hidden as [email] and [phone] when true. Keys, tokens and passwords are always
// hidden. One switch for the browser, the scripts and the server, so a page or a sender cannot ask for less.
// The source site kept them (false): why, and when a team may too, in the ai-log skill's references/privacy.md.
export const MASK_CONTACTS = true;
// the first three have a reader below; the others come in our own format (conversations/FOR-LLM.md)
export const TOOLS = { codex: "Codex", "claude-code": "Claude Code", "gemini-cli": "Gemini CLI", chatgpt: "ChatGPT", claude: "Claude", gemini: "Gemini", cursor: "Cursor", other: "Other AI" };
export const STATES = ["working", "waiting", "review", "done", "stopped"];

/* ---------- never on the site: keys and passwords; contacts when MASK_CONTACTS ---------- */
// The groups are written so that this file does not look like a key to a secret scanner.
// An `sk-` key has a digit somewhere in its 16 or more characters; a hyphenated word in a link that begins with "sk-" has none.
const KEYS = new RegExp([
  `\\b${KEY_PREFIX}[A-Za-z0-9]{20,}`, "\\bsk-(?=[\\w-]*\\d)[\\w-]{16,}", "\\bgh[pousr]_\\w{20,}", "\\bgithub_(?:pat)_\\w{20,}", "\\bAIza[\\w-]{30,}",
  "\\bAKIA[A-Z0-9]{12,}", "\\bxox[abprs]-[\\w-]{10,}", "-----BEGIN [A-Z ]*PRIVATE KEY-----[\\s\\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)",
  "\\beyJ[\\w-]{16,}\\.[\\w-]{10,}(?:\\.[\\w-]+)?",
].join("|"), "g");
const PASSWORDS = /((?:\b(?:password|passwd|pwd)|비밀번호|비번)(?:는|은)?\s*[:=]\s*)[^\s,.;)"'\\]{4,}/gi;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}/g;
// three groups of digits, the last of four (+82 10 1234 5678, (555) 123-4567, a Korean mobile number with hyphens),
// and a Korean mobile number written without separators. A date, a time, a DOI or a version number has no such shape.
const PHONE = /(?<![\w.+/-])(?:(?:\+?\d{1,3}[ .-])?(?:\(\d{2,4}\)|\d{2,4})[ .-]\d{3,4}[ .-]\d{4}|(?:\+82[- ]?|0)1[016789]\d{7,8})(?![\w-])/g;
/** text → { text, n }: keys and passwords replaced by [key] and [password], contacts by [email] and [phone]; n = how many. */
export function hide(text, { contacts = MASK_CONTACTS } = {}) {
  let n = 0;
  let s = String(text);
  s = s.replace(KEYS, () => { n++; return "[key]"; });
  s = s.replace(PASSWORDS, (_, a) => { n++; return a + "[password]"; });
  if (contacts) {
    s = s.replace(EMAIL, () => { n++; return "[email]"; });
    s = s.replace(PHONE, () => { n++; return "[phone]"; });
  }
  return { text: s, n };
}

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v) => (typeof v === "string" ? v : "");
const lines = function* (text) {
  for (let i = 0; i < text.length;) {
    let j = text.indexOf("\n", i);
    if (j < 0) j = text.length;
    const s = text.slice(i, j).trim();
    i = j + 1;
    if (s.charAt(0) !== "{") continue;
    try { yield JSON.parse(s); } catch (e) { /* a line still being written */ }
  }
};
const block = (tags) => new RegExp(`<(${tags.join("|")})\\b[^>]*>[\\s\\S]*?(?:</\\1[^>]*>|$)`, "g");
const baseName = (p) => str(p).split(/[\\/]/).filter(Boolean).pop() || "";
export const titleOf = (text) => {
  const s = str(text).replace(/\s+/g, " ").trim();
  return s.length > 70 ? s.slice(0, 69).trimEnd() + "…" : s;
};

/* ---------- Claude Code ---------- */
const CC_NOISE = block(["system-reminder", "local-command-caveat", "local-command-stdout", "local-command-stderr", "command-message", "bash-stdout",
  "bash-stderr", "task-notification", "user-prompt-submit-hook", "ide_opened_file", "ide_selection", "ide_diagnostics", "system-note"]);
function claudeUser(text) {
  return text
    .replace(/\s*<command-message>[\s\S]*?<\/command-message>/g, "")
    .replace(/<command-name>\s*([\s\S]*?)\s*<\/command-name>/g, "$1")
    .replace(/\s*<command-args>\s*([\s\S]*?)\s*<\/command-args>/g, (_, a) => (a ? " " + a : ""))
    .replace(/<bash-input>\s*([\s\S]*?)\s*<\/bash-input>/g, "! $1")
    .replace(CC_NOISE, "")
    .replace(/^\[Request interrupted by user[^\]]*\]$/gm, "")
    .trim();
}
function claude(all) {
  const messages = [], seen = new Set();
  let id = "", cwd = "", own = "", auto = "";
  for (const d of all) {
    if (d.sessionId) id = d.sessionId; // a resumed session's own id is on its last lines
    if (!cwd && d.cwd) cwd = d.cwd;
    if (d.type === "custom-title") own = str(d.customTitle) || own;
    if (d.type === "ai-title") auto = str(d.aiTitle) || auto;
    if (d.type === "summary") auto = auto || str(d.summary);
    if (d.isSidechain || d.isMeta || d.isCompactSummary || d.isApiErrorMessage || (d.uuid && seen.has(d.uuid))) continue;
    if (d.uuid) seen.add(d.uuid);
    const at = str(d.timestamp);
    if (d.type === "attachment" && isObj(d.attachment) && d.attachment.type === "queued_command") {
      // typed while Claude was still working
      const a = d.attachment;
      if (a.isMeta || (a.commandMode && a.commandMode !== "prompt") || (isObj(a.origin) && a.origin.kind !== "human")) continue;
      const p = Array.isArray(a.prompt) ? a.prompt.map((b) => str(b && b.text)).join("\n") : str(a.prompt);
      const text = claudeUser(p);
      if (text) messages.push({ at: str(a.timestamp) || at, by: "user", text });
      continue;
    }
    const c = isObj(d.message) ? d.message.content : null;
    if (d.type === "user" && c) {
      if (isObj(d.origin) && d.origin.kind !== "human") continue;
      const parts = typeof c === "string" ? [{ type: "text", text: c }] : c;
      if (!Array.isArray(parts) || parts.some((b) => b && b.type === "tool_result")) continue;
      const text = parts.filter((b) => b && b.type === "text").map((b) => claudeUser(str(b.text))).filter(Boolean).join("\n\n");
      const files = parts.filter((b) => b && (b.type === "image" || b.type === "document")).map((b) => ({ name: b.type }));
      if (text || files.length) messages.push({ at, by: "user", text, ...(files.length ? { files } : {}) });
    }
    if (d.type === "assistant" && Array.isArray(c)) {
      const text = c.filter((b) => b && b.type === "text").map((b) => str(b.text)).join("\n\n").trim();
      if (text && text !== "(no content)" && text !== "No response requested.") messages.push({ at, by: "ai", text });
    }
  }
  return { id, tool: "claude-code", cwd, title: own || auto, messages };
}

/* ---------- Codex ---------- */
const CX_NOISE = block(["environment_context", "user_instructions", "INSTRUCTIONS", "permissions", "skills_instructions", "apps_instructions", "plugins_instructions",
  "collaboration_mode", "personality_spec", "model_switch", "turn_aborted", "subagent_notification", "user_shell_command", "skill", "system-reminder", "image"]);
function codexUser(chunks) {
  return chunks.map((s) => {
    const ask = s.match(/^# Context from my IDE setup:[\s\S]*?\n## My request for Codex:\s*\n([\s\S]*)$/); // the editor extension
    return (ask ? ask[1] : s)
      .replace(/^# AGENTS\.md instructions[^\n]*\n[\s\S]*?(?:<\/INSTRUCTIONS>|$)/, "")
      .replace(CX_NOISE, "").replace(/<\/?image[^>]*>/g, "").trim();
  }).filter(Boolean).join("\n\n");
}
function codex(all) {
  let id = "", cwd = "", sub = false, first = true, clock = "";
  const items = { user: [], ai: [] }, events = { user: [], ai: [] }, seen = new Set();
  for (const d of all) {
    const old = !isObj(d.payload); // before 2025-09 the lines had no { type, payload } around them
    const type = old ? "response_item" : d.type, p = old ? d : d.payload, at = str(d.timestamp) || clock; // old lines have no time of their own
    clock = at;
    if (type === "session_meta" || (old && first && d.id && !d.type)) {
      if (!id) { // a forked session repeats its parent's first lines, its own come first
        id = str(p.id);
        cwd = str(p.cwd);
        sub = !!p.parent_thread_id || (isObj(p.source) && !!p.source.subagent);
      }
    }
    first = false;
    if (type === "turn_context" && !cwd) cwd = str(p.cwd);
    if (type === "response_item" && p.type === "message" && Array.isArray(p.content)) {
      if (p.id) { if (seen.has(p.id)) continue; seen.add(p.id); } // a resumed session repeats earlier items
      if (p.role === "user") {
        const text = codexUser(p.content.filter((b) => b && b.type === "input_text").map((b) => str(b.text)));
        const files = p.content.filter((b) => b && b.type === "input_image").map(() => ({ name: "image" }));
        if (text || files.length) items.user.push({ at, by: "user", text, ...(files.length ? { files } : {}) });
      } else if (p.role === "assistant") {
        const text = p.content.filter((b) => b && b.type === "output_text").map((b) => str(b.text)).join("").trim();
        if (text) items.ai.push({ at, by: "ai", text });
      }
    }
    if (type === "event_msg" && (p.type === "user_message" || p.type === "agent_message")) {
      const who = p.type === "user_message" ? "user" : "ai", text = who === "user" ? codexUser([str(p.message)]) : str(p.message).trim();
      if (text) events[who].push({ at, by: who, text });
    }
  }
  // both lists hold the same words in most versions; take the fuller one for each side
  const pick = (who) => (events[who].length > items[who].length ? events[who] : items[who]);
  const messages = [...pick("user"), ...pick("ai")].map((m, i) => [m, i])
    .sort((a, b) => (a[0].at < b[0].at ? -1 : a[0].at > b[0].at ? 1 : a[1] - b[1])).map((x) => x[0]);
  return sub ? null : { id, tool: "codex", cwd, title: "", messages };
}

/* ---------- Gemini CLI (~/.gemini/tmp/<project>/chats/session-*.jsonl, or one JSON document before) ---------- */
const GM_NOISE = block(["session_context", "hook_context", "system-reminder"]);
function gemini(all) {
  const list = new Map();
  let id = "", sub = false;
  const words = (c) => (Array.isArray(c) ? c : [c]).map((p) => (typeof p === "string" ? p : isObj(p) && !p.thought ? str(p.text) : "")).filter(Boolean).join("\n").replace(GM_NOISE, "").trim();
  const add = (m) => {
    if (isObj(m) && m.id && (m.type === "user" || m.type === "gemini")) list.set(m.id, { at: str(m.timestamp), by: m.type === "user" ? "user" : "ai", text: words(m.displayContent || m.content) });
  };
  for (const d of all) {
    if (d.sessionId && d.projectHash) { id = id || str(d.sessionId); sub = sub || d.kind === "subagent"; (Array.isArray(d.messages) ? d.messages : []).forEach(add); }
    else if (d.$rewindTo) { let on = false; for (const k of [...list.keys()]) { on = on || k === d.$rewindTo; if (on) list.delete(k); } } // the person went back to that message
    else if (isObj(d.$patch)) { const was = list.get(d.$patch.id); if (was && d.$patch.content !== undefined) was.text = words(d.$patch.content); }
    else if (isObj(d.$set)) (Array.isArray(d.$set.messages) ? d.$set.messages : []).forEach(add);
    else add(d);
  }
  return sub ? null : { id, tool: "gemini-cli", cwd: "", title: "", messages: [...list.values()].filter((m) => m.text) };
}

/* ---------- ChatGPT's export (conversations.json: a tree of messages, the shown branch ends at current_node) (unverified) ---------- */
function chatgpt(d) {
  const messages = [], time = (s) => (Number(s) ? new Date(Number(s) * 1000).toISOString() : "");
  let clock = time(d.create_time), k = d.current_node;
  const branch = [];
  for (let i = 0; k && isObj(d.mapping[k]) && i < 20000; i++) { branch.unshift(d.mapping[k]); k = d.mapping[k].parent; }
  for (const { message: m } of branch) {
    if (!isObj(m) || !isObj(m.author) || !["user", "assistant"].includes(m.author.role) || !isObj(m.content) || !["text", "multimodal_text"].includes(m.content.content_type)) continue;
    if (isObj(m.metadata) && m.metadata.is_visually_hidden_from_conversation) continue;
    const text = (Array.isArray(m.content.parts) ? m.content.parts : []).filter((p) => typeof p === "string").join("\n").trim();
    clock = time(m.create_time) || clock;
    if (text && clock) messages.push({ at: clock, by: m.author.role === "user" ? "user" : "ai", text });
  }
  return { id: str(d.conversation_id) || str(d.id), tool: "chatgpt", cwd: "", title: str(d.title), messages };
}

/* ---------- another tool ----------
 * To read one more tool, write a function like this and add it to READERS (and its name to TOOLS):
 *   test(all)  true when these are its records. `all` = the JSON values of the file, one per line or one in all
 *   read(all)  → { id, tool, cwd, title, messages: [{ at: ISO time in UTC, by: "user" | "ai", text }] }, only what the
 *              person typed and what the tool answered: no system text, no tool calls, no file contents. null = leave out
 */
const READERS = [
  { test: (all) => all.some((d) => d.sessionId && d.projectHash), read: gemini },
  { test: (all) => all.some((d) => d.type === "session_meta" || (isObj(d.payload) && ["response_item", "event_msg", "turn_context"].includes(d.type)))
    || (!all.some((d) => d.sessionId || d.message) && all.some((d) => d.type === "message" && d.role)), read: codex },
  { test: () => true, read: claude },
];

/* ---------- our own format (a Claude project's threads, chats of any other tool) ---------- */
const TYPES = ["steps", "note", "ask", "event"];
const cut = (s, n) => str(s).slice(0, n);
/** One entry with known fields only, or null. */
export function entry(m) {
  if (!isObj(m) || typeof m.text !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(str(m.at))) return null;
  const o = { at: cut(m.at, 30) };
  if (TYPES.includes(m.type)) o.type = m.type; else if (m.by === "user" || m.by === "ai") o.by = m.by; else return null;
  o.text = m.text;
  if (o.type === "note") { o.dir = m.dir === "out" ? "out" : "in"; o.who = ["coordinator", "computer"].includes(m.who) ? m.who : "thread"; if (m.attached > 0) o.attached = Math.floor(m.attached); }
  if (o.type === "ask") {
    o.options = (Array.isArray(m.options) ? m.options : []).filter(isObj).slice(0, 8).map((x) => ({ label: cut(x.label, 300), note: cut(x.note, 1000) }));
    for (const k of ["pick", "chosen"]) if (Number.isInteger(m[k]) && m[k] >= 0 && m[k] < o.options.length) o[k] = m[k];
    if (m.reason) o.reason = cut(m.reason, 1000);
  }
  if (m.edited) o.edited = cut(m.edited, 30);
  if (Array.isArray(m.reactions)) o.reactions = m.reactions.map((x) => cut(x, 16)).filter(Boolean).slice(0, 12);
  if (Array.isArray(m.files)) {
    const files = m.files.filter(isObj).slice(0, 40).map((f) => ({ name: cut(f.name, 200) || "file", ...(/^https:\/\//.test(str(f.href)) ? { href: cut(f.href, 1000) } : {}) }));
    if (files.length) o.files = files;
  }
  return o;
}
function own(d) {
  return { id: str(d.id), tool: Object.hasOwn(TOOLS, d.tool) ? d.tool : "other", kind: d.kind === "chat" ? "chat" : "project", project: cut(d.project, 120),
    state: STATES.includes(d.state) ? d.state : "", title: str(d.title), cwd: "", messages: (Array.isArray(d.messages) ? d.messages : []).map(entry).filter(Boolean) };
}

/* ---------- any of them ---------- */
export const idOf = (s) => str(s).trim().toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^[-.]+|[-.]+$/g, "").slice(0, 80);
function finish(r, name) {
  if (!r || !r.messages.length) return null;
  let hidden = 0;
  const h = (s) => { const x = hide(s); hidden += x.n; return x.text; };
  const messages = r.messages.filter((m) => /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(m.at)).map((m) => ({ ...m, text: h(m.text), ...(m.options ? { options: m.options.map((o) => ({ label: h(o.label), note: h(o.note) })) } : {}) }));
  if (!messages.length) return null;
  messages.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  const first = messages.find((m) => m.by === "user" && m.text) || messages.find((m) => m.text) || messages[0];
  const id = idOf(r.id) || idOf(str(name).replace(/\.\w+$/, ""));
  if (!id) return null;
  return { format: FORMAT, id, tool: r.tool, kind: r.kind || "chat", project: r.project || "", title: titleOf(h(r.title || first.text)) || id, state: r.state || "", folder: baseName(r.cwd), cwd: r.cwd, hidden, messages };
}
/** The text of one file → its conversations (none for a file that is not a record, or one with no messages). */
export function readRecord(text, name = "") {
  const s = String(text).replace(/^\uFEFF/, "").trim();
  let all = null;
  if (/^[[{]/.test(s) && !/\.jsonl$/i.test(name)) {
    try { all = JSON.parse(s); } catch (e) { /* not one JSON value: read it line by line */ }
    if (all) {
      all = (Array.isArray(all) ? all : [all]).filter(isObj);
      const ours = all.filter((x) => x.format === FORMAT);
      const gpt = all.filter((x) => isObj(x.mapping));
      if (gpt.length) return gpt.map((x, i) => finish(chatgpt(x), `${name}-${i + 1}`)).filter(Boolean);
      if (ours.length || !all.some((d) => d.projectHash)) return ours.map((x, i) => finish(own(x), i ? `${name}-${i + 1}` : name)).filter(Boolean);
    }
  }
  all = all || [...lines(s)];
  if (!all.length) return [];
  const r = finish(READERS.find((x) => x.test(all)).read(all), name);
  return r ? [r] : [];
}

/* ---------- sending: the row key of a message, and a long conversation cut into requests ---------- */
/** A short tag of a string (two 32-bit FNV-1a sums: plenty for the messages of one conversation). */
export function tag(s) {
  let a = 0x811c9dc5, b = 0x1b873593;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x85ebca6b) + 1; }
  return ((a >>> 0).toString(36) + (b >>> 0).toString(36)).slice(0, 14);
}
/** Its time to the millisecond, then a tag of the message's own id, so the order of the keys is the order of the messages. */
export const rowKey = (at, id) => `${new Date(at).toISOString()}~${tag(String(id))}`;
/** Messages with a key each. Without an id of its own a message is known by its time, its author and its place among those. */
export function keyed(messages) {
  const n = new Map();
  return messages.map((m) => {
    if (m.k) return m;
    const id = `${m.at}|${m.by || m.type}`, i = (n.get(id) || 0) + 1;
    n.set(id, i);
    return { k: rowKey(m.at, `${id}|${i}`), ...m };
  });
}
/** A conversation → the bodies of its requests, 40 messages or 100,000 characters each (the server has 10 ms of CPU time). */
export function posts({ messages, folder, cwd, hidden, ...head }) { // the folder stays on the computer
  const all = keyed(messages.map((m) => ({ ...m, at: new Date(m.at).toISOString() }))), out = [];
  let part = [], size = 0;
  for (const m of all) {
    const n = m.text.length + 200;
    if (part.length && (part.length === 40 || size + n > 100_000)) { out.push({ ...head, messages: part }); part = []; size = 0; }
    part.push(m);
    size += n;
  }
  if (part.length) out.push({ ...head, messages: part });
  return { all, bodies: out };
}
