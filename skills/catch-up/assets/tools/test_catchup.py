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
    """A list of one stage and one topic: two texts, a story, two notes, one of them as a paper, a report. → the root"""
    root = pathlib.Path(d)
    files = {
        "path/one.md": text("One", "Alpha", "Beta") + "\n```\n# no heading\n```\n[note](../notes/n.md#context) [out](https://example.org/)\n",
        "path/one.ko.md": text("하나", "알파", "베타") + "\n[노트](../notes/n.md#맥락)\n",
        "notes/n.md": text("Note", "More", ctx=context("en")), "notes/n.ko.md": text("노트", "더", ctx=context("ko")),
        "notes/p.md": text("Paper", "More", ctx=context("en")), "notes/p.ko.md": text("논문", "더", ctx=context("ko")),
        "reports/r.md": text("Report", "Result", words=700, ctx=context("en")), "reports/r.ko.md": text("보고서", "결과", ctx=context("ko")),
        "stories/s.md": text("Story", "First", "Then", words=350), "stories/s.ko.md": text("이야기", "처음", "다음"),
        "notes/_template.md": "# nothing yet\n", "notes/README.md": "how notes are written\n",
        "catchup.json": json.dumps({"path": [{"id": "st", "en": {"title": "S", "goal": "G"}, "ko": {"title": "에스", "goal": "목표"}, "items": [
            {"id": "one", "to": "research/path/one.md", "part": ["Beta"], "detail": [{"to": "research/reports/r.md", "part": ["Result"], "en": "All", "ko": "전체"}], "en": {"title": "One", "text": "t"}, "ko": {"title": "하나", "text": "ㅌ"}},
            {"id": "cal", "to": "#calendar", "do": "open", "minutes": 2, "en": {"title": "Calendar", "text": "t"}, "ko": {"title": "캘린더", "text": "ㅌ"}}]}],
            "topics": [{"id": "tp", "en": {"title": "T"}, "ko": {"title": "티"}, "items": [
                {"id": "story", "to": "research/stories/s.md", "story": True, "en": {"title": "Story", "text": "t"}, "ko": {"title": "이야기", "text": "ㅌ"}},
                {"id": "note", "to": "research/notes/n.md", "added": "2027-01-31", "rev": 2, "en": {"title": "Note", "text": "t"}, "ko": {"title": "노트", "text": "ㅌ"}}],
                "papers": [{"id": "quill-2014", "to": "research/notes/p.md", "title": "Filling the gap", "by": "Quill et al.", "venue": "Rods", "year": 2014},
                           {"as": "one", "title": "Rods that sag", "by": "Oster", "year": 2009}]}]}),
        "catchup-ids.txt": "# ids\none  research/path/one.md\ncal  #calendar\nstory  research/stories/s.md\nnote  research/notes/n.md\nquill-2014  research/notes/p.md\n- gone  research/notes/gone.md\n",
    }
    for name, body in files.items():
        f = root / "research" / name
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
    one, cal = data["path"][0]["items"]
    story, note = data["topics"][0]["items"]
    ok(one["part"] == [{"n": 2, "en": "Beta", "ko": "베타"}], "a part is the n-th heading, named in both languages", one["part"])
    ok(one["minutes"] == 1 and story["minutes"] == 4 and one["detail"][0]["minutes"] == 4 and cal["minutes"] == 2, "minutes are counted from the words, of the part when there is one",
       (one["minutes"], story["minutes"], one["detail"][0]["minutes"], cal["minutes"]))
    ok(one["rev"] == 1 and note["rev"] == 2 and note["added"] == "2027-01-31" and story["story"] is True and cal["do"] == "open" and "do" not in one, "rev, added, story and do go along")
    ok(data["topics"][0]["papers"] == [{"as": "one", "title": "Rods that sag", "by": "Oster", "year": 2009},
                                       {"id": "quill-2014", "to": "research/notes/p.md", "minutes": 1, "title": "Filling the gap", "by": "Quill et al.", "venue": "Rods", "year": 2014, "rev": 1}],
       "the papers of a topic stand in order of time, whatever the order in the file; one that is an item already only names it", data["topics"][0]["papers"])
    ok(B.catchup_ids(root) == ["one", "cal", "story", "note", "quill-2014"], "the ids for the server: all that can be ticked, each once, without the retired ones", B.catchup_ids(root))
    n = B.copy_texts(root / "out", root)
    ok(n == 11 and not (root / "out/research/notes/_template.md").exists() and (root / "out/research/notes/n.ko.md").exists(), "the texts are copied, the templates are not", n)
    ok(B.add_ids(root) == [], "no new id")

