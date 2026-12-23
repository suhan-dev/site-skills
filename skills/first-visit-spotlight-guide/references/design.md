# Design: the spotlight and the panel

Restrained: the page stays visible, one rounded hole shows the thing being explained, and a small paper panel says
it in two or three sentences. No 8-bit box, no thick border, no blinking, no confetti. Styles: `assets/site/css/guide.css`.
Colours and type are tokens from the design system (`team-site-design-system/assets/tokens.css`), so light and dark
follow `html[data-theme]` or the system like the rest of the site.

## 1. Layers

| Layer | Style |
|---|---|
| Root `.guide` | `position: fixed; inset: 0; z-index: 1000`; fades in and out with `opacity .2s ease` (`.is-off` = 0 and no pointer events) |
| Hole `.guide-hole` | `position: absolute` at the target (set by JS each frame), `border-radius: 12px` (or half the side when smaller), `box-shadow: 0 0 0 1px rgba(255,255,255,.6), 0 0 0 200vmax rgba(0,0,0,.55)`. The dim **is** the hole's shadow, so there is no separate overlay and no gap. |
| No hole (`.none`) | `box-shadow: 0 0 0 200vmax rgba(0,0,0,.55)` only: the whole page dimmed (the list, the first panel of the news) |
| Panel `.guide-panel` | paper card (below) |

The same dim, `rgba(0,0,0,.55)`, in light and dark. The 1 px white hairline at 60 % lifts the hole's edge off a light
page and still reads on a dark one.

## 2. The panel

| Property | Value |
|---|---|
| Width | `min(340px, 100vw − 32px)`; with the list 380 px |
| Max height | `calc(100dvh − 32px)` (`100vh` fallback); scrolls inside if ever taller, and stops dead at its ends (`overscroll-behavior: none`) |
| Padding | 14 18 6 px |
| Fill | `var(--card)`: white in light, the soft grey surface in dark |
| Edge | `box-shadow: 0 0 0 .5px var(--sep2), 0 16px 48px rgba(0,0,0,.2), 0 2px 8px rgba(0,0,0,.08)`; `border-radius: 14px` |

Contents, top to bottom:

| Element | Size / line height | Weight | Colour | Spacing |
|---|---|---|---|---|
| Where one is `.guide-k`: "Calendar 2 / 3", "What's new 1 / 2", "Site guide" | 12.5 | 500 | `--ink3` | in a row with the cross |
| Cross `.guide-x` | 28 × 28, icon 16, stroke 1.8 | | `--ink3`, hover `--ink` | margin-right −6, so the icon stands on the text's edge; its target is 44 px (`::after`) |
| Title `.guide-h` | 15 / 1.4, ls −.014em (phones 17) | 650 | `--ink` | 2 px above |
| Text `.guide-p` | 13.5 / 1.55, ls −.008em (phones 15) | 400 | `--ink2` | 4 px above, `text-wrap: pretty` |
| List `.guide-list` | 13.5 (phones 15), lines of 36 px (phones 44) | 500 | `--ink`, hover `--accent` | hairlines `--sep`, 10 px above |
| Tick | 16 px circle: empty a 1.3 px ring `--ink4`, read filled `--accent` with a check `--on-accent` | | | gap 10 |
| Right end of a line | 12.5: "3 steps", "2 / 3" where it was left, "read" | 400 | `--ink3` | |
| Footer | | | | flex, gap 8, 2 px above |
| Back, Skip all | 13 | 500 | `--ink2`, hover `--ink` | 44 × 44 min, margin-left −12 (the text aligns with the text above); `visibility: hidden` where there is nothing to go back to, so the footer does not jump |
| Second button `.guide-go` | 13 | 500 | `--ink` on `--fill` (hover `--fill2`) | the same pill as Next, only on features and on the last step of a chapter with `more` |
| Next, Done, Start, Continue, Show me | 13, ls −.008em | 500 | `--on-accent` on `--accent` (hover `--accent2`) | 44 px tall, min-width 60, padding 0 14, pill. The colour is a `::before` inset 8 px top and bottom, so it looks 28 px tall like every other button of the site while the target is 44 (phones: inset 5, 34 px, 14 px type) |
| Next focus | | | | `outline: 3px solid color-mix(in srgb, var(--accent) 55%, transparent)`, offset 1 px, on the `::before`; only once a key was pressed (`.kbd`) |

## 3. Where the panel goes (desktop, > 760 px)

The panel is placed next to the hole where it fits **whole** and does not cover the hole (the hole plus 8 px):

1. below the hole (centred on it), then above, then to the right, then to the left;
   when the hole's centre is in the lower half of the window, above is tried first;
2. always 16 px from the window edges (`M`), 14 px from the hole (`G`);
3. if no side fits (a target as tall as the window, like a calendar): the panel goes to the bottom, centred on the
   hole, and the hole is cut off 14 px above it, if at least 40 px of hole stays;
4. otherwise, and when there is no target: the panel is centred and there is no hole.

