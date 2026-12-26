---
name: shared-google-calendar
description: Build a team calendar tab backed by one shared Google Calendar (service account on Cloudflare Pages Functions), with an Apple-style week and month view, 07:00-to-07:00 days, owner colours, a phone bottom sheet, words in English and Korean, a kept answer that draws at once, changes that show at the press, drafts of what was not saved, dated to-dos on their day, and an official schedule that goes in by itself. Use for a small signed-in team site.
---

# Shared Google Calendar

A calendar tab that reads and writes one shared Google Calendar. Google is the only store: events added on the site
appear in everyone's Google Calendar app, and edits made there show on the site within a minute. The look follows Apple
Calendar: a week view with a time grid, a month view, hairlines instead of boxes, and one colour per owner. On a computer
and on a phone the whole tab is one screen. Every word is in English or Korean, by the EN | KO button in the header.

| Week, desktop | Week, phone | Event sheet, phone |
|---|---|---|
| ![week](screenshots/week-1440-light.png) | ![phone week](screenshots/week-390-light.png) | ![sheet](screenshots/sheet-390-light.png) |

More: [dark week](screenshots/week-1440-dark.png) · [month](screenshots/month-1440-light.png) ·
[phone dark](screenshots/week-390-dark.png) · [an event with links](screenshots/dialog-1440-light.png) ·
[what was typed is there again](screenshots/draft-390-dark.png).

## When to use / when not to

- Use for a small team (2–20 people) that already shares a Google Calendar, or wants one, and wants it inside its own
  site with the same look as the rest of the site.
- Use when the site has a sign-in gate (google-signin-team-gate). The API trusts the gate and writes as the server's
  robot account; without a gate anyone could edit the calendar.
- Not for public booking pages, invitations, RSVPs, reminders by email, or free/busy across people's own calendars.
  Those are Google Calendar's own features; link to it.
