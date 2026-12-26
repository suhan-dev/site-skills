// Demo wiring: the fake API first, then the calendar exactly as a site would start it.
import "./fake-api.js";
import { calToday } from "../site/js/cal-layout.js";
import { addDays, dow, parse, pad2, KEPT } from "../site/js/cal-util.js";
import { createCalendar } from "../site/js/calendar.js";
import { initTheme } from "../../../team-site-design-system/assets/theme.js";
import { wireLangButton } from "../../../team-site-design-system/assets/i18n.js";
import { sheetDialogs } from "../../../team-site-design-system/assets/sheet.js";

const team = { // the shape of team-site-setup's team.json
  members: [
    { id: "alex", name: "Alex", colorId: "7" },
    { id: "blair", name: "Blair", colorId: "10" },
    { id: "casey", name: "Casey", colorId: "6" },
  ],
  owners: [
    { id: "team", label: "Team", colorId: "9" },
    { id: "official", label: "Official", colorId: "11" },
  ],
};
const owners = [...team.owners, ...team.members.map((m) => ({ id: m.id, label: m.name, colorId: m.colorId }))];
const me = () => team.members[0]; // signed in as Alex
const nameOf = (id) => (team.members.find((m) => m.id === id) || {}).name || id;

// The team-chat skill's createChat() goes here on a real site. This stand-in only shows where the event sheet's
// Comment button sits (it appears because a chat is passed in) and lights the header's chat dot when pressed.
const chat = {
  countFor: (page) => (page === "event/demo2" ? 2 : 0), // "Design review" already has two comments
  commentOn: () => { document.querySelector("#chat-btn .chat-dot").hidden = false; },
};

// The open to-dos of this week's logs (weekly-research-log, todos.js openTodos()). The first two name a day and stand on it.
const from = addDays(calToday(), -dow(calToday()));
const on = (n) => { const x = addDays(from, n), p = parse(x); return `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dow(x)]} ${pad2(p.m + 1)}-${pad2(p.d)}`; };
const todoList = [
  { text: `Send the room plan by ${on(4)}`, who: "blair", from, href: "#records/3/blair" },
  { text: `Agree on the poster title, ${on(5)}`, who: "team", from, href: "#records/3" },
  { text: "Read 10-12 papers", who: "alex", from, href: "#records/3/alex" }, // no day in it
];

// ?logs=1: the real thing instead, wired as on a site: weekly-research-log's todos.js over the logs of that skill's demo, with its
// card beside the calendar. Those logs are of January 2027: ?logs=1&now=2027-01-21T10:00:00%2B09:00
const logs = new URLSearchParams(location.search).get("logs") ? await import("../../../weekly-research-log/assets/site/js/todos.js") : null;

const cal = createCalendar({ owners, me, nameOf, chat, todos: () => (logs ? logs.openTodos() : todoList) });
cal.load();
if (logs) logs.createTodoCard({ team, dataUrl: "../../../weekly-research-log/assets/demo/data/records.json", keep: KEPT + "_todos", onChange: () => cal.render() });
sheetDialogs(); // the page behind the event and day windows holds still; a press outside or a pull down closes them
window.demoCal = cal; // for screenshots: demoCal.openEditor(…), demoCal.setView("month")

// header: light / dark and EN | KO from the design system; the calendar follows the language
initTheme({ button: document.getElementById("theme-btn") });
wireLangButton();
