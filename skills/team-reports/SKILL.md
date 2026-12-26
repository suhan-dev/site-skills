---
name: team-reports
description: Add a Reports tab that shows every report folder of the repository with numbered sections, equations and figures, contents, English and Korean versions, copy link and clean A4 print. Use when a team wants its results read, discussed and printed on the site.
---

# Team reports

A report is one folder with one Markdown file. The tab lists them, numbers their sections, equations and figures, shows the Korean
version on a Korean page, keeps the reader's place, and prints one report on A4 without the site around it. Nobody uploads anything: a
merged pull request publishes a report.

![A report, light](screenshots/report-1440-light.png)

## When to use / when not to

- Use when a team writes up results every week or two and wants them read, commented on and printed from one place.
- Use for a final report that grows in the repository.
- Not for lecture notes with parts and chapters: `lecture-notes-reader`. Not for the weekly diary: `weekly-research-log`. Not for a
  guided way through all of them: `catch-up` leads from item to item and opens these reports.

## What you get

| File | What it is |
|---|---|
| `assets/build_reports.py` | `report/` → the lists `data/reports.json` and `data/reports-ko.json`, one file for each text (`data/reports/<id>.json`, `data/reports-ko/<id>.json`) and the pictures; the checks (`--check`), the empty tab left out (`--hide-tab`), what is new (`--new-since`). |
| `assets/site/js/reports.js` | The tab: `createReports({ place, more, runs })` → `show(id, language)`, `warm()`. |
| `assets/site/js/report-strings.js` | Its words in both languages, dates and states. |
| `assets/site/css/reports.css` | The line under the title, the list, and paper. Everything else is the Theory tab's `theory.css`. |
| `assets/report/` | `README.md` for the folder in the repository, and a report to start from. |
| `assets/demo/` | A page with four made-up reports, `serve.mjs`, and `test-reports.mjs` (55 checks in a browser). |
| `assets/tools/test_build_reports.py` | 10 tests of the build script. |

It stands on three other skills: `lecture-notes-reader` (`chapter.js`, `text-place.js`, `md.js`, `theory-strings.js`, `doc.css`,
`theory.css`, `fetch-vendor.sh` for marked and KaTeX), `team-site-design-system` (tokens, components, `i18n.js`, `load.js`, `link.js`)
and, for a second language, `bilingual-texts` (`pairs.py`).

## Steps

1. Copy the files of `lecture-notes-reader` and `team-site-design-system` named above into the site, if they are not there yet, and run
   `fetch-vendor.sh`.
2. Copy `site/js/reports.js`, `report-strings.js` and `site/css/reports.css`. Link `theory.css`, then `reports.css`.
3. Put the pane into the main page, as in `assets/demo/index.html`:

   ```html
   <a role="tab" href="#reports" data-tab="reports" data-i18n="tab.reports">Reports</a>
   …
   <section class="tab-pane" id="pane-reports" hidden>
     <div class="th-layout" id="rp-layout">
       <nav class="th-toc" id="rp-toc" data-i18n-aria="rp.contents" aria-label="Contents"></nav>
       <article class="th-body" id="rp-body"></article>
     </div>
   </section>
   ```

4. Wire it to the router. The address is `#reports/<folder>`, with `/ko` or `/en` after it for one language:

   ```js
   import { createReports } from "./reports.js";
   const reports = createReports({
     place: (path, hash) => null,   // a chapter or paper note that the site shows: its address; null → GitHub
     more: (r) => [],               // further links under a title, [{ href, text }]
   });
   // in the router: reports.show(arg, arg2)
   ```

   Call `reports.warm()` once the first tab is drawn, so that a press shows the report at once.
5. Copy `assets/report/README.md` to `report/README.md` and `build_reports.py` (with `pairs.py`) to `tools/`. Run it in the build:

   ```
   python3 tools/build_reports.py --src report --out dist --repo {{REPO}} --hide-tab dist/index.html --check
   ```

