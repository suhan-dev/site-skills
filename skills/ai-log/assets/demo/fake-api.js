// Demo only: /api/conversations, /api/pins and /api/ailog-key inside the page, with the rules of lib/conversations.js that
// the screen needs (the newest first, the last 150 messages and the ones before on request, what changed since a time,
// a deleted conversation gone for good, pins in the order they were made, keys made and deleted). The "server" is an entry
// in this browser's storage, so a reload keeps what was pinned or deleted.
//   ?member=alex|blair|casey   who is signed in
//   ?net=off      no connection · ?net=refuse  the server answers with an error (demo.net = "on" | "off" | "refuse" in the console)
//   ?fresh=1      begins again: nothing kept in this browser
//   demo.say("text")   in the console: the assistant answers in Alex's plotting thread; the open tab shows it within a minute
import { keyed, FORMAT, KEY_PREFIX } from "../site/js/ailog-parse.js";
import { CONVERSATIONS, PINS, SEEN, KEYS } from "./demo-data.js";

const DB = "demo_ailog_db", q = new URLSearchParams(location.search), PAGE = 150;
export const member = ["alex", "blair", "casey"].includes(q.get("member")) ? q.get("member") : "alex";
globalThis.demo = { net: q.get("net") || "on" };
if (q.get("fresh")) for (const k of Object.keys(localStorage)) if (/^(demo_ailog|site_ai_read)/.test(k)) localStorage.removeItem(k);
// what this browser had read: set before ailog.js reads it (this module runs first, demo.js imports it first)
if (!localStorage.getItem("site_ai_read")) localStorage.setItem("site_ai_read", JSON.stringify(SEEN));

const sec = (iso) => new Date(iso).toISOString().slice(0, 19) + "Z";
function seed() {
  const rev = Date.parse("2027-01-21T00:45:00Z"), items = {}, msgs = {};
  CONVERSATIONS.forEach(({ messages, ...head }, i) => {
    const key = head.member + "/" + head.id;
    msgs[key] = keyed(messages.map((m) => ({ ...m, at: new Date(m.at).toISOString() }))).map((m) => ({ ...m, at: sec(m.at) }));
    items[key] = { ...head, project: head.project || "", state: head.state || "", saved: rev - i };
  });
  return { items, msgs, pins: { ...PINS }, keys: JSON.parse(JSON.stringify(KEYS)) };
}
const load = () => { try { return JSON.parse(localStorage.getItem(DB)) || seed(); } catch (e) { return seed(); } };
const keep = (db) => localStorage.setItem(DB, JSON.stringify(db));
// a list entry as the server gives it: its counts and times from its messages
function entry(db, key) {
  const { saved, ...x } = db.items[key], m = db.msgs[key];
  return { ...x, synced: sec(saved), count: m.length, started: m[0].at, updated: m[m.length - 1].at, rev: saved };
}

