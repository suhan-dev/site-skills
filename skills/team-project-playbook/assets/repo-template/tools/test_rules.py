"""Tests of tools/rules.py in a small repository of its own. python3 tools/test_rules.py"""
import argparse
import contextlib
import io
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
import rules  # noqa: E402

GOOD = "- **{id}. {text}.**\n  For: {who} | From: {by} | Record: chat | Files: {files} | Check: none\n"
PLAN = "---\ntitle: Work\nmember: {who}\ntool: codex\nstatus: working\nstarted: 2027-01-05\nbranch: {branch}\nfiles: {files}\n---\n\n## Plan\n\n- [x] one\n- [ ] two\n"


def rule(id, text="Say it", who="everyone", by="team, 2027-01-05", files="any"):
    return GOOD.format(id=id, text=text, who=who, by=by, files=files)


class Repo(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        base = Path(tmp.name).resolve()
        self.other, self.root = base / "origin", base / "clone"
        subprocess.run(["git", "init", "-q", "--bare", "-b", "main", self.other], check=True)
        subprocess.run(["git", "clone", "-q", self.other, self.root], check=True, capture_output=True)
        for name, value in (("ROOT", self.root), ("PLANS", ["handoff/*.md"])):
            self.addCleanup(setattr, rules, name, getattr(rules, name))
            setattr(rules, name, value)
        self.git("config", "user.name", "Alex")
        self.git("config", "user.email", "alex@users.noreply.github.com")
        self.git("switch", "-q", "-c", "main")
        self.write("site/data/team.json", json.dumps({"members": [{"id": "alex"}, {"id": "blair"}]}))
        self.write("site/app.js", "1\n")
        self.write("CLAUDE.md", "@AGENTS.md\n")
        self.write("GEMINI.md", "@./AGENTS.md\n")
        self.write("AGENTS.md", "# Rules\n\n" + rule("U1", "Never commit a key") + "\n| site | [site](rules/site.md) |\n")
        self.write("rules/site.md", "# Site\n\n" + rule("A1", "Few deploys", "everyone", "alex, 2027-01-04", "site/**"))
        self.write("rules/people/blair.md", "# Blair\n\n" + rule("B1", "Short answers", "blair", "blair, 2027-01-04"))
        self.commit("start")
        self.git("push", "-q", "-u", "origin", "main")

    def git(self, *args):
        return subprocess.run(["git", *args], cwd=self.root, check=True, capture_output=True, text=True).stdout.strip()

    def write(self, name, text):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, "utf-8")

    def commit(self, message, name="Claude"):
        self.git("add", "-A")
        self.git("commit", "-q", "-m", message, f"--author={name} <noreply@example.org>")

    def out(self, fn, *args):
        with contextlib.redirect_stdout(io.StringIO()) as f:
            fn(*args)
        return f.getvalue()

    # the form of the rules
    def test_a_good_repository_passes(self):
        self.assertEqual(rules.problems(), [])

    def bad(self, name, text, word):
        self.write(name, text)
        found = rules.problems()
        self.assertTrue([p for p in found if word in p], found)

    def test_missing_field(self):
        self.bad("rules/site.md", "- **A1. Few deploys.**\n", "From is missing")

    def test_same_id_twice(self):
        self.bad("rules/site.md", rule("U1") * 2, "used 3 times")

    def test_letter_and_speaker_differ(self):
        self.bad("rules/site.md", rule("A1", by="blair, 2027-01-04"), "the letter says alex")

    def test_universal_needs_a_basis(self):
        self.bad("rules/site.md", rule("U2", by="alex, 2027-01-04"), "a universal rule")

    def test_an_open_rule_says_what_is_open(self):
        self.bad("rules/site.md", rule("Q1"), "give it that letter")
        self.bad("rules/site.md", rule("U2", who="everyone ?"), "a universal rule")
        self.bad("rules/site.md", rule("A1", who="?", by="alex, 2027-01-04"), "For is everyone or alex")
        self.write("rules/site.md", rule("Q1", by="?") + rule("A1", who="everyone ?", by="alex, 2027-01-04"))
        self.assertEqual(rules.problems(), [])
        self.assertIn("Say it.  [not settled yet", self.out(rules.show_rules, [], "blair"))

    def test_two_members_with_one_letter(self):
        self.write("site/data/team.json", json.dumps({"members": [{"id": "alex"}, {"id": "anna"}, {"id": "blair"}]}))
        self.assertIn("a letter of their own", rules.problems()[0])
        self.addCleanup(rules.LETTERS.clear)
        rules.LETTERS["anna"] = "N"
        self.write("rules/people/anna.md", rule("N1", who="anna", by="anna, 2027-01-05"))
        self.assertEqual(rules.problems(), [])

    def test_members_without_a_site(self):
        (self.root / "site/data/team.json").unlink()
        self.assertEqual(rules.members(), ["blair"])

    def test_a_persons_file_holds_that_persons_rules(self):
        self.bad("rules/people/blair.md", rule("B1", who="everyone", by="blair, 2027-01-04"), "only what blair said")

    def test_file_that_nothing_leads_to(self):
        self.bad("rules/more.md", rule("U2"), "no row of the table")

    def test_line_that_is_no_rule(self):
        self.bad("rules/site.md", "- Be nice\n", "a line that is no rule")

    def test_pointer_and_size(self):
        self.bad("CLAUDE.md", "@AGENTS.md\n\nOne more rule.\n", "CLAUDE.md: holds the line")
        self.bad("AGENTS.md", "x\n" * 200, "200 lines")

    def test_files_and_check_exist(self):
        self.bad("rules/site.md", rule("A1", by="alex, 2027-01-04", files="web/**"), "matches no file")
        self.bad("rules/site.md", rule("A1", by="alex, 2027-01-04").replace("Check: none", "Check: tools/none.py"), "does not exist")

    # which rules hold
    def test_rules_for_files_and_person(self):
        text = self.out(rules.show_rules, ["site/app.js"], "alex")
        self.assertIn("U1.", text)
        self.assertIn("A1.", text)
        self.assertNotIn("B1.", text)
        text = self.out(rules.show_rules, ["code/run.py"], "blair")
        self.assertNotIn("A1.", text)
        self.assertIn("B1.", text)

    def test_overlap(self):
        for a, b, same in [("site/**", "site/js/a.js", True), ("site/js/a.js", "site/js/b.js", False), ("site/js/*.js", "site/**", True),
                           ("logs/", "logs/week01/alex.md", True), ("code/a.py", "code/", True), ("site/**", "sites/a", False), ("any", "x", True)]:
            self.assertEqual(rules.overlap(a, b), same, (a, b))
            self.assertEqual(rules.overlap(b, a), same, (b, a))

    # plans
    def test_a_new_plan(self):
        self.git("config", "team.member", "blair")
        self.git("switch", "-q", "-c", "blair/chat")
        text = self.out(rules.new_plan, argparse.Namespace(member="", tool="codex", topic="chat", title="A chat", files=["site/**"]))
        self.assertIn("A1.", text)
        name, head, body = rules.own_plan()
        self.assertRegex(name, r"^handoff/\d{4}_blair_chat\.md$")
        self.assertEqual((head["member"], head["branch"], head["files"], head["status"]), ("blair", "blair/chat", "site/**", "working"))
        self.assertIn("## Stopped at", body)

    def branch(self, name, files="site/**", who="alex", plan=True):
        self.git("switch", "-q", "-c", name, "main")
        if plan:
            self.write(f"handoff/0105_{who}_{name}.md", PLAN.format(who=who, branch=name, files=files))
            self.commit("Plan: work")

    def test_a_pushed_plan_is_seen_from_another_branch(self):
        self.branch("poll")
        self.git("push", "-q", "-u", "origin", "poll")
        self.branch("chat", files="site/app.js", who="blair")
        text = self.out(rules.show_plans, ["site/app.js"], "chat")
        self.assertIn("alex, codex", text)
        self.assertIn("next: two", text)
        self.assertIn("SAME FILES AS YOU: site/app.js", text)
        self.assertEqual(text.count("since"), 1)

    def test_a_merged_or_finished_plan_is_not_shown(self):
        self.branch("poll")
        self.git("push", "-q", "-u", "origin", "poll")
        self.write("handoff/0105_alex_poll.md", PLAN.format(who="alex", branch="poll", files="any").replace("working", "done"))
        self.commit("done")
        self.git("push", "-q")
        self.assertIn("Nobody else", self.out(rules.show_plans))

    def test_pull_request_with_a_plan(self):
        self.branch("poll")
        self.write("site/app.js", "2\n")
        self.commit("change")
        self.assertEqual(rules.pr("main", "HEAD"), ([], []))

    def test_the_last_pull_request_takes_the_plan_out(self):
        self.branch("poll")
        self.write("site/app.js", "2\n")
        (self.root / "handoff/0105_alex_poll.md").unlink()
        self.commit("change, and the plan is done")
        self.assertEqual(rules.pr("main", "HEAD"), ([], []))

    def test_pull_request_without_a_plan(self):
        self.branch("poll", plan=False)
        self.write("site/app.js", "2\n")
        self.commit("change")
        self.assertIn("no plan", rules.pr("main", "HEAD")[0][0])

    def test_remind_prints_and_does_not_fail(self):
        self.branch("poll", plan=False)
        self.write("site/app.js", "2\n")
        self.commit("change")
        for more, code in ((["--remind"], 0), ([], 1)):
            with mock.patch.object(sys, "argv", ["rules.py", "pr", "main", "HEAD", *more]), contextlib.redirect_stdout(io.StringIO()) as f:
                with self.assertRaises(SystemExit) as end:
                    rules.main()
            self.assertEqual(end.exception.code, code)
            self.assertIn("no plan", f.getvalue())

    def test_a_person_without_an_assistant_gets_a_hint_only(self):
        self.branch("poll", plan=False)
        self.write("site/app.js", "2\n")
        self.commit("change", "Blair")
        errors, hints = rules.pr("main", "HEAD")
        self.assertEqual((errors, len(hints)), ([], 1))

    def test_plan_that_does_not_name_a_file(self):
        self.branch("poll")
        self.write("lib/new.js", "2\n")
        self.commit("change")
        self.assertIn("lib/new.js", rules.pr("main", "HEAD")[0][0])

    def test_plan_after_the_work_is_a_hint(self):
        self.branch("poll", plan=False)
        self.write("site/app.js", "2\n")
        self.commit("change")
        self.write("handoff/0105_alex_poll.md", PLAN.format(who="alex", branch="poll", files="site/**"))
        self.commit("plan")
        errors, hints = rules.pr("main", "HEAD")
        self.assertEqual((errors, len(hints)), ([], 1))

    def test_lost_sentences(self):
        self.write("rules/site.md", "# Site\n\n" + rule("A1", "Few\ndeploys", "everyone", "alex, 2027-01-04", "site/**"))
        self.write("AGENTS.md", "# Rules\n")
        text = self.out(rules.lost, "main", ["AGENTS.md", "rules/site.md"])
        self.assertNotIn("Few deploys", text)  # a new line break is no loss
        self.assertIn("Never commit a key.", text)


if __name__ == "__main__":
    unittest.main()
