#!/usr/bin/env python3
"""From a place on the site to the file, the lines and the text behind it: for the assistant that answers a member who studies with
the site open (research/FOR-LLM.md). It reads the repository as it stands, so nothing has to be built first.

    python3 tools/where.py '#reports/2027-01-19_foam-sleeve'     a report: its sections, equations and figures with their lines
    python3 tools/where.py foam-sleeve --section 2.1             one section, by the number that the page gives it or by its title
    python3 tools/where.py foam-sleeve --eq 2                    also  foam-sleeve 'eq (2)'  and  foam-sleeve 'figure 1'
    python3 tools/where.py H1 --section 2                        a chapter by its label
    python3 tools/where.py H1.3                                  whatever is called H1.3 in the chapters
    python3 tools/where.py '#catchup/first-run'                  an item of Catch up: what it reads, its figures, its questions, before and after
    python3 tools/where.py report/2027-01-19_foam-sleeve/report.md:40     the other way round: from a line to the place on the site
    python3 tools/where.py 'loss at the side'                    words, in either language: terms first, then the sections that hold them
    python3 tools/where.py --number 3.28e-3                      where this number stands, and which result it is
    python3 tools/where.py rod-lost                              a row of the ledger: the number, its conditions, its result file
    python3 tools/where.py S1                                    a mark: what it asked, what came out
    python3 tools/where.py --path                                Catch up in its order; with --all also what "Everything" reads
    python3 tools/where.py --terms                               every term with its definition
    python3 tools/where.py --numbers                             what it counts in every report and chapter, as JSON (compare-with-page.mjs)
    python3 tools/where.py --check                               every link, address, path, command and number of the guide holds (or of the files that are named)

A whole address of the site works too, and that of the reader, /theory/<section>/<chapter>#eq-H1.3.
Options: --lang en|ko|both (which text is printed), --lines N (at most N lines of a text, 60), --all (all of it).

The numbers on the page are not in the files: site/js/chapter.js counts sections, equations and figures when it draws a text. This
program counts by the same rules. test_where.py holds them, compare-with-page.mjs compares every text with what the page makes of it.
Standard library only, Python 3.9+.
"""
import argparse
import bisect
import csv
import functools
import io
import json
import math
import os
import re
import sys
import unicodedata
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(os.environ.get("WHERE_ROOT") or Path(__file__).resolve().parent.parent).resolve()  # the variable: for the demo and the tests

# Where things are. A part that the team does not have may stay as it is: a folder that is not there is passed over.
REPORT = "report"                    # report/<folder>/report.md         #reports/<folder>                 (team-reports)
THEORY = "theory"                    # theory/<section>/<chapter>.md     #theory/<section>/<chapter>       (lecture-notes-reader)
NOTES = "references/notes"           # references/notes/<note>.md        #refs/papers/<note>               (references-library)
SURVEYS = "references/surveys"       # references/surveys/<survey>.md    #refs/surveys/<survey>
CATCHUP = "research/catchup.json"    # the items and their texts         #catchup/<item>, #doc/<path>      (catch-up)
CHAIN = "research/_chain.md"         # | `item` | question | answer | then |
WORDS = "research/WORDS.md"          # | Term | in the other language | also said | what it is | the same in the other language |
LEDGER = "research/ledger.csv"       # id,says,value,source,pattern,used                                   (checked-research)
MARKS = "research/marks.csv"         # mark,asked,verdict,found,file,key,plan
GUIDE = "research/FOR-LLM.md"
SECOND = "ko"                        # the second language: X.md has X.ko.md beside it
READ = "en"                          # the language the members read: its text is printed, and its headings are named first
TABS = {                             # what an address of a tab without more behind it means
    "calendar": "Calendar: the team's shared calendar and the polls. Its events are not in the repository.",
    "records": "Research log, #records/<week>: logs/week<NN>_<MMDD>/<member>.md. A past week is not edited.",
    "reports": "Reports, #reports/<folder>: report/<folder>/report.md. #reports/runs: runs in the site's database, not in the repository.",
    "theory": "Theory, #theory/<section>/<chapter>, and the reader /theory/<section>/<chapter>: theory/<section>/<chapter>.md.",
    "refs": "References: #refs is the overview (references/README.md), #refs/papers the list (references/papers.csv) with the notes, #refs/surveys the surveys.",
    "graph": "Research graph: its points are the paper notes and the team's own results, questions and gaps.",
    "ai": "AI log: conversations, in the site's database. #ai/checks is the table of verification/<member>/<topic>.csv.",
    "catchup": "Catch up: the study order of research/catchup.json. Ticks are in the site's database.",
}
# words that no text explains, so that a question typed as it is spoken still finds something
ASKED = set("""the a an of is are what why how does do it in on to and or for this that we our can be with from here there mean means explain
이 그 저 그림 식 절 좀 다 잘 좋은 써 쓰는 왜 뭐야 뭐 뭔데 무엇 무슨 뜻 의미 어떻게 어디 언제 얼마나 이게 이거 이건 그게 그럼 지금 여기 우리 해줘 설명 설명해줘 알려줘 맞아""".split())
ENDINGS = r"(이란|이랑|에서|으로|까지|부터|처럼|보다|이야|이고|인데|은|는|이|가|을|를|의|에|로|와|과|란|도|야)$"  # what a Korean word carries behind it

CODE = re.compile(r"(```[\s\S]*?```|`[^`\n]*`)")  # as in chapter.js: no formulas and no references inside code
FENCE = re.compile(r"^(```|~~~).*?^\1", re.M | re.S)
HEAD = re.compile(r"^(#{1,6})[ \t]+(.+?)[ \t]*#*[ \t]*$", re.M)
DISPLAY = re.compile(r"\$\$([\s\S]+?)\$\$")
TAG, LABEL = re.compile(r"\\tag\*?\s*\{([^{}]*)\}"), re.compile(r"\\label\s*\{([^{}]*)\}")
IMAGE = re.compile(r"!\[((?:[^\[\]]|\[[^\]]*\])*)\]\(\s*<?([^)\s>]+)[^)]*\)")
CHAPTER = re.compile(r"^([A-Za-z]?)(\d+)(?:[-_ ]|$)")
GREEK = dict(zip("alpha beta gamma delta epsilon varepsilon zeta eta theta kappa lambda mu nu xi pi rho sigma tau phi varphi chi psi omega Gamma Delta Theta Lambda Pi Sigma Phi Psi Omega".split(),
                 "αβγδϵεζηθκλμνξπρστϕφχψωΓΔΘΛΠΣΦΨΩ"))


def read(p):
    p = Path(p)
    return unicodedata.normalize("NFC", p.read_text("utf-8-sig")).replace("\r\n", "\n") if p.is_file() else ""


def rel(p):
    return p.relative_to(ROOT).as_posix() if ROOT in p.parents else str(p)


