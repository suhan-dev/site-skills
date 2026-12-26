#!/usr/bin/env python3
"""Tests of where.py: the rules by which it counts, and the ways to ask, on the small repository of the skill's demo.

    python3 tools/test_where.py          in a site too: there the demo is missing, and the team's own guide, items and texts are looked through
"""
import contextlib
import io
import re
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import where  # noqa: E402

DEMO = HERE.parent / "demo"
if DEMO.is_dir():
    where.ROOT = DEMO


def text(md, label="", counted=True):
    with tempfile.TemporaryDirectory() as d:
        f = Path(d) / "x.md"
        f.write_text(md, "utf-8")
        return where.Text(f, label, counted)


def said(*argv):
    """(what the program returns, what it prints)."""
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        code = where.main(list(argv))
    return code, out.getvalue()


class Counting(unittest.TestCase):
    """The rules of site/js/chapter.js."""

    def test_sections_get_numbers(self):
        t = text("# T\n\n## Context\n\n## Two\n\n### a\n\n```\n## no heading\n```\n\n### b\n\n## Three\n")
        self.assertEqual([h["num"] for h in t.headings], ["1", "2", "2.1", "2.2", "3"])
        self.assertEqual([h["line"] for h in t.headings], [3, 5, 7, 13, 15])
        self.assertEqual((t.headings[1]["next"], t.headings[1]["end"]), (6, 14))
        self.assertEqual([h["num"] for h in text("## A\n### b\n", "H1").headings], ["H1.1", "H1.1.1"])

    def test_numbers_written_by_hand_stay(self):
        t = text("## 1. Start\n\n### 1.2 Next\n\n## Key results\n", "H1")
        self.assertEqual([(h["num"], h["words"]) for h in t.headings], [("1", "Start"), ("1.2", "Next"), ("", "Key results")])

    def test_a_text_without_numbers_on_the_page(self):
        t = text("## A\n\n![p](a.svg)\n\n#### Deep\n", counted=False)
        self.assertEqual(([(h["num"], h["words"]) for h in t.headings], t.figures), ([("", "A"), ("", "Deep")], []))

    def test_addresses(self):
        self.assertEqual(where.slug("The threshold and the $T_0$ formula"), "the-threshold-and-the-t0-formula")
        self.assertEqual(where.slug("Its $-2kT/q$ correction"), "its-2ktq-correction")
        self.assertEqual(where.slug("옆면의 손실을 **한 번만** 잰다"), "옆면의-손실을-한-번만-잰다")
        self.assertEqual([h["id"] for h in text("## A\n\n## A\n").headings], ["a", "a-1"])

    def test_equations(self):
        t = text("$$a \\label{eq:a}$$\n\ntext $$b$$\n\n$$c \\tag{3}$$\n\n`$$no \\label{eq:n}$$`\n\n$$d \\label{eq:d}$$\n")
        self.assertEqual([(x["num"], x["line"]) for x in t.equations], [("1", 1), ("3", 5), ("4", 9)])
        t = text("$$a \\tag{H1.2}$$\n\n$$b \\label{eq:b}$$\n\n$$c \\label{eq:c}$$\n", "H1")
        self.assertEqual([x["num"] for x in t.equations], ["H1.2", "H1.3", "H1.4"])

    def test_figures(self):
        t = text("![one](a.svg)\n\nwords ![inside](b.svg) words\n\n![two [29]](c.svg)\n\n*Figure 2.* The long one\n\n![no](d.svg)\nmore words\n")
        self.assertEqual([(x["num"], x["src"], x["text"]) for x in t.figures], [("1", "a.svg", "one"), ("2", "c.svg", "Figure 2. The long one")])

    def test_numbers_as_they_are_written(self):
        for t, v in (("3.28×10⁻³", 3.28e-3), ("1,917", 1917), ("54 %", 54), ("−3", -3)):
            self.assertAlmostEqual(where.value(t), v)
        self.assertTrue(where.rounds("3.3×10⁻³", 3.28e-3) and where.rounds("5.3 %", 0.0531) and where.rounds("7.3", 7.2836))
        self.assertFalse(where.rounds("3.4×10⁻³", 3.28e-3) or where.rounds("5.3", 0.0531))


class Everything(unittest.TestCase):
    """Whatever the site has is found: in the demo, or in the team's own repository."""

    def test_every_item_and_its_places(self):
        for x in where.items().values():
            with self.subTest(item=x["id"]):
                code, out = said("#catchup/" + x["id"])
                self.assertEqual(code, 0)
                self.assertNotIn("a heading that is not there", out)

    def test_both_languages_count_alike(self):
        for page in where.all_pages():
            if page.kind == "report" and page.ko:
                with self.subTest(page=page.address):
                    self.assertEqual([(h["level"], h["num"]) for h in page.en.headings], [(h["level"], h["num"]) for h in page.ko.headings])
                    for what in ("equations", "figures"):
                        self.assertEqual([x["num"] for x in getattr(page.en, what)], [x["num"] for x in getattr(page.ko, what)])

    def test_there_and_back(self):
        for page in where.all_pages():
            for h in page.en.headings:
                with self.subTest(page=page.address, section=h["words"]):
                    self.assertIn(h["words"], said(f"{where.rel(page.en.path)}:{h['line']}")[1])
                    if h["num"]:
                        self.assertIs(page.find(h["num"]), h)

    def test_the_guide_holds(self):
        if (where.ROOT / where.GUIDE).is_file():
            self.assertEqual(where.check([where.ROOT / where.GUIDE]), [])


