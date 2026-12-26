---
name: group-poll
description: Add "Find a time" to a team calendar - a poll in which members mark the half hours they can make, the overlap in one blue, one press that puts a time on the shared Google Calendar. Nothing closes by itself, and an answer given without a connection is kept and sent again. Use when a small signed-in team keeps asking when everybody is free.
---

# Find a time

A member asks for a run of days, everybody marks the half hours they can make by dragging, and the grid beside it shows how
many can make each one. Anybody puts a time from the overlap on the shared calendar. The poll goes on until a member ends it.

The name on the site is **Find a time** / **일정 투표**. It lives in the calendar: an open poll that waits for your answer is the
first line of Upcoming, and on a phone also one line above the calendar, which stays there quietly once you have answered.

| My times, phone | Everyone, phone | Both, desktop |
|---|---|---|
| ![my times](screenshots/mine-390-light.png) | ![everyone](screenshots/everyone-390-dark.png) | ![both grids](screenshots/poll-1440-light.png) |

More: [a poll of its own hours with a time on the calendar, dark](screenshots/poll-1440-dark.png) ·
[a new poll](screenshots/new-390-light.png) · [an answer that is not saved yet](screenshots/unsaved-390-light.png).

## When to use / when not to

- Use on a site that has `shared-google-calendar` and `google-signin-team-gate`: the time becomes an event there, and whose
  marks they are comes from the session.
- Use for a handful of members who meet often and at different times.
- Not for choosing between things ("which title?"). It asks for times only.
- Not for people without an account on the site, and not for a public page: every member sees every answer.

## What you get

| Path in `assets/` | What it is |
|---|---|
| `lib/polls.js` | D1: the tables `polls` and `poll_votes` (made on first use), every rule, and what the others are told |
| `lib/days.js` | days and clock times in the team's zone, also over a change to summer time |
| `lib/news.js` | the link to the notifications: does nothing until `ios-webapp-push` is there |
| `functions/api/polls.js` | `GET / POST / PATCH / DELETE /api/polls` ([references/api.md](references/api.md)) |
| `site/js/polls.js` | the window with its faces, loading, sending an answer and sending it again |
| `site/js/outbox.js` | what the server does not have yet of a member's answers, in this browser: given answers that wait, marks that are not saved |
| `site/js/poll-grid.js` | the arithmetic of the grid, without a page |
| `site/js/poll-strings.js` | every word in English and Korean |
| `site/css/polls.css`, `site/polls.html` | the styles, and the markup for its four places |
| `tools/test-polls.mjs` | 197 checks: the server on an in-memory D1 with a made-up Google, the window in a small stand-in for a page, answers over a dead line, a check for each way a poll used to close by itself (Node 22.13+) |
| `tools/fake-page.mjs` | that stand-in |
| `demo/` | the whole thing in the calendar's demo, with answers from Blair and Casey. `demoOffline = true` in the console cuts the polls off |
| `demo/test-page.mjs` | 19 checks of the demo in a browser (Playwright with Chromium): marking with a mouse and a finger, Undo, the title, a new poll, no connection, a reload, a time for the calendar |

## Steps

1. Have `shared-google-calendar` (its version with `addEvent`, `hasEvent`, `onCalendar`, `added`, the option `polls`, `UNSENT` in
   `cal-util.js` and `paintWeekdays` and `errText` in `cal-strings.js`),
   `google-signin-team-gate`, the design system with `i18n.js` and `sheet.js`, and from `cloudflare-free-plan` the files
   `store.js`, `api.js`, `meter.js` and `site.js` in `lib/`.
2. Copy `assets/lib/*` → `lib/`, `assets/functions/api/polls.js` → `functions/api/`, `assets/site/js/*` → `site/js/`,
   `assets/site/css/polls.css` → `site/css/` (linked after `calendar.css`), `assets/tools/*` → `tools/`.
3. Put the four pieces of `assets/site/polls.html` where its comments say: a button beside "New event", a line above the calendar
   for phones, a button in the New event window for phones, and the window itself.