def table(path):
    return list(csv.DictReader(io.StringIO(read(ROOT / path))))


# ---------- the numbers of one text, as site/js/chapter.js gives them ----------
def math_words(t):
    """A formula inside a heading as the page shows it, roughly: only its letters and digits count for the address."""
    t = re.sub(r"\\(?:mathrm|text|mathcal|mathbf|mathit|operatorname|bar|hat|tilde|sqrt)\b", "", t)
    t = re.sub(r"\\([A-Za-z]+)", lambda m: GREEK.get(m[1], m[1] if m[1] in ("exp", "log", "ln", "sin", "cos", "min", "max") else "·"), t)
    return re.sub(r"[{}^_\\\s]", "", t).replace("-", "\u2212")  # a minus is no hyphen


def plain(t):
    """The words of a heading without Markdown, as the page shows them."""
    t = re.sub(r"[ \t]*<!--.*?-->", "", t)
    t = re.sub(r"\$([^$]+)\$", lambda m: math_words(m[1]), t)
    t = re.sub(r"!?\[((?:[^\[\]]|\[[^\]]*\])*)\]\([^)]*\)", r"\1", t)
    t = re.sub(r"(\*\*|__)(.+?)\1", r"\2", t)
    t = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?!\w)", r"\1", t)
    t = re.sub(r"`([^`]*)`", r"\1", t)
    t = t.replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">")
    return re.sub(r"\s+", " ", re.sub(r"\\([!-/:-@\[-`{-~])", r"\1", t)).strip()


def slug(t):
    """GitHub's and the site's address of a heading: small letters, signs dropped, a space becomes a hyphen."""
    return re.sub(r"\s", "-", "".join(c for c in plain(t).lower() if c in "_-" or c.isspace() or unicodedata.category(c)[0] in "LN"))


class Text:
    """One Markdown file: its headings, equations and figures with the numbers of the page and the lines of the file.
    label: "H1" in a chapter. counted: False for a text to whose headings and pictures the page gives no number."""

    def __init__(self, path, label="", counted=True):
        self.path, self.label, self.counted, self.raw = path, label, counted, read(path)
        self.lines = self.raw.splitlines()
        self.starts = [0] + [m.end() for m in re.finditer("\n", self.raw)]
        self.title = next((plain(m[2]) for m in self.heads_raw() if m[1] == "#"), path.stem)
        self.headings = self._headings()
        self.equations = self._equations() if counted else []
        self.figures = self._figures() if counted else []

    def line(self, offset):
        return bisect.bisect_right(self.starts, offset)

    def num(self, n):
        return f"{self.label}.{n}" if self.label else str(n)

    def heads_raw(self):
        return list(HEAD.finditer(FENCE.sub(lambda m: re.sub(r"[^\n]", " ", m[0]), self.raw)))

    def _headings(self):
        hs = [m for m in self.heads_raw() if len(m[1]) in ((2, 3) if self.counted else (2, 3, 4))]
        by_hand = any(re.match(r"[A-Za-z]?\d+\.(?:\d+\.?)*\s", plain(m[2])) for m in hs)  # "3.1 …": then the page adds no number of its own
        out, ids, a, b = [], set(), 0, 0
        for m in hs:
            level, words, num = len(m[1]), plain(m[2]), ""
            base = slug(m[2]) or "section"
            key, n = base, 0
            while key in ids:
                n += 1
                key = f"{base}-{n}"
            ids.add(key)
            if by_hand:
                w = re.match(r"([A-Za-z]?\d+(?:\.\d+)*\.?)\s+", words)
                num, words = (w[1].rstrip("."), words[w.end():]) if w else ("", words)
            elif self.counted and level == 2:
                a, b = a + 1, 0
                num = self.num(a)
            elif self.counted:
                b += 1 if a else 0
                num = self.num(f"{a}.{b}") if a else ""
            en = re.search(r"<!--[ \t]*(.+?)[ \t]*-->", self.raw[m.start():m.end()])  # a translated heading may name the English one
            out.append({"level": level, "id": key, "num": num, "words": words, "line": self.line(m.start()), "en": en[1] if en else ""})
        for i, h in enumerate(out):
            h["next"] = out[i + 1]["line"] - 1 if i + 1 < len(out) else len(self.lines)  # its own lines end here
            h["end"] = next((x["line"] - 1 for x in out[i + 1:] if x["level"] <= h["level"]), len(self.lines))  # and those of what stands under it here
        return out

    def _equations(self):
        parts, at, used, last, out = CODE.split(self.raw), 0, set(), 0, []
        for part in parts[::2]:
            used |= {t.strip() for m in DISPLAY.finditer(part) for t in TAG.findall(m[1])}
        own = re.compile(rf"^{re.escape(self.label) + chr(92) + '.' if self.label else ''}(\d+)$", re.I)
        for i, part in enumerate(parts):
            for m in DISPLAY.finditer(part) if i % 2 == 0 else ():
                tags, keys = [t.strip() for t in TAG.findall(m[1])], [k.strip() for k in LABEL.findall(m[1])]
                if not tags and keys:
                    n = last + 1
                    while self.num(n) in used:
                        n += 1
                    tags = [self.num(n)]
                    used.add(tags[0])
                for t in tags:
                    if own.match(t):
                        last = max(last, int(own.match(t)[1]))
                a, b = self.line(at + m.start()), self.line(at + m.end() - 1)
                out += [{"num": t, "line": a, "end": b, "text": LABEL.sub("", m[1]).strip()} for t in tags]
            at += len(part)
        return out

    def _figures(self):
        """A picture that stands alone in its paragraph, and a <figure>, get the next number."""
        blank = lambda m: re.sub(r"[^\n]", " ", m[0])  # noqa: E731
        bare = DISPLAY.sub(blank, CODE.sub(blank, self.raw))
        found = [(m.start(), m[2], m[1]) for m in IMAGE.finditer(bare) if self._alone(bare, m)]
        for m in re.finditer(r"<figure\b.*?</figure>", bare, re.S):
            img = re.search(r'src="([^"]+)"', m[0])
            found.append((m.start(), img[1] if img else "", re.sub(r"<[^>]+>", " ", m[0]).strip()))
        out = []
        for n, (at, src, words) in enumerate(sorted(found), 1):
            line = self.line(at)
            below = next((x for x in self.lines[line:line + 3] if x.strip()), "")  # "*Figure H1.1.* …" right under it is the caption
            out.append({"num": self.num(n), "line": line, "src": src, "text": plain(below if re.match(r"\s*[*_]Figure\s+[\w.]+", below) else words)})
        return out

    @staticmethod
    def _alone(bare, m):
        a, b = bare.rfind("\n", 0, m.start()) + 1, bare.find("\n", m.end())
        b = len(bare) if b < 0 else b
        if bare[a:m.start()].strip(" >") or bare[m.end():b].strip():
            return False
        above, below = bare[bare.rfind("\n", 0, max(a - 1, 0)) + 1:max(a - 1, 0)].strip(" >"), bare[b + 1:].split("\n", 1)[0].strip(" >")
        edge = lambda t: not t or t.startswith("#") or t.startswith("</")  # noqa: E731
        return edge(above) and (edge(below) or below.startswith(("- ", "|", "* ")))

    def section_at(self, line):
        """The heading a line stands under, or None in front of the first one."""
        return next((h for h in reversed(self.headings) if h["line"] <= line), None)


