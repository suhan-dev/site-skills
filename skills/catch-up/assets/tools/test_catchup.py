#!/usr/bin/env python3
"""Offline tests for the build step of Catch up and its check (build_catchup.py).

    python3 tools/test_catchup.py        (Python 3.9+, standard library only)

Run it from the skill's assets/ folder or from a project that copied the files. A small research/ folder is made in a temporary
place, then broken in one way after the other. When the skill's demo is there, it is checked too.
"""
import importlib.util
import json
import pathlib
import sys
import tempfile

sys.dont_write_bytecode = True
UP = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("build_catchup", UP / "build_catchup.py")
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
passed = failed = 0


def ok(cond, name, extra=""):
    global passed, failed
    if cond:
        passed += 1
    else:
        failed += 1
        print("✗", name, extra)


def context(lang, **change):
    head, labels = B.LABELS[lang]
    return f"## {head}\n\n" + "\n".join(f"- **{x}:** {change.get(x, 'Something that was read.')}" for x in labels) + "\n"


def text(title, *heads, words=60, ctx=""):
    return f"# {title}\n\n{ctx}\n" + "\n".join(f"## {h}\n\n" + "word " * words + "\n" for h in heads)


def tree(d):
    """A list of one stage and one topic, whose two items the stage names for "Everything": two texts, a story, a report, four notes: an item, a paper written into the list by hand, and two that
    come by their topic in notes.csv, one of them that item. → the root"""
    root = pathlib.Path(d)
    files = {
        "path/one.md": text("One", "Alpha", "Beta") + "\n```\n# no heading\n```\n[note](../../references/notes/n.md#context) [out](https://example.org/)\n",
        "path/one.ko.md": text("하나", "알파", "베타") + "\n[노트](../../references/notes/n.md#맥락)\n",
        "notes/n.md": text("Note", "More", ctx="Bram Oster, Mira Arden · Rods 2 · 2018 · [DOI 10.0000/r.2](https://doi.org/10.0000/r.2)\n\n" + context("en")), "notes/n.ko.md": text("노트", "더", ctx=context("ko")),
        "notes/p.md": text("Paper", "More", ctx=context("en")), "notes/p.ko.md": text("논문", "더", ctx=context("ko")),
        "reports/r.md": text("Report", "Result", words=700, ctx=context("en")), "reports/r.ko.md": text("보고서", "결과", ctx=context("ko")),
        "stories/s.md": text("Story", "First", "Then", words=350), "stories/s.ko.md": text("이야기", "처음", "다음"),
        "notes/_template.md": "# nothing yet\n", "notes/README.md": "how notes are written\n",
        "notes/2021-hart-side.md": text("The side of a rod", "More", ctx="Ines Quill, Tolo Venn, Rana Hollis · Rods 3 · 2021 · [DOI 10.0000/r.3](https://doi.org/10.0000/r.3)\n\n**One line.**\n\n" + context("en")),
        "notes.csv": "file,topic,evidence,read,org\nn.md,Ends;Sides,model,full text,\n2021-hart-side.md,Ends,model,full text,\np.md,Sides,model,full text,\n",
        "catchup.json": json.dumps({"path": [{"id": "st", "en": {"title": "S", "goal": "G"}, "ko": {"title": "에스", "goal": "목표"}, "items": [
            {"id": "one", "to": "research/path/one.md", "part": ["Beta"], "detail": [
                {"id": "all", "to": "research/reports/r.md", "part": ["Result"], "why": {"en": "The numbers", "ko": "수치"}, "en": "All", "ko": "전체"}], "en": {"title": "One", "text": "t"}, "ko": {"title": "하나", "text": "ㅌ"}},
            {"id": "cal", "to": "#calendar", "do": "open", "minutes": 2, "en": {"title": "Calendar", "text": "t"}, "ko": {"title": "캘린더", "text": "ㅌ"}},
            {"as": "story"}, {"as": "note"}]}],
            "ways": [{"id": "way-refs", "en": {"title": "Notes", "goal": "G"}, "ko": {"title": "노트", "goal": "목표"}, "items": [
                {"id": "way-refs-list", "to": "#refs/papers", "do": "open", "minutes": 2, "en": {"title": "List", "text": "t"}, "ko": {"title": "목록", "text": "ㅌ"}},
                {"id": "way-refs-how", "to": "research/path/one.md", "en": {"title": "How", "text": "t"}, "ko": {"title": "방법", "text": "ㅌ"}}]}],
            "topics": [{"id": "tp", "notes": ["Ends"], "en": {"title": "T"}, "ko": {"title": "티"}, "items": [
                {"id": "story", "to": "research/stories/s.md", "story": True, "en": {"title": "Story", "text": "t"}, "ko": {"title": "이야기", "text": "ㅌ"}},
                {"id": "note", "to": "references/notes/n.md", "added": "2027-01-31", "rev": 2, "en": {"title": "Note", "text": "t"}, "ko": {"title": "노트", "text": "ㅌ"}}],
                "papers": [{"id": "quill-2014", "to": "references/notes/p.md", "title": "Filling the gap", "by": "Quill et al.", "venue": "Rods", "year": 2014},
                           {"as": "one", "title": "Rods that sag", "by": "Oster", "year": 2009}]}]}),
        "catchup-ids.txt": "# ids\none  research/path/one.md\none--all  research/reports/r.md\ncal  #calendar\nstory  research/stories/s.md\nnote  references/notes/n.md\nquill-2014  references/notes/p.md\nnote-2021-hart-side  references/notes/2021-hart-side.md\n"
            "way-refs-list  #refs/papers\nway-refs-how  research/path/one.md\n- gone  references/notes/gone.md\n",
    }
    for name, body in files.items():
        f = root / ("references" if name.startswith("notes") else "research") / name
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(body, "utf-8")
    return root


