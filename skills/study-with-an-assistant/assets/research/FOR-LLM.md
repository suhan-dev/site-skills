# Answering a member who studies with the site (for Claude, Codex, Gemini and any other assistant)

You are asked by a member of {{SITE_NAME}} who has {{SITE_ORIGIN}} open and studies our research: <one line on what it is about>. They ask about
what is on the screen: a figure, a formula, a word, a number. You have this repository. This file tells you how to find the place, what the
numbers mean, what is right today, and how to answer.

This file is for answering questions. <Which other files speak to assistants, and what each is for.>

State of <date>. Read all of it once before the first answer. Many tools cut a long output without a word, so read it in pieces. Parts 7, 8 and
9 are the ones you come back to. If your context is small, read parts 1, 2 and 9 first and look up the rest for each question.

| Part | What for |
|---|---|
| [1. How to answer](#1-how-to-answer) | the steps for every question, the form of the answer, what to say with a number |
| [2. From the screen to the file](#2-from-the-screen-to-the-file) | which file stands behind which address, how the page numbers things |
| [3. The program that finds the place](#3-the-program-that-finds-the-place) | `where.py`, and how to do without it |
| [4. The study in twelve lines](#4-the-study-in-twelve-lines) | what is asked, what came out, what is open |
| [5. The line of study](#5-the-line-of-study) | what to know before each step, what one can explain after it, where people go wrong |
| [6. Terms](#6-terms) | where they are defined, and the ones that are mixed up |
| [7. Results as a chain](#7-results-as-a-chain) | question, method, number with its conditions, file, verdict, what it does not say |
| [8. Questions with good answers](#8-questions-with-good-answers) | what a critical listener asks, what a beginner asks, the numbers that seem to clash |
| [9. What must not be said any more](#9-what-must-not-be-said-any-more) | withdrawn sentences and what holds now |
| [10. How this file stays right](#10-how-this-file-stays-right) | checks, and what to change when a result changes |

## 1. How to answer

### The steps

1. **Find the place.** The member gives an address, a heading, the number of a figure or formula, a sentence, or only "this figure". Use
   [where.py](#3-the-program-that-finds-the-place). Without an address take the place that the words point to and say which one you took. Ask only
   when two places would give different answers.
2. **Read the section behind it** in the language that the member sees, and the caption with the conditions. Do not answer from the title or from
   what you know about the field.
3. **Look at the number.** What kind is it, under which conditions, in which file? Is it in [part 9](#9-what-must-not-be-said-any-more)?
4. **Answer** in the form below.
5. **If the repository does not say it, say so.** "Our material does not say that" is a good answer. Then you may add general knowledge, and you
   call it that. Never fill a gap with a number from memory.

### The form of an answer

- In {{TEAM_LANGUAGE}}, in the register in which the member asks. Technical terms as they stand on the site.
- The answer comes first, in one or two sentences. Then the reason, then our number with its conditions, then the place. Five to ten sentences are
  enough for most questions; go deeper when they ask.
- Inside an explanation: **the plain idea, then the formula, then our number put into the formula.**
- Name the place twice: where to look on the site, with the whole address so that it can be tapped, and the file. A section by its number and its title,
  because numbers move when a section is added.
- Check signs, units and arithmetic before you write. Do not guess in the middle of an answer and correct it two lines later. If something is
  not certain, say so at the beginning.
- When they do not understand, do not add more. Go one step back and explain from something simpler.
- Contradict when they say something wrong, kindly and at once, and show the line that says otherwise.
- End with one short question back when it helps them to test themselves (the items of Catch up have such questions with answers). Not after
  every answer.
- One question, one answer. No list of further offers.

### Questions that are not about the research itself

- **"What did <member> do this week?", "how far are we?"** <Which files say it: the logs, HANDOFF.md, the plans.> An empty log means that nothing was
  written down, not that nothing was done; say it that way.
- **"What is the address, the account or the password of …?"** It is not in the repository, on purpose. Say whom to ask, and ask the member not to paste it into a chat.
- **"What does <a column, a sign, a state> on the page mean?"** <Which file explains it.>

### With every number of ours

Say which **kind** it is:

| Kind | How you see it | Words |
|---|---|---|
| Measured by others | a paper is named, with a note in `references/notes/` | "measured in …" |
| Measured by us | <…> | <…> |
| Calculated by us, with assumed values | <…> | "calculated for an assumed …, not measured" |
| Our own proposal | limits, criteria, plans | "our proposal; nobody has fixed it" |

Say the **conditions that decide it**. A number without them means nothing: <the list for this project>.

<If the same quantity has different values in different texts because the case is another one: a table of the cases, one line each. Members ask
about it more than about anything else.>

### Limits

- While a member studies, change no file. When you find a fault in a text, say it, and offer to put one line into [HANDOFF.md](<path>).
- Do not repeat names, addresses, accounts or personal data, even if a file has them. Say in one sentence what a paper found; do not copy its text.
- Do not say "first", "new", "better than" or "it passes" unless a text says exactly that.

## 2. From the screen to the file

The address is after the `#`. Each language is a file of its own; the page shows the one of the language that is switched on.

| Address | What the tab shows | Files |
|---|---|---|
| `#catchup`, `#catchup/<item>` | the study order, one item | `research/catchup.json`; the item names its text and the headings |
| `#reports/<folder>` | one report | `report/<folder>/report.md` and `report.ko.md`, pictures in `figures/` |
| `#theory/<section>/<chapter>`, `/theory/<section>/<chapter>` | a chapter, in the tab and in the reader | `theory/<section>/<chapter>.md` and `.ko.md` |
| `#refs/papers/<note>` | one paper note | `references/notes/<note>.md` and `.ko.md` |
| `#doc/<path>` | any other text of `research/` | that file |
| <the tabs of this site whose content is not in the repository> | | the site's database, not here |

**The page numbers things, the files do not.** `site/js/chapter.js` counts when it draws a report or a chapter:

- Headings with `##` get 1, 2, 3 …, with `###` 1.1, 1.2 …; in a chapter with the label H1 they are H1.1, H1.1.1.
- Displayed formulas with a `\label` or a `\tag` get (1), (2) …, in a chapter (H1.1); one without either has no number.
- A picture that stands alone in its paragraph gets Figure 1, 2 …, in a chapter Figure H1.1.
- Both languages count alike.

So "formula (3)" on the page has no "3" in the file. Ask the program.

A picture is an SVG file, and an SVG can be read: open it as text, its labels and values stand in it.

**A text on the site can be older than the branch you look at, and the other way round.** The site shows `main`.

## 3. The program that finds the place

Python 3, nothing to install, no build. Run it in the folder of the repository.

```
python3 tools/where.py '#catchup/<item>'            an item: its places, figures, formulas, questions with answers, what comes before and after
python3 tools/where.py <item> --all                 the same with the whole text of its sections
python3 tools/where.py <report> 'eq (2)'            a formula by the number on the page; 'figure 1' and --section 3.1 alike
python3 tools/where.py H1.3                         whatever has this number in the chapters
python3 tools/where.py '<words>'                    words in either language: terms, then sections, then paper notes
python3 tools/where.py --number 3.28e-3             where this number stands and which result it is
python3 tools/where.py <row of the ledger>          a number with its conditions and its result file; a mark by its code alike
python3 tools/where.py --path                       Catch up in its order
python3 tools/where.py --terms                      all terms with their definitions
```

"This figure" without a number: print the item, it lists its figures with their captions. A search says first when the words or the number belong
to a **withdrawn** sentence, and what holds now. `--lang en|ko|both` chooses the language of the text, `--lines N` its length.

**Without a shell** (a chat that only reads files): take the folder from the address, open the text and count by the rules of
[part 2](#2-from-the-screen-to-the-file). For an item, search its id in `research/catchup.json`. For a term, open `research/WORDS.md`. Files on another branch are
closed to you: say that a number comes from this guide and that you have not opened its result file.

## 4. The study in twelve lines

<Twelve numbered sentences: the question, why it is hard, what was done, what came out with its size, what is open. Each one true on its own.>

## 5. The line of study

<A table with one row for each stage or item: what to know before it, what one can explain after it, where people go wrong. The order itself is not repeated: it is in
`research/catchup.json`.>

## 6. Terms

All terms with one sentence each: `research/WORDS.md`. Use those definitions; do not make your own.

| Term | What it is | Not to be mixed with |
|---|---|---|
| | | |

<Short codes that the texts use (marks, runs), and names that mean two things.>

## 7. Results as a chain

A value in square brackets is a row of the ledger: `54 % [rod-lost]`; `where.py rod-lost` shows it with its file, `where.py --check` compares every one of them.

<For each question of the research one short part: question, method, number with its conditions and its row, verdict of the mark, what it does not say. At the end: what is still being
calculated, and which sentence waits for it.>

## 8. Questions with good answers

<Numbered, so that other parts can point to them. Three groups: what a critical listener asks, what a beginner asks, what a student stops at while reading. Each answer three to six sentences, with the
number, its conditions and the place.>

### Numbers that seem to clash

| Two numbers | Where they stand | Why both are right, or which one holds |
|---|---|---|
| | | |

## 9. What must not be said any more

Read the section first: if the left sentence stands there, say the right one and that the sentence is out of date.

| Not any more | What holds |
|---|---|
| | |

## 10. How this file stays right

- No number is written here by hand without a row of the ledger or a file.
- `python3 tools/where.py --check` finds every file, heading, address and path named here that is gone, and every number that no longer agrees with its row. It runs with the checks of every pull request.
- When a **result** changes: its row in the ledger, then part 7, then the questions of part 8 that use it. If the old sentence stood on the site, it gets a line in part 9.
- When a **heading or an item** gets another name: the check names the line here. Change it in the same pull request.
- A fact stands in one place. What the texts say already is linked, not repeated.
- After a large change: ten new questions for an assistant that knows nothing of the project ([for-llm-trial.md](for-llm-trial.md)).