function answer(method, url, body) {
  const db = load(), now = Date.now(), p = url.pathname, s = url.searchParams;
  if (p === "/api/conversations" && method === "GET") {
    const live = Object.keys(db.items).filter((k) => !db.items[k].gone);
    if (!s.get("id")) {
      const since = Number(s.get("since")) || 0;
      const items = live.filter((k) => db.items[k].saved > since - 5000).map((k) => entry(db, k)).sort((a, b) => (a.updated < b.updated ? 1 : -1));
      return [200, { items, n: live.length, rev: Math.max(0, ...live.map((k) => db.items[k].saved)), me: member, pins: db.pins[member] || [] }];
    }
    const key = (s.get("member") || member) + "/" + s.get("id");
    if (!live.includes(key)) return [404, { error: "none", message: "No such conversation." }];
    const all = db.msgs[key], after = Number(s.get("after")) || 0, before = s.get("before") || "~";
    if (after) return [200, { format: FORMAT, ...entry(db, key), more: false, messages: all.filter((m) => (m.rev || 0) > after) }];
    const older = all.filter((m) => m.k < before);
    return [200, { format: FORMAT, ...entry(db, key), more: older.length > PAGE, messages: older.slice(-PAGE) }];
  }
  if (p === "/api/conversations" && method === "PUT") { // Add conversations: the member's own, `keep` on the last part
    const b = JSON.parse(body), key = member + "/" + b.id, rev = now, had = db.items[key] && !db.items[key].gone;
    const m = new Map((had ? db.msgs[key] : []).map((x) => [x.k, x]));
    for (const x of b.messages) m.set(x.k, { ...x, at: sec(x.at), rev });
    let list = [...m.values()].sort((x, y) => (x.k < y.k ? -1 : 1));
    if (b.keep) list = list.filter((x) => b.keep.includes(x.k));
    db.msgs[key] = list;
    db.items[key] = { id: b.id, member, tool: b.tool, kind: b.kind, project: b.project || "", title: b.title || b.id, state: b.state || "", saved: rev };
    keep(db);
    return [200, { item: entry(db, key) }];
  }
  if (p === "/api/conversations" && method === "DELETE") {
    const key = member + "/" + s.get("id");
    if (!db.items[key] || db.items[key].gone) return [404, { error: "none", message: "No such conversation." }];
    db.items[key] = { gone: 1, saved: now };
    for (const m of Object.keys(db.pins)) db.pins[m] = db.pins[m].filter((k) => k !== key);
    keep(db);
    return [200, { deleted: s.get("id") }];
  }
  if (p === "/api/pins") {
    const conv = s.get("conv") || "", mine = db.pins[member] || [];
    if (method === "PUT") { if (!db.items[conv] || db.items[conv].gone) return [404, { error: "none", message: "No such conversation." }]; if (!mine.includes(conv)) mine.push(conv); }
    else db.pins[member] = mine.filter((k) => k !== conv);
    if (method === "PUT") db.pins[member] = mine;
    keep(db);
    return [200, { pins: db.pins[member] }];
  }
  if (p === "/api/ailog-key") {
    const mine = (db.keys[member] = db.keys[member] || []);
    if (method === "GET") return [200, { keys: mine }];
    if (method === "POST") {
      if (mine.length >= 5) return [409, { error: "full", message: "You already have 5 keys. Delete one first." }];
      const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", pick = crypto.getRandomValues(new Uint8Array(40));
      const id = [...crypto.getRandomValues(new Uint8Array(6))].map((x) => x.toString(16).padStart(2, "0")).join("");
      mine.push({ id, name: JSON.parse(body).name || "key", scope: "ailog", made: now, used: 0 });
      keep(db);
      return [200, { key: KEY_PREFIX + [...pick].map((x) => abc[x % 62]).join("") }]; // a made-up key for a made-up site: it opens nothing
    }
    db.keys[member] = mine.filter((k) => k.id !== s.get("id"));
    keep(db);
    return [200, { deleted: s.get("id") }];
  }
  return [404, { error: "none", message: "API not found." }];
}

const real = window.fetch.bind(window);
window.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === "string" ? input : input.url, location.href);
  if (url.origin !== location.origin || !url.pathname.startsWith("/api/")) return real(input, init);
  await new Promise((r) => setTimeout(r, 120)); // a server takes a moment
  if (demo.net === "off") throw new TypeError("Failed to fetch");
  if (demo.net === "refuse") return new Response(JSON.stringify({ error: "down", message: "The server is busy." }), { status: 503, headers: { "Content-Type": "application/json" } });
  const [status, body] = answer((init.method || "GET").toUpperCase(), url, init.body);
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
};

// the assistant answers in Alex's plotting thread, as an automatic upload would bring it
demo.say = (text = "The figure is in the report now, on page 3.") => {
  const db = load(), key = "alex/plot-bench-run", now = Date.now(), m = keyed([{ at: new Date(now).toISOString(), by: "ai", text }])[0];
  db.msgs[key].push({ ...m, at: sec(m.at), rev: now });
  db.items[key].saved = now;
  keep(db);
  return "sent; the open tab asks within a minute";
};
