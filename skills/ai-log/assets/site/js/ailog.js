// AI log tab: the team's conversations with AI assistants, member by member.
// Laid out like a Claude project: the conversation on the left, its threads by state on the right. Conversations from a
// plain chat (Codex, Claude Code, Gemini CLI, ChatGPT) are a list by date. Every entry says which tool it was.
//
// Everything comes from /api/conversations (the site's database), so a new message needs no deploy. A conversation is
// read from its end, the part before it when the reader gets there. While the tab is on screen it asks once a minute
// what changed and adds only that; the text being read stays where it is.
// "Add conversations" reads the member's own records in this browser (ailog-parse.js) and sends only the ones they tick.
// All text here was written by people and AI tools elsewhere, so it is escaped or goes through renderSafe (ailog-md.js).
// Deep links: #ai · #ai/<member> · #ai/<member>/<conversation> · #ai/checks (the verification log, verify.js)
//
// Class names start with ai- (and vf- in verify.js): a bare .chat or .list collided with the team chat's panel.
// The markup this expects is in ../ailog-pane.html; the styles in ../css/ailog.css.
import { $, $$, esc, api, GCOLORS, notLoaded, waiting } from "./ailog-util.js";
import { t, LANG } from "./i18n.js";
import { PHONE_Q } from "./sheet.js";
import { dayText, dLong, clockOf } from "./ailog-strings.js";
import { renderSafe } from "./ailog-md.js";
import { TOOLS, readRecord, posts, keyed } from "./ailog-parse.js";
import { createVerify } from "./verify.js";

const phone = () => matchMedia(PHONE_Q).matches;
// wide enough for the conversation and the list to scroll on their own while the page stands still (css/ailog.css)
const panes = () => matchMedia("(min-width:761px) and (min-height:521px)").matches;

/* ---------- marks (our own drawings) ---------- */
const svg = (cls, d, extra = "") => `<svg class="${cls}" viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/>${extra}</svg>`;
const TOOL_SVG = {
  "claude-code": svg("ai-m cc", "M8 1.8v12.4M1.8 8h12.4M3.6 3.6l8.8 8.8M12.4 3.6l-8.8 8.8"),
  codex: svg("ai-m cx", "M2.4 4.2 6 8l-3.6 3.8M8 12.2h5.6"),
};
const OTHER_SVG = svg("ai-m ot", "M2.6 3.4h10.8v7.4H7.2L4.4 13v-2.2H2.6z");
const markOf = (tool) => TOOL_SVG[tool] || OTHER_SVG;
const toolClass = (tool) => (tool === "claude-code" ? "cc" : tool === "codex" ? "cx" : "ot");
const toolTag = (tool) => `<span class="ai-tool ${toolClass(tool)}">${markOf(tool)}${esc(TOOLS[tool] || tool)}</span>`;
const RING = "M8 1.9a6.1 6.1 0 1 1 0 12.2A6.1 6.1 0 0 1 8 1.9z";
const STATE_SVG = {
  review: svg("ai-s review", RING, '<path class="f" d="M8 4.6v3.4h3.4A3.4 3.4 0 1 1 8 4.6z"/>'),
  waiting: svg("ai-s waiting", RING, '<path class="f" d="M8 4.4a3.6 3.6 0 0 1 0 7.2z"/>'),
  working: svg("ai-s working", "M13.9 9.4A6.1 6.1 0 1 1 6 2.2"),
  done: svg("ai-s done", RING, '<path d="M5.4 8.2 7.3 10l3.4-3.9"/>'),
  stopped: svg("ai-s done", RING, '<path d="M6 8h4"/>'),
};
const STATE_ORDER = ["review", "waiting", "working", "stopped", "done", ""];
const ARROW = { in: svg("ai-ar", "M12.5 3.5 4 12M4 5.5V12h6.5"), out: svg("ai-ar", "M3.5 12.5 12 4M5.5 4H12v6.5") };
const PIN = svg("ai-p", "M5.6 2.2h4.8M6.4 2.2v3.9L4.5 8.8h7L9.6 6.1V2.2M8 8.8v5");
const STEP = { "✓": "ok", "✱": "now", "○": "todo" };
const EVERY = 60e3; // how often the open tab asks for what changed
const SILENT = 3600e3; // a project thread "working" that has said nothing for an hour is shown as done

// what this browser has shown to the end: { "<member>/<id>": the time of its newest message then, "": the first visit }
const READ_KEY = "site_ai_read";
const seenAt = (() => { try { return JSON.parse(localStorage.getItem(READ_KEY)) || {}; } catch (e) { return {}; } })();
const keepRead = () => { try { localStorage.setItem(READ_KEY, JSON.stringify(seenAt)); } catch (e) { /* private window */ } };
if (!seenAt[""]) { seenAt[""] = new Date().toISOString(); keepRead(); }

/**
 * team: team.json ({ repo, branch, members: [{ id, name, ko?, colorId }], program: { timeZone } })
 * me(): the signed-in member ({ id }) or null · kinds: what an upload key may add (lib/conversations.js SCOPES)
 * renderMd: Markdown → safe HTML for a message (default ailog-md.js) · timeZone: the team's (default team.program.timeZone)
 * checks: where the build puts the verification rows (build_verification.py)
 */
