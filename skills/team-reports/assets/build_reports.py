#!/usr/bin/env python3
"""Reports → reports.json for the Reports tab. Standard library only.

    python3 build_reports.py --src report --out dist --repo {{REPO}}     # dist/data/reports.json, dist/data/reports/, the Korean ones, figures in dist/repo/report/…
    python3 build_reports.py --src report --out dist --check             # and fail on a broken report folder
    python3 build_reports.py --src assets/demo/report --out assets/demo --base / --no-images      # the demo

Folder shape (references/writing.md):
    report/YYYY-MM-DD_topic/report.md        one folder per report: lower-case letters, digits, hyphens. Its name is its address
    report/YYYY-MM-DD_topic/report.ko.md     the same report in Korean (optional; skill bilingual-texts)
    report/YYYY-MM-DD_topic/figures/         SVG or PNG
    report/final/report.md                   the final report
    report/drafts/ …                         a folder without report.md is never shown

    # Title
    - Date: 2026-03-09
    - Status: draft                          draft or final
    - Authors: Alex, Blair

reports.json: {"root", "base", "repo", "branch", "reports": [{"id", "dir", "title", "date", "status", "authors", "ko": true}]},
the texts to begin with first (--first), then the final report, then the newest.
reports/<id>.json: {"md": the text}. One file for each report: opening one does not wait for all of them.
reports-ko.json and reports-ko/<id>.json, the same in Korean, which a page in English never loads: {"<id>": {"title", "status", "authors"}}.

--hide-tab dist/index.html leaves the tab out of the header until the first report is there. --new-since 7 prints the reports of
the last seven days as JSON, for a list of what is new.

A folder with a report.ko.md needs pairs.py (skill bilingual-texts) beside this script."""
import argparse
import datetime
import json
import pathlib
import re
import shutil
import sys
import unicodedata

IMG = {".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp"}
FOLDER = re.compile(r"^(?:(\d{4}-\d{2}-\d{2})_[a-z0-9-]+|final)$")
META = re.compile(r"^[-*]\s*(date|status|authors?)\s*:\s*(.*)$", re.I)
PICTURE = re.compile(r"!\[(?:[^\[\]]|\[[^\]]*\])*\]\(\s*<?([^)\s>]+)")  # its words may hold brackets: "rod A [3]"
FIRST = "from-zero,start-here"

HERE = pathlib.Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parents[1] / "bilingual-texts" / "assets")]  # in a site: beside this file; in this library: the skill


def pairs():
    """The module that compares two languages. Only a folder with a report.ko.md asks for it."""
    try:
        import pairs as p
    except ModuleNotFoundError:
        sys.exit("a report.ko.md is here: copy pairs.py from the skill bilingual-texts beside build_reports.py")
    return p


def nfc(s):
    return unicodedata.normalize("NFC", s)


def read(p):
    return p.read_text("utf-8-sig") if p.exists() else ""


def head(md):
    """(title, {"date", "status", "authors"}, text): the H1, then the "- Date:" list right under it."""
    lines, title, meta, i = md.splitlines(), "", {}, 0
    while i < len(lines):
        s = lines[i].strip()
        m = META.match(s)
        if not title and re.match(r"^#\s+\S", s):
            title = s[1:].strip()
        elif title and m:
            key = m.group(1).lower()
            meta["authors" if key == "author" else key] = m.group(2).strip()
        elif s:
            break
        i += 1
    return title, meta, "\n".join(lines[i:])


def folders(src):
    return sorted(d for d in src.iterdir() if d.is_dir() and (d / "report.md").exists()) if src.is_dir() else []


def reports(src, root="report", first=FIRST):
    """The texts to begin with on top (folders whose name ends in _from-zero, _start-here …, in this order), then the final report,
    then the newest. id: the folder name, also the address (#reports/<id>)."""
    top, out = [x for x in first.split(",") if x], []
    for d in folders(src):
        m = FOLDER.match(nfc(d.name))
        if not m:
            continue
        title, meta, md = head(read(d / "report.md"))
        out.append({"id": nfc(d.name), "dir": f"{root}/{nfc(d.name)}", "title": title or nfc(d.name), "date": meta.get("date") or m.group(1) or "",
                    "status": meta.get("status", ""), "authors": meta.get("authors", ""), "md": md, **({"ko": True} if (d / "report.ko.md").exists() else {})})
    out.sort(key=lambda r: ([r["id"].endswith("_" + x) for x in top], r["id"] == "final", r["date"], r["id"]), reverse=True)
    return out


def reports_ko(src):
    """The Korean texts. The date is the English report's, so the two cannot disagree."""
    out = {}
    for d in folders(src):
        if FOLDER.match(nfc(d.name)) and (d / "report.ko.md").exists():
            title, meta, md = head(read(d / "report.ko.md"))
            out[nfc(d.name)] = {"title": title or nfc(d.name), "status": meta.get("status", ""), "authors": meta.get("authors", ""), "md": md}
    return out


