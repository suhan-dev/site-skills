#!/usr/bin/env python3
"""Where every point of the earlier flat view of the research graph stands (js/graph-flat.js): research/map/places.json.

Run it after points or lines were added:   python3 research/map/scripts/places.py [map folder, default ..]
It needs numpy. The page does not work anything out by itself, so the picture is the same each time it is opened and is
there at once on a phone. A point without a place (added without running this) stands beside the points it is joined to.
The 3D view does not use these places: js/graph-shapes.js works its own out in the page, from a seeded start, so that it is the
same at every visit too.

  flat    papers gather around their topic, papers with the same references and those that we use stand closer; our own
          points are drawn to what they are joined to and to the middle. Wider than high; the page turns it on a phone.
  radial  our questions in the middle, around them our results and the gaps, outside the papers, each topic in its sector
"""
import json, sys
from pathlib import Path
import numpy as np

MAP = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent
GOLD = np.pi * (3 - np.sqrt(5))
load = lambda f: json.loads((MAP / f).read_text(encoding="utf-8"))


MID = (330, 150)  # half the width and height of the middle


def flat(papers, ours, edges, topics, seed=7, steps=600):
    ids = [p["id"] for p in papers] + [o["id"] for o in ours]
    at = {i: n for n, i in enumerate(ids)}
    n, m = len(ids), len(papers)
    group = np.array([topics.index(x["group"]) if x["group"] in topics else -1 for x in papers + ours])
    E = np.array([(at[e["from"]], at[e["to"]]) for e in edges])
    w = np.array([{"cites": 0.5, "related": 0.9 * e["weight"]}.get(e["type"], 1.0) for e in edges])
    deg = np.bincount(E.ravel(), minlength=n)
    own = np.arange(n) >= m
    question = np.array([False] * m + [o["kind"] == "question" for o in ours])
    size = np.array([sum(1 for p in papers if p["group"] == t) for t in topics], float)
    # 1. the topics: round heaps as large as their papers need, on an oval around the middle, which is for our own points
    T = len(topics)
    W = np.zeros((T, T))
    for (a, b), x in zip(E, w):
        if a < m and b < m and group[a] != group[b]:
            W[group[a], group[b]] += x
            W[group[b], group[a]] += x
    W /= np.sqrt(np.outer(size, size))
    R = 11.5 * np.sqrt(size) + 18
    best = None
    for k in range(80):
        rng = np.random.default_rng(seed * 1000 + k)
        u = rng.permutation(T) * 2 * np.pi / T + rng.uniform(0, 1)
        P = np.c_[MID[0] * 1.6 * np.cos(u), MID[1] * 1.6 * np.sin(u)]
        for s in range(400):
            D = P[:, None] - P[None]
            L = np.hypot(D[..., 0], D[..., 1]) + 1e-6
            gap = np.maximum(0, R[:, None] + R[None] + 46 - L)
            np.fill_diagonal(gap, 0)
            F = ((0.5 * gap / L)[..., None] * D - (W * 0.10)[..., None] * D).sum(1)
            c = np.hypot(P[:, 0] / (MID[0] + R), P[:, 1] / (MID[1] + R)) + 1e-6
            F -= P * np.array([0.010, 0.040])
            P = P + np.clip(F, -30, 30) * (1 - s / 500)
            P -= (P * R[:, None] ** 2).sum(0) / (R ** 2).sum()  # all around the middle, not on one side
            P = P * (1 + 0.5 * np.maximum(0, 1 / c - 1))[:, None]
        D = P[:, None] - P[None]
        far = np.hypot(P[:, 0] / (MID[0] + R), P[:, 1] / (MID[1] + R))
        cost = (W * np.hypot(D[..., 0], D[..., 1])).sum() / W.sum() + 300 * np.std(far)
        if best is None or cost < best[0]:
            best = (cost, P)
    C = best[1]
    # 2. the points
    rng = np.random.default_rng(seed)
    X = np.zeros((n, 2))
    order = np.zeros(T, int)
    for i in sorted(range(m), key=lambda i: -deg[i]):  # the most joined papers in the middle of their topic
        g, k = group[i], order[group[i]]
        order[g] += 1
        X[i] = C[g] + 12 * np.sqrt(k + 0.3) * np.array([np.cos(k * GOLD), np.sin(k * GOLD)])
    for i in range(m, n):
        near = [a if b == i else b for a, b in E if i in (a, b)]
        X[i] = 0.4 * np.mean([X[j] for j in near if j < m] or [0 * X[0]], axis=0) + rng.normal(0, 30, 2)
    r = np.where(question, 12.0, np.where(own, 8.0, 3.6 + 0.6 * np.sqrt(deg)))
    V = np.zeros_like(X)
    spring = w / np.sqrt(np.minimum(deg[E[:, 0]], deg[E[:, 1]]))
    kind = np.array([0 if a >= m and b >= m else 1 if a >= m or b >= m else 2 if group[a] != group[b] else 3 for a, b in E])
    rest = np.array([24.0, 70.0, 120.0, 18.0])[kind]  # ours to ours, ours to a paper, two topics, one topic
    pull = np.array([0.200, 0.012, 0.013, 0.050])[kind] * spring
    home = np.where(own, 0.0, np.where(deg < 2, 0.110, 0.095))
    same = (group[:, None] == group[None]) & ~own[:, None] & ~own[None]
    both = own[:, None] & own[None]
    charge = np.where(same, 15.0, np.where(both, 52.0, np.where(own[:, None] | own[None], 44.0, 14.0)))
    for s in range(steps):
        cool = 1 - s / steps
        D = X[:, None] - X[None]
        L2 = (D ** 2).sum(-1) + 1e-3
        F = ((charge / L2 * (L2 < 130 ** 2))[..., None] * D).sum(1)
        d = X[E[:, 1]] - X[E[:, 0]]
        l = np.hypot(*d.T) + 1e-6
        f = (pull * np.maximum(0, l - rest) / l)[:, None] * d
        np.add.at(F, E[:, 0], f)
        np.add.at(F, E[:, 1], -f)
        F[:m] += home[:m, None] * (C[group[:m]] - X[:m])
        F[m:] -= X[m:] * np.array([0.012, 0.034])
        V = (V + F * 0.6) * 0.6
        X = X + np.clip(V, -14, 14) * max(0.05, cool)
        L = np.sqrt(L2)  # no two points on each other
        push = np.maximum(0, r[:, None] + r[None] + 4.5 - L)
        np.fill_diagonal(push, 0)
        X = X + ((0.38 * push / L)[..., None] * D).sum(1)
    X -= (X.min(0) + X.max(0)) / 2
    return {i: [round(float(x), 1), round(float(y), 1)] for i, (x, y) in zip(ids, X)}


