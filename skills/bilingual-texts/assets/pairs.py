#!/usr/bin/env python3
"""Two files, one text: x.md (the original, English) and x.ko.md (the same text in the second language) beside it.

A site that shows a text in the reader's language promises that both say the same, that an address opens the same section in both,
and that a change of the language keeps the reader's place. This file checks what a script can check of that promise.

    python3 pairs.py                     every pair that pairs.json names; exit 1 if one does not match
    python3 pairs.py --missing           also list the texts without a second version (information, never a failure)
    python3 pairs.py --root ../site --config ../site/pairs.json

A build script imports the parts it needs:

    from pairs import check_all, sections_of, merge_sections, plain_heads

pairs.json, beside the repository's README (all paths from there):

    {"second": "ko",
     "pairs": [{"kind": "whole",    "files": ["references/notes/*.md"], "skip": ["README.md"]},
               {"kind": "sections", "files": ["theory/*/*.md"]},
               {"kind": "report",   "files": ["report/*/report.md"]},
               {"kind": "lines",    "files": ["references/README.md"]},
               {"kind": "rows",     "files": ["references/papers.csv"], "key": ["doi", "title"], "text": "note", "same": ["\\\\((?:un)?verified\\\\)$"]}],
     "never": {"a path of somebody's computer": "/Users/|/home/|/mnt/|/tmp/"}}

Kinds (references/pairs.md says why each one is as strict as it is):
    whole      a full translation: heading levels, table rows, list items, links and every number are the same
    sections   some sections of a long text: each one there has its English section, same level, pictures and equation numbers
    report     a full translation of a text with pictures and formulas: date, headings, pictures, equation labels and numbers
    lines      a long page of links and tables that changes often: line for line
    rows       one line of text per row of a table (x.csv and x.ko.csv)

Standard library only. Python 3.9 or later."""
import argparse
import collections
import csv
import fnmatch
import json
import pathlib
import re
import sys

# What the script has to know about a second language. Another one gets a row of its own; without a row only the
# "hardly any …" and large-number rules are left out.
LANGUAGES = {
    "ko": {
        "name": "Korean",
        "letters": re.compile(r"[\uac00-\ud7a3]"),
        "least": 80,  # fewer letters than this in a whole text: somebody saved the English one under the other name
        "big": {"백만": 1e6, "만": 1e4, "억": 1e8},
        # 만 is also a particle ("only"): it is ten thousand only in front of what is counted
        "counted": r"(?= ?(?:개|회|번|배|명|원|년|시간|cycle|page|pixel))",
    },
}
BIG = {"thousand": 1e3, "k": 1e3, "million": 1e6, "billion": 1e9}

HEAD_EN = re.compile(r"^(#{1,6}[ \t].*?)[ \t]*<!--[ \t]*(.+?)[ \t]*-->[ \t]*$", re.M)  # "## 핵심 결과 <!-- Key results -->"
FENCE = re.compile(r"^(```|~~~).*?^\1", re.M | re.S)
HEAD23 = re.compile(r"^(#{2,3})[ \t]+(.+?)[ \t]*$", re.M)
LINK_TO = re.compile(r"\]\(([^)]+)\)")
PICTURE = re.compile(r"!\[(?:[^\[\]]|\[[^\]]*\])*\]\(\s*<?([^)\s>]+)")  # its words may hold brackets: "rod A [3]"
SMALL_DIGITS = str.maketrans("⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉", "01234567890123456789")

# Never in a text that a site shows. What members paste themselves goes through the same list on the server.
PRIVATE = {
    "an email address": re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+"),
    "a phone number": re.compile(r"(?<![\d.-])(?:\+82[- ]?|0)1[016789][-. ]?\d{3,4}[-. ]?\d{4}(?![\d-])"),
    "a key": re.compile(r"\bsk-[\w-]{16,}|\bgh[pousr]_\w{20,}|\bgithub_pa[t]_\w{20,}|\bAIza[\w-]{30,}|\bAKIA[A-Z0-9]{12,}|\bxox[abprs]-[\w-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|\beyJ[\w-]{16,}\.[\w-]{10,}"),
}


