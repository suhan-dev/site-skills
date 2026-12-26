# The program

`tools/where.py`, Python's standard library, no build, no index: it reads the Markdown files each time. With some hundred texts an answer takes about a second.

## Why it has to count

A report's file has `## The curve` and `$$ … \label{eq:length} $$`. The page shows "2.2 The curve" and "(2)". `site/js/chapter.js` gives these numbers when it draws the text, so a member can name them and a search in the file
finds nothing. `where.py` counts by the same rules:

| | Reports | Chapters (label H1) | Notes, texts of Catch up |
|---|---|---|---|
| `##`, `###` | 1, 1.1 | H1.1, H1.1.1 | no number |
| a heading that brings its own number ("3.1 …") | then the page adds none in this text | the same | – |
| display formula with `\label` or `\tag` | (1) | (H1.1) | no number |
| … with neither | no number | no number | – |
| `\tag{H1.4}` | keeps it, and the next automatic one is H1.5 | | |
| picture alone in its paragraph, `<figure>` | Figure 1 | Figure H1.1 | no number |
| picture inside a sentence | no number | no number | – |
| anything inside a code block | nothing | nothing | nothing |

Two programs that must agree drift apart, so there are two guards: `test_where.py` holds the rules one by one, and `compare-with-page.mjs` draws every text with the page's own code and compares section numbers, heading addresses,
equation numbers and figures. The source project compared all of its 787 texts that way.

## The two languages

`report.ko.md` lies beside `report.md`. When both have the same number of headings the n-th belongs to the n-th; otherwise a heading is found by its number or by the English name in a comment behind it, `## 핵심 결과 <!-- Key results -->`
(**`bilingual-texts`**). The member may name a section in either language. `READ` decides whose text is printed, `--lang both` prints both.

## How a search ranks

1. **Withdrawn first**: a row of the guide's part 9 that holds all the words, or the number.
2. **Terms**: a term, its other names, its form in the second language.
3. **Sections**, by the share of the words they hold, then words in the title, then the whole phrase, then how often the rarest word occurs. Sections called Context, Conditions, References or Sources lose points: they name everything and explain
   nothing. At most three from one text, ten in all.
4. **Paper notes**, in a list of their own, so that a hundred notes don't bury the team's own report.

A short Latin term ("k", "Bi") counts only as a word of its own; any other word also as the beginning of a longer one. Question words and Korean endings are taken off ("손실은", "손실이" → "손실"). A word that stands in no text is looked for under the other names in `research/WORDS.md`: people type a term the way they say it. A result with half of the words is
marked `(only: …)` and shown only when no place holds more.

`--number` compares rounded values: 3.3×10⁻³ finds 3.28e-3 in the ledger, but in a text only a number with at least as many digits. It cannot see numbers inside a drawing and says so when it finds nothing.

## What the check covers

`python3 tools/where.py --check` for the guide, `--check FILE…` for any text:

- relative links: the file, and the heading behind `#`
- `[3 Result](…#result)`: whether the page still gives this heading the number 3
- addresses of the site, in links and in code marks, `#reports/…`, `#catchup/<item>`
- paths in code marks whose first folder exists in the repository
- `54 % [rod-lost]`: the row exists and the number is its value

It does not run the commands that a guide shows, and it can't tell whether a sentence is true.

## Another site

- **Other folders**: the constants at the top.
- **Another kind of text**: a kind in `KINDS`, a line in `page_at()` (path → Page) and one in `page_of()` (address → path). `counted` says whether the page gives it numbers.
- **Another list than `catchup.json`**: `study()`, `items()` and `order()` are the only places that read it.
- **A tab without texts in the repository**: a sentence in `TABS`, so that the assistant says where the content is and does not search for it.

The source's program also knew the points of the research graph, the rows of the verification table and the ledger on a branch that was not merged yet. They are left out here: each is some twenty lines, and they hang on that
site's files.