@unittest.skipUnless(DEMO.is_dir(), "copied into a repository, without the demo")
class Asking(unittest.TestCase):
    """The ways to ask that stand in the guide."""

    def test_the_same_place_by_many_names(self):
        want = said("#reports/2027-01-19_foam-sleeve", "--eq", "2")
        self.assertIn("equation (2)  report/2027-01-19_foam-sleeve/report.md:23  in section 2.2 The curve", want[1])
        for ways in (("foam-sleeve", "eq (2)"), ("foam-sleeve", "식 (2)"), ("sleeve", "equation 2"), ("https://example-lab.pages.dev/#reports/2027-01-19_foam-sleeve", "--eq", "(2)")):
            self.assertEqual(said(*ways), want, ways)

    def test_sections_by_number_title_and_language(self):
        for w in ("2.2", "The curve", "곡선", "the-curve"):
            self.assertIn("section  2.2 The curve  /  곡선", said("foam-sleeve", "--section", w)[1], w)
        self.assertIn("as a number it stands in\n  theory/heat/h1-heat-flow-in-a-rod.md:31  section H1.2.1", said("H1", "0.22")[1])
        code, out = said("foam-sleeve", "--section", "9")
        self.assertEqual(code, 1)
        self.assertIn("There are:\n  1 Conditions", out)

    def test_a_chapter_and_its_reader(self):
        for ways in (("H1", "--eq", "2"), ("H1", "eq (H1.2)"), ("/theory/heat/h1-heat-flow-in-a-rod#eq-H1.2",)):
            self.assertIn("equation (H1.2)", said(*ways)[1], ways)
        out = said("H1.3")[1]  # an equation and a section have this name
        self.assertIn("eq H1.3", out)
        self.assertIn("section H1.3", out)

    def test_an_item(self):
        out = said("sleeve")[1]
        for part in ("Essentials: before it The first run", "question Does a sleeve help?", "section 3 Result  /  결과  report/2027-01-19_foam-sleeve/report.md:31-35", "figure   (1)", "asks     What does the sleeve change"):
            self.assertIn(part, out)
        self.assertIn("Everything only", said("chapter-rod")[1])
        self.assertIn("Some of the temperature is lost", said("why-a-rod")[1])  # a short text of its own is printed

    def test_words(self):
        self.assertIn("section H1.2 Loss at the side", said("loss at the side")[1].split("address")[0].split("\n\n")[1])
        self.assertIn("loss at the side (옆면의 손실)", said("측면 손실이 뭐야?")[1])  # another word for the term
        self.assertIn("2014-quill", said("grease gaps")[1])
        self.assertEqual(said("photosynthesis")[0], 1)

    def test_a_withdrawn_sentence_comes_first(self):
        self.assertTrue(said("grease removes the loss")[1].startswith("WITHDRAWN"))
        self.assertTrue(said("--number", "9.4 %")[1].startswith("WITHDRAWN"))
        self.assertNotIn("WITHDRAWN", said("grease")[1])

    def test_numbers_rows_and_marks(self):
        out = said("--number", "54")[1]
        self.assertIn("rod-lost = 54", out)
        self.assertIn("report/2027-01-12_first-run/report.md:11", out)
        self.assertIn("result file  code/results/rod_first-run.txt", said("rod-lost")[1])
        self.assertIn("verdict  missed", said("S2")[1])

    def test_what_the_check_finds(self):
        with tempfile.TemporaryDirectory(dir=DEMO / "research") as d:
            f = Path(d) / "x.md"
            f.write_text("[a](../../report/none.md) [b](../../report/2027-01-19_foam-sleeve/report.md#none) [4 Result](../../report/2027-01-19_foam-sleeve/report.md#result)\n"
                         "`#reports/none` and `report/none/report.md`\n55 % [rod-lost], 7.3 K [rod-end]\n54 % [rod-lost] `#catchup/sleeve` [c](../../report/2027-01-19_foam-sleeve/report.md#the-curve)\n", "utf-8")
            bad = [re.sub(r"^.*?x\.md:", "", b) for b in where.check([f])]
        self.assertEqual(bad, ["1: no file ../../report/none.md", "1: no heading #none in report/2027-01-19_foam-sleeve/report.md", "1: section 4 is 3 now: Result",
                               "2: no place #reports/none on the site", "2: no path report/none/report.md", "3: 55 % stands beside rod-lost, the ledger has 54", "3: no row rod-end in the ledger"])

    def test_every_command_of_the_help_runs(self):
        for line in re.findall(r"^    python3 tools/where\.py (.+?)(?:   .*)?$", where.__doc__, re.M):
            argv = [a or b for a, b in re.findall(r"'([^']*)'|(\S+)", line)]
            with self.subTest(command=line):
                code, out = said(*argv)
                self.assertEqual(code if "3.28e-3" not in line else 0, 0, out)
                self.assertTrue(out.strip())


if __name__ == "__main__":
    unittest.main()
