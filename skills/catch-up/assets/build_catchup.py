#!/usr/bin/env python3
"""Build step for Catch up: research/catchup.json and the Markdown files it names → dist/data/catchup.json, catchup-ids.json, catchup-new.json.
The paper notes are those of the skill references-library, in the one folder that both read: references/notes/.

Put this file next to build.py and add it as a step (team-site-setup's skeleton):

    from build_catchup import catchup, catchup_ids, catchup_new, copy_texts, check_catchup, mark_ticks
    STEPS = {"build": build_info, "catchup": catchup, "catchup-ids": catchup_ids, "catchup-new": catchup_new}
    # in main():   copy_texts(DIST / "repo")        the texts and their pictures, dist/repo/research/… and dist/repo/references/notes/…
    # in check():  problems = check_catchup(tabs=["refs", "records"]); print them and exit 1 if there are any
    # with references-library, in its step "refs":  rf = refs(); mark_ticks(note_list(rf)); return rf

Or run it alone:

    python3 build_catchup.py --out dist        # dist/data/catchup.json, catchup-ids.json, catchup-new.json and dist/repo/research/…
    python3 build_catchup.py --check           # nothing is written; one sentence for each problem, exit 1 on any
                                               # (--tabs refs,records: these tabs need their part of "How to read")
    python3 build_catchup.py --ids             # writes the ids of new items into research/catchup-ids.txt

    research/catchup.json      the list: the path that everybody reads, the topics, "How to read" (the fields: references/writing.md). A stage
                               of the path names a text that is not on it, {"as": "<item of a topic>"}: it is read there in "Everything"
    research/catchup-ids.txt   every id that was ever given out, "id  place"; "- " in front of a retired one. Ticks hang on
                               ids, so an id never disappears and never comes to mean another text. A section "in detail" is <item>--<section>
    research/**/X.md, X.ko.md  the texts, each in both languages. Files named _… and README.md are left alone.
                               Each stands in the list: as an item, "in detail" of one, or among the papers of a topic
    references/notes/X.md      the paper notes, one for each paper ("notes" in catchup.json names another folder)
    references/notes.csv       file,topic,…: a topic of the list that says "notes": ["<topic>"] holds all notes of that topic
    research/reports, notes    each text there has its Context: seven lines, before anything else

Minutes are counted from the words of the English text (200 a minute), of the named parts only when an item asks for parts.
Standard library only, Python 3.9+.
"""
import argparse
import csv
import json
import pathlib
import re
import shutil
import sys
import unicodedata

HERE = pathlib.Path(__file__).resolve().parent
SRC = "research"
NOTES = "references/notes"  # where the paper notes are, unless catchup.json says "notes"
REPORTS = SRC + "/reports"  # every text there and every note has a Context
WPM = 200
STORY = (500, 1000)  # words of a topic's story in English: "about 600 to 900"
LIMIT = 60           # minutes of the path, unless catchup.json says "limit"
IMG = {".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp"}

LABELS = {
    "en": ("Context", ["Who and where", "The problem then", "Known before", "What they tried, and why", "What came out",
                       "What came next", "In our work"]),
    "ko": ("맥락", ["누가, 어디서", "그때의 문제", "그전까지 알던 것", "무엇을, 왜 시도했나", "나온 결과", "그다음 연구", "우리 연구에서"]),
}
ID = re.compile(r"[a-z0-9-]{1,64}")
FENCE = re.compile(r"^(```|~~~).*?^\1[^\n]*$", re.M | re.S)
LINK = re.compile(r"(!?)\[(?:[^\[\]]|\[[^\]]*\])*\]\(\s*<?([^)\s>]+)>?(?:\s+\"[^\"]*\")?\s*\)")
FIELDS = {"id", "to", "do", "part", "detail", "check", "more", "minutes", "added", "rev", "story", "en", "ko"}
SECTION = {"id", "to", "part", "minutes", "why", "optional", "en", "ko"}  # one entry of "detail"
SOURCE = {"to", "part", "en", "ko"}  # of "check" (with "answer") and of "more" (with "why")
PAPER = {"id", "to", "as", "part", "title", "by", "venue", "year", "added", "rev"}
WAY = {"id", "to", "do", "part", "minutes", "en", "ko"}
DO = ("read", "watch", "open", "try")  # what is done at an item; all but "read" show "Done, next" instead of "Read, next"


