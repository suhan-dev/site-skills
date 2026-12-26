#!/usr/bin/env python3
"""Tests of translate.py: a formula is never typed again, what is missing is named, and what was translated before stays.
    python3 tests/test_translate.py        (standard library, no network; all texts are made up)"""
import pathlib
import subprocess
import sys
import tempfile
import unittest

HERE = pathlib.Path(__file__).resolve().parent.parent
FORMULA = "$$\nq = -k\\,\\nabla T \\label{eq:law}\\tag{H1.1}\n$$"
EN = f"""# H1. Heat flow

Heat goes from hot to cold.

## 1. The law

The flux is $q$ at 300 K:

{FORMULA}

## 2. Code

```python
# not a heading
q = 1
```

- one `word`
- see [the page](https://example.org/a)
"""
KO1 = """# H1. 열의 흐름

열은 뜨거운 곳에서 차가운 곳으로 흐른다.

## 1. 법칙

300 K에서 유속은 $q$이다.

@@E1@@

## 2. 코드 <!-- 2. Code -->

@@E2@@

- 하나의 `word`
- [페이지](https://example.org/a) 참고
"""


class Translate(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = pathlib.Path(self.tmp.name)
        self.put("h1.md", EN)

    def put(self, path, text):
        p = self.root / path
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text, "utf-8")

    def do(self, *a):
        r = subprocess.run([sys.executable, str(HERE / "translate.py"), *a], capture_output=True, text=True, cwd=self.root)
        return r.returncode, r.stdout + r.stderr

    def test_the_whole_way(self):
        self.assertEqual(self.do("split", "h1.md")[0], 0)
        part = (self.root / ".translate/h1/en01.md").read_text("utf-8")
        self.assertIn("@@E1@@\n<<<\n$$", part)
        self.assertIn("@@E2@@\n<<<\n```python", part)
        self.put(".translate/h1/ko01.md", KO1)
        self.assertEqual(self.do("check", "h1", "1"), (0, "h1, part 1: 0 remarks\n"))
        self.assertIn("h1: 1 of 1 parts", self.do("status")[1])
        self.assertEqual(self.do("join", "h1")[0], 0)
        out = (self.root / "h1.ko.md").read_text("utf-8")
        self.assertIn(FORMULA, out)
        self.assertIn("```python\n# not a heading\nq = 1\n```", out)
        self.assertNotIn("@@E", out)

    def test_what_is_missing_is_named(self):
        self.do("split", "h1.md")
        says = lambda a, b: (self.put(".translate/h1/ko01.md", KO1.replace(a, b)), self.do("check", "h1", "1")[1])[1]
        self.assertIn("markers: [1, 2] expected, [2] found", says("@@E1@@\n\n", ""))
        self.assertIn("numbers missing: 300", says("300 K에서 ", ""))
        self.assertIn("numbers only here: 3", says("열은", "3개의 열은"))
        self.assertIn("inline math missing: $q$", says("$q$이다", "q이다"))
        self.assertIn("code words missing: `word`", says("`word`", "단어"))
        self.assertIn("links missing: https://example.org/a", says("](https://example.org/a)", "]"))
        self.assertIn("headings differ", says("## 2. 코드 <!-- 2. Code -->", "## 5. 코드"))

    def test_words_that_do_not_belong(self):
        self.do("split", "h1.md")
        self.put(".translate/h1/ko01.md", KO1)
        self.put("words.json", '{"유속": "열유속"}')
        code, out = self.do("--words", "words.json", "check", "h1", "1")
        self.assertEqual(code, 1)
        self.assertIn("word '유속': 열유속", out)

    def test_what_is_translated_already_stays(self):
        self.put("h1.ko.md", "# H1. 열의 흐름\n\n## 1. 법칙(이미 있음)\n\n300 K에서 $q$이다.\n\n" + FORMULA + "\n")
        self.assertIn("1 sections are there already", self.do("split", "h1.md")[1])
        self.assertNotIn("The law", (self.root / ".translate/h1/en01.md").read_text("utf-8"))
        self.put(".translate/h1/ko01.md", "열은 뜨거운 곳에서 차가운 곳으로 흐른다.\n\n## 2. 코드\n\n@@E1@@\n\n- 하나의 `word`\n- [페이지](https://example.org/a)\n")
        self.do("join", "h1")
        out = (self.root / "h1.ko.md").read_text("utf-8")
        self.assertLess(out.index("이미 있음"), out.index("## 2. 코드"))
        self.assertLess(out.index("열은 뜨거운"), out.index("이미 있음"))

    def test_a_part_that_is_not_there_yet(self):
        self.put("long.md", "# L\n\n" + "\n\n".join(f"## {i}. S\n\n" + "words " * 1000 for i in range(1, 5)))
        self.assertIn("2 parts", self.do("split", "long.md")[1])
        self.put(".translate/long/ko01.md", "# L\n\n## 1. 가\n\n글\n\n## 2. 나\n\n글\n")
        self.assertIn("part 2 is not there yet, left out", self.do("join", "long")[1])
        self.assertIn("2 of 4 sections", self.do("join", "long")[1])


if __name__ == "__main__":
    unittest.main()
