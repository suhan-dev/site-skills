#!/usr/bin/env python3
"""Translate a long text in parts, so that what must not change cannot change.

    python3 translate.py split theory/heat/h1-heat-flow-in-a-rod.md      # → .translate/h1-…/en01.md, en02.md, …
    (write .translate/h1-…/ko01.md, ko02.md, …: one file per part, by a person or an assistant)
    python3 translate.py check h1-heat-flow-in-a-rod 1                   # what is missing or different, block by block
    python3 translate.py join  h1-heat-flow-in-a-rod                     # → theory/heat/h1-heat-flow-in-a-rod.ko.md
    python3 translate.py status

Display formulas, code blocks and <figure> blocks become markers in the parts (@@E1@@, with the content between <<< and >>> to
read). The translator writes the marker line only, and join puts the English block back, so no formula is ever typed again.
A section that the .ko.md already has is left out of the parts and stays as it is; --all takes every section.
Needs pairs.py beside it. Standard library only."""
import argparse
import collections
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from pairs import LANGUAGES, numbers_of, plain_heads, read, second_of, sections_of, split_h1  # noqa: E402

WORK = pathlib.Path(".translate")  # beside the texts, in .gitignore
MOST = 16500  # characters of English in one part
BIG = re.compile(r"^```.*?^```|^<figure.*?</figure>|^\$\$.*?\$\$[ \t]*$", re.M | re.S)
MARK = re.compile(r"@@E(\d+)@@")
C = collections.Counter


def write(p, text):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text, "utf-8")


def with_heads(md):
    """sections_of(), but the headings keep their English names in comments: these are what the site finds a section by."""
    raw = re.split(r"(?m)^(?=#{2,3}[ \t])", re.sub(r"(?ms)^(```|~~~).*?^\1", lambda m: m.group(0).replace("\n#", "\n\x00#"), md))
    out = sections_of(md)
    if len(raw) == len(out):
        for x, t in zip(out, raw):
            x["text"] = t.replace("\x00", "")
    return out


# ---------- split ----------

def split(path, lang, everything=False):
    text = read(path)
    if not text:
        sys.exit(f"no {path}")
    there = second_of(path, lang)
    done = set() if everything or not there.exists() else {x["key"] for x in sections_of(split_h1(read(there))[1]) if x["text"].strip()}
    parts, cur = [], ""
    title = re.search(r"(?m)^#\s+.+$", text)
    for x in sections_of(split_h1(text)[1]):
        if x["key"] in done or not x["text"].strip():
            continue
        body = x["text"]
        if x["key"] == "" and title:
            body = title.group(0) + "\n\n" + body.lstrip("\n")
        if cur and len(cur) + len(body) > MOST:
            parts.append(cur)
            cur = ""
        cur += body.rstrip() + "\n\n"
    if cur:
        parts.append(cur)
    d = WORK / path.stem
    for f in d.glob("en*.md") if d.exists() else []:
        f.unlink()
    for n, p in enumerate(parts, 1):
        big = []

        def mark(m):
            big.append(m.group(0).rstrip())
            return f"@@E{len(big)}@@\n<<<\n{big[-1]}\n>>>"
        write(d / f"en{n:02}.md", BIG.sub(mark, p))
        write(d / f"raw{n:02}.json", json.dumps({"text": p, "big": big}, ensure_ascii=False))
    write(d / "text.json", json.dumps({"path": path.as_posix()}))
    print(f"{path.stem}: {len(parts)} parts, {[len(p) for p in parts]} characters" + (f", {len(done)} sections are there already" if done else ""))


# ---------- check ----------

def blocks(md):
    """The blocks of a text: what stands between empty lines, a code block as one."""
    out, cur, code = [], [], False
    for line in md.split("\n"):
        if line.strip().startswith("```"):
            code = not code
        if not line.strip() and not code:
            if cur:
                out.append("\n".join(cur))
                cur = []
        else:
            cur.append(line)
    return out + (["\n".join(cur)] if cur else [])


def kind(b):
    s = b.strip()
    m = re.match(r"#+", s)
    return (f"heading {len(m.group())}" if m else "code" if s.startswith("```") else "table" if s.startswith("|") else "picture" if s.startswith("![")
            else "formula" if s.startswith("$$") else "numbered list" if re.match(r"\d+\. ", s) else "list" if re.match(r"[-*] ", s) else "paragraph")


def plain(b):
    return re.sub(r"\$[^$]*\$|`[^`]*`|\]\([^)]*\)", "", b)


SAME = (("links", lambda b, lang: C(re.findall(r"\]\(([^)\s]+)\)", b))),
        ("labels", lambda b, lang: C(re.findall(r"\\(?:label|eqref|ref)\{[^}]*\}", b))),
        ("code words", lambda b, lang: C(re.findall(r"`[^`]+`", b))),
        ("inline math", lambda b, lang: C(re.sub(r"\s+|\\text\{[^}]*\}|\\quad", "", m) for m in re.findall(r"\$\$.*?\$\$|\$[^$]+\$", b, re.S))),
        ("numbers", lambda b, lang: numbers_of(re.sub(r"`[^`]*`|\$\$.*?\$\$|\$[^$]+\$", "", b, flags=re.S), lang)))


