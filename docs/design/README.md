# Design, UI and UX

Everything about how the site looks and behaves, in one place. The skills each carry their own `references/design.md`
with every measurement for their screen. This folder is the view across all of them: the shared tokens with their real
values, every motion, every component state, every screen at every width in light and dark, and the journeys people
take through the site.

![Style guide, light](../../skills/team-site-design-system/screenshots/styleguide-1440-light.png)

## The look in one paragraph

A calm document, not an app dashboard. Apple's system colours and greys, one accent blue, one system font stack with
Pretendard for Korean. No boxes: a section is a hairline and some space; fills are only for controls. Controls are
pills, 28 px tall on a computer and 34 px on a phone; a press shades them for a moment. Light or dark stays as it was
last seen on the device; dark is soft grey (`#1c1c1e` / `#2c2c2e`), never black, with fainter hairlines. Motion is short
(150 ms for colour, 220 ms for a dialog, 280 to 320 ms for a sheet); with reduced motion the dialogs, sheets and switches
stop moving and only colour fades stay. Nothing on the page moves when a tab or a segment is pressed. Only what is longer
than its box scrolls, and it stops dead at its ends (not yet confirmed on a real iPhone). Phones are first-class: dialogs
become bottom sheets, controls get a 44 px tap area (a few small ones in the chat and the line above the calendar do not
yet; see [components.md](components.md#the-44-px-tap-area-rule)), nothing scrolls sideways at 320 px, and an upright phone
never zooms. EN | KO changes every word of the interface at once; only names, terms and the intro stay English.

## Pages in this folder

| Page | What it answers | How it is made |
|---|---|---|
| [tokens.md](tokens.md) | Every colour, font, shadow, radius, spacing value, z-index and breakpoint, with the value in light and dark and where it is used | Generated from the CSS: `node tools/design-inventory.mjs` |
| [motion.md](motion.md) | Every transition, animation and timed delay: property, duration, easing, file and line; what reduced motion does | Generated from the CSS, plus the timers in the JS |
| [components.md](components.md) | Each shared control in every state: default, hover, pressed, focus, disabled, selected, dark, phone | Written from the CSS, every value cited |
| [screens.md](screens.md) | Each screen from top to bottom, how it changes at 1440, 1024, 768, 390 and 320 px, with light and dark side by side | Screenshots from the skill demos: `node tools/shoot-screens.mjs` |
| [ux.md](ux.md) | The journeys (first visit, adding an event, writing the log, commenting, notifications, finding a time, catching up, reading a report, comparing runs, the AI log, the graph), empty, loading and error states with their exact words, wording rules, keyboard and accessibility | Written from the code, every claim cited |

## Where the details live

| Topic | Page |
|---|---|
| Tokens, type, space, breakpoints, header, buttons, dialogs, states, motion, icons | [team-site-design-system/references/design.md](../../skills/team-site-design-system/references/design.md) |
| Phones and scrolling: zoom, where scrolling stops and how, closing a window, keyboard, safe areas, the strip with the clock, selection, taps | [team-site-design-system/references/mobile.md](../../skills/team-site-design-system/references/mobile.md) |
| English and Korean: what switches, what stays English, how words are kept, what a press on EN \| KO does | [team-site-design-system/references/language.md](../../skills/team-site-design-system/references/language.md) |
| What changed and why (before → after), and what was rejected | [team-site-design-system/references/decisions.md](../../skills/team-site-design-system/references/decisions.md) |
| Calendar: week and month views, event blocks, the event sheet and its drafts, the day list, the next event on phones, to-dos on their day | [shared-google-calendar/references/design.md](../../skills/shared-google-calendar/references/design.md) |
| Find a time: the polls inside the calendar, their window and its grids, the line above the calendar, answers that wait for a connection | [group-poll/references/design.md](../../skills/group-poll/references/design.md) |
| Research log: the week strip, the closing table, the week's head, the to-dos (also as a card beside the calendar), member columns, states (logs are written in GitHub, not on the site) | [weekly-research-log/references/design.md](../../skills/weekly-research-log/references/design.md) |
| References: the overview with its contents column, the papers with filters and search, a note's page, surveys (files in the repository, not edited on the site) | [references-library/references/design.md](../../skills/references-library/references/design.md) |
| Lecture notes: the Theory tab and the reader (contents, section bar, maths, print) | [lecture-notes-reader/references/design.md](../../skills/lecture-notes-reader/references/design.md) |
| Catch up: the list, How to read, the page of an item, the guide beside it, progress | [catch-up/references/design.md](../../skills/catch-up/references/design.md) |
| Reports: the list and contents, the line under the title, a report on paper | [team-reports/references/design.md](../../skills/team-reports/references/design.md) |
| Runs: the list, one run, runs side by side | [run-records/references/design.md](../../skills/run-records/references/design.md) |
| AI log: conversations and the list beside them, the verification table | [ai-log/references/design.md](../../skills/ai-log/references/design.md) |
| Research graph: the picture, the window on the left, the card, colours and figures | [research-graph/references/screen.md](../../skills/research-graph/references/screen.md), [shapes.md](../../skills/research-graph/references/shapes.md) |
| Texts in two languages: what the page shows in the other language, and how it keeps the place | [bilingual-texts/references/showing.md](../../skills/bilingual-texts/references/showing.md) |
| Sign-in screen | [google-signin-team-gate/references/design.md](../../skills/google-signin-team-gate/references/design.md) |
| The bell, the install sheet, notifications, the app icon | [ios-webapp-push/references/design.md](../../skills/ios-webapp-push/references/design.md) |
| Team chat: panel and sheet, messages, composer, Copy · Comment, marks | [team-chat/references/design.md](../../skills/team-chat/references/design.md) |
| First-visit guide: the spotlight and the panel | [first-visit-spotlight-guide/references/design.md](../../skills/first-visit-spotlight-guide/references/design.md) |
| 3D intro at every width and in every state | [scroll-3d-intro/references/design.md](../../skills/scroll-3d-intro/references/design.md) |
| Link preview card | [kakao-link-preview/references/kakao.md](../../skills/kakao-link-preview/references/kakao.md) |

Two skills have no interface. [cloudflare-free-plan](../../skills/cloudflare-free-plan/SKILL.md) says how often the pages may ask
the server and what may be kept, so that the site stays free; its numbers stand behind the intervals in
[ux.md](ux.md#7-feedback-and-timing). [pr-checks](../../skills/pr-checks/SKILL.md) runs the checks of a change on the
member's own computer.

## Keeping it true

- `node tools/check-ui.mjs` checks the interface rules in every skill's styles and pages: hover, scrolling, the weight of what is
  selected, the shared files, the `<head>`. `--fix` copies the shared files to the skills that ship a copy.
- `node skills/team-site-design-system/assets/tools/test-ui.mjs` tests how the page and its windows behave under a finger and a
  mouse, without a browser.
- The generated pages are rebuilt with `node tools/design-inventory.mjs` and `node tools/shoot-screens.mjs` (it starts its own
  servers; name the screens you changed to shoot only those). Run them after any change to a skill's CSS or demo, and
  commit the result with the change.
- The written pages cite the file and line each value comes from. When a value changes in the code, change it in the page in
  the same pull request. When only the lines moved, `node tools/move-citations.mjs --write` moves the citations with the code;
  it lists the ones whose line is gone or changed, and those are read again by hand. Commit the page and the code before the
  next run: it goes by git blame.
- Screenshots use placeholder data only (Alex, Blair, Casey, "Example Lab"). Run `bash tools/privacy-scan.sh` before
  every push.
