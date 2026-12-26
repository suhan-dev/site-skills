# Decisions: before → after

From the history of the source project, December 2026. Commit ids are those of its private repository. Reasons marked *(inferred)* are our reading.

| Before | After | Why | Source |
|---|---|---|---|
| "Numbers come from the output of scripts" as a rule, checked by nobody | a ledger with source file and pattern, and a program that opens the source again | An assistant that has worked for a day writes numbers it remembers. A rule cannot see that, a program can | a86468c |
| The number and the file it came from, as a table for readers | a pattern with one group for each row | A path alone still needs somebody to look *(inferred)* | a86468c |
| Citations read over once when they are entered | title, first author and year of every DOI compared with the register | One DOI and two page numbers had been written from memory; they looked right | a86468c |
| Crossref alone | Crossref, then DataCite; arXiv at DataCite at once | arXiv registers its DOIs at DataCite, so Crossref answers 404 for a paper that exists | a86468c |
| A failed request counted as "not found" | tried three times, then "no answer", counted apart | A slow register is no invented paper *(inferred)* | a86468c |
| Limits set in the chat | marks in the plan, committed before the run; the date of the commit counts | "Good enough" is decided differently when the number is known | plan of 12-25 |
| Marks in several plans, with names given twice | one list with verdict, what was found and the file | Nobody could say how many marks there were, and one name meant two things | audit of 12-26 |
| "The marks were written before" | a script that goes through the versions of the plans | It is the first thing a critical reader asks | audit of 12-26 |
| One session that works and checks itself | a working session every hour and an auditor every three, each on its own branch | Whoever made a mistake reads over it. On separate branches neither can overwrite the other | a86468c |
| The auditor repairs what it finds | it writes findings, the working session repairs or refutes, the auditor looks again | A repair by the auditor has no second reader *(inferred)* | a86468c |
| Rules about completeness for reports | for plans and all research texts: reasons, all settings, seeds, versions, code, commands | Another member has to be able to go on from the repository alone | rule of 12-26 |

## Errors met, and what they taught

- **A test that shared the error of what it tested.** Two input values were cut off at zero, in the training data and in the test data alike, because one program made
  both. The model passed. A mark on cases from another program found it. Test on data that the same program did not make.
- **A published result read the wrong way round.** The paper used "increase" for an improvement. The sentence had been written from a note. Open the paper
  before the sentence, and write the direction with the quantity: "the error falls from … to …".
- **A cause that the team's own files refuted.** Two explanations sounded right and were written down; the output that spoke against them was already there. Before
  a cause is written, look for the case that would refute it, and open the program.
- **A name used twice.** A new mark got a code that another one already had, and had to be renamed after its commit. A code is never used again; `check_marks.py` says when one stands twice.
- **A Mac without certificates.** Python from python.org brings none of its own, so every question to a register fails there; the program takes `/etc/ssl/cert.pem` when it is there.

## What is different here

- `check_ledger.py`: a value is found in a text only as a number of its own (1.9 is not in 11.9); `3.28e-3` is also found as `3.28×10⁻³`; a pattern without a group, a
  broken one, and one that finds two different values are named (the source ended with an error, or took the first of the two); `FILE.md` checks numbers with a row beside them (in the source this is part of the
  program that answers a studying member, see `study-with-an-assistant`).
- `check_dois.py`: brackets inside a DOI, letters such as ø and ł, exit codes for "wrong" and "no answer". The questions to the two registers and the reading of their answers are the
  source's, which ran over its whole table. After the port only the tests ran, with a played register: the machine had no way to the real ones.
- Tried on the source's ledger of 332 rows, the stricter program named 20: one value stood in its text only inside a longer number, and 19 patterns found two values and had taken the first.
- `check_marks.py` is written new. The source's script read the marks out of the text of its plans and knew their names; this one reads one table.
- The tests are new: the source had none for the first two programs.