def read(p):
    return p.read_text("utf-8-sig") if p.exists() else ""


def second_of(path, lang="ko"):
    """references/notes/x.md → references/notes/x.ko.md, whether it exists or not."""
    return path.with_name(f"{path.stem}.{lang}{path.suffix}")


def is_second(path, lang="ko"):
    return path.stem.endswith("." + lang)


# ---------- the parts of a text ----------

def plain_heads(md):
    """The text with the English names in its headings taken out: what the site shows."""
    return HEAD_EN.sub(r"\1", md)


def split_h1(md):
    """(title, md without that line): the first '# H1' line is the title."""
    lines = md.splitlines(keepends=True)
    for i, line in enumerate(lines):
        m = re.match(r"^#\s+(.+)$", line.strip())
        if m:
            return plain_heads("# " + m.group(1))[2:].strip(), "".join(lines[:i] + lines[i + 1:])
    return "", md


def section_key(text):
    """What a section is found by in the other language: its number ("3.1 …" → 3.1, "Worked example H3.11 — …" → H3.11),
    or its own words when it has none ("Key results"). A heading that names the English one in a comment goes by that."""
    m = re.search(r"<!--[ \t]*(.+?)[ \t]*-->$", text)
    text = m.group(1) if m else text
    m = re.match(r"(\d+(?:\.\d+)*)\.?\s", text) or re.search(r"\b([A-Z]\d+\.\d+)\b", text)
    return m.group(1) if m else text.lower()


def sections_of(md):
    """The text cut at every ## and ### heading (not inside code): [{"key", "level", "text"}]. The first one, key "", is the
    introduction before the first heading."""
    plain = FENCE.sub(lambda m: re.sub(r"[^\n]", " ", m.group(0)), md)
    heads = list(HEAD23.finditer(plain))
    ends = [h.start() for h in heads] + [len(md)]
    return [{"key": "", "level": 0, "text": md[:ends[0]]}] + [
        {"key": section_key(h.group(2)), "level": len(h.group(1)), "text": plain_heads(md[h.start():ends[i + 1]])} for i, h in enumerate(heads)]


def merge_sections(en_md, ko_md):
    """The English text with the translated sections put in their place, as the site shows it while it is in the second language:
    {"title", "md", "ko", "list"}. ko: the numbers of the translated sections, 0 the introduction, 1 the first heading, …
    list: the same for the reader, [section number or translated heading, heading number]; a ## whose ### are all translated
    stands for all of them."""
    title, md = split_h1(ko_md)
    ko = {x["key"]: x["text"] for x in sections_of(md) if x["text"].strip()}
    en = sections_of(split_h1(en_md)[1])
    have = [n for n, x in enumerate(en) if x["key"] in ko]
    text = "".join(ko[x["key"]].rstrip() + "\n\n" if n in have else x["text"] for n, x in enumerate(en))
    show, whole = [], False
    for n, x in enumerate(en[1:], 1):
        if x["level"] == 2:
            subs = []
            for m in range(n + 1, len(en)):
                if en[m]["level"] == 2:
                    break
                subs.append(m)
            whole = n in have and all(m in have for m in subs)
        if n in have and (x["level"] == 2 or not whole):
            show.append([x["key"] if re.fullmatch(r"[A-Z]?\d+(?:\.\d+)*", x["key"]) else ko[x["key"]].split("\n")[0].lstrip("# "), n])
    return {"title": title, "md": text, "ko": have, "list": show}


