#!/usr/bin/env python3
"""Builds the paper side of the research graph. Standard library only, nothing is fetched here.

Usage: python3 build_papers.py <repo>/references [out folder, default ..]
Reads  <repo>/references/notes/*.md, notes.csv     which notes exist, and their topic, evidence, how far they were read, who made them
       text/one-en.txt, text/one-ko.txt, text/cite-roles.txt     sentences, written by hand from the notes, in the technical terms of ../WORDS.md
       text/cites-from-pdf.csv     citations read in the papers themselves (cites_from_pdf.py), by note id
       raw/refs.json, raw/ids.json     reference lists, from fetch_refs.py and retry_refs.py
       <out>/config.json      the words that may stand in notes.csv
Writes papers.json, edges-papers.json (types cites and related), groups.json. `used_by` is written as 0 here: run merge_map.py afterwards, it counts it.
A note: the first line "# title"; one of the next lines names the paper, "Authors · Venue · Year · [DOI](https://doi.org/…)" (or "- DOI: …",
as references-library writes it). The year is the last "· 19xx/20xx" of that line, else the first four digits of the file name.

Rules
- One point per note. A paper with two or three notes has one main note (the shortest file name); the others carry `same_as`,
  and all lines of the paper go to the main note. `same_as` lines are not drawn as edges.
- cites: the later paper has the earlier one in its reference list (OpenAlex or Crossref, matched by DOI, OpenAlex id or full title),
  or its PDF shows it (text/cites-from-pdf.csv, from cites_from_pdf.py), or text/cite-roles.txt says how it uses the earlier one.
- overlap of two papers = shared references / sqrt(length of list 1 x length of list 2). Lists with fewer than MIN_LIST entries are not compared.
- related: overlap >= THRESHOLD, at least MIN_SHARED shared references, no cites line between the two,
  and one of the two is among the KEEP nearest papers of the other. A paper without a reference list gets no related line.
- weight: overlap / FULL, cut at 1; a cites line has at least CITE_MIN, because a citation is a link even when the lists differ.
"""
import sys, os, re, csv, json, math, collections, itertools
H = os.path.dirname(os.path.abspath(__file__)); REF = sys.argv[1] + "/"; OUT = (sys.argv[2] if len(sys.argv) > 2 else H + "/..") + "/"
THRESHOLD, MIN_SHARED, MIN_LIST, KEEP, FULL, CITE_MIN = 0.15, 3, 5, 3, 0.4, 0.25
NOT_SAME = {}   # note id → "": a note on several papers whose first link is the paper of another note (it would become that paper's twin)
CONF = json.load(open(OUT + "config.json", encoding="utf-8"))
TOPICS, EVIDENCE, READ = [t["en"] for t in CONF["topics"]], list(CONF["evidence"]), CONF.get("read", ["full text", "part", "abstract"])


def rows(p): return list(csv.DictReader(open(p, encoding="utf-8")))
def norm(s): return re.sub(r"[^a-z0-9]+", " ", (s or "").lower()).strip()


def text(p, n=2):
    d = {}
    for l in open(H + "/text/" + p, encoding="utf-8"):
        if l.strip() and l[0] != "#":
            f = l.rstrip("\n").split(" | "); assert len(f) == n, l; d[f[0]] = f[1] if n == 2 else f[1:]
    return d


def note(i):
    s = open(REF + "notes/" + i + ".md", encoding="utf-8").read(); L = [x for x in s.split("\n") if x.strip()]
    title = L[0].lstrip("# ").strip(); meta = next((x for x in L[1:6] if (" · " in x and "](" in x) or re.match(r"[-*]\s*DOI:", x)), "")
    d = re.search(r"10\.\d{4,5}/[^\s\])>,;\"|]+", meta); a = re.search(r"arxiv\.org/(?:abs|pdf)/(\d{4}\.\d{4,5})", meta, re.I)
    return title, meta, re.sub(r"/v\d+$", "", d.group(0).rstrip(".").lower()) if d else "10.48550/arxiv." + a.group(1) if a else ""


EN, KO, ROLE = text("one-en.txt"), text("one-ko.txt"), text("cite-roles.txt", 3)
meta = {r["file"][:-3]: r for r in rows(REF + "notes.csv")}; files = sorted(f[:-3] for f in os.listdir(REF + "notes") if f.endswith(".md") and not f.endswith(".ko.md") and f != "README.md" and not f.startswith("_"))
if set(meta) != set(files): sys.exit("notes.csv and references/notes differ: " + ", ".join(sorted(set(meta) ^ set(files))))
bad = [i for i in files if not set(meta[i]["topic"].split(";")) <= set(TOPICS) or meta[i]["evidence"] not in EVIDENCE or meta[i]["read"] not in READ]
if bad: sys.exit("notes.csv: a topic, evidence or read that config.json does not know, for: " + ", ".join(bad))
miss = [i for i in files if i not in EN or i not in KO]
if miss: sys.exit("no sentence yet for: " + ", ".join(miss))

