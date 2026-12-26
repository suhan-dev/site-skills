#!/usr/bin/env python3
"""Tests of check_ledger.py, check_dois.py and check_marks.py. No internet: Crossref and DataCite are played by a table.

    python3 tools/test_checks.py
"""
import contextlib
import io
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_dois as dois  # noqa: E402
import check_ledger as ledger  # noqa: E402
import check_marks as marks  # noqa: E402


class Folder(unittest.TestCase):
    def setUp(self):
        self._dir = tempfile.TemporaryDirectory()
        self.addCleanup(self._dir.cleanup)
        self.root = Path(self._dir.name)

    def put(self, name, text):
        f = self.root / name
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(text, encoding="utf-8")


class Ledger(Folder):
    HEAD = "id,says,value,source,pattern,used\n"

    def said(self, *rows, **files):
        self.put("results/run.txt", "drop at the hot end 7.2836 K\nlost on the way: 54.1 %\nrate 3.2791e-03 at 60 C\nsamples 1917\nverdict met\ntwo 1\ntwo 2\n")
        for k, v in files.items():
            self.put(f"{k}.md", v)
        self.put("research/ledger.csv", self.HEAD + "\n".join(rows) + "\n")
        return ledger.problems(self.root)

    def test_a_number_agrees_after_rounding(self):
        self.assertEqual(self.said(r"drop,drop at the hot end,7.3,results/run.txt,hot end ([\d.]+),",
                                   r"rate,rate at 60 C,3.28e-3,results/run.txt,rate ([\d.e-]+),",
                                   r'n,samples,"1,917",results/run.txt,samples (\d+),',
                                   r"word,verdict,met,results/run.txt,verdict (\w+),"), [])

    def test_a_wrong_number_is_named_with_both_values(self):
        bad = self.said(r"drop,drop at the hot end,7.4,results/run.txt,hot end ([\d.]+),")
        self.assertEqual(bad, ["drop (drop at the hot end): the ledger says 7.4, the source 7.2836"])

    def test_the_exponent_counts(self):
        self.assertEqual(len(self.said(r"rate,rate,3.28e-2,results/run.txt,rate ([\d.e-]+),")), 1)

    def test_what_cannot_be_opened(self):
        bad = self.said(r"a,x,1,results/none.txt,(1),", r"b,x,1,results/run.txt,nothing (\d),", r"c,x,1,results/run.txt,two \d,",
                        r"d,x,1,results/run.txt,two (\d,", r"e,x,1,results/run.txt,^two (\d),", r"a,x,54.1,results/run.txt,way: ([\d.]+),")
        for word, line in zip(("no file", "finds nothing", "needs one group", "no regular expression", "2 different values", "stands twice"), bad):
            self.assertIn(word, line)
        self.assertEqual(len(bad), 6)

    def test_the_texts_that_use_it(self):
        row = r"rate,rate,3.28e-3,results/run.txt,rate ([\d.e-]+),"
        self.assertEqual(self.said(row + "a.md b.md", a="It is 3.28×10⁻³.", b="It is 3.28e-3 at 60 C"), [])
        self.assertIn("a.md does not hold 3.28e-3", self.said(row + "a.md", a="It is 13.28e-3 or 3.28e-31")[0])
        self.assertIn("no file c.md", self.said(row + "c.md")[0])

    def test_a_number_inside_another_one_does_not_count(self):
        self.assertTrue(ledger.holds("so 1.9 W arrive, 1.9.", "1.9"))
        for t in ("11.9 W", "1.95 W", "0.1.9"):
            self.assertFalse(ledger.holds(t, "1.9"), t)


    def test_a_row_beside_the_number(self):
        table = [{"id": "rod-lost", "value": "54"}, {"id": "base-rate", "value": "3.28e-3"}, {"id": "all-cells", "value": "1,917"}]
        ok = "Of the heat 54 % [rod-lost] leaves; 3.3×10⁻³ [base-rate], 3.28e-3 [base-rate], 1,917 cells [all-cells], see [rod-lost].\n`55 % [rod-lost]` and [a-link](x.md)"
        self.assertEqual(ledger.beside(ok, table), [])
        self.assertEqual(ledger.beside("\nIt is 55 % [rod-lost],\n3.3×10⁻² [base-rate] and 7 K [rod-end].", table),
                         ["line 2: 55 stands beside rod-lost, the ledger has 54", "line 3: 3.3e-2 stands beside base-rate, the ledger has 3.28e-3", "line 3: no row rod-end in the ledger"])

    def test_the_demo_agrees(self):
        demo = Path(__file__).resolve().parent.parent / "demo"
        if not demo.is_dir():
            self.skipTest("copied into a repository, without the demo")
        self.assertEqual(ledger.problems(demo), [])
        text = (demo / "research/reports/2027-01-19-foam-sleeve.md").read_text(encoding="utf-8")
        self.assertEqual(ledger.beside(text, ledger.rows(demo)), [])
        self.assertEqual(len(ledger.BESIDE.findall(text)), 4)


