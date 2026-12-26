# Decisions: before → after

From the history of the source project, one night of December 2026 and what led to it. Commit ids are those of its private repository. Reasons marked *(inferred)* are our reading.

| Before | After | Why | Source |
|---|---|---|---|
| One file "for LLMs": history, rules, results | Three files, each with its reader in the first lines: going on with the research, uploading chats, **answering a member** | Whoever answers a question needs the place and the conditions, not the way of working | c2009d0 |
| The assistant searches the repository | `where.py`: from the address, the figure or the equation number to file and lines | The numbers on the page stand in no file | d9ea489 |
| Numbers read out of the built site | counted from the source by the page's rules, and compared with the page | It works in a fresh clone, without a build *(inferred)* | d9ea489 |
| Links in the guide checked by eye | `--check`: links, headings, addresses, paths, and every number with a row beside it, in the pull request checks | Texts and headings changed several times in the same night | c2009d0, 88a889d |
| A search shows what it finds | withdrawn sentences and numbers first | A result that was taken back still stood in older reports, and a search found these just as well | 70e177b |
| The guide is finished when it is written | tried with assistants that know nothing: 30 questions, then 20, 36 and 12 | See [trial.md](trial.md) | 88a889d, 57c09ce, 31b85e4 |
| Numbers of the guide taken from the reports | compared with the result files by another session | 25 numbers, conditions and sentences were not what the files say | e0af913 |
| The guide repeats the study order | the program prints it from the list of Catch up, with the reason for each step | The order changed the same night | bc8d0fb |
| A section named by its number | by number and title, and the check compares both | Numbers move when a section is added above *(inferred)* | bc8d0fb |

## Errors met

- **"Figure 9" beside an item was ignored.** The number belongs to the text that the item opens; the program now looks there.
- **A value was taken for a section.** "H1 0.22" was read as section 0.22. When no section has the number, the lines of that text that hold it are printed.
- **An answer corrected itself two lines later.** Part 1 now asks to check signs, units and arithmetic before writing.
- **A long file is cut by many tools without a word.** The first lines of the guide say so, and in which pieces to read it.

## What is different here

- The program reads the folders and the list format of this library (`research/catchup.json` with `to` and `part`). Left out: the research graph, the verification table, the ledger on unmerged branches, the notes' list of companies, and a table of the overview's numbers that the
  source wrote into its guide for assistants without a shell.
- "Withdrawn" is one table in the guide; the source had three places.
- Other spellings of a term stand in `research/WORDS.md`; the source had them in the program.
- `compare-with-page.mjs` uses a browser; the source ran `chapter.js` in jsdom.
- The guide is the source's with its content taken out. Parts 1 to 3 and 10 are nearly its words.
- The trial was not repeated with this version. The questions, the program's answers to them and the check were tested on the demo.