def ring(ids, want, radii):
    """Points on circles, in the order of the angles they want, evenly apart, one after the other on each circle."""
    ids = sorted(ids, key=lambda i: (want[i], i))
    n = len(ids)
    if not n:
        return {}
    step = 2 * np.pi / n
    off = np.angle(np.mean([np.exp(1j * (want[i] - k * step)) for k, i in enumerate(ids)]))
    return {i: (radii[k % len(radii)], off + k * step) for k, i in enumerate(ids)}


def radial(papers, ours, edges, topics, around):
    """`around`: the flat places; the sectors follow each other as the topics do there."""
    mid = {t: np.mean([around[p["id"]] for p in papers if p["group"] == t], axis=0) for t in topics}
    order = sorted(topics, key=lambda t: np.arctan2(mid[t][1], mid[t][0]))
    deg = {}
    for e in edges:
        for x in (e["from"], e["to"]):
            deg[x] = deg.get(x, 0) + 1
    gap, out, ang = 0.075, {}, {}
    free = 2 * np.pi - gap * len(order)
    u = np.arctan2(mid[order[0]][1], mid[order[0]][0])
    for t in order:
        P = sorted([p["id"] for p in papers if p["group"] == t], key=lambda i: (-deg.get(i, 0), i))
        wide = free * len(P) / len(papers)
        k, r = 0, 268.0
        while k < len(P):  # rows from the inside out, the most joined papers nearest to the middle
            fit = max(1, int(round(wide * r / 17.5)))
            row = P[k:k + fit]
            for j, i in enumerate(row):
                a = u + wide * (j + 0.5) / max(len(row), 1) if len(row) < fit else u + wide * (j + 0.5) / fit
                out[i], ang[i] = (r, a), a
            k += fit
            r += 17.0
        u += wide + gap
    near = {}
    for e in edges:
        near.setdefault(e["from"], []).append(e["to"])
        near.setdefault(e["to"], []).append(e["from"])
    mean = lambda ids, other: float(np.angle(sum(np.exp(1j * ang[i]) for i in ids if i in ang) or np.exp(1j * other)))
    first = {t: float(np.angle(np.mean([np.exp(1j * ang[p["id"]]) for p in papers if p["group"] == t]))) for t in topics}
    O = [o for o in ours if o["kind"] != "question"]
    Q = [o for o in ours if o["kind"] == "question"]
    want = {o["id"]: mean(near.get(o["id"], []), first.get(o["group"], 0)) for o in O}
    put = ring(list(want), want, [214.0, 184.0, 154.0])
    out.update(put)
    ang.update({i: a for i, (r, a) in put.items()})
    want = {o["id"]: mean(near.get(o["id"], []), first.get(o["group"], 0)) for o in Q}
    out.update(ring(list(want), want, [92.0, 48.0]))
    return {i: [round(float(r * np.cos(a)), 1), round(float(r * np.sin(a)), 1)] for i, (r, a) in out.items()}


def data():
    """The points and lines of the page: a paper with several notes is one point (build.py, map_data)."""
    papers, ours, edges = load("papers.json"), load("ours.json"), load("edges.json")
    main = [p for p in papers if p.get("main", True)]
    known = {p["id"]: p for p in main}
    first = {p["id"]: p["id"] for p in main}
    for p in papers:
        same = p.get("same_as") or []
        first.setdefault(p["id"], next((x for x in ([same] if isinstance(same, str) else same) if x in known), ""))
    names = set(known) | {o["id"] for o in ours}
    lines = {}
    for e in edges:
        a, b = first.get(e["from"], e["from"]), first.get(e["to"], e["to"])
        if a in names and b in names and a != b:
            lines.setdefault((a, b, e["type"]), {**e, "from": a, "to": b})
    papers = list(known.values())
    topics = sorted({p["group"] for p in papers}, key=lambda t: (-sum(p["group"] == t for p in papers), t))
    return papers, ours, list(lines.values()), topics


if __name__ == "__main__":
    D = data()
    out = {"flat": flat(*D)}
    out["radial"] = radial(*D, out["flat"])
    (MAP / "places.json").write_text(json.dumps(out, separators=(",", ":")) + "\n", encoding="utf-8")
    print({k: len(v) for k, v in out.items()})