# ---------- the texts of the site ----------
KINDS = {"report": "Reports", "theory": "Theory, chapter {}", "note": "References, note on a paper", "survey": "References, survey", "text": "Catch up, a text"}


class Page:
    """A text of the site: its address, its files in both languages, and which heading belongs to which."""

    def __init__(self, kind, name, address, en, label=""):
        self.kind, self.name, self.address, self.label = kind, name, address, label
        counted = kind in ("report", "theory")
        self.en = Text(en, label, counted)
        ko = en.with_name(f"{en.stem}.{SECOND}.md")
        self.ko = Text(ko, label, counted) if ko.is_file() else None

    @property
    def shown(self):
        return self.ko if READ == SECOND and self.ko else self.en

    def texts(self):
        """The texts of this page, the one that the members read first."""
        return [t for t in ((self.ko, self.en) if READ == SECOND else (self.en, self.ko)) if t]

    def other(self, h):
        """The heading of the second language that belongs to an English one: by its place when both have the same headings, else by its
        number or the English name that stands behind it in a comment."""
        if not self.ko or h is None:
            return None
        if len(self.ko.headings) == len(self.en.headings):
            return self.ko.headings[self.en.headings.index(h)]
        return next((k for k in self.ko.headings if key(k) == key(h)), None)

    def back(self, k):
        return next((h for h in self.en.headings if self.other(h) is k), None)

    def find(self, want):
        """A section by the number on the page (3.1), by its address in either language, or by words of its title."""
        w = re.sub(r"\s*절$", "", want.strip().lstrip("#§").strip().rstrip("."))
        for h in self.en.headings:
            if h["num"] and h["num"].lower() in (w.lower(), f"{self.label}.{w}".lower()):
                return h
        for how in (lambda h: slug(w) == h["id"], lambda h: all(x in slug(h["words"]) for x in slug(w).split("-"))):
            for t in self.texts():
                hit = next((h for h in t.headings if how(h)), None) if slug(w) else None
                if hit:
                    return hit if t is self.en else self.back(hit)
        return None

    def pair(self, what, num):
        """An equation or a figure by its number, in both languages: {"en": …, "ko": …}."""
        w, out = re.sub(r"[()\s]", "", num).lower(), {}
        for t in (self.en, self.ko):
            hit = next((x for x in getattr(t, what) if x["num"].lower() in (w, f"{self.label}.{w}".lower())), None) if t else None
            if hit:
                out["en" if t is self.en else SECOND] = hit
        if self.kind == "theory" and what == "figures" and "en" in out and self.ko:  # a chapter that is translated in parts: by the picture
            stem = lambda s: re.sub(rf"(\.{SECOND})?\.\w+$", "", s)  # noqa: E731
            out.pop(SECOND, None)
            hit = next((x for x in self.ko.figures if stem(x["src"]) == stem(out["en"]["src"])), None)
            if hit:
                out[SECOND] = hit
        return out


def key(h):
    """What a section is found by in the other language: its number, or its words."""
    if h["num"]:
        return h["num"]
    words = h["en"] or h["words"]
    m = re.search(r"\b([A-Z]\d+\.\d+)\b", words)  # "Worked example H1.2"
    return m[1] if m else words.lower()


@functools.lru_cache(None)
def reports():
    return [d.name for d in sorted((ROOT / REPORT).glob("*")) if (d / "report.md").is_file()]


def folder_of(name):
    """The folder of a report from its whole name or from its topic: foam-sleeve → 2027-01-19_foam-sleeve, the newest one."""
    return name if name in reports() else next((d for d in reversed(reports()) if d.split("_", 1)[-1] == name), None)


@functools.lru_cache(None)
def chapters():
    """{label: (section, file name without .md)}: H1 → ("heat", "h1-heat-flow-in-a-rod")."""
    out = {}
    for s in json.loads(read(ROOT / THEORY / "sections.json") or "[]"):
        for f in sorted((ROOT / THEORY / s["id"]).glob("*.md")):
            m = CHAPTER.match(f.stem)
            if m and not f.name.endswith(f".{SECOND}.md"):
                out.setdefault(m[1].upper() + str(int(m[2])), (s["id"], f.stem))
    return out


@functools.lru_cache(None)
def page_at(path):
    """The Page of a Markdown file, by its path from the top of the repository; None when the site does not show it."""
    f = ROOT / path
    p = path.split("/")
    if not f.is_file():
        return None
    if path == f"{REPORT}/{p[-2] if len(p) > 1 else ''}/report.md":
        return Page("report", p[-2], f"#reports/{p[-2]}", f)
    for label, (sec, stem) in chapters().items():
        if path == f"{THEORY}/{sec}/{stem}.md":
            return Page("theory", label, f"#theory/{sec}/{stem}", f, label)
    for folder, tab, kind in ((NOTES, "papers", "note"), (SURVEYS, "surveys", "survey")):
        if path == f"{folder}/{p[-1]}":
            return Page(kind, f.stem, f"#refs/{tab}/{f.stem}", f)
    own = next((x["id"] for x in items().values() if x.get("to") == path), None)
    return Page("text", own or path, f"#catchup/{own}" if own else f"#doc/{path}", f) if p[0] == CATCHUP.split("/")[0] and not p[-1].startswith("_") else None


def page_of(address):
    """The Page behind an address of the site, or None."""
    tab, _, rest = address.lstrip("#").partition("/")
    parts = [p for p in rest.split("#")[0].split("/") if p not in ("en", SECOND)]
    if tab == "doc":
        return page_at("/".join(parts))
    if not parts or not parts[0]:
        return None
    if tab == "reports" and folder_of(parts[0]):
        return page_at(f"{REPORT}/{folder_of(parts[0])}/report.md")
    if tab == "theory":
        hit = next((v for k, v in chapters().items() if parts[-1].lower() in (k.lower(), v[1].lower())), None)
        return page_at(f"{THEORY}/{hit[0]}/{hit[1]}.md") if hit else None
    if tab == "refs" and len(parts) == 2 and parts[0] in ("papers", "surveys"):
        return page_at(f"{NOTES if parts[0] == 'papers' else SURVEYS}/{parts[1]}.md")
    return None


