---
name: first-visit-spotlight-guide
description: Adds a site guide to a team site, a dimmed page with a rounded spotlight over the real thing and a small panel (a bottom sheet on phones), in English and Korean. A chapter for every tab, and new features that present themselves once to each member on a computer and once in the installed app, at their own place. Use for onboarding new team members and for telling a team what was added.
---

# Site guide: chapters and new features

The guide explains the site on the site itself: the page dims, a rounded hole shows the thing that is meant, and a small
panel says in two or three sentences what it is for and what one does with it. The page underneath cannot be clicked. One
engine does three things:

- **The list of chapters.** One for each tab, with a tick when it was read. It comes by itself once for each member on a
  computer and once in the installed app, and with **Site guide** at the foot of the bell's sheet.
- **A chapter.** It opens its tab and each of its sub-tabs by itself. **About this page** (the question mark in the header,
  on phones a line behind the bell) opens the chapter of the page that is open, at the sub-tab that is open. Where one
  stopped is kept, on every device.
- **New features.** After an update everybody sees what was added since their last visit, one after the other, each at its
  own place in the site, once on a computer and once in the app. The cross leaves the rest for the next opening.

![A step on the calendar at 1440 px, light](screenshots/guide-calendar-1440-light.png)

*The picture is of version 1: the light and the panel's place are the same, but the panel now has the chapter and the step
("Calendar 1 / 3") over the title and a cross in place of Skip and the dots. `assets/demo/shoot.mjs` takes new pictures.*

Origin: built for a private team site (Nov 2026) as one short tour; chapters and new features came in December, when its
owner wanted every page explained in detail and every addition shown where it is.

## When to use

Use it when:
- a site has several tabs, and a member should be able to ask "what is this page for?" on the page itself;
- the site keeps growing and its members should hear of a new feature where it is, not in a chat message;
- members are known (signed in), so "once for each member" means something;
- the site follows the design system (`team-site-design-system` tokens), or you map its tokens to yours.

Do not use it when:
- the steps must make people do things (an interactive tutorial): this guide only shows and explains;
- visitors are anonymous: without a member id nothing comes by itself;
- it is about the subject and not about the site: what the team has done and read is `catch-up`'s.

## What you get

| File | What it does |
|---|---|
| `assets/site/js/guide.js` | `createGuide({ chapters, news, me, state, … })` → `{ auto, start, open, stop, isOpen }`: list, chapters, new features; the light that follows its place every frame, the panel's place, phone sheet, keys, focus trap, inert page. |
| `assets/site/js/guide-text.js` | The site's own file: `CHAPTERS` and `NEWS`, here an example for "Example Lab". |
| `assets/site/js/guide-strings.js` | The buttons and fixed lines in English and Korean, added to the design system's tables. |
| `assets/site/js/guide-state.js` | `createGuideState({ member, had })`: what this member has seen, in the browser at once and on the server a moment later; waits without a connection. |
| `assets/site/js/first-visit.js` | `firstVisit({ member, guide, offerInstall, appWelcome })`: one thing at a time after the page (or the intro) is up. |
| `assets/lib/guide.js`, `assets/functions/api/guide.js` | The server: one row for each member in D1, two devices joined. Stands on `store.js`, `api.js` and `site.js` from `cloudflare-free-plan`. |
| `assets/site/css/guide.css` | The look: dim, hole, panel, list, buttons, the phone sheet, reduced motion. Tokens only. |
| `assets/tools/test-guide-text.mjs` | For the site: a chapter for every tab, a step for every sub-tab, both languages, places that exist, features numbered and leading to a step. |
| `assets/tools/test-guide-state.mjs` | 24 tests of the server and of the browser's memory: two devices, no connection, a change of account. |
| `assets/demo/` | A placeholder page with four chapters and three features, `test-guide.mjs` (browser checks, Playwright), `shoot.mjs` (pictures). |

## Steps

1. **Load the design system** (`tokens.css`, `components.css`, `i18n.js`, `theme.js`; `still.js` with the inline script in
   `<head>`) and link `css/guide.css` after it.
2. **Copy** `assets/site/js/*` to `site/js/` beside `i18n.js`, `assets/site/css/guide.css` to `site/css/`, `assets/lib/guide.js`
   to `lib/` beside `store.js`, `assets/functions/api/guide.js` to `functions/api/`, `assets/tools/*` to `tools/`. The table
   makes itself with the first member.
3. **Wrap the page** (header and main, not the dialogs) in one element, `<div id="app" class="app">`: the guide makes it
   `inert`. Give the sticky header the class `bar` (or pass `bar`).
4. **Write the chapters** in `guide-text.js`, one for each tab, its `id` the tab's `data-tab`. First what the tab is for and when
   one comes here; then a step for every sub-tab: what is kept there and why, how to read one entry, what one can do. Point
   `at` real, stable selectors, add `alt` for what phones hide, `tight: true` for header tabs. Nothing private. See
   [references/behaviour.md](references/behaviour.md) §2 and [references/design.md](references/design.md) §8.
5. **The two ways in.** On a computer a question mark in the header before the bell, hidden on phones:
   `<button class="icon-btn" type="button" id="help-btn" data-i18n-title="guide.about" data-i18n-aria="guide.about" hidden>…</button>`
   (the icon is in the demo). Behind the bell, `#push-help` and `#push-guide` stand already (ios-webapp-push). All three are
   `hidden` in the markup and shown by the guide. A site without the bell puts "Site guide" where the member's name is.
