# Components and their states

> Written by hand. Every value is copied from the skill CSS (or JS where a state is set by script) and links to its line.
> Token values for light and dark are in [tokens.md](tokens.md); every transition is in [motion.md](motion.md). When a
> value changes in the code, change it here in the same pull request.

Each table lists the states a control can be in:

| State | Meaning here |
|---|---|
| Default | How it looks at rest, wider than a phone. |
| Hover | `:hover`, only where the device can hover: every such rule stands in `@media (hover:hover)`. |
| Pressed | `:active`: while the finger or the mouse button is down. |
| Focus | `:focus-visible` (keyboard focus), or `:focus` where the CSS uses that. |
| Disabled | `:disabled`, or a class that does the same job. |
| Selected | `:checked`, `aria-pressed`, `aria-selected`, `aria-checked` or `aria-expanded`, whichever the control uses. |
| Dark | What changes in dark mode. "Tokens" means only token values change (see [tokens.md](tokens.md)). |
| Phone | What changes at `max-width:760px` and below. |

"Not specified" means the skill CSS has no rule for that state; only the rules in the next section apply.

## Contents

- [Rules every component shares](#rules-every-component-shares)
- [The 44 px tap-area rule](#the-44-px-tap-area-rule)
- [Header bar and tabs](#header-bar-and-tabs)
- [Page frame](#page-frame)
- [Icon buttons](#icon-buttons)
- [Language and theme buttons](#language-and-theme-buttons)
- [Name pill](#name-pill)
- [Buttons: primary, ghost, danger, small](#buttons-primary-ghost-danger-small)
- [Pill nav ‹ Today ›](#pill-nav--today-)
- [Segmented control](#segmented-control)
- [Choice pills](#choice-pills)
- [Switch](#switch)
- [Fields](#fields)
- [Dialogs and phone sheets](#dialogs-and-phone-sheets)
- [Banners, notes and status lines](#banners-notes-and-status-lines)
- [Document typography](#document-typography)
- [Chat: Copy · Comment bar and marks](#chat-copy--comment-bar-and-marks)
- [Catch up: list, marks and guide](#catch-up-list-marks-and-guide)
- [To-dos: the week's list and the card](#to-dos-the-weeks-list-and-the-card)
- [Calendar: the next event, drafts and "Saved"](#calendar-the-next-event-drafts-and-saved)
- [Polls: the line above the calendar and the grids](#polls-the-line-above-the-calendar-and-the-grids)

## Rules every component shares

| Rule | Value | Where |
|---|---|---|
| Focus ring | `:focus-visible{outline:3px solid color-mix(in srgb,var(--accent) 55%,transparent);outline-offset:1px}`. Every focusable control gets it unless a row below says otherwise. | [tokens.css:102](../../skills/team-site-design-system/assets/tokens.css#L102) |
| Pressed | A link, a button and a `summary` dim to opacity .55 at once and come back in .25 s. Controls with a fill or in the header darken their background instead (their own rows below), and the shade fades in .5 s after the press. The sign-in page's button shrinks: `.pill:active{transform:scale(.98)}`. | [tokens.css:103–105](../../skills/team-site-design-system/assets/tokens.css#L103-L105), [components.css:41](../../skills/team-site-design-system/assets/components.css#L41), [components.css:63–70](../../skills/team-site-design-system/assets/components.css#L63-L70), [_middleware.js:141](../../skills/google-signin-team-gate/assets/functions/_middleware.js#L141) |
| Hover | Every `:hover` rule stands in `@media (hover:hover)`, or a control pressed on a phone would stay shaded. `node tools/check-ui.mjs` refuses one that does not. | [tokens.css:99](../../skills/team-site-design-system/assets/tokens.css#L99) |
| Chosen | What is selected changes its colour, never its `font-weight`: a heavier word is wider and moves its neighbours. Words get a hairline stroke in their own colour instead (`-webkit-text-stroke`, .3 px in the header, .35 px elsewhere). Checked by `check-ui.mjs`. | [components.css:14–17](../../skills/team-site-design-system/assets/components.css#L14-L17), [records.css:49](../../skills/weekly-research-log/assets/site/css/records.css#L49), [refs.css:62](../../skills/references-library/assets/site/css/refs.css#L62), [theory.css:11](../../skills/lecture-notes-reader/assets/site/css/theory.css#L11), [reader.css:47](../../skills/lecture-notes-reader/assets/site/css/reader.css#L47) |
| Button reset | `button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;padding:0;letter-spacing:inherit}` | [tokens.css:100](../../skills/team-site-design-system/assets/tokens.css#L100) |
| Field reset | `input,textarea,select{font:inherit;color:inherit;letter-spacing:inherit}` | [tokens.css:101](../../skills/team-site-design-system/assets/tokens.css#L101) |
| Links | `--accent`, no underline; on hover an underline 2 px below the text. | [tokens.css:98–99](../../skills/team-site-design-system/assets/tokens.css#L98-L99) |
| Double tap | `html{touch-action:manipulation}`: no double-tap zoom anywhere. Upright phones: `pan-x pan-y`. The browser's own tap highlight is off, because the page shades a press itself. | [tokens.css:53](../../skills/team-site-design-system/assets/tokens.css#L53), [components.css:244](../../skills/team-site-design-system/assets/components.css#L244) |
| Scroll areas | What scrolls up and down says `overscroll-behavior:none`, what scrolls sideways only says it for x. A list that fits hands the wheel to the page (`data-fits`). Why and how: [mobile.md §2](../../skills/team-site-design-system/references/mobile.md#2-where-scrolling-stops-and-how). | [tokens.css:57–64](../../skills/team-site-design-system/assets/tokens.css#L57-L64), [still.js:21–31](../../skills/team-site-design-system/assets/still.js#L21-L31) |
| Dark mode | Through the tokens. Rules written for dark mode directly: the Copy · Comment bar, the reader's dim layer and SVG figures (below). | [chat.css:142–143](../../skills/team-chat/assets/site/css/chat.css#L142-L143), [reader.css:65–66](../../skills/lecture-notes-reader/assets/site/css/reader.css#L65-L66), [reader.css:155–160](../../skills/lecture-notes-reader/assets/site/css/reader.css#L155-L160), [theory.css:74–75](../../skills/lecture-notes-reader/assets/site/css/theory.css#L74-L75) |
| Reduced motion | Removes the dialog and sheet animation and the switch transitions in `components.css`. Colour transitions stay. | [components.css:245](../../skills/team-site-design-system/assets/components.css#L245) |

## The 44 px tap-area rule

Controls are 28 px tall on a computer (header icons 30 px). On phones (`max-width:760px`) buttons are 34 px and every
control can be tapped over at least 44 px: header icons and fields get the real size, buttons and small text controls
stay compact and get an invisible hit area from `::after`, so a row of them does not grow.

| How | Controls | Where |
|---|---|---|
| Real size, 44 px | `.brand` (44 tall), `.me` (44 × min 44), `.lang-btn` (44 × min 44, round), `.icon-btn` (44 × 44), `.fld input` (44 tall), `.chk` (min-height 44) | [components.css:206–210](../../skills/team-site-design-system/assets/components.css#L206-L210), [components.css:218–219](../../skills/team-site-design-system/assets/components.css#L218-L219) |
| Hit area `::after`, `width:max(100%,44px);height:max(100%,44px)`, centred | `.tabs a`, `.btn` (small, square and in the pill nav too), `.segmented button`, `.dlg-top .icon-btn`, `.seg span` | [components.css:221–223](../../skills/team-site-design-system/assets/components.css#L221-L223) |
| Hit area `::after`, full width, 44 tall | the calendar's `.cal-nav .btn` and `.cal-view button` | [calendar.css:280–281](../../skills/shared-google-calendar/assets/site/css/calendar.css#L280-L281) |
| Hit area `::after`, centred, max(100%,44px) | the small links of a paper note `.pp-meta`, `.pp-more` | [papers.css:78–79](../../skills/references-library/assets/site/css/papers.css#L78-L79) |
| Hit area `::after`, centred, max(100%,44px) | the log's column links, member-tab links and the closing-table summary | [records.css:113–115](../../skills/weekly-research-log/assets/site/css/records.css#L113-L115) |
| Hit area `::after`, elsewhere | the ticks of Catch up (20 px and 12 px around it) and its link back; the handle of its guide | [catchup.css:193–194](../../skills/catch-up/assets/site/css/catchup.css#L193-L194), [catchup.css:208](../../skills/catch-up/assets/site/css/catchup.css#L208), [catchup.css:156](../../skills/catch-up/assets/site/css/catchup.css#L156) |
| Real size, 44 px, elsewhere | calendar legend buttons, the search and the pickers of the papers, week tabs (min-height), member tabs, chat close button, reader tools, guide buttons, intro dots on a touch screen | [calendar.css:269](../../skills/shared-google-calendar/assets/site/css/calendar.css#L269), [papers.css:63](../../skills/references-library/assets/site/css/papers.css#L63), [papers.css:66](../../skills/references-library/assets/site/css/papers.css#L66), [records.css:109](../../skills/weekly-research-log/assets/site/css/records.css#L109), [records.css:112](../../skills/weekly-research-log/assets/site/css/records.css#L112), [chat.css:121](../../skills/team-chat/assets/site/css/chat.css#L121), [reader.css:212](../../skills/lecture-notes-reader/assets/site/css/reader.css#L212), [guide.css:16](../../skills/first-visit-spotlight-guide/assets/site/css/guide.css#L16), [intro.css:73](../../skills/scroll-3d-intro/assets/intro.css#L73) |

Small phones narrow some header controls; the height stays 44 px:

| Width | `.icon-btn` | `.lang-btn` | `.me` | Where |
|---|---|---|---|---|
| 761 px and up | 30 × 30 | 28 tall, min-width 32 | 28 tall | [components.css:31](../../skills/team-site-design-system/assets/components.css#L31), [components.css:24](../../skills/team-site-design-system/assets/components.css#L24), [components.css:19](../../skills/team-site-design-system/assets/components.css#L19) |
| 375–760 px | 44 × 44 | 44 × min 44 | 44 × min 44 | [components.css:208–210](../../skills/team-site-design-system/assets/components.css#L208-L210) |
| 341–374 px | 38 wide | min-width 38 | min-width 38 | [components.css:228–230](../../skills/team-site-design-system/assets/components.css#L228-L230) |
| 340 px and less | 36 wide | min-width 36 | min-width 36 | [components.css:236–238](../../skills/team-site-design-system/assets/components.css#L236-L238) |

The `max-width:460px` block also sets `.icon-btn{width:30px}`, `.lang-btn{min-width:30px;padding:0 4px}` and
`.me{padding:0 8px}` ([components.css:196–199](../../skills/team-site-design-system/assets/components.css#L196-L199)). The 44 px block comes later in the same file with the same selectors ([components.css:208–210](../../skills/team-site-design-system/assets/components.css#L208-L210)), so
between 375 and 460 px those three lines have no effect: the controls stay 44 px (checked in a browser). The other lines
of that block (name text hidden, no gap between header buttons) do apply.

Controls that stay under 44 px on phones, with no hit area:

| Control | Size on phones | Where |
|---|---|---|
| Chat filter tabs (All · This page) | 30 px tall | [chat.css:120](../../skills/team-chat/assets/site/css/chat.css#L120) |
| Chat send button | 34 × 34 | [chat.css:135](../../skills/team-chat/assets/site/css/chat.css#L135) |
| Chat: remove the quote | 36 × 36 | [chat.css:136](../../skills/team-chat/assets/site/css/chat.css#L136) |
| Chat: Reply, Edit, Delete on a message | a 40 px tap area around each; they stand 18 px apart | [chat.css:128](../../skills/team-chat/assets/site/css/chat.css#L128) |
| The line of an open poll above the calendar | 40 px tall | [polls.css:134](../../skills/group-poll/assets/site/css/polls.css#L134) |

## Header bar and tabs

`components.css`. The bar is sticky, glass, one row of 52 px; on phones two rows (44 + 38). Its right side is in
[header-right.html](../../skills/team-site-design-system/assets/header-right.html), the same on every page: bell ·
EN | KO · light and dark · chat · Catch up. No name stands in the header.

| Part | Value | Where |
|---|---|---|
| Bar | `position:sticky;top:0;z-index:30`, background `color-mix(in srgb,var(--paper) 78%,transparent)`, `backdrop-filter:saturate(1.8) blur(20px)`, bottom hairline `.5px solid var(--sep2)` | [components.css:6–7](../../skills/team-site-design-system/assets/components.css#L6-L7) |
| Inner row | max-width 1280 px, padding `0 28px`, height 52 px, grid `minmax(max-content,1fr) auto minmax(max-content,1fr)`, gap 20 px | [components.css:10](../../skills/team-site-design-system/assets/components.css#L10) |
| Inner row, 761–1023 px | padding `0 20px`, gap 12 px | [components.css:173](../../skills/team-site-design-system/assets/components.css#L173) |
| Inner row, phones | height auto, grid `auto 1fr`, padding `0 6px 0 16px`; the buttons on row 1, the tabs on row 2 across the width | [components.css:183–186](../../skills/team-site-design-system/assets/components.css#L183-L186) |
| Inner row, ≤ 460 / ≤ 374 px | column gap 8 px / padding-left 14 px and column gap 6 px | [components.css:194](../../skills/team-site-design-system/assets/components.css#L194), [components.css:227](../../skills/team-site-design-system/assets/components.css#L227) |
| Right side | flex, gap 4 px; gap 0 on phones | [components.css:18](../../skills/team-site-design-system/assets/components.css#L18), [components.css:207](../../skills/team-site-design-system/assets/components.css#L207) |
| Brand | 15 px 600, −.015em, radius 8 px, padding `4px 6px 4px 2px`; hover opacity .72; phones 44 px tall, padding `0 8px 0 0`; ≤ 340 px 14 px | [components.css:11–12](../../skills/team-site-design-system/assets/components.css#L11-L12), [components.css:206](../../skills/team-site-design-system/assets/components.css#L206), [components.css:235](../../skills/team-site-design-system/assets/components.css#L235) |

Tabs (`.tabs a`):

| State | Look | Where |
|---|---|---|
| Default | a capsule 28 px tall, padding `0 12px`, radius 999 px, no fill, 4 px apart; `--ink3`, 13 px 500, −.006em | [components.css:13](../../skills/team-site-design-system/assets/components.css#L13), [components.css:15](../../skills/team-site-design-system/assets/components.css#L15) |
| Hover | `--ink` | [components.css:16](../../skills/team-site-design-system/assets/components.css#L16) |
| Pressed | `--fill2` at once; it fades in .5 s after the press | [components.css:39](../../skills/team-site-design-system/assets/components.css#L39), [components.css:41](../../skills/team-site-design-system/assets/components.css#L41) |
| Focus | The shared focus ring | [tokens.css:102](../../skills/team-site-design-system/assets/tokens.css#L102) |
| Disabled | Not specified | |
| Selected (`aria-selected=true`) | `--ink` and a .3 px stroke in the same colour; no underline and no heavier weight, so its width never changes | [components.css:14](../../skills/team-site-design-system/assets/components.css#L14), [components.css:17](../../skills/team-site-design-system/assets/components.css#L17) |
| Dark | Tokens: `--ink3` and `--ink` change | [tokens.css:7](../../skills/team-site-design-system/assets/tokens.css#L7), [tokens.css:22](../../skills/team-site-design-system/assets/tokens.css#L22) |
| 761–1023 px | padding `0 9px` | [components.css:174](../../skills/team-site-design-system/assets/components.css#L174) |
| Phone | 30 px tall with a 44 px hit area, padding `0 10px`, spread edge to edge (`justify-content:space-between`), 8 px below; the row starts 10 px further left, so the first word stands on the page's 16 px margin. ≤ 374 px 12.5 px, padding `0 8px`; ≤ 340 px 11.5 px, padding `0 5px` | [components.css:185–187](../../skills/team-site-design-system/assets/components.css#L185-L187), [components.css:221–223](../../skills/team-site-design-system/assets/components.css#L221-L223), [components.css:231–232](../../skills/team-site-design-system/assets/components.css#L231-L232), [components.css:239–240](../../skills/team-site-design-system/assets/components.css#L239-L240) |

## Page frame

`.app` around header, main and footer. What it is for: a page that fits does not scroll.

| Part | Value | Where |
|---|---|---|
| `.app` | a column at least as tall as the window (`min-height:100dvh`); on touch devices the page scrolls in `<body>` around it | [components.css:43–45](../../skills/team-site-design-system/assets/components.css#L43-L45), [tokens.css:65–68](../../skills/team-site-design-system/assets/tokens.css#L65-L68) |
| `.main` | grows to fill the column, max-width 1280 px, padding `28px 28px 44px`; 761–1023 px 20 px at the sides; phones `22px 16px 36px` | [components.css:46](../../skills/team-site-design-system/assets/components.css#L46), [components.css:175](../../skills/team-site-design-system/assets/components.css#L175), [components.css:189](../../skills/team-site-design-system/assets/components.css#L189) |
| `.foot` | stands at the bottom of the window on a short page: 12 px `--ink4`, a `--sep2` hairline above, padding `14px 28px 22px`; phones `14px 16px 22px`, stacked | [components.css:49](../../skills/team-site-design-system/assets/components.css#L49), [components.css:191](../../skills/team-site-design-system/assets/components.css#L191) |
| `.stick` | a row under the header that stays while the page scrolls: `top:var(--bar-h,52px)`, `z-index:20`, `--paper` at 88 % with the header's blur | [components.css:51–53](../../skills/team-site-design-system/assets/components.css#L51-L53) |

## Icon buttons

`.icon-btn` in `components.css`: the bell, the theme button, the chat button, the book of Catch up and the dialog close button.

| State | Look | Where |
|---|---|---|
| Default | 30 × 30 circle, `--ink2`; icon 17 px, `fill:none`, `stroke:currentColor`, stroke 1.6, round caps and joins | [components.css:31–32](../../skills/team-site-design-system/assets/components.css#L31-L32) |
| Hover | `--ink`, no background | [components.css:40](../../skills/team-site-design-system/assets/components.css#L40) |
| Pressed | `--fill2` at once; it fades in .5 s after the press | [components.css:37–41](../../skills/team-site-design-system/assets/components.css#L37-L41) |
| Focus | The shared focus ring | [tokens.css:102](../../skills/team-site-design-system/assets/tokens.css#L102) |
| Disabled | Not specified | |
| Selected | In the header, the button of what is open (`aria-expanded=true`, `aria-current`) is in `--accent`: the chat, Catch up | [components.css:29](../../skills/team-site-design-system/assets/components.css#L29) |
| Dark | Tokens | |
| Phone | 44 × 44; 38 wide at ≤ 374 px, 36 wide at ≤ 340 px (see the 44 px rule) | [components.css:210](../../skills/team-site-design-system/assets/components.css#L210), [components.css:230](../../skills/team-site-design-system/assets/components.css#L230), [components.css:238](../../skills/team-site-design-system/assets/components.css#L238) |

Variants:

| Variant | Value | Where |
|---|---|---|
| Something waits | an 8 px dot in `--accent` with a ring `0 0 0 2px var(--paper)`, at `top:calc(50% - 11px);left:calc(50% + 5px)`: `.chat-dot` for unread messages, `.btn-dot` for new items in Catch up | [components.css:25–30](../../skills/team-site-design-system/assets/components.css#L25-L30), [catchup.js:84](../../skills/catch-up/assets/site/js/catchup.js#L84) |
| Chat button | the bubble icon is 18 px | [components.css:28](../../skills/team-site-design-system/assets/components.css#L28) |
| Chat button in the reader | `.rd-tool.chat-btn`: 30 px wide, round; phones 44 px wide | [chat.css:174–175](../../skills/team-chat/assets/site/css/chat.css#L174-L175) |
| Dialog close | `.dlg-top .icon-btn`: 26 × 26 on `--fill`, icon 12 px with stroke 2.4. It keeps 26 px on phones (its two-class selector beats `.icon-btn{width:44px;height:44px}`) and gets the 44 px hit area | [components.css:122–123](../../skills/team-site-design-system/assets/components.css#L122-L123), [components.css:221–223](../../skills/team-site-design-system/assets/components.css#L221-L223) |
| Chat close, search | `.chat-x`, `.chat-fb`: 30 × 30, icon 15 px stroke 2; phones 44 × 44. While the search is open its button is in `--accent` | [chat.css:30–31](../../skills/team-chat/assets/site/css/chat.css#L30-L31), [chat.css:121](../../skills/team-chat/assets/site/css/chat.css#L121), [chat.css:37](../../skills/team-chat/assets/site/css/chat.css#L37) |

## Language and theme buttons

Language (`.lang-btn`): one button that shows the language in use, EN or KO. A press changes every word on the page at once
([language.md](../../skills/team-site-design-system/references/language.md)).

| State | Look | Where |
|---|---|---|
| Default | 28 px tall, min-width 32 px, padding `0 6px`, radius 999 px, 11.5 px 600, +.02em, `--ink2` | [components.css:24](../../skills/team-site-design-system/assets/components.css#L24) |
| Hover | `--ink`, no background | [components.css:40](../../skills/team-site-design-system/assets/components.css#L40) |
| Pressed | `--fill2` at once; it fades in .5 s after the press | [components.css:41](../../skills/team-site-design-system/assets/components.css#L41) |
| Focus | The shared focus ring | [tokens.css:102](../../skills/team-site-design-system/assets/tokens.css#L102) |
| Disabled | Not specified | |
| Selected | No selected style: the label itself shows the language | |
| Dark | Tokens | |
| Phone | 44 px tall, min-width 44 px, padding `0 6px`, `border-radius:50%`; min-width 38 px and padding `0 4px` at ≤ 374 px; min-width 36 px at ≤ 340 px | [components.css:209](../../skills/team-site-design-system/assets/components.css#L209), [components.css:229](../../skills/team-site-design-system/assets/components.css#L229), [components.css:237](../../skills/team-site-design-system/assets/components.css#L237) |
| Reader | `#lang-btn` in the reader's top line is an `.rd-tool`: 30 px tall, 12.5 px 500, `--ink3`; phones 44 × min 44 | [reader.css:16](../../skills/lecture-notes-reader/assets/site/css/reader.css#L16), [reader.css:212](../../skills/lecture-notes-reader/assets/site/css/reader.css#L212) |

Theme (`.theme-btn`, an icon button). `aria-pressed=true` means dark. What was seen last stays on that device; its own
setting is asked once, at the very first opening.

| State | Look | Where |
|---|---|---|
| Default (light) | a filled moon, 16 px, `fill:currentColor`, no stroke | [components.css:33–34](../../skills/team-site-design-system/assets/components.css#L33-L34) |
| Selected (`aria-pressed=true`, dark) | the moon is hidden and the sun shows | [components.css:35–36](../../skills/team-site-design-system/assets/components.css#L35-L36), [theme.js:30](../../skills/team-site-design-system/assets/theme.js#L30) |
| Other states | As the icon button above | |
| Reader | `#rd-theme` in the reader's top line: the same two icons, the moon 15 px | [reader.css:19–22](../../skills/lecture-notes-reader/assets/site/css/reader.css#L19-L22) |

## Name pill

`.me` in `components.css`: a coloured dot and the member's name. **Only for a site without the bell.** With `ios-webapp-push`
the header shows no name: the name, Site guide and Sign out stand at the foot of the bell's sheet (`.push-me`, under
[Dialogs and phone sheets](#dialogs-and-phone-sheets)). Without the bell the pill opens a small menu with the same three.

| State | Look | Where |
|---|---|---|
| Default | 28 px tall, padding `0 10px 0 8px`, radius 999 px, gap 7 px, 13 px 500, `--ink2`; with `.set`: `--ink`. The CSS does not say what `.set` means; [design.md](../../skills/team-site-design-system/references/design.md) calls the other state "not signed in" | [components.css:19](../../skills/team-site-design-system/assets/components.css#L19), [components.css:22](../../skills/team-site-design-system/assets/components.css#L22) |
| Dot | 10 px circle in the member colour `var(--c,var(--ink4))`, ring `inset 0 0 0 1px rgba(0,0,0,.06)` | [components.css:20](../../skills/team-site-design-system/assets/components.css#L20) |
| Without `.set` | an empty ring: no fill, `inset 0 0 0 1.5px var(--ink4)` | [components.css:21](../../skills/team-site-design-system/assets/components.css#L21) |
| Hover | `--ink`, no background | [components.css:40](../../skills/team-site-design-system/assets/components.css#L40) |
| Pressed | `--fill2` at once; it fades in .5 s after the press | [components.css:41](../../skills/team-site-design-system/assets/components.css#L41) |
| Disabled | Not specified | |
| Focus | The shared focus ring | [tokens.css:102](../../skills/team-site-design-system/assets/tokens.css#L102) |
| Dark | Tokens; the dot's `rgba(0,0,0,.06)` ring stays the same | [components.css:20](../../skills/team-site-design-system/assets/components.css#L20) |
| 761–900 px | padding `0 10px`; the name is hidden, the dot stays | [components.css:179–180](../../skills/team-site-design-system/assets/components.css#L179-L180) |
| Phone | 44 px tall, min-width 44 px, centred, padding `0 10px`; the name at most 6em with an ellipsis; at ≤ 460 px the name is hidden; min-width 38 px and padding `0 6px` at ≤ 374 px; min-width 36 px at ≤ 340 px | [components.css:208](../../skills/team-site-design-system/assets/components.css#L208), [components.css:188](../../skills/team-site-design-system/assets/components.css#L188), [components.css:197](../../skills/team-site-design-system/assets/components.css#L197), [components.css:228](../../skills/team-site-design-system/assets/components.css#L228), [components.css:236](../../skills/team-site-design-system/assets/components.css#L236) |

## Buttons: primary, ghost, danger, small

`.btn` in `components.css`, plus `.btn.tint` from `push.css`.

| Variant | Default | Hover | Pressed | Disabled | Armed | Where |
|---|---|---|---|---|---|---|
| `.btn` | inline-flex, 28 px tall, padding `0 12px`, radius 999 px, 13 px 500, −.008em, line height 1 (the word sits in the middle in every browser), `--ink`, gap 5 px; icon 13 px, stroke 2.2; `transition:background-color .5s ease-out,opacity .15s` | no change (no underline) | keeps its opacity | Not specified | — | [components.css:56–60](../../skills/team-site-design-system/assets/components.css#L56-L60), [components.css:63](../../skills/team-site-design-system/assets/components.css#L63) |
| `.btn.ghost` | `--fill` | no change | `--ink` at 26 % | Not specified | — | [components.css:62](../../skills/team-site-design-system/assets/components.css#L62), [components.css:64](../../skills/team-site-design-system/assets/components.css#L64) |
| `.btn.primary` | `--accent`, text `--on-accent` | `--accent2` | `--accent` with 22 % black | `opacity:.4;cursor:default` | — | [components.css:65–68](../../skills/team-site-design-system/assets/components.css#L65-L68) |
| `.btn.danger` | text `--bad` on `color-mix(in srgb,var(--bad) 10%,transparent)` | no change | 24 % | Not specified | `.armed`: solid `--bad`, text `#fff` | [components.css:69–71](../../skills/team-site-design-system/assets/components.css#L69-L71) |
| `.btn.small` | 24 px tall, padding `0 10px`, 12 px | as its colour class | as its colour class | as its colour class | — | [components.css:72](../../skills/team-site-design-system/assets/components.css#L72) |
| `.btn.sq` | 28 px wide, no padding (an icon) | as its colour class | as its colour class | as its colour class | — | [components.css:61](../../skills/team-site-design-system/assets/components.css#L61) |
| `.btn.tint` | `--accent` text on `color-mix(in srgb,var(--accent) 12%,transparent)` | 18 % | Not specified | Not specified | — | [push.css:141–142](../../skills/ios-webapp-push/assets/site/css/push.css#L141-L142) |

| State | All variants | Where |
|---|---|---|
| Pressed | The shade comes at once (`transition:none`) and fades in .5 s when the press ends. Nothing stays shaded afterwards, not under a resting pointer either | [components.css:58](../../skills/team-site-design-system/assets/components.css#L58), [components.css:64–70](../../skills/team-site-design-system/assets/components.css#L64-L70) |
| Focus | The shared focus ring | [tokens.css:102](../../skills/team-site-design-system/assets/tokens.css#L102) |
| Armed (calendar Delete) | The first click adds `.armed` and changes the label; the second deletes. The calendar clears `.armed` when the event sheet opens again (no timer). The buttons of a poll go back when anything else is pressed. The chat's own Delete goes back after 3000 ms. | [calendar.js:843–850](../../skills/shared-google-calendar/assets/site/js/calendar.js#L843-L850), [calendar.js:692](../../skills/shared-google-calendar/assets/site/js/calendar.js#L692), [polls.js:490–491](../../skills/group-poll/assets/site/js/polls.js#L490-L491), [chat.js:923–926](../../skills/team-chat/assets/site/js/chat.js#L923-L926) |
| Dark | Tokens: `--fill`, `--fill2`, `--accent`, `--accent2`, `--bad` change; `--on-accent` and the armed `#fff` stay white | [tokens.css:23](../../skills/team-site-design-system/assets/tokens.css#L23), [tokens.css:25–26](../../skills/team-site-design-system/assets/tokens.css#L25-L26) |
| Phone | `.btn` 34 px tall, padding `0 14px`, 14 px; `.btn.small` 30 px, padding `0 12px`, 13 px; `.btn.sq` 34 px wide; in a dialog's action row 40 px, padding `0 18px`, 15 px. All with the 44 px hit area | [components.css:211–214](../../skills/team-site-design-system/assets/components.css#L211-L214), [components.css:221–223](../../skills/team-site-design-system/assets/components.css#L221-L223) |
| External-link mark | `.btn .ext` at opacity .55 | [components.css:73](../../skills/team-site-design-system/assets/components.css#L73) |

Buttons with their own sizes:

| Where it is | Value | Where |
|---|---|---|
| "Add to Home Screen" sheet | buttons 36 px tall, padding `0 18px`, 14 px; "Not now" `--ink2`, hover `--fill`. Phones: stacked, "Got it" 50 px tall, 16 px 600; "Not now" 44 px tall, 500 | [push.css:143–146](../../skills/ios-webapp-push/assets/site/css/push.css#L143-L146), [push.css:172–174](../../skills/ios-webapp-push/assets/site/css/push.css#L172-L174) |
| Install steps | `.install-steps .btn` 36 px tall, padding `0 16px`, 14 px | [push.css:140](../../skills/ios-webapp-push/assets/site/css/push.css#L140) |
| Guide: the blue button and the second one | `.guide-next`, `.guide-go`: 44 px tall, min-width 60 px, padding `0 14px`, 13 px 500. The pill is the `::before`, inset `8px 0`, so it looks 28 px tall inside a 44 px target; `--accent` with `--on-accent` (hover `--accent2`), the second one `--fill` with `--ink` (hover `--fill2`). Phones: inset `5px 0`, 14 px. Focus ring on the `::before`, once a key was pressed | [guide.css:35–45](../../skills/first-visit-spotlight-guide/assets/site/css/guide.css#L35-L45) |
| Guide: the cross and Back | cross 28 × 28 px (phones 32), icon 16, `--ink3`, a 44 px target by `::after`; Back plain text, min 44 × 44, padding `0 12px`, radius 10 px, 13 px 500 `--ink2`; hover `--ink`; where there is nothing to go back to: `visibility:hidden` | [guide.css:16–18](../../skills/first-visit-spotlight-guide/assets/site/css/guide.css#L16-L18), [guide.css:33–36](../../skills/first-visit-spotlight-guide/assets/site/css/guide.css#L33-L36) |
| Log page head, phones | the GitHub link: 30 px tall, padding `0 12px`, 12.5 px, with a 44 px tall `::after` | [records.css:101–102](../../skills/weekly-research-log/assets/site/css/records.css#L101-L102) |
| Catch up, main button | the page's 28 px (34 on phones); in the guide the whole width: 32 px in the column, the page's own size on the low bar, 40 px in the open sheet | [catchup.css:144](../../skills/catch-up/assets/site/css/catchup.css#L144), [catchup.css:177](../../skills/catch-up/assets/site/css/catchup.css#L177) |

## Pill nav ‹ Today ›

Previous · Today · Next in one pill, `.pill-nav` in `components.css`. The calendar's `.cal-nav` repeats the same values
([calendar.css:15–19](../../skills/shared-google-calendar/assets/site/css/calendar.css#L15-L19)).

| State | Look | Where |
|---|---|---|
| Track | flex, padding 2 px, radius 999 px, `--fill` | [components.css:99](../../skills/team-site-design-system/assets/components.css#L99), [calendar.css:15](../../skills/shared-google-calendar/assets/site/css/calendar.css#L15) |
| Default | the buttons are `.btn.ghost` at 24 px tall, padding `0 10px`, 12.5 px, no background; arrows (`.sq`) 26 px wide; icons 13 px, stroke 2.4 | [components.css:100–101](../../skills/team-site-design-system/assets/components.css#L100-L101), [components.css:103](../../skills/team-site-design-system/assets/components.css#L103), [calendar.css:16–17](../../skills/shared-google-calendar/assets/site/css/calendar.css#L16-L17), [calendar.css:19](../../skills/shared-google-calendar/assets/site/css/calendar.css#L19) |
| Hover | no change | |
| Pressed | `--fill2` | [components.css:102](../../skills/team-site-design-system/assets/components.css#L102), [calendar.css:18](../../skills/shared-google-calendar/assets/site/css/calendar.css#L18) |
| Focus | The shared focus ring | [tokens.css:102](../../skills/team-site-design-system/assets/tokens.css#L102) |
| Disabled | in a poll, ‹ › at the first and the last days: opacity .3 | [polls.css:25](../../skills/group-poll/assets/site/css/polls.css#L25) |
| Selected | Not specified | |
| Dark | Tokens | |
| Phone | buttons 30 px tall, padding `0 11px`; arrows 30 px wide; 44 px hit areas (see the rule above) | [components.css:215–216](../../skills/team-site-design-system/assets/components.css#L215-L216), [calendar.css:272–273](../../skills/shared-google-calendar/assets/site/css/calendar.css#L272-L273) |
| Phone, calendar | Today becomes a small calendar page with the date: `#cal-today` 34 px wide, its word hidden; `.tdy` 18 × 18, border 1.5 px (top 3.5 px), radius 4.5 px, `700 9.5px/1` | [calendar.css:275–278](../../skills/shared-google-calendar/assets/site/css/calendar.css#L275-L278) |
| ≤ 340 px, calendar | arrows 26 px wide | [calendar.css:348](../../skills/shared-google-calendar/assets/site/css/calendar.css#L348) |

## Segmented control

Week | Month. `.segmented` in `components.css`; the calendar's `.cal-view` repeats the same values.

| State | Look | Where |
|---|---|---|
| Track | flex, padding 2 px, radius 999 px, `--fill` | [components.css:107](../../skills/team-site-design-system/assets/components.css#L107), [calendar.css:21](../../skills/shared-google-calendar/assets/site/css/calendar.css#L21) |
| Default | buttons 24 px tall, min-width 56 px, padding `0 10px`, radius 999 px, 12.5 px 500, `--ink2`; `transition:background .15s,color .15s` | [components.css:108](../../skills/team-site-design-system/assets/components.css#L108), [calendar.css:22](../../skills/shared-google-calendar/assets/site/css/calendar.css#L22) |
| Hover | `--ink` | [components.css:109](../../skills/team-site-design-system/assets/components.css#L109), [calendar.css:23](../../skills/shared-google-calendar/assets/site/css/calendar.css#L23) |
| Pressed | The shared dimming to .55 | [tokens.css:105](../../skills/team-site-design-system/assets/tokens.css#L105) |
| Focus | The shared focus ring | [tokens.css:102](../../skills/team-site-design-system/assets/tokens.css#L102) |
| Disabled | Not specified | |
| Selected (`aria-pressed=true`) | the knob: `--seg-on` background, `--ink`, the same weight as the others, `box-shadow:0 1px 3px rgba(0,0,0,.1),0 0 0 .5px rgba(0,0,0,.04)` | [components.css:110](../../skills/team-site-design-system/assets/components.css#L110), [calendar.css:24](../../skills/shared-google-calendar/assets/site/css/calendar.css#L24) |
| Dark | Tokens: `--seg-on` `#ffffff` → `#636366`, `--fill` .12 → .24. The knob's shadow is written in `rgba()` and stays the same | [tokens.css:8](../../skills/team-site-design-system/assets/tokens.css#L8), [tokens.css:23](../../skills/team-site-design-system/assets/tokens.css#L23) |
| Phone | buttons 30 px tall, min-width 0, padding `0 10px`; 44 px hit areas; calendar at ≤ 340 px: 12 px, padding `0 7px` | [components.css:217](../../skills/team-site-design-system/assets/components.css#L217), [calendar.css:279](../../skills/shared-google-calendar/assets/site/css/calendar.css#L279), [calendar.css:349](../../skills/shared-google-calendar/assets/site/css/calendar.css#L349) |

The chat's filter (`.chat-tabs`, All · This page) is a smaller cousin: track radius 8 px, padding 2 px, `--fill`;
buttons 26 px tall, padding `0 10px`, radius 6 px, 12.5 px 500, `--ink2`; selected with `aria-selected=true`:
`--seg-on`, `--ink`, `box-shadow:0 1px 2px rgba(0,0,0,.08)`; the unread count `.n` 600 in `--accent`. It has no hover
rule. Phones: 30 px tall, padding `0 12px`, 13 px, no hit area ([chat.css:25–29](../../skills/team-chat/assets/site/css/chat.css#L25-L29), [chat.css:120](../../skills/team-chat/assets/site/css/chat.css#L120)).

## Choice pills

`.seg` in `components.css`: a radio input hidden inside each pill, a dot in the member colour `--c`.

| State | Look | Where |
|---|---|---|
| Default | row, wrap, gap 6 px; the input is `opacity:0`; the pill 26 px tall, padding `0 11px 0 9px`, radius 999 px, `--fill`, 12.5 px 500, `--ink2`; an 8 px dot in `--c` | [components.css:134–138](../../skills/team-site-design-system/assets/components.css#L134-L138) |
| Hover | Not specified | |
| Pressed | Not specified | |
| Focus | the ring is drawn on the pill: `.seg input:focus-visible+span` | [components.css:140](../../skills/team-site-design-system/assets/components.css#L140) |
| Disabled | Not specified | |
| Selected (`:checked`) | `color-mix(in srgb,var(--c) var(--ev-bg),var(--card))`, `--ink`, the same weight, ring `inset 0 0 0 1.5px var(--c)` | [components.css:139](../../skills/team-site-design-system/assets/components.css#L139) |
| Dark | Tokens: `--ev-bg` 15 % → 26 %, `--card` `#ffffff` → `#2c2c2e`, the member colours | [tokens.css:16](../../skills/team-site-design-system/assets/tokens.css#L16), [tokens.css:31](../../skills/team-site-design-system/assets/tokens.css#L31) |
| Phone | gap `10px 8px`; 44 px hit area on each pill | [components.css:224](../../skills/team-site-design-system/assets/components.css#L224), [components.css:221–223](../../skills/team-site-design-system/assets/components.css#L221-L223) |

## Switch

`.sw` inside a `.sw-row` button, in `components.css`. Green when on.

| State | Look | Where |
|---|---|---|
| Default (off) | 51 × 31 px, radius 16 px, `--sw-off`; knob 27 px at `left:2px;top:2px`, `--sw-knob`, shadow `0 3px 8px rgba(0,0,0,.15),0 1px 1px rgba(0,0,0,.16)` | [components.css:152–154](../../skills/team-site-design-system/assets/components.css#L152-L154) |
| Selected (`aria-checked=true`) | track `--sw-on`, knob `translateX(20px)` | [components.css:155–156](../../skills/team-site-design-system/assets/components.css#L155-L156) |
| Motion | track `background .2s ease`, knob `transform .22s cubic-bezier(.3,.7,.4,1)`; none with reduced motion | [components.css:152](../../skills/team-site-design-system/assets/components.css#L152), [components.css:154](../../skills/team-site-design-system/assets/components.css#L154), [components.css:245](../../skills/team-site-design-system/assets/components.css#L245) |
| Hover | Not specified | |
| Pressed | The whole row dims to .55 (the shared rule) | [tokens.css:105](../../skills/team-site-design-system/assets/tokens.css#L105) |
| Focus | the row shows no ring; the track does, with offset 2 px | [components.css:157–158](../../skills/team-site-design-system/assets/components.css#L157-L158) |
| Disabled | in the notifications sheet: `.push-row:disabled` dims the words and the switch to opacity .42, `cursor:default` | [push.css:35–36](../../skills/ios-webapp-push/assets/site/css/push.css#L35-L36) |
| Dark | `--sw-on` `#34c759` → `#30d158`, `--sw-off` `rgba(120,120,128,.16)` → `.32`; the knob stays `#ffffff` | [components.css:148–150](../../skills/team-site-design-system/assets/components.css#L148-L150) |
| Phone | the same size; a notification row is at least 60 px tall | [push.css:34](../../skills/ios-webapp-push/assets/site/css/push.css#L34) |

## Fields

`.fld` in `components.css`: a label above an input or textarea, no border.

| State | Look | Where |
|---|---|---|
| Label | `.fld>span`: 12 px 500, `--ink3`; label and field 4 px apart | [components.css:124–125](../../skills/team-site-design-system/assets/components.css#L124-L125) |
| Default | 32 px tall, padding `0 10px`, radius 8 px, 14 px, no border, `--fill`, `outline:none`; `transition:box-shadow .15s,background .15s` | [components.css:126](../../skills/team-site-design-system/assets/components.css#L126) |
| Textarea | height auto, padding `7px 10px`, `resize:vertical`, line height 1.5 | [components.css:127](../../skills/team-site-design-system/assets/components.css#L127) |
| Placeholder | `--ink4` | [components.css:129](../../skills/team-site-design-system/assets/components.css#L129) |
| Hover | Not specified | |
| Focus (`:focus`) | background `--card`, ring `0 0 0 1px var(--accent),0 0 0 4px color-mix(in srgb,var(--accent) 22%,transparent)` | [components.css:128](../../skills/team-site-design-system/assets/components.css#L128) |
| Disabled | Not specified in the CSS. The calendar disables its fields when it cannot write | [calendar.js:715](../../skills/shared-google-calendar/assets/site/js/calendar.js#L715) |
| Dark | Tokens: `--fill`, `--card`, `--accent` | |
| Phone | 16 px text (iOS does not zoom in on focus); inputs 44 px tall | [components.css:165](../../skills/team-site-design-system/assets/components.css#L165), [components.css:218](../../skills/team-site-design-system/assets/components.css#L218) |

Other fields:

| Field | Value | Where |
|---|---|---|
| Date and time (event sheet) | `.dt-row`: Starts · Ends side by side wider than a phone; inputs `display:block`, min-width 0, `padding-block:6px`, `appearance:none`, value from the left; the arrow `--ink4`. Safari on a Mac gets a rule of its own, so the value sits like the text in the other fields | [calendar.css:176–182](../../skills/shared-google-calendar/assets/site/css/calendar.css#L176-L182), [calendar.css:183–192](../../skills/shared-google-calendar/assets/site/css/calendar.css#L183-L192) |
| Date and time, phones | `padding-block:10px`; the word beside the field, 15 px 400 `--ink`; touch screens hide the picker icon; ≤ 340 px the words go back above the fields (12 px 500 `--ink3`) | [calendar.css:318–322](../../skills/shared-google-calendar/assets/site/css/calendar.css#L318-L322), [calendar.css:338](../../skills/shared-google-calendar/assets/site/css/calendar.css#L338), [calendar.css:350–353](../../skills/shared-google-calendar/assets/site/css/calendar.css#L350-L353) |
| Event sheet width | 620 px wider than a phone | [calendar.css:175](../../skills/shared-google-calendar/assets/site/css/calendar.css#L175) |
| Search of the papers | 32 px tall, max-width 380 px, radius 8 px, `--fill`; focus as `.fld`; phones 44 px tall, 16 px, full width | [papers.css:20–21](../../skills/references-library/assets/site/css/papers.css#L20-L21), [papers.css:63](../../skills/references-library/assets/site/css/papers.css#L63) |
| Picker (phones) | the word of the filter and a chevron, 44 px tall; the phone's own `<select>` lies over it, unseen (`opacity:0`), so its list opens at a press. Chosen: `--ink` with a hairline stroke | [papers.css:65–71](../../skills/references-library/assets/site/css/papers.css#L65-L71) |
| Chat composer | `.chat-in textarea`: min 36 px, max 132 px tall, padding `8px 12px`, radius 18 px, `.5px solid var(--sep2)`, `--paper`, 14 px / 1.4; focus: border `color-mix(in srgb,var(--accent) 60%,transparent)` and ring `0 0 0 3px color-mix(in srgb,var(--accent) 16%,transparent)`; phones 16 px, min 38 px, padding `8px 14px` | [chat.css:98–100](../../skills/team-chat/assets/site/css/chat.css#L98-L100), [chat.css:134](../../skills/team-chat/assets/site/css/chat.css#L134) |
| Chat send | 32 px circle, `--accent`, `--on-accent`, icon 16 px stroke 2.4; disabled opacity .5; phones 34 px | [chat.css:101–103](../../skills/team-chat/assets/site/css/chat.css#L101-L103), [chat.css:135](../../skills/team-chat/assets/site/css/chat.css#L135) |
| Checkbox `.chk` | box 15 px, `accent-color:var(--accent)`, label 13 px, gap 7 px; phones: box 18 px, label 15 px, min-height 44 px | [components.css:130–131](../../skills/team-site-design-system/assets/components.css#L130-L131), [components.css:166–167](../../skills/team-site-design-system/assets/components.css#L166-L167), [components.css:219](../../skills/team-site-design-system/assets/components.css#L219) |

## Dialogs and phone sheets

`<dialog class="dlg">` in `components.css`. A centred card wider than a phone, a bottom sheet on a phone.

| State | Look | Where |
|---|---|---|
| Default | no border or padding, radius 14 px, `--card`, `--ink`, `box-shadow:var(--shadow)`, width `min(560px,calc(100vw - 32px))`, max-height `calc(100vh - 48px)`, `overflow:hidden auto`, `overscroll-behavior:none`, a thin scrollbar without a track | [components.css:114](../../skills/team-site-design-system/assets/components.css#L114) |
| Wider dialogs | `.dlg.wide` and the event sheet `min(620px,…)`; notifications `min(460px,…)`; Add to Home Screen `min(440px,…)`; one poll `min(860px,…)` | [components.css:133](../../skills/team-site-design-system/assets/components.css#L133), [calendar.css:175](../../skills/shared-google-calendar/assets/site/css/calendar.css#L175), [push.css:6](../../skills/ios-webapp-push/assets/site/css/push.css#L6), [push.css:133](../../skills/ios-webapp-push/assets/site/css/push.css#L133) |
| Opening | `dlg-in`, 220 ms `cubic-bezier(.2,.8,.2,1)`, from `opacity:0;transform:translateY(8px) scale(.98)` | [components.css:116–117](../../skills/team-site-design-system/assets/components.css#L116-L117) |
| Backdrop | `rgba(0,0,0,.28)`, `backdrop-filter:blur(6px)` | [components.css:118](../../skills/team-site-design-system/assets/components.css#L118) |
| The page behind | holds still at every width (`lockPage()`), and a scrollbar that takes room keeps it, so nothing moves sideways | [sheet.js:146–162](../../skills/team-site-design-system/assets/sheet.js#L146-L162), [tokens.css:72–77](../../skills/team-site-design-system/assets/tokens.css#L72-L77) |
| Closing | ×, Esc, a press outside that begins **and** ends there, and on a phone a pull down | [sheet.js:71–91](../../skills/team-site-design-system/assets/sheet.js#L71-L91), [sheet.js:93–144](../../skills/team-site-design-system/assets/sheet.js#L93-L144) |
| Not saved (`data-keep`) | a press outside only puts the keyboard away, and no pull starts. The event sheet sets it when something is typed; a poll while marks or a changed title are not saved | [sheet.js:88](../../skills/team-site-design-system/assets/sheet.js#L88), [calendar.js:754–755](../../skills/shared-google-calendar/assets/site/js/calendar.js#L754-L755), [polls.js:77–79](../../skills/group-poll/assets/site/js/polls.js#L77-L79) |
| Inside | `.dlg-in`: padding `18px 20px`, one column `minmax(0,1fr)`, gap 12 px. `.dlg-top`: title 17 px 600, line height 1.3, −.02em, and the close button. `.dlg-act`: wrap, gap 8 px, 4 px above | [components.css:119–121](../../skills/team-site-design-system/assets/components.css#L119-L121), [components.css:144](../../skills/team-site-design-system/assets/components.css#L144) |
| Focus | the dialog itself never shows a ring (its first control does); the Add to Home Screen sheet takes the focus itself and shows none | [components.css:115](../../skills/team-site-design-system/assets/components.css#L115), [push.css:134](../../skills/ios-webapp-push/assets/site/css/push.css#L134) |
| Pressed, hover, disabled, selected | Not specified | |
| Dark | Tokens: `--card` `#2c2c2e`, `--shadow` `0 24px 64px rgba(0,0,0,.6),0 0 0 .5px rgba(255,255,255,.1)` | [tokens.css:21](../../skills/team-site-design-system/assets/tokens.css#L21), [tokens.css:28](../../skills/team-site-design-system/assets/tokens.css#L28) |
| Reduced motion | no animation | [components.css:245](../../skills/team-site-design-system/assets/components.css#L245) |

Phones (`max-width:760px`):

| Part | Value | Where |
|---|---|---|
| Sheet | `dialog.dlg`: full width, `margin:auto 0 0`, max-height `calc(100dvh - 32px)`, radius `16px 16px 0 0` | [components.css:162](../../skills/team-site-design-system/assets/components.css#L162) |
| Opening | `dlg-sheet`, 320 ms `cubic-bezier(.2,.8,.2,1)`, from `translateY(100%)` | [components.css:163](../../skills/team-site-design-system/assets/components.css#L163), [components.css:169](../../skills/team-site-design-system/assets/components.css#L169) |
| Inside | padding `18px max(16px,calc((100% - 560px) / 2)) max(20px,calc(var(--sab) + 10px))`: 560 px of content in the middle on wide phones, room for the home indicator below | [components.css:164](../../skills/team-site-design-system/assets/components.css#L164) |
| Actions | 8 px above; buttons 40 px tall | [components.css:214](../../skills/team-site-design-system/assets/components.css#L214), [components.css:220](../../skills/team-site-design-system/assets/components.css#L220) |
| Pulled down | the sheet follows the finger from its top bar, or from anywhere when what is under the finger is scrolled to the top; past 110 px, or on a flick, it closes (thresholds in [motion.md](motion.md)). Never from a text field, a part with `data-nopull` (a poll's grids), or with `data-keep` | [sheet.js:93–144](../../skills/team-site-design-system/assets/sheet.js#L93-L144) |
| The strip with the clock | in the installed app it takes the colour of the page as it looks behind the open sheet | [theme.js:49–113](../../skills/team-site-design-system/assets/theme.js#L49-L113), [tokens.css:86–90](../../skills/team-site-design-system/assets/tokens.css#L86-L90) |

Other sheets on phones:

| Sheet | Value | Where |
|---|---|---|
| Team chat | not a `<dialog>`: a full-height sheet under a gap of `max(env(safe-area-inset-top,0px),44px)`, radius `14px 14px 0 0`, `--card`, `box-shadow:0 -8px 32px rgba(0,0,0,.18)`; a grab handle 36 × 5 px in `--fill2`; the dim layer `rgba(0,0,0,.28)` | [chat.css:108](../../skills/team-chat/assets/site/css/chat.css#L108), [chat.css:112–117](../../skills/team-chat/assets/site/css/chat.css#L112-L117) |
| Team chat, wider | a 380 px panel on the right, `--paper`, a `--sep2` hairline on its left; slides in over 280 ms; from 1100 px the page makes room beside it, at once and without a slide | [chat.css:5–18](../../skills/team-chat/assets/site/css/chat.css#L5-L18) |
| Guide panel | docked at the bottom, radius `14px 14px 0 0`, shadow `0 -.5px 0 var(--sep2),0 -10px 36px rgba(0,0,0,.16)` | [guide.css:49–60](../../skills/first-visit-spotlight-guide/assets/site/css/guide.css#L49-L60) |
| Reader contents | hangs from the section bar, max-height `min(72vh,620px)` and never past the lower edge of the window, `--paper`; the dim layer `rgba(0,0,0,.18)`, `.45` in dark; the text behind holds still | [reader.css:189–190](../../skills/lecture-notes-reader/assets/site/css/reader.css#L189-L190), [reader.css:64–66](../../skills/lecture-notes-reader/assets/site/css/reader.css#L64-L66) |
| Catch up, the guide | a low bar at the bottom that opens as a sheet, see [below](#catch-up-list-marks-and-guide) | [catchup.css:150–187](../../skills/catch-up/assets/site/css/catchup.css#L150-L187) |

The foot of the bell's sheet (`.push-me`), one line of 44 px:

| Part | Value | Where |
|---|---|---|
| Row | flex, gap 20 px, 13.5 px, 6 px above; after the iPhone steps and the pop-up's buttons a `--sep2` hairline and 12 px | [push.css:106–109](../../skills/ios-webapp-push/assets/site/css/push.css#L106-L109) |
| Name | the member's name at the left, `--ink3`, cut with an ellipsis when it is long | [push.css:110](../../skills/ios-webapp-push/assets/site/css/push.css#L110) |
| Site guide · Sign out | at the right, 500, `--ink2`, 44 px tall; hover `--ink`. Site guide stays hidden until the site has a guide | [push.css:111–112](../../skills/ios-webapp-push/assets/site/css/push.css#L111-L112), [push-dialogs.html:63–74](../../skills/ios-webapp-push/assets/site/push-dialogs.html#L63-L74) |

## Banners, notes and status lines

| Element | Look | Where |
|---|---|---|
| `.banner` | a 2 px `--warn` rule on the left, padding `1px 0 1px 12px`, 13.5 px `--ink2`; bold words `--ink` 600 | [components.css:79–80](../../skills/team-site-design-system/assets/components.css#L79-L80) |
| `.banner.bad` | the rule in `--bad` | [components.css:81](../../skills/team-site-design-system/assets/components.css#L81) |
| Calendar banner, read-only | shown and shaken sideways when someone tries to add an event (300 ms, see [motion.md](motion.md)) | [calendar.js:922–926](../../skills/shared-google-calendar/assets/site/js/calendar.js#L922-L926) |
| `.dlg-note` | 12.5 px `--ink3`; hidden when empty | [components.css:141–142](../../skills/team-site-design-system/assets/components.css#L141-L142) |
| `.dlg-err` | 13 px `--bad`; hidden when empty | [components.css:142–143](../../skills/team-site-design-system/assets/components.css#L142-L143) |
| `.chat-err`, `.chat-st` | 12 px `--bad`, hidden when empty; status 12.5 px `--ink3` | [chat.css:104–105](../../skills/team-chat/assets/site/css/chat.css#L104-L105), [chat.css:39](../../skills/team-chat/assets/site/css/chat.css#L39) |
| Sync note `.sync` | 12 px `--ink3`, tabular numbers; a 7 px dot, `--ink4` (6 px in the calendar, and the words are cut with an ellipsis) | [components.css:105–106](../../skills/team-site-design-system/assets/components.css#L105-L106), [calendar.css:27–29](../../skills/shared-google-calendar/assets/site/css/calendar.css#L27-L29) |
| Sync dot states | `.ok` `--ok`, `.warn` `--warn`, `.bad` `--bad`; `.busy` pulses (`cal-pulse`, 1 s, opacity .3 at the middle); with reduced motion it rests at opacity .6 | [calendar.css:30–34](../../skills/shared-google-calendar/assets/site/css/calendar.css#L30-L34), [calendar.css:358](../../skills/shared-google-calendar/assets/site/css/calendar.css#L358) |
| Notification status `.push-status` | 13.5 px `--ink2`, a 7 px dot: on `--sw-on`; checking and note `--ink4`; denied, server, oldios, nosupport `--warn`; install and kakao `--accent` | [push.css:11–17](../../skills/ios-webapp-push/assets/site/css/push.css#L11-L17) |
| Empty states | the log's `.empty-box` 13.5 px `--ink3`, padding 22 px; the chat's `.chat-empty` 13.5 px `--ink3`; Upcoming `.up-empty` 13 px `--ink3` | [records.css:52](../../skills/weekly-research-log/assets/site/css/records.css#L52), [chat.css:45](../../skills/team-chat/assets/site/css/chat.css#L45), [calendar.css:95](../../skills/shared-google-calendar/assets/site/css/calendar.css#L95) |
| Dark | Tokens | |

## Document typography

`.doc` in `team-site-design-system/assets/doc.css` (the lecture-notes reader ships a copy with the same rules).
Hairlines and fills, no boxes.

| Element | Value | Where |
|---|---|---|
| Text | 15 px / 1.7, `--ink2` | [doc.css:2](../../skills/team-site-design-system/assets/doc.css#L2) |
| h1 | 22 px / 1.3, 700, −.022em, `--ink`, margin `18px 0 8px` | [doc.css:3](../../skills/team-site-design-system/assets/doc.css#L3) |
| h2 | 17 px / 1.4, 650, −.015em, `--ink`, margin `22px 0 6px` | [doc.css:4](../../skills/team-site-design-system/assets/doc.css#L4) |
| h3 | 15 px 600, `--ink`, margin `16px 0 4px` | [doc.css:5](../../skills/team-site-design-system/assets/doc.css#L5) |
| Paragraphs, lists | `p` margin 8 px; lists margin 6 px, indent 22 px; items 2 px apart; task-list boxes hang in the indent | [doc.css:6–11](../../skills/team-site-design-system/assets/doc.css#L6-L11) |
| Bold | `--ink` 600 | [doc.css:12](../../skills/team-site-design-system/assets/doc.css#L12) |
| Links | `--accent`, underline on hover (shared rule); long ones break anywhere | [tokens.css:98–99](../../skills/team-site-design-system/assets/tokens.css#L98-L99), [doc.css:13](../../skills/team-site-design-system/assets/doc.css#L13) |
| Inline code | `--mono`, .86em, `--fill`, padding `1px 5px`, radius 5 px | [doc.css:14](../../skills/team-site-design-system/assets/doc.css#L14) |
| Code block | `--fill`, padding `12px 14px`, radius 10 px, 12.5 px / 1.55, scrolls sideways and stops at its ends | [doc.css:15–16](../../skills/team-site-design-system/assets/doc.css#L15-L16) |
| Quote | 3 px `--sep2` rule, padding `4px 14px`, `--ink3` | [doc.css:17](../../skills/team-site-design-system/assets/doc.css#L17) |
| Table | full width, 13.5 px, tabular numbers, scrolls sideways inside itself; rows `.5px solid var(--sep2)`, cells `7px 12px 7px 0`; head 600 `--ink`, no wrap | [doc.css:18–20](../../skills/team-site-design-system/assets/doc.css#L18-L20) |
| Rule, images | `hr` `.5px solid var(--sep2)`, margin 18 px; images radius 10 px | [doc.css:21–22](../../skills/team-site-design-system/assets/doc.css#L21-L22) |
| Wide formulas | scroll sideways; an edge with more to see fades over 22 px (left) and 28 px (right). The reader's script sets the classes | [doc.css:35–38](../../skills/team-site-design-system/assets/doc.css#L35-L38), [chapter.js:394](../../skills/lecture-notes-reader/assets/site/js/chapter.js#L394) |
| First child | margin-top 14 px | [doc.css:40](../../skills/team-site-design-system/assets/doc.css#L40) |
| Hover, focus | links only (above); checkboxes use `accent-color:var(--accent)` | [doc.css:10](../../skills/team-site-design-system/assets/doc.css#L10) |
| Dark | Tokens. Figures that are SVG files are inverted in dark (`invert(1) hue-rotate(180deg)`) in the reader and the Theory tab | [reader.css:155–160](../../skills/lecture-notes-reader/assets/site/css/reader.css#L155-L160), [theory.css:74–75](../../skills/lecture-notes-reader/assets/site/css/theory.css#L74-L75) |
| Phone | h1 19 px, margin-top 14 px; h2 16.5 px | [doc.css:43–46](../../skills/team-site-design-system/assets/doc.css#L43-L46) |
| Log column | wider than a phone, `.doc-card .doc h1` is 19 px / 1.35, −.018em | [records.css:89](../../skills/weekly-research-log/assets/site/css/records.css#L89) |

## Chat: Copy · Comment bar and marks

`chat.css`. A dark bar appears over a text selection; a commented passage is underlined.

The bar (`.selpop`):

| State | Look | Where |
|---|---|---|
| Default (mouse) | absolute, `z-index:45`, 34 px tall, padding `0 4px`, radius 9 px, `#1d1d1f` with `#fff` text, `box-shadow:0 8px 24px rgba(0,0,0,.22),0 0 0 .5px rgba(255,255,255,.08)`, 13 px 500; no text selection inside; appears with `pop-in` (opacity, 140 ms `ease-out`) | [chat.css:140–141](../../skills/team-chat/assets/site/css/chat.css#L140-L141), [chat.css:158](../../skills/team-chat/assets/site/css/chat.css#L158) |
| Buttons | full height, padding `0 11px`, radius 6 px; between them a `.5px` × 16 px divider in `rgba(255,255,255,.28)` | [chat.css:145](../../skills/team-chat/assets/site/css/chat.css#L145), [chat.css:147](../../skills/team-chat/assets/site/css/chat.css#L147) |
| Hover | button background `rgba(255,255,255,.12)` | [chat.css:146](../../skills/team-chat/assets/site/css/chat.css#L146) |
| Pressed | Not specified (a press keeps the selection: the bar cancels `mousedown`) | [chat.js:1030](../../skills/team-chat/assets/site/js/chat.js#L1030) |
| Focus | The shared focus ring | [tokens.css:102](../../skills/team-site-design-system/assets/tokens.css#L102) |
| Done (`.done`, after Copy) | Comment and the divider hide; the Copy button reads "Copied"; the bar hides 900 ms later | [chat.css:148](../../skills/team-chat/assets/site/css/chat.css#L148), [chat.js:1037](../../skills/team-chat/assets/site/js/chat.js#L1037) |
| Dark | background `#3a3a3c` | [chat.css:142–143](../../skills/team-chat/assets/site/css/chat.css#L142-L143) |
| Touch screens (`.dock`) | only Comment shows, as one bar fixed at the bottom centre, `bottom:calc(16px + var(--sab))`, 44 px tall, radius 22 px, 15 px; the button gets a 17 px speech-bubble icon, padding `0 20px 0 16px`, radius 20 px; `.dock.up` moves it to `top:calc(env(safe-area-inset-top,0px) + 12px)` when the selection ends near the bottom | [chat.css:151–157](../../skills/team-chat/assets/site/css/chat.css#L151-L157) |
| Print | hidden | [chat.css:166](../../skills/team-chat/assets/site/css/chat.css#L166) |

Marks (`mark.cm-mark`) and quotes:

| State | Look | Where |
|---|---|---|
| Default | no background, the text colour kept; an underline in `color-mix(in srgb,var(--accent) 55%,transparent)`, 1.5 px thick, 3 px below, `text-decoration-skip-ink:none`; radius 2 px; pointer cursor | [chat.css:161–162](../../skills/team-chat/assets/site/css/chat.css#L161-L162) |
| Hover | background `color-mix(in srgb,var(--accent) 9%,transparent)` | [chat.css:163](../../skills/team-chat/assets/site/css/chat.css#L163) |
| Selected (`.flash`, after a jump) | `mk-flash`, 1.8 s `ease-out`: `--accent` at 22 % for the first 35 %, then fading out | [chat.css:164–165](../../skills/team-chat/assets/site/css/chat.css#L164-L165) |
| Focus, pressed, disabled | Not specified | |
| Dark | Tokens (`--accent`) | |
| Print | no underline | [chat.css:166](../../skills/team-chat/assets/site/css/chat.css#L166) |
| Quote in a message `.cm-q` | a 2 px `--sep2` rule on the left, `--ink3`, three lines at most; hover: the rule turns `--accent` | [chat.css:76–79](../../skills/team-chat/assets/site/css/chat.css#L76-L79) |
| Quote in the composer `.chat-q` | a 2 px `--accent` rule; the label 11.5 px 600 `--accent`; two lines at most, 13 px `--ink3` | [chat.css:90–93](../../skills/team-chat/assets/site/css/chat.css#L90-L93) |
| A message after a jump `.cm.flash` | `cm-flash`, 1.6 s `ease-out`: `--accent` at 12 % for the first 30 %, then fading out | [chat.css:85–86](../../skills/team-chat/assets/site/css/chat.css#L85-L86) |
| What can be done with a message `.cm-acts` | Reply, and Edit and Delete on one's own: 12 px `--ink4`, 12 px apart, their room always there. Hidden until the pointer is on the message or one of them has the focus; on a touch screen until the message is tapped (`.cm.on`). `.armed`: `--bad` 600. Phones: 13 px, 18 px apart | [chat.css:59–68](../../skills/team-chat/assets/site/css/chat.css#L59-L68), [chat.css:125–128](../../skills/team-chat/assets/site/css/chat.css#L125-L128) |
| Message on its way `.cm.wait` | name, quote and text at opacity .5 | [chat.css:70](../../skills/team-chat/assets/site/css/chat.css#L70) |
| Message not sent | "Not sent yet" in `--bad`, and its actions stay in view in `--accent` | [chat.css:71–73](../../skills/team-chat/assets/site/css/chat.css#L71-L73) |
| Message that this one answers `.cm-re` | as a quote, two lines at most; phones at least 40 px tall | [chat.css:81–82](../../skills/team-chat/assets/site/css/chat.css#L81-L82), [chat.css:127](../../skills/team-chat/assets/site/css/chat.css#L127) |
| Where the new messages begin `.chat-new` | "New messages from here" in `--accent`, 11.5 px 600, between two hairlines in the same colour at half strength | [chat.css:47–49](../../skills/team-chat/assets/site/css/chat.css#L47-L49) |
| How many are new, on the chat button `.chat-dot` | over the icon, 14 px tall, 9.5 px 600 on `--accent`, up to 9+; `!` on `--bad` when a message was not sent. It takes no room | [chat.css:170–172](../../skills/team-chat/assets/site/css/chat.css#L170-L172) |

## Catch up: list, marks and guide

`catchup.css` ([catch-up/references/design.md](../../skills/catch-up/references/design.md)). A document with a list in it:
hairlines, no boxes, no bars, no percentages. Nothing moves when something is ticked: marks and dots are hidden in their places,
counts have columns of their own, and what is chosen changes its colour.

The list:

| Part | Look | Where |
|---|---|---|
| Width | 860 px at most; a text 720 px | [catchup.css:9](../../skills/catch-up/assets/site/css/catchup.css#L9), [catchup.css:93](../../skills/catch-up/assets/site/css/catchup.css#L93) |
| Fold (a stage, a topic, its papers) | a `summary` at least 44 px tall with a hairline under it; a 6 px chevron that turns in .15 s (at once with reduced motion). Before a stage its number in a 20 px circle on `--fill`; when all of it is read, `--accent` with `--on-accent` | [catchup.css:32–39](../../skills/catch-up/assets/site/css/catchup.css#L32-L39), [catchup.css:45](../../skills/catch-up/assets/site/css/catchup.css#L45), [catchup.css:5](../../skills/catch-up/assets/site/css/catchup.css#L5), [catchup.css:231](../../skills/catch-up/assets/site/css/catchup.css#L231) |
| What to read (Essentials, Everything) | `.segmented`, two buttons with `aria-pressed`, beside the main button; phones: in the next row, beside what is left. It is not there when the two orders are the same | [catchup.css:10–12](../../skills/catch-up/assets/site/css/catchup.css#L10-L12), [catchup.css:198–201](../../skills/catch-up/assets/site/css/catchup.css#L198-L201) |
| How it is read | one line under the heading of the stages, 13 px / 18 px `--ink3`, in the words of the order chosen | [catchup.css:31](../../skills/catch-up/assets/site/css/catchup.css#L31) |
| A stage with nothing on the path | shown with **Everything** only; `+` in its circle in place of a number, and no column in the table | [catchup.css:5](../../skills/catch-up/assets/site/css/catchup.css#L5), [catchup.js:148](../../skills/catch-up/assets/site/js/catchup.js#L148) |
| Counts and minutes | `2 / 3` and `35 min`, 12.5 px `--ink3`, tabular, right-aligned in columns of 42 px and 76 px | [catchup.css:6](../../skills/catch-up/assets/site/css/catchup.css#L6), [catchup.css:43–44](../../skills/catch-up/assets/site/css/catchup.css#L43-L44) |
| Tick, default | an 18 px ring, `inset 0 0 0 1.4px var(--ink4)`; the ring of the item the main button leads to is `--accent` | [catchup.css:61](../../skills/catch-up/assets/site/css/catchup.css#L61), [catchup.css:63](../../skills/catch-up/assets/site/css/catchup.css#L63) |
| Tick, selected (`aria-checked=true`) | `--accent` with a check mark in `--on-accent` | [catchup.css:64](../../skills/catch-up/assets/site/css/catchup.css#L64) |
| Tick, hit area | 9 px around it (36 px); phones 20 px and 12 px around it (44 px) | [catchup.css:65](../../skills/catch-up/assets/site/css/catchup.css#L65), [catchup.css:193–194](../../skills/catch-up/assets/site/css/catchup.css#L193-L194) |
| Item | title 15 px / 20 px, one line 13 px / 18 px `--ink3`; hover: the title `--accent` | [catchup.css:54–58](../../skills/catch-up/assets/site/css/catchup.css#L54-L58) |
| In detail (`.cu-deep`) | a fold under the item, in the column of its title: a summary of 28 px, 13 px `--ink2`, the chevron right behind the word, then `1 / 3`; phones 44 px. In it the sections with ticks of their own, titles 13.5 px (14.5 on phones), then two small headings, 12.5 px 600 `--ink3` | [catchup.css:70–76](../../skills/catch-up/assets/site/css/catchup.css#L70-L76), [catchup.css:202–203](../../skills/catch-up/assets/site/css/catchup.css#L202-L203) |
| Optional | 12 px `--ink3` after the title. Such a section counts nowhere | [catchup.css:59](../../skills/catch-up/assets/site/css/catchup.css#L59) |
| A question (`.cu-q`) | 13.5 px / 19 px `--ink2` behind a chevron; the press unfolds the answer in `--ink3`, 18 px in, with **Source** at its end. Without an answer a line and no fold. Phones 44 px | [catchup.css:77–87](../../skills/catch-up/assets/site/css/catchup.css#L77-L87), [catchup.css:204–205](../../skills/catch-up/assets/site/css/catchup.css#L204-L205) |
| Where this goes deeper (`.cu-deeper`) | a link in `--ink2`, `--accent` on hover, and under it one line why, 17 px high, `--ink3` | [catchup.css:88–90](../../skills/catch-up/assets/site/css/catchup.css#L88-L90), [catchup.css:206](../../skills/catch-up/assets/site/css/catchup.css#L206) |
| New, Updated | 12 px `--accent` after the title; hidden with `visibility` when read, so the title keeps its lines | [catchup.css:60](../../skills/catch-up/assets/site/css/catchup.css#L60), [catchup.css:13](../../skills/catch-up/assets/site/css/catchup.css#L13) |
| Who has read it | a 7 px dot in the member's colour for each of the others, in its place from the beginning | [catchup.css:67–68](../../skills/catch-up/assets/site/css/catchup.css#L67-L68) |
| Progress table | hairline rows, 13.5 px; phones: a line for each member with `5 / 7`; a press unfolds the table, one block for each member | [catchup.css:20–29](../../skills/catch-up/assets/site/css/catchup.css#L20-L29), [catchup.css:210–226](../../skills/catch-up/assets/site/css/catchup.css#L210-L226) |
| Something is not saved | one line of 18 px under the heading, `--warn`, empty most of the time | [catchup.css:16–17](../../skills/catch-up/assets/site/css/catchup.css#L16-L17) |

A text (`.cu-text`): the seven lines of Context in two columns, the label 136 px wide in `--ink3` (on a phone it stands over
the sentence), and a 2 px `--accent` line beside the part that an item asks for ([catchup.css:96–102](../../skills/catch-up/assets/site/css/catchup.css#L96-L102), [catchup.css:227–229](../../skills/catch-up/assets/site/css/catchup.css#L227-L229)).

The guide (`.cu-guide`):

| Part | From 900 px | Below 900 px | Where |
|---|---|---|---|
| Place | a column at the right under the header, 300 px, `--paper`, a `--sep2` hairline at its left; the page makes room there and its left edge stays | a bar at the bottom, 68 px and `--sab`, `--card`, `0 -.5px 0 var(--sep2),0 -6px 24px rgba(0,0,0,.07)`; the page makes room below | [catchup.css:134–137](../../skills/catch-up/assets/site/css/catchup.css#L134-L137), [catchup.css:150–158](../../skills/catch-up/assets/site/css/catchup.css#L150-L158) |
| Title | 17 px 650, line height 23 px | one line, 15 px, cut with an ellipsis | [catchup.css:115](../../skills/catch-up/assets/site/css/catchup.css#L115), [catchup.css:161](../../skills/catch-up/assets/site/css/catchup.css#L161) |
| Main button | the whole width, 32 px | 34 px (28 from 761 px) at the right of the bar; in the open sheet the whole width, 40 px | [catchup.css:144](../../skills/catch-up/assets/site/css/catchup.css#L144), [catchup.css:177](../../skills/catch-up/assets/site/css/catchup.css#L177) |
| Open (`.up`) | — | a press on the words or on the handle (36 × 4 px) opens it as a sheet: radius `16px 16px 0 0`, at most the window less 80 px, `cu-up` .28 s, rows 44 px. The page behind holds still; a press outside, a pull down or Esc closes it | [catchup.css:154–156](../../skills/catch-up/assets/site/css/catchup.css#L154-L156), [catchup.css:171–188](../../skills/catch-up/assets/site/css/catchup.css#L171-L188), [catchup-guide.js:97](../../skills/catch-up/assets/site/js/catchup-guide.js#L97), [catchup-guide.js:140–143](../../skills/catch-up/assets/site/js/catchup-guide.js#L140-L143) |
| Scrolling | inside the column when it is longer than the window | inside the open sheet | [catchup.css:140](../../skills/catch-up/assets/site/css/catchup.css#L140), [catchup.css:172](../../skills/catch-up/assets/site/css/catchup.css#L172) |
| Not sent to the server | the one line says so in `--warn`, with the room of two lines kept | in the place of the stage | [catchup.css:117](../../skills/catch-up/assets/site/css/catchup.css#L117), [catchup.css:143](../../skills/catch-up/assets/site/css/catchup.css#L143), [catchup.css:168–170](../../skills/catch-up/assets/site/css/catchup.css#L168-L170) |
| Chosen item or section | `--accent` | the same | [catchup.css:124](../../skills/catch-up/assets/site/css/catchup.css#L124) |
| Questions, their answers | as in the list, 13.5 px | 15 px / 21 px, 44 px to press | [catchup.css:78–87](../../skills/catch-up/assets/site/css/catchup.css#L78-L87), [catchup.css:182–185](../../skills/catch-up/assets/site/css/catchup.css#L182-L185) |
| Team chat open, from 1100 px | the guide gives it the room | — | [catchup.css:147–148](../../skills/catch-up/assets/site/css/catchup.css#L147-L148) |
| Reduced motion | the chevrons turn at once | the sheet does not slide | [catchup.css:231](../../skills/catch-up/assets/site/css/catchup.css#L231) |

## To-dos: the week's list and the card

`todos.css` ([weekly-research-log/references/design.md](../../skills/weekly-research-log/references/design.md)). The lines are read out
of the logs; nothing here is pressed to tick one, so nothing looks like a box.

| Part | Look | Where |
|---|---|---|
| The mark of a line | 16 px in `--ink3`: a dot for an open one, a tick for a done one, whose words are `--ink3` and struck through. A screen reader hears "Open:" or "Done:". The task lists inside the logs have the same marks | [todos.css:12–13](../../skills/weekly-research-log/assets/site/css/todos.css#L12-L13), [todos.css:18–23](../../skills/weekly-research-log/assets/site/css/todos.css#L18-L23), [records.css:39–42](../../skills/weekly-research-log/assets/site/css/records.css#L39-L42) |
| The list over the logs | a hairline on top; groups of at least 240 px, gap 14 32, a 7 px dot in the member's colour before each name (`--ink4` for the team) | [todos.css:5](../../skills/weekly-research-log/assets/site/css/todos.css#L5), [todos.css:14–17](../../skills/weekly-research-log/assets/site/css/todos.css#L14-L17) |
| The card beside the calendar | "To-dos" and the week in `--accent`; at most six rows of two lines, 13.5 / 500 `--ink` over 12 px `--ink3`, radius 10, hover `--fill`; then "3 more" | [todos.css:27–36](../../skills/weekly-research-log/assets/site/css/todos.css#L27-L36) |
| On its day in the calendar | a 9 px open square in the owner's colour and the words in `--ink3`; on a phone's month an outline 5 px tall | [calendar.css:70–74](../../skills/shared-google-calendar/assets/site/css/calendar.css#L70-L74), [calendar.css:261](../../skills/shared-google-calendar/assets/site/css/calendar.css#L261) |

## Calendar: the next event, drafts and "Saved"

| Part | Look | Where |
|---|---|---|
| The next event (`.next-line`), phones only | one line of 32 px, 44 px to tap, over the grid: a 2 px `--sep2` edge on the left, "Next" 600, then the day, the time and the title in `--ink2`, cut with an ellipsis | [calendar.css:251–255](../../skills/shared-google-calendar/assets/site/css/calendar.css#L251-L255) |
| "What you typed before. **Clear**" (`.ev-draft`) | a note under the window's title with a word in `--accent`; after Clear its room stays | [calendar.css:200–204](../../skills/shared-google-calendar/assets/site/css/calendar.css#L200-L204) |
| The links of an event (`.ev-links`) | one to a line, 13 px `--accent`, the site and the path without its query, cut with an ellipsis; on phones 15 px and 44 px to tap | [calendar.css:205–210](../../skills/shared-google-calendar/assets/site/css/calendar.css#L205-L210), [calendar.css:324](../../skills/shared-google-calendar/assets/site/css/calendar.css#L324) |
| "Saved", "Deleted" (`.cal-said`) | a pill in `--ink` with `--paper` words, 13.5 px, 20 px over the lower edge of the window; fades in .2 s, at once with reduced motion | [calendar.css:217–220](../../skills/shared-google-calendar/assets/site/css/calendar.css#L217-L220), [calendar.css:359](../../skills/shared-google-calendar/assets/site/css/calendar.css#L359) |

## Polls: the line above the calendar and the grids

`polls.css` ([group-poll/references/design.md](../../skills/group-poll/references/design.md)). Everything lives in the calendar;
the window is a `<dialog class="dlg">` like the others.

| Part | Look | Where |
|---|---|---|
| The way in | **Find a time**, a `.btn.ghost` before "New event"; on a phone a `.btn.ghost.small` in the New event window | [polls.html:3–4](../../skills/group-poll/assets/site/polls.html#L3-L4), [polls.html:9–10](../../skills/group-poll/assets/site/polls.html#L9-L10), [polls.css:140–143](../../skills/group-poll/assets/site/css/polls.css#L140-L143) |
| An open poll in Upcoming | a row like an event's, with the first day as its date; the dot `--accent` while something is left to do (your answer, marks or an answer that is not saved yet), else `--ink4` | [polls.js:236–238](../../skills/group-poll/assets/site/js/polls.js#L236-L238) |
| The line above the calendar (`.poll-bar`), phones only | 40 px tall, radius 10 px: the title, 14 px 500, cut with an ellipsis, and its state. While something is left to do on `--fill` with the state in `--accent`; once you have answered no ground, a hairline round it and the state in `--ink3` (`.quiet`) | [polls.css:131–139](../../skills/group-poll/assets/site/css/polls.css#L131-L139), [polls.js:620–630](../../skills/group-poll/assets/site/js/polls.js#L620-L630) |
| Two grids | side by side from 821 px, 28 px between them; below that one at a time with a segmented control | [polls.css:26](../../skills/group-poll/assets/site/css/polls.css#L26), [polls.css:88–107](../../skills/group-poll/assets/site/css/polls.css#L88-L107) |
| A day | a column of at most 98 px, radius 6 px (phones 5 px), 1 px free on each side that takes the finger too; its name and date on top: a press marks the whole day | [polls.css:42–45](../../skills/group-poll/assets/site/css/polls.css#L42-L45), [polls.css:50–52](../../skills/group-poll/assets/site/css/polls.css#L50-L52), [polls.css:115](../../skills/group-poll/assets/site/css/polls.css#L115) |
| A half hour | the rows share the height that is left, 11 to 20 px each, lower only in a poll of more than fifteen hours and on short phones, so every hour is in view; `--fill`, a hairline on each hour and a lighter one on the half | [polls.css:38–41](../../skills/group-poll/assets/site/css/polls.css#L38-L41), [polls.css:53–56](../../skills/group-poll/assets/site/css/polls.css#L53-L56), [polls.css:128–129](../../skills/group-poll/assets/site/css/polls.css#L128-L129) |
| My times, marked | `--accent` | [polls.css:57](../../skills/group-poll/assets/site/css/polls.css#L57) |
| Everyone | `--accent` over `--fill`, from 20 % to 100 % with the share of the team that can | [polls.css:58–59](../../skills/group-poll/assets/site/css/polls.css#L58-L59) |
| The time that is taken | a 2 px frame in `--ink` | [polls.css:60–62](../../skills/group-poll/assets/site/css/polls.css#L60-L62) |
| Focus on a slot, with the keyboard | 2 px `--ink` inside its edge | [polls.css:63](../../skills/group-poll/assets/site/css/polls.css#L63) |
| On the calendar already | a 4 px bar at the slot's left edge in the event's colour | [polls.css:64–65](../../skills/group-poll/assets/site/css/polls.css#L64-L65) |
| "No time works" (over my grid) | a small button; while it is my answer `--ink` with `--paper` words, and the grid at .4. Under each grid a line of 20 px, also when it is empty: what I said, and who can make no time | [polls.css:28–30](../../skills/group-poll/assets/site/css/polls.css#L28-L30), [polls.css:34–36](../../skills/group-poll/assets/site/css/polls.css#L34-L36) |
| **Undo** (over my grid) | a small button at the right; hidden, with its room kept, while there is nothing to take back | [polls.css:31–33](../../skills/group-poll/assets/site/css/polls.css#L31-L33) |
| The title, for the member who asked | a pencil beside it, 14 px in `--ink3`; pressed, a field of 32 px (phones 40) in its place with Cancel and Save | [polls.css:5–14](../../skills/group-poll/assets/site/css/polls.css#L5-L14), [polls.css:116–117](../../skills/group-poll/assets/site/css/polls.css#L116-L117) |
| The hours of a new poll | two selects without the browser's own arrow, 32 px (phones 44), an arrow between them like between two dates | [polls.css:18–21](../../skills/group-poll/assets/site/css/polls.css#L18-L21), [polls.css:123](../../skills/group-poll/assets/site/css/polls.css#L123) |
| The line under the grids | 20 px whatever it says: who has answered (a dot in the member's colour, or a ring), or the time under the pointer and who can make it. Close under it a line of 18 px: "Not yet: Alex", or in `--bad` that my answer is not saved | [polls.css:67–71](../../skills/group-poll/assets/site/css/polls.css#L67-L71), [polls.css:72–74](../../skills/group-poll/assets/site/css/polls.css#L72-L74), [polls.css:82–86](../../skills/group-poll/assets/site/css/polls.css#L82-L86), [polls.js:399–412](../../skills/group-poll/assets/site/js/polls.js#L399-L412) |
| A button that asks once more | red words on the same fill ([polls.css:81](../../skills/group-poll/assets/site/css/polls.css#L81)); Delete turns solid red like every armed Delete | [polls.js:42](../../skills/group-poll/assets/site/js/polls.js#L42), [polls.js:522](../../skills/group-poll/assets/site/js/polls.js#L522) |
| A finger on a grid | on the days it marks and never scrolls (`touch-action:none`); on the hours it scrolls where the window is taller than the screen. The sheet is pulled down by its top only (`data-nopull`) | [polls.css:50–52](../../skills/group-poll/assets/site/css/polls.css#L50-L52), [polls.html:27](../../skills/group-poll/assets/site/polls.html#L27) |
| Dark, reduced motion | Tokens; no motion of its own | |
