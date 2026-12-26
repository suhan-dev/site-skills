# Minutes and builds

Two free allowances decide how often the checks and the deploys may run. Both were read on 2026-12-26; check them again
before relying on a number.

## GitHub Actions

| | Free | Pro | Source |
|---|---|---|---|
| Minutes a month for private repositories | 2,000 | 3,000 | [Product usage included with each plan](https://docs.github.com/en/billing/reference/product-usage-included) |
| The same as money (the newer way GitHub writes it) | $12 | $18 | [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), at $0.006 a minute for a 2-core Linux runner |
| Public repositories, standard runners | free | free | "GitHub Actions usage is free for standard GitHub-hosted runners in public repositories, and for self-hosted runners." (same page) |
| When the allowance is gone | without a payment method "usage is blocked once you use up your quota"; with one, more minutes are billed unless a budget stops them | | [Billing and usage](https://docs.github.com/en/actions/concepts/billing-and-usage) |
| When it begins anew | "at the start of each billing cycle" | | same page |

The minutes are those of the account that owns the repository, for every pull request in it.

What a check costs here. A job is billed in whole minutes, rounded up, so a job of 8 seconds costs one minute.

| Workflow | Runs on | About |
|---|---|---|
| `member-scope` | every pull request that is not a draft, and each push to it | 1 minute (two steps, one job) |
| `site-build` | the same, when `site/`, `functions/`, `lib/`, `build.py` or `tools/` changed | 1 to 2 minutes (`npx` downloads wrangler each time) |
| `record-lock` | the same, when `logs/` changed | 1 minute |
| `run-guide` | the same, when `code/` changed | as long as the guide, at most 20 minutes |

So a team that pushes 30 times a day to pull requests that touch the site spends about 90 minutes a day, which is the
whole Free allowance in three weeks. What the source did about it, in this order:

1. No run on a draft, and so no run for each push of work on the way.
2. No run on the push to `main` after a merge: the same commit was checked as a pull request.
3. `paths:` on every workflow that does not concern every change.
4. No job whose only task is to decide whether another runs (it costs a minute of its own); a `paths:` filter does that.
5. The rules check moved into the `member-scope` job instead of a job of its own.
6. When the month's minutes were still gone: the owner's pull requests checked on the owner's machine with
   `tools/local_checks.py` until the reset date ([setup.md](setup.md), section 4).

GitHub also sends the person who triggered a run a notification when it completes ("you'll receive a notification when
any workflow runs that you've triggered have completed", [Notifications for workflow runs](https://docs.github.com/en/actions/concepts/workflows-and-actions/notifications-for-workflow-runs)),
so fewer runs is also less mail.

## Cloudflare Pages builds

Every merge into `main` is one build of the site, and the free plan has a limited number of builds a month. A merge that
changes nothing the site shows (a log, a plan, a note the site does not read) starts its commit message with
`[CF-Pages-Skip]`, and Pages builds nothing. The numbers, their source and how to batch merges are in
`cloudflare-free-plan` ([references/limits.md](../../cloudflare-free-plan/references/limits.md),
[references/traffic.md](../../cloudflare-free-plan/references/traffic.md)).

`site-build` is the one check that saves builds too: a merge that would fail on Cloudflare costs a build and leaves the old
site up, and the check finds the same failure before the merge.
