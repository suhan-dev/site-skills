---
name: checked-research
description: Keep a team's research free of invented numbers and citations - a ledger that ties every number to its result file, a check of every DOI at Crossref and DataCite, marks written before the run and proven by git, and a second session that audits the first. Use when AI assistants run or write research.
---

# Checked research

An assistant with a long conversation forgets numbers, mixes two of them up, or makes one up, and it does the same with papers. People do
too, more slowly. This skill is the way of working that a team put against it: nothing is written from memory, every number and every
citation has a place it came from, and three small programs open these places again. Around them stands the way of one result, from the
reason to the record, and an auditor who reads the primary material and not the summary.

```
$ python3 tools/check_ledger.py
sleeve-lost (grease and sleeve: share of the heat that leaves at the side, %): the ledger says 31, the source 12.99
5 numbers, 1 problems
$ python3 tools/check_dois.py
papers.csv: 10.5555/jets.2021.0312: not registered
$ python3 tools/check_marks.py
  S2       missed  1.4 h before its result                       code/results/rod_foam-sleeve.txt
S1: its text was changed after the result had come. It said: at most 12 % of the heat leaves at the side
```

## When to use / when not to

- Use when assistants run calculations, write reports or cite papers for a team, above all when several sessions share the work or one
  runs for days.
- Use for one person too: the ledger and the marks help whoever comes back to a result after a month.
- It fits a repository made with **`team-project-playbook`** (plans in `handoff/`, rules, `HANDOFF.md`), and uses the table
  `references/papers.csv` of **`references-library`**. **`run-records`** is where a run and its settings are shown on the site;
  **`ai-log`** has the verification log, one row for each answer of an AI and how it was checked. **`study-with-an-assistant`** reads the
  same ledger when a member asks about a number.
- Not a proof that a result is right. The ledger shows that a text says what the file says, the DOI check that a paper exists, the marks
  that nobody moved the goal. Whether the program is right, and whether a paper says what you write, takes a second program and a reader.

## What you get

| Path in `assets/` | What it is |
|---|---|
| `tools/check_ledger.py` | opens the source of every row of `research/ledger.csv` and compares after rounding; looks into the texts that use a number; `show WORD` prints the rows to read before writing; `FILE.md` checks every `7.3 K [rod-step]` in a text |
| `tools/check_dois.py` | title, first author and year of every DOI against Crossref, then DataCite (arXiv, datasets), for `references/papers.csv` or any file |
| `tools/check_marks.py` | asks the git history whether each mark was there before its result and whether its text stayed as it was |
| `tools/test_checks.py` | 21 tests, no internet needed |
| `research/HOW-WE-WORK.md` | the page every round begins with: who does what, the way of one result, the dangers and their guards, the list of texts |
| `research/ledger.csv`, `research/marks.csv` | the two tables, empty |
| `research/audit/README.md` | how a round of the audit goes, and the table of findings |
| `rules/research-lines.md` | two rules in the form of `team-project-playbook` |
| `demo/` | a made-up rod with two runs, five numbers, three marks (one met, one missed, one open) and one finished text |

Nothing to install: Python 3.9 and git.

## Steps

1. Copy `assets/tools/` to `tools/` and `assets/research/` to `research/`. Run `python3 tools/test_checks.py` (21 tests, OK; one is
   skipped without the demo).
2. Fill `research/HOW-WE-WORK.md`: who works, who audits, how often, on which branch. Leave out the auditor if there is none yet, and
   say so there.
3. Put the two lines of `assets/rules/research-lines.md` into the team's rules, with the name of who said it and when. Without
   `team-project-playbook`: into `AGENTS.md` or `CLAUDE.md`.
4. Give a row to every number that a text of the team rests on now. Expect the first run to find some that nobody can trace: calculate
   these again or take them out of the text.
5. Run `python3 tools/check_dois.py` once over the whole table and look at each line it prints. Then for each new text:
   `python3 tools/check_dois.py report/<folder>/report.md`.
6. From now on the mark comes first: a row in `research/marks.csv`, committed alone, then the run.
7. Add the check to the pull requests. In `.github/workflows/member-scope.yml` of **`pr-checks`** the step with the rules becomes
   `python3 tools/rules.py check && python3 tools/check_ledger.py && …`: it takes a second. `check_marks.py` needs `fetch-depth: 0`,
   which that workflow has. Leave `check_dois.py` out: a register that is slow would turn a pull request red.
8. If there is an auditor, start it in a session of its own, on a branch of its own, with [the brief](references/method.md#the-auditor).

## Rules

- **No number, equation or claim of a paper is written from memory.** `check_ledger.py show WORD` first; the note or the paper is opened
  again before a sentence cites it.
- **The value stands in the ledger as the text writes it.** 7.3, not 7.2836: the program rounds the source to the digits of the ledger. So the
  ledger also fixes how many digits the team says.
- **`says` holds the conditions.** "Loss, %" is no row. "Grease and sleeve, 4 W: share of the heat that leaves at the side, %" is one.
- **A pattern finds one value.** Two different ones in the same file are an error, because the first of two is a guess.
- **A mark is committed before its run, alone.** Its text may change until the result comes, and never after. A new idea is a new mark.
- **A missed mark is reported as missed**, in the text and in the table. `void` is for a result that rested on an error, with the error.
- **"No answer" is not "not registered".** The DOI check tries three times and then says that it knows nothing, with exit code 2.
- **An agreeing DOI proves that the paper exists**, not that it says what you write.
- **The auditor reads the primary material**, changes nothing but its own folder, and is the only one who closes a finding.
- **Merge research with a merge commit.** A squash puts mark and result into one commit, and the order is gone.
- **Nothing about the team goes out.** The DOI check sends DOIs and a neutral name of the program. If a register asks for a mail address
  (Crossref has a faster line for those who give one), leave it out.

## Configuration

| What | Where | Default |
|---|---|---|
| the ledger, the marks, the table of papers | `LEDGER`, `MARKS`, `PAPERS` at the top of each program | `research/ledger.csv`, `research/marks.csv`, `references/papers.csv` |
| columns of the table of papers | `known()` in `check_dois.py` | `title`, `authors`, `year`, `doi` |
| how alike two titles must be | `same_title()` | 0.85, or the shorter one is the beginning of the longer one |
| years apart that still are the same paper | `judge()` | 1 (online in December, printed in January) |
| the rhythm of working and audit rounds | `research/HOW-WE-WORK.md` | the source site: every hour, every three hours |

## Self-check before shipping

- [ ] `python3 tools/test_checks.py` ends with OK.
- [ ] `python3 tools/check_ledger.py` ends with "0 problems", and changing one digit of one row makes it exit 1 and name both values.
- [ ] Every row's `says` can be read alone by somebody who does not know the text.
- [ ] `python3 tools/check_dois.py` has been read line by line once; each `differ` is mended in the table or explained in its note.
- [ ] `git log --oneline -- research/marks.csv` shows the marks in commits of their own, before the commits with results.
- [ ] No text says "met" for a mark that the table calls missed or open.
- [ ] No result file, note or audit holds the address of a server, an account, a key or personal data.

## References

- [references/method.md](references/method.md): the way of one result in detail, rows and patterns that last, how to read a DOI that differs, the
  auditor's brief, what each guard cannot see.
- [references/decisions.md](references/decisions.md): what was tried, the errors met, what is different from the source.

Origin: the NAND Capstone 2026 Winter team site.
