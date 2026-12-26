# API: Pages Functions and the event shape

All endpoints are Cloudflare Pages Functions under `functions/api/`. They answer JSON with `Cache-Control: no-store`.
Put the sign-in gate (google-signin-team-gate skill) in front of them; the calendar never checks who you are by itself.

## Endpoints

| Method and path | Body / query | Answer |
|---|---|---|
| `GET /api/status` | – | see "Status" below |
| `GET /api/events?from=YYYY-MM-DD&to=YYYY-MM-DD` | at most 400 days | `{ events: [Event], now }` |
| `POST /api/events` | `EventInput` | `201 { event: Event }` |
| `GET /api/events/:id` | – | `{ event: Event }` |
| `PATCH /api/events/:id` (or `PUT`) | `EventInput` | `{ event: Event }`; on a recurring event, only that occurrence |
| `DELETE /api/events/:id` | – | `{ deleted: id }`; deleting twice answers the same (Google's 410 is success) |
| `GET /api/seed` | – | `{ events: [Event] }`: the official schedule, also the striped preview |
| `POST /api/seed` | `{}` | `{ added, restored, kept, skipped, left }`: a deliberate restore, see "The official schedule" |

`from` and `to` are calendar dates in the team's zone; the range is `from 00:00` up to the end of `to`. An event is in
the answer when any part of it overlaps the range (Google's `timeMin` / `timeMax`, `singleEvents=true`, so recurring
series come as single occurrences with ids `<seriesId>_<date…>`).

## Event (what the page gets)

```js
{
  id: "…",                       // Google event id
  title: "Design review",        // summary, "(no title)" if empty
  allDay: false,
  start: "2026-12-22", end: "2026-12-22",   // inclusive dates in the team's zone
  startTime: "10:00", endTime: "11:30",     // "HH:MM" 24 h, "" for all-day
  location: "", memo: "",                   // location, description
  colorId: "7",                  // Google colour id 1–11, "" if none
  owner: "alex",                 // whose calendar: "team", "official" or a member id
  author: "alex", editor: "",    // member ids, set by the server from the session
  link: "https://calendar.google.com/…",   // htmlLink, for "Open in Google Calendar"
  recurring: false, updated: "…"
}
```

`owner`, `author` and `editor` are kept in Google's `extendedProperties.shared`, so they survive edits made in Google
Calendar itself. Google's all-day end date is exclusive; the server converts it to an inclusive one and back.

## EventInput (what the page sends)

`{ title, allDay, start, end, startTime, endTime, location, memo, owner, colorId, who }`

- `title` required, trimmed, at most 300 characters; `location` 500; `memo` 8000.
- `start`/`end` `YYYY-MM-DD`, `end ≥ start`. `startTime`/`endTime` `HH:MM`; a missing start is 09:00, a missing end is
  start + 60 min. On one date the end time must be after the start.
- `colorId` `1`–`11` (anything else is dropped). The page sends the owner's colour, so **colour follows the owner**:
  team 9, official 11, each member their own (`team.json`).
- `who` is **ignored when a session exists**: "added by" (`author`, on create) and "edited by" (`editor`, on edit) come
  from `context.data.user.member`, which the sign-in middleware sets. `who` is only a fallback for local runs without
  sign-in.
- A PATCH that switches between all day and timed sends `null` for the other kind of date (`start.dateTime: null` …),
  because Google merges PATCH bodies.

## Status

Every answer also carries `now` (epoch ms).

| Situation | Answer | Page |
|---|---|---|
| variables missing | `{ configured: false }` | preview mode: orange "Not connected", banner, striped seed events, read only |
| connected | `{ configured: true, ok: true, calendarName, calendarId, timeZone, serviceAccount, seed? }` | the card gets the calendar's name; the events decide that the page is live |
| connected but failing | `{ configured: true, ok: false, code, error }` | error mode: red banner with the hint, card with Try again |
| API unreachable (404, network) | page sets `{ configured: false, noApi: true }` | banner "Couldn't reach the calendar."; the kept events when there are any, read only |

`seed` is there only when this very request put official dates into the calendar (or could not put in all of them at
once): `{ added, restored, kept, skipped, left }`. The page then reads the events once more.

## Errors

Every error answer is `{ error: <code>, message: <sentence> }`. The page maps known codes to its own words
(`cal-strings.js` `ERR`) and shows the server's message otherwise.

| Code | HTTP | Cause | What the page says |
|---|---|---|---|
| `not-configured` | 503 | `GOOGLE_SA_JSON` or `GOOGLE_CALENDAR_ID` missing | Google Calendar is not connected yet. |
| `sa-json` | 500 | the key variable is not the whole JSON file | Paste the whole key file again. |
| `sa-key` | 500 | the private key does not import | Paste the key JSON again. |
| `google-auth` | 502 | the token request failed (wrong key, deleted key, clock) | Check the service account key. |
| `google-401` | 502 | Google refused the token | Check the service account key. |
| `google-403` | 502 | the calendar is not shared with the service account, or the API is off | Share the calendar with the service account email ("Make changes to events"). |
| `google-404` | 404 | wrong calendar id, or the event is gone | Check GOOGLE_CALENDAR_ID and the sharing. |
| `google-429` | 502 | Google had too many requests. It says so with a 403 whose reason names a rate limit or a quota, or with a 429 | Google has had too many requests. It passes by itself. |
| `offline` | none, set in the page | the server did not answer at all (`api()`) | The server could not be reached. |
| `google-409` | 409 | an id that exists (only the seed uses fixed ids; handled there) | – |
| `range`, `json`, `id`, `title`, `date`, `time` | 400 | bad input | the server's sentence |

401 and 403 from Google become 502 on purpose: it is our server, not the visitor, that is not allowed. The 403 of a rate limit has
its own code, because it says nothing about the sharing: as `google-403` it made the page drop every event it had. The page reloads
only on its **own** 401 `{ error: "auth" }` (the sign-in expired).

## The official schedule

`lib/seed.js` lists the program's fixed dates as all-day events with fixed ids (`seed20270105` …; Google ids allow
only `a–v` and `0–9`). It goes into the calendar by itself: `/api/status` calls `autoSeed()`, so the first visit after a
deploy with a new list puts it in, once for everybody.

