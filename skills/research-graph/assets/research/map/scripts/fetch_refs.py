#!/usr/bin/env python3
"""Fetches the reference lists of the papers that have a note, from OpenAlex and Crossref. Standard library, no key, no e-mail: the requests
carry only DOIs and the index's own numbers, and the User-Agent "paper-lookup/1.0".
Usage: python3 fetch_refs.py <repo>/references [--openalex-only]      writes raw/refs.json next to this file: one entry per DOI
  {"doi": {"openalex": id, "title": t, "year": y, "authors": [names], "cited_by": n, "oa_refs": [openalex ids], "cr_refs": [dois], "cr_count": n, "cr_text": [unstructured titles]}}
and raw/ids.json: OpenAlex id -> [doi, title, year, type, [family names of the first four authors]] for every referenced work.
--openalex-only keeps the Crossref lists that raw/refs.json has already, for papers that stand in it."""
import sys, os, re, json, time, unicodedata, urllib.request, urllib.parse, urllib.error, datetime
from concurrent.futures import ThreadPoolExecutor
H = os.path.dirname(os.path.abspath(__file__)); R = (sys.argv[1] if len(sys.argv) > 1 else ".") + "/notes/"; OUT = H + "/raw/"; os.makedirs(OUT, exist_ok=True)


def get(u, n=4):
    for k in range(n):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "paper-lookup/1.0"}), timeout=60))
        except urllib.error.HTTPError as e:
            err = e.code
            if e.code == 404: return None
        except Exception as e: err = e
        time.sleep(2 * (k + 1))
    print("failed", err, u[:120]); return None


def numbers(w):
    """Every number of a record of OpenAlex. A preprint and its printed paper are often one record there: it answers with the publisher's number,
    and ours, the preprint's, stands only in its list of places. Without this the whole reference list of such a paper is lost."""
    out = {(w.get("doi") or "").lower().replace("https://doi.org/", "")}
    for place in w.get("locations") or []:
        url = (place.get("landing_page_url") or "").lower(); a = re.search(r"arxiv\.org/(?:abs|pdf)/(\d{4}\.\d{4,5})", url)
        if "doi.org/" in url: out.add(url.split("doi.org/", 1)[1])
        if a: out.add("10.48550/arxiv." + a.group(1))
    return out - {""}


def word(s): return re.sub(r"[^a-z0-9]+", " ", "".join(c for c in unicodedata.normalize("NFKD", s or "") if not unicodedata.combining(c)).lower()).strip()
def authors(w): return [(word((a.get("author") or {}).get("display_name")).split() or [""])[-1] for a in (w.get("authorships") or [])[:4]]


def year(w):
    """The year of a record. For some old proceedings of the IEEE the index gives the year in which they were scanned: there the DOI knows better."""
    y, m = w.get("publication_year") or 0, re.search(r"10\.1109/[a-z0-9-]+\.((?:19|20)\d\d)\.", (w.get("doi") or "").lower())
    return int(m.group(1)) if m and abs(int(m.group(1)) - y) > 1 else y


def note_doi(s):
    head = s[:900]
    d = re.search(r"10\.\d{4,5}/[^\s\])>,;\"|]+", head)
    if d: return re.sub(r"/v\d+$", "", d.group(0).rstrip(".")).lower() if "techrxiv" in d.group(0) else d.group(0).rstrip(".").lower()
    a = re.search(r"arxiv\.org/(?:abs|pdf)/(\d{4}\.\d{4,5})", head)
    return "10.48550/arxiv." + a.group(1) if a else ""


if __name__ == "__main__":
    dois = sorted({note_doi(open(R + f, encoding="utf-8").read()) for f in os.listdir(R) if f.endswith(".md") and not f.endswith(".ko.md") and f != "README.md"} - {""})
    old = json.load(open(OUT + "refs.json", encoding="utf-8"))["papers"] if "--openalex-only" in sys.argv else {}
    D = {d: dict(openalex="", title="", year=0, authors=[], cited_by=0, oa_refs=[], cr_refs=[], cr_count=0, cr_text=[]) for d in dois}
    for d in D: D[d].update({k: v for k, v in old.get(d, {}).items() if k.startswith("cr_")})
    sel = "id,doi,title,publication_year,authorships,locations,referenced_works,cited_by_count"
    for i in range(0, len(dois), 40):
        q = "|".join(dois[i:i + 40]); r = get("https://api.openalex.org/works?per-page=100&select=" + sel + "&filter=doi:" + urllib.parse.quote(q, safe="|/():.-_"))
        if r is None: sys.exit("no answer from OpenAlex: nothing written")
        for w in r["results"]:
            for d in numbers(w) & set(D):
                if len(w["referenced_works"]) >= len(D[d]["oa_refs"]): D[d].update(openalex=w["id"][21:], title=w["title"] or "", year=year(w), authors=authors(w), cited_by=w["cited_by_count"], oa_refs=[x[21:] for x in w["referenced_works"]])
        time.sleep(1)
    print("dois", len(D), "in OpenAlex", sum(bool(x["openalex"]) for x in D.values()), "with a list there", sum(bool(x["oa_refs"]) for x in D.values()), flush=True)

    def cr(d):
        if d.startswith("10.48550/") or d in old: return d, None
        time.sleep(.5); return d, get("https://api.crossref.org/works/" + urllib.parse.quote(d, safe=""))
    with ThreadPoolExecutor(3) as ex:
        for d, r in ex.map(cr, dois):
            if not r: continue
            rf = r["message"].get("reference") or []
            D[d].update(cr_refs=sorted({x["DOI"].lower() for x in rf if x.get("DOI")}), cr_count=len(rf), cr_text=[(x.get("article-title") or x.get("volume-title") or x.get("unstructured") or "")[:300] for x in rf if not x.get("DOI")])
    print("with a list in Crossref", sum(x["cr_count"] > 0 for x in D.values()), "with neither", sum(not x["cr_count"] and not x["oa_refs"] for x in D.values()), flush=True)
    ids = sorted({x for v in D.values() for x in v["oa_refs"]}); M = {}
    for i in range(0, len(ids), 80):
        r = get("https://api.openalex.org/works?per-page=100&select=id,doi,title,publication_year,type,authorships&filter=openalex:" + "|".join(ids[i:i + 80]))
        if r is None: sys.exit("no answer from OpenAlex: nothing written")
        for w in r["results"]: M[w["id"][21:]] = [(w["doi"] or "").replace("https://doi.org/", "").lower(), w["title"], year(w), w["type"], authors(w)]
        time.sleep(.6)
    print("referenced works", len(ids), "resolved", len(M))
    json.dump({"fetched": datetime.date.today().isoformat(), "papers": D}, open(OUT + "refs.json", "w"), ensure_ascii=False); json.dump(M, open(OUT + "ids.json", "w"), ensure_ascii=False)
