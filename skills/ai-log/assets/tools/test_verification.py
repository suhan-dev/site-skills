#!/usr/bin/env python3
"""Offline tests for the verification build step (build_verification.py) and the appendix table (tools/verification_table.py).

    python3 tools/test_verification.py        (Python 3.9+, standard library only)

Run it from the skill's assets/ folder or from a project that copied the files. A small verification/ folder is made in a
temporary place, then broken in one way after the other. When the skill's demo is there, its rows are checked too.
"""
import importlib.util
import json
import pathlib
import sys
import tempfile

sys.dont_write_bytecode = True
UP = pathlib.Path(__file__).resolve().parent.parent


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


B = load("build_verification", UP / "build_verification.py")
T = load("verification_table", UP / "tools" / "verification_table.py")
passed = failed = 0


def ok(cond, name, extra=""):
    global passed, failed
    if cond:
        passed += 1
    else:
        failed += 1
        print("✗", name, extra)


HEAD = ",".join(B.COLS)
TEAM = {"members": [{"id": "alex"}, {"id": "blair"}, {"id": "casey"}]}
ROWS = [
    "alex-heat-model-01,2027-01-12,ai,Claude Code,What is the cooling time of the rod?,About 410 s to fall to 1/e,script,Recomputed with code/fit/cooling.py; 412 s,verified,alex,code/fit/cooling.py doi:10.1000/xyz123,alex/heat-model",
    'alex-heat-model-02,2027-01-13,ai,Codex,"Is the loss at the ends small, next to the side?",Yes: under 3 %,derivation,"Biot number 0.02, so the ends lose little",verified,alex,commit:abc1234,alex/no-such-thread',
    "alex-heat-model-03,2027-01-14,literature,\"Oster, 2009, Rods that sag\",How much does the sag add to the loss?,The sag doubles the loss,none,,pending,,,",
]


def tree(rows=ROWS, extra=None, sources='[{"id": "heat-model", "member": "alex", "tool": "claude-code", "project": "Heat flow in a rod", "thread": "cmsg_01ExampleThreadIdAbCdEf"}]'):
    d = pathlib.Path(tempfile.mkdtemp())
    (d / "verification" / "alex").mkdir(parents=True)
    (d / "conversations").mkdir()
    (d / "code" / "fit").mkdir(parents=True)
    (d / "code" / "fit" / "cooling.py").write_text("# the fit\n", "utf-8")
    (d / "conversations" / "sources.js").write_text(f"// a comment [with brackets]\nexport default {sources};\n", "utf-8")
    (d / "verification" / "alex" / "alex-heat-model.csv").write_text("\n".join([HEAD, *rows]) + "\n", "utf-8")
    for p, text in (extra or {}).items():
        (d / p).parent.mkdir(parents=True, exist_ok=True)
        (d / p).write_text(text, "utf-8")
    return d


# ---------- the build ----------
d = tree()
v = B.verification(d)
t = v["topics"]
ok(len(t) == 1 and t[0]["id"] == "alex-heat-model" and t[0]["member"] == "alex" and t[0]["path"] == "verification/alex/alex-heat-model.csv", "one topic per file, named by it")
r = t[0]["rows"]
ok([x["id"] for x in r] == ["alex-heat-model-01", "alex-heat-model-02", "alex-heat-model-03"], "every well formed row, in order")
ok(r[0]["refs"] == [{"t": "code/fit/cooling.py", "p": "code/fit/cooling.py"}, {"t": "10.1000/xyz123", "u": "https://doi.org/10.1000/xyz123"}], "a path that exists and a DOI become links", r[0]["refs"])
ok(r[1]["refs"] == [{"t": "commit abc1234", "c": "abc1234"}], "a commit", r[1]["refs"])
ok(B.verify_ref("code/nope.py", d) == {"t": "code/nope.py"} and B.verify_ref("https://www.example.org/a/", d) == {"t": "example.org/a", "u": "https://www.example.org/a/"}, "a missing path stays words; a link shows without https://www.")
ok(r[0]["conversation"] == "alex/heat-model", "a listed thread is kept")
ok(r[1]["conversation"] == "", "a member whose threads are listed: an unlisted conversation is dropped", r[1]["conversation"])
ok(B.check_verification(TEAM, d) == [], "the well formed file passes the check", B.check_verification(TEAM, d))
d2 = tree(rows=[ROWS[0].replace("alex/heat-model", "blair/sensor-spacing")])
ok(B.verification(d2)["topics"][0]["rows"][0]["conversation"] == "blair/sensor-spacing", "another member's conversation is in the database: its shape is enough")
ok(B.sources(tree(sources="[\n]")) == [], "an empty list of threads")

