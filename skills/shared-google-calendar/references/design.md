# Design: the shared calendar

Everything needed to rebuild the calendar's look without seeing the original. Values come from
`assets/site/css/calendar.css` and `assets/site/js/calendar.js`. All values are CSS px.

Colours are tokens from the design system: [tokens.css](../../team-site-design-system/assets/tokens.css), described in
[team-site-design-system/references/design.md](../../team-site-design-system/references/design.md). This file names the
token and never repeats its value. The shared pieces (`.btn`, `.dlg`, `.fld`, `.seg`, `.chk`, `.banner`, `.card-h`,
`.icon-btn`) come from [components.css](../../team-site-design-system/assets/components.css). The calendar only adds
its own rules on top.

## 1. Look in one paragraph

The calendar looks like Apple Calendar on a white (or `#1c1c1e`) page. It uses hairlines, not boxes. Week view is the
default. Every event takes its owner's colour: a light tint of that colour as the fill, darker text in the same hue,
and a 3 px solid edge on the left. Today is a filled accent circle around the date. There is no weekend shading. The whole
calendar is one screen: the header, one head row, and the grid down to the bottom of the window, on a computer with the
right column beside it. Only the hours scroll.

## 2. Breakpoints

| Width | Layout |
|---|---|
| ≥ 1101 | Two columns: the calendar (`minmax(0,1fr)`) and a 312 px right column, gap 28. One screen: `.main` has 20 px padding at the top and the bottom, the footer is off on this tab, and the right column is sticky at `top:72px`, at most `100vh − 92px` high, with a scroll of its own (no scrollbar drawn) when a list is longer. |
| 761–1100 | One column. The right column moves under the calendar as a grid of cards (`repeat(auto-fill,minmax(260px,1fr))`), so the page scrolls down to it. |
| ≤ 760 | Phone. One head row, no sync note and no New event button; under it one line with the next event. Month events become colour bars. The sheet is a bottom sheet. The swipe gesture is on. `.main` has 8 px padding at the top. |
| ≤ 460 | Only the header changes (design system). The calendar is the same as at 760. |
| ≤ 374 | Head gap 6, title 19 px. |
| ≤ 340 | Title 17 px. Prev/next buttons 26 wide. Segment buttons 12 px with 7 px side padding. "Starts" and "Ends" go back above their fields. |
| `pointer:coarse` and ≤ 760 | Chrome's date and time picker icons are hidden (a tap anywhere on the field opens the picker). |
| `hover:hover` | Every hover style. On a touch screen a pressed control would stay shaded. |

JS uses the same 760 px line: `matchMedia("(max-width: 760px)")`. When the width crosses it (rotation, resize), the
grid is drawn again for the other width with the same dates.

## 3. Layout sketches

### 1440 × 900, week view

```
┌ header (sticky glass, 52) ─────────────────────────────────────────────────────────────────────────┐
│ Example Lab    Calendar  Research log  References                         bell  EN  ☾  chat  map  │
└────────────────────────────────────────────────────────────────────────────────────────────────────┘
  Nov 22 – 28, 2026  ● Synced 14:20            (‹ Today ›) (Week|Month) [+ New event]     Upcoming
  ─────────────────────────────────────────────────────────────────────────────────────   23  ● Weekly sync
        Sun 22  Mon 23  Tue 24  Wed (25)  Thu 26  Fri 27  Sat 28                          Nov   Mon · 09:00–10:00 · Room 101
  all-day        ▌Equipment…  ▌Report due      ▌Workshop ───────────────────              24  ● Report due
  ─────┼───────┼───────┼───────┼────────┼───────┼───────┼───────                          Nov   Tue · All day
  08:00│       │▌Weekly│       │▌Stand-up│       │       │                                 …
  09:00│       │ sync  │       │        │       │       │                                 ─────────────────
  10:00│       │▌Des…▌Data     │        │       │       │                                 Calendars  Click to hide
   …   │       │       │       │ ━━━━━━━━ now line (1.5 px accent, 8 px dot)              ● Team ● Official ● Alex
  00:00│ ───────────── midnight line (1 px --sep2) ───────────────────────                ● Blair ● Casey
  06:00│       │       │       │        │▌Late  │       │                                 ─────────────────
  ─────────────────────────────────────────────────────────────────────────────────────   Google Calendar  …
                                   20 px to the bottom edge of the window
```

The title and "Upcoming" stand on the same first line. The grid's height runs from where it starts to 20 px above the
window's bottom edge (see §5, `fit()`).

### 1024 (761–1100), month view