def nfc(s):
    return unicodedata.normalize("NFC", s)


def read(p):
    return nfc(p.read_text("utf-8-sig")).replace("\r\n", "\n") if p.is_file() else ""


def ko_of(path):
    return re.sub(r"\.md$", ".ko.md", path)


def kind(to):
    """Where an item is read: "text" (a file here), "place" (#… on the site) or "out" (https://…)."""
    return "out" if re.match(r"https?:", to) else "place" if to.startswith("#") else "text"


# ---------- one text ----------
def plain(md):
    """The text with its code blocks blanked, line for line, so that a # in them is no heading."""
    return FENCE.sub(lambda m: "\n" * m.group(0).count("\n"), md)


def headings(md):
    """[(level, words, line)] of # … ######, as the site finds them."""
    out = []
    for i, line in enumerate(plain(md).split("\n")):
        m = re.match(r"(#{1,6})\s+(.+?)\s*#*\s*$", line)
        if m:
            said = re.sub(r"\s*<!--.*?-->\s*", "", m.group(2))  # a Korean heading may say which English one it stands for
            out.append((len(m.group(1)), re.sub(r"[*_`]|\[([^\]]*)\]\([^)]*\)", r"\1", said), i))
    return out


def slug_list(md):
    """GitHub's addresses of the headings in their order, as site/js/catchup-text.js makes them."""
    seen, out = {}, []
    for _, words, _ in headings(md):
        s = re.sub(r"\s", "-", re.sub(r"[^\w\s-]", "", words.strip().lower())) or "section"
        n = seen[s] = seen.get(s, -1) + 1
        out.append(f"{s}-{n}" if n else s)
    return out


def slugs(md):
    return set(slug_list(md))


def words(md):
    s = re.sub(r"\$\$.*?\$\$", " x ", plain(md), flags=re.S)
    s = LINK.sub(lambda m: " " if m.group(1) else m.group(0)[: m.group(0).rfind("](")], s)
    return len(re.findall(r"[^\W_][\w'’.,/%-]*", s))


def minutes(n):
    return max(1, int(n / WPM + 0.5))


def head_line(md):
    """What a paper note says of its paper: {title, by, venue, year} from the H1 and "Authors · Venue · Year · [DOI …](…)" right under it.
    Two names stand as they are, of more the first with "et al."."""
    title, _, rest = md.lstrip().partition("\n")
    p = [x.strip() for x in rest.strip().split("\n")[0].split(" · ")]
    at = next((i for i, x in enumerate(p) if re.match(r"\d{4}(\D|$)", x)), 0)
    out = {"title": title.lstrip("# ").strip()} if title.startswith("# ") else {}
    if at:
        names = p[0].split(", ")
        out |= {"by": p[0] if len(names) < 3 else f"{names[0]} et al.", "venue": " · ".join(p[1:at]), "year": int(p[at][:4])}
    return {k: v for k, v in out.items() if v}


def section(md, n):
    """The text of the n-th heading of level 2 to 4 and of what stands under it."""
    lines, hs = md.split("\n"), [h for h in headings(md) if 2 <= h[0] <= 4]
    level, _, at = hs[n - 1]
    end = next((h[2] for h in hs[n:] if h[0] <= level), len(lines))
    return "\n".join(lines[at:end])


