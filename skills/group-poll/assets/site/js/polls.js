// "Find a time": a member asks for a run of days, everyone marks the half hours they can make, and a time from the overlap goes
// on the shared calendar. Server: functions/api/polls.js, lib/polls.js. Markup: polls.html. Words: poll-strings.js.
//   const cal = createCalendar({ …, polls: () => polls });            (shared-google-calendar)
//   const polls = createPolls({ team, me, nameOf, cal });  polls.load();
//     team     { members: [{ id, colorId }] }     me()  the signed-in member { id }     nameOf(id)
//     openEvent(day, id)   optional: how the site shows an event; cal.focus when it is left out
//   polls.show(id)         one poll, for a tapped notification (/?poll=<id>)
//
// It starts from a button beside the calendar's title (computers) and in the New event window (phones). An open poll is the
// first line of Upcoming, and on a phone a line above the calendar until the member has answered.
// The window has three faces: the open polls, a new one, one poll. The whole grid is always in view (the rows share the
// height), so a finger on it marks and never scrolls; more than seven days turn like pages.
//
// Nothing ends a poll or closes its window by itself. "Add to calendar" leaves the poll open and offers to end it with that
// time; "End poll" asks once more on the button; one that somebody else ends says so where it is open. Marks that are not
// saved keep the window open (data-keep, sheet.js closeOutside) and stay in this browser, also over a reload; "Done" saves
// them and closes.
//
// "No time works" over my grid is a whole answer, so it is sent with the press. With times marked it asks once more. Pressed
// again it takes the answer back; a time that is marked and saved replaces it. A grid with nothing marked is no answer.
import { $, $$, esc, api, todayYMD, addDays, GCOLORS, getPref, setPref, KEPT } from "./cal-util.js";
import { t, dLong, dShort, stamp, errText } from "./cal-strings.js";
import { D } from "./i18n.js";
import "./poll-strings.js";
import * as G from "./poll-grid.js";

