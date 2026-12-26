#!/usr/bin/env python3
"""The papers that ours cite, and the later ones that cite two or more of ours, as far as they have no note here: the small points of the
research graph, and the candidates for the reading list (read-next.json). Standard library, no network: it reads raw/refs.json and raw/ids.json (fetch_refs.py) and
raw/citing.json (fetch_citing.py).
Usage: python3 cited.py <repo>/research/map      writes cited.json there
One work per line: [OpenAlex number, DOI, title, year, [ours that cite it, by their place in "papers"], [ours that it cites]].
Only papers count: no whole books, data sets, dictionary entries, indexes of a volume. The same paper under two numbers of the index is one point
(`same`); every such pair is printed, so that somebody can look at it."""
import sys, os, re, json, collections
from difflib import SequenceMatcher
from fetch_refs import word
H = os.path.dirname(os.path.abspath(__file__)); M = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(H)
plain = lambda s: re.sub(r"[^a-z0-9]+", "", (s or "").lower())
NO_PAPER = re.compile(r"^(front ?matter|editorial( board)?|guest editorial.*|table of contents|index|\d{4} index .*|preface|references|proceedings of .{0,80}|.{0,200}\bproceedings(, part \w+)?|"
                      r"advances in neural information processing systems \d+.{0,20}|\d{4} .{0,110}\b(conference|symposium|workshop|meeting)\b.{0,30}|code and data .*|untitled|\[?no title.*)$", re.I)
NO_PAPER_TYPE = {"book", "book-review", "dataset", "software", "reference-entry", "supplementary-materials", "paratext", "erratum", "standard", "other"}
MISTAKE = {}   # OpenAlex number → why: looked at by hand, entries that the index put into a list by mistake (a company's name, say)
SMALL = set("a an the of for in on with and to by from via using at is are towards toward based".split())
preprint = lambda doi: not doi or doi.startswith(("10.48550/", "10.1101/", "10.21203/", "10.36227/", "10.2139/"))


def parts(title):
    """The name in front of the colon or dash, if there is one, and the rest."""
    m = re.match(r"\s*(.{2,40}?)\s*(?::|\s-{1,3}\s|\s[\u2013\u2014]\s)\s*(.{8,})", title)
    name = lambda s: re.sub(r"\s+", "", s.lower())  # noqa: E731  "A 2 B" is "A2B"
    return (name(m.group(1)), word(m.group(2))) if m else ("", word(title))


def same(a, b):
    """Two records of one paper: the same authors, nearly the same title, and at least one of them is a preprint. Two printed papers with nearly the
    same title (a conference paper and its longer version in a journal) stay two papers, and so do X and X++."""
    if a["doi"].startswith("10.48550/") and b["doi"].startswith("10.48550/") and a["doi"] != b["doi"]:
        return False  # two numbers of arXiv are two papers
    p, q = set(a["au"]), set(b["au"])
    if not (preprint(a["doi"]) or preprint(b["doi"])) or not p or not q or abs(a["year"] - b["year"]) > 2:
        return False
    if len(p & q) < (min(2, len(p), len(q)) if a["au"][0] == b["au"][0] else 3):  # some records have the first author's names in the other order
        return False
    s, t = word(a["title"]), word(b["title"])
    if re.findall(r"\d+", s) != re.findall(r"\d+", t):
        return False
    (x, s1), (y, t1) = parts(a["title"]), parts(b["title"])
    ratio = lambda u, v: SequenceMatcher(None, u, v, autojunk=False).ratio()  # noqa: E731
    alike = lambda u, v: ratio(u, v) >= 0.9  # noqa: E731
    if x and y:
        return x == y and (alike(s1, t1) or len(set(s1.split()) & set(t1.split()) - SMALL) >= 3)
    if len(p & q) >= 3 and "" in (a["doi"], b["doi"]) and min(len(s.split()), len(t.split())) >= 4 and (s.startswith(t) or t.startswith(s) or s.endswith(t) or t.endswith(s)):
        return True  # one of the two titles was made longer at one end
    return alike(s, t) or alike(s1, t1) or (a["au"] == b["au"] and len(p) == 4 and ratio(s, t) >= 0.8)