1. `seedVersion()` is a short fingerprint of the list. When this isolate knows that this version is in, nothing is
   asked. Else one row in D1 says so (`site_meta`, key `official_seed`; the table makes itself). Without the binding
   `DB` each new isolate looks once in the calendar instead.
2. A new version: `applySeed()` lists every event in the program's range once, and for each official event
   - its id is there → `kept`. It stays as it is, also when the team moved or renamed it;
   - a **hand-made event of the same kind** covers that date (`match` regex on the title, e.g. "Kickoff (hand-made)" on
     the kickoff day) → `skipped`;
   - else it is inserted with its fixed id → `added`. Google answers 409 when the id exists but is not in the list: the
     team deleted it (Google keeps deleted ids) or moved it away → `kept`. **A deleted date stays deleted.**
3. At most `MOST_AT_ONCE` (30) go in with one request, because on the free plan a Function may make 50 requests to other
   servers. The rest are `left` and go in at the next visits; only then is the version written down.

A failure here is a line in the log. The status answers all the same.

A date that is taken off the list, or changed, is not removed from the calendar: the id holds the date, so a new date is
a new event, and the old one is deleted by hand.

`POST /api/seed` does the same at once and also brings deleted official events back (PATCH `status: confirmed` →
`restored`). No page has a button for it. For a deliberate restore, in the console of a signed-in page:
`fetch("/api/seed", { method: "POST" })`.

The source site does this another way since ff3b0fd: its page shows the official dates that Google does not hold from the
site's own list, marked as not in Google, and a visit writes nothing. That is not included here.

## Loading, keeping, polling

- **Side by side.** On a full load `/api/status` and `/api/events` are asked for together. The events decide what is
  drawn; the status fills the card, and says what is wrong when the events cannot be read.
- **One window.** `/api/events` is asked for from today − 45 days to today + 125 days. The grid and Upcoming (120 days
  ahead) both come from that answer, so ‹ › inside it draws at once. A grid outside it is a second request beside the
  first, for its own days + 1.
- **Kept.** The last good answer stands in `localStorage` (`<PREF_PREFIX>kept`: `{ v, at, from, to, events, cal }`). At
  the next opening it is drawn first, read only, when it is at most 14 days old and holds today. The sync note says
  "As of 09:12" (or the day, when it was another one) from `at` until the new answer is there. An answer over 400,000
  characters is not kept. `forgetKept()` clears it: call it on sign-out. The page
  does so itself on a 401 `auth`, and it drops the copy when the calendar turns out not to be connected or not readable.
