# Verification: how each result was checked

A competition or a course that allows AI tools usually asks two things: which tools were used, and how their answers were
checked. The conversations answer the first. **Verification**, the second sub-tab of the AI log, answers the second:
one row for every result the team took from an AI tool or from the literature, with how it was checked, who checked
it, and what it rests on. It ships in this skill because its rows point at conversations (`alex/fit-cooling-curve`) and
a conversation shows how many rows name it.

Files: `assets/verification/` (README and template), `assets/build_verification.py`, `assets/site/js/verify.js`,
`assets/site/css/verify.css`, `assets/tools/verification_table.py`, `assets/tools/test_verification.py`. Filled examples:
`assets/demo/verification/`.

## The files

`verification/<member id>/<member id>-<topic>.csv`, UTF-8, the first line exactly

```
id,date,kind,tool,asked,result,check,how,status,checked_by,refs,conversation
```

Every column, with its allowed words, is in `assets/verification/README.md`, which goes into the team's repository. In
short:

- **`id`** = the file name and two or more digits (`alex-heat-model-01`). A report cites it, so it is never reused or
  renumbered. The file name starts with the member's id so two members can never make the same id.
- **`kind`** `ai` or `literature`; **`check`** `paper`, `script`, `derivation`, `test` or `none`; **`status`**
  `verified`, `pending` or `rejected`.
- **`verified`** needs a check other than `none`, a `how` and at least one `ref`. `checked_by` stays empty while
  `check` is `none`.
- **Rows are never deleted.** A result that turned out wrong stays, marked `rejected`, with what was wrong in `how`. A
  log of only right answers says nothing about how they were checked.
- An AI asking itself again is not a check.

The format is the one the `pr-checks` skill guards in pull requests (`tools/check_member_scope.py`): the same file
names, header, row ids and the rule that a row is never deleted, plus what one file alone cannot show: that a member
changed only their own folder. Keep the two in step; if a team changes a column here, it changes it there too.

## The build

`build_verification.py` lies beside `build.py` (`team-site-setup`) and is one more step of it:

```python
from build_verification import verification, check_verification
STEPS = {"build": build_info, "verification": verification}   # → dist/data/verification.json
# in check():  for p in check_verification(team): print("✗ " + p)  … and exit 1 if there was one
```

Or alone: `python3 build_verification.py --out dist`, `python3 build_verification.py --check`. Python 3.9+, standard
library only.

- A row that is not well formed is left out of the site, and `--check` names it with its file and line.
- `refs` become links: `doi:` to doi.org, a path that exists in the repository to its file on GitHub, `commit:` to the
  commit, an `https://` address to itself. Anything else stays as text.
- `conversation` is kept only when it has the shape `<member>/<id>`; of a member who has a list in `sources.js`, only
  when it is on that list. The conversation itself is in D1, so the build cannot see whether it exists.
- Email addresses, phone numbers, keys and passwords are refused in these files whatever `MASK_CONTACTS` says: they
  are in the repository, which may be public.

## The page

`#ai/checks`, drawn by `createVerify()` in `verify.js`; `ailog.js` creates it and hands it the address.

- **Filters** in one row: status (All, Verified, Pending, Rejected), kind (AI, Literature), member, each with its
  count; a search over id, tool, question, result, how and refs. A count shows what its button would give with the
  other filters as they are.
- **Rows by file**: the topic's title (the file name without the member's id, "Heat model"), the member's colour and
  name, then each row: status mark, id (a link to itself), the question, the result, tool and date; on the right the
  check and how, who checked it, the refs and a link to the conversation.
- **Copy table** puts the rows on screen on the clipboard as a Markdown table for a report's appendix; **CSV** downloads
  them (with a byte-order mark, so a spreadsheet reads UTF-8).
- **Addresses**: `#ai/checks/<row id>` marks one row (what a report cites), `#ai/checks/<topic>` shows one file,
  `#ai/checks/<conversation id>` the rows of one conversation. A conversation's meta line links there as
  **Verification · N**.

For a report written outside the site: `python3 tools/verification_table.py [--topic a,b] [--status verified,rejected]`
prints the same Markdown table.

## The rule in the team's repository

The `team-project-playbook` has no rule about verification. The line to add, with the next free number, is in
[teammates.md](teammates.md).