export function createAiLog({ team, me, kinds = ["ailog"], renderMd = renderSafe, timeZone = (team.program && team.program.timeZone) || "UTC", checks = "/data/verification.json" }) {
  const { dayOf, hmOf } = clockOf(timeZone);
  let items = null; // every conversation's list entry
  let member = ""; // whose list is on screen
  let id = ""; // the open conversation ("" = none picked: the newest on wide screens, only the list on phones)
  let tool = "", query = "";
  let seq = 0, shown = false;
  const verify = createVerify({ team, data: checks });
  const docs = new Map(); // "<member>/<id>" → { rev, more, files, messages (each with its key k, in order) }
  let rev = 0, polled = 0; // the last change the list knows, and when it was asked for
  let pins = [], pinned = 0; // "<member>/<id>" of what the signed-in member keeps on top, in their order; when they last changed one here

  const person = (x) => team.members.find((m) => m.id === x);
  const nm = (m) => (m ? (LANG === "ko" && m.ko) || m.name || m.id : "");
  const url = (c) => `#ai/${c.member}/${encodeURIComponent(c.id)}`;
  const of = (m) => items.filter((c) => c.member === m);
  const find = (m, x) => items.find((c) => c.member === m && c.id === x);
  const when = (iso) => { const d = dayOf(iso); return d === dayOf(new Date().toISOString()) ? hmOf(iso) : dayText(d); };
  const stamp = (iso) => `${dayText(dayOf(iso))} ${hmOf(iso)}`;

  const keyOf = (c) => c.member + "/" + c.id;
  const unread = (c) => c.updated > (seenAt[keyOf(c)] || seenAt[""]);
  const newest = (a, b) => (a.updated < b.updated ? 1 : -1);

  // a thread's state is the one of its last answer; one that has been silent for an hour is not at work any more
  const settle = (c) => (c.kind === "project" && c.state === "working" && Date.now() - Date.parse(c.updated) > SILENT ? { ...c, state: "done" } : c);

  async function load() {
    const d = await api("/api/conversations").catch(() => null);
    if (!d || !Array.isArray(d.items)) return !!items; // no answer: what is here stays
    items = d.items.filter((c) => person(c.member)).map(settle).sort(newest);
    pins = d.pins || [];
    rev = d.rev;
    polled = Date.now();
    return true;
  }
  const one = (c, q = "") => api(`/api/conversations?member=${encodeURIComponent(c.member)}&id=${encodeURIComponent(c.id)}${q}`);
  /** The conversation as far as it is read, with what was added since. */
  async function doc(c) {
    const key = keyOf(c), was = docs.get(key);
    if (!was) {
      const d = await one(c);
      docs.set(key, { rev: d.rev || 0, more: !!d.more, files: d.files, messages: keyed(d.messages) });
    } else if (c.rev > was.rev) {
      const d = await one(c, "&after=" + was.rev);
      merge(was, d.messages);
      was.rev = d.rev;
      was.files = d.files;
    }
    return docs.get(key);
  }
  function merge(d, list) {
    const m = new Map([...d.messages, ...list].map((x) => [x.k, x]));
    d.messages = [...m.values()].sort((a, b) => (a.k < b.k ? -1 : 1));
  }

  /* ---------- the list ---------- */
  function row(c) {
    const lead = c.kind === "project" ? STATE_SVG[c.state] || STATE_SVG.done : "";
    const on = id ? c.id === id : !!now && keyOf(now.c) === keyOf(c);
    return `<li class="${c.kind === "project" ? "" : "ai-plain"}${on ? " on" : ""}"${unread(c) ? " data-new" : ""}>${lead}
      <a class="ai-go" href="${esc(url(c))}"${on ? ' aria-current="page"' : ""}><b>${esc(c.title)}${unread(c) ? `<i class="ai-dot" role="img" aria-label="${esc(t("ai.new"))}"></i>` : ""}</b></a>
      <time datetime="${esc(c.updated)}">${esc(when(c.updated))}</time>
      <p class="ai-sub">${toolTag(c.tool)}</p>${pinBtn(c)}</li>`;
  }
  const isPin = (c) => pins.includes(keyOf(c));
  const pinBtn = (c) => (me() ? `<button type="button" class="ai-pin" data-pin="${esc(keyOf(c))}" aria-pressed="${isPin(c)}" aria-label="${esc(t(isPin(c) ? "ai.unpin" : "ai.pin"))}" title="${esc(t(isPin(c) ? "ai.unpin" : "ai.pin"))}">${PIN}</button>` : "");
  const topped = (list) => pins.map((k) => list.find((c) => keyOf(c) === k)).filter(Boolean); // the pinned ones of a list, in their order
  const group = (title, list, key) => `<details class="ai-g" data-g="${esc(key)}"${shut.has(key) ? "" : " open"}><summary>${esc(title)} · ${list.length}</summary><ul>${list.map(row).join("")}</ul></details>`;
  let shut = new Set(); // groups the reader folded; they stay so when the list is drawn again
  function paintList() {
    shut = new Set($$("#ai-side .ai-g:not([open])").map((g) => g.dataset.g));
    const all = of(member), tools = [...new Set(all.map((c) => c.tool))];
    if (!tools.includes(tool)) tool = "";
    const q = query.trim().toLowerCase();
    const found = all.filter((c) => (!tool || c.tool === tool) && (!q || (c.title + " " + (c.project || "")).toLowerCase().includes(q)));
    const top = topped(found), list = found.filter((c) => !top.includes(c));
    const projects = [...new Set(list.filter((c) => c.kind === "project").map((c) => c.project || ""))];
    const states = { review: t("ai.st.review"), waiting: t("ai.st.waiting", { name: nm(person(member)) }), working: t("ai.st.working"), stopped: t("ai.st.stopped"), done: t("ai.st.done"), "": t("ai.threads") };
    let html = top.length ? `<section><h2 class="ai-h">${esc(t("ai.pinned"))}</h2><ul class="ai-pinned">${top.map(row).join("")}</ul></section>` : "";
    for (const p of projects) {
      const mine = list.filter((c) => c.kind === "project" && (c.project || "") === p);
      const synced = mine.map((c) => c.synced).sort().pop();
      html += `<section><h2 class="ai-h">${esc(p || t("ai.threads"))}${synced ? `<small>${esc(t("ai.asof", { t: stamp(synced) }))}</small>` : ""}</h2>
        ${STATE_ORDER.map((s) => [s, mine.filter((c) => (c.state || "") === s)]).filter(([, l]) => l.length).map(([s, l]) => group(states[s], l, `${p}/${s}`)).join("")}</section>`;
    }
    const chats = list.filter((c) => c.kind !== "project");
    if (chats.length) html += `<section><h2 class="ai-h">${esc(t("ai.chats"))}</h2><ul>${chats.map(row).join("")}</ul></section>`;
    if (!html && all.length) html = `<p class="ai-none">${esc(t("ai.nomatch"))}</p>`;
    $("#ai-side .ai-list").innerHTML = html;
    $("#ai-side .ai-chips").innerHTML = tools.length > 1 ? ["", ...tools].map((x) => `<button type="button" data-tool="${esc(x)}" aria-pressed="${x === tool}">${x ? toolTag(x) : esc(t("ai.all"))}</button>`).join("") : "";
  }
  function paintPeople() {
    $("#ai-people").innerHTML = team.members.map((m) => {
      const n = of(m.id).length, fresh = of(m.id).some(unread);
      return `<button type="button" role="tab" data-person="${esc(m.id)}" aria-selected="${m.id === member}" class="${n ? "" : "empty"}" style="--c:${GCOLORS[m.colorId] || "var(--ink4)"}">${esc(nm(m))}${n ? `<small>${n}</small>` : ""}${fresh ? `<i class="ai-dot" role="img" aria-label="${esc(t("ai.new"))}"></i>` : ""}</button>`;
    }).join("");
    $("#ai-add").hidden = !me();
  }
  function paintSide() {
    $("#ai-layout").toggleAttribute("data-empty", !of(member).length);
    $("#ai-side").innerHTML = `${of(member).length > 5 ? `<input class="ai-q" type="search" placeholder="${esc(t("ai.search"))}" aria-label="${esc(t("ai.search"))}" value="${esc(query)}">` : ""}<div class="ai-chips"></div><div class="ai-list"></div>`;
    paintList();
  }

  /* ---------- one conversation ---------- */
  // the files a message names; only an http(s) address becomes a link
  const files = (m) => (m.files || []).map((f) => (f.href && /^https?:\/\//i.test(f.href) ? `<a class="ai-f" href="${esc(f.href)}" target="_blank" rel="noopener">${esc(f.name)}</a>` : `<span class="ai-f">${esc(f.name)}</span>`)).join("");
  const tail = (m) => {
    const bits = `${files(m)}${(m.reactions || []).map((r) => `<span class="ai-re">${esc(r)}</span>`).join("")}${m.edited ? `<span class="ai-ed">${esc(t("ai.edited"))}</span>` : ""}`;
    return bits ? `<p class="ai-tail" data-chat-skip>${bits}</p>` : "";
  };
  const steps = (text) => {
    const [title, ...rest] = text.split("\n");
    return `<b>${esc(title)}</b><ul>${rest.filter((x) => x.trim()).map((x) => {
      const s = STEP[x.trim().charAt(0)];
      return `<li class="${s || "plain"}">${esc(s ? x.trim().slice(1).trim() : x)}</li>`;
    }).join("")}</ul>`;
  };
  // plain words, with web addresses made into links
  const plain = (s) => esc(s).replace(/https?:\/\/[^\s<>"']*[^\s<>"'.,;:!?)\]]/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
  const firstLine = (s) => s.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*`#]+/g, "").trim().split("\n")[0].slice(0, 140);

  const done = new Map(); // text → its HTML: the list is drawn again with every new message
  const md = async (text) => { if (!done.has(text)) done.set(text, await renderMd(text)); return done.get(text); };

  async function entry(m, c, ctx) {
    const hm = hmOf(m.at);
    if (m.by === "user") {
      ctx.last = "";
      return `<div class="ai-e ai-user"><p class="ai-who" data-chat-skip>${esc(nm(person(c.member)))} <time>${hm}</time></p>
        ${m.text ? `<div class="ai-b">${plain(m.text)}</div>` : ""}${tail(m)}</div>`;
    }
    if (m.by === "ai") {
      const same = ctx.last && new Date(m.at) - new Date(ctx.last) < 6e5; // answers within ten minutes share one name line
      ctx.last = m.at;
      return `<div class="ai-e ai-ai">${same ? "" : `<p class="ai-who" data-chat-skip>${markOf(c.tool)}${esc(TOOLS[c.tool] || c.tool)} <time>${hm}</time></p>`}
        <div class="doc">${await md(m.text)}</div>${tail(m)}</div>`;
    }
    if (m.type === "steps") {
      // one checklist, updated many times: the last version, with the earlier ones folded under it
      const all = ctx.steps.get(m.text.split("\n")[0]);
      if (all[all.length - 1] !== m) return "";
      ctx.last = "";
      const old = all.slice(0, -1).reverse();
      return `<div class="ai-e ai-steps"><div class="ai-st">${steps(m.text)}</div>
        ${old.length ? `<details data-chat-skip><summary>${esc(t("ai.earlier", { n: old.length }))}</summary>${old.map((o) => `<div class="ai-st"><time>${hmOf(o.at)}</time>${steps(o.text)}</div>`).join("")}</details>` : ""}${tail(m)}</div>`;
    }
    ctx.last = "";
    if (m.type === "note") {
      const other = m.conv && items.find((x) => x.member + "/" + x.id === m.conv);
      const who = other ? t(`ai.${m.dir}.named`, { t: other.title }) : t(`ai.${m.dir}.${m.who}`);
      return `<details class="ai-e ai-note"><summary data-chat-skip>${ARROW[m.dir]}<b>${esc(who)}</b><span>${esc(firstLine(m.text))}</span><time>${hm}</time></summary>
        <div class="doc">${await md(m.text)}</div>${m.attached ? `<p class="ai-att">${esc(t("ai.attached", { n: m.attached, name: nm(person(c.member)) }))}</p>` : ""}${other ? `<p class="ai-att"><a href="${esc(url(other))}">${esc(t("ai.open", { t: other.title }))}</a></p>` : ""}${tail(m)}</details>`;
    }
    if (m.type === "ask") {
      return `<div class="ai-e ai-ask"><b>${esc(m.text)}</b><ul>${(m.options || []).map((o, i) => `<li${i === m.chosen ? ' class="on"' : ""}><span>${esc(o.label)}${i === m.chosen ? `<em>${esc(t("ai.chosen"))}</em>` : i === m.pick ? `<em class="p">${esc(t("ai.pick"))}</em>` : ""}</span>${o.note ? `<small>${esc(o.note)}</small>` : ""}</li>`).join("")}</ul>${m.reason ? `<p class="ai-att">${esc(m.reason)}</p>` : ""}${tail(m)}</div>`;
    }
    return `<div class="ai-e ai-ev" data-chat-skip>${esc(m.text)} <time>${hm}</time>${tail(m)}</div>`;
  }

  /** Everything on screen as pieces of HTML with a key each: the days, a line above what is new, the messages. */
  async function pieces(c, d, line) {
    const out = [], ctx = { last: "", steps: new Map() };
    for (const m of d.messages) if (m.type === "steps") { const k = m.text.split("\n")[0]; ctx.steps.set(k, [...(ctx.steps.get(k) || []), m]); }
    let day = "", lined = !line;
    for (const m of d.messages) {
      const html = await entry(m, c, ctx), dd = dayOf(m.at);
      if (!html) continue;
      if (dd !== day) { day = dd; out.push([dd, `<p class="ai-day" data-chat-skip>${esc(dLong(dd))}</p>`]); }
      if (!lined && m.at > line) { lined = true; if (out.length > 1) out.push(["new", `<p class="ai-new" data-chat-skip><span>${esc(t("ai.new"))}</span></p>`]); }
      out.push([m.k, html]);
    }
    return out;
  }
  /** Bring the list in line with the pieces: what did not change is not touched. */
  function draw(list, out) {
    const have = new Map([...list.children].map((e) => [e.dataset.k, e])), tpl = document.createElement("template");
    let at = list.firstElementChild;
    for (const [k, html] of out) {
      const was = have.get(k);
      have.delete(k);
      if (was && was._html === html) { if (was === at) at = at.nextElementSibling; else list.insertBefore(was, at); continue; }
      tpl.innerHTML = html.trim();
      const e = tpl.content.firstElementChild;
      e.dataset.k = k;
      e._html = html;
      if (was) { if (was.open) e.open = true; if (was === at) at = at.nextElementSibling; was.remove(); }
      list.insertBefore(e, at);
      const b = e.querySelector(".ai-b");
      if (b && b.scrollHeight > 520) { b.classList.add("cut"); b.insertAdjacentHTML("afterend", `<button type="button" class="ai-more" data-chat-skip>${esc(t("ai.more"))}</button>`); }
    }
    for (const e of have.values()) e.remove();
  }

  /* ---------- scrolling: the conversation on its own, or the page on phones ---------- */
  const scroller = () => (panes() ? $("#ai-conv") : document.scrollingElement);
  const topOf = () => (panes() ? $("#ai-conv").getBoundingClientRect().top : 0);
  const atEnd = () => { const x = scroller(); return x.scrollHeight - x.scrollTop - x.clientHeight < 80; };
  /** Change the list while the text being read stays where it is. */
  function hold(list, change) {
    const top = topOf(), ref = [...list.children].find((e) => !e.matches(".ai-steps,.ai-new") && e.getBoundingClientRect().bottom > top + 120), y = ref ? ref.getBoundingClientRect().top : 0;
    change();
    if (ref && ref.isConnected) scroller().scrollTop += ref.getBoundingClientRect().top - y;
  }

  let now = null; // the conversation on screen: { c, d, line, fresh }
  const meta = (c, d, checked) => {
    const own = me() && me().id === c.member;
    const st = c.kind === "project" && c.state ? `<span>${esc(t("ai.st1." + c.state))}</span>` : "";
    return `${toolTag(c.tool)}${c.project ? `<span>${esc(c.project)}</span>` : ""}${st}<span>${esc(t(c.count === 1 ? "ai.count1" : "ai.count", { n: c.count }))}</span><span>${esc(t("ai.asof", { t: stamp(c.synced) }))}</span>
      ${checked ? `<a href="#ai/checks/${esc(c.id)}">${esc(t("vf.n", { n: checked }))}</a>` : ""}${me() ? `<button type="button" class="ai-pint" data-pin="${esc(keyOf(c))}">${esc(t(isPin(c) ? "ai.unpin" : "ai.pin"))}</button>` : ""}${own ? `<button type="button" class="ai-del">${esc(t("ai.delete"))}</button>` : ""}`;
  };
  function seen() { // read to the end
    if (!now || document.hidden || !atEnd() || !$("#ai-conv").offsetParent) return;
    now.fresh = 0;
    pill();
    if (!unread(now.c)) return;
    seenAt[keyOf(now.c)] = now.c.updated;
    keepRead();
    paintPeople();
    paintList();
  }
  function pill() {
    const b = $("#ai-conv .ai-pill");
    if (b) { b.hidden = !now.fresh; b.textContent = t(now.fresh === 1 ? "ai.newer1" : "ai.newer", { n: now.fresh }); }
  }

  async function paintConv() {
    const my = ++seq, box = $("#ai-conv");
    const c = find(member, id) || (phone() ? null : ordered()[0]);
    $("#ai-layout").dataset.view = id && c ? "conv" : "list";
    $("#pane-ai").classList.toggle("reading", !!(id && c));
    now = null;
    if (!c) {
      const mine = me() && me().id === member;
      box.innerHTML = of(member).length ? "" : `<div class="ai-empty"><p>${esc(t(mine ? "ai.none" : "ai.noneOther", { name: nm(person(member)) }))}</p></div>`;
      return;
    }
    for (const li of $$("#ai-side li")) li.classList.toggle("on", li.querySelector(".ai-go").getAttribute("href") === url(c));
    const at = $("#ai-side li.on");
    if (at && panes()) { // chosen from a link and out of sight in the list: bring it in
      const r = at.getBoundingClientRect(), s = $("#ai-side").getBoundingClientRect();
      if (r.top > s.bottom - 40 || r.bottom < s.top + 40) at.scrollIntoView({ block: "center" });
    }
    let d = null;
    try { d = await doc(c); } catch (e) { /* shown below */ }
    const checked = await verify.count(keyOf(c)), line = unread(c) ? seenAt[keyOf(c)] || seenAt[""] : "";
    const out = d ? await pieces(c, d, line) : [];
    if (my !== seq) return;
    const back = `<div class="ai-back"><a href="#ai/${esc(c.member)}">${svg("", "M10 3.5 5.5 8l4.5 4.5")}<span>${esc(t("ai.back"))}</span></a>${pinBtn(c)}</div>`;
    if (!d) { box.innerHTML = `${back}<div class="ai-empty"></div>`; notLoaded($(".ai-empty", box), paintConv); return; }
    // data-chat-page: with team-chat on the site, a member can comment on a conversation like on any page
    box.innerHTML = `${back}<header class="ai-head"><h1 class="page-h">${esc(c.title)}</h1><p class="ai-meta">${meta(c, d, checked)}</p></header>
      ${d.files ? `<p class="ai-tail ai-made">${files(d)}</p>` : ""}<button type="button" class="ai-older"${d.more ? "" : " hidden"}>${esc(t("ai.older"))}</button>
      <div class="ai-msgs" data-chat-page="ai/${esc(c.member)}/${esc(c.id)}" data-chat-title="${esc(c.title)}"></div><button type="button" class="ai-pill" hidden></button>`;
    now = { c, d, line, fresh: 0, checked };
    const list = $(".ai-msgs", box);
    draw(list, out);
    // open where reading stopped: at the first new message, or at the end
    const first = $(".ai-new", list);
    if (id || panes()) scroller().scrollTop = first ? scroller().scrollTop + first.getBoundingClientRect().top - topOf() - 130 : scroller().scrollHeight;
    seen();
  }
  /** Draw the open conversation again after its messages changed. */
  async function redraw() {
    const n = now, out = await pieces(n.c, n.d, n.line);
    if (n !== now) return;
    const list = $("#ai-conv .ai-msgs");
    hold(list, () => { $("#ai-conv .ai-older").hidden = !n.d.more; draw(list, out); });
  }
  async function older() {
    if (!now || !now.d.more || now.busy) return;
    const n = now;
    n.busy = true;
    try {
      const d = await one(n.c, "&before=" + encodeURIComponent(n.d.messages[0].k));
      merge(n.d, d.messages);
      n.d.more = d.more;
      if (n === now) await redraw();
    } catch (e) { /* the button stays for another try */ }
    n.busy = false;
  }

  /* ---------- once a minute: what changed ---------- */
  async function poll() {
    if (!items || document.hidden || !$("#pane-ai").offsetParent || Date.now() - polled < EVERY - 5e3) return;
    const asked = polled = Date.now();
    let d;
    try { d = await api("/api/conversations?since=" + rev); } catch (e) { return; }
    const moved = d.pins && asked > pinned && d.pins.join() !== pins.join(); // pinned on another device
    if (moved) pins = d.pins;
    const had = new Map(items.map((c) => [keyOf(c), c])), news = d.items.filter((c) => { const was = had.get(keyOf(c)); return person(c.member) && !(was && was.rev === c.rev); });
    for (const c of news) had.set(keyOf(c), c);
    rev = d.rev;
    if (had.size !== d.n) { const open = now && keyOf(now.c); await load(); if (open && !items.some((c) => keyOf(c) === open)) { docs.delete(open); id = ""; } } // one was deleted
    else if (news.length) items = [...had.values()].map(settle).sort(newest);
    else if (!moved) return;
    if (!shown || $("#ai-layout").hidden) return;
    if (moved) paintPins();
    const c = now && items.find((x) => keyOf(x) === keyOf(now.c));
    if (now && !c) { paintPeople(); paintSide(); return paintConv(); }
    if (now && c.rev !== now.c.rev) {
      const n = now, from = n.d.messages.length;
      if (!n.line) n.line = n.c.updated;
      n.c = c;
      try { await doc(c); } catch (e) { return; }
      if (n !== now) return;
      n.fresh += Math.max(0, n.d.messages.length - from);
      await redraw();
      const m = $("#ai-conv .ai-meta");
      if (m) m.innerHTML = meta(c, n.d, n.checked);
      const h = $("#ai-conv .page-h");
      if (h) h.textContent = c.title;
      pill();
    }
    paintPeople();
    paintList();
  }
  setInterval(poll, EVERY);
  document.addEventListener("visibilitychange", poll);
  const onScroll = () => { if (!now) return; if (scroller().scrollTop < 500) older(); seen(); };
  $("#ai-conv").addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("scroll", () => { if (!panes() && $("#ai-conv").offsetParent) onScroll(); }, { passive: true });

  // the order the list shows them in (pins, threads by state, then chats)
  const ordered = () => {
    const mine = of(member), top = topped(mine), all = mine.filter((c) => !top.includes(c)), p = all.filter((c) => c.kind === "project");
    return [...top, ...STATE_ORDER.flatMap((s) => p.filter((c) => (c.state || "") === s)), ...all.filter((c) => c.kind !== "project")];
  };

  /* ---------- pins ---------- */
  /** The pin in the open conversation: the icon beside the way back (phones), the word in its title line. */
  function paintPins() {
    if (!now) return;
    const icon = $("#ai-conv .ai-back .ai-pin"), word = $("#ai-conv .ai-pint");
    if (icon) icon.outerHTML = pinBtn(now.c);
    if (word) word.textContent = t(isPin(now.c) ? "ai.unpin" : "ai.pin");
  }
  /** Draw the list again; what is under the reader's eye stays there, unless the list is at its top. */
  function repin(k) {
    const box = panes() ? $("#ai-side") : document.scrollingElement, inList = $("#ai-side").offsetParent, held = document.activeElement?.closest("#ai-side .ai-pin")?.dataset.pin;
    const li = [...$$("#ai-side li")], at = li.findIndex((e) => e.contains($(`.ai-pin[data-pin="${CSS.escape(k)}"]`, e)));
    const near = inList && box.scrollTop > 60 && at >= 0 && (li[at + 1] || li[at - 1]), key = near && $(".ai-pin", near)?.dataset.pin, y = near ? near.getBoundingClientRect().top : 0;
    paintList();
    paintPins();
    const again = key && $(`#ai-side .ai-pin[data-pin="${CSS.escape(key)}"]`);
    if (again) box.scrollTop += again.closest("li").getBoundingClientRect().top - y;
    if (held) $(`#ai-side .ai-pin[data-pin="${CSS.escape(held)}"]`)?.focus({ preventScroll: true });
  }
  async function pin(k) {
    const was = pins, on = !pins.includes(k);
    pins = on ? [...pins, k] : pins.filter((x) => x !== k);
    pinned = Infinity; // an answer on its way does not know this pin yet
    repin(k);
    try { pins = (await api("/api/pins?conv=" + encodeURIComponent(k), { method: on ? "PUT" : "DELETE" })).pins; } catch (e) { pins = was; }
    pinned = Date.now();
    repin(k);
  }
  $("#pane-ai").addEventListener("click", (e) => { const b = e.target.closest("[data-pin]"); if (b) pin(b.dataset.pin); });

  async function show(m, x) {
    const checks = m === "checks";
    $$("#ai-tabs a").forEach((a, i) => a.setAttribute("aria-selected", String(!!i === checks)));
    $("#ai-checks").hidden = !checks;
    $("#pane-ai > .ai-top").hidden = $("#ai-layout").hidden = checks;
    if (checks) { $("#pane-ai").classList.remove("reading"); return verify.show(x); }
    waiting($("#ai-conv"));
    if (items) poll(); else if (!(await load())) {
      $("#ai-layout").toggleAttribute("data-empty", true);
      if (!$("#ai-conv > .ai-empty")) $("#ai-conv").innerHTML = '<div class="ai-empty"></div>';
      notLoaded($("#ai-conv > .ai-empty"), () => show(m, x));
      return;
    }
    const before = member + "/" + id;
    if (m && person(m)) member = m;
    else if (!member) member = (me() && of(me().id).length ? me().id : (team.members.find((k) => of(k.id).length) || team.members[0]).id);
    id = x && find(member, x) ? x : "";
    paintPeople();
    if (!shown || before.split("/")[0] !== member) { query = ""; paintSide(); } else paintList();
    shown = true;
    if (before !== member + "/" + id && !id) window.scrollTo(0, 0);
    await paintConv();
  }
  /** The site's router hands every hash here: true when it is the AI log's (#ai…), which is then shown. */
  function route(hash) {
    const m = /^#ai(?:\/([^/]*))?(?:\/(.*))?$/.exec(hash);
    if (!m) return false;
    let x = m[2] || null;
    try { x = x && decodeURIComponent(x); } catch (e) { /* as typed */ }
    show(m[1] || "", x);
    return true;
  }

  $("#ai-people").addEventListener("click", (e) => {
    const b = e.target.closest("[data-person]");
    if (b) location.hash = "#ai/" + b.dataset.person;
  });
  $("#ai-side").addEventListener("input", (e) => { if (e.target.matches(".ai-q")) { query = e.target.value; paintList(); } });
  $("#ai-side").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tool]");
    if (b) { tool = b.dataset.tool; paintList(); }
  });
  $("#ai-conv").addEventListener("click", async (e) => {
    if (e.target.closest(".ai-older")) return older();
    if (e.target.closest(".ai-pill")) { const x = $("#ai-conv .ai-new"); if (x) x.scrollIntoView({ block: "start", behavior: "smooth" }); else scroller().scrollTop = scroller().scrollHeight; return; }
    const more = e.target.closest(".ai-more");
    if (more) { more.previousElementSibling.classList.remove("cut"); more.remove(); return; }
    const del = e.target.closest(".ai-del");
    if (!del) return;
    if (!del.classList.contains("armed")) { // a second press within four seconds deletes
      del.classList.add("armed");
      del.textContent = t("ai.sure");
      setTimeout(() => { if (del.isConnected) { del.classList.remove("armed"); del.textContent = t("ai.delete"); } }, 4000);
      return;
    }
    try {
      await api("/api/conversations?id=" + encodeURIComponent(now.c.id), { method: "DELETE" });
      docs.clear();
      await load();
      if (id) location.hash = "#ai/" + member; else { paintPeople(); paintSide(); paintConv(); }
    } catch (x) { del.textContent = x.message; }
  });
  window.addEventListener("site:lang", () => { verify.redraw(); if (shown) { paintPeople(); paintSide(); paintConv(); } if (dlg.open) paintAdd(); });
  matchMedia(PHONE_Q).addEventListener("change", () => { if (shown) paintConv(); });

  /* ---------- Add conversations ---------- */
  const dlg = $("#ai-dlg"), body = $("#ai-dlg-body");
  const PATH = {
    codex: { mac: "~/.codex/sessions", win: "%USERPROFILE%\\.codex\\sessions" },
    "claude-code": { mac: "~/.claude/projects", win: "%USERPROFILE%\\.claude\\projects" },
    "gemini-cli": { mac: "~/.gemini/tmp", win: "%USERPROFILE%\\.gemini\\tmp" },
  };
  const add = { tab: "codex", os: /Win/i.test(navigator.userAgent) ? "win" : "mac", found: null, pick: new Set(), note: "", busy: false, kinds: new Set(["ailog"]) };
  const TABS = () => [["codex", "Codex"], ["claude-code", "Claude Code"], ["gemini-cli", "Gemini CLI"], ["project", esc(t("ai.project"))], ["auto", esc(t("ai.auto"))]];
  const mineBefore = () => new Map(of(me().id).map((c) => [c.id, c]));

  function paintAdd() {
    const seg = (name, list, on) => `<div class="segmented ai-seg" role="group">${list.map(([v, l]) => `<button type="button" data-${name}="${v}" aria-pressed="${v === on}">${l}</button>`).join("")}</div>`;
    if (phone() && matchMedia("(pointer:coarse)").matches) { body.innerHTML = `<p class="ai-say">${esc(t("ai.onpc"))}</p>`; return; }
    const project = add.tab === "project";
    if (add.tab === "auto") {
      // the kinds a key may add are offered only when the site has more than one (lib/conversations.js SCOPES)
      const kindRow = kinds.length > 1 ? ` <span class="ai-kinds"><b>${esc(t("ai.kinds"))}</b>${kinds.map((k) => `<label><input type="checkbox" data-kind="${esc(k)}"${add.kinds.has(k) ? " checked" : ""}>${esc(t("ai.kind." + k))}</label>`).join("")}</span>` : "";
      body.innerHTML = `${seg("tab", TABS(), add.tab)}
        <ul class="ai-how ai-auto">${["ai.a1", "ai.a2", "ai.a3", "ai.a4"].map((k) => `<li>${t(k)}</li>`).join("")}</ul>
        <ol class="ai-how"><li>${t("ai.a5")} <span class="ai-path"><button type="button" class="btn ghost small" data-copy-auto>${esc(t("ai.copyPrompt"))}</button></span></li>
        <li>${t("ai.a6")}${kindRow} <span class="ai-path"><button type="button" class="btn ghost small" data-newkey${add.kinds.size ? "" : " disabled"}>${esc(t("ai.newkey"))}</button></span></li></ol>
        <div class="ai-keys">${(add.keys || []).map((k) => `<p><span>${esc(k.name)}</span><small>${esc((k.scope || "ailog").split(" ").map((s) => t("ai.kind." + s)).join(" + "))} · ${esc(t("ai.keymade", { t: stamp(new Date(k.made).toISOString()) }))} · ${esc(k.used ? t("ai.keyused", { t: stamp(new Date(k.used).toISOString()) }) : t("ai.keynever"))}</small><button type="button" class="ai-del" data-dropkey="${esc(k.id)}">${esc(t("ai.delete"))}</button></p>`).join("")}</div>
        <p class="dlg-note" role="status" id="ai-add-note">${esc(add.note)}</p>`;
      return;
    }
    const pathRow = (s) => `<span class="ai-path"><code>${esc(s)}</code><button type="button" class="btn ghost small" data-copy>${esc(t("ai.copy"))}</button></span>`;
    const how = project
      ? `<li>${t("ai.p1")} <span class="ai-path"><button type="button" class="btn ghost small" data-copy-prompt>${esc(t("ai.copyPrompt"))}</button></span></li><li>${t("ai.p2")}</li><li>${t("ai.p3")}</li>`
      : `<li>${t("ai.s1")} ${pathRow(PATH[add.tab][add.os])}</li><li>${t(add.os === "win" ? "ai.s2win" : "ai.s2mac")}</li><li>${t("ai.s3")}</li>`;
    body.innerHTML = `
      ${seg("tab", TABS(), add.tab)}
      ${add.found ? "" : `<ol class="ai-how">${how}</ol>${project ? "" : `<p class="ai-os">${add.os === "win" ? t("ai.onWin") : t("ai.onMac")} <button type="button" data-os="${add.os === "win" ? "mac" : "win"}">${add.os === "win" ? "Mac" : "Windows"}</button></p>`}`}
      <div class="ai-found">${foundHtml()}</div>
      <p class="dlg-note" role="status" id="ai-add-note">${esc(add.note)}</p>
      <div class="dlg-act">
        ${add.found ? `<button type="button" class="btn ghost" data-again>${esc(t("ai.again"))}</button>` : ""}<span class="ai-sp"></span>
        ${add.found ? `<button type="button" class="btn primary" data-send ${add.pick.size && !add.busy ? "" : "disabled"}>${esc(t(!add.pick.size ? "ai.send0" : add.pick.size === 1 ? "ai.send1" : "ai.send", { n: add.pick.size }))}</button>`
        : `<button type="button" class="btn primary" data-choose ${add.busy ? "disabled" : ""}>${esc(t(project ? "ai.files" : "ai.folder"))}</button>`}
      </div>`;
  }
  function foundHtml() {
    if (!add.found) return "";
    if (!add.found.length) return `<p class="ai-say">${esc(t("ai.foundNone"))}</p>`;
    const had = mineBefore(), folders = new Map();
    for (const r of add.found) folders.set(r.folder || r.project || "", [...(folders.get(r.folder || r.project || "") || []), r]);
    return [...folders].map(([name, list]) => {
      const on = list.filter((r) => add.pick.has(r.id)).length;
      return `<details${folders.size === 1 || on ? " open" : ""}><summary><input type="checkbox" data-folder="${esc(name)}"${on === list.length ? " checked" : ""}${on && on < list.length ? " data-some" : ""} aria-label="${esc(name || t("ai.nofolder"))}"><b>${esc(name || t("ai.nofolder"))}</b><small>${list.length}</small></summary>
        ${list.map((r) => {
          const was = had.get(r.id), more = was ? r.messages.length - was.count : 0;
          const tag = !was ? "" : more > 0 ? t("ai.newer", { n: more }) : t("ai.already");
          return `<label><input type="checkbox" data-id="${esc(r.id)}"${add.pick.has(r.id) ? " checked" : ""}><span><b>${esc(r.title)}</b><small>${esc(dayText(dayOf(r.messages[0].at)))} · ${esc(t(r.messages.length === 1 ? "ai.count1" : "ai.count", { n: r.messages.length }))}${r.hidden ? ` · ${esc(t("ai.hid", { n: r.hidden }))}` : ""}${tag ? ` · <em>${esc(tag)}</em>` : ""}</small></span></label>`;
        }).join("")}</details>`;
    }).join("");
  }
  const say = (s) => { add.note = s; const n = $("#ai-add-note"); if (n) n.textContent = s; };

  function choose() {
    const project = add.tab === "project";
    const inp = document.createElement("input");
    inp.type = "file";
    inp.multiple = true;
    if (project) inp.accept = ".json,application/json"; else inp.webkitdirectory = true;
    inp.addEventListener("change", () => read([...inp.files]));
    inp.click();
  }
  async function read(all) {
    // records of the tools (.jsonl, without the sub-agents' ones), and the files tools/ailog_export.mjs packed (<name>-ai-log/*.json)
    const list = all.filter((f) => (/\.jsonl$/i.test(f.name) && !/^agent-/.test(f.name) && !/[\\/]subagents[\\/]/.test(f.webkitRelativePath || "")) || ((add.tab === "project" || /(^|\/)[^/]*-ai-log\//.test(f.webkitRelativePath || "")) && /\.json$/i.test(f.name) && f.name !== "choices.json"))
      .sort((a, b) => b.lastModified - a.lastModified);
    add.busy = true;
    paintAdd();
    const found = new Map();
    let failed = 0;
    for (let i = 0; i < list.length; i++) {
      say(t("ai.reading", { i: i + 1, n: list.length }));
      try {
        for (const r of readRecord(await list[i].text(), list[i].name)) {
          const was = found.get(r.id);
          if (!was || r.messages.length > was.messages.length) found.set(r.id, r);
        }
      } catch (e) { failed++; }
      await new Promise((r) => setTimeout(r)); // the page stays alive while a big folder is read
    }
    add.busy = false;
    add.found = [...found.values()].sort((a, b) => (a.messages[a.messages.length - 1].at < b.messages[b.messages.length - 1].at ? 1 : -1));
    const had = mineBefore();
    // nothing is ticked at first except new messages in conversations that are already on the site (and project threads,
    // which were exported on purpose); a ChatGPT export holds every chat the person ever had, so none of it is ticked
    add.pick = new Set(add.found.filter((r) => (add.tab === "project" && r.tool !== "chatgpt") || (had.has(r.id) && r.messages.length > had.get(r.id).count)).map((r) => r.id));
    add.note = add.found.length ? t("ai.private") + (failed ? " " + t("ai.failed", { n: failed }) : "") : "";
    paintAdd();
    some();
  }
  const some = () => $$("[data-some]", body).forEach((x) => { x.indeterminate = true; });
  async function send() {
    const list = add.found.filter((r) => add.pick.has(r.id));
    add.busy = true;
    paintAdd();
    some();
    const bad = [];
    for (let i = 0; i < list.length; i++) {
      say(t("ai.sending", { i: i + 1, n: list.length }));
      const { all, bodies } = posts(list[i]);
      bodies[bodies.length - 1].keep = all.map((m) => m.k); // the whole conversation: what is not in it any more goes
      try { for (const b of bodies) await api("/api/conversations", { method: "PUT", body: JSON.stringify(b) }); add.pick.delete(list[i].id); } catch (e) { bad.push(`${list[i].title}: ${e.message}`); }
    }
    docs.clear();
    await load();
    add.busy = false;
    if (bad.length) { add.note = bad.slice(0, 3).join(" "); paintAdd(); some(); paintPeople(); paintSide(); return; }
    dlg.close();
    shown = false;
    if (location.hash === "#ai/" + me().id) show(me().id, null); else location.hash = "#ai/" + me().id;
  }
  /* ---------- upload keys for automatic uploads (functions/api/ailog-key.js) ---------- */
  async function loadKeys() {
    try { add.keys = (await api("/api/ailog-key")).keys; } catch (e) { add.note = e.message; }
    if (add.tab === "auto") paintAdd();
  }
  // The key goes straight to the clipboard and is never on screen. Safari wants the clipboard asked in the click itself,
  // so the clipboard gets a promise of the key, not the key.
  async function newKey(b) {
    b.disabled = true;
    const name = /Win/i.test(navigator.userAgent) ? "Windows" : /Mac/i.test(navigator.userAgent) ? "Mac" : "Linux";
    const key = api("/api/ailog-key", { method: "POST", body: JSON.stringify({ name, kinds: [...add.kinds] }) }).then((r) => r.key);
    try {
      if (window.ClipboardItem) await navigator.clipboard.write([new ClipboardItem({ "text/plain": key.then((k) => new Blob([k], { type: "text/plain" })) })]);
      else await navigator.clipboard.writeText(await key);
      add.note = t("ai.keycopied");
    } catch (e) { add.note = await key.then(() => t("ai.keyfail"), (x) => x.message); }
    loadKeys();
  }
  $("#ai-add").addEventListener("click", () => { add.found = null; add.pick.clear(); add.note = ""; paintAdd(); dlg.showModal(); if (add.tab === "auto") loadKeys(); });
  $("[data-close]", dlg).addEventListener("click", () => dlg.close());
  body.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b || add.busy) return;
    const back = (k, v) => { add[k] = v; add.found = null; add.pick.clear(); add.note = ""; paintAdd(); };
    if (b.dataset.tab) { back("tab", b.dataset.tab); if (add.tab === "auto") loadKeys(); }
    else if ("newkey" in b.dataset) newKey(b);
    else if (b.dataset.dropkey) {
      try { await api("/api/ailog-key?id=" + encodeURIComponent(b.dataset.dropkey), { method: "DELETE" }); add.note = ""; } catch (x) { add.note = x.message; }
      loadKeys();
    }
    else if (b.dataset.os) back("os", b.dataset.os);
    else if ("again" in b.dataset) back("found", null);
    else if ("choose" in b.dataset) choose();
    else if ("send" in b.dataset) send();
    else if ("copy" in b.dataset || "copyPrompt" in b.dataset || "copyAuto" in b.dataset) {
      try { await navigator.clipboard.writeText("copy" in b.dataset ? b.previousElementSibling.textContent : t("copyAuto" in b.dataset ? "ai.autoPrompt" : "ai.prompt")); b.textContent = t("ai.copied"); } catch (x) { /* the path can still be selected by hand */ }
    }
  });
  body.addEventListener("change", (e) => {
    const x = e.target;
    if (x.dataset.id != null) { if (x.checked) add.pick.add(x.dataset.id); else add.pick.delete(x.dataset.id); }
    else if (x.dataset.kind) { if (x.checked) add.kinds.add(x.dataset.kind); else add.kinds.delete(x.dataset.kind); $("[data-newkey]", body).disabled = !add.kinds.size; return; }
    else if (x.dataset.folder != null) for (const r of add.found.filter((r) => (r.folder || r.project || "") === x.dataset.folder)) { if (x.checked) add.pick.add(r.id); else add.pick.delete(r.id); }
    else return;
    const open = $$("details", body).map((d) => d.open), top = $(".ai-found", body).scrollTop;
    paintAdd();
    some();
    $$("details", body).forEach((d, i) => { d.open = open[i]; });
    $(".ai-found", body).scrollTop = top;
  });

  return { show, route };
}
