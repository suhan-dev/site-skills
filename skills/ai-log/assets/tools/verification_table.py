#!/usr/bin/env python3
"""Print the verification log as a Markdown table, for the appendix of a report.

    python3 tools/verification_table.py                                every row
    python3 tools/verification_table.py --topic alex-heat-model,blair-solver-mesh  only these files
    python3 tools/verification_table.py --status verified,rejected     only these states

The same table as "Copy table" on the site (site/js/verify.js). Rows: verification/<id>/<id>-<topic>.csv, read by
build_verification.py (next to build.py, one folder up).
"""
import argparse
import importlib.util
import pathlib
import re

sys_path = pathlib.Path(__file__).resolve().parent.parent / "build_verification.py"
spec = importlib.util.spec_from_file_location("build_verification", sys_path)
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)

CHECK = {"paper": "Paper", "script": "Script", "derivation": "Derivation", "test": "Test", "none": "Not checked"}


def cell(s):
    return re.sub(r"\s+", " ", s.replace("|", "\\|")).strip()


def table(topics=(), status=(), root=B.HERE):
    out = ["| ID | Tool or source | Question | Result | How it was checked | Status |", "|---|---|---|---|---|---|"]
    for t in B.verification(root)["topics"]:
        for r in t["rows"]:
            if (not topics or t["id"] in topics) and (not status or r["status"] in status):
                how = f"{CHECK.get(r['check'], r['check'])}. {r['how']}"
                out.append("| " + " | ".join(map(cell, (r["id"], r["tool"], r["asked"], r["result"], how, r["status"].capitalize()))) + " |")
    return "\n".join(out)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--topic", default="", help="file names without .csv, separated by commas")
    ap.add_argument("--status", default="", help="verified, pending, rejected, separated by commas")
    a = ap.parse_args()
    print(table({x for x in a.topic.split(",") if x}, {x for x in a.status.split(",") if x}))
