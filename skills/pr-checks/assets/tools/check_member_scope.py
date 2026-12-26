#!/usr/bin/env python3
"""Checks that a team member left the frame of the site and somebody else's log alone (GitHub Actions 'member-scope').

The owner (the accounts under "owner" in .github/member-scope.json) and the owner's sessions may change anything. The other
members and their AI assistants may change everything but (team-project-playbook, rules/members.md):
  the frame of the site     site/, functions/, lib/, build.py, conversations/, the tools, checks and workflows, the installed
                            skills, and the shared rules (AGENTS.md, CLAUDE.md, GEMINI.md, rules/; open: rules/people/<id>.md)
  somebody else's own       logs/weekNN_MMDD/<other id>.md and its figures, verification/<other id>/, handoff/MMDD_<other id>_….md
Two files have a form that the site reads, so it is looked at here: the columns of references/papers.csv, and the rows of a
member's verification files, which are changed and never deleted. A closed week is checked by tools/check_record_lock.py
(weekly-research-log).

    python3 tools/check_member_scope.py <github login> <base sha> <head sha>   (from the repository root)

Change FRAME below to what your repository calls its frame, and keep .github/CODEOWNERS saying the same.
"""
import csv
import io
import json
import pathlib
import re
import subprocess
import sys
import unicodedata

# the repository the check runs in (CI runs the base commit's copy of this script from a temporary folder)
ROOT = pathlib.Path(subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True).stdout.strip() or ".").resolve()
PAPERS = "references/papers.csv"  # references-library
VERIFY = re.compile(r"verification/([^/]+)/([^/]+)\.csv")  # ai-log: one file per member and topic
V_HEAD = "id,date,kind,tool,asked,result,check,how,status,checked_by,refs,conversation".split(",")
NAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]*")  # file and folder names: English, no spaces
FRAME = [  # the first that fits says why
    (r"(site|functions|lib)/|build\.py$", "the frame of the site: the owner keeps it"),
    (r"(tools|\.github|\.githooks|\.claude|\.codex|\.gemini)/|\.git(ignore|attributes)$", "the tools, checks, workflows and installed skills: the owner keeps them"),
    (r"conversations/", "AI conversations are added on the site, not in the repository (ai-log)"),
    (r"rules/|(agents|claude|gemini)\.md$", "the shared rules: a member's assistant writes only what that member said, in rules/people/<id>.md"),
]


def git(*args):
    return subprocess.run(["git", "-c", "core.quotepath=off", *args], cwd=ROOT, capture_output=True, check=False)


def at(rev, path):
    """A file's text at a commit, or None."""
    r = git("show", f"{rev}:{path}")
    return r.stdout.decode("utf-8") if r.returncode == 0 else None


def config(base):
    # read from the base commit, so a pull request cannot loosen its own check; the working tree only when base has none yet
    cfg = json.loads(at(base, ".github/member-scope.json") or (ROOT / ".github/member-scope.json").read_text("utf-8"))
    team = json.loads(at(base, "site/data/team.json") or (ROOT / "site/data/team.json").read_text("utf-8"))
    return cfg, team


def who(login, cfg):
    """('owner', None), ('member', id) or ('member', None) for an account that is not on the list."""
    low = login.lower()
    if low in {o.lower() for o in cfg.get("owner", [])}:
        return "owner", None
    for k, v in cfg.get("members", {}).items():
        if k.lower() == low:
            return "member", v
    return "member", None


def owner_of(path, ids):
    """The member whose log, verification file or plan this is, or None."""
    m = (re.match(rf"logs/[^/]+/({'|'.join(ids)})(?=[._])", path, re.I) or re.match(rf"verification/({'|'.join(ids)})/", path, re.I)
         or re.match(rf"handoff/\d+_({'|'.join(ids)})_", path, re.I))
    return m and m.group(1).lower()


