// Team chat and comments on any passage of the site.
//
// The chat button in the header opens the chat: a panel on the right on wide screens (from 1100 px the text makes room for
// it and the header stays as it is), a full-height sheet from the bottom on phones. Two tabs: All, and This page (the
// comments on what is on screen); the button opens All, a marked passage This page. Messages come from /api/messages
// (functions/api/messages.js, D1); the server takes the author from the Google sign-in, so nobody types a name. Others' text
// is only ever put on the page with textContent.
//
// What a member writes stays in this browser until the server has it (site_unsent): a message is in the list at once, pale
// until it is stored. When it does not get there it reads "Not sent yet", with Try again and Delete, and goes out by itself
// once there is a connection. Each has a name made here (cid), so sending it again never makes two of it. The half-written
// text in the box is kept as well, over a reload and a new sign-in of the same member.
//
// Your own messages have Edit and Delete, others' have Reply: on a computer they show under the mouse, on a phone after a tap
// on the message. How far a member has read is kept on the server too, so a phone and a computer agree.
//
// With ios-webapp-push each message is also a notification on the others' devices (lib/news.js). Its service worker tells the
// open pages, which load it at once; a tap on the notification opens the message (show, called by the page for ?chat=<id>).
// With the optional live line (js/chat-live.js) what is new comes at once and the chat asks only now and then.
//
// Select text anywhere that allows comments and a small "Copy · Comment" bar appears above the selection with a mouse. On
// touch screens the phone's own menu already copies, so only one Comment button shows, docked at the bottom of the screen
// (at the top when the selection ends near the bottom). Comment opens the chat with the passage quoted. The passage gets a
// thin underline in the text; a tap on it shows the comment, and "Go to text" in the chat comes back to it.
//
// Where comments can go: any element with data-chat-page (a stable key such as theory/<part>/<chapter>,
// log/<week>/<member> or refs) and data-chat-title (the words shown above the quote). data-chat-also names a second key
// whose comments "This page" lists too (the same text in the other language); data-chat-mixed on a root that holds both
// languages' sections (each with its lang) keeps the Korean ones' comments under that second key. The event dialog has its
// own Comment button (the calendar calls chat.commentOn).
import { $, $$, api, GCOLORS, getPref, setPref, dLong, TIMEZONE } from "./chat-util.js";
import { lockPage, unlockPage, pullToClose } from "./sheet.js"; // the design system's phone sheets
import { t, LANG } from "./i18n.js";
import "./chat-strings.js"; // adds the chat.* strings to both tables
import { createLine } from "./chat-live.js"; // the optional live line; without one on the server it does nothing
import { pieces, holds, noChat, nextLook, unreadOf, readTo } from "./chat-rules.js";

const API = "/api/messages";
const SEEN = "site_chat_seen"; // read up to this message id in this browser
const ALSO = "site_chat_also"; // and these after it, read in "This page" while others between them were not
const WHO = "site_chat_who"; // the member those two are of
const UNSENT = "site_unsent"; // { m: the member, out: messages not stored yet, and the half-written one: text, pending, answer }
const WIDE = "(min-width: 1100px)"; // the text makes room for the panel
const SAME = "(max-width: 760px), (display-mode: standalone)"; // a chapter opens in this window here, as in the Theory tab
const WAIT = 20000; // no answer after this long is no connection
const TELL = 20000; // the server hears at most this often how far the member has read
const MAX_TEXT = 4000; // the server's limit (lib/chat.js), in characters
const PHONE = "(max-width: 760px)"; // a sheet from the bottom
const TOUCH = "(hover: none) and (pointer: coarse)";
const SKIP = "script,style,svg,textarea,input,select,button,.katex-mathml,.selpop,.th-pn,.th-mtoc,.refs-jump,[data-chat-skip]";
const BLOCK = "p,li,h1,h2,h3,h4,h5,h6,td,th,dd,dt,figcaption,blockquote,pre,summary,div,section,article,header";