# ---------- the list ----------
class Source:
    """research/ of one repository, and what is wrong with it."""

    def __init__(self, root):
        self.root = pathlib.Path(root)
        self.src = self.root / SRC
        self.problems = []
        self.cache = {}
        try:
            self.list = json.loads(read(self.src / "catchup.json") or "{}")
        except ValueError as e:
            self.list = {}
            self.bad(f"{SRC}/catchup.json: not valid JSON ({e}).")
        self.notes = str(self.list.get("notes") or NOTES).strip("/")
        self.groups = [(g, True) for g in self.list.get("path", [])] + [(g, False) for g in self.list.get("topics", [])]
        self.items = [x for g, path in self.groups for x in g.get("items", []) if not (path and x.get("as"))]
        self.named = [x["as"] for g in self.list.get("path", []) for x in g.get("items", []) if x.get("as")]  # off the path, read in a stage of "Everything"
        self.sections = [{"id": f"{x.get('id')}--{d.get('id')}", "to": d.get("to")} for x in self.items for d in x.get("detail", [])]
        self.find_papers()
        self.papers = [p for g in self.list.get("topics", []) for p in g.get("papers", [])]
        self.ways = self.list.get("ways", [])
        self.places = [x for w in self.ways for x in w.get("items", [])]
        self.ticked = self.items + self.sections + [p for p in self.papers if not p.get("as")] + self.places  # all that have a tick of their own

    def bad(self, sentence):
        if sentence not in self.problems:
            self.problems.append(sentence)

    def text(self, path):
        if path not in self.cache:
            self.cache[path] = read(self.root / path)
        return self.cache[path]

    def folders(self):
        """The folders whose texts the site has: research/, and that of the notes when it is elsewhere."""
        return [SRC] + ([] if self.is_in(self.notes, SRC) else [self.notes])

    @staticmethod
    def is_in(path, folder):
        return path == folder or path.startswith(folder + "/")

    def texts(self):
        """Every English text of these folders. Each belongs to the list."""
        out = []
        for d in self.folders():
            for f in sorted((self.root / d).rglob("*.md")):
                if not f.name.startswith("_") and f.name.lower() != "readme.md" and not f.name.endswith(".ko.md"):
                    out.append(nfc(f.relative_to(self.root).as_posix()))
        return out

    def find_papers(self):
        """The papers of each topic. A topic with "notes" holds every note whose first topic in notes.csv is one of these, under the id
        note-<file>; one that is an item already shares its tick ("as"), and one that stands in "papers" by hand keeps its id there.
        What the head of the note says of the paper need not be written again."""
        topics = self.list.get("topics", [])
        for p in [p for g in topics for p in g.get("papers", [])]:
            p.update({k: v for k, v in head_line(self.text(p["to"])).items() if k not in p} if self.is_in(p.get("to", ""), self.notes) else {})
        listed = {p.get("to") for g in topics for p in g.get("papers", [])}
        items = {x.get("to"): x.get("id") for x in self.items}
        f, self.topic_of, holds = (self.root / self.notes).parent / "notes.csv", {}, {}
        for r in csv.DictReader(read(f).splitlines()):
            if r.get("file"):
                self.topic_of[f"{self.notes}/{r['file'].strip()}"] = (r.get("topic") or "").split(";")[0].strip()
        for g in topics:
            for name in g.get("notes", []):
                if name not in self.topic_of.values():
                    self.bad(f"Topic “{g.get('id')}”: no note has the topic “{name}” in {f.relative_to(self.root).as_posix()}.")
                if name in holds:
                    self.bad(f"The notes on “{name}” stand in two topics, “{holds[name]}” and “{g.get('id')}”.")
                holds[name] = g.get("id")
            for to in sorted(k for k, v in self.topic_of.items() if v in g.get("notes", []) and k not in listed and self.text(k)):
                own = {"as": items[to]} if to in items else {"id": "note-" + pathlib.PurePosixPath(to).stem, "to": to}
                g.setdefault("papers", []).append({**own, **head_line(self.text(to))})

    def parts(self, who, to, names):
        """["What came out"] → [{"n": 3, "en": …, "ko": …}]: the n-th heading of level 2 to 4, the same in both languages."""
        en, ko = ([h for h in headings(self.text(p)) if 2 <= h[0] <= 4] for p in (to, ko_of(to)))
        out = []
        for name in names:
            n = next((i for i, h in enumerate(en, 1) if h[1].lower() == str(name).lower()), 0)
            if not n:
                self.bad(f"{who}: {to} has no heading “{name}”.")
            else:
                out.append({"n": n, "en": en[n - 1][1], "ko": ko[n - 1][1] if n <= len(ko) else en[n - 1][1]})
        return out

    def place(self, who, x, way=False):
        """to, part and minutes of an item or of a report in detail. way: a place of "How to read" may be a mere pointer, 0 minutes."""
        to = x.get("to", "")
        out = {"to": to}
        if kind(to) != "text":
            if not isinstance(x.get("minutes"), int) or x["minutes"] < (0 if way else 1):
                self.bad(f"{who}: {to or 'no “to”'} is not a text here, so its “minutes” have to be given.")
            out["minutes"] = x.get("minutes") or (0 if way else 1)
            return out
        md = self.text(to)
        if not md:
            self.bad(f"{who}: there is no file {to}.")
        if "minutes" in x:
            self.bad(f"{who}: “minutes” are counted from the words of {to}; take the field out.")
        part = self.parts(who, to, x.get("part", []))
        if part:
            out["part"] = part
        out["minutes"] = minutes(sum(words(section(md, p["n"])) for p in part) if part else words(md))
        return out

    def source(self, who, x):
        """Where a question is answered, or where it goes deeper: to, and the address of its heading in each language (the first of "part")."""
        to = x.get("to", "")
        if kind(to) != "text":
            return {"to": to}
        if not self.text(to):
            self.bad(f"{who}: there is no file {to}.")
        elif not any(self.is_in(to, d) for d in self.folders()):
            self.bad(f"{who}: {to} is not under {' or '.join(d + '/' for d in self.folders())}, so the site does not have it.")
        part = self.parts(who, to, x.get("part", []))
        if not part:
            return {"to": to}
        sec = {}
        for lang, p in (("en", to), ("ko", ko_of(to))):
            at = [i for i, h in enumerate(headings(self.text(p))) if 2 <= h[0] <= 4]
            if part[0]["n"] <= len(at):
                sec[lang] = slug_list(self.text(p))[at[part[0]["n"] - 1]]
        return {"to": to, "sec": {**sec, "ko": sec.get("ko", sec["en"])}}

    def both(self, who, what, x):
        """{en, ko}, each a sentence."""
        x = x if isinstance(x, dict) else {}
        for lang in ("en", "ko"):
            if not isinstance(x.get(lang), str) or not x[lang].strip():
                self.bad(f"{who}: {what} is missing in {'English' if lang == 'en' else 'Korean'}.")
        return {lang: x.get(lang) or "" for lang in ("en", "ko")}

    def words_of(self, who, x, keys):
        for lang in ("en", "ko"):
            for k in keys:
                if not (x.get(lang) or {}).get(k):
                    self.bad(f"{who}: “{k}” is missing in {'English' if lang == 'en' else 'Korean'}.")
        return {lang: x.get(lang) or {} for lang in ("en", "ko")}

    def build(self):
        def item(x):
            who = f"Item “{x.get('id')}”"
            out = {"id": x.get("id"), **self.place(who, x), **self.words_of(who, x, ("title", "text")), "rev": x.get("rev", 1)}
            for d in x.get("detail", []):
                sec = f"{who}, section “{d.get('id')}”"
                out.setdefault("detail", []).append({"id": d.get("id"), **self.place(sec, d), **self.both(sec, "its name", d),
                    **({"why": self.both(sec, "“why”", d["why"])} if d.get("why") else {}), **({"optional": True} if d.get("optional") else {})})
            for n, c in enumerate(x.get("check", []), 1):
                ask = f"{who}, question {n}"
                out.setdefault("check", []).append({**self.both(ask, "the question", c), **({"answer": self.both(ask, "the answer", c["answer"])} if c.get("answer") else {}),
                    **(self.source(ask, c) if c.get("to") else {})})
            for n, m in enumerate(x.get("more", []), 1):
                deep = f"{who}, longer text {n}"
                out.setdefault("more", []).append({**self.both(deep, "its name", m), **({"why": self.both(deep, "“why”", m["why"])} if m.get("why") else {}), **self.source(deep, m)})
            for k in ("do", "added", "story"):
                if x.get(k):
                    out[k] = x[k]
            return out

        def paper(p):
            who, own = f"Paper “{p.get('id') or p.get('as')}”", {k: p[k] for k in ("title", "by", "venue", "year") if p.get(k)}
            for k in ("title", "by"):
                if not p.get(k):
                    self.bad(f"{who}: “{k}” is missing" + (" (the head of the note: # title, and under it Authors · Venue · Year)." if self.is_in(p.get("to", ""), self.notes) else "."))
            if not isinstance(p.get("year"), int):
                self.bad(f"{who}: “year” is a number such as 2027; the papers of a topic stand in order of time.")
            if p.get("as"):
                return {"as": p["as"], **own}
            part = p.get("part", self.list.get("paperPart", []))
            return {"id": p.get("id"), **self.place(who, {**p, "part": part}), **own, "rev": p.get("rev", 1), **({"added": p["added"]} if p.get("added") else {})}

        def group(g, path):
            who = f"{'Stage' if path else 'Topic'} “{g.get('id')}”"
            out = {"id": g.get("id"), **self.words_of(who, g, ("title", "goal") if path else ("title",)), "items": [{"as": x["as"]} if path and x.get("as") else item(x) for x in g.get("items", [])]}
            if g.get("papers") and not path:
                out["papers"] = sorted((paper(p) for p in g["papers"]), key=lambda p: p["year"] if isinstance(p.get("year"), int) else 0)
            return {**out, "rest": True} if g.get("rest") else out

        def way(g):
            who = f"“How to read”, part “{g.get('id')}”"
            return {"id": g.get("id"), **self.words_of(who, g, ("title", "goal")), "items": [
                {"id": x.get("id"), **self.place(f"Item “{x.get('id')}”", x, True), **self.words_of(f"Item “{x.get('id')}”", x, ("title", "text")), "rev": 1,
                 **({"do": x["do"]} if x.get("do") else {})} for x in g.get("items", [])]}

        done = [(group(g, path), path) for g, path in self.groups]
        return {"path": [g for g, path in done if path], "topics": [g for g, path in done if not path], "ways": [way(g) for g in self.ways]}


