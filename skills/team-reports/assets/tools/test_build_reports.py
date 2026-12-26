#!/usr/bin/env python3
"""Tests of build_reports.py on a made-up folder.   python3 tools/test_build_reports.py   (standard library, no network)"""
import datetime
import json
import pathlib
import subprocess
import sys
import tempfile
import unittest

HERE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE))
import build_reports as B  # noqa: E402

TEXT = "# {title}\n\n- Date: {date}\n- Status: draft\n- Author: Alex\n\nWords.\n\n## One\n\n![A rod](figures/rod.svg)\n"


class Reports(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = pathlib.Path(self.tmp.name)
        self.src = self.root / "report"
        for name, date in (("2026-03-09_rod", "2026-03-09"), ("2026-03-16_two", "2026-03-16"), ("final", "2026-03-20"), ("2026-03-02_start-here", "2026-03-02"), ("2026-03-05_from-zero", "2026-03-05")):
            self.put(name, TEXT.format(title=name, date=date))

    def put(self, name, text, file="report.md", picture=True):
        d = self.src / name
        (d / "figures").mkdir(parents=True, exist_ok=True)
        (d / file).write_text(text, "utf-8")
        if picture:
            (d / "figures" / "rod.svg").write_text("<svg/>", "utf-8")

    def run_it(self, *more):
        r = subprocess.run([sys.executable, str(HERE / "build_reports.py"), "--src", str(self.src), "--out", str(self.root / "dist"), *more], capture_output=True, text=True)
        return r.returncode, r.stdout + r.stderr

    def test_order(self):
        self.assertEqual([r["id"] for r in B.reports(self.src)], ["2026-03-05_from-zero", "2026-03-02_start-here", "final", "2026-03-16_two", "2026-03-09_rod"])
        self.assertEqual([r["id"] for r in B.reports(self.src, first="")][:2], ["final", "2026-03-16_two"])

    def test_the_head_is_read_and_left_out_of_the_text(self):
        r = B.reports(self.src)[-1]
        self.assertEqual((r["title"], r["date"], r["status"], r["authors"], r["dir"]), ("2026-03-09_rod", "2026-03-09", "draft", "Alex", "report/2026-03-09_rod"))
        self.assertTrue(r["md"].startswith("Words."))
        self.assertNotIn("ko", r)

    def test_a_list_after_the_first_words_is_text(self):
        self.assertIn("- Date: soon", B.head("# T\n\n- Date: 2026-01-02\n\nWords.\n\n- Date: soon\n")[2])

    def test_drafts_are_not_shown(self):
        (self.src / "drafts").mkdir()
        (self.src / "drafts" / "outline.md").write_text("# Outline\n", "utf-8")
        self.assertEqual(len(B.reports(self.src)), 5)
        self.assertEqual(B.check(self.src), [])

    def test_files(self):
        code, out = self.run_it("--check", "--repo", "example-org/example-lab")
        self.assertEqual(code, 0, out)
        d = json.loads((self.root / "dist/data/reports.json").read_text("utf-8"))
        self.assertEqual((d["base"], d["root"], len(d["reports"])), ("/repo/", "report", 5))
        self.assertTrue((self.root / "dist/repo/report/final/figures/rod.svg").exists())
        self.assertEqual(json.loads((self.root / "dist/data/reports-ko.json").read_text("utf-8")), {})

    def test_each_text_is_a_file_of_its_own(self):
        self.put("final", TEXT.format(title="최종", date="2026-03-20").replace("Words.", "글."), "report.ko.md")
        self.run_it()
        get = lambda f: json.loads((self.root / "dist/data" / f).read_text("utf-8"))
        self.assertFalse(any("md" in r for r in get("reports.json")["reports"]) or "md" in get("reports-ko.json")["final"], "the lists hold no text")
        self.assertEqual(sorted(p.stem for p in (self.root / "dist/data/reports").iterdir()), sorted(r["id"] for r in get("reports.json")["reports"]))
        self.assertTrue(get("reports/final.json")["md"].startswith("Words."))
        self.assertTrue(get("reports-ko/final.json")["md"].startswith("글."))
        (self.src / "final" / "report.md").unlink()
        (self.src / "final" / "report.ko.md").unlink()
        self.run_it()
        self.assertFalse((self.root / "dist/data/reports/final.json").exists(), "a report that was taken out leaves nothing behind")

    def test_korean(self):
        self.put("final", TEXT.format(title="최종", date="2026-03-20").replace("## One", "## 하나"), "report.ko.md")
        self.assertEqual(B.reports_ko(self.src)["final"]["title"], "최종")
        self.assertTrue(next(r for r in B.reports(self.src) if r["id"] == "final")["ko"])
        self.assertEqual(B.check(self.src), [])
        self.put("final", TEXT.format(title="최종", date="2026-03-21") + "\n## 둘\n", "report.ko.md")
        self.assertEqual(B.check(self.src), ["report/final/report.ko.md (- Date: is not the date of the English report, 2026-03-20)",
                                             "report/final/report.ko.md (headings differ: 2 here, 1 in English, first difference at number 2)"])

    def test_what_is_refused(self):
        self.put("2026-03-30_Rod", TEXT.format(title="x", date="2026-03-30"))
        self.put("2026-04-01_nodate", "# X\n\nWords\n")
        self.put("2026-04-02_notitle", "- Date: 2026-04-02\n")
        self.put("2026-04-03_wrongday", TEXT.format(title="x", date="2026-02-30"))
        self.put("2026-04-04_picture", TEXT.format(title="x", date="2026-04-04"), picture=False)
        self.put("2026-04-05_only", "# 제목\n", "report.ko.md")
        code, out = self.run_it("--check")
        self.assertEqual(code, 1)
        for x in ("2026-03-30_Rod/ (name it", "2026-04-01_nodate/report.md (- Date:", "2026-04-02_notitle/report.md (no # title)", "2026-04-03_wrongday/report.md (- Date:",
                  "2026-04-04_picture/figures/rod.svg (no such picture)", "2026-04-05_only/report.ko.md (no report.md beside it)"):
            self.assertIn(x, out)

    def test_an_empty_tab_is_left_out(self):
        page = self.root / "index.html"
        page.write_text('<a data-tab="reports" href="#reports">Reports</a>', "utf-8")
        self.run_it("--hide-tab", str(page))
        self.assertNotIn("hidden", page.read_text("utf-8"))
        empty = self.root / "none"
        subprocess.run([sys.executable, str(HERE / "build_reports.py"), "--src", str(empty), "--out", str(self.root / "d2"), "--hide-tab", str(page)], check=True, capture_output=True)
        self.assertIn('data-tab="reports" hidden', page.read_text("utf-8"))

    def test_what_is_new(self):
        self.assertEqual([r["id"] for r in B.new_reports(self.src, 7, datetime.date(2026, 3, 20))], ["final", "2026-03-16_two"])
        self.assertEqual(B.new_reports(self.src, 7, datetime.date(2026, 3, 20))[0]["title"], {"en": "final", "ko": "final"})


if __name__ == "__main__":
    unittest.main()