```
  November 2026  ● Synced 14:20                      (‹ Today ›) (Week|Month) [+ New event]
  ────────────────────────────────────────────────────────────────────────────────────────────
                Sun      Mon      Tue      Wed      Thu      Fri      Sat     (right-aligned)
  ┌────────┬────────┬────────┬────────┬────────┬────────┬────────┐
  │  Nov 1 │      2 │      3 │      4 │      5 │      6 │      7 │  dates at top right, 24 px
  │        │•09:00 W│        │        │        │        │        │  timed: dot · time · title
  │        │        │▌Report…│        │▌Workshop─────────────────│  all-day: tinted bar
  ├────────┼────────┼────────┼────────┼────────┼────────┼────────┤  the weeks share the height equally;
  │  …     │        │        │  (25)  │        │        │ +2 more│  each shows the lines that fit, 1 to 5
  └────────┴────────┴────────┴────────┴────────┴────────┴────────┘
  Upcoming            │ Calendars           │ Google Calendar        ← cards, auto-fill ≥ 260 px
```

### 390 × 844 phone, week view

```
┌──────────────────────────────────────┐
│ Example Lab        bell EN ☾ chat map│  header row 1 (44 px targets)
│ Calendar  Research log  References   │  header row 2 (tabs 30 px, 44 px targets)
├──────────────────────────────────────┤
│ November        (‹ [25] ›)(Week|Mon) │  one head row, min 44 px; Today = page glyph with the date
│ | Next  Today 19:00 · Reading group  │  the next event within a week, 32 px, 44 px to tap
│ ──────────────────────────────────── │
│      S   M   T  (W)  T   F   S       │  weekday letter over the date
│ all  ▌Eq▌Re      ▌Workshop──         │  all-day bars 19 px, one line, ellipsis
│                   □Se…               │  a to-do that names Thursday: an open square, no bar
│ 08 ─┼───┼───┼───┼───┼───┼───┼──      │  36 px gutter, 9.5 px labels
│ 09  │   │▌We│   │▌St│   │   │        │  blocks keep their height, titles clamp
│ 11  │   │▌De│   │   │   │   │        │  overlapping events: one block, title + "+1"
│ …   │   │   │   ━━━━ now             │
│ 00 ═══════ midnight ═══════════      │
│ …                                    │  the grid ends at the bottom edge (100dvh)
└──────────────────────────────────────┘
```

No New event button and no sync note. The line over the grid (`#next-line`, §4) leads to the next event. A tap on an empty
slot adds an event at that hour. A sideways swipe changes the
week.

### 390 phone, month view

```
│ November        (‹ [25] ›)(Week|Mon) │
│   S    M    T    W    T    F    S    │
│   1    2    3    4    5    6    7    │  dates 24 px, the weeks share the height
│  ▬▬▬  ▬▬▬                            │  each event = 5 px colour bar, 3 px gap, three at most
│       ▬▬▬                  +2        │  "+n" centred at the bottom
```

A tap anywhere in a day opens that day's week.

### 390 phone, event sheet (bottom sheet)

```
│░░░░░░░░░ dimmed page, 6 px blur ░░░░░│
╭──────────────────────────────────────╮  radius 16 16 0 0
│ New event                        (×) │
│ What you typed before. Clear         │  only when something typed was not saved
│ Title  [ e.g. Design review        ] │  16 px text: iOS does not zoom
│ Calendar (●Team)(●Official)(●Alex)…  │
│ [✓] All day                          │
│ Starts  [ Nov 25, 2026 ] [ 2:00 PM ] │  one row: word · date · time (a time field shows the hours
│ (Wed)                                │  as the browser does); the weekday under the word
│ Ends    [ Nov 25, 2026 ] [ 3:00 PM ] │
│ (Wed)                                │
│ Location [                         ] │
│ Notes    [                         ] │
│ [ Delete ] [ Google Calendar ↗ ] [○ 2]│  only for an existing event (○ 2: Comment, optional)
│ [   Cancel    ]  [     Save       ]  │  Cancel and Save share the last line
╰──────────────────────────────────────╯  + safe-area inset at the bottom
```

## 4. Head row

The title and the sync note stand at the left, the controls at the right. So ‹ › and Week | Month keep their place under
the pointer, however long the title is.

| Part | Desktop | Phone (≤ 760) |
|---|---|---|
| `.cal-head` | flex, wrap, `gap:8px 16px`, margin-bottom 12. When one line is too narrow, `.cal-ctl` goes to a second one, still at the right | no wrap, gap 8, margin-bottom 8, min-height 44 |
| `.cal-hd` | `flex:1 1 200px`, on one baseline, gap 12: the title, then the sync note. The note gives way first (`flex:0 99 auto`, ellipsis) | the title alone |
| `.cal-title` | 22 / 700 / line-height 28 px / letter-spacing −.022em, one line with ellipsis | 20 px. 19 at ≤ 374, 17 at ≤ 340 |
| Title text | week "Nov 22 – 28, 2026", month "November 2026" (all forms in §15) | the month only ("November", "Nov – Dec"), plus the year when it is not this year |
| `.cal-ctl` | margin-left auto, gap 8: the pill, the segmented control, with group-poll **Find a time**, and **New event** (`.btn.primary`, 28 high, with a 13 px + icon) | the pill and the segmented control |
| `.cal-nav` pill | `‹ Today ›` in one track: padding 2, radius 999, `--fill`. Buttons 24 high, 10 px side padding, 12.5 px text, no fill; pressed `--fill2`. ‹ › are 26 wide with 13 px icons, stroke 2.4; their title says what they move by ("Next · Week") | buttons 30 high, 11 px padding, ‹ › 30 wide (26 at ≤ 340). Today becomes a 34-wide button holding a calendar-page glyph (`.tdy`): 18 × 18, 1.5 px border, 3.5 px top border, radius 4.5, today's day number in 700 9.5 px |
| `.cal-view` segmented | Week / Month: track like the pill; buttons 24 high, min-width 56, 10 px padding, 12.5 px / 500, `--ink2`, hover `--ink`. Selected: `--seg-on` knob, `--ink`, the same weight, shadow `0 1px 3px rgba(0,0,0,.1), 0 0 0 .5px rgba(0,0,0,.04)`. Background and colour change in .15 s | buttons 30 high, min-width 0, 10 px padding |
| 44 px tap area | – | every pill and segment button gets an invisible `::after` 44 px tall, centred, so the row stays 30 px high to the eye |

