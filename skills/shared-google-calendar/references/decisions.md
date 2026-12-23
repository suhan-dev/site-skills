# Decisions: what was chosen, and what was tried and dropped

The calendar was built in about ten rounds. Each pair below is **before → after**, with the commit (short hash) and
pull request (#n) where the change landed in the source site, and the reason. "This skill" marks a change made here, the
latest ones in December 2026; reasons marked *(inferred)* are our reading of them. Read this before you "improve" a rule:
most of the obvious alternatives were tried.

## Where the data lives

- **Google Calendar is the only store.** The server keeps no event. Members can still add and edit events in the Google
  Calendar app on their phones, and the site shows those edits within a minute. A second store would have to be kept in
  sync and would drift. Two small things are kept beside it, and neither is a second truth: the last answer in each
  member's own browser, read only and replaced by the next one, and one row in D1 that says which version of the
  official schedule is in.
- **A service account, not each member's Google login.** The site writes to one shared calendar with one robot account.
  Members never grant the site access to their own calendars, and "who added it" is still recorded, from the site's
  sign-in session, in `extendedProperties.shared`.
- **"Added by" comes from the server.** Before: the page sent `who` (a member id picked on the page). After: the server
  takes it from the signed-in session and ignores `who`. A page-supplied name can be faked; the session cannot.
- **Colour follows the owner.** Every event belongs to one calendar ("Team", "Official", or a member). The page sends
  that owner's Google `colorId`, so the same colour shows in Google Calendar too.

## Speed

| Before | After | Why | Where |
|---|---|---|---|
| `/api/status` first, then the events | Both asked for side by side; the events alone decide what is drawn | Google's answer about the calendar's name takes as long as the events do; one after the other the page stood empty twice as long | this skill |
| Two requests for events with every load: the range on screen, and today → +120 days for Upcoming | One request, 45 days back to 125 ahead, for both. A week further away is asked for by itself | ‹ › inside the window draws at once, and there is one answer to keep | this skill |
| An empty grid at every opening until Google answered | The last answer is kept in the browser and drawn first, read only. `forgetKept()` clears it on sign-out and on an expired sign-in | The next opening draws at once. It has to go because it holds the team's events, and `localStorage` stays on a shared computer | this skill |
| After a save the sheet closed and the event came with the next read | The event as Google returned it is put in at once, then the calendar is read | The change shows without waiting for the calendar to be read again | this skill |

## Look

| Before | After | Why | Where |
|---|---|---|---|
| A month grid only, serif title, cards with borders | Apple-style week view as the default, month as the second view | A team plans by the week; the month hid times | 0fd3253 → f8aa765 (#1) |
| Boxed cards and tinted banners | Hairlines (`.5px --sep2`) between sections; banners are a 2 px left rule and text | Less chrome; the events carry the colour | 23b4244 |
| Legend as filled pills | Legend as dots with text; a hidden owner gets a hollow dot | Pills competed with the events | 23b4244 |
| Week blocks clamped to their height, short ones marked "short" with the title cut | A block grows down to the next event in its day to show its whole title; it lifts on hover | Titles were unreadable in 30-minute blocks | 15a38cc (#4) |
| Dark mode on pure black `#000` | Apple's dark grey `#1c1c1e`, fainter lines, today's tint 3 % instead of 5 % | Pure black made the hairlines and tints harsh | 642bb89 (#5) |
| A "home band" above the calendar (program line, four KPIs, a ten-week bar) | Removed; the calendar starts right under the header | The band pushed the calendar below the fold and repeated what the tabs show | f83fdf2 (#6) |
| Weekend columns shaded grey | No weekend shading | A research team works weekends; grey read as "off" | 2e33eba (#35) |
| Upcoming: "MON" over a large 20 px day number in a 42 px column | The day number (17 px) over its month in 28 px; the weekday begins the line under the title | A list that reaches months ahead needs the month, and the title gets the width *(inferred)* | this skill |
| Hover styles for everybody | Only in `@media (hover:hover)` | On a phone a pressed control stayed shaded after the finger was gone | this skill |
| English only; the fixed words stood in the markup, and a second language had to be built in by hand | Every word in English and Korean, dates too, by the header's EN \| KO button | One switch for the whole page | this skill |

## Time

| Before | After | Why | Where |
|---|---|---|---|
| A day ran 00:00 → 24:00; a 23:00–01:30 session was cut into two blocks on two columns | A calendar day runs 07:00 → 07:00. The late session is one block at the bottom of the day it started. A midnight line marks 00:00 | Late lab nights are normal; cutting them in two hid them | 2e33eba (#35) |
| The week opened scrolled to 08:00 | It opens at the top (07:00), or centred on now when now is lower down | 07:00 is now the top of the day | 2e33eba (#35) |
| Fixed `+09:00` offsets in the server | (in this skill) any IANA zone via `Intl`, DST-aware, tested in `America/New_York` | Make the skill usable by any team | this skill |

See [time-model.md](time-model.md) for the rule and its consequences.

## Size and head row

| Before | After | Why | Where |
|---|---|---|---|
| Week body `max-height: min(720px, 100vh − 150px)`: on a tall screen it stopped short, on a short one the page scrolled too | The grid fills the window from where it starts (`fit()` measures `--cal-top`); the hours scroll inside it | One screen, nothing to scroll twice | 454feb4 (#35) |
| Separate ‹, Today, › buttons and a text "Week \| Month" switch with a divider | `‹ Today ›` in one pill and Week \| Month as a segmented control, on the title's row | One row, the same controls as Apple Calendar | 454feb4 (#35) |
| The head ran off the right edge at some widths; New event stuck out | `.cal-end` wraps to a second line, still on the right | Every width from 320 to 1440 must fit | 73ebbe6 (#30) |
| Title, pills, then the sync note and New event at the right; the title had `min-width:8.4em` so that the pills would not jump | Title and sync note at the left (`.cal-hd`), all controls at the right (`.cal-ctl`) | The controls keep their place whatever the title says, in both languages: ‹ › and Week \| Month stay under the pointer | this skill |
| Title 26 px, buttons 28 px high, right column gaps of 26 | Title 22 px, buttons 24 px, gaps of 18, and the sizes of the lists to match | The calendar and the right column fit one screen | this skill |
| The grid ended 28 px above the window's edge, with the footer and the right column below the fold | On a computer the tab is one screen: the footer is off, the grid ends 20 px above the edge (`--cal-bot`), the right column has a scroll of its own | Nothing on the page has to scroll to see the calendar and what is next | this skill |
| Month weeks at least 118 px, always three events, then "+n more" | The weeks share the height, and each shows as many events as fit, 1 to 5 (`monthLanes`) | A tall screen had empty rows with "+2 more" in them; on a short one the sixth week was off the screen | this skill |
| `overscroll-behavior:contain` on the hours, for a mouse only | `none` everywhere, with `data-on` so that a finger at an end of the hours still moves the page | `contain` still springs at the ends | this skill |

## Phones

| Before | After | Why | Where |
|---|---|---|---|
| The phone week scrolled sideways (`min-width: 640px` columns) | The whole week fits the width: weekday letters over the dates, small titles cut with an ellipsis | Sideways scrolling inside a page that also scrolls was confusing | 9308aba (#14) |
| Phone month showed event words, broken mid-word in 50 px cells | Each event is a thin colour bar; a tap on the day opens its week | Words cannot fit; colour still shows "busy" | 15a38cc (#4), 9308aba |
| Small tap targets | Every control at least 44 px to tap; small pills keep their look with an invisible 44 px `::after` | Apple's guideline; misses were common | 9c73ae8 (#14) |
| A two-row phone head (title, then buttons) with New event and the sync note | One row: month name, `‹ [25] ›` with a calendar-page Today glyph, Week \| Month. No New event, no sync note: a tap on the calendar adds | Height for the calendar; tapping a slot is faster than a button | 454feb4 (#35) |
| Only the arrows changed the week | A quick sideways swipe (> 56 px, < 700 ms, clearly sideways) changes it, with a 240 ms slide | The phone gesture people expect | 454feb4 (#35) |
| Pinch and double-tap zoomed the page, and the grid panned | No zoom on an upright phone (viewport script + `gesturestart`), `touch-action: pan-y` on the grid | Zooming broke the one-screen layout | 454feb4 (#35) |
| The event editor was a centred dialog on phones; Starts/Ends sat in one cramped row (`1.25fr .9fr`), the time lost its AM/PM, the sheet overlapped and panned sideways, iOS zoomed into fields | A bottom sheet; Starts and Ends one row each (word, date, time); 16 px fields; on desktop the dialog is 620 px so a time keeps its AM/PM | The iPhone editor was unusable | 623cf11 (#35) |
| On phones, overlapping events split one ~40 px day column side by side; at 320 px each showed one letter ("D…", "r…") | One block per overlap group from its first start to its last end, the first title and "+n"; a tap opens the day's list. Wider screens keep side-by-side columns | Unreadable blocks; the day list already shows each event in full | 29f8f93 (#40) |

## Event sheet

| Before | After | Why | Where |
|---|---|---|---|
| A click on the dimmed page closed the sheet, whatever was in it; `calendar.js` had its own code for that | `sheetDialogs()` of the design system closes it, only when the press begins and ends outside, and not once something is typed (`data-keep`) | A drag that ended outside, or one tap beside the sheet, threw away what was written | this skill |
| All day: the times hidden, their room left empty | Each date takes the room of its time | Two holes in the row looked like missing fields *(inferred)* | this skill |

## Against the owner's design brief

The brief (written before the build) asked for a few things the result does differently, on purpose:

| Brief | Built | Why |
|---|---|---|
| Today marked by a thin ring | A filled accent circle around the date | A thin ring was hard to see in dark mode and on phones; this is also Apple Calendar's mark |
| Three meaning colours for event kinds | One colour per owner (team, official, each member) | The team wanted to see whose event it is at a glance; "official" keeps red for deadlines |
| A "today's status" band with KPIs above the calendar | Removed (f83fdf2) | See "Look" above |

## Small rules that came from bugs

- **The official schedule cannot double.** Fixed ids, plus "skip if a hand-made twin exists", make any number of runs
  safe.
- **The official schedule goes in by itself.** Before: a button "Add official schedule" on the Google Calendar card.
  After: the first visit after a deploy with a new list puts it in (`autoSeed()`), once per version of the list. Nobody
  should have to know that there is a button to press.
- **What the team deletes stays deleted.** Before: the button also restored deleted official events. That is right for a
  press on purpose and wrong for something that runs by itself: a date that somebody had taken out would come back after
  a deploy. After: only `POST /api/seed`, called on purpose, restores.
- **Deleting twice is a success.** Google answers 410 for an event that is already gone; the server treats it as done,
  so two teammates deleting at once both see success.
- **A PATCH between all-day and timed sends `null` for the other kind of date.** Google merges PATCH bodies; without the
  nulls, an event keeps both a `date` and a `dateTime` and Google refuses it.
- **Polling never runs while the sheet is open**, and one load runs at a time (`busy` / `again`). Before, a reload
  during an edit could overlap with the save.
- **`--cal-top` is rounded up.** A grid that begins half a pixel lower than it thinks makes the page a pixel too tall, and
  the whole page scrolls by that pixel.
- **Google's 401 and 403 become 502.** The visitor is signed in; it is the server's robot that is refused. A 401 would
  read as "your sign-in expired" to the page.
- **iOS date inputs keep a built-in minimum width** and spill into the next column. `min-width: 0` and
  `appearance: none` on `.dt-row input` fix it.
