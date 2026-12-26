# Setting the checks up

## 1. The ruleset on `main`

Settings → Rules → Rulesets → **New ruleset** → **New branch ruleset** (or edit the one `team-project-playbook` made).

- Ruleset name `main`; Enforcement status **Active**; Bypass list: **Add bypass → Repository admin**, so the owner's own
  sessions can still merge.
- Target branches: **Add target → Include default branch**.
- Rules: **Restrict deletions**, **Block force pushes**, **Require a pull request before merging** (required approvals 0,
  tick **Require review from Code Owners**), **Require status checks to pass** → **Add checks** → `member-scope`. The
  name appears in the list after the workflow has run once.
- Leave `record-lock`, `run-guide` and `site-build` out of the required checks. They run only when their `paths:` change,
  and GitHub keeps a required check of a workflow skipped by its `paths:` "Pending", which blocks the merge.

Then a member's pull request that leaves the frame alone merges as soon as `member-scope` is green (they press Merge
themselves), and one that touches the frame also waits for the owner's review (`CODEOWNERS`).

## 2. The first run

1. Push the workflows on a branch and open the pull request as a **draft**: the Checks tab stays empty.
2. **Ready for review**: `member-scope` runs (and `site-build` if `site/`, `functions/`, `lib/`, `build.py` or `tools/`
   changed).
3. `member-scope` says `… is the owner, nothing to limit` for the owner's accounts, and for a member
   `member-scope: N file(s) by <login> (<id>); the frame of the site and the others' logs are untouched`.

## 3. Before lifting a draft

```bash
python3 tools/local_checks.py            # origin/main and HEAD: the same steps, on the merge GitHub will make
python3 tools/local_checks.py --all      # also the checks whose files did not change
python3 tools/local_checks.py origin/main my-branch --login Blair-Login   # as a member's pull request would be checked
```

It needs git 2.38 or later (`merge-tree --write-tree`), bash, Python 3.12 (`python3.12` is put first on `PATH` when it
is installed, as on GitHub) and Node 22 for `site-build`. It checks commits, never the folder: commit first. A conflict
with the base stops it with git's `CONFLICT` line, as GitHub would refuse to run the checks at all.

## 4. When the minutes are used up

A private repository on GitHub Free gets 2,000 minutes a month, on Pro 3,000 ([minutes.md](minutes.md)). Without a payment
method GitHub stops running jobs when they are gone, and a required check that never starts blocks every merge. Until the
minutes begin anew:

1. In every workflow, add the owner's accounts to the job's `if:`, and say until when in the comment above it:

   ```yaml
   # Not for pull requests by the owner's accounts until 2027-01-01, when the minutes of the month begin anew:
   # tools/local_checks.py does it on our own machine till then. To undo: take the second half of the `if` out.
   jobs:
     member-scope:
       if: ${{ !github.event.pull_request.draft && !contains(fromJSON('["{{OWNER_LOGIN}}"]'), github.event.pull_request.user.login) }}
   ```

   The minutes belong to the account that owns the repository, whoever opened the pull request, so the members' pull
   requests use the same minutes. The source kept them on GitHub, where each member sees the result of their own pull
   request. If GitHub runs nothing at all any more, run `local_checks.py <base> <their branch> --login <their login>` for
   those too, and put the table into the pull request.
2. For each of the owner's pull requests, run `python3 tools/local_checks.py <base>` for the newest head, and put the
   table it prints into the pull request's text:

   ```markdown
   ## Checked on our own machine instead of on GitHub

   Head `1a2b3c4d5e` merged into `origin/main` at `9f8e7d6c5b`, 2027-01-08 21:40 KST, Python 3.12.8, Node 22.13.1: all passed. `python3 tools/local_checks.py`

   | Check | Result | Time |
   |---|---|---|
   | member-scope | passed | 2 s |
   | record-lock | not needed, its files did not change |  |
   | run-guide | not needed, its files did not change |  |
   | site-build | passed | 41 s |
   ```

3. Merge only when that table is for the newest head and says "all passed". A new push needs a new table.
4. On the reset date, take the second half of the `if` out again (one pull request, checked by GitHub).

Write the rule into `rules/git.md` with who decided it and until when, so every assistant knows it (`team-project-playbook`).

## 5. What a failure means

| It says | Why | What to do |
|---|---|---|
| `… (the frame of the site: the owner keeps it)` | a member changed `site/`, `functions/`, `lib/` or `build.py` | undo that change; write what should change in the log, or ask the owner |
| `… (blair's own: nobody edits somebody else's log, checks or plan)` | another member's log, verification file or plan | undo; write in your own file |
| `… this GitHub account is not in .github/member-scope.json` | an account the list does not know | the owner adds it (a pull request of the owner's own) |
| `use English letters, digits, '.', '-' and '_'` | a file name with spaces or other letters | rename it |
| `references/papers.csv: row 7 has 6 columns` | a comma in a title or an author list that was not quoted | quote the field: `"Heat, again"` |
| `… was removed (keep it; a wrong result is marked rejected)` | a verification row was deleted | put it back with `rejected` |
| `Not checked: … has no bash check blocks` (exit 2) | the run guide has nothing marked to run | mark the blocks that must work as `bash check` |
| `timed out (limit 300 s)` | one block took longer than its `limit=` | make it faster, or raise its limit; all blocks together have 900 s (`--timeout`) |
| `… only GitHub can fill in the ${{ }} of this step` | `local_checks.py` met a `run:` with an expression | move the value into the step's `env:` and use `"$NAME"` |
| `Could not resolve "./x.json"` or `Expected ";"` in `site-build`'s second step | Pages' old esbuild does not take a newer syntax, such as a JSON import with `with { type: "json" }` | write the data as a JavaScript module (`export default {…}`), or load it at run time from `/data/…json` |
| a pending `record-lock` that never starts | it was made a required check | take it out of the ruleset's required checks |
