#!/usr/bin/env python3
"""Offline tests for the References build step and its lint (build_refs.py).

    python3 tools/test_refs.py        (Python 3.9+, standard library only)

Run it from the skill's assets/ folder or from a project that copied the files: it looks for build_refs.py next to this
file or one folder up. When the skill's demo is there, it also checks that demo/data is up to date. The checks of the notes
need pairs.py (skill bilingual-texts) beside build_refs.py; without it they are left out, and the last line says so.
"""
import contextlib
import importlib.util
import io
import json
import pathlib
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
UP = HERE.parent
passed = failed = 0


def ok(cond, name, extra=""):
    global passed, failed
    if cond:
        passed += 1
    else:
        failed += 1
        print("✗", name, extra)


def load(name, *places):
    for p in places:
        f = p / f"{name}.py"
        if f.exists():
            spec = importlib.util.spec_from_file_location(name, f)
            mod = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(mod)
            return mod
    sys.exit(f"{name}.py not found next to {HERE} or in {UP}")


B = load("build_refs", HERE, UP)
HEAD = "group,title,authors,year,venue,doi,url,read_by,note\n"
README_OK = "# references\n\n## Project links\n- [Course page](https://example.edu/c) — the brief. (verified)\n"


def repo(csv=None, readme=None, files=()):
    """A throwaway repository with references/papers.csv and references/README.md."""
    d = pathlib.Path(tempfile.mkdtemp())
    (d / "references").mkdir()
    if csv is not None:
        (d / "references" / "papers.csv").write_text(csv, "utf-8")
    if readme is not None:
        (d / "references" / "README.md").write_text(readme, "utf-8")
    for f in files:
        p = d / f
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(b"%PDF-1.4\n")
    return d


def problems(**kw):
    return B.check_refs(repo(**kw))


def has(ps, *words):
    return any(all(w in p for w in words) for p in ps)


# ---------- papers(): parsing ----------
d = repo(HEAD + 'Task 1,A title,"A. One, B. Two",2021,Journal 1,10.0000/a.1,,alex,a note\n'
         ",,No title here,2020,,,,,\n"
         " Task 2 , Spaced title , C. Three ,2019,J2,10.0000/b.2,,,\n", README_OK)
ps = B.papers(d)
ok(len(ps) == 2, "rows without a title are skipped", str(len(ps)))
ok(ps[0]["authors"] == "A. One, B. Two", "a quoted field keeps its comma", ps[0]["authors"])
ok(ps[1]["group"] == "Task 2" and ps[1]["title"] == "Spaced title", "cells are trimmed", repr(ps[1]))
ok(set(ps[0]) == set(B.COLUMNS), "every row has the nine columns", str(sorted(ps[0])))

d = repo("﻿" + HEAD + "Task 1,BOM title,A. One,2021,J,10.0000/a.1,,,\n")
ok(B.papers(d)[0].get("group") == "Task 1", "a byte-order mark (Excel's UTF-8 CSV) is ignored", repr(B.papers(d)[0]))

d = repo("step,title,authors,year,venue,doi,url,read_by,note\nStep 2,Old header,A. One,2021,J,10.0000/a.1,,,\n")
ok(B.papers(d)[0].get("step") == "Step 2", "the old column name step is kept as it is")
ok(not has(B.check_refs(d), "missing columns"), "the lint accepts step in place of group", str(B.check_refs(d)))

ok(B.papers(repo()) == [], "no papers.csv → no papers")
r = B.refs(repo())
ok(r == {"papers": [], "readme": "", "topics": [{"en": "Other"}], "evidence": {}, "orgs": [], "surveys": []}, "no files → an empty refs.json, not an error", repr(r))
r = B.refs(repo(HEAD, "# references\n\nWith ünïcode — and a dash.\n"))
ok("ünïcode — and" in r["readme"], "README.md is passed through as it is (UTF-8)")

