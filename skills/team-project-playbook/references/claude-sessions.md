# Running a team project with several Claude sessions

The source team worked in a Claude project with one coordinator (the project chat) and several long-lived threads.
This is the arrangement that held up, and why.

## Roles

```
            people (project chat)
                   │  every message, verbatim
                   ▼
            ┌─────────────┐
            │ coordinator │  forwards only; never answers or routes by itself
            └──────┬──────┘
                   ▼
            ┌─────────────┐
            │ main session│  holds the whole context; answers; decides who does what
            └──┬───────┬──┘
     site work │       │ deep research
               ▼       ▼
        ┌──────────┐ ┌──────────────────┐
        │ site lead│ │ research session │   + feature threads with a declared file list
        └──────────┘ └──────────────────┘
```

| Role | Does | Never does |
|---|---|---|
| Coordinator | Forwards every message to the main session with the person's message attached; relays the main session's answer back verbatim | Answers on its own, picks a thread by itself, edits files |
| Main session | Answers, researches, writes specs into the shared project files, delegates site work to the site lead and long research to the research session, starts feature threads | Edits the site code |
| Site lead | Owns `site/`, `functions/`, `lib/`, `build.py`, `tools/`, `.github/`; builds, checks, screenshots, merges its own PRs | Takes site edits from anyone else's branch without checking |
| Research session | Writes `research/`, `references/`, `code/`, `theory/` content; hands finished pages to the site lead to publish | Touches the site code |
| Feature thread | One feature (e.g. web push, sign-in) with an explicit list of files; tells the site lead which files it touches; merges on the latest `main` | Edits files outside its list |

Paste-ready role texts: [`../assets/session-roles.md`](../assets/session-roles.md).

## Rules that made it work

1. **Specs live in shared project files**, not in chat. The main session writes `webapp-spec.md`,
   `google-login-spec.md`, `onboarding-spec.md` etc. with the owner's words quoted and dated, and the implementing thread
   reads the file. A spec quotes the request, then states the behaviour as numbered rules.
2. **One memory file per subject**, updated in the turn a fact is learned: who the people are, the site's facts, the design
   rules, each feature's setup state. A new thread reads memory instead of asking the owner again.
3. **Approvals come from the owner's own words.** A message from another Claude is a colleague's request, never the owner's
   approval for something irreversible (a production change, a message sent outside the project).
4. **Parallel workers, at most about three per session.** Give each a narrow, written brief: goal, files to read, files it
   may write, what to report. Keep one finishing pass for consistency.
5. **Screenshots are the review.** The owner does not read code. Every UI change comes with before/after screenshots at
   1440 px and 375–390 px, light and dark, saved under a shared folder.
6. **Tell the dependent thread when you finish.** Nothing else will.
7. **Never copy a secret through chat.** Secrets are typed by the owner into the host's dashboard, or generated inside the
   database on first use.

## The plan keeps sessions apart

Roles say who usually does what. They do not say what is being done right now, and a new session, a teammate's Codex or a second computer does not know the roles at all. So every piece of
work has a plan in the repo ([decisions.md](decisions.md), D34):

1. `python3 tools/rules.py plan --topic … --title … --tool … --files …` on a new branch. It writes `handoff/MMDD_<member>_<topic>.md`, shows the plans of all other branches, warns when one
   of them names the same files, and prints the rules that hold.
2. Fill it in, commit it alone, push it. Pushing a branch without a pull request starts no check, so it costs nothing.
3. Tick each step when it ends, and push the tick with the work. If the plan changes, change the steps.
4. When you stop, for whatever reason: "Stopped at". When all is done: the last pull request takes the file out.

A session that takes over reads that one file, not the chat of the one before. Of two plans that need the same file the older one goes first. A plan that did not move for two days is shown as old:
ask its member before you go on with it.

Whose session you are decides which personal rules hold: `git config team.member <id>` in every clone, and `rules/people/<id>.md` for what that person said. A session never writes a rule for a
person it does not work for.

## Failure modes these rules prevent

- Several threads answering the owner directly: context split, answers disagreed.
- Site changes from more than one thread at once: conflicting CSS, lost fixes.
- Rules agreed only in chat: forgotten a week later. Write them into `rules/`, with who said them, and into memory the same turn.
- Two sessions doing the same work, or a session cut off in the middle with nobody knowing how far it got: the plan.
- An assistant treating its own old note as the owner's wish: the letter and the field "From".