const norm = (s) => String(s || "").replace(/\s+/g, " ");
const mm = (q) => matchMedia(q).matches;
const within = (ms) => (globalThis.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined);
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
const SVG = {
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
  find: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6"/><path d="m15.3 15.3 4.4 4.4"/></svg>',
  up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 18.5V6M6.5 11.5 12 6l5.5 5.5"/></svg>',
};
const ymdTZ = new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const newCid = () => (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-0`);
const hmTZ = new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit", hour12: false });

/* ---------- text ↔ character positions inside one comment root ---------- */
// The root's text as one string with runs of white space made single, and for each character the text node and
// offset it came from. A space is put between blocks. Quotes are found again in this string by their own text and
// the words just before and after them, so a comment survives small edits to the rest of the page.
// lang: only the parts in that language (a Theory chapter with Korean sections, data-chat-mixed).
function textMap(root, lang) {
  let s = "", ws = true, prevBlk = null;
  const at = [];
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement && (n.parentElement.closest(SKIP) || (lang && langAt(n.parentElement) !== lang)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const v = n.nodeValue, blk = n.parentElement.closest(BLOCK);
    if (blk !== prevBlk && !ws && /\S/.test(v)) { s += " "; at.push([n, 0, 1]); ws = true; }
    if (/\S/.test(v)) prevBlk = blk;
    for (let i = 0; i < v.length; i++) {
      const c = v.charAt(i);
      if (/\s/.test(c)) { if (ws) continue; ws = true; s += " "; } else { ws = false; s += c; }
      at.push([n, i]);
    }
  }
  return { s, at };
}
function locate(map, q) {
  const s = map.s, want = norm(q.quote).trim();
  if (!want) return null;
  let best = -1, score = -1, from = 0, i;
  while ((i = s.indexOf(want, from)) >= 0) {
    let sc = 0;
    const p = q.prefix || "", x = q.suffix || "";
    const a = s.slice(Math.max(0, i - p.length), i);
    for (let k = 1; k <= Math.min(a.length, p.length) && a.charAt(a.length - k) === p.charAt(p.length - k); k++) sc++;
    const b = s.slice(i + want.length, i + want.length + x.length);
    for (let j = 0; j < Math.min(b.length, x.length) && b.charAt(j) === x.charAt(j); j++) sc++;
    if (sc > score) { score = sc; best = i; }
    from = i + 1;
  }
  return best < 0 ? null : [best, best + want.length - 1];
}
// Wraps characters si..ei in <mark class="cm-mark">, one per text node. Math (KaTeX) is not split, so it stays whole.
function wrap(map, si, ei, id, title) {
  const segs = [];
  let cur = null;
  for (let k = si; k <= ei; k++) {
    const a = map.at[k];
    if (a[2]) continue;
    if (!cur || cur.n !== a[0]) { cur = { n: a[0], a: a[1], b: a[1] + 1 }; segs.push(cur); } else cur.b = a[1] + 1;
  }
  segs.forEach((g) => {
    if (g.n.parentElement && g.n.parentElement.closest(".katex,mark.cm-mark")) return;
    let mid = g.n;
    if (g.a > 0) mid = mid.splitText(g.a);
    if (g.b - g.a < mid.nodeValue.length) mid.splitText(g.b - g.a);
    const mk = el("mark", "cm-mark");
    mk.dataset.id = id;
    mk.title = title;
    mid.parentNode.insertBefore(mk, mid);
    mk.appendChild(mid);
  });
}
function unmark(root) {
  root.querySelectorAll("mark.cm-mark").forEach((m) => {
    const p = m.parentNode;
    while (m.firstChild) p.insertBefore(m.firstChild, m);
    p.removeChild(m);
    p.normalize();
  });
}
// the language of the text an element is in (its closest lang; the page's when none is set)
const langAt = (e) => { const x = e.closest("[lang]"); return x ? x.lang : document.documentElement.lang || "en"; };
const rootOf = (n) => { const e = n && (n.nodeType === 1 ? n : n.parentElement); return e ? e.closest("[data-chat-page]") : null; };
const visible = (e) => e.isConnected && e.getClientRects().length > 0 && !e.closest("[hidden],dialog:not([open])");

/* ---------- the chat ---------- */
/**
 * team       { members: [{ id, name, colorId }] } (site/data/team.json); a member may also have `en` and `full` for the two languages
 * openEvent  optional (date, id) → opens a calendar event (the calendar's event dialog calls chat.commentOn for its Comment button)
 * member     optional: the signed-in member, when the page knows it already. What that member left unsent here shows at once;
 *            without it, with the first answer of the server (which says who is signed in)
 */
export function createChat({ team, openEvent, member = "" } = {}) {
  const btn = $("#chat-btn");
  if (!btn) return null;
  const dot = $(".chat-dot", btn);
  const members = (team && team.members) || [];
  const isIndex = !!$("#pane-calendar");

  // panel
  const box = el("aside", "chat");
  box.id = "chat";
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.innerHTML = `
    <div class="chat-grab" aria-hidden="true"></div>
    <div class="chat-h">
      <h2 class="chat-ttl"></h2>
      <div class="chat-tabs" role="tablist"><button type="button" role="tab" data-f="all"></button><button type="button" role="tab" data-f="here"><span></span> <b class="n"></b></button></div>
      <input class="chat-find" type="search" enterkeyhint="search" autocomplete="off" hidden>
      <button class="icon-btn chat-fb" type="button" aria-pressed="false">${SVG.find}</button>
      <button class="icon-btn chat-x" type="button">${SVG.x}</button>
    </div>
    <p class="chat-st" role="status" hidden></p>
    <ol class="chat-list" aria-live="polite"></ol>
    <form class="chat-f" autocomplete="off">
      <div class="chat-q" hidden><span class="chat-ql"></span><q></q><button class="chat-qx" type="button">${SVG.x}</button></div>
      <div class="chat-in"><textarea rows="1" enterkeyhint="send"></textarea><button class="chat-send" type="submit">${SVG.up}</button></div>
      <p class="chat-err" role="alert"></p>
    </form>`;
  const scrim = el("div", "chat-scrim");
  scrim.hidden = true;
  document.body.append(scrim, box);
  const list = $(".chat-list", box), st = $(".chat-st", box), form = $(".chat-f", box), ta = $("textarea", box);
  const qbox = $(".chat-q", box), err = $(".chat-err", box), sendB = $(".chat-send", box);

  // the Copy · Comment bar
  const pop = el("div", "selpop");
  pop.hidden = true;
  pop.setAttribute("role", "toolbar");
  pop.innerHTML = '<button type="button" data-a="copy"></button><i aria-hidden="true"></i><button type="button" data-a="comment"></button>';
  document.body.appendChild(pop);

  /* ---------- state ---------- */
  let msgs = [], byId = new Map(), rev = 0, me = "", filter = "all", isOpen = false, timer = 0;
  let down = "", tries = 0; // "off": the server has no chat yet · "net": no answer, this many times in a row
  let listed = new Set(); // the ids of the messages in the list as it is drawn now
  let news = new Set(); // unread when the chat was opened: the line "New messages from here" stands over the first
  let back = true; // away until now (or no answer yet): what is new with the next answer gets that line too
  let tapped = 0; // the message whose Reply, Edit and Delete show after a tap
  let pending = null; // the quoted passage for the next message
  let answer = null; // the message that the next one answers: { id, member, text }
  let editing = null; // the message whose words are in the box: { id, text, had: what stood there before }
  let out = []; // not stored yet: { cid, ts, body, re?, late?, no? }; late: it did not get there · no: refused, only by hand again
  let find = null; // the words that are looked for, or null
  let owner = ""; // the member whose words these are; nothing is kept before that is known
  let eventCtx = null; // an event the chat was opened from: { page, title }
  let jumpTo = null; // { id, until }: scroll to this comment's mark once its page is drawn
  const sigs = new WeakMap(); // root → what is marked in it now
  const comments = () => msgs.filter((m) => m.quote && m.page);

  const who = (id) => members.find((m) => m.id === id);
  const nameOf = (id) => { const m = who(id); return m ? (LANG === "ko" ? m.full || m.name || id : m.en || m.name || id) : id; };
  const herePages = () => {
    // a text with one version per language: comments on the other one are listed too (data-chat-also)
    const set = new Set($$("[data-chat-page]").filter(visible).flatMap((r) => [r.dataset.chatPage, r.dataset.chatAlso]).filter(Boolean));
    if (eventCtx) set.add(eventCtx.page);
    return set;
  };

  /* ---------- words (EN / KO) ---------- */
  function paintWords() {
    box.setAttribute("aria-label", t("chat.title"));
    btn.title = t("chat.title");
    $(".chat-ttl", box).textContent = t("chat.title");
    $('[data-f="all"]', box).textContent = t("chat.all");
    $('[data-f="here"] span', box).textContent = t("chat.here");
    $(".chat-x", box).setAttribute("aria-label", t("chat.close"));
    $(".chat-x", box).title = t("chat.close");
    for (const x of [$(".chat-fb", box), $(".chat-find", box)]) { x.title = t("chat.find"); x.setAttribute("aria-label", t("chat.find")); }
    $(".chat-find", box).placeholder = t("chat.find");
    ta.placeholder = t("chat.ph");
    ta.setAttribute("aria-label", t("chat.ph"));
    paintBox();
    $('[data-a="copy"]', pop).textContent = t("chat.copy");
    $('[data-a="comment"]', pop).textContent = t("chat.comment");
    if (down) setDown(down);
    $$("mark.cm-mark").forEach((m) => (m.title = t("chat.markTitle")));
  }
  paintWords();
  window.addEventListener("site:lang", () => { paintWords(); if (isOpen) render(); else unread(); });

  /* ---------- talking to the server ---------- */
  const gone = new Set(); // ids of deleted messages
  function merge(arr) {
    let fresh = 0;
    for (const m of arr || []) {
      if (m.deleted) {
        gone.add(m.id);
        if (byId.delete(m.id)) fresh++;
        for (const x of byId.values()) if (x.re && x.re.id === m.id) x.re = { id: m.id, member: "", text: "" }; // its words go from the answers too
        continue;
      }
      const had = byId.get(m.id);
      if (gone.has(m.id) || (had && had.rev >= m.rev)) continue; // an answer from before
      fresh++;
      byId.set(m.id, m);
      if (m.cid && m.member === me && out.some((o) => o.cid === m.cid)) { out = out.filter((o) => o.cid !== m.cid); keep(); }
    }
    msgs = [...byId.values()].sort((a, b) => a.id - b.id);
    return fresh;
  }
  let running = null, began = 0, stop = null, dropped = null; // the load that is going on; asking for another one meanwhile gives this one
  const load = () => (running = running || fetchNew().finally(() => { running = null; }));
  async function fetchNew() {
    const ctl = (stop = new AbortController()), limit = setTimeout(() => ctl.abort(), WAIT);
    began = Date.now();
    try {
      const d = await api(API + (rev ? "?since=" + rev : ""), { cache: "no-store", signal: ctl.signal });
      line.want(!!d.live);
      const first = !rev && !me;
      me = d.me || me;
      own(me);
      const fresh = merge(d.messages);
      rev = Math.max(rev, d.rev || 0);
      tries = 0;
      if (down) setDown("");
      readElsewhere(d.read || 0, first);
      const looking = isOpen && document.visibilityState === "visible", end = atEnd();
      const came = looking && back ? unreadOf(msgs, me, seenTo(), seenAlso()) : [];
      if (looking) back = false;
      if (came.length) news = new Set(came.map((m) => m.id));
      if (fresh || first || came.length) { if (isOpen) render(); marks(); }
      if (came.length && end) toLine();
      flush();
    } catch (e) {
      if (ctl !== dropped) {
        tries++;
        setDown(noChat(e) ? "off" : "net");
        if (!sending) late();
      }
    } finally {
      clearTimeout(limit);
      unread();
      schedule();
    }
  }
  function atEnd() { return list.scrollHeight - list.scrollTop - list.clientHeight < 60; }
  // the line over the messages; it takes its room from the list, so the last message stays in sight
  function setDown(s) {
    const end = atEnd(), words = s ? t(s === "off" ? "chat.off" : "chat.net") : "";
    down = s;
    if (st.textContent === words) return;
    st.textContent = words;
    st.hidden = !s;
    if (end) list.scrollTop = list.scrollHeight;
  }
  const maxId = () => msgs.reduce((a, m) => Math.max(a, m.id), 0);
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => { if (document.visibilityState === "visible") load(); else schedule(); }, nextLook(down, tries, isOpen, line.up()));
  }
  // The live line: what changed, the moment it did. Changes are numbered without gaps, so a missing number means that something
  // was missed: then ask. Also each time the line comes up, for what happened while it was not.
  const line = createLine({
    onChat(d) {
      const next = d.rev === rev + 1;
      const fresh = merge(d.messages);
      if (next) rev = d.rev;
      if (fresh) { if (isOpen) render(); marks(); }
      unread();
      if (d.rev > rev) load(); else schedule();
    },
    onUp: (up) => (up ? load() : schedule()),
  });
  // the connection or the page is back: look at once. A request from before may hang on the lost connection, so it does not wait for that
  function again() {
    tries = sendAt = 0;
    if (running && Date.now() - began > 2000) { dropped = stop; stop.abort(); }
    return running ? running.then(load) : load();
  }
  addEventListener("online", again);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") return again();
    back = true;
    leave();
  });
  addEventListener("pagehide", leave);
  function leave() { keep(); tell(true); }
  // sw.js got a notification for a new message: it is there now. A load that began before it may miss it, so one more after that
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", (e) => {
      if (e.data && e.data.type === "site:chat") (running || Promise.resolve()).then(load);
    });
  }

  const seenTo = () => +(getPref(SEEN) || 0), seenAlso = () => new Set((getPref(ALSO) || "").split(" ").filter(Boolean).map(Number));
  // The number of this browser and the server's (what the member read on another device): the higher one holds. A first visit
  // starts with nothing unread, and what another member read in this browser does not count.
  function readElsewhere(n, first) {
    told = Math.max(told, n);
    const other = first && getPref(WHO) && getPref(WHO) !== me;
    if (first && getPref(WHO) !== me) setPref(WHO, me);
    if (other) setPref(ALSO, "");
    if (other || getPref(SEEN) == null) setPref(SEEN, String(n || maxId()));
    else if (n > seenTo()) setPref(SEEN, String(n));
  }
  let told = 0, toldAt = 0, tellT = 0; // what the server knows, and when it was last told
  function tell(now) {
    clearTimeout(tellT);
    const n = seenTo(), rest = toldAt + TELL - Date.now();
    if (!me || n <= told) return;
    if (rest > 0 && now !== true) { tellT = setTimeout(tell, rest); return; }
    const had = told;
    told = n;
    toldAt = Date.now();
    api(API + "?read=" + n, { method: "POST", body: "{}", keepalive: true }).catch((e) => { if (!(e.status < 500) && told === n) told = had; }); // with the next look again
  }
  function unread() {
    if (isOpen && document.visibilityState === "visible") { // not in a window nobody looks at
      const had = seenTo(), r = readTo(msgs, me, had, seenAlso(), listed), also = [...r.also].join(" ");
      if (r.seen !== had) setPref(SEEN, String(r.seen));
      if (also !== (getPref(ALSO) || "")) setPref(ALSO, also);
    }
    const n = unreadOf(msgs, me, seenTo(), seenAlso()).length;
    const stuck = out.some((o) => o.late), say = stuck ? "!" : n > 9 ? "9+" : n ? String(n) : "";
    if (dot && dot.textContent !== say) dot.textContent = say;
    if (dot) { dot.hidden = !say; dot.classList.toggle("bad", stuck); }
    btn.setAttribute("aria-label", stuck ? t("chat.waiting") : n ? t("chat.unread", { n }) : t("chat.title"));
    tell();
  }

  /* ---------- what is not sent yet ---------- */
  const draft = () => (editing ? editing.had : { text: ta.value, pending, answer });
  let keepT = 0, synced = ""; // synced: the half-written message as this browser keeps it
  const keepSoon = () => { clearTimeout(keepT); keepT = setTimeout(keep, 400); };
  function keep() {
    clearTimeout(keepT);
    if (!owner) return;
    const d = draft();
    synced = JSON.stringify(d);
    const words = out.length || d.text.trim() || d.pending || d.answer ? JSON.stringify({ m: owner, out, ...d }) : "";
    if (words !== (getPref(UNSENT) || "")) setPref(UNSENT, words);
  }
  function kept() {
    try { const k = JSON.parse(getPref(UNSENT) || "null"); return k && k.m === owner && Array.isArray(k.out) ? k : null; } catch (e) { return null; }
  }
  function put(d) {
    ta.value = (d && d.text) || "";
    pending = (d && d.pending) || null;
    answer = (d && d.answer) || null;
    synced = JSON.stringify(draft());
    paintBox();
    if (isOpen) grow();
  }
  // Whose words these are. What the same member left here comes back; another member's is dropped unseen
  function own(member) {
    if (!member || member === owner) return;
    if (owner) { out = []; editing = null; put(null); } // the last opening here was somebody else's
    owner = member;
    const k = kept();
    if (k) {
      out = [...k.out.map((o) => ({ ...o, late: true })), ...out];
      if (!ta.value && !pending && !answer && !editing) put(k);
    }
    keep();
  }
  // another tab of this browser sent, wrote or deleted something
  addEventListener("storage", (e) => {
    if (e.key !== UNSENT || !owner) return;
    const k = kept();
    out = k ? k.out : [];
    if (!editing && JSON.stringify(draft()) === synced && !(document.activeElement === ta && document.hasFocus())) put(k);
    draw();
  });
  // signing out: nothing stays (the sign-in page keeps site_unsent only when the session ended by itself)
  document.addEventListener("click", (e) => {
    if (!(e.target.closest && e.target.closest('a[href="/__logout"]'))) return;
    owner = "";
    setPref(UNSENT, "");
  }, true);

  let sending = false, sendAt = 0, fails = 0; // sendAt: after a miss not before this time by itself
  const draw = () => (isOpen ? render() : unread());
  function late(cid, no) {
    if (!out.some((o) => !o.late || (no && o.cid === cid))) return;
    out = out.map((o) => (no ? (o.cid === cid ? { ...o, late: true, no: true } : o) : { ...o, late: true }));
    keep();
    draw();
  }
  // One after the other, in the order they were written. now: the member pressed something, so do not wait
  async function flush(now) {
    if (now) sendAt = 0;
    if (sending || !out.some((o) => !o.no) || Date.now() < sendAt) return;
    if (!me) return load(); // who this is comes with the first answer, and that one sends them
    sending = true;
    for (let o; (o = out.find((x) => !x.no)); ) {
      try {
        const d = await api(API, { method: "POST", body: JSON.stringify({ ...o.body, cid: o.cid }), signal: within(WAIT) });
        out = out.filter((x) => x.cid !== o.cid);
        keep();
        fails = 0;
        if (d.message) merge([d.message]);
        draw();
        marks();
      } catch (e) {
        const no = e.status === 400 || e.status === 403 || e.status === 413; // refused: again only by hand
        late(o.cid, no);
        if (no) { err.textContent = t("chat.err"); continue; }
        sendAt = Date.now() + nextLook("net", ++fails, true);
        load(); // is there a connection at all? The next good answer sends them
        break;
      }
    }
    sending = false;
  }

  /* ---------- drawing the list ---------- */
  function linkify(p, text) {
    for (const x of pieces(text)) {
      if (!x.url) { p.appendChild(document.createTextNode(x.text)); continue; }
      const a = el("a", "", x.text);
      a.href = x.url;
      // our own site opens here: a tab of the site, and on phones a chapter in the reader too
      if (!(a.origin === location.origin && (a.pathname === "/" || (a.pathname.startsWith("/theory/") && mm(SAME))))) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
      p.appendChild(a);
    }
  }
  // a link to one of the site's tabs: the place is opened without loading the page again
  function follow(e) {
    const a = e.target.closest(".cm-x a");
    if (!a || a.target || !isIndex || a.pathname !== "/" || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const q = new URLSearchParams(a.search), c = byId.get(+q.get("c")), day = q.get("date");
    if (a.search && !q.get("chat") && !c && !(q.get("event") && day && openEvent)) return; // something else: load it, in this window
    e.preventDefault();
    if (q.get("chat")) return show(q.get("chat"));
    if (c && goTo(c)) return;
    if (mm(PHONE)) close();
    if (q.get("event") && openEvent) openEvent(day, q.get("event"));
    else location.hash = a.hash || "#calendar";
  }
  function dayLabel(ymd) {
    const today = ymdTZ.format(new Date()), yest = ymdTZ.format(new Date(Date.now() - 864e5));
    return ymd === today ? t("chat.today") : ymd === yest ? t("chat.yesterday") : dLong(ymd);
  }
  function act(words, f) {
    const b = el("button", "cm-a", words);
    b.type = "button";
    b.addEventListener("click", () => f(b));
    return b;
  }
  // o: its entry in `out`, for a message that is not stored yet
  function item(m, o) {
    const li = el("li", "cm" + (o || m.member === me ? " mine" : "") + (o && !o.late ? " wait" : "") + (!o && m.id === tapped ? " on" : "") + (!o && m.id === lit.id && Date.now() < lit.until ? " flash" : ""));
    if (!o) li.id = "cm-" + m.id;
    const hd = el("div", "cm-h");
    const mem = who(m.member);
    const d = el("i", "cm-dot");
    if (mem) d.style.setProperty("--c", GCOLORS[mem.colorId]);
    hd.appendChild(d);
    hd.appendChild(el("b", "cm-n", nameOf(m.member)));
    const tm = el("time", "cm-t", hmTZ.format(new Date(m.ts)));
    tm.dateTime = new Date(m.ts).toISOString();
    hd.appendChild(tm);
    if (m.edited) hd.appendChild(el("span", "cm-ed", t("chat.edited")));
    const acts = el("div", "cm-acts");
    if (o && o.late) {
      hd.replaceChild(el("span", "cm-bad", t("chat.unsent")), tm);
      acts.classList.add("stay");
      acts.append(act(t("chat.again"), () => {
        out = out.map((x) => (x.cid === o.cid ? { ...x, late: false, no: false } : x));
        err.textContent = "";
        render();
        flush(true);
      }), act(t("chat.delete"), (b) => sure(b, () => { out = out.filter((x) => x.cid !== o.cid); keep(); render(); })));
    } else if (!o && m.member === me) acts.append(act(t("chat.edit"), () => edit(m)), act(t("chat.delete"), (b) => sure(b, () => remove(m))));
    else if (!o) acts.append(act(t("chat.reply"), () => { setAnswer(m); ta.focus(); }));
    if (acts.firstChild) hd.appendChild(acts);
    li.appendChild(hd);
    if (m.re) {
      const x = byId.get(m.re.id), r = x || m.re, q = el(x ? "button" : "div", "cm-q cm-re");
      if (x) { q.type = "button"; q.addEventListener("click", () => toMessage(x.id)); }
      q.appendChild(el("span", "cm-at", r.text ? nameOf(r.member) : t("chat.gone")));
      if (r.text) q.appendChild(el("q", "", norm(r.text).slice(0, 200)));
      li.appendChild(q);
    }
    if (m.quote) {
      const q = el("a", "cm-q");
      q.href = hrefOf(m);
      if (m.title) q.appendChild(el("span", "cm-at", m.title));
      q.appendChild(el("q", "", m.quote));
      q.appendChild(el("span", "cm-go", t("chat.go")));
      q.addEventListener("click", (e) => { if (goTo(m)) e.preventDefault(); });
      li.appendChild(q);
    }
    const p = el("p", "cm-x");
    linkify(p, m.text);
    li.appendChild(p);
    return li;
  }
  // This page: the comments on what is on screen, and the answers to them
  function isHere(m, here) {
    for (let k = 0; m && k < 20; k++) {
      if (m.quote && m.page) return here.has(m.page);
      m = m.re && byId.get(m.re.id);
    }
    return false;
  }
  const waiting = () => out.map((o) => ({ ...o.body, id: 0, ts: o.ts, member: owner || me, re: o.re, o }));
  function render() {
    const stay = atEnd();
    const here = herePages();
    const mine = msgs.filter((m) => isHere(m, here)), left = waiting();
    $('[data-f="here"] .n', box).textContent = mine.length ? String(mine.length) : "";
    const show = find ? msgs.filter((m) => holds([m.text, m.quote, m.title, nameOf(m.member)].join("\n"), find))
      : filter === "all" ? [...msgs, ...left] : [...mine, ...left.filter((m) => isHere(m, here))];
    list.textContent = "";
    if (!show.length) {
      const touch = mm(TOUCH);
      list.appendChild(el("li", "chat-empty", find ? t("chat.findNone") : filter === "all" ? t(touch ? "chat.emptyTouch" : "chat.empty") : t(touch ? "chat.emptyHereTouch" : "chat.emptyHere")));
    }
    let day = "", lined = false;
    for (const m of show) {
      if (!lined && news.has(m.id)) { lined = true; list.appendChild(el("li", "chat-new")).appendChild(el("span", "", t("chat.since"))); }
      const d = ymdTZ.format(new Date(m.ts));
      if (d !== day) { day = d; list.appendChild(el("li", "chat-day", dayLabel(d))); }
      list.appendChild(item(m, m.o));
    }
    if (stay) list.scrollTop = list.scrollHeight;
    listed = new Set(show.map((m) => m.id));
    unread();
  }
  // the first new message at the top of the list, or as far up as the list goes
  function toLine() {
    const line = $(".chat-new", list);
    if (line) list.scrollTop += line.getBoundingClientRect().top - list.getBoundingClientRect().top - 6;
    return !!line;
  }
  function flash(node) {
    if (!node) return;
    node.classList.remove("flash");
    void node.offsetWidth;
    node.classList.add("flash");
  }
  let lit = { id: 0, until: 0 }; // the message a notification opened: still lit when the list is drawn again meanwhile
  function light(id) {
    lit = { id, until: Date.now() + 1600 };
    const li = $("#cm-" + id, box);
    if (!li) return;
    li.scrollIntoView({ block: "nearest" });
    flash(li);
  }

  function toMessage(id) {
    if (!$("#cm-" + id, box)) { setFind(null); setFilter("all"); }
    light(id);
  }
  list.addEventListener("click", (e) => {
    follow(e);
    // a tap on a message shows what can be done with it (chat.css: on a computer the mouse does)
    const li = e.target.closest(".cm[id]"), sel = getSelection();
    if (!li || e.target.closest("a,button") || (sel && !sel.isCollapsed)) return;
    if (find) { setFind(null); setFilter("all"); light(+li.id.slice(3)); return; } // found: there it stands among the others
    tapped = tapped === +li.id.slice(3) ? 0 : +li.id.slice(3);
    $$(".cm[id]", list).forEach((x) => x.classList.toggle("on", x.id === "cm-" + tapped));
  });

  /* ---------- marks in the text ---------- */
  let markT = 0;
  function marks() {
    clearTimeout(markT);
    markT = setTimeout(markNow, 60);
  }
  function markNow() {
    const all = comments();
    for (const root of $$("[data-chat-page]")) {
      const page = root.dataset.chatPage;
      const also = root.dataset.chatMixed != null ? root.dataset.chatAlso : ""; // its Korean sections have their own comments
      const mine = all.filter((m) => m.page === page || (also && m.page === also));
      const sig = page + ":" + mine.map((m) => m.id).join(",");
      if (sigs.get(root) === sig) continue;
      if (sigs.has(root) || root.querySelector("mark.cm-mark")) unmark(root);
      sigs.set(root, sig);
      for (const m of mine) {
        const map = textMap(root, also ? (m.page === also ? "ko" : "en") : ""), hit = locate(map, m);
        if (hit) wrap(map, hit[0], hit[1], m.id, t("chat.markTitle"));
      }
    }
    if (jumpTo) {
      const mk = $(`mark.cm-mark[data-id="${jumpTo.id}"]`);
      if (mk && visible(mk)) {
        const id = jumpTo.id;
        jumpTo = null;
        requestAnimationFrame(() => {
          mk.scrollIntoView({ block: "center", behavior: mm("(prefers-reduced-motion: reduce)") ? "auto" : "smooth" });
          $$(`mark.cm-mark[data-id="${id}"]`).forEach(flash);
        });
      } else if (Date.now() > jumpTo.until) jumpTo = null;
    }
    // what is on screen changed (another tab, chapter or week): the This page list follows
    const here = [...herePages()].sort().join(" ");
    if (here !== lastHere) { lastHere = here; if (isOpen) render(); }
  }
  let lastHere = "";
  // tabs, chapters and weeks are drawn by other scripts: mark whatever comes on screen (changes inside the chat
  // itself and the bar are not the page's)
  new MutationObserver((recs) => {
    if (recs.some((r) => !box.contains(r.target) && !pop.contains(r.target))) marks();
  }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener("hashchange", () => { eventCtx = null; marks(); });

  /* ---------- where a comment lives ---------- */
  // The key says where its text is: theory/<part>/<chapter> (the chapter page, and the Theory tab), log/<week>/<member>
  // (the Research log), refs (References), event/<id> (a calendar event; its day is in anchor). A key with one more part,
  // such as theory/<part>/<chapter>/ko for the Korean sections of a data-chat-mixed chapter, opens the same place too.
  // Add your own kinds to both functions.
  function hrefOf(m) {
    const [kind, a, b] = (m.page || "").split("/");
    const c = "c=" + m.id;
    if (kind === "theory") return `/theory/${a}/${b}?${c}`;
    if (kind === "log") return `/?${c}#records/${a}/${b}`;
    if (kind === "refs") return `/?${c}#refs`;
    if (kind === "event") return `/?event=${encodeURIComponent(a)}&date=${encodeURIComponent(m.anchor || "")}#calendar`;
    return "/";
  }
  // Same page: scroll to the passage (opening the tab, chapter or week first). Returns false to follow the link.
  function goTo(m) {
    const [kind, a, b] = (m.page || "").split("/");
    if (kind === "event") {
      if (!openEvent) return false;
      if (mm(PHONE)) close();
      openEvent(m.anchor, a);
      return true;
    }
    const root = $$("[data-chat-page]").find((r) => (r.dataset.chatMixed != null ? r.querySelector(`mark.cm-mark[data-id="${m.id}"]`) : r.dataset.chatPage === m.page || r.dataset.chatAlso === m.page));
    if (!root && !isIndex) return false;
    if (mm(PHONE)) close();
    jumpTo = { id: m.id, until: Date.now() + 6000 };
    if (!root || !visible(root)) {
      const want = kind === "theory" ? `#theory/${a}/${b}` : kind === "log" ? `#records/${a}/${b}` : kind === "refs" ? "#refs" : "";
      if (!want) return false;
      if (location.hash !== want) location.hash = want;
    }
    marks();
    return true;
  }
  // a link from another page: /?c=<id>#… or /theory/<part>/<chapter>?c=<id>
  {
    const q = new URLSearchParams(location.search);
    const c = parseInt(q.get("c") || "", 10);
    if (c > 0) {
      jumpTo = { id: c, until: Date.now() + 10000 };
      q.delete("c");
      const rest = q.toString();
      history.replaceState(history.state, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
    }
  }

  /* ---------- open and close ---------- */
  let locked = false, pageY = 0;
  function place() {
    // wide screens: a panel under the header, which stays as it is (the reader's scrolls away, and the panel follows it up)
    const head = $(".bar") || $(".rd-top");
    const top = head ? Math.max(0, head.getBoundingClientRect().bottom) : 0;
    box.style.setProperty("--chat-top", top + "px");
    // phones: the sheet keeps its full height; only while the keyboard is up does it fit the part of the screen the
    // keyboard leaves (and the room kept for the home indicator goes, since the keyboard covers it)
    const vv = window.visualViewport;
    const kb = !!(vv && mm(PHONE) && vv.height < innerHeight - 120);
    box.classList.toggle("kb", kb);
    if (kb) {
      box.style.setProperty("--vv-h", vv.height + "px");
      box.style.setProperty("--vv-t", vv.offsetTop + "px");
    } else {
      box.style.removeProperty("--vv-h");
      box.style.removeProperty("--vv-t");
    }
  }
  // iPhone settles the keyboard over a few frames and does not always say when it is done: look again a little later
  const settle = () => { place(); setTimeout(place, 120); setTimeout(place, 400); setTimeout(place, 800); };
  function open(f) {
    setFind(null, true);
    if (f || !isOpen) setFilter(f || "all", true);
    const opening = !isOpen;
    if (!isOpen) {
      news = new Set(unreadOf(msgs, me, seenTo(), seenAlso()).map((m) => m.id));
      if (me) back = false;
      isOpen = true;
      place();
      box.hidden = false;
      scrim.hidden = !mm(PHONE);
      if (mm(PHONE) && !locked) { locked = true; pageY = scrollY; lockPage(); }
      document.documentElement.classList.add("chat-open");
      btn.setAttribute("aria-expanded", "true");
      requestAnimationFrame(() => box.classList.add("in"));
    }
    if (opening && ta.value) grow(); // the text of last time
    render();
    if (!(opening && toLine())) list.scrollTop = list.scrollHeight;
    load();
  }
  function close() {
    if (!isOpen) return;
    isOpen = false;
    eventCtx = null;
    news = new Set();
    tapped = 0;
    if (document.activeElement === ta) ta.blur();
    box.classList.remove("in");
    scrim.hidden = true;
    if (locked) {
      locked = false;
      unlockPage();
      if (Math.abs(scrollY - pageY) > 2) scrollTo(0, pageY); // the keyboard may have moved the page: put it back
    }
    document.documentElement.classList.remove("chat-open");
    btn.setAttribute("aria-expanded", "false");
    setTimeout(() => { if (!isOpen) box.hidden = true; }, 260);
    schedule();
  }
  pullToClose(box, { scroller: () => list, close });
  ta.addEventListener("focus", () => { if (isOpen) settle(); });
  ta.addEventListener("blur", () => { if (isOpen) settle(); });
  function setFilter(f, quiet) {
    filter = f === "here" ? "here" : "all";
    $$(".chat-tabs button", box).forEach((b) => b.setAttribute("aria-selected", String(b.dataset.f === filter)));
    if (!quiet) render();
  }
  setFilter("all", true);
  // the search takes the place of the title and the tabs, in the messages that are loaded (lib/chat.js RECENT and what came since)
  const findI = $(".chat-find", box), findB = $(".chat-fb", box);
  function setFind(s, quiet) {
    if (s === find) return;
    const was = find;
    find = s;
    box.classList.toggle("finding", s != null);
    findI.hidden = s == null;
    findB.setAttribute("aria-pressed", String(s != null));
    if (s == null) findI.value = "";
    if (!quiet && (s || was)) { render(); list.scrollTop = list.scrollHeight; }
  }
  findB.addEventListener("click", () => { setFind(find == null ? "" : null); if (find != null) findI.focus(); });
  findI.addEventListener("input", () => setFind(findI.value.trim()));
  btn.addEventListener("click", () => (isOpen ? close() : (open("all"), mm(TOUCH) || ta.focus())));
  $(".chat-x", box).addEventListener("click", close);
  scrim.addEventListener("click", close);
  $$(".chat-tabs button", box).forEach((b) => b.addEventListener("click", () => setFilter(b.dataset.f)));
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !isOpen || document.querySelector("dialog[open]")) return;
    if (find != null) setFind(null); else if (editing || answer) unset(); else close(); // first out of the search, the edit or the answer
  });
  addEventListener("resize", () => {
    if (!isOpen) return;
    place();
    scrim.hidden = !mm(PHONE);
    // turned or resized across the phone width: lock or free the page to match
    if (mm(PHONE) && !locked) { locked = true; pageY = scrollY; lockPage(); }
    else if (!mm(PHONE) && locked) { locked = false; unlockPage(); }
  });
  if (window.visualViewport) {
    const vvp = () => { if (isOpen && mm(PHONE)) place(); };
    visualViewport.addEventListener("resize", vvp);
    visualViewport.addEventListener("scroll", vvp);
  }
  addEventListener("scroll", () => { if (isOpen && !mm(PHONE)) place(); }, { passive: true });
  // the wheel over the panel moves its messages, never the page under it
  box.addEventListener("wheel", (e) => {
    const el = e.target === ta ? ta : list.contains(e.target) && list;
    if (!e.ctrlKey && !(el && el.scrollHeight > el.clientHeight)) e.preventDefault();
  }, { passive: false });

  // a tap on a marked passage: its comment
  document.addEventListener("click", (e) => {
    const mk = e.target.closest && e.target.closest("mark.cm-mark");
    if (!mk) return;
    const sel = getSelection();
    if (sel && !sel.isCollapsed) return;
    open("here");
    const li = $("#cm-" + mk.dataset.id, box);
    if (li) { li.scrollIntoView({ block: "nearest" }); flash(li); }
  });

  /* ---------- writing ---------- */
  // Over the box: the passage, the message that is answered, or the message that is edited; one of them at a time
  function paintBox() {
    const end = atEnd(), x = editing || answer || pending;
    qbox.hidden = !x;
    $(".chat-ql", qbox).textContent = editing ? t("chat.editing") : answer ? t("chat.replyTo", { name: nameOf(answer.member) }) : t("chat.quoting");
    $("q", qbox).textContent = x ? norm(x.quote || x.text) : "";
    $(".chat-qx", qbox).setAttribute("aria-label", t(editing || answer ? "chat.cancel" : "chat.unquote"));
    sendB.title = t(editing ? "chat.save" : "chat.send");
    sendB.setAttribute("aria-label", sendB.title);
    if (isOpen && end) list.scrollTop = list.scrollHeight;
  }
  function unset() {
    if (editing) { const had = editing.had; editing = null; put(had); } else { pending = answer = null; paintBox(); }
    err.textContent = "";
    keep();
  }
  function setQuote(q) {
    if (editing) unset();
    pending = q;
    answer = null;
    paintBox();
    keep();
  }
  function setAnswer(m) {
    if (editing) unset();
    pending = null;
    answer = { id: m.id, member: m.member, text: m.text.slice(0, 200) };
    paintBox();
    keep();
  }
  function edit(m) {
    editing = { id: m.id, text: m.text, had: draft() };
    err.textContent = "";
    ta.value = m.text;
    paintBox();
    grow();
    ta.focus();
    ta.setSelectionRange(m.text.length, m.text.length);
  }
  async function saveEdit(text) {
    const { id, text: old } = editing;
    if (text === old) return unset();
    sendB.disabled = true;
    try {
      const d = await api(API + "?id=" + id, { method: "PATCH", body: JSON.stringify({ text }), signal: within(WAIT) });
      merge([d.message]);
      if (editing && editing.id === id) unset();
      render();
    } catch (x) {
      err.textContent = t("chat.errEdit");
    } finally {
      sendB.disabled = false;
    }
  }
  $(".chat-qx", box).addEventListener("click", () => { unset(); ta.focus(); });
  function grow() {
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight + ta.offsetHeight - ta.clientHeight, 132) + "px"; // with its borders, or one line would scroll
  }
  ta.addEventListener("input", () => { grow(); keepSoon(); });
  ta.addEventListener("keydown", (e) => {
    // Enter sends on a keyboard (Shift+Enter: a new line); on touch screens Enter is a new line and the arrow sends.
    // Never while a Korean syllable is still being composed.
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229 && !mm(TOUCH)) {
      e.preventDefault();
      form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event("submit", { cancelable: true }));
    }
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = ta.value.trim();
    err.textContent = "";
    if (!text) { ta.focus(); return; }
    if (text.length > MAX_TEXT && [...text].length > MAX_TEXT) { err.textContent = t("chat.long"); return; }
    if (editing) return saveEdit(text);
    const q = pending, body = { text };
    if (q) Object.assign(body, { page: q.page, title: q.title, anchor: q.anchor || "", quote: q.quote, prefix: q.prefix || "", suffix: q.suffix || "" });
    if (answer) body.re = answer.id;
    out = [...out, { cid: newCid(), ts: Date.now(), body, ...(answer ? { re: answer } : {}) }];
    put(null);
    grow();
    keep();
    news = new Set();
    setFind(null, true);
    if (!isHere(waiting().pop(), herePages())) setFilter("all", true); // "This page" does not list it, and what was just written has to be in sight
    render();
    list.scrollTop = list.scrollHeight;
    flush(true);
  });
  // the second press means it
  function sure(b, f) {
    if (b.classList.contains("armed")) return f();
    b.classList.add("armed");
    b.textContent = t("chat.deleteSure");
    setTimeout(() => { b.classList.remove("armed"); b.textContent = t("chat.delete"); }, 3000);
  }
  async function remove(m) {
    try {
      await api(API + "?id=" + m.id, { method: "DELETE" });
      if (editing && editing.id === m.id) unset();
      merge([{ id: m.id, deleted: true }]);
      render();
      marks();
    } catch (x) {
      err.textContent = t("chat.errDel");
    }
  }

  /* ---------- select → Copy · Comment ---------- */
  function capture() {
    const sel = getSelection();
    if (!sel || !sel.rangeCount || sel.isCollapsed) return null;
    const r = sel.getRangeAt(0);
    const root = rootOf(r.commonAncestorContainer);
    if (!root) return null;
    const raw = norm(sel.toString()).trim();
    if (!raw) return null;
    const map = textMap(root), L = map.at.length;
    const before = (k) => { const a = map.at[k]; try { return r.comparePoint(a[0], a[1]) < 0; } catch (e) { return true; } };
    const inside = (k) => { const a = map.at[k]; try { return r.comparePoint(a[0], a[2] ? a[1] : a[1] + 1) <= 0; } catch (e) { return false; } };
    let lo = 0, hi = L;
    while (lo < hi) { const m = (lo + hi) >> 1; if (before(m)) lo = m + 1; else hi = m; }
    let si = lo;
    lo = si; hi = L;
    while (lo < hi) { const m = (lo + hi) >> 1; if (inside(m)) lo = m + 1; else hi = m; }
    let ei = lo - 1;
    const from = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
    const ko = root.dataset.chatMixed != null && langAt(from) === "ko";
    const q = { page: ko ? root.dataset.chatAlso : root.dataset.chatPage, quote: raw, prefix: "", suffix: "", anchor: "" };
    if (si < L && ei >= si) {
      while (si <= ei && map.s.charAt(si) === " ") si++;
      while (ei >= si && map.s.charAt(ei) === " ") ei--;
      if (ei >= si) {
        q.quote = map.s.slice(si, ei + 1);
        q.prefix = map.s.slice(Math.max(0, si - 40), si);
        q.suffix = map.s.slice(ei + 1, ei + 41);
      }
    }
    // the heading the passage sits under
    let h = null;
    for (const x of root.querySelectorAll("h1,h2,h3,h4")) {
      if (x.closest(SKIP)) continue;
      if (x.contains(r.startContainer) || x.compareDocumentPosition(r.startContainer) & Node.DOCUMENT_POSITION_FOLLOWING) h = x;
      else break;
    }
    const base = root.dataset.chatTitle || "";
    const ht = h ? norm(h.textContent).trim().slice(0, 80) : "";
    const idEl = h && (h.id ? h : h.closest("[id]"));
    q.anchor = idEl && root.contains(idEl) && idEl !== root ? idEl.id : "";
    q.title = ht && !base.endsWith(ht) ? (base ? base + " › " : "") + ht : base;
    return q;
  }
  let lastQ = null; // the passage as it was when the bar appeared (a tap on the bar may clear the selection first)
  const hidePop = () => { pop.hidden = true; pop.classList.remove("done"); };
  function showPop() {
    const sel = getSelection();
    if (!sel || !sel.rangeCount || sel.isCollapsed) return hidePop();
    const r = sel.getRangeAt(0);
    if (!rootOf(r.commonAncestorContainer) || !norm(sel.toString()).trim()) return hidePop();
    pop.hidden = false;
    pop.classList.remove("done");
    $('[data-a="copy"]', pop).textContent = t("chat.copy");
    if (mm(TOUCH)) {
      // Touch screens: the phone's own menu (Copy, Look Up, …) sits by the selection, so only Comment shows here, as
      // one bar at the bottom of the screen; at the top instead when the selection ends near the bottom
      lastQ = capture();
      const rs = r.getClientRects(), last = rs[rs.length - 1] || r.getBoundingClientRect();
      pop.classList.add("dock");
      pop.classList.toggle("up", last.bottom > innerHeight - 120);
      pop.style.left = pop.style.top = "";
      return;
    }
    pop.classList.remove("dock", "up");
    const rects = r.getClientRects(), first = rects[0] || r.getBoundingClientRect(), last = rects[rects.length - 1] || first;
    const pw = pop.offsetWidth, ph = pop.offsetHeight, vw = document.documentElement.clientWidth;
    const head = $(".bar") || $(".rd-top"), topSafe = head ? Math.max(0, head.getBoundingClientRect().bottom) : 0;
    let x, y;
    if (first.top - ph - 10 < topSafe) { x = last.right - pw / 2; y = last.bottom + 10; } else { x = first.left + first.width / 2 - pw / 2; y = first.top - ph - 8; }
    x = Math.max(8, Math.min(vw - pw - 8 - (isOpen ? box.offsetWidth : 0), x));
    pop.style.left = Math.round(x + scrollX) + "px";
    pop.style.top = Math.round(y + scrollY) + "px";
  }
  let popT = 0;
  const soon = () => { clearTimeout(popT); popT = setTimeout(showPop, mm(TOUCH) ? 400 : 10); };
  document.addEventListener("mouseup", (e) => { if (!pop.contains(e.target)) soon(); });
  document.addEventListener("keyup", (e) => { if (e.shiftKey || e.key === "Shift") soon(); });
  document.addEventListener("selectionchange", () => {
    const sel = getSelection();
    if (!sel || sel.isCollapsed) { clearTimeout(popT); popT = setTimeout(() => { const s2 = getSelection(); if (!s2 || s2.isCollapsed) hidePop(); }, 150); }
    else if (mm(TOUCH)) soon();
  });
  document.addEventListener("mousedown", (e) => { if (!pop.contains(e.target)) hidePop(); });
  // the bar moves with the page; when only a part of the page scrolls under it (AI log), it goes
  document.addEventListener("scroll", (e) => {
    if (pop.hidden || e.target === document || e.target === document.body || pop.classList.contains("dock")) return;
    const sel = getSelection();
    if (sel && sel.rangeCount && e.target.contains(sel.getRangeAt(0).commonAncestorContainer)) hidePop();
  }, { capture: true, passive: true });
  pop.addEventListener("mousedown", (e) => e.preventDefault()); // keep the selection when a button is pressed
  pop.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const sel = getSelection();
    if (b.dataset.a === "copy") {
      const txt = sel ? sel.toString() : "";
      const ok = () => { pop.classList.add("done"); b.textContent = t("chat.copied"); setTimeout(hidePop, 900); };
      const legacy = () => { try { document.execCommand("copy"); } catch (x) { /* blocked */ } ok(); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, legacy);
      else legacy();
      return;
    }
    const q = capture() || (pop.classList.contains("dock") ? lastQ : null);
    hidePop();
    lastQ = null;
    if (!q) return;
    if (sel) sel.removeAllRanges();
    eventCtx = null;
    setQuote(q);
    open();
    ta.focus();
  });

  /* ---------- the event dialog's Comment button (the calendar) ---------- */
  // ev: the event; quote: the words selected in its title or notes (or the title); then the dialog closes first,
  // because a modal dialog keeps everything else out of reach.
  function commentOn(ev, quote) {
    const page = "event/" + ev.id;
    eventCtx = { page };
    const q = norm(quote || ev.title || "").trim().slice(0, 2000);
    // above the quote: the event's date, and its title too when the quote is only part of it or from the notes
    const when = ev.start ? dLong(ev.start) : "";
    const title = [t("chat.event"), when, q === norm(ev.title).trim() ? "" : ev.title].filter(Boolean).join(" · ");
    setQuote({ page, title, anchor: ev.start || "", quote: q, prefix: "", suffix: "" });
    open();
    ta.focus();
  }
  const countFor = (page) => comments().filter((m) => m.page === page).length;

  /* ---------- a tapped notification (the page calls show for ?chat=<id>) ---------- */
  // A comment on a page: its passage, as "Go to text" does, with the chat beside it on wide screens. A plain message: the
  // chat. So too for one that is deleted, or a place that is gone. It loads first when the message is not here yet.
  async function show(id) {
    id = +id;
    await (byId.has(id) ? null : load());
    const m = byId.get(id), passage = !!(m && m.quote && m.page), wide = !mm(PHONE);
    if (passage && wide) { open("all"); light(id); }
    if (passage && goTo(m)) return;
    open("all");
    light(id);
  }

  own(member);
  load();
  return { open, close, commentOn, countFor, show };
}
