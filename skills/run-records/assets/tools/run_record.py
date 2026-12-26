#!/usr/bin/env python3
"""Run records: one JSON file per simulation run, with its full conditions, sent to the Runs page of the site.

The format, with an example: RUN-RECORD.md. Standard library only, Python 3.9 or later.

  python3 tools/run_record.py check FILE...   is the record complete? The site answers and stores nothing
  python3 tools/run_record.py send FILE...    send it. A record that is there already is left alone
  python3 tools/run_record.py md FILE         print the `Simulation conditions` section for a README or a note
  python3 tools/run_record.py key             take the member's upload key from the clipboard (once per computer)

From the simulation code:
  from run_record import run_info
  record["conditions"]["run"] = run_info(__file__, t0, ["numpy", "scipy"])   # t0 = time.perf_counter() at the start

The key: the member presses "Copy a new key" on the site (AI log → Add conversations → Automatic, "Simulation runs"
ticked) and runs `key`. It is kept in ~/.config/{{PAGES_PROJECT}}-ai-log/runs.json, readable by that user only. Never type or paste it
into a chat, a file of the repository or a command. Where the network of a cloud environment adds the key to the request
(tools/ailog_cloud.sh of the AI log), none is needed on disk.

Settings for a test: RUN_SITE (another address of the site).
"""
import json
import os
import platform
import re
import shlex
import subprocess
import sys
import time
import urllib.error
import urllib.request
from importlib import metadata
from pathlib import Path

SITE = os.environ.get("RUN_SITE", "{{SITE_ORIGIN}}").rstrip("/")
DIR = Path.home() / ".config" / "{{PAGES_PROJECT}}-ai-log"  # the AI log's folder: one key may serve both
KEY = re.compile(r"^sitelog_[A-Za-z0-9]{40}$")


def _out(*cmd, cwd=None):
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=10, cwd=cwd, check=True).stdout.strip()
    except (OSError, subprocess.SubprocessError):
        return ""


def run_info(script, start, packages=()):
    """The `run` part of the conditions: script, command, commit, versions, hardware and seconds since `start`."""
    path = Path(script).resolve()
    top = _out("git", "rev-parse", "--show-toplevel", cwd=path.parent if path.parent.is_dir() else None)
    commit = _out("git", "rev-parse", "HEAD", cwd=top or None)
    changed = bool(top and _out("git", "status", "--porcelain", "--untracked-files=no", cwd=top))
    versions = ["Python " + platform.python_version()] + [f"{p} {metadata.version(p)}" for p in packages if _has(p)]
    return {
        "script": str(path.relative_to(top)) if top and path.is_relative_to(top) else path.name,
        "command": shlex.join(["python3", *sys.argv]),
        "commit": (commit + (" with uncommitted changes" if changed else "")) if commit else "not committed",
        "versions": ", ".join(versions),
        "hardware": f"{os.cpu_count()} CPUs, {platform.machine()}, {platform.system()}",
        "seconds": round(time.perf_counter() - start, 3),
    }


def _has(package):
    try:
        return bool(metadata.version(package))
    except metadata.PackageNotFoundError:
        return False


def conditions_md(run):
    """The `Simulation conditions` section in the order of RUN-RECORD.md."""
    c, r = run["conditions"], run["conditions"]["run"]
    cell = lambda v: str(v).replace("|", "\\|").replace("\n", " ")
    status = "a check with assumed values" if run["status"] == "check" else "a research result"
    rnd = "No random numbers" if c["random"] == "none" else f"seed {c['random']['seed']}; generator {c['random']['generator']}; split: {c['random']['split']}"
    table = "\n".join(f"   | {' | '.join(cell(p[k]) for k in ('symbol', 'meaning', 'value', 'unit', 'source'))} |" for p in c["parameters"])
    return "\n".join([
        "## Simulation conditions", "",
        f"Run `{run['id']}`, task {run['task']}.", "",
        f"1. **Purpose and status**: {c['purpose'].rstrip('. ')}. This is {status}.",
        f"2. **Target**: {c['target']}",
        f"3. **Model**: on: {', '.join(c['model_on'])}. Off: {', '.join(c['model_off'])}.",
        "4. **Parameters**:", "",
        "   | Symbol | Meaning | Value | Unit | Source or reason for the assumption |", "   |---|---|---|---|---|", table, "",
        f"5. **Operation**: {c['operation']}",
        f"6. **Environment**: {c['environment']}",
        f"7. **Numerics**: {c['numerics']}",
        f"8. **Random numbers**: {rnd}",
        f"9. **Environment of the run**: `{r['script']}`; `{r['command']}`; commit {r['commit']}; {r['versions']}; {r['hardware']}; {r['seconds']} s",
        f"10. **Repeat check**: {c['repeat']}",
        f"11. **Baseline and limits**: {c['limits']}",
    ])


def _key():
    for name in ("runs.json", "config.json"):
        try:
            key = json.loads((DIR / name).read_text("utf-8")).get("key", "")
        except (OSError, ValueError):
            continue
        if KEY.match(key):
            return key
    return ""


def save_key():
    paste = _out("pbpaste") or _out("powershell", "-NoProfile", "-Command", "Get-Clipboard") or _out("wl-paste") or _out("xclip", "-o", "-selection", "clipboard")
    if not KEY.match(paste.strip()):
        sys.exit(f'No upload key on the clipboard. Press "Copy a new key" at {SITE}/#ai → Add conversations → Automatic, then run this again.')
    DIR.mkdir(parents=True, exist_ok=True)
    f = DIR / "runs.json"
    with os.fdopen(os.open(f, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as h:
        json.dump({"key": paste.strip()}, h)
    os.chmod(f, 0o600)
    print(f"The key is saved in {f}.")


def post(path, check=False):
    """Send one record → (ok, message)."""
    head = {"Content-Type": "application/json", "User-Agent": "run-record"}
    if _key():
        head["Authorization"] = "Bearer " + _key()
    q = urllib.request.Request(SITE + "/api/run" + ("?check=1" if check else ""), data=Path(path).read_bytes(), headers=head, method="POST")
    try:
        with urllib.request.urlopen(q, timeout=30) as r:
            d = json.load(r)
        return True, "complete" if check else "already there" if d.get("same") else f"sent: {SITE}/#reports/runs/{d['id']}"
    except urllib.error.HTTPError as e:
        if e.code == 401:
            return False, "no upload key for simulation runs (see the top of this script)"
        try:
            return False, json.load(e).get("message", f"HTTP {e.code}")
        except ValueError:
            return False, f"HTTP {e.code}"
    except OSError as e:
        return False, f"the site didn't answer: {e}"


def main(args):
    if args == ["key"]:
        return save_key()
    if len(args) == 2 and args[0] == "md":
        return print(conditions_md(json.loads(Path(args[1]).read_text("utf-8"))))
    if len(args) < 2 or args[0] not in ("check", "send"):
        sys.exit(__doc__)
    bad = 0
    for f in args[1:]:
        ok, message = post(f, args[0] == "check")
        print(f"{'✓' if ok else '✗'} {f}: {message}")
        bad += not ok
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main(sys.argv[1:])
