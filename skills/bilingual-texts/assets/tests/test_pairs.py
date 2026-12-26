#!/usr/bin/env python3
"""Tests of pairs.py: what matches, what does not, and that a build can go on with what is not translated yet.
    python3 tests/test_pairs.py        (standard library, no network; all texts are made up)"""
import json
import pathlib
import subprocess
import sys
import tempfile
import unittest

HERE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE))
import pairs as P  # noqa: E402

NOTE = """# Cooling of a thin rod

**The end temperature falls by half in 12 minutes.**

## Key values

| Quantity | Value |
|---|---|
| Length | 0.5 m |

- Measured at 3 points, see [the page](https://example.org/a1).
"""
NOTE_KO = """# 얇은 막대의 냉각

**끝의 온도는 12분에 절반으로 떨어진다. 이 문장은 요약이며, 목록에서도 그대로 보인다.**

## 주요 값 <!-- Key values -->

| 물리량 | 값 |
|---|---|
| 길이 | 0.5 m |

- 3개 지점에서 측정하였다. [원문 페이지](https://example.org/a1)를 참고한다. 막대의 양 끝은 공기에 닿아 있고, 가운데는 단열재로 감싸 두었다.
"""
CHAPTER = """# H1. Heat flow

Words before the first heading.

## 1. The law

$$q = -k\\,\\nabla T \\label{eq:law}\\tag{H1.1}$$

### 1.1 Units

Words.

## Key results

![A rod](figures/rod.svg)
"""
REPORT = """# Plan of the measurement

- Date: 2026-03-02
- Status: draft
- Authors: Alex

## 1. What we measure

![The rod](figures/rod.svg)
"""


class Whole(unittest.TestCase):
    def test_the_same_note(self):
        self.assertEqual(P.check_whole(NOTE, NOTE_KO), [])

    def test_what_differs_is_named(self):
        says = lambda a, b: " / ".join(P.check_whole(NOTE, NOTE_KO.replace(a, b)))
        self.assertIn("only in English 12; only in Korean 21".replace("; ", ", "), says("12분", "21분"))
        self.assertIn("list items: 1 in English, 0 in Korean", says("- 3개", "3개"))
        self.assertIn("table rows: 3 in English, 2 in Korean", says("| 길이 | 0.5 m |\n", ""))
        self.assertIn("links differ", says("example.org/a1", "example.org/a2"))
        self.assertIn("heading levels", says("## 주요", "### 주요"))
        self.assertIn("the line in bold is missing", says("**", ""))
        self.assertIn("no # title", says("# 얇은", "얇은"))
        self.assertIn('heading "Limits" stands where the English one is "Key values"', says("Key values", "Limits"))

    def test_the_english_text_under_the_other_name(self):
        self.assertIn("hardly any Korean", P.check_whole(NOTE, NOTE))


class Numbers(unittest.TestCase):
    def test_large_numbers_read_the_same(self):
        n = lambda s: sorted(P.numbers_of(s).elements())
        self.assertEqual(n("8 million cells"), n("셀 800만 개"))
        self.assertEqual(n("100,000 runs"), n("10만 회"))
        self.assertEqual(n("100k runs"), n("10만 회"))
        self.assertEqual(n("half a million"), n("50만 개"))
        self.assertEqual(n("120 million pixels"), n("1억 2000만 pixel"))

    def test_man_the_particle_is_no_number(self):
        self.assertEqual(sorted(P.numbers_of("값 3만 다르다").elements()), ["3"])

    def test_addresses_do_not_count(self):
        self.assertEqual(sum(P.numbers_of("[a](https://example.org/2024/7) https://example.org/9").values()), 0)

    def test_small_digits(self):
        self.assertEqual(P.numbers_of("10⁻⁶"), P.numbers_of("10-6"))


class Sections(unittest.TestCase):
    KO = "# H1. 열의 흐름\n\n### 1.1 단위\n\n글.\n\n## 핵심 결과 <!-- Key results -->\n\n![막대](figures/rod.ko.svg)\n"

    def test_only_some_sections(self):
        self.assertEqual(P.check_sections(CHAPTER, self.KO), [])

    def test_merged_text(self):
        m = P.merge_sections(CHAPTER, self.KO)
        self.assertEqual((m["title"], m["ko"]), ("H1. 열의 흐름", [2, 3]))
        self.assertEqual(m["list"], [["1.1", 2], ["핵심 결과", 3]])
        self.assertNotIn("<!--", m["md"])
        self.assertLess(m["md"].index("## 1. The law"), m["md"].index("### 1.1 단위"))
        self.assertIn("Words before the first heading.", m["md"])

    def test_a_whole_part_stands_for_its_subsections(self):
        ko = "# H1. 열의 흐름\n\n## 1. 법칙\n\n$$q = -k\\,\\nabla T \\label{eq:law}\\tag{H1.1}$$\n\n### 1.1 단위\n\n글.\n"
        self.assertEqual(P.check_sections(CHAPTER, ko), [])
        self.assertEqual(P.merge_sections(CHAPTER, ko)["list"], [["1", 1]])

    def test_faults(self):
        says = lambda ko: " / ".join(P.check_sections(CHAPTER, ko))
        self.assertIn("section 7 is not in the English text", says("# 제목\n\n## 7. 없음\n\n글\n"))
        self.assertIn("section 1.1: another heading level", says("# 제목\n\n## 1.1 단위\n\n글\n"))
        self.assertIn("section 1: equation numbers differ", says("# 제목\n\n## 1. 법칙\n\n$$q \\label{eq:law}\\tag{H1.2}$$\n"))
        self.assertIn("section key results: pictures differ", says("# 제목\n\n## 결과 <!-- Key results -->\n\n![막대](figures/other.svg)\n"))
        self.assertIn("section 1.1 twice", says("# 제목\n\n### 1.1 가\n\n글\n\n### 1.1 나\n\n글\n"))

    def test_a_heading_inside_code_is_no_heading(self):
        self.assertEqual([x["key"] for x in P.sections_of("## 1. A\n\n```\n## 2. not one\n```\n")], ["", "1"])


