# Design reference

Everything needed to rebuild the look without seeing the original. Values are from production CSS. "px" is CSS px.

## 1. Colour tokens

Three blocks in `tokens.css` carry the same names: `:root` (light), `:root[data-theme=dark]` (chosen dark), and
`@media (prefers-color-scheme:dark){:root:not([data-theme=light])}` (for a page without the pre-paint script).

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--paper` | `#ffffff` | `#1c1c1e` | page background, header glass base |
| `--card` | `#ffffff` | `#2c2c2e` | dialogs, sheets, focused inputs |
| `--card2` | `#f5f5f7` | `#3a3a3c` | spare second surface; defined but not used by any skill's CSS today |
| `--ink` | `#1d1d1f` | `#f5f5f7` | primary text, the tab in use |
| `--ink2` | `#424245` | `#d1d1d6` | body text in documents, secondary controls |
| `--ink3` | `#6e6e73` | `#98989d` | labels, meta, unselected tabs |
| `--ink4` | `#86868b` | `#6e6e73` | placeholders, faint marks, disabled |
| `--fill` | `rgba(118,118,128,.12)` | `rgba(118,118,128,.24)` | ghost buttons, inputs, pill nav and segmented track |
| `--fill2` | `rgba(118,118,128,.2)` | `rgba(118,118,128,.34)` | a pressed tab, header button or ‹ ›; the chat's grab handle |
| `--seg-on` | `#ffffff` | `#636366` | the selected segment's knob |
| `--sep` | `rgba(60,60,67,.14)` | `rgba(255,255,255,.07)` | hairlines inside a section |
| `--sep2` | `rgba(60,60,67,.26)` | `rgba(255,255,255,.11)` | hairlines between sections, header bottom |
| `--today` | `5%` | `3%` | accent mixed into today's column |
| `--accent` | `#0071e3` | `#0a84ff` | primary buttons, links, focus ring, today |
| `--accent2` | `#0077ed` | `#409cff` | hover on primary |
| `--on-accent` | `#ffffff` | `#ffffff` | text on accent |
| `--ok` | `#28a745` | `#30d158` | "open" week dot, success |
| `--warn` | `#c25e00` | `#ff9f0a` | warning banner rule, setup states |
| `--bad` | `#d70015` | `#ff453a` | errors, delete |
| `--lift` | `0 1px 2px rgba(0,0,0,.04), 0 0 0 .5px rgba(0,0,0,.05)` | `0 0 0 .5px rgba(255,255,255,.06)` | spare shadow for small raised things; defined but not used by any skill's CSS today |
| `--shadow` | `0 24px 64px rgba(0,0,0,.18), 0 2px 8px rgba(0,0,0,.08), 0 0 0 .5px rgba(0,0,0,.06)` | `0 24px 64px rgba(0,0,0,.6), 0 0 0 .5px rgba(255,255,255,.1)` | dialogs and popovers only |
| `--ev-bg` | `15%` | `26%` | how much of a member colour tints an event background |
| `--ev-ink` | `58%` | `52%` | how much of the member colour goes into event text |
| `--ev-mix` | `var(--ink)` | `#ffffff` | what the member colour is mixed with for text |

Member / calendar colours, keyed by Google Calendar colorId (1–11):

| colorId | Light | Dark | Apple name |
|---|---|---|---|
| 1 | `#af52de` | `#bf5af2` | purple |
| 2 | `#00c7be` | `#63e6e2` | mint |
| 3 | `#a2845e` | `#ac8e68` | brown |
| 4 | `#ff2d55` | `#ff375f` | pink |
| 5 | `#ffcc00` | `#ffd60a` | yellow |
| 6 | `#ff9500` | `#ff9f0a` | orange |
| 7 | `#007aff` | `#0a84ff` | blue |
| 8 | `#8e8e93` | `#98989d` | grey (Graphite: reserved for Claude-added events) |
| 9 | `#5856d6` | `#5e5ce6` | indigo |
| 10 | `#34c759` | `#30d158` | green |
| 11 | `#ff3b30` | `#ff453a` | red (official events) |

