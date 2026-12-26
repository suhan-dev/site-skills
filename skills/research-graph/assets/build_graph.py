#!/usr/bin/env python3
"""Build step for the research graph: research/map/*.json → dist/data/map.json, cited.json and cited-names.json.

Put this file next to build.py and add it as a step (team-site-setup's skeleton):

    from build_graph import map_data, cited_works, mark_map, check_map, check_cited, check_notes
    mp = map_data()                         # None while research/map is not complete: then the tab stays hidden
    if mp:
        near, names = cited_works(mp)
        write_json(DIST / "data" / "map.json", mp)
        write_json(DIST / "data" / "cited.json", near)          # the small points, at once
        write_json(DIST / "data" / "cited-names.json", names)   # their names, only when somebody asks
        mark_map(mp, note_list(refs), reports["reports"])       # "On the map" in a note's and a report's page: note_list() of
                                                                # build_refs.py (references-library), before refs.json is written
    # in check():  problems = check_map() + check_cited() + check_notes(); print them and exit 1 if there are any

Or run it alone:

    python3 build_graph.py --out dist        # dist/data/map.json, cited.json, cited-names.json
    python3 build_graph.py --check           # nothing is written; one line for each problem, exit 1 on any
    python3 build_graph.py --root <repo> …   # another repository than the folder of this file

    research/map/config.json      the topics (en, ko), the kinds of evidence, how far a note was read, where a report and the
                                  verification rows are, the words that must not stand anywhere
    research/map/papers.json, edges.json, ours.json, places.json, cited.json, read-next.json
                                  made by research/map/scripts (README there); ours.json, edges_ours.json and read-next.json by hand
    references/notes/*.md, notes.csv   one note per paper, and its line (references-library writes the notes)

Standard library only, Python 3.9+.
"""
import argparse
import csv
import datetime
import glob
import hashlib
import json
import pathlib
import re
import sys
import unicodedata

HERE = pathlib.Path(__file__).resolve().parent
MAP_KIND = {"question", "result", "gap"}
MAP_STATUS = {"confirmed", "mixed", "withdrawn", "open"}
MAP_BASIS = {"measured", "calculation", "paper", "given", "none"}
MAP_EDGE = {"cites", "related", "uses", "agrees", "disagrees", "answers", "leads", "replaces", "near", "prior"}
MAP_FILES = ("papers", "ours", "edges")
NOTE_READ = ["full text", "part", "abstract"]
HANGUL = re.compile(r"[\uac00-\ud7a3]")
# Never on the site. The page shows these files to every member, and the repository may be public.
PRIVATE = {
    "an email address": re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+"),
    "a phone number": re.compile(r"(?<![\d.-])\+?\d{2,3}[- ]\d{3,4}[- ]\d{4}(?![\d-])"),
    "a key": re.compile(r"\bsk-[\w-]{16,}|\bgh[pousr]_\w{20,}|\bgithub_(?:pat)_\w{20,}|\bAIza[\w-]{30,}|\bAKIA[A-Z0-9]{12,}|\bxox[abprs]-[\w-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|\beyJ[\w-]{16,}\.[\w-]{10,}"),
    "a password": re.compile(r"(?i)(?:\b(?:password|passwd|pwd)|비밀번호|비번)(?:는|은)?\s*[:=]\s*[^\s,.;)\"'\\\\]{4,}"),
}
PATHS = ("/mnt/", "/tmp", "/home/", "C:\\Users")  # a path of somebody's computer means a file that nobody else has


def nfc(s):
    return unicodedata.normalize("NFC", s)


def read(p):
    return pathlib.Path(p).read_text(encoding="utf-8")


def private_values(text):
    return [(what, m.group(0)) for what, rx in PRIVATE.items() for m in rx.finditer(text)]


def config(root=HERE):
    return json.loads(read(root / "research" / "map" / "config.json"))


def note_files(root=HERE):
    """The paper notes: references/notes/<year>-<author>-<word>.md, not the Korean twin, not README.md, not _templates."""
    d = root / "references" / "notes"
    return sorted(f for f in d.glob("*.md") if not f.name.endswith(".ko.md") and f.name != "README.md" and not f.name.startswith("_")) if d.exists() else []


