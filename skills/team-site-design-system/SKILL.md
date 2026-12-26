---
name: team-site-design-system
description: Apply the restrained, Apple-like design system of the team site (tokens for light and soft-grey dark, type scale, hairline layout, pill controls, sheets, pages and windows that stop dead at their ends, header at every width, EN/KO rules). Use before building or restyling any page of a team site, and whenever another skill in this repo draws UI.
---

# Team site design system

The look every other skill in this repository uses: system colours, a soft-grey dark mode, one system font, hairlines
instead of boxes, pill-shaped controls, dialogs that turn into bottom sheets on phones, pages that scroll only when they are
longer than the window, and a header that stays one row on desktop and two rows on phones without ever cutting anything off.

![Style guide, light](screenshots/styleguide-1440-light.png)

## When to use / when not to

- Use for any page of a small team or lab site that should look calm and native on macOS and iOS.
- Use whenever another skill here (calendar, reader, sign-in, push, guide, chat) draws UI: they all assume these tokens
  and class names.
- Not for a marketing site with a brand palette of its own (keep the layout rules, swap the tokens), and not for the 3D
  intro, which has its own night palette and melts into `--paper` at the end.

## What you get

| File | What it is |
|---|---|
| `assets/tokens.css` | Every colour, font stack, shadow and member colour as CSS custom properties, for light, explicit dark (`[data-theme=dark]`) and system dark (media query). Base element styles, the focus ring, the shade of a pressed control, and what scrolls (`html.still`, `.fits`, `.locked`, `.dimmed`). |
| `assets/components.css` | The page frame (`.app`, `.main`, `.foot`), header and tabs, buttons, pill nav (‹ Today ›), segmented control, dialogs → bottom sheets, fields, choice pills, the iOS switch, the 44 px tap-area rules, the small-phone tightening. |
| `assets/doc.css` | Document style for rendered Markdown (`.doc`): headings, lists, task lists, tables, code, quotes. |
| `assets/header-right.html` | The markup of the header's right side, in its order: bell, EN \| KO, light/dark, chat, Catch up. |
| `assets/still.js` | A classic script for `<head>`: nothing springs at an end, and nothing scrolls that fits. No call needed. |
| `assets/places.js` | Each tab keeps its own place; its header has the `route()` that changes tabs without a twitch. |
| `assets/theme.js` | Pre-paint snippet (`PREPAINT`: theme, language, the home-indicator room), light/dark button, `lockPhoneZoom()`, `paintStatusBar()` (the strip with the clock in the installed app takes the page's colour, dimmed with it). |
| `assets/sheet.js` | `sheetDialogs()` wires every `dialog.dlg`: the page behind holds still, a press outside closes, on phones a pull down too. Its parts for other sheets: `lockPage` / `unlockPage`, `closeOutside`, `pullToClose`. |
| `assets/i18n.js` | The two word tables (EN/KO), `t()`, the `data-i18n*` attributes, the EN \| KO button (`wireLangButton()`) and the `site:lang` event. |
| `assets/load.js` | The files a tab is made of: `fileOf()` asks once for all who wait, `waiting()` says "Loading" after half a second, `notLoaded()` says that it could not be loaded, with **Try again**. |
| `assets/link.js` | `copyLink(path)`: the **Copy link** button in the small line of a text; the installed app has no address bar. |
| `assets/tools/test-load.mjs` | The two files above, tested without a browser. |
| `assets/tools/test-ui.mjs` | How the page and its windows behave under a finger and a mouse, tested without a browser. |
| `assets/demo/index.html` | A style guide page that uses all of the above (the screenshots). |

## Steps

1. Copy `assets/tokens.css`, `components.css`, `doc.css`, `still.js`, `theme.js`, `sheet.js`, `i18n.js`, `places.js`, `load.js` and `link.js` into the site
   (`site/css/`, `site/js/`).
2. In `<head>`, before the stylesheets, inline the pre-paint snippet (`PREPAINT` in `theme.js`), so a saved theme applies
   before the first paint, and right after it `<script src="/js/still.js"></script>` (not a module, no `defer`). Every page
   needs both. Add both `theme-color` metas above it, the paper colours (light `#ffffff`, dark `#1c1c1e`, with `media`).
3. Link `tokens.css` first, then `components.css`, then `doc.css`, then feature stylesheets.
4. Put the header, `<main class="main">` and `<footer class="foot">` into one `<div id="app" class="app">`; dialogs, the chat
   and the guide stand after it. `.app` is as tall as the window and no taller, so a page that fits does not scroll.
5. Build the header as `assets/demo/index.html` does: `.bar > .bar-in` with `.brand`, `nav.tabs` (`role=tablist`,
   `aria-selected`), and the right side from `assets/header-right.html`. Leave out what the site has not got; keep the order.
   The member's name, Site guide and Sign out are at the foot of the bell's sheet (`ios-webapp-push`). Only a site without the
   bell keeps the name pill `.me`.
6. Once the page is up, wire it, in this order:

   ```js
   import { initTheme, lockPhoneZoom, paintStatusBar } from "./theme.js";
   import { sheetDialogs } from "./sheet.js";
   import { wireLangButton } from "./i18n.js";
   initTheme({ button: document.getElementById("theme-btn") });
   lockPhoneZoom();
   sheetDialogs();     // once the dialogs are in the page
   paintStatusBar();   // after them; does nothing outside the installed app
   wireLangButton();   // after every feature has added its words
   ```

7. Put page content in `main.main` and use `.eyebrow` + `.page-h` for a page title, `.card` + `.card-h` for a section
   (a hairline on top, never a box), `.doc` for Markdown.
8. Use only token colours. Member and calendar colours are `--gc-1` … `--gc-11` (Google Calendar's colorId 1–11);
   tint an event or a chosen pill with `color-mix(in srgb, var(--c) var(--ev-bg), var(--card))`.
9. Every dialog is a `<dialog class="dlg">` with `.dlg-in`, `.dlg-top`, fields `.fld`, actions `.dlg-act`. On phones it
   becomes a bottom sheet automatically. Set `data-keep` on it while it holds something that is not saved: then neither a press
   outside nor a pull closes it.
10. Everything with a scroll of its own says `overscroll-behavior: none` in its own rule, or `overscroll-behavior-x: none` when
    it scrolls sideways only.
11. A tab that reads a file asks for it with `fileOf()` and draws `notLoaded()` when it gets `null`; it never draws its empty state then:

    ```js
    const file = fileOf("/data/reports.json", (d) => Array.isArray(d.reports));
    async function show() {
      waiting(host);
      const data = await file();
      if (!data) { notLoaded(host, show); return; }
      draw(data);
    }
    ```

    Long texts are files of their own: `const text = textsOf("reports")`, then `await meanwhile(host, text(id))`. The one before stays,
    paler, until the next is there.

12. Run the self-check below at every width before merging.

## Rules

- **No boxes.** No card borders, no filled panels for layout. A section is a hairline on top (`.5px solid var(--sep2)`)
  and space. Fills (`--fill`) are only for controls and inputs.
- **No neon, no glow.** Apple system colours only, via tokens. One accent (`--accent`), used for primary actions, links
  and focus.
- **Light or dark stays as it was last seen** on that device. The device's own setting is asked once, at the first opening;
  after that only the button changes it.
- **One set of colours**, in light and in dark. No picker with further themes: every one of them has to be looked at on every
  screen, and members end up seeing different sites. Taking an old one out: [references/design.md](references/design.md) §1.
- **Dark is soft grey** (`--paper #1c1c1e`, `--card #2c2c2e`), never `#000`. Hairlines get fainter in dark (`.07`/`.11`
  white).
- **One font stack**: `-apple-system, "SF Pro Text", "Pretendard Variable", …`. Korean breaks between words only
  (`word-break: keep-all`). Never break inside a label–number pair ("Week 3", "12/22 – 12/28", "10:50 AM"): wrap such
  pairs in an element with `white-space: nowrap`.
- **Pills.** Buttons are fully rounded (`999px`), 28 px tall on a computer and 34 px on a phone; text controls 12–13 px, weight
  500.
- **A press is seen, a hover is not needed.** A pressed control is shaded for a moment. Hover styles stand only inside
  `@media (hover:hover)`, because on a touch screen they stay after the finger is gone.
- **Nothing moves** when a tab, a segment or Week | Month is pressed. What is selected has the darker ink and a `.3px` stroke,
  never a heavier weight, so its width stays. The page keeps the room of its scrollbar on every tab, so the site does not
  twitch between a long one and a short one ([references/design.md](references/design.md) §5).
- **Gaps are equal** in every row of tabs, in both languages. A count that is empty takes no room.
- **Only what is longer than its box scrolls, and it stops dead at its ends.** `still.js` and `overscroll-behavior: none` see to
  it. This has not yet been confirmed on a real iPhone.
- **Phones first-class.** Every page works at 375 px (and 320 px) with nothing cut off and no sideways scroll. Every
  control has a 44 px tap area (real size, or an invisible `::after`). Inputs use 16 px text so iOS does not zoom.
  Sheets keep room for the home indicator (`--sab`, also in the Home Screen app where `env()` is 0). Upright phones do not
  zoom. Every phone rule, with code and reasons: [references/mobile.md](references/mobile.md).
- **Windows close easily and lose nothing.** At every width a press that begins and ends outside closes a dialog, on phones a
  pull down too; `data-keep` holds it open while something is not saved. The page behind holds still.
- **Header never collides.** The tabs sit in the middle while both sides fit; when they do not, a side keeps its width
  and the tabs move over (CSS grid `minmax(max-content,1fr) auto minmax(max-content,1fr)`). On phones the tabs go to a
  second row spread edge to edge.
- **Few words.** Labels are one or two words. No line says what one sees anyway, no helper text repeats the label. Empty states
  say what to do, once.
- **What could not be loaded never looks empty.** "No reports yet" is said only when the file came and holds none. Otherwise the
  place says "Couldn't load this." with **Try again**, and asks again by itself when the connection is back.
- **EN | KO changes every word of the interface at once**, without a reload. English is the default. Only names, technical terms
  and the intro stay English: [references/language.md](references/language.md).
- **Motion is short.** 150 ms colour transitions, a press that fades within 500 ms, 220 ms dialog rise, 320 ms sheet slide;
  `prefers-reduced-motion` removes the dialog, sheet and switch motion (colour fades stay). Every value:
  `docs/design/motion.md`.

## Configuration

| Token | Light | Dark | Use |
|---|---|---|---|
| `--accent` | `#0071e3` | `#0a84ff` | swap for your brand blue if you must; keep it one colour |
| `--gc-1` … `--gc-11` | Apple system colours | dark variants | member and calendar colours, keyed by Google colorId |
| `THEME_KEY`, `LANG_KEY` in `theme.js` | `site_theme`, `site_lang` | | localStorage keys; keep them in sync with `PREPAINT` |
| `--bar-h` | `52px` | | height of the header, for a row that stays under it (`.stick`); on phones the header is 82 px, set it there |
| `{{SITE_NAME}}` | | | brand text in the header |

Everything else stays as is. Full tables: [references/design.md](references/design.md).

## Self-check before shipping

- [ ] Screenshots at 1440, 1024, 768, 390, 375 and 320 px wide, light and dark: nothing overlaps, nothing is cut off,
      no horizontal scroll (`document.documentElement.scrollWidth === innerWidth`).
- [ ] The header at 761–1023 px stays one row; at ≤ 760 px it is two rows and the tabs fit at 320 px.
- [ ] Every tappable thing on a phone is at least 44 × 44 px (Playwright: `elementHandle.boundingBox()` of the element
      or its `::after` area).
- [ ] Toggle the theme and reload: no flash of the other theme, and the choice is still there.
- [ ] `prefers-reduced-motion: reduce`: dialogs open without animation.
- [ ] A page shorter than the window does not scroll; a longer one stops dead at both ends, by wheel and by finger.
- [ ] Open a dialog at 390 px: it is a bottom sheet, its buttons sit above the home indicator, focusing an input does not
      zoom. At every width `<html>` has the class `locked` while it is open and loses it on close, and the page does not jump.
- [ ] Press outside: it closes. Press inside, drag out, let go: it stays. Type something first: it stays.
- [ ] Press each tab, segment and Week | Month: nothing beside it moves. Do it on a computer with a mouse, where the scrollbar
      takes room (macOS: System Settings → Appearance → Show scroll bars → Always), from a long tab to a short one and back:
      `document.querySelector(".brand").getBoundingClientRect().left` stays the same to the pixel.
- [ ] The gaps between the words of each row of tabs are equal, in English and in Korean, with and without a count.
- [ ] No colour literal outside `tokens.css` (`grep -nE '#[0-9a-f]{3,6}\b' site/css/*.css` shows only tokens, the
      intro's own palette and the few listed in `docs/design/tokens.md`).
- [ ] Press EN | KO on every page and in every window: every word changes in place, and what was typed is still there; `check()`
      in `i18n.js` returns `[]`.
- [ ] Block `/data/*` in the browser's network panel and open each tab: "Couldn't load this." stands where the content would be. Allow
      it again and press **Try again**: the content is there. A slow answer shows "Loading", a quick one flashes nothing.
- [ ] `node assets/tools/test-ui.mjs` and `node assets/tools/test-load.mjs` pass; in this repository also `node tools/check-ui.mjs` (hover, scrolling, weight, gaps, the
      room of the scrollbar, the shared files and the `<head>` of every page; `--fix` copies the shared files to the skills that ship a copy).

## References

- [references/design.md](references/design.md): every token, size, breakpoint, component and state, with layout sketches.
- [references/language.md](references/language.md): the EN/KO rules, how words are organised, and what a press on EN | KO does.
- [references/mobile.md](references/mobile.md): every phone rule (zoom, where scrolling stops and how, closing a window,
  the keyboard, safe areas, the strip with the clock, selection, taps, viewport units), with the code, the reason and a
  real-phone checklist.
- [references/decisions.md](references/decisions.md): what changed and why (before → after), and what was rejected.

Origin: the NAND Capstone 2026 Winter team site.
