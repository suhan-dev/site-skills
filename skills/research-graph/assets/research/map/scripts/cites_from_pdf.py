#!/usr/bin/env python3
"""Citations read from the reference section of our own text copies of the papers. The texts are not in the repository, only the found pairs are.
Usage: python3 cites_from_pdf.py <repo>/references <papers folder with index.csv and text/>     writes text/cites-from-pdf.csv (citing, cited)
A pair counts when the full title of the cited paper (more than 30 letters) stands in the reference section, spaces and signs ignored.
A list of "articles you may be interested in" at the end of a PDF is cut off first: it is not a citation."""
import sys, re, csv, os
PAP = sys.argv[2] + "/"
H = os.path.dirname(os.path.abspath(__file__))
def flat(s): return re.sub(r"[^a-z0-9]+", "", s.lower())
REF = sys.argv[1] + "/"; T, DOI = {}, {}
for f in sorted(os.listdir(REF + "notes")):
    if f.endswith(".md") and not f.endswith(".ko.md") and f != "README.md":
        s = open(REF + "notes/" + f, encoding="utf-8").read(); L = [x for x in s.split("\n") if x.strip()]; m = next((x for x in L[1:6] if (" · " in x and "](" in x) or re.match(r"[-*]\s*DOI:", x)), "")   # as build_papers.py reads a note
        d = re.search(r"10\.\d{4,5}/[^\s\])>,;\"|]+", m); T[f[:-3]] = flat(L[0].lstrip("# ")); DOI[f[:-3]] = d.group(0).rstrip(".").lower() if d else ""
texts = {f[:-4]: f for f in os.listdir(PAP + "text") if f.endswith(".txt")}; idx = {}
for r in csv.DictReader(open(PAP + "index.csv", encoding="utf-8")):
    k = next((r[c] for c in r if c in ("file", "pdf", "key", "name")), "").replace(".pdf", "").split("/")[-1]
    if r.get("doi"): idx[r["doi"].lower()] = k
out, used = [], 0
for i in T:
    k = i if i in texts else idx.get(DOI[i], "")
    if k not in texts: continue
    s = open(PAP + "text/" + texts[k], encoding="utf-8", errors="ignore").read(); s = re.split(r"(?i)articles you may be interested in", s)[0]; h = [m.start() for m in re.finditer(r"(?im)^\W*(?:\d+\W*)?r\s?e\s?f\s?e\s?r\s?e\s?n\s?c\s?e\s?s\b", s)]
    ref = flat(s[h[-1]:] if h else s[int(len(s) * .75):]); used += 1
    for j, t in T.items():
        if j != i and len(t) > 30 and t != T[i] and t in ref: out.append((i, j))
with open(H + "/text/cites-from-pdf.csv", "w", newline="") as f: w = csv.writer(f); w.writerow(["citing", "cited"]); w.writerows(sorted(out))
print("notes with a text copy", used, "pairs", len(out))
