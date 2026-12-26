---
name: study-with-an-assistant
description: Let members ask any AI assistant about what is on their screen and get right answers - a guide for the assistant that answers, a program that finds the file behind an address, a figure or an equation number, and a trial with fresh assistants. Use when a team studies its research with a site.
---

# Study with an assistant

A member reads a report on the site, stops at "equation (3)", and asks Claude, Codex or Gemini in a clone of the repository: "Why are there two parts in the
brackets?" The assistant has never seen the project. The page numbers its equations, the file does not, the number beside the figure was corrected last week, and
the old one still stands in another report. This skill is what a team built so that the answer is right anyway: a guide that every assistant reads first, a
program that leads from the screen to the file and back, and a way to try both with assistants that know nothing.

```
$ python3 tools/where.py foam-sleeve 'eq (2)'
Reports: The foam sleeve  /  폼 슬리브
address  #reports/2027-01-19_foam-sleeve
equation (2)  report/2027-01-19_foam-sleeve/report.md:23  in section 2.2 The curve
$ python3 tools/where.py --number '9.4 %'
WITHDRAWN  "With the sleeve 9.4 % of the heat leaves at the side"
    holds now: 13 % [sleeve-lost]; the other number was read off a drawing
```

## When to use / when not to

- Use when members study the team's own research with the site open and ask assistants about it, each with the tool they have. The guide is a Markdown file, so it serves every tool.
- Use once there is something to study: some reports, chapters or an order of study. It reads the folders of **`team-reports`** (`report/`), **`lecture-notes-reader`** (`theory/`),
  **`catch-up`** (`research/catchup.json`) and **`references-library`** (`references/notes/`), and the ledger and the marks of **`checked-research`**. A part that is not there is passed over.
- Use the program alone when assistants work on the texts: "section 2.2 of the report on the sleeve" is a sentence people say, and a line of a file is what an edit needs.
- Not a chat on the site. The member's assistant runs on their side, with their account; the site gets no key and no server.
- Not a guide for going on with the research. That is another reader with other needs: keep `AGENTS.md`, plans and the hand-over apart (**`team-project-playbook`**), and say in the first lines of each file whom it is for.

## What you get

| Path in `assets/` | What it is |
|---|---|
| `tools/where.py` | address, report, chapter, item, figure or equation number, line of a file, words, number, row of the ledger, mark → the place, the lines and the text; `--check` tests the guide |
| `tools/test_where.py` | 20 tests: the counting rules, every way of asking, and that every item, text and link of *your* repository is found |
| `tools/compare-with-page.mjs` | draws every report and chapter with the page's own `chapter.js` in a browser and compares all numbers with those of `where.py` |
| `research/FOR-LLM.md` | the guide, ten parts: 1 to 3 and 10 are finished but for the marks `<…>` and `{{…}}`, 4 to 9 say what belongs into them |
| `research/for-llm-trial.md` | the form of a trial |
| `demo/` | a made-up repository: two reports and a chapter in two languages, a study order, terms, ledger, marks, and the guide filled in |
| `demo/test-compare.mjs` | the comparison over this demo and those of the two readers: 18 texts |

