#!/usr/bin/env python3
"""Do the papers that the team cites exist, and are they the ones it means? Compares every DOI with its entry at Crossref or
DataCite: title, first author, year.

    python3 tools/check_dois.py            every row of references/papers.csv
    python3 tools/check_dois.py FILE…      every DOI that stands in these files; one that papers.csv knows is compared with it, of any
                                           other the registered title is printed, so that somebody can read whether it is the right one

Prints what does not agree, then one line with the counts. Exit 1 when a DOI is not registered or names another paper, exit 2 when
some gave no answer (try again: nothing is known about them). It needs the internet and sends the DOIs and nothing about the team.

A DOI that agrees proves that the paper exists. Whether it says what your text says is found by reading it.
Standard library only, Python 3.9+.
"""
import csv
import difflib
import html
import json
import re
import ssl
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAPERS = "references/papers.csv"  # the table of references-library: title, authors, year, doi
# Python from python.org on a Mac has no certificates of its own
MAC = Path("/etc/ssl/cert.pem")
SAFE = ssl.create_default_context(cafile=str(MAC)) if MAC.exists() else ssl.create_default_context()
DOI = re.compile(r"10\.\d{4,9}/[^\s\"'<>|,;\]}]+", re.I)
SILENT = "no answer"
WHOLE = str.maketrans({"ø": "o", "ł": "l", "đ": "d", "ð": "d", "ı": "i", "ß": "ss", "æ": "ae", "œ": "oe", "þ": "th"})  # letters that are no letter with an accent


def plain(t):
    """The words of a title: no tags, no accents, no signs, small letters."""
    t = unicodedata.normalize("NFKD", re.sub(r"<[^>]*(>|$)", "", html.unescape(t or "")))
    t = "".join(c for c in t if not unicodedata.combining(c)).lower().translate(WHOLE)
    return "".join(c if c.isalnum() else " " for c in t).split()


def ask(url):
    """The answer as JSON, None when the address knows nothing (404), SILENT after three tries."""
    for k in range(3):
        try:
            q = urllib.request.Request(url, headers={"User-Agent": "doi-check/1.0", "Accept": "application/json"})
            with urllib.request.urlopen(q, timeout=25, context=SAFE) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
        except (OSError, ValueError):
            pass
        time.sleep(k)
    return SILENT


def entry(doi):
    """(title, surnames, years) as registered · None: not registered · SILENT."""
    q = urllib.parse.quote(doi, safe="/")
    a = None if "arxiv" in doi.lower() else ask("https://api.crossref.org/works/" + q)  # arXiv is registered at DataCite
    if isinstance(a, dict):
        m = a["message"]
        years = set()
        for k in ("published", "published-print", "published-online", "issued", "created"):
            parts = (m.get(k) or {}).get("date-parts") or [[None]]
            if parts[0] and parts[0][0]:
                years.add(parts[0][0])
        title = " ".join((m.get("title") or [""]) + (m.get("subtitle") or []))
        return title, [p.get("family") or p.get("name") or "" for p in m.get("author", [])], years
    b = ask("https://api.datacite.org/dois/" + q)
    if isinstance(b, dict):
        m = b["data"]["attributes"]
        years = {int(str(d["date"])[:4]) for d in m.get("dates", []) if str(d.get("date"))[:4].isdigit()}
        years |= {int(m["publicationYear"])} if m.get("publicationYear") else set()
        names = [c.get("familyName") or c.get("name", "").split(",")[0] for c in m.get("creators", [])]
        return (m["titles"][0]["title"] if m.get("titles") else ""), names, years
    return SILENT if SILENT in (a, b) else None


def same_title(a, b):
    """The shorter one is the beginning of the longer one (a subtitle that one side leaves out), or they are nearly alike."""
    a, b = plain(a), plain(b)
    n = min(len(a), len(b))
    return n > 0 and (a[:n] == b[:n] or difflib.SequenceMatcher(None, " ".join(a), " ".join(b)).ratio() >= 0.85)


def judge(doi, row):
    """"" when all agrees, else what does not. row: (title, authors, year) of papers.csv, or None."""
    e = entry(doi)
    if e is None:
        return "not registered"
    if e == SILENT:
        return SILENT
    title, names, years = e
    if not row:
        return f"registered as: {title.strip()[:110]} ({', '.join(names[:2])}, {min(years) if years else '?'})"
    bad = []
    if not same_title(row[0], title):
        bad.append(f"title: ours \u201c{row[0][:80]}\u201d, registered \u201c{title.strip()[:80]}\u201d")
    first = set(plain(re.split(r"[,;]", row[1])[0]))
    if names and first and not any(set(plain(n)) & first for n in names[:3]):
        bad.append(f"author: ours {row[1][:40]}, registered {', '.join(names[:3])}")
    # online in December, printed in January: one year apart is the same paper
    if row[2].isdigit() and years and not any(abs(int(row[2]) - y) <= 1 for y in years):
        bad.append(f"year: ours {row[2]}, registered {', '.join(map(str, sorted(years)))}")
    return "; ".join(bad)


def known(root=ROOT):
    f = Path(root) / PAPERS
    if not f.is_file():
        return {}
    with open(f, encoding="utf-8-sig", newline="") as t:
        return {r["doi"].lower().strip(): (r["title"], r["authors"], r["year"].strip()) for r in csv.DictReader(t) if (r.get("doi") or "").strip()}


def in_text(text):
    """Every DOI of a text, without the signs that belong to the sentence around it."""
    out = []
    for d in DOI.findall(text):
        d = d.rstrip(".`*:_")
        while d.endswith(")") and d.count(")") > d.count("("):  # (https://doi.org/10.1/x) but 10.1016/0038-1101(66)90097-9
            d = d[:-1].rstrip(".`*:_")
        out.append(d.lower())
    return list(dict.fromkeys(out))


def main(argv):
    rows, want = known(), {}
    for f in map(Path, argv):
        for d in in_text(f.read_text(encoding="utf-8", errors="ignore")):
            want.setdefault(d, f.name)
    if not argv:
        want = {d: Path(PAPERS).name for d in rows}
    with ThreadPoolExecutor(6) as pool:
        said = dict(zip(want, pool.map(lambda d: judge(d, rows.get(d)), want)))
    kinds = {"agree": 0, "exist and are not in papers.csv": 0, "not registered": 0, "without an answer": 0, "differ": 0}
    for d, t in said.items():
        kind = ("agree" if not t else "exist and are not in papers.csv" if t.startswith("registered as") else
                "not registered" if t == "not registered" else "without an answer" if t == SILENT else "differ")
        kinds[kind] += 1
        if t:
            print(f"{want[d]}: {d}: {t}")
    print(f"{len(want)} DOIs: " + ", ".join(f"{n} {k}" for k, n in kinds.items()))
    return 1 if kinds["not registered"] or kinds["differ"] else 2 if kinds["without an answer"] else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
