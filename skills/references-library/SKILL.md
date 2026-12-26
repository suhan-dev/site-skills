---
name: references-library
description: Add a References tab to a team site - a page for each paper note, topic filters, a search that looks inside the notes, surveys, link lists with verified marks, a reading list from papers.csv, read marks, English and Korean. All kept as files in the repository and checked by a lint.
---

# References library

One place for what a team reads. Everything is a file in `references/`: links in `README.md`, the reading list in
`papers.csv`, one Markdown note for each paper that somebody has read in `notes/`, longer texts over many papers in
`surveys/`. A build step turns them into JSON and a lint says what is missing. The site's **References** tab shows them in
three parts:

- **Overview:** the project at a glance (optional), and the link lists with **Verified** or **Unverified** on every link.
- **Papers:** the list with its line on each paper, filters by topic and by university or company, a search that looks
  inside the notes, marks for what one has read or opened, and a page of its own for every note (`#refs/papers/<note id>`).
- **Surveys:** what one group has done, or what is known on one question, laid out like a report.

| The papers | A note | The note in Korean |
|---|---|---|
| ![the list](screenshots/list-1440-light.png) | ![a note](screenshots/note-1440-light.png) | ![Korean, dark](screenshots/note-ko-1440-dark.png) |

More: [a search inside the notes](screenshots/search-1440-dark.png) · [overview and link lists](screenshots/overview-1440-light.png) ·
[the list on a phone](screenshots/list-390-light.png) · [a note on a phone, dark](screenshots/note-390-dark.png) ·
[a survey on a phone](screenshots/survey-390-light.png).

## When to use / when not to

- Use for a team that reads papers for one project and wants to find again what it has read: a lab group, a course
  project, a thesis with a co-worker. It has carried several hundred notes on the first site.