6. **Create it**, once the member is known:
   ```js
   import { createGuide } from "./guide.js";
   import { createGuideState } from "./guide-state.js";
   import { CHAPTERS, NEWS } from "./guide-text.js";
   import { firstVisit } from "./first-visit.js";
   const account = await fetch("/api/me").then((r) => r.json());
   const guide = createGuide({ chapters: CHAPTERS, news: NEWS, me: () => ({ id: account.member, name }),
     state: createGuideState({ member: account.member, had: !!(account.seen && account.seen.guide) }), // had: only after version 1
     home: "#calendar", menuItem: "#push-guide", helpItems: ["#help-btn", "#push-help"] });
   firstVisit({ member: account.member, guide, offerInstall: push.offerInstall, appWelcome: push.welcome });
   ```
   Without ios-webapp-push, leave out `offerInstall` and `appWelcome`.
7. **Write the rule into the repository** (`AGENTS.md` or its rules): a new tab, sub-tab or feature brings its step, and a
   feature its line in `NEWS`, in the same pull request; `node tools/test-guide-text.mjs` runs with the other checks.
8. **The first list of features.** A site that gets the guide for the first time shows its members the guide, not the news.
   If members know an older guide (`had`), the first `NEWS` presents what they have not been told: at most eight, the most
   useful first in number.
9. **Test** with the demo (below), then on the site at 1440, 1024, 390, 375 × 600, light and dark: every step's panel whole on
   screen, the light on the right thing.

## Rules

- **Once by itself, on each kind of device.** The guide once on a computer and once in the installed app; a feature the same.
  What was shown does not come again, also when it was closed at once.
- **Never in the way.** Not over the intro or an open dialog, not beside an open chat, not over something half written, not at
  an opening that a notification led to. The next opening will do.
- **A feature is shown where it is**, never as a list of changes. Its line says what one can do now, not what was built.
- **No feature without an answer of the server**: it might be one that was seen elsewhere.
- **Read-only.** The page under the guide is inert; a step may point at a button but never press it. The guide opens tabs and
  sub-tabs, nothing else, and goes back to where it was opened.
- **Two or three short sentences** in a step; rather one step more. The words are the ones on the buttons.
- **Light on what is visible**, never under the sticky header, never under the panel.
- **No boxes or effects.** Paper panel, one hairline, 14 px radius; no outlines, pulsing, confetti or 8-bit styling.
- **44 px targets** everywhere. **No addresses or private data** in a step.

## Configuration

| Name | Where | Meaning | Demo value |
|---|---|---|---|
| `chapters`, `news` | `createGuide` | the words in both languages, from `guide-text.js` | four chapters, three features |
| `me`, `state` | `createGuide` | who is here; what they have seen | a faked `/api/guide` |
| `page` | `createGuide` | the chapter of the page that is open | the tab in the address |
| `menuItem`, `helpItems` | `createGuide` | "Site guide"; "About this page" | `#push-guide`; `#help-btn`, `#push-help` |
| `app`, `bar`, `home`, `returnFocus` | `createGuide` | page wrapper, sticky header, the address the site opens with, focus after | `#app`, `.bar`, `#calendar`, question mark, bell or name |
| `noAuto` | `createGuide` | member ids that get nothing by themselves | none |
| `blocked`, `typing`, `delay` | `createGuide` | when it must not start; how long it waits | open dialog or intro; open chat or half-written text; 400 ms |
| `more` | a chapter | a second button on its last step that leads on, e.g. to a reading suggestion | "How to read" → `#catchup` |
| `NO_CHAPTER`, `NO_STEP` | `test-guide-text.mjs` | tabs and sub-tabs that are left out on purpose | none |
| `PHONE`, `EASE`, `PAD`, `LOADS` | `guide.js` | sheet breakpoint, movement time, hole padding, how long a page may still grow | ≤ 760 px, 280 ms, 6 px, 4 s |

No secrets and no environment variables. On a busy day of three members: about 120 requests and 60 rows written, 0.1 % of the free
plan (`cost.mjs` in `cloudflare-free-plan`).

## Self-check before shipping

```bash
node assets/tools/test-guide-text.mjs      # 15 passed (in a site: node tools/test-guide-text.mjs)
node assets/tools/test-guide-state.mjs     # 24 passed (Node 22.13+)
python3 -m http.server 8125 -d skills      # then open http://localhost:8125/first-visit-spotlight-guide/assets/demo/?reset
node assets/demo/test-guide.mjs            # the browser checks (needs Playwright)
```

- Demo: `?reset` forgets everything; `?as=alex|blair|casey` picks the member; `?seen=1` is a member who has seen the first
  feature only; `?app=1` acts as the installed app; `?lang=ko` shows it in Korean.
- First opening: the list comes; the cross, Esc or a read chapter ends it; a reload does not bring it back, nor does deleting
  `site_guide_v2_<id>` (the server still knows). In the installed app it comes once more.
- `?reset&seen=1`: "2 new features"; Show me opens the to-dos; the cross; a reload shows the one that is left.
- The question mark on every tab and sub-tab opens that place's step; closing it stays there.
- EN | KO in the middle of a step: the panel, the list and the ways in change.
- 1440, 1024, 390, 375 × 600 and 320 × 568, light and dark: the panel is whole, the light is on its target.
- `bash tools/privacy-scan.sh` and `node tools/check-skills.mjs` print only ✓ for this folder.

## References

- [references/behaviour.md](references/behaviour.md): the API, chapters and features, what comes by itself and when, what is kept, the frame loop, keys and focus, start and end, accessibility.
- [references/design.md](references/design.md): every size, colour and margin of the dim, hole and panel; placement with measured positions; the phone sheet; motion; states; how to write a step.
- [references/decisions.md](references/decisions.md): what was kept and changed from the earlier tutorial, the timeline, rules from use, from version 1 to version 2.
- [team-site-design-system/references/mobile.md](../team-site-design-system/references/mobile.md): the phone rules this skill follows (zoom, where scrolling is locked, sheets, keyboard, safe areas), with the code and the reason for each.