class Dois(Folder):
    REAL = {"title": ["Heat loss from slender rods"], "subtitle": ["A second look"], "author": [{"family": "Møller"}, {"family": "Quill"}],
            "issued": {"date-parts": [[2014, 1]]}, "published-online": {"date-parts": [[2013, 12, 20]]}}

    def setUp(self):
        super().setUp()
        self.asked, old = [], dois.ask
        self.addCleanup(setattr, dois, "ask", old)

        def ask(url):
            self.asked.append(url)
            if "crossref" in url and url.endswith("/10.5555/rods"):
                return {"message": self.REAL}
            if "datacite" in url and url.endswith("/10.48550/arxiv.1234.5678"):
                return {"data": {"attributes": {"titles": [{"title": "Rods, again"}], "creators": [{"name": "Arden, P."}], "publicationYear": 2020, "dates": []}}}
            return dois.SILENT if "slow" in url else None
        dois.ask = ask

    def test_the_paper_that_is_meant(self):
        for row in (("Heat Loss from Slender Rods", "J. Møller, E. Quill", "2014"), ("Heat loss from slender rods: a second look", "Moller; Quill", "2013")):
            self.assertEqual(dois.judge("10.5555/rods", row), "")

    def test_another_paper_behind_the_doi(self):
        self.assertIn("title: ours", dois.judge("10.5555/rods", ("Foam sleeves for thick bars", "J. Møller", "2014")))
        self.assertIn("author: ours", dois.judge("10.5555/rods", ("Heat loss from slender rods", "B. Hart", "2014")))
        self.assertIn("year: ours 2009", dois.judge("10.5555/rods", ("Heat loss from slender rods", "Møller", "2009")))

    def test_not_registered_is_not_the_same_as_no_answer(self):
        self.assertEqual(dois.judge("10.5555/invented", ("x", "y", "2020")), "not registered")
        self.assertEqual(dois.judge("10.5555/slow", ("x", "y", "2020")), dois.SILENT)

    def test_arxiv_is_asked_for_at_datacite(self):
        self.assertEqual(dois.judge("10.48550/arxiv.1234.5678", ("Rods, again", "P. Arden", "2020")), "")
        self.assertFalse([u for u in self.asked if "crossref" in u])

    def test_dois_in_a_text(self):
        t = "(https://doi.org/10.5555/rods), see 10.1016/0038-1101(66)90097-9. `10.5555/RODS` and [x](https://doi.org/10.5555/a_b)."
        self.assertEqual(dois.in_text(t), ["10.5555/rods", "10.1016/0038-1101(66)90097-9", "10.5555/a_b"])

    def test_the_command(self):
        self.put("references/papers.csv", "group,title,authors,year,venue,doi\nx,Heat loss from slender rods,J. Møller,2014,J,10.5555/rods\n")
        self.put("note.md", "10.5555/rods and 10.5555/invented and 10.48550/arxiv.1234.5678")
        rows = dois.known(self.root)
        old = dois.known
        dois.known = lambda: rows
        self.addCleanup(setattr, dois, "known", old)
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = dois.main([str(self.root / "note.md")])
        self.assertEqual(code, 1)
        self.assertIn("note.md: 10.5555/invented: not registered", out.getvalue())
        self.assertIn("registered as: Rods, again (Arden, 2020)", out.getvalue())
        self.assertIn("3 DOIs: 1 agree, 1 exist and are not in papers.csv, 1 not registered, 0 without an answer, 0 differ", out.getvalue())
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(dois.main([]), 0)


