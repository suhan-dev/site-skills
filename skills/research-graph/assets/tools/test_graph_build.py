#!/usr/bin/env python3
"""Tests of the data side of the research graph: research/map/scripts and build_graph.py, on the demo's repository.

    python3 tools/test_graph_build.py

It copies ../demo/repo into a temporary folder, runs the scripts in their order (build_papers, merge_map, cited, places, build_graph)
and compares what they write with the files of the demo. Then it breaks one thing at a time and asks that the right step refuses it,
with words that say what is wrong. Nothing goes to the network: fetch_refs.py, fetch_citing.py and retry_refs.py are not run, their
output (scripts/raw/) is part of the demo. places.py needs numpy; without it the places of the demo are taken as they are.
"""
import json
import pathlib
import shutil
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
ASSETS = HERE.parent
DEMO, SCRIPTS, BUILD = ASSETS / "demo" / "repo", ASSETS / "research" / "map" / "scripts", ASSETS / "build_graph.py"
done = failed = 0


def ok(cond, words):
    global done, failed
    done, failed = done + bool(cond), failed + (not cond)
    print(f"  {'✓' if cond else '✗'} {words}")


def section(s):
    print(f"\n{s}")


def run(root, *args):
    """One step, in the repository root; (exit code, everything it printed)."""
    p = subprocess.run([sys.executable, *map(str, args)], cwd=root, capture_output=True, text=True)
    return p.returncode, p.stdout + p.stderr


def load(p):
    return json.loads(pathlib.Path(p).read_text(encoding="utf-8"))


