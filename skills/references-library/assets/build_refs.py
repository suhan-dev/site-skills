#!/usr/bin/env python3
"""Build step for the References tab: references/ → the files the page asks for. Standard library only.

    references/README.md                    link lists and text (the Overview part); README.ko.md, the same page in Korean
    references/papers.csv                   the reading list, one row per paper; papers.ko.csv, the notes column in Korean
    references/notes/<year>-<author>-<word>.md   one note per paper; <name>.ko.md beside it, the same note in Korean
    references/notes.csv                    what each note is about: file,topic,evidence,read,org
    references/surveys/<id>.md              a longer text over many papers; <id>.ko.md
    references/words.json                   topics, kinds of evidence, organisations, surveys (their order and their Korean names)

Put this file next to build.py and add it as steps (team-site-setup's skeleton writes dist/data/<name>.json for each):

    from build_refs import refs, refs_ko, texts, texts_ko, write_texts, check_refs
    STEPS = {"build": build_info, "refs": refs, "refs-ko": refs_ko, "notes": texts, "notes-ko": texts_ko}
    IMAGE_DIRS = [ROOT / "references"]     # images in references/README.md
    # in main(), after the steps:  write_texts(DIST / "data")     each text once more as a small file of its own
    # in check():  problems = check_refs(); print them and exit 1 if any

Or run it alone (the demo and the tests do this):

    python3 build_refs.py --root path/to/repo --out path/to/data     # refs.json, notes.json, notes/<id>.json, …
    python3 build_refs.py --root path/to/repo --check                # lint everything above, exit 1 on a problem

Why the texts are written twice: opening one note must not wait for all of them. notes.json (every text) is what the search
looks in, and what helps out when a small file does not come.

papers.csv columns: group,title,authors,year,venue,doi,url,read_by,note (the source site called "group" "step"; both
work). Rows without a title are skipped. Notes and surveys need pairs.py (skill bilingual-texts) beside this script; a
project with links and papers only does not.
"""
import argparse
import csv
import json
import pathlib
import re
import sys
import unicodedata
from urllib.parse import unquote

HERE = pathlib.Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parents[1] / "bilingual-texts" / "assets")]  # in a site: beside this file; in this library: the skill
COLUMNS = ["group", "title", "authors", "year", "venue", "doi", "url", "read_by", "note"]
LINK = re.compile(r"^[-*]\s+\[(.+?)\]\((\S+?)\)\s*(?:[—–-]\s*(.*))?$")
DOI = re.compile(r"^10\.\d{4,9}/\S+$")
MARK = re.compile(r"\s*\((?:un)?verified\)\s*$")
NOTE_FILE = re.compile(r"^\d{4}(?:-\d{4})?-[a-z0-9][a-z0-9-]*\.md$")
READ = ["full text", "part", "abstract"]  # how far a paper was read, unless words.json has other words
OTHER = "Other"


def pairs():
    """The module that takes a text apart and compares two languages. Only notes and surveys ask for it."""
    try:
        import pairs as p
    except ModuleNotFoundError:
        sys.exit("references/ has notes: copy pairs.py from the skill bilingual-texts beside build_refs.py")
    return p


def nfc(s):
    return unicodedata.normalize("NFC", s)


def read(p):
    return p.read_text("utf-8-sig") if p.exists() else ""


def rows(root, name):
    f = pathlib.Path(root) / "references" / name
    if not f.exists():
        return []
    with f.open(encoding="utf-8-sig", newline="") as fh:
        return [{k.strip(): (v or "").strip() for k, v in row.items() if k} for row in csv.DictReader(fh)]


def papers(root=HERE):
    """The rows of papers.csv as they are."""
    return [r for r in rows(root, "papers.csv") if r.get("title")]


