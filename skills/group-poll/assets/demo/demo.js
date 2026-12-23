// Demo wiring. The page is put together here from the markup a site copies (calendar.html, polls.html), so what the demo shows is
// what the files hold. A site writes that markup into its own index.html.
const text = (f) => fetch(f).then((r) => r.text());
const part = (html) => { const el = document.createElement("template"); el.innerHTML = html; return el.content; };
const [calendar, polls, right] = await Promise.all(["../../../shared-google-calendar/assets/site/calendar.html", "../site/polls.html", "../../../team-site-design-system/assets/header-right.html"].map(text));
const cal = part(calendar), ask = part(polls), $ = (s) => document.querySelector(s);
$(".bar-in").append(part(right));
$("#app main").append(cal.querySelector("#pane-calendar"));
document.body.append(...cal.querySelectorAll("dialog"), ask.querySelector("dialog"));
$(".cal-ctl").insertBefore(ask.querySelector("#cal-poll"), $("#cal-add")); // 1. computers
$(".cal-main").prepend(ask.querySelector("#poll-bar"));                    // 2. phones: the poll that waits for you
$("#ev-form .dlg-top h2").after(ask.querySelector("#ev-poll"));            // 3. phones: in a new event

await import("../../../shared-google-calendar/assets/demo/fake-api.js");
await import("./fake-polls.js");
const { createCalendar } = await import("../../../shared-google-calendar/assets/site/js/calendar.js");
const { createPolls } = await import("../site/js/polls.js");
const { initTheme } = await import("../../../team-site-design-system/assets/theme.js");
const { wireLangButton } = await import("../../../team-site-design-system/assets/i18n.js");
const { sheetDialogs } = await import("../../../team-site-design-system/assets/sheet.js");

const team = { members: [{ id: "alex", name: "Alex", colorId: "7" }, { id: "blair", name: "Blair", colorId: "10" }, { id: "casey", name: "Casey", colorId: "6" }],
  owners: [{ id: "team", label: "Team", colorId: "9" }, { id: "official", label: "Official", colorId: "11" }] };
const me = () => team.members[0], nameOf = (id) => (team.members.find((m) => m.id === id) || {}).name || id;

let find = null; // the calendar asks for the polls whenever it draws Upcoming
const shared = createCalendar({ owners: [...team.owners, ...team.members.map((m) => ({ id: m.id, label: m.name, colorId: m.colorId }))], me, nameOf, polls: () => find });
find = createPolls({ team, me, nameOf, cal: shared });
sheetDialogs(); // the page behind the windows holds still; a press outside or a pull down closes them, unless something is not saved
initTheme({ button: $("#theme-btn") });
wireLangButton();
await Promise.all([shared.load(), find.load()]);
const id = Number(new URLSearchParams(location.search).get("poll")); // a tapped notification: /?poll=<id>
if (id) find.show(id);
window.demoPolls = find; // for screenshots