def broken(name, sentence, change, count=1):
    """After `change` the check says `sentence`, and nothing else."""
    with tempfile.TemporaryDirectory() as d:
        root = tree(d)
        change(root / "research")
        got = B.check_catchup(root)
        ok(len(got) == count and any(sentence in g for g in got), name, got)


def edit(f, a, b):
    s = f.read_text("utf-8")
    assert a in s, (f, a)
    f.write_text(s.replace(a, b, 1), "utf-8")


def listed(r, fn):
    f = r / "catchup.json"
    d = json.loads(f.read_text("utf-8"))
    fn(d)
    f.write_text(json.dumps(d), "utf-8")


with tempfile.TemporaryDirectory() as d:
    root = tree(d)
    ok(B.check_catchup(root) == [], "a sound list has no problem", B.check_catchup(root))
    data = B.catchup(root)
    one, cal, *named = data["path"][0]["items"]
    story, note = data["topics"][0]["items"]
    ok(one["part"] == [{"n": 2, "en": "Beta", "ko": "베타"}], "a part is the n-th heading, named in both languages", one["part"])
    ok(one["minutes"] == 1 and story["minutes"] == 4 and one["detail"][0]["minutes"] == 4 and cal["minutes"] == 2, "minutes are counted from the words, of the part when there is one",
       (one["minutes"], story["minutes"], one["detail"][0]["minutes"], cal["minutes"]))
    ok(one["rev"] == 1 and note["rev"] == 2 and note["added"] == "2027-01-31" and story["story"] is True and cal["do"] == "open" and "do" not in one, "rev, added, story and do go along")
    ok(named == [{"as": "story"}, {"as": "note"}], "a stage names what is not on the path, and the item itself stands in its topic", named)
    ok(one["detail"] == [{"id": "all", "to": "research/reports/r.md", "part": [{"n": 2, "en": "Result", "ko": "결과"}], "minutes": 4, "en": "All", "ko": "전체", "why": {"en": "The numbers", "ko": "수치"}}],
       "a section in detail has an id, its part, its minutes and one line why", one["detail"])
    papers = data["topics"][0]["papers"]
    ok(papers[0] == {"as": "one", "title": "Rods that sag", "by": "Oster", "year": 2009} and
       papers[1] == {"id": "quill-2014", "to": "references/notes/p.md", "minutes": 1, "title": "Filling the gap", "by": "Quill et al.", "venue": "Rods", "year": 2014, "rev": 1},
       "the papers of a topic stand in order of time, whatever the order in the file; one that is an item already only names it", papers)
    ok(papers[3] == {"id": "note-2021-hart-side", "to": "references/notes/2021-hart-side.md", "minutes": 1, "title": "The side of a rod", "by": "Ines Quill et al.", "venue": "Rods 3", "year": 2021, "rev": 1},
       "a note of the topic's own notes comes by itself, and its title, people, place and year from its first two lines", papers)
    ok(papers[2] == {"as": "note", "title": "Note", "by": "Bram Oster, Mira Arden", "venue": "Rods 2", "year": 2018} and len(papers) == 4,
       "of a note on two topics the first counts, and one that is an item shares its tick", papers)
    way = data["ways"][0]
    ok(way["id"] == "way-refs" and way["en"]["goal"] == "G" and [(x["id"], x["minutes"], x.get("do")) for x in way["items"]] == [("way-refs-list", 2, "open"), ("way-refs-how", 1, None)],
       "“How to read”: a part for a tab, its places, minutes counted where a text is read", way)
    ok(B.catchup_ids(root) == ["one", "cal", "story", "note", "one--all", "quill-2014", "note-2021-hart-side", "way-refs-list", "way-refs-how"],
       "the ids for the server: all that can be ticked, each once, without the retired ones", B.catchup_ids(root))
    ok(B.catchup_new(root) == [{"id": "note", "rev": 2, "added": "2027-01-31"}], "the small file for the dot: only what has a day or a second version", B.catchup_new(root))
    notes = B.mark_ticks([{"id": "n"}, {"id": "p"}, {"id": "2021-hart-side"}], root)
    ok(notes == [{"id": "n", "tick": "note"}, {"id": "p", "tick": "quill-2014"}, {"id": "2021-hart-side"}], "the note list of References learns the ticks that have another name than note-<id>", notes)
    n = B.copy_texts(root / "out", root)
    ok(n == 12 and not (root / "out/references/notes/_template.md").exists() and (root / "out/references/notes/n.ko.md").exists() and (root / "out/research/path/one.md").exists(),
       "the texts are copied, those of both folders, the templates are not", n)
    ok(B.add_ids(root) == [], "no new id")
    ok(B.check_catchup(root, ["refs"]) == [], "every tab named has its part of “How to read”", B.check_catchup(root, ["refs"]))
    ok(["“map”" in x for x in B.check_catchup(root, ["refs", "map"])] == [True], "one that has none is named", B.check_catchup(root, ["refs", "map"]))
