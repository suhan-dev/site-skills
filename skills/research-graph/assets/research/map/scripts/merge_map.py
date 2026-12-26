#!/usr/bin/env python3
"""Joins the two halves of the research graph and checks them. Standard library only, nothing is fetched.

Usage: python3 merge_map.py <repo> [data folder, default ..]      (exit code 1 if something is wrong)
Reads  ours.json         our questions, results and gaps          (written by hand)
       edges_ours.json   lines that start at our points           (written by hand: from, to, type, why, source)
       papers.json, edges-papers.json                             (from build_papers.py)
       config.json       the topics, where a report is, where the verification rows are, the words that must not stand anywhere
       <repo>/research/reports, code, verification, references     the evidence (the places are in config.json)
Writes edges.json        all lines, with a weight
       papers.json       only the field `used_by` is counted again
       counts.json       the numbers that the page may show
The first site also checked its Progress and Story files here (progress.json, story.json); they are not part of this skill.

Weight of a line
- From our point to a paper (uses, agrees, disagrees, prior, near): 0.3 + 0.1 x n, at most 1. n = how many sentences and table rows
  of the source document cite that paper. n = 0 is an error: such a line has no evidence.
- Between two of our points: answers 0.8, leads 0.5, replaces 0.5 (fixed by the type).
- Between two papers: from build_papers.py, by the references that both share.
used_by = number of lines uses, agrees, disagrees and prior that reach the paper.
"""
import collections, csv, glob, json, os, re, sys

H = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(sys.argv[1]); D = sys.argv[2] if len(sys.argv) > 2 else os.path.join(H, "..")
FIXED = {"answers": 0.8, "leads": 0.5, "replaces": 0.5}
TO_PAPER = {"uses", "agrees", "disagrees", "prior", "near"}
STATUS = {"confirmed", "mixed", "withdrawn", "open"}; BASIS = {"measured", "calculation", "paper", "given", "none"}
CONF = json.load(open(os.path.join(D, "config.json"), encoding="utf-8"))
REPORT = CONF.get("reports", "research/reports/{id}.md")   # where the report named in links.report is
# Never in a text of the graph: paths of a computer, mail addresses, phone numbers, and the words the team rules out (config.json "never")
NEVER = [r"/mnt/", r"/tmp", r"[\w.]+@[\w.]+\.\w+", r"(?<![\d.-])\+?\d{2,3}[- ]\d{3,4}[- ]\d{4}(?![\d-])"] + CONF.get("never", [])
NICK = {k: r"\b(" + "|".join(v) + r")\b" if k == "en" else "|".join(v) for k, v in CONF.get("nicknames", {}).items() if v}   # nicknames that WORDS.md rules out
err, warn = [], []


def load(n, default=None):
    p = os.path.join(D, n)
    if not os.path.exists(p):
        if default is None: sys.exit("missing " + n)
        warn.append("no " + n + " yet"); return default
    x = json.load(open(p, encoding="utf-8")); return x if isinstance(x, list) else next(v for v in x.values() if isinstance(v, list))


def dump(n, x): open(os.path.join(D, n), "w", encoding="utf-8").write(json.dumps(x, ensure_ascii=False, indent=1) + "\n")


ours, mine, papers, pp = load("ours.json"), load("edges_ours.json"), load("papers.json", []), load("edges-papers.json", [])
NOTES = {os.path.basename(f)[:-3] for f in glob.glob(REPO + "/references/notes/*.md") if not f.endswith(".ko.md") and not os.path.basename(f).startswith("_")} - {"README"}
P = {p["id"]: p for p in papers}; O = {o.get("id"): o for o in ours}
MAIN = {p["id"]: (p["same_as"][0] if p.get("main") is False else p["id"]) for p in papers}
VER = {r["id"]: r["status"] for f in glob.glob(os.path.join(REPO, CONF.get("verification", "verification/*/*.csv"))) for r in csv.DictReader(open(f, encoding="utf-8-sig"))}
GROUPS = {t["en"] for t in CONF["topics"]}


