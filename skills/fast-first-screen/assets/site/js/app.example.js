// The app script of a site with the calendar as its first screen: what comes at once, what comes when it is opened, and what follows.
// An example to take the parts from, not a file to copy as it is: your tabs and their names are your own. The demo runs on it.
//
// 1. The calendar is imported here, because it is on the screen first. Everything else is import("…") inside later() or part().
import { initTheme, lockPhoneZoom, paintStatusBar } from "./theme.js";
import { wireLangButton } from "./i18n.js";
import { sheetDialogs } from "./sheet.js";
import { createCalendar } from "./calendar.js";
import { keepFresh } from "./fresh.js";
import { later, part, pressed, follow } from "./later.js";

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];

// 2. The team and this build stand in the page (tools/loading.py in_page), so the calendar can be drawn before anything has answered.
//    The fetch is only for a page that was not built.
const inPage = (id) => { try { return JSON.parse($(id).textContent); } catch (e) { return null; } };
const team = inPage("#team") || (await fetch("/data/team.json").then((r) => r.json()));
const byId = (id) => team.members.find((m) => m.id === id) || null;

// 3. Who is signed in was asked for in the <head> (head-start.html). Nothing here waits for it: what needs it asks me() when it does.
let member = null;
const known = (window.siteEarly ? window.siteEarly("/api/me") : fetch("/api/me")).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
  .then((a) => { member = byId(a.member); });
const me = () => member;

// 4. The parts that every page has and nobody needs at first. A press that comes too early is carried out when the part is there.
let active = "";
const chat = part(async () => {
  const [{ createChat }] = await Promise.all([import("./chat.js"), known]);
  return createChat({ team, member: member ? member.id : "", openEvent: (date, id) => { location.hash = "#calendar"; cal.focus(date, id); } });
});
pressed("#chat-btn", chat);

// 5. The first screen.
const cal = createCalendar({
  owners: [...team.owners, ...team.members.map((m) => ({ id: m.id, label: m.name, colorId: m.colorId }))],
  me, nameOf: (id) => (byId(id) || {}).name || id, isActive: () => active === "calendar",
  chat: { countFor: (page) => (chat.now ? chat.now.countFor(page) : 0), commentOn: (...a) => chat().then((c) => c.commentOn(...a)) },
});
let events = null; // the first load of the events
const askCal = () => events || (events = cal.load());

// 6. The other tabs: their code, their styles (the names in site/css) and where they stand.
const TEXT = ["doc", "theory", "katex/katex.min"]; // what every tab with long texts needs
const tab = (name, styles, make) => later({ styles, make, open: () => active === name, pane: () => $(`[data-pane="${name}"]`) });
// … and the code under a long text, asked for beside the tab's own file: one that is found inside another costs a round each. With
// formulas in every text (reports, chapters) also KaTeX, words(true), and "./chapter.js" in the list
const words = (formulas) => { Promise.all([import("./md.js"), import("/vendor/marked/marked.esm.js")]).then(([md]) => formulas && md.ensureKatex()).catch(() => { /* the tab's own import says so */ }); };
const tabs = {
  records: tab("records", [...TEXT, "records"], async () => { words(); return (await import("./records.js")).createRecords({ team, me, hash: "#records/" }); }),
  refs: tab("refs", [...TEXT, "refs", "papers"], async () => { words(); return (await import("./refs.js")).createRefs({ team }); }),
};

function route() {
  const [name, ...rest] = decodeURIComponent(location.hash.slice(1)).split("/");
  active = tabs[name] ? name : "calendar";
  $$("[data-pane]").forEach((p) => { p.hidden = p.dataset.pane !== active; });
  $$(".tabs a").forEach((a) => a.setAttribute("aria-selected", String(a.getAttribute("href") === "#" + active)));
  if (active === "calendar") { cal.render(); return askCal(); }
  return tabs[active].show(...rest);
}
// the pointer on its way to a tab's name: its code may as well come now
$$(".tabs a").forEach((a) => a.addEventListener("pointerenter", () => { const x = tabs[a.getAttribute("href").slice(1)]; if (x) x.warm(); }, { once: true }));
addEventListener("hashchange", route);

// 7. The open tab first. Once it stands (2.5 s at the longest) the rest, one after the other: the calendar's events for a visit that began
//    elsewhere, then the chat. The bell and the guide belong into this list too.
follow(route(), [() => { askCal(); }, chat]);

initTheme({ button: $("#theme-btn") });
lockPhoneZoom();
sheetDialogs();
wireLangButton();
paintStatusBar();
keepFresh({ mine: inPage("#build") });