Switch: `--sw-on #34c759` / `#30d158`, `--sw-off rgba(120,120,128,.16)` / `.32`, knob `#ffffff`.

`color-scheme` is set to `light` / `dark` in each block so form controls and scrollbars follow.

Tints are always made with `color-mix()`, never with new literals:
- event background: `color-mix(in srgb, var(--c) var(--ev-bg), var(--paper))`
- event text: `color-mix(in srgb, var(--c) var(--ev-ink), var(--ev-mix))`
- selected choice pill: `color-mix(in srgb, var(--c) var(--ev-bg), var(--card))` + `inset 0 0 0 1.5px var(--c)`
- focus ring: `3px solid color-mix(in srgb, var(--accent) 55%, transparent)`, offset 1 px
- danger button: `color-mix(in srgb, var(--bad) 10%, transparent)`, pressed 24 %
- pressed ghost button: `color-mix(in srgb, var(--ink) 26%, transparent)`; pressed primary: `--accent` with 22 % black

Four more custom properties are set by scripts, never by hand: `--home` (the pre-paint script: 34 px in the iPhone Home Screen
app; `--sab` takes the larger of it and `env(safe-area-inset-bottom)`), `--strip` (`paintStatusBar()`: the colour of the page
as it looks behind an open sheet), `--sbar` (`lockPage()`: the width of the scrollbar) and `--cal-top` (the calendar).

The dark values apply when the site was last dark on this device (`localStorage` `site_theme`, [theme.js](../assets/theme.js)).
The device's own setting is asked once, at the very first opening, and kept like a choice: when it changes later, the site
does not. The third block is only for a page without the script in `<head>`.

### One set of colours

Light and dark are the only choice. A site that has offered more (a lavender one, a sea one, colour sets for a graph) takes
them out like this, so that nobody is left with half of a theme:

1. Delete the picker, the token blocks and the words of the old themes; keep the default.
2. What a member had chosen is still saved, in the browser or on the server. Read it only through the list of what there is, in
   the pre-paint script and in the module alike: `const look = LOOKS.includes(saved) ? saved : LOOKS[0]`. A name that is gone
   counts as nothing. `theme.js` does the same with light and dark: whatever is not `light` or `dark` is asked for anew.
3. Write the default back where the old name stood, or remove the key. A column on the server may stay unread.
4. Test it with an old name saved: the first paint is already the default, without a flash.

## 2. Type

