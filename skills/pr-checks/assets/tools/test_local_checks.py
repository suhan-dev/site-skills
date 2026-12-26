"""Tests of tools/local_checks.py in a small repository of its own. python3 tools/test_local_checks.py"""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import local_checks as l  # noqa: E402

NAMES = ["member-scope", "record-lock", "run-guide", "site-build"]
FLOW = ("name: {n}\non:\n  pull_request:\n{paths}jobs:\n  {n}:\n    if: ${{{{ !github.event.pull_request.draft }}}}\n    steps:\n"
        "      - uses: actions/checkout@v4\n      - name: One\n        env:\n          BASE: x\n        run: |\n          {one}\n"
        "          test -d \"$RUNNER_TEMP\"\n      - run: {two}\n      - name: Three\n        if: ${{{{ !cancelled() }}}}\n        run: {three}\n")


class Parts(unittest.TestCase):
    def test_every_step_of_the_shipped_workflows_is_found(self):
        flows = sorted((HERE.parent / ".github/workflows").glob("*.yml"))
        self.assertTrue(flows)
        for p in flows:
            text = p.read_text("utf-8")
            found = l.steps(text)
            self.assertEqual(len(found), sum("run:" in x and not x.lstrip().startswith("#") for x in text.splitlines()), p.name)
            self.assertFalse([c for _, c, _ in found if "${{" in c or not c], p.name)

    def test_a_step_that_goes_on_after_a_failure(self):
        found = l.steps(FLOW.format(n="x", one="true", two="true", three="true", paths=""))
        self.assertEqual([g for _, _, g in found], [False, False, True])

    def test_paths(self):
        text = '    paths: ["code/**", "build.py"]\n'
        self.assertTrue(l.wanted(text, ["code/a/b.py"]) and l.wanted(text, ["build.py"]) and l.wanted("on: push", ["x"]))
        self.assertFalse(l.wanted(text, ["codes/a.py", "site/build.py"]))


class Whole(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve() / "r"
        self.root.mkdir()
        self.git("init", "-q", "-b", "main")
        self.git("config", "user.name", "Alex")
        self.git("config", "user.email", "alex@users.noreply.github.com")
        for n in NAMES:
            self.flow(n, paths='    paths: ["logs/**"]\n' if n == "record-lock" else "")
        p = self.root / ".github/workflows/deploy.yml"
        p.write_text("name: deploy\non:\n  push:\n    branches: [main]\njobs:\n  d:\n    steps:\n      - run: false\n")
        (self.root / ".github/member-scope.json").write_text(json.dumps({"owner": ["alex-login"], "members": {}}))
        self.commit("base.txt", "1")
        self.git("switch", "-q", "-c", "work")

    def git(self, *a):
        return subprocess.run(["git", *a], cwd=self.root, check=True, capture_output=True, text=True).stdout.strip()

    def flow(self, n, one="true", two="true", three="true", paths=""):
        p = self.root / f".github/workflows/{n}.yml"
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(FLOW.format(n=n, one=one, two=two, three=three, paths=paths))

    def commit(self, name, text):
        (self.root / name).write_text(text)
        self.git("add", "-A")
        self.git("commit", "-qm", name)

    def checks(self, *a):
        r = subprocess.run([sys.executable, str(HERE / "local_checks.py"), "main", *a], cwd=self.root, capture_output=True, text=True)
        self.assertEqual(self.git("worktree", "list").count("\n"), 0, "no copy of the files is left behind")
        return r.returncode, r.stdout + r.stderr

    def test_passed_and_not_needed(self):
        self.commit("new.txt", "1")
        code, said = self.checks()
        self.assertEqual(code, 0, said)
        self.assertIn("| member-scope | passed |", said)
        self.assertIn("| record-lock | not needed", said)
        self.assertNotIn("deploy", said.split("## Checked")[1], "a workflow without pull_request is no check")
        self.assertIn(self.git("rev-parse", "HEAD")[:10], said)
        self.assertIn("| record-lock | passed |", self.checks("--all")[1])

    def test_one_that_fails_ends_with_an_error(self):
        self.flow("site-build", one="echo the reason; false")
        self.commit("new.txt", "1")
        code, said = self.checks()
        self.assertEqual(code, 1)
        self.assertIn("| site-build | **failed** |", said)
        self.assertIn("the reason", said)

    def test_after_a_failure_only_the_steps_that_go_on_run(self):
        self.flow("site-build", one="false", two="echo SECOND", three="echo THIRD")
        self.commit("new.txt", "1")
        code, said = self.checks()
        self.assertEqual(code, 1)
        self.assertNotIn("SECOND", said)
        self.assertIn("THIRD", said)

    def test_the_login_is_the_owner_unless_told(self):
        self.flow("member-scope", one='test "$LOGIN" = alex-login')
        self.commit("new.txt", "1")
        self.assertEqual(self.checks()[0], 0)
        self.assertEqual(self.checks("--login", "someone")[0], 1)

    def test_a_step_github_must_fill_in_is_refused(self):
        self.flow("site-build", two='echo "${{ github.sha }}"')
        self.commit("new.txt", "1")
        code, said = self.checks()
        self.assertEqual(code, 1)
        self.assertIn("only GitHub can fill in", said)

    def test_it_sees_the_merge_and_not_the_folder(self):
        self.flow("run-guide", one="test -f from-main.txt; test ! -f loose.txt; test \"$(git rev-parse HEAD)\" = \"$GITHUB_SHA\"")
        self.commit("new.txt", "1")
        self.git("switch", "-q", "main")
        self.commit("from-main.txt", "1")
        self.git("switch", "-q", "work")
        (self.root / "loose.txt").write_text("1")
        code, said = self.checks()
        self.assertEqual(code, 0, said)
        self.assertIn("not committed yet", said)

    def test_a_conflict_is_said(self):
        self.commit("base.txt", "2")
        self.git("switch", "-q", "main")
        self.commit("base.txt", "3")
        self.git("switch", "-q", "work")
        code, said = self.checks()
        self.assertNotEqual(code, 0)
        self.assertIn("CONFLICT", said)


if __name__ == "__main__":
    unittest.main()