def all_pages():
    """Every text, in the order in which a search should show them: reports from the newest, chapters, the texts of Catch up, notes."""
    paths = [f"{REPORT}/{d}/report.md" for d in reversed(reports())] + [f"{THEORY}/{s}/{c}.md" for s, c in chapters().values()]
    paths += [x["to"] for x in items().values() if str(x.get("to", "")).endswith(".md")]
    paths += [rel(f) for d in (NOTES, SURVEYS) for f in sorted((ROOT / d).glob("*.md")) if not f.name.endswith(f".{SECOND}.md")]
    return [p for p in map(page_at, dict.fromkeys(paths)) if p]


# ---------- Catch up ----------
@functools.lru_cache(None)
def study():
    return json.loads(read(ROOT / CATCHUP) or "{}")


@functools.lru_cache(None)
def items():
    """{id: item} of the path, the topics and "How to read"."""
    d = study()
    return {x["id"]: x for g in d.get("path", []) + d.get("topics", []) + d.get("ways", []) for x in g.get("items", []) if x.get("id")}


def order(everything=True):
    """[(stage, item, whether it is on the path)] in the order in which a member reads them."""
    return [(g, items()[x.get("as") or x["id"]], not x.get("as")) for g in study().get("path", []) for x in g.get("items", [])
            if (everything or not x.get("as")) and (x.get("as") or x.get("id")) in items()]


def said(x, k="title"):
    """A word of an item in the language that the members read, and in the other one."""
    a, b = (x.get(READ) or {}), (x.get(SECOND if READ == "en" else "en") or {})
    a, b = (a.get(k), b.get(k)) if isinstance(a, dict) else (a, b)
    return f"{a or b}  /  {b}" if a and b and a != b else a or b or ""


def places(x):
    """[(page, heading or None)] that an item, a section, a question or a longer text opens."""
    page = page_at(x["to"]) if str(x.get("to", "")).endswith(".md") else page_of(x.get("to", ""))
    if not page:
        return []
    return [(page, next((h for h in page.en.headings if h["words"].lower() == str(w).lower()), None)) for w in x["part"]] if x.get("part") else [(page, None)]


def leads_to(page, h=None):
    """The items of Catch up that open a text, or this section of it."""
    out = []
    for x in items().values():
        for own, y in [(True, x)] + [(False, d) for d in x.get("detail", [])]:
            if any(p is page and (h is None or g is None or g is h) for p, g in places(y)):
                out.append(f"{said(x)}  (#catchup/{x['id']}{'' if own else ', in detail: ' + said(y)})")
    return out


# ---------- printing ----------
class Out:
    def __init__(self, lang=READ, most=60):
        self.lang, self.most = lang, most

    def texts(self, page):
        return [t for t in page.texts() if self.lang == "both" or t is (page.ko if self.lang == SECOND and page.ko else page.en)]

    def body(self, t, a, b, title=""):
        lines = t.lines[a - 1:b]
        while lines and not lines[-1].strip():
            lines.pop()
        print(f"\n--- {rel(t.path)}:{a}-{a + max(len(lines), 1) - 1}{title} ---")
        print("\n".join(lines[:self.most]))
        if len(lines) > self.most:
            print(f"[… {len(lines) - self.most} more lines: --all]")


def name_of(page):
    a, *b = [re.sub(rf"^{re.escape(page.label)}\s*[.:·—–-]?\s*", "", t.title) if page.label else t.title for t in page.texts()]
    return f"{KINDS[page.kind].format(page.label)}: {a}" + (f"  /  {b[0]}" if b and b[0] != a else "")


def spell(h, page):
    k = page.other(h)
    a, b = (k["words"], h["words"]) if k and READ == SECOND else (h["words"], k["words"] if k else "")
    return f"{h['num']} {a}".strip() + (f"  /  {b}" if b and b != a else "")


def miss(what, there):
    print(f"{what}. There are:")
    print("\n".join(f"  {x}" for x in there[:80]))
    return 1


def show_page(page, out, section=None, eq=None, figure=None):
    print(f"{name_of(page)}\naddress  {page.address}\nfiles    " + "  and  ".join(rel(t.path) for t in page.texts()))
    if section is not None:
        h = page.find(section)
        at = [(n, x) for n, x in enumerate(page.shown.lines, 1) if re.search(rf"(?<![\d.]){re.escape(section)}(?!\d)", x)] if not h and re.fullmatch(r"\d+\.\d+", section) else []
        if at:  # H1 0.22: a value, and no section
            print(f"no section {section}; as a number it stands in")
            for n, x in at[:12]:
                k = page.shown.section_at(n)
                print(f"  {rel(page.shown.path)}:{n}  section {(k['num'] + ' ' + k['words']).strip() if k else '(head)'}\n    {x.strip()[:240]}")
            return 0
        if not h:
            return miss(f"no section {section!r} here", [spell(x, page) for x in page.en.headings])
        i, hs = page.en.headings.index(h), page.en.headings
        after = next((x for x in hs[i + 1:] if x["line"] > h["end"]), None)
        print(f"section  {spell(h, page)}\nbefore   {spell(hs[i - 1], page) if i else '(the head of the text)'}\nafter    {spell(after, page) if after else '(the end of the text)'}")
        print("\n".join(f"Catch up {x}" for x in leads_to(page, h)[:6]) or "Catch up no item of its own")
        for t in out.texts(page):
            x = h if t is page.en else page.other(h)
            out.body(t, x["line"], x["end"]) if x else print(f"\n(this section is not translated: {rel(page.en.path)}:{h['line']})")
        return 0
    for what, num, word in (("equations", eq, "equation"), ("figures", figure, "figure")):
        if num is None:
            continue
        got = page.pair(what, num)
        if not got:
            return miss(f"no {word} {num} here", [f"({x['num']})  line {x['line']}  {x['text'][:90]}" for x in getattr(page.en, what)])
        for t in out.texts(page):
            x = got.get("en" if t is page.en else SECOND)
            if not x:
                continue
            h = t.section_at(x["line"])
            print(f"{word:8} ({x['num']})  {rel(t.path)}:{x['line']}  in section {(h['num'] + ' ' + h['words']).strip() if h else '(the head of the text)'}")
            if what == "figures":
                f = (t.path.parent / unquote(x["src"])).resolve()
                print(f"picture  {rel(f) if f.is_file() else x['src']}\ncaption  {x['text']}")
            out.body(t, max(h["line"] if h else 1, x["line"] - 6), min(h["next"] if h else len(t.lines), (x.get("end") or x["line"]) + 14), "  around it")
        return 0
    if page.kind == "note":
        row = next((r for r in table(str(Path(NOTES).parent / "notes.csv")) if r.get("file", "").removesuffix(".md") == page.name), None)
        if row:
            print("list     " + "; ".join(f"{k}: {v}" for k, v in row.items() if v and k != "file"))
    print("\n".join(f"Catch up {x}" for x in leads_to(page)[:8]) or "Catch up no item of its own")
    print(f"\nsections (number, title, line in {' / '.join(rel(t.path).rsplit('/', 1)[-1] for t in page.texts())})")
    for h in page.en.headings:
        lines = [str(x["line"]) if x else "-" for x in [h if t is page.en else page.other(h) for t in page.texts()]]
        print(f"  {'  ' * (h['level'] - 2)}{spell(h, page)}   {' / '.join(lines)}")
    for what in ("equations", "figures"):
        xs = getattr(page.shown, what)
        if xs:
            print(f"\n{what} (number, line in {rel(page.shown.path)})")
            print("\n".join(f"  ({x['num']})  {x['line']}  {' '.join(x['text'].split())[:160]}" for x in xs))
    return 0