# ---------- the check ----------
def check_ids(s):
    ids = [x.get("id") for x in s.ticked]
    for i in ids + [g.get("id") for g, _ in s.groups]:
        if not isinstance(i, str) or not ID.fullmatch(i):
            s.bad(f"The id “{i}” is not made of small letters, digits and hyphens (64 at most).")
    for i in {i for i in ids if ids.count(i) > 1}:
        s.bad(f"The id “{i}” stands at two items.")
    for p in s.papers:
        if p.get("as") and p["as"] not in ids:
            s.bad(f"Paper “{p.get('title')}”: there is no item “{p['as']}” whose tick it could share (“as”).")
    gids = [g.get("id") for g in [g for g, _ in s.groups] + s.ways]
    for i in {i for i in gids if gids.count(i) > 1}:
        s.bad(f"The id “{i}” stands at two stages or topics.")
    for i in sorted({i for i in gids if i in ids}):
        s.bad(f"The id “{i}” stands at an item and at a stage or topic: #catchup/{i} would mean two things.")
    given, retired = ledger(s)
    now = {x.get("id"): x.get("to") for x in s.ticked}
    for i, to in now.items():
        if i in retired:
            s.bad(f"Item “{i}”: this id was retired and is never used again; old ticks would count for the new text. Give the item a new id.")
        elif i not in given:
            s.bad(f"Item “{i}” is new: run python3 build_catchup.py --ids, which writes it into {SRC}/catchup-ids.txt.")
        elif given[i] != to:
            s.bad(f"Item “{i}” opened {given[i]} and now opens {to}. Another text needs another id; for the same text under a new name, change the line in {SRC}/catchup-ids.txt.")
    for i in given:
        if i not in now:
            s.bad(f"Item “{i}” is gone from {SRC}/catchup.json, and the ticks of the members hang on it. Put it back, or retire it: “- ” in front of its line in {SRC}/catchup-ids.txt.")


