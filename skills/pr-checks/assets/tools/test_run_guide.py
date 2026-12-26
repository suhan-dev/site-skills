#!/usr/bin/env python3
"""Offline tests of tools/check_run_guide.py: a throwaway folder with a small guide per case.

    python3 tools/test_run_guide.py
"""
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent
CHECK = ROOT / "tools" / "check_run_guide.py"
F = "```"


def guide(*blocks):
    """A RUN.md made of (info string, code) blocks, with a line of text before each."""
    return "# Run guide\n\n" + "".join(f"Step {i}.\n\n{F}{info}\n{code}\n{F}\n\n" for i, (info, code) in enumerate(blocks, 1))


def check(tmp, text, *args):
    """Runs the checker on tmp/pkg/RUN.md (or on a missing guide when text is None)."""
    pkg = tmp / "pkg"
    shutil.rmtree(pkg, ignore_errors=True)
    pkg.mkdir()
    if text is not None:
        (pkg / "RUN.md").write_text(text, encoding="utf-8")
    report = tmp / "summary.md"
    report.write_text("")
    env = {k: v for k, v in os.environ.items() if k != "GITHUB_ACTIONS"}
    env["GITHUB_STEP_SUMMARY"] = str(report)
    t0 = time.monotonic()
    r = subprocess.run([sys.executable, str(CHECK), str(pkg / "RUN.md"), *args], cwd=tmp, env=env,
                       capture_output=True, text=True, timeout=120)
    return r.returncode, r.stdout + r.stderr, report.read_text(), time.monotonic() - t0, pkg


def main():
    tmp = pathlib.Path(tempfile.mkdtemp(prefix="test-run-guide-"))
    cases = []

    def case(name, good, out=""):
        cases.append((name, good, out))

    try:
        code, out, rep, _, _ = check(tmp, None)
        case("missing guide → 2", code == 2 and "missing" in out and "Not checked" in rep, out)

        code, out, rep, _, _ = check(tmp, guide(("bash", "exit 7"), ("python", "print(1)"), ("", "python -m mytool demo")))
        case("no check blocks → 2", code == 2 and "no `bash check` blocks" in out and "Not checked" in rep, out)

        code, out, _, _, _ = check(tmp, guide(("bash check limt=3", "true")))
        case("a misspelt option → 2", code == 2 and "limt=3" in out, out)

        code, out, _, _, _ = check(tmp, guide(("python check", "print(1)")))
        case("a check block that is not bash → 2", code == 2 and "bash check" in out, out)

        text = guide(
            ("bash check", 'echo made > made.txt\nx=1\necho "x is $x"'),
            ("bash", "exit 7"),
            ("sh check limit=60", 'test "$(cat made.txt)" = made\npython -c "import sys; assert sys.prefix != sys.base_prefix"'),
            ("bash check", 'test "$(basename "$PWD")" = pkg\ntest -z "${x:-}"'),
        ) + "1. In a list:\n\n   ~~~bash check\n   touch listed.txt\n   ~~~\n"
        code, out, rep, _, pkg = check(tmp, text)
        case("passing blocks → 0 (files carry over, venv on PATH, guide folder, doc blocks skipped)",
             code == 0 and (pkg / "listed.txt").exists() and "block 4/4" in out and "exit 7" not in out
             and "Passed" in rep and rep.count("| passed |") == 4, out)

        code, out, rep, _, pkg = check(tmp, guide(("bash check", "true"), ("bash check", "false | true"), ("bash check", "touch late.txt")))
        case("a failing block (pipefail) → 1, later blocks not run",
             code == 1 and not (pkg / "late.txt").exists() and "| not run |" in rep and "Block 2" in rep, out)

        code, out, _, _, _ = check(tmp, guide(("bash check", 'echo "$UNSET_VARIABLE"')))
        case("an unset variable fails (-u) → 1", code == 1, out)

        code, out, rep, secs, pkg = check(tmp, guide(("bash check limit=1", "( sleep 2; touch orphan.txt ) &\nsleep 3\ntouch late.txt")))
        time.sleep(2.5)
        case(f"limit=1 with sleep 3 → 1, background job killed too ({secs:.1f} s)",
             code == 1 and "limit 1 s" in rep and not (pkg / "late.txt").exists() and not (pkg / "orphan.txt").exists(), out)

        code, out, rep, secs, pkg = check(tmp, guide(("bash check", "sleep 1"), ("bash check", "sleep 30\ntouch late.txt"), ("bash check", "true")), "--timeout", "3")
        case(f"--timeout 3 over two blocks → 1 ({secs:.1f} s)",
             code == 1 and "overall limit" in rep and "| not run |" in rep and not (pkg / "late.txt").exists() and secs < 25, out)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    fails = 0
    for name, good, out in cases:
        print(("  ✓ " if good else "  ✗ ") + name)
        if not good:
            fails += 1
            print("      " + out.strip().replace("\n", "\n      "))
    print(f"\n{len(cases) - fails} of {len(cases)} checks passed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