# ---------- the check ----------
def problems(rows=None, extra=None, team=TEAM):
    return B.check_verification(team, tree(rows=rows if rows is not None else ROWS, extra=extra))


p = problems([ROWS[0].replace("alex-heat-model-01", "heat-01")])
ok(any("id must be alex-heat-model-01" in x for x in p), "an id that is not the file's name", p)
p = problems([ROWS[0], ROWS[0]])
ok(any("is also in" in x for x in p) and len(B.verification(tree(rows=[ROWS[0], ROWS[0]]))["topics"][0]["rows"]) == 1, "an id used twice: named, and shown once", p)
p = problems([ROWS[0].replace("2027-01-12", "12/01/2027")])
ok(any("date: YYYY-MM-DD" in x for x in p), "a date in another form", p)
p = problems([ROWS[0].replace(",verified,", ",done,")])
ok(any("status:" in x for x in p) and not B.verification(tree(rows=[ROWS[0].replace(",verified,", ",done,")]))["topics"], "an unknown status: named, and not on the site", p)
p = problems([ROWS[0].replace(",script,", ",none,")])
ok(any("verified needs a check" in x for x in p), "verified without a check", p)
p = problems([ROWS[2].replace(",pending,,", ",pending,alex,")])
ok(any("checked_by stays empty" in x for x in p), "checked by somebody while not checked", p)
p = problems(["alex-heat-model-01,2027-01-12,ai,Claude Code,a question, with a comma,result,none,,pending,,,"])
ok(any("not 12 columns" in x for x in p), "a comma that is not quoted", p)
p = problems(extra={"verification/alex/heat-plan.csv": HEAD + "\n"})
ok(any("file name: alex-<topic>.csv" in x for x in p), "a file name without the member's id first", p)
p = problems(extra={"verification/dana/dana-x.csv": HEAD + "\n"})
ok(any("the folder is a member id" in x for x in p), "a folder that is no member", p)
p = problems(extra={"verification/alex/alex-Heat_Model.csv": HEAD + "\n"})
ok(any("file name:" in x for x in p), "a file name with capitals", p)
p = problems(extra={"verification/alex/alex-other.csv": "id,date\n"})
ok(any("the first line must be" in x for x in p), "a wrong first line", p)
mail, phone = "someone" + "@example.com", "01" + "0-1234-5678"
p = problems([ROWS[0].replace("412 s", f"412 s; asked {mail} and {phone}; key sk-{'a1b2' * 6}")])
ok(sum("holds" in x for x in p) == 3, "an email address, a phone number and a key in a file", p)

# ---------- the appendix table: the same as "Copy table" on the site ----------
tab = T.table(root=d).splitlines()
ok(tab[0] == "| ID | Tool or source | Question | Result | How it was checked | Status |" and len(tab) == 5, "a header, a line, three rows", tab)
ok(tab[3] == "| alex-heat-model-02 | Codex | Is the loss at the ends small, next to the side? | Yes: under 3 % | Derivation. Biot number 0.02, so the ends lose little | Verified |", "a row of the table", tab[3])
ok(len(T.table(status={"pending"}, root=d).splitlines()) == 3 and len(T.table(topics={"alex-other"}, root=d).splitlines()) == 2, "--status and --topic")
ok("a \\| b" in T.cell("a | b") and T.cell(" a\n b ") == "a b", "a bar is escaped, lines become one")

# ---------- the demo's rows ----------
demo = UP / "demo" / "data" / "verification.json"
if demo.exists():
    j = json.loads(demo.read_text("utf-8"))
    rows = [r for x in j["topics"] for r in x["rows"]]
    ok(rows and all(set(B.COLS) <= set(r) for r in rows), "the demo's rows have every column")
    ok(all(r["status"] in B.STATUS and r["kind"] in B.KINDS and r["check"] in B.CHECKS for r in rows), "the demo's rows use known words")
    ok(not B.private_values(demo.read_text("utf-8")), "nothing private in the demo")
    root = UP / "demo"
    if B.files(root):
        ok(B.check_verification(TEAM, root) == [], "the demo's files pass the check", B.check_verification(TEAM, root))
        ok(B.verification(root) == j, "the demo's JSON is built from its files (build_verification.py --root demo --out .)")

print(f"\n{'✓' if not failed else '✗'} {passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