def ledger(s):
    given, retired = {}, set()
    for line in read(s.src / "catchup-ids.txt").split("\n"):
        m = re.match(r"(-\s+)?([a-z0-9-]+)(?:\s+(\S.*))?$", line.strip())
        if m and m.group(1):
            retired.add(m.group(2))
        elif m:
            given[m.group(2)] = (m.group(3) or "").strip()
    return given, retired


def check_context(s, path, lang):
    head, labels = LABELS[lang]
    md = s.text(path)
    h2 = [h for h in headings(md) if h[0] == 2]
    if not h2 or h2[0][1] != head:
        s.bad(f"{path}: the first section has to be “## {head}”, the context of the researchers (seven lines).")
        return
    lines = plain(md).split("\n")[h2[0][2] + 1:h2[1][2] if len(h2) > 1 else None]
    got = [(m.group(1), m.group(2)) for m in (re.match(r"[-*]\s+\*\*(.+?):?\*\*:?\s*(.*)$", x) for x in lines) if m]
    if [g[0] for g in got] != labels:
        missing = [x for x in labels if x not in [g[0] for g in got]]
        s.bad(f"{path}: “{head}” " + (f"lacks the line “{missing[0]}”." if missing else f"has its lines in another order; it is: {' · '.join(labels)}."))
    for label, text in got:
        if not text:
            s.bad(f"{path}: the line “{label}” is empty. What is not known says “{'not stated in what we read' if lang == 'en' else '읽은 자료에 없음'}”.")


