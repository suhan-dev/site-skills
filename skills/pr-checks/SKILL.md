---
name: pr-checks
description: Add the checks every pull request of a team repo runs - the site built as Cloudflare Pages builds it, who may change what, the code's run guide - that send no mail while a pull request is a draft, cost few GitHub minutes, and run on your own machine with the same steps when the month's minutes are used up.
---

# Pull request checks

Three GitHub Actions workflows and their scripts, for a team repository built with this library: **site-build** builds
the site and bundles its Functions exactly as Cloudflare Pages will, so a merge can't break the live site;
**member-scope** turns a member's pull request red when it changes the frame of the site or somebody else's log;
**run-guide** runs the code package's run guide on a clean machine, so the guide that goes out with the code works. None
of them looks at a draft, so work on the way sends nobody a mail about a failed run. And when a private repository has
used up its free minutes for the month, `tools/local_checks.py` runs the very same steps on your own machine, on the
merge of head into base, and prints a table for the pull request's text.

The weekly log's `record-lock` (from `weekly-research-log`) and the rules check (`team-project-playbook`) follow the same
pattern and run under the same script.

## When to use / when not to

- Use on a team repository from `team-site-setup` with more than one person writing to it, a ruleset on `main` and
  `.github/CODEOWNERS` (`team-project-playbook`).
- Use `site-build` on every site with Pages Functions: it is the check that catches what only Cloudflare's own build
  refuses.
- Use `run-guide` when the team hands in code with a guide for running it (a course, a competition, a paper's artifact).
- Use `local_checks.py` when GitHub stops running the checks of a private repository because the month's minutes are
  gone, or to see before pushing what the checks will say.
- Not needed for a public repository's minutes: standard runners are free there ([references/minutes.md](references/minutes.md)).
  The checks themselves still help.
- Not a test runner for the site's own tests: those run on the machine that changes the code (each skill's
  `tools/test-*.mjs`). A check here is what must hold before a merge, whoever made the change. The numbers of reports
  (`checked-research`) and the guide for assistants (`study-with-an-assistant`) are such checks: one step each in `site-build`.

## What you get

| Path in `assets/` | What it is |
|---|---|
| `.github/workflows/site-build.yml` | `python3 build.py --check`, then `npx -y wrangler@3.101.0 pages functions build`: the wrangler that Pages' build image used when this was written, with its old esbuild |
| `.github/workflows/member-scope.yml` | the scope check with the base commit's copy of the script, and the two steps of the playbook's `rules.yml` in the same job |
| `.github/workflows/run-guide.yml` | the run guide's `bash check` blocks on a clean runner with Python 3.12, only when `code/` changes |
| `.github/member-scope.json` | the owner's GitHub accounts, and each member's account → member id |
| `tools/check_member_scope.py` | what a member may change: everything but the frame (the site, the tools and checks, the shared rules) and somebody else's log, checks or plan; also the columns of `references/papers.csv` and the rows of `verification/` |
| `tools/check_run_guide.py` | runs the fenced blocks marked `bash check` of a guide, in order, each in its own `bash -euo pipefail`, with time limits; exit 2 for a guide with nothing to run |
| `tools/local_checks.py` | every workflow with a `pull_request` trigger, step by step, on the merge of head into base, each in its own worktree, in parallel; a Markdown table at the end |
| `tools/test_member_scope.py` | 51 cases in a throwaway repository |
| `tools/test_run_guide.py` | 9 cases: missing guide, nothing to run, wrong options, files and the virtual environment carrying over, pipefail, unset variables, a block's limit with a background job, the overall limit |
| `tools/test_local_checks.py` | 10 tests: every step of the shipped workflows is found, `paths:`, steps that go on after a failure, pass and fail, the login, a step GitHub must fill in, the merge and not the folder, a conflict |

## Steps

1. Have `team-site-setup` (its `build.py --check`), `team-project-playbook` (rules, `CODEOWNERS`, the ruleset) and, if the
   team keeps logs, `weekly-research-log` in place.
2. Copy `assets/.github/` and `assets/tools/` into the repository. Fill `{{OWNER_LOGIN}}` in `member-scope.json` and put
   every member's GitHub login beside their member id from `site/data/team.json`. List the owner's second account too,
   if there is one (a laptop's, an assistant's).
3. Make `FRAME` in `check_member_scope.py` say what this repository calls its frame, the same as `.github/CODEOWNERS` and
   `rules/members.md`. If the team has no AI log or no verification files, leave those lines: they only refuse.
