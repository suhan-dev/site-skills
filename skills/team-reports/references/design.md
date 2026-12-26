# Design: the Reports tab

The layout, the text and the sections are the Theory tab's: `design.md` of
[`lecture-notes-reader`](../../lecture-notes-reader/references/design.md), §6. This page has what is different. Colours are tokens of
the design system.

## Layout

```
≥ 761 px
Reports                       Cooling of a rod: 258 seconds, set by its length       24–28 px, page-h
Start here: two reports …     Mar 9, 2026   draft   Alex, Blair   Print   Copy link   GitHub folder ↗
Mar 2, 2026
How long a warm rod …         An aluminium rod of 0.5 m …
Final report                  ──────────────────────────────────────────────
Cooling of a rod: …           1  The model
Mar 9, 2026                   …
Contents
1  The model
2  Result
 208 px        40 gap          76ch
```

- **Text** up to 76 characters wide, 6 more than a chapter: the tables of a report compare many columns.
- **Left column**: "Reports" with a title and, under it, 12 px `--ink4`, the date ("Final report" for the final one); 18 px below, "Contents"
  with the sections of the open report. With one report only, its contents alone.
- **Line under the title** (`.rp-meta`): 13 px / 1.5 `--ink3`, gap 4 16, wrapping. What the report states in grey, what can be pressed in
  `--accent`. Margin 26 px to the text (18 on phones).
- **Previous / Next** at the end, in the order of the list.

## Phones (≤ 760 px)

- The left column becomes one line above the title, "4 reports · Contents ›", 44 px high. Open, it shows both lists with their two small
  headings. A press on a section closes it and scrolls there.
- Title 23 px. The small links have an area of 44 px to press.

## Addresses

| Address | What opens |
|---|---|
| `#reports` | the first in the list, or the one that was open before |
| `#reports/<folder>` | this report, where it was left; at its top the first time |
| `#reports/<folder>/ko`, `/en` | this text in one language, whatever the site's; a press on EN \| KO takes it out |
| `#reports/runs…` | the second page of the tab, if the site has one |

A press on a section, an equation, a figure or a source `[2]` scrolls there and leaves the address alone. At the source stands an arrow
(↩, drawn by the CSS, 8 px of room on both sides) that leads back to the sentence and then goes away.

## States

| State | Look |
|---|---|
| Loading | "Loading" after half a second |
| Not loaded | "Couldn't load this." and **Try again**; asks again by itself when the connection is back |
| The next report takes longer | the one before stays; after 0.3 s it fades to 40 % within 0.2 s, and comes back full with the new text |
| No report | "No reports yet."; on a built site the tab is not there at all |
| No Korean version | the English text with `lang="en"`, and "Korean version to come" in the line under the title |

## Paper

- `@page report { size: A4; margin: 18mm }`, only for this pane: other pages of the site keep their own.
- Black on white, whatever the theme; figures are not turned light.
- Text 10.5 pt / 1.5, tables 9.5 pt. Headings stay with the text after them; formulas, figures, table rows, code and quotes are not cut.
- Not printed: header, footer, contents, buttons and links under the title, previous and next. Links in the text print as plain text.

![The first sheet](../screenshots/print-a4.png)