def check_links(s, path):
    own = s.text(path)
    for m in LINK.finditer(plain(own)):
        href = m.group(2)
        if re.match(r"[a-z][a-z0-9+.-]*:", href, re.I) or href.startswith("/"):
            continue
        name, _, sec = href.partition("#")
        if not name:
            to = re.fullmatch(r"catchup/([a-z0-9-]+)", sec)
            ok = any(x.get("id") == to.group(1) for x in s.ticked + [g for g, _ in s.groups] + s.ways) if to else sec.lower() in slugs(own)
        else:
            f = (s.root / path).parent / name
            ok = f.is_file()
            if ok and f.suffix == ".md" and not any(s.is_in(f.resolve().relative_to(s.root.resolve()).as_posix(), d) for d in s.folders()):
                s.bad(f"{path}: the link to {href} leads to a text that the site does not have under {' or '.join(d + '/' for d in s.folders())}.")
            if ok and sec and f.suffix == ".md":
                ko = f.with_name(re.sub(r"(?:\.ko)?\.md$", ".ko.md", f.name))
                ok = sec.lower() in slugs(read(f)) | (slugs(read(ko)) if path.endswith(".ko.md") else set())
        if not ok:
            s.bad(f"{path}: the link to {href} leads nowhere.")


def check_stages(s):
    """A stage names what is not on the path by its id. Every item of a topic is named once, or "Everything" would leave it out; a topic that
    rests is in no order."""
    topics = {x.get("id") for g in s.list.get("topics", []) for x in g.get("items", [])}
    for g in s.list.get("path", []):
        for x in g.get("items", []):
            if x.get("as") and set(x) != {"as"}:
                s.bad(f"Stage “{g.get('id')}”: an entry with “as” names the item “{x['as']}” of a topic, and has no other field.")
            if x.get("as") and x["as"] not in topics:
                s.bad(f"Stage “{g.get('id')}”: there is no item “{x['as']}” in a topic (“as”).")
    for i in sorted({i for i in s.named if s.named.count(i) > 1}):
        s.bad(f"The item “{i}” is named twice in the stages (“as”); it is read in one place.")
    for i in [x.get("id") for g in s.list.get("topics", []) if not g.get("rest") for x in g.get("items", [])]:
        if i not in s.named:
            s.bad(f"Item “{i}” has no place in “Everything”: name it in the stage where it is read, {{\"as\": \"{i}\"}}.")


def check_inside(s, x):
    """The rest of a study: its sections, its questions, and where it goes deeper."""
    who, own = f"Item “{x.get('id')}”", [d.get("id") for d in x.get("detail", [])]
    if "--" in str(x.get("id")):
        s.bad(f"{who}: two hyphens in a row stand between an item and its section, not in an id.")
    for d in x.get("detail", []):
        if not isinstance(d.get("id"), str) or not ID.fullmatch(d["id"]) or "--" in d["id"]:
            s.bad(f"{who}: every section in detail has an “id” of small letters, digits and single hyphens; its tick hangs on it.")
        for k in sorted(set(d) - SECTION):
            s.bad(f"{who}, section “{d.get('id')}”: there is no field “{k}”.")
    for i in sorted({str(i) for i in own if own.count(i) > 1}):
        s.bad(f"{who}: two sections are called “{i}”.")
    for name, k, entries in (("question", "answer", x.get("check", [])), ("longer text", "why", x.get("more", []))):
        for n, e in enumerate(entries, 1):
            for f in sorted(set(e) - SOURCE - {k}):
                s.bad(f"{who}, {name} {n}: there is no field “{f}”.")
            if name == "longer text" and not e.get("to"):
                s.bad(f"{who}, longer text {n}: “to” is missing.")
            if name == "question" and bool(e.get("answer")) != bool(e.get("to")):
                s.bad(f"{who}, question {n}: an answer stands with its source (“to”), and a source with an answer.")