broken("a note without a place", "research/notes/new.md has no place in Catch up", lambda r: [(r / f"notes/new{x}.md").write_text((r / f"notes/n{x}.md").read_text("utf-8"), "utf-8") for x in ("", ".ko")])
broken("a part of a report in detail that is gone", "“Result”", lambda r: edit(r / "reports/r.md", "## Result", "## Outcome"))
broken("no Korean version", "has no Korean version (research/stories/s.ko.md)", lambda r: (r / "stories/s.ko.md").unlink())
broken("other headings in Korean", "research/path/one.ko.md: its headings are not those of the English text", lambda r: edit(r / "path/one.ko.md", "## 알파", "### 알파"))
broken("no Context", "research/notes/n.md: the first section has to be “## Context”", lambda r: edit(r / "notes/n.md", "## Context", "## Background"), 2)
broken("Context not first", "research/reports/r.md: the first section has to be “## Context”", lambda r: (edit(r / "reports/r.md", "## Context", "## Summary\n\nx\n\n## Context"), edit(r / "reports/r.ko.md", "## 결과", "## 요약\n\nx\n\n## 결과")))
broken("a line of Context is missing", "research/notes/n.md: “Context” lacks the line “Known before”", lambda r: edit(r / "notes/n.md", "- **Known before:** Something that was read.\n", ""))
broken("a Korean line is missing", "research/reports/r.ko.md: “맥락” lacks the line “우리 연구에서”", lambda r: edit(r / "reports/r.ko.md", "- **우리 연구에서:** Something that was read.\n", ""))
broken("lines in another order", "has its lines in another order", lambda r: (edit(r / "notes/n.md", "**Who and where:**", "**X:**"), edit(r / "notes/n.md", "**The problem then:**", "**Who and where:**"), edit(r / "notes/n.md", "**X:**", "**The problem then:**")))
broken("an empty line", "the line “What came out” is empty", lambda r: edit(r / "notes/n.md", "- **What came out:** Something that was read.", "- **What came out:**"))
broken("an id that is gone", "Item “note” is gone", lambda r: listed(r, lambda d: d["topics"][0]["items"].pop()), 2)
broken("retired, it may go, but its note needs a place", "research/notes/n.md has no place", lambda r: (listed(r, lambda d: d["topics"][0]["items"].pop()), edit(r / "catchup-ids.txt", "note  ", "- note  ")))
broken("a retired id used again", "Item “gone”: this id was retired", lambda r: (listed(r, lambda d: d["topics"][0]["items"][1].update(id="gone")), edit(r / "catchup-ids.txt", "note  ", "- note  ")))
broken("an id that means another text", "Item “note” opened research/notes/old.md and now opens research/notes/n.md", lambda r: edit(r / "catchup-ids.txt", "note  research/notes/n.md", "note  research/notes/old.md"))
broken("a new id", "Item “fresh” is new: run python3 build_catchup.py --ids", lambda r: listed(r, lambda d: d["path"][0]["items"].append({**d["path"][0]["items"][1], "id": "fresh"})))
broken("one id twice", "The id “cal” stands at two items", lambda r: listed(r, lambda d: d["path"][0]["items"].append(d["path"][0]["items"][1])))
broken("an id with capitals", "The id “Cal” is not made of", lambda r: (listed(r, lambda d: d["path"][0]["items"][1].update(id="Cal")), edit(r / "catchup-ids.txt", "cal  #calendar\n", "")), 2)
broken("a link that leads nowhere", "research/path/one.md: the link to ../notes/n.md#contexts leads nowhere", lambda r: edit(r / "path/one.md", "#context)", "#contexts)"))
broken("a file that is not there", "research/notes/n.md: the link to old.md leads nowhere", lambda r: edit(r / "notes/n.md", "Something that was read.", "See [old](old.md)."))
broken("a heading that is not there", "has no heading “Gamma”", lambda r: listed(r, lambda d: d["path"][0]["items"][0].update(part=["Gamma"])))
broken("a missing translation in the list", "Item “cal”: “text” is missing in Korean", lambda r: listed(r, lambda d: d["path"][0]["items"][1]["ko"].pop("text")))
broken("minutes that are guessed", "“minutes” are counted", lambda r: listed(r, lambda d: d["topics"][0]["items"][1].update(minutes=3)))
broken("a place without minutes", "“minutes” have to be given", lambda r: listed(r, lambda d: d["path"][0]["items"][1].pop("minutes")))
broken("four reports in detail", "at most three reports in detail", lambda r: listed(r, lambda d: d["path"][0]["items"][0].update(detail=d["path"][0]["items"][0]["detail"] * 4)))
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