class Marks(Folder):
    HEAD = "mark,asked,verdict,found,file,key,plan\n"

    def setUp(self):
        super().setUp()
        self.clock = 1_700_000_000
        self.git("init", "-q", "-b", "main")

    def git(self, *args):
        env = {"GIT_AUTHOR_NAME": "a", "GIT_AUTHOR_EMAIL": "a@example.com", "GIT_COMMITTER_NAME": "a", "GIT_COMMITTER_EMAIL": "a@example.com",
               "GIT_AUTHOR_DATE": f"{self.clock} +0000", "GIT_COMMITTER_DATE": f"{self.clock} +0000", "GIT_CONFIG_GLOBAL": "/dev/null", "PATH": "/usr/bin:/bin:/usr/local/bin:/opt/homebrew/bin"}
        subprocess.run(["git", "-C", str(self.root), *args], check=True, capture_output=True, env=env)

    def commit(self, **files):
        for k, v in files.items():
            self.put({"marks": "research/marks.csv"}.get(k, f"results/{k}.txt"), (self.HEAD if k == "marks" else "") + v)
        self.clock += 3600
        self.git("add", "-A")
        self.git("commit", "-q", "-m", "x")

    def test_first_the_mark_then_the_result(self):
        self.commit(marks="K1,at most 5 %,open,,results/run.txt,,plan.md\n")
        self.commit(run="4 %\n")
        self.commit(marks="K1,at most 5 %,met,4 %,results/run.txt,,plan.md\n")
        lines, bad = marks.judge(self.root)
        self.assertEqual(bad, [])
        self.assertIn("1.0 h before its result", lines[0])

    def test_mark_and_result_in_one_commit(self):
        self.commit(marks="K1,at most 5 %,met,4 %,results/run.txt,,\n", run="4 %\n")
        self.assertIn("the mark was not there first", marks.judge(self.root)[1][0])

    def test_the_result_was_first(self):
        self.commit(run="4 %\n")
        self.commit(marks="K1,at most 5 %,met,4 %,results/run.txt,,\n")
        self.assertIn("the mark was not there first", marks.judge(self.root)[1][0])

    def test_the_mark_was_bent_afterwards(self):
        self.commit(marks="K1,at most 5 %,open,,results/run.txt,,\n")
        self.commit(marks="K1,at most 6 %,open,,results/run.txt,,\n")  # before the result: allowed
        self.commit(run="7 %\n")
        self.commit(marks="K1,at most 6 %,missed,7 %,results/run.txt,,\n")
        self.assertEqual(marks.judge(self.root)[1], [])
        self.commit(marks="K1,at most 8 %,met,7 %,results/run.txt,,\n")
        self.assertEqual(marks.judge(self.root)[1], ["K1: its text was changed after the result had come. It said: at most 6 %"])

    def test_two_marks_in_one_result_file(self):
        self.commit(marks="K1,at most 5 %,open,,results/run.txt,K1:,\n")
        self.commit(run="K1: 4 %\n")
        self.commit(marks="K1,at most 5 %,met,4 %,results/run.txt,K1:,\nK2,at most 2 %,open,,results/run.txt,K2:,\n")
        self.assertIn("does not hold the words 'K2:'", marks.judge(self.root)[1][0])
        self.commit(run="K1: 4 %\nK2: 1 %\n")
        lines, bad = marks.judge(self.root)
        self.assertEqual(bad, [])
        self.assertIn("waits for its verdict", lines[1])

    def test_a_verdict_needs_a_file_and_what_was_found(self):
        self.commit(marks="K1,at most 5 %,met,,results/none.txt,,\nK2,x,maybe,,,,\n")
        self.assertEqual([b.split(":")[0] for b in marks.judge(self.root)[1]], ["K1", "K1", "K2"])

    def test_before_the_first_commit(self):
        self.commit(run="4 %\n")
        self.put("research/marks.csv", self.HEAD + "K1,x,open,,,,\n")
        lines, bad = marks.judge(self.root)
        self.assertEqual(bad, [])
        self.assertIn("not committed yet", lines[0])


if __name__ == "__main__":
    unittest.main()
