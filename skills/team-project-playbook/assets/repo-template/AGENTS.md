# Rules for every assistant

Claude Code, Codex, Gemini, Copilot and any other assistant start here. This page is the only entry: `CLAUDE.md` and `GEMINI.md` hold one
line that leads to it. What the project is and the map of the folders: [README.md](README.md).

## 1. Before you change anything

1. **Know for whom you work.** It is the person whose message you answer, not the account that is signed in. `git config team.member` says it
   in this clone. If it is empty or wrong, ask once and set it.
2. **Look at what is next and what is in work:** [HANDOFF.md](HANDOFF.md), and `python3 tools/rules.py plans` for the work on every branch.
3. **Make a branch and write the plan** (rule U1):

   ```
   python3 tools/rules.py plan --topic poll-fix --title "Poll closes too early" --tool codex --files site/js/poll.js lib/poll.js
   ```

   It writes the plan, shows who else works on these files, and **prints every rule that holds for them**. Read all of these. Without a
   shell: read `rules/people/<id>.md` of your person and the file from the table in section 4.
4. Fill in the plan, commit it alone, push it. Then begin.

- **U1. The plan stands in the handoff before the first change, and stays current while you work.** Who ordered it, which assistant, the steps, the files, the branch. Whoever comes after you, also when a limit has stopped you without a warning, goes on from the plan alone. Tick a step when it ends, and push the tick with the work. When you stop, for whatever reason, say under "Stopped at" what is done, what is not and what waits on whom. The pull request that finishes the work takes the plan file out: what it did goes into the text of the pull request, what is left becomes a line in HANDOFF.md. A question that changes no file needs no plan.
  For: everyone | From: repository, several assistants work in it at once | Record: this page | Files: any | Check: tools/rules.py
- **U2. Two plans never change the same file at the same time.** The plan that started first goes first. The other waits, takes other files, or asks its person. A plan that says "working" and did not move for two days is old: ask its member, or note in it that you took it over.
  For: everyone | From: repository, several assistants work in it at once | Record: this page | Files: any | Check: tools/rules.py

## 2. What nobody may do

- **U3. Never put a password, key or token into the repository, a chat, a log or a picture.** Secrets and the sign-in allow-list live only in the host's environment variables.
  For: everyone | From: privacy, a key opens our accounts | Record: this page | Files: any | Check: .gitignore
- **U4. Never put personal information in: emails, phone numbers, chat screenshots.** Anyone with the link can see the site.
  For: everyone | From: privacy | Record: this page | Files: any | Check: none
- **U5. Never put a paper or notice PDF in.** Copyright. The DOI link goes into `references/papers.csv`.
  For: everyone | From: law, copyright | Record: this page | Files: any | Check: .gitignore
- **U6. Never push to `main`.** Branch, then pull request.
  For: everyone | From: repository, `main` is the live site | Record: this page | Files: any | Check: none

## 3. Whose rule it is, and what goes first

The letter of a rule says who said it: **U** universal (the team agreed, or the competition, the law, privacy or the repository asks for it), a
member's own letter (**A** Alex, **B** Blair, **C** Casey), **Q** not known yet. The field **For** says in whose work it holds: `everyone`, or the
members named. These are two facts: whoever keeps the site can set a rule for everybody who changes it.

When two rules collide, the one higher up goes first:

1. **U** rules.
2. Rules For `everyone` about the files you change.
3. What your person asks for now.
4. Your person's file, `rules/people/<id>.md`.
5. Skills, templates, your own habits.

Between two rules of the same person the newer one holds. A **Q** rule, and one with a `?` behind For, holds as it stands until somebody has
answered ([rules/open.md](rules/open.md)). If your person asks for something that breaks 1 or 2, say so before you do it: which rule, and who said it.
Whoever said a rule can change it: then change its line in the same pull request. Rules of two people that collide are for these two: write it
into the plan, tell your person, and leave that part. Never break a rule and stay silent.

**A new rule** gets its line on the day it is said: what your person says for their own work into `rules/people/<id>.md`, what the team agrees on into
the file of its topic. Write down who said it and when. Never write a rule for somebody you do not work for, and never call
something a rule because you find it sensible. The form is in [tools/rules.py](tools/rules.py).

## 4. What to read for what you are about to do

| You are about to | Read |
|---|---|
| work for a member who does not keep the frame of the site | [rules/members.md](rules/members.md) |
| change the site, its functions, checks or workflows | [rules/site.md](rules/site.md), then `site/README.md` |
| write a log or a document | [rules/records.md](rules/records.md), then [logs/README.md](logs/README.md) |
| write a note, add a paper, run something, quote a number | [rules/research.md](rules/research.md), then [research/README.md](research/README.md) or [references/README.md](references/README.md) |
| open, merge or deploy a pull request | [rules/git.md](rules/git.md) |