# notes, papers, twins
P, by = {}, collections.defaultdict(list)
for i in files:
    title, m, doi = note(i); r = meta[i]; doi = NOT_SAME.get(i, doi); topics = r["topic"].split(";")
    y = re.findall(r"· ((?:19|20)\d\d)\b", m); year = int(i[:4]) if not y else int(y[-1])
    suffix = (" (Only the abstract was read.)", " (초록만 읽었다.)") if r["read"] == "abstract" else ("", "")
    P[i] = dict(id=i, title=title, year=year, group=topics[0], topics=topics, org=r.get("org", ""), evidence=r["evidence"], read=r["read"], doi=doi, one=dict(en=EN[i] + suffix[0], ko=KO[i] + suffix[1]))
    if doi: by[doi].append(i)
main = {}
for d, v in by.items():
    m = min(v, key=lambda x: (len(x), x))
    for i in v: main[i] = m
for i in files: main.setdefault(i, i)
for i in files:
    tw = [j for j in files if j != i and main[j] == main[i]]
    if tw: P[i]["same_as"] = [main[i]] if main[i] != i else tw
    if main[i] != i: P[i]["main"] = False

# reference lists
J = json.load(open(H + "/raw/refs.json")); D, W = J["papers"], json.load(open(H + "/raw/ids.json"))
lib = {d: main[v[0]] for d, v in by.items()}; wid = {D[d]["openalex"]: m for d, m in lib.items() if d in D and D[d]["openalex"]}
tit = {norm(P[m]["title"]): m for m in set(lib.values()) if len(norm(P[m]["title"])) > 30}; R, HOW, NOLIST = {}, {}, []
for d, m in lib.items():
    v = D.get(d) or D.get(d + "/v1") or dict(oa_refs=[], cr_refs=[], cr_text=[]); s = {}
    def put(k, w): s.setdefault(k, set()).add(w)
    for x in v["cr_refs"]: put(lib.get(x, x), "Crossref")
    for x in v["oa_refs"]:
        q = W.get(x) or ["", "", 0]; put(wid.get(x) or lib.get(q[0]) or tit.get(norm(q[1])) or q[0] or x, "OpenAlex")
    for x in v["cr_text"]:
        t = norm(x); h = [m2 for k, m2 in tit.items() if k in t]
        if h: put(h[0], "Crossref")
    s.pop(m, None); s.pop(d, None); R[m] = set(s); HOW[m] = s
    if not s: NOLIST.append(m)
NOLIST += [i for i in files if main[i] == i and i not in R]

pdfc = set()
for r in rows(H + "/text/cites-from-pdf.csv"):   # also read from the reference sections of our text copies
    a, b = main.get(r["citing"]), main.get(r["cited"])
    if a and b and a != b and a not in NOT_SAME: pdfc.add((a, b))
role = {}
for k, (en, ko) in ROLE.items():   # "later note>earlier note | how it uses it | the same in Korean"
    a, b = (main.get(x) for x in k.split(">"))
    if not a or not b: sys.exit("text/cite-roles.txt: no such note in " + k)
    role[a, b] = (en, ko)

def over(a, b):
    A, B = R.get(a, ()), R.get(b, ())
    if len(A) < MIN_LIST or len(B) < MIN_LIST: return 0, 0
    k = len(A & B); return k / math.sqrt(len(A) * len(B)), k
def wt(o): return round(min(1, o / FULL), 2)

E, seen = [], set()
cite = {(a, b) for a in R for b in R[a] if b in P} | set(role) | pdfc
odd = sorted((a, b) for a, b in cite if P[b]["year"] > P[a]["year"] + 1)
for a, b in sorted(cite - set(odd)):
    o, k = over(a, b); src = sorted(HOW.get(a, {}).get(b, [])); en, ko = role.get((a, b), ("", ""))
    if en: why = dict(en="The later paper " + en + ".", ko="후속 논문이 " + ko + "."); s = "research/map/scripts/text/cite-roles.txt (read in the paper)" + "".join("; reference list from " + x for x in src)
    else: why = dict(en="The later paper lists the earlier one in its references.", ko="후속 논문의 참고문헌 목록에 선행 논문이 있다."); s = "reference list from " + " and ".join(src) if src else "reference section of the PDF"
    if k: why["en"] += f" They share {k} reference" + ("s." if k > 1 else "."); why["ko"] += f" 두 논문의 공통 참고문헌은 {k}편이다."
    E.append({"from": a, "to": b, "type": "cites", "weight": max(CITE_MIN, wt(o)), "overlap": round(o, 3), "shared": k, "why": why, "source": s}); seen |= {(a, b), (b, a)}