# ---------- refs(): the list ----------
r = B.refs(repo(HEAD + "Step 10,Late,A,2020,J,10.0000/a.1,,,\nStep 2,Early,A,2024,J,,https://example.org/e,alex,why (verified)\n,None,A,,J,10.0000/a.3,,,\n"))
ok([t["en"] for t in r["topics"]] == ["Step 2", "Step 10", "Other"], "topics in natural order, Other last", str(r["topics"]))
ok([p["title"] for p in r["papers"]] == ["Early", "Late", "None"], "the newest first, a paper without a year last")
ok(r["papers"][0]["line"] == "why" and r["papers"][0]["read_by"] == "alex", "the line without its (verified), and who read it", str(r["papers"][0]))
ok([p["url"] for p in r["papers"][:2]] == ["https://example.org/e", "https://doi.org/10.0000/a.1"], "the address: the url, else the DOI")
ok(r["papers"][2]["topic"] == ["Other"], "no group → Other")

# ---------- check_refs(): the lint ----------
ok(problems(csv=HEAD + "Task 1,T,A,2021,J,10.0000/x.1,,,\n", readme=README_OK) == [], "a clean repository has no problems",
   str(problems(csv=HEAD + "Task 1,T,A,2021,J,10.0000/x.1,,,\n", readme=README_OK)))
ok(has(problems(csv="title,authors,year\nT,A,2021\n"), "missing columns", "group", "doi"), "missing columns are named")
ok(has(problems(csv=HEAD + "T1,T,A,2021,J,https://doi.org/10.0000/x.1,,,\n"), "line 2", "doi should look like"),
   "a DOI written as a URL is caught, with its line")
ok(has(problems(csv=HEAD + "T1,T,A,2021,J,doi:10.0000/x.1,,,\n"), "doi should look like"), "a doi: prefix is caught")
ok(not problems(csv=HEAD + "T1,T,A,2021,J,10.1103/PhysRevB.12.345,,,\n"), "a real-looking DOI passes")
ok(has(problems(csv=HEAD + "T1,T,A,2021,J,,,,\n"), "no doi and no url"), "a row with neither DOI nor URL is caught")
ok(not problems(csv=HEAD + "T1,T,A,2021,J,,https://example.org/paper,,\n"), "a URL alone is enough")
ok(has(problems(csv=HEAD + "T1,T,A,2021,J,,https://example.org/paper.PDF,,\n"), "links a PDF"), "a URL to a .pdf is caught")
ok(has(problems(csv=HEAD + "T1,T,A,2021,J,,https://example.org/p.pdf?dl=1,,\n"), "links a PDF"), "…also with a query")
ok(has(problems(csv=HEAD + "T1,T,A,21,J,10.0000/x.1,,,\n"), "year should be four digits"), "a two-digit year is caught")
ok(not problems(csv=HEAD + "T1,T,A,,J,10.0000/x.1,,,\n"), "a blank year is allowed")
ok(not problems(csv=HEAD + ",,,,,,,,\n"), "a row without a title is not linted")

ok(has(problems(readme="## L\n- [Page](https://example.org/) — what it is.\n"), "README.md line 2", "(verified)"),
   "a link without (verified) or (unverified) is caught, with its line")
ok(not problems(readme="## L\n- [Page](https://example.org/) — what it is. (unverified)\n"), "(unverified) passes")
ok(not problems(readme="## L\n* [Page](https://example.org/) – what it is. (verified)\n"), "* bullets and an en dash pass")
ok(has(problems(readme="## L\n- [Page](https://example.org/a.pdf) — x. (verified)\n"), "links a PDF file"),
   "a README link to a .pdf is caught")
ok(not problems(readme="## L\nSome text with [a link](https://example.org/) in it.\n"), "links inside text are not linted")
ok(has(problems(readme=README_OK, files=["references/notes/paper.pdf"]), "no PDFs in the repository"),
   "a PDF file under references/ is caught")
ok(has(problems(readme=README_OK, files=["references/a/b/c/Deep.PDF"]), "Deep.PDF", "no PDFs"),
   "the PDF scan runs in subfolders and ignores the case of .PDF")
ok(problems() == [], "an empty references/ folder has no problems")

# ---------- notes, surveys, Korean ----------
try:
    import pairs  # noqa: F401  (build_refs.py has put its folder on the path)
    notes = True