**The next event on a phone** (`.next-line`, only ≤ 760): under the head, because there "Upcoming" is a screen further down. A
2 px `--sep2` rule at the left, 12 px, then **Next** (600) and "Today 19:00 · Reading group" or "11/27 Fri 10:00 · …" in 13.5 px
`--ink2`, one line with an ellipsis; min-height 32, 44 px to tap, 8 px below. It names the first event within seven days that
has not begun; what lasts all of today comes after the hours of today (`nextOf()`). A tap opens it. It is drawn with the kept
answer too, so nothing moves when the new one comes. Nothing within a week: no line.

The sync note (`.sync`) is a 6 px dot, gap 6, and 12 px `--ink3` text with tabular numbers:

| State | Dot | Text |
|---|---|---|
| before the first request | `--ink4` | Loading |
| the first request, or Try again, is running, with nothing on the screen yet | dot pulses (opacity 1 → .3 → 1, 1 s, ease-in-out, infinite) | Syncing |
| what is on the screen is from before (the kept answer, or no connection) | pulsing while it asks, `--bad` when it failed | As of 09:12, or As of 11/24 Tue when that was another day |
| live | `--ok` | Synced 14:20 (tooltip: refreshes every minute and on return) |
| not connected | `--warn` | Not connected |
| error | `--bad` | Calendar error |

## 5. Week view

### The grid

| Part | Value |
|---|---|
| Hour height | `HOUR_PX = 46` (`--wv-h`). 24 rows = 1104 px |
| Gutter | `--wv-gut` 52 (phone 36) |
| Columns | `var(--wv-gut) repeat(7, minmax(0,1fr))`. Every column is the same width; the week always fits the width |
| Height of the calendar (`--cal-h`, week and month) | `max(400px, calc(100dvh − var(--cal-top) − var(--cal-bot)))`. `--cal-bot`, the room kept under the grid: 21 px at ≥ 1101 (20 px of padding, 1 px of reserve), 45 px below that |
| Height on a phone | `max(320px, calc(100dvh − var(--cal-top) − 1px))`. Both have a `100vh` fallback first |
| Scroll | the body scrolls the hours (`overflow:auto`, thin scrollbar) and stops dead at its ends (`overscroll-behavior:none`). It carries `data-on` (`still.js`): on a touch screen, a finger that starts at an end of the hours moves the page. The day header and all-day row stick to its top (`.wv-top`, z 4, `--paper`). The gutter sticks to the left (z 2) |
| Hour lines | the column's background draws a 1 px `--sep` line at the bottom of every hour: `repeating-linear-gradient(to bottom, transparent 0 calc(var(--wv-h) − 1px), var(--sep) … var(--wv-h))` |
| Column divider | `border-left:.5px solid var(--sep)` |
| Grid top and bottom | `.5px solid var(--sep2)` (phones: no bottom line in week view) |
| Midnight line | `.wv-mid`: 1 px `--sep2` across all days at `(1440 − DAY0)/60 × 46 = 782 px`. Only when `DAY_START_HOUR ≠ 0` |
| Hour labels | 10.5 / 500 `--ink4`, right 8, centred on the line (`translateY(−50%)`). From DAY0 + 1 h to DAY0 − 1 h ("08:00" … "06:00"); the top edge is 07:00 and has no label. Midnight label `.mid`: `--ink3`, 600. Phone: 9.5 px, right 4 |
| "all-day" gutter word | 10.5 / 500 `--ink4`, padding `6px 8px 0 0`. Phone 9 px, `7px 3px 0 0` |

`fit()` measures where the grid starts (from the top of `frame`, the element the page starts in), rounds it up to a whole
pixel and writes it to `--cal-top`. Rounded down, the page would be a pixel too tall and scroll. It runs after every
render, on window resize, and when the head, the banner, the poll line or the site header changes size
(`ResizeObserver`). So the grid always ends at the bottom of the window, whatever the head wraps to. In month view it also
draws again when the number of event lines that fit has changed. With no measure yet, the fallbacks are 150 px (desktop)
and 160 px (phone).

### Day header (`.wv-dh`)

