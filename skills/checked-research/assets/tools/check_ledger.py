#!/usr/bin/env python3
"""The numbers that the team's texts rest on, each compared with the file it comes from.

    python3 tools/check_ledger.py               every row of research/ledger.csv; exit 1 if one does not agree
    python3 tools/check_ledger.py show WORD…    the rows that hold all these words: read them before you write a number
    python3 tools/check_ledger.py FILE.md…      in these texts every number with a row beside it, 7.3 K [rod-step], is the number of that row

An assistant with a long conversation forgets a number, mixes two of them up or makes one up. So no number is written from
memory: it stands in the ledger with its source, and this program opens the source again.

A row of research/ledger.csv:
    id        short, lasting, at least two words: rod-step. A text may name it beside the number: 7.3 K [rod-step]
    says      what the number is, with the conditions that decide it
    value     as a text writes it: 7.3, 54, 1,917, 3.28e-3
    source    the file of the result, from the top of the repository
    pattern   a regular expression with one group, which finds the value in the source
    used      the files that must hold the value, separated by blanks (may be empty)

The source is rounded to the digits of the ledger before the two are compared: 7.3 agrees with 7.2836. In the files under
"used" 3.28e-3 may also stand as 3.28×10⁻³. Standard library only, Python 3.9+.
"""
import csv
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LEDGER = "research/ledger.csv"
FIELDS = ["id", "says", "value", "source", "pattern", "used"]
NUMBER = re.compile(r"[-+]?\d+(?:\.(\d+))?(?:e([-+]?\d+))?", re.I)
RAISED = str.maketrans("-0123456789", "⁻⁰¹²³⁴⁵⁶⁷⁸⁹")


def bare(t):
    """1,917 and −3 as Python reads them."""
    return t.strip().replace(",", "").replace("\u2212", "-")


def same(want, found):
    """Whether the number of the source, rounded to the digits of the ledger, is the number of the ledger."""
    a, b = bare(want), bare(found)
    m = NUMBER.fullmatch(a)
    if not m:
        return want.strip() == found.strip()  # a word: "met"
    try:
        x, y = float(a), float(b)
    except ValueError:
        return False
    digits = len(m[1] or "")
    if m[2] is not None:
        return f"{x:.{digits}e}" == f"{y:.{digits}e}"
    return round(x, digits) == round(y, digits)


def ways(value):
    """How a text may write the value: as it stands, and 3.28e-3 also as 3.28×10⁻³."""
    out = [value]
    m = re.fullmatch(r"([-+]?[\d.]+)e([-+]?\d+)", value, re.I)
    if m:
        out.append(f"{m[1]}×10{str(int(m[2])).translate(RAISED)}")
    return out


def holds(text, value):
    """The value as a number of its own: 1.9 does not stand in 11.9 or in 1.95."""
    return any(re.search(rf"(?<![\d.,]){re.escape(w)}(?!\d|[.,]\d)", text) for w in ways(value))


BESIDE = re.compile(r"(?:((?:\u2212|-)?\d[\d,]*(?:\.\d+)?)(?:\s?×\s?10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)|(e-?\d+))?\s?[^\s\d\[\]]{0,8}\s)?\[([A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9.]+)+)\](?![(\[:])")
LOWERED = str.maketrans("⁻⁰¹²³⁴⁵⁶⁷⁸⁹", "-0123456789")


def beside(text, table):
    """What is wrong with the rows that a text names beside its numbers: 7.3 K [rod-step], 3.3×10⁻³ [base-rate]."""
    out, by = [], {r["id"]: r for r in table}
    text = re.sub(r"^(```|~~~).*?^\1|`[^`\n]*`", lambda m: re.sub(r"[^\n]", " ", m[0]), text, flags=re.M | re.S)
    for m in BESIDE.finditer(text):
        line = text.count("\n", 0, m.start(4)) + 1
        if m[4] not in by:
            out.append(f"line {line}: no row {m[4]} in the ledger")
        elif m[1]:
            n = m[1] + (f"e{m[2].translate(LOWERED)}" if m[2] else m[3] or "")
            if not same(n, by[m[4]]["value"]):
                out.append(f"line {line}: {n} stands beside {m[4]}, the ledger has {by[m[4]]['value']}")
    return out


def rows(root=ROOT):
    with open(Path(root) / LEDGER, encoding="utf-8-sig", newline="") as f:
        table = csv.DictReader(f)
        if table.fieldnames != FIELDS:
            sys.exit(f"{LEDGER}: the first line must be {','.join(FIELDS)}")
        return [{k: (v or "").strip() for k, v in r.items() if k} for r in table]


def problems(root=ROOT):
    """One sentence for each row that does not agree."""
    root, out, seen = Path(root), [], set()
    for r in rows(root):
        def say(t, r=r):
            out.append(f"{r['id']} ({r['says']}): {t}")
        if r["id"] in seen:
            say("the id stands twice")
        seen.add(r["id"])
        source = root / r["source"]
        if not r["source"] or not source.is_file():
            say(f"no file {r['source'] or '(none named)'}")
            continue
        try:
            find = re.compile(r["pattern"], re.M)
        except re.error as e:
            say(f"the pattern is no regular expression: {e}")
            continue
        if find.groups != 1:
            say(f"the pattern needs one group around the value, it has {find.groups}")
            continue
        got = {m[1] for m in find.finditer(source.read_text(encoding="utf-8", errors="replace"))}
        if not got:
            say(f"the pattern finds nothing in {r['source']}")
        elif len(got) > 1:
            say(f"the pattern finds {len(got)} different values in {r['source']}: {', '.join(sorted(map(str, got))[:4])}")
        elif not same(r["value"], next(iter(got)) or ""):
            say(f"the ledger says {r['value']}, the source {next(iter(got))}")
        for name in r["used"].split():
            f = root / name
            if not f.is_file():
                say(f"no file {name}, which should use it")
            elif not holds(f.read_text(encoding="utf-8"), r["value"]):
                say(f"{name} does not hold {r['value']}")
    return out


def main(argv):
    if argv[:1] == ["show"] and argv[1:]:
        words = [w.lower() for w in argv[1:]]
        hits = [r for r in rows() if all(w in " ".join(r.values()).lower() for w in words)]
        for r in hits:
            print(f"{r['id']}: {r['says']} = {r['value']}   [{r['source']}]")
        if not hits:
            print("no row holds these words: open the result file, and give the number a row before it is used")
        return 0 if hits else 1
    if argv and all(a.endswith(".md") for a in argv):
        bad = [f"{a}: {t}" for a in argv for t in beside(Path(a).read_text(encoding="utf-8"), rows())]
        print("\n".join(bad or ["every number with a row beside it agrees"]))
        return 1 if bad else 0
    if argv:
        print(__doc__)
        return 2
    bad = problems()
    print("\n".join(bad + [f"{len(rows())} numbers, {len(bad)} problems"]))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