def why_not(path, me, ids):
    """None if a member with id `me` may change `path`, else the reason. ids: all members."""
    if me and path == f"rules/people/{me}.md":
        return None  # what this member said for their own work; tools/rules.py checks that nothing else stands there
    for pattern, why in FRAME:
        if re.match(pattern, path, re.I):
            return why
    whose = owner_of(path, ids)
    if whose and whose != me:
        return f"{whose}'s own: nobody edits somebody else's log, checks or plan" + ("" if me else "; this GitHub account is not in .github/member-scope.json, ask the owner")
    parts = path.split("/")
    if not all(NAME.fullmatch(p) or p.startswith(".") for p in parts):
        return "use English letters, digits, '.', '-' and '_' in file and folder names (no spaces)"
    m = VERIFY.fullmatch(path)
    if m and me and not re.fullmatch(rf"{me}(?:-[a-z0-9]+)+", m.group(2)):
        return f"your verification files are verification/{me}/{me}-<topic>.csv (lower-case letters, digits, hyphens)"
    return None


def papers(new):
    """Problems with papers.csv: every row has the columns of the header."""
    if new is None:
        return ["references/papers.csv was deleted"]
    rows = list(csv.reader(io.StringIO(new)))
    width = len(rows[0]) if rows else 0
    return [f"references/papers.csv: row {n} has {len(r)} columns, the header has {width} (quote titles and author lists that contain commas)"
            for n, r in enumerate(rows[1:], 2) if r and len(r) != width]


def checked_rows(path, old, new):
    """Problems with a verification file: its columns, its row ids, and rows that disappeared (they are never deleted)."""
    if new is None:
        return [f"{path} was deleted (rows are never deleted)"]
    read = lambda s: [r for r in csv.reader(io.StringIO((s or "").lstrip("\ufeff"))) if any(x.strip() for x in r)]  # noqa: E731
    rows, stem, bad = read(new), path.split("/")[-1][:-4], []
    if not rows or rows[0] != V_HEAD:
        return [f"{path}: the first line must be {','.join(V_HEAD)}"]
    ids = [r[0].strip() for r in rows[1:]]
    for r in rows[1:]:
        if len(r) != len(V_HEAD):
            bad.append(f"{path}: row {r[0]} has {len(r)} columns, not {len(V_HEAD)} (quote texts that contain commas)")
        if not re.fullmatch(re.escape(stem) + r"-\d{2,}", r[0].strip()):
            bad.append(f"{path}: row id {r[0]} (use {stem}-01, {stem}-02, …)")
    bad += [f"{path}: row id {i} is used twice" for i in sorted({i for i in ids if ids.count(i) > 1})]
    bad += [f"{path}: row {r[0]} was removed (keep it; a wrong result is marked rejected)" for r in read(old)[1:] if r[0].strip() not in ids]
    return bad


def main():
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    login, base, head = sys.argv[1:]
    cfg, team = config(base)
    role, me = who(login, cfg)
    if role == "owner":
        print(f"member-scope: {login} is the owner, nothing to limit")
        return
    ids = [m["id"] for m in team["members"]]
    r = git("diff", "--name-status", "--no-renames", "-z", base, head)  # a moved file counts for its old and its new path
    if r.returncode:
        sys.exit(r.stderr.decode("utf-8", "replace"))
    f = r.stdout.decode("utf-8").split("\0")
    changes = [(f[i], unicodedata.normalize("NFC", f[i + 1])) for i in range(0, len(f) - 1, 2)]
    bad = []
    for status, path in changes:
        why = why_not(path, me, ids)
        if why:
            bad.append(f"{path}  ({why})")
        elif path == PAPERS:
            bad += papers(at(head, PAPERS))
        elif VERIFY.fullmatch(path):
            bad += checked_rows(path, at(base, path), at(head, path))
    if bad:
        print(f"{login} ({me or 'unknown account'}) may change everything but the frame of the site and somebody else's log (rules/members.md).")
        print("Undo these, or ask the owner to make the change:")
        print("\n".join("  - " + b for b in bad))
        sys.exit(1)
    print(f"member-scope: {len(changes)} file(s) by {login} ({me or 'unknown account'}); the frame of the site and the others' logs are untouched")


if __name__ == "__main__":
    main()
