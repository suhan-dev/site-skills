// "Find a time": a member asks for a run of days, everyone marks the half hours they can make, and a time from the overlap goes
// on the shared calendar. Server: functions/api/polls.js, lib/polls.js. Markup: polls.html. Words: poll-strings.js.
//   const cal = createCalendar({ …, polls: () => polls });            (shared-google-calendar)
//   const polls = createPolls({ team, me, nameOf, cal });  polls.load();
//     team     { members: [{ id, colorId }] }     me()  the signed-in member { id }     nameOf(id)
//     openEvent(day, id)   optional: how the site shows an event; cal.focus when it is left out
//   polls.show(id)         one poll, for a tapped notification (/?poll=<id>)
//
// It starts from a button beside the calendar's title (computers) and in the New event window (phones). An open poll is the
// first line of Upcoming, and on a phone a line above the calendar; once the member has answered that line is quiet.
// The window has three faces: the open polls, a new one, one poll. The whole grid is always in view (the rows share the
// height), so a finger on it marks and never scrolls; more than seven days turn like pages.
//
// Nothing ends a poll or closes its window by itself. "Add to calendar" leaves the poll open and offers to end it with that
// time; "End poll" asks once more on the button; one that somebody else ends says so where it is open. Marks that are not
// saved keep the window open (data-keep, sheet.js closeOutside) and stay in this browser, also over a reload; "Close window"
// saves them and closes.
//
// An answer is written into this browser before it is sent (outbox.js), and shows at once. When it cannot be saved it goes out again
// by itself: when the connection is back, at the next opening, and whenever the polls are loaded. Until then the poll's line and
// its window say "Not saved yet". When the poll has ended meanwhile the answer is dropped, and they say that.
//
// Under the names stands who has not answered yet. "Undo" over my grid takes the last stroke back, or the press on "No time works".
// The member who asked can change the title; a new poll has the hours of the day that its form says.
//
// "No time works" over my grid is a whole answer, so it is sent with the press. With times marked it asks once more. Pressed
// again it takes the answer back; a time that is marked and saved replaces it. A grid with nothing marked is no answer.
import { $, $$, esc, api, todayYMD, addDays, GCOLORS, getPref, setPref, KEPT } from "./cal-util.js";
import { t, dLong, dShort, stamp, errText, paintWeekdays } from "./cal-strings.js";
import { D } from "./i18n.js";
import "./poll-strings.js";
import * as G from "./poll-grid.js";
import * as out from "./outbox.js";

