#!/usr/bin/env python3
"""Second, slower pass over the Crossref lists that fetch_refs.py did not get (answer 429), and OpenAlex titles of the new works.
Usage: python3 retry_refs.py"""
import json, time, urllib.parse
from fetch_refs import get, OUT
J = json.load(open(OUT + "refs.json")); D = J["papers"]; todo = [d for d, v in D.items() if not v["cr_count"] and not d.startswith("10.48550/") and not v.get("cr_ok")]
print("to ask again", len(todo), flush=True)
for d in todo:
    r = get("https://api.crossref.org/works/" + urllib.parse.quote(d, safe=""), 3); time.sleep(1.2)
    if not r: continue
    rf = r["message"].get("reference") or []
    D[d].update(cr_ok=True, cr_refs=sorted({x["DOI"].lower() for x in rf if x.get("DOI")}), cr_count=len(rf), cr_text=[(x.get("article-title") or x.get("volume-title") or x.get("unstructured") or "")[:300] for x in rf if not x.get("DOI")])
json.dump(J, open(OUT + "refs.json", "w"), ensure_ascii=False)
print("with a list in Crossref", sum(x["cr_count"] > 0 for x in D.values()), "with neither", [d for d, x in D.items() if not x["cr_count"] and not x["oa_refs"]])