def place(x):
    """What an item or a source opens, as a line: its name, the address, the section, the lines of the files."""
    got = places(x)
    if not got:
        return f"{said(x)}  {x.get('to', '')}".strip()
    page = got[0][0]
    line = f"{said(x) if 'en' in x and not isinstance(x['en'], dict) else ''}  {page.address}".strip()
    for _, h in got:
        if x.get("part") and not h:
            line += "  (a heading that is not there)"
        k = page.other(h)
        spots = [f"{rel(t.path)}:{y['line']}-{y['end']}" if y else rel(t.path) for t in page.texts() for y in [h if t is page.en else k] if not h or y]
        line += (f"\n           section {spell(h, page)}" if h else "\n           the whole text") + "  " + "  ".join(spots)
    return line


def show_item(ident, out, section=None, eq=None, figure=None):
    x = items().get(ident)
    if not x:
        return None
    page = next((p for p, _ in places(x)), None)
    if section or eq or figure:  # a number that the member sees while the item is open belongs to the text that the item opens
        return show_page(page, out, section, eq, figure) if page else miss("this item opens no text of the repository", [])
    n = next((i for i, line in enumerate(read(ROOT / CATCHUP).splitlines(), 1) if re.search(rf'"id"\s*:\s*"{re.escape(ident)}"', line)), 0)
    every, must = order(), order(False)
    at = next((i for i, y in enumerate(every) if y[1] is x), None)
    print(f"Catch up: {said(x)}\naddress  #catchup/{ident}\nentry    {CATCHUP}:{n}\nabout    {said(x, 'text')}")
    if at is None:
        print("place    not on the path: in a topic or under \"How to read\"")
    else:
        g, _, on = every[at]
        row = must if on else every
        i = next(i for i, y in enumerate(row) if y[1] is x)
        near = lambda j: f"{said(row[j][1])}  (#catchup/{row[j][1]['id']})" if 0 <= j < len(row) else "(none)"  # noqa: E731
        print(f"stage    {said(g)}\norder    {'Essentials' if on else 'Everything only'}: before it {near(i - 1)}, after it {near(i + 1)}")
    chain = next((c for c in read(ROOT / CHAIN).splitlines() if c.startswith(f"| `{ident}`")), "")
    for k, c in zip(("question", "answer", "then"), [c.strip() for c in chain.strip("|").split("|")][1:]):
        if c:
            print(f"{k:8} {c}")
    print(f"reads    {place(x)}")
    for word, k in (("detail", "detail"), ("deeper", "more")):
        for y in x.get(k, []):
            print(f"{word:8} {place(y)}")
    for page, h in places(x):
        a, b = (h["line"], h["end"]) if h else (1, len(page.en.lines))
        for word, what in (("figure", "figures"), ("equation", "equations")):
            for y in getattr(page.en, what):
                if a <= y["line"] <= b:
                    y = page.pair(what, y["num"]).get(SECOND if READ == SECOND else "en") or y
                    print(f"{word:8} ({y['num']})  {' '.join(y['text'].split())[:170]}")
    for q in x.get("check", []):
        print(f"\nasks     {said(q)}\nanswer   {said(q.get('answer', {}))}" + (f"\nfrom     {place({'to': q['to'], 'part': q.get('part', [])})}" if q.get("to") else ""))
    for page, h in places(x):
        for t in out.texts(page):
            y = h if t is page.en else page.other(h)
            if out.most > 10 ** 6 or page.kind == "text":  # --all, or a short text that was written for this item
                out.body(t, y["line"] if y else 1, y["end"] if y else len(t.lines))
    return 0


def show_path(everything=False):
    for g in study().get("path", []):
        print(f"\n{said(g)}\n  {said(g, 'goal')}")
        for s, x, on in order(everything):
            if s is g:
                print(f"  {'*' if on else '+'} {said(x)}  #catchup/{x['id']}  → {x.get('to', '')}")
                for d in x.get("detail", []) if everything else []:
                    print(f"        {said(d)}  → {d.get('to', '')}" + ("  (optional)" if d.get("optional") else ""))
    print("\n* on the path (\"Essentials\")" + (", + read in \"Everything\" only" if everything else ". What \"Everything\" reads: --path --all"))
    return 0


# ---------- words ----------
def rows_of(text):
    """The rows of the Markdown tables of a text: [(line, cells)], without the heads."""
    out, lines = [], text.splitlines()
    for n, line in enumerate(lines, 1):
        if line.startswith("|") and not re.fullmatch(r"[|:\s-]+", line) and not (n < len(lines) and re.fullmatch(r"\|[|:\s-]+", lines[n])):
            out.append((n, [c.strip() for c in re.split(r"(?<!\\)\|", line.strip().strip("|"))]))
    return out


@functools.lru_cache(None)
def terms():
    return [{"term": c[0], "second": c[1], "also": c[2], "en": c[3], SECOND: c[4], "at": f"{WORDS}:{n}"} for n, c in rows_of(read(ROOT / WORDS)) if len(c) == 5]


def names(*cells):
    """The ways a term may stand in a text: thermal resistance (R) → thermal resistance, r."""
    return [x.strip().lower() for c in cells for y in (re.sub(r"\s*\(.*?\)", "", c), *re.findall(r"\((.*?)\)", c)) for x in re.split(r"\s*[/,]\s*", y) if x.strip()]


@functools.lru_cache(None)
def word(w):
    """How a word is looked for: a short Latin one (k, Bi) only as a word of its own, any other also as the beginning of a longer one."""
    if re.fullmatch(r"[a-z]{1,3}", w):
        return re.compile(rf"(?<![A-Za-z]){re.escape(w)}s?(?![A-Za-z])", re.I if len(w) > 1 else 0) if len(w) > 1 else re.compile(rf"(?<![A-Za-z])[{w}{w.upper()}](?![A-Za-z])")
    own = re.escape(w).replace(r"\-", r"[-\s]")  # cross-section is also "cross section"
    return re.compile(rf"(?<![A-Za-z]){own}" if w[0].isascii() else own, re.I)