except ModuleNotFoundError:
    notes = False
WORDS = {"topics": [{"en": "Ends", "ko": "끝"}, {"en": "Sides", "ko": "옆"}], "evidence": {"measurement": {"en": "Measurement", "ko": "측정"}},
         "orgs": ["House A", "House B"], "surveys": [{"id": "b", "org": "House B"}]}
NOTE = "# A title\n\nA. One, B. Two · Journal 1 · 2021 · [DOI 10.0000/a.1](https://doi.org/10.0000/a.1)\n\n**It shows 3 things.**\n\n## Context\n\n- 3 of them\n"
KO = ("# A title\n\nA. One, B. Two · Journal 1 · 2021 · [DOI 10.0000/a.1](https://doi.org/10.0000/a.1)\n\n**세 가지가 아니라 3 가지를 보여 준다.**\n\n## 맥락 <!-- Context -->\n\n- "
      + "이 줄은 시험을 위해 한국어로 길게 적은 것이다. " * 6 + "3 가지\n")
TABLE = "file,topic,evidence,read,org\n2021-one-title.md,Sides;Ends,measurement,part,House A\n"


def notes_repo(note=NOTE, table=TABLE, words=WORDS, more=(), **kw):
    d = repo(**{"csv": HEAD, "readme": README_OK, **kw})
    for name, text in (("notes/2021-one-title.md", note), ("notes.csv", table), ("words.json", json.dumps(words)), ("notes/_template.md", "# "), ("notes/README.md", "# notes"), *more):
        f = d / "references" / name
        f.parent.mkdir(parents=True, exist_ok=True)
        if text is not None:
            f.write_text(text, "utf-8")
    (d / "references" / "surveys").mkdir(exist_ok=True)
    (d / "references" / "surveys" / "b.md").write_text("# House B\n\n## In short\n\nText.\n", "utf-8")
    return d