# --- evidence: how often does a document cite a paper
def keys(i):
    """Everything by which a document may point at the paper of note i."""
    t = open(f"{REPO}/references/notes/{i}.md", encoding="utf-8").read()[:3000]
    k = {d.rstrip(".").lower() for d in re.findall(r"10\.\d{4,9}/[^\s\])>,;\"|`]+", t)[:1]} | set(re.findall(r"arxiv\.org/(?:abs|pdf)/(\d{4}\.\d{4,5})", t, re.I)[:1])
    k = {re.sub(r"^10\.48550/arxiv\.", "", x) for x in k}
    if not k: k = {u.rstrip(".,") for u in re.findall(r"https?://[^\s\])>]+", t)[:1]}   # no DOI: the link of the paper
    k |= set(re.findall(r"patent[s]?[^\n]{0,60}?(US ?[\d,/]{7,})", t)[:2]); return k | {i + ".md"}


DOC = {}
def doc(src):
    if src not in DOC:
        p = os.path.join(REPO, src); DOC[src] = open(p, encoding="utf-8").read() if os.path.isfile(p) else None
    return DOC[src]


def cited(src, i):
    t = doc(src); ids = [i] + P.get(i, {}).get("same_as", []); ks = set().union(*(keys(x) for x in ids if x in NOTES))
    body, _, ref = t.partition("\n## References\n"); n = 0
    if ref:
        nums = [int(m[1]) for m in re.finditer(r"(?m)^(\d+)\. (.*)$", ref) if any(k.lower() in m[2].lower() for k in ks)]
        for l in body.split("\n"):
            for s in re.split(r"(?<=[.!?])\s+(?=[A-Z*\-])", l):
                got = set()
                for g in re.findall(r"\[(\d+(?:\s*[,–-]\s*\d+)*)\](?!\()", s):
                    for q in g.split(","):
                        a = [int(x) for x in re.findall(r"\d+", q)]; got |= set(range(a[0], a[-1] + 1))
                n += bool(got & set(nums))
    return n + sum(any(k.lower() in l.lower() for k in ks) for l in body.split("\n"))


# --- our points
def both(x, where, keys_=("en", "ko")):
    if not isinstance(x, dict) or any(not str(x.get(k, "")).strip() for k in keys_): err.append(f"{where}: text missing in one language")


def words(x, where):
    s = json.dumps(x, ensure_ascii=False)
    for n in NEVER:
        m = re.search(n, s)
        if m: err.append(f"{where}: '{m[0]}' must not be here")
    for l, r in NICK.items():
        m = re.findall(r, " ".join(re.findall(rf'"{l}": "([^"]*)"', s)), re.I)
        if m: warn.append(f"{where}: nickname instead of the technical term ({l}): {m}")


for o in ours:
    i = o.get("id", "?"); k = o.get("kind")   # .get: a point that lacks a field is named, not a crash
    for f in ("title", "plain", "why_status", "short") + (("next",) if k == "gap" else ()): both(o.get(f), f"{i}.{f}")
    if k not in ("question", "result", "gap"): err.append(f"{i}: kind {k}")
    if o.get("status") not in STATUS: err.append(f"{i}: status {o.get('status')}")
    if o.get("group") not in GROUPS: err.append(f"{i}: group {o.get('group')} is no topic of config.json")
    if k == "gap" and o.get("gap_kind") not in ("literature", "ours"): err.append(f"{i}: gap_kind")
    if k == "result" and o.get("status") != "withdrawn" and o.get("basis") not in BASIS: err.append(f"{i}: basis")
    if k == "result" and "assumed" not in o: err.append(f"{i}: assumed")
    sh = o.get("short") if isinstance(o.get("short"), dict) else {}
    if len(sh.get("en", "")) > 28 or len(sh.get("ko", "")) > 26: warn.append(f"{i}: short name too long")   # the name under a point
    L = o.get("links", {})
    if "report" in L and not os.path.exists(os.path.join(REPO, REPORT.format(id=L["report"]))): err.append(f"{i}: no report {L['report']}")
    if "code" in L and not os.path.exists(f"{REPO}/{L['code']}"): err.append(f"{i}: no code {L['code']}")
    for v in L.get("verification", []):
        if v not in VER: err.append(f"{i}: no verification row {v}")
        elif VER[v] == "rejected" and o.get("status") != "withdrawn": warn.append(f"{i} ({o.get('status')}): row {v} is rejected")
        elif VER[v] == "pending" and o.get("status") == "confirmed": warn.append(f"{i} (confirmed): row {v} is pending")
    if k == "result" and o.get("status") == "confirmed" and not any(VER.get(v) == "verified" for v in L.get("verification", [])) and o.get("basis") != "given": err.append(f"{i}: confirmed without a verified row")
    words(o, i)
