# Who may change what

One member keeps the frame of the site (`{{OWNER_LOGIN}}`, the owner in `.github/CODEOWNERS`). Everything else belongs to the team.

- **Q1. Members and their assistants may change everything except the frame of the site.** The frame is its code and server functions (`site/`, `functions/`, `lib/`), the build (`build.py`), tools, checks and workflows (`tools/`, `.github/`) and the shared rule files (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `rules/*.md`). What should change in the frame goes to its keeper: a line in your log, or a pull request that they review. The keeper can narrow this, for a folder or for a member, with a line here.
  For: blair casey | From: ? | Record: template; rules/open.md, 1 | Files: any | Check: .github/CODEOWNERS