- Desktop: weekday (11.5 / 500, `--ink3`) and date (`.wv-dn`: 26 px high, at least 26 wide, radius 13, 16 / 500, −.02em,
  `--ink`, tabular) on one baseline, gap 5, padding `7px 4px 6px`.
- Phone: the weekday's first letter (11 px, line-height 14) over the date (15 px, 26 × 26), gap 1, padding `6px 0`.
- Today: the weekday turns `--accent`; the date sits in a filled `--accent` circle with `--on-accent` text.
- Hover: the date gets a `--fill` circle (today keeps its accent).
- A click opens the one-day list.

### Today's column

- `.wv-col.today` and `.wv-allcell.today` get `color-mix(in srgb, var(--accent) var(--today), transparent)` (5 % light,
  3 % dark).
- The now line: 1.5 px `--accent` from 1 px left of the column to its right edge, z 3, with an 8 px accent dot at its left
  end (left −4, top −5).
- The now label in the gutter: accent pill (radius 5, padding `1px 4px`, 600, `--on-accent`) with "14:20". The hour
  label less than 21 minutes away from it fades out (`opacity 0`, .2 s) so the two never overlap.
- `updateNow()` runs every 30 s. When the calendar day changes at 07:00, it redraws the whole grid.

### Timed blocks (`.wv-ev`)

- Position: `top = minutes from DAY0 / 60 × 46`; height `--hh = max(length × 46 / 60 − 2, 20)`.
- Fill `color-mix(--c var(--ev-bg), --paper)`. Text `color-mix(--c var(--ev-ink), var(--ev-mix))`. A 3 px `--c` edge on
  the left (`inset 3px 0 0`). A 1 px `--paper` ring, so neighbours stay apart.
- Radius 6. Padding `3px 6px 3px 9px`. 12 px, line-height 1.25, −.01em. Title 600 (breaks between words only); the time
  "10:30–12:00" 11 / 500 at opacity .8, tabular.
- **Grows to show its words.** `--hmax` is the room up to the next event in the same day (or the day's end). The block
  is at least its own height and at most `--hmax`, so a short block with a long title still shows the whole title when
  there is free space below it.
- Hover and keyboard focus: fill + 8 %, z 5, no max height, shadow `0 8px 22px rgba(0,0,0,.14)`.
- Overlaps (wider than 760 px): `packDay()` gives each block a column `k` of `n`. Width `100/n %`, 2 px gap on each
  side.
- Overlaps on phones (≤ 760 px): a day's column is about 40 px wide, too narrow to split. `packDay()` also numbers each
  overlap group (`it.g`), and a group of two or more is drawn as **one block** (`groupBlock()`, `.wv-ev.wv-grp`,
  `data-grp=<date>`): from the group's earliest start to its latest end, full column width (1 px each side), in the
  first event's colour with its title, then a "+n" line (10 px / 12, 600, tabular, opacity .75). When the block is too
  short for the title and "+n" on two lines (`.wv-grp.tight`, `h − 4 < 26`), "+n" goes before the title on one line.
  The tooltip lists every title with its time; `aria-label` is "3 events: Design review, Lab session, …". A tap opens
  that day's list (`#day-dlg`), where each event opens the editor as before. A single event stays a normal block.
- Phone: the block keeps exactly its own height (no growing; there is no room). Padding `2px 1px 2px 5px`, radius 4,
  10.5 px / line-height 13, −.015em. The title is clamped to `--cl` lines with an ellipsis, never split inside a word.
  `--cl = max(1, floor((h − 4 − time) / 13))`. The start time (10 px, line-height 12) is shown only in a full-width block
  tall enough for two title lines and the time (`h − 4 ≥ 39`).

### All-day row (`.wv-all`)

- Holds all-day events and anything that does not fit one calendar day (for example 06:00–08:00, which crosses 07:00,
  or 18:00 → 10:00 the next day).
- Lanes: rows `minmax(21px, auto)` (phone 19), gap 3, padding `4px 0 5px`. Empty row: 30 px high.
- At most `MAX_LANES = 3` lanes. The rest is counted per day and shown as "+2 more" (11 / 600 / line-height 14 `--ink3`,
  radius 5; phone "+2" centred, with the full words in `aria-label`). When any day has more, the lanes get 20 px of
  bottom padding (phone 22), so "+n" has its own line and the third bar does not cover it.
- To-dos that name a day (§6) come last in the day.
- Bars: see §6 (the same `.ev.allday` and `.ev.timed` pieces as the month).
- A click on an empty all-day cell starts a new all-day event on that date.

### Scroll position

- First look at a week: scrolled to the top (07:00).
- When the week holds today and now is below the visible part (minus one hour), the body is scrolled so that now is in
  the middle.
- When the same week is drawn again (polling, an edit), the scroll position is kept.

### Tap on an empty slot

Row `i` (0–23) from the pointer's y. Its hour is `(i + DAY0/60) % 24`. Rows after midnight belong to the next date. The
editor opens with that hour to the hour after (the 23:00 row ends at 00:00 the next date). While the calendar is read only
(not connected, an error, or still the kept answer), the tap opens the one-day list instead.

## 6. Month view

| Part | Value |
|---|---|
| Weekday row (`.dow`) | 11.5 / 500 `--ink3`, right-aligned, padding `7px 9px 6px`, `.5px --sep2` under it |
| Week row (`.week`) | the grid is at least `--cal-h` high (§5), and its weeks share that height equally (`flex:1 1 0`), `.5px --sep` between them. None is lower than the date, one event line and "+n more": 71 px (phone 73) |
| Event lines in a week | wider than 760: as many as the row has room for, `monthLanes(height, weeks) = floor((height / weeks − 47) / 24)`, at least 1, at most 5 (30 px for the date, 24 a line, 17 for "+n more"). Phone: `MAX_LANES = 3` |
| Day cell (`.day`) | `.5px --sep` on the right, padding `4px 5px` (phone 3), right-aligned. Hover: `--fill` at 60 % (.12 s) |
| Date (`.dn`) | 24 px high pill, padding `0 4px`, radius 12, 13 / 500, tabular. The 1st shows "Dec 1". Days from other months: `--ink4` at opacity .7 |
| Today | the date in a filled `--accent` circle (at least 24 wide), `--on-accent`, 600 |
| Lanes | over the cells, `margin-top:30px` (phone 32), rows `minmax(21px, auto)`, gap 3, bottom padding 20 for "+n more". The lanes let clicks through to the day; bars take their own clicks |
| "+n more" | bottom 3, left and right 5, 11 / 600 / line-height 14 `--ink3`, hover `--fill` |

`.day.sel` (`inset 0 0 0 2px var(--accent)`) is a style for a page that marks a day; `calendar.js` never sets it.

Event pieces (`.ev`), shared with the week's all-day row:

- Base: min-height 21, radius 5, padding `2px 7px`, 12 / 500, line-height 17, −.01em, margin `0 4px`. In the month,
  one line with an ellipsis; the full title is in the tooltip and the day list.
- **All-day bar** (`.ev.allday`): owner-tint fill, owner-ink text, a 3 px `--c` edge on the left, padding-left 9. Hover
  fill + 8 %.
- **Continues past the week's edge:** `.cont-l` loses its left radius, its left margin and its edge stripe (it started
  in the week before); `.cont-r` loses its right radius and right margin.
