#!/usr/bin/env python3
"""The rules and the plans of this repository: shows the ones that hold for a piece of work, and checks their form.

    python3 tools/rules.py plan --topic poll-fix --title "Poll closes too early" --files site/js/poll.js lib/poll.js
                                          # writes the plan of this branch, then shows who else works there and which rules hold
    python3 tools/rules.py for [FILES]    # the rules that hold for these files (without files: those of this branch's plan)
    python3 tools/rules.py plans          # what is in work, on every branch
    python3 tools/rules.py check          # the form of the rule files (runs on every pull request)
    python3 tools/rules.py pr BASE HEAD   # has this pull request a plan, and does the plan name what it changes?
    python3 tools/rules.py lost REV FILE… # after moving rules: every sentence of FILE at REV that stands nowhere now

A rule is two lines in AGENTS.md or rules/:

    - **A4. Deploys are grouped, a few a day.** A second sentence if it needs one.
      For: alex | From: alex, 2027-01-04 | Record: chat | Files: site/** functions/** | Check: none

The letter says who said it: U = universal, a member's own letter = that member, Q = not known yet. "For" says in whose work it
holds: everyone, or the ids of members; a "?" behind it says that this is not settled yet. Standard library only.
"""
import argparse
import collections
import datetime
import fnmatch
import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ENTRY = "AGENTS.md"
POINTERS = {"CLAUDE.md": "@AGENTS.md", "GEMINI.md": "@./AGENTS.md"}  # nothing else may stand in them, comments aside
PAGE = "HANDOFF.md"
LIMITS = {ENTRY: (120, 9000), PAGE: (80, 9000)}  # lines, bytes
PLANS = ["handoff/*.md"]
MEMBER_KEY = "team.member"  # git config team.member <id>
LETTERS = {}  # {"anna": "N"}, only where two members share a first letter or one begins with U or Q
UTC_OFFSET = 0  # hours: the team's clock gives a plan its date, also on a computer in the cloud
BASES = ("team", "competition", "law", "privacy", "repository")  # what a universal rule may rest on
STATUS = ("working", "waiting", "done", "stopped")
OLD_DAYS = 2  # a plan nobody touched for so long is shown as old
ASSISTANT = re.compile(r"claude|codex|openai|gemini|copilot|cursor|anthropic", re.I)
RULE = re.compile(r"^- \*\*([A-Z])(\d+)\. (.+?)\*\*(.*)$")
FIELDS = ("For", "From", "Record", "Files", "Check")


def members():
    """The ids from site/data/team.json, or from rules/people/ while there is no site."""
    team = ROOT / "site/data/team.json"
    if team.is_file():
        return [m["id"] for m in json.loads(team.read_text("utf-8"))["members"]]
    return sorted(f.stem for f in (ROOT / "rules/people").glob("*.md"))


def letter(member):
    return LETTERS.get(member, member[0].upper())