def wanted(words):
    """The words to look for: signs, question words and Korean endings taken off."""
    out = []
    for w in re.findall(r"[\w./×⁻−-]+", unicodedata.normalize("NFC", words).lower()):
        w = w.strip("-./")
        if len(w) > 2 or re.match(r"[a-z0-9]", w):
            w = re.sub(r"(?<=[a-z0-9가-힣])" + ENDINGS, "", w)
        if w and w not in ASKED and w not in out:
            out.append(w)
    return out


def spelled(want, texts):
    """The words as the texts have them: one that stands nowhere is looked for under the term's other names, then without its hyphen."""
    there = lambda w: any(word(w).search(t) for t in texts)  # noqa: E731
    out = []
    for w in want:
        if there(w):
            out.append(w)
            continue
        term = next((x for x in terms() if w in names(x["second"], x["also"])), None)
        out += [n for n in names(term["term"], term["second"]) if there(n)][:1] if term else [x for x in w.split("-") if x and there(x)] if "-" in w else []
    return list(dict.fromkeys(out))


def show_terms(match=None):
    n = 0
    for x in terms():
        if match is None or any(m in names(x["term"], x["second"], x["also"]) for m in match):
            n += 1
            print(f"{x['term']}" + (f" ({x['second']})" if x["second"] else "") + f": {x[READ] or x['en']}\n    {x['at']}")
    return n


@functools.lru_cache(None)
def withdrawn():
    """[(what is not said any more, what holds now, line)] of the table in the guide under "… not be said any more"."""
    text = Text(ROOT / GUIDE, counted=False)
    h = next((h for h in text.headings if "not be said any more" in h["words"].lower()), None)
    return [(c[0], c[1], n) for n, c in rows_of(text.raw) if h and h["line"] < n <= h["end"] and len(c) >= 2]


def warn(fits):
    """Says first when what is asked for is a sentence that was withdrawn."""
    hits = [x for x in withdrawn() if fits(x[0])]
    for old, now, n in hits[:3]:
        print(f"WITHDRAWN  {plain(old)}\n    holds now: {plain(now)}\n    {GUIDE}:{n}\n")


def search(words, out):
    """The sections that hold more than half of the words: first those that hold all of them, and those that have them in the title."""
    pages = all_pages()
    whole = {id(t): t.raw for p in pages for t in p.texts()}
    first = wanted(words)
    want = spelled(first, whole.values()) or first
    warn(lambda old: len(want) > 1 and all(word(w).search(old) for w in want))
    if show_terms({*first, *want, " ".join(first), " ".join(want)}):
        print()
    want = [w for w in want if any(word(w).search(t) for t in whole.values())]
    hits, notes = [], []
    for rank, page in enumerate(pages if want else ()):
        best = {}
        for t in page.texts():
            for h in t.headings:
                body = "\n".join(t.lines[h["line"] - 1:h["next"]])
                has = [w for w in want if word(w).search(body)]
                if len(has) * 2 < len(want) or not has:
                    continue
                here = h if t is page.en else page.back(h)
                aside = re.match(r"context|맥락|conditions|references|sources|참고", h["id"])  # no explanation stands there
                score = (60 * len(has) + 40 * sum(bool(word(w).search(h["words"])) for w in want)) / len(want) + min(12, 3 * min(len(word(w).findall(body)) for w in has))
                score += (10 if " ".join(want) in body.lower() else 0) - (25 if aside else 0) - (15 if h["next"] - h["line"] < 3 else 0) - rank / 10
                if here and score > best.get(here["line"], (0,))[0]:
                    best[here["line"]] = (score, page, here, t, h, has)
        found = sorted(best.values(), key=lambda x: -x[0])[:3]
        if page.kind in ("note", "survey"):
            notes += found[:1]
        else:
            hits += found
    for name, xs in (("", hits), ("In the notes on papers:", notes)):
        xs.sort(key=lambda x: -x[0])
        xs = ([x for x in xs if len(x[5]) * 2 > len(want)] or xs)[:10 if not name else 6]  # half of the words only where there is no better place
        if xs and name:
            print(f"\n{name}")
        for _, page, here, t, h, has in xs:
            print(f"{page.address}  {name_of(page)}  section {spell(here, page)}" + ("" if len(has) == len(want) else f"   (only: {', '.join(has)})"))
            print(f"    {rel(t.path)}:{h['line']}-{h['next']}")
            lines = [x for x in t.lines[h["line"]:h["next"]] if x.strip() and not re.match(r"\s*(!\[|\$\$|\|[\s:|-]+$)|.*\\label\{(?!.*\$)", x)]  # no picture, no formula alone
            line = max(lines, key=lambda x: sum(bool(word(w).search(x)) for w in has), default="")
            at = [m.start() for m in (word(w).search(line) for w in has) if m]
            if at:  # else the words stand in the heading only
                a = max(0, min(at) - 60)
                print("    " + ("… " if a else "") + line[a:a + 200].strip() + (" …" if len(line) > a + 200 else ""))
    if not hits and not notes:
        print("No text of the site holds these words. Try the other language, or: git grep -il '<word>'")
        return 1
    return 0


# ---------- numbers ----------
UP = str.maketrans("⁻⁰¹²³⁴⁵⁶⁷⁸⁹−", "-0123456789-")
NUMBER = re.compile(r"\d[\d,]*(?:\.\d+)?(?:\s?×\s?10[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+|e-?\d+)?")
ROW = r"[A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9.]+)+"  # an id of the ledger: rod-lost


def value(t):
    """3.28×10⁻³, 3.28e-3, 0.00328 and 1,917 as a number, or None."""
    t = re.sub(r"[×x*]10\^?\{?(-?\d+)\}?$", r"e\1", t.strip().translate(UP).replace(",", "").replace(" ", ""))
    try:
        return float(re.sub(r"[^\d.]+$", "", t))
    except ValueError:
        return None


def digits(t):
    """How many digits a number gives: 3 for 3.28×10⁻³, 0.0328 and 328."""
    return len(re.sub(r"^0+", "", re.sub(r"\D", "", re.split(r"[e×x]", t.translate(UP))[0])))


def rounds(t, v):
    """Whether the number t, as it is written, is v rounded to its digits (5.3 % is 0.053 too)."""
    want = value(t)
    if want is None or v is None:
        return False
    unit = 10.0 ** (math.floor(math.log10(abs(want))) - max(digits(t), 1) + 1) if want else 1
    return any(abs(v * k - want) <= 0.51 * unit for k in ((1, 100) if t.rstrip().endswith("%") else (1,)))


def show_row(ident):
    r = next((r for r in table(LEDGER) if r["id"] == ident), None)
    if not r:
        return None
    print(f"{r['id']} = {r['value']}\n{r['says']}\nresult file  {r['source']}\nledger       {LEDGER}" + (f"\nused in      {r['used']}" if r.get("used") else ""))
    return 0