with tempfile.TemporaryDirectory() as d:
    root = tree(d)
    (root / "references/notes").rename(root / "research/notes")
    (root / "references/notes.csv").rename(root / "research/notes.csv")
    for f in ("research/catchup.json", "research/catchup-ids.txt", "research/path/one.md", "research/path/one.ko.md"):
        (root / f).write_text((root / f).read_text("utf-8").replace("references/notes/", "research/notes/").replace("../../research/notes", "../notes"), "utf-8")
    f = root / "research/catchup.json"
    f.write_text(json.dumps({"notes": "research/notes", **json.loads(f.read_text("utf-8"))}), "utf-8")
    ok(B.check_catchup(root) == [] and len(B.catchup(root)["topics"][0]["papers"]) == 4, "“notes” in the list names another folder, also one in research/", B.check_catchup(root))

broken("a note without a place", "references/notes/new.md has no place in Catch up: give it an item", lambda r: [(r / f"../references/notes/new{x}.md").write_text((r / f"../references/notes/n{x}.md").read_text("utf-8"), "utf-8") for x in ("", ".ko")])
broken("a part of a report in detail that is gone", "“Result”", lambda r: edit(r / "reports/r.md", "## Result", "## Outcome"))
broken("no Korean version", "has no Korean version (research/stories/s.ko.md)", lambda r: (r / "stories/s.ko.md").unlink())
broken("other headings in Korean", "research/path/one.ko.md: its headings are not those of the English text", lambda r: edit(r / "path/one.ko.md", "## 알파", "### 알파"))
broken("a note on a topic that nobody holds", "references/notes/2021-hart-side.md has no place in Catch up: no topic of research/catchup.json holds the notes on “Middle”",
       lambda r: (edit(r / "../references/notes.csv", "side.md,Ends", "side.md,Middle"), edit(r / "catchup-ids.txt", "note-2021", "- note-2021")))
