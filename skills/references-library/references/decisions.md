# References tab: decisions

Why the tab looks and works the way it does. Each entry is a before → after pair. The first group comes from the source
site's history (commit ids are from the private source repository); the second lists what changed when the tab became
this skill.

## From the source site

### Cards → hairline rows (23b4244)

- **Before:** links were a grid of white cards (`minmax(290px,1fr)`, 16 px radius, shadow, lift on hover); facts were
  boxed tiles (`minmax(210px,1fr)`); tasks were boxed cards; the contents column used grey pill highlights.
- **After:** every list is rows separated by 0.5 px rules: link rows with the host on the right, label · value fact
  rows, task rows with the number and name on the left, and a 2 px rule beside the contents entry being read.
- **Why:** boxes made a long page of mostly text look busy and pushed the eye from box to box. Rules keep one reading
  line and match the rest of the site.

### One "group" for every paper (f8aa765 → this skill)

- **Before:** the CSV had a `step` column; only values that matched `Step 0` … `Step 6` got a filter, the rest went
  to Other; the filter labels were rebuilt from a fixed list.
- **After:** any text in `group` is a topic; topics sort naturally with Other last, or in the order you pass.
- **Why:** a team's topics are not always numbered steps. `step` still works for old files.

### Phone jump row, and what took its place (853406c → 3f9de24)

- **Before:** on phones the contents column was simply hidden; the only way to the reading list was a long scroll. Then a row of
  four jumps (Overview · Tasks · Links · Papers) stuck under the header.
- **After:** the reading list became a part of its own, so the row holds the three parts of the tab, Overview, Papers and Surveys, on
  every width. The contents of the overview fold out above the text on phones.
- **Why** *(inferred)*: with a note for each paper the list is what people come for, and it needs an address, filters and the whole width.

### A page for every note (3f9de24)

- **Before:** the site showed the rows of `papers.csv`. The notes were Markdown files that one opened on GitHub.
- **After:** `#refs/papers/<note id>`. The list has one line on each paper, topics and organisations to choose from, and a search that looks
  inside the notes and shows the words around the hit. `notes.csv` holds what a filter needs (topic, evidence, how far read,
  organisation), so nobody has to parse a text for it.
- **Why** *(inferred)*: some two hundred notes came at once. A list of titles does not say which of them answers a question.

### Korean in files of its own (35093b9)

- **Before:** the frame was Korean, the notes, surveys and lines of the list English.
- **After:** `<name>.ko.md` beside each text, `papers.ko.csv` for the lines, and data files of their own (`refs-ko.json`, `notes-ko.json`). The
  Korean headings get the ids of the English ones.
- **Why:** the tab reads in one language. A page in English never loads the Korean texts, and an address or a comment on a section leads
  there in both.

### One small file for each note (2ff5db1)

- **Before:** the first press on a paper showed nothing until all 351 notes were there: 1.3 MB, in Korean 2.7 MB.
- **After:** the title, the authors and the links are there at once, and only this note is fetched. The build writes every text once more as a
  file of its own. The big files stay for the search and help out when a small one does not come. After half a second of waiting the
  place says "Loading".
- **Why** *(inferred)*: a press that shows nothing gets pressed again.

### Back to the paper that was open, at its line (2ff5db1)

- **Before:** "References" in the header always opened the overview, and a note always its top.
- **After:** pressed from another tab it opens the paper, survey or list that was open, at its place; pressed again, the overview. A text opened
  again starts where it was left (the last 30, in this browser). The first opening, and one that was read to its end, starts at the top. A
  comment or a heading in the address still wins.
- **Why** *(inferred)*: one leaves a long note to look something up and comes back. `#refs` in a link still means the overview, so nothing that
  was shared changes its meaning.

### A tick, a dot, two filters (2ff5db1)

- **Before:** nothing in a list of several hundred rows said which ones one knew.
- **After:** a small tick for a paper ticked in Catch up, a dot for one that was opened here, and the filters "Recently opened" (the newest 50) and
  "Read".
- **Why** *(inferred)*: one looks for a paper again more often than for a new one. Opening is not reading, so the two marks differ.

### What did not come says so (c7ce987)

- **Before:** one lost connection made the tab say "No matching papers", and it stayed like that until a reload.
- **After:** "Couldn't load this." with "Try again". A failed ask is forgotten, so the next opening, the button or the returning
  connection asks again. A sign-in page or an error in place of the data counts as failed. A search that cannot look into the notes says so too.
- **Why** *(inferred)*: an empty list is an answer, and here it was a wrong one.

### Copy link (2f3c229)

- **Before:** the address of a note could be shared from the address bar only.
- **After:** "Copy link" in the small line under the title of a note and a survey.
- **Why:** the site installed as an app has no address bar.

### Tasks before dates (27ecdfb)

