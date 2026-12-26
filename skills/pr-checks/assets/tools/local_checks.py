#!/usr/bin/env python3
"""Runs the checks of a pull request on this machine: the very steps that stand in .github/workflows/, on the merge of head into base.

GitHub does the same on its own machines. When the minutes of the month are used up (a private repository on a free or Pro
account), GitHub can be told to skip the owner's pull requests until the minutes begin anew, and this takes its place
(skills/pr-checks, references/minutes.md). The table at the end goes into the text of the pull request.

    python3 tools/local_checks.py [base] [head] [--login <author on GitHub>] [--all]

base is origin/main and head is HEAD if nothing else is said. Commits are checked, not what lies uncommitted in the folder.
A check whose files did not change is left out, as on GitHub; --all runs it all the same. Needs git 2.38+ (merge-tree
--write-tree), bash, Python 3.12 and Node; ends with 1 if a check fails.

Every workflow with a pull_request trigger is a check. What this reads of a workflow: its `paths:` (one inline list) and the
`run:` steps of its jobs, in order (`run: x` or `run: |`). `uses:` steps are not run: this machine has the tools already.
A `run:` with `${{ }}` in it is refused (only GitHub can fill it in): pass such a value through the step's `env:`, and this
script sets BASE, HEAD, GITHUB_SHA, LOGIN and RUNNER_TEMP itself. After a step fails, the job stops, except for the steps
marked `if: ${{ !cancelled() }}` or `always()`, as on GitHub.
"""
import argparse
import concurrent.futures
import datetime
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import textwrap
import time

SECONDS = 1200  # one step's limit
ZONE = os.environ.get("CHECKS_TZ", "{{TIMEZONE}}")  # the team's time zone, for the time in the table


def git(*args, cwd=None):
    r = subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"git {' '.join(args)}: {(r.stderr or r.stdout).strip()}")
    return r.stdout.strip()


def steps(text):
    """[(name, commands, keeps_going)] of the `run:` steps of a workflow, in their order. Only the plain form: `run: x` or `run: |`.
    keeps_going: the step has `if: ${{ !cancelled() }}` or `always()`, so it runs after an earlier step failed."""
    out, name, goes, lines = [], "", False, text.splitlines()
    for i, line in enumerate(lines):
        if re.match(r"\s*- ", line):
            name, goes = "", False
        if m := re.match(r"\s*(?:- )?name:\s*(.+)", line):
            name = m[1].strip()
        if re.match(r"\s*(?:- )?if:.*(!cancelled\(\)|always\(\))", line):
            goes = True
        if m := re.match(r"(\s*(?:- )?)run:\s*(.*)", line):
            run = m[2].strip()
            if run in ("|", "|-", ">"):
                block = []
                for after in lines[i + 1:]:
                    if after.strip() and len(after) - len(after.lstrip()) <= len(m[1]):
                        break
                    block.append(after)
                run = textwrap.dedent("\n".join(block)).strip()
            out.append((name or run.splitlines()[0], run, goes))
    return out


def wanted(text, changed):
    """Whether the `paths:` of a workflow name one of the changed files. A workflow without them is always wanted."""
    m = re.search(r"^\s*paths:\s*(\[.*\])\s*$", text, re.M)
    if not m:
        return True
    fits = lambda path, p: path.startswith(p[:-2]) if p.endswith("/**") else path == p  # noqa: E731
    return any(fits(path, p) for path in changed for p in json.loads(m[1]))


def checks(rev):
    """{name: text} of the workflows at a commit that run on pull requests."""
    names = git("ls-tree", "--name-only", f"{rev}:.github/workflows").splitlines() if git("ls-tree", rev, ".github/workflows") else []
    found = {}
    for n in sorted(names):
        if n.endswith((".yml", ".yaml")):
            text = git("show", f"{rev}:.github/workflows/{n}")
            if re.search(r"^\s*(-\s*)?pull_request\b|on:\s*\[[^\]]*pull_request", text, re.M):
                found[n.rsplit(".", 1)[0]] = text
    return found


