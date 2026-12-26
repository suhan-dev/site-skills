#!/usr/bin/env python3
"""Fetches from OpenAlex the later papers that cite two or more of ours. Standard library, no key, no e-mail; it sends only the index's own numbers.
Usage: python3 fetch_citing.py      reads raw/refs.json (fetch_refs.py), writes raw/citing.json: OpenAlex number -> [DOI, title, year, [ours that it cites], type, [family names of the first four authors]]
One citation says little: a paper from another field cites a method once. Two of ours in one list is our subject. A paper that the whole world
cites (more than COMMON times) is not asked for: whoever cites it and one of ours besides is found through the other one."""
import os, json, time, datetime, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from fetch_refs import authors, get, year
H = os.path.dirname(os.path.abspath(__file__)); LEAST, COMMON = 2, 1500


def pages(numbers):   # page by page: paging with a cursor needs a key, page numbers reach 10,000 results without one
    out, n = [], 1
    while True:
        r = get("https://api.openalex.org/works?" + urllib.parse.urlencode({"filter": "cites:" + "|".join(numbers), "select": "id,doi,title,publication_year,type,authorships,referenced_works", "per_page": 100, "page": n}))
        if r is None: raise SystemExit("no answer from OpenAlex: nothing written")
        out += r["results"]; n += 1; time.sleep(.2)
        if not r["results"] or len(out) >= r["meta"]["count"] or n > 100: return out


if __name__ == "__main__":
    P = json.load(open(H + "/raw/refs.json", encoding="utf-8"))["papers"]
    size = {v["openalex"]: v["cited_by"] for v in P.values() if v["openalex"]}; ours, boxes = set(size), []
    for x in sorted((x for x in size if size[x] <= COMMON), key=lambda x: -size[x]):   # boxes of about the same size, at most 90 numbers each
        box = min((b for b in boxes if len(b[1]) < 90 and b[0] + size[x] < 1500), key=lambda b: b[0], default=None)
        if box is None: box = [0, []]; boxes.append(box)
        box[0] += size[x]; box[1].append(x)
    M = {}
    with ThreadPoolExecutor(3) as ex:
        for page in ex.map(lambda b: pages(b[1]), boxes):
            for w in page: M[w["id"][21:]] = w
    keep = {}
    for k, w in sorted(M.items()):
        by = sorted(ours & {x[21:] for x in w.get("referenced_works") or []})
        if len(by) >= LEAST and k not in ours: keep[k] = [(w["doi"] or "").replace("https://doi.org/", "").lower(), w["title"], year(w), by, w["type"], authors(w)]
    json.dump({"fetched": datetime.date.today().isoformat(), "least": LEAST, "works": keep}, open(H + "/raw/citing.json", "w", encoding="utf-8"), ensure_ascii=False)
    print("cite one of ours", len(M), "two or more", len(keep), "since 2024", sum((v[2] or 0) >= 2024 for v in keep.values()))