def words(root=HERE):
    """The words of notes.csv: {"topics": [{"en", "ko"}], "evidence": {id: {"en", "ko"}}, "read", "orgs", "surveys", "never"}.
    With the skill research-graph, topics, evidence and read stand in research/map/config.json, and words.json leaves them out:
    one list, not two that drift apart."""
    root = pathlib.Path(root)
    own = json.loads(read(root / "references" / "words.json") or "{}")
    graph = json.loads(read(root / "research" / "map" / "config.json") or "{}")
    both = {k: own.get(k) or graph.get(k) for k in ("topics", "evidence", "read")}
    return {"topics": both["topics"] or [], "evidence": both["evidence"] or {}, "read": both["read"] or READ,
            "orgs": own.get("orgs", []), "surveys": own.get("surveys", []), "never": own.get("never", {}),
            "differ": [k for k in both if own.get(k) and graph.get(k) and own[k] != graph[k]]}


def md_files(root, part):
    """The English texts of references/<part>, by name: of two notes on one paper the one with the shorter name opens first. <name>.ko.md beside one is its Korean version, not a text of its own;
    README.md and _template.md are for the person who writes."""
    d = pathlib.Path(root) / "references" / part
    return sorted((f for f in d.glob("*.md") if f.stem.lower() != "readme" and f.name[0] != "_" and not f.name.endswith(".ko.md")), key=lambda f: f.stem) if d.exists() else []


def survey_files(root, w):
    """In the order of words.json, then by name."""
    order = {s["id"]: i for i, s in enumerate(w["surveys"])}
    return sorted(md_files(root, "surveys"), key=lambda f: (order.get(f.stem, len(order)), f.stem))


def note_head(md):
    """(title, {authors, venue, year, doi, url}, text): the H1, then "Authors · Venue · Year · [DOI …](…)" right under it."""
    title, md = pairs().split_h1(md)
    md = md.lstrip("\n")
    line, _, rest = md.partition("\n")
    parts = [p.strip() for p in line.split(" · ")]
    at = next((i for i, p in enumerate(parts) if re.fullmatch(r"\d{4}(?:[–-]\d{4})?", p)), -1)
    if at < 1:
        return title, {}, md
    link = re.search(r"\]\((https?://[^)\s]+(?:\([^)\s]*\)[^)\s]*)*)\)", " · ".join(parts[at + 1:]))
    url = link.group(1) if link else ""
    doi = re.match(r"https?://(?:dx\.)?doi\.org/(10\..+)$", url)
    return title, {"authors": parts[0], "venue": " · ".join(parts[1:at]), "year": parts[at], "url": url, "doi": doi.group(1) if doi else ""}, rest


def paper_key(p):
    """What a paper is found by in papers.ko.csv and refs-ko.json: its DOI, or its title when it has none."""
    return p["doi"].lower() or p["title"]


def split(v):
    return [x.strip() for x in v.split(";") if x.strip()]


def natural(s):
    return [int(x) if x.isdigit() else x.lower() for x in re.split(r"(\d+)", s)]