Font stack: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Pretendard Variable", Pretendard, "Segoe UI",
system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`. Pretendard (variable, dynamic subset) is loaded from
jsDelivr for Korean and non-Apple systems. Mono: `"SF Mono", ui-monospace, Menlo, Consolas, monospace`.

Body: 15 px / 1.5, letter-spacing −.006em, antialiased, `font-feature-settings: "kern"`, `word-break: keep-all`,
`overflow-wrap: break-word`, `-webkit-text-size-adjust: 100%`.

| Role | Size | Weight | Tracking | Line height |
|---|---|---|---|---|
| Page title `.page-h` | `clamp(24px, 2.2vw, 28px)` (23 px in the Research log on phones) | 700 | −.022em | 1.16, `text-wrap: balance` |
| Calendar title | 22 px (20 → 19 → 17 px on phones) | 700 | −.022em | 28 px |
| Section title (`h2` in a tab) | 24 px (the References sections stay 24 px on phones too) | 700 | −.022em | 1.25 |
| Overview title in References | `clamp(26px, 2.6vw, 34px)`, 24 px on phones | 700 | −.025em | 1.12 |
| Dialog title | 17 px | 600 | −.02em | 1.3 |
| Doc h1 | 22 px (19 in a log column) | 700 | −.022em | 1.3 |
| Doc h2 | 17 px | 650 | −.015em | 1.4 |
| Card head `.card-h` | 14 px | 600 | −.015em | — |
| Doc h3 | 15 px | 600 | — | — |
| Brand | 15 px (14 at ≤ 340) | 600 | −.015em | — |
| Body / doc text | 15 px, doc 1.7 line height, `--ink2` | 400 | −.006em | 1.5 / 1.7 |
| Tabs | 13 px (12.5 at ≤ 374, 11.5 at ≤ 340) | 500, selected the same with a .3 px stroke | −.006em | — |
| Buttons | 13 px (small 12); phones 14 (small 13, in a dialog 15) | 500 | −.008em | 1 |
| Eyebrow `.eyebrow` | 13 px, `--ink3` | 600 | −.005em | — |
| Field label `.fld>span` | 12 px, `--ink3` | 500 | — | — |
| Field text | 14 px (16 on phones) | 400 | — | — |
| Notes, meta | 12.5 px, `--ink3`, `tabular-nums` for numbers | 400 | — | — |
| Language button | 11.5 px, `--ink2` | 600 | +.02em | — |
| Footer | 12 px, `--ink4` | 400 | — | — |

Numbers in tables, dates and times use `font-variant-numeric: tabular-nums`.

**What is selected never gets heavier.** A bolder word is wider and moves its neighbours. The word gets `--ink` and a hairline
stroke in its own colour (`-webkit-text-stroke`, .3 px in the header, .35 px in the content tabs).

## 3. Space, size, radius

- Page: `max-width 1280px`, side padding 28 px (≥ 1024), 20 px (761–1023), 16 px (≤ 760).
  `main` padding `28px 28px 44px`; phones `22px 16px 36px`. The calendar tab has its own: 20 px above and
  below from 1101 px, where the footer stays off it, and 8 px at the top on phones.
- Header height 52 px (one row). Phones: 44 px top row + 38 px tab row = 82 px; sticky things below the header use
  `top: 82px` on phones.
- `.app` around header, `main` and footer is a column at least as tall as the window (`min-height: 100dvh`), so the footer
  stands at the bottom and **a page that fits does not scroll**. `.stick` around a row under the header (sub-tabs) keeps it in
  view: `top: var(--bar-h, 52px)`, `--paper` at 88 % with the header's blur. Nothing sets `--bar-h`: a site that uses `.stick`
  sets it to `82px` at ≤ 760 px.
- Footer: 12 px text, hairline on top, padding `14px 28px 22px` (phones `14px 16px 22px`), same edges as the content.
- Gaps: 6–8 px between related controls, 12–14 px between a head and its content, 24–28 px between columns,
  44 px between page sections, 64 px between reference sections.
- Radii: pills `999px`; dialogs 14 px (sheets `16px 16px 0 0`; the chat and the guide 14 px); inputs 8 px; code blocks, images
  and the reading-list search 10 px; inline code 5 px; small links 7 px; the switch track 16 px.
- Hairlines are `.5px` (they render as one device pixel on Retina).
- Icon buttons 30 px round (44 on phones), icons 17 px, stroke 1.6, round caps and joins, `fill: none`.

## 4. Breakpoints

| Width | What changes |
|---|---|
| ≥ 1101 | Calendar has its right sidebar (312 px). Two-column layouts. |
| ≤ 1100 | Sidebar moves under the calendar (`calendar.css`, `max-width:1100px`). |
| ≥ 900 | The guide of Catch up is a column at the right (300 px); below, a bar at the bottom. |
| ≥ 821 | A poll shows both grids side by side; below, one at a time. |
| 761–1023 | Header one row, tighter: padding 20 px, gap 12 px, tab padding 9 px. (A site with the name pill: only its dot at ≤ 900.) |
| ≤ 760 | Phone layout: header two rows, dialogs → bottom sheets, 44 px tap areas, inputs 16 px, no zoom upright, no intro. |
| ≤ 460 | Tighter gaps in the header; a name pill shows its dot only. (The 30 px widths this block sets for the language and icon buttons are overridden by the 44 px phone block after it, so they stay 44 px.) |
| ≤ 374 | Small phones (360 Android, 375 mini): header and tabs close up (tabs 12.5 px). |
| ≤ 340 | 320 px iPhone SE: tabs 11.5 px with 5 px padding, brand 14 px, field labels back above fields. |

Also `(pointer:coarse) and (max-height:500px)` = a phone on its side: treated as a phone (no intro).

## 5. Header

```
≥ 1024 px  (52 px, sticky, glass)
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ Example Lab            Calendar  Research log  References  Theory         🔔  EN  ☾  💬•  🗺 │
└──────────────────────────────────────────────────────────────────────────────────────────┘
  grid: minmax(max-content,1fr) | auto | minmax(max-content,1fr), gap 20 px, padding 0 28 px