if len(O) != len(ours): err.append("an id is used twice in ours.json")

# --- lines
out, seen, used, touched = [], set(), collections.Counter(), collections.Counter()
for e in mine:
    a, b, t = e.get("from"), e.get("to"), e.get("type"); w = f"{a} {t} {b}"
    both(e.get("why"), w); words(e, w)
    if (a, b, t) in seen: err.append(w + ": twice")
    seen.add((a, b, t))
    if a not in O: err.append(w + ": unknown start"); continue
    if not e.get("source") or doc(e["source"]) is None: err.append(f"{w}: no file {e.get('source') or '(no source)'}"); continue
    if t in FIXED:
        if b not in O: err.append(w + ": unknown end"); continue
        ka, kb = O[a], O[b]
        if t == "answers" and (ka.get("kind"), kb.get("kind")) != ("result", "question"): err.append(w + ": must go from a result to a question")
        if t == "replaces" and (ka.get("status") == "withdrawn" or kb.get("status") != "withdrawn"): err.append(w + ": must go from a standing to a withdrawn result")
        out.append({**e, "weight": FIXED[t]}); touched[b] += 1
    elif t in TO_PAPER:
        if b not in NOTES: err.append(w + ": no such note"); continue
        if t == "near" and O[a]["kind"] != "gap": err.append(w + ": near starts at a gap")
        n = cited(e["source"], b)
        if not n: err.append(f"{w}: {e['source']} does not cite this paper")
        b = MAIN.get(b, b); out.append({**e, "to": b, "weight": round(min(1, 0.3 + 0.1 * n), 2), "cited_times": n}); used[b] += t != "near"
    else: err.append(w + ": unknown type")
    touched[a] += 1
for i in O:
    if not touched[i]: err.append(i + ": no line")
for e in pp:
    for x in (e["from"], e["to"]):
        if x not in P: err.append(f"paper line {e['from']} {e['type']} {e['to']}: {x} is not in papers.json")
    both(e.get("why"), f"{e['from']} {e['type']} {e['to']}")
    if not e.get("source"): err.append(f"{e['from']} {e['to']}: no source")
if papers and {p["id"] for p in papers} != NOTES: err.append("papers.json and references/notes differ: " + ", ".join(sorted({p["id"] for p in papers} ^ NOTES)[:10]))

if papers:
    for p in papers: p["used_by"] = used[p["id"]] if p.get("main") is not False else 0
    dump("papers.json", papers)
dump("edges.json", out + pp)
cnt = lambda it: dict(collections.Counter(it).most_common())
counts = {"ours": len(ours), "kinds": cnt(o["kind"] for o in ours), "result_status": cnt(o["status"] for o in ours if o["kind"] == "result"), "result_basis": cnt(o["basis"] for o in ours if "basis" in o),
          "gaps": cnt(o["gap_kind"] for o in ours if o["kind"] == "gap"), "notes": len(NOTES), "papers": len(set(MAIN.values())), "lines": len(out) + len(pp), "line_types": cnt(e["type"] for e in out + pp), "papers_linked_to_ours": len({e["to"] for e in out if e["type"] in TO_PAPER})}
dump("counts.json", counts)
print(json.dumps(counts, ensure_ascii=False, indent=1))
for x in warn: print("note:", x)
for x in err: print("ERROR:", x)
print("errors:", len(err)); sys.exit(bool(err))
