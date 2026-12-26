# Decisions: what was chosen, and what was tried and dropped

Pairs are **before → after**, with the source site's commit (short hash) where the change landed.

## The record

- **Logs live in the repository as Markdown, one file per person per week.** Not a database, not a shared document.
  Git keeps the history, GitHub's editor works on a phone, and the logs can be read without the site.
- **One file per person.** Three people can upload on the same evening without a merge conflict. The meeting notes
  (`team.md`) belong to that week's scribe for the same reason. This is a team rule, not a CI check: a per-person
  CODEOWNERS rule would need required reviews on every log, which is too heavy for three people. (The source site uses
  CODEOWNERS only for the site's own code.)
- **A log says what was done and where the result is.** Derivations, figures and code go in `research/` or `code/`, and
  the log links to them. Logs stay short and readable as a timeline.
- **Past weeks are not edited.** A lab notebook is trusted because it is not rewritten. A correction goes into this
  week's log ("Correction to week 2: …"), and the settled result goes into `research/`.

## The lock

| Before | After | Why | Where |
|---|---|---|---|
| (none) | A GitHub Action, `record-lock`, fails any push or pull request that touches a closed week's folder | A rule nobody checks is broken by accident; a red X is noticed before merging | 0fd3253 |
| `record-lock` ran on every push and every pull request, drafts included | Pull requests only, from `opened` to `ready_for_review`, and never on a draft; values through `env:` | Each failed run mails the account that pushed, so work on the way filled the inbox; a merge into `main` ran the same check again and cost minutes of a private repository; and a step with `${{ }}` in its `run:` cannot be run on one's own machine (`pr-checks`) | source 9a44de7, 4fda085 |
| (none) | The site hides "Edit on GitHub" and "Create from template" for closed weeks and shows "View on GitHub" and a lock | Don't offer a button that leads to a failing check | 0fd3253 |
| Fixed `+09:00` offset (`KST`) in the check | (this skill) the team's IANA zone from `team.json`, with `zoneinfo` | Any team, any zone, DST included | this skill |
| The week table in logs/README.md typed by hand | (this skill) `weeks.py` prints it with the same rule as the check | A hand-typed date that disagrees with the check is worse than no table | this skill |

The lock counts only the week number in the folder name (`week03_…`), so a wrong `MMDD` cannot reopen a closed week. A
week stays open through its whole last day, until 24:00 team time: the meeting is on the next day, and the scribe needs
the evening before it.

## Names

| Before | After | Why | Where |
|---|---|---|---|
| File and folder names in the team's own language (a Korean word for "week" plus the number, a Korean word for "team", members' names) | English: `weekNN_MMDD/`, `team.md`, and member ids from `team.json` (`alex.md`); the build still accepts a member's shown name as a file name | Ids never change and survive any keyboard, URL and shell; names can | 0fd3253 → 70c24b2 |
| – | `weekNN_MMDD`: two-digit number, then the first day's month and day | Sorts in order, and the date shows in GitHub's file list; the build and the check also accept `weekN` | 0fd3253 |

## To-dos

| Before | After | Why | Where |
|---|---|---|---|
| The `- [ ]` lines stood only inside each log | One list per week over the logs, and this week's open ones beside the calendar | To see what is left each week | bb87192 |
| – | They are read out of the logs and stored nowhere else | Each member keeps writing only their own file | comment in the source's `todos.js` |
| Squares in front of the to-dos | A dot for an open one, a tick for a done one, also inside the logs | The squares looked like checkboxes and did nothing | 3613ae6 |
| No way from the list to the line | "Edit on GitHub" on the list while the week is open: my own log when it holds some, else the team's | Not recorded beyond the row above | 3613ae6 |
| In the card one line for each member who has the same to-do | One line with their names; the log keeps its lines | Not recorded; three equal lines say one thing *(inferred)* | 3613ae6 |
| Class names shared with another tab's timeline | `todo-t`, `todo-m` | The card got that tab's padding and square on phones | 3613ae6 |
| A to-do that names a day stood only in the list | It also stands on that day of the calendar and leads to its log; it never goes to Google | Not recorded | ae03654 |
| The card kept the whole of records.json in the browser | (this skill) only the to-dos, and only under a name that the page gives | Less of the team's data stays on a computer, and `forgetKept()` of the calendar clears it at sign-out | this skill |
| A name counted wherever its letters stood in a line of `team.md` | (this skill) only as a word of its own | "Ann" is in "Annual" | this skill |

