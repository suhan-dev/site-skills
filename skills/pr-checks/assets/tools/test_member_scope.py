#!/usr/bin/env python3
"""Offline tests of tools/check_member_scope.py: a throwaway git repository, one base commit, then one change per case.

    python3 tools/test_member_scope.py

The repository is made up: the owner alex (account alex-login), the members blair (Blair-Login) and casey (casey-login).
"""
import json
import pathlib
import shutil
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
CONFIG = {"owner": ["alex-login", "alex-laptop"], "members": {"Blair-Login": "blair", "casey-login": "casey"}}
TEAM = {"members": [{"id": "alex", "name": "Alex"}, {"id": "blair", "name": "Blair"}, {"id": "casey", "name": "Casey"}]}
PAPERS = 'topic,title,authors,year\r\nEnds,"Heat at the ends","A, B",2025\r\nSide,Losses from the side,C,2024\r\n'
V = "id,date,kind,tool,asked,result,check,how,status,checked_by,refs,conversation\n"
V1 = V + 'casey-sag-01,2027-01-06,ai,Codex,Which slope?,"0.4 K, per cm",none,,pending,,,\n'


def sh(cwd, *args):
    return subprocess.run(args, cwd=cwd, capture_output=True, text=True)


def repo(tmp):
    (tmp / "tools").mkdir(parents=True)
    shutil.copy(HERE / "check_member_scope.py", tmp / "tools/check_member_scope.py")
    files = {
        ".github/member-scope.json": json.dumps(CONFIG),
        "site/data/team.json": json.dumps(TEAM),
        "research/ends/README.md": "# Ends\n",
        "research/ends/notes/.gitkeep": "",
        "code/rod/README.md": "# rod\n",
        "references/papers.csv": PAPERS,
        "logs/week01_0105/blair.md": "# log\n",
        "logs/week01_0105/casey.md": "# log\n",
        "theory/a1.md": "# A1\n",
        "verification/casey/casey-sag.csv": V1,
        "verification/README.md": "# verification\n",
        "README.md": "# repo\n",
    }
    for f, text in files.items():
        (tmp / f).parent.mkdir(parents=True, exist_ok=True)
        (tmp / f).write_bytes(text.encode("utf-8"))
    sh(tmp, "git", "init", "-q", "-b", "main")
    sh(tmp, "git", "add", "-A")
    sh(tmp, "git", "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "base")
    return sh(tmp, "git", "rev-parse", "HEAD").stdout.strip()


def case(tmp, base, login, change, want_ok, needle=""):
    sh(tmp, "git", "checkout", "-q", "--detach", base)
    for f, text in change.items():
        p = tmp / f
        if text is None:
            p.unlink()
            continue
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(text.encode("utf-8"))
    sh(tmp, "git", "add", "-A")
    sh(tmp, "git", "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "change", "--allow-empty")
    head = sh(tmp, "git", "rev-parse", "HEAD").stdout.strip()
    # as CI does: the base commit's copy of the check, so a change cannot loosen its own check
    (tmp.parent / "scope.py").write_text(sh(tmp, "git", "show", f"{base}:tools/check_member_scope.py").stdout, "utf-8")
    r = sh(tmp, sys.executable, str(tmp.parent / "scope.py"), login, base, head)
    ok = r.returncode == 0
    good = ok == want_ok and needle in r.stdout
    return good, r.stdout.strip() + r.stderr.strip()


def main():
    tmp = pathlib.Path(tempfile.mkdtemp()) / "repo"
    tmp.mkdir()
    try:
        base = repo(tmp)
        cases = [
            ("the owner changes anything", "alex-login", {"README.md": "# changed\n", "site/x.js": "x"}, True, "owner"),
            ("the owner's second account", "alex-laptop", {".github/workflows/x.yml": "x"}, True, "owner"),
            ("own log", "Blair-Login", {"logs/week01_0105/blair.md": "# log\nmore\n"}, True, ""),
            ("login case does not matter", "blair-login", {"logs/week01_0105/blair.md": "# log\nmore\n"}, True, ""),
            ("own figure in the week folder", "Blair-Login", {"logs/week02_0112/blair_profile.png": "png"}, True, ""),
            ("team.md (the scribe)", "casey-login", {"logs/week02_0112/team.md": "# team\n"}, True, ""),
            ("someone else's log", "casey-login", {"logs/week01_0105/blair.md": "# mine now\n"}, False, "blair's own"),
            ("someone else's figure", "casey-login", {"logs/week01_0105/blair_profile.png": "png"}, False, "blair's own"),
            ("the owner's log", "casey-login", {"logs/week01_0105/alex.md": "# x\n"}, False, "alex's own"),
            ("moving someone else's log away", "casey-login", {"logs/week01_0105/blair.md": None, "research/old-log.md": "# log\n"}, False, "blair's own"),
            ("own note", "casey-login", {"research/ends/notes/0106_casey_grease.md": "# note\n"}, True, ""),
            ("a note of someone else", "casey-login", {"research/ends/notes/0106_blair_grease.md": "# note\n"}, True, ""),
            ("a new folder of research", "casey-login", {"research/side/notes/0106_casey_x.md": "# note\n"}, True, ""),
            ("a file name with Korean letters", "casey-login", {"research/ends/notes/0106_casey_열.md": "# note\n"}, False, "English"),
            ("a file name with a space", "casey-login", {"research/ends/notes/my note.md": "# note\n"}, False, "English"),
            ("code and its results", "casey-login", {"code/rod/fit.py": "print(1)\n", "code/rod/results/fit.png": "png"}, True, ""),
            ("a new code package", "Blair-Login", {"code/other/a.py": "x\n"}, True, ""),
            ("a new paper row", "Blair-Login", {"references/papers.csv": PAPERS + 'Side,"Foil, again",D,2023\r\n'}, True, ""),
            ("a corrected paper row", "Blair-Login", {"references/papers.csv": PAPERS.replace("2024", "2023")}, True, ""),
            ("a paper row with a stray comma", "Blair-Login", {"references/papers.csv": PAPERS + "Side,Foil, again,D,2023\r\n"}, False, "columns"),
            ("the paper list deleted", "Blair-Login", {"references/papers.csv": None}, False, "deleted"),
            ("README, RESEARCH.md, HANDOFF.md", "Blair-Login", {"README.md": "# r\n", "RESEARCH.md": "# all\n", "HANDOFF.md": "# h\n"}, True, ""),
            ("theory/ and report/", "Blair-Login", {"theory/a1.md": "# A1 v2\n", "report/draft.md": "# draft\n"}, True, ""),
            ("a Korean paper note", "Blair-Login", {"references/notes/2024-arden-gap.ko.md": "# x\n"}, True, ""),
            ("a site file", "Blair-Login", {"site/js/app.js": "x"}, False, "frame of the site"),
            ("a server function", "Blair-Login", {"functions/api/x.js": "x"}, False, "frame of the site"),
            ("build.py", "Blair-Login", {"build.py": "x"}, False, "frame of the site"),
            ("the check itself", "Blair-Login", {"tools/check_member_scope.py": "print('ok')\n"}, False, "checks"),
            ("a workflow", "casey-login", {".github/workflows/x.yml": "x"}, False, "checks"),
            ("the list of accounts", "casey-login", {".github/member-scope.json": "{}"}, False, "checks"),
            ("an installed skill", "casey-login", {".claude/skills/x/SKILL.md": "x"}, False, "skills"),
            ("something that runs by itself", "casey-login", {".claude/settings.json": "{}"}, False, "checks"),
            ("the entry of the rules", "Blair-Login", {"AGENTS.md": "x"}, False, "shared rules"),
            ("a shared rule file", "Blair-Login", {"rules/site.md": "x"}, False, "shared rules"),
            ("their own rules", "Blair-Login", {"rules/people/blair.md": "x"}, True, ""),
            ("someone else's rules", "Blair-Login", {"rules/people/casey.md": "x"}, False, "shared rules"),
            ("their own plan", "Blair-Login", {"handoff/0106_blair_foil.md": "x"}, True, ""),
            ("someone else's plan", "Blair-Login", {"handoff/0106_alex_site.md": "x"}, False, "alex's own"),
            ("own verification file", "Blair-Login", {"verification/blair/blair-ends.csv": V + "blair-ends-01,2027-01-07,ai,Codex,a,b,none,,pending,,,\n"}, True, ""),
            ("a verification row gets its check", "casey-login", {"verification/casey/casey-sag.csv": V1.replace("none,,pending", "script,Recomputed,verified")}, True, ""),
            ("a verification row was removed", "casey-login", {"verification/casey/casey-sag.csv": V}, False, "was removed"),
            ("a verification file was deleted", "casey-login", {"verification/casey/casey-sag.csv": None}, False, "deleted"),
            ("a verification row with a stray comma", "casey-login", {"verification/casey/casey-sag.csv": V1 + "casey-sag-02,2027-01-07,ai,Codex,a,b,c,none,,pending,,,\n"}, False, "columns"),
            ("a verification id used twice", "casey-login", {"verification/casey/casey-sag.csv": V1 + V1[len(V):]}, False, "used twice"),
            ("someone else's verification file", "Blair-Login", {"verification/casey/casey-sag.csv": V1 + "x\n"}, False, "casey's own"),
            ("a verification file without the member id", "casey-login", {"verification/casey/reports.csv": V}, False, "casey-<topic>"),
            ("verification/README.md", "casey-login", {"verification/README.md": "# better\n"}, True, ""),
            ("an AI conversation in the repository", "Blair-Login", {"conversations/blair/0199.json": "{}\n"}, False, "ai-log"),
            ("an unknown account, code only", "someone", {"code/rod/a.py": "x\n"}, True, ""),
            ("an unknown account, a log", "someone", {"logs/week01_0105/casey.md": "# x\n"}, False, "not in .github/member-scope.json"),
            ("an unknown account, the site", "someone", {"site/index.html": "x\n"}, False, "frame of the site"),
        ]
        fails = 0
        for name, login, change, want, needle in cases:
            good, out = case(tmp, base, login, change, want, needle)
            print(("  ✓ " if good else "  ✗ ") + name)
            if not good:
                fails += 1
                print("      " + out.replace("\n", "\n      "))
        print(f"\n{len(cases) - fails} of {len(cases)} checks passed")
        sys.exit(1 if fails else 0)
    finally:
        shutil.rmtree(tmp.parent, ignore_errors=True)


if __name__ == "__main__":
    main()