def check_list(s):
    texts = {x.get("to"): x.get("id") for x in s.items}
    check_stages(s)
    for x in s.items:
        check_inside(s, x)
    for x, paper in [(x, False) for x in s.items] + [(p, True) for p in s.papers]:
        who = f"Paper “{x.get('id') or x.get('as')}”" if paper else f"Item “{x.get('id')}”"
        for k in sorted(set(x) - (PAPER if paper else FIELDS)):
            s.bad(f"{who}: there is no field “{k}”.")
        if paper and x.get("as") and (x.get("id") or x.get("to")):
            s.bad(f"{who}: with “as” it is the item “{x['as']}” that is opened and ticked, so it has no “id” and no “to”.")
        elif paper and x.get("to") in texts:
            s.bad(f"{who} opens the text of the item “{texts[x['to']]}”: write “as”: “{texts[x['to']]}” in place of its “id” and “to”, so that the two share one tick.")
        if x.get("do", "read") not in DO:
            s.bad(f"{who}: “do” is one of {', '.join(DO)}.")
        if "added" in x and not re.fullmatch(r"\d{4}-\d\d-\d\d", str(x["added"])):
            s.bad(f"{who}: “added” is a day such as 2027-01-31.")
        if not isinstance(x.get("rev", 1), int) or x.get("rev", 1) < 1:
            s.bad(f"{who}: “rev” is a whole number from 1.")
    for g in s.list.get("topics", []):
        items = g.get("items", [])
        if not items or not items[0].get("story") or any(x.get("story") for x in items[1:]):
            s.bad(f"Topic “{g.get('id')}”: its first item is its story (“story”: true), and there is one.")
        elif kind(items[0].get("to", "")) == "text":
            n = words(s.text(items[0]["to"]))
            if n and not STORY[0] <= n <= STORY[1]:
                s.bad(f"{items[0]['to']}: a story has about 600 to 900 words, this one {n}.")


def check_ways(s, tabs):
    """"How to read": a part for every tab named, two to six places each, with ids of their own that no other item can have."""
    for x in tabs or []:
        if f"way-{x}" not in [g.get("id") for g in s.ways]:
            s.bad(f"“How to read” has no part for the tab “{x}”: add “way-{x}” to “ways” in {SRC}/catchup.json.")
    for g in s.ways:
        i, places = str(g.get("id")), g.get("items", [])
        if not i.startswith("way-"):
            s.bad(f"“How to read”: the id “{i}” is not way-<tab>.")
        if not 2 <= len(places) <= 6:
            s.bad(f"“How to read”, part “{i}”: two to six places, this one has {len(places)}.")
        for x in places:
            who = f"Item “{x.get('id')}”"
            if not str(x.get("id")).startswith(i + "-"):
                s.bad(f"{who}: a place of “{i}” is called {i}-<place>.")
            if x.get("do", "read") not in ("read", "open"):
                s.bad(f"{who}: “do” is read or open.")
            for k in sorted(set(x) - WAY):
                s.bad(f"{who}: a place of “How to read” has no field “{k}”.")
    for x in s.items + [p for p in s.papers if p.get("id")]:
        if str(x.get("id")).startswith("way-"):
            s.bad(f"Item “{x['id']}”: ids that begin with way- belong to “How to read”, which is counted apart.")


def check_catchup(root=HERE, tabs=None):
    """What a reviewer would send back, one sentence each. tabs: the tabs of the header that need their part of "How to read"."""
    s = Source(root)
    if s.problems:
        return s.problems
    data = s.build()
    check_list(s)
    check_ids(s)
    check_ways(s, tabs)
    listed = {x.get("to") for x in s.ticked}
    for path in s.texts():
        ko, note = ko_of(path), s.is_in(path, s.notes)
        if path not in listed:
            at = s.topic_of.get(path)
            s.bad(f"{path} has no place in Catch up: " + (f"no topic of {SRC}/catchup.json holds the notes on “{at}” (“notes”)." if at else
                  f"give it an item in {SRC}/catchup.json, a line in the “detail” of one, or a place among the “papers” of a topic."))
        if not s.text(ko):  # a note without one is shown in English, as in References; references-library counts them
            if not note:
                s.bad(f"{path} has no Korean version ({ko}).")
        elif [h[0] for h in headings(s.text(path))] != [h[0] for h in headings(s.text(ko))]:
            s.bad(f"{ko}: its headings are not those of the English text, so the site can't keep the reader's line between the two.")
        for lang, p in (("en", path), ("ko", ko)):
            if s.text(p):
                if note or s.is_in(path, REPORTS):
                    check_context(s, p, lang)
                check_links(s, p)
    total, limit = sum(x["minutes"] for g in data["path"] for x in g["items"] if "as" not in x), s.list.get("limit", LIMIT)
    if total > limit:
        s.bad(f"The path takes {total} minutes and may take {limit}: what is new for everybody takes the place of something else.")
    return s.problems


# ---------- the steps ----------
def catchup(root=HERE):
    """data/catchup.json: the list with minutes, and the headings of the parts in both languages."""
    return Source(root).build()


