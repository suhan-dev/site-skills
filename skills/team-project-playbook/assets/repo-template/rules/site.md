# The site

`site/`, `functions/`, `lib/`, `build.py`, `tools/`, `.github/`. How it is built and how to run it: `site/README.md`.

- **Q2. One open plan at a time names the site files.** A second one waits or takes other files.
  For: everyone | From: ? | Record: template; rules/open.md, 1 | Files: site/** functions/** lib/** tools/** .github/** | Check: tools/rules.py
- **U7. The shared Google Calendar is the source of truth for events.** The site keeps no second copy that can win over it.
  For: everyone | From: repository, two copies drift apart | Record: this page | Files: site/** functions/** lib/** | Check: none
- **U8. The build check passes before a push:** `python3 build.py --check`.
  For: everyone | From: repository, the host builds with it | Record: this page | Files: site/** functions/** lib/** | Check: none