- Use with a GitHub repository and a site built from it (`team-site-setup`). Nobody needs a database.
- Links and a reading list alone work without notes: leave `notes/` empty, and the tab shows Overview and Papers.
- Not a reference manager: no BibTeX, no PDF store, no library per user.
- Whether each DOI belongs to the title beside it is asked at Crossref and DataCite by `check_dois.py` of `checked-research`.
- It is one of three skills that read the same notes; see [One notes folder](#one-notes-folder-three-skills).

## What you get

| Path in `assets/` | What it is |
|---|---|
| `build_refs.py` | the build step: `refs.json` (the list), `refs-ko.json`, `notes.json` and `notes-ko.json` (all texts, for the search), and every text once more as a small file (`notes/<id>.json`, `surveys/<id>.json`, `…-ko/`). `check_refs()` is the lint. Standard library only |
| `site/js/refs.js` | `createRefs(ctx)` → `{ show(part, id, only), warm }`: the three parts, the overview, the contents that follow the reading |
| `site/js/papers.js` | the list, the filters, the search, the marks, a note, a survey; also `refsLink()`, `paperUrl()`, `surveyUrl()` |
| `site/js/refs-strings.js`, `refs-util.js` | every word in English and Korean; `$`, `$$`, `esc`, `keepPairs` (a number stays with its unit) |
| `site/js/md.js` | Markdown → HTML with marked and KaTeX. One file for the whole site: it also serves `weekly-research-log` and `lecture-notes-reader` |
| `site/css/refs.css`, `papers.css`, `site/refs.html` | the styles of the overview, those of papers and surveys, the pane's markup |
| `site/data/problem.example.json` | the optional overview: facts, a row of numbers, background, tasks, one block for each language |
| `references/` | templates: `README.md`, `papers.csv`, `notes.csv`, `words.json`, `HOW-WE-SEARCHED.md`, `notes/README.md`, `notes/_template.md`, `notes/_template.ko.md` |
| `tools/test_refs.py` | 80 offline checks of the build and the lint (fewer in a project: those of the demo stay here) |
| `tools/test-refs.mjs` | 35 offline checks of the link lists, the marks, the words of both languages |
| `demo/` | the tab with an invented project, "Heat flow in a rod": 7 notes (4 of them also in Korean), 2 surveys, a reading list; `demo/test-papers.mjs`, 89 checks in a browser |
| `fetch-vendor.sh` | marked 15.0.12 and KaTeX 0.16.22 (MIT) from npm. Do not commit what it downloads |

From other skills, not copied here: `chapter.js`, `text-place.js`, `theory-strings.js` and `theory.css` of
`lecture-notes-reader` (the text styles of a chapter, the way back to a line); `load.js`, `link.js`, `i18n.js`, `theme.js`,
`places.js` of `team-site-design-system`; `pairs.py` of `bilingual-texts` (notes and surveys only).

## Steps

1. Have the base: `team-site-setup`, `team-site-design-system`, `lecture-notes-reader` (its files for the text) and
   `bilingual-texts` (`pairs.py`), and the repository rules of `team-project-playbook`.
2. Ask the user for: the topics of the papers in the order the list shall show them, with their Korean names; whether they
   want the overview and its facts; names to show in bold in author lists, exactly as printed. Never guess names.
3. Copy `references/` to `references/`, `build_refs.py` and `pairs.py` beside `build.py`, `tools/` to `tools/`, `site/js/*` and
   `site/css/*` into the site, `site/data/problem.example.json` to `site/data/problem.json` only if they want the overview.
4. Fill `{{PROJECT_TITLE}}` and the topics in `references/words.json`. A project with `research-graph` deletes `words.json`:
   the words of `research/map/config.json` serve both.
5. Keep PDFs out of git: `*.[pP][dD][fF]` in `.gitignore` (git matches `*.pdf` with its case on Linux).
6. Wire the build:

   ```python
   from build_refs import refs, refs_ko, texts, texts_ko, write_texts, check_refs, note_list
   STEPS |= {"refs": refs, "refs-ko": refs_ko, "notes": texts, "notes-ko": texts_ko}
   IMAGE_DIRS = [ROOT / "references"]
   # in main(), after the steps:  write_texts(DIST / "data")
   # in check():  problems = check_refs(); print them and exit 1 if there are any
   # with catch-up or research-graph the step "refs" marks the notes first:
   #   def refs_marked(): rf = refs(); mark_ticks(note_list(rf)); mark_map(mp, note_list(rf), reports); return rf
   ```

   Then `bash fetch-vendor.sh site`, and `site/vendor/` in `.gitignore`.
7. Paste `site/refs.html` into the page. Load `theory.css`, `refs.css`, `papers.css` in this order after the design system's
   files. Start the tab:

   ```js
   import { createRefs } from "./refs.js";
   const refs = createRefs({
     team,                                                      // team.json: repo "owner/name", branch
     highlight: { names: ["R. Hollis"], label: "our advisor" }, // or leave out
     overviewUrl: "/data/problem.json",                         // null: no overview
     reading: catchup,                                          // what createCatchup() returned (skill catch-up), or leave out
     place: (path) => null,                                     // path of a repository file → its address on this site
   });
   // "#refs", "#refs/papers", "#refs/papers/<note>[/ko|/en]", "#refs/surveys/<survey>":
   //   const [, part, id, only] = location.hash.slice(1).split("/").map(decodeURIComponent); refs.show(part, id, only);
   ```

   Use the design system's `createPlaces(["refs"])` for the tab, so that it opens where it was left. The demo's
   `demo.js` shows the whole router.
8. Run the tests: `python3 tools/test_refs.py` (`✓ 80 passed, 0 failed` in this library), `node tools/test-refs.mjs`
   (`✓ 35 passed`), and in this library `node demo/test-papers.mjs` (`✓ 89 passed`, one to two minutes).
9. `python3 build_refs.py --check` → `references: ok`. Write the first note with the user from `notes/_template.md`. A link gets
   `(verified)` only after somebody has opened it and checked what the line claims.
10. Take the screenshots and run the self-check.

## A paper note

One paper, one file, `references/notes/<year>-<first author>-<word>.md`. A second note on the same paper adds a word.

```markdown
# Filling the gap
Ines Quill, Tolo Venn, … · Proceedings of the Rod Society 21 · 2014 · [DOI 10.0000/prs.2014.21](https://doi.org/10.0000/prs.2014.21)
**Between rod and block, foil brings the temperature step down to 1/2 and heat grease to 1/4, …**
## Context                       seven fixed lines: who, the problem then, what they knew, tried, found, what came next, in our work
## What they did                 when it helps
## Numbers and conditions        a table; a value taken from a curve says "by eye"
## What it means for our work    the closing part: what we take from it and do with it
## Limits
*Reading: full text. Figures: all seen.*
```

- The title and the line under it stand on the page above the text; the site finds the paper in `papers.csv` by the DOI.
- The bold line is the line of the list. The words stay your own: no sentence and no figure is copied. A figure is
  described, with its number in the paper, and the DOI leads to it.
- **"What it means for our work" is required**, also when the answer is "nothing": it is what a colleague looks for, and what
  keeps a note from being a summary.
- The last line says how far it was read. A number that stands only in an abstract does not go into a report.
- Korean: `<name>.ko.md` beside it, from `_template.ko.md`. The title and the line under it stay as they are; headings, numbers
  and links are the same ones in the same order. The headings show their English name in a comment, `## 맥락 <!-- Context -->`.

Its line in `references/notes.csv` is `file,topic,evidence,read,org`. Several topics in one cell are separated by `;`; the
first one is the paper's place in Catch up.

## One notes folder, three skills

| | `references-library` | `catch-up` | `research-graph` |
|---|---|---|---|
| reads | `references/notes/<id>.md`, `notes.csv` | the same (`"notes"` in `research/catchup.json` names another folder) | the same |
| shows a note | `#refs/papers/<id>`, on its own page | `#catchup/note-<id>`, beside the guide | a point, `#map/graph/<id>`, whose card opens `#refs/papers/<id>` |
| topics | `words.json`, or `research/map/config.json` | a topic of the list names topics of `notes.csv` (`"notes": ["…"]`) and holds all their papers | `research/map/config.json` |
| adds to the list here | | `mark_ticks()`: a note ticked under another name; the ticks come from `createCatchup().mine()` | `mark_map()`: "On the map" on a note's page |

The id is the file name without `.md`, everywhere. It is an address, the name of a tick and a point of the graph, so a note
is never renamed. A paper ticked in Catch up has a small tick in the list here; reading a note here ticks nothing, because
opening is not reading.

## Rules

- No PDF in the repository, no copied sentence, no picture of a figure. Link the DOI. The lint refuses a PDF in any case
  (`.PDF`), a link to one, and a DOI written as an address.
- A guess is marked as a guess: every link of a link list ends in `(verified)` or `(unverified)`.
- Opening a note waits for that note only. `notes.json` is for the search, and it helps out when a small file does not come.
- What did not come never looks like an empty list. "Couldn't load this." stands there with "Try again", and a search that could not
  look into the notes says so instead of "No matching papers."
- Nothing jumps. A mark stands in room that is there already, the chosen filter gets a stroke and not a heavier weight, a
  change of language keeps the line that is being read.
- Where a text opens: a link to a heading or a comment first, then the line where it was left, else its top. One that was
  read to its end starts at the top again.
- "Recently opened" is kept in this browser (50 papers, `site_recent`) and is nobody else's business.

## Configuration

| Name | Where | Meaning |
|---|---|---|
| `{{PROJECT_TITLE}}` | `references/README.md`, `problem.json` | the project's title |
| `{{TOPIC_1_EN}}` … | `references/words.json` | the topics, in the order of the filters, in both languages |
| `evidence`, `read`, `orgs`, `surveys`, `never` | `words.json` | kinds of evidence; how far a paper was read; organisations in their order; surveys in their order, each with its `org` or `topic`; words that must not stand anywhere |
| `{{SITE_NAME}}`, `{{START_DATE}}`, `{{END_DATE}}`, `{{WEEK_START}}` | `problem.json` | the facts of the overview |
| `dataUrl`, `base`, `mapUrl` | `createRefs` | `/data`, `/repo/` (pictures), `#map/graph` |
| `overviewUrl` | `createRefs` | `/data/problem.json`; `null` for none, needed on a server that answers a missing file with the page of the site |
| `highlight`, `reading`, `place` | `createRefs` | names in bold; what one has read; where a file outside `references/` opens on this site |
| `pane`, `tab`, `lang` | `createRefs` | the pane (`#pane-refs`), the tab's link in the header, the language (the header's button) |
| `--bar-h` | CSS | the height of the header where it is not the design system's (82 px on phones) |