broken("a paper without a place", "research/notes/p.md has no place in Catch up", lambda r: (listed(r, lambda d: d["topics"][0]["papers"].pop(0)), edit(r / "catchup-ids.txt", "quill-2014  ", "- quill-2014  ")))
broken("a paper without its year", "Paper “quill-2014”: “year” is a number", lambda r: paper(r, year="2014"))
broken("a paper without its people", "Paper “quill-2014”: “by” is missing", lambda r: paper(r, by=None))
broken("a paper with a field of an item", "Paper “quill-2014”: there is no field “en”", lambda r: paper(r, en={"title": "x"}))
broken("a paper that shares the tick of nobody", "there is no item “nobody” whose tick it could share", lambda r: listed(r, lambda d: d["topics"][0]["papers"][1].update({"as": "nobody"})))
broken("a paper with “as” and an id", "Paper “x”: with “as” it is the item “one” that is opened and ticked", lambda r: listed(r, lambda d: d["topics"][0]["papers"][1].update(id="x")))
broken("a paper that opens the text of an item", "Paper “quill-2014” opens the text of the item “note”: write “as”: “note”", lambda r: (paper(r, to="research/notes/n.md"), edit(r / "catchup-ids.txt", "research/notes/p.md", "research/notes/n.md")), 2)
broken("the part that all papers are read in", "Paper “quill-2014”: research/notes/p.md has no heading “Summary”", lambda r: listed(r, lambda d: d.update(paperPart=["Context", "Summary"])))
broken("something else to do", "Item “cal”: “do” is one of read, watch, open, try", lambda r: listed(r, lambda d: d["path"][0]["items"][1].update({"do": "dance"})))
broken("a path that is too long", "The path takes 3 minutes and may take 2", lambda r: listed(r, lambda d: d.update(limit=2)))
broken("a field nobody knows", "there is no field “tags”", lambda r: listed(r, lambda d: d["path"][0]["items"][1].update(tags=1)))
broken("a day that is none", "“added” is a day", lambda r: listed(r, lambda d: d["topics"][0]["items"][1].update(added="soon")))
broken("a list that can't be read", "not valid JSON", lambda r: (r / "catchup.json").write_text("{", "utf-8"))

with tempfile.TemporaryDirectory() as d:
    root = tree(d)
    listed(root / "research", lambda x: x["path"][0]["items"].append({**x["path"][0]["items"][1], "id": "fresh"}))
    ok(B.add_ids(root) == ["fresh"] and B.check_catchup(root) == [], "--ids writes the new id down")
    listed(root / "research", lambda d: d.update(paperPart=["More"]))
    ok(B.catchup(root)["topics"][0]["papers"][1]["part"] == [{"n": 2, "en": "More", "ko": "더"}], "paperPart: the headings that every paper is read in, unless it names its own", B.catchup(root)["topics"][0]["papers"][1])
    ok(B.words("one two-three `four` [five](http://x.y/z) ![no](a.png)\n```\ncode here\n```\n$$a+b$$ 3.5 K") == 7, "words: links by their text, no code, no pictures",
       B.words("one two-three `four` [five](http://x.y/z) ![no](a.png)\n```\ncode here\n```\n$$a+b$$ 3.5 K"))

for where in (UP / "demo", UP):  # the skill's demo; the repository this was copied into
    if (where / "research" / "catchup.json").exists() and (where / "research" / "path").exists():
        ok(B.check_catchup(where) == [], f"{where.name}/research is sound", B.check_catchup(where))
        built = where / "data" / "catchup.json"
        if built.exists():
            ok(json.loads(built.read_text("utf-8")) == B.catchup(where) and json.loads(built.with_name("catchup-ids.json").read_text("utf-8")) == B.catchup_ids(where),
               "demo/data is up to date (python3 build_catchup.py --root demo --out demo --no-texts)")

print(f"{'✗' if failed else '✓'} {passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