≤ 760 px  (44 + 38 px)
┌────────────────────────────────────────┐
│ Example Lab         🔔  EN  ☾  💬•  🗺   │  44 px: brand left, buttons right (44 px each)
│ Calendar  Research log  References Theory│  38 px: tabs spread edge to edge (space-between)
└────────────────────────────────────────┘
```

The right side is in [assets/header-right.html](../assets/header-right.html), the same on every page.

- Glass: `background: color-mix(in srgb, var(--paper) 78%, transparent)`, `backdrop-filter: saturate(1.8) blur(20px)`,
  bottom hairline `--sep2`, `z-index 30`.
- Tab: a capsule 28 px tall (30 px on phones, with a 44 px area to tap), padding `0 12px`, no fill, `--ink3`; hover `--ink`.
  The tab in use is `--ink` with a .3 px stroke in its own colour: no underline, no heavier weight, so its width never changes.
  On phones the row starts 10 px further left, so the first word stands on the page's 16 px margin.
- Brand: a link home on every device (the first tab, from its top); hover opacity .72.
- **Order, left to right: bell · EN | KO · light and dark · chat · Catch up.** What a site has not got is left out.
- Bell: opens "App & notifications" (`ios-webapp-push`). At the foot of that sheet, one 44 px line: the member's name at the
  left, **Site guide** and **Sign out** at the right. No name stands in the header.
- Language `.lang-btn`: one button that reads the language in use, "EN" or "KO"; a press changes every word on the page at
  once. 28 px tall, min-width 32 px, padding 0 6 px, 11.5 px 600, +.02em, `--ink2`. Its title and label say what a press does
  ("Switch to Korean"). Phones: a 44 px circle; ≤ 374 min 38; ≤ 340 min 36. Wired by `wireLangButton()` in `i18n.js`
  ([language.md](language.md)).
- Theme button: a moon when light, a sun when dark (`aria-pressed=true` = dark).
- Chat `.chat-btn` (`team-chat`): an icon button with an 18 px speech bubble.
- Catch up `#catchup-btn` (`catch-up`): a link with an open book, at the far right.
- The button of what is open (`aria-expanded=true` or `aria-current`) is in `--accent`.
- Something waits: `.chat-dot` for unread messages, `.btn-dot` for new items of Catch up. An 8 px `--accent` dot with a 2 px
  `--paper` ring, at `top: calc(50% - 11px); left: calc(50% + 5px)` (the icon's top-right shoulder).
- Name pill `.me`, only on a site without the bell: 28 px tall, 10 px dot in the member colour (`--c`), name 13 px 500. Not
  signed in: an empty ring (`inset 0 0 0 1.5px var(--ink4)`). It opens a small menu with the same three: name, Site guide,
  Sign out.

### Changing tabs: nothing else moves

What made a site twitch at every press on a tab, and what keeps it still:

| Cause | Mend |
|---|---|
| A long tab has a scrollbar and a short one has none. Where the bar takes room (a Mac with a mouse, Windows) the page is wider without it, and everything that is centred moves by half a bar | the room is kept at all times: `html:not(.still),html.still body{scrollbar-gutter:stable}` (`tokens.css`) |
| The tab in use gets a heavier weight, so the words beside it move | the same weight and a `.3px` stroke in its own colour |
| A button of the header is there on some tabs only, so the tabs in the middle move over | the right side is the same on every tab |
| The address of a tab is also the `id` of an element, and the browser scrolls to it | panes are called `pane-<tab>`, never `<tab>` |
| All tabs share one scroll position: a tab opens as far down as the last one was, or is put right after its first paint | `places.js` keeps a place for each tab; `route()` sets it in the step in which it swaps the panes |
| The pane is emptied before the new content is there, or drawn again with the same content | draw first, then replace, and leave it alone when nothing has changed |
| The first line stands higher in one tab | `--top`, the room over the first line, is the same in all (the calendar alone, which fills the window, has less) |
| A row of sub-tabs, a count or a line above the text comes in after the text | know it before the text is drawn: the last answer is kept on the device, stands there from the first paint, and is forgotten at sign-out |
| The footer stands under the header until the text is there | hide it until the tab has its text; ask for the data when the pointer reaches the tab's name |
| A panel that opens beside the text narrows the header too, and the button that was pressed slides away | only the text makes room: `.app` gets the padding, `.bar` the same as a negative margin (`team-chat`) |

`places.js` has the code of a `route()` that does this.

**Equal gaps in every row of tabs**, in both languages. The row has one `gap`, or every tab the same padding; no tab has a margin
of its own. Sub-tabs start at the left with that gap on phones too; spread from edge to edge, a row of two and a row of four have
different gaps (the header's tabs are one row on every page and may be spread). A count inside a tab (`<span class="n">`) takes no room while it is empty: `.n:empty{display:none}`. With only a
`margin-left` and a `min-width`, the hidden count of one tab made the gap after it 6 px and a digit wider than the others. A
count that arrives after the row is drawn would push the tabs behind it: draw the row with the count, or place it
`position:absolute` at the tab's shoulder.

## 6. Buttons and controls

A control is 28 px tall on a computer and 34 px on a phone, where its area to tap is 44 px.

| Class | Size | Look | Hover | Pressed |
|---|---|---|---|---|
| `.btn` | 28 px tall, padding 0 12 px, 13 px 500, line height 1; phones 34 px, 0 14 px, 14 px (in a dialog's action row 40 px, 15 px) | pill, `--ink` text, icon 13 px | — | |
| `.btn.primary` | | `--accent` fill, white text; disabled opacity .4 | `--accent2` | `--accent` with 22 % black |
| `.btn.ghost` | | `--fill` | — | `--ink` at 26 % |
| `.btn.danger` | | 10 % red fill, red text; `.armed` = solid red, white text ("Click again to delete") | — | 24 % red |
| `.btn.small` | 24 px, padding 0 10 px, 12 px; phones 30 px, 0 12 px, 13 px | | | |
| `.btn.sq` | 28 × 28 (34 × 34 on phones) | square pill for an icon | | |
| `.icon-btn` | 30 px circle (44 on phones) | no fill, `--ink2`, icon 17 px | `--ink` | `--fill2` |
| `.pill-nav` | track 2 px padding, `--fill`; the buttons inside 24 px, padding 0 10 px, 12.5 px, arrows 26 px wide; phones 30 px | transparent | — | `--fill2` |
| `.segmented` | same track; buttons 24 px, min 56 px, 12.5 px 500; phones 30 px | selected: `--seg-on` knob, the same weight, `0 1px 3px rgba(0,0,0,.1), 0 0 0 .5px rgba(0,0,0,.04)` | `--ink` | dims to .55 |
| `.seg` choice pills | 26 px, padding `0 11px 0 9px`, 12.5 px 500, 8 px colour dot | `--fill`; checked: tinted + 1.5 px ring in `--c`, the same weight | — | |
| `.sw` switch | 51 × 31 px track, 27 px knob, 2 px inset | `--sw-off` / `--sw-on`; the knob slides 20 px in 220 ms `cubic-bezier(.3,.7,.4,1)` | — | the row dims to .55 |
| `.chk` checkbox | 15 px box (18 on phones), 13 px label (15 on phones) | `accent-color: var(--accent)` | — | |

**A press is answered at once.** The shade comes without a transition and fades in .5 s when the finger or the mouse button
lifts. A link or a button without a rule of its own dims to opacity .55 (`tokens.css`, `:where(a, button, summary):active`).
Nothing stays shaded afterwards.

**Hover rules stand in `@media (hover: hover)`,** all of them. On a phone a pressed control would otherwise stay as if a
pointer rested on it.

Focus: `:focus-visible` gets the 3 px 55 % accent ring everywhere; inputs get `0 0 0 1px var(--accent), 0 0 0 4px
color-mix(in srgb, var(--accent) 22%, transparent)` and turn `--card`.

## 7. Dialogs and sheets

```
desktop (≥ 761 px)                         phone (≤ 760 px)
     ┌──────────────────────────┐          ┌───────────────────────┐
     │ New event            (×) │          │  page, blurred        │
     │ Title                    │          ├───────────────────────┤ ← radius 16 16 0 0
     │ [____________________]   │          │ New event         (×) │
     │ …                        │          │ Title                 │
     │           Cancel  Save   │          │ [___________________] │
     └──────────────────────────┘          │ Cancel    │   Save    │
  560 px (620 wide), radius 14,            │ + safe-area bottom    │
  backdrop rgba(0,0,0,.28) + blur 6 px     └───────────────────────┘
```

- `<dialog class="dlg">`, width `min(560px, 100vw − 32px)`, `max-height: 100vh − 48px`, `overflow: hidden auto` (a dialog
  scrolls up and down, never sideways) with `overscroll-behavior: none` and a thin scrollbar without a track, `--card`
  background, `--shadow`, radius 14 px.
- Inner `.dlg-in`: padding `18px 20px`, one grid column `minmax(0,1fr)`, gap 12 px.
- Top `.dlg-top`: title 17 px 600 and a 26 px round close button on `--fill` (12 px icon, stroke 2.4).
- Open: `dlg-in` 220 ms `cubic-bezier(.2,.8,.2,1)` from `translateY(8px) scale(.98)` and opacity 0.
- Phones: full width, `margin: auto 0 0`, `max-height: 100dvh − 32px`, radius `16px 16px 0 0`, slides up from
  `translateY(100%)` in 320 ms. Content stays 560 px wide in the middle on wider phones and small tablets:
  `padding: 18px max(16px, (100% − 560px)/2) max(20px, var(--sab) + 10px)`. In the event sheet Cancel and Save share the last
  row (`flex: 1 1 0`).
- **Closing, at every width:** ×, Esc, a press outside, and on a phone a pull down. A press counts as outside only when it
  begins and ends there; a drag that starts in a field and ends outside does nothing. With `data-keep` on the dialog
  (something typed or marked is not saved) a press outside only puts the keyboard away and no pull starts.
- **The page behind holds still at every width** (`html.locked`, `lockPage()`), and the room of a scrollbar stays, so nothing
  moves sideways. `sheetDialogs()` wires all of this for every `dialog.dlg`; the code and the reasons are in
  [mobile.md](mobile.md) §2–3.
- Fields `.fld`: 32 px tall (44 on phones), padding `0 10px`, radius 8, 14 px text (16 on phones), `--fill`, no border;
  textarea padding `7px 10px`, line height 1.5, vertical resize.
- Notes `.dlg-note` 12.5 px `--ink3`; errors `.dlg-err` 13 px `--bad`; both hidden when empty.

## 8. Sections, documents, banners

- `.card` is not a box: `padding-top 14px`, a `--sep2` hairline on top. `.card-h` 14 px 600 with an optional
  `small` hint (12 px `--ink4`).
- `.banner`: `padding: 1px 0 1px 12px`, a 2 px left rule in `--warn` (or `--bad`), 13.5 px `--ink2`.
- `.doc` (Markdown): 15 px / 1.7 `--ink2`; h1 22 px, h2 17 px 650, h3 15 px 600 (all `--ink`); paragraphs 8 px apart;
  lists 22 px indent, 2 px between items; task lists hang their checkboxes in the indent; inline code `--fill` 5 px
  radius at .86em; code blocks `--fill` 10 px radius, 12.5 px / 1.55, scroll sideways; blockquote 3 px `--sep2` rule,
  `--ink3`; tables full width, hairline rows, `tabular-nums`, scroll sideways inside themselves; images radius 10.
- Reading measure for prose: `max-width: 68ch` (references) and 72ch (the reader).

## 9. States

| State | Look |
|---|---|
| Hover (only where the device can hover) | text `--ink3` → `--ink`; a primary button `--accent2`; a row of a list gets `--fill`; links underline 2 px offset |
| Pressed | shaded or dimmed at once, back in .5 s (§6) |
| Focus | accent ring (above) |
| Selected tab / segment | `--ink`, the same weight: a hairline stroke in the header and the content tabs (the week tabs, the topic filters and Theory's sub-tabs have an underline too), the knob in a segmented control |
| Open (header button) | `--accent` |
| Disabled | opacity .4 (buttons), .42 (switch rows), .5 (the chat's send button while sending) |
| Empty | one line in `--ink3`, 13.5 px, with the action as a button or link beside it |
| Loading | "Loading" in `--ink3`, 14 px, in the place of what comes and only after half a second (`.loading`, a fade of .01 s with a delay of .5 s); beside a sync dot in the calendar. Never a spinner over content |
| Not loaded | "Couldn't load this." 14 px `--ink3` and, 12 px below, **Try again** as a small ghost button (`.no-load`). Never the empty state |
| Copied | **Copy link** in `--accent` turns into "Copied" in `--ink3` for 1.8 s. Both words lie in one grid cell, so the line keeps its width (`.copy-link`) |
| Error | red text line or a `.banner.bad`, with what to do |
| Not configured | `.banner` (warn) that names the missing setting, e.g. "Google Calendar isn't connected yet" |
| Today | accent text and `--today` % accent mixed into the column |
| Past / closed | `--ink3` / `--ink4`, a small lock glyph (12 px, stroke 1.6) |

## 10. Motion

- Text colours change in 150 ms with the default `ease`; the shade of a press fades in 500 ms `ease-out`; the switch track `.2s
  ease`; dialog 220 ms and sheet 320 ms with `cubic-bezier(.2,.8,.2,1)`. Every value with its file and line:
  [docs/design/motion.md](../../../docs/design/motion.md).
- `prefers-reduced-motion: reduce` removes the dialog and sheet animations and the switch transitions
  (`components.css`), and each skill removes its own larger motion (the chat panel slide, the guide of Catch up, smooth
  scrolling to a passage, the intro's arrival; see each skill's design.md). Still running with reduced motion: colour
  fades (hover colours, the chat's flash on a message or a passage, the selection bar's fade-in), the intro's progress dots
  growing, the calendar banner's short shake on a read-only event, and the way back of a phone sheet that was pulled and let
  go too early (it follows the finger).
- Nothing bounces, and nothing springs at the end of a scroll ([mobile.md](mobile.md) §2). Nothing on the page moves when a tab,
  a segment or Week | Month is pressed. One thing pulses: the calendar's small sync dot while a load is in progress
  (`calendar.css`).

## 11. Phones in detail

- 44 px rule: header buttons, `.icon-btn`, fields and checkboxes get the real height. Tabs, every `.btn`, the dialog close
  button, choice pills, pill-nav and segmented buttons stay compact (26–40 px) and get an invisible 44 px hit area with
  `::after { centred; width: max(100%,44px); height: max(100%,44px) }`.
- Inputs at 16 px so iOS Safari does not zoom on focus.
- Upright phones: viewport gets `maximum-scale=1,user-scalable=no`, `gesturestart` is prevented (iOS ignores
  user-scalable), and `html { touch-action: pan-x pan-y }` stops double-tap zoom. Landscape keeps zoom.
- Strips that scroll sideways fade their right edge with a 32 px mask and lose the fade at the end (`.at-end`): the
  Research log's week tabs (`records.css`) and, on phones, the Theory sub-tabs (`theory.css`).
- Sticky rows under the header sit at `top: 82px`; anchors they cover use `scroll-margin-top`.
- Safe areas: sheets pad `--sab` (`max(env(safe-area-inset-bottom), var(--home))`; `--home` is 34 px in the iPhone Home
  Screen app, where `env()` stays 0).
- The strip with the clock (the Dynamic Island) in the installed app has the colour of what is under it, and is dimmed with the
  page while a sheet is open (`paintStatusBar`, [mobile.md](mobile.md) §6).

## 12. Icons

Inline SVG, 24 × 24 viewBox, `stroke: currentColor`, width 1.6 (2.2–2.4 inside buttons and small pills), round caps and joins,
no fill, drawn at 17–18 px in the header and 12–13 px in buttons. No icon fonts, no emoji in the UI.
