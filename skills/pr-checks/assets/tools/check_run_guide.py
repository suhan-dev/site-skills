#!/usr/bin/env python3
"""Runs the commands of a run guide on a clean machine (GitHub Actions 'run-guide'), so we know the guide works.

Only fenced code blocks marked `check` are run. The info string is `bash check` or `sh check`,
optionally followed by `limit=SECONDS` (that block's time limit):

    ```bash check limit=300
    python -m mytool demo
    ```

Every other block is documentation and is not run. GitHub still highlights a `bash check` block as bash.

Each block runs as its own `bash -euo pipefail` process, in order, in the guide's folder, with stdin closed.
Shell variables and `cd` do not carry over to the next block. Files do, and so does one virtual environment
that this script makes first and puts first on PATH, so `pip install -e .` in one block is seen by the next.
The first block that fails or runs out of time stops the run. On a timeout the block's whole process group is killed.

    python3 tools/check_run_guide.py [guide] [--timeout SECONDS]   (guide: code/RUN.md, timeout: 900)

Exit codes: 0 every block passed; 1 a block failed or timed out; 2 the guide is missing, has a bad
`check` line, or has no `check` blocks (a guide with nothing to run is a failure, not a pass).
A Markdown summary goes to $GITHUB_STEP_SUMMARY when it is set.
"""
import argparse
import os
import pathlib
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import time

DEFAULT_GUIDE = "code/RUN.md"
FENCE = re.compile(r"^( *)(`{3,}|~{3,})(.*)$")  # a fence may be indented (a block inside a list item)
LANGS = ("bash", "sh")
GRACE = 5  # seconds between SIGTERM and SIGKILL


class GuideError(Exception):
    pass


def parse(text):
    """The guide's `check` blocks, in order: dicts with line (of the opening fence), limit (seconds or None) and code."""
    blocks = []
    lines = text.splitlines()
    i = 0
    while i < len(lines):
        m = FENCE.match(lines[i])
        if not m or (m.group(2)[0] == "`" and "`" in m.group(3)):
            i += 1
            continue
        indent, fence, info = len(m.group(1)), m.group(2), m.group(3).strip()
        start = i + 1
        body = []
        i += 1
        while i < len(lines):
            close = FENCE.match(lines[i])
            if close and close.group(2)[0] == fence[0] and len(close.group(2)) >= len(fence) and not close.group(3).strip():
                break
            line = lines[i]
            # drop the fence's own indent from each line
            body.append(line[min(indent, len(line) - len(line.lstrip(" "))):])
            i += 1
        i += 1
        words = info.split()
        if len(words) < 2 or words[1] != "check":
            continue
        if words[0] not in LANGS:
            raise GuideError(f"line {start}: a check block must be `bash check` or `sh check`, not `{info}`")
        limit = None
        for w in words[2:]:
            k, _, v = w.partition("=")
            if k != "limit" or not v.isdigit() or int(v) < 1:
                raise GuideError(f"line {start}: `{w}` is not understood (write limit=SECONDS, a whole number)")
            limit = int(v)
        blocks.append({"line": start, "limit": limit, "code": "\n".join(body) + "\n"})
    return blocks


def stop(proc):
    """Kill the block's whole process group: SIGTERM, then SIGKILL after a grace period."""
    for sig, wait in ((signal.SIGTERM, GRACE), (signal.SIGKILL, None)):
        try:
            os.killpg(proc.pid, sig)
        except ProcessLookupError:
            return
        try:
            proc.wait(timeout=wait)
            return
        except subprocess.TimeoutExpired:
            pass


def run(block, n, total, cwd, env, tmp, deadline):
    limit = block["limit"]
    left = deadline - time.monotonic()
    wait = left if limit is None else min(limit, left)
    print(f"\n=== block {n}/{total} (line {block['line']}" + (f", limit {limit} s" if limit else "") + ") ===", flush=True)
    for line in block["code"].rstrip("\n").splitlines():
        print("$ " + line, flush=True)
    if wait <= 0:
        return "timed out (overall limit)", None, 0.0
    script = tmp / f"block{n}.sh"
    script.write_text(block["code"], encoding="utf-8")
    t0 = time.monotonic()
    proc = subprocess.Popen(["bash", "-euo", "pipefail", str(script)], cwd=cwd, env=env,
                            stdin=subprocess.DEVNULL, start_new_session=True)
    try:
        code = proc.wait(timeout=wait)
        result = "passed" if code == 0 else f"failed (exit {code})"
    except subprocess.TimeoutExpired:
        stop(proc)
        code = None
        own = limit is not None and limit <= left
        result = f"timed out (limit {limit} s)" if own else "timed out (overall limit)"
    # a background job left behind by a block that passed is stopped too
    try:
        os.killpg(proc.pid, signal.SIGKILL)
    except ProcessLookupError:
        pass
    return result, code, time.monotonic() - t0


