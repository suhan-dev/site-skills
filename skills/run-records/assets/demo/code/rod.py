#!/usr/bin/env python3
"""The demo's simulation: how long a warm metal rod needs to cool, by three numerical schemes and by chance.

It is small but real: every number in demo/records/ comes from here. Standard library only.

  python3 rod.py OUT_DIR        compute the six cases and write one run record each (a few seconds)

A rod of 0.5 m aluminium starts at 60 C everywhere, its ends are held at 20 C from t = 0:
  dT/dt = alpha * d2T/dx2 - m * (T - 20),   m = 4 h / (rho c d)   (loss to the air along the rod, 0 when h = 0)
The exact answer is a sum of sine waves, so the error of a scheme can be measured.
"""
import json
import math
import random
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools"))
from run_record import run_info  # noqa: E402

L, ALPHA, RHO_C, D = 0.5, 9.8e-5, 2.43e6, 0.01  # m, m2/s, J/(m3 K), m
HOT, COLD = 40.0, 20.0                           # K above the ends at the start, C of the ends


def loss(h):
    return 4 * h / (RHO_C * D)


def exact(x, t, h=0.0, terms=200):
    """The excess temperature at x after t seconds, from the series."""
    s = 0.0
    for i in range(terms):
        n = 2 * i + 1
        e = ALPHA * (n * math.pi / L) ** 2 * t
        if e > 60:
            break
        s += 4 / (n * math.pi) * math.sin(n * math.pi * x / L) * math.exp(-e)
    return HOT * s * math.exp(-loss(h) * t)


def step_explicit(u, r, md):
    return [0.0] + [u[i] + r * (u[i - 1] - 2 * u[i] + u[i + 1]) - md * u[i] for i in range(1, len(u) - 1)] + [0.0]


def step_theta(u, r, md, theta):
    """One step of the theta scheme (1: implicit Euler, 0.5: Crank-Nicolson), a tridiagonal system solved by elimination."""
    n = len(u) - 2
    a, b = -theta * r, 1 + theta * (2 * r + md)
    q = 1 - theta
    rhs = [u[i] + q * (r * (u[i - 1] - 2 * u[i] + u[i + 1]) - md * u[i]) for i in range(1, n + 1)]
    c, d = [0.0] * n, [0.0] * n
    c[0], d[0] = a / b, rhs[0] / b
    for i in range(1, n):
        w = b - a * c[i - 1]
        c[i], d[i] = a / w, (rhs[i] - a * d[i - 1]) / w
    out = [0.0] * n
    out[-1] = d[-1]
    for i in range(n - 2, -1, -1):
        out[i] = d[i] - c[i] * out[i + 1]
    return [0.0] + out + [0.0]


def solve(scheme, nodes, dt, end, h=0.0, every=60.0):
    """-> ([(t, profile) every `every` seconds], the time at which the middle is within 1 K, steps)"""
    dx = L / (nodes - 1)
    r, md = ALPHA * dt / dx ** 2, loss(h) * dt
    step = {"explicit": lambda u: step_explicit(u, r, md), "implicit": lambda u: step_theta(u, r, md, 1.0), "crank-nicolson": lambda u: step_theta(u, r, md, 0.5)}[scheme]
    u = [0.0] + [HOT] * (nodes - 2) + [0.0]
    mid, t, out, within, n = nodes // 2, 0.0, [], None, 0
    steps = round(end / dt)
    keep = round(every / dt)
    while n < steps:
        was = u[mid]
        u = step(u)
        n += 1
        t = n * dt
        if within is None and u[mid] <= 1:
            within = t - dt * (math.log(1 / u[mid]) / math.log(was / u[mid]))  # between two steps the decay is exponential
        if n % keep == 0:
            out.append((t, u))
    return out, within, steps


def errors(out, nodes, h=0.0):
    e = [abs(v - exact(i * L / (nodes - 1), t, h)) for t, u in out for i, v in enumerate(u)]
    return max(e), sum(e) / len(e)


ROD = [
    {"symbol": "L", "meaning": "length of the rod", "value": 0.5, "unit": "m", "source": "the test rod"},
    {"symbol": "alpha", "meaning": "thermal diffusivity", "value": ALPHA, "unit": "m2/s", "source": "aluminium, table value"},
    {"symbol": "T0", "meaning": "temperature at the start", "value": 60, "unit": "C", "source": "assumed; the oven gives 55 to 65"},
    {"symbol": "Tend", "meaning": "temperature of both ends", "value": 20, "unit": "C", "source": "assumed; the room"},
]
LABEL = {"explicit": "Explicit scheme", "implicit": "Implicit Euler", "crank-nicolson": "Crank-Nicolson"}
FMT = "run-record/1"