4. Fill `{{TIMEZONE}}` in `lib/days.js`.
5. Start both, and give each the other:

   ```js
   let polls = null;
   const cal = createCalendar({ owners, me, nameOf, polls: () => polls });
   polls = createPolls({ team, me, nameOf, cal });   // team.members: [{ id, colorId }]
   await Promise.all([cal.load(), polls.load()]);
   const id = Number(new URLSearchParams(location.search).get("poll"));
   if (id) polls.show(id);                           // a tapped notification: /?poll=<id>#calendar
   ```

6. With `ios-webapp-push` on the site, that skill's `lib/news.js` stands in place of this one (keep it if it is there), and
   `lib/due.js` gets the reminder:

   ```js
   import * as P from "./polls.js";
   import { memberIds } from "./site.js";
   const TOOLS = { polls: async (env, now) => P.reminders(await P.open(env, now), await memberIds(env), now) };
   ```

7. Run `node tools/test-polls.mjs`, then go through the self-check with two accounts.

## Rules

- **Nothing ends a poll but a member who presses "End poll".** Not a time on the calendar, not that everybody has answered, not
  its last day, not midnight. "Add to calendar" makes the event, leaves the poll open and *offers* to end it with that time.
- **An end can be taken back.** "Open again" brings it back with every answer in it. Ending asks once more on the button.
- **The window never closes by itself.** When somebody else ends or deletes the poll while you mark, it stays and says so. A press beside
  it closes it only when everything is saved. A poll opened again right after its window closed stays usable: the browser reports the
  close late, and that late report must not empty the window that is open by then.
- **An answer is written into the browser before it is sent**, and shows at once. When it cannot be saved it goes out again by itself:
  when the connection is back, when the page is in front again, at the next opening, and every time the polls are loaded. Until then
  the poll's line and its window say "Not saved yet"; the first try has 4 seconds before they do.
- **The newest answer counts, and only the member's own.** A newer answer takes the place of one that waits. The server refuses one that waited
  while the same member answered on another device, and one of a member who is not the one signed in by now.
- **An answer to a poll that has ended meanwhile is dropped, and the member is told**: its line stays in the list with "Ended before your
  answer was saved" until the poll was opened once.
- **Marks that are not saved are never lost**: they stay in this browser, for this member, over a reload, without a
  connection, and when the session has ended by itself. They go at sign-out.
- **Undo takes the last stroke back**, or the press on "No time works". A finger that only wanted to scroll marks times, too.
- **"Close window" is not "End poll".** The first saves what is marked and shuts the window for me, the second ends the poll for all.
- **Who has not answered is written out**: "Not yet: Casey" under the names. The dots alone did not say it.
- **All days are the team's days.** The last day of a poll ends at midnight in the team's zone, not in London and not where the
  server is. After it the poll is only silent; it leaves the list two weeks later and can still be opened by its address.
- **One reminder**, to those who have not answered: a day after the poll, or at 20:00 the evening before its first day if that is sooner, never within three
  hours of the poll, never at night. Nobody presses "remind".
- **Two members at once make one event.** The time is claimed in D1 before Google is asked, and let go when Google refuses.
- **Only the member who asked can delete a poll or change its title**, the title only while it is open. Everybody can end it, open it again,
  and add a time.
- **Days and hours stay as they were asked**: the answers are marked on them. A new poll's form offers whole hours from 0 to 24 and starts
  with 9 to 24.
- **"New poll" waits for the list** when the site has just been opened, and names the polls that are still open, so that nobody asks the same
  thing twice.
- **An answer is one row**, a string of 0 and 1, whatever the length of the poll.
- **"No time works" is an answer of its own**, with a button over the grid and the word `none` in the table. It asks once more when times
  are marked, is sent with the press, and is taken back by a second press or by marking a time. A grid with nothing marked is *no* answer.