if notes:
    d = notes_repo()
    r, tx = B.refs(d), B.texts(d)
    p = r["papers"][0]
    ok(B.check_refs(d) == [], "a clean note has no problems", str(B.check_refs(d)))
    ok(len(r["papers"]) == 1 and p["title"] == "A title" and p["authors"] == "A. One, B. Two" and p["venue"] == "Journal 1" and p["year"] == "2021" and p["doi"] == "10.0000/a.1",
       "a note brings its paper with it: title, authors, venue, year, DOI", str(p))
    ok(p["topic"] == ["Sides", "Ends"] and p["org"] == ["House A"] and p["notes"] == [{"id": "2021-one-title", "evidence": "measurement", "read": "part"}], "what notes.csv says about it", str(p))
    ok(p["line"] == "It shows 3 things.", "its line in bold is its line in the list")
    ok(set(tx["notes"]) == {"2021-one-title"} and tx["notes"]["2021-one-title"].lstrip().startswith("**It shows"), "the text without title and head line; _template.md and README.md are no notes", str(tx["notes"])[:90])
    ok(r["surveys"] == [{"id": "b", "title": "House B", "org": "House B"}] and tx["surveys"]["b"].strip().startswith("## In short"), "a survey: title, whom it is about, text", str(r["surveys"]))
    ok(r["topics"][:2] == WORDS["topics"] and r["orgs"] == WORDS["orgs"], "topics and organisations in the order of words.json")
    d = notes_repo(csv=HEAD + "Ends,A title in the list,A. One,2021,J,10.0000/A.1,,alex,ours\n")
    r = B.refs(d)
    ok(len(r["papers"]) == 1 and r["papers"][0]["line"] == "ours" and r["papers"][0]["read_by"] == "alex" and len(r["papers"][0]["notes"]) == 1, "a row and a note with the same DOI are one paper; the row's line stays", str(r["papers"]))
    ok(r["papers"][0]["topic"] == ["Sides", "Ends"], "and notes.csv says its topics")
    d = notes_repo(table=TABLE + "2021-one-title-tables.md,Ends,measurement,part,\n", more=[("notes/2021-one-title-tables.md", NOTE)])
    ok([n["id"] for n in B.refs(d)["papers"][0]["notes"]] == ["2021-one-title", "2021-one-title-tables"], "two notes on one paper: the shorter name first", str(B.refs(d)["papers"][0]["notes"]))
    ok([n["id"] for n in B.note_list(B.refs(d))] == ["2021-one-title", "2021-one-title-tables"], "note_list(): every note, for the marks of catch-up and research-graph")

    d = notes_repo(more=[("notes/2021-one-title.ko.md", KO)])
    ko, tk = B.refs_ko(d), B.texts_ko(d)
    ok(B.check_refs(d) == [], "the Korean note is the English one in Korean", str(B.check_refs(d)))
    ok(ko["notes"] == ["2021-one-title"] and ko["papers"] == {"10.0000/a.1": "세 가지가 아니라 3 가지를 보여 준다."}, "refs-ko: which notes have one, and its line", str(ko))
    ok("## 맥락\n" in tk["notes"]["2021-one-title"], "the English names in its headings are taken out")
    ok(has(B.check_refs(notes_repo(more=[("notes/2021-one-title.ko.md", KO.replace("3 가지", "4 가지"))])), "2021-one-title.ko.md", "numbers differ"), "another number in the Korean text is caught")
    ok(has(B.check_refs(notes_repo(more=[("notes/2020-gone.ko.md", KO)])), "2020-gone.ko.md", "no 2020-gone.md"), "a Korean note without its English one is caught")
    d = notes_repo(csv=HEAD + "Ends,T,A,2021,J,10.0000/a.1,,,ours (verified)\n", more=[("papers.ko.csv", "doi,title,note\n10.0000/a.1,,우리 것 (verified)\n")])
    ok(B.refs_ko(d)["papers"]["10.0000/a.1"] == "우리 것" and B.check_refs(d) == [], "papers.ko.csv: the note column in Korean", str(B.check_refs(d)))
    ok(has(B.check_refs(notes_repo(more=[("papers.ko.csv", "doi,title,note\n10.0000/none,,x\n")])), "papers.ko.csv", "no such row"), "a row of it that is no row of papers.csv is caught")

    def bad(what, *words, **kw):
        ps = B.check_refs(notes_repo(**kw))
        ok(has(ps, *words), what, str(ps))
    bad("a note without its line in notes.csv", "notes.csv", "no line for 2021-one-title.md", table="file,topic,evidence,read,org\n")
    bad("a line without its note", "no such note: 2020-gone.md", table=TABLE + "2020-gone.md,Ends,measurement,part,\n")
    bad("a note listed twice", "listed twice", table=TABLE + TABLE.split("\n")[1] + "\n")
    bad("a topic that words.json does not know", "2021-one-title.md: topic", "Middles", table=TABLE.replace("Sides", "Middles"))
    bad("an organisation that it does not know", ": org", "House C", table=TABLE.replace("House A", "House C"))
    bad("how far it was read is missing", ": read", table=TABLE.replace(",part,", ",,"))
    bad("no head line", "Authors · Venue · Year", note=NOTE.replace(" · 2021 · ", " "))
    bad("a head line without a link", "no link to the paper", note=NOTE.replace("[DOI 10.0000/a.1](https://doi.org/10.0000/a.1)", "no DOI"))
    bad("no line in bold", "line in bold is missing", note=NOTE.replace("**", ""))
    bad("a link that leads nowhere", "leads nowhere: 2020-gone.md", note=NOTE + "\n[gone](2020-gone.md)\n")
    bad("a link to a PDF", "links a PDF", note=NOTE + "\n[pdf](https://example.org/a.pdf)\n")
    bad("an email address (its value is not repeated)", "holds an email address", note=NOTE + "\n" + "someone" + "@" + "example.org\n")
    bad("Korean in the English file", "goes into 2021-one-title.ko.md", note=NOTE + "\n한국어\n")
    bad("a word of the project that may never be there", "holds a path of a computer", note=NOTE + "\nsee /tmp/x\n", words={**WORDS, "never": {"a path of a computer": "/(?:mnt|tmp|home)/"}})
    bad("a file name that is no address", "name it year-firstauthor-keyword.md", more=[("notes/One_Title.md", NOTE)], table=TABLE + "One_Title.md,Ends,measurement,part,\n")
    bad("a survey in words.json that is not there", "no such survey: c", words={**WORDS, "surveys": [{"id": "c"}]})

    d = notes_repo(words={"orgs": WORDS["orgs"]}, more=[("../research/map/config.json", json.dumps({k: WORDS[k] for k in ("topics", "evidence")}))])
    ok(B.check_refs(d) == [] and B.refs(d)["topics"][:2] == WORDS["topics"], "topics and evidence of the research graph are used when words.json has none", str(B.check_refs(d)))
    d = notes_repo(more=[("../research/map/config.json", json.dumps({"topics": WORDS["topics"][:1], "evidence": WORDS["evidence"]}))])
    ok(has(B.check_refs(d), "topics stands in research/map/config.json too"), "two lists that differ are caught", str(B.check_refs(d)))