- **Timed event in a cell** (`.ev.timed`): no fill, `--ink` text, a 7 px `--c` dot, then the start time (11 px
  `--ink3`, tabular), then the title. Hover `--fill`.
- **Preview** (Google not connected): 135° stripes, `transparent 0 5px, color-mix(--paper 55%, transparent) 5px 10px)`,
  over the event. The same stripes on week blocks. The kept answer of the last visit has no stripes: its events are real.

- **To-do** (`.ev.todo`, an `<a>`): no event, so it does not look like one: a 9 px open square (radius 3, 1.5 px `--c` line), then
  12 / 400 `--ink3` text on one line. Hover `--fill`. It comes after the events of its day and leads to its log. Phone month: a
  bar with a 1 px `--ink4` outline and no fill. It is there only when the page passes `todos` (weekly-research-log).

Phone month: every event is a thin colour bar with no words, so nothing breaks or overflows. Bars are 5 px high, radius
3, margin `0 3px`, gap 3. Timed events are solid `--c`; all-day bars are `--c` at 70 % over `--paper`. Bars ignore taps;
a tap anywhere in the day opens that day's week. "+n" is 11 px, centred at the bottom.

## 7. Right column

Three cards, gap 18, each `padding:14px 0 0` with a `.5px --sep2` line on top (no boxes). The first has neither line nor
padding, so its title stands on the calendar's own first line.

**Upcoming.** The next 7 visible events from today, at most 120 days ahead, sorted by date, then all-day first, then time.
With group-poll the open polls come first, three at most, and the list keeps its 7 lines.

- Row button: grid `28px minmax(0,1fr)`, gap 10, padding `6px 8px`, radius 8, hover `--fill`. The list has `margin 0 −8px`
  so the text lines up with the card title.
- Date stamp, left-aligned: the day number (17 / 600, line-height 19, `--ink`, −.02em, tabular) over the month (11 / 500,
  line-height 14, `--ink3`): "22 / Dec".
- Title: 13 / 500, line-height 19, −.008em, after a 7 px owner dot.
- Meta: 12 px `--ink3`, line-height 14, indented 14 to line up with the title. It begins with the weekday:
  "Mon · 09:00–10:00 · Room 101", "Tue · All day". One that runs over several days says both: "11/26 Thu → 11/28 Sat".
- Empty: "Nothing scheduled." 13 px `--ink3`.

**Calendars** (legend, title with "Click to hide" in 12 px `--ink4`). Each owner is a 24 px row (phone 44): a 9 px dot
and 13 / 500 text, gap 6, rows `gap:2px 14px` (phone no row gap). Hidden: `--ink4` text and a hollow dot
(`inset 0 0 0 1.5px --c`), `aria-pressed=false`. The choice is kept per browser (`PREF_PREFIX + "hidden"`).