def refs(root=HERE):
    """What the list needs, without the texts: {"papers", "readme", "topics", "evidence", "orgs", "surveys"}. Each paper once: its row
    of papers.csv and its notes find each other by the DOI. A note whose paper is not in papers.csv brings the paper with it."""
    root, w, out, by = pathlib.Path(root), words(root), [], {}
    for r in papers(root):
        group = r.get("group") or r.get("step") or ""
        p = {"title": r["title"], "authors": r.get("authors", ""), "year": r.get("year", ""), "venue": r.get("venue", ""), "doi": r.get("doi", ""),
             "url": r.get("url") or (f"https://doi.org/{r['doi']}" if r.get("doi") else ""), "line": MARK.sub("", r.get("note", "")),
             "read_by": r.get("read_by", ""), "topic": [re.sub(r"\s+", " ", x) for x in split(group)] or [OTHER], "org": [], "notes": []}
        out.append(p)
        by.setdefault(paper_key(p), p)
    table = {r.get("file", ""): r for r in rows(root, "notes.csv")}
    for f in md_files(root, "notes"):
        title, head, md = note_head(read(f))
        about = table.get(nfc(f.name), {})
        new = {"title": title, **{k: head.get(k, "") for k in ("authors", "year", "venue", "doi", "url")}, "line": "", "read_by": "",
               "topic": [], "org": [], "notes": []}
        p = by.setdefault(paper_key(new), new)
        if p is new:
            out.append(p)
        if not p["notes"]:
            p["topic"] = []  # what notes.csv says about a paper with a note goes before the group of its row
        for k in ("topic", "org"):
            p[k] += [x for x in split(about.get(k, "")) if x not in p[k]]
        p["notes"].append({"id": nfc(f.stem), "evidence": about.get("evidence", ""), "read": about.get("read", "")})
        p["line"] = p["line"] or pairs().bold_line(md)
    out.sort(key=lambda p: p["title"].lower())
    out.sort(key=lambda p: p["year"][-4:], reverse=True)
    known = [t["en"] for t in w["topics"]]
    more = sorted({x for p in out for x in p["topic"]} - {*known, OTHER}, key=natural)
    topics = [t for t in w["topics"] if t["en"] != OTHER] + [{"en": x} for x in more]
    topics += [next((t for t in w["topics"] if t["en"] == OTHER), {"en": OTHER})]
    about = {s["id"]: s for s in w["surveys"]}
    surveys = [{"id": nfc(f.stem), "title": pairs().split_h1(read(f))[0] or f.stem, **{k: about[f.stem][k] for k in ("org", "topic") if about.get(f.stem, {}).get(k)}}
               for f in survey_files(root, w)]
    return {"papers": out, "readme": read(root / "references" / "README.md"), "topics": topics, "evidence": w["evidence"],
            "orgs": w["orgs"] or sorted({x for p in out for x in p["org"]}), "surveys": surveys}


def texts(root=HERE):
    """Every text without its title and its head line, which the page draws from the list: {"notes": {id: md}, "surveys": {id: md}}."""
    return {"notes": {nfc(f.stem): note_head(read(f))[2] for f in md_files(root, "notes")},
            "surveys": {nfc(f.stem): pairs().split_h1(read(f))[1] for f in md_files(root, "surveys")}}


def texts_ko(root=HERE):
    """The same, of the texts that have a Korean version."""
    out = {"notes": {}, "surveys": {}}
    for part in out:
        for f in md_files(root, part):
            k = f.with_name(f.stem + ".ko.md")
            if k.exists():
                out[part][nfc(f.stem)] = pairs().plain_heads(note_head(read(k))[2] if part == "notes" else pairs().split_h1(read(k))[1])
    return out


def refs_ko(root=HERE):
    """What the list needs in Korean, as far as there is a Korean version: {"papers": {paper_key: its one line}, "notes": [the notes
    that have one], "surveys": {survey: title}, "readme": references/README.ko.md}. A file of its own, which a page asks for only
    while the site is in Korean. The line of a paper: its row in papers.ko.csv, or else the line in bold of its note."""
    root, ko = pathlib.Path(root), texts_ko(root)
    readme = read(root / "references" / "README.ko.md")
    lines = {"papers": {}, "notes": list(ko["notes"]), "surveys": {}, "readme": pairs().plain_heads(readme) if readme else ""}
    own = {paper_key(r): MARK.sub("", r["note"]) for r in rows(root, "papers.ko.csv") if {"doi", "title", "note"} <= set(r)}
    for p in refs(root)["papers"]:
        line = own.get(paper_key(p)) or next((pairs().bold_line(ko["notes"][n["id"]]) for n in p["notes"] if n["id"] in ko["notes"]), "")
        if line:
            lines["papers"].setdefault(paper_key(p), line)
    for i in ko["surveys"]:
        lines["surveys"][i] = pairs().split_h1(read(root / "references" / "surveys" / f"{i}.ko.md"))[0] or i
    return lines


def note_list(rf):
    """Every note of refs(), for the marks that other skills put on them: n["tick"] (catch-up, mark_ticks) and n["map"] (research-graph,
    mark_map)."""
    return [n for p in rf["papers"] for n in p["notes"]]