## Look

| Before | After | Why | Where |
|---|---|---|---|
| Week tabs with rounded tops and a filled background on the chosen tab, dates in a monospace font | Apple-style segmented track (a `--fill` track, a white knob) | The new site style | f8aa765 |
| The segmented track | Plain tabs on a hairline with a 2 px `--ink` underline under the chosen week | Ten weeks in a segmented control looked like buttons; an underline reads as navigation, like the header tabs | 23b4244 |
| Team notes and personal logs in rounded white cards with shadows (`radius 18`, `--lift`) | No boxes: a hairline on top of each column and under each head, gap 44 between the columns | Less chrome around long text; the same rule as the rest of the site | 23b4244 |
| A serif week title | The site's sans title (24 / 700) with the meeting title in `--ink3` | One type family | f8aa765 |
| Small tap targets on phones; the week strip cut off without a hint | 44 px tabs and links; the strip fades at the right edge while more weeks are hidden; the week head stacks | Phone use, and showing that the strip scrolls | 9c73ae8 |
| Phone page head: the eyebrow, the title, then a full-size GitHub button on its own row | The GitHub link small on the eyebrow's line, the title a size down (23 px) | The head took a third of the screen | 853406c |
| Desktop: the two column heads had different heights, the "has entries" dot floated in the tab's corner, the table summary had the browser's ▸ | Both heads 48 px so their rules line up; the dot right after the week's name; a `›` that turns when open; a log's `h1` 19 px inside its card | Alignment polish; phones unchanged | f4f56e2 |
| Over the tab: a small grey "Research log", a sentence as the title, a GitHub button | The tab's name and the button | Lines that say what one sees | 1377a01 |
| The week's dates and folder path over the title, then a state line with the date again and the rule | One line: the state, the dates, when it closes | It said the dates twice, and the rule stands in the closing table | 1377a01, 2f3c229 |
| Two folder buttons: `logs/` at the top, the week's folder beside its title | One at the top, to the week's folder | They were two for one thing | 2f3c229 |
| "Week 3 · 1.19 (Tue) — Model vs data" as the first heading of the notes, "Alex · Week 3 (1.19)" of a log | Left out when it only repeats the week, the date, the name or the title | The title of the week stood there twice more | 2f3c229 |
| "Template only. Nothing written yet." | "Nothing written yet." | Fewer words | 1377a01 |
| The week tabs scrolled away with a long log | They stay under the header; a week picked further down starts at its first line | Not recorded | e73cc58 |
| A file that did not come looked like an empty log until a reload | "Couldn't load this." with "Try again"; the tab asks again by itself with the connection | One lost connection made every tab say that there was nothing | c7ce987 |
| "This week" added by CSS (`::after` text) | A real `<em>` in the tab | Translatable, and screen readers read it | f8aa765 |
| The chosen member's name in a heavier weight | The same weight with a .35 px stroke | A heavier name is wider, so the names beside it moved at every choice | this skill |
| English words only, with a function to hand in another table | English and Korean side by side in `rec-strings.js`, added to `i18n.js` | One button in the header changes the whole site; a missing word is seen in review and by the test | this skill |

## Rejected

- **Ticking a to-do on the site.** The site cannot write to the repository (next point); a box that only looks as if it could be
  pressed was tried and taken out (3613ae6).
- **Editing logs inside the site.** It would need write access to GitHub from the server, a merge story, and a second
  editor. GitHub's own editor (one link away) already does this, with history.
- **One shared weekly document.** Conflicts, and nobody knows who wrote what.
- **Locking by branch protection on folders.** GitHub has no per-folder write lock; the Action is the simplest check.
- **Hiding closed weeks.** They are the record; they stay readable, only their edit links go.