def scheme_run(date, who, scheme, nodes, dt, tag="", reference=None):
    t0 = time.perf_counter()
    out, within, steps = solve(scheme, nodes, dt, 1200)
    worst, mean = errors(out, nodes)
    again = solve(scheme, nodes, dt, 1200)
    rec = {
        "format": FMT, "id": f"{date}_{who}_{scheme}-{nodes}{tag}", "title": f"{LABEL[scheme]}, {nodes} points, step {dt:g} s", "task": "T1", "status": "check",
        "conditions": {
            "purpose": "Which scheme is accurate enough for the study of the loss to the air",
            "target": "one straight aluminium rod, 0.5 m, 10 mm thick, warm everywhere at the start",
            "model_on": ["conduction along the rod", "ends held at 20 C"], "model_off": ["loss to the air", "contact at the ends", "spread between rods"],
            "parameters": ROD,
            "operation": "1200 s of cooling, compared with the exact series every 60 s at every point",
            "environment": "still air at 20 C",
            "numerics": f"{LABEL[scheme]}; {nodes} points; step {dt:g} s; {steps} steps",
            "random": "none",
            "run": info(t0),
            "repeat": same(again == (out, within, steps)),
            "limits": "Compared with the exact series only. A constant start is the hardest case: the ends jump by 40 K at t = 0.",
        },
        "metrics": [
            {"name": "error_worst", "case": "60 to 1200 s", "value": round(worst, 5), "unit": "K", "limit": 0.1},
            {"name": "error_mean", "case": "60 to 1200 s", "value": round(mean, 6), "unit": "K"},
            {"name": "time_to_1K", "case": "model, middle", "value": round(within, 2), "unit": "s"},
        ],
    }
    if reference:
        # both within 0.1 K, so the comparison is at equal error: the best of 30 runs each, in turn
        a, b = [], []
        for _ in range(30):
            a.append(clock("explicit", 41, 0.75)), b.append(clock(scheme, nodes, dt))
        rec["baseline"] = reference
        rec["metrics"].append({"name": "speedup", "value": round(min(a) / min(b), 2), "unit": "-", "versus": {"reference": "explicit scheme", "unknowns": nodes - 2, "error": "both within 0.1 K", "cores": 1}})
    return rec


def clock(*case):
    t = time.perf_counter()
    solve(*case, 1200)
    return time.perf_counter() - t


def spread_run(date, who, rods, seed):
    t0 = time.perf_counter()

    def draw():
        rng = random.Random(seed)
        return sorted(solve("crank-nicolson", 21, 6, 1200, max(0.0, rng.gauss(10, 2)))[1] for _ in range(rods))
    times = draw()
    mean = sum(times) / rods
    sd = math.sqrt(sum((x - mean) ** 2 for x in times) / (rods - 1))
    return {
        "format": FMT, "id": f"{date}_{who}_air-loss-spread", "title": f"Cooling time of {rods} rods with an uncertain loss to the air", "task": "T2", "status": "result",
        "conditions": {
            "purpose": "How long to wait before a rod may be touched, when the loss to the air is only roughly known",
            "target": f"{rods} straight aluminium rods, 0.5 m, 10 mm thick, warm everywhere at the start",
            "model_on": ["conduction along the rod", "ends held at 20 C", "loss to the air", "spread between rods"], "model_off": ["contact at the ends"],
            "parameters": ROD + [
                {"symbol": "h", "meaning": "loss to the air, mean", "value": 10, "unit": "W/(m2 K)", "source": "assumed; still air gives 5 to 25"},
                {"symbol": "s_h", "meaning": "loss to the air, spread", "value": 2, "unit": "W/(m2 K)", "source": "assumed"}],
            "operation": "cooling until the middle is within 1 K of the ends",
            "environment": "still air at 20 C",
            "numerics": "Crank-Nicolson; 21 points; step 6 s; one normal draw of h for each rod",
            "random": {"seed": seed, "generator": "Python random (Mersenne Twister)", "split": "one sequence for all rods, in order"},
            "run": info(t0),
            "repeat": same(draw() == times),
            "limits": "Not compared with a measurement. A poor contact at the ends would make every time longer.",
        },
        "metrics": [
            {"name": "time_to_1K", "case": "model, mean of the rods", "value": round(mean, 1), "unit": "s", "error": round(sd / math.sqrt(rods), 1)},
            {"name": "time_to_1K", "case": "model, 95 of 100 rods", "value": round(times[math.ceil(0.95 * rods) - 1], 1), "unit": "s", "limit": 900},
            {"name": "time_spread", "case": "one standard deviation", "value": round(sd, 1), "unit": "s"},
        ],
        "tables": [{"title": "Rods that are cool enough", "columns": ["After (s)", "Rods", "Share"], "rows": [[s, sum(x <= s for x in times), round(sum(x <= s for x in times) / rods, 3)] for s in (650, 700, 750, 800, 850)]}],
        "note": "research/notes/air-loss.md",
    }