def git(*args, check=False):
    p = subprocess.run(["git", "-c", "core.quotepath=off", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8")
    if check and p.returncode:
        sys.exit(p.stderr.strip())
    return p.stdout.strip("\n") if p.returncode == 0 else ""


def rule_files():
    return [ROOT / ENTRY, *sorted((ROOT / "rules").rglob("*.md"))]


def read_rules(path):
    """[{id, letter, text, more, line, For, From, …}] of one file. A field that is missing is ""."""
    out, lines = [], path.read_text("utf-8").splitlines()
    for i, line in enumerate(lines):
        m = RULE.match(line)
        if not m:
            continue
        rule = dict.fromkeys(FIELDS, "") | {"id": m[1] + m[2], "letter": m[1], "text": m[3], "more": m[4].strip(), "line": i + 1,
                                            "file": path.relative_to(ROOT).as_posix()}
        for part in lines[i + 1].split(" | ") if i + 1 < len(lines) and lines[i + 1].startswith("  For: ") else []:
            key, _, value = part.strip().partition(": ")
            rule[key] = value.strip()
        out.append(rule)
    return out


def match(pattern, name):
    """`site/` and `site/**` mean everything below site; `any` means every file."""
    return pattern == "any" or pattern == name or fnmatch.fnmatch(name, pattern) or name.startswith(pattern.rstrip("*").rstrip("/") + "/") and (
        pattern.endswith(("/", "**")))


def overlap(a, b):
    stem = lambda p: "" if p == "any" else re.split(r"[*?\[]", p)[0]  # noqa: E731
    wide = lambda p: p == "any" or p.endswith("/") or "*" in p  # noqa: E731
    return match(a, b) or match(b, a) or wide(a) and wide(b) and (stem(a).startswith(stem(b)) or stem(b).startswith(stem(a)))


# ---------- plans ----------

def head_of(text):
    m = re.match(r"---\n(.*?)\n---\n(.*)", text, re.S)
    return ({k.strip(): v.strip() for k, v in (x.split(":", 1) for x in m[1].splitlines() if ":" in x)}, m[2]) if m else ({}, text)


def is_plan(name):
    return any(fnmatch.fnmatch(name, p) for p in PLANS) and not name.endswith("README.md")


def all_plans(fetch=True):
    """The open plans of every branch, the longest running first. A plan counts on the branch it names, and on main."""
    if fetch:
        git("fetch", "-q", "--prune", "origin", "+refs/heads/*:refs/remotes/origin/*")
    refs = git("for-each-ref", "--no-merged", "origin/main", "--format=%(refname:short)", "refs/remotes/origin").splitlines()
    heads = collections.defaultdict(dict)
    for line in git("grep", "-E", "^(branch|status): ", "origin/main", *refs, "--", *PLANS).splitlines():  # one call for all branches
        ref, path, key, value = line.split(":", 3)
        heads[ref, path].setdefault(key, value.strip())
    out = {}
    for (ref, path), h in sorted(heads.items(), key=lambda x: x[0][0] != "origin/main"):
        if is_plan(path) and h.get("status") in ("working", "waiting") and ref in ("origin/main", "origin/" + h.get("branch", "")):
            head, body = head_of(git("show", f"{ref}:{path}"))
            out[path] = {"path": path, "ref": ref, "changed": int(git("log", "-1", "--format=%ct", ref, "--", path) or 0), "body": body, **head}
        elif ref == "origin/" + h.get("branch", ""):
            out.pop(path, None)  # finished on its branch, not merged yet
    return sorted(out.values(), key=lambda p: (p.get("started", ""), p["path"]))


def show_plans(mine=(), own=""):
    now = datetime.datetime.now().timestamp()
    found = [p for p in all_plans() if p.get("branch") != own or not own]
    print("In work now, on every branch" if found else "Nobody else has an open plan.")
    for p in found:
        hours = (now - p["changed"]) / 3600
        age = f"{hours:.0f} h ago" if hours < 48 else f"{hours / 24:.0f} days ago"
        old = "  OLD: ask its member before you take it over" if hours > OLD_DAYS * 24 and p["status"] == "working" else ""
        nxt = re.search(r"^- \[ \] (.+)$", p["body"], re.M)
        print(f"  {p['status']}  {p.get('title', p['path'])}  ({p.get('member')}, {p.get('tool')}, since {p.get('started')}, changed {age}){old}")
        print(f"           {p['ref']}  files: {p.get('files', '')}" + (f"\n           next: {nxt[1]}" if nxt else ""))
        both = sorted({m for m in mine for t in p.get("files", "").split() if overlap(m, t)})
        if both:
            print(f"           SAME FILES AS YOU: {' '.join(both)}. The plan that started first goes first: agree, or take other files.")


def own_plan():
    branch = git("branch", "--show-current")
    for name in git("ls-files", "--cached", "--others", "--exclude-standard", "--", *{p.split("/")[0] for p in PLANS}).splitlines():
        if is_plan(name) and (ROOT / name).is_file():
            head, body = head_of((ROOT / name).read_text("utf-8"))
            if branch and head.get("branch") == branch and head.get("status") != "done":
                return name, head, body
    return None, {}, ""


def new_plan(a):
    who = whose(a.member)
    branch = git("branch", "--show-current")
    if branch in ("", "main", "master"):
        sys.exit(f"make a branch first: git switch -c {who}/{a.topic}")
    today = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=UTC_OFFSET))).date()
    path = ROOT / PLANS[0].replace("*", f"{today:%m%d}_{who}_{a.topic}")
    if path.exists():
        sys.exit(f"{path.relative_to(ROOT)} exists: go on with it, or choose another --topic")
    path.parent.mkdir(exist_ok=True)
    path.write_text("\n".join([
        "---", f"title: {a.title}", f"member: {who}", f"tool: {a.tool}", "status: working", f"started: {today}", f"branch: {branch}",
        f"files: {' '.join(a.files)}", "---", "", "## Asked", "", "- TODO: what the member asked for, in one to five lines", "", "## Plan", "",
        "- [ ] TODO: one line for each step", "", "## Stopped at", "", "- TODO: what is done, what is not, what waits on whom", ""]), "utf-8")
    print(f"{path.relative_to(ROOT)}: fill every TODO, then before the first change:\n"
          f"  git add {path.relative_to(ROOT)} && git commit -m \"Plan: {a.title}\" && git push -u origin {branch}\n")
    show_plans(a.files, branch)
    print()
    show_rules(a.files, who)


# ---------- rules ----------