# ---------- the command line ----------
d = repo(HEAD + "T1,T,A,2021,J,10.0000/x.1,,,\n", README_OK) if not notes else notes_repo(csv=HEAD + "Ends,T,A,2021,J,10.0000/x.1,,,\n", more=[("notes/2021-one-title.ko.md", KO)])
out = d / "dist" / "data"
sys.argv = ["build_refs.py", "--root", str(d)]
with contextlib.redirect_stdout(io.StringIO()) as s:
    B.main()
data = {f.relative_to(out).as_posix() for f in out.rglob("*.json")}
ok({"refs.json", "refs-ko.json", "notes.json", "notes-ko.json"} <= data and "T" in [p["title"] for p in json.loads((out / "refs.json").read_text("utf-8"))["papers"]], "--root writes dist/data", str(data))
if notes:
    one = json.loads((out / "notes" / "2021-one-title.json").read_text("utf-8"))
    ok(one == {"md": B.texts(d)["notes"]["2021-one-title"]} and {"notes-ko/2021-one-title.json", "surveys/b.json"} <= data, "each text once more as a small file of its own", str(data))
ok(("2 papers" if notes else "1 papers") in s.getvalue(), "it says how many papers it wrote", s.getvalue())
sys.argv = ["build_refs.py", "--root", str(repo(HEAD + "T1,T,A,2021,J,,,,\n")), "--check"]
code = None
with contextlib.redirect_stdout(io.StringIO()):
    try:
        B.main()
    except SystemExit as e:
        code = e.code
ok(code == 1, "--check exits 1 on a problem", str(code))
sys.argv = ["build_refs.py", "--root", str(d), "--check"]
with contextlib.redirect_stdout(io.StringIO()) as s:
    try:
        B.main()
    except SystemExit as e:
        code = e.code
ok(code == 0 and "references: ok" in s.getvalue(), "--check exits 0 and says ok when clean", s.getvalue())

# ---------- the skill's own demo (only when it is there) ----------
demo = UP / "demo"
if (demo / "references" / "papers.csv").exists():
    ok(B.check_refs(demo) == [], "the demo passes the lint", str(B.check_refs(demo)))
    with tempfile.TemporaryDirectory() as t:
        sys.argv = ["build_refs.py", "--root", str(demo), "--out", t]
        with contextlib.redirect_stdout(io.StringIO()):
            B.main()
        new, old = ({f.relative_to(x).as_posix(): f.read_text("utf-8") for f in pathlib.Path(x).rglob("*.json")} for x in (t, demo / "data"))
    ok(new == old, "demo/data is up to date (inside assets/demo: python3 ../build_refs.py --root . --out data)", str([k for k in {*new, *old} if new.get(k) != old.get(k)]))
    ok(len(json.loads(new["refs.json"])["papers"]) >= 6, "the demo has enough papers to show the filters")
    tpl = B.check_refs(UP)
    ok(tpl == [], "the templates in references/ pass the lint", str(tpl))

print(f"{'✓' if not failed else '✗'} {passed} passed, {failed} failed" + ("" if notes else " (without the checks of notes: no pairs.py beside build_refs.py)"))
sys.exit(1 if failed else 0)
