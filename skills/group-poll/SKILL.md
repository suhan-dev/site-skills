---
name: group-poll
description: Add "Find a time" to a team calendar - a poll in which members mark the half hours they can make, the overlap in one blue, one press that puts a time on the shared Google Calendar. Nothing closes by itself. Use when a small signed-in team keeps asking when everybody is free.
---

# Find a time

A member asks for a run of days, everybody marks the half hours they can make by dragging, and the grid beside it shows how
many can make each one. Anybody puts a time from the overlap on the shared calendar. The poll goes on until a member ends it.

The name on the site is **Find a time** / **일정 투표**. It lives in the calendar: an open poll that waits for your answer is the
first line of Upcoming, and on a phone also one line above the calendar.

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
| `site/js/polls.js` | the window with its faces, loading, what is not saved yet |
| `site/js/poll-grid.js` | the arithmetic of the grid, without a page |
| `site/js/poll-strings.js` | every word in English and Korean |
| `site/css/polls.css`, `site/polls.html` | the styles, and the markup for its four places |
| `tools/test-polls.mjs` | 105 checks: the server on an in-memory D1 with a made-up Google, the window in a small stand-in for a page, a check for each way a poll used to close by itself (Node 22.13+) |
| `tools/fake-page.mjs` | that stand-in |
| `demo/` | the whole thing in the calendar's demo, with answers from Blair and Casey |

## Steps

1. Have `shared-google-calendar` (its version with `addEvent`, `hasEvent`, `onCalendar`, `added` and the option `polls`),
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
  it closes it only when everything is saved.
- **Marks that are not saved are never lost**: they stay in this browser, for this member, over a reload and without a
  connection, and go on sign-out.
- **All days are the team's days.** The last day of a poll ends at midnight in the team's zone, not in London and not where the
  server is. After it the poll is only silent; it leaves the list two weeks later and can still be opened by its address.
- **One reminder**, to those who have not answered: a day after the poll, or at 20:00 the evening before its first day if that is sooner, never within three
  hours of the poll, never at night. Nobody presses "remind".
- **Two members at once make one event.** The time is claimed in D1 before Google is asked, and let go when Google refuses.
- **Only the member who asked can delete a poll.** Everybody can end it, open it again, and add a time.
- **An answer is one row**, a string of 0 and 1, whatever the length of the poll.
- **"No time works" is an answer of its own**, with a button over the grid and the word `none` in the table. It asks once more when times
  are marked, is sent with the press, and is taken back by a second press or by marking a time. A grid with nothing marked is *no* answer.
- **Half hours from 9:00 to midnight, all in view at once.** A finger on the grid marks and never scrolls, so the rows share the
  height that there is; more than seven days turn like pages.
- **One colour.** My times and the overlap are the accent, fuller where more members can. What the calendar already has at that time
  is a thin bar in the event's colour, with its title in the line below.
- **A notification holds the poll's title and days, never a name or an answer**: a lock screen can be read by anybody.

## Configuration

| Name | Where | Default | Meaning |
|---|---|---|---|
| `{{TIMEZONE}}` | `lib/days.js` | – | the team's zone |
| `DAY_FROM`, `DAY_TO` | `lib/polls.js` | 9:00, 24:00 | the hours a new poll asks about; older ones keep theirs |
| `MAX_DAYS`, `AHEAD`, `KEEP_DAYS` | `lib/polls.js` | 31, 366, 14 | longest poll, how far ahead, how long it stays in the list after its last day |
| `STEP` | `lib/polls.js` | 30 | minutes of a slot; the page takes it from the poll |
| `EVERY`, `EVERY_OPEN` | `site/js/polls.js` | 60 s, 8 s | how often is asked while the page is in view, while the window is open |

## Self-check before shipping

- [ ] `node tools/test-polls.mjs` → `✓ all 137 poll tests passed`.
- [ ] Two accounts: each sees the other's marks within a few seconds with the window open. Both answered: the one who asked hears it, once.
- [ ] "Add to calendar": the event is on the calendar, the poll is still open for both, a second press of the same time makes no second event.
- [ ] Mark, do not save, press beside the window: it stays. Reload: the marks are there.
- [ ] End it on one device while the other has it open: the other says "Ended" and stays; "Open again" brings the answers back.
- [ ] "No time works" on one device: the grid turns faint, the other says "No time works: …", a time that all the others can make reads "Everyone but …".
- [ ] A poll whose last day was yesterday is still in the list and nobody is reminded.
- [ ] Phone, 390 × 844: the whole grid is in view, dragging marks and nothing moves, the first button row is one line in both languages.
- [ ] Keys: Tab into a grid, arrows, Space marks; in Everyone, Shift + ↓ makes the time longer.
- [ ] EN | KO with the window open changes every word and keeps marks and typing.
- [ ] 1440 and 390 px, light and dark.

## References

- [references/api.md](references/api.md): the endpoint, the tables, what it costs, the notifications.
- [references/design.md](references/design.md): the four places, the window, every measurement and state.
- [references/decisions.md](references/decisions.md): why polls closed by themselves, and what was chosen instead of what.
- [cloudflare-free-plan](../cloudflare-free-plan/SKILL.md): the shared database files and the limits.

Origin: worked out twice, on the sites of two small teams, and mended after both had polls that ended too early (December 2026).