def run(name, text, tree, temp, env):
    """(passed, seconds, what it said) of one workflow in its own copy of the files."""
    said, start = [], time.monotonic()
    todo = steps(text)
    if not todo:
        return False, 0, "no step was found in the workflow"
    passed = True
    for title, commands, goes in todo:
        if not passed and not goes:
            continue
        if "${{" in commands:
            return False, 0, f"{title}: only GitHub can fill in the ${{{{ }}}} of this step; give it an `env`"
        try:
            r = subprocess.run(["bash", "-eo", "pipefail", "-c", commands], cwd=tree, env={**env, "RUNNER_TEMP": str(temp)}, stdin=subprocess.DEVNULL,
                               stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace", timeout=SECONDS)
            said.append(f"$ {title}\n{r.stdout.strip()}")
            ok = r.returncode == 0
        except subprocess.TimeoutExpired:
            said.append(f"$ {title}\nnot done after {SECONDS} s")
            ok = False
        passed = passed and ok
    return passed, time.monotonic() - start, "\n".join(said)


def now():
    try:
        from zoneinfo import ZoneInfo
        zone = ZoneInfo(ZONE)
    except Exception:  # an unfilled placeholder or no time-zone data: the machine's own
        return datetime.datetime.now().astimezone().strftime("%Y-%m-%d %H:%M %Z")
    return datetime.datetime.now(zone).strftime("%Y-%m-%d %H:%M %Z")


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("base", nargs="?", default="origin/main")
    a.add_argument("head", nargs="?", default="HEAD")
    a.add_argument("--login", help="the author of the pull request on GitHub (default: the first owner in .github/member-scope.json)")
    a.add_argument("--all", action="store_true")
    a = a.parse_args()
    os.chdir(git("rev-parse", "--show-toplevel"))
    if a.base.startswith("origin/") and subprocess.run(["git", "fetch", "-q", "origin", a.base[7:]]).returncode:
        sys.exit(f"{a.base} could not be fetched, so nobody knows whether it is the newest")
    base, head = git("rev-parse", a.base + "^{commit}"), git("rev-parse", a.head + "^{commit}")
    if git("status", "--porcelain"):
        print("Note: what is not committed yet is not checked.\n")
    # the commit GitHub would check: head merged into base. It belongs to no branch. A conflict stops here, as on GitHub
    merge = git("-c", "user.name=local", "-c", "user.email=local@localhost", "commit-tree", git("merge-tree", "--write-tree", base, head).splitlines()[0], "-p", base, "-p", head, "-m", "local checks")
    changed = git("-c", "core.quotepath=off", "diff", "--name-only", f"{base}...{head}").splitlines()
    flows = checks(merge)
    if a.login is None:
        try:
            a.login = (json.loads(git("show", f"{merge}:.github/member-scope.json")).get("owner") or [""])[0]
        except SystemExit:
            a.login = ""
    results = {}
    with tempfile.TemporaryDirectory(prefix="local-checks-") as t:
        temp, trees = pathlib.Path(t).resolve(), []
        env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
        env.update(BASE=base, HEAD=head, GITHUB_SHA=merge, LOGIN=a.login, CI="true")
        if python := shutil.which("python3.12"):  # as on GitHub
            (temp / "bin").mkdir()
            for n in ("python", "python3"):
                (temp / "bin" / n).symlink_to(python)
            env["PATH"] = f"{temp / 'bin'}{os.pathsep}{env['PATH']}"
        version = lambda *c: (subprocess.run(c, env=env, capture_output=True, text=True).stdout or "none").strip()  # noqa: E731
        with_ = f"{version('python3', '--version')}, Node {version('node', '--version').lstrip('v') if shutil.which('node') else 'none'}"
        try:
            for name, text in flows.items():
                if a.all or wanted(text, changed):
                    trees.append(temp / name)
                    git("worktree", "add", "-q", "--detach", str(trees[-1]), merge)
                    (temp / f"{name}-temp").mkdir()
            with concurrent.futures.ThreadPoolExecutor() as pool:
                jobs = {pool.submit(run, d.name, flows[d.name], d, temp / f"{d.name}-temp", env): d.name for d in trees}
                for job in concurrent.futures.as_completed(jobs):
                    results[jobs[job]] = job.result()
                    print(f"{jobs[job]}: {'passed' if results[jobs[job]][0] else 'FAILED'}", flush=True)
        finally:
            for d in trees:
                subprocess.run(["git", "worktree", "remove", "--force", str(d)], capture_output=True)
            subprocess.run(["git", "worktree", "prune"], capture_output=True)
    failed = [n for n in flows if n in results and not results[n][0]]
    for n in failed:
        print(f"\n{'=' * 20} {n}\n{results[n][2][-6000:]}")
    rows = [f"| {n} | {'**failed**' if n in failed else 'passed' if n in results else 'not needed, its files did not change'} | {f'{results[n][1]:.0f} s' if n in results else ''} |" for n in flows]
    print(f"\n## Checked on our own machine instead of on GitHub\n\nHead `{head[:10]}` merged into `{a.base}` at `{base[:10]}`, {now()}, {with_}: "
          f"{'**' + ', '.join(failed) + ' failed**' if failed else 'all passed'}. `{' '.join(['python3 tools/local_checks.py', *sys.argv[1:]])}`\n\n| Check | Result | Time |\n|---|---|---|\n" + "\n".join(rows))
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
