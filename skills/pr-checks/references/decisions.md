# Decisions, and the errors on the way

Each row: what was there before, what is there now, and why. "Source" names the commit of the source repository.

## site-build

| Before | After | Why | Source |
|---|---|---|---|
| `build.py --check` on the laptop was the only test before a merge | A workflow that runs `build.py --check` and then bundles the Functions with `wrangler@3.101.0` | The first deploy after a new feature failed on Cloudflare: a Function imported a JSON file with `import list from "./x.json" with { type: "json" }`. Node and a newer wrangler take it; the bundler of Pages' build image at the time (wrangler 3.101.0 with esbuild 0.17) does not. A failed build still counts as one of the month's builds and leaves the old site up | 0918159 |
| The data as a JSON import | A JavaScript module (`export default {…}`), or a file under `/data/` read at run time | Works with every bundler; the check above proves it on every pull request | 0918159 |
| A newer `npx wrangler` in the check | The version pinned to what Pages uses | A check with a newer bundler passes what Pages refuses. When Pages' build image changes, change the pin with it | 0918159 |

## member-scope

| Before | After | Why | Source |
|---|---|---|---|
| A list in the rules of what members may write | A check that turns the pull request red, and `CODEOWNERS` for the frame | A rule that only an assistant reads is broken by accident; a red check is noticed before the merge | 3658804 |
| Members could add research only | Members may change everything but the frame of the site and somebody else's own files | The owner widened it: research, theory, references, code, reports and READMEs are open; only what can break the site, the checks or the shared rules stays with the owner | 82765ea |
| The workflow ran the head's copy of the script | `git show "$BASE:tools/check_member_scope.py"` into the runner's temp folder, and the account list and `team.json` read from the base commit | Otherwise a pull request could change the check, or add its author as owner, and pass itself | 3658804 |
| A moved file counted once | `--no-renames`: a move counts for its old and its new path | Moving somebody else's log away is a change of that log, and must be refused like one | 3658804 |
| Paths as git printed them | `unicodedata.normalize("NFC", …)` | A name made on a Mac can arrive decomposed (NFD); normalised, the same name always compares the same | 3658804 |
| Any file name | English letters, digits, `.`, `-`, `_` | Spaces and other letters break links on the site and in shells | 3658804 |
| `papers.csv` not looked at | Every row has the header's number of columns | The site reads the file; an unquoted comma in a title moves every later field of its row | 3658804 |
| Verification rows could be deleted | A row stays; a wrong result is marked `rejected` | The table is the record of how each AI result was checked: deleting a row rewrites that record | 0262423 |
| An AI conversation could be committed | `conversations/` belongs to the frame; conversations go up on the site (`ai-log`) | A conversation in git stays in the history for good, with whatever was in it | 8d8f8fa |
| The rules check had a job of its own | Its two steps in the `member-scope` job | Every job costs at least one minute | 82765ea |

## Drafts and minutes

| Before | After | Why | Source |
|---|---|---|---|
| Checks on every push of a pull request, drafts included | `types: [opened, synchronize, reopened, ready_for_review]` and `if: ${{ !github.event.pull_request.draft }}` | GitHub sends a notification of a finished run to the person who triggered it, and half-done work fails often. The owner asked that a change of the repository send no mail while it is on the way | 9a44de7 |
| Merge when the draft is lifted | Lift, then wait for the run | A job skipped by its `if:` looked passed, so a required check did not hold a merge back while the real run had not started | 9a44de7 |
| Checks also on `push` to `main` | Pull requests only | The merged commit had been checked as a pull request a minute before; the second run only cost minutes | 4fda085 |
| `run-guide` had a first job that looked for the guide and skipped the second | A `paths:` filter, and a guide without `bash check` blocks fails | The extra job cost a minute on every pull request; a check that is grey until the code exists looked like a pass | 4fda085 |
| Every check required | Only `member-scope` required | A workflow skipped by `paths:` leaves its required check pending, and the merge waits for ever | (setup) |
| GitHub stopped the checks when the month's minutes were gone | The owner's pull requests skip GitHub until the reset date, and `local_checks.py` runs the same steps on the owner's machine; its table goes into the pull request, and the pull request merges only with the table for its newest head saying all passed | The repository is private and the allowance of the month was spent; the owner decided to check on the own machine until the minutes begin anew | 4fda085 |

## local_checks.py

| Before | After | Why | Source |
|---|---|---|---|
| (none) | It reads the steps out of `.github/workflows/` | One place for what a check does: a second list of commands would drift from the workflows | 4fda085 |
| (none) | The merge of head into base, built with `git merge-tree --write-tree` and `commit-tree` | That is the commit GitHub checks (`GITHUB_SHA` of a pull request); checking the branch alone misses what changed on `main` meanwhile | 4fda085 |
| (none) | Each workflow in its own detached worktree, in parallel, removed in a `finally` | The checks may write files; one must not see another's, and nothing may be left in the repository | 4fda085 |
| (none) | A `run:` with `${{ }}` is refused | It cannot be filled in off GitHub, and running it with the braces left in would pass or fail by chance | 4fda085 |
| (none) | `python3.12` first on `PATH` when it is installed | As on the runner (`setup-python 3.12`), so a script that works here works there | 4fda085 |
| The table did not say how it was called | The command line is in the table | A table made with `--all` or another base looked the same as a normal one | 50d3444 |
| A fixed list of the source's four checks | (this skill) every workflow with a `pull_request` trigger, and the steps after a failure that say `!cancelled()` or `always()` | Any repository, any number of checks, the same order of steps as on GitHub | this skill |

## run-guide

| Before | After | Why | Source |
|---|---|---|---|
| A guide checked by reading it | The blocks marked `bash check` run on a clean runner on every pull request that changes `code/` | So the team knows that the guide works on a clean machine before it hands the code in, not only on the author's machine | 09f0e58 |
| Every block run | Only `bash check` blocks; every other block is documentation | A guide also shows output and commands for another system; those must not run | 09f0e58 |
| One shell for the whole guide | Each block its own `bash -euo pipefail`; files and one virtual environment carry over, variables and `cd` do not | A reader runs one block after another in a fresh terminal: what the next block needs must be in a file or installed, never in a variable | 09f0e58 |
| (none) | `limit=SECONDS` on a block, 900 s for all, and the block's whole process group killed at its end | A block that hangs must not hold the runner for its 20 minutes, and a background job left behind by a block that passed must not run into the next | 09f0e58 |
