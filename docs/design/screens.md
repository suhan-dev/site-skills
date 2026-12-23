# Screens

Every screen of the demos, at five widths, in light and dark. Each section says what is on the screen, how its layout
changes at each width (with the CSS rule that does it), what stays put while the page scrolls, and shows the
screenshots, or a sketch where there is no screenshot yet (20 to 22).

Regenerate the pictures with one command, from the repository root:

```bash
node tools/shoot-screens.mjs                  # every screen, about 6 minutes (the 3D intro is the slow one)
node tools/shoot-screens.mjs calendar-week    # only the screens you name
```

It needs Playwright, `python3` with Pillow, Node 22.13 or later, and the demos' vendor files (run once:
`bash skills/<name>/assets/fetch-vendor.sh` for `weekly-research-log`, `references-library`, `lecture-notes-reader` and
`scroll-3d-intro`). It starts its own servers (the repository root, the reader demo and the sign-in demo), so nothing
else needs to run. It prints the horizontal-overflow check at the end.

## Contents

- [How to read this page](#how-to-read-this-page)
- [Breakpoints](#breakpoints)
- [The shared header](#the-shared-header)
- [Scrolling and windows](#scrolling-and-windows)
- Screens:
  [1 Style guide](#1-style-guide) ·
  [2 Dialog and sheet](#2-dialog-and-sheet) ·
  [3 Calendar, week](#3-calendar-week) ·
  [4 Calendar, month](#4-calendar-month) ·
  [5 Event sheet](#5-event-sheet) ·
  [6 Research log](#6-research-log) ·
  [7 References](#7-references) ·
  [8 Reading list](#8-reading-list) ·
  [9 Theory tab](#9-theory-tab) ·
  [10 Reader](#10-reader) ·
  [11 Reader contents sheet](#11-reader-contents-sheet) ·
  [12 Team chat](#12-team-chat) ·
  [13 Chat with a quote](#13-chat-with-a-quote) ·
  [14 Sign-in](#14-sign-in) ·
  [15 After sign-in](#15-after-sign-in) ·
  [16 App and notifications](#16-app-and-notifications) ·
  [17 Add to Home Screen](#17-add-to-home-screen) ·
  [18 Site guide](#18-site-guide) ·
  [19 3D intro](#19-3d-intro) ·
  [20 Catch up](#20-catch-up) ·
  [21 Catch up, a text with the guide](#21-catch-up-a-text-with-the-guide) ·
  [22 Find a time](#22-find-a-time)
- [Found while capturing](#found-while-capturing)

## How to read this page

- **Each picture is two shots side by side: light on the left, dark on the right**, with a 16 px grey gap.
- **A shot is one screen, not the whole page**: the viewport at that size, at the top of the page unless the section
  says otherwise.
- **Sizes** (CSS px, 1 device pixel per CSS px): 1440 × 900 (laptop), 1024 × 768 (small laptop, iPad on its side),
  768 × 1024 (iPad upright), 390 × 844 (iPhone), 320 × 640 (iPhone SE class). At 760 px and below the shots use touch
  and mobile emulation, so the phone rules and the meta viewport apply.
- **Theme**: set both ways the pages read it: `prefers-color-scheme` and `localStorage["site_theme"]` before the first
  paint.
- **Motion**: shots use `prefers-reduced-motion: reduce`, so dialogs and sheets are at rest. The 3D intro is the
  exception (normal motion, 4.5 s after its first frame).
- **Data**: the demos' placeholder data (Alex, Blair, Casey, "Example Lab"). The calendar's clock is frozen at
  Wednesday 25 November 2026, 14:20 (Asia/Seoul) with `?now=`.
- **Words**: English in every shot. The EN | KO button of the header changes every word of the interface (`i18n.js`);
  only the intro and the sign-in page are English in both.
- **Numbers come from the CSS.** A citation like `calendar.css:210` is a line in that skill's `assets/` file. Paths:
  `components.css`, `tokens.css`, `doc.css`, `sheet.js`, `still.js`, `theme.js` →
  `skills/team-site-design-system/assets/`; `calendar.css` → `skills/shared-google-calendar/assets/site/css/`;
  `records.css` → `skills/weekly-research-log/assets/site/css/`; `refs.css` →
  `skills/references-library/assets/site/css/`; `theory.css`, `reader.css` →
  `skills/lecture-notes-reader/assets/site/css/`; `chat.css` → `skills/team-chat/assets/site/css/`; `push.css` →
  `skills/ios-webapp-push/assets/site/css/`; `guide.css` → `skills/first-visit-spotlight-guide/assets/site/css/`;
  `catchup.css` → `skills/catch-up/assets/site/css/`; `polls.css` → `skills/group-poll/assets/site/css/`; `intro.css`
  → `skills/scroll-3d-intro/assets/`; `_middleware.js` → `skills/google-signin-team-gate/assets/functions/`. Scripts
  are in `site/js/` beside `site/css/`.
- **"Phone"** means 760 px wide or less. That one line is shared by the CSS and the scripts.
- Tokens, motion, components and user journeys have their own pages: [tokens.md](tokens.md), [motion.md](motion.md),
  [components.md](components.md), [ux.md](ux.md).

## Breakpoints

Every width threshold in the skills' CSS, widest first, and what changes at it.

| Width | Query (file:line) | What changes |
|---|---|---|
| ≥ 1101 | `(min-width:1101px)` calendar.css:195 | Calendar: one screen. The grid and the side column share the window's height, the footer is off on this tab, nothing on the page scrolls. |
| ≥ 1100 | `(min-width:1100px)` chat.css:12, catchup.css:124 | The open chat panel stands beside the text, under the header: `.app` gets `padding-right:380px`, `.bar` the same as a negative margin, no shadow. The guide of Catch up gives it its place. |
| ≤ 1100 | `(max-width:1100px)` calendar.css:204 | Calendar: the 312 px right column moves under the calendar as a grid of cards. |
| | `(max-width:1100px)` records.css:90 | Research log: team notes and personal logs go from two columns to one. |
| | `(max-width:1100px)` reader.css:157 | Reader: the right air column goes; contents 220 px, text up to 72ch, gap 40; padding 52 32 96. |
| | `(min-width:761px) and (max-width:1100px)` refs.css:99 | References: the facts go from two columns to one. |
| 761–1023 | `(min-width:761px) and (max-width:1023px)` components.css:158 | Header stays one row but tighter: padding 0 20 px, gap 12, tab padding 0 9 px; page sides 20 px. |
| ≥ 900 / ≤ 899 | `(min-width:900px)` catchup.css:111, `(max-width:899px)` :127 | The guide of Catch up is a 300 px column at the right, below that a low bar at the bottom that opens upwards. |
| ≤ 899 | `(max-width:899px)` refs.css:102 | References: the row of four numbers becomes two by two. |
| ≥ 821 / ≤ 820 | `(min-width:821px)` polls.css:63, `(max-width:820px)` :69 | Find a time: both grids side by side, below that one at a time with a switch. |
| ≥ 761 | `(min-width:761px)` components.css:119, calendar.css:165, records.css:73, refs.css:83, theory.css:84, polls.css:3, :102 | Computer-only rules: wide dialogs (620 px, a poll 860 px), "desktop polish" in the log and references, the Theory chapter head grid. |
| ≤ 760 | `(max-width:760px)` components.css:147, :168, :191; doc.css:43; calendar.css:210; records.css:95; refs.css:108; theory.css:54, :99; reader.css:125, :163; chat.css:82, :139; push.css:79; guide.css:36; catchup.css:159; polls.css:81, :95, :103 | **Phone layout.** Header in two rows, dialogs become bottom sheets, controls grow from 28 to 34 px and every one gets a 44 px tap area, inputs 16 px, one column everywhere, the chat and the guide become bottom sheets, the reader gets its section bar. |
| ≤ 760 (scripts) | `matchMedia("(max-width: 760px)")` in calendar.js:43, reader.js:26, theory-tab.js:126, chat.js:26, sheet.js:16, guide.js:23, intro.js:32 | The same line in JavaScript: the calendar redraws for phones, a pull down closes a sheet, the intro is not shown. The 821, 900 and 1100 px lines are in polls.js:28, catchup-guide.js:16 and chat.js:25. |
| ≤ 760, upright | `(max-width:760px) and (orientation:portrait)` components.css:230, theme.js:115 | No zoom on an upright phone (`touch-action:pan-x pan-y`, viewport `maximum-scale=1`). |
| ≤ 760, touch | `(max-width:760px) and (pointer:coarse)` calendar.css:296 | Chrome's small date and time picker icons are hidden. |
| ≤ 700 or portrait | `(max-aspect-ratio:4/5),(max-width:700px)` intro.css:62, _middleware.js:110 | Intro text in portrait form (20 px gutter, smaller headline that may wrap); the sign-in shade comes from the bottom. |
| portrait | `(max-aspect-ratio:4/5)` intro.css:17, _middleware.js:111 | The tall poster behind the sign-in page and the intro's no-WebGL stage. |
| ≤ 460 | `(max-width:460px)` components.css:179 | Header: brand and buttons 8 px apart, no gap between the buttons. |
| ≤ 374 | `(max-width:374px)` components.css:212, calendar.css:300, theory.css:120 | Small phones: header and tabs close up (buttons 38 px wide, tabs 12.5 px); calendar title 19 px; Theory sub-tabs 13 px. |
| ≤ 340 | `(max-width:340px)` components.css:220, calendar.css:305 | 320 px phones: header buttons 36 px wide, tabs 11.5 px, brand 14 px; calendar title 17 px, narrower ‹ › buttons, Starts / Ends labels above their fields. |

Two more lines are only for a site without the bell, whose header keeps the name pill (`.me`) and may keep a sign-out
button: 761–900 px and up to 460 px the pill shows only its colour dot (components.css:164, :183), up to 960 px the
sign-out button goes (:168).

Rules that are not about width:

| Query (file:line) | What changes |
|---|---|
| `(hover:hover)`, in every style sheet with a hover rule | Every `:hover` colour stands in it, so nothing stays shaded under a finger that has lifted (`node tools/check-ui.mjs` checks it). |
| `(pointer:coarse)` still.js:37 | Touch screens: `<body>` scrolls, not the window (see [Scrolling and windows](#scrolling-and-windows)). |
| `(pointer:coarse)` tokens.css:64 | The hours of the week hand the finger on to the page at their ends. |
| `(hover:hover)` polls.js:169 | A new poll puts the cursor into the title field with a mouse only: on a phone the keyboard would cover the sheet. |
| `(pointer:coarse)` intro.css:73 | Intro beat dots get 44 px targets. |
| `(pointer:coarse) and (max-height:500px)` intro.js:32, intro-markup.html:17 | A phone on its side counts as a phone: no intro. |
| `pointer:coarse` or shorter side < 600 px, intro-scene.js:41 | The intro's low render tier. |
| aspect < 0.8, intro-scene.js:336 | The intro's portrait framing (wider lens, subject above the text). |
| `prefers-reduced-motion`, `prefers-color-scheme`, `print` | See [motion.md](motion.md) and [tokens.md](tokens.md). |

Where the five captured widths fall:

| Shot | Bands it is in |
|---|---|
| 1440 × 900 | ≥ 1101: every wide layout (one-screen calendar with its side column, two-column log, three-column reader, chat beside the page). |
| 1024 × 768 | 761–1100: one-column calendar and log, two-column reader, chat over the page; the header keeps its 28 px sides (≥ 1024). |
| 768 × 1024 | 761–1023, ≤ 899 and ≤ 820: tighter header, numbers two by two, the guide of Catch up as a low bar, one poll grid at a time. Portrait (aspect ≤ 4/5): tall poster on the sign-in page. |
| 390 × 844 | Phone, and ≤ 460. |
| 320 × 640 | Phone, ≤ 460, ≤ 374 and ≤ 340. |

## The shared header

Every app screen starts with the same header (`.bar`, components.css:6–41). It is sticky at the top (`position:sticky;
top:0; z-index:30`) with a frosted background (`--paper` at 78 %, `blur(20px)`) and a hairline under it. Left to
right: the brand "Example Lab", the tabs, then bell · language · light and dark · chat · Catch up (a map). The
language button reads `EN` or `KO`, the language in use. Nobody's name is in the header: name, Site guide and Sign out
are at the foot of the bell's sheet ([16](#16-app-and-notifications)).

The tab in use is in `--ink` with a hairline stroke, the others in `--ink3` (:15–17): no underline, and no word changes
its width. The button of what is open is in the accent (:29). An 8 px accent dot on the chat or the map says that
something new is there (:30). A press shades a control at once and the shade fades in 0.5 s after it (:39–41).

| Width | Header (components.css) |
|---|---|
| 1440, 1024 | One row, 52 px. Grid `minmax(max-content,1fr) auto minmax(max-content,1fr)`, gap 20, sides 28 px (:10). The tabs sit in the middle while both sides fit. Tabs and the language button are 28 px tall (:15, :24), icon buttons 30 px (:31), 4 px apart (:18). |
| 768 | One row, 52 px, tighter: sides 20 px, gap 12, tab padding 0 9 px (:158–160). |
| 390 | Two rows: 44 px (brand left, buttons right) and 38 px (30 px tabs, spread from margin to margin with `space-between`) (:169–173). Each button is 44 × 44 px, with no gap (:193–196); a tab has a 44 px tap area (:207–209). |
| 320 | As 390, closer: left padding 14, buttons 38 px wide, tabs 12.5 px (≤ 374, :212–219), then buttons 36 px, tabs 11.5 px, brand 14 px (≤ 340, :220–227). |

Things under the header that stick use the header's height: `top:72px` (calendar right column, 52 + 20), `top:76px`
(references and Theory contents, 52 + 24), `top:82px` on phones (44 + 38).

Header, page and footer are one column at least as tall as the window (`.app`, components.css:45): on a short page the
footer stands at the bottom edge, and nothing scrolls.

## Scrolling and windows

The same on every screen, so the sections below only name what is special to them.

- **Nothing springs.** The page and every list, sheet and panel stop at their ends (`overscroll-behavior:none`,
  tokens.css:60). A page that fits does not scroll at all (`html.fits`, :70).
- **Touch screens scroll `<body>`** and not the window (`html.still`, tokens.css:67–68, still.js), because an iPhone's
  Home Screen app would spring the window. The header stays, since it is sticky inside `<body>`.
- **The page never moves sideways** (`overflow-x:clip`, :56). Wide tables, formulas and tab rows scroll in their own
  box.
- **An open dialog or sheet holds the page behind it**, at every width (`html.locked`, :74–75, and `lockPage`,
  sheet.js:54).
- **What closes a window**: its cross, Esc, or a press that begins and ends outside it (`closeOutside`, sheet.js:76), at
  every width; on phones also a pull down (`pullToClose`, sheet.js:98). While something typed or marked is not saved
  (`data-keep`) neither a press outside nor a pull closes it.
- **In the installed app the strip with the clock is dimmed with the page** (`paintStatusBar`, theme.js:66). A
  screenshot of a browser does not show that.

---

## 1. Style guide

`styleguide-*` · skill `team-site-design-system` · demo
[`assets/demo/index.html`](../../skills/team-site-design-system/assets/demo/index.html) · top of the page.

**On screen, top to bottom:** the header (four tabs: Calendar, Research log, References, Theory); the eyebrow "Design
system" and the page title (`.page-h`, `clamp(24px,2.2vw,28px)`, components.css:75); colour tokens and member colours
as swatch grids (`repeat(auto-fill,minmax(190px,1fr))`, demo index.html:21); the type scale; buttons, pill nav,
segmented control, owner pills, switches; two hairline cards (Document style · States); the footer.

**By width:**

| Width | What changes |
|---|---|
| 1440 | Main column up to 1280 px, padding 28 28 44 (components.css:46). Title 28 px. Swatches fill as many 190 px columns as fit. |
| 1024 | Same rules; fewer swatch columns; the title at 24 px, the clamp's minimum. |
| 768 | Header as in [the shared header](#the-shared-header); page sides 20 px (components.css:161). The two cards are still side by side. |
| 390 | Page padding 22 16 36 (components.css:175). Buttons 34 px tall with a 44 px tap area (:197, :207–209). The two cards stack (`.two` one column, demo index.html:33). |
| 320 | As 390, with the small-phone header. |

**Fixed and scrolling:** the header is sticky; the page scrolls under it.

| Width | Light · Dark |
|---|---|
| 1440 | ![Style guide at 1440, light and dark](screens/styleguide-1440.jpg) |
| 1024 | ![Style guide at 1024, light and dark](screens/styleguide-1024.jpg) |
| 768 | ![Style guide at 768, light and dark](screens/styleguide-768.jpg) |
| 390 | ![Style guide at 390, light and dark](screens/styleguide-390.jpg) |
| 320 | ![Style guide at 320, light and dark](screens/styleguide-320.jpg) |

## 2. Dialog and sheet

`styleguide-sheet-*` · same demo with `#sheet`, which opens the sample "New event" dialog.

**On screen, top to bottom:** the dimmed, blurred page; the dialog: title and a 26 px round close button; Title
field; All day; owner pills (Alex, Blair, Team); a note line; Cancel and Save.

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024, 768 | A centred dialog: `width:min(560px, 100vw − 32px)`, `max-height:calc(100vh − 48px)`, radius 14 (components.css:100). Backdrop `rgba(0,0,0,.28)` with a 6 px blur (:104). Inside: padding 18 20, one column, gap 12 (:105). Fields 32 px (:112), buttons 28 px (:57). |
| 390, 320 | A bottom sheet: full width, `margin:auto 0 0`, `max-height:calc(100dvh − 32px)`, radius 16 16 0 0 (:148). Padding `18px max(16px,(100% − 560px)/2) max(20px, var(--sab) + 10px)`, so the content stays 560 px wide on wider phones and keeps room for the home indicator (:150). Inputs 16 px (:151), 44 px tall (:204); Cancel and Save 40 px (:200); the close button and pills keep their size with an invisible 44 px area (:207–209). |

**Fixed and scrolling:** the dialog is modal and the page behind it is held. A dialog taller than its room scrolls up
and down, never sideways (:100).

| Width | Light · Dark |
|---|---|
| 1440 | ![Dialog at 1440, light and dark](screens/styleguide-sheet-1440.jpg) |
| 1024 | ![Dialog at 1024, light and dark](screens/styleguide-sheet-1024.jpg) |
| 768 | ![Dialog at 768, light and dark](screens/styleguide-sheet-768.jpg) |
| 390 | ![Bottom sheet at 390, light and dark](screens/styleguide-sheet-390.jpg) |
| 320 | ![Bottom sheet at 320, light and dark](screens/styleguide-sheet-320.jpg) |

## 3. Calendar, week

`calendar-week-*` · skill `shared-google-calendar` · demo
[`assets/demo/index.html`](../../skills/shared-google-calendar/assets/demo/index.html)`?now=2026-11-25T14:20:00+09:00`
· live mode (in-page fake API).

**On screen, top to bottom:**

1. The header (three tabs).
2. The head row: at the left the title "Nov 22 – 28, 2026" and the sync note beside it ("Synced 2:20 PM"); at the
   right the ‹ Today › pill, the Week | Month control and **New event**. The controls keep their place whatever the
   title says. With `group-poll`, **Find a time** stands before New event ([22](#22-find-a-time)).
3. The banner (hidden while live).
4. The week grid: the day header (weekday and date; today in an accent circle), the all-day row (up to three lanes,
   then "+n more"), and the hours from 07:00 to 07:00 (labels 08:00 … 06:00, a midnight line, the now line at 14:20
   with its accent label in the gutter).
5. Beside or under the grid: Upcoming (seven lines at most), Calendars (the legend, click to hide), Google Calendar with
   one link, Open in Google Calendar ↗.

**By width:**

| Width | What changes |
|---|---|
| 1440 | One screen, nothing on the page scrolls. Two columns: `minmax(0,1fr) 312px`, gap 28 (calendar.css:7). The page's padding is 20 px above and below and the footer is off on this tab (:196–197). The grid runs down to 21 px above the window's bottom edge: `max(400px, 100dvh − var(--cal-top) − 21px)` (:107, :198). The side column is at most as tall, with a scroll of its own when it is longer (:199). |
| 1024 | One column (:204–207). The grid still ends 45 px above the bottom edge (`--cal-bot`, :107), and the right column moves under it as cards (`repeat(auto-fill,minmax(260px,1fr))`), below the fold. |
| 768 | As 1024. The head row fits on one line; when it does not, the controls go to a second line, still at the right (:10–12). |
| 390 | One head row that never wraps, at least 44 px (:214). Title 20 px, the month only, cut with an ellipsis (:13, :216). No sync note and no New event (:217): a tap on an empty slot adds an event. Today becomes a small calendar page with the date (:236–239). The controls are 30 px tall with a 44 px tap area (:233–242). Day header: weekday letter over the date (:251–253). Gutter 36 px, labels 9.5 px (:249, :255). Blocks keep their own height; titles are clamped (:258–262). Events that overlap become one block with the first title and "+n" (`.wv-grp`, :264–266; `groupBlock()` in calendar.js); a tap opens the day's list. All-day bars 19 px, one line (:268–273). The grid ends at the bottom edge: `max(320px, 100dvh − var(--cal-top) − 1px)` (:247). The main area's top padding is 8 px (:213). |
| 320 | Head gap 6, title 19 px (≤ 374, :300–303), then 17 px; ‹ › 26 px wide; Week \| Month 12 px with 7 px sides (≤ 340, :305–308). |

**Fixed and scrolling:**

- The header is sticky. At 1440 the right column is sticky too (`top:72px`, calendar.css:74); at 1100 and below it is
  static (:206).
- The week body is its own scroller (`overflow:auto`, :109) and stops at its ends. Inside it the day header and the
  all-day row stick to its top (`.wv-top`, z 4, :115) and the hour gutter sticks to the left (:117).
- Touch screens: when the hours stand at an end, the next pull there moves the page to the cards below (`data-on`,
  calendar.js:393 and still.js).
- Phones: the grid takes `touch-action:pan-y` (calendar.css:246) and `overflow-x:hidden` (:249): a sideways swipe
  changes the week and nothing pans or zooms.

| Width | Light · Dark |
|---|---|
| 1440 | ![Calendar week at 1440, light and dark](screens/calendar-week-1440.jpg) |
| 1024 | ![Calendar week at 1024, light and dark](screens/calendar-week-1024.jpg) |
| 768 | ![Calendar week at 768, light and dark](screens/calendar-week-768.jpg) |
| 390 | ![Calendar week at 390, light and dark](screens/calendar-week-390.jpg) |
| 320 | ![Calendar week at 320, light and dark](screens/calendar-week-320.jpg) |

## 4. Calendar, month

`calendar-month-*` · same demo, `demoCal.setView("month")`.

**On screen, top to bottom:** the header; the head row with "November 2026"; the weekday row (right-aligned); a row for
each week of the month (five here) with the date at the top right of a day (today in an accent circle, other months
faint); event lanes over the cells: all-day bars (owner tint, 3 px edge), timed events (dot · time · title), "+n more".

**By width:**

| Width | What changes |
|---|---|
| 1440 | Two columns and one screen, as in the week. The month is as tall as the week grid and its weeks share the height equally (calendar.css:112–113). Each week shows as many event lines as its row has room for, one to five (`monthLanes()`, cal-layout.js:72). |
| 1024, 768 | One column. Titles in the lanes cut with an ellipsis (calendar.css:58). |
| 390, 320 | The weeks share the screen down to its bottom edge (calendar.css:247). Every event becomes a 5 px colour bar with no words, three at most (:220–224): timed events solid, all-day bars at 70 %. "+n" is centred at the bottom (:228). Day padding 3 px (:227). A tap anywhere in a day opens its week. |

**Fixed and scrolling:** the header is sticky. At 1440 nothing scrolls; at 1100 and below the page scrolls to the cards
under the month.

| Width | Light · Dark |
|---|---|
| 1440 | ![Calendar month at 1440, light and dark](screens/calendar-month-1440.jpg) |
| 1024 | ![Calendar month at 1024, light and dark](screens/calendar-month-1024.jpg) |
| 768 | ![Calendar month at 768, light and dark](screens/calendar-month-768.jpg) |
| 390 | ![Calendar month at 390, light and dark](screens/calendar-month-390.jpg) |
| 320 | ![Calendar month at 320, light and dark](screens/calendar-month-320.jpg) |

## 5. Event sheet

`calendar-event-*` · same demo, the existing event "Design review" opened with `demoCal.openEditor(…)` (owner Alex,
added by Blair, two comments).

**On screen, top to bottom:** "Edit event" and the close button; Title; Calendar (owner pills, Alex chosen); All day;
Starts and Ends; Location; Notes; the note line "Added by Blair"; Delete, Google Calendar ↗ and Comment (bubble and
count); Cancel and Save.

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024, 768 | A centred dialog, 620 px wide: `min(620px, 100vw − 32px)` (calendar.css:165). Starts and Ends share one row: `date \| time \| → \| date \| time` (:166), so a time has as much room as a date. A spacer pushes Cancel and Save to the right. |
| 390 | A bottom sheet (components.css:147–154). Starts and Ends take one row each: the word (3.4em), the date, the time, columns `1.75fr 1fr` (calendar.css:280–282); the arrow and the time labels are hidden (:283). Delete, Google Calendar and Comment share the first line, Cancel and Save share the last line half and half (:288–290). Comment shrinks to its bubble and count (:292–293). With touch, the date and time picker icons are hidden (:296–298). |
| 320 | The words Starts and Ends go back above their fields, columns `1.25fr 1fr` (≤ 340, calendar.css:309–312). |

**Fixed and scrolling:** modal; the page behind is held. From the first letter typed, a press outside or a pull down
does not close it (`data-keep`, calendar.js:623): only the cross, Cancel, Esc or Save does.

| Width | Light · Dark |
|---|---|
| 1440 | ![Event dialog at 1440, light and dark](screens/calendar-event-1440.jpg) |
| 1024 | ![Event dialog at 1024, light and dark](screens/calendar-event-1024.jpg) |
| 768 | ![Event dialog at 768, light and dark](screens/calendar-event-768.jpg) |
| 390 | ![Event sheet at 390, light and dark](screens/calendar-event-390.jpg) |
| 320 | ![Event sheet at 320, light and dark](screens/calendar-event-320.jpg) |

## 6. Research log

`research-log-*` · skill `weekly-research-log` · demo
[`assets/demo/index.html`](../../skills/weekly-research-log/assets/demo/index.html) · clock frozen in week 3 (open),
signed in as Alex.

**On screen, top to bottom:**

1. The header.
2. The page head: eyebrow "Research log", the title, and **GitHub folder ↗**.
3. The week strip: Week 1 … Week 10 with their dates, a lock on closed weeks, a dot on weeks with entries, " · This
   week" in accent; the chosen week underlined.
4. "Week dates and closing rule" (a disclosure).
5. The week's head: dates and folder, "Week 3 — Model vs data", **Week folder ↗**.
6. The state line: a green dot, "This week · open until the end of Mon, Jan 25."
7. Team notes, then the personal logs with one tab per member (rendered Markdown).

**By width:**

| Width | What changes |
|---|---|
| 1440 | Two columns: team notes `minmax(0,1.15fr)`, logs `minmax(0,1fr)`, gap 24 44 (records.css:32). Desktop polish (≥ 761, :73–87): both column heads 48 px so their rules line up, log `h1` 19 px, the entries dot right after the week name, the strip fades its last 32 px while more weeks are hidden. |
| 1024, 768 | One column: team notes, then the logs (≤ 1100, :90–92). Desktop polish still applies. |
| 390, 320 | The page head becomes a grid: eyebrow and a small GitHub link on line 1, the title (23 px) across line 2 (:97–101). Strip tabs at least 44 px tall, the strip fades at the right (:104–106). The week head stacks, title 22 px (:108–109). Member tabs 44 px (:111); small links get 44 px areas (:112–114). Column gap 28 (:102). |

**Fixed and scrolling:** the header is sticky; the page scrolls. The week strip scrolls sideways on its own with no
scrollbar (:10–11); the chosen week is scrolled 16 px from its left edge.

| Width | Light · Dark |
|---|---|
| 1440 | ![Research log at 1440, light and dark](screens/research-log-1440.jpg) |
| 1024 | ![Research log at 1024, light and dark](screens/research-log-1024.jpg) |
| 768 | ![Research log at 768, light and dark](screens/research-log-768.jpg) |
| 390 | ![Research log at 390, light and dark](screens/research-log-390.jpg) |
| 320 | ![Research log at 320, light and dark](screens/research-log-320.jpg) |

## 7. References

`references-*` · skill `references-library` · demo
[`assets/demo/index.html`](../../skills/references-library/assets/demo/index.html) · top of the page (Overview).

**On screen, top to bottom:** the header; the contents column (Project: Overview, Tasks · Links: four README sections ·
Papers: Reading list with its count); the Overview: eyebrow "Example Lab · Winter 2027", the title, the facts (label ·
value rows), Weights (four numbers), the background text and premises; then Tasks and the link sections further down.

**By width:**

| Width | What changes |
|---|---|
| 1440 | Contents 208 px, then the sections, gap 40 (refs.css:8). The contents start at the page edge and hang their marker in the margin (≥ 761, :86). Facts in two columns, gap 44 (:24). Numbers four in a row (:29). Prose at 68ch (:91). |
| 1024 | Facts in one column (761–1100, :99–101), so dates and places stay on one line. Numbers still four in a row. The contents column stays: no rule removes it above 760. |
| 768 | As 1024, and the numbers go two by two; the third loses its left rule (≤ 899, :102–105). |
| 390, 320 | One column, the contents column hidden (:109–110). Instead a jump row (Overview · Tasks · Links · Papers) sticks under the header: `top:var(--refs-bar-h, 82px)`, frosted, 44 px links (:119–123). Fact labels 6.5em (:112). Figures 28 px (:114). Tasks and link rows stack (:115–117). |

**Fixed and scrolling:** the header is sticky. The contents column is sticky at `top:76px` (:9) on wider screens; on
phones the jump row is sticky under the header. Both mark the section being read, by colour, a hairline stroke and a 2
px rule (:15, :123). Jumps land with `scroll-margin-top` 80 px (:18), 136 px on phones (:125). EN | KO draws the words
again and keeps the row that is being read where it is.

| Width | Light · Dark |
|---|---|
| 1440 | ![References at 1440, light and dark](screens/references-1440.jpg) |
| 1024 | ![References at 1024, light and dark](screens/references-1024.jpg) |
| 768 | ![References at 768, light and dark](screens/references-768.jpg) |
| 390 | ![References at 390, light and dark](screens/references-390.jpg) |
| 320 | ![References at 320, light and dark](screens/references-320.jpg) |

## 8. Reading list

`references-papers-*` · same demo with `?at=sec-papers` (scrolled to the reading list).

**On screen, top to bottom:** "Reading list, by topic" and its lead; the tools: search, topic filters ("All", "Task 1 ·
3" …), the count "8 of 8"; the papers grouped by topic: year · title · authors (advisors in bold) · venue and DOI ·
"Read by …" note.

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024, 768 | Search and count on one line (search `flex:0 1 340px`); the filters on their own line under them, 20 px apart, so their underlines sit on the list's top rule like tabs (≥ 761, refs.css:93–96). Section title 24 px (:89). Paper rows `48px minmax(0,1fr)` (:72). |
| 390, 320 | Search on its own line, 44 px tall, 16 px text (:129). The filters wrap with 6 px between rows; each has a 44 px tap area (:128, :130–131). The count sits on its own line at the right. The jump row marks Papers. |

**Fixed and scrolling:** as in [References](#7-references).

| Width | Light · Dark |
|---|---|
| 1440 | ![Reading list at 1440, light and dark](screens/references-papers-1440.jpg) |
| 1024 | ![Reading list at 1024, light and dark](screens/references-papers-1024.jpg) |
| 768 | ![Reading list at 768, light and dark](screens/references-papers-768.jpg) |
| 390 | ![Reading list at 390, light and dark](screens/references-papers-390.jpg) |
| 320 | ![Reading list at 320, light and dark](screens/references-papers-320.jpg) |

## 9. Theory tab

`theory-tab-*` · skill `lecture-notes-reader` · demo
[`assets/demo/index.html`](../../skills/lecture-notes-reader/assets/demo/index.html) served by its `serve.mjs`
(the demo uses root paths) at `/#theory/heat/h1-heat-flow-in-a-rod`.

**On screen, top to bottom:** the header (Theory chosen); the sub-tabs (Heat and Diffusion · Oscillations); the chapter
list (Chapters, H1, H2, Open in reader ↗); the chapter: eyebrow "Heat and Diffusion · Chapter H1", the title, **Open in
reader ↗**, the text (`.doc`), numbered sections with hairlines, equations, a table, a figure; previous / next.

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024, 768 | Sub-tabs with gap 28 on a hairline (theory.css:7). Chapter list 208 px, then the chapter, gap 40 (:15). Text at most 70ch (:23). The chapter head is a grid: eyebrow left, "Open in reader" right, the title across both (≥ 761, :84–90). |
| 390 | Sub-tabs use their short names ("Heat", "Oscillations"), spread edge to edge, 44 px tall (:107–114). The chapter list folds into "Chapters ›" above the chapter (:102–104, :115–116). "Open in reader" sits under the title with a 44 px area (:117–118). Display math at 1.1em (:100). |
| 320 | Sub-tabs gap 6, 13 px (≤ 374, :120–123). |

**Fixed and scrolling:** the header is sticky. The chapter list is sticky at `top:76px` and scrolls on its own when it
is longer than the window (`max-height:calc(100vh − 96px)`, :17). The sub-tab row scrolls sideways (no scrollbar) only
if it ever overflows (:7–8). EN | KO changes the words in place; the chapter is not drawn again.

| Width | Light · Dark |
|---|---|
| 1440 | ![Theory tab at 1440, light and dark](screens/theory-tab-1440.jpg) |
| 1024 | ![Theory tab at 1024, light and dark](screens/theory-tab-1024.jpg) |
| 768 | ![Theory tab at 768, light and dark](screens/theory-tab-768.jpg) |
| 390 | ![Theory tab at 390, light and dark](screens/theory-tab-390.jpg) |
| 320 | ![Theory tab at 320, light and dark](screens/theory-tab-320.jpg) |

## 10. Reader

`reader-*` · skill `lecture-notes-reader` · the reader page
[`assets/site/reader.html`](../../skills/lecture-notes-reader/assets/site/reader.html) at
`/theory/heat/h1-heat-flow-in-a-rod` (served by the demo's `serve.mjs`). A page of its own: no site header.

**On screen, top to bottom:** the top line (Example Lab · Theory · Heat and Diffusion, then EN | KO, the theme button
and Print; with `team-chat` its button too); the contents column (parts with roman numerals, chapters, and the open
chapter's sections on a thin rule); the text column: the part line "PART I HEAT AND DIFFUSION", the title "H1 Sample
chapter: Heat flow in a rod", the text at 17 px / 1.72, sections with hairlines, numbered equations, a table, a
figure; previous / next at the end.

**By width:**

| Width | What changes |
|---|---|
| 1440 | Three columns: `minmax(220px,1.3fr) minmax(0,72ch) minmax(0,.7fr)`, gap 56, at most 1360 px, padding 64 48 112 (reader.css:24–25). Contents `min(264px,100%)` wide, against the text (:30). Top line padding 14 48 (:7). |
| 1024, 768 | Two columns: `220px minmax(0,72ch)`, gap 40, start-aligned, padding 52 32 96; top line padding 14 32 (≤ 1100, :157–160). At 768 the text column is what is left after the 220 px contents. |
| 390 | One column, padding 32 20 72 (:165). Contents hidden (:166). Title 28 px, part line 11.5 px (:168–169). The section bar appears under the title (:171–181, see [11](#11-reader-contents-sheet)). Text 16 px / 1.7, `h2` 21.5 px (:191, :195). Top line at least 52 px: "‹ Theory" (accent, 15 px) replaces the crumbs; the tools are 44 × 44 (:201–209). |
| 320 | As 390: the reader has no rules below 760. |

**Fixed and scrolling:** the top line scrolls away with the page (it is not sticky). On wider screens the contents
column is sticky at `top:28px` and scrolls on its own (`max-height:calc(100vh − 56px)`, :30). On phones the section bar
is sticky at the top (`top:0`, z 30, :171).

| Width | Light · Dark |
|---|---|
| 1440 | ![Reader at 1440, light and dark](screens/reader-1440.jpg) |
| 1024 | ![Reader at 1024, light and dark](screens/reader-1024.jpg) |
| 768 | ![Reader at 768, light and dark](screens/reader-768.jpg) |
| 390 | ![Reader at 390, light and dark](screens/reader-390.jpg) |
| 320 | ![Reader at 320, light and dark](screens/reader-320.jpg) |

## 11. Reader contents sheet

`reader-contents-*` · the reader on a phone, scrolled to section H1.2, then a tap on the section bar. Phones only: above
760 px the same contents is the side column of [the reader](#10-reader).

**On screen, top to bottom:** the section bar, now solid (`H1.2 Fourier's law`, the chevron turned up); the sheet: part
I with its chapters, the open chapter's sections with H1.2 marked by a 1.5 px rule, part II; under the sheet, the text
behind a scrim.

**Layout** (reader.css): the bar is full bleed, at least 48 px, frosted while closed and solid `--paper` while open
(:171–175). The sheet hangs from the bar (`position:absolute; top:100%`), `max-height:min(72vh, 620px)`, scrolls
inside, padding 4 / 20 / 16, text 14.5 px (:183–184). Part rows at least 44 px, chapter rows padding 11 0, section
rows 10 0 (:187–190). The scrim is fixed over the page, `rgba(0,0,0,.18)` in light and `.45` in dark (:63–65); a press
on it closes the sheet, and the text behind stays where it is (`lockPage`, reader.js:152). The chevron turns 180°
(reader.css:181).

| Width | Light · Dark |
|---|---|
| 390 | ![Reader contents sheet at 390, light and dark](screens/reader-contents-390.jpg) |
| 320 | ![Reader contents sheet at 320, light and dark](screens/reader-contents-320.jpg) |

## 12. Team chat

`chat-open-*` · skill `team-chat` · demo
[`assets/demo/index.html`](../../skills/team-chat/assets/demo/index.html)`?state=open` · the All tab, opened on a
sample chapter.

**On screen, top to bottom:** the header (the chat button in the accent, components.css:29); the sample
chapter with two commented passages underlined; the chat: head ("Team chat", All | This page 2, close), the list (day
labels; each message: colour dot, name, time, an optional quote with "Go to text →", the text), the composer (field
and round send button).

**By width:**

| Width | What changes |
|---|---|
| 1440 | A 380 px panel on the right, under the header (chat.css:5). The text makes room (`html.chat-open .app{padding-right:380px}`) and the header stays where it is; no shadow (≥ 1100, :12–18). |
| 1024, 768 | The same 380 px panel, under the header (`top:var(--chat-top)`), over the page's right edge, with a soft shadow on its left (:5–7). The page does not move. |
| 390, 320 | A sheet from the bottom: full width, from 44 px below the top (or the safe area) to the bottom, radius 14 14 0 0, `--card` background, a grab handle (:84–89). A scrim `rgba(0,0,0,.28)` dims the page (:80). Title 17 px, tabs 30 px, close 44 px (:90–93). Message text 15 px; Delete always visible on your own messages (:96–97). Composer field 16 px text (:102). |

**Fixed and scrolling:** the panel and the sheet are fixed. Only the message list scrolls (`overflow-y:auto`, :34);
its day labels scroll with their messages (:36). The head and the composer stay. The panel leaves the page free to
scroll and to select from; the sheet of a phone holds the page behind it, and a press on the scrim or a pull down
closes it.

| Width | Light · Dark |
|---|---|
| 1440 | ![Chat at 1440, light and dark](screens/chat-open-1440.jpg) |
| 1024 | ![Chat at 1024, light and dark](screens/chat-open-1024.jpg) |
| 768 | ![Chat at 768, light and dark](screens/chat-open-768.jpg) |
| 390 | ![Chat at 390, light and dark](screens/chat-open-390.jpg) |
| 320 | ![Chat at 320, light and dark](screens/chat-open-320.jpg) |

## 13. Chat with a quote

`chat-quote-*` · same demo with `?state=quote`: a passage is selected in the text and **Comment** is pressed.

**On screen:** as [Team chat](#12-team-chat), plus the quoted passage above the field: a 2 px accent rule, "Commenting
on" in accent, the words (two lines at most) and a small × (chat.css:62–68). The field has focus (accent border and a
3 px ring, :72). Comment has cleared the selection in the text.

**By width:** as [Team chat](#12-team-chat). On phones the quote's × grows to 36 px (:104).

| Width | Light · Dark |
|---|---|
| 1440 | ![Chat with a quote at 1440, light and dark](screens/chat-quote-1440.jpg) |
| 1024 | ![Chat with a quote at 1024, light and dark](screens/chat-quote-1024.jpg) |
| 768 | ![Chat with a quote at 768, light and dark](screens/chat-quote-768.jpg) |
| 390 | ![Chat with a quote at 390, light and dark](screens/chat-quote-390.jpg) |
| 320 | ![Chat with a quote at 320, light and dark](screens/chat-quote-320.jpg) |

## 14. Sign-in

`signin-*` · skill `google-signin-team-gate` · the gate's own page from `functions/_middleware.js`, served by
[`assets/demo/serve.mjs`](../../skills/google-signin-team-gate/assets/demo/serve.mjs) (the real middleware with a mock
Google) · not signed in.

**On screen:** a full-screen poster under a shade and a dim, and one translucent pill, "Sign in with Google", in the
middle. Nothing else: no title, no form, no footer.

**Layout** (_middleware.js): the pill group is fixed at the centre (`left:50%; top:50%; translate(−50%,−50%)`), width
`min(320px, 100vw − 48px)` (:113). The pill is at least 232 px wide and 44 px tall (:114). The poster covers the screen
(:107). Wide screens shade from the lower left; at ≤ 700 px or in portrait (aspect ≤ 4/5) the shade comes from the
bottom (:110); in portrait the tall poster replaces the wide one (:111). That makes 768 × 1024, 390 and 320 portrait.

**Light and dark, English and Korean:** the same page on purpose. The page sets `color-scheme:dark` and has no
`prefers-color-scheme` rule.

**Fixed and scrolling:** nothing scrolls (`body{overflow:hidden}`); the background and the pill group are fixed.

| Width | Light · Dark |
|---|---|
| 1440 | ![Sign-in at 1440, light and dark](screens/signin-1440.jpg) |
| 1024 | ![Sign-in at 1024, light and dark](screens/signin-1024.jpg) |
| 768 | ![Sign-in at 768, light and dark](screens/signin-768.jpg) |
| 390 | ![Sign-in at 390, light and dark](screens/signin-390.jpg) |
| 320 | ![Sign-in at 320, light and dark](screens/signin-320.jpg) |

## 15. After sign-in

`gate-home-*` · the same demo after signing in as Alex through the mock Google: the demo's stand-in for the app,
[`assets/demo/home.html`](../../skills/google-signin-team-gate/assets/demo/home.html).

**On screen:** "Example Lab", "Signed in as alex.", what `GET /api/me` answered (the member id, never an address), and
Sign out.

**Layout:** one block, at most 520 px wide, 18vh from the top, 24 px sides (home.html:15). No breakpoints. It follows
the theme through `tokens.css`.

| Width | Light · Dark |
|---|---|
| 1440 | ![After sign-in at 1440, light and dark](screens/gate-home-1440.jpg) |
| 1024 | ![After sign-in at 1024, light and dark](screens/gate-home-1024.jpg) |
| 768 | ![After sign-in at 768, light and dark](screens/gate-home-768.jpg) |
| 390 | ![After sign-in at 390, light and dark](screens/gate-home-390.jpg) |
| 320 | ![After sign-in at 320, light and dark](screens/gate-home-320.jpg) |

## 16. App and notifications

`push-sheet-*` · skill `ios-webapp-push` · demo
[`assets/demo/index.html`](../../skills/ios-webapp-push/assets/demo/index.html)`?state=on&prefs=10&open=push` · this
device is subscribed; "30 minutes before" is off, the others are on.

**On screen, top to bottom:** behind, the demo page (header with the bell first on the right, "This week"); the sheet:
"App & notifications" and close; the status line with a green dot ("Notifications are on for this device."); four
switch rows, each a title, a line under it and an iOS switch (the third only on a site with polls, the fourth with the chat); the folded "On
iPhone" steps; the foot: the member's name at the left, **Site guide** and **Sign out** at the right.

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024, 768 | A centred dialog, `min(460px, 100vw − 32px)` (push.css:5). Switch rows at least 60 px with hairlines (:18). The foot is one line of 44 px; a long name is cut, never the two links (:47–50). |
| 390, 320 | A bottom sheet (components.css:147–154), the same rows full width. |

In the installed app the "On iPhone" steps are gone. In an iPhone's browser, where notifications can't work before the
app is installed, the bell opens [Add to Home Screen](#17-add-to-home-screen) instead, with the same foot under its
buttons.

**Fixed and scrolling:** modal; the page behind is held.

| Width | Light · Dark |
|---|---|
| 1440 | ![App and notifications at 1440, light and dark](screens/push-sheet-1440.jpg) |
| 1024 | ![App and notifications at 1024, light and dark](screens/push-sheet-1024.jpg) |
| 768 | ![App and notifications at 768, light and dark](screens/push-sheet-768.jpg) |
| 390 | ![App and notifications at 390, light and dark](screens/push-sheet-390.jpg) |
| 320 | ![App and notifications at 320, light and dark](screens/push-sheet-320.jpg) |

## 17. Add to Home Screen

`push-install-*` · same demo with `?ua=ios&open=install` (the page pretends to be Safari on an iPhone).

**On screen:** "Add Lab to your Home Screen", "Add it as an app to get notifications.", four numbered steps (with
Safari's Share glyph and the app's own icon), then **Not now** and **Got it**. No close cross.

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024, 768 | A small centred dialog, `min(440px, 100vw − 32px)` (push.css:64); the two buttons right-aligned, 36 px (:74–75). This is how an iPad sees it. |
| 390, 320 | A bottom sheet; **Got it** across the sheet, 50 px, 16 px / 600, and **Not now** under it, 44 px, both within thumb reach (`column-reverse`, :79–83). |

| Width | Light · Dark |
|---|---|
| 1440 | ![Add to Home Screen at 1440, light and dark](screens/push-install-1440.jpg) |
| 1024 | ![Add to Home Screen at 1024, light and dark](screens/push-install-1024.jpg) |
| 768 | ![Add to Home Screen at 768, light and dark](screens/push-install-768.jpg) |
| 390 | ![Add to Home Screen at 390, light and dark](screens/push-install-390.jpg) |
| 320 | ![Add to Home Screen at 320, light and dark](screens/push-install-320.jpg) |

## 18. Site guide

`guide-*` · skill `first-visit-spotlight-guide` · demo
[`assets/demo/index.html`](../../skills/first-visit-spotlight-guide/assets/demo/index.html)`?reset&as=alex` · the first step of
the chapter "Calendar".

**The pictures below are of version 1**, a tour of six steps with Skip and dots. The dim, the light, the panel's place and the
sheet are the same today; what the panel holds is described here. `tools/shoot-screens.mjs guide` takes new ones.

**On screen:** the page under a dim, with one rounded hole around the calendar grid (a white hairline on its edge); the panel:
"Calendar 1 / 3" and a cross, "The team's week", two or three sentences, then Back and **Next**.

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024, 768 | The panel is a card, `min(340px, 100vw − 32px)` wide (380 with the list of chapters), radius 14, placed next to the hole where it fits whole: below, above, right, then left (`guide.js`, `place()`). The demo page drops its Upcoming list at ≤ 1100. |
| 390, 320 | The panel is docked at the bottom as a sheet: full width, radius 14 14 0 0, sides `max(20px, (100vw − 440px)/2)`, room for the home indicator. The hole ends above it. The demo calendar shows three days, no New event button and no question mark in the header. |

**Fixed and scrolling:** the guide is a fixed layer over everything (`position:fixed; inset:0; z-index:1000`). The dim is the hole's
own shadow (`0 0 0 200vmax rgba(0,0,0,.55)`). The page is scrolled before each step so the target is in view, and again while a
page that was just opened is still loading. The question mark in the header opens the chapter of the page, "Site guide" at the foot
of the bell's sheet the list; both speak the language of the header.

| Width | Light · Dark |
|---|---|
| 1440 | ![Site guide at 1440, light and dark](screens/guide-1440.jpg) |
| 1024 | ![Site guide at 1024, light and dark](screens/guide-1024.jpg) |
| 768 | ![Site guide at 768, light and dark](screens/guide-768.jpg) |
| 390 | ![Site guide at 390, light and dark](screens/guide-390.jpg) |
| 320 | ![Site guide at 320, light and dark](screens/guide-320.jpg) |

## 19. 3D intro

`intro-*` · skill `scroll-3d-intro` · demo
[`assets/demo/index.html`](../../skills/scroll-3d-intro/assets/demo/index.html)`?again` · the first frame of the story,
4.5 s after the scene started (normal motion). WebGL runs on SwiftShader in headless Chromium.

**On screen:** the WebGL stage (the placeholder device); "Example Lab" top left and Skip top right over a dark fade;
four beat dots at the right; the headline "Example Lab" at the lower left over a shade from that corner.

**Layout** (intro.css): the section is `373svh` tall (:6) and the stage is sticky at the top, `100svh` (:13). Gutter
`clamp(24px,5.4vw,88px)` (:4). Headline `clamp(44px,6.9vw,106px)`, one line, `bottom:clamp(56px,12vh,128px)` (:46–49).
Dots 26 px buttons, centred on the right (:39–42).

**By width:**

| Width | What shows |
|---|---|
| 1440 × 900, 1024 × 768 | The landscape layout above (shot). Both are the high render tier (no coarse pointer, shorter side ≥ 600, intro-scene.js:41). |
| 768 × 1024 | Not shot (out of scope here). Portrait (aspect ≤ 4/5): 20 px gutter, headline `clamp(34px,10.2vw,44px)` that may wrap, shade from the bottom (intro.css:62–71), and the portrait camera framing (aspect < 0.8, intro-scene.js:336). |
| 390, 320 | **No intro.** At ≤ 760 px (or a phone on its side) the page opens on the app (intro.js:32, demo index.html:21). |

**Light and dark, English and Korean:** the stage is `#111216` in both themes (`--ix-bg`, intro.css:4); only the end
fade differs (it fades into `--paper`), and its words are English in both languages. The two shots differ only in the
live render.

**Fixed and scrolling:** scrolling drives the story while the stage stays put; at the end the page colour comes over
the picture and the app fades in.

| Width | Light · Dark |
|---|---|
| 1440 | ![3D intro at 1440, light and dark](screens/intro-1440.jpg) |
| 1024 | ![3D intro at 1024, light and dark](screens/intro-1024.jpg) |

## 20. Catch up

Skill `catch-up` · demo [`assets/demo/index.html`](../../skills/catch-up/assets/demo/index.html)`?fresh=1` · clock at
Thursday 21 January 2027, 10:00, signed in as Alex, in the middle of the path. Opened from the map at the right end of
the header. No screenshot yet; a sketch at 1440:

```
Catch up                                              [Continue reading]
2 left, about 2 min

Progress by member
(18 px for the state of saving, empty most of the time)
Member   1 The question  2 On the bench  3 Where we stand  Reading next         Last read
● Alex   2 / 2           3 / 3           0 / 2             Ends or side            Jan 18
● Blair  2 / 2           3 / 3           1 / 2             What is still open      Jan 20
● Casey  2 / 2           0 / 3           0 / 2             Our rod                 Jan 15

For everybody
(1) The question            What a rod can tell about a metal …            2 / 2  ›
(2) On the bench            What stands there, and what …                  3 / 3  ›
(3) Where we stand  1 new   Which fault was the large one, and …           0 / 2  ⌄
    ◎ Ends or side                 Three runs side by side, …          ●    1 min
    ○ What is still open  New      The last kelvin, …                       1 min

By topic
Contact at the ends                                                4 min   0 / 2  ›
Heat lost at the side                                              1 min   1 / 2  ›
```

**On screen, top to bottom:** the header (the map in the accent, no tab chosen); the title, what is left of the path
and the main button; the table, one's own row first; the stages of the path, a fold each, the one in hand open; the
topics, a fold each, with their story and reports and, behind these, one more fold with the papers by year. An item
has a tick, a title and one line, a dot for each other member who has read it, and its minutes. The tick of the item
where the button leads has a ring in the accent.

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024, 768 | At most 860 px wide, at the left edge of the page (catchup.css:9). Title and button on one line (:10). The table has a row for each member (:20–29). Folds at least 44 px tall (:32); ticks 18 px (:57), minutes in a column of 44 px (:65). |
| 390, 320 | The whole width, sections 28 px apart (:160). The table becomes a block for each member (:168–177): name and day, a count for each stage behind its number, the item they are at. Ticks 20 px with a 44 px tap area (:161–162), 11 px of air above and below an item (:163–164). |

**Fixed and scrolling:** the header is sticky; the page scrolls. Nothing moves when something is ticked: marks are
hidden in their places (:12), counts have columns of their own (:40–41), and the state of saving has its own line
(:16).

## 21. Catch up, a text with the guide

Same demo at `#catchup/ends-or-side`, or **Continue reading** on the list. No screenshot yet; sketches at 1440 and at
390:

```
‹ Catch up                                        │ Catch up                 ×
                                                  │ (3) Where we stand   0 / 2
Ends or side                                      │ Ends or side
the text, at most 720 px wide                     │ Three runs side by side, …
                                                  │ [      Read, next       ]
                                                  │ Previous              Skip
                                                  │ In detail
                                                  │ The run with foil …  1 min
                                                  │ Where we stand
                                                  │ ○ Ends or side       1 min
                                                  │ ○ What is still open 1 min

              ▬▬▬                    the low bar of a phone: the handle,
Ends or side          [Read, next]   the title over the stage, the button
(3) Where we stand  0 / 2
```

**On screen:** a link back to the list; the text as Markdown (`.doc`). A paper note or a report begins with its
Context, seven lines of label and sentence (catchup.css:72–74). The part an item asks for has a 2 px line in the
accent at its left edge (:76–77). The guide: the stage or topic with its count, the item, one line about it, the main
button (**Read, next**; **Back to Catch up** while something else is open), Previous and Skip, the part to read, the
longer reports, check questions, and the items of the stage.

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024 | The guide is a column at the right under the header, 300 px, with a hairline at its left (≥ 900, :112). The page makes room at the right; the left edge of the text stays where it was (:113). The line above the main button has room for two lines (:119), so the button (32 px, :120) keeps its place from item to item. |
| 768 | Below 900 px the guide is a low bar at the bottom, 68 px and the room for the home indicator: a handle, the title over the stage, the main button (:127–139). A press on the words or the handle opens it upwards as a sheet, at most the window less 80 px, radius 16 16 0 0 (:143–144), with a 40 px main button and 44 px rows (:149, :153). |
| 390, 320 | The same bar. In the Context the label stands over the sentence (:178–179). |

**Fixed and scrolling:** the guide is fixed. The column scrolls on its own when it is longer than the window (:116).
The page gets room for the low bar at its end (:129). The open sheet dims the page (`rgba(0,0,0,.28)`, :108) and holds
it; a press outside, a pull down or Esc closes it. With the chat open beside the page (≥ 1100) the guide is hidden
(:124). The cross puts the guide away; Continue reading brings it back, at the same line of the text.

Every size and state: [catch-up/references/design.md](../../skills/catch-up/references/design.md).

## 22. Find a time

Skill `group-poll` · demo [`assets/demo/index.html`](../../skills/group-poll/assets/demo/index.html)`?poll=1`: the
calendar with the window of a poll open that waits for Alex's answer. No screenshot yet; a sketch at 1440:

```
‹  Kick-off                                                                ×
My times      No time works       Everyone             Dec 28 – Jan 3   ‹ ›
     M  T  W  T  F  S  S               M  T  W  T  F  S  S
09                                09
10                                10   ▒  ▒  ▒  ▒  ▒
…                                 …
23                                23
○ Alex  ● Blair  ● Casey
End poll                                    [Add to calendar] [Save]  Done
```

**On screen, top to bottom:** all polls (an arrow, when there is more than one), the poll's title and close; the days
on screen, with ‹ › when the poll is longer than seven; **My times**, where one marks half hours by dragging, with
the button for "no time works" over it, and **Everyone**, the same blue, fuller where more members can, with a line for those
who can make no time; the line under the grids: who has answered, or the time
under the pointer and who can make it; a line of its own when a time of the poll is on the calendar; the buttons
(Delete only for the member who asked). The hours run from 9:00 to midnight. What the calendar has at a time is a 4 px
bar in the event's colour.

**Where it stands in the calendar:** the button Find a time before New event; open polls, three at most, first in
Upcoming. On a phone the row above the calendar is full: the button is beside the title of the New event window, and a
poll that waits for an answer is a 40 px line above the calendar (polls.css:93–103).

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024 | A dialog of `min(860px, 100vw − 32px)` (:3); the list of polls and a new poll are 560 px like other dialogs. Both grids side by side, gap 28 (≥ 821, :9, :63–68). |
| 768 | One grid at a time and a switch, My times \| Everyone, beside the days (≤ 820, :69–80). Only the buttons of the grid in view show. |
| 390, 320 | A bottom sheet. The hours take 22 px (:82), the buttons keep to one row (:86). |

The rows share the height that there is: a half hour is `clamp(11px, (100dvh − 270px) / 30, 20px)` (:19–20), on phones
with 292 px and the home indicator taken off (:82). So the whole day is in view at every size, 11 px a row at
320 × 640.

**Fixed and scrolling:** modal; the page behind is held. A finger on a grid marks and never scrolls
(`touch-action:none`, :25), so the sheet is pulled down by its top. While marks are not saved, a press outside does
not close the window.

Every size and state: [group-poll/references/design.md](../../skills/group-poll/references/design.md).

---

## Found while capturing

**Horizontal overflow.** The script reads `document.documentElement.scrollWidth` after each screenshot and again at
every half screen down the page, compares the largest value with `innerWidth`, and prints what is wider at the end of
the run. Read its "none" with care: `html,body{overflow-x:clip}` (tokens.css:56) cuts what is too wide instead of
scrolling to it, so a clean run does not prove that nothing is cut. Look at the right edge of the pictures at 390 and
320 as well. The 3D intro is checked at the top only, because scrolling it plays the film.

**Things that look off.** Notes for the skill owners.

1. **Guide demo: the stand-in calendar cuts off event times.** The event blocks in the demo page have a fixed height
   and `overflow:hidden` (first-visit-spotlight-guide/assets/demo/index.html:39). At 768 and 320 the time line under
   the title is cut. This CSS is in the demo page only, not in the skill. See
   [guide-768.jpg](screens/guide-768.jpg) and [guide-320.jpg](screens/guide-320.jpg).
2. **Research log on phones: a cut-off piece of the previous week shows at the left of the week strip.** The strip
   scrolls the chosen week in so it sits 16 px from the left edge (rec-util.js:48). A sliver of the week before
   stays in view, with a clipped label and its "has entries" dot. The strip only fades at the right edge
   (records.css:104). The dot sits at the top right of its tab (records.css:22), so it looks as if it belongs to the
   next tab. Minor. See [research-log-390.jpg](screens/research-log-390.jpg) and
   [research-log-320.jpg](screens/research-log-320.jpg).

Checked and not a bug: the app icon in the push install sheet looks a little different in light and dark at 1x, but
it is the same opaque PNG in both.
