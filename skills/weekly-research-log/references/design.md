# Design: the Research log tab

Everything needed to rebuild the tab's look without seeing the original. Values come from
`assets/site/css/records.css`, `assets/site/css/todos.css`, `assets/site/js/records.js` and `todos.js`. All values are CSS px.

Colours are tokens from [tokens.css](../../team-site-design-system/assets/tokens.css) (see
[the design system's design.md](../../team-site-design-system/references/design.md)); this file names the token and
never repeats its value. Shared pieces come from [components.css](../../team-site-design-system/assets/components.css)
(`.page-h`, `.stick`, `.btn`, `.card`, `.card-h`, `.loading`, `.no-load`, the header) and the Markdown inside a log from
[doc.css](../../team-site-design-system/assets/doc.css) (`.doc`).

## 1. Look in one paragraph

A document page, not an app: a large title with one quiet button to the week's folder, then a strip of week tabs with an
underline under the chosen week. Under it, the week with its title from the meeting notes, and one line that says whether
the week is open, closed or not started, and its dates. Then the week's to-dos by whose they are, and two columns separated
by space, not boxes: the team's meeting notes on the left, the personal logs on the right with one tab per member. Every divider is a hairline. Closed weeks carry a small
lock and show "View on GitHub" instead of "Edit on GitHub".

## 2. Breakpoints

| Width | Layout |
|---|---|
| ≥ 1101 | Two columns: team notes `minmax(0,1.15fr)`, personal logs `minmax(0,1fr)`, gap `24px 44px`. |
| 761–1100 | One column: team notes, then personal logs (gap 24). Desktop polish still applies. |
| ≤ 760 | Phone: the title a size down, 44 px targets, the week strip fades at its right edge and reaches the edges of the screen. Column gap 28. |
| ≤ 460, ≤ 374, ≤ 340 | Only the header changes (design system). The tab is the same as at 760. |

"Desktop polish" (≥ 761) is a set of small alignments: the folder button is 24 px high, the "has entries" dot sits
right after the week's name, the closing-table summary gets a `›` that turns 90° when open, and both column heads are
48 px tall so their rules line up.

## 3. Layout sketches

### 1440 × 900

```
  Research log                                               ← .page-h, clamp(26px, 2.6vw, 34px)     (GitHub folder ↗)
  ───────────────────────────────────────────────────────────────────────────────────────────────────
   ^Week 1•   ^Week 2•    Week 3•          Week 4    Week 5 … Week 10        ← ^ lock, • has entries
   Jan 5–11   Jan 12–18  Jan 19–25 · This week  Jan 26–Feb 1 …
                         ━━━━━━━━━━━━━━━━━  (2 px --ink underline)
  ───────────────────────────────────────────────────────────────────────────────────────────────────
  Week dates and closing rule ›
  Week 3 — Model vs data
  ● This week · Tue, Jan 19 – Mon, Jan 25, closes at 24:00
  ───────────────────────────────────────────────────────────────────────────────────────────────────
  To-dos  7 open · 2 done                                                            Edit on GitHub ↗
  ● Team                 ● Alex                    ● Blair                 ● Casey
  • Book the room …      • Runs at 15 and 20 W …   • Read the safety …     ✓ Order two spare …
                         ✓ Paste for the last …                            • One plot with all …
  ───────────────────────────────────────────────    ────────────────────────────────────────────
  Team notes                        Edit on GitHub ↗   ● Alex  ● Blair  ● Casey     Edit on GitHub ↗
  ───────────────────────────────────────────────    ────────────────────────────────────────────
  • Scribe: Alex                                     Done
  …  (doc.css; the first headings are left out)      …
```

### 390 × 844

```
│ Research log            (GitHub folder ↗) │  title 23 px
│ •3   Week 3 •      Week 4      Week 5 ░░  │  strip scrolls sideways, fades 32 px at the right
│      Jan 19–25 · This week                │
│ ▸ Week dates and closing rule             │
│ Week 3 — Model vs data                    │  22 px
│ ● This week · Tue, Jan 19 – Mon, Jan 25,… │
│ ───────────────────────────────────────── │
│ To-dos  7 open · 2 done   Edit on GitHub ↗│
│ ● Team                                    │  one group under the other
│ • Book the room for the midterm talk      │
│ …                                         │
│ ───────────────────────────────────────── │
│ Team notes                Edit on GitHub ↗│
│ ───────────────────────────────────────── │
│ (team.md)                                 │
│ ───────────────────────────────────────── │
│ ● Alex  ● Blair  ● Casey  Edit on GitHub ↗│  44 px rows
│ (alex.md)                                 │
```

## 4. Page head

| Part | Desktop | Phone (≤ 760) |
|---|---|---|
| `.page-head` | flex, centred, space-between, gap 16, margin-bottom 20 | the same row, margin-bottom 12 |
| `.page-h` "Research log" | `clamp(26px, 2.6vw, 34px)` / 700, line-height 1.12, −.025em | 23 px |
| `#rec-repo` (GitHub folder ↗) | `.btn.ghost`, 24 high, 10 px padding, 12 px | 30 high, 12 px padding, 13 px, invisible 44 px tap area |

The button leads to the folder of the week on the screen, and to `logs/` while that week has none. It is the only folder button.

## 5. Week strip (`.week-tabs`)

- It stands in `.stick` (design system): it stays under the header while a long log scrolls. On phones the header has two rows,
  so the strip stops at 82 px (`--bar-h` wins when the page sets it), with −16 px margins so that nothing shows beside it. A week
  picked further down starts at its first line, right under the strip (`toTop()`).
- A flex row that scrolls sideways (`overflow-x:auto; overscroll-behavior-x:none`, scrollbar hidden), `.5px --sep2` line
  under it, margin-bottom 14. It stops dead at both ends, and a wheel over it still moves the page.
- Each tab `flex:1 0 auto`, so few weeks share the width and many weeks scroll. Padding `6px 12px 9px`, centred.
  - Name (`b`): 13 / 600, −.01em, `--ink2`. Hover `--ink`.
  - Dates (`small`): "Jan 19 – Jan 25", 11 px, tabular, no wrap, `--ink3`.
  - This week: " · **This week**" after the dates in `--accent`, 600.
  - Chosen: `inset 0 -2px 0 var(--ink)` underline (.15 s), name `--ink`, dates `--ink2`.
  - No folder yet (`.empty`): name `--ink3`, 500.
  - Closed (`.locked`): a 12 px lock icon (stroke 1.6, `currentColor`) before the name, name `--ink3`. Tooltip
    "Week 2 · Tue, Jan 12 – Mon, Jan 18 · Closed".
  - Has entries (anything written in team.md or a personal log): a 6 px `--accent` dot. Desktop: 5 px after the name,
    vertically centred. Phone: top 7, right 7 of the tab.
- On open, the chosen tab is scrolled into view (16 px from the left edge, `sideStrip()`).
- Phones and desktop both fade the strip's last 32 px (`mask-image` to transparent) while more weeks are hidden on the
  right; the fade goes when the strip reaches its end (`.at-end`). Phone tabs are at least 44 px tall.

## 6. Closing table (`details.wk-table`)

- Summary: "Week dates and closing rule", 12.5 px `--ink3`, hover `--ink`. Desktop: no marker, a `›` after it (15 px)
  that rotates 90° when open (.15 s). Phone: the browser's own ▸ marker.
- The rule in one sentence: "A week runs **Tuesday to the following Monday** (Asia/Seoul). After Monday 24:00 it closes
  and is not edited. Add anything missed to this week's log." The days and the zone come from the data.
- Table: min-width `min(620px, 100%)`, tabular numbers, cells 12.5 px with `6px 14px 6px 0` padding and a `.5px --sep`
  line under each. Head `--ink3`, 600. Closed rows `--ink4` with a lock and "Closed"; this week's row `--ink`, 600, with
  "This week".

## 7. The week's head

- `.wk-top`: margin `26px 0 12px`.
- Title: "Week 3" 24 / 700, line-height 1.25, −.022em (phone 22) and the meeting's title after " — " in `--ink3`, 600.
  The title is the text after "—" (or " - ") in team.md's first heading.
- State line (`.wk-state`, 13 px `--ink2`, tabular, gap 9, margin-bottom 18): the only place with the week's dates. The rule itself
  stands in the closing table.

| State | Mark | Text |
|---|---|---|
| open (this week) | 8 px `--ok` dot | "**This week** · Tue, Jan 19 – Mon, Jan 25, closes at 24:00" |
| closed | the 12 px lock, line in `--ink3` | "**Closed** · Tue, Jan 12 – Mon, Jan 18" |
| not started | 8 px hollow circle (`inset 0 0 0 1.5px --ink4`) | "**Not started** · Tue, Jan 26 – Mon, Feb 1" |

### The to-dos (`.todo-block`)

Between the state line and the columns, only when the week has some. A `.5px --sep2` line on top, margin `22px 0 6px`, padding
`16px 0 18px`.

- Head: "To-dos" 15 / 600, "7 open · 2 done" 12.5 px `--ink3` tabular, and at the right "Edit on GitHub ↗" with the look of the
  links over the logs. The link is there only while the week is open. It leads to my own log when that holds one of the lines,
  else to `team.md`, else to the first file that does.
- Groups: `repeat(auto-fill, minmax(240px, 1fr))`, gap `14px 32px`, the team first, then the members in the order of `team.json`.
  Name 12.5 / 600 `--ink2` after a 7 px dot in the member's colour (`--ink4` for the team).
- A line: 14 px, line-height 1.45, 5 px between two. In front a 16 px mark in `--ink3`: a dot (r 2.6) for an open one, a tick (stroke
  1.7) for a done one, whose words are `--ink3` and struck through. A screen reader hears "Open:" or "Done:" (`.todo-sr`).
- Shown without Markdown marks and without the name behind it ("— Alex"); a link shows its words, `$h$` shows h.
- Inside the logs the boxes of a task list have the same two marks (a 5 px dot, a small tick; `.doc-card .doc input`).

### Beside the calendar (`#todo-card`)

A `.card` in the calendar's right column: "To-dos" with "Week 3" (12.5 / 500 `--accent`) at the right, then at most six open to-dos
of the running week, then "3 more". Each is a link of two lines: the words 13.5 / 500 `--ink`, whose it is 12 px `--ink3`, a 7 px dot in the
member's colour, padding `7px 8px 7px 23px`, radius 10, hover `--fill`. The same to-do of several members is one line with their names
and the team's grey dot; it leads to the week, the others to `#records/3/alex`. The card is hidden while nothing is open.

A to-do whose words name a day also stands on that day of the calendar; that mark is the calendar's
([design](../../shared-google-calendar/references/design.md)).

## 8. Columns

Both columns are `.doc-card`: a `.5px --sep2` line on top, no box, `min-width:0`.

- **Head** (`header` or `.person-tabs`): flex, gap 10, padding `12px 0`, `.5px --sep` under it. Desktop: 48 px tall,
  no vertical padding, so the left and right heads line up.
  - "Team notes": 15 / 600, −.015em.
  - Links (right): "Edit on GitHub ↗" (open week) or "View on GitHub ↗" (closed week), 12.5 / 500 `--accent`, padding
    `4px 8px`, radius 7, hover `--fill`. Phone: invisible 44 px tap area.
- **Member tabs** (`.person-tabs`): gap `2px 14px`, wraps. Each: 30 high (phone 44), an 8 px dot in the member's colour
  (`--gc-N` from `colorId`), 13.5 / 500 `--ink3`. Hover `--ink`. Chosen `--ink` with a .35 px stroke of the same colour,
  never a heavier weight: the names beside it would move. A member with nothing written
  `--ink4`. The signed-in member's tab is chosen first.
- **Body**: the log rendered by `md.js` inside `.doc` (doc.css: 15 px, line-height 1.7, `--ink2`; headings `--ink`;
  task lists with a dot or a tick; tables that scroll sideways; KaTeX math; images radius 10). Bottom padding 12.
- **The first heading** ("# Week 3 · 1.19 (Tue) — Model vs data", "# Alex · Week 3 (1.19)") is left out when nothing is left of it
  without the week, the date, brackets, the member's name and the week's title (`withoutHead()`). One that says more stays; desktop
  shrinks it to 19 px (line-height 1.35, −.018em) because the card already has a head.
- The text of a log can take comments of `team-chat`: `data-chat-page="log/3/alex"`, `log/3/team`.
- Numbers keep their units on one line ("28 cm", "0.5 °C"): `keepPairs()` puts no-break spaces in the text.

Empty states (`.empty-box`: padding `22px 0`, 13.5 px `--ink3`, text then a `.btn.ghost.small`):

| Case | Open week | Closed week |
|---|---|---|
| no team.md | "No file yet." + **Create from template ↗** | "No meeting notes this week." |
| team.md is only the template | "Nothing written yet." + **Start writing ↗** | "Nothing was written this week." |
| no personal file | "Alex hasn't started a log for week 4." + **Create from template ↗** | "Alex has no log for week 2." |
| personal file is only the template | "Nothing written yet." + **Start writing ↗** | "Nothing was written this week." |

"Only the template" (`isBlank()`): nothing but headings, empty bullets and boxes, "Label:" bullets, empty table rows,
comments and "> hint" quotes.

**Create from template** opens GitHub's new-file page with the folder, the file name and the template filled in
(`/new/<branch>/<dir>?filename=…&value=…`).

**Other files in this folder** (`.card.wk-extra`, margin-top 28): a list of files that are not logs and not images
(data files, sub-folders), 13.5 px, each linking to GitHub.

## 9. States checklist

| State | Where |
|---|---|
| loading | "Loading" in the body, only after half a second (`load.js`) |
| load failed | "Couldn't load this." with **Try again** in the body, no week tabs, no closing table. Opening the tab again, the button and the connection coming back ask again |
| no weeks | "No logs." |
| before week 1 | the first week with a folder is chosen, all weeks "Not started" |
| open week | green dot line, Edit links also on the to-dos, Create from template |
| closed week | locks on the tab and the line, View links, no create or write buttons, to-dos without a link |
| no to-dos in the week | no list, no card |
| not started | hollow dot line, Create from template (writing ahead is allowed) |
| after the last week | the last week is chosen |
| hover | tab names and member names to `--ink`; links get a `--fill` background. Only where there is a pointer that hovers (`@media (hover:hover)`): on a phone a pressed control would stay shaded |
| focus | the design system's ring (3 px accent at 55 %) |
| selected | 2 px `--ink` underline (week), `--ink` with a .35 px stroke (member); no change of weight |
| disabled | none; closed weeks hide actions instead of disabling them |
| today | " · This week" in the strip, bold row in the closing table |
| past | closed: `--ink3` names with a lock, `--ink4` rows in the table |

## 10. Motion

Only colour and underline changes, .15 s (`transition:box-shadow .15s` on tabs, the summary arrow's rotation). No page
animation. Reduced motion removes both transitions.

## 11. Address and language

- The week's number goes into the address (`#records/3`) so a link opens that week. `show(3)` opens it from code,
  `show(3, "alex")` with that member's log (`#records/3/alex`: the to-dos beside the calendar and the comments of `team-chat` lead there).
- The page that is there already is not drawn a second time, so nothing blinks when the tab is opened again.
- The header's EN | KO button (design system `i18n.js`) changes every word above. The markup carries its keys
  (`data-i18n="rec.gh"`); what `records.js` draws is drawn again on the `site:lang` event. The week, the member, the open
  closing table and the place on the page stay. The logs, their titles and the templates are content and do not change.
- Dates: "Jan 5" and "Tue, Jan 5" in English, "1.05" and "1월 5일 (화)" in Korean (`dShort()`, `dLong()` in
  `rec-strings.js`). Weeks: "Week 3", "3주차".
- Korean: noun phrases on controls (양식으로 만들기, GitHub에서 편집), 합니다 in sentences. The longest label on a phone is
  "GitHub에서 편집 ↗", about 120 px at 12.5 px, beside "회의 기록" (about 65 px) in a row of 288 px.
