# {{SITE_NAME}} — team repository

Repository of our team ({{MEMBER_NAMES}}) for **{{PROJECT_TITLE}}**.

- Period: {{START_DATE}} – {{END_DATE}}, weekly meeting every {{WEEK_START}}.
- Team site: {{SITE_ORIGIN}}. Each member signs in with their own Google account; only the team gets in.
- All team work lives in this one repository and on that one site.
- Everything written in this repository (docs, logs, notes, handoff, rules, commit messages) is in **English**. A second language is only for what shows on the site.
- Using an AI assistant? It starts at [AGENTS.md](AGENTS.md), whatever its name ([CLAUDE.md](CLAUDE.md) and [GEMINI.md](GEMINI.md) point there).
- What comes next: [HANDOFF.md](HANDOFF.md). What is in work on every branch: `python3 tools/rules.py plans`.

## Folders

```
logs/        weekly logs — weekNN_MMDD/team.md · <member-id>.md        → site "Research log"
research/    topic folders — <topic>/README.md (current consensus) · notes/
references/  paper list (papers.csv) · links · notes/year-firstauthor-keyword.md (no PDFs)   → site "References"
theory/      background chapters, one per file (sections.json · <part>/<label>-slug.md · <part>/figures/)   → site "Theory"
code/        calculations and simulations, with the figures they make (common/ · <topic>/ · results/)
report/      final report and slides
site/        site frame (HTML · CSS · JS) → build.py → dist/ (not committed)
functions/   Pages Functions (sign-in gate, calendar, notifications) · lib/ the code they share · tools/ local checks
AGENTS.md    where every AI assistant starts · rules/ one file per topic, and one per member (rules/people/)
HANDOFF.md   what comes next · handoff/ one plan per piece of work, on its branch
```

Member ids (file names) come from `site/data/team.json`.

## How to upload (for team members)

1. A **week** runs from {{WEEK_START}} to the day before the next meeting. The table and the lock rule are in
   [logs/README.md](logs/README.md).
2. Your log: site "Research log" → the week → your name → "Edit on GitHub". Edit on the GitHub page and press
   **Commit changes** (GitHub offers a branch and a pull request).
3. Figures, notes, code: **Add file → Upload files** into the right folder. Name notes `MMDD_name_topic.md`.
4. **Edit only your own files.** Never edit a closed week. Never touch the site files.
5. Add and edit events in the site calendar. They go straight into the shared Google Calendar.

## Site

Setup, deployment and local runs: [site/README.md](site/README.md). Keys, secrets and the sign-in allow-list are never
stored in the repository; they live in the host's environment variables.
