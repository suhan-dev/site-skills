#!/usr/bin/env python3
"""Build step for the AI log's "Verification": verification/<id>/<id>-<topic>.csv → dist/data/verification.json.

Put this file next to build.py and add it as a step (team-site-setup's skeleton):

    from build_verification import verification, check_verification
    STEPS = {"build": build_info, "verification": verification}
    # in check():  problems = check_verification(team); print them and exit 1 if there are any

Or run it alone:

    python3 build_verification.py --out dist     # dist/data/verification.json
    python3 build_verification.py --check        # nothing is written; one sentence for each problem, exit 1 on any
    python3 build_verification.py --root demo --out .   # the demo's rows (demo/verification/) → demo/data/verification.json

One row per result the team took from an AI tool or a paper, and how it was checked. The columns and the rules are in
verification/README.md. A row that is not well formed is left out of the site, and --check names it. What --check cannot
see, a row that was deleted or a file of another member changed, is guarded in pull requests by pr-checks
(tools/check_member_scope.py), which holds the same format.
Standard library only, Python 3.9+.
"""
import argparse
import csv
import datetime
import json
import pathlib
import re
import sys
import unicodedata

HERE = pathlib.Path(__file__).resolve().parent
COLS = ["id", "date", "kind", "tool", "asked", "result", "check", "how", "status", "checked_by", "refs", "conversation"]
KINDS, STATUS = {"ai", "literature"}, {"verified", "pending", "rejected"}
CHECKS = {"paper", "script", "derivation", "test", "none"}
REPO_PATH = re.compile(r"[\w.-]+(?:/[\w.-]+)+/?")
CONV = re.compile(r"[a-z0-9_-]+/[a-z0-9._-]+")

# Never in a file of the repository, whatever MASK_CONTACTS says for the signed-in log (site/js/ailog-parse.js hides the same
# in what members add). Written so that this file does not look like a key to a secret scanner.
PRIVATE = {
    "an email address": re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}"),
    "a phone number": re.compile(r"(?<![\w.+/-])(?:(?:\+?\d{1,3}[ .-])?(?:\(\d{2,4}\)|\d{2,4})[ .-]\d{3,4}[ .-]\d{4}|(?:\+82[- ]?|0)1[016789]\d{7,8})(?![\w-])"),
    "a key": re.compile(r"\bsitelog_[A-Za-z0-9]{20,}|\bsk-(?=[\w-]*\d)[\w-]{16,}|\bgh[pousr]_\w{20,}|\bgithub_(?:pat)_\w{20,}|\bAIza[\w-]{30,}"
                        r"|\bAKIA[A-Z0-9]{12,}|\bxox[abprs]-[\w-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|\beyJ[\w-]{16,}\.[\w-]{10,}"),
    "a password": re.compile(r"(?i)(?:\b(?:password|passwd|pwd)|비밀번호|비번)(?:는|은)?\s*[:=]\s*[^\s,.;)\"'\\\\]{4,}"),
}


def nfc(s):
    return unicodedata.normalize("NFC", s)


def read(p):
    return p.read_text("utf-8-sig") if p.exists() else ""


def private_values(text):
    return [(what, m.group(0)) for what, rx in PRIVATE.items() for m in rx.finditer(text)]


def sources(root=HERE):
    """The project threads listed in conversations/sources.js (a JavaScript module around one JSON list)."""
    s = read(root / "conversations" / "sources.js")
    s = re.sub(r"^\s*//.*$", "", s, flags=re.M)  # its comments
    if "[" not in s:
        return []
    return json.loads(s[s.index("["):s.rindex("]") + 1])


def files(root=HERE):
    d = root / "verification"
    return sorted(d.glob("*/*.csv")) if d.exists() else []


def rows_of(f):
    """[(line number, row dict or None when the number of columns is wrong)], header left out."""
    with f.open(encoding="utf-8-sig", newline="") as fh:
        rows = list(csv.reader(fh))
    return [(n, dict(zip(COLS, (nfc(x).strip() for x in r))) if len(r) == len(COLS) else None)
            for n, r in enumerate(rows[1:], 2) if any(x.strip() for x in r)]


def verify_ref(x, root=HERE):
    """One entry of `refs`: {"t": words, "u": web address}, {"t", "p": path in the repository}, {"t", "c": commit} or {"t"}."""
    if x.startswith("doi:"):
        return {"t": x[4:], "u": "https://doi.org/" + x[4:]}
    if re.match(r"https://", x):
        return {"t": re.sub(r"^https://(?:www\.)?|/$", "", x), "u": x}
    if re.fullmatch(r"commit:[0-9a-f]{7,40}", x):
        return {"t": "commit " + x[7:14], "c": x[7:]}
    if REPO_PATH.fullmatch(x) and ".." not in x and (root / x).exists():
        return {"t": x, "p": x}
    return {"t": x}