const EVERY = 60_000, EVERY_OPEN = 8_000; // how often the list is asked for: while the page is in view, while the window is open
const WIDE = matchMedia("(min-width: 821px)"); // my times and everyone's side by side (polls.css)
const CHEV = { l: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6"/></svg>', r: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6"/></svg>' };

const KEEP = KEPT + "_polls"; // localStorage: the marks not saved yet, { member: [[poll id, marks], …] }; goes on sign-out (cal-util.js forgetKept)
const LAST = KEPT + "_polllist"; // localStorage: the list of last time, drawn before the server answers: nothing is pushed down when it does
const SURE = { none: ["poll.none", "poll.noneSure"], delete: ["poll.delete", "poll.deleteSure"], end: ["poll.end", "poll.endSure"], with: ["poll.endWith", "poll.endSure"] }; // asked once more
const why = (e) => (D.en["poll.err." + e.code] ? t("poll.err." + e.code) : e.status ? errText(e.code, e.message) : t("poll.err.net"));

export function createPolls({ team, me, nameOf, cal, openEvent = (day, id) => cal.focus(day, id) }) {
  const { eventsOn, onCalendar, added } = cal;
  const dlg = $("#poll-dlg"), body = $("#poll-body"), head = $("#poll-h"), back = $("#poll-back");
  const ids = team.members.map((m) => m.id);
  const colorOf = (id) => GCOLORS[(team.members.find((m) => m.id === id) || {}).colorId] || "var(--ink4)";
  const drafts = new Map(); // poll id → my marks not saved yet
  let polls = [], loadedAt = 0, busy = false, writes = 0, read = false, seen = null; // seen: whose list of last time it is
  let asked = ""; // the event for which the calendar was read once more (drawPoll)
  let face = "", poll = null, page = 0, view = "mine", pick = null, cur = null, drag = null, line = null;

  const myId = () => (me() ? me().id : (seen && seen.me) || "");
  const keepList = () => setPref(LAST, JSON.stringify({ me: myId(), polls }));
  function readDrafts() { // once it is known whose browser this is
    if (read || !me()) return;
    read = true;
    try { for (const [id, s] of JSON.parse(getPref(KEEP) || "{}")[myId()] || []) if (id > 0 && /^([01]+|none)$/.test(s)) drafts.set(id, s); } catch (e) { /* nothing readable */ }
  }
  const over = (p) => p.to < todayYMD(); // its last day has passed: it asks nobody any more, and stays until somebody ends it
  const waiting = (p) => !p.done && !over(p) && !!myId() && !(myId() in p.votes);
  const saved = (p) => p.votes[myId()] || G.blank(p);
  const marks = (p) => { const d = drafts.get(p.id); return d && (d === G.NONE || d.length === G.blank(p).length) ? d : saved(p); }; // my answer
  const grid = (p) => (marks(p) === G.NONE ? G.blank(p) : marks(p)); // what my grid shows of it
  const dirty = (p) => marks(p) !== saved(p);
  // the marks changed, or were saved: what is left to save keeps the window open and stays in this browser
  function keep() {
    dlg.toggleAttribute("data-keep", face === "poll" && !!poll && dirty(poll));
    if (read) setPref(KEEP, drafts.size ? JSON.stringify({ [myId()]: [...drafts] }) : "");
  }
  const forget = (id) => { drafts.delete(id); keep(); };
  // what the overlap shows: the answers, with my own marks as they are on screen
  const votes = (p) => (drafts.has(p.id) ? { ...p.votes, [myId()]: marks(p) } : p.votes);
  const stateText = (p) => (waiting(p) ? t("poll.mark") : t("poll.n", { n: G.answered(p, ids), of: ids.length }));

  /* ---------- loading ---------- */
  async function load() {
    if (busy) return;
    if (!seen) {
      try { seen = JSON.parse(getPref(LAST) || "{}"); } catch (e) { seen = {}; }
      if (Array.isArray(seen.polls)) { polls = seen.polls; changed(); }
    }
    readDrafts();
    busy = true;
    const w = writes;
    try {
      const d = await api("/api/polls");
      if (w !== writes) { busy = false; return; } // something was sent meanwhile: this answer is older
      polls = d.polls;
      loadedAt = Date.now();
      keepList();
      for (const id of drafts.keys()) if (!polls.some((p) => p.id === id) && !(poll && poll.id === id)) drafts.delete(id);
      if (dlg.open && face === "poll" && poll) await again(); else if (dlg.open && face === "list") drawList();
      changed();
    } catch (e) { /* offline, or no database: the calendar goes on without polls */ }
    busy = false;
  }
  // the poll in the window, as it is now. Ended or deleted by somebody else: the window stays and says so
  async function again() {
    const id = poll.id;
    let now = polls.find((p) => p.id === id), gone = false;
    if (!now) try { now = (await api("/api/polls?id=" + id)).poll; } catch (e) { gone = e.status === 404; }
    if (!dlg.open || face !== "poll" || !poll || poll.id !== id || drag) return;
    if (gone) { forget(id); lost(t("poll.gone")); return; }
    if (!now || JSON.stringify(now) === JSON.stringify(poll)) return;
    const other = now.done !== poll.done || JSON.stringify(now.pick) !== JSON.stringify(poll.pick);
    poll = now;
    if (now.done) forget(id);
    if (other) drawPoll(); else paintAll();
  }
  const changed = () => { cal.renderSide(); paintBar(); };
  const put = (p) => { polls = polls.filter((x) => x.id !== p.id); if (!p.done) { polls.push(p); polls.sort((a, b) => a.id - b.id); } keepList(); changed(); };

  /* ---------- the window ---------- */
  function setFace(f, title) {
    face = f;
    dlg.dataset.face = f;
    head.textContent = title;
    back.hidden = f === "list" || !polls.length || (f === "poll" && polls.length < 2);
    dlg.removeAttribute("data-keep"); // nothing is typed or marked yet; keep() says when there is
    if (!dlg.open) dlg.showModal();
  }
  /** The button: the open polls, or a new one when there are none. */
  function start(title = "") {
    if (polls.length && !title) { setFace("list", t("poll.find")); drawList(); load(); } else drawNew(title);
  }
  const lost = (words) => { poll = null; setFace("gone", t("poll.find")); body.innerHTML = `<p class="dlg-note">${esc(words)}</p>`; };
  /** One poll, also from a notification; one that has ended with a time opens its event instead. */
  async function show(id) {
    readDrafts();
    let p = polls.find((x) => x.id === id), no = "";
    if (!p) {
      try { p = (await api("/api/polls?id=" + id)).poll; } catch (e) { no = why(e); }
    }
    if (!p) { lost(no); return; }
    const here = poll && poll.id === p.id && face === "poll" && dlg.open;
    if (p.done) drafts.delete(p.id);
    if (p.done && p.timed && !here) {
      poll = null;
      if (dlg.open) dlg.close();
      openEvent(p.pick.day, p.pick.event);
      return;
    }
    poll = p;
    if (!here) { page = 0; pick = cur = line = null; view = waiting(p) ? "mine" : "all"; }
    setFace("poll", p.title);
    drawPoll();
    if (Date.now() - loadedAt > 5_000) load(); // what the others did in the meantime
  }

  const rowHtml = (p) => `<li><button type="button" data-poll="${p.id}" style="--c:${waiting(p) ? "var(--accent)" : "var(--ink4)"}">
    <span class="up-d"><b>${stamp(p.from).big}</b>${esc(stamp(p.from).mon)}</span>
    <span class="up-t"><span class="tt"><span>${esc(p.title)}</span></span><span class="mt">${esc(stateText(p))}</span></span></button></li>`;
  const rows = () => [...polls].sort((a, b) => waiting(b) - waiting(a) || over(a) - over(b) || a.id - b.id);

  function drawList() {
    body.innerHTML = `<ol class="up-list">${rows().map(rowHtml).join("")}</ol>
      <div class="dlg-act"><span class="cal-spacer"></span><button class="btn primary" type="button" data-do="new">${esc(t("poll.new"))}</button></div>`;
  }

  function drawNew(title = "", from = addDays(todayYMD(), 1), to = addDays(from, 6)) {
    poll = null;
    setFace("new", t("poll.new"));
    body.innerHTML = `<form id="poll-form" novalidate>
      <label class="fld"><span>${esc(t("poll.title"))}</span><input name="title" maxlength="120" placeholder="${esc(t("poll.titlePh"))}" autocomplete="off"></label>
      <div class="dt-row allday">
        <label class="fld"><span>${esc(t("poll.from"))}</span><input type="date" name="from" min="${todayYMD()}" value="${from}"></label>
        <span class="dt-arrow" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>
        <label class="fld"><span>${esc(t("poll.to"))}</span><input type="date" name="to" min="${todayYMD()}" value="${to}"></label>
      </div>
      <p class="dlg-err" role="alert"></p>
      <div class="dlg-act"><span class="cal-spacer"></span><button class="btn primary" type="submit">${esc(t("poll.post"))}</button></div></form>`;
    const f = $("#poll-form").elements;
    f.title.value = title;
    dlg.toggleAttribute("data-keep", !!title);
    if (matchMedia("(hover:hover)").matches) setTimeout(() => f.title.focus(), 30); // no keyboard over the sheet on a phone
  }

  body.addEventListener("input", () => { if (face === "new") dlg.setAttribute("data-keep", ""); }); // something typed
  body.addEventListener("change", (e) => {
    const f = e.target.form && e.target.form.elements;
    if (e.target.name === "from" && f.to.value < f.from.value) f.to.value = f.from.value;
  });
  body.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target.elements, err = $(".dlg-err", body), btn = $("[type=submit]", body);
    const b = { title: f.title.value.trim(), from: f.from.value, to: f.to.value };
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
    const ps = G.pages(poll);
    page = Math.min(page, ps.length - 1);
    const turn = (n, k) => `<button class="btn ghost sq" type="button" data-turn="${n}" aria-label="${esc(t(k))}" title="${esc(t(k))}">${n < 0 ? CHEV.l : CHEV.r}</button>`;
    body.innerHTML = `<div class="pg-bar">${seg()}<span class="pg-span"></span>${ps.length > 1 ? `<div class="cal-nav">${turn(-1, "poll.prev")}${turn(1, "poll.next")}</div>` : ""}</div>
      <div class="pg-two" data-v="${view}">
        <section data-g="mine"><div class="pg-hd"><h3>${esc(t("poll.mine"))}</h3>${poll.done ? "" : act("none", "poll.none", "ghost small")}</div><div class="pg"></div><p class="pg-say" aria-live="polite"></p></section>
        <section data-g="all"><div class="pg-hd"><h3>${esc(t("poll.all"))}</h3></div><div class="pg"></div><p class="pg-say"></p></section>
      </div>
      <p class="pg-line" aria-live="polite"></p>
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
      $("[data-do=save]", body).disabled = !dirty(poll);
      $("[data-do=take]", body).disabled = !pick;
    }
    keep();
    paintLine();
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
    drag = { g, sec, id: e.pointerId, a: c, was: marks(poll), base, on: base[c.d * G.rows(poll) + c.s] !== "1" };
    dragTo(c);
  });
  function dragTo(c) {
    if (drag.g === "mine") {
      drafts.set(poll.id, G.paint(poll, drag.base, drag.a, c, drag.on));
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
    if (e.type === "pointercancel" && drag.g === "mine") drafts.set(poll.id, drag.was); // the system took the finger away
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
      if (g === "mine") drafts.set(poll.id, G.paint(poll, grid(poll), cur, cur, grid(poll)[cur.d * R + cur.s] !== "1"));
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
    if (dh) { if (!poll.done) drafts.set(poll.id, G.wholeDay(poll, grid(poll), Number(dh.dataset.d))); paintAll(); return; }
    const v = e.target.closest("[data-v]");
    if (v && v.matches("button")) { setView(v.dataset.v); return; }
    const turn = e.target.closest("[data-turn]");
    if (turn) { page += Number(turn.dataset.turn); cur = line = null; drawGrids(); return; }
    if (!b) return;
    if (k === "new") { drawNew(); return; }
    if (k === "close" && !dirty(poll)) { dlg.close(); return; }
    if (SURE[k] && !b.classList.contains("armed") && (k !== "none" || grid(poll).includes("1"))) { b.classList.add("armed"); b.textContent = t(SURE[k][1]); return; }
    const p = poll, err = $(".dlg-err", body);
    if (k === "none") {
      const was = marks(p) === G.NONE;
      b.classList.remove("armed");
      b.textContent = t("poll.none");
      err.textContent = "";
      line = null;
      if (was && saved(p) !== G.NONE) { forget(p.id); paintAll(); return; } // it had not been sent: back to what is saved
      drafts.set(p.id, was ? G.blank(p) : G.NONE);
      paintAll();
    }
    const send = async (o, method = "PATCH") => { writes++; try { return await api("/api/polls?id=" + p.id, { method, body: o && JSON.stringify(o) }); } finally { writes++; } };
    const mine = () => dlg.open && poll && poll.id === p.id; // the window still shows it when the answer comes
    err.textContent = "";
    b.disabled = true;
    try {
      if (k === "save" || k === "close") {
        const sent = marks(p), d = await send({ slots: sent });
        if (marks(p) === sent) forget(p.id);
        put(d.poll);
        if (mine()) { poll = d.poll; if (k === "close") dlg.close(); else setView("all"); }
      } else if (k === "none") {
        const sent = marks(p), d = await send({ slots: sent });
        if (marks(p) === sent) forget(p.id);
        put(d.poll);
        if (mine()) { poll = d.poll; b.disabled = false; paintAll(); }
      } else if (k === "take") {
        const d = await send({ pick: G.pickOf(p, pick) });
        put(d.poll);
        if (d.event) added(d.event);
        if (mine()) { poll = d.poll; drawPoll(); }
      } else if (k === "end" || k === "with" || k === "open") {
        const d = await send({ done: k !== "open", timed: k === "with" });
        put(d.poll);
        if (d.poll.done) forget(p.id);
        if (mine()) { poll = d.poll; drawPoll(); }
      } else if (k === "delete") {
        await send(undefined, "DELETE");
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
  dlg.addEventListener("close", () => { if (!dlg.open) { face = ""; poll = drag = line = null; } });

  /* ---------- on the Calendar tab ---------- */
  document.addEventListener("click", (e) => {
    const b = e.target.closest("#cal-poll,#ev-poll,#poll-bar,#up-list [data-poll]");
    if (!b) return;
    if (b.id === "ev-poll") { const f = $("#ev-form").elements.title.value.trim(); $("#ev-dlg").close(); start(f); } else if (b.dataset.poll) show(Number(b.dataset.poll)); else start();
  });
  // phones: the first poll that waits for my answer, as a line above the calendar
  function paintBar() {
    const p = rows().find(waiting), b = $("#poll-bar");
    if (!b) return;
    b.hidden = !p;
    if (p) { b.dataset.poll = p.id; b.innerHTML = `<b>${esc(p.title)}</b><span>${esc(t("poll.mark"))}</span>`; }
  }

  addEventListener("site:lang", () => {
    paintBar();
    if (!dlg.open) return;
    if (face === "poll") drawPoll(); else if (face === "list") { head.textContent = t("poll.find"); drawList(); } else if (face === "new") { const f = $("#poll-form").elements; drawNew(f.title.value, f.from.value, f.to.value); }
  });
  setInterval(() => { if (document.visibilityState === "visible" && Date.now() - loadedAt > (dlg.open ? EVERY_OPEN : EVERY) - 500) load(); }, EVERY_OPEN);
  addEventListener("focus", () => { if (Date.now() - loadedAt > 5_000) load(); });

  return {
    load, show, start,
    /** Upcoming's first lines: the open polls, those that wait for me on top. */
    lines: () => rows().map(rowHtml),
  };
}