def summary(guide, rows, verdict, note=""):
    path = os.environ.get("GITHUB_STEP_SUMMARY")
    if not path:
        return
    out = [f"### Run guide: `{guide}`", "", verdict, ""]
    if note:
        out += [note, ""]
    if rows:
        out += ["| Block | Line | Limit | Result | Time |", "|---|---|---|---|---|"]
        for n, line, limit, result, secs in rows:
            out.append(f"| {n} | {line} | {f'{limit} s' if limit else '-'} | {result} | {'-' if secs is None else f'{secs:.1f} s'} |")
        out.append("")
    with open(path, "a", encoding="utf-8") as f:
        f.write("\n".join(out) + "\n")


def annotate(guide, line, text):
    if os.environ.get("GITHUB_ACTIONS") == "true":
        print(f"::error file={guide},line={line}::{text}", flush=True)


def main():
    ap = argparse.ArgumentParser(description="Run the `bash check` blocks of a run guide.")
    ap.add_argument("guide", nargs="?", default=DEFAULT_GUIDE)
    ap.add_argument("--timeout", type=int, default=900, help="limit for all blocks together, in seconds (default 900)")
    args = ap.parse_args()
    guide = pathlib.Path(args.guide)

    if not guide.is_file():
        msg = f"Not checked: {guide} is missing."
        print(msg, file=sys.stderr)
        summary(args.guide, [], "**Not checked.** " + msg)
        return 2
    try:
        blocks = parse(guide.read_text(encoding="utf-8"))
    except GuideError as e:
        print(f"{guide}: {e}", file=sys.stderr)
        summary(args.guide, [], f"**Not checked.** {e}")
        return 2
    if not blocks:
        msg = f"Not checked: {guide} has no `bash check` blocks, so there is nothing to run."
        print(msg, file=sys.stderr)
        summary(args.guide, [], "**Not checked.** " + msg)
        return 2

    tmp = pathlib.Path(tempfile.mkdtemp(prefix="run-guide-"))
    try:
        venv = tmp / "venv"
        print(f"Making a virtual environment ({sys.executable} -m venv)", flush=True)
        subprocess.run([sys.executable, "-m", "venv", str(venv)], check=True)
        env = dict(os.environ)
        env.pop("PYTHONHOME", None)
        env.update(VIRTUAL_ENV=str(venv), PATH=str(venv / "bin") + os.pathsep + env.get("PATH", ""),
                   PYTHONUNBUFFERED="1", PIP_DISABLE_PIP_VERSION_CHECK="1", PIP_NO_INPUT="1")
        cwd = guide.resolve().parent
        deadline = time.monotonic() + args.timeout
        rows, failed = [], None
        for n, block in enumerate(blocks, 1):
            if failed:
                rows.append((n, block["line"], block["limit"], "not run", None))
                continue
            result, code, secs = run(block, n, len(blocks), cwd, env, tmp, deadline)
            print(f"--> block {n}: {result} in {secs:.1f} s", flush=True)
            rows.append((n, block["line"], block["limit"], result, secs))
            if result != "passed":
                failed = (n, block["line"], result)
                annotate(args.guide, block["line"], f"run guide block {n} {result}")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    if failed:
        verdict = f"**Failed.** Block {failed[0]} (line {failed[1]}) {failed[2]}."
        print("\n" + verdict.replace("**", ""))
        summary(args.guide, rows, verdict, f"Overall limit {args.timeout} s.")
        return 1
    verdict = f"**Passed.** All {len(blocks)} check blocks ran without error."
    print("\n" + verdict.replace("**", ""))
    summary(args.guide, rows, verdict, f"Overall limit {args.timeout} s.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
