// The same site as most sites grow: one script that imports every tab, and the team and the member asked for before anything is drawn.
// Only for the comparison (test-page.mjs, serve.mjs --before). The way to do it is site/js/app.example.js.
import { initTheme, lockPhoneZoom, paintStatusBar } from "./theme.js";
import { wireLangButton } from "./i18n.js";
import { sheetDialogs } from "./sheet.js";
import { createCalendar } from "./calendar.js";
import { createRecords } from "./records.js";
import { createRefs } from "./refs.js";
import { createChat } from "./chat.js";
import { keepFresh } from "./fresh.js";

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const team = await fetch("/data/team.json").then((r) => r.json());
const account = await fetch("/api/me").then((r) => r.json());
const byId = (id) => team.members.find((m) => m.id === id) || null, me = () => byId(account.member);
let active = "";
const chat = createChat({ team, member: account.member, openEvent: (date, id) => { location.hash = "#calendar"; cal.focus(date, id); } });
const cal = createCalendar({
  owners: [...team.owners, ...team.members.map((m) => ({ id: m.id, label: m.name, colorId: m.colorId }))],
  me, nameOf: (id) => (byId(id) || {}).name || id, isActive: () => active === "calendar", chat,
});
const tabs = { records: createRecords({ team, me, hash: "#records/" }), refs: createRefs({ team }) };
function route() {
  const [name, ...rest] = decodeURIComponent(location.hash.slice(1)).split("/");
  active = tabs[name] ? name : "calendar";
  $$("[data-pane]").forEach((p) => { p.hidden = p.dataset.pane !== active; });
  $$(".tabs a").forEach((a) => a.setAttribute("aria-selected", String(a.getAttribute("href") === "#" + active)));
  if (active === "calendar") cal.render(); else tabs[active].show(...rest);
}
addEventListener("hashchange", route);
route();
cal.load();
initTheme({ button: $("#theme-btn") });
lockPhoneZoom();
sheetDialogs();
wireLangButton();
paintStatusBar();
keepFresh();
