---
name: bilingual-texts
description: Keep long texts in two languages (English original, Korean beside it) as pairs of files, check by script that both say the same, translate long texts without touching formulas, and show each reader their language. Use for notes, chapters, reports or tables that must exist in both.
---

# Bilingual texts

A site whose buttons change language is only half a bilingual site: the notes, chapters and reports have to change too. This skill
is how the source site keeps several hundred texts in English and Korean without the two drifting apart: one file beside the other, a
script that compares them on every build, a way to translate a long chapter without retyping one formula, and the rules by which
the site shows them.

![A chapter in Korean, with the formulas of the English one](../lecture-notes-reader/screenshots/reader-1440-light-ko.png)

## When to use / when not to

- Use when texts of a repository are shown in two languages: paper notes, company or topic surveys, lecture notes, reports, one-line
  notes in a table.
- Use the checker alone (`pairs.py`) for a repository that already has translations and no check.
- Not for the words of the interface (buttons, tabs, dialogs). These live in the two tables of `i18n.js`:
  [`team-site-design-system/references/language.md`](../team-site-design-system/references/language.md).
- Not for texts that members write into the site themselves (chat, polls): they stay as written.

## What you get

| File | What it is |
|---|---|
| `assets/pairs.py` | The checker, and the functions that a build script imports: five kinds of pairs (`whole`, `sections`, `report`, `lines`, `rows`), second versions whose original is gone, lost pictures, private values. |
| `assets/pairs.example.json` | Which files are pairs, and of which kind. Copy to `pairs.json` beside the repository's README. |
| `assets/translate.py` | Cuts a long text into parts with the formulas, code and figures as markers, compares each translated part block by block, and joins the parts to the second file. |
| `assets/tests/` | 25 offline tests of both scripts. |

Python 3.9 or later, standard library only.

## Steps

1. Agree on the **original**. One language is the original of every text (here English); it is changed first, the other one in the
   same pull request. Write it into the rules of the repository.
2. Copy `pairs.py` and `translate.py` into the site's `tools/`, and `pairs.example.json` to `pairs.json`. Put every folder that
   has pairs under `pairs`, with its kind: [references/pairs.md](references/pairs.md). Take out what the repository has not got.
   For another second language set `"second": "fr"`, and give it a row in `LANGUAGES` (its letters, and how it writes large numbers).
3. Name the second file after the first: `rod.md` → `rod.ko.md`, `papers.csv` → `papers.ko.csv`, a picture with words `rod.svg` →
   `rod.ko.svg`.
4. Run `python3 tools/pairs.py --missing`. Mend what it finds in files that are there; the list of missing ones is your work list.
5. Add the check to the build, so that a pull request with a wrong pair fails (`pr-checks` runs the build's `--check`):

   ```python
   from pairs import check_all
   missing += check_all(ROOT, json.loads((ROOT / "pairs.json").read_text("utf-8")))
   ```

6. Translate. Short texts in one go; chapters and long reports with `translate.py`. Words, register, order of work and what an
   assistant may not change: [references/translating.md](references/translating.md). Fill its two word tables with the words of
   your field **before** the first text, and keep them in the repository.
7. Show them. `lecture-notes-reader` does it for chapters, `team-reports` for reports, `references-library` for paper notes. For a
   view of your own, the rules are in [references/showing.md](references/showing.md).

## Rules

- **A missing translation is no fault, a wrong one is.** The build passes when there is no second file and fails when there is one
  that does not match. The site shows the original where there is no translation, and says so in three words.
- **Every number stands in both texts.** This is the check that finds most mistakes: a digit changed, a sentence left out, a row
  lost.
- **Nobody types a formula twice.** Formulas, code and figures are copied by the script.
- **Same headings, same order, same paragraphs.** The site keeps the reader's place by position when the language changes, and an
  address (`#h1-3`) has to open the same section in both.
- **A doubt about the original is written down, never repaired in the translation.** Otherwise the two texts say different things
  and nobody knows which one was meant.
- **A new text comes in both languages at once**, or the second one never comes. Who writes in one language only says so in the
  pull request, and somebody translates it.
- **The log never prints a private value.** `pairs.py` says "holds an email address", not which one: build logs are read by many.
- Names of authors, titles of papers, journals and units stay as they are.

## Configuration

`pairs.json` (all paths from the repository's root):

| Field | What it is | Default |
|---|---|---|
| `second` | the language code in the file name | `ko` |
| `pairs[].kind` | `whole`, `sections`, `report`, `lines` or `rows` | |
| `pairs[].files` | patterns of the **original** files | |
| `pairs[].skip` | file names that are no pairs | none |
| `pairs[].key`, `text`, `same` | only `rows`: the columns that name a row, the translated column, and marks that must be equal (regular expressions) | `id`, `note`, none |
| `never` | `{"what it is": "regular expression"}` of what may not stand in a second version, beside addresses, phone numbers and keys | none |

`translate.py` keeps its parts in `.translate/`: add that folder to `.gitignore`. `MOST` (16,500 characters) is the size of a part.

## Self-check before shipping

- [ ] `python3 tests/test_pairs.py` and `python3 tests/test_translate.py` pass.
- [ ] `python3 tools/pairs.py` says "every pair matches". Change one digit in a second file: it names the file and the digit.
- [ ] Rename an original: the check says that its second version has no original.
- [ ] The build's `--check` fails on both, with the same sentence.
- [ ] On the site: switch EN | KO in the middle of a long text. The same passage stays under the eye, headings, formulas and
      pictures included. Open a text without a translation in Korean: the English one stands there, with a short remark.
- [ ] In English the page never asks for a `…-ko.json` file (network panel).
- [ ] Read one translated page aloud, without the original. Where you stop, a sentence is still English in its bones.

## References

- [references/pairs.md](references/pairs.md): the five kinds, how strict each one is and why, with an example of every message.
- [references/translating.md](references/translating.md): the way to translate long technical texts with assistants, the
  word tables, register, numbers, and checking.
- [references/showing.md](references/showing.md): how the site stores, loads and shows two languages, addresses, comments, search.
- [references/decisions.md](references/decisions.md): before → after → why, with what went wrong.

Origin: the NAND Capstone 2026 Winter team site.