6. Behind a sign-in, `data/reports*` and `repo/report/…` must be behind it too
   (`google-signin-team-gate` lets nothing through by default).
7. Write the first report from `assets/report/_template/`, open a pull request, and look at the preview. How to write one so that it is
   read: [references/writing.md](references/writing.md).
8. With `team-chat`: nothing to do. The text carries `data-chat-page="report/<folder>"` (`…/ko` for the Korean text).
9. With `ios-webapp-push`: `build_reports.py --new-since 7` gives the new reports for "Lately".

## Rules

- **The folder name never changes.** It is the address and holds the comments.
- **The site numbers, the author does not.** Sections 1 and 1.1, equation (1), Figure 1. References go by `\label` and by the picture's
  file name, so inserting a section breaks nothing.
- **A source has its number.** `[2]` in the text leads to number 2 of the report's own "References" (Korean: "참고문헌") and names it
  when the pointer rests on it; an arrow at the source leads back to the sentence. `[1, 3]` and `[2–4]` work, and an interval like
  `[0, 1]` stays what it is, because there is no source 0 ([picture](screenshots/source-1440-light.png)).
- **One report, one file.** The list holds titles only. A text is asked for when it is opened, together with the list when the address
  names it; until it is there the one before stays, paler.
- **What one looks for comes first.** Texts to begin with on top, then the final report, then the newest.
- **An empty tab never shows.** The build leaves the tab out until the first report is there.
- **Only what the report states** stands under its title: date, state, authors. No badges, no reading time.
- **A page in English never loads the Korean texts.** A report without a Korean version stays in English and says "Korean version to
  come".
- **What did not load never looks empty.** "Couldn't load this." with **Try again**; "No reports yet." only when there are none.
- **Paper is black on white**, whatever the theme, and holds the report alone.

## Configuration

| What | Where | Default |
|---|---|---|
| `{{REPO}}` | `--repo`, for the link "GitHub folder" and for links to other files | no such links |
| what stands on top | `--first`, the ends of the folder names in this order | `from-zero,start-here` |
| the folder in the repository, the path of the pictures on the site | `--root`, `--base` | the name of `--src`, `/repo/` |
| a second page of the tab at `#reports/runs` | `createReports({ runs })`, an object with `show(rest)`, `hide()`, `ready()` (the skill `run-records` makes one), and the row in the page (the comment in `demo/index.html`) | none |
| storage keys | `text-place.js` (`site_text_at`: the last 30 texts) | |

## Self-check before shipping

- [ ] `python3 tools/test_build_reports.py` and `node assets/demo/test-reports.mjs` pass (the second needs `fetch-vendor.sh` once).
- [ ] 1440, 768, 390 and 320 px, light and dark: nothing is wider than the page; long formulas and tables scroll inside themselves.
- [ ] Switch EN | KO in the middle of a long report: the same passage stays under the eye.
- [ ] Open a report, read to its middle, open another tab, come back: the place is kept. A new report starts at its top.
- [ ] Print from the dark theme: black on white, no header, no buttons, no cut formulas, headings not alone at the foot of a page.
- [ ] Take `reports.json` away in the network panel, then only a text: the tab says each time that it could not be loaded.
- [ ] Press a `[2]`: its source, lit up, with an arrow; press the arrow: the sentence again. On paper there is no arrow.
- [ ] `--check` fails on a folder with a capital letter, a wrong date and a missing picture.

## References

- [references/writing.md](references/writing.md): the form of a report, and what makes one readable for somebody who was not there.
- [references/design.md](references/design.md): sizes, layout, phones, paper, states.
- [references/decisions.md](references/decisions.md): before → after → why.

Related: `checked-research` checks the numbers and sources of a report; `study-with-an-assistant` finds the line behind a section, figure or equation number of the page.

Origin: the NAND Capstone 2026 Winter team site.