broken("a topic of notes that there is none of", "no note has the topic “Edns” in references/notes.csv", lambda r: listed(r, lambda d: d["topics"][0].update(notes=["Ends", "Edns"])))
broken("a note without its people", "Paper “note-2021-hart-side”: “by” is missing (the head of the note", lambda r: edit(r / "../references/notes/2021-hart-side.md", " · 2021 · ", " · "), 2)
broken("a link to a text that the site does not have", "leads to a text that the site does not have", lambda r: ((r / "../references/HOW.md").write_text("# How\n", "utf-8"), edit(r / "../references/notes/n.md", "Something that was read.", "[How](../HOW.md).")))
broken("no Context", "references/notes/n.md: the first section has to be “## Context”", lambda r: edit(r / "../references/notes/n.md", "## Context", "## Background"), 2)
broken("a part of “How to read” with one place", "two to six places, this one has 1", lambda r: (listed(r, lambda d: d["ways"][0]["items"].pop()), edit(r / "catchup-ids.txt", "way-refs-how", "- way-refs-how")))
broken("a place with a name of its own", "a place of “way-refs” is called way-refs-<place>", lambda r: (listed(r, lambda d: d["ways"][0]["items"][0].update(id="way-list")), edit(r / "catchup-ids.txt", "way-refs-list", "way-list")))
broken("a place that wants to be New", "a place of “How to read” has no field “added”", lambda r: listed(r, lambda d: d["ways"][0]["items"][0].update(added="2027-01-31")))
broken("an item with the name of a place", "ids that begin with way- belong to “How to read”", lambda r: (listed(r, lambda d: d["path"][0]["items"][1].update(id="way-cal")), edit(r / "catchup-ids.txt", "cal  #", "way-cal  #")))
broken("an item and a topic with one name", "The id “tp” stands at an item and at a stage or topic", lambda r: (listed(r, lambda d: d["path"][0]["items"][1].update(id="tp")), edit(r / "catchup-ids.txt", "cal  #", "tp  #")))
broken("Context not first", "research/reports/r.md: the first section has to be “## Context”", lambda r: (edit(r / "reports/r.md", "## Context", "## Summary\n\nx\n\n## Context"), edit(r / "reports/r.ko.md", "## 결과", "## 요약\n\nx\n\n## 결과")))
broken("a line of Context is missing", "references/notes/n.md: “Context” lacks the line “Known before”", lambda r: edit(r / "../references/notes/n.md", "- **Known before:** Something that was read.\n", ""))
broken("a Korean line is missing", "research/reports/r.ko.md: “맥락” lacks the line “우리 연구에서”", lambda r: edit(r / "reports/r.ko.md", "- **우리 연구에서:** Something that was read.\n", ""))
broken("lines in another order", "has its lines in another order", lambda r: (edit(r / "../references/notes/n.md", "**Who and where:**", "**X:**"), edit(r / "../references/notes/n.md", "**The problem then:**", "**Who and where:**"), edit(r / "../references/notes/n.md", "**X:**", "**The problem then:**")))
broken("an empty line", "the line “What came out” is empty", lambda r: edit(r / "../references/notes/n.md", "- **What came out:** Something that was read.", "- **What came out:**"))
def drop(d):
    """The last item of the topic goes, and its name in the stage."""
    d["topics"][0]["items"].pop()
    d["path"][0]["items"].pop()