- **Half hours, the whole day of the poll in view at once.** A finger on the grid marks and never scrolls, so the rows share the
  height that there is; more than seven days turn like pages. Only on a screen too short for the lowest rows (a phone on its side, 320 × 568)
  does the window scroll, by the hours at the left of the grid or by its lines.
- **One colour.** My times and the overlap are the accent, fuller where more members can. What the calendar already has at that time
  is a thin bar in the event's colour, with its title in the line below.
- **A notification holds the poll's title and days, never a name or an answer**: a lock screen can be read by anybody.

## Configuration

| Name | Where | Default | Meaning |
|---|---|---|---|
| `{{TIMEZONE}}` | `lib/days.js` | – | the team's zone |
| `DAY_FROM`, `DAY_TO` | `lib/polls.js` | 9:00, 24:00 | the hours the form of a new poll starts with; every poll keeps the ones it was made with |
| `MAX_DAYS`, `AHEAD`, `KEEP_DAYS` | `lib/polls.js` | 31, 366, 14 | longest poll, how far ahead, how long it stays in the list after its last day |
| `STEP` | `lib/polls.js` | 30 | minutes of a slot; the page takes it from the poll |
| `GRACE` | `lib/polls.js` | 60 s | two answers of one member this close together: the one that arrives last counts, whatever the clocks say |
| `EVERY`, `EVERY_OPEN` | `site/js/polls.js` | 60 s, 8 s | how often is asked while the page is in view, while the window is open |
| `SLOW`, `SEND` | `site/js/polls.js` | 4 s, 15 s | after how long an answer on its way says "Not saved yet", and after how long it stops waiting |

## Self-check before shipping

- [ ] `node tools/test-polls.mjs` → `✓ all 197 poll tests passed`.
- [ ] In the library folder: `node assets/demo/test-page.mjs` → `✓ all 19 checks of the page passed`.
- [ ] Two accounts: each sees the other's marks within a few seconds with the window open. Both answered: the one who asked hears it, once.
- [ ] "Add to calendar": the event is on the calendar, the poll is still open for both, a second press of the same time makes no second event.
- [ ] Mark, do not save, press beside the window: it stays. Reload: the marks are there.
- [ ] Phone in flight mode: mark, "Save", close the site. The line says "Not saved yet". Connection back, open the site: the line changes by itself, and the
  other account sees the marks.
- [ ] The same, and the other account ends the poll before the connection is back: the line says "Ended before your answer was saved" until it was read.
- [ ] Drag over times, "Undo": exactly that stroke is gone. "No time works", "Undo": the marks are back, on the other device too.
- [ ] A poll from 18 to 22: four hours in both grids. The pencil beside the title is there for the member who asked, and for nobody else.
- [ ] Two of three have answered: "Not yet: …" names the third on every device.
- [ ] End it on one device while the other has it open: the other says "Ended" and stays; "Open again" brings the answers back.
- [ ] "No time works" on one device: the grid turns faint, the other says "No time works: …", a time that all the others can make reads "Everyone but …".
- [ ] A poll whose last day was yesterday is still in the list and nobody is reminded.
- [ ] Phone, 390 × 844: the whole grid is in view, dragging marks and nothing moves, the row of buttons is one line in both languages. After the answer
  the line above the calendar is still there, without its colour.
- [ ] Keys: Tab into a grid, arrows, Space marks; in Everyone, Shift + ↓ makes the time longer.
- [ ] EN | KO with the window open changes every word and keeps marks and typing.
- [ ] 1440 and 390 px, light and dark.

## References

- [references/api.md](references/api.md): the endpoint, the tables, what the browser keeps, what it costs, the notifications.
- [references/design.md](references/design.md): the four places, the window, every measurement and state.
- [references/decisions.md](references/decisions.md): why polls closed by themselves, and what was chosen instead of what.
- [cloudflare-free-plan](../cloudflare-free-plan/SKILL.md): the shared database files and the limits.

Origin: worked out twice, on the sites of two small teams, and mended after both had polls that ended too early (December 2026).