near = collections.defaultdict(list); allp = 0; same = [0, 0, 0, 0]
for a, b in itertools.combinations(sorted(R), 2):
    if len(R[a]) < MIN_LIST or len(R[b]) < MIN_LIST: continue
    o, k = over(a, b); t = bool(set(P[a]["topics"]) & set(P[b]["topics"])); same[0] += t; same[1] += 1
    if o < THRESHOLD or k < MIN_SHARED: continue
    same[2] += t; same[3] += 1
    if (a, b) in seen: continue
    near[a].append((-o, b, k)); near[b].append((-o, a, k)); allp += 1
rel = {tuple(sorted((a, b))): (-o, k) for a in near for o, b, k in sorted(near[a])[:KEEP]}
for (a, b), (o, k) in sorted(rel.items()):
    if P[a]["year"] < P[b]["year"]: a, b = b, a
    E.append({"from": a, "to": b, "type": "related", "weight": wt(o), "overlap": round(o, 3), "shared": k,
              "why": dict(en=f"They share {k} references, an overlap of {o*100:.0f} % (the lists have {len(R[a])} and {len(R[b])} entries). Neither cites the other in the lists that we have.",
                          ko=f"공통 참고문헌은 {k}편이고, 중첩 비율은 {o*100:.0f} %다(두 목록은 {len(R[a])}편과 {len(R[b])}편). 확보한 목록에는 서로 인용한 기록이 없다."),
              "source": "reference lists from OpenAlex and Crossref, research/map/scripts/build_papers.py"})

# counts
cited = collections.Counter(e["to"] for e in E if e["type"] == "cites")
for i in files: P[i].update(cited_in_library=cited[main[i]], used_by=0)   # merge_map.py fills used_by
papers = [P[i] for i in files]; G = {}; one = [i for i in files if main[i] == i]
for g in sorted({p["group"] for p in papers}, key=lambda g: (-sum(p["group"] == g for p in papers), g)):
    n = [p for p in papers if p["group"] == g]; m = [p for p in n if main[p["id"]] == p["id"]]; ids = {p["id"] for p in m}
    G[g] = dict(notes=len(n), papers=len(m), second_topic=sum(g in p["topics"][1:] for p in papers), by_year=dict(sorted(collections.Counter(p["year"] for p in m).items())),
                by_evidence=dict(collections.Counter(p["evidence"] for p in m).most_common()), by_read=dict(collections.Counter(p["read"] for p in m).most_common()),
                cites_inside=sum(e["type"] == "cites" and e["from"] in ids and e["to"] in ids for e in E), cites_out=sum(e["type"] == "cites" and (e["from"] in ids) != (e["to"] in ids) for e in E),
                most_cited=[dict(id=p["id"], cited_in_library=p["cited_in_library"]) for p in sorted(m, key=lambda p: (-p["cited_in_library"], p["id"]))[:5] if p["cited_in_library"]])
info = dict(reference_lists_fetched=J["fetched"], notes=len(files), papers=len(one), papers_with_reference_list=len(one) - len(NOLIST), papers_without_reference_list=[dict(id=i, doi=P[i]["doi"]) for i in sorted(NOLIST)],
            lines=dict(cites=sum(e["type"] == "cites" for e in E), cites_with_reason=sum((e["from"], e["to"]) in role for e in E if e["type"] == "cites"), related=len(rel), related_before_nearest=allp),
            papers_without_any_line=sorted(set(one) - {x for e in E for x in (e["from"], e["to"])}), dropped_newer_cited=odd,
            rule=dict(threshold=THRESHOLD, min_shared=MIN_SHARED, min_list=MIN_LIST, nearest_kept=KEEP, full_weight_at=FULL, cites_min_weight=CITE_MIN,
                      why_threshold=f"Two random papers of the library share a topic in {100*same[0]/max(1, same[1]):.0f} % of the pairs. Among the pairs at or above the threshold it is {100*same[2]/max(1, same[3]):.0f} %. A lower threshold adds many pairs that are close to chance."))   # max(1, …): a small library may have no pair yet
def dump(n, x): open(OUT + n, "w", encoding="utf-8").write(json.dumps(x, ensure_ascii=False, indent=1) + "\n")
dump("papers.json", papers); dump("edges-papers.json", E); dump("groups.json", dict(info=info, groups=G))
print(json.dumps(info, ensure_ascii=False, indent=1)[:6000]); print({g: (v["notes"], v["papers"], v["most_cited"][:2]) for g, v in G.items()})