def numbers_of(md, lang="ko"):
    """Every number of a text and how often it is there, without the ones in addresses. A large number is the same in both
    languages: 100,000 = 100 thousand = 100k = 10만 개."""
    s = re.sub(r"\]\([^)]*\)|https?://\S+", "]", md)
    s = re.sub(r"(?<=\d),(?=\d{3}(?!\d))", "", s)
    s = s.replace("half a million", "500000")
    own = LANGUAGES.get(lang, {})
    if lang == "ko":
        s = re.sub(r"(\d+)억 (\d+)만" + own["counted"], lambda m: str(int(m[1]) * 10**8 + int(m[2]) * 10**4), s)
        s = re.sub(r"(\d+(?:\.\d+)?)(?:(백만)|(만|억)" + own["counted"] + ")", lambda m: str(round(float(m[1]) * own["big"][m[2] or m[3]])), s)
    s = re.sub(r"(\d+(?:\.\d+)?)(?:([kK])(?![A-Za-z/])| ?(thousand|million|billion)(?![A-Za-z]))",
               lambda m: str(round(float(m[1]) * BIG[(m[2] or m[3]).lower()])), s)
    return collections.Counter(re.findall(r"\d+(?:[.,]\d+)*", s.translate(SMALL_DIGITS)))


def bold_line(md):
    """The first line that is bold from end to end: the text in one sentence, which lists show."""
    m = re.search(r"^\*\*((?:(?!\*\*).)+)\*\*\s*$", md, re.M)
    return m.group(1).strip() if m else ""


def shape(md, lang="ko"):
    """What a text has in common with its translation. Links in any order; every number counted."""
    return {"heading levels": [len(x) for x in re.findall(r"^(#+) ", md, re.M)], "table rows": len(re.findall(r"^\|", md, re.M)),
            "list items": len(re.findall(r"^\s*(?:[-*]|\d+\.) ", md, re.M)), "links": sorted(LINK_TO.findall(md)), "numbers": numbers_of(md, lang)}


def drawn(md, lang="ko"):
    """What must be the same in a text with pictures and formulas, in order. figures/x.ko.svg is figures/x.svg with other words."""
    md = FENCE.sub("", md)
    return {"headings": re.findall(r"^(#{2,6})\s", md, re.M),
            "pictures": [re.sub(rf"\.{lang}(?=\.\w+$)", "", x) for x in PICTURE.findall(md)],
            "equation labels": re.findall(r"\\label\s*\{([^{}]*)\}", md),
            "equation numbers": re.findall(r"\\tag\*?\s*\{([^{}]*)\}", md)}


def private_values(text, never=None):
    """[(what it is, the value)] of what may not be in a text. never: {"what it is": "regular expression"} of the project."""
    rx = {**PRIVATE, **{k: re.compile(v) for k, v in (never or {}).items()}}
    return [(what, m.group(0)) for what, r in rx.items() for m in r.finditer(text)]


def lost_pictures(path, md):
    """The pictures of a text that are not in the repository."""
    return [f"{src}: no such picture" for src in PICTURE.findall(md) if not re.match(r"[a-z]+:|/", src, re.I) and not (path.parent / src).exists()]


# ---------- one pair ----------

def check_whole(en, raw, lang="ko"):
    """Why a text is not the English one in the other language, or []. The site keeps the reader's place and the addresses of the
    sections by position, so both must have the same headings; nothing may be added, left out or get another number."""
    own, ko, out = LANGUAGES.get(lang, {}), plain_heads(raw), []
    name = own.get("name", lang)
    a, b = shape(en, lang), shape(ko, lang)
    for what in ("heading levels", "table rows", "list items"):
        if a[what] != b[what]:
            x, y = (len(v[what]) if isinstance(v[what], list) else v[what] for v in (a, b))
            out.append(f"{what}: {x} in English, {y} in {name}" + (", in another order" if x == y else ""))
    if a["links"] != b["links"]:
        out.append("links differ")
    lost, new = a["numbers"] - b["numbers"], b["numbers"] - a["numbers"]
    if lost or new:
        out.append("numbers differ: " + ", ".join([f"only in English {', '.join(sorted(lost.elements()))}"] * bool(lost)
                                                  + [f"only in {name} {', '.join(sorted(new.elements()))}"] * bool(new)))
    if own and len(own["letters"].findall(re.sub(r"\]\([^)]*\)", "]", ko))) < own["least"]:
        out.append(f"hardly any {name}")
    if not split_h1(ko)[0]:
        out.append("no # title")
    if bold_line(en) and not bold_line(ko):
        out.append("the line in bold is missing")
    # a heading that names its English one in a comment stands where that one stands
    if a["heading levels"] == b["heading levels"]:
        for x, y in zip(re.findall(r"^#+ .*", en, re.M), re.findall(r"^#+ .*", raw, re.M)):
            m = HEAD_EN.match(y)
            if m and m.group(2).lower() != x.lstrip("#").strip().lower():
                out.append(f'heading "{m.group(2)}" stands where the English one is "{x.lstrip("#").strip()}"')
    return out