Columns of `papers.csv`: `group,title,authors,year,venue,doi,url,read_by,note`. `title` is required, and `doi` (bare, `10.…`) or `url`.
`group` is one of the topics; `note` is the paper's line as long as it has no note file. `papers.ko.csv` holds the lines in Korean.

## Self-check before shipping

- [ ] The three tests pass; `python3 build_refs.py --check` says `references: ok`.
- [ ] 320, 390, 768, 1024, 1440, light and dark, English and Korean: no sideways scroll of the page.
- [ ] Press a paper with the network slowed down: the title is there at once, "Loading" only after half a second. The network
      panel shows one small file, not `notes.json`.
- [ ] Block `/data/` and open the tab: "Couldn't load this." with a button. Unblock it: the button and the returning
      connection both bring the list.
- [ ] Search a word that stands only inside a note: the row shows the words around it.
- [ ] Scroll into a note, press another tab, press References: the same note at the same line. Press References again: the overview.
- [ ] EN | KO inside a note: the same section stays under the eyes. A note without Korean says so and stays in English.
- [ ] No PDF in `git ls-files`. In this library: `bash tools/privacy-scan.sh` prints only ✓.

The demo links its neighbours by relative path, so serve the **repository root**:

```bash
bash skills/references-library/assets/fetch-vendor.sh        # once: marked and KaTeX into the demo (git-ignored)
python3 -m http.server 8123 --bind 127.0.0.1
# http://127.0.0.1:8123/skills/references-library/assets/demo/   ?q=grease  search · ?f=…  topic
# after editing demo/references: python3 build_refs.py --root demo --out demo/data
```

Not included here: comments on a note (`team-chat`; the page carries the `data-chat-*` marks it needs) and the numbering
("P1 ·") and the folded old plan that the first site had.

## References

- [references/design.md](references/design.md): measurements, states, breakpoints, and what each part does.
- [references/decisions.md](references/decisions.md): before → after → why, with what went wrong on the first site.
- Origin: the References tab of a private team site, generalised (2026).
- [team-site-design-system/references/mobile.md](../team-site-design-system/references/mobile.md): the phone rules.