const SLOW = 4_000, SEND = 15_000; // no answer from the server: it says "Not saved yet" after the first, and stops waiting after the second
const NEVER = ["done", "none", "slots", "newer", "member"]; // the server will never take this answer; anything else is tried again
const EVERY = 60_000, EVERY_OPEN = 8_000; // how often the list is asked for: while the page is in view, while the window is open
const WIDE = matchMedia("(min-width: 821px)"); // my times and everyone's side by side (polls.css)
const CHEV = { l: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6"/></svg>', r: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6"/></svg>' };

const LAST = KEPT + "_polllist"; // localStorage: the list of last time, drawn before the server answers: nothing is pushed down when it does
const SURE = { none: ["poll.none", "poll.noneSure"], delete: ["poll.delete", "poll.deleteSure"], end: ["poll.end", "poll.endSure"], with: ["poll.endWith", "poll.endSure"] }; // asked once more
const why = (e) => (D.en["poll.err." + e.code] ? t("poll.err." + e.code) : errText(e.code, e.message));

export function createPolls({ team, me, nameOf, cal, openEvent = (day, id) => cal.focus(day, id) }) {
  const { eventsOn, onCalendar, added } = cal;
  const dlg = $("#poll-dlg"), body = $("#poll-body"), head = $("#poll-h"), back = $("#poll-back");
  const ids = team.members.map((m) => m.id);
  const colorOf = (id) => GCOLORS[(team.members.find((m) => m.id === id) || {}).colorId] || "var(--ink4)";
  const nameF = $("#poll-name"), renameB = $("#poll-rename");
  const flying = []; // answers on their way to the server, oldest first: { id, slots, at, me, again: it waited in this browser }
  const fresh = new Set(); // polls whose answer is on its way for the first time: nothing to say yet
  const missed = new Map(); // poll id → a poll that had ended before my answer was saved: it stands in the list until I have read so
  let dayHours = [9, 24]; // the hours a new poll starts with: what the server says (lib/polls.js DAY_FROM, DAY_TO)
  let polls = [], loadedAt = 0, loading = null, writes = 0, seen = null; // seen: whose list of last time it is
  let asked = ""; // the event for which the calendar was read once more (drawPoll)
  let face = "", poll = null, page = 0, view = "mine", pick = null, cur = null, drag = null, line = null;
  let undo = null; // my times before the last stroke or press: { marks, answer, gave, page }
  let told = 0;    // the poll whose window says that it had ended before my answer was saved

  const myId = () => (me() ? me().id : (seen && seen.me) || "");
  const keepList = () => setPref(LAST, JSON.stringify({ me: myId(), polls }));
  const ownId = () => (me() ? me().id : ""); // outbox.js: nothing before it is known whose browser this is
  const over = (p) => p.to < todayYMD(); // its last day has passed: it asks nobody any more, and stays until somebody ends it
  const fits = (p, s) => s === G.NONE || (!!s && s.length === G.blank(p).length);
  const given = (p) => { const e = out.of(ownId(), p.id); return e && !e.lost && fits(p, e.slots) ? e : null; }; // my answer, not on the server yet
  const lost = (p) => !!(out.of(ownId(), p.id) || {}).lost;
  const answer = (p) => (given(p) || {}).slots || p.votes[myId()] || G.blank(p); // what I have answered
  const marks = (p) => { const s = out.marks(ownId())[p.id]; return fits(p, s) ? s : answer(p); }; // … with what I have marked since
  const grid = (p) => (marks(p) === G.NONE ? G.blank(p) : marks(p)); // what my grid shows of it
  const dirty = (p) => marks(p) !== answer(p);
  const late = (p) => !!given(p) && !fresh.has(p.id);
  const flies = (p) => flying.some((a) => a.id === p.id);
  const waiting = (p) => !p.done && !over(p) && !!myId() && !(myId() in p.votes) && !given(p);
  const running = () => polls.filter((p) => !over(p));
  const calls = (p) => lost(p) || late(p) || dirty(p) || waiting(p); // something is left to do or to know
  // what is not saved keeps the window open: marks, and a title that is being changed
  const naming = () => !nameF.hidden;
  const keep = () => dlg.toggleAttribute("data-keep", face === "poll" && !!poll && (dirty(poll) || (naming() && nameF.elements.title.value.trim() !== poll.title)));
  const mark = (p, s) => out.mark(ownId(), p.id, s === answer(p) ? "" : s);
  const forget = (id) => { out.mark(ownId(), id, ""); out.take(ownId(), id); keep(); };
  // what the overlap shows: the answers, with my own marks as they are on screen
  const votes = (p) => (dirty(p) || given(p) ? { ...p.votes, [myId()]: marks(p) } : p.votes);
  const stateText = (p) => (lost(p) ? t("poll.lost") : late(p) || dirty(p) ? t("poll.unsaved") : waiting(p) ? t("poll.mark") : t("poll.n", { n: G.answered(p, ids), of: ids.length }));

  /* ---------- loading ---------- */
  const load = () => (loading ||= ask().finally(() => { loading = null; }));
  async function ask() {
    if (!seen) {
      try { seen = JSON.parse(getPref(LAST) || "{}"); } catch (e) { seen = {}; }
      if (Array.isArray(seen.polls)) { polls = seen.polls; changed(); }
    }
    const w = writes;
    try {
      const d = await api("/api/polls");
      if (w !== writes) return; // something was sent meanwhile: this answer is older
      polls = d.polls;
      dayHours = d.hours || dayHours;
      loadedAt = Date.now();
      keepList();
      for (const id of Object.keys(out.marks(ownId())).map(Number)) if (!polls.some((p) => p.id === id) && !(poll && poll.id === id)) out.mark(ownId(), id, "");
      resend();
      await readMissed();
      if (dlg.open && face === "poll" && poll) await again(); else if (dlg.open && face === "list") drawList();
      changed();
    } catch (e) { /* offline, or no database: the calendar goes on without polls */ }
  }
  // the polls that had ended before my answer was saved are not in the list any more: each is asked for once
  async function readMissed() {
    for (const e of out.all(ownId())) {
      if (!e.lost || missed.has(e.id)) continue;
      try { missed.set(e.id, (await api("/api/polls?id=" + e.id)).poll); } catch (x) { if (x.status === 404) out.take(ownId(), e.id); } // nobody can open it any more
    }
  }
  // the poll in the window, as it is now. Ended or deleted by somebody else: the window stays and says so
  async function again() {
    const id = poll.id;
    let now = polls.find((p) => p.id === id), gone = false;
    if (!now) try { now = (await api("/api/polls?id=" + id)).poll; } catch (e) { gone = e.status === 404; }
    if (!dlg.open || face !== "poll" || !poll || poll.id !== id || drag) return;
    if (gone) { forget(id); says(t("poll.gone")); return; }
    if (!now || (JSON.stringify(now) === JSON.stringify(poll) && !lost(now))) return;
    const other = now.done !== poll.done || now.title !== poll.title || JSON.stringify(now.pick) !== JSON.stringify(poll.pick);
    poll = now;
    if (now.done) out.mark(ownId(), id, "");
    if (other || lost(now)) drawPoll(); else paintAll();
  }
  // there is a connection again, or the page is in front again: only while an answer waits
  const retry = () => { if (document.visibilityState === "visible" && !flying.length && out.all(ownId()).some((e) => !e.lost)) load(); };
  addEventListener("online", retry);
  document.addEventListener("visibilitychange", retry);
  const changed = () => { cal.renderSide(); paintBar(); };
  const put = (p) => { polls = polls.filter((x) => x.id !== p.id); if (!p.done) { polls.push(p); polls.sort((a, b) => a.id - b.id); } keepList(); changed(); };

  /* ---------- my answer on its way ---------- */
  // Answers go out one after another. Each carries its own poll and member, so one that is still on its way when the window
  // closes or shows another poll is saved all the same, and says nothing there.
  let sent = Promise.resolve();
  function give(p, slots) {
    const a = { id: p.id, slots, at: Date.now() }, id = ownId();
    if (!late(p)) fresh.add(p.id);
    out.put(id, a); // first into this browser, then on its way
    out.mark(id, p.id, "");
    post({ ...a, me: id });
  }
  function post(a) {
    flying.push(a);
    const go = () => send(a);
    sent = sent.then(go, go);
  }
  // the polls have just been read: what still waits here goes out again. An answer that arrived after all waits no longer; for a
  // poll that is not in the list any more the server says what became of it
  function resend() {
    const id = ownId();
    for (const e of out.all(id)) {
      if (e.lost || flying.some((a) => a.id === e.id)) continue;
      const p = polls.find((x) => x.id === e.id);
      if (p && (p.votes[id] || "") === (e.slots === G.NONE || e.slots.includes("1") ? e.slots : "")) out.take(id, e.id, e.at);
      else post({ ...e, me: id, again: true });
    }
  }
  async function send(a) {
    let bad = null, now = null;
    const here = () => dlg.open && face === "poll" && poll && poll.id === a.id;
    const slow = setTimeout(() => { fresh.delete(a.id); changed(); if (here()) paintAll(); }, SLOW);
    writes++;
    try {
      // me: the server refuses it if somebody else is signed in by now. age: how long it waited here, so it never takes the place
      // of a newer answer from this member's other device
      const b = { slots: a.slots, me: a.me, ...(a.again ? { age: Math.max(0, Date.now() - a.at) } : {}) };
      now = (await api("/api/polls?id=" + a.id, { method: "PATCH", body: JSON.stringify(b), ...(AbortSignal.timeout ? { signal: AbortSignal.timeout(SEND) } : {}) })).poll;
    } catch (x) { bad = x; }
    writes++;
    clearTimeout(slow);
    flying.shift();
    if (bad && bad.code === "done") out.lose(a.me, a.id, a.at); else if (!bad || NEVER.includes(bad.code)) out.take(a.me, a.id, a.at);
    if (!flying.some((x) => x.id === a.id)) fresh.delete(a.id);
    if (now) { put(now); if (here()) poll = now; }
    if (bad && NEVER.includes(bad.code)) (loading || Promise.resolve()).then(load); // what became of that poll
    changed();
    if (!here()) return;
    if (bad && NEVER.includes(bad.code) && !["done", "newer"].includes(bad.code)) $(".dlg-err", body).textContent = why(bad);
    if (!drag) paintAll(); // my dot fills in once the answer is saved
  }

  /* ---------- the window ---------- */
  function setFace(f, title) {
    face = f;
    dlg.dataset.face = f;
    head.textContent = title;
    back.hidden = f === "wait" || f === "list" || !polls.length || (f === "poll" && polls.length < 2);
    rename(false);
    dlg.removeAttribute("data-keep"); // nothing is typed or marked yet; keep() says when there is
    if (!dlg.open) dlg.showModal();
  }
  /** The button: the open polls, or a new one when there are none. title: from the New event window. */
  async function start(title = "") {
    if (!loadedAt) { // the site has just been opened: a poll may be running that is not in the list yet
      drawWait(title);
      await load();
      if (!dlg.open || face !== "wait") return;
      if (!loadedAt) { drawWait(title, true); return; }
    }
    if (polls.length && !title) { setFace("list", t("poll.find")); drawList(); if (Date.now() - loadedAt > 5_000) load(); } else drawNew(title);
  }
  let wait = null; // what the face "wait" says: { title, failed }
  function drawWait(title, failed = false) {
    wait = { title, failed };
    poll = null;
    setFace("wait", t("poll.find"));
    body.innerHTML = `<p class="dlg-note" role="status">${esc(t(failed ? "poll.noList" : "sync.loading"))}</p>${failed ? `<div class="dlg-act">${act("again", "gcal.retry")}</div>` : ""}`;
  }
  const says = (words) => { poll = null; setFace("gone", t("poll.find")); body.innerHTML = `<p class="dlg-note">${esc(words)}</p>`; };
  /** One poll, also from a notification; one that has ended with a time opens its event instead. */
  async function show(id) {
    let p = polls.find((x) => x.id === id) || missed.get(id), no = "";
    if (!p) {
      try { p = (await api("/api/polls?id=" + id)).poll; } catch (e) { no = why(e); }
    }
    if (!p) { says(no); return; }
    const here = poll && poll.id === p.id && face === "poll" && dlg.open;
    if (p.done) out.mark(ownId(), p.id, "");
    if (p.done && p.timed && !here && !lost(p)) {
      poll = null;
      if (dlg.open) dlg.close();
      openEvent(p.pick.day, p.pick.event);
      return;
    }
    poll = p;
    if (!here) { page = 0; pick = cur = line = undo = null; told = 0; view = waiting(p) || dirty(p) ? "mine" : "all"; }
    setFace("poll", p.title);
    drawPoll();
    if (Date.now() - loadedAt > 5_000) load(); // what the others did in the meantime
  }

  const rowHtml = (p) => `<li><button type="button" data-poll="${p.id}" style="--c:${calls(p) ? "var(--accent)" : "var(--ink4)"}">
    <span class="up-d"><b>${stamp(p.from).big}</b>${esc(stamp(p.from).mon)}</span>
    <span class="up-t"><span class="tt"><span>${esc(p.title)}</span></span><span class="mt">${esc(stateText(p))}</span></span></button></li>`;
  // first what waits for me, then the others, last those whose days are over
  const rows = () => [...polls, ...[...missed.values()].filter((p) => lost(p) && !polls.some((x) => x.id === p.id))].sort((a, b) => calls(b) - calls(a) || over(a) - over(b) || a.id - b.id);

  function drawList() {
    body.innerHTML = `<ol class="up-list">${rows().map(rowHtml).join("")}</ol>
      <div class="dlg-act"><span class="cal-spacer"></span><button class="btn primary" type="button" data-do="new">${esc(t("poll.new"))}</button></div>`;
  }

  const hours = (first, on) => Array.from({ length: 24 }, (_, i) => `<option value="${first + i}"${first + i === on ? " selected" : ""}>${G.hm((first + i) * 60)}</option>`).join("");
  function drawNew(title = "", from = addDays(todayYMD(), 1), to = addDays(from, 6), h0 = dayHours[0], h1 = dayHours[1]) {
    const open = running();
    poll = null;
    setFace("new", t("poll.new"));
    body.innerHTML = `<form id="poll-form" novalidate>
      ${open.length ? `<p class="dlg-note pg-open"><span>${esc(t("poll.running"))}</span> ${open.map((p) => `<button type="button" data-poll="${p.id}">${esc(p.title)}</button>`).join(" ")}</p>` : ""}
      <label class="fld"><span>${esc(t("poll.title"))}</span><input name="title" maxlength="120" placeholder="${esc(t("poll.titlePh"))}" autocomplete="off"></label>
      <div class="dt-row allday pg-pair">
        <label class="fld"><span>${esc(t("poll.from"))} <i class="wd" data-wd="from"></i></span><input type="date" name="from" min="${todayYMD()}" value="${from}"></label>
        <span class="dt-arrow" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>
        <label class="fld"><span>${esc(t("poll.to"))} <i class="wd" data-wd="to"></i></span><input type="date" name="to" min="${todayYMD()}" value="${to}"></label>
      </div>
      <div class="pg-pair pg-hours">
        <label class="fld"><span>${esc(t("poll.hourFrom"))}</span><select name="hourFrom">${hours(0, h0)}</select></label>
        <span class="dt-arrow" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>
        <label class="fld"><span>${esc(t("poll.hourTo"))}</span><select name="hourTo">${hours(1, h1)}</select></label>
      </div>
      <p class="dlg-err" role="alert"></p>
      <div class="dlg-act"><span class="cal-spacer"></span><button class="btn primary" type="submit">${esc(t("poll.post"))}</button></div></form>`;
    const f = $("#poll-form").elements;
    f.title.value = title;
    paintWeekdays($("#poll-form"));
    dlg.toggleAttribute("data-keep", !!title);
    if (matchMedia("(hover:hover)").matches) setTimeout(() => f.title.focus(), 30); // no keyboard over the sheet on a phone
  }

  body.addEventListener("input", () => { if (face === "new") dlg.setAttribute("data-keep", ""); }); // something typed
  body.addEventListener("change", (e) => {
    if (!e.target.form || e.target.form.id !== "poll-form") return;
    const f = e.target.form.elements, k = e.target.name;
    if (k === "from" && f.to.value < f.from.value) f.to.value = f.from.value;
    // at least one hour: the other end goes along
    if (k === "hourFrom" && +f.hourTo.value <= +f.hourFrom.value) f.hourTo.value = +f.hourFrom.value + 1;
    if (k === "hourTo" && +f.hourTo.value <= +f.hourFrom.value) f.hourFrom.value = f.hourTo.value - 1;
    paintWeekdays(e.target.form);
  });
  body.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target.elements, err = $(".dlg-err", body), btn = $("[type=submit]", body);
    const b = { title: f.title.value.trim(), from: f.from.value, to: f.to.value, hourFrom: Number(f.hourFrom.value), hourTo: Number(f.hourTo.value) };
    err.textContent = !b.title ? t("poll.err.title") : !b.from || !b.to ? t("poll.err.date") : b.to < b.from ? t("poll.err.order") : "";
    if (err.textContent) return;
    btn.disabled = true;
    try {
      const d = await api("/api/polls", { method: "POST", body: JSON.stringify(b) });
      put(d.poll);
      show(d.poll.id);
    } catch (x) { err.textContent = why(x); btn.disabled = false; }
  });

  /* ---------- one poll ---------- */
  const seg = () => `<div class="cal-view" role="group">${["mine", "all"].map((v) => `<button type="button" data-v="${v}" aria-pressed="${v === view}">${esc(t("poll." + v))}</button>`).join("")}</div>`;
  const who = () => ids.map((m) => { const yes = m in poll.votes; return `<span class="pw${yes ? " yes" : ""}" style="--c:${colorOf(m)}" title="${esc(t(yes ? "poll.yes" : "poll.no", { n: nameOf(m) }))}"><i></i>${esc(nameOf(m))}</span>`; }).join("");

  function drawPoll() {
    drag = null;
    if (lost(poll)) { told = poll.id; out.take(ownId(), poll.id); missed.delete(poll.id); changed(); } // the window says it now, and that is enough
    head.textContent = poll.title;
    if (poll.done) undo = null;
    if (!naming() || poll.done) rename(false);
    const ps = G.pages(poll);
    page = Math.min(page, ps.length - 1);
    const turn = (n, k) => `<button class="btn ghost sq" type="button" data-turn="${n}" aria-label="${esc(t(k))}" title="${esc(t(k))}">${n < 0 ? CHEV.l : CHEV.r}</button>`;
    body.innerHTML = `<div class="pg-bar">${seg()}<span class="pg-span"></span>${ps.length > 1 ? `<div class="cal-nav">${turn(-1, "poll.prev")}${turn(1, "poll.next")}</div>` : ""}</div>
      <div class="pg-two" data-v="${view}">
        <section data-g="mine"><div class="pg-hd"><h3>${esc(t("poll.mine"))}</h3>${poll.done ? "" : act("undo", "poll.undo", "ghost small") + act("none", "poll.none", "ghost small")}</div><div class="pg"></div><p class="pg-say" aria-live="polite"></p></section>
        <section data-g="all"><div class="pg-hd"><h3>${esc(t("poll.all"))}</h3></div><div class="pg"></div><p class="pg-say"></p></section>
      </div>
      <p class="pg-line" aria-live="polite"></p>
      <p class="pg-left" role="status"></p>
      ${putLine()}<p class="dlg-err" role="alert"></p>
      <div class="dlg-act">${poll.done ? act("open", "poll.open") : (poll.member === myId() ? act("delete", "poll.delete", "danger") : "") + act("end", "poll.end")}<span class="cal-spacer"></span>
        ${poll.done ? "" : act("take", "poll.take", "primary") + act("save", "poll.save", "primary")}${act("close", "poll.close")}</div>`;
    drawGrids();
    // a time that somebody else has just added: the calendar is read once more, then its line comes
    const ev = poll.done || !poll.pick ? "" : poll.pick.event;
    if (!ev || ev === asked || onCalendar(poll.pick.day, ev)) return;
    asked = ev;
    added().then(() => { if (dlg.open && poll && !drag && poll.pick && poll.pick.event === ev && onCalendar(poll.pick.day, ev)) drawPoll(); });
  }
  const act = (k, word, look = "ghost") => `<button class="btn ${look}" type="button" data-do="${k}">${esc(t(word))}</button>`;
  // the time that is on the calendar, with the offer to end the poll with it; an ended poll says what came of it
  function putLine() {
    const k = poll.pick && (poll.done ? poll.timed : onCalendar(poll.pick.day, poll.pick.event)) ? poll.pick : null;
    dlg.toggleAttribute("data-put", poll.done || !!k); // the rows make room for the line (polls.css)
    if (!poll.done && !k) return "";
    return `<div class="pg-put"><p><b>${esc(t(!poll.done ? "poll.on" : k ? "poll.picked" : "poll.ended"))}</b>${k ? `<span>${esc(`${dShort(k.day)} ${G.hm(k.t0)} – ${G.hm(k.t1)}`)}</span>` : ""}</p>${poll.done ? "" : act("with", "poll.endWith", "ghost small")}</div>`;
  }

  function drawGrids() {
    const ps = G.pages(poll), list = ps[page], R = G.rows(poll), n = Math.min(7, G.dayCount(poll));
    const a = G.dayAt(poll, list[0]), z = G.dayAt(poll, list[list.length - 1]);
    $(".pg-span", body).textContent = a === z ? dShort(a) : `${dShort(a)} – ${dShort(z)}`;
    $$("[data-turn]", body).forEach((b) => (b.disabled = !ps[page + Number(b.dataset.turn)]));
    let hours = "";
    for (let m = Math.ceil(poll.t0 / 60) * 60; m < poll.t1; m += 60) hours += `<span style="--s:${(m - poll.t0) / poll.step}">${G.hm(m).slice(0, 2)}</span>`;
    const evs = list.map((d) => eventsOn(G.dayAt(poll, d)));
    for (const sec of $$(".pg-two>section", body)) {
      const mine = sec.dataset.g === "mine", g = $(".pg", sec);
      const heads = list.map((d) => {
        const day = G.dayAt(poll, d), s = stamp(day), inner = `<span>${esc(s.dow)}</span><b>${s.big}</b>`;
        return mine ? `<button type="button" class="pg-d" data-d="${d}" title="${esc(dLong(day))}">${inner}</button>` : `<div class="pg-d" title="${esc(dLong(day))}">${inner}</div>`;
      }).join("");
      const cols = list.map((d, i) => `<div class="pg-c" data-d="${d}">${"<i></i>".repeat(R)}${evs[i].filter((e) => e.t1 > poll.t0 && e.t0 < poll.t1).map((e) => {
        const s0 = Math.max(0, (e.t0 - poll.t0) / poll.step), s1 = Math.min(R, (e.t1 - poll.t0) / poll.step);
        return `<b class="pg-e" style="--s:${s0};--l:${s1 - s0};--c:${e.color}"></b>`;
      }).join("")}</div>`).join("");
      g.style.setProperty("--n", n);
      g.style.setProperty("--r", R);
      g.innerHTML = `<div class="pg-h"><span></span>${heads}</div>
        <div class="pg-b" tabindex="0" role="application" aria-label="${esc(t(mine ? "poll.mine" : "poll.all"))}"><div class="pg-t">${hours}</div>${cols}</div>`;
    }
    paintAll();
  }

  // the cells, the buttons and the line under the grids, from the state
  function paintAll() {
    const R = G.rows(poll), m = grid(poll), v = votes(poll), N = ids.length, no = marks(poll) === G.NONE;
    for (const c of $$('[data-g="mine"] .pg-c', body)) {
      const d = Number(c.dataset.d);
      for (let s = 0; s < R; s++) {
        const i = c.children[s];
        i.className = `${m[d * R + s] === "1" ? "on" : ""}${cur && cur.g === "mine" && cur.d === d && cur.s === s ? " cur" : ""}`;
      }
    }
    for (const c of $$('[data-g="all"] .pg-c', body)) {
      const d = Number(c.dataset.d);
      for (let s = 0; s < R; s++) {
        const i = c.children[s], k = G.free(poll, v, ids, d, s).length;
        i.style.setProperty("--k", N ? Math.round((k / N) * 100) : 0);
        const inPick = pick && pick.d === d && s >= pick.s0 && s <= pick.s1;
        i.className = `${k ? "on" : ""}${inPick ? " pk" : ""}${inPick && s === pick.s0 ? " p0" : ""}${inPick && s === pick.s1 ? " p1" : ""}${cur && cur.g === "all" && cur.d === d && cur.s === s ? " cur" : ""}`;
      }
    }
    $('[data-g="mine"]', body).classList.toggle("no", no);
    const never = G.never(v, ids);
    $('[data-g="mine"] .pg-say', body).textContent = no ? t("poll.noneMine") : "";
    $('[data-g="all"] .pg-say', body).textContent = !never.length ? "" : never.length === N ? t("poll.noneAll") : t("poll.noneOf", { n: never.map(nameOf).join(", ") });
    if (!poll.done) {
      $("[data-do=none]", body).setAttribute("aria-pressed", String(no));
      $("[data-do=undo]", body).disabled = !undo;
      $("[data-do=save]", body).disabled = !dirty(poll) && (!given(poll) || flies(poll)); // one that waits can be sent by hand, too
      $("[data-do=take]", body).disabled = !pick;
    }
    keep();
    paintLine();
    const left = $(".pg-left", body), quiet = ids.filter((x) => !(x in poll.votes)).map(nameOf).join(", ");
    left.textContent = told === poll.id ? t("poll.lost") : late(poll) ? t("poll.unsavedLong") : quiet ? t(poll.done ? "poll.silent" : "poll.left", { n: quiet }) : poll.done ? "" : t("poll.allIn");
    left.classList.toggle("bad", told === poll.id || late(poll));
  }
  const timeText = (d, s0, s1) => `${dLong(G.dayAt(poll, d))} ${G.hm(G.minAt(poll, s0))} – ${G.hm(G.minAt(poll, s1 + 1))}`;
  // under the grids: the time pointed at (and what is in the calendar then), the time being taken and who can make it,
  // else who has answered
  function paintLine() {
    const el = $(".pg-line", body), at = line || (pick && view !== "mine" ? { g: "all", ...pick } : pick && WIDE.matches ? { g: "all", ...pick } : null);
    if (!at) { el.innerHTML = who(); return; }
    const t0 = G.minAt(poll, at.s0), t1 = G.minAt(poll, at.s1 + 1);
    let names = "";
    if (at.g === "all") {
      const can = G.free(poll, votes(poll), ids, at.d, at.s0, at.s1), never = G.never(votes(poll), ids);
      names = !can.length ? t("poll.nobody") : never.length && can.length + never.length === ids.length ? t("poll.allBut", { n: never.map(nameOf).join(", ") }) : can.map(nameOf).join(", ");
    }
    const evs = eventsOn(G.dayAt(poll, at.d)).filter((e) => e.t0 < t1 && e.t1 > t0).map((e) => e.title).join(", ");
    el.innerHTML = `<b>${esc(timeText(at.d, at.s0, at.s1))}</b>${names ? `<span>${esc(names)}</span>` : ""}${evs ? `<span class="pg-in">${esc(evs)}</span>` : ""}`;
  }

  /* ---------- marking and choosing: mouse, finger, keys ---------- */
  function cellAt(sec, x, y, clampD) {
    const cols = $$(".pg-c", sec);
    if (!cols.length) return null;
    let i = cols.findIndex((c) => { const r = c.getBoundingClientRect(); return x >= r.left - 1 && x < r.right + 1; });
    if (i < 0) { if (!clampD) return null; i = x < cols[0].getBoundingClientRect().left ? 0 : cols.length - 1; }
    const r = cols[i].getBoundingClientRect(), R = G.rows(poll), s = Math.floor(((y - r.top) / r.height) * R);
    if (!clampD && (s < 0 || s >= R)) return null;
    return { d: Number(cols[i].dataset.d), s: Math.max(0, Math.min(R - 1, s)) };
  }
  body.addEventListener("pointerdown", (e) => {
    const b = e.target.closest(".pg-b");
    if (!b || e.button || drag || poll.done) return;
    const sec = b.closest("section"), c = cellAt(sec, e.clientX, e.clientY);
    if (!c) return;
    e.preventDefault();
    b.focus({ preventScroll: true });
    try { b.setPointerCapture(e.pointerId); } catch (x) { /* the pointer is gone already */ }
    cur = null;
    const g = sec.dataset.g, base = grid(poll);
    drag = { g, sec, id: e.pointerId, a: c, was: before(), base, on: base[c.d * G.rows(poll) + c.s] !== "1" };
    dragTo(c);
  });
  // for Undo: my times as they are now. gave: the answer that the press itself gave, if it gave one
  const before = () => ({ marks: marks(poll), answer: answer(poll), gave: "", page });
  function dragTo(c) {
    if (drag.g === "mine") {
      mark(poll, G.paint(poll, drag.base, drag.a, c, drag.on));
      line = { g: "mine", d: c.d, s0: Math.min(drag.a.s, c.s), s1: Math.max(drag.a.s, c.s) };
    } else { pick = G.span(poll, drag.a, { d: drag.a.d, s: c.s }); line = null; }
    paintAll();
  }
  body.addEventListener("pointermove", (e) => {
    if (drag) { if (e.pointerId === drag.id) dragTo(cellAt(drag.sec, e.clientX, e.clientY, true)); return; }
    if (e.pointerType !== "mouse" || !poll) return;
    const b = e.target.closest(".pg-b"), sec = b && b.closest("section"), c = sec && cellAt(sec, e.clientX, e.clientY);
    const next = c ? { g: sec.dataset.g, d: c.d, s0: c.s, s1: c.s } : null;
    if (JSON.stringify(next) !== JSON.stringify(line)) { line = next; paintLine(); }
  });
  const drop = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.g === "mine") { if (e.type === "pointercancel") mark(poll, drag.was.marks); else if (marks(poll) !== drag.was.marks) undo = drag.was; } // cancel: the system took the finger away
    drag = null;
    if (e.pointerType !== "mouse") line = null;
    paintAll();
  };
  body.addEventListener("pointerup", drop);
  body.addEventListener("pointercancel", drop);
  body.addEventListener("pointerleave", () => { if (!drag && line && poll) { line = null; paintLine(); } });

  // arrows move, Space or Enter marks a slot (my times) or takes the hour from there (everyone); Shift + ↑ ↓ makes it longer or shorter
  body.addEventListener("keydown", (e) => {
    const b = e.target.closest(".pg-b");
    if (!b || poll.done) return;
    const g = b.closest("section").dataset.g, ps = G.pages(poll), R = G.rows(poll), step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (step) {
      e.preventDefault();
      if (g === "all" && e.shiftKey && pick && step[1]) pick = { ...pick, s1: Math.max(pick.s0, Math.min(R - 1, pick.s1 + step[1])) };
      else {
        const list = ps[page], c = cur && cur.g === g ? cur : { g, d: list[0], s: 0, fresh: true };
        if (c.fresh) cur = { g, d: c.d, s: c.s };
        else cur = { g, d: Math.max(list[0], Math.min(list[list.length - 1], c.d + step[0])), s: Math.max(0, Math.min(R - 1, c.s + step[1])) };
        line = { g, d: cur.d, s0: cur.s, s1: cur.s };
      }
      paintAll();
    } else if ((e.key === " " || e.key === "Enter") && cur && cur.g === g) {
      e.preventDefault();
      if (g === "mine") { undo = before(); mark(poll, G.paint(poll, grid(poll), cur, cur, grid(poll)[cur.d * R + cur.s] !== "1")); }
      else { pick = G.span(poll, cur); line = null; }
      paintAll();
    }
  });

  /* ---------- buttons ---------- */
  body.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-do]"), k = b && b.dataset.do;
    // a button that was pressed once and asks once more goes back when something else is pressed
    for (const x of $$(".armed", body)) if (x !== b) { x.classList.remove("armed"); x.textContent = t(SURE[x.dataset.do][0]); }
    const row = e.target.closest("[data-poll]");
    if (row) return show(Number(row.dataset.poll));
    const dh = e.target.closest("button.pg-d");
    if (dh) { if (!poll.done) { undo = before(); mark(poll, G.wholeDay(poll, grid(poll), Number(dh.dataset.d))); } paintAll(); return; }
    const v = e.target.closest("[data-v]");
    if (v && v.matches("button")) { setView(v.dataset.v); return; }
    const turn = e.target.closest("[data-turn]");
    if (turn) { page += Number(turn.dataset.turn); cur = line = null; drawGrids(); return; }
    if (!b) return;
    if (k === "new") { drawNew(); return; }
    if (k === "again") { start(wait.title); return; }
    if (k === "close" || k === "save") { // what is marked is my answer: it shows at once, and goes out by itself
      if (!poll.done && (k === "save" || dirty(poll))) give(poll, marks(poll));
      undo = null;
      $(".dlg-err", body).textContent = "";
      changed();
      if (k === "close") dlg.close(); else setView("all");
      return;
    }
    if (k === "undo") { // the last stroke, or the press on "No time works", never happened
      const u = undo;
      undo = null;
      if (u.gave && answer(poll) === u.gave) give(poll, u.answer); // that press was sent, so this is, too
      mark(poll, u.marks);
      page = u.page;
      line = cur = null;
      drawGrids();
      changed();
      return;
    }
    if (SURE[k] && !b.classList.contains("armed") && (k !== "none" || grid(poll).includes("1"))) { b.classList.add("armed"); b.textContent = t(SURE[k][1]); return; }
    const p = poll, err = $(".dlg-err", body);
    if (k === "none") { // a whole answer: it goes with the press, and once more takes it back
      const u = before(), was = marks(p) === G.NONE;
      b.classList.remove("armed");
      b.textContent = t("poll.none");
      err.textContent = "";
      line = null;
      if (was && late(p) && !flies(p) && p.votes[myId()] !== G.NONE) { forget(p.id); undo = null; } // it never arrived: back to what is saved
      else { u.gave = was ? G.blank(p) : G.NONE; undo = u; give(p, u.gave); }
      paintAll();
      changed();
      return;
    }
    const tell = async (o, method = "PATCH") => { writes++; try { return await api("/api/polls?id=" + p.id, { method, body: o && JSON.stringify(o) }); } finally { writes++; } };
    const mine = () => dlg.open && poll && poll.id === p.id; // the window still shows it when the answer comes
    err.textContent = "";
    b.disabled = true;
    try {
      if (k === "take") {
        const d = await tell({ pick: G.pickOf(p, pick) });
        put(d.poll);
        if (d.event) added(d.event);
        if (mine()) { poll = d.poll; drawPoll(); }
      } else if (k === "end" || k === "with" || k === "open") {
        const d = await tell({ done: k !== "open", timed: k === "with" });
        put(d.poll);
        if (d.poll.done) out.mark(ownId(), p.id, "");
        if (mine()) { poll = d.poll; drawPoll(); }
      } else if (k === "delete") {
        await tell(undefined, "DELETE");
        polls = polls.filter((x) => x.id !== p.id);
        keepList();
        forget(p.id);
        if (mine()) dlg.close();
        changed();
      }
    } catch (x) {
      if (x.code === "done" || x.code === "busy") load();
      err.textContent = why(x);
      b.disabled = false;
    }
  });
  function setView(v) {
    view = v;
    line = cur = null;
    $(".pg-two", body).dataset.v = v;
    dlg.dataset.v = v;
    $$(".pg-bar [data-v]", body).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
    paintAll();
  }
  $$("[data-close]", dlg).forEach((b) => b.addEventListener("click", () => dlg.close())); // a press outside and a pull down: sheet.js sheetDialogs
  back.addEventListener("click", () => { poll = null; setFace("list", t("poll.find")); drawList(); });
  dlg.addEventListener("close", () => {
    if (dlg.open) return; // this event comes late: a poll was opened again in the meantime, and must stay the open one
    face = "";
    poll = drag = line = undo = null;
    told = 0;
    changed(); // marks that are not saved: its line says so
  });

  /* ---------- the title ---------- */
  // the member who asked can change it while the poll is open: a field in the title's place
  function rename(on) {
    const may = face === "poll" && !!poll && !poll.done && poll.member === ownId();
    nameF.hidden = !(on && may);
    head.hidden = on && may;
    renameB.hidden = !may || on;
    if (!on || !may) return;
    const f = nameF.elements.title;
    f.value = poll.title;
    f.focus();
    f.select();
  }
  renameB.addEventListener("click", () => rename(true));
  $("#poll-name-x").addEventListener("click", () => { rename(false); keep(); });
  nameF.addEventListener("input", keep);
  nameF.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); rename(false); keep(); } }); // the window stays
  nameF.addEventListener("submit", async (e) => {
    e.preventDefault();
    const p = poll, title = nameF.elements.title.value.trim(), here = () => dlg.open && face === "poll" && poll && poll.id === p.id;
    if (!title) { nameF.elements.title.focus(); return; }
    let no = "";
    writes++;
    try { if (title !== p.title) put((await api("/api/polls?id=" + p.id, { method: "PATCH", body: JSON.stringify({ title }) })).poll); } catch (x) { no = why(x); }
    writes++;
    if (!here()) return;
    if (!no) { poll = polls.find((x) => x.id === p.id) || poll; head.textContent = poll.title; rename(false); }
    $(".dlg-err", body).textContent = no;
    keep();
  });

  /* ---------- on the Calendar tab ---------- */
  document.addEventListener("click", (e) => {
    const b = e.target.closest("#cal-poll,#ev-poll,#poll-bar,#up-list [data-poll]");
    if (!b) return;
    if (b.id === "ev-poll") { const f = $("#ev-form").elements.title.value.trim(); $("#ev-dlg").close("moved"); start(f); } else if (b.dataset.poll) show(Number(b.dataset.poll)); else start();
  });
  // phones: one open poll as a line above the calendar, first the one that waits for me. Once I have answered it stays, quietly:
  // it is the way to the overlap where the list is far below
  function paintBar() {
    const p = rows().find((x) => calls(x) || !over(x)), b = $("#poll-bar");
    if (!b) return;
    b.hidden = !p;
    if (!p) return;
    b.dataset.poll = p.id;
    b.classList.toggle("quiet", !calls(p));
    b.innerHTML = `<b>${esc(p.title)}</b><span>${esc(stateText(p))}</span>`;
  }

  addEventListener("site:lang", () => {
    paintBar();
    if (!dlg.open) return;
    if (face === "poll") drawPoll(); else if (face === "list") { head.textContent = t("poll.find"); drawList(); } else if (face === "new") { const f = $("#poll-form").elements; drawNew(f.title.value, f.from.value, f.to.value, Number(f.hourFrom.value), Number(f.hourTo.value)); } else if (face === "wait") drawWait(wait.title, wait.failed);
  });
  setInterval(() => { if (document.visibilityState === "visible" && Date.now() - loadedAt > (dlg.open ? EVERY_OPEN : EVERY) - 500) load(); }, EVERY_OPEN);
  addEventListener("focus", () => { if (Date.now() - loadedAt > 5_000) load(); });

  return {
    load, show, start,
    /** Upcoming's first lines: the open polls, those that wait for me on top. */
    lines: () => rows().map(rowHtml),
  };
}