- **A save and a delete show at once**, before the server has answered. `ops` in `calendar.js` holds what was changed here,
  `{ id, ev, at }`, and is drawn over what Google has said (`withOps()`). `at` is 0 until the server has taken it; the first
  list that was asked for after that replaces the entry. When the server refuses, the entry goes and the event window comes
  back with what was typed and the reason (`takeBack()`). While another window is open, the reason stands at the lower edge
  of the page instead.
- **What was typed is kept.** An event window that closes without saving puts its fields into `sessionStorage`
  (`<PREF_PREFIX>draft`), one draft for a new event and one for each event, together with the member's id. It fills the same
  window at the next opening, until the event is saved, Clear is pressed or the tab is closed.
- **Polling.** The page reloads quietly every 60 s while the tab is visible and the event sheet is closed, and when the
  window regains focus after more than 15 s. A quiet load asks for the events only. One load runs at a time; one asked
  for meanwhile runs right after (`busy` / `again`).
- **When a read fails**, offline, because Google has a bad minute or because its token request failed (`google-auth`), what is loaded stays, read only, under the red banner,
  however often it fails, and the page is live again with the next answer. Only when Google says that the site may not
  read the calendar any more (`google-401`, `-403`, `-404`, `sa-json`, `sa-key`) does it leave the screen, and the kept copy with it.
- **New event before the first answer** of a visit, while the kept copy shows: the window opens as soon as the answer is there.

The service account's token is cached per isolate until 2 minutes before it expires. What all this costs on the free plan:
[cloudflare-free-plan](../../cloudflare-free-plan/references/measuring.md).

## For other features of the site

On the server, exported from `functions/api/events/index.js`:

| Function | What it does |
|---|---|
| `addEvent(env, body, member, later)` | adds an `EventInput` for a member and returns the `Event`. `later(promise)` (`waitUntil`) is for work after the answer: telling the others (`lib/news.js`) |
| `hasEvent(env, id)` | is that event still in the calendar? `false` when it was deleted |

In the page, from `createCalendar()`:

| Name | What it does |
|---|---|
| option `polls: () => polls` | group-poll's `createPolls()` result, or null. Its open polls (`polls().lines()`) stand first in Upcoming, three at most |
| option `todos: () => list` | the open to-dos of the logs, `[{ text, who, from, href }]` (weekly-research-log, `openTodos()`). One that names a date in its words ("by 11/27", "Nov 27", "11월 27일") stands on that day and leads to `href`. `from` is the first day of the week whose log it is in; `dueIn()` in `evrules.js` finds the day. Give the same array while nothing has changed, and call `render()` when it has (`createTodoCard({ onChange })` does). It never goes to Google |
| option `onEvents(state)` | called after every render, for a status line elsewhere on the page |
| `load({ quiet })`, `render()`, `renderSide()` | read again; draw again; draw the right column again |
| `focus(date, id)` | shows that day's week with the event open (a tapped notification); without the event, the day's list |
| `openEditor(event, defaults)`, `setView("week" \| "month", day)` | open the sheet; change the view |
| `newEvent(defaults)` | opens a new event that another feature has filled in: `{ title, date, endDate, allDay, startTime, endTime, owner, key, onSaved(event), onCancel() }`. `key` keeps its draft apart from that of the New event button. `onSaved` runs when Google has the event. `onCancel` runs when the window closes and nothing is saved, so the feature can show its own window again |
| `eventsOn(day)` | the timed events that touch a day, midnight to midnight: `[{ t0, t1, title, color }]`, in minutes |
| `onCalendar(day, id)` | is that event on the calendar? Also `true` for a day that is not loaded |
| `added(event)` | shows an event that another feature has just made, then reads the calendar again |
| `#ev-dlg` closed with `close("moved")` | what was typed went on into another feature (group-poll takes the title into a poll): no draft is kept and `onCancel` does not run |
| `state` | what is loaded; read it, do not write to it |

From `cal-util.js`, for what a feature keeps in the browser:

| Name | What it does |
|---|---|
| `KEPT` | the beginning of every `localStorage` key that holds a copy of the team's data. Cleared on sign-out and when the sign-in has expired |
| `UNSENT`, `DRAFT` | the beginning of the keys for what a member has written and the server does not have yet (`localStorage`: group-poll's answers; `sessionStorage`: the event window). Cleared on sign-out only. Keep the member's id beside it |
| `forgetKept()` | sign-out: clears all of it. `forgetKept(true)`: the session has ended; what was written stays for the next sign-in. `api()` does this itself on a 401 `auth` |
