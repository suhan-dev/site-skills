# Screens

Every screen of the demos, at five widths, in light and dark. Each section says what is on the screen, how its layout
changes at each width (with the CSS rule that does it), what stays put while the page scrolls, and shows the
screenshots.

Regenerate the pictures with one command, from the repository root:

```bash
node tools/shoot-screens.mjs                  # every screen, three at a time (the 3D intro is the slow one)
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
  [8 The papers](#8-the-papers) ·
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
  [22 Find a time](#22-find-a-time) ·
  [23 Reports](#23-reports) ·
  [24 Runs](#24-runs) ·
  [25 Runs side by side](#25-runs-side-by-side) ·
  [26 AI log](#26-ai-log) ·
  [27 Verification](#27-verification) ·
  [28 Research graph](#28-research-graph) ·
  [29 A paper note](#29-a-paper-note)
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
  only the intro is English in both. The sign-in page has both languages too.
- **Numbers come from the CSS.** A citation like `calendar.css:243` is a line in that skill's `assets/` file. Paths:
  `components.css`, `tokens.css`, `doc.css`, `sheet.js`, `still.js`, `theme.js` →
  `skills/team-site-design-system/assets/`; `calendar.css` → `skills/shared-google-calendar/assets/site/css/`;
  `records.css` → `skills/weekly-research-log/assets/site/css/`; `refs.css` →
  `skills/references-library/assets/site/css/`; `theory.css`, `reader.css` →
  `skills/lecture-notes-reader/assets/site/css/`; `chat.css` → `skills/team-chat/assets/site/css/`; `push.css` →
  `skills/ios-webapp-push/assets/site/css/`; `guide.css` → `skills/first-visit-spotlight-guide/assets/site/css/`;
  `catchup.css` → `skills/catch-up/assets/site/css/`; `polls.css` → `skills/group-poll/assets/site/css/`; `intro.css`
  → `skills/scroll-3d-intro/assets/`; `reports.css` → `skills/team-reports/assets/site/css/`; `runs.css` →
  `skills/run-records/assets/site/css/`; `ailog.css`, `verify.css` → `skills/ai-log/assets/site/css/`; `graph.css` →
  `skills/research-graph/assets/site/css/`; `_middleware.js` → `skills/google-signin-team-gate/assets/functions/`. Scripts
  are in `site/js/` beside `site/css/`.
- **"Phone"** means 760 px wide or less. That one line is shared by the CSS and the scripts.
- Tokens, motion, components and user journeys have their own pages: [tokens.md](tokens.md), [motion.md](motion.md),
  [components.md](components.md), [ux.md](ux.md).

## Breakpoints

Every width threshold in the skills' CSS, widest first, and what changes at it.

| Width | Query (file:line) | What changes |
|---|---|---|
| ≥ 1101 | `(min-width:1101px)` calendar.css:228 | Calendar: one screen. The grid and the side column share the window's height, the footer is off on this tab, nothing on the page scrolls. |
| ≥ 1100 | `(min-width:1100px)` chat.css:12, catchup.css:148 | The open chat panel stands beside the text, under the header: `.app` gets `padding-right:380px`, `.bar` the same as a negative margin, no shadow. The guide of Catch up gives it its place. |
| ≤ 1100 | `(max-width:1100px)` calendar.css:237 | Calendar: the 312 px right column moves under the calendar as a grid of cards. |
| | `(max-width:1100px)` records.css:93 | Research log: team notes and personal logs go from two columns to one. |
| | `(max-width:1100px)` reader.css:163 | Reader: the right air column goes; contents 220 px, text up to 72ch, gap 40; padding 52 32 96. |
| | `(min-width:761px) and (max-width:1100px)` refs.css:75 | References: the facts go from two columns to one. |
| | `(max-width:1100px)` ailog.css:228, verify.css:43, graph.css:161 | AI log: the list beside the conversation is 256 px and not 316; Verification: the state's column 120 px and not 150; the graph's flat view: the card 330 px. |
| 761–1023 | `(min-width:761px) and (max-width:1023px)` components.css:172 | Header stays one row but tighter: padding 0 20 px, gap 12, tab padding 0 9 px; page sides 20 px. |
| ≥ 900 / ≤ 899 | `(min-width:900px)` catchup.css:135, `(max-width:899px)` :151 | The guide of Catch up is a 300 px column at the right, below that a low bar at the bottom that opens upwards. |
| ≤ 899 | `(max-width:899px)` refs.css:78 | References: the row of four numbers becomes two by two. |
| ≥ 821 / ≤ 820 | `(min-width:821px)` polls.css:89, `(max-width:820px)` :95 | Find a time: both grids side by side, below that one at a time with a switch. |
| ≥ 761 | `(min-width:761px)` components.css:133, calendar.css:175, records.css:76, refs.css:64, theory.css:86, polls.css:3, :142 | Computer-only rules: wide dialogs (620 px, a poll 860 px), "desktop polish" in the log and references, the Theory chapter head grid. |
| ≥ 761 and ≥ 521 tall | `(min-width:761px) and (min-height:521px)` ailog.css:210 | AI log: the page fills the window and does not scroll; the conversation, the list and the verification rows each scroll on their own. |
| ≤ 760 | `(max-width:760px)` components.css:161, :182, :205; doc.css:43; calendar.css:243; records.css:98; refs.css:84; papers.css:57; theory.css:54, :105; reader.css:131, :169; chat.css:110, :175; push.css:171; guide.css:49; reports.css:23; runs.css:67; ailog.css:242; verify.css:46; graph.css:168, :215, :252; catchup.css:191; polls.css:108, :133, :143 | **Phone layout.** Header in two rows, dialogs become bottom sheets, controls grow from 28 to 34 px and every one gets a 44 px tap area, inputs 16 px, one column everywhere, the chat and the guide become bottom sheets, the reader gets its section bar. |
| ≤ 760 (scripts) | `matchMedia("(max-width: 760px)")` in calendar.js:47, reader.js:31, theory-tab.js:161, chat.js:48, sheet.js:16, guide.js:31, intro.js:33 | The same line in JavaScript: the calendar redraws for phones, a pull down closes a sheet, the intro is not shown. The 821, 900 and 1100 px lines are in polls.js:38, catchup-guide.js:19 and chat.js:40. |
| ≤ 760, upright | `(max-width:760px) and (orientation:portrait)` components.css:244, theme.js:115 | No zoom on an upright phone (`touch-action:pan-x pan-y`, viewport `maximum-scale=1`). |
| ≤ 760, touch | `(max-width:760px) and (pointer:coarse)` calendar.css:337 | Chrome's small date and time picker icons are hidden. |
| ≤ 700 or portrait | `(max-aspect-ratio:4/5),(max-width:700px)` intro.css:62, _middleware.js:130 | Intro text in portrait form (20 px gutter, smaller headline that may wrap); the sign-in shade comes from the bottom. |
| portrait | `(max-aspect-ratio:4/5)` intro.css:17, _middleware.js:131 | The tall poster behind the sign-in page and the intro's no-WebGL stage. |
| ≤ 460 | `(max-width:460px)` components.css:193 | Header: brand and buttons 8 px apart, no gap between the buttons. |
| ≤ 374 | `(max-width:374px)` components.css:226, calendar.css:341, theory.css:125 | Small phones: header and tabs close up (buttons 38 px wide, tabs 12.5 px); calendar title 19 px; Theory sub-tabs 13 px. |
| ≤ 340 | `(max-width:340px)` components.css:234, calendar.css:346 | 320 px phones: header buttons 36 px wide, tabs 11.5 px, brand 14 px; calendar title 17 px, narrower ‹ › buttons, Starts / Ends labels above their fields. |

Two more lines are only for a site without the bell, whose header keeps the name pill (`.me`) and may keep a sign-out
button: 761–900 px and up to 460 px the pill shows only its colour dot (components.css:178, :197), up to 960 px the
sign-out button goes (:182).

Rules that are not about width:

| Query (file:line) | What changes |
|---|---|
| `(hover:hover)`, in every style sheet with a hover rule | Every `:hover` colour stands in it, so nothing stays shaded under a finger that has lifted (`node tools/check-ui.mjs` checks it). |
| `(pointer:coarse)` still.js:37 | Touch screens: `<body>` scrolls, not the window (see [Scrolling and windows](#scrolling-and-windows)). |
| `(pointer:coarse)` tokens.css:64 | The hours of the week hand the finger on to the page at their ends. |
| `(hover:hover)` polls.js:271 | A new poll puts the cursor into the title field with a mouse only: on a phone the keyboard would cover the sheet. |
| `(pointer:coarse)` intro.css:73 | Intro beat dots get 44 px targets. |
| `(pointer:coarse) and (max-height:500px)` intro.js:33, intro-markup.html:18 | A phone on its side counts as a phone: no intro. |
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
right: the brand "Example Lab", the tabs, then bell · language · light and dark · chat · Catch up (an open book). The
language button reads `EN` or `KO`, the language in use. Nobody's name is in the header: name, Site guide and Sign out
are at the foot of the bell's sheet ([16](#16-app-and-notifications)).

The tab in use is in `--ink` with a hairline stroke, the others in `--ink3` (:15–17): no underline, and no word changes
its width. The button of what is open is in the accent (:29). An 8 px accent dot on the book says that something new is
there (:30); the chat shows how many messages are new. A press shades a control at once and the shade fades in 0.5 s after it (:39–41).

| Width | Header (components.css) |
|---|---|
| 1440, 1024 | One row, 52 px. Grid `minmax(max-content,1fr) auto minmax(max-content,1fr)`, gap 20, sides 28 px (:10). The tabs sit in the middle while both sides fit. Tabs and the language button are 28 px tall (:15, :24), icon buttons 30 px (:31), 4 px apart (:18). |
| 768 | One row, 52 px, tighter: sides 20 px, gap 12, tab padding 0 9 px (:172–174). |
| 390 | Two rows: 44 px (brand left, buttons right) and 38 px (30 px tabs, spread from margin to margin with `space-between`) (:183–187). Each button is 44 × 44 px, with no gap (:207–210); a tab has a 44 px tap area (:221–223). |
| 320 | As 390, closer: left padding 14, buttons 38 px wide, tabs 12.5 px (≤ 374, :226–233), then buttons 36 px, tabs 11.5 px, brand 14 px (≤ 340, :234–241). |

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
| 768 | Header as in [the shared header](#the-shared-header); page sides 20 px (components.css:175). The two cards are still side by side. |
| 390 | Page padding 22 16 36 (components.css:189). Buttons 34 px tall with a 44 px tap area (:211, :221–223). The two cards stack (`.two` one column, demo index.html:33). |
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
| 1440, 1024, 768 | A centred dialog: `width:min(560px, 100vw − 32px)`, `max-height:calc(100vh − 48px)`, radius 14 (components.css:114). Backdrop `rgba(0,0,0,.28)` with a 6 px blur (:118). Inside: padding 18 20, one column, gap 12 (:119). Fields 32 px (:126), buttons 28 px (:57). |
| 390, 320 | A bottom sheet: full width, `margin:auto 0 0`, `max-height:calc(100dvh − 32px)`, radius 16 16 0 0 (:162). Padding `18px max(16px,(100% − 560px)/2) max(20px, var(--sab) + 10px)`, so the content stays 560 px wide on wider phones and keeps room for the home indicator (:164). Inputs 16 px (:165), 44 px tall (:218); Cancel and Save 40 px (:214); the close button and pills keep their size with an invisible 44 px area (:221–223). |

**Fixed and scrolling:** the dialog is modal and the page behind it is held. A dialog taller than its room scrolls up
and down, never sideways (:114).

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
2. The head row: at the left the title "Nov 22 – 28, 2026" and the sync note beside it ("Synced 14:20"); at the
   right the ‹ Today › pill, the Week | Month control and **New event**. The controls keep their place whatever the
   title says. With `group-poll`, **Find a time** stands before New event ([22](#22-find-a-time)).
3. The banner (hidden while live).
4. On phones, the next event within a week in one line: "Next · Today 19:00 · Reading group" (`.next-line`).
5. The week grid: the day header (weekday and date; today in an accent circle), the all-day row (up to three lanes,
   then "+n more" on a line of its own, calendar.css:144), and the hours from 07:00 to 07:00 (labels 08:00 … 06:00, a
   midnight line, the now line at 14:20 with its accent label in the gutter). A to-do of the research log that names a day
   stands in that day's all-day row as a small open square in its owner's colour, not as an event (:70–74).
6. Beside or under the grid: Upcoming (seven lines at most), with `weekly-research-log` the open To-dos, Calendars (the
   legend, click to hide), Google Calendar with one link, Open in Google Calendar ↗.

**By width:**

| Width | What changes |
|---|---|
| 1440 | One screen, nothing on the page scrolls. Two columns: `minmax(0,1fr) 312px`, gap 28 (calendar.css:7). The page's padding is 20 px above and below and the footer is off on this tab (:229–230). The grid runs down to 21 px above the window's bottom edge: `max(400px, 100dvh − var(--cal-top) − 21px)` (:116, :231). The side column is at most as tall, with a scroll of its own when it is longer (:232). |
| 1024 | One column (:237–240). The grid still ends 45 px above the bottom edge (`--cal-bot`, :116), and the right column moves under it as cards (`repeat(auto-fill,minmax(260px,1fr))`), below the fold. |
| 768 | As 1024. The head row fits on one line; when it does not, the controls go to a second line, still at the right (:10–12). |
| 390 | One head row that never wraps, at least 44 px (:247). Title 20 px, the month only, cut with an ellipsis (:13, :249). No sync note and no New event (:250): a tap on an empty slot adds an event. Today becomes a small calendar page with the date (:275–278). The controls are 30 px tall with a 44 px tap area (:272–281). The next event is a line of its own over the grid, 32 px with 44 px to tap (:251–255); it is gone when nothing comes within a week. Day header: weekday letter over the date (:290–292). Gutter 36 px, labels 9.5 px (:288, :294). Blocks keep their own height; titles are clamped (:297–301). Events that overlap become one block with the first title and "+n" (`.wv-grp`, :303–305; `groupBlock()` in calendar.js); a tap opens the day's list. All-day bars 19 px, one line (:306–313). The grid ends at the bottom edge: `max(320px, 100dvh − var(--cal-top) − 1px)` (:284–285). The main area's top padding is 8 px (:245). |
| 320 | Head gap 6, title 19 px (≤ 374, :340–343), then 17 px; ‹ › 26 px wide; Week \| Month 12 px with 7 px sides (≤ 340, :345–348). |

**Fixed and scrolling:**

- The header is sticky. At 1440 the right column is sticky too (`top:72px`, calendar.css:79); at 1100 and below it is
  static (:239).
- The week body is its own scroller (`overflow:auto`, :118) and stops at its ends. Inside it the day header and the
  all-day row stick to its top (`.wv-top`, z 4, :124) and the hour gutter sticks to the left (:126).
- Touch screens: when the hours stand at an end, the next pull there moves the page to the cards below (`data-on`,
  calendar.js:418 and still.js).
- Phones: the grid takes `touch-action:pan-y` (calendar.css:285) and `overflow-x:hidden` (:288): a sideways swipe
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
faint); event lanes over the cells: all-day bars (owner tint, 3 px edge), timed events (dot · time · title), to-dos on the
day they name (an open square), "+n more".

**By width:**

| Width | What changes |
|---|---|
| 1440 | Two columns and one screen, as in the week. The month is as tall as the week grid and its weeks share the height equally (calendar.css:121–122). Each week shows as many event lines as its row has room for, one to five (`monthLanes()`, cal-layout.js:72). |
| 1024, 768 | One column. Titles in the lanes cut with an ellipsis (calendar.css:58). |
| 390, 320 | The weeks share the screen down to its bottom edge (calendar.css:286). Every event becomes a 5 px colour bar with no words, three at most (:258–263): timed events solid, all-day bars at 70 %, a to-do an outline. "+n" is centred at the bottom (:267). Day padding 3 px (:266). A tap anywhere in a day opens its week. |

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

**On screen, top to bottom:** "Edit event" and the close button; the links of its place and its notes, one to a line, when it
has some (`.ev-links`, calendar.css:205–210); Title; Calendar (owner pills, Alex chosen); All day; Starts and Ends, each with
its weekday ("Starts (Mon)", `.wd`, :196–197); Location; Notes; the note line "Added by Blair"; Delete, Google Calendar ↗ and
Comment (bubble and count); Cancel and Save.

**When something was typed and not saved,** the next opening of the same window has it, with one line under its title: "What
you typed before. **Clear**" (`.ev-draft`, :200–204). After Clear the line's room stays, so nothing moves. Save and Delete close
the window at the press and the calendar shows the change at once; "Saved" or "Deleted" stands for a moment in a dark pill at
the bottom of the screen (`.cal-said`, :217–220).

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024, 768 | A centred dialog, 620 px wide: `min(620px, 100vw − 32px)` (calendar.css:175). Starts and Ends share one row: `date \| time \| → \| date \| time` (:176), so a time has as much room as a date. A spacer pushes Cancel and Save to the right. |
| 390 | A bottom sheet (components.css:161–168). Starts and Ends take one row each: the word (3.4em) with the weekday under it (calendar.css:323), the date, the time, columns `1.75fr 1fr` (calendar.css:319–321); the arrow and the time labels are hidden (:322). A link is 44 px to tap (:324). Delete, Google Calendar and Comment share the first line, Cancel and Save share the last line half and half (:329–331). Comment shrinks to its bubble and count (:333–334). With touch, the date and time picker icons are hidden (:337–339). |
| 320 | The words Starts and Ends go back above their fields, columns `1.25fr 1fr`, the weekday beside the word (≤ 340, calendar.css:350–354). |

**Fixed and scrolling:** modal; the page behind is held. From the first letter typed, a press outside or a pull down
does not close it (`data-keep`, calendar.js:754–755): only the cross, Cancel, Esc or Save does, and the first three keep what was
typed. A new event opens with the cursor in Title; an event that is there opens with none, so no keyboard comes up over it
(calendar.js:727–728).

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
2. The page head: "Research log" and **GitHub folder ↗**, the one folder button. It leads to the folder of the week on the screen.
3. The week strip: Week 1 … Week 10 with their dates, a lock on closed weeks, a dot on weeks with entries, " · This
   week" in accent; the chosen week underlined.
4. "Week dates and closing rule" (a disclosure).
5. The week's head: "Week 3 — Model vs data".
6. The state line, the only place with the week's dates: a green dot, "This week · Tue, Jan 19 – Mon, Jan 25, closes at 24:00".
7. The week's to-dos, taken out of the logs: "7 open · 2 done", **Edit on GitHub ↗**, one group for the team and one for each
   member who has some. An open one has a dot, a done one a tick and a line through it; nothing looks like a box to press.
8. Team notes, then the personal logs with one tab per member (rendered Markdown). Their first heading is left out when it only
   repeats the week, the date or the name.

With `shared-google-calendar` the week's open to-dos also stand as a card in the calendar's right column
([picture](../../skills/weekly-research-log/screenshots/calendar-1440-light.png)).

**By width:**

| Width | What changes |
|---|---|
| 1440 | Two columns: team notes `minmax(0,1.15fr)`, logs `minmax(0,1fr)`, gap 24 44 (records.css:31). The to-dos stand in columns of at least 240 px, gap 14 32 (todos.css:14). Desktop polish (≥ 761, records.css:76–90): both column heads 48 px so their rules line up, log `h1` 19 px, the entries dot right after the week name, the strip fades its last 32 px while more weeks are hidden. |
| 1024, 768 | One column: team notes, then the logs (≤ 1100, :93–95). Desktop polish still applies. |
| 390, 320 | The title 23 px with the GitHub button beside it, 30 px and 44 px to tap (:99–102). The groups of to-dos stand one under the other. Strip tabs at least 44 px tall, the strip fades at the right (:107–109). The week's head 22 px (:110). Member tabs 44 px (:112); small links get 44 px areas (:113–115). Column gap 28 (:105). |

**Fixed and scrolling:** the header is sticky, and the week strip stays under it (`.stick`, components.css:52): at 52 px, on
phones under the two rows of the header, at 82 px and out to the edges of the screen (records.css:103–104). A week that is picked further
down starts at its first line (`toTop()` in records.js). The strip scrolls sideways on its own with no scrollbar (:10–11); the
chosen week is scrolled 16 px from its left edge.

| Width | Light · Dark |
|---|---|
| 1440 | ![Research log at 1440, light and dark](screens/research-log-1440.jpg) |
| 1024 | ![Research log at 1024, light and dark](screens/research-log-1024.jpg) |
| 768 | ![Research log at 768, light and dark](screens/research-log-768.jpg) |
| 390 | ![Research log at 390, light and dark](screens/research-log-390.jpg) |
| 320 | ![Research log at 320, light and dark](screens/research-log-320.jpg) |

## 7. References

`references-*` · skill `references-library` · demo
[`assets/demo/index.html`](../../skills/references-library/assets/demo/index.html) · the tab as it opens (Overview). The tab has
three parts: Overview, Papers ([8](#8-the-papers)) and Surveys; one paper's own page is [29](#29-a-paper-note).

**On screen, top to bottom:** the header; the row Overview · Papers · Surveys, the part in use in `--ink` with a line under
it; the contents column (Project: At a glance, Tasks · Links: the sections of the README); the Overview: eyebrow "Example Lab ·
Winter 2027", the title, the facts (label · value rows), Weights (four numbers), the background text and premises; then Tasks
and the link sections further down.

**By width:**

| Width | What changes |
|---|---|
| 1440 | Contents 208 px, then the sections, gap 40 (refs.css:12). The contents start at the page edge and hang their marker in the margin (≥ 761, :67). Facts in two columns, gap 44 (:27). Numbers four in a row (:32). Prose at 68ch (:72). |
| 1024 | Facts in one column (761–1100, :75–77), so dates and places stay on one line. Numbers still four in a row. The contents column stays: no rule removes it above 760. |
| 768 | As 1024, and the numbers go two by two; the third loses its left rule (≤ 899, :78–81). |
| 390, 320 | One column, the contents column hidden (:85–86); a fold "Contents" above the text takes its place. The row of the three parts goes from edge to edge under the header (`top:var(--bar-h, 82px)`, :96). Fact labels 6.5em (:88). Figures 28 px (:90). Tasks and link rows stack (:91–93). |

**Fixed and scrolling:** the header and the row of the three parts are sticky at every width. The contents column is sticky at
`top:120px` (:13), under both, and scrolls on its own when it is longer than the window. It marks the section being read by
colour, a hairline stroke and a 2 px rule (:19). Jumps land with `scroll-margin-top` 122 px (:22), 136 px on phones (:100).
EN | KO draws the words again and keeps the row that is being read where it is.

| Width | Light · Dark |
|---|---|
| 1440 | ![References at 1440, light and dark](screens/references-1440.jpg) |
| 1024 | ![References at 1024, light and dark](screens/references-1024.jpg) |
| 768 | ![References at 768, light and dark](screens/references-768.jpg) |
| 390 | ![References at 390, light and dark](screens/references-390.jpg) |
| 320 | ![References at 320, light and dark](screens/references-320.jpg) |

## 8. The papers

`references-papers-*` · same demo at `#refs/papers`.