def report_file(root, cfg, rid, lang="en"):
    p = root / cfg.get("reports", "research/reports/{id}.md").format(id=rid)
    return p.with_name(p.stem + ".ko.md") if lang == "ko" else p


def report_ids(root, cfg):
    """Every report there is, by the pattern of config.json ("research/reports/{id}.md" or "report/{id}/report.md")."""
    pat = cfg.get("reports", "research/reports/{id}.md")
    rx = re.compile("^" + re.escape(pat).replace(re.escape("{id}"), "([^/]+?)") + "$")
    out = set()
    for f in glob.glob(str(root / pat.replace("{id}", "*"))):
        m = rx.match(pathlib.Path(f).relative_to(root).as_posix())
        if m and not m.group(1).endswith(".ko") and not m.group(1).startswith("_"):
            out.add(nfc(m.group(1)))
    return out


def report_of(cfg):
    """How a source path names a report, for the page: a regular expression with the id in its first group."""
    pat = cfg.get("reports", "research/reports/{id}.md")
    return ["^" + re.escape(pat).replace(re.escape("{id}"), "([^/]+?)").replace(re.escape(".md"), r"(?:\.ko)?\.md") + "$"]


def first_heading(p):
    try:
        return next((l[2:].strip() for l in read(p).splitlines() if l.startswith("# ")), "")
    except OSError:
        return ""


def check_rows(root, cfg):
    """id → status of every row of the verification log (config.json "verification", default verification/*/*.csv)."""
    out = {}
    for f in sorted(glob.glob(str(root / cfg.get("verification", "verification/*/*.csv")))):
        with open(f, encoding="utf-8-sig") as h:
            for r in csv.DictReader(h):
                if r.get("id"):
                    out[r["id"]] = r.get("status", "")
    return out


def map_files(root=HERE):
    """The three files as they are, or None while one of them is missing (then the tab stays hidden)."""
    folder = root / "research" / "map"
    if not all((folder / f"{n}.json").exists() for n in MAP_FILES):
        return None
    d = {n: json.loads(read(folder / f"{n}.json")) for n in MAP_FILES}
    for n in MAP_FILES:
        d[n] = d[n] if isinstance(d[n], list) else d[n][n]
    # where each point of the earlier flat view stands (scripts/places.py); the page finds a place for a point that has none
    d["places"] = json.loads(read(folder / "places.json")) if (folder / "places.json").exists() else {}
    return d


def map_data(root=HERE):
    """What the graph reads (/data/map.json). A paper with several notes is one point; `alias` leads from its other notes to it."""
    d = map_files(root)
    if not d:
        return None
    cfg = config(root)
    main = [p for p in d["papers"] if p.get("main", True)]
    ids = {p["id"] for p in main}
    alias = {p["id"]: next((x for x in ([p["same_as"]] if isinstance(p.get("same_as"), str) else p.get("same_as") or []) if x in ids), "") for p in d["papers"] if p["id"] not in ids}
    notes = {}
    for k, v in alias.items():
        notes.setdefault(v, []).append(k)
    papers = [{**{k: p.get(k) for k in ("id", "title", "year", "group", "topics", "org", "evidence", "read", "one", "used_by", "cited_in_library")}, **({"notes": notes[p["id"]]} if p["id"] in notes else {})} for p in main]
    edges = [{**{k: e.get(k) for k in ("type", "weight", "why", "source")}, "from": alias.get(e["from"], e["from"]), "to": alias.get(e["to"], e["to"])} for e in d["edges"]]
    used = {(o.get("links") or {}).get("report") for o in d["ours"]} - {None, ""}
    reports = {r: {"en": first_heading(report_file(root, cfg, r)) or r, "ko": first_heading(report_file(root, cfg, r, "ko")) or first_heading(report_file(root, cfg, r)) or r} for r in sorted(used)}
    return {"topics": [{"en": t["en"], "ko": t["ko"]} for t in cfg["topics"]], "evidence": cfg["evidence"], "papers": papers, "alias": alias, "ours": d["ours"], "edges": edges,
            "places": d["places"], "reports": reports, "report_of": report_of(cfg)}