- **Before:** the overview began with dates and prizes.
- **After:** the tasks come first, the prizes are one line of text.
- **Why:** what one looks for comes first. In this skill the facts still stand above the tasks, because the example has few of them; the order is
  that of the code in `refs.js` and easy to change.

### Pressing moves nothing (73ca1cd, 1262c59)

- **Before:** what is selected got a heavier weight, so the words beside it moved; the page twitched when the scrollbar came and went, and a tab
  opened at the scroll position of the one before.
- **After:** a hairline stroke of the same colour; room for the scrollbar on every page; a place for each tab, set in the same step as the panes.
- **Why:** a heavier word is wider; with a stroke it keeps its width.

### Contents follow the reading, desktop polish (f4f56e2)

- **Before:** the contents marked only the entry you clicked; section titles were as large as the page title; the
  topic filters were a row of buttons beside the search.
- **After:** the contents mark the section being read as you scroll; the contents text lines up with the page edge and
  the marker hangs in the margin; one large page title and 24 px section titles; prose at 68ch; the filters became a
  strip of tabs on the list's top rule, under the search and count.
- **Why:** a clicked mark is wrong as soon as you scroll. The new type scale shows one page with parts, not many pages.

### One tracker for both places (72b589e)

- **Before:** two scroll handlers: one for the contents (line 48 px under the header) and one for the jump row (24 px
  under the row, by entry). They could disagree at a section boundary.
- **After:** one function finds the current section and marks it in both; the jump row marks the last of its entries at
  or before that section.
- **Why:** one rule, one answer; half the scroll work. The jump row has gone since; the tracker is the same.

## Changes made for this skill

| Before (source) | After (skill) | Why |
|---|---|---|
| `(unverified)` showed as "Inferred" | Shows as "Unverified" | The mark should say what the file says. `(inferred)` still reads as a guess. |
| Marks also in the team's own language, hard-coded | The file holds English marks only, `(verified)` and `(unverified)`; the page shows them in the reader's language | Keeps the parser and the lint in step (they share one pattern; a test checks it), and the file has one spelling. |
| A list for the build sorted by file path, so `…-sleeve-tables.md` came before `…-sleeve.md` | Sorted by the name without `.md` | The second note on a paper opened first and gave the list its line. |
| Which row came back after a change of language was measured once | Put back a second time, two frames later | Rows far from the window have a guessed height until they are laid out, so the kept row jumped. |
| Paper codes in the titles of notes, a table of comparisons, an old plan folded into the overview | Left out | They belonged to one project. |
| Three lists of read marks to wire by hand | `reading`: the object that `createCatchup()` returns | One line in the app, and the tab works without it. |
| English words only, with a function to hand in another table | English and Korean side by side in `refs-strings.js`, added to `i18n.js` | One button in the header changes the whole site; a missing word is seen in review and by the test. |
| The place on the page moved when the language changed | The row at the reading line is held | Korean and English texts have different heights. |
| The chosen filter, jump and contents entry in a heavier weight | The same weight with a .35 px stroke | A heavier word is wider, so the words beside it moved. |
| Two advisors' names hard-coded and shown bold | `highlight: { names, label }` | Every team has different people to point out, or none. |
| Overview and Tasks always drawn | Optional: no `problem.json` (or `overviewUrl: null`) leaves them out, with their contents and jump entries | Not every team has a brief worth a page. |
| Project-specific eyebrow and titles in the code | `eyebrow` and `title` in `problem.json`; section words in `refs-strings.js` | Nothing about one project in the code. |
| Search box 15 px on phones | 16 px | iOS zooms the page in when a smaller text field gets focus. |
| Only `.gitignore` kept PDFs out (`*.pdf`, lower case); marks and DOIs were checked by eye | `build_refs.py --check`: PDF files under `references/` in any case, links to `.pdf`, DOI written as a URL, rows with no DOI and no URL, years, unmarked links; `.gitignore` uses `*.[pP][dD][fF]` | Git matches ignore patterns case-sensitively on Linux, and a reviewer misses a missing mark. The check runs in the build, so it fails before the site ships. |
| Header height fixed at 82 px in the phone rules | `--bar-h` (82 px when it is not set) | Other headers have other heights. |
| A language-change event with the site's own name | `site:lang` | The design system's name. |

## Rejected

- **Showing a link's description as Markdown:** a link row is one plain line; Markdown and math belong in text
  sections.
- **Uploading PDFs to a private bucket:** still copying; the DOI is the stable link and every member can reach the
  publisher through the library.
- **Pictures of a paper's figures in its note:** the same copyright. The note says what a figure shows and gives its number; the
  values taken from it say "by eye".
- **Ticking a note as read when it was opened, or by scrolling to its end** *(inferred)*: a tick is something a person says. It is made in Catch up.
- **A filter for each reader (`read_by`)** *(inferred)*: a row says who has read it; on phones there is room for three pickers.

Reasons marked *(inferred)* are not written in the source's history; they were read from how the code works.
