// Research log tab: shows logs/weekNN_MMDD/team.md (meeting notes) and <id>.md (personal logs) as week tabs.
// Data comes from records.json, written by build_records.py. Logs are written on GitHub; this tab links to the right
// page (edit, view, or a new file with the template filled in).
//
// A week runs 7 days from its first day. Once its last day has passed in the team's time zone, it is closed: a lock in
// its tab, a "Closed" line, and no edit links (the record-lock check on GitHub refuses edits too).
//
// Over the logs stand the week's to-dos, taken out of the logs' own task lists (todos.js).
import { $, esc, todayIn, diffDays, addDays, md, dow, GCOLORS, nm, keepPairs, sideStrip } from "./rec-util.js";
import { t, dShort, dLong, dayName } from "./rec-strings.js";
import { renderMd, isBlank } from "./md.js";
import { todoBlock } from "./todos.js";
import { fileOf, notLoaded, waiting } from "./load.js"; // team-site-design-system

// Templates for a new file (GitHub's new-file page opens with them). Change them to the team's own headings;
// keep them in the team's documentation language: they do not follow the EN | KO button.
const TPL_DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const TEAM_TPL = (w) => `# Week ${w.no} · ${md(w.date)} (${TPL_DOW[dow(w.date)]}) —

- Scribe:
- Attendees:

## Decisions this week
-

## Progress
| Topic | Owner | This week | Next week |
|---|---|---|---|
| | | | |
| | | | |

## To do by next week
- [ ]
`;

const PERSON_TPL = (w, name) => `# ${name} · Week ${w.no} (${md(w.date)})

## Done
-

## Learned · results
-

## Stuck · questions
-

## Next week
- [ ]

## Links (notes · code · figures)
-
`;

// The first heading of a log repeats what stands over it: the week, the date, whose it is, and the title of the week ("# Week 3 ·
// 1.19 (Tue) — Model vs data"). It is left out, unless it says something more.
export const withoutHead = (md, known) => String(md || "").replace(/^\s*#[ \t]+(.*)\n?/, (all, h) => {
  const more = known.filter(Boolean).reduce((s, x) => s.split(x).join(" "), h).replace(/week\s*\d+|\d+\s*주차|\([^)]*\)|\d+[./]\d+/gi, " ");
  return /[\p{L}\p{N}]/u.test(more) ? all : "";
});

const LOCK = `<svg class="lk" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 7V5.5a3.5 3.5 0 0 1 7 0V7"/><rect x="3" y="7" width="10" height="7" rx="1.6"/></svg>`;
const EXT = `<span class="ext" aria-hidden="true">↗</span>`;

