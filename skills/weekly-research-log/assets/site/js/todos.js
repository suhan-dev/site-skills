// To-dos: every "- [ ] …" and "- [x] …" line in a week's logs (logs/weekNN_MMDD/<member>.md and team.md), in one list.
// They live in the logs themselves, so each member keeps writing only their own file and nothing else stores them. A line in a
// member's log is theirs; a line in team.md belongs to the member it names ("- [ ] Book the lab bench — Alex"), else to the team.
// Nothing here is pressed to tick it, so nothing looks like a box to press: a dot for an open one, a tick for a done one. They
// are changed in the file on GitHub, and the list has a link there while the week is open.
//   todoBlock(week, team, edit)   the Research log's list for the week on screen (records.js)
//   createTodoCard({ team, … })   the calendar's right column: this week's open ones, one that several have only once
//   openTodos()                   all open ones, for the calendar: one that names a day stands on it (shared-google-calendar)
import { $, esc, todayIn, GCOLORS, nm } from "./rec-util.js";
import { t } from "./rec-strings.js";
import { getData } from "./load.js";

const ITEM = /^\s*[-*+]\s+\[([ xX])\]\s+(.*\S)\s*$/;
// what's shown of a line: its words without Markdown marks, "$h$" as h
const plain = (s) => s.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\$([^\s$](?:[^$]*?[^\s$\\])?)\$(?!\d)/g, "$1").replace(/[*_`~]+/g, "").replace(/\s+/g, " ").trim();
const namesOf = (m) => [m.full, m.en, m.name].filter(Boolean);
// the name stands in the text as a word of its own: "Ann" is not in "Annual report". Korean puts particles right behind a name, so
// what follows matters only after a Latin letter
const inText = (s, n) => new RegExp(`(^|[^\\p{L}\\p{N}])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}${/[a-z]$/i.test(n) ? "($|[^\\p{L}\\p{N}])" : ""}`, "u").test(s);

/** A week's to-dos → [{ who: member id or "team", text, done, part: the heading above it, file: "team" or the member whose file it is in }], in file order. */
export function todosOf(w, team) {
  const out = [];
  const read = (md, owner) => {
    let part = "";
    for (const line of String(md || "").split("\n")) {
      const h = /^#{1,6}\s+(.*)$/.exec(line.trim());
      if (h) { part = plain(h[1]); continue; }
      const m = ITEM.exec(line);
      if (!m) continue;
      const text = plain(m[2]);
      if (!text) continue;
      let who = owner;
      if (owner === "team") {
        const named = team.members.filter((x) => namesOf(x).some((n) => inText(text, n)));
        if (named.length === 1) who = named[0].id;
      }
      // "Book the lab bench — Alex": the name is shown beside it anyway
      const short = who === owner ? text : text.replace(/\s*[—–-]\s*([^—–-]+)$/, (all, n) => (team.members.some((x) => namesOf(x).includes(n.trim())) ? "" : all));
      out.push({ who, text: short || text, done: m[1] !== " ", part, file: owner });
    }
  };
  if (w.team) read(w.team.md, "team");
  for (const m of team.members) if ((w.people || {})[m.id]) read(w.people[m.id].md, m.id);
  return out;
}

/** The same to-do of several people as one: [{ text, who: [ids] }], in the order of the first of each. */
export function together(list) {
  const by = new Map(), key = (s) => s.toLowerCase().replace(/[\s.]+$/, "");
  for (const x of list) {
    const was = by.get(key(x.text));
    if (!was) by.set(key(x.text), { text: x.text, who: [x.who] }); else if (!was.who.includes(x.who)) was.who.push(x.who);
  }
  return [...by.values()];
}

const DOT = `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="2.6"/></svg>`, DONE = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 8.4 2.7 2.7L12 5.4"/></svg>`;

// whose a line is: the member's name (or "Team"), and their colour
const whose = (team) => {
  const m = (id) => team.members.find((x) => x.id === id);
  return { name: (id) => (m(id) ? nm(m(id)) : t("todo.team")), color: (id) => (m(id) && GCOLORS[m(id).colorId]) || "var(--ink4)" };
};

/** The Research log's list for one week (empty string when the week has no to-dos). edit(files): the link to change them (the files they are in), for an open week. */
export function todoBlock(w, team, edit) {
  const all = todosOf(w, team);
  if (!all.length) return "";
  const open = all.filter((x) => !x.done).length;
  const who = ["team", ...team.members.map((m) => m.id)];
  const groups = who.map((id) => [id, all.filter((x) => x.who === id)]).filter(([, l]) => l.length);
  const { name, color } = whose(team), link = edit ? edit([...new Set(all.map((x) => x.file))]) : "";
  return `<section class="todo-block" aria-label="${esc(t("todo.h"))}">
    <h3 class="todo-h"><span>${esc(t("todo.h"))}</span><small>${esc(t("todo.count", { open, done: all.length - open }))}</small>${link}</h3>
    <div class="todo-groups">${groups.map(([id, list]) => `<div class="todo-g" style="--c:${color(id)}"><p class="todo-who">${esc(name(id))}</p>
      <ul>${list.map((x) => `<li class="${x.done ? "done" : ""}"><b class="todo-sr">${esc(t(x.done ? "todo.isDone" : "todo.isOpen"))}</b>${x.done ? DONE : DOT}<span>${esc(x.text)}</span></li>`).join("")}</ul></div>`).join("")}</div>
  </section>`;
}

/* ---------- beside the calendar ---------- */
let opened = [];
/** The open to-dos of all weeks: [{ text, who, from, href }], the later week first. from: the week's first day, for a day without a
 *  year. One that is written in two weeks counts as the later one says. The same array for as long as nothing has changed. */
export const openTodos = () => opened;
function allOpen(weeks, hash) {
  const seen = new Set(), out = [];
  for (const w of [...weeks].reverse()) for (const x of w.todos) {
    const key = `${x.who} ${x.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (!x.done) out.push({ text: x.text, who: x.who, from: w.date, href: `${hash}${w.no}${x.who === "team" ? "" : "/" + x.who}` });
  }
  return out;
}

/** The calendar's right column (#todo-card): this week's open to-dos, each with whose it is; tap → that log in the Research log.
 *  Without the card in the page it only reads them for openTodos().
 *    team      team.json: members [{ id, name, colorId }]
 *    keep      a name in localStorage for the last answer, so the card stands there from the first paint and moves nothing when the
 *              new one comes. It is the team's data: give a name that is cleared at sign-out (KEPT + "_todos" of the calendar's
 *              cal-util.js). Left out: nothing is kept
 *    onChange  () => the to-dos are others than before (the calendar draws again)                                              */
export function createTodoCard({ team, dataUrl = "/data/records.json", hash = "#records/", keep = "", onChange = () => {} }) {
  const el = $("#todo-card"), { name, color } = whose(team);
  let data = null, raw = ""; // of the logs only the to-dos: { timeZone, weeks: [{ no, date, end, todos }] }
  function take(d, save) {
    const s = JSON.stringify(d);
    if (s === raw) return;
    raw = s;
    data = d;
    opened = allOpen(d.weeks, hash);
    if (save && keep) try { localStorage.setItem(keep, s); } catch (e) { /* nothing is kept */ }
    paint();
    onChange();
  }
  const load = async () => {
    const d = await getData(dataUrl, (x) => Array.isArray(x.weeks));
    if (d) take({ timeZone: d.timeZone, weeks: d.weeks.map((w) => ({ no: w.no, date: w.date, end: w.end, todos: todosOf(w, team).map(({ who, text, done }) => ({ who, text, done })) })).filter((w) => w.todos.length) }, true);
  };
  function paint() {
    if (!el || !data) return;
    const today = todayIn(data.timeZone);
    const w = data.weeks.find((x) => x.date <= today && today <= x.end);
    const open = w ? together(w.todos.filter((x) => !x.done)) : [];
    el.hidden = !open.length;
    if (!open.length) return;
    const shown = open.slice(0, 6);
    const one = (x) => (x.who.length === 1 ? x.who[0] : "team"); // of several: nobody's colour, and the log of the whole team
    el.innerHTML = `<h3 class="card-h"><span>${esc(t("todo.h"))}</span><a class="todo-all" href="${hash}${w.no}">${esc(t("rec.week", { n: w.no }))}</a></h3>
      <ol class="todo-list">${shown.map((x) => `<li><a href="${hash}${w.no}${one(x) === "team" ? "" : "/" + one(x)}" style="--c:${color(one(x))}">
        <span class="todo-t">${esc(x.text)}</span><span class="todo-m">${esc(x.who.map(name).join(", "))}</span></a></li>`).join("")}</ol>
      ${open.length > shown.length ? `<a class="todo-more" href="${hash}${w.no}">${esc(t("todo.more", { n: open.length - shown.length }))}</a>` : ""}`;
  }
  if (keep) try { const d = JSON.parse(localStorage.getItem(keep)); if (d && Array.isArray(d.weeks)) take(d); } catch (e) { /* nothing was kept */ }
  load();
  setInterval(() => { paint(); load(); }, 5 * 60e3); // paint: another week may have begun
  window.addEventListener("site:lang", paint);
}