class Reports(unittest.TestCase):
    KO = REPORT.replace("Plan of the measurement", "측정 계획").replace("1. What we measure", "1. 측정 대상").replace("rod.svg", "rod.ko.svg")

    def test_a_korean_picture_is_the_same_picture(self):
        self.assertEqual(P.check_report(REPORT, self.KO), [])

    def test_faults(self):
        self.assertIn("- Date: is not the date of the English report, 2026-03-02", P.check_report(REPORT, self.KO.replace("03-02", "03-03")))
        self.assertIn("headings differ: 2 here, 1 in English, first difference at number 2", P.check_report(REPORT, self.KO + "\n## 2. 더\n"))


class Repository(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = pathlib.Path(self.tmp.name)
        self.addCleanup(self.tmp.cleanup)
        (self.root / "pairs.json").write_text((HERE / "pairs.example.json").read_text("utf-8"), "utf-8")
        self.put("references/notes/rod.md", NOTE)
        self.put("references/notes/rod.ko.md", NOTE_KO)
        self.put("references/notes/plate.md", NOTE)
        self.put("references/papers.csv", "doi,title,note\n10.1/a,Rod,Heat in a rod (verified)\n,Plate,Heat in a plate (unverified)\n")
        self.put("references/papers.ko.csv", "doi,title,note\n10.1/a,Rod,막대의 열 (verified)\n")

    def put(self, path, text):
        p = self.root / path
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text, "utf-8")

    def run_it(self, *more):
        r = subprocess.run([sys.executable, str(HERE / "pairs.py"), "--root", str(self.root), *more], capture_output=True, text=True)
        return r.returncode, r.stdout + r.stderr

    def test_what_is_not_translated_is_no_fault(self):
        code, out = self.run_it("--missing")
        self.assertEqual(code, 0, out)
        self.assertIn("whole     1 of 2 in both languages", out)
        self.assertIn("– references/notes/plate.md (whole): English only", out)

    def test_faults_stop_the_build(self):
        self.put("references/notes/gone.ko.md", NOTE_KO)
        self.put("references/papers.ko.csv", "doi,title,note\n10.1/a,Rod,막대의 열 (unverified)\n10.1/b,X,없음 (verified)\n")
        code, out = self.run_it()
        self.assertEqual(code, 1)
        self.assertIn("references/notes/gone.ko.md (no gone.md beside it)", out)
        self.assertIn("references/papers.ko.csv (10.1/a: another mark than in the English row)", out)
        self.assertIn("references/papers.ko.csv (no such row: 10.1/b)", out)

    def test_private_values_are_named_never_printed(self):
        who = "alex" + "@" + "example.org"
        self.put("references/notes/rod.ko.md", NOTE_KO.replace("측정하였다.", f"측정하였다({who}, /home/alex/x)."))
        code, out = self.run_it()
        self.assertEqual(code, 1)
        self.assertIn("(holds an email address)", out)
        self.assertIn("(holds a path of somebody's computer)", out)
        self.assertNotIn(who, out)

    def test_a_lost_picture(self):
        self.put("report/2026-03-02_plan/report.md", REPORT)
        self.put("report/2026-03-02_plan/report.ko.md", Reports.KO)
        self.put("report/2026-03-02_plan/figures/rod.svg", "<svg/>")
        self.assertIn("report.ko.md (figures/rod.ko.svg: no such picture)", self.run_it()[1])

    def test_an_unknown_kind(self):
        self.put("pairs.json", json.dumps({"pairs": [{"kind": "half", "files": ["*.md"]}]}))
        self.assertIn("no such kind: half", self.run_it()[1])

    def test_lines(self):
        self.put("references/README.md", "# How\n\n- [a](x)\n")
        self.put("references/README.ko.md", "# 방법\n\n글\n\n- [가](x)\n")
        self.assertIn("references/README.ko.md (lines differ from the English file)", self.run_it()[1])


if __name__ == "__main__":
    unittest.main()