**Google Calendar.** Title with a 16 px calendar-page glyph drawn in CSS (1.5 px `--ink3` outline, 5 px solid top).

| State | Body |
|---|---|
| live, or first load with a kept answer | "Connected to **Example Lab**. Changes here go straight to Google Calendar…", then **Open in Google Calendar ↗** (`.btn.ghost.small`). Until the status answers, the name is the one from the last visit |
| first load, nothing kept | "Checking the connection…" in `.muted` |
| preview | "Not connected yet." in `.muted` |
| error | the mapped error sentence and **Try again** (`.btn.ghost.small`) |

Text 12.5 px `--ink3`, line-height 1.45, the calendar's name in `--ink` 600; ids in `--mono` 11.5 px `--ink3`. The
official schedule goes in by itself, so there is no button for it.

## 8. Banner

`.banner` from the design system: a 2 px left rule, 13.5 px `--ink2`, no box.

| Mode | Rule | Text |
|---|---|---|
| preview | `--warn` | "Google Calendar isn't connected yet. Striped events are a preview of the official schedule." |
| nothing answers, nothing kept | `--warn` | "Couldn't reach the calendar." |
| opened offline, with a kept answer | `--bad` | "Couldn't reach the calendar." The kept events stay, read only |
| error | `--bad` | **Couldn't connect to Google Calendar.** + the mapped sentence |
| live | hidden | – |

**New event** pressed while the calendar is read only shakes the banner instead: `translateX(0 → −6 → 6 → 0)`, 300 ms.

## 9. Event sheet

Desktop: a centred dialog (`.dlg`), 620 px wide (`min(620px, 100vw − 32px)`; other dialogs are 560), radius 14,
`--card`, `--shadow`, padding `18px 20px`, rows gap 12. The backdrop is `rgba(0,0,0,.28)` with a 6 px blur. It opens
with `dlg-in` (.22 s `cubic-bezier(.2,.8,.2,1)`, from opacity 0, 8 px lower, scale .98).

Phone: a bottom sheet. Full width, radius `16px 16px 0 0`, max-height `calc(100dvh − 32px)`, scrolls inside
(`overscroll-behavior:none`), padding `18px 16px max(20px, --sab + 10px)` (room for the home indicator, also in the Home
Screen app). It slides up with `dlg-sheet` (.32 s, same easing, from `translateY(100%)`). Inputs are 16 px so iOS does
not zoom in on focus.

The page behind does not move while it is open, at any width (`sheetDialogs()` of `sheet.js`).

Fields, top to bottom:

0. **What you typed before. Clear** (`#ev-draft`, `.dlg-note`, 6 px closer to the title; Clear 500 `--accent`, 44 px to tap):
   only when this window was closed with something typed and not saved. After Clear the line is invisible but keeps its room, so
   nothing under it moves. **The links** of the place and the notes (`#ev-links`), only for an existing event: one to a line, the
   site and the path in 13 px `--accent` with a small ↗, 26 px high (phone 15 px, 44 px), at most six.
1. **Title** (`.fld`, 32 px high, phone 44; radius 8; `--fill`; focus `--card` with a 1 px accent ring and a 4 px
   accent glow at 22 %). Required, max 300. A **new** event starts with the cursor here. An event that is there opens without a
   cursor in any field: it is mostly opened to be read, and a cursor would bring up a phone's keyboard.
2. **Calendar** owner pills (`.seg`): 26 px high, radius 999, `--fill`, an 8 px `--c` dot, 12.5 / 500 `--ink2`, gap 6.
   Chosen: owner tint over `--card`, `--ink`, `inset 0 0 0 1.5px --c`. Focus: 3 px accent outline at 55 %. Phone gap
   `10px 8px` and 44 px tap areas. The new event's owner is the signed-in member.
3. **All day** (`.chk`, 15 px box, 13 px text; phone 18 px, 15 px text, 44 px row).
4. **Starts → Ends** (`.dt-row`).
   - Desktop: one row, `date | time | → | date | time` (`1fr 1fr auto 1fr 1fr`, gap 8). A time gets as much room as a
     date, so "02:00 PM" keeps its AM/PM next to Chrome's clock icon. The arrow is `--ink4`, 14 px, in the middle of the
     fields' 32 px.
   - Phone: two rows, "Starts" then "Ends". Each row is the word (15 px `--ink`, 3.4 em wide), the date, and the time
     (`1.75fr 1fr`). Inputs have 10 px vertical padding.
   - ≤ 340: the words go back above the fields (12 / 500 `--ink3`), columns `1.25fr 1fr`.
   - All day: the times are gone, and each date takes their column too (phone: the whole row).
   - Inputs have no built-in minimum width (`min-width:0`, `appearance:none`), because iOS Safari keeps one and spills
     into the next column. The value is left-aligned and in the middle of the field. Safari on a Mac draws it as a row of
     small fields with paddings of their own; there the input centres that row and the paddings are taken off.
   - The weekday stands beside each date, "(Wed)": behind the word on a computer, under it on a phone (12 px `--ink3`), so the
     field keeps its width.
   - **The end follows the start** and keeps the length, over midnight too (`endAfter()`): 14:00–15:00, the start goes to 23:30,
     the end to 00:30 of the next day. An end that was set by hand stays as long as it is later than the start.
   - Defaults for a new event: today, 14:00–15:00; while another week or month is on the screen, its first day. From a slot:
     that hour to the next. From a day: that date.