broken("an id that is gone", "Item “note” is gone", lambda r: listed(r, drop), 2)
broken("retired, it may go; its note is a paper of the topic then, under a new id", "Item “note-n” is new", lambda r: (listed(r, drop), edit(r / "catchup-ids.txt", "note  ", "- note  ")))
broken("a retired id used again", "Item “gone”: this id was retired", lambda r: (listed(r, lambda d: (d["topics"][0]["items"][1].update(id="gone"), d["path"][0]["items"][3].update({"as": "gone"}))), edit(r / "catchup-ids.txt", "note  ", "- note  ")))
broken("an id that means another text", "Item “note” opened references/notes/old.md and now opens references/notes/n.md", lambda r: edit(r / "catchup-ids.txt", "note  references/notes/n.md", "note  references/notes/old.md"))
broken("a new id", "Item “fresh” is new: run python3 build_catchup.py --ids", lambda r: listed(r, lambda d: d["path"][0]["items"].append({**d["path"][0]["items"][1], "id": "fresh"})))
broken("one id twice", "The id “cal” stands at two items", lambda r: listed(r, lambda d: d["path"][0]["items"].append(d["path"][0]["items"][1])))
broken("an id with capitals", "The id “Cal” is not made of", lambda r: (listed(r, lambda d: d["path"][0]["items"][1].update(id="Cal")), edit(r / "catchup-ids.txt", "cal  #calendar\n", "")), 2)
broken("a link that leads nowhere", "research/path/one.md: the link to ../../references/notes/n.md#contexts leads nowhere", lambda r: edit(r / "path/one.md", "#context)", "#contexts)"))
broken("a file that is not there", "references/notes/n.md: the link to old.md leads nowhere", lambda r: edit(r / "../references/notes/n.md", "Something that was read.", "See [old](old.md)."))
broken("a heading that is not there", "has no heading “Gamma”", lambda r: listed(r, lambda d: d["path"][0]["items"][0].update(part=["Gamma"])))
broken("a missing translation in the list", "Item “cal”: “text” is missing in Korean", lambda r: listed(r, lambda d: d["path"][0]["items"][1]["ko"].pop("text")))
broken("minutes that are guessed", "“minutes” are counted", lambda r: listed(r, lambda d: d["topics"][0]["items"][1].update(minutes=3)))
broken("a place without minutes", "“minutes” have to be given", lambda r: listed(r, lambda d: d["path"][0]["items"][1].pop("minutes")))


def inside(r, **change):
    """Gives the first item these fields: its sections, its questions, its longer texts."""
    listed(r, lambda d: d["path"][0]["items"][0].update(change))


ALL = {"id": "all", "to": "research/reports/r.md", "en": "All", "ko": "전체"}
ASK = {"en": "Why?", "ko": "왜?", "answer": {"en": "So.", "ko": "그래서."}, "to": "research/path/one.md", "part": ["Beta"]}
MORE = {"en": "The note", "ko": "노트", "why": {"en": "The numbers behind it", "ko": "그 수치"}, "to": "references/notes/n.md"}
broken("a text that no stage names", "Item “note” has no place in “Everything”: name it in the stage where it is read, {\"as\": \"note\"}", lambda r: listed(r, lambda d: d["path"][0]["items"].pop()))
broken("a stage that names nobody", "there is no item “nobody” in a topic", lambda r: listed(r, lambda d: d["path"][0]["items"].append({"as": "nobody"})))
broken("a stage that names a text of the path", "there is no item “one” in a topic", lambda r: listed(r, lambda d: d["path"][0]["items"].append({"as": "one"})))
broken("a name with more than a name", "names the item “note” of a topic, and has no other field", lambda r: listed(r, lambda d: d["path"][0]["items"][3].update(minutes=2)))
broken("one text in two stages", "The item “note” is named twice", lambda r: listed(r, lambda d: d["path"][0]["items"].append({"as": "note"})))
broken("a section without an id", "every section in detail has an “id”", lambda r: (inside(r, detail=[{k: v for k, v in ALL.items() if k != "id"}]), edit(r / "catchup-ids.txt", "one--all", "one--None")), 3)
broken("a section that is new", "Item “one--more” is new", lambda r: inside(r, detail=[ALL, {**ALL, "id": "more"}]))
broken("a section that is gone", "Item “one--all” is gone", lambda r: inside(r, detail=[{**ALL, "id": "all-2"}]), 2)
broken("two sections with one name", "two sections are called “all”", lambda r: inside(r, detail=[ALL, ALL]), 2)
broken("a section with a field of an item", "section “all”: there is no field “rev”", lambda r: inside(r, detail=[{**ALL, "rev": 2}]))
broken("a section without its Korean line", "section “all”: “why” is missing in Korean", lambda r: inside(r, detail=[{**ALL, "why": {"en": "The numbers"}}]))
broken("an id that looks like a section", "two hyphens in a row stand between an item and its section", lambda r: (listed(r, lambda d: d["path"][0]["items"][1].update(id="one--cal")), edit(r / "catchup-ids.txt", "cal  #", "one--cal  #")))
broken("a question in one language", "question 1: the question is missing in Korean", lambda r: inside(r, check=[{"en": "Why?"}]))
broken("an answer without its source", "question 2: an answer stands with its source", lambda r: inside(r, check=[ASK, {k: v for k, v in ASK.items() if k not in ("to", "part")}]))
broken("a source that has lost its heading", "Item “one”, question 1: research/path/one.md has no heading “Gamma”", lambda r: inside(r, check=[{**ASK, "part": ["Gamma"]}]))
broken("a longer text that is not there", "Item “one”, longer text 1: there is no file references/notes/old.md", lambda r: inside(r, more=[{**MORE, "to": "references/notes/old.md"}]))
broken("a longer text that the site does not have", "references/HOW.md is not under research/ or references/notes/", lambda r: ((r / "../references/HOW.md").write_text("# How\n", "utf-8"), inside(r, more=[{**MORE, "to": "references/HOW.md"}])))
broken("a longer text with an answer", "longer text 1: there is no field “answer”", lambda r: inside(r, more=[{**MORE, "answer": {"en": "x", "ko": "x"}}]))
broken("a topic without its story", "Topic “tp”: its first item is its story", lambda r: listed(r, lambda d: d["topics"][0]["items"].reverse()))
broken("a story that is too short", "a story has about 600 to 900 words", lambda r: (r / "stories/s.md").write_text(text("Story", "First", "Then", words=20), "utf-8"))
def paper(r, **change):
    """Changes the first paper of the list; None takes a field out."""
    def fn(d):
        p = d["topics"][0]["papers"][0]
        p.update(change)
        for k in [k for k, v in p.items() if v is None]:
            del p[k]
    listed(r, fn)