def read_next(root=HERE):
    """What to read next, chosen from the cited works: research/map/read-next.json."""
    f = root / "research" / "map" / "read-next.json"
    return json.loads(read(f))["works"] if f.exists() else []


def cited_works(mp, root=HERE):
    """The papers that are not on our list: those that ours cite, and later ones that cite two or more of ours. They are the small points of
    the graph. Two parts, because the graph needs the first at once and the names only when somebody points at one:
    {"stamp", "year", "by", "to", "next"} and {"stamp", "works": [[OpenAlex number, DOI, title]...]}, in the same order. by and to hold
    places in mp["papers"]. The page takes the names only with the stamp of its points: after a deploy in between they would stand at the
    wrong ones. One that has come onto our list since the last fetch is left out here: it is one of the large points now."""
    folder = root / "research" / "map"
    near, names = {"stamp": "", "year": [], "by": [], "to": [], "next": []}, []
    if not (folder / "cited.json").exists():
        return near, {"stamp": "", "works": names}
    data, plain = json.loads(read(folder / "cited.json")), lambda s: re.sub(r"[^a-z0-9]+", "", s.lower())  # noqa: E731
    at, titles = {p["id"]: i for i, p in enumerate(mp["papers"])}, {plain(p["title"]) for p in mp["papers"]}
    place = [at.get(mp["alias"].get(p, p)) for p in data["papers"]]
    for number, doi, title, year, *sides in data["works"]:
        by, to = (sorted({place[i] for i in side} - {None}) for side in sides)
        if (by or to) and plain(title) not in titles:
            for k, v in (("year", year), ("by", by), ("to", to)):
                near[k].append(v)
            names.append([number, doi, title])
    row = {w[0]: k for k, w in enumerate(names)}
    near["next"] = [{"k": row[x["work"]], "id": x["work"], "title": names[row[x["work"]]][2], **x["why"]} for x in read_next(root) if x["work"] in row]
    near["stamp"] = hashlib.sha256(json.dumps([names, near["by"], near["to"], [p["id"] for p in mp["papers"]]]).encode()).hexdigest()[:12]
    return near, {"stamp": near["stamp"], "works": names}


def mark_map(mp, notes, reports):
    """"On the map" in a paper's note and in a report: only where the graph has something to show. notes, reports: lists of dicts with
    "id" (the note's file name without .md, the report's id), as the References tab and the reports tab have them; `map: True` is set
    on those that are on the graph. The pages then link to <base>/<note id> and <base>/report/<report id>."""
    have, from_report = {p["id"] for p in mp["papers"]} | set(mp["alias"]), {(o.get("links") or {}).get("report") for o in mp["ours"]}
    for n in notes:
        if n["id"] in have:
            n["map"] = True
    for r in reports:
        if r["id"] in from_report:
            r["map"] = True


def check_notes(root=HERE):
    """Every paper note can be read by the scripts: a title on its first line, the paper's DOI or link on one of the next ones, and its
    line in references/notes.csv with words that config.json knows. A note that fails here gets no point."""
    files, out = note_files(root), []
    if not files or not (root / "research" / "map" / "config.json").exists():
        return []  # no notes yet, or the References tab without the graph: nothing to check them against
    cfg = config(root)
    topics, evidence, reading = {t["en"] for t in cfg["topics"]}, set(cfg["evidence"]), set(cfg.get("read", NOTE_READ))
    csv_path = root / "references" / "notes.csv"
    rows = {}
    if csv_path.exists():
        with open(csv_path, encoding="utf-8-sig") as h:
            rows = {r["file"][:-3]: r for r in csv.DictReader(h) if r.get("file", "").endswith(".md")}
    for f in files:
        i, lines = nfc(f.stem), [x for x in read(f).split("\n") if x.strip()]
        if not lines or not lines[0].startswith("# "):
            out.append(f"references/notes/{f.name} (the first line is the title: # …)")
        head = "\n".join(lines[1:6])
        if not re.search(r"10\.\d{4,9}/\S+|arxiv\.org/(?:abs|pdf)/\d{4}\.\d{4,5}|https?://\S+", head):
            out.append(f"references/notes/{f.name} (no DOI or link of the paper in the lines under the title)")
        r = rows.get(i)
        if not r:
            out.append(f"references/notes.csv (no line for {f.name})")
        elif not set(r.get("topic", "").split(";")) <= topics or r.get("evidence") not in evidence or r.get("read") not in reading:
            out.append(f"references/notes.csv ({f.name}: a topic, evidence or read that research/map/config.json does not know)")
        out += [f"references/notes/{f.name} (holds {what})" for what, _ in private_values(read(f))]
    for i in sorted(set(rows) - {nfc(f.stem) for f in files}):
        out.append(f"references/notes.csv ({i}.md: no such note)")
    return out


