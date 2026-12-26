---
name: fast-first-screen
description: Make a grown team site open fast again - the open tab first, other tabs' code and styles when they are opened, chat and bell after it, the grid before any answer, files that stay in the browser until they change. Use when a site opens slowly or gets its fourth tab.
---

# The first screen first

A site of this library starts small and gets a tab a week, and one day its calendar takes seconds to appear on a phone. This
skill gives it back its speed without a bundler and without a change in the tabs themselves: what is looked at comes first, the rest
when it is needed. On the demo, which is the calendar, the log, the references and the chat of this library put together, the grid
stands after 1.0 s instead of 2.5 s on a slow phone, and after 0.5 s instead of 2.2 s on every later visit
([how it was measured](references/decisions.md#measured)).

![The calendar's grid before the server has said anything: the week stands, the list beside it keeps its room](screenshots/grid-1440-light.png)

## When to use / when not to

- Use when a site from `team-site-setup` has three or four tabs, or when somebody says that it opens slowly.
- Use the steps one by one: each is a gain of its own, and the order below is the order of the gain for the work.
- Look before and after: `python3 tools/loading.py dist` needs no browser.
- Not for a site with one page and a few files. There `build.py` and the design system are fast enough.
- Not a cure for slow data: the calendar's events take as long as Google takes. They are asked for earlier, and a browser that was here
  before shows the ones of last time at once (`shared-google-calendar`).

## What you get

| Path in `assets/` | What it is |
|---|---|
| `site/js/later.js` | `later()`: a tab whose code, styles and data come when it is opened, says so when it can't be loaded, and draws only the last address asked for. `part()`, `pressed()`: the chat, the bell, the guide, and a press that comes before they are there. `follow()`: the rest once the open page stands. `look()`: styles that wait |
| `site/js/app.example.js` | An app script that uses all of it, with the calendar first and two tabs. Take the parts from it |
| `site/head-start.html` | What goes into `index.html`: the script that asks for the member and the events before the scripts have come, styles that hold nothing up, the list of the first screen's scripts, the places for the data that the page carries itself |
| `lib/marked.js` | On the server: a script or a style sheet that is asked for with the mark of its content stays in the browser for good |
| `tools/loading.py` | For `build.py`: `in_page()` (team and build stand in the page), `mark_files()` (a mark for every script and style sheet, and an import map for the modules). On its own: what stands before the first screen, in how many rounds, and an estimate for three lines; `--list` writes the `modulepreload` lines |
| `tools/test-loading.mjs` | 40 checks, without a browser (one more on a site with reports or chapters: their lists hold no texts): the list in `index.html` fits the imports, no tab gets back into the first screen, the first screen stays under 110 KB, the marks are right, and each part does what it says |
| `demo/` | A whole small site put together from the other skills, as it was and as it is; `serve.mjs`, and `test-page.mjs` with 21 checks in Chromium and the measurement |

It stands on `team-site-setup` (`fresh.js`: `renew()`), `team-site-design-system` (`load.js`: `notLoaded()`) and, for the first screen,
`shared-google-calendar` (`api(path, { boot: true })`).

## Steps

1. **Look:** `python3 build.py`, copy `assets/tools/*` → `tools/`, `python3 tools/loading.py dist`. Keep the output.
2. **The tabs.** Copy `assets/site/js/later.js` → `site/js/`. In `app.js` turn every `import { createX } from "./x.js"` of a tab
   into a `later()` with `import("./x.js")`, as `app.example.js` does. Only what is on the first screen stays an import. Open each
   tab, by its name and by its address.
3. **Their styles.** In `index.html` give the style sheets of the other tabs `media="not all"`, leave them in their place, and name
   them in the tab's `styles`. The font's style sheet gets `media="print" onload="this.media='all'"`.
4. **What follows.** Chat, bell and guide become `part()`s, their buttons get `pressed()`, and `follow(route(), […])` starts them after the
   open page.
5. **The page carries its data.** Put the two empty `<script type="application/json">` of `head-start.html` into `<body>` before
   `app.js`, and in `build.py`, after everything is in `dist/`:

   ```python
   from tools.loading import in_page, mark_files
   in_page(DIST, "team", team)
   in_page(DIST, "build", built)      # the same object that goes into data/build.json
   mark_files(DIST)                   # last
   ```

   `app.js` reads them (`inPage()`), draws the calendar at once, and calls `keepFresh({ mine: inPage("#build") })`.
6. **The head start.** Paste the script of `head-start.html` right after `<title>`, before every script that is a file, fill `{{TIMEZONE}}`. In the browser's Network panel
   `/api/events` must stand near the top, and once.
7. **The files stay.** Copy `assets/lib/marked.js` → `lib/`. In `functions/_middleware.js` of `google-signin-team-gate`:
   `import { markedFile } from "../lib/marked.js"` and add `markedFile` to `REWRITES`. With the skeleton's middleware:
   `return secure((await markedFile(context)) || (await context.next()))`.
8. **The list.** `python3 build.py && python3 tools/loading.py dist --list` → paste the lines into `<head>` after the styles.
9. `node tools/test-loading.mjs` → `✓ all … checks of the loading passed`. Set `FOLLOW` to the site's own parts. Run it before every
   merge that touches `site/js`: one import in the wrong place brings a whole tab back.
10. **Look again**, and in a real browser: each tab by its address, with an empty cache and once more, on a phone, and with a slowed-down
    line. In this library: `node assets/demo/test-page.mjs` → `✓ all 21 checks of the page passed`
    (once before: `bash ../weekly-research-log/assets/fetch-vendor.sh`).

A tab of long texts (`team-reports`, `lecture-notes-reader`) needs one more thing, which both skills bring: a list without texts and a file
for each text ([method.md](references/method.md#one-text-one-file)). Let its `make` ask for the code under the texts at the same time
(`words()` in `app.example.js`).

[references/method.md](references/method.md) has the reason, the traps and the variant with a service worker for each step.

## Rules

- **The open tab first.** The calendar's own screen, then its events, then what is on every page, one after the other. A tab that was
  opened by its address goes before the calendar.
- **Nothing that is looked at moves when the rest comes.** What stands on the first screen is loaded with it; what follows has no place of
  its own on the page (a panel, a dot).
- **Not known is not empty.** While nothing has answered, a list keeps its room and says nothing. "Nothing scheduled" and "Try again"
  are answers.
- **A press is never lost.** A button is there from the start, so it works from the start.
- **What could not be loaded says so** and comes back by itself with the connection (`load.js`). The rest of the site goes on
  ([picture](screenshots/not-loaded-1440-light.png)).
- **What is a member's own waits for the member.** The empty grid and the team may be drawn before `/api/me`; progress, ticks and
  windows that show once may not.
- **Only what has a mark is kept, and only when the mark is right.** The server compares. Pages, `/data/*` and the API are never kept: the
  page is also the sign-in check.
- **One text is loaded, not all of them.** What a list names is asked for when it is opened, and the text before stays until then.
- **The lists are written and checked by a program**: `modulepreload`, marks, budget. By hand they are wrong after the next feature.
- **No bundler.** The files stay what they are in the repository, so a member's assistant can read the live site's code, and the build
  needs nothing installed.

## Configuration

| Placeholder or constant | Where | Meaning | Example |
|---|---|---|---|
| `{{TIMEZONE}}` | `head-start.html` | the team's IANA zone, the same as in `cal-config.js` | `Asia/Seoul` |
| 45, 125 | `head-start.html` | the weeks that are asked for: `BACK` and `AHEAD` of `calendar.js` | unchanged |
| `BUDGET_KB` | `test-loading.mjs` | the scripts of the first screen, packed | `110` |
| `FOLLOW` | `test-loading.mjs` | what may not be among the first scripts | `["chat", "push", "guide"]` |
| `PAGE_DATA` | `test-loading.mjs` | the ids of what the page carries | `["team", "build"]` |
| `most` | `follow(shown, next, most)` | how long the rest waits for the open page | 2500 ms |

## Self-check before shipping

- [ ] `python3 tools/loading.py dist` says "found in 1 round", and the numbers stand beside the old ones in the pull request.
- [ ] `node tools/test-loading.mjs` passes on the built site.
- [ ] Network panel, first visit: `/api/me`, `/api/events` and `/api/status` once each and before the scripts have come; no file twice.
- [ ] Second visit: no script and no style sheet is asked for. After a deploy that changed one file: that one only.
- [ ] Signed out, `/js/app.js?h=…` gives 401.
- [ ] Every tab opened by its address, and by a press while the line is slow; the chat's and the bell's buttons pressed at once.
- [ ] The network turned off, a tab opened that was not open before: "Couldn't load this." and **Try again**; on again: it comes.
- [ ] 1440, 768, 390 and 320 px, light and dark, English and Korean: the grid stays where it is when the events come.
- [ ] `node tools/test-fresh.mjs` and the tests of the tabs still pass.

## References

- [references/method.md](references/method.md): why such a site is slow, each step with its reasons and traps, the service worker variant,
  what nobody has tried.
- [references/decisions.md](references/decisions.md): what was there before and why it changed, the measurement, the errors on the way.
- [cloudflare-free-plan](../cloudflare-free-plan/SKILL.md): fewer questions per opening are also fewer requests of the day.

Origin: the NAND Capstone 2026 Winter team site.