- Not if the team cannot create a service account key (some Google Workspace organisations forbid it). Use a personal
  Gmail account to own the calendar instead; see [references/setup.md](references/setup.md#0-which-google-account).

## What you get

| Path in `assets/` | What it is |
|---|---|
| `lib/gcal.js` | Google access: service-account JWT (RS256, WebCrypto) → token (cached per isolate) → Calendar API v3. Event shape both ways, time zones with `Intl` (DST-aware), error codes. `TZ = "{{TIMEZONE}}"`. |
| `lib/seed.js` | The official schedule (placeholder dates) with fixed ids, the `match` regex that finds a hand-made twin, and `autoSeed()`, which puts a new list into the calendar by itself. |
| `lib/news.js` | The door to the notifications: sends nothing until `ios-webapp-push` puts its own file in this place. Then the others hear of a new, a changed and a deleted event. |
| `functions/api/status.js` | `GET /api/status`: configured, ok, calendar name, zone. The official schedule goes in here; when it has just done so, the answer carries `seed`. |
| `functions/api/events/index.js` | `GET` (a date range) and `POST` (create). "Added by" from the session. Exports `addEvent` and `hasEvent` for other features (group-poll). |
| `functions/api/events/[id].js` | `GET`, `PATCH`/`PUT` (one occurrence), `DELETE` (twice is fine). |
| `functions/api/seed.js` | `GET` (the schedule, for the striped preview) and `POST` (a deliberate restore: also brings back official events that were deleted). No button calls it. |
| `site/js/calendar.js` | `createCalendar(ctx)`: week and month views, the right column, the event sheet with its drafts, the one-day list, the kept answer, changes that show at once, polling, swipe, keyboard. |
| `site/js/evrules.js` | The rules that need no page: `endAfter` (the end follows the start), `linksIn` (the https links in a text), `dueIn` (the date a to-do names), `nextOf` (the next event). |
| `site/js/cal-layout.js` | Pure layout: the 07:00 day (`DAY0`, `off`, `calToday`, `place`), lanes (`layoutWeek`, `MAX_LANES`, `monthLanes`), overlap columns (`packDay`), one day of an event (`onDay`). |
| `site/js/cal-util.js` | Small helpers, the `api()` call, and `forgetKept()`, which clears what this browser keeps: copies of the team's data (`KEPT`) and what was written and not saved (`DRAFT`, `UNSENT`). |
| `site/js/cal-strings.js` | Every word the calendar shows, the error sentences and the dates, in English and Korean, added to the design system's `i18n.js`. |
| `site/js/cal-config.js` | `TIMEZONE`, `DAY_START_HOUR` (7), `PREF_PREFIX`. |
| `site/css/calendar.css` | All calendar styles on top of the design system. Every value is explained in [references/design.md](references/design.md). |
| `site/calendar.html` | The markup to paste: the no-zoom viewport script, the calendar pane, the event sheet, the one-day list. Its words carry `data-i18n` keys. |
| `site/data/team.example.json` | Members and owners with their Google colour ids. |
| `tools/mock-google.mjs` | A fake Google (token endpoint + Calendar API) that checks real JWT signatures. For tests and local runs. |
| `tools/test-calendar.mjs` | 137 offline checks (Node 22.13+): the Functions against the mock, in `Asia/Seoul` and `America/New_York` (DST), the official schedule with and without D1, the layout code, the rules of `evrules.js`, and the words of both languages. |
| `.dev.vars.example` | The variable names, empty. |
| `demo/` | The calendar with an in-page fake `/api`: 14 placeholder events in the week around "now" (timed, overlapping, all-day, multi-day, a late night), more in the weeks beside it, three to-dos, and an official schedule that goes in by itself. `?logs=1&now=2027-01-21T10:00:00%2B09:00` takes the to-dos of `weekly-research-log`'s demo instead, with its card in the right column. |
| `demo/test-page.mjs` | 51 checks of the demo in a browser (Playwright with Chromium): saving, refusing, drafts, links, the end that follows, to-dos, the next event, the kept answer, languages. |

## Steps

1. Have the base in place: `team-site-setup` (Pages project, `build.py`, `functions/`), `team-site-design-system`
   (`tokens.css`, `components.css`, the header, `still.js` in `<head>`, and `i18n.js`, `theme.js`, `sheet.js` in
   `site/js/`), and `google-signin-team-gate` (the middleware sets `context.data.user.member`).
2. Copy `assets/lib/*` → `lib/`, `assets/functions/api/*` → `functions/api/`, `assets/tools/*` → `tools/`,
   `assets/.dev.vars.example` → `.dev.vars.example`. Keep a `lib/news.js` that is there already. Add `.dev.vars` to `.gitignore`.
3. Copy `assets/site/js/*` → `site/js/` and `assets/site/css/calendar.css` → `site/css/`. Link `calendar.css` after
   the design system's CSS.
4. Fill the placeholders: `{{TIMEZONE}}` in `lib/gcal.js` **and** `site/js/cal-config.js` (the same IANA name). Set
   `DAY_START_HOUR` (7 unless the team asks for midnight days).
5. Put the members in `site/data/team.json` (shape of `team.example.json`): id, shown name, `colorId` 1–11. Ask the
   user for the names and colours; never guess them. Keep ids fixed forever: events store them.
6. Replace the example dates in `lib/seed.js` with the program's own, or leave `list` in `seedEvents()` empty if there
   is no official schedule. **Do this before Google is connected:** whatever stands there goes into the team's calendar
   by itself.
7. Paste the three parts of `site/calendar.html` into the page: the script into `<head>`, the pane directly into
   `<main class="main">` inside `.app` (the one-screen rules look for it there), the two dialogs before `</body>`.
8. Start it from the app script:

   ```js
   import { createCalendar } from "./calendar.js";
   import { sheetDialogs } from "./sheet.js";              // team-site-design-system
   import { wireLangButton } from "./i18n.js";
   const owners = [...team.owners, ...team.members.map((m) => ({ id: m.id, label: m.name, colorId: m.colorId }))];
   const cal = createCalendar({
     owners,                       // [{ id, label, colorId }]: team, official, then each member. label: a text or { en, ko }
     me: () => currentMember,      // the signed-in member { id } (from /api/me), or null
     nameOf: (id) => nameById[id], // for "Added by"
     isActive: () => tab === "calendar", // optional: polling and arrow keys only while the tab shows
     frame: document.getElementById("app"), // optional: the element the page starts in (this is the default)
     chat,                         // optional: createChat() from team-chat; adds a Comment button to the sheet
     polls: () => polls,           // optional: createPolls() from group-poll; open polls stand first in Upcoming
     todos: () => openTodos(),     // optional: the open to-dos of weekly-research-log (todos.js); one that names a date stands on it
   });
   cal.load();
   // with weekly-research-log: createTodoCard({ team, keep: KEPT + "_todos", onChange: () => cal.render() }) fills openTodos()
   // a tapped notification (/?event=<id>&date=<YYYY-MM-DD>): cal.focus(date, id)
   sheetDialogs();                 // once: the page behind a window holds still; a press outside or a pull down closes it
   wireLangButton();               // after every feature has added its words
   ```

   On sign-out call `forgetKept()` (`cal-util.js`), so that the kept events and what was typed do not stay on a shared
   computer: `onSignOut: forgetKept` with ios-webapp-push, or a click handler on the Sign out link.
9. Run the tests in the skill's own folder, where the placeholders are not filled: `node assets/tools/test-calendar.mjs`
   (Node 22.13+). It must end with `✓ all 137 calendar tests passed`. In the site itself the run in the second zone fails,
   because the zone is filled in. Then, in this library, `node assets/demo/test-page.mjs` (needs Playwright with Chromium):
   `✓ all 51 checks of the page passed`.
10. Run it locally against the mock: `node tools/mock-google.mjs 8790 .dev.vars`, then
    `npx wrangler pages dev dist --binding DEV_MEMBER=alex`. Add, edit and delete an event. Check `/api/status`.
11. Give the user the console steps in [references/setup.md](references/setup.md) (calendar, service account, key,
    sharing, Cloudflare variables). Wait for them. Never ask them to paste the key into chat.
12. After the user's Retry deployment: open the Calendar tab. `/api/status` says `ok:true`, and the official dates are
    in the calendar after this first visit. Add an event on the site and see it in Google Calendar.
13. Take the screenshots and run the self-check below.

## Rules

- **Google Calendar is the source of truth.** The server stores no events. Every view reads Google, and every change goes to
  Google.
- **A change shows at the press.** Save and Delete close the window and draw the change; "Saved" or "Deleted" follows when
  Google has it. When the server refuses, the change is taken back, and the window returns with what was typed and the reason.
- **One request covers what people look at:** 45 days back to 125 ahead. The grid and Upcoming both come from it, so ‹ ›
  inside it draws at once. A week further away is asked for by itself. Status and events are asked side by side.
- **The last answer is kept in this browser** and drawn first at the next opening, read only and marked "As of 09:12", until
  the new one is there. It holds the team's events, so it goes on sign-out (`forgetKept()`) and when the sign-in has expired. After 14
  days it is not drawn any more.
- **Not known is not empty.** Until the first answer has come, Upcoming keeps its room with empty lines and says nothing, and on a
  phone the line over the grid keeps its height; "Nothing scheduled" is said only when it is known. `api(path, { boot: true })`
  takes over an answer that the page asked for before the scripts were there ([fast-first-screen](../fast-first-screen/SKILL.md));
  without that skill it asks as usual.
- **Every word follows the header's EN | KO button.** What members wrote stays as it is. A new word goes into both
  tables of `cal-strings.js`; the tests compare them.
- **Secrets only in Cloudflare.** `GOOGLE_SA_JSON` is a Secret variable; `GOOGLE_CALENDAR_ID` is Text. Neither is ever
  in the repository, a log, a screenshot or a chat. The page never sees the key.
- **The server sets "Added by" and "Edited by"** from the session (`context.data.user.member`). The page's `who` is
  only a fallback for local runs with no sign-in.
- **Colour follows the owner.** The page sends the owner's `colorId`; Google shows the same colour.
- **A calendar day runs 07:00 → 07:00** in the team's zone, so a late-night session stays one block on the day it
  started. Google keeps the real times; only the drawing changes. See
  [references/time-model.md](references/time-model.md).
- **Team time everywhere.** "Today", the now line and every time use `TIMEZONE`, wherever the viewer is.
- **Week view is the default.** The week always fits the width: no sideways scrolling, at any width.
- **One screen.** The grid runs from where it starts to the bottom of the window (`fit()`, `--cal-top`, `--cal-bot`); only
  the hours scroll, and the side column when it is too long for the window. The weeks of the month share that height, and
  each shows as many events as fit (`monthLanes`).
- **Phones:** no New event button and no sync note: a tap on a slot adds. One line over the grid names the next event within a
  week. Month events are thin colour bars.
- **One shape for dates and times.** The long date in titles, "11/26 Thu" or "11/26 (목)" in tight places, 24-hour times. The
  words come from `cal-strings.js` (`dLong`, `dayText`, `clock`), never from a second formatter.
- **A to-do is no event.** One that names a date stands on that day as a small quiet square and leads to its log. It never goes
  to Google.
- **An event that is opened to be read gets no cursor**, so a phone's keyboard stays away. Its links stand at the top, to press.
- **The end follows the start** and keeps the length, over midnight too. An end set by hand stays while it is later than the
  start.
- **Nothing springs, nothing stays shaded.** Scroll areas have `overscroll-behavior:none`, and every hover style stands in
  `@media (hover:hover)`.
- **No zoom on an upright phone**, and `touch-action: pan-y` on the grid, so a swipe changes the week instead of
  panning.
- **Every control is at least 44 px to tap on phones.** Small pills keep their look with an invisible 44 px `::after`.
- **No weekend shading.** A research team works weekends.
- **Delete asks twice** (the button arms, then deletes). Deleting an event that is already gone is a success.
- **Typing is not lost.** Once something is typed in the event sheet, a press outside or a pull down does not close it
  (`data-keep`). The cross, Cancel and Esc do, and the same window has it again the next time, with "Clear" beside it. The
  draft lives as long as the browser tab and belongs to the member who typed it.
- **The official schedule goes in by itself,** once per version of the list, for everybody. Nobody has a button for it.
  Fixed ids keep it from doubling; a hand-made twin stands; an official event that the team deleted stays deleted.
- **Never poll while the sheet is open**, and run one load at a time. Poll every 60 s while visible, and on return after
  15 s away.
- **Google's 401/403 become 502** with a sentence that says what to fix. The page reloads only on its own 401 `auth`.
- **Colours are design-system tokens.** No hex values in `calendar.css`.

## Configuration

| Name | Where | Meaning | Example |
|---|---|---|---|
| `{{TIMEZONE}}` | `lib/gcal.js` (`TZ`), `site/js/cal-config.js` (`TIMEZONE`) | the team's IANA zone; both must match | `Asia/Seoul` |
| `DAY_START_HOUR` | `cal-config.js` | when a calendar day starts; 0 = midnight days | `7` |
| `PREF_PREFIX` | `cal-config.js` | prefix of the browser's keys (view, hidden owners, the kept answer, drafts, unsent answers) | `cal_` |
| `BACK`, `AHEAD`, `UP_DAYS` | `calendar.js` | the one request, in days before and after today; how far Upcoming looks | 45, 125, 120 |
| `POLL_MS`, `KEPT_DAYS`, `KEPT_MAX` | `calendar.js` | how often Google is read again; how old and how long the kept answer may be | 60 s, 14 days, 400,000 characters |
| words | `cal-strings.js` | every word, in both tables with the same keys | `"cal.add": "New event"` · `"일정 추가"` |
| members | `site/data/team.json` | id, shown name, `colorId` 1–11 | `alex` Alex 7, `blair` Blair 10, `casey` Casey 6 |
| owners | `site/data/team.json` | the shared calendars | `team` Team 9, `official` Official 11 |
| official schedule | `lib/seed.js` | dates, titles, `match` regexes, `SEED_PREFIX`, `MOST_AT_ONCE` (30) | Kickoff 2027-01-05, weekly session, last day |
| `DB` | Cloudflare, D1 binding, optional | one row remembers which version of the official schedule is in | the site's D1 database |
| `GOOGLE_CALENDAR_ID` | Cloudflare, Text | the shared calendar's ID | (from Google Calendar settings) |
| `GOOGLE_SA_JSON` | Cloudflare, **Secret** | the whole service-account key file | (never written down) |
| `GOOGLE_TOKEN_URL`, `GOOGLE_API_BASE` | `.dev.vars` only | point at the mock in local runs | written by `mock-google.mjs` |
| `{{SITE_NAME}}` | the calendar's name in Google | shown on the Google Calendar card | `Example Lab` |

## Self-check before shipping

- [ ] `node assets/tools/test-calendar.mjs` in the skill's folder → `✓ all 137 calendar tests passed`, and
      `node assets/demo/test-page.mjs` → `✓ all 51 checks of the page passed`.
- [ ] Widths 320, 375, 390, 768, 1024, 1440: no sideways page scroll; the head row fits; the week fits; month bars on
      phones.
- [ ] 1440 × 900 and 1280 × 720: the page itself does not scroll in week or month view; the month's rows are equally tall
      and "+n more" shows where a day has more than its row holds.
- [ ] EN | KO in week and month view: title, days, buttons, sync note, banner and side column change; open the event
      sheet and the one-day list again, and they are in the other language.
- [ ] Open the tab a second time: the events are there at once, under "As of …"; after **Sign out** no key that begins with
      `cal_kept` or `cal_unsent` is left in `localStorage`, and no `cal_draft` in `sessionStorage`.
- [ ] Light and dark: owner tints readable; today's 3 % tint visible in dark; the now line and label on top.
- [ ] Phone: the grid ends at the bottom edge; a swipe changes the week; pinch does nothing; a tap on a slot opens the
      sheet at that hour; the sheet's Starts and Ends are one row each; fields do not zoom on focus.
- [ ] A 23:00–01:30 event is one block on its start day; 02:00 sits at the bottom of the day before; the midnight line
      shows.
- [ ] States: not configured (stripes, warn banner, read only), error (red banner, Try again), live (green "Synced"),
      `?slow=900` (the empty frame, then the events; on a second opening the kept events first).
- [ ] Type a title, press outside: the sheet stays. Without typing it closes. Type, press Cancel, open it again: the words are
      there, and Clear empties them.
- [ ] `?refuse=1`: Save → the event shows, goes again, and the window returns with the reason and everything that was typed.
- [ ] Phone: open an event with a link in its notes: no keyboard comes, and the link opens. The line over the grid opens the
      next event.
- [ ] Move Starts from 14:00 to 23:30: Ends says 00:30 on the next day.
- [ ] Reduced motion: no slide on next/previous, the sync dot stops pulsing.
- [ ] Add, edit (timed ↔ all day), delete twice; "Added by" shows the signed-in member; the change shows in Google
      Calendar.
- [ ] The official dates are in Google Calendar once after the first visit. Delete one and reload: it stays deleted.
- [ ] No secret in the repo: `git ls-files .dev.vars` prints nothing, and `git grep -n private_key_id` finds only
      `tools/mock-google.mjs` (its fake key is made at run time).
- [ ] In this library: `bash tools/privacy-scan.sh` prints only ✓.

The demo needs the design system next to it, so serve the **repository root** and open the demo path:

```bash
python3 -m http.server 8123 --bind 127.0.0.1        # from the repository root
# http://127.0.0.1:8123/skills/shared-google-calendar/assets/demo/?now=2026-11-25T14:20:00%2B09:00
#   ?now=…        freezes the clock (stable screenshots)
#   ?mode=preview Google not connected · ?mode=error the service account has no access
#   ?slow=900     every answer takes that many ms
#   ?refuse=1     every save and delete is refused
```

## References

- [references/design.md](references/design.md): every measurement, colour token, breakpoint, state and motion, with
  sketches for 1440, 1024 and 390.
- [references/time-model.md](references/time-model.md): the 07:00 day, `place()`, and time zones.
- [references/api.md](references/api.md): endpoints, the event shape, status, error codes, the official schedule,
  loading and polling, and what other features can call.
- [references/setup.md](references/setup.md): Google Cloud, the calendar, sharing, Cloudflare variables, click by click,
  and the common errors.
- [references/decisions.md](references/decisions.md): before → after for every design change, and what was rejected.
- [team-site-design-system/references/mobile.md](../team-site-design-system/references/mobile.md): the phone rules this skill follows (zoom, where scrolling is locked, sheets, keyboard, safe areas), with the code and the reason for each.
- Origin: rebuilt from the calendar of a private team site (2026).