def check_map(root=HERE):
    """Both languages everywhere, words from the lists above, every line between two known points and with its reason, every report,
    check and place in the repository there, nothing private."""
    folder = root / "research" / "map"
    have = [n for n in MAP_FILES if (folder / f"{n}.json").exists()]
    if not have:
        return []
    if len(have) < len(MAP_FILES):
        return [f"research/map/{n}.json (missing: run research/map/scripts, README there)" for n in MAP_FILES if n not in have]
    try:
        d, cfg = map_files(root), config(root)
    except (ValueError, KeyError, OSError) as err:
        return [f"research/map/ (not readable: {err})"]
    out, notes, reps, checks = [], {nfc(f.stem) for f in note_files(root)}, report_ids(root, cfg), set(check_rows(root, cfg))
    topics, evidence, reading = {t["en"] for t in cfg["topics"]}, set(cfg["evidence"]), set(cfg.get("read", NOTE_READ))
    say = lambda f, where, what: out.append(f"research/map/{f}.json ({where}: {what})")  # noqa: E731

    def both(f, where, x, *keys, need=True):
        for k in keys:
            v = x.get(k)
            if not v and not need:
                continue
            if not isinstance(v, dict) or not str(v.get("en") or "").strip() or not str(v.get("ko") or "").strip():
                say(f, where, f"{k} in English and Korean")
            elif HANGUL.search(v["en"]):
                say(f, where, f"{k}: Korean in the English text")

    for t in cfg["topics"]:
        if not str(t.get("en") or "").strip() or not str(t.get("ko") or "").strip():
            out.append("research/map/config.json (a topic needs en and ko)")
    ids = [p["id"] for p in d["papers"]] + [o.get("id") for o in d["ours"]]
    known = set(ids)
    for i in sorted({i for i in ids if ids.count(i) > 1}, key=str):
        say("ours", i, "used twice")
    for p in d["papers"]:
        if p["id"] not in notes:
            say("papers", p["id"], "no such note")
        if p.get("group") not in topics or p.get("evidence") not in evidence or p.get("read") not in reading:
            say("papers", p["id"], "group, evidence or read")
        both("papers", p["id"], p, "one")
    for i in sorted(notes - known):
        say("papers", i, "missing: run research/map/scripts")
    for o in d["ours"]:
        i = o.get("id", "?")
        both("ours", i, o, "title", "plain", "why_status")
        both("ours", i, o, "short", "next", need=False)
        if o.get("kind") not in MAP_KIND or o.get("status") not in MAP_STATUS or o.get("group") not in topics or (o.get("basis") or "none") not in MAP_BASIS:
            say("ours", i, "kind, status, basis or group")
        if o.get("kind") == "gap" and o.get("gap_kind") not in ("literature", "ours"):
            say("ours", i, "gap_kind")
        k = o.get("links") or {}
        if k.get("report") and k["report"] not in reps:
            say("ours", i, f"no report {k['report']}")
        if k.get("code") and not re.match(r"https://", k["code"]) and not (root / k["code"]).exists():
            say("ours", i, f"no {k['code']}")
        out += [f"research/map/ours.json ({i}: no check {v})" for v in k.get("verification") or [] if v not in checks]
    for e in d["edges"]:
        where = f"{e.get('from')} → {e.get('to')}"
        if e.get("from") not in known or e.get("to") not in known or e.get("from") == e.get("to"):
            say("edges", where, "between two points of the map")
        if e.get("type") not in MAP_EDGE or not 0 < float(e.get("weight") or 0) <= 1:
            say("edges", where, "type, or weight above 0 up to 1")
        both("edges", where, e, "why")
        s = str(e.get("source") or "").split("#")[0]
        if not s or (re.match(r"(?:code|report|research|references|verification|theory)/\S+$", s) and not (root / s).exists()):
            say("edges", where, f"source {s or 'missing'}")
    for n in MAP_FILES + ("config",):
        text = read(folder / f"{n}.json")
        out += [f"research/map/{n}.json (holds {what})" for what, _ in private_values(text)]
        out += [f"research/map/{n}.json (names {w})" for w in PATHS if w in text]
    return out