def save(p, x):
    pathlib.Path(p).write_text(json.dumps(x, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


try:
    import numpy  # noqa: F401
    NUMPY = True
except ImportError:
    NUMPY = False

STEPS = {
    "build_papers": ("research/map/scripts/build_papers.py", "references", "research/map"),
    "merge_map": ("research/map/scripts/merge_map.py", ".", "research/map"),
    "cited": ("research/map/scripts/cited.py", "research/map"),
    "places": ("research/map/scripts/places.py", "research/map"),
}


def fresh(base):
    """A copy of the demo's repository with the scripts of this skill in research/map/scripts."""
    root = pathlib.Path(tempfile.mkdtemp(prefix="graph-", dir=base))
    shutil.rmtree(root)
    shutil.copytree(DEMO, root)
    for f in SCRIPTS.glob("*.py"):
        shutil.copy(f, root / "research" / "map" / "scripts" / f.name)
    return root


def build(root):
    """Every step in its order; the name of the first one that fails, and what it said."""
    for name, args in STEPS.items():
        if name == "places" and not NUMPY:
            continue
        code, said = run(root, *args)
        if code:
            return name, said
    code, said = run(root, BUILD, "--root", ".", "--check")
    if code:
        return "check", said
    code, said = run(root, BUILD, "--root", ".", "--out", "dist")
    return ("build", said) if code else (None, said)


with tempfile.TemporaryDirectory() as base:
    section("The scripts on the demo")
    root = fresh(base)
    step, said = build(root)
    ok(step is None, "build_papers, merge_map, cited, places and build_graph run without a complaint" + ("" if step is None else f": {step} says {said.strip()[-300:]}"))
    if step is not None:
        sys.exit(1)
    made = ["papers", "edges-papers", "groups", "edges", "counts", "cited"] + (["places"] if NUMPY else [])
    same = [f for f in made if load(root / "research/map" / f"{f}.json") == load(DEMO / "research/map" / f"{f}.json")]
    ok(len(same) == len(made), f"research/map: {', '.join(made)} are what the demo holds ({len(same)} of {len(made)}): the scripts give the same files each time")
    out = ASSETS / "demo" / "data"
    for f in ("map", "cited", "cited-names"):
        ok(load(root / "dist/data" / f"{f}.json") == load(out / f"{f}.json"), f"data/{f}.json is what the demo page reads")

    section("What the page gets")
    mp, near, names = (load(root / "dist/data" / f"{f}.json") for f in ("map", "cited", "cited-names"))
    notes = sorted(p.stem for p in (root / "references/notes").glob("*.md") if not p.name.endswith(".ko.md"))
    ids = {p["id"] for p in mp["papers"]} | {o["id"] for o in mp["ours"]}
    ok(len(mp["papers"]) == len(notes) - len(mp["alias"]) and set(mp["alias"]) <= set(notes), f"one point for each note, a second note of one paper leads to it ({len(mp['papers'])} papers, {len(mp['alias'])} twin)")
    ok(all(e["from"] in ids and e["to"] in ids for e in mp["edges"]), f"every line ({len(mp['edges'])}) goes between two points; none to the twin")
    ok(all(e["why"]["en"].strip() and e["why"]["ko"].strip() and e["source"] for e in mp["edges"]), "every line has its reason in both languages and its source")
    kinds = {e["type"] for e in mp["edges"]}
    ok({"cites", "uses", "answers", "leads"} <= kinds, "lines between papers (cites), from ours to papers (uses) and between ours (answers, leads)")
    ok(len(near["year"]) == len(near["by"]) == len(near["to"]) == len(names["works"]) > 0 and near["stamp"] == names["stamp"], f"{len(names['works'])} cited works: their places at once, their names in a second file with the same stamp")
    ok("works" not in near and all(len(w) == 3 for w in names["works"]), "cited.json holds no titles: the names load only when somebody asks")
    ok(all(by or len(to) >= 2 for by, to in zip(near["by"], near["to"])), "a small point is a work that ours cite, or a later one that cites two or more of ours")
    titles = {p["title"].lower() for p in mp["papers"]}
    ok(not any(w[2].lower() in titles for w in names["works"]), "no work of our own list stands there a second time as a small point")
    ok([x["id"] for x in near["next"]] == [x["work"] for x in load(root / "research/map/read-next.json")["works"]], "what to read next is there, in its order")
    ok(set(mp["reports"]) == {o["links"]["report"] for o in mp["ours"] if (o.get("links") or {}).get("report")} and all(r["en"] and r["ko"] for r in mp["reports"].values()), "every report that a point names has its title in both languages")
    ok(mp["report_of"] and all(__import__("re").match(mp["report_of"][0], e["source"]) for e in mp["edges"] if e["source"].startswith("research/reports/")), "report_of tells the page which sources are reports")
    if NUMPY:
        pl = mp["places"]
        ok(set(pl) == {"flat", "radial"} and set(pl["flat"]) == ids, "places.json: a place on the flat view for every point")
    sys.path.insert(0, str(ASSETS))
    import build_graph  # noqa: E402
    ns, rs = [{"id": i} for i in notes], [{"id": r} for r in ("2027-01-08-first-profile", "nope")]
    build_graph.mark_map(mp, ns, rs)
    ok(all(n.get("map") for n in ns) and rs[0].get("map") and not rs[1].get("map"), "mark_map: \"On the map\" on every note of the graph (the twin too) and on a report a point names, not elsewhere")

    section("What the scripts refuse")

    def broken(what, change, step, words, built=False):
        """A fresh copy, one change, the steps in their order: the one named must be the first to refuse, and say `words`.
        built: the scripts run first and the change comes after them, as a change by hand would; then only build_graph.py --check runs."""
        r = fresh(base)
        if built:
            for name, args in STEPS.items():
                if name != "places" or NUMPY:
                    assert run(r, *args)[0] == 0, name
        change(r)
        if built:
            code, said = run(r, BUILD, "--root", ".", "--check")
            got = "check" if code else None
        else:
            got, said = build(r)
        ok(got == step and words in said, f"{what}: {step} refuses it ({words})" + ("" if got == step and words in said else f" — first refusal: {got}: {said.strip()[-240:]}"))
        shutil.rmtree(r)

    def edit(rel, f):
        def change(r):
            x = load(r / rel)
            f(x)
            save(r / rel, x)
        return change

    def text(rel, old, new):
        def change(r):
            p = r / rel
            s = p.read_text(encoding="utf-8")
            assert old in s, (rel, old)
            p.write_text(s.replace(old, new, 1), encoding="utf-8")
        return change

    E = "research/map/edges_ours.json"
    first_to_paper = lambda x: next(e for e in x if e["type"] == "uses")  # noqa: E731
    broken("a line without its reason", edit(E, lambda x: x[0].pop("why")), "merge_map", "text missing in one language")
    broken("a line with its reason in one language", edit(E, lambda x: x[0]["why"].pop("ko")), "merge_map", "text missing in one language")
    broken("a line whose source is not there", edit(E, lambda x: x[0].update(source="research/reports/2027-02-30-nope.md")), "merge_map", "no file research/reports/2027-02-30-nope.md")
    broken("a line without a source", edit(E, lambda x: x[0].pop("source")), "merge_map", "(no source)")

    def wrong_source(x):
        e = first_to_paper(x)
        e["source"] = "code/side_model.py"
    broken("a line whose source does not cite the paper", edit(E, wrong_source), "merge_map", "does not cite this paper")
    broken("a line to a paper without a note", edit(E, lambda x: first_to_paper(x).update(to="2020-nobody-nothing")), "merge_map", "no such note")
    broken("a line of an unknown type", edit(E, lambda x: x[0].update(type="likes")), "merge_map", "unknown type")
    broken("the same line twice", edit(E, lambda x: x.append(dict(x[0]))), "merge_map", "twice")

    def answer_backwards(x):
        e = next(e for e in x if e["type"] == "answers")
        e["from"], e["to"] = e["to"], e["from"]
    broken("an answer that goes from the question to the result", edit(E, answer_backwards), "merge_map", "must go from a result to a question")
    O = "research/map/ours.json"
    broken("a point without a line", edit(O, lambda x: x.append({**x[-1], "id": "q-alone"})), "merge_map", "q-alone: no line")
    broken("a point of an unknown topic", edit(O, lambda x: x[0].update(group="Somewhere else")), "merge_map", "is no topic of config.json")
    broken("a point that names a report that is not there", edit(O, lambda x: next(o for o in x if o.get("links", {}).get("report"))["links"].update(report="2027-02-30-nope")), "merge_map", "no report 2027-02-30-nope")

    broken("a point that names a verification row that is not there", edit(O, lambda x: next(o for o in x if o.get("links", {}).get("verification"))["links"]["verification"].append("v-nope")), "merge_map", "no verification row v-nope")

    def unverified(x):
        o = next(o for o in x if o["kind"] == "result" and o["status"] == "confirmed" and o.get("basis") != "given")
        o["links"]["verification"] = []
    broken("a confirmed result without a verified row", edit(O, unverified), "merge_map", "confirmed without a verified row")
    broken("a mail address in a point", edit(O, lambda x: x[0]["plain"].update(en=x[0]["plain"]["en"] + " Ask alex" + "@" + "example.org.")), "merge_map", "must not be here")
    broken("a word that config.json rules out", edit(O, lambda x: x[0]["plain"].update(en=x[0]["plain"]["en"] + " As said in the thread.")), "merge_map", "'thread' must not be here")

    T = "research/map/scripts/text/"
    broken("a note without its sentence", text(T + "one-en.txt", "\n2011-arden-gap |", "\n#2011-arden-gap |"), "build_papers", "no sentence yet for: 2011-arden-gap")
    broken("a note of a topic that config.json does not know", text("references/notes.csv", "2011-arden-gap.md,Contact at the ends,", "2011-arden-gap.md,Contact at the tips,"), "build_papers", "a topic, evidence or read that config.json does not know")
    broken("a line of notes.csv without its note", text("references/notes.csv", "\n2011-arden-gap.md,", "\n2011-arden-gab.md,"), "build_papers", "notes.csv and references/notes differ")
    broken("a cite role between notes that are not there", text(T + "cite-roles.txt", "\n", "\n2030-nobody-later>2005-hollis-blocks | uses its block | 그 블록을 쓴다\n"), "build_papers", "no such note in 2030-nobody-later>2005-hollis-blocks")

    # build_graph.py checks what the scripts wrote, and what may have been changed by hand since
    M = "research/map/"

    broken("a note without a title", text("references/notes/2011-arden-gap.md", "# ", ""), "check", "the first line is the title", built=True)
    broken("a note without the link of its paper", lambda r: (r / "references/notes/2011-arden-gap.md").write_text("# A gap\n\nNo link here.\n", encoding="utf-8"), "check", "no DOI or link of the paper", built=True)
    broken("a line in edges.json without its reason", edit(M + "edges.json", lambda x: x[0].pop("why")), "check", "why in English and Korean", built=True)
    broken("a line in edges.json with a dead source", edit(M + "edges.json", lambda x: x[0].update(source="research/reports/2027-02-30-nope.md")), "check", "source research/reports/2027-02-30-nope.md", built=True)
    broken("a line in edges.json to a point that is not there", edit(M + "edges.json", lambda x: x[0].update(to="nobody")), "check", "between two points of the map", built=True)
    broken("a point that names a check that is not there", edit(M + "ours.json", lambda x: next(o for o in x if o.get("links", {}).get("verification"))["links"]["verification"].append("v-nope")), "check", "no check v-nope", built=True)
    broken("a path of somebody's computer", edit(M + "ours.json", lambda x: x[0]["plain"].update(en="See /home/alex/rod.csv")), "check", "names /home/", built=True)
    broken("a cited work that no paper of ours cites", edit(M + "cited.json", lambda x: x["works"][0].__setitem__(4, []) or x["works"][0].__setitem__(5, [])), "check", "at least one paper of ours", built=True)
    broken("a cited work twice", edit(M + "cited.json", lambda x: x["works"].append(list(x["works"][0]))), "check", "stands there once", built=True)
    broken("a cited work from a year that cannot be", edit(M + "cited.json", lambda x: x["works"][0].__setitem__(3, 3027)), "check", "a year that can be", built=True)
    broken("read next: a work that is not in cited.json", edit(M + "read-next.json", lambda x: x["works"][0].update(work="W999999999")), "check", "W999999999 is not in cited.json", built=True)
    broken("read next: a reason in one language", edit(M + "read-next.json", lambda x: x["works"][0]["why"].update(ko="")), "check", "why in English and Korean", built=True)

    section("Nothing is written while something is wrong")
    r = fresh(base)
    edit(M + "edges.json", lambda x: x[0].pop("why"))(r)
    code, said = run(r, BUILD, "--root", ".", "--out", "dist")
    ok(code == 1 and not (r / "dist").exists() and "nothing written" in said, "build_graph.py --out stops before it writes a file")
    r = fresh(base)
    for f in ("papers", "edges", "edges-papers", "groups", "counts", "places", "cited"):
        (r / M / f"{f}.json").unlink()
    code, said = run(r, BUILD, "--root", ".", "--check")
    ok(code == 1 and "research/map/papers.json (missing: run research/map/scripts" in said and "edges.json (missing" in said, "ours.json without the files of the scripts: the check names what is missing")
    (r / M / "ours.json").unlink()
    code, said = run(r, BUILD, "--root", ".", "--check")
    ok(code == 0 and run(r, BUILD, "--root", ".", "--out", "dist")[0] == 1 and not (r / "dist").exists(), "none of the three: the check passes and nothing is written, the tab stays hidden until research/map is complete")
    (r / M / "config.json").unlink()
    code, said = run(r, BUILD, "--root", ".", "--check")
    ok(code == 0, "notes of the References tab without research/map at all: nothing to check against, no error")

print(f"\n{done} checks passed{f', {failed} failed' if failed else ''}.")
sys.exit(1 if failed else 0)
