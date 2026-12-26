# References tab: detailed design

Every measurement below is in `assets/site/css/refs.css` (overview) and `papers.css` (papers, surveys). Colours, the header, the
page frame, `.doc` text, `.eyebrow`, `.stick`, `.loading`, `.no-load` and buttons come from `team-site-design-system`; the row of
sub-tabs (`.th-tabs`), the text of a chapter (`.th-doc`), its contents (`.th-toc`, `.th-mtoc`) and Previous / Next (`.th-pn`) from
`lecture-notes-reader` (`theory.css`). Load order: tokens, components, doc, theory, refs, papers.

## Contents

1. [Addresses](#addresses) · 2. [Breakpoints](#breakpoints) · 3. [Sketches](#sketches) · 4. [Sub-tabs, contents, sections](#sub-tabs-contents-sections) ·
5. [Overview: facts and numbers](#overview-facts-and-numbers) · 6. [Tasks](#tasks) · 7. [Link lists and marks](#link-lists-and-marks) ·
8. [The list of papers](#the-list-of-papers) · 9. [Filters](#filters) · 10. [Search](#search) · 11. [Marks](#marks) · 12. [A note](#a-note) ·
13. [Surveys](#surveys) · 14. [Files and loading](#files-and-loading) · 15. [Where a text opens](#where-a-text-opens) ·
16. [Two languages](#two-languages) · 17. [States](#states) · 18. [Motion and dark mode](#motion-and-dark-mode)

## Addresses

| Address | Shows |
|---|---|
| `#refs` | the overview |
| `#refs/papers` | the list, with the filters and the place it was left at |
| `#refs/papers/<note id>` | one note. The id is the file name without `.md` |
| `#refs/surveys`, `#refs/surveys/<id>` | the survey opened last, one survey |
| `…/ko`, `…/en` behind a note or survey | that text in that language, whatever the site's is. A comment uses it to open the text it was made on |

The tab in the header, pressed from another tab, leads to what was open here last; pressed while References is open, to the overview.
The link keeps `href="#refs"`; `refs.js` sets the kept address on it in the capture phase of the press, before the site's router sees it.

## Breakpoints

| Width | What changes |
|---|---|
| ≥ 1101 | overview: contents 208 px beside the sections, facts in two columns, numbers four in a row |
| 761 – 1100 | overview: facts in one column, so dates and places stay on one line |
| ≤ 899 | overview: numbers two in a row (the third starts a new row without its left rule) |
| ≥ 761 | papers: the filters stand on the left (208 px, sticky at 120 px), the pickers are hidden |
| ≤ 760 | one column. Contents fold out above the text (`.th-mtoc`); three pickers above the list instead of the filters; the search on its own line, 44 px, 16 px text; the year above the title with the mark behind it |

## Sketches

### Papers, 1440

```
┌ header 52 ───────────────────────────────────────────────────────────────────────────────┐
│ Example Lab           Calendar  Research log  [References]               bell EN ☾ ○ map │
├──────────────────────────────────────────────────────────────────────────────────────────┤
│ Overview   [Papers]   Surveys                                       ← .stick, sticky at 52 │
└──────────────────────────────────────────────────────────────────────────────────────────┘
  Mine                 [Search titles, authors and notes      ]                   13 of 13
 [All]           13    ─────────────────────────────────────────────────────────────────────
  Recently opened 1    2021  What the side takes, calculated                 ← 15 px / 600
  Read            2          One line from the note, in bold there           ← 14 px, --ink2
                             B. Hart, C. Lin   Example Lab   Model           ← 12.5 px, --ink3
  Topic                ─────────────────────────────────────────────────────────────────────
 [All]           13    2014  Filling the gap
  Contact at …    3     •    …                                               ← opened: a dot
  University or …      ─────────────────────────────────────────────────────────────────────
 [All]           13    2011  The gap that is not there
  Sandmoor …      3     ✓    …                                               ← read: a tick
  ←208→ ←40→
```

### A note, 390

```
┌ header, two rows (44 + 38) ───────┐
│ Overview   [Papers]   Surveys     │  ← sticky at 82 px
├───────────────────────────────────┤
│ ‹ Papers                          │
│ Filling the gap                   │  ← 22 px (27 on a computer)
│ Ines Quill, Tolo Venn, …          │  ← 14 px: all authors, then venue · year
│ Sandmoor Institute …  Contact …   │  ← 13 px: organisation (to its survey), topics, evidence, how far read
│ Paper ↗  GitHub ↗  Copy link      │
│ Between rod and block, foil …     │  ← the text: .doc, 72ch at most
│ Context                           │
│ …                                 │
│ ‹ Previous            Next ›      │  ← in the order of the list as it was drawn
└───────────────────────────────────┘
```

## Sub-tabs, contents, sections

- `.stick` with `.th-tabs`: three links (Overview, Papers, Surveys), sticky under the header, frosted. Surveys is left out while
  the repository has none. On phones the row goes from edge to edge.
- Overview: `.refs-layout`, grid `208px minmax(0,1fr)`, gap 40 px. `.refs-toc` is sticky at 120 px and scrolls by itself when it is
  higher than the window. Entries 13.5 px, padding 6 px 10 px, `--ink3`; the one being read `--ink` with a .35 px stroke and a
  2 px rule at its left. On a computer it hangs 10 px into the margin, so the words line up with the page edge.
- The contents follow the reading: the last section whose top has passed the line 48 px under the sub-tabs, at the bottom of the
  page the last one. Once in each animation frame, and not while another part is shown.
- `.refs-sec`: 64 px apart (48 on phones); titles 24 px, the overview's own `clamp(26px,2.6vw,34px)`; `scroll-margin-top` 122 px, on phones
  136 px (82 header + 44 sub-tabs + 10).

## Overview: facts and numbers

From `site/data/problem.json` (shape in `assets/site/data/problem.example.json`). One block per language, chosen by the
header's EN | KO button; `en` is the fallback.

- `.eyebrow` (design system): 13 px / 600, `--ink3`, 6 px under it.
- `.facts`: two columns, column gap 44 px, margin-top 22 px, top rule 0.5 px `--sep2`.
- `.fact`: grid `8em minmax(0,1fr)`, gap 16 px, padding 11 px 0, bottom rule 0.5 px `--sep`.
  - `dt` (label): 13 px, `--ink3`, 1 px top padding to sit on the value's baseline.
  - `dd` (value): 14.5 px / 500, `--ink`, −0.01em.
- A fact with `kpi` becomes a row of numbers (`.prize`), not a row: margin `26px 0 24px`.
  - Its label (`.prize-l`): 13 px, `--ink3`, 2 px under it.
  - `.kpis`: four columns, padding 12 px 0 14 px, rules above and below (0.5 px `--sep2`).
  - `.kpi`: padding 0 22 px, left rule 0.5 px `--sep` (none on the first, which also has no left padding).
  - `.kpi-l`: 12.5 px / 500, `--ink3`. `.kpi-v`: baseline flex, gap 5 px, tabular, no wrapping.
  - The figure (`b`): 34 px / 600 / 1.15 / −0.03em, `--ink`. The unit (`small`): 14 px / 500, `--ink3`.
- Background (`.doc p`) and premises (`h3` + `ul`) use the design system's `.doc`.
- 761 – 1100: one fact column. ≤ 899: numbers two in a row, 16 px between rows, the third has no left rule.
  ≤ 760: fact label column 6.5em, gap 12 px; numbers padding 0 16 px, figure 28 px.

## Tasks

- `.steps`: an `ol` without markers, top rule 0.5 px `--sep2`.
- `.step`: grid `190px minmax(0,1fr)`, gap 28 px, padding 15 px 0, bottom rule 0.5 px `--sep`.
  - `.no` ("Task 1"): 12 px / 600, `--accent`, tabular.
  - The name (`b`): 17 px / 600 / 1.3 / −0.018em.
  - The question (`p`): 14.5 px / 1.65, `--ink2`, max 70ch.
- Phones: one column, gap 4 px, padding 13 px 0.
- The grading line (`grading`) is the section's lead.

## Link lists and marks

A README section is a link list when every non-empty line after an optional lead sentence is
`- [Name](url) — description`. Anything else in the section (a plain bullet, a paragraph after the list) makes the whole
section Markdown, so nothing is ever dropped.

- `.links`: top rule 0.5 px `--sep2`.
- `.link-row` (the whole row is the link, opens in a new tab): grid `minmax(0,1fr) auto`, column gap 28 px, row gap 2 px,
  padding 12 px 0, bottom rule 0.5 px `--sep`, `--ink2`, 13.5 px / 1.55, no underline (also on hover).
  - Title (`b`): 15 px / 600 / −0.015em, `--ink`. Hover: `--accent`.
  - Description (`.d`): plain text (no Markdown, no math).
  - Host (`.u`, `www.` removed): right column, first row, 12 px, `--ink4`, 2 px top padding, no wrapping.
- The mark (`.tag`) after the title: 11.5 px / 600, 8 px left margin, raised 1 px.
  - `(unverified)` → **Unverified** in `--warn` (`.tag.guess`). The source's older word `(inferred)` reads the same.
  - `(verified)` → **Verified** in `--ok` (`.tag.ok`).
  - The mark is removed from the description text.
  - No mark → no tag. `build_refs.py --check` fails on such a line, so it does not reach the site.
- Phones: one column; the host moves under the description.
- Text sections: rendered by `md.js` (marked + KaTeX) into `.doc`. Images point at the site's copy (`/repo/references/…`);
  links to a note or a survey open in the tab (`refsLink()`), those that the site has a place for go there (`place`), others to the
  file on GitHub. A formula wider than the column scrolls sideways inside its own box
  (`doc.css`); the page itself never scrolls sideways (checked at 320 px with the demo's display formula).

## The list of papers

One row for each paper of `papers.csv`, and one for each paper that has only a note. Newest first.

- `.pp-row`: grid `44px minmax(0,1fr)`, gap 12 px, padding 14 px 0 15 px, a hairline under it. Year 12.5 px, `--ink4`; title 15 px / 600;
  the line 14 px, `--ink2`, 78ch at most; the facts 12.5 px, `--ink3`, with 14 px between them: authors (two and "et al." from four on), venue,
  organisations, evidence, how far it was read when that is not "in full", who has read it.
- The title opens the note. A paper without a note opens the DOI in a new tab, with ↗.
- `content-visibility:auto` with a guessed height of 96 px: several hundred rows are drawn when they come near the window.
- The line comes from the note's bold line, for a paper without a note from the `note` column.

## Filters

- Three groups: **Mine** (Recently opened, Read), **Topic** (order of `words.json`), **University or company** (`orgs`). One choice in each,
  all three together with the search. A group appears only when there is something to choose.
- Each option has the number of papers it would leave with the other choices as they are; an option with 0 is disabled, not hidden.
- Computer: `button` with `aria-pressed`, the chosen one `--ink` with a stroke. Phone: three `select` laid invisibly over their words, so
  the phone's own list opens.
- Choosing scrolls up only when the list begins above the window.

## Search

- Every word typed has to be found, in any order. First come the papers where the line one sees holds all of them (title, authors, venue,
  year, DOI, line, topics in both languages, organisations, readers), then those that have some only inside the note. These rows show the
  words around the first hit (60 characters before, 100 after), the hit in bold.
- The first letter fetches `notes.json` (in Korean `notes-ko.json` too, and the search looks into both). Until it is here the list answers
  from the lines.
- When it did not come and nothing else was found, the place says "Couldn't load this." with "Try again". "No matching papers." is
  said only when the notes were looked into.

## Marks

Under the year, in room that is empty otherwise; on phones behind it. A tick (14 px, stroke 1.7, `--ink3`) for a paper ticked in Catch up, a
dot (5 px, `--ink4`) for one that was opened in this browser. The tick wins. Both have a name for screen readers and a tooltip.
The event `site:ticks` draws them anew without touching the rows.

## A note

- `.pp-head`: way back, title (`.page-h`, 27 px / 1.24), authors and venue 14 px, two rows of small facts and links 13 px. The organisation is a
  link when it has a survey. "Notes on this paper" appears when there are several, told apart by the last words of the file name.
- The text is `.doc.th-doc`, 72ch at most, rendered like a chapter without section numbers. The seven lines of Context are an ordinary list here.
- Previous and Next follow the list as it was when it was drawn, with its filters, and skip papers without a note.
- Copy link gives the whole address, because an installed app has no address bar.

## Surveys

`references/surveys/<id>.md`, laid out like a report: contents on the left (all surveys, then the sections of this one), section numbers, 76ch.
Under the title of a survey with an `org` or a `topic` stands "Papers: n", which opens the list with that one filter. On phones both lists fold out above
the text.

## Files and loading

| File | When |
|---|---|
| `refs.json` | when the tab is opened, or before that by `warm()` |
| `notes/<id>.json`, `surveys/<id>.json` | when that one text is opened. In Korean the English one too: its headings give the ids |
| `notes.json` | the first letter of a search, or when a small file did not come |
| `refs-ko.json`, `notes-ko.json`, `notes-ko/`, `surveys-ko/` | only while the site is in Korean, or an address ends in `/ko` |

The title, the authors and the links stand on the page in the same moment as the press; "Loading" comes after half a second. A failed ask is
forgotten: the button, the next opening and the returning connection ask again (`load.js`).

## Where a text opens

`text-place.js` keeps the last 30 texts in this browser, by section, block and how far into it. A note opened again starts there, also in the
other language and after a reload. The first time, and after one was read to its end, it starts at the top. A link that names a heading, or a
comment, goes before both. The site's `places.js` keeps the place of the whole tab while another tab is open.

## Two languages

A note, a survey or the README is one file for each language. The Korean headings get the ids of the English ones by their place in the row, so an
address with a heading works in both, and the lint refuses twins with other headings, numbers or links. What has no Korean text shows the English one
and the line "Not translated into Korean yet." Papers keep their title and authors as printed. A change of language keeps the row or the paragraph at
the reading line (a quarter down the free window), the search and the filters.

## States

| State | What shows |
|---|---|
| A file is on its way | nothing for half a second, then "Loading" |
| It did not come, or a sign-in page came in its place | "Couldn't load this." and "Try again", in the place of that text only |
| No `problem.json` (404, or `overviewUrl: null`) | no "At a glance" and no Tasks |
| No `surveys/`, no notes | no Surveys; Papers with the rows of `papers.csv` |
| An unknown note in the address | the list |
| Nothing matches | "No matching papers.", and 0 of n |
| No `reading` | no ticks; "Read" shows 0 and is disabled |
| Hover, focus | title `--accent`, only with a pointer that hovers; the search a 1 px accent ring with a 4 px halo; all else the design system's focus ring |

## Motion and dark mode

A jump in the contents scrolls smoothly, with `prefers-reduced-motion` at once. Nothing else moves. Every colour is a token, so dark mode needs no
rule here.