def whose(given=""):
    who = given or git("config", MEMBER_KEY)
    if who not in members():
        sys.exit(f"For whom do you work? Ask, then: git config {MEMBER_KEY} <{'|'.join(members())}>")
    return who


def show_rules(files, who):
    print(f"Rules that hold here, in work {who} orders")
    last = ""
    for path in rule_files():
        for r in read_rules(path):
            people = [w.strip(" ,") for w in r["For"].split()]
            if not ("everyone" in people or who in people):
                continue
            if files and not any(overlap(p, f) for p in r["Files"].split() for f in files):
                continue
            if r["file"] != last:
                last = r["file"]
                print(f"  {last}")
            print(f"    {r['id']}. {r['text']}" + (r["more"] and " " * (r["more"][0] not in ",.;:") + r["more"]) + ("  [not settled yet, holds until it is]" if "?" in r["For"] + r["From"] else ""))


def problems():
    out, ids, people = [], collections.Counter(), members()
    letters = {letter(m): m for m in people}
    if len(letters) < len(people) or {"U", "Q"} & set(letters):
        out.append("tools/rules.py: give each member a letter of their own in LETTERS, not U or Q")
    tracked = git("ls-files", "--cached", "--others", "--exclude-standard").splitlines()
    for name, (lines, size) in LIMITS.items():
        if (ROOT / name).is_file():
            text = (ROOT / name).read_text("utf-8")
            if text.count("\n") > lines or len(text.encode()) > size:
                out.append(f"{name}: {text.count(chr(10))} lines, {len(text.encode())} bytes; at most {lines} and {size}")
        elif name == ENTRY:
            return [f"{ENTRY} is missing"]
    for name, only in POINTERS.items():
        text = re.sub(r"<!--.*?-->", "", (ROOT / name).read_text("utf-8"), flags=re.S).strip() if (ROOT / name).is_file() else None
        if text != only:
            out.append(f"{name}: holds the line {only} and nothing else")
    entry = (ROOT / ENTRY).read_text("utf-8")
    linked = {m.split("#")[0] for m in re.findall(r"\]\(([^)\s]+)\)", entry) if "://" not in m}
    out += [f"{ENTRY}: {m} does not exist" for m in sorted(linked) if m and not (ROOT / m).exists()]
    for path in rule_files():
        name, rules = path.relative_to(ROOT).as_posix(), read_rules(path)
        if name != ENTRY and name not in linked and "rules/people/" not in name:
            out.append(f"{name}: no row of the table in {ENTRY} leads to it")
        loose = [i + 1 for i, line in enumerate(path.read_text("utf-8").splitlines()) if name != ENTRY and line.startswith("- ") and not RULE.match(line)]
        out += [f"{name}:{n}: a line that is no rule (- **A4. …** and its fields below)" for n in loose]
        for r in rules:
            at = f"{name}:{r['line']} {r['id']}"
            ids[r["id"]] += 1
            out += [f"{at}: {f} is missing" for f in FIELDS if not r[f]]
            who = [w.strip(" ,") for w in r["For"].split()]
            if [w for w in who if w not in ("everyone", *people)] and who[-1:] != ["?"] or who == ["?"]:
                out.append(f"{at}: For is everyone or {', '.join(people)}, with a ? behind it while that is not settled")
            if r["letter"] == "U" and (who != ["everyone"] or not r["From"].startswith(BASES)):
                out.append(f"{at}: a universal rule holds For everyone and comes From one of {', '.join(BASES)}")
            elif r["letter"] in letters and not r["From"].startswith(letters[r["letter"]]):
                out.append(f"{at}: the letter says {letters[r['letter']]}, From says {r['From']}")
            elif r["letter"] == "Q" and "?" not in r["From"]:
                out.append(f"{at}: From says who said it: give it that letter")
            elif r["letter"] not in ("U", "Q", *letters):
                out.append(f"{at}: letters are U, Q, {', '.join(letters)}")
            if "rules/people/" in name and (who != [path.stem] or r["letter"] != letter(path.stem)):
                out.append(f"{at}: this file holds only what {path.stem} said for {path.stem}'s own work")
            out += [f"{at}: Files: {p} matches no file" for p in r["Files"].split() if not any(match(p, t) for t in tracked)]
            out += [f"{at}: Check: {c} does not exist" for c in r["Check"].split() if c not in ("none", "") and not (ROOT / c).exists()]
    return out + [f"{i}: used {n} times" for i, n in ids.items() if n > 1]


