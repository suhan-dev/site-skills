#!/usr/bin/env python3
"""Was every mark written before its result, and did it stay as it was? Reads research/marks.csv and its history in git.

    python3 tools/check_marks.py            one line for each mark, then what is wrong; exit 1 if something is

A mark is what must come out for "yes", written down before the calculation or the measurement. It is worth something only if it
was there first, and nobody remembers that reliably: the history does. So the mark is committed alone, the result comes in a later
commit, and this program compares the two.

A row of research/marks.csv:
    mark      a short code that is never used twice: K3
    asked     the condition, with its numbers and the case it holds for. It is not changed once a result is there
    verdict   open · met · missed · void (the result rested on an error; "found" says which)
    found     what came out, in the units of "asked"
    file      the result file, from the top of the repository
    key       words in that file that belong to this mark, when one file holds the results of several (may be empty)
    plan      where the reason stands

"First" means: the commit of the mark is an ancestor of the commit that brought the result. Times are printed, not judged. After a
squash merge both arrive in one commit and nothing can be shown any more: merge branches with research by a merge commit.
In a clone without the whole history (a check on GitHub: fetch-depth: 0) it says so and stops. Standard library only, Python 3.9+.
"""
import csv
import io
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MARKS = "research/marks.csv"
FIELDS = ["mark", "asked", "verdict", "found", "file", "key", "plan"]
VERDICTS = ("open", "met", "missed", "void")


def git(*args, root=ROOT):
    r = subprocess.run(["git", "-C", str(root), *args], capture_output=True, text=True, encoding="utf-8", errors="replace")
    return r.stdout if r.returncode == 0 else ""


def table(text):
    return [{k: " ".join((v or "").split()) for k, v in r.items() if k} for r in csv.DictReader(io.StringIO(text.lstrip("\ufeff")))]


def versions(root):
    """[(commit, time, {mark: asked})] of the table, the oldest first."""
    out = []
    for line in git("log", "--reverse", "--topo-order", "--format=%H %ct", "HEAD", "--", MARKS, root=root).splitlines():
        h, t = line.split()
        out.append((h, int(t), {r.get("mark", ""): r.get("asked", "") for r in table(git("show", f"{h}:{MARKS}", root=root))}))
    return out


def brought(root, r):
    """The commit that brought the result: the first one of the file, or of the words under "key" in it."""
    how = [f"-S{r['key']}"] if r["key"] else ["--diff-filter=A"]
    line = git("log", "--reverse", "--topo-order", *how, "--format=%H %ct", "HEAD", "--", r["file"], root=root).splitlines()
    return (line[0].split()[0], int(line[0].split()[1])) if line else None


def before(root, a, b):
    """Whether commit a is an ancestor of commit b, and not b itself."""
    return a != b and subprocess.run(["git", "-C", str(root), "merge-base", "--is-ancestor", a, b], capture_output=True).returncode == 0


def judge(root=ROOT):
    """(lines for the reader, what is wrong)."""
    root = Path(root)
    now = table((root / MARKS).read_text(encoding="utf-8"))
    if now and list(now[0]) != FIELDS:
        return [], [f"{MARKS}: the first line must be {','.join(FIELDS)}"]
    lines, bad, seen, past = [], [], set(), versions(root)
    for r in now:
        name = r["mark"]
        def say(t, name=name):
            bad.append(f"{name}: {t}")
        if name in seen:
            say("the code stands twice")
        seen.add(name)
        if r["verdict"] not in VERDICTS:
            say(f"the verdict is {r['verdict'] or 'empty'}: one of {', '.join(VERDICTS)}")
        there = bool(r["file"]) and (root / r["file"]).is_file()
        if there and r["key"] and r["key"] not in (root / r["file"]).read_text(encoding="utf-8", errors="replace"):
            say(f"{r['file']} does not hold the words {r['key']!r}")
        if r["verdict"] in ("met", "missed", "void"):
            if not there:
                say(f"judged, and there is no file {r['file'] or '(none named)'}")
            if not r["found"]:
                say("judged, and nobody can see what came out")
        wrote = next(((h, t) for h, t, m in past if r["mark"] in m), None)
        came = brought(root, r) if there else None
        state = "no result yet"
        if there and not came:
            state = "the result is not committed yet"
        if not wrote:
            state = "the mark is not committed yet"
            if came:
                say("the result is in the history, the mark is not")
        elif came:
            state = f"{(came[1] - wrote[1]) / 3600:.1f} h before its result"
            if not before(root, wrote[0], came[0]):
                state = "NOT before its result"
                say(f"the mark came with {wrote[0][:8]}, the result with {came[0][:8]}: the mark was not there first")
            # the text that stood when the result came is the mark; a later one is another mark
            was = [m[name] for h, _, m in past if name in m and (h == wrote[0] or before(root, h, came[0]))][-1]
            if was != r["asked"]:
                say(f"its text was changed after the result had come. It said: {was}")
        elif there and r["verdict"] == "open":
            state = "a result lies there and waits for its verdict"
        if came and r["verdict"] == "open":
            state += ", waits for its verdict"
        lines.append(f"  {name:8} {r['verdict']:7} {state:45} {r['file']}")
    return lines, bad


def main():
    if git("rev-parse", "--is-shallow-repository").strip() != "false":
        print("this clone has no whole history, so nothing can be said about what came first: git fetch --unshallow")
        return 2
    lines, bad = judge()
    print("\n".join(lines))
    print("\n".join(["", *bad, f"{len(lines)} marks, {len(bad)} problems"]))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
