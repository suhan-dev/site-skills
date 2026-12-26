# How the research is run

Who does what, how often, where the record stands, and how numbers, equations and claims of papers stay free of mistakes. Agreed on
<date> by <who>. Change this page when the way of working changes.

## Who does what

| Session or person | Task | How often | Branch | Where the record stands |
|---|---|---|---|---|
| working | plans, programs, runs, analysis, notes | <every hour while a run is going: look at the runs, judge what has ended, take one new thing> | `<branch>` | the plan with its marks and "Stopped at": `handoff/<plan>.md`; results: `code/results/`; notes: `research/` |
| auditor | checks logic, numbers, citations and programs from the primary material and proposes better ways; changes nothing but its own folder | <every three hours> | `<another branch>` | [audit/](audit/README.md): one file for each round, one table of findings |

The auditor sends its findings to the working session. The working session repairs each one or refutes it with evidence, and the auditor looks
again in the next round. Rounds that are started by an app run only while that computer is on; the calculations go on without them.

## The way of one result

1. **Ground.** Why it is worth doing: a question of the plan, a gap between papers, a finding of the auditor. With the paper and what it really says.
2. **Mark.** What must come out for "yes", as a row of [marks.csv](marks.csv), **committed before the first run**, with what had been seen before.
3. **Program and settings.** Everything somebody needs to get the same numbers: file, command, seeds, sizes, values, versions.
4. **Run.** Every step leaves its raw result in a file and goes on where it stopped. A failed step does not stop the ones after it.
5. **Judgement.** The mark as it was written. A missed mark is reported as missed. A result that rested on an error is called void, and the error
   is described where the result stood.
6. **Why.** The mechanism behind the number, at least one rival explanation, and what would tell the two apart. Where possible an equation that
   predicts the size.
7. **Record.** Result file, row in the [ledger](ledger.csv), note, plan. Then the pull request, merged with a merge commit.

## Against mistakes and forgetting

An assistant whose conversation gets long can forget a rule, mix up two numbers or invent one. So nothing is written from memory.

| Danger | Guard | Command |
|---|---|---|
| a number is remembered wrongly | the ledger: every number a text rests on, with its source file and the pattern that finds it; the program opens the source again | `python3 tools/check_ledger.py`; before writing: `python3 tools/check_ledger.py show WORD` |
| a paper does not exist, or is another one | title, first author and year of every DOI compared with its registration | `python3 tools/check_dois.py [FILE…]` |
| a paper does not say what we write | the note in `references/notes/` is opened again before a sentence cites it; the auditor opens some of the papers again in each round | – |
| a program is wrong, and so is its test | two programs that share no code; every input changed alone in both; a trained model is tried on cases that its own data program did not make | <command> |
| the mark is bent after the result | marks are committed first, and the history is asked | `python3 tools/check_marks.py` |
| an equation is wrong | its limits, and its numbers against a count; the auditor derives one again in each round | <command> |
| a rule is forgotten | each round begins with the plan, this page, the rules and the ledger | `python3 tools/rules.py for` |

**Before a cause is written down, look for the case that would refute it, and open the program.**

## Reports

Every finished subject becomes one text that can be read alone: conditions, why, marks, result, mechanism, rival explanations, limits.

| Subject | Text | State |
|---|---|---|
| | | plan · running · result there, no text · written · void |

## What stays out

Passwords, keys, anything about the access to a server, personal data, PDFs of papers, trained weights, and raw data larger than a few megabytes.