def pr(base, head):
    """(errors, hints). A plan that comes late is a hint: the past cannot be mended."""
    commits = git("rev-list", "--reverse", "--topo-order", "--no-merges", f"{base}..{head}", check=True).splitlines()
    names = {c: git("diff-tree", "--root", "--no-commit-id", "--name-only", "-r", c).splitlines() for c in commits}
    by_assistant = any(ASSISTANT.search(git("log", "-1", "--format=%an %ae %(trailers:key=Co-Authored-By,valueonly)", c)) for c in commits)
    changed = [n for n in git("diff", "--name-only", f"{base}...{head}", check=True).splitlines() if not is_plan(n) and n != PAGE]
    paths = sorted({n for c in commits for n in names[c] if is_plan(n)})
    if not changed:
        return [], []
    if not paths:
        text = f"no plan: {PLANS[0]} says who ordered this, the steps, the files and the branch ({ENTRY})"
        return ([text], []) if by_assistant else ([], [text])
    errors, hints, cover = [], [], []
    for path in paths:
        text = next((t for c in [*reversed(commits), base] if (t := git("show", f"{c}:{path}"))), "")  # the last pull request takes the plan out
        header = head_of(text)[0]
        cover += header.get("files", "").split()
        errors += [f"{path}: {k} is missing" for k in ("title", "member", "tool", "status", "started", "branch", "files") if not header.get(k)]
        if header.get("status") not in STATUS:
            errors.append(f"{path}: status is one of {', '.join(STATUS)}")
    missing = [n for n in changed if not any(match(p, n) for p in cover)]
    if missing:
        errors.append("the plan does not name: " + " ".join(missing[:12]) + (f" and {len(missing) - 12} more" if len(missing) > 12 else ""))
    first = next((c for c in commits if any(is_plan(n) for n in names[c])), None)
    work = next((c for c in commits if any(not is_plan(n) and n != PAGE for n in names[c])), None)
    if work and commits.index(work) <= commits.index(first) and not any(git("ls-tree", base, "--", p) for p in paths):
        hints.append("the plan came after the first change: next time it is the first commit, pushed before the work")
    return errors, hints


def lost(rev, files):
    """Sentences of the old files that stand in no Markdown file now, whatever the line breaks and marks."""
    flat = lambda t: re.sub(r"[\s*_`>#|-]+", " ", re.sub(r"\]\([^)]*\)", "]", t)).replace("[", "").replace("]", "")  # noqa: E731
    now = flat("\n".join((ROOT / n).read_text("utf-8") for n in git("ls-files", "--cached", "--others", "--exclude-standard", "*.md").splitlines()
                         if (ROOT / n).is_file()))
    count = 0
    for name in files:
        for block in re.split(r"\n(?=\s*(?:[-*]|\d+\.|\||#)\s?)|\n\n", git("show", f"{rev}:{name}", check=True)):
            for s in re.split(r"(?<=[.:;!?])\s+", flat(block)):
                s = s.strip()
                if len(s) > 12 and s not in now:
                    count += 1
                    print(f"{name}: {s}")
    print(f"{count} sentences stand nowhere now. Each one is in the table of the pull request: reworded where, or dropped by whom.")


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = ap.add_subparsers(dest="do", required=True)
    p = sub.add_parser("plan")
    p.add_argument("--topic", required=True)
    p.add_argument("--title", required=True)
    p.add_argument("--files", nargs="+", required=True)
    p.add_argument("--tool", required=True, help="the program you run in: claude-code, codex, gemini, …")
    p.add_argument("--member", default="")
    p = sub.add_parser("for")
    p.add_argument("files", nargs="*")
    p.add_argument("--member", default="")
    sub.add_parser("plans")
    sub.add_parser("check")
    p = sub.add_parser("pr")
    p.add_argument("base")
    p.add_argument("head")
    p.add_argument("--remind", action="store_true", help="print what is missing, but never fail: for members who have not heard of the plan yet")
    p = sub.add_parser("lost")
    p.add_argument("rev")
    p.add_argument("files", nargs="+")
    a = ap.parse_args()
    if a.do == "plan":
        new_plan(a)
    elif a.do == "for":
        show_rules(a.files or own_plan()[1].get("files", "").split(), whose(a.member))
    elif a.do == "plans":
        name, head, _ = own_plan()
        show_plans(head.get("files", "").split(), git("branch", "--show-current") if name else "")
    elif a.do == "lost":
        lost(a.rev, a.files)
    else:
        errors, hints = (problems(), []) if a.do == "check" else pr(a.base, a.head)
        good = "the rules have the right form" if a.do == "check" else "the plan is there and names every changed file"
        print("\n".join([*(f"hint: {h}" for h in hints), *errors]) or good)
        sys.exit(1 if errors and not getattr(a, "remind", False) else 0)


if __name__ == "__main__":
    try:
        main()
        sys.stdout.flush()
    except BrokenPipeError:  # … | head
        os.dup2(os.open(os.devnull, os.O_WRONLY), sys.stdout.fileno())