**On screen, top to bottom:** at the left three groups of filters, one choice in each: Mine (All, Recently opened, Read), Topic,
University or company, every one with its count; the search and "13 of 13"; the papers, the newest first: year · title · the
note's line in one or two rows · authors (advisors in bold), venue, institute, kind of evidence, "Abstract only" where the paper
itself could not be read, "Read by …". A title with a small arrow leaves the site: that paper has no note yet. A paper ticked
in Catch up has a tick under its year, one that was opened here a dot (papers.css:28–31).

**A search** looks into the texts of the notes too. A row that was found by its text shows the line with the word in bold.

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024, 768 | Filters 208 px, then the list, gap 40 (papers.css:8). Search `flex:0 1 380px`, 32 px tall; the count at the right (:20, :23). Rows `44px minmax(0,1fr)` (:26), the line of a paper at most 78ch (:35). |
| 390, 320 | The filters go into the row under the search, one word each; a press opens the phone's own list, laid over the word (:64–71). The search is 44 px tall with 16 px text on its own line (:63). The year stands over the title (:72–73). |

**Fixed and scrolling:** the header, the three parts and the filters are sticky (:9); the page scrolls. Rows out of sight are not
laid out (`content-visibility:auto`, :26), so a list of several hundred opens at once.

| Width | Light · Dark |
|---|---|
| 1440 | ![The papers at 1440, light and dark](screens/references-papers-1440.jpg) |
| 1024 | ![The papers at 1024, light and dark](screens/references-papers-1024.jpg) |
| 768 | ![The papers at 768, light and dark](screens/references-papers-768.jpg) |
| 390 | ![The papers at 390, light and dark](screens/references-papers-390.jpg) |
| 320 | ![The papers at 320, light and dark](screens/references-papers-320.jpg) |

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
| 1440, 1024, 768 | Sub-tabs with gap 28 on a hairline (theory.css:7). Chapter list 208 px, then the chapter, gap 40 (:15). Text at most 70ch (:23). The chapter head is a grid: eyebrow left, "Open in reader" right, the title across both (≥ 761, :86–92). |
| 390 | Sub-tabs use their short names ("Heat", "Oscillations"), 24 px apart from the left, 44 px tall (:113–120). The chapter list folds into "Chapters ›" above the chapter (:108–110, :121–122). "Open in reader" sits under the title with a 44 px area (:123). Display math at 1.1em (:106). |
| 320 | Sub-tabs 16 px apart, 13 px (≤ 374, :125–128). |