def show_mark(code):
    """A mark by its code, and the rows of tables in the guide that begin with it."""
    r = next((r for r in table(MARKS) if r["mark"] == code), None)
    if r:
        print(f"mark {code}: {r['asked']}\n    verdict  {r['verdict']}\n    found    {r['found'] or '(nothing yet)'}\n    file     {r['file'] or '(none yet)'}\n    plan     {r['plan']}")
    rows = [f"  {GUIDE}:{n}: {' | '.join(c)[:400]}" for n, c in rows_of(read(ROOT / GUIDE)) if code in re.split(r"[\s(),/]+", c[0].strip("*"))]
    if rows:
        print("rows of the guide that begin with it:\n" + "\n".join(rows))
    return 0 if r or rows else None


def show_number(words):
    if value(words) is None:
        print(f"{words!r} is no number")
        return 2
    exact = lambda t: rounds(words, value(t)) and digits(t) >= digits(words)  # noqa: E731
    warn(lambda old: digits(words) > 1 and any(exact(m[0]) for m in NUMBER.finditer(old)))
    hit = [r for r in table(LEDGER) if rounds(words, value(r["value"]))]
    print(f"In {LEDGER}: {len(hit)}")
    for r in hit[:12]:
        print(f"  {r['id']} = {r['value']}: {r['says']}\n      from {r['source']}" + (f"; used in {r['used']}" if r.get("used") else ""))
    print("\nIn the texts:")
    n = 0
    for page in all_pages():
        t = page.shown
        for i, line in enumerate(t.lines, 1):
            at = next((m.start() for m in NUMBER.finditer(line) if exact(m[0])), None) if n < 15 else None
            if at is not None:
                h, n = t.section_at(i), n + 1
                print(f"  {page.address}  section {(h['num'] + ' ' + h['words']).strip() if h else '(head)'}  {rel(t.path)}:{i}\n      {'… ' if at > 90 else ''}{line[max(0, at - 90):at + 130].strip()}")
    if not n:
        print("  nowhere in this form. A drawing may show it with fewer digits: numbers inside pictures are not searched.")
    return 0 if hit or n else 1


# ---------- from a line back to the site; is everything there ----------
def show_file(name, line):
    f = (ROOT / name).resolve()
    if not f.is_file() or ROOT not in f.parents:
        return None
    page = page_at(re.sub(rf"\.{SECOND}\.md$", ".md", rel(f)))
    if not page:
        print(f"{rel(f)}: not a page of the site by itself (one may link to it)")
        return 0
    t = next(t for t in page.texts() if t.path == f)
    h = t.section_at(line) if line else None
    print(f"{name_of(page)}\naddress  {page.address}\nsection  {(h['num'] + ' ' + h['words']).strip() if h else 'the whole text'}")
    print("\n".join(f"Catch up {x}" for x in leads_to(page, h if t is page.en or not h else page.back(h))[:8]))
    return 0


def leads(address):
    """Whether an address of the site leads somewhere."""
    a = unquote(address).rstrip(".,;:)")
    tab, _, rest = a.lstrip("#").partition("/")
    parts = [p for p in rest.split("/") if p]
    if "<" in a or (tab in TABS and not parts):
        return True
    if tab == "catchup":
        groups = {g.get("id") for k in ("path", "topics", "ways") for g in study().get(k, [])}
        return parts[0] in items() or parts[0] in groups
    if tab in ("reports", "refs") and parts[0] in ("runs", "papers", "surveys") and len(parts) == 1 or tab == "reports" and parts[0] == "runs":
        return True
    return page_of(a) is not None if tab in ("reports", "theory", "refs", "doc") else tab in TABS


def anchors(path):
    """The addresses of all headings of a Markdown file, as GitHub gives them."""
    ids = set()
    for m in Text(path, counted=False).heads_raw():
        base, n = slug(m[2]), 0
        while (f"{base}-{n}" if n else base) in ids:
            n += 1
        ids.add(f"{base}-{n}" if n else base)
    return ids


def check(files):
    """What does not hold: a link or its heading, an address of the site, a path or a command in code marks, a number beside a row of the ledger."""
    bad, rows, top = [], {r["id"]: r for r in table(LEDGER)}, {p.name for p in ROOT.iterdir() if p.is_dir()}
    for f in (Path(f).resolve() for f in files):
        for n, line in enumerate(read(f).splitlines(), 1):
            say = lambda what, f=f, n=n: bad.append(f"{rel(f)}:{n}: {what}")  # noqa: E731
            for num, href in re.findall(r"(?:\[(\d+(?:\.\d+)?) [^\]\[]*)?\]\(([^)\s]+)\)", line):
                if re.match(r"[a-z]+:", href):
                    continue
                path, _, anchor = href.partition("#")
                if href.startswith("#") and (href[1:].split("/")[0] in {*TABS, "doc"}):
                    if not leads(href):
                        say(f"no place {href} on the site")
                    continue
                to = (f.parent / unquote(path)).resolve() if path else f
                if not to.exists():
                    say(f"no file {path}")
                elif anchor and to.suffix == ".md" and unquote(anchor) not in anchors(to):
                    say(f"no heading #{unquote(anchor)} in {rel(to)}")
                elif anchor and num and page_at(rel(to)):  # [3.1 The sleeve](…#the-sleeve): the number that the page gives this heading
                    h = next((h for h in page_at(rel(to)).en.headings if h["id"] == unquote(anchor)), None)
                    if h and h["num"] and h["num"] != num:
                        say(f"section {num} is {h['num']} now: {h['words']}")
            for code in re.findall(r"`([^`]+)`", line):
                for a in re.findall(r"#(?:" + "|".join([*TABS, "doc"]) + r")(?:/[^\s'\"`,;)]+)?", code):
                    if not leads(a):
                        say(f"no place {a} on the site")
                if re.fullmatch(r"[\w.-]+/[\w./-]+", code) and code.split("/")[0] in top and not (ROOT / code).exists():
                    say(f"no path {code}")
            for m in re.finditer(r"((?:−|-)?\d[\d,]*(?:\.\d+)?(?:×10[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+|e-?\d+)?)?( ?%)?(?: [^\s\d\[\]|]{1,8})? ?\[(" + ROW + r")\](?!\()", line):
                if m[3] not in rows:
                    say(f"no row {m[3]} in the ledger")
                elif m[1] and not rounds(m[1] + (m[2] or ""), value(rows[m[3]]["value"])):
                    say(f"{m[1]}{m[2] or ''} stands beside {m[3]}, the ledger has {rows[m[3]]['value']}")
    return bad