// ctx: { team, me, dataUrl, imgBase, hash, templates }
//   team      team.json: repo ("owner/name"), branch, members [{ id, name, colorId }]
//   me        () => the signed-in member { id } or null: their own log tab opens first
//   dataUrl   where records.json is ("/data/records.json")
//   imgBase   where the build copied the images ("/repo/")
//   hash      the address prefix for a week ("#records/"), or "" to leave the address alone
//   templates { team(w), person(w, name) } to replace the default templates
export function createRecords(ctx) {
  const { team, me = () => null, dataUrl = "/data/records.json", imgBase = "/repo/", hash = "#records/" } = ctx;
  const teamTpl = (ctx.templates && ctx.templates.team) || TEAM_TPL;
  const personTpl = (ctx.templates && ctx.templates.person) || PERSON_TPL;
  const repo = team.repo, branch = team.branch || "main";
  const gh = (kind, path) => `https://github.com/${repo}/${kind}/${branch}/${path.split("/").map(encodeURIComponent).join("/")}`;
  const ghNew = (dir, name, value) => `https://github.com/${repo}/new/${branch}/${dir.split("/").map(encodeURIComponent).join("/")}?filename=${encodeURIComponent(name)}&value=${encodeURIComponent(value)}`;
  let data = null;
  let cur = 0;
  let person = null;
  let shown = ""; // what #week-body holds
  let seq = 0; // the newest drawing of a week: an older one that is still waiting for its math gives up

  const today = () => todayIn(data && data.timeZone);
  // closed once the week's last day has passed (team time): the same rule as tools/check_record_lock.py and weeks.py
  const isLocked = (w) => today() > w.end;

  const file = fileOf(dataUrl, (d) => Array.isArray(d.weeks));
  const ensure = async () => (data = await file()); // null when it did not come. A page may ask before the tab is pressed

  // the week that holds today; before the first week, the first week with a folder; after the last, the last
  function defaultWeek() {
    const td = today();
    const ws = data.weeks;
    if (!ws.length) return 0;
    if (td < ws[0].date) return Math.max(0, ws.findIndex((w) => w.exists));
    let idx = ws.length - 1;
    for (let i = 0; i < ws.length; i++) if (ws[i].date <= td) idx = i;
    return idx;
  }

  function renderTabs() {
    const td = today();
    $("#week-tabs").innerHTML = data.weeks.map((w, i) => {
      const now = td >= w.date && diffDays(w.date, td) < 7;
      const has = w.exists && (w.team && !isBlank(w.team.md) || Object.values(w.people || {}).some((p) => p && !isBlank(p.md)));
      const locked = isLocked(w);
      return `<button type="button" role="tab" data-week="${i}" aria-selected="${i === cur}" class="${w.exists ? "" : "empty"} ${now ? "now" : ""} ${locked ? "locked" : ""}" title="${esc(t("rec.tip", { n: w.no, a: dLong(w.date), b: dLong(w.end) }))}${locked ? " · " + esc(t("rec.locked")) : ""}">
        <b>${locked ? LOCK : ""}${esc(t("rec.week", { n: w.no }))}${has ? `<span class="dot" title="${esc(t("rec.hasLog"))}"></span>` : ""}</b><small>${esc(dShort(w.date))} – ${esc(dShort(w.end))}${now ? ` · <em>${esc(t("rec.thisWeek"))}</em>` : ""}</small></button>`;
    }).join("");
    const rows = data.weeks.map((w) => `<tr class="${isLocked(w) ? "locked" : ""}${td >= w.date && !isLocked(w) ? " now" : ""}"><td>${esc(t("rec.week", { n: w.no }))}</td><td>${esc(dLong(w.date))} – ${esc(dLong(w.end))}</td><td>${esc(t("rec.closesAt", { d: dLong(addDays(w.end, 1)) }))}</td><td>${isLocked(w) ? `${LOCK}${esc(t("rec.locked"))}` : td >= w.date ? esc(t("rec.thisWeek")) : ""}</td></tr>`).join("");
    const w0 = data.weeks[0];
    const rule = w0 ? t("rec.tableP", { a: dayName(w0.date), b: dayName(w0.end), tz: esc(data.timeZone || "") }) : "";
    $("#week-table").innerHTML = `<summary>${esc(t("rec.tableSum"))}</summary><p>${rule}</p><table><thead><tr><th>${esc(t("rec.thWeek"))}</th><th>${esc(t("rec.thDates"))}</th><th>${esc(t("rec.thCloses"))}</th><th></th></tr></thead><tbody>${rows}</tbody></table>`;
    sideStrip($("#week-tabs"), $(`#week-tabs [data-week="${cur}"]`));
  }

  // chat: the data-chat-page / data-chat-title attributes that let the text take comments (team-chat). known: what the first heading may repeat
  async function docCard(title, file, dir, newLink, locked, chat = "", known = []) {
    const head = `<header><h3>${esc(title)}</h3><span class="sp"></span>
      ${file && !locked ? `<a href="${gh("edit", file.path)}" target="_blank" rel="noopener">${esc(t("rec.edit"))}${EXT}</a>` : ""}
      ${file && locked ? `<a href="${gh("blob", file.path)}" target="_blank" rel="noopener">${esc(t("rec.viewGh"))}${EXT}</a>` : ""}</header>`;
    if (!file) {
      return `<article class="doc-card">${head}<div class="empty-box"><p>${esc(locked ? t("rec.noTeamLocked") : t("rec.noFile"))}</p>${newLink && !locked ? `<a class="btn ghost small" href="${newLink}" target="_blank" rel="noopener">${esc(t("rec.create"))}${EXT}</a>` : ""}</div></article>`;
    }
    if (isBlank(file.md)) {
      return `<article class="doc-card">${head}<div class="empty-box"><p>${esc(locked ? t("rec.blankLocked") : t("rec.blank"))}</p>${locked ? "" : `<a class="btn ghost small" href="${gh("edit", file.path)}" target="_blank" rel="noopener">${esc(t("rec.write"))}${EXT}</a>`}</div></article>`;
    }
    const html = await renderMd(withoutHead(file.md, known), { dir, repo, branch, imgBase });
    return `<article class="doc-card">${head}<div class="doc"${chat}>${html}</div></article>`;
  }

  async function renderWeek() {
    const my = ++seq;
    const w = data.weeks[cur];
    const body = $("#week-body");
    if (!w) { shown = ""; body.innerHTML = `<div class="empty-box">${esc(t("rec.none"))}</div>`; return; }
    const repoLink = $("#rec-repo");
    if (repoLink) repoLink.href = gh("tree", w.exists ? w.dir : "logs"); // the one folder button: this week's
    const title = w.title ? ` <span class="wk-sub">— ${esc(w.title)}</span>` : "";
    const members = team.members;
    const mine = me();
    if (!person || !members.some((m) => m.id === person)) person = mine && members.some((m) => m.id === mine.id) ? mine.id : members[0].id;

    const locked = isLocked(w);
    const chatAt = (who, label) => ` data-chat-page="log/${w.no}/${who}" data-chat-title="${esc(`Week ${w.no} · ${label}`)}"`;
    const teamCard = await docCard(t("rec.teamCard"), w.team, w.dir, ghNew(w.dir, "team.md", teamTpl(w)), locked, chatAt("team", "Team notes"), [w.title]);
    const m = members.find((x) => x.id === person);
    const pf = (w.people || {})[person];
    const personHtml = await (async () => {
      if (!pf) {
        if (locked) return `<div class="empty-box"><p>${esc(t("rec.noPersonLocked", { name: nm(m), n: w.no }))}</p></div>`;
        return `<div class="empty-box"><p>${esc(t("rec.noPerson", { name: nm(m), n: w.no }))}</p><a class="btn ghost small" href="${ghNew(w.dir, m.id + ".md", personTpl(w, nm(m)))}" target="_blank" rel="noopener">${esc(t("rec.create"))}${EXT}</a></div>`;
      }
      if (isBlank(pf.md)) {
        if (locked) return `<div class="empty-box"><p>${esc(t("rec.blankLocked"))}</p></div>`;
        return `<div class="empty-box"><p>${esc(t("rec.blank"))}</p><a class="btn ghost small" href="${gh("edit", pf.path)}" target="_blank" rel="noopener">${esc(t("rec.write"))}${EXT}</a></div>`;
      }
      return `<div class="doc"${chatAt(m.id, nm(m))}>${await renderMd(withoutHead(pf.md, [m.full, m.en, m.name]), { dir: w.dir, repo, branch, imgBase })}</div>`;
    })();
    const ptabs = members.map((x) => {
      const f = (w.people || {})[x.id];
      const empty = !f || isBlank(f.md);
      return `<button type="button" role="tab" data-person="${esc(x.id)}" aria-selected="${x.id === person}" class="${empty ? "empty" : ""}" style="--c:${GCOLORS[x.colorId] || "var(--ink4)"}">${esc(nm(x))}</button>`;
    }).join("");
    const editLink = pf ? (locked ? `<a href="${gh("blob", pf.path)}" target="_blank" rel="noopener">${esc(t("rec.viewGh"))}${EXT}</a>` : `<a href="${gh("edit", pf.path)}" target="_blank" rel="noopener">${esc(t("rec.edit"))}${EXT}</a>`) : "";
    // the list's own link: my file when it holds some of them, else the team's
    const editTodos = (files) => { const f = mine && files.includes(mine.id) ? w.people[mine.id] : w.team || (w.people || {})[files[0]]; return f ? `<a href="${gh("edit", f.path)}" target="_blank" rel="noopener">${esc(t("rec.edit"))}${EXT}</a>` : ""; };
    const td = today(), days = { a: esc(dLong(w.date)), b: esc(dLong(w.end)) }; // the week and when it closes, in one line
    const state = locked
      ? `<div class="wk-state locked">${LOCK}<span>${t("rec.stLocked", days)}</span></div>`
      : td >= w.date
        ? `<div class="wk-state open"><i></i><span>${t("rec.stOpen", days)}</span></div>`
        : `<div class="wk-state soon"><i></i><span>${t("rec.stSoon", days)}</span></div>`;

    let extra = "";
    if (w.extra && w.extra.length) {
      extra = `<div class="card wk-extra"><h3 class="card-h">${esc(t("rec.other"))}</h3><ul>${w.extra.map((x) => `<li><a href="${gh("blob", x.path)}" target="_blank" rel="noopener">${esc(x.name)}</a></li>`).join("")}</ul></div>`;
    }

    if (my !== seq) return;
    const html = `
      <div class="wk-top"><h2>${esc(t("rec.week", { n: w.no }))}${title}</h2></div>
      ${state}
      ${todoBlock(w, team, locked ? null : editTodos)}
      <div class="wk-grid">
        ${teamCard}
        <article class="doc-card"><nav class="person-tabs" role="tablist" aria-label="${esc(t("rec.personal"))}">${ptabs}<span class="sp"></span>${editLink}</nav>${personHtml}</article>
      </div>${extra}`;
    if (body.firstChild && html === shown) return; // the same page again: it is not drawn a second time
    shown = html;
    body.innerHTML = html;
    keepPairs(body);
  }

  // another week, picked while reading further down: start at its first line, right under the week tabs that stay on top
  function toTop() {
    const strip = $("#week-tabs").parentElement, head = document.querySelector(".bar");
    if (!strip.classList.contains("stick")) return;
    strip.style.position = "static";
    const y = strip.getBoundingClientRect().top + scrollY - (head ? head.offsetHeight : 0);
    strip.style.position = "";
    if (scrollY > y) scrollTo(0, y);
  }

  // show(n): week n (from the address, "#records/3"); show(n, id): with that member's log ("#records/3/alex"); show(): the week that
  // holds today
  async function show(weekNo, who) {
    waiting($("#week-body"));
    await ensure();
    $("#week-table").hidden = !data;
    if (!data) { shown = ""; $("#week-tabs").innerHTML = ""; notLoaded($("#week-body"), () => show(weekNo, who)); return; }
    if (who && team.members.some((m) => m.id === who)) person = who;
    if (weekNo != null) {
      const i = data.weeks.findIndex((w) => w.no === +weekNo);
      cur = i >= 0 ? i : defaultWeek();
    } else if (!show.done) {
      cur = defaultWeek();
    }
    show.done = true;
    renderTabs();
    await renderWeek();
  }

  document.addEventListener("click", (e) => {
    const wb = e.target.closest("#week-tabs [data-week]");
    if (wb) {
      cur = +wb.dataset.week;
      if (hash) history.replaceState(null, "", `${hash}${data.weeks[cur].no}`);
      renderTabs();
      renderWeek().then(toTop);
      return;
    }
    const pb = e.target.closest("#week-body [data-person]");
    if (pb) {
      person = pb.dataset.person;
      renderWeek();
    }
  });

  // the header's EN | KO button (design system i18n.js): the same week, member and place on the page, in the other words
  window.addEventListener("site:lang", () => { if (data && show.done) { renderTabs(); renderWeek(); } });

  return { show, ensure };
}
