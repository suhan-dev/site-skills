# Decisions: before → after

From the history of the source site, December 2026. Commit ids are those of its private repository. Reasons marked *(inferred)* are
our reading of the change; the others are in the commit message, the code or the notes of the repository.

| Before | After | Why | Source |
|---|---|---|---|
| Reports as files in a folder and in chats | A tab that reads `report/<folder>/report.md` | So that they are read, commented on and printed on the site. | `6e61480` |
| The tab in the header from the start | Out of the header until the first report is there | An empty tab never shows. | `6951c86` |
| Newest first | A page that says what to read first stands on top, then the final report, then the newest; later one more page above it, for readers without any background | Ten reports in order of their date do not say where to begin. *(inferred)* | `6ed53c5`, `17667b2` |
| Reports in English only | `report.ko.md` beside it, shown while the site is in Korean, in a file of its own | See `bilingual-texts`. | `6e1be22` |
| Pictures only with English words | `figures/x.ko.svg` for the Korean text | | `17667b2` |
| A report that did not load looked like "No reports yet" until a reload | "Couldn't load this." with **Try again** | One lost connection made the tab say something untrue. | `c7ce987` |
| A report opened again began at its top | It opens where it was left, kept by section in this browser, also in the other language; the first time, and after it was read to its end, at its top | Long texts are read in several sittings. *(inferred)* | `2ff5db1` |
| On phones a fold called "Contents" | "14 reports · Contents", and Previous / Next at the end | What one looks for comes first, and codes have names. | `27ecdfb` |
| The state "draft" also on a Korean page | 초안, 최종본 | The page's words are in one language. | `2f3c229` |
| No way to pass on a report from the installed app | **Copy link** | It has no address bar. | `2f3c229` |
| `reports.json` held every text, 2 MB in Korean, although one report is read | The list holds titles only (4 KB), each text is a file of its own, asked for together with the list when the address names it | A long report opened by its address stood after 1.8 s instead of 2.8 s on a phone line; see [fast-first-screen](../../fast-first-screen/references/method.md#one-text-one-file) | `697ad41` |
| A press on another report showed nothing until its text was there | The text before stays and turns paler after 0.3 s | A press must be seen to work, on a slow line too | `697ad41` |
| "[2]" was plain text, and its source stood pages further down | A link to the report's own References with the source as its title, and an arrow back to the sentence | A reader looks a source up in the middle of a sentence. The words of the text stay the same, because comments hang on them *(inferred)* | `697ad41` |

## Found while this skill was made

- While the next text is on its way, the old one can still be scrolled. In the source its place was then kept under the name of the new
  report. Here the key is that of the report that is drawn.
- `\ref{fig:rod}` found no figure in a Korean text with `figures/rod.ko.svg`, because the key is made from the file name. `chapter.js`
  now takes the `.ko` out; the browser test covers it.
- In the source the date on a Korean page has no year. Here it has one in both languages: after a new year "3월 9일" is not clear.

## Left out

- The source has a second page in this tab, "Runs": records of simulation runs with all their conditions, compared side by side. The tab
  keeps the place for such a page (`createReports({ runs })`); the page itself is the skill `run-records`.