```
1440 × 900, chapter "Calendar", first step
┌─────────────────────────────────────────────────────────────────┐
│ Example Lab      Calendar  Research log  References  (?) 🔔 EN ☾ …│  header (dimmed)
│░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
│░ Nov 22 – 28 ░░░░░░░░░░░░░░░░░░░░░░░░░░░░[New event]░░ Upcoming ░│
│░╭──────────────────────────────────────────────────╮░░░░░░░░░░░░░│
│░│  Sun   Mon   Tue   Wed   Thu   Fri   Sat         │░░░░░░░░░░░░░│  hole: the grid + 6 px,
│░│        ▇▇    ▇▇                ▇▇                │░░░░░░░░░░░░░│  12 px radius, white hairline
│░│              ▇▇          ▇▇                      │░░░░░░░░░░░░░│
│░╰──────────────────────────────────────────────────╯░░░░░░░░░░░░░│
│░░░░░░░░░░░░╭───────────────────────────────╮░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░│ Calendar 1 / 3              × │░░░░░░░░░░░░░░░░░░░░│  panel 340 px, 14 px below
│░░░░░░░░░░░░│ The team's week               │░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░│ This is the team's shared …   │░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░│ Back                    (Next)│░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░╰───────────────────────────────╯░░░░░░░░░░░░░░░░░░░░│
└─────────────────────────────────────────────────────────────────┘
```

## 4. Phones (≤ 760 px): a bottom sheet

| Property | Value |
|---|---|
| Position | `top: auto; right: 0; bottom: 0; width: auto` (full width), `transform: none` |
| Max height | `calc(100dvh − 72px)` |
| Radius | 14 14 0 0 |
| Padding | 16 px top; sides `max(20px, (100vw − 440px) / 2)` (wider screens keep lines short); bottom `max(14px, --sab + 6px)` (`--sab` from the design system: the safe area, or the home indicator in the Home Screen app) |
| Edge | `box-shadow: 0 −.5px 0 var(--sep2), 0 −10px 36px rgba(0,0,0,.16)` |

The hole always ends 10 px above the sheet. Before each step the page scrolls (smoothly, or at once with reduced motion)
so the target sits between the header + 12 px and the sheet − 12 px, with up to 16 px of air; a target taller than that
room shows its top part.

```
390 × 844, chapter "Research log", last step
┌──────────────────────────────┐
│ Example Lab    🔔 EN ☾ 💬 map │
│░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
│░ Logs  To-do ░░░░░░░░░░░░░░░░│
│╭────────────────────────────╮│
││ Alex   Repeat the run …    ││  hole around the list, 10 px above the sheet
││ Blair  Slides for Tuesday  ││
│╰────────────────────────────╯│
│░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
├──────────────────────────────┤  sheet: full width, 14 px top corners
│ Research log 3 / 3         × │
│ To-do                        │
│ Who does what, and by when … │
│ Back                   (Done)│
└──────────────────────────────┘  + safe-area inset
```

The question mark has no room in a phone's header: "About this page" stands behind the bell there.

## 5. Motion

| What | How | Reduced motion |
|---|---|---|
| Open | the root fades in (`.2s`); the hole grows out of its target's centre | appears at once |
| Between steps | hole and panel ease from where they were to the new place over 280 ms, cubic ease-out (`1 − (1 − x)³`), every animation frame | jump |
| No target | the hole closes into a point where it was | at once |
| Target moves (smooth scroll, resize, layout) | the hole follows it every frame | same |
| Close | fade out `.2s`, removed after 240 ms; the page scrolls back to where it was | removed at once |

## 6. States

| State | What shows |
|---|---|
| The list, for the first time | "Welcome, {name}", what the chapters are, the list, **Start**; no hole, panel centred (desktop) or the sheet |
| The list, later | "Where do you want to begin?", ticks and steps left, **Continue** (the first chapter that is open) |
| A step | the light on its place; Back, **Next**; on the last one **Done** |
| New features, first panel | how many and which; **Skip all**, **Show me** |
| A feature | the light on its place; Back, **About this page**, **Next** |
| Target hidden at this width | the step's `alt` instead (demo: "New event" is hidden on phones → the calendar) |
| Nothing to show the light on | the panel is centred and the page is only dimmed |
| Hover (pointer) | only where a pointer hovers (`@media (hover:hover)`) |
| Language | English or Korean, by the header's EN \| KO button, also in the middle of a step |

## 7. The ways in

- **The question mark** in the header, before the bell: an `.icon-btn` like the others there, "About this page". Not on phones.
- **About this page · Site guide** at the foot of the bell's sheet (`.push-me` in ios-webapp-push): 13.5 px, weight 500, `--ink2`,
  44 px tall. On phones the two stand on a line of their own over the name and Sign out; on a computer only Site guide, between
  the name and Sign out. A site without the bell puts it where the member's name is: `.guide-link`, the same size, `--accent`.
- All of them are hidden in the markup until the site has a guide. Choosing one closes its sheet, and the guide opens 120 ms later.

## 8. Words

- **A chapter answers four questions in this order:** what is this page for and when do I come here; what is kept in each
  sub-tab, and why; how do I read one entry; what can I do here. A page that is only pointed at ("this is the to-do tab") has not
  been explained.
- A title of one to four words, a text of two or three short sentences. What does not fit is a step of its own.
- A feature: what one can do now, and what comes of it. Not how it was built, not "we have added".
- Sentence case. The names of buttons as the site shows them. The step's wording may differ on phones (`text: (phone) => …`), e.g.
  "Press an empty slot" without "or New event" where that button is not shown.
- Korean: noun phrases for titles and buttons (팀의 한 주, 다음, 완료), 합니다 in the sentences, no 해요, no exclamation marks.
- Never an address or anything private.