def numbers():
    """What this program counts in every report and chapter, as JSON for compare-with-page.mjs."""
    out = []
    for page in all_pages():
        for t in page.texts() if page.kind in ("report", "theory") else ():
            out.append({"file": rel(t.path), "label": page.label, "section": page.address.split("/")[1] if page.kind == "theory" else "",
                        "ids": [h["id"] for h in t.headings] if t is page.en or page.kind == "report" else None,  # a translated chapter keeps the English addresses
                        "sections": [h["num"] for h in t.headings], "equations": [x["num"] for x in t.equations], "figures": [[x["num"], unquote(x["src"]).rsplit("/", 1)[-1]] for x in t.figures]})
    print(json.dumps(out, ensure_ascii=False))
    return 0


# ---------- the command line ----------
def show(address, out, section=None, eq=None, figure=None):
    a = re.sub(r"^https?://[^/]+", "", unquote(address.strip()))
    if re.match(r"/?theory/", a):  # the reader: /theory/<section>/<chapter>#<heading>, #eq-H1.3, #fig-H1.1
        a, _, at = a.partition("#")
        eq, figure, section = eq or (at[3:] if at.startswith("eq-") else None), figure or (at[4:] if at.startswith("fig-") else None), section or (at if at and not re.match("eq-|fig-", at) else None)
        a = "#" + a.strip("/")
    a = "#" + a.partition("#")[2] if "#" in a else a
    page = page_of(a)
    if page:
        return show_page(page, out, section or (a.split("#")[2] if a.count("#") > 1 else None), eq, figure)
    tab, _, rest = a.lstrip("#").partition("/")
    if tab == "catchup" and rest:
        got = show_item(rest.split("/")[0], out, section, eq, figure)
        if got is not None:
            return got
        g = next((g for k in ("path", "topics", "ways") for g in study().get(k, []) if g.get("id") == rest), None)
        if g:
            print(f"Catch up: {said(g)}\n" + "\n".join(f"  {said(items().get(x.get('as') or x.get('id'), x))}  #catchup/{x.get('as') or x.get('id')}" for x in g.get("items", [])))
            return 0
    elif tab in TABS and leads(a):
        print(TABS[tab])
        return show_path() if tab == "catchup" else 0
    print(f"No place {address!r} on the site. The tabs: {', '.join('#' + t for t in TABS)}. Catch up as a list: --path. Words: where.py '<words>'.")
    return 1


def called(label, out):
    """H1.3 may be an equation, a figure or a section of a chapter: all of them, and the whole place when it is only one."""
    m = re.fullmatch(r"([A-Za-z]\d+)\.(\d+(?:\.\d+)*[a-z]?)", label)
    page = page_of(f"#theory/{m[1]}") if m else None
    if not page:
        return None
    full = f"{page.label}.{m[2]}"
    found = [("eq", x["num"], x) for x in page.en.equations if x["num"] == full] + [("figure", x["num"], x) for x in page.en.figures if x["num"] == full]
    found += [("section", h["num"] or h["words"], h) for h in page.en.headings if h["num"] in (full, m[2]) or full in h["words"]]
    if len(found) == 1:
        return show_page(page, out, **{found[0][0]: found[0][1]})
    print(f"{name_of(page)}\naddress  {page.address}")
    print("\n".join(f"{k} {n}  {rel(page.en.path)}:{x['line']}  --{k} '{n}'\n    {' '.join((x.get('text') or x['words']).split())[:160]}" for k, n, x in found) or f"nothing in this chapter is called {full}")
    return 0 if found else 1


ASK = ((r"(?:식|수식|equation|eq|formula)\.?\s*\(?([A-Z]?[\d.]+[a-z]?)\)?", "eq"), (r"(?:그림|figure|fig)\.?\s*([A-Z]?[\d.]+)", "figure"), (r"(?:section|§)?\s*([\d.]+)\s*절?", "section"))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("place", nargs="*", help="an address, a report, a chapter, an item, file:line, or words")
    for k in ("--section", "--eq", "--figure", "--number"):
        ap.add_argument(k)
    ap.add_argument("--lang", choices=("en", SECOND, "both"), default=READ)
    ap.add_argument("--lines", type=int, default=60)
    for k in ("--all", "--path", "--terms", "--numbers"):
        ap.add_argument(k, action="store_true")
    ap.add_argument("--check", nargs="*", metavar="FILE", help="without a file: the guide itself")
    a = ap.parse_args(argv)
    out = Out(a.lang, 10 ** 9 if a.all else a.lines)
    if a.check is not None:
        bad = check(a.check or [ROOT / GUIDE])
        print("\n".join(bad) or "every link, address, path and number of the ledger holds")
        return 1 if bad else 0
    if a.number:
        return show_number(a.number)
    if a.terms:
        return 0 if show_terms() else 1
    if a.path:
        return show_path(a.all)
    if a.numbers:
        return numbers()
    if not a.place:
        ap.print_help()
        return 2
    first, more = a.place[0].strip(), " ".join(a.place[1:]).strip()
    alone = next((k for w, k in ASK[:2] if re.fullmatch(w, " ".join(a.place).strip(), re.I)), None)
    if alone:  # "figure 3" and no text named: every report that has one
        num = re.search(r"[A-Z]?\d[\d.]*[a-z]?", " ".join(a.place))[0]
        hits = [(p, x) for p in all_pages() if p.kind == "report" for x in p.pair("figures" if alone == "figure" else "equations", num).values() if x]
        print(f"No text was named. {alone} {num} stands in" if hits else f"No report has {alone} {num}")
        print("\n".join(dict.fromkeys(f"  {p.address}  {' '.join(x['text'].split())[:140]}" for p, x in hits)))
        return 0 if hits else 1
    for w, k in ASK:
        m = re.fullmatch(w, more, re.I) if more else None
        if m and not getattr(a, k):
            setattr(a, k, m[1].rstrip("."))
            more = ""
    how = {"section": a.section, "eq": a.eq, "figure": a.figure}
    if not more:
        if re.match(r"https?://|#|/theory/", first):
            return show(first, out, **how)
        for known, address in ((first.upper() in chapters(), f"#theory/{first}"), (folder_of(first), f"#reports/{first}"), (first in items(), f"#catchup/{first}"), ((ROOT / NOTES / f"{first}.md").is_file(), f"#refs/papers/{first}")):
            if known:
                return show(address, out, **how)
        m = re.fullmatch(r"([\w./-]+\.\w+)(?::(\d+)(?:-\d+)?)?", first)
        for got in (lambda: called(first, out), lambda: show_file(m[1], int(m[2] or 0)) if m else None, lambda: show_row(first.strip("[]")), lambda: show_mark(first)):
            code = got()
            if code is not None:
                return code
        if value(first) is not None and re.match(r"[\d.]", first):
            return show_number(first)
    return search(" ".join(a.place), out)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except BrokenPipeError:
        sys.exit(0)