broken("a paper without a place", "references/notes/p.md has no place in Catch up", lambda r: (listed(r, lambda d: d["topics"][0]["papers"].pop(0)), edit(r / "catchup-ids.txt", "quill-2014  ", "- quill-2014  ")))
broken("a paper without its year", "Paper “quill-2014”: “year” is a number", lambda r: paper(r, year="2014"))
broken("a paper without its people", "Paper “quill-2014”: “by” is missing", lambda r: paper(r, by=None))
broken("a paper with a field of an item", "Paper “quill-2014”: there is no field “en”", lambda r: paper(r, en={"title": "x"}))
broken("a paper that shares the tick of nobody", "there is no item “nobody” whose tick it could share", lambda r: listed(r, lambda d: d["topics"][0]["papers"][1].update({"as": "nobody"})))
broken("a paper with “as” and an id", "Paper “x”: with “as” it is the item “one” that is opened and ticked", lambda r: listed(r, lambda d: d["topics"][0]["papers"][1].update(id="x")))
broken("a paper that opens the text of an item", "Paper “quill-2014” opens the text of the item “note”: write “as”: “note”", lambda r: (paper(r, to="references/notes/n.md"), edit(r / "catchup-ids.txt", "references/notes/p.md", "references/notes/n.md")), 2)
broken("the part that all papers are read in", "Paper “quill-2014”: references/notes/p.md has no heading “Summary”", lambda r: listed(r, lambda d: d.update(paperPart=["Context", "Summary"])), 2)
broken("something else to do", "Item “cal”: “do” is one of read, watch, open, try", lambda r: listed(r, lambda d: d["path"][0]["items"][1].update({"do": "dance"})))
broken("a path that is too long", "The path takes 3 minutes and may take 2", lambda r: listed(r, lambda d: d.update(limit=2)))
broken("a field nobody knows", "there is no field “tags”", lambda r: listed(r, lambda d: d["path"][0]["items"][1].update(tags=1)))
broken("a day that is none", "“added” is a day", lambda r: listed(r, lambda d: d["topics"][0]["items"][1].update(added="soon")))
broken("a list that can't be read", "not valid JSON", lambda r: (r / "catchup.json").write_text("{", "utf-8"))

