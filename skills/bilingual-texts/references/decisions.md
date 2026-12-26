# Decisions: before → after

From the history of the source site, December 2026. Commit ids are those of its private repository. Reasons marked *(inferred)* are
our reading of the change.

| Before | After | Why | Source |
|---|---|---|---|
| Everything on the site in English, only the interface in two languages | Reports with a Korean version show it while the site is in Korean; the English report stays the original | A reader of the Korean site read Korean buttons around English texts. *(inferred)* | `6e1be22` |
| A complete translation or none | Chapters show the sections that are translated, the others in English, and name the Korean ones under the title | Chapters are long and were translated section by section; what was ready could be read at once. | `f28d4c8` |
| Sections found by their heading | Found by their number, and a heading without a number names the English one in a comment | Headings are translated, numbers are not. | `f28d4c8` |
| Only the English pictures | A picture with words may lie beside the English one as `x.ko.svg`; the check counts both as one | A Korean text above an English drawing. | `17667b2` |
| Reports and chapters only | Paper notes, surveys, the overview and the one-line notes of the paper table too, each kind checked in its own way (every number for a note, line for line for the overview, row by row for the table) | One tab in two languages reads as unfinished. One rule for all would be too loose for a note or too strict for a list that changes daily. *(the second sentence is inferred)* | `35093b9` |
| All Korean texts in the file of the English ones | A `…-ko.json` for each tab, asked for only in Korean | A page in English should not load what it never shows. | `6e1be22` |
| Formulas copied by whoever translated | Formulas, code and figures as markers, put back by the script | Copying is where a sign gets lost, and a check of formulas by eye does not find it. *(inferred)* | translation tools |
| Every assistant told the wording of returning headings and phrases | A script sets them after the translation; a second run changes nothing | One wording in 352 notes. | translation tools |
| Doubts about the English text settled in the translation | Written into a list with file and place, checked against the source, then both files changed together | Two texts that disagree are worse than one mistake in both, because nobody sees which one was meant. *(inferred)* | translation rules |
| Several chapters translated at the same time | One after the other | Three at once used up the usage limit that all sessions share, and everything stopped. | working notes |
| New texts in English, the Korean version "later" | Both delivered together | On the evening it was counted, 0 of 352 notes had a Korean version. | team rule |

## Ways this skill does not take

Our reasoning, not a record of a discussion.

- **Translating in the browser or on the server when somebody opens the page.** Numbers and formulas are not checked, every reader gets
  another wording, and it costs at each opening.
- **One file with both languages in it.** A change in one language looks like a change in both, and the page loads twice the text.
- **Failing the build for a missing translation.** Then nobody could add a text in the evening.
- **Repairing the original in the translation.**