5. **Location** (max 500) and **Notes** (textarea, 4 rows, max 8000, `resize:vertical`, line-height 1.5).
6. **Note line** (12.5 px `--ink3`): "Added by Blair · Edited by Alex · Recurring event: changes apply to this one only."
   Hidden when empty.
7. **Error line** (13 px `--bad`, `role=alert`). Hidden when empty.
8. **Actions** (`.dlg-act`, gap 8, margin-top 4; phone 8). Buttons 28 px high, 13 px; phone 40 px, 15 px:
   - **Delete** (`.btn.danger`: `--bad` text on a 10 % `--bad` fill, pressed 24 %). The first click arms it: solid
     `--bad`, white text, "Click again to delete". The second click deletes. Opening the sheet again disarms it.
   - **Google Calendar ↗** (`.btn.ghost`, the event's `htmlLink`, new tab).
   - **Comment** (optional, only when the page passes a `chat` from the team-chat skill, and only for an existing
     event): `.btn.ghost` with a 13 px speech-bubble icon, the word, and the number of comments in `--ink3` when there
     are some. The words selected in the title or notes (or else the whole title) become the quote; the sheet closes,
     then the chat opens. Phone: the bubble and number only, padding `0 14px`, so it shares the first line.
   - spacer, **Cancel** (`.btn.ghost`), **Save** (`.btn.primary`). The window goes at the press; see below.
   - Phone: Delete, Google Calendar and Comment share the first line; Cancel and Save share the last line, each half
     wide. A new event has only Cancel and Save.

With group-poll the sheet of a new event also has a **Find a time** button (`#ev-poll`) after the title, for phones, whose
head row is full.

Validation, in the page before sending (the server checks again):

| Case | Message |
|---|---|
| empty title | "Add a title." (and the title gets focus) |
| no start date | "Pick a date." |
| end date before start | "The end date is before the start." |
| same day, end time ≤ start time | "The end time is before the start." |
| the server refused | "Couldn't save: <mapped sentence>" |

**Save and Delete show at once.** The window goes and the calendar shows the change before the server has answered. Then a word
shows for 2.2 s at the lower edge of the window ("Saved", "Deleted"; `.cal-said`: `--ink` pill, `--paper` text 13.5 px, 20 px above
the edge; `role=status`). A new event cannot be opened until Google has given it its id. When the server refuses, the change is
taken back and the window returns with what was typed and the reason in the error line. While another window is open, or when
the calendar cannot be written to any more, the reason shows at the lower edge for 8 s instead.

**Closing without saving keeps what was typed.** Cancel, ×, Esc, a press outside, and a phone that puts the site away: the same
window (a new event, or that event) opens the next time with it, and says so. A slot that is pressed the next time gives its own
day and hour. It lasts as long as the browser tab, for this member only; saving ends it, and so does Clear.

Read only (not connected, an error, or still the kept answer): the title says "Event", every field is disabled, Save and
Delete are hidden, and the note says "Read only until Google Calendar is connected." An event opened from the kept answer
can be edited as soon as the calendar has answered. The language button changes the words of an open window and none of its
fields.

The sheet closes with ×, Cancel, Escape (native `<dialog>`), a press that begins and ends outside it, and on a phone a
pull down. Once something is typed, the press outside only puts the keyboard away and the pull does nothing
(`data-keep`, set on the form's first `input`). A window that another feature filled in (`newEvent({ onCancel })`) leads back
there when it is closed without saving.

## 10. One-day list

`.dlg.day-dlg`: the long date as its title ("Wed, Nov 25"), the day's events as Upcoming rows (sorted by time; all-day
first), then its to-dos (an open square for the dot, 400 `--ink2`, "To-do · Blair" under it; a press goes to the log), and **New event on this day** (hidden when read only). It lists the calendar day, 07:00 to 07:00. It opens from
"+n more", a day header, an overlap block on a phone, and from a tap on a day while the calendar is read only.

## 11. Motion

| What | Duration | Easing | Reduced motion |
|---|---|---|---|
| Next / previous week or month: the grid slides in from that side (`translateX(±22px)`, opacity .25 → 1) | 240 ms | `cubic-bezier(.2,.8,.2,1)` | skipped |
| Dialog opens (desktop) | 220 ms | same | none (design system) |
| Bottom sheet slides up (phone) | 320 ms | same | none |
| Sync dot pulse | 1 s loop | ease-in-out | stops at opacity .6 |
| Banner shake | 300 ms | linear | – |
| "Saved" at the lower edge fades in and out | 200 ms | ease | at once |
| Segment colours | 150 ms | ease | – |
| A pressed button is shaded at once; the shade fades when it is let go | 500 ms | ease-out | – |
| Day cell hover (`hover:hover` only) | 120 ms | ease | – |
| Hour label fade near the now label | 200 ms | ease | – |

## 12. Phones: input rules

- **No zoom.** On a phone held upright, a small script in `<head>` adds `maximum-scale=1,user-scalable=no` to the
  viewport and cancels `gesturestart` (iOS ignores `user-scalable` otherwise). A phone on its side and tablets keep
  pinch zoom. The grid has `touch-action:pan-y`, so a sideways drag never pans or zooms it.
- **Swipe.** One finger, quicker than 700 ms, more than 56 px sideways, and `|dx| > 1.8 × |dy|`. Left = next, right =
  previous. A vertical scroll of the hours never changes the week.
- **Nothing springs.** The hours stop dead at both ends (`overscroll-behavior:none`), and so does the page (`still.js`).
  When the hours stand at an end, the next pull moves the page (`data-on`).
- **Keyboard (desktop).** ← and → go to the previous and next week or month, unless focus is in a field or a dialog.
- **44 px.** Every control is at least 44 px to tap. The small pill buttons keep their look and get an invisible 44 px
  `::after`.
- **No sideways scroll.** The week always fits the width (`overflow-x:hidden` on phones).

## 13. States checklist

| State | Where it shows |
|---|---|
| first load, nothing kept | sync "Syncing" with a pulsing dot, empty grid lines, "Nothing scheduled." in Upcoming, "Checking the connection…" on the card |
| first load, kept answer | the events of the last visit at once, plain, read only; sync "As of 09:12" with a pulsing dot; the card as on the last visit |
| a quiet load (polling, coming back to the tab, ‹ ›) | nothing changes on screen until its result arrives |
| live | green dot "Synced 14:20", events in owner colours |
| empty week | grid lines only; "Nothing scheduled." in Upcoming when nothing is ahead |
| not configured | orange dot, warn banner, striped official schedule, read only, a tap on a slot opens the day's list |
| nothing answers at the first load | with a kept answer: red dot "As of 09:12", bad banner "Couldn't reach the calendar.", the kept events, read only. Without one: orange dot, warn banner, an empty grid |
| error (403/404/key) | red dot, bad banner with the hint, striped official schedule, Google Calendar card with Try again |
| hover (`hover:hover` only) | blocks +8 % and lifted; cells `--fill` 60 %; rows `--fill` |
| focus | design-system ring (3 px accent at 55 %, offset 1); a focused block also lifts like hover |
| selected | segmented knob; owner pill ring |
| disabled | fields when read only |
| saved, deleted | the change at once, then "Saved" or "Deleted" at the lower edge for 2.2 s |
| refused | the change is taken back, and the window returns with what was typed and the reason |
| closed with something typed | "What you typed before. Clear" the next time |
| today | accent date circle, accent weekday, 5 % / 3 % column tint, now line and label |
| past | no special look (Google keeps them; they stay readable) |
| hidden owner | legend row `--ink4` with a hollow dot; its events are left out everywhere |
| armed delete | solid `--bad` "Click again to delete" |
| typed, not saved | a press outside or a pull down leaves the sheet open |
| more events than lines | "+n more" (desktop), "+n" (phone) |

## 14. Print

The right column, the controls, the sync note and the line with the next event are hidden; the title and the grid print as drawn.

## 15. Words in two languages

Every word stands in `cal-strings.js`, in English and Korean with the same keys. The markup carries `data-i18n` keys; what
`calendar.js` draws is drawn again on `site:lang`. The words quoted in this file are the English ones. Event times are
24-hour in both languages, and so is the sync note. The date and time **fields** of the event sheet are the browser's own and
follow its settings.

One shape for a day everywhere: the long one in titles, the short one in tight places, and no weekday only where it would say
nothing (the first cell of a month).

| | English | Korean |
|---|---|---|
| week title | "Nov 22 – 28, 2026", across months "Nov 29 – Dec 5, 2026", across years "Dec 27, 2026 – Jan 2, 2027" | "2026년 11월 22 – 28일", "2026년 11월 29일 – 12월 5일", "2026년 12월 27일 – 2027년 1월 2일" |
| month title | "November 2026" | "2026년 11월" |
| phone title | "November", "Nov – Dec"; not this year: "January 2027" | "11월", "11월 – 12월"; "2027년 1월" |
| a day in a tight place (`dayText`) | "12/22 Tue" | "12/22 (화)" |
| the 1st in the month (`dShort`) | "Dec 1" | "12월 1일" |
| the weekday beside a date field | "(Tue)" | "(화)" |
| day list, tooltip of a day header | "Tue, Dec 22" | "12월 22일 (화)" |
| date stamp | "22 / Dec" | "22 / 12월" |
| sync note | "Synced 14:20", "As of 09:12" | "동기화 14:20", "09:12 기준" |

A label in `team.json` may be a text, or `{ "en": "Team", "ko": "팀" }`.