def sensor_run(date, who, tries, seed):
    """The time constant from one noisy sensor in the middle: a straight line through the logarithm of 49 readings."""
    t0 = time.perf_counter()
    tau, at = L ** 2 / (math.pi ** 2 * ALPHA), range(120, 601, 10)
    clean = [exact(L / 2, t) for t in at]

    def draw():
        rng, out = random.Random(seed), []
        for _ in range(tries):
            y = [math.log(v + rng.gauss(0, 0.2)) for v in clean]
            mx, my = sum(at) / len(at), sum(y) / len(y)
            out.append(-1 / (sum((t - mx) * (v - my) for t, v in zip(at, y)) / sum((t - mx) ** 2 for t in at)))
        return out
    got = draw()
    mean = sum(got) / tries
    sd = math.sqrt(sum((x - mean) ** 2 for x in got) / (tries - 1))
    return {
        "format": FMT, "id": f"{date}_{who}_sensor-noise", "title": "The time constant from one noisy sensor", "task": "T3", "status": "check",
        "conditions": {
            "purpose": "Whether one sensor in the middle is enough to find the time constant",
            "target": f"one rod, read {tries} times over with new noise",
            "model_on": ["conduction along the rod", "ends held at 20 C", "noise of the sensor"], "model_off": ["loss to the air", "contact at the ends", "delay of the sensor"],
            "parameters": ROD + [{"symbol": "s_T", "meaning": "noise of one reading", "value": 0.2, "unit": "K", "source": "assumed; the sensor's sheet gives 0.1 to 0.3"}],
            "operation": "one reading every 10 s from 120 s to 600 s",
            "environment": "still air at 20 C",
            "numerics": "exact series; straight line through the logarithm, least squares, no weights",
            "random": {"seed": seed, "generator": "Python random (Mersenne Twister)", "split": "one sequence for all tries, in order"},
            "run": info(t0),
            "repeat": same(draw() == got),
            "limits": "The exact time constant is known here. A real sensor also has a delay, which is not in the model.",
        },
        "metrics": [
            {"name": "tau", "case": f"mean of {tries} tries", "value": round(mean, 1), "unit": "s", "error": round(sd / math.sqrt(tries), 2)},
            {"name": "tau", "case": "exact", "value": round(tau, 1), "unit": "s"},
            {"name": "tau_spread", "case": "one standard deviation", "value": round(sd, 2), "unit": "s"},
        ],
    }


def info(t0):
    """The run's own part, by run_info(). The demo names a script and a commit of the invented repository instead of this library's."""
    return {**run_info(__file__, t0), "script": "code/rod.py", "command": "python3 code/rod.py records", "commit": "3f1c2a7"}


def same(yes):
    return "computed twice, the same numbers" if yes else "computed twice, the numbers differ"


def main(folder):
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    first = scheme_run("2027-01-08", "alex", "explicit", 41, 0.75)
    for rec in (
        first,
        scheme_run("2027-01-08", "alex", "implicit", 41, 6),
        scheme_run("2027-01-11", "alex", "crank-nicolson", 41, 6, "-6s"),
        scheme_run("2027-01-11", "alex", "crank-nicolson", 41, 3, "-3s", first["id"]),
        spread_run("2027-01-19", "blair", 400, 7),
        sensor_run("2027-01-21", "casey", 1000, 11),
    ):
        (folder / (rec["id"] + ".json")).write_text(json.dumps(rec, indent=1) + "\n", "utf-8")
        print(rec["id"], *(f"{m['name']} {m['value']}" for m in rec["metrics"]), sep="  ")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
