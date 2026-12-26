# The method in detail

## The way of one result

| Step | What stands in the repository afterwards | Goes wrong when |
|---|---|---|
| Ground | a paragraph in the plan: the question, the paper with what it really says, what would change if the answer were no | the run is done because it can be done |
| Mark | a row in `research/marks.csv`, committed alone | the mark says "clearly smaller"; it needs a number, a unit and the case it holds for |
| Program and settings | file, command, seeds, sizes, all values, versions | a value lives only in a shell history or in the chat |
| Run | raw output in a file for each step, so that a stopped run goes on | one failed step stops the queue for a night |
| Judgement | verdict and "found" in the row; the mark untouched | the mark is read more kindly than it was written |
| Why | the mechanism, one rival explanation, the case that would tell them apart | a cause is written down that the team's own files refute |
| Record | result file, ledger rows, the text, the plan ticked | the text is written later, from memory |

**Marks that are worth something.** Write what had been seen before the mark: a limit chosen after a trial run of the same case is weaker, and
the reader should know. Choose the number from outside: the error of the measurement, what the next step can bear, what a paper claims.
Put one condition into one mark; "smaller and faster" can be half met.

**Order in the history.** `check_marks.py` asks git whether the commit of the mark is an ancestor of the commit that brought the result. Dates
can be wrong and can be set; the order of commits on one line of history cannot be, short of rewriting it. When one file holds the
results of many marks, `key` says which words belong to this one, and the program looks for the commit that brought these words
(`git log -S`). In the source project the marks stood in the plans, and a script went through every version of every plan to find
them. One table is the simpler form of the same idea.

## A row that lasts

```
id,says,value,source,pattern,used
sleeve-lost,"grease and sleeve: share of the heat that leaves at the side, %",13,code/results/rod_foam-sleeve.txt,"^heat at the cold end [\d.]+ W, lost on the way ([\d.]+) %",research/reports/2027-01-19-foam-sleeve.md
```

- **Anchor the pattern** to words that stay: the beginning of the line (`^`, the program reads line by line) and the name of the quantity. A
  pattern that is only `([\d.]+) %` finds the wrong one as soon as a line is added.
- **Let the program write lines that are made for this**: one quantity in one line with its name, unit and conditions.
- **`used` is for the places that must change together**: the report, the slides' text, the front page. The value must stand there as a number of
  its own, so 1.9 is not found in 11.9. `3.28e-3` is also accepted as `3.28×10⁻³`.
- **In a text, name the row beside the number** where a reader may ask for the source: `54 % [rod-lost]`. `check_ledger.py FILE.md`
  compares each of them, also when the text rounds further than the ledger (3.3×10⁻³ beside 3.28e-3 agrees).
- **When a result changes**, change the row and run the check: it names every file that still has the old number.
- **When a result is withdrawn**, take the row out and leave a sentence at the place where the number stood. A text that still names the row is
  then found as "no row".

The CSV is written by hand, so quote a cell with a comma in it. Backslashes stay as they are.

## Reading what the DOI check prints

| Line | Usually | Do |
|---|---|---|
| `not registered` | the DOI was written from memory, or a sign was lost when it was copied | open the paper's page and copy the DOI from there. If there is no page, the citation goes, and so does the sentence that rested on it |
| `title: ours …, registered …` with another subject | the DOI of the paper next to it in the same issue, or of another edition | the same |
| `title` with the same subject | a changed title between preprint and journal, a formula in the title | decide which version you read, and cite that one |
| `author: ours …` | first and corresponding author mixed up; a group name | take the registered order |
| `year: ours …` more than one apart | conference paper and journal version | decide which one you read |
| `registered as: …` | the DOI stands in a text and not in the table of papers | read the title: is it the paper you mean? Then give it a row |
| `no answer` | the register is slow or the network refuses it | nothing is known. Run it again later |

Old DOIs hold brackets (`10.1016/0038-1101(66)90097-9`). The program keeps a closing bracket when its partner is part of the DOI and drops it when it
belongs to the sentence.

## The auditor

A second session, or a person, with a branch and a folder of its own. In the source project the working session came back every hour and
the auditor every three. The brief:

> Check the logic, the numbers, the citations and the programs of this project from the primary material, and propose better ways. Begin
> with `research/HOW-WE-WORK.md` and `research/audit/README.md`. Change nothing outside `research/audit/`. Do not read the working session's
> explanation before you have your own. Say what holds as well as what does not.

What made it useful:

- **It does not get the hypothesis.** An auditor that is told "please confirm" confirms.
- **It writes its own program** for one calculation in each round, without opening the first one. Two programs that agree and share no line are worth
  more than any test of one.
- **It opens cited papers again**, three to five in a round, and compares the sentence with the page.
- **Its findings are answered one by one**: repaired, or refuted with evidence. Refuting is a normal outcome.
- **It looks again.** A finding is closed by the auditor in the next round, not by the one who repaired it.

## What each guard cannot see

| Guard | Blind for |
|---|---|
| the ledger | an error in the program that wrote the result file; a true number with the wrong meaning in the sentence |
| the DOI check | a real paper that does not say what the text says; a note that was made from the abstract |
| the marks | a mark that was easy; ten marks of which only the met ones are told (so the table shows all of them) |
| two programs | an assumption both share |
| a test on made-up cases | an error in the program that makes the cases, when the same one also made the training data |
| the auditor | what both sessions believe because they are the same model: a person reads the last text |