def check_sections(en, raw, lang="ko"):
    """Every translated section has its English section, with the same level, pictures, equation numbers and labels. A section
    that is not translated is no fault: the site shows the English one."""
    title, md = split_h1(raw)
    out = [] if title else ["no # title"]
    there, seen = {x["key"]: x for x in sections_of(split_h1(en)[1])}, set()
    for x in sections_of(md):
        name = f"section {x['key']}" if x["key"] else "the introduction"
        if not x["text"].strip():
            continue
        if x["key"] in seen:
            out.append(f"{name} twice")
        seen.add(x["key"])
        o = there.get(x["key"])
        if not o:
            out.append(f"{name} is not in the English text")
            continue
        if o["level"] != x["level"]:
            out.append(f"{name}: another heading level")
        a, b = drawn(o["text"], lang), drawn(x["text"], lang)
        out += [f"{name}: {what} differ" for what in ("pictures", "equation labels", "equation numbers") if a[what] != b[what]]
    return out


META = re.compile(r"^[-*]\s*(date|status|authors?)\s*:\s*(.*)$", re.I)


def report_head(md):
    """(title, {"date", "status", "authors"}, text): the H1, then the "- Date:" list right under it, with these English words in
    both languages."""
    title, md = split_h1(md)
    lines, meta, i = md.splitlines(), {}, 0
    while i < len(lines):
        m = META.match(lines[i].strip())
        if m:
            key = m.group(1).lower()
            meta["authors" if key == "author" else key] = m.group(2).strip()
        elif lines[i].strip():
            break
        i += 1
    return title, meta, "\n".join(lines[i:])


def check_report(en, raw, lang="ko"):
    """The same report: same date, headings, pictures and equation labels, so that the site can keep the reader's place when the
    language changes and a number means the same thing in both."""
    title, meta, md = report_head(raw)
    _, en_meta, en_md = report_head(en)
    out = [] if title else ["no # title"]
    if meta.get("date") != en_meta.get("date"):
        out.append(f"- Date: is not the date of the English report, {en_meta.get('date')}")
    here, there = drawn(plain_heads(md), lang), drawn(en_md, lang)
    for what in there:
        a, b = here[what], there[what]
        if a != b:
            n = next((i for i, (x, y) in enumerate(zip(a, b)) if x != y), min(len(a), len(b)))
            out.append(f"{what} differ: {len(a)} here, {len(b)} in English, first difference at number {n + 1}")
    return out


def check_lines(en, raw, lang="ko"):
    """Line for line, for a long page of links and tables: a new row is added in both files at the same line."""
    a, b = ({**shape(md, lang), "lines": len(md.splitlines()), "folds": md.count("<details")} for md in (en, raw))
    return [f"{what} differ from the English file" for what in ("lines", "heading levels", "table rows", "folds", "links") if a[what] != b[what]]


def check_rows(en_path, ko_path, key=("id",), text="note", same=()):
    """Every row of the second table is a row of the first, once, and the marks in its text (same: regular expressions) are equal.
    A row that is not translated is no fault: the list shows the English line."""
    def rows(p):
        with p.open(encoding="utf-8-sig", newline="") as fh:
            return [{k.strip(): (v or "").strip() for k, v in r.items() if k} for r in csv.DictReader(fh)]

    def name(r):
        return next((r[k].lower() for k in key if r.get(k)), "")

    there, out, seen = {name(r): r.get(text, "") for r in rows(en_path)}, [], set()
    for r in rows(ko_path):
        if not {*key, text} <= set(r):
            return [f"columns: {','.join([*key, text])}"]
        k = name(r)
        if k not in there:
            out.append(f"no such row: {k}")
        elif any(re.findall(x, r[text]) != re.findall(x, there[k]) for x in same):
            out.append(f"{k}: another mark than in the English row")
        if k in seen:
            out.append(f"{k}: listed twice")
        seen.add(k)
    return out


