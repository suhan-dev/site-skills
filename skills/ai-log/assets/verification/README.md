# verification

What the team took from AI tools and from the literature, and how each result was checked. One row per result. The site
shows the rows under **AI log → Verification**, where **Copy table** and **CSV** give them for the appendix of a report.

```
verification/
  template.csv                the header line, to copy
  alex/alex-<topic>.csv       one folder per member id (site/data/team.json); each file name starts with that id,
  blair/blair-<topic>.csv     so two members never make the same row id
```

Filled examples, with every kind and state: `assets/demo/verification/` of the `ai-log` skill.

## Columns

UTF-8 CSV with this first line. English text. Quote a text that holds a comma.

`id,date,kind,tool,asked,result,check,how,status,checked_by,refs,conversation`

| Column | What goes in |
|---|---|
| `id` | file name + two or more digits: `alex-heat-model-01`. Never reused or renumbered: reports cite it |
| `date` | `YYYY-MM-DD`, in the team's time zone |
| `kind` | `ai` (an AI tool gave it) or `literature` (read from a paper, datasheet or standard) |
| `tool` | AI: `Claude Code`, `Codex`, `ChatGPT`, … (no model id). Literature: first author, year, short title |
| `asked` | what was asked, or what was looked up, in one sentence |
| `result` | the answer that was taken, with its number and unit |
| `check` | `paper` (compared with the original text), `script` (recomputed by code), `derivation` (derived by hand: limits, dimensions), `test` (automatic test), `none` (not checked yet) |
| `how` | what was compared with what, and how it came out, in one sentence. A wrong answer is kept: say what was wrong |
| `status` | `verified`, `pending` or `rejected` |
| `checked_by` | a member id, or the AI tool that did the check. Empty while `check` is `none` |
| `refs` | separated by spaces: DOIs (`doi:10.…`), repository paths (`code/fit/cooling.py`), commits (`commit:abc1234`), https links |
| `conversation` | `<member>/<conversation>` as in its address on the AI log (`#ai/alex/heat-model` → `alex/heat-model`). Empty if it is not there |

## Rules

- `verified` needs a `check` other than `none`, a `how` and at least one entry in `refs`. For literature, `verified` means
  the original text was opened, not the abstract.
- An AI checking its own answer by asking itself again is not a check. Use the paper, a script, a derivation or a test.
- When something changes, change the row (`status`, `how`), not its id. Never delete a row, rejected ones least of all:
  a result that turned out wrong stays, marked `rejected`, with what was wrong in `how`.
- No emails, phone numbers, keys or passwords. The check refuses them.
- A row's address on the site is `#ai/checks/<id>`; `#ai/checks/<topic>` shows one file, `#ai/checks/<conversation id>`
  the rows of one conversation.

`python3 build_verification.py --check` checks every row. In a pull request the skill `pr-checks`
(`tools/check_member_scope.py`) guards the same format, and also what one file alone cannot show: that no row was deleted
and that a member changed only their own folder. For a report written outside the site, `python3 tools/verification_table.py`
prints the appendix table (`--topic alex-heat-model`, `--status verified,rejected`).