def catchup_ids(root=HERE):
    """data/catchup-ids.json: the ids that a member can tick today. The server (lib/catchup.js) refuses every other name, and the
    browser then forgets that tick. Retired ids are not in it: nobody can open them any more, so nobody ticks them."""
    return [x["id"] for x in Source(root).ticked]


def catchup_new(root=HERE):
    """data/catchup-new.json: what can be New or Updated, { id, rev, added } of the items and papers with a day or a second version. The
    header asks it whether the book icon gets its dot (site/js/catchup-dot.js), and need not load the whole list for that."""
    s = Source(root)
    return [{"id": x["id"], "rev": x.get("rev", 1), **({"added": x["added"]} if x.get("added") else {})}
            for x in s.items + s.papers if x.get("id") and (x.get("added") or x.get("rev", 1) > 1)]


def mark_ticks(notes, root=HERE):
    """For the read marks of References: a note is ticked in Catch up as note-<id>. One that is an item, or that stands in "papers" under
    another id, gets that id as n["tick"]. notes: note_list(refs()) of the skill references-library."""
    s = Source(root)
    of = {x["to"]: x["id"] for x in s.items + s.papers if x.get("to") and x.get("id")}  # not the places of "How to read"
    for n in notes:
        tick = of.get(f"{s.notes}/{n['id']}.md")
        if tick and tick != f"note-{n['id']}":
            n["tick"] = tick
    return notes


def copy_texts(dest, root=HERE):
    """The texts and their pictures to <dest>/research/… and <dest>/references/notes/…; the templates stay behind."""
    root, n = pathlib.Path(root), 0
    for f in sorted(f for d in Source(root).folders() for f in (root / d).rglob("*")):
        if f.is_file() and not f.name.startswith("_") and (f.suffix == ".md" or f.suffix.lower() in IMG):
            out = pathlib.Path(dest) / nfc(f.relative_to(root).as_posix())
            out.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(f, out)
            n += 1
    return n


def add_ids(root=HERE):
    s = Source(root)
    given, retired = ledger(s)
    new = [x for x in s.ticked if ID.fullmatch(str(x.get("id"))) and x["id"] not in given and x["id"] not in retired]
    if new:
        f = s.src / "catchup-ids.txt"
        old = f.read_text("utf-8") if f.exists() else ""
        f.write_text(old + ("" if not old or old.endswith("\n") else "\n") + "".join(f"{x['id']}  {x.get('to')}\n" for x in new), "utf-8")
    return [x["id"] for x in new]


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--root", default=str(HERE), help="the repository (holds research/)")
    ap.add_argument("--out", default="dist", help="the built site")
    ap.add_argument("--no-texts", action="store_true", help="write the list only; the texts are served from where they are")
    ap.add_argument("--check", action="store_true", help="write nothing, say what is wrong")
    ap.add_argument("--tabs", default="", help="with --check: tabs that need their part of “How to read”, such as refs,records")
    ap.add_argument("--ids", action="store_true", help="write the ids of new items into catchup-ids.txt")
    a = ap.parse_args()
    if a.ids:
        print("ids: " + (", ".join(add_ids(a.root)) or "nothing new"))
        return
    if a.check:
        problems = check_catchup(a.root, [x for x in a.tabs.split(",") if x])
        for p in problems:
            print("✗ " + p)
        if problems:
            sys.exit(1)
        print("catchup: every text has its place, its context and its Korean version")
        return
    data, out = catchup(a.root), pathlib.Path(a.out)
    (out / "data").mkdir(parents=True, exist_ok=True)
    for name, d in (("catchup", data), ("catchup-ids", catchup_ids(a.root)), ("catchup-new", catchup_new(a.root))):
        (out / "data" / f"{name}.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    n = 0 if a.no_texts else copy_texts(out / "repo", a.root)
    every = [x for g in data["path"] + data["topics"] for x in g["items"] if "as" not in x]
    inside = sum(len(x.get("detail", [])) for x in every)
    papers = sum(len(g.get("papers", [])) for g in data["topics"])
    ways = sum(len(g["items"]) for g in data["ways"])
    print(f"catchup: {len(every)} items, {sum(x['minutes'] for x in every)} minutes, {inside} sections in detail, {papers} papers, {ways} places to begin, {n} files")


if __name__ == "__main__":
    main()