def compare(en, ko, lang, words=None):
    """Remarks on a translated part, block by block: one paragraph of English is one paragraph of the translation. A remark is
    something to look at, not always a fault: a digit that the wording needs is one."""
    A, B, out, own = blocks(en), blocks(plain_heads(ko)), [], LANGUAGES.get(lang)
    if len(A) != len(B):
        out.append(f"{len(A)} blocks in English, {len(B)} here")
    for i, (a, b) in enumerate(zip(A, B), 1):
        o = []
        if kind(a) != kind(b):
            o.append(f"{kind(a)} in English, {kind(b)} here; the English one begins {a.strip()[:60]!r}")
        for name, f in SAME:
            lost, new = f(a, lang) - f(b, lang), f(b, lang) - f(a, lang)
            if lost:
                o.append(f"{name} missing: {', '.join(sorted(lost.elements()))}")
            if new:
                o.append(f"{name} only here: {', '.join(sorted(new.elements()))}")
        if [line.count("|") for line in a.split("\n") if line.strip().startswith("|")] != [line.count("|") for line in b.split("\n") if line.strip().startswith("|")]:
            o.append("the table has another shape")
        if kind(a) == "code" and a.strip() != b.strip():
            o.append("the code block differs")
        if own and kind(a) not in ("formula", "code") and len(re.findall("[A-Za-z]", plain(b))) > 90 and len(own["letters"].findall(plain(b))) < 10:
            o.append("not translated?")
        if kind(a) == "paragraph" and len(a) > 250 and len(b) < 0.28 * len(a):
            o.append(f"very short: {len(a)} characters in English, {len(b)} here")
        o += [f"word {w!r}: {better}" for w, better in (words or {}).items() if w in plain(b)]
        if "??" in b:
            o.append("a marker that the English part does not have")
        if o:
            out.append(f"block {i} [{b.strip()[:50]!r}]\n      " + "\n      ".join(o))
        if kind(a) != kind(b) and len(A) != len(B):
            out.append("stopped: from here on the blocks no longer belong together")
            break
    keys = [[(x["key"], x["level"]) for x in sections_of(split_h1(t)[1]) if x["text"].strip()] for t in (en, ko)]
    if keys[0] != keys[1]:
        out.append(f"headings differ: only in English {[k for k in keys[0] if k not in keys[1]]}, only here {[k for k in keys[1] if k not in keys[0]]}")
    return out


def part(name, n, lang):
    """(the English part, the translated one with its blocks put back, remarks on the markers)"""
    raw = json.loads(read(WORK / name / f"raw{n:02}.json"))
    used = []

    def put(m):
        i = int(m.group(1))
        used.append(i)
        return raw["big"][i - 1] if 0 < i <= len(raw["big"]) else "??"
    ko = MARK.sub(put, read(WORK / name / f"{lang}{n:02}.md"))
    want = list(range(1, len(raw["big"]) + 1))
    return raw["text"], ko.strip() + "\n", [] if used == want else [f"markers: {want} expected, {used} found"]


def numbers(name):
    return sorted(int(p.stem[2:]) for p in (WORK / name).glob("en*.md"))


def words_of(path):
    """--words: a JSON object {"word that does not belong here": "what to write"}: one wording in all texts."""
    return json.loads(read(pathlib.Path(path))) if path else {}


def tell(name, remarks):
    print(f"{name}: {len(remarks)} remarks")
    for r in remarks:
        print("  " + r)
    return len(remarks)


# ---------- join ----------

def join(name, lang, words):
    path = pathlib.Path(json.loads(read(WORK / name / "text.json"))["path"])
    out, remarks = second_of(path, lang), []
    en_title, en_md = split_h1(read(path))
    title, ko = "", {}
    if out.exists():
        old = read(out)
        title = next((line for line in old.split("\n") if line.startswith("# ")), "")
        ko = {x["key"]: x["text"] for x in with_heads(re.sub(r"(?m)\A#\s+.+\n", "", old, count=1))}
    for n in numbers(name):
        if not (WORK / name / f"{lang}{n:02}.md").exists():
            print(f"{name}: part {n} is not there yet, left out")
            continue
        _, text, e = part(name, n, lang)
        remarks += e
        m = re.search(r"(?m)^#\s+.+$", text)
        if m:
            title, text = m.group(0), text.replace(m.group(0), "", 1)
        ko.update({x["key"]: x["text"] for x in with_heads(text) if x["text"].strip()})
    en = [x for x in sections_of(en_md) if x["key"] in ko and ko[x["key"]].strip()]
    write(out, title + "\n\n" + "\n\n".join(ko[x["key"]].strip() for x in en) + "\n")
    remarks += compare("\n\n".join(x["text"].strip() for x in en), split_h1(read(out))[1], lang, words)
    print(f"{out.as_posix()}: {len(en)} of {sum(1 for x in sections_of(en_md) if x['text'].strip())} sections")
    return tell(name, remarks)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--lang", default="ko")
    ap.add_argument("--words", default="", help="JSON: words that do not belong in the translation and what to write instead")
    sub = ap.add_subparsers(dest="do", required=True)
    s = sub.add_parser("split")
    s.add_argument("path", type=pathlib.Path)
    s.add_argument("--all", action="store_true", help="every section, also those that are translated already")
    s = sub.add_parser("check")
    s.add_argument("name")
    s.add_argument("part", type=int)
    s = sub.add_parser("join")
    s.add_argument("name")
    sub.add_parser("status")
    a = ap.parse_args()
    if a.do == "split":
        return split(a.path, a.lang, a.all)
    if a.do == "check":
        en, ko, remarks = part(a.name, a.part, a.lang)
        return 1 if tell(f"{a.name}, part {a.part}", remarks + compare(en, ko, a.lang, words_of(a.words))) else 0
    if a.do == "join":
        return 1 if join(a.name, a.lang, words_of(a.words)) else 0
    for d in sorted(p for p in WORK.glob("*") if p.is_dir()):
        n = numbers(d.name)
        print(f"{d.name}: {sum((d / f'{a.lang}{i:02}.md').exists() for i in n)} of {len(n)} parts")
    return 0


if __name__ == "__main__":
    sys.exit(main())