**Fixed and scrolling:** the header is sticky. The chapter list is sticky at `top:76px` and scrolls on its own when it
is longer than the window (`max-height:calc(100vh − 96px)`, :17). The sub-tab row scrolls sideways (no scrollbar) only
if it ever overflows (:7–8). EN | KO changes the words in place. A chapter that exists in the other language, whole or
some sections of it, changes with them and keeps the place
([bilingual-texts](../../skills/bilingual-texts/references/showing.md)); any other chapter is not drawn again.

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
| 1440 | Three columns: `minmax(220px,1.3fr) minmax(0,72ch) minmax(0,.7fr)`, gap 56, at most 1360 px, padding 64 48 112 (reader.css:25–26). Contents `min(264px,100%)` wide, against the text (:31). Top line padding 14 48 (:8). |
| 1024, 768 | Two columns: `220px minmax(0,72ch)`, gap 40, start-aligned, padding 52 32 96; top line padding 14 32 (≤ 1100, :163–166). At 768 the text column is what is left after the 220 px contents. |
| 390 | One column, padding 32 20 72 (:171). Contents hidden (:172). Title 28 px, part line 11.5 px (:174–175). The section bar appears under the title (:177–187, see [11](#11-reader-contents-sheet)). Text 16 px / 1.7, `h2` 21.5 px (:197, :203). Top line at least 52 px: "‹ Theory" (accent, 15 px) replaces the crumbs; the tools are 44 × 44 (:209–217). |
| 320 | As 390: the reader has no rules below 760. |

**Fixed and scrolling:** the top line scrolls away with the page (it is not sticky). On wider screens the contents
column is sticky at `top:28px` and scrolls on its own (`max-height:calc(100vh − 56px)`, :31). On phones the section bar
is sticky at the top (`top:0`, z 30, :177).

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
(:177–181). The sheet hangs from the bar (`position:absolute; top:100%`), `max-height:min(72vh, 620px)`, scrolls
inside, padding 4 / 20 / 16, text 14.5 px (:189–190). Part rows at least 44 px, chapter rows padding 11 0, section
rows 10 0 (:193–196). The scrim is fixed over the page, `rgba(0,0,0,.18)` in light and `.45` in dark (:64–66); a press
on it closes the sheet, and the text behind stays where it is (`lockPage`, reader.js:157). The chevron turns 180°
(reader.css:187).

| Width | Light · Dark |
|---|---|
| 390 | ![Reader contents sheet at 390, light and dark](screens/reader-contents-390.jpg) |
| 320 | ![Reader contents sheet at 320, light and dark](screens/reader-contents-320.jpg) |

## 12. Team chat

`chat-open-*` · skill `team-chat` · demo
[`assets/demo/index.html`](../../skills/team-chat/assets/demo/index.html)`?state=open` · the All tab, opened on a
sample chapter.

**On screen, top to bottom:** the header (the chat button in the accent, components.css:29); the sample
chapter with two commented passages underlined; the chat: head ("Team chat", All | This page 2, search, close), the list (day
labels; each message: colour dot, name, time, an optional quote with "Go to text →", the text), the composer (field
and round send button).

**By width:**

| Width | What changes |
|---|---|
| 1440 | A 380 px panel on the right, under the header (chat.css:5). The text makes room at once (`html.chat-open{--side:380px}`) and the header stays where it is; no shadow (≥ 1100, :13–18). |
| 1024, 768 | The same 380 px panel, under the header (`top:var(--chat-top)`), over the page's right edge, with a soft shadow on its left (:5–7). The page does not move. |
| 390, 320 | A sheet from the bottom: full width, from 44 px below the top (or the safe area) to the bottom, radius 14 14 0 0, `--card` background, a grab handle (:112–117). A scrim `rgba(0,0,0,.28)` dims the page (:108). Title 17 px, tabs 30 px, close 44 px (:118–121). Message text 15 px; Reply, Edit and Delete come with a tap on the message (:62–64, :125–129). Composer field 16 px text (:134). |

**Fixed and scrolling:** the panel and the sheet are fixed. Only the message list scrolls (`overflow-y:auto`, :42);
its day labels scroll with their messages (:44). The head and the composer stay. The panel leaves the page free to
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
on" in accent, the words (two lines at most) and a small × (chat.css:90–96). The field has focus (accent border and a
3 px ring, :100). Comment has cleared the selection in the text.

**By width:** as [Team chat](#12-team-chat). On phones the quote's × grows to 36 px (:136).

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
`min(320px, 100vw − 48px)` (:133). The pill is at least 232 px wide and 44 px tall (:134). The poster covers the screen
(:127). Wide screens shade from the lower left; at ≤ 700 px or in portrait (aspect ≤ 4/5) the shade comes from the
bottom (:130); in portrait the tall poster replaces the wide one (:131). That makes 768 × 1024, 390 and 320 portrait.

**Light and dark:** the same page on purpose. The page sets `color-scheme:dark` and has no `prefers-color-scheme` rule.

**English and Korean:** the page holds both (`both()`, :95) and shows the language this browser last used on the site. A
browser that has never opened the site gets the English pill with the Korean words under it, as here: the shots have a
theme stored, so they show English alone (:154).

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

**Layout:** one block, at most 520 px wide, 18vh from the top, 24 px sides (home.html:17). No breakpoints. It follows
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
"App & notifications" and close; **Notices** of the team, a dot on an unread one; **Lately**, what changed in the last
seven days, each line the title, the day it happened and what happened, with "2 more" behind them; the status line with a
green dot ("Notifications are on for this device."); a switch row for each kind, a title, a line under it and an iOS switch
(polls, chat and the weekly log only on a site that has them); who has notifications on; the folded "On iPhone" steps;
Test notification (the admin member only); the foot: the member's name at the left, **Site guide** and **Sign out** at the
right. The sheet scrolls; the pictures show its top.

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024, 768 | A centred dialog, `min(460px, 100vw − 32px)` (push.css:6). Switch rows at least 60 px with hairlines (:34). Lines of Lately 50 px, and the list keeps the room it needed last time, so the answer moves nothing when it comes (:87–89). The foot is one line of 44 px; a long name is cut, never the links (:108–111). |
| 390, 320 | A bottom sheet (components.css:161–168), the same rows full width. With a guide on the site **About this page** and Site guide have a line of their own over the name and Sign out (:119–122). |

In the installed app, and on Android, the "On iPhone" steps are gone. In an iPhone's browser, where notifications can't work before the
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
| 1440, 1024, 768 | A small centred dialog, `min(440px, 100vw − 32px)` (push.css:133); the two buttons right-aligned, 36 px (:143–144). This is how an iPad sees it. |
| 390, 320 | A bottom sheet; **Got it** across the sheet, 50 px, 16 px / 600, and **Not now** under it, 44 px, both within thumb reach (`column-reverse`, :172–174). |

**On Android** the same window is "Add Lab to your Home screen", with the words of the browser it is open in: one big
**Install app** when Chrome offers it, else the way through Chrome's menu; in Samsung Internet **Open in Chrome**, with
Samsung's own way under a hairline (:148). Every word:
[ios-webapp-push/references/design.md](../../skills/ios-webapp-push/references/design.md).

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
| 390, 320 | **No intro.** At ≤ 760 px (or a phone on its side) the page opens on the app (intro.js:33, demo index.html:21). |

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

`catch-up-*` · skill `catch-up` · demo [`assets/demo/index.html`](../../skills/catch-up/assets/demo/index.html)`?fresh=1` · clock at
Thursday 21 January 2027, 10:00, signed in as Alex, in the middle of the path. Opened from the book at the right end of
the header.

**On screen, top to bottom:** the header (the book in the accent, no tab chosen); the title, the choice
**Essentials** or **Everything** and the main button; under them what is left of the order chosen; the members' table, one's
own row first, which counts the path with either choice; the stages, a line above them on how they are read, a fold each, the
one in hand open; **How to read**, a fold for each other tab with a few places to begin at; the topics, a fold each, with
their story and reports and, behind these, one more fold with the papers by year. An item has a tick, a title and one line, a dot for each other member who
has read it, and its minutes. The tick of the item where the button leads has a ring in the accent. Under an item of a stage
**In detail** unfolds the rest of its study: further sections with ticks of their own (some marked **Optional**), questions to
check with the answer folded behind each, and where this goes deeper. With **Everything** the other texts of a stage stand among
those of the path, and a stage with nothing on the path is there too, with `+` in place of a number.

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024, 768 | At most 860 px wide, at the left edge of the page (catchup.css:9). Title, choice and button on one line (:10–11), what is left under them (:12). The table has a row for each member (:20–29). Folds at least 44 px tall (:33), In detail 28 px (:72); ticks 18 px (:61), minutes in a column of 44 px (:69). |
| 390, 320 | The whole width, sections 28 px apart (:192). The button beside the title, the choice in the next row beside what is left (:198–201). In place of the table a line for each member, name and `5 / 7` (:211–214), so the path begins on the first screen. A press unfolds the table (:217), one block for each member (:219–226): name and day, a count for each stage behind its number, the item they are at. Ticks 20 px with a 44 px tap area (:193–194), 11 px of air above and below an item (:195–196). In detail and a question 44 px (:202, :204). |

**Fixed and scrolling:** the header is sticky; the page scrolls. Nothing moves when something is ticked: marks are
hidden in their places (:13), counts have columns of their own (:43–44), and the state of saving has its own line
(:17). The choice draws the list anew and stays chosen on this member's other devices. An address can name a stage, a topic or a part of How to read (`#catchup/way-refs`): it is open and in sight.

| Width | Light · Dark |
|---|---|
| 1440 | ![Catch up at 1440, light and dark](screens/catch-up-1440.jpg) |
| 1024 | ![Catch up at 1024, light and dark](screens/catch-up-1024.jpg) |
| 768 | ![Catch up at 768, light and dark](screens/catch-up-768.jpg) |
| 390 | ![Catch up at 390, light and dark](screens/catch-up-390.jpg) |
| 320 | ![Catch up at 320, light and dark](screens/catch-up-320.jpg) |

## 21. Catch up, a text with the guide

`catch-up-text-*` · the same demo at `#catchup/ends-or-side`, or **Continue reading** on the list. The pictures are taken after
**Continue reading**, with the guide.

**On screen:** a link back to the list; the text as Markdown (`.doc`). A paper note or a report begins with its
Context, seven lines of label and sentence (catchup.css:97–99). The part an item asks for has a 2 px line in the
accent at its left edge (:101–102). The guide: the stage or topic with its count, the item, one line about it, the main
button (**Read, next**; **Read, back** at the end of the sections of an item that is not read yet; **Back to Catch up** while
something else is open), Previous and Skip, the part to read, the sections **In detail** with their ticks, the questions to check
with their answers, where this goes deeper, and the items of the stage.

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024 | The guide is a column at the right under the header, 300 px, with a hairline at its left (≥ 900, :136). The page makes room at the right; the left edge of the text stays where it was (:137). The line above the main button has room for two lines (:143), so the button (32 px, :144) keeps its place from item to item. |
| 768 | Below 900 px the guide is a low bar at the bottom, 68 px and the room for the home indicator: a handle, the title over the stage, the main button (:151–163). A press on the words or the handle opens it upwards as a sheet, at most the window less 80 px, radius 16 16 0 0 (:171–172), with a 40 px main button and 44 px rows (:177, :181), questions too (:183). |
| 390, 320 | The same bar. In the Context the label stands over the sentence (:227–228). Beside a place of How to read the bar is as high as its suggestion, which is read there (:165–167). |

**Fixed and scrolling:** the guide is fixed. The column scrolls on its own when it is longer than the window (:140).
The page gets room for the low bar at its end (:153). The open sheet dims the page (`rgba(0,0,0,.28)`, :132) and holds
it; a press outside, a pull down or Esc closes it. With the chat open beside the page (≥ 1100) the guide is hidden
(:148). The cross puts the guide away; Continue reading brings it back, at the same line of the text.

| Width | Light · Dark |
|---|---|
| 1440 | ![A text of Catch up with the guide at 1440, light and dark](screens/catch-up-text-1440.jpg) |
| 1024 | ![A text of Catch up with the guide at 1024, light and dark](screens/catch-up-text-1024.jpg) |
| 768 | ![A text of Catch up with the guide at 768, light and dark](screens/catch-up-text-768.jpg) |
| 390 | ![A text of Catch up with the guide at 390, light and dark](screens/catch-up-text-390.jpg) |
| 320 | ![A text of Catch up with the guide at 320, light and dark](screens/catch-up-text-320.jpg) |

Every size and state: [catch-up/references/design.md](../../skills/catch-up/references/design.md).

## 22. Find a time

`poll-*` · skill `group-poll` · demo [`assets/demo/index.html`](../../skills/group-poll/assets/demo/index.html)`?poll=1`: the
calendar with the window of a poll open that waits for Alex's answer.

**On screen, top to bottom:**

1. All polls (an arrow, when there is more than one), the poll's title and close. The member who asked has a pencil beside the
   title, which puts a field in its place (polls.css:5–14).
2. The days on screen, with ‹ › when the poll is longer than seven.
3. **My times**, where one marks half hours by dragging, with the buttons **Undo** (there only when a stroke can be taken
   back; its room stays, :31–33) and **No time works** over it; and **Everyone**, the same blue, fuller where more members can,
   with a line for those who can make no time. What the calendar has at a time is a 4 px bar in the event's colour.
4. The line under the grids: who has answered, or the time under the pointer and who can make it.
5. Under it who has not answered: "Not yet: Alex", then "Everyone has answered."; or, in red, "Not saved yet. It will be sent
   again by itself." (`.pg-left`, :72–74).
6. A line of its own when a time of the poll is on the calendar (:75–80).
7. The buttons: Delete (only for the member who asked), End poll, Add to calendar, Save, Close window.

The hours run from 9:00 to midnight, unless the member who asked chose others in the form of a new poll (**Earliest time**,
**Latest time**, :18–21); a poll keeps the hours it was made with.

**Where it stands in the calendar:** the button Find a time before New event; open polls, three at most, first in
Upcoming. On a phone the row above the calendar is full: the button is beside the title of the New event window, and an open
poll is a 40 px line above the calendar (:131–143). The line has a grey ground and accent words while something is left to do,
and only a hairline round it, with grey words, once the member has answered (`.quiet`, :137–138).

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024 | A dialog of `min(860px, 100vw − 32px)` (:3); the list of polls and a new poll are 560 px like other dialogs. Both grids side by side, gap 28 (≥ 821, :26, :89–94). |
| 768 | One grid at a time and a switch, My times \| Everyone, beside the days (≤ 820, :95–107). Only the buttons of the grid in view show. |
| 390, 320 | A bottom sheet. The hours take 22 px (:109), the buttons keep to one row (:113–114, :127). In a new poll the first and the last day stand side by side, and so do the hours (:118–123). |

The rows share the height that there is. With `R` half hours in a day of the poll, a row is
`clamp(min(11px, 330px / R), (100dvh − 316px) / R, 20px)` (:38–41); on phones 374 px and the home indicator are taken off
(:109), and on a phone lower than 700 px a row may go down to `min(9px, 270px / R)` (:128–129). So the whole day is in view at
every size, also of a poll that asks about all 24 hours.

**Fixed and scrolling:** modal; the page behind is held. A finger on the days marks and never scrolls (`touch-action:none` on
`.pg-c`, :50–52); on the hours it scrolls, where the window is taller than the screen (a phone on its side). The sheet is
pulled down by its top. While marks are not saved, a press outside does not close the window.

| Width | Light · Dark |
|---|---|
| 1440 | ![Find a time at 1440, light and dark](screens/poll-1440.jpg) |
| 1024 | ![Find a time at 1024, light and dark](screens/poll-1024.jpg) |
| 768 | ![Find a time at 768, light and dark](screens/poll-768.jpg) |
| 390 | ![Find a time at 390, light and dark](screens/poll-390.jpg) |
| 320 | ![Find a time at 320, light and dark](screens/poll-320.jpg) |

Every size and state: [group-poll/references/design.md](../../skills/group-poll/references/design.md).

## 23. Reports

`report-*` · skill `team-reports` · demo
[`assets/demo/index.html`](../../skills/team-reports/assets/demo/index.html)`#reports/2026-03-09_cooling-rod` · one report,
opened. The tab stands between Calendar and References; with runs in the database the row Reports \| Runs stands above it.

**On screen, top to bottom:** the header; the row Reports \| Runs; at the left the list of reports (title over date or
state) and under it the contents of the open one; the report: title, one line with date, state, authors, Print, Copy
link and GitHub folder, the result in bold, then the numbered sections.

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024, 768 | Two columns, the same as Theory: contents 208 px, gap 40 (theory.css:15). The text goes up to 76ch, wider than a chapter's 70, for tables with many columns (reports.css:16). |
| 390, 320 | One column. The list and the contents fold into one line, "4 reports · Contents", with small headings inside (:28). Title 23 px (:25). Every link of the line under the title has a tap area 44 px tall (:27). |
| paper | The report alone, black on white in both themes, A4 with 18 mm margins; header, contents and buttons go; a heading stays with its text and a formula, figure or row is not cut (:33–49). |

**Fixed and scrolling:** the page scrolls. The header, the row Reports \| Runs and the left column stay; the column
scrolls on its own when it is longer than the window (theory.css:17). It stands lower when the row is there, and so does every
place one jumps to (reports.css:20–21). Wide tables and formulas scroll in their own box.

| Width | Light · Dark |
|---|---|
| 1440 | ![Report at 1440, light and dark](screens/report-1440.jpg) |
| 1024 | ![Report at 1024, light and dark](screens/report-1024.jpg) |
| 768 | ![Report at 768, light and dark](screens/report-768.jpg) |
| 390 | ![Report at 390, light and dark](screens/report-390.jpg) |
| 320 | ![Report at 320, light and dark](screens/report-320.jpg) |

Every size and state: [team-reports/references/design.md](../../skills/team-reports/references/design.md).

## 24. Runs

`runs-*` · skill `run-records` · demo
[`assets/demo/index.html`](../../skills/run-records/assets/demo/index.html)`#reports/runs` · the list, the newest first.

**On screen, top to bottom:** the header; Reports \| Runs; two rows of filters (task, member) with counts; one row for each
run: a box to pick it, the title, task · member · date · "Method check" or "Result", and its main numbers at the right
with name, case and unit. A number over its limit is red and its limit stands with it on the run's own page. Nothing is
in a box; rows are divided by hairlines.

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024, 768 | Three columns: 28 px for the box, the title, the numbers at the right (runs.css:19). Filters on one line, 30 px, with a hairline between the two groups (:8–9). |
| 390, 320 | The numbers go under the title, from the left (:74). Each group of filters is a row of its own that scrolls sideways, buttons 44 px (:69–72). |

**Fixed and scrolling:** the page scrolls. With the first run picked a bar comes to the lower edge: how many, Clear,
Compare. It is sticky (`bottom:16px`, :34), on a phone above the home indicator (:75).

| Width | Light · Dark |
|---|---|
| 1440 | ![Runs at 1440, light and dark](screens/runs-1440.jpg) |
| 1024 | ![Runs at 1024, light and dark](screens/runs-1024.jpg) |
| 768 | ![Runs at 768, light and dark](screens/runs-768.jpg) |
| 390 | ![Runs at 390, light and dark](screens/runs-390.jpg) |
| 320 | ![Runs at 320, light and dark](screens/runs-320.jpg) |

## 25. Runs side by side

`runs-compare-*` · the same demo with three runs in the address, `#reports/runs/<id>,<id>,<id>`.

**On screen, top to bottom:** All runs (the way back); "3 runs side by side"; **Results**, a row for each number and a
column for each run, with a dash where a run does not have it; **What differs**, only the conditions that are not equal;
"The same in all runs (21)", folded. The head of a column is the run's title with its link, task, member, date, state.

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024, 768 | The first column 240 px, a run 170 to 380 px (runs.css:50, :52). |
| 390, 320 | The first column stays at 126 px while the runs scroll sideways under it, at least 150 px each (:81–82). |

**Fixed and scrolling:** the page scrolls up and down; the table scrolls sideways in its own box and stops at its ends
(:44).

| Width | Light · Dark |
|---|---|
| 1440 | ![Three runs side by side at 1440, light and dark](screens/runs-compare-1440.jpg) |
| 1024 | ![Three runs side by side at 1024, light and dark](screens/runs-compare-1024.jpg) |
| 768 | ![Three runs side by side at 768, light and dark](screens/runs-compare-768.jpg) |
| 390 | ![Three runs side by side at 390, light and dark](screens/runs-compare-390.jpg) |
| 320 | ![Three runs side by side at 320, light and dark](screens/runs-compare-320.jpg) |

Every size and state: [run-records/references/design.md](../../skills/run-records/references/design.md).

## 26. AI log

`ai-log-*` · skill `ai-log` · demo [`assets/demo/index.html`](../../skills/ai-log/assets/demo/index.html) · clock at Thursday
21 January 2027, one conversation of Alex open.

**On screen:** the header; Conversations \| Verification; the members with their colour, the number of conversations and a
dot for something new, and at the right **Add conversations**. Below, two columns. Left, the conversation: title, a line
with the tool, the project, the state, the number of messages, "As of", Unpin and Delete (one's own), then the messages. The
member's own words are in a soft bubble at the right, up to 600 px or 88 % (ailog.css:119); the assistant's are plain text at the left.
Right, the list: search, a filter for each tool, Pinned, then the projects with their conversations by state.

**By width:**

| Width | What changes |
|---|---|
| 1440 | The list takes 316 px and the page's side margin, out to the window's edge (:218). |
| 1024, 768 | The list 256 px (:234). |
| 390, 320 | One at a time: the list first; a press opens the conversation, with a way back that sticks under the header (:268–269). Members in one row that scrolls sideways (:245); Add conversations is a plus of 44 px (:248). The pin is always there on a touch screen, 44 px (:89). |

**Fixed and scrolling:** from 761 px on (and 521 px of height) **the page itself does not scroll**. It fills the window, and
the conversation and the list each scroll on their own, out to the window's edges (:210–226). The title of the
conversation stays on top of its messages (:223). On a phone the page scrolls, as everywhere on phones.

| Width | Light · Dark |
|---|---|
| 1440 | ![AI log at 1440, light and dark](screens/ai-log-1440.jpg) |
| 1024 | ![AI log at 1024, light and dark](screens/ai-log-1024.jpg) |
| 768 | ![AI log at 768, light and dark](screens/ai-log-768.jpg) |
| 390 | ![AI log at 390, light and dark](screens/ai-log-390.jpg) |
| 320 | ![AI log at 320, light and dark](screens/ai-log-320.jpg) |

## 27. Verification

`ai-verification-*` · the same demo at `#ai/checks`: what an assistant or a paper said, and how a member checked it.

**On screen:** the header; Conversations \| Verification; filters by state, by source and by member, each with a count,
search, Copy table and CSV; a heading for each part of the project with its member; rows: the state with its sign and id,
the question with the answer and its source, how it was checked with the evidence. The state is a sign, a word and a
colour, never the colour alone.

**By width:**

| Width | What changes |
|---|---|
| 1440 | Three columns: 150 px, then two equal ones, gap 32 (verify.css:20). |
| 1024, 768 | The first 120 px, gap 22 (:44). |
| 390, 320 | One column: state and id on one line, then the question, then the check (:58–62). Filters in rows that scroll sideways, 44 px (:49–53). |

**Fixed and scrolling:** from 761 px on the filters stay and only the rows scroll; on a phone the page scrolls. A row a
report links to (`#ai/checks/<id>`) is brought into view with a soft fill behind it (:23).

| Width | Light · Dark |
|---|---|
| 1440 | ![Verification at 1440, light and dark](screens/ai-verification-1440.jpg) |
| 1024 | ![Verification at 1024, light and dark](screens/ai-verification-1024.jpg) |
| 768 | ![Verification at 768, light and dark](screens/ai-verification-768.jpg) |
| 390 | ![Verification at 390, light and dark](screens/ai-verification-390.jpg) |
| 320 | ![Verification at 320, light and dark](screens/ai-verification-320.jpg) |

Every size and state: [ai-log/references/design.md](../../skills/ai-log/references/design.md).

## 28. Research graph

`graph-*` · skill `research-graph` · demo
[`assets/demo/index.html`](../../skills/research-graph/assets/demo/index.html) · the circle, nothing chosen. WebGL runs on
SwiftShader in headless Chromium.

**On screen:** the header and under it nothing but the picture, out to the window's edges. A point is a paper, in its topic's
colour, or an entry of the team, black (white in the dark). A line is a citation or a relation that was read. The names of the
topics stand in the picture. At the left a window: search, topics and entries with counts, view settings, filters. At the
lower right zoom in, zoom out, everything in view, turn again.

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024, 768 | The window is 268 px wide, 16 px from the edges, at most the picture's height, and folds away into a button (graph.css:88, :97). A press on a point opens a card at the right, up to 316 px (:211). |
| 390, 320 | The window starts folded, a 34 px button with a 44 px tap area (:183–184); open, it takes the width and at most 56 % of the height, so the picture goes on below it (:185). The card rises from the bottom, at most 46 % (:217). Two fingers zoom, so of the four buttons two are left (:194, :216). |

**Fixed and scrolling:** **the page does not scroll and has no footer** at any width (:67–71). A finger or the wheel on the
picture moves the picture (`touch-action:none`, :208). The window, its list of topics and the card scroll on their own and stop at
their ends (:99, :233).

**Light and dark:** the picture has colours of its own (:78–79): white, or a blue black `#0e1116` that is deeper than the page.

| Width | Light · Dark |
|---|---|
| 1440 | ![Research graph at 1440, light and dark](screens/graph-1440.jpg) |
| 1024 | ![Research graph at 1024, light and dark](screens/graph-1024.jpg) |
| 768 | ![Research graph at 768, light and dark](screens/graph-768.jpg) |
| 390 | ![Research graph at 390, light and dark](screens/graph-390.jpg) |
| 320 | ![Research graph at 320, light and dark](screens/graph-320.jpg) |

What each part does: [research-graph/references/screen.md](../../skills/research-graph/references/screen.md).

---

## 29. A paper note

`paper-note-*` · skill `references-library` · the same demo as [7](#7-references) at `#refs/papers/2014-quill-filling-the-gap`. The
address is the file's name in `references/notes/`.

**On screen, top to bottom:** the header and the three parts; the filters stay at the left, so one can go on to the next paper
of the same topic; **‹ Papers**; the paper's title; its authors, venue and year; the institute (a link to its survey when there
is one), the topic, the kind of evidence, how far it was read; **Paper**, **GitHub**, **Copy link**; the note's one line in bold; then the
note: Context in seven lines, what they did, numbers and conditions, what it means for our work, limits; at the end the
paper before and the one after it in the list as it is filtered.

**By width:**

| Width | What changes |
|---|---|
| 1440, 1024, 768 | Text at most 72ch (papers.css:46), title 27 px (:45). |
| 390, 320 | The whole width; title 22 px (:76); each small link has a 44 px tap area (:78–79). |

**Fixed and scrolling:** as in [the papers](#8-the-papers). Going back leads to the row one came from. A note that was left half read
opens at its line again. A note without a Korean version says so above the text and is shown in English.

| Width | Light · Dark |
|---|---|
| 1440 | ![A paper note at 1440, light and dark](screens/paper-note-1440.jpg) |
| 1024 | ![A paper note at 1024, light and dark](screens/paper-note-1024.jpg) |
| 768 | ![A paper note at 768, light and dark](screens/paper-note-768.jpg) |
| 390 | ![A paper note at 390, light and dark](screens/paper-note-390.jpg) |
| 320 | ![A paper note at 320, light and dark](screens/paper-note-320.jpg) |

Every size and state: [references-library/references/design.md](../../skills/references-library/references/design.md).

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
   scrolls the chosen week in so it sits 16 px from the left edge (rec-util.js:50). A sliver of the week before
   stays in view, with a clipped label and its "has entries" dot. The strip only fades at the right edge
   (records.css:107). The dot sits at the top right of its tab (records.css:22), so it looks as if it belongs to the
   next tab. Minor. See [research-log-390.jpg](screens/research-log-390.jpg) and
   [research-log-320.jpg](screens/research-log-320.jpg).

Checked and not a bug: the app icon in the push install sheet looks a little different in light and dark at 1x, but
it is the same opaque PNG in both.