4. `run-guide`: fill `{{RUN_GUIDE}}` (for example `code/RUN.md`). In the guide, mark the blocks that must work as
   ```` ```bash check ```` (with `limit=300` for a slow one). Every other block stays documentation. Delete the
   workflow if the team hands in no code.
5. If `team-project-playbook`'s `.github/workflows/rules.yml` is there, delete it: its two steps are in
   `member-scope.yml` now, and every job costs whole minutes.
6. Run the tests: `python3 tools/test_member_scope.py` (51 of 51), `python3 tools/test_run_guide.py` (9 of 9),
   `python3 tools/test_local_checks.py` (10 tests, OK).
7. Push on a branch and open a pull request **as a draft**. Nothing runs. Mark it ready for review: the checks run.
8. Settings → Rules → Rulesets → `main`: require the status check `member-scope` only ([references/setup.md](references/setup.md)).
9. Before lifting a draft, run what the checks will run: `python3 tools/local_checks.py` (it takes `origin/main` and
   `HEAD`). It must end with "all passed".
10. In a month whose minutes are used up, follow "When the minutes are used up" in
    [references/setup.md](references/setup.md): GitHub skips the owner's pull requests until the reset date, and the table of
    `local_checks.py` for the newest head goes into the pull request's text before it is merged.

## Rules

- **A pull request can't loosen its own check.** The workflow runs the base commit's copy of `check_member_scope.py`
  and `check_run_guide.py`, and the script reads `member-scope.json` and `team.json` from the base commit. A change of the
  check takes effect from the next pull request.
- **Drafts are not checked.** GitHub sends the notification of a finished run to the person who triggered it, and a
  failed run on every push of half-done work fills that person's inbox. `types` lists `ready_for_review`, so lifting the
  draft runs everything. After lifting, wait for the real run: a job skipped by its `if:` looked passed on the source
  repository.
- **One required check.** Only `member-scope` runs on every pull request. `record-lock` and `run-guide` run only when
  their folders change, and a workflow skipped by its `paths:` leaves a required check pending, which blocks the merge.
- **Few minutes.** No checks on pushes to `main` (the merge was checked as a pull request), `paths:` on every workflow
  that does not concern every change, and no extra job to decide whether to run (each job is rounded up to whole minutes).
- **No `${{ }}` inside `run:`.** Values come in through `env:`. Then the same step runs on a laptop, and a pull request
  title can't be pasted into a shell.
- **The run guide must have something to run.** No guide, or a guide without a `bash check` block, is a failure (exit 2),
  never a pass. A block's background job is killed with its process group.
- **Local checks check commits.** `local_checks.py` builds the merge commit with `git merge-tree --write-tree` and runs each
  workflow in its own detached worktree, so nothing uncommitted counts and nothing is left behind.
- **A merge that changes nothing on the site skips the Cloudflare build**: start its message with `[CF-Pages-Skip]`
  (`cloudflare-free-plan`, references/limits.md).
- **When a check is red, undo the change.** Do not argue with it, and never edit a check inside the pull request that it
  stops: the base copy runs anyway.

## Configuration

| Placeholder | Where | Meaning | Example |
|---|---|---|---|
| `{{OWNER_LOGIN}}` | `.github/member-scope.json` | the GitHub account that keeps the frame (the same as in `CODEOWNERS`) | `alex-login` |
| members | `.github/member-scope.json` | GitHub login → member id from `site/data/team.json` | `"Blair-Login": "blair"` |
| `{{RUN_GUIDE}}` | `.github/workflows/run-guide.yml` | the run guide of the code package | `code/RUN.md` |
| `{{TIMEZONE}}` | `tools/local_checks.py` (`ZONE`, or the variable `CHECKS_TZ`) | the team's IANA zone, for the time in the table | `Asia/Seoul` |
| `FRAME` | `tools/check_member_scope.py` | what only the owner changes, with the reason a member is shown | site, functions, lib, build.py, tools, .github, rules |
| `paths:` | each workflow | the files that can break this check; keep it one inline list (`local_checks.py` reads it) | `["site/**", "build.py"]` |

## Self-check before shipping

- [ ] The three tests pass with the counts above.
- [ ] A draft pull request shows no run. Lifted, `member-scope` runs, and `site-build` runs when `site/` changed.
- [ ] A member's pull request that changes `site/` is red with "the frame of the site: the owner keeps it"; the same
      member's own log is green.
- [ ] A pull request that edits `check_member_scope.py` to always pass is still judged by the old copy.
- [ ] `python3 tools/local_checks.py` on a clean branch ends with "all passed" and leaves no worktree (`git worktree list`).
- [ ] The ruleset requires `member-scope` only.
- [ ] `bash tools/privacy-scan.sh`: `member-scope.json` holds logins, never addresses.

## References

- [references/setup.md](references/setup.md): the ruleset, the first run, when the minutes are used up, the table for the
  pull request, what each failure means.
- [references/minutes.md](references/minutes.md): GitHub's minutes and Cloudflare's builds, with sources and dates, and what
  each workflow costs.
- [references/decisions.md](references/decisions.md): every decision with its reason, and the errors met on the way.

Origin: the NAND Capstone 2026 Winter team site.