with tempfile.TemporaryDirectory() as d:
    root = tree(d)
    listed(root / "research", lambda x: x["path"][0]["items"].append({**x["path"][0]["items"][1], "id": "fresh"}))
    ok(B.add_ids(root) == ["fresh"] and B.check_catchup(root) == [], "--ids writes the new id down")
    inside(root / "research", check=[ASK, {"en": "And now?", "ko": "이제는?"}], more=[MORE, {**MORE, "to": "https://example.org/rods", "part": []}], detail=[ALL, *({**ALL, "id": f"n-{i}", "optional": True} for i in range(5))])
    x = B.catchup(root)["path"][0]["items"][0]
    ok(x["check"] == [{"en": "Why?", "ko": "왜?", "answer": {"en": "So.", "ko": "그래서."}, "to": "research/path/one.md", "sec": {"en": "beta", "ko": "베타"}}, {"en": "And now?", "ko": "이제는?"}],
       "a question has its answer, and its source by the address of the heading in each language; a plain one is only a question", x["check"])
    ok(x["more"] == [{"en": "The note", "ko": "노트", "why": MORE["why"], "to": "references/notes/n.md"}, {"en": "The note", "ko": "노트", "why": MORE["why"], "to": "https://example.org/rods"}], "where it goes deeper: a name, a line why, a place", x["more"])
    ok([d.get("optional") for d in x["detail"]] == [None] + [True] * 5 and B.add_ids(root) == [f"one--n-{i}" for i in range(5)] and B.check_catchup(root) == [], "any number of sections, optional ones among them, each with an id of its own", B.check_catchup(root))
    listed(root / "research", lambda d: d.update(paperPart=["More"]))
    ok(B.catchup(root)["topics"][0]["papers"][1]["part"] == [{"n": 2, "en": "More", "ko": "더"}], "paperPart: the headings that every paper is read in, unless it names its own", B.catchup(root)["topics"][0]["papers"][1])
    ok(B.words("one two-three `four` [five](http://x.y/z) ![no](a.png)\n```\ncode here\n```\n$$a+b$$ 3.5 K") == 7, "words: links by their text, no code, no pictures",
       B.words("one two-three `four` [five](http://x.y/z) ![no](a.png)\n```\ncode here\n```\n$$a+b$$ 3.5 K"))

REFS = [d / "build_refs.py" for d in (UP, UP.parents[1] / "references-library" / "assets") if (d / "build_refs.py").exists()]
if REFS:  # the notes are those of references-library: what both builds take from one has to be the same
    s2 = importlib.util.spec_from_file_location("build_refs", REFS[0])
    R = importlib.util.module_from_spec(s2)
    s2.loader.exec_module(R)
    root = UP / "demo" if (UP / "demo/references/notes").is_dir() else UP
    papers = {p["to"].split("/")[-1][:-3]: p for g in B.catchup(root)["topics"] for p in g.get("papers", []) if p.get("to", "").startswith(B.NOTES)}
    rf = R.refs(root)
    theirs = {n["id"]: (p["title"], str(p["year"]), p["venue"]) for p in rf["papers"] for n in p["notes"]}
    ok(papers and all(theirs.get(k) == (p["title"], str(p["year"]), p["venue"]) for k, p in papers.items()), "a note says the same of its paper here and in References", (papers, theirs))
    ok(all(f"note-{n['id']}" in B.catchup_ids(root) or n.get("tick") for n in B.mark_ticks(R.note_list(rf), root) if n["id"] in papers), "and References finds the tick of every one")

for where in (UP / "demo", UP):  # the skill's demo; the repository this was copied into
    if (where / "research" / "catchup.json").exists() and (where / "research" / "path").exists():
        ok(B.check_catchup(where) == [], f"{where.name}/research is sound", B.check_catchup(where))
        built = where / "data" / "catchup.json"
        if built.exists():
            ok(json.loads(built.read_text("utf-8")) == B.catchup(where) and json.loads(built.with_name("catchup-ids.json").read_text("utf-8")) == B.catchup_ids(where)
               and json.loads(built.with_name("catchup-new.json").read_text("utf-8")) == B.catchup_new(where),
               "demo/data is up to date (python3 build_catchup.py --root demo --out demo --no-texts)")

print(f"{'✗' if failed else '✓'} {passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