def write_json(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")


def write_texts(dest, root=HERE):
    """Each text once more as a file of its own, {"md": …}: <dest>/notes/<id>.json, notes-ko/, surveys/, surveys-ko/."""
    n = 0
    for g, tx in (("", texts(root)), ("-ko", texts_ko(root))):
        for part, some in tx.items():
            for k, md in some.items():
                write_json(pathlib.Path(dest) / f"{part}{g}" / f"{k}.json", {"md": md})
                n += 1
    return n


# ---------- the lint ----------

def check_refs(root=HERE):
    """What a reviewer would catch: a missing column, a DOI that is a URL, a PDF, a link without its mark; a note that has no line in
    notes.csv, no head line, a link that leads nowhere or something private in it; a Korean text that is not the English one."""
    root = pathlib.Path(root)
    return [*check_lists(root), *check_notes(root), *check_ko(root)]


def check_lists(root):
    problems = []
    f = root / "references" / "papers.csv"
    if f.exists():
        with f.open(encoding="utf-8-sig", newline="") as fh:
            rd = csv.DictReader(fh)
            head = [h.strip() for h in (rd.fieldnames or [])]
            missing = [c for c in COLUMNS if c not in head and not (c == "group" and "step" in head)]
            if missing:
                problems.append(f"papers.csv: missing columns {', '.join(missing)}")
            for i, row in enumerate(rd, start=2):
                row = {k.strip(): (v or "").strip() for k, v in row.items() if k}
                if not row.get("title"):
                    continue
                doi, url = row.get("doi", ""), row.get("url", "")
                if doi and not DOI.match(doi):
                    problems.append(f"papers.csv line {i}: doi should look like 10.xxxx/… (no https://doi.org/): {doi}")
                if not doi and not url:
                    problems.append(f"papers.csv line {i}: no doi and no url")
                if re.search(r"\.pdf($|\?)", url, re.I):
                    problems.append(f"papers.csv line {i}: links a PDF file; link the DOI or the publisher's page instead")
                if row.get("year") and not re.fullmatch(r"\d{4}", row["year"]):
                    problems.append(f"papers.csv line {i}: year should be four digits: {row['year']}")
    for n, line in enumerate(read(root / "references" / "README.md").splitlines(), start=1):
        m = LINK.match(line.strip())
        if not m:
            continue
        if re.search(r"\.pdf($|\?)", m.group(2), re.I):
            problems.append(f"README.md line {n}: links a PDF file: {m.group(2)}")
        if not re.search(r"\((verified|unverified)\)\s*$", m.group(3) or ""):
            problems.append(f"README.md line {n}: end the description with (verified) or (unverified): {m.group(1)}")
    for p in sorted((root / "references").rglob("*")) if (root / "references").exists() else []:
        if p.is_file() and p.suffix.lower() == ".pdf":
            problems.append(f"{p.relative_to(root)}: no PDFs in the repository (copyright)")
    return problems


def check_notes(root):
    notes, w, table = md_files(root, "notes"), words(root), rows(root, "notes.csv")
    out = [f"references/words.json: {k} stands in research/map/config.json too, with other words; keep it in one of the two" for k in w["differ"]]
    names, have = [r.get("file", "") for r in table], {nfc(f.name) for f in notes}
    out += [f"references/notes.csv: {n} is listed twice" for n in sorted({n for n in names if names.count(n) > 1})]
    out += [f"references/notes.csv: no such note: {n}" for n in names if n not in have]
    out += [f"references/notes.csv: no line for {n}" for n in sorted(have - set(names))]
    known = {"topic": [t["en"] for t in w["topics"]], "evidence": list(w["evidence"]), "read": w["read"], "org": w["orgs"]}
    for r in table:
        for k, may in known.items():
            v = split(r.get(k, ""))
            if (not v and k != "org") or (may and any(x not in may for x in v)):
                out.append(f'references/notes.csv: {r.get("file")}: {k} "{r.get(k, "")}" is not one of: {"; ".join(may) or "(no words in words.json)"}')
    surveys = survey_files(root, w)
    out += [f"references/words.json: no such survey: {s['id']}" for s in w["surveys"] if s["id"] not in {f.stem for f in surveys}]
    for f in notes:
        title, head, md = note_head(read(f))
        rel = f.relative_to(root).as_posix()
        if not NOTE_FILE.match(nfc(f.name)):
            out.append(f"{rel}: name it year-firstauthor-keyword.md")
        if not title or not head:
            out.append(f"{rel}: first a # title, then the line: Authors · Venue · Year · [DOI …](…)")
        elif not head["url"]:
            out.append(f"{rel}: the line under the title has no link to the paper")
        if not pairs().bold_line(md):
            out.append(f"{rel}: the line in bold is missing (what the paper showed, in one sentence; the list shows it)")
    for f in surveys:
        if not pairs().split_h1(read(f))[0]:
            out.append(f"{f.relative_to(root).as_posix()}: no # title")
    for f in [*notes, *surveys]:
        rel, md = f.relative_to(root).as_posix(), read(f)
        out += [f"{rel}: holds {what}" for what, _ in pairs().private_values(md, w["never"])]  # never the value itself: this goes into a build log
        if re.search(r"[\u1100-\u11ff\u3130-\u318f\uac00-\ud7a3]", md):
            out.append(f"{rel}: the English text; the Korean one goes into {f.stem}.ko.md")
        for link in re.findall(r"\]\(\s*<?([^)\s>]+)", re.sub(r"`[^`\n]*`", "", md)):
            if re.search(r"\.pdf($|[?#])", link, re.I):
                out.append(f"{rel}: links a PDF file: {link}")
            elif not re.match(r"[a-z]+:|/|#", link, re.I) and not (f.parent / unquote(link.split("#")[0])).exists():
                out.append(f"{rel}: a link leads nowhere: {link}")
    return out


def check_ko(root):
    """The Korean texts against the English ones, by pairs.py: the same headings, numbers, links; no text without its English one."""
    d = root / "references"
    if not d.exists() or not [*d.rglob("*.ko.md"), *d.glob("*.ko.csv")]:
        return []
    skip = ["README.md", "_*"]
    return pairs().check_all(root, {"second": "ko", "never": words(root)["never"], "pairs": [
        {"kind": "whole", "files": ["references/notes/*.md", "references/surveys/*.md"], "skip": skip},
        {"kind": "lines", "files": ["references/README.md"]},
        {"kind": "rows", "files": ["references/papers.csv"], "key": ["doi", "title"], "text": "note", "same": [r"\((?:un)?verified\)$"]}]})


def main():
    ap = argparse.ArgumentParser(description="Write the files of the References tab from references/.")
    ap.add_argument("--root", default=str(HERE))
    ap.add_argument("--out", default=None, help="the folder for them (default: <root>/dist/data)")
    ap.add_argument("--check", action="store_true", help="only lint references/, exit 1 on a problem")
    a = ap.parse_args()
    if a.check:
        problems = check_refs(a.root)
        print("\n".join(problems) if problems else "references: ok")
        sys.exit(1 if problems else 0)
    out = pathlib.Path(a.out or pathlib.Path(a.root) / "dist" / "data")
    data, tx, ko = refs(a.root), texts(a.root), texts_ko(a.root)
    for name, x in (("refs", data), ("refs-ko", refs_ko(a.root)), ("notes", tx), ("notes-ko", ko)):
        write_json(out / f"{name}.json", x)
    write_texts(out, a.root)
    print(f"references: {len(data['papers'])} papers, {len(tx['notes'])} notes ({len(ko['notes'])} in Korean), "
          f"{len(tx['surveys'])} surveys ({len(ko['surveys'])} in Korean) → {out}")


if __name__ == "__main__":
    main()