def check_cited(root=HERE):
    """What is wrong with research/map/cited.json and read-next.json."""
    folder = root / "research" / "map"
    if not (folder / "papers.json").exists():
        return []
    if not (folder / "cited.json").exists():
        return ["research/map/cited.json (missing: python3 research/map/scripts/cited.py)"]
    data, out, seen = json.loads(read(folder / "cited.json")), [], set()
    n, dois, ours = len(data["papers"]), set(), {p["id"] for p in json.loads(read(folder / "papers.json"))}
    out += [f"research/map/cited.json ({p} is no paper of ours)" for p in data["papers"] if p not in ours]
    for w in data["works"]:
        if len(w) != 6 or not re.fullmatch(r"W\d+", w[0]) or w[0] in seen or not w[2].strip() or not w[4] + w[5] or not all(0 <= i < n for i in w[4] + w[5]):
            out.append(f"research/map/cited.json ({w[0]}: an OpenAlex number that stands there once, a title, and at least one paper of ours)")
        elif w[1] and w[1] in dois or w[3] and not 1600 < w[3] <= datetime.date.today().year + 1:
            out.append(f"research/map/cited.json ({w[0]}: a DOI that stands there once, and a year that can be)")
        seen.add(w[0])
        dois.add(w[1])
    title = {w[0]: w[2] for w in data["works"]}
    if not (folder / "read-next.json").exists():
        out.append("research/map/read-next.json (missing: what to read next, {\"works\": []} for nothing yet)")
    for x in read_next(root):
        if x["work"] in seen and x["title"] != title[x["work"]]:
            out.append(f"research/map/read-next.json ({x['work']} is called \"{title[x['work']]}\" in cited.json)")
        if x["work"] not in seen:
            out.append(f"research/map/read-next.json ({x['work']} is not in cited.json)")
        if not all((x["why"].get(k) or "").strip() for k in ("en", "ko")):
            out.append(f"research/map/read-next.json ({x['work']}: why in English and Korean)")
    return out[:20]


def write_json(p, obj):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--root", default=str(HERE), help="the repository (default: the folder of this file)")
    ap.add_argument("--out", default="dist", help="where data/ goes (default: dist, under the root)")
    ap.add_argument("--check", action="store_true", help="only check; exit 1 on any problem")
    a = ap.parse_args()
    root = pathlib.Path(a.root).resolve()
    problems = check_notes(root) + check_map(root) + check_cited(root)
    if a.check:
        for p in problems:
            print(p)
        sys.exit(1 if problems else 0)
    if problems:
        print("\n".join(problems), file=sys.stderr)
        sys.exit("research/map is not as it should be: nothing written")
    mp = map_data(root)
    if not mp:
        sys.exit("research/map/papers.json, ours.json or edges.json is missing: nothing written")
    near, names = cited_works(mp, root)
    out = (root / a.out if not pathlib.Path(a.out).is_absolute() else pathlib.Path(a.out)) / "data"
    write_json(out / "map.json", mp)
    write_json(out / "cited.json", near)
    write_json(out / "cited-names.json", names)
    print(f"{len(mp['papers'])} papers, {len(mp['ours'])} of ours, {len(mp['edges'])} lines, {len(names['works'])} cited works → {out}")


if __name__ == "__main__":
    main()