def verification(root=HERE):
    """Every row, topics as in the folders → {"topics": [{id, member, path, rows}]}."""
    topics, seen = [], set()
    listed = sources(root)
    threads = {f"{x['member']}/{x['id']}" for x in listed}
    picked = {x["member"] for x in listed}  # whose threads are listed one by one (lib/conversations.js does the same)
    for f in files(root):
        rows = []
        for _, r in rows_of(f):
            if not r or not r["id"] or r["id"] in seen or r["status"] not in STATUS:
                continue
            seen.add(r["id"])
            r["refs"] = [verify_ref(x, root) for x in r["refs"].split()]
            # a conversation is in the site's database, not in the repository: only its shape can be checked, and of a
            # member whose threads are listed, that it is on the list
            who = r["conversation"].split("/")[0]
            if r["conversation"] not in threads and (who in picked or not CONV.fullmatch(r["conversation"])):
                r["conversation"] = ""
            rows.append(r)
        if rows:
            topics.append({"id": nfc(f.stem), "member": f.parent.name, "path": nfc(f.relative_to(root).as_posix()), "rows": rows})
    return {"topics": topics}


def check_verification(team, root=HERE):
    """Rows follow verification/README.md: every column filled as it says, ids used once, nothing private."""
    out, seen, ids = [], {}, {m["id"] for m in team["members"]}
    for f in files(root):
        rel = nfc(f.relative_to(root).as_posix())
        bad = lambda n, why: out.append(f"{rel} line {n} ({why})")  # noqa: E731
        if f.parent.name not in ids:
            out.append(f"{rel} (the folder is a member id)")
        # verification/<id>/<id>-<topic>.csv: the member's id first, so two members never make the same row id
        if not re.fullmatch(re.escape(f.parent.name) + r"(?:-[a-z0-9]+)+", f.stem):
            out.append(f"{rel} (file name: {f.parent.name}-<topic>.csv, lower-case letters, digits, hyphens)")
        head = read(f).splitlines()[:1]
        if head != [",".join(COLS)]:
            out.append(f"{rel} (the first line must be {','.join(COLS)})")
            continue
        for n, r in rows_of(f):
            if r is None:
                bad(n, f"not {len(COLS)} columns: quote a text that holds a comma")
                continue
            if not re.fullmatch(re.escape(f.stem) + r"-\d{2,}", r["id"]):
                bad(n, f"id must be {f.stem}-01, -02, …")
            if r["id"] in seen:
                bad(n, f"{r['id']} is also in {seen[r['id']]}")
            seen[r["id"]] = rel
            try:
                datetime.date.fromisoformat(r["date"])
            except ValueError:
                bad(n, "date: YYYY-MM-DD")
            for col, ok in (("kind", KINDS), ("check", CHECKS), ("status", STATUS)):
                if r[col] not in ok:
                    bad(n, f"{col}: {', '.join(sorted(ok))}")
            if not (r["tool"] and r["asked"] and r["result"]):
                bad(n, "tool, asked and result are needed")
            if r["status"] == "verified" and (r["check"] == "none" or not r["how"] or not r["refs"]):
                bad(n, "verified needs a check, how and refs")
            if r["checked_by"] and r["check"] == "none":
                bad(n, "checked_by stays empty while check is none")
        out += [f"{rel} (holds {what})" for what, _ in private_values(read(f))]
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--root", default=".", help="the repository, from this file's folder (default .; the demo: --root demo --out .)")
    ap.add_argument("--out", default="dist", help="the built site, inside the root (default dist)")
    ap.add_argument("--check", action="store_true", help="only check; write nothing")
    ap.add_argument("--team", default="site/data/team.json", help="the members, inside the root (default site/data/team.json)")
    a = ap.parse_args()
    root = (HERE / a.root).resolve()
    if a.check:
        team = json.loads(read(root / a.team) or '{"members": []}')
        problems = check_verification(team, root)
        for p in problems:
            print("✗", p)
        print(f"{'✗' if problems else '✓'} verification: {len(problems)} problems")
        sys.exit(1 if problems else 0)
    out = root / a.out / "data" / "verification.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(verification(root), ensure_ascii=False, separators=(",", ":")), "utf-8")
    print(f"✓ {out.relative_to(HERE)}")


if __name__ == "__main__":
    main()