CHECK = {"whole": check_whole, "sections": check_sections, "report": check_report, "lines": check_lines}


# ---------- a repository ----------

def pairs_of(root, config):
    """[(kind, rule, English path, second path)] for every English file that the config names, whether the second one exists or not."""
    lang, out = config.get("second", "ko"), []
    for rule in config.get("pairs", []):
        for pattern in rule["files"]:
            for f in sorted(root.glob(pattern)):
                if f.is_file() and not is_second(f, lang) and not any(fnmatch.fnmatch(f.name, x) for x in rule.get("skip", [])):
                    out.append((rule["kind"], rule, f, second_of(f, lang)))
    return out


def orphans(root, config):
    """Second versions whose English file is gone or was renamed: the site would never show them."""
    lang, out = config.get("second", "ko"), []
    for rule in config.get("pairs", []):
        for pattern in rule["files"]:
            p = pathlib.PurePosixPath(pattern)
            for f in sorted(root.glob(str(p.with_name(f"{p.stem}.{lang}{p.suffix}")))):
                en = f.with_name(f.name[:-len(f".{lang}{f.suffix}")] + f.suffix)
                if not en.exists():
                    out.append(f"{f.relative_to(root).as_posix()} (no {en.name} beside it)")
    return out


def check_all(root, config):
    """Every sentence says which file and what is wrong; [] when every pair matches."""
    lang, never, out = config.get("second", "ko"), config.get("never"), orphans(root, config)
    for kind, rule, en, ko in pairs_of(root, config):
        if not ko.exists():
            continue
        rel = ko.relative_to(root).as_posix()
        if kind == "rows":
            out += [f"{rel} ({x})" for x in check_rows(en, ko, rule.get("key", ["id"]), rule.get("text", "note"), rule.get("same", []))]
        else:
            out += [f"{rel} ({x})" for x in CHECK[kind](read(en), read(ko), lang)]
            out += [f"{rel} ({x})" for x in lost_pictures(ko, read(ko))]
        out += [f"{rel} (holds {what})" for what, _ in private_values(read(ko), never)]  # never the value itself: this goes into a build log
    return out


def main():
    ap = argparse.ArgumentParser(description="Check that every text and its version in the second language are the same text.")
    ap.add_argument("--root", default=".", help="the repository (default: here)")
    ap.add_argument("--config", default="", help="default: <root>/pairs.json")
    ap.add_argument("--missing", action="store_true", help="also list the texts without a second version")
    a = ap.parse_args()
    root = pathlib.Path(a.root).resolve()
    f = pathlib.Path(a.config) if a.config else root / "pairs.json"
    if not f.exists():
        sys.exit(f"no {f}: write one (the head of pairs.py shows its form)")
    config = json.loads(f.read_text("utf-8"))
    unknown = {r["kind"] for r in config.get("pairs", [])} - {*CHECK, "rows"}
    if unknown:
        sys.exit(f"{f.name}: no such kind: {', '.join(sorted(unknown))}")
    found = pairs_of(root, config)
    count = collections.Counter()
    for kind, rule, en, ko in found:
        count[kind, "all"] += 1
        count[kind, "both"] += ko.exists()
    for kind in dict.fromkeys(k for k, *_ in found):
        print(f"{kind:9} {count[kind, 'both']} of {count[kind, 'all']} in both languages")
    if a.missing:
        for kind, rule, en, ko in found:
            if not ko.exists():
                print(f"  – {en.relative_to(root).as_posix()} ({kind}): English only")
    bad = check_all(root, config)
    for x in bad:
        print("✗ " + x)
    print(f"{len(bad)} problems" if bad else "✓ every pair matches")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