Nothing to install for `where.py`: Python 3.9. The comparison needs Playwright, marked and KaTeX (`lecture-notes-reader`'s `fetch-vendor.sh`).

## Steps

1. Copy `assets/tools/` to `tools/`. At the top of `where.py` set the folders if yours differ, `READ` (the language the members read), `SECOND`, and the
   sentences of `TABS` for the tabs that your site has. Then `python3 tools/where.py --path` must print the study order.
2. Run `python3 tools/test_where.py`. In your repository it opens every item and every heading; a name that leads nowhere is named.
3. Run `node tools/compare-with-page.mjs` once, and again after every change of `chapter.js` or `md.js`. It must end with "all agree with the page".
4. Write `research/WORDS.md` with one line for each term: the term, its form in the other language, other words people use for it, and one sentence in each language
   (`demo/research/WORDS.md`). The search answers with these definitions first.
5. Copy `assets/research/FOR-LLM.md` and fill it ([references/guide.md](references/guide.md) goes part by part). Begin with part 9, the sentences that must not be said any more, and
   part 1's list of conditions: these two prevent the most wrong answers.
6. Run `python3 tools/where.py --check`. Put it into the pull request checks beside the rules (**`pr-checks`**), with the tests of step 2.
7. Give the guide one row in `AGENTS.md`, "answer a member who studies", so that an assistant finds it without being told.
8. Tell the members the sentence that begins a conversation: "Read research/FOR-LLM.md in the repository and answer my question." Put it on the site too, for example in **`catch-up`** under "How to read".
9. Try it: three fresh assistants, ten questions each, with wrong statements among them ([references/trial.md](references/trial.md)). Mend the guide and the program, not the answers.

## Rules

- **The answer comes first, then the reason, then the number with its conditions, then the place.** With the whole address, so that it can be tapped.
- **"Our material does not say that" is a good answer.** General knowledge may follow, under that name. A gap is never filled with a number from memory.
- **Every number says what kind it is**: measured by others, measured by us, calculated with assumed values, or our own proposal.
- **A wrong statement in the question is contradicted**, kindly and at once, with the line that says otherwise.
- **The withdrawn sentence is said first.** `where.py` prints it before any result when the words or the number belong to one.
- **The program counts like the page, by the page's rules.** Do not write numbers into the files for the assistant's sake: they would be wrong after the next section.
- **A section is named by number and title.** The number moves when a section is added.
- **No number stands in the guide without a row or a file.** `54 % [rod-lost]` is compared with the ledger at each check.
- **A fact stands in one place.** The guide links to texts and does not repeat them; what it adds is what the texts leave out.
- **While a member studies, nothing is changed.** A fault that is found is told, and noted for whoever keeps the text.
- **No address, account, password or name of a person outside the team in an answer**, even if a file has it. The guide says whom to ask.

## Configuration

| Placeholder or name | Where | Meaning | Example |
|---|---|---|---|
| `{{SITE_NAME}}`, `{{SITE_ORIGIN}}` | `research/FOR-LLM.md` | the site and its address | `Example Lab`, `https://example-lab.pages.dev` |
| `{{TEAM_LANGUAGE}}` | `research/FOR-LLM.md` | the language of the answers | `Korean` |
| `REPORT`, `THEORY`, `NOTES`, `SURVEYS`, `CATCHUP`, `CHAIN`, `WORDS`, `LEDGER`, `MARKS`, `GUIDE` | `where.py` | where things are | as the other skills put them |
| `READ`, `SECOND` | `where.py` | the language whose text is printed first; the second language's ending | `ko`, `ko` for a team that reads Korean |
| `TABS` | `where.py` | one sentence for each tab, printed for its bare address | what is in the repository and what only in the database |
| `ASKED`, `ENDINGS` | `where.py` | question words and word endings that a search leaves out | English and Korean are there |

## Self-check before shipping

- [ ] `python3 tools/test_where.py` ends with OK, `python3 tools/where.py --check` with "holds".
- [ ] `node tools/compare-with-page.mjs` ends with "all agree with the page".
- [ ] Every command of the guide's part 3 runs as it stands there.
- [ ] A figure number, an equation number and a section number read off the site lead to the right lines, in both languages.
- [ ] A fresh assistant with only the first sentence of step 8 names the place and the conditions, contradicts a wrong statement, and says so when the repository has no answer.
- [ ] The guide has no `<…>` and no `{{…}}` left, and no address of a server, account or person.
- [ ] Part 9 has a line for every sentence that the site has taken back.

## References

- [references/guide.md](references/guide.md): the guide part by part: what belongs in, what does not, how large it gets.
- [references/program.md](references/program.md): how the page numbers things, how a search ranks, what the check covers, how to fit the program to another site.
- [references/trial.md](references/trial.md): the trial: questions, judging, what four rounds showed.
- [references/decisions.md](references/decisions.md): what was tried, the errors met, what is different from the source.

Origin: the NAND Capstone 2026 Winter team site.