def works(ours, raw, ids, later):
    """ours: papers.json; raw: refs.json; ids: ids.json; later: citing.json"""
    P = [p for p in ours if p.get("main", True)]; year_of = {p["id"]: p["year"] for p in P}
    by_doi = {p["doi"].lower(): p["id"] for p in P if p["doi"]}
    titles, numbers, by = {plain(p["title"]) for p in ours}, {v["openalex"] for v in raw["papers"].values()}, collections.defaultdict(set)
    for doi, v in raw["papers"].items():
        pid = by_doi.get(doi) or by_doi.get(re.sub(r"/v\d+$", "", doi))
        if pid:
            for x in v["oa_refs"]: by[x].add(pid)
    ours_of = {v["openalex"]: by_doi.get(d) or by_doi.get(re.sub(r"/v\d+$", "", d)) for d, v in raw["papers"].items() if v["openalex"]}
    to = {x: {ours_of[y] for y in v[3] if ours_of.get(y)} for x, v in later["works"].items()}; all_ = {**{x: v[:3] + v[4:] for x, v in later["works"].items()}, **ids}
    seen, first = {}, collections.defaultdict(list)
    for d, v in raw["papers"].items():   # ours, to know them under another title
        for a in set(v["authors"]): first[a].append(dict(doi=d.lower(), title=v["title"], year=v["year"], au=v["authors"]))
    for x in sorted(set(by) | set(to)):
        if x in numbers or x not in all_ or not (by.get(x) or to.get(x)): continue
        doi, title, year, kind, au = all_[x]; title = re.sub(r"<[^>]+>|\s+", " ", title or "").strip(); key = plain(title)
        if len(key) < 6 or key in titles or doi in by_doi or NO_PAPER.match(title) or kind in NO_PAPER_TYPE or x in MISTAKE: continue
        new = dict(id=x, doi=doi, title=title, year=year or 0, au=au, by=set(), to=set())
        if key in seen and doi and seen[key]["doi"] and au and seen[key]["au"] and not set(au) & set(seen[key]["au"]): key += "|" + au[0]   # two papers with one short title by other authors ("Heat Transfer")
        w = seen.get(key) or next((o for a in dict.fromkeys(au) for o in first[a] if same(o, new)), None)   # the preprint and the printed paper are one work
        if w is None:
            w = seen[key] = new
            for a in set(au): first[a].append(new)
        elif "by" not in w: print("one of ours:", w["title"][:70], "=", x, title[:70], file=sys.stderr); continue
        else:
            print("one paper:", w["id"], w["title"][:70], "=", x, title[:70], file=sys.stderr)
            if preprint(w["doi"]) and not preprint(doi): w.update({k: new[k] for k in ("id", "doi", "title", "year")})
        w["by"] |= by.get(x, set()); w["to"] |= to.get(x, set())
    for w in seen.values():   # nobody cites a paper that comes years later: a mistake of the index
        for p in [p for p in w["to"] if w["year"] and w["year"] < year_of[p] - 3]: print("cannot cite:", w["id"], w["year"], w["title"][:60], "->", p, file=sys.stderr); w["to"].discard(p)
    seen = {k: w for k, w in seen.items() if w["by"] or len(w["to"]) >= later["least"]}
    papers = sorted({p for w in seen.values() for p in w["by"] | w["to"]}); at = {p: i for i, p in enumerate(papers)}
    rows = sorted(seen.values(), key=lambda w: (-len(w["by"] | w["to"]), w["id"])); line = lambda v: sorted(at[p] for p in v)
    return dict(fetched=raw["fetched"], source="OpenAlex", papers=papers, works=[[w["id"], w["doi"], w["title"], w["year"], line(w["by"]), line(w["to"])] for w in rows])


if __name__ == "__main__":
    P = json.load(open(M + "/papers.json", encoding="utf-8")); P = P if isinstance(P, list) else P["papers"]
    d = works(P, json.load(open(H + "/raw/refs.json", encoding="utf-8")), json.load(open(H + "/raw/ids.json", encoding="utf-8")), json.load(open(H + "/raw/citing.json", encoding="utf-8")))
    line = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))
    s = '{"fetched":' + line(d["fetched"]) + ',"source":' + line(d["source"]) + ',"papers":' + line(d["papers"]) + ',"works":[\n' + ",\n".join(map(line, d["works"])) + "\n]}\n"
    json.loads(s); open(M + "/cited.json", "w", encoding="utf-8").write(s)
    print(len(d["works"]), "works, joined to", len(d["papers"]), "of our papers;", sum(bool(w[4]) for w in d["works"]), "are cited by ours,", sum(bool(w[5]) for w in d["works"]), "cite two or more of ours,", sum(len(set(w[4] + w[5])) > 1 for w in d["works"]), "are joined to two or more")