def new_reports(src, days, today=None):
    """The reports of the last days, newest first, with their titles in both languages, for "Lately" (skill ios-webapp-push)."""
    since = ((today or datetime.date.today()) - datetime.timedelta(days=days)).isoformat()
    ko = reports_ko(src)
    out = [{"id": r["id"], "date": r["date"], "title": {"en": r["title"], "ko": ko.get(r["id"], r)["title"]}} for r in reports(src) if r["date"] > since]
    return sorted(out, key=lambda r: r["date"], reverse=True)


def check(src, root="report"):
    """Folder names make addresses, a report has a title and a real date, every picture it shows is in the repository, and a Korean
    version has the same parts as the English report beside it."""
    out = [f"{root}/{f.parent.name}/{f.name} (no report.md beside it)" for f in sorted(src.glob("*/report.ko.md")) if not (f.parent / "report.md").exists()] if src.is_dir() else []
    for d in folders(src):
        name, f = f"{root}/{nfc(d.name)}", d / "report.md"
        if not FOLDER.match(nfc(d.name)):
            out.append(f"{name}/ (name it YYYY-MM-DD_topic with a-z, 0-9 and -, or final)")
        title, meta, md = head(read(f))
        if not title:
            out.append(f"{name}/report.md (no # title)")
        try:
            datetime.date.fromisoformat(meta.get("date", ""))
        except ValueError:
            out.append(f"{name}/report.md (- Date: YYYY-MM-DD under the title)")
        out += [f"{name}/{x} (no such picture)" for x in PICTURE.findall(md) if not re.match(r"[a-z]+:|/", x, re.I) and not (d / x).exists()]
        k = d / "report.ko.md"
        if k.exists():
            out += [f"{name}/{k.name} ({x})" for x in pairs().check_report(read(f), read(k)) + pairs().lost_pictures(k, read(k))]
    return out


def copy_images(src, dest):
    n = 0
    for d in folders(src):
        for f in d.rglob("*"):
            if f.is_file() and f.suffix.lower() in IMG:
                out = dest / nfc(f.relative_to(src).as_posix())
                out.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(f, out)
                n += 1
    return n


def hide_tab(page):
    """An empty tab never shows: data-tab="reports" gets the attribute hidden in the built page."""
    html, mark = read(page), 'data-tab="reports"'
    if mark not in html:
        sys.exit(f"{page} has no {mark}")
    page.write_text(html.replace(mark, mark + " hidden", 1), "utf-8")


def put_texts(folder, texts):
    """One file for each text, <folder>/<id>.json: {"md": …}, so that opening one does not wait for all of them (load.js textsOf).
    What was written there before goes first: a text that was taken out must not stay on the site."""
    for old in folder.rglob("*.json"):
        old.unlink()
    for k, md in texts.items():
        f = folder / f"{k}.json"
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(json.dumps({"md": md}, ensure_ascii=False, separators=(",", ":")), "utf-8")


def bare(x):
    return {k: v for k, v in x.items() if k != "md"}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--src", default="report", help="the folder with the reports")
    ap.add_argument("--out", default="dist", help="the built site; the JSON goes to <out>/data/")
    ap.add_argument("--root", default=None, help="the folder's path in the repository (default: the name of --src)")
    ap.add_argument("--base", default="/repo/", help="site path the figures are served under")
    ap.add_argument("--repo", default="", help="GitHub owner/name, for the link to the folder and to other files (optional)")
    ap.add_argument("--branch", default="main")
    ap.add_argument("--first", default=FIRST, help=f"the ends of the folder names that stand on top, in this order (default {FIRST})")
    ap.add_argument("--hide-tab", default="", help="the built index.html: leave the tab out while there is no report")
    ap.add_argument("--no-images", action="store_true", help="do not copy figures (they are served from --src already)")
    ap.add_argument("--check", action="store_true", help="fail on a broken report folder")
    ap.add_argument("--new-since", type=int, metavar="DAYS", help="print the reports of the last days as JSON and write nothing")
    a = ap.parse_args()
    src, out = pathlib.Path(a.src), pathlib.Path(a.out)
    if a.new_since is not None:
        print(json.dumps(new_reports(src, a.new_since), ensure_ascii=False))
        return
    root = (a.root or src.name).strip("/")
    base = "/" + a.base.strip("/") + "/" if a.base.strip("/") else "/"
    rows, ko = reports(src, root, a.first), reports_ko(src)
    (out / "data").mkdir(parents=True, exist_ok=True)
    put = lambda name, d: (out / "data" / name).write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), "utf-8")
    put("reports.json", {"root": root, "base": base, "repo": a.repo, "branch": a.branch, "reports": [bare(r) for r in rows]})
    put("reports-ko.json", {k: bare(x) for k, x in ko.items()})
    put_texts(out / "data" / "reports", {r["id"]: r["md"] for r in rows})
    put_texts(out / "data" / "reports-ko", {k: x["md"] for k, x in ko.items()})
    imgs = 0 if a.no_images else copy_images(src, out / base.strip("/") / root)
    if a.hide_tab and not rows:
        hide_tab(pathlib.Path(a.hide_tab))
    print(f"reports.json: {len(rows)} reports, {len(ko)} of them in Korean, {imgs} pictures copied")
    if a.check:
        bad = check(src, root)
        for x in bad:
            print("✗ " + x)
        if bad:
            sys.exit(1)
        print("check: the reports folder is fine")


if __name__ == "__main__":
    main()
