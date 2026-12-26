# Phones: every rule, where it lives, and why

The team reads the site on iPhones as often as on laptops, mostly from the Home Screen app. Each rule below came from
something that went wrong on a real phone. Where a rule still has to be seen there, it says so. Every rule lists **what** it
does, **where** it lives (the file in the skill that ships it) and the **code**, so you can copy the rule and know what it
guards against.

What counts as a phone (one set of media queries, used everywhere):

| Query | Means |
|---|---|
| `(max-width:760px)` | phone layout: header in two rows, dialogs become bottom sheets, 44 px taps. In JS: `PHONE_Q` in `sheet.js` |
| `(max-width:760px) and (orientation:portrait)` | a phone held upright: no zoom at all |
| `(pointer:coarse) and (max-height:500px)` | a phone on its side: still a phone (no intro), but zoom is allowed |
| `(hover:none) and (pointer:coarse)` | a touch screen of any size: one docked Comment button, Enter makes a new line |
| `(pointer:coarse)` | the main pointer is a finger: `<body>` scrolls instead of the window (`still.js`, §2) |
| `(hover:hover)` | the device can hover: every `:hover` rule stands in it (§8) |

The files: `still.js` (nothing springs, what fits does not scroll), `tokens.css` (`html.still`, `html.locked`, `--sab`),
`components.css` (sheets, tap areas, zoom), `theme.js` (pre-paint script, `lockPhoneZoom()`, `paintStatusBar()`), `sheet.js`
(`lockPage`, `unlockPage`, `closeOutside`, `pullToClose`, `sheetDialogs`). The chat's own parts are in `team-chat` (`chat.js`,
`chat.css`).

## 1. Zoom

| Rule | Where | Why |
|---|---|---|
| A phone held upright never zooms: no pinch, no double tap | `theme.js` `lockPhoneZoom()` + `components.css` | The layout is made for the phone's width. A pinch on iOS left the page zoomed and panned sideways, so the header and calendar were cut off. |
| A phone on its side may zoom | same (the query is portrait only) | On its side the page is wider than the layout was made for; small text can be zoomed if needed. |
| No double-tap zoom anywhere | `tokens.css` (`html{touch-action:manipulation}`) | A quick second tap on a button zoomed the page instead of pressing it. `manipulation` keeps scroll and pinch, drops double-tap zoom, and removes the 300 ms tap delay. |
| Every text field is 16 px on phones | `components.css` (`.fld input`), each skill's own fields | iOS zooms into any focused field under 16 px and does not zoom back. |

How the upright lock works (three layers, because iOS ignores `user-scalable=no` on its own):

```js
// theme.js lockPhoneZoom(): the viewport meta follows the orientation
const m = document.querySelector('meta[name="viewport"]');
const q = matchMedia("(max-width:760px) and (orientation:portrait)");
const base = "width=device-width,initial-scale=1";
const set = () => m.setAttribute("content", q.matches ? base + ",maximum-scale=1,user-scalable=no" : base);
set(); q.addEventListener("change", set);
// iOS Safari ignores user-scalable: stop the pinch itself
document.addEventListener("gesturestart", (e) => { if (q.matches) e.preventDefault(); }, { passive: false });
```

```css
/* components.css: upright phones pan but never pinch-zoom */
@media (max-width:760px) and (orientation:portrait){html{touch-action:pan-x pan-y}}
```

Call it once, as soon as the page is up. `calendar.html` of `shared-google-calendar` holds the same lines as an inline script for
`<head>`, which locks the first layout too.

## 2. Where scrolling stops, and how

Two rules hold everywhere. **Only what is longer than its box scrolls**, and **nothing springs at its ends**: the page, a
list, a sheet and a panel all stop dead at the top and the bottom. The team found the spring wrong in an app (pull the page
down, and it comes back like a rubber band), and a page that scrolls by a few pixels although everything is in view looks
broken. `node tools/check-ui.mjs` at the repository root checks the code for both: `overscroll-behavior` on every scroll area,
`still.js` and `.app` on every page.

`still.js` has not yet been confirmed on a real iPhone. What it does is tested with stand-in elements
(`assets/tools/test-ui.mjs`); how it feels under a finger, only §10 can tell.

### Nothing springs

| Layer | Where | What it does |
|---|---|---|
| 1. The property | `tokens.css`: `html,body{overscroll-behavior:none}`; every scroll area says it in its own rule | Stops the spring of a trackpad and of a phone's browser. `none`, never `contain`: that one still springs. What scrolls sideways only (a wide table, a row of tabs) says `overscroll-behavior-x:none`, or a wheel over a wide table would no longer move the page. |
| 2. `<body>` scrolls | `still.js` sets `html.still` on touch devices (`(pointer:coarse)`); `tokens.css` then gives the scroll to `<body>` | In an app on the iPhone's Home Screen the window keeps springing: a script can stop a finger that pulls at an end, but after a flick the finger is gone and the momentum runs over the end. The window lies in a scroll view of the system that a page cannot speak to. An element with a scroll of its own obeys the property, momentum included (iOS 16 and later). |
| 3. The finger | `still.js`: a drag that could only pull at an end is cancelled, move by move | Also for iOS before 16. Left alone: sideways drags, two fingers, the field being typed in, a slider, selected text, a zoomed-in page. The first 4 px do not count, so a finger that trembles is not stopped. |

```html
<!-- in <head> of every page, right after the pre-paint script and before the stylesheets -->
<script src="/js/still.js"></script>
```

```css
/* tokens.css: touch devices. html stays hidden, or body's overflow would go to the window again */
html.still{height:100%;overflow:hidden}
html.still body{position:relative;height:100%;overflow:hidden auto}
```

It is a classic script and needs no call. The rest of the code needs to know one thing: `scrollY`, `scrollTo()`, `scrollBy()`,
`document.scrollingElement` and the window's `scroll` event speak of `<body>` on a touch device and of the window on a computer,
but the height of what scrolls is `document.scrollingElement.scrollHeight`, never `document.documentElement.scrollHeight` (on
a touch device that is the screen's).

What is lost on touch devices: a tap on the iPhone's clock no longer jumps to the top, and a reload does not bring back the
place. A page that keeps its place does it by itself (the reader, Catch up).

### What fits does not scroll

| Rule | Where |
|---|---|
| A page is a column as tall as the window, not taller: the footer stands at its bottom | `components.css`: `.app{display:flex;flex-direction:column;min-height:100dvh}`, `.main{flex:1 0 auto}` |
| A page that is taller by no more than the empty room under its last line fits | `still.js` sets `html.fits`; `tokens.css` takes its scroll away |
| An area that would move by a hair, because its height is not a whole number of pixels, stays where it is | `still.js` |
| A list that fits hands the wheel on to the page | `still.js` sets `data-fits` when the pointer enters it; `tokens.css`: `[data-fits]:not(body){overscroll-behavior-y:auto!important}` |

### An area that hands the finger on to the page

The hours of the week calendar fill a phone's screen while the page goes on below them. They keep to themselves like every
list, or their end would spring; but then nobody could reach the rest of the page. `data-on` on such an area solves it: while
it stands at an end, and the page has room that way, `still.js` writes `data-on="go"`, `tokens.css` lets it go
(`overscroll-behavior-y:auto`), and the **next** pull there moves the page. The change happens only between two touches. Let go
under a finger that is still down, the end would spring.

### The page behind an open sheet stays still

`overflow:hidden` on `<html>` is not enough on an iPhone: Safari and the Home Screen app still scroll the page under a
finger. With the chat open, a drag scrolled the page behind the sheet, which felt broken. The rule since then: while
anything is open over the page (an event, the day list, a poll, notifications, install, the chat sheet, the open guide of Catch
up, the reader's contents), the page behind does not move at all. On a computer too: a wheel over the dimmed part scrolled the
page under the window. `lockPage()` does three things:

1. `html.locked` (`tokens.css`): `overflow:hidden` on `<html>`, and on `<body>` where that one scrolls (`html.still.locked`).
   Not on `<body>` of a computer, or the sticky header would come loose.
2. The room of a scrollbar that takes some (Windows, a Mac with a mouse) stays: `tokens.css` keeps it at all times
   (`scrollbar-gutter:stable`), and where a browser does not know that, a padding of `--sbar` stands in. Nothing moves sideways
   when a window opens. No dim layer reaches that room, so `<html>` itself has the colour of the dimmed page there.
3. A `touchmove` listener on the document, **capture phase, not passive**, that cancels every finger move unless it
   scrolls something under the finger that still has room to move that way. An input or textarea always gets the move
   (the caret and text selection need it). While it is there, `still.js` leaves the finger to it.

```js
// sheet.js: walk up from the finger; let the move through only if an inner box can take it
const canScroll = (el, dy, dx) => {
  for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (el.matches("input,textarea,select")) return true;
    const s = getComputedStyle(el);
    if (Math.abs(dx) > Math.abs(dy)) {               // sideways: a wide table or formula strip
      if (/(auto|scroll)/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1) return true;
      continue;
    }
    if (/(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1) {
      if (dy > 0 && el.scrollTop <= 0) return false;   // at the top, pulled down: would chain to the page
      if (dy < 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 1) return false; // at the bottom
      return true;
    }
  }
  return false;
};
function touchMove(e) {
  if (e.touches.length !== 1) return;                // two fingers: leave pinch to lockPhoneZoom
  /* dy, dx from the last touch point */
  if (!canScroll(target, dy, dx) && e.cancelable) e.preventDefault();
}
```

- **Counted.** `lockPage()` / `unlockPage()` keep a count, so a dialog opened over the chat sheet and then closed does
  not unlock the page while the chat is still open.
- **Why not `body { position: fixed }`?** That is the usual trick, but it jumps the page to the top (you must save and
  restore the scroll by hand) and the sticky header loses its place for a moment. The touch guard leaves the page
  exactly where it was.
- **Why not `overscroll-behavior` alone?** It stops chaining from a list that is scrolled to its end, but not a drag
  that starts on something that does not scroll at all (a title, the composer, the dim area).

### Where each scroll lives

| Place | What scrolls | What is locked | How | Why |
|---|---|---|---|---|
| Any dialog (event editor, day list, a poll, app & notifications) | the dialog, up and down only | the page, at every width; sideways scroll inside; the spring | `sheetDialogs()` (`sheet.js`) calls `lockPage()` while a `dialog.dlg` is open; `.dlg{overflow:hidden auto;overscroll-behavior:none}`, on phones `max-height:calc(100dvh - 32px)` | A long form must scroll inside the sheet; reaching its end must not start scrolling the page. `overflow:hidden auto` stops a wide date field from panning the sheet sideways. `showModal()` already makes the page inert to taps, but not to a finger's scroll. |
| The grids of a poll | nothing: every hour is in view | the sheet and the page | the rows share the height that is left; `.pg-b{touch-action:none}`, `data-nopull` on the window's body | A finger there marks times. It must not scroll, and must not pull the sheet away. |
| Team chat sheet (phones) | the message list | the page and the dim area | `chat.js` calls `lockPage()` on open at ≤ 760 px and `unlockPage()` on close (and on a resize across 760 px); scrim `touch-action:none`; list `overscroll-behavior:none` | The chat is not a `<dialog>` (it stays open beside the page on a laptop), so it locks the page itself. A drag on the dim area must not scroll the page. |
| Back from the chat (phones) | — | — | on open `pageY = scrollY`; on close, after `unlockPage()`, `if (Math.abs(scrollY - pageY) > 2) scrollTo(0, pageY)` | The keyboard can still move the page while it is locked (iOS scrolls to bring the field into view). Closing the chat puts the page back where it was. |
| Week calendar (phones) | the hours, up and down; at their end the next pull moves the page | sideways pan, pinch | `.cal-grid{touch-action:pan-y}`, `.wv-body{overflow-x:hidden}` with `data-on`; a quick sideways swipe (> 56 px, mostly horizontal, < 0.7 s) changes the week in JS | The whole week fits the width. Sideways movement means "next week", never a pan. |
| Week calendar (mouse) | the hours | chaining into the page | `.wv-body{overscroll-behavior:none}` | With a wheel, the hours are their own scroll box. |
| Calendar height | — | — | the grid runs from where it starts to the bottom of the window: `--cal-h:calc(100dvh - var(--cal-top) - …)`, `--cal-top` measured by `ResizeObserver` and rounded up. From 1101 px the footer stays off this tab, on phones the grid ends at the bottom edge | One screen: week or month, nothing on the page to scroll. Half a pixel too many and the page would scroll by one. `dvh` follows Safari's toolbar. |
| Guide panel (phones) | the panel | chaining | `.guide-panel{overflow-y:auto;overscroll-behavior:none;max-height:calc(100dvh - 72px)}` | Long steps scroll inside the sheet. The page is **not** locked: the tour scrolls it to bring each spotlight into view. |
| Catch up, the guide | the column (from 900 px), or the open sheet | the page, while the sheet is open | `.cu-gin{overflow-y:auto;overscroll-behavior:none}`; `catchup-guide.js` calls `lockPage()` when the bar opens | One scroll area at a time: beside the text on a computer, over it on a phone. |
| Reader contents sheet (phones) | the sheet | the chapter | `.rd-sheet{max-height:min(72vh,620px);overflow-y:auto;overscroll-behavior:none}`; `reader.js` calls `lockPage()` | The contents hang from the sticky section bar over the text; scrolling them must not move the chapter. |
| Columns beside the text on a computer (the reader's and Theory's contents, the calendar's side column) | the column, when it is longer than the window | chaining into the page | `overflow-y:auto;overscroll-behavior:none`, a `max-height` from the window's height | They stay in view while the page scrolls. One that fits hands the wheel to the page (`data-fits`). |
| Wide formulas, tables, week tabs | the strip, sideways | the page, sideways | the strip gets `overflow-x:auto;overscroll-behavior-x:none`; the page never scrolls sideways (`html,body{overflow-x:clip}`) | Only the thing that is too wide scrolls, never the page. A fade at the edge (`mask-image`) shows there is more. The sheet lock lets these through (the sideways branch of `canScroll`). |
| Intro (desktop only) | the page (it drives the scene) | the site under it | `html.intro-on .app{position:fixed;inset:0;visibility:hidden;overflow:hidden}`; `history.scrollRestoration="manual"` | The intro is the scroll; the site must not be scrolled or focused under it, and a reload must start at the top. Phones never get the intro. |

**The page itself never scrolls sideways** (check at 320 px).

## 3. Closing a window or a sheet

At every width a dialog closes with its × button, with Esc and with a **press outside**. On a phone a **pull down** closes it
too, and the chat sheet closes the same ways.

| Way | How | Rule |
|---|---|---|
| Press outside | dialogs: `closeOutside(d)` in `sheet.js`, wired by `sheetDialogs()`. Chat: a click on `.chat-scrim` | Only a press that **begins and ends** outside. A drag that begins inside (marking free times, selecting the words of a title) and is let go outside also makes a click whose target is the dialog; with a plain "click on the dialog closes it" such a drag shut the window in the middle of the work. The chat sheet leaves a 44 px strip of the page above it (`--gap: max(safe-area-top, 44px)`), one finger wide, so there is always something to tap. |
| Pull down (phones) | `pullToClose(sheet, { scroller, close })` in `sheet.js` | Starts from the sheet's top bar, or from anywhere when what is under the finger is scrolled to the top. Not from inside a text field. |

Two attributes change this:

| Attribute | Where a page puts it | What it does |
|---|---|---|
| `data-keep` | on the dialog, while something typed or marked is not saved | Neither a press outside nor a pull closes it. The press only puts the keyboard away. × and Esc still close. The event editor sets it at the first keystroke; a poll takes it off again when the marks are saved. |
| `data-nopull` | on a part of a sheet where a finger draws or scrolls | No pull starts there (a poll's grids). |

The pull, step by step:

1. `touchstart`: only on a phone, one finger, not in an input or a `data-nopull` part, not while `data-keep` is set, and only
   if the scroller under the finger (the chat's message list, or the dialog itself) is at `scrollTop` 0. Remember `y0`, `x0`
   and `e.timeStamp`.
2. The first 8 px decide. Up, or more sideways than down: it is a scroll, not a pull; let it go. Text selected: the
   finger is moving a selection handle; let it go.
3. Down: cancel the move (`preventDefault`) and follow the finger with `transform: translateY(dy)`, no transition.
4. `touchend`: close if `dy > 110 px`, or on a flick (`dy > 36 px` and faster than `0.55 px/ms`, timed with
   `event.timeStamp`, which is the touch's own clock). Closing slides the rest of the way (`translateY(100%)`, 260 ms
   `cubic-bezier(.2,.8,.2,1)`), then calls `close()` and clears the inline style. Anything less springs back.

Why: this is how sheets close in iOS, and the team asked for "tap outside to leave" after using the chat in the
iPhone app. **No half-height state**: a sheet is open or closed. A middle detent would need its own layout for the list
and the composer, and nobody asked for one.

```js
// once, after the dialogs are in the page (sheet.js): the page behind, a press outside and the pull for every dialog.dlg
sheetDialogs();
// the chat (chat.js): the list is the scroller, so a pull inside a scrolled list scrolls it instead
pullToClose(box, { scroller: () => list, close });
```

## 4. Sheets instead of centred dialogs

- Every `dialog.dlg` becomes a bottom sheet at ≤ 760 px: full width, `border-radius:16px 16px 0 0`, `margin:auto 0 0`,
  slides up (`translateY(100%)` → 0, 320 ms `cubic-bezier(.2,.8,.2,1)`).
- Wider than a phone (a tablet held upright), the fields stay 560 px wide in the middle:
  `padding: 18px max(16px, calc((100% - 560px) / 2)) max(20px, calc(var(--sab) + 10px))`.
- The chat and the first-visit guide follow the same shape (top corners 14 px, a grab handle on the chat). The guide of Catch
  up is a low bar at the bottom that opens as such a sheet (16 px, with a handle).
- Why: centred dialogs on iPhone overlapped the keyboard, panned sideways and zoomed on focus. The event editor was
  unusable before this.

## 5. The keyboard (chat sheet)

- **Full height until the keyboard is up.** The sheet runs from 44 px below the top to the bottom edge. Only while the
  keyboard is up (`visualViewport.height < innerHeight - 120`) does it fit the part of the screen the keyboard leaves:
  `.chat.kb`, top `visualViewport.offsetTop + gap`, height `visualViewport.height - gap`, and the gap shrinks from
  44 px to `max(safe-area-top, 10px)` so the list keeps room.
- **Why only then:** without the keyboard the sheet must reach the bottom edge and keep the home indicator's room
  (`--sab`, §6). With the keyboard up, the indicator is covered, so that room goes (the composer's bottom padding drops
  to 8 px) and the composer sits right on the keys.
- **Look again later.** iPhone settles the keyboard over several frames and does not always fire a last `resize`.
  On focus and blur of the composer the chat measures at 0, 120, 400 and 800 ms (`settle()`), and on every
  `visualViewport` `resize` and `scroll`.
- **Closing blurs the composer first**, so the keyboard goes down with the sheet instead of staying over the page.
- Fields in dialogs are 16 px (no zoom), so focusing them does not move the layout.
- Enter: on a touch screen it is a new line and the arrow button sends; with a keyboard Enter sends. Enter never sends
  while a Korean syllable is being composed (`e.isComposing || e.keyCode === 229`).

## 6. Safe areas (notch, home indicator)

- **`--sab`** (`tokens.css`) is the room a sheet's last row keeps at the bottom:
  `:root { --sab: max(env(safe-area-inset-bottom, 0px), var(--home, 0px)) }`. Dialogs pad
  `max(20px, calc(var(--sab) + 10px))`, the guide panel `max(14px, calc(var(--sab) + 6px))`, the chat's composer
  `max(12px, var(--sab))` (8 px while the keyboard is up, since the keyboard covers the indicator), the docked Comment
  button sits `calc(16px + var(--sab))` from the bottom.
- **Why `--home`:** the site keeps the default viewport (no `viewport-fit=cover`). In Safari, iOS then keeps the page
  out of the unsafe area itself. But the Home Screen app still runs the page to the bottom edge, under the home
  indicator, while `env(safe-area-inset-bottom)` stays 0. The chat's composer touched the indicator. So the pre-paint
  script sets `--home: 34px` in the installed app on an iPhone with a home indicator (tall screen):

  ```js
  // theme.js PREPAINT (second line), or sheet.js HOME_PREPAINT, inline in <head>
  try{if((matchMedia("(display-mode: standalone)").matches||navigator.standalone===true)
    &&/iPhone|iPod/.test(navigator.userAgent)&&Math.max(screen.width,screen.height)>=812)
    document.documentElement.style.setProperty("--home","34px")}catch(e){}
  ```

  Safari, iPads and iPhones with a home button get 0. Put the same line in every page that shows sheets (the reader
  too).
- Side paddings of full-width bars use `max(20px, env(safe-area-inset-left/right))`.
- If you ever add `viewport-fit=cover`, `env()` starts to work in the app and `--home` becomes a harmless fallback (the
  `max()` takes the larger). Add it to `base` in `lockPhoneZoom()` too, because that function rewrites the whole
  viewport meta.
- The Home Screen app uses `apple-mobile-web-app-status-bar-style: default` (content starts under the status bar, not
  behind it) and `theme-color` for light (`#ffffff`) and dark (`#1c1c1e`), the page's own colours.

### The strip with the clock (the Dynamic Island)

In the installed app the page starts below the strip with the clock, and the system paints it. It has the colour of what is
under it: the dark intro, the page, or **the page as it looks behind an open sheet**. Without the last one the strip stays
bright over a dimmed page. `paintStatusBar()` in `theme.js` does this, once, after the dialogs are in the page:

- It works out the colour: the page's colour with every open dim layer over it (`over()`), for example `rgb(184, 184, 184)`
  for white under `rgba(0,0,0,.28)`.
- What the system takes the colour from is not written down and has changed with iOS: the `theme-color`, the page's own
  background, or an element fixed to the top edge. So all three say the same while something dims the page: the meta, `html.dimmed`
  (with `.app` keeping the page's colour below), and `.strip-edge`, a bar of 4 px in the top layer.
- What dims the page is a selector, `DIMS`. A site with another scrim adds its own; with Catch up:
  `paintStatusBar({ dims: DIMS + ",.cu-scrim:not([hidden])" })`.
- In a browser it does nothing: the strip is the browser's.

Not yet confirmed on a real iPhone.

## 7. Selecting text on a touch screen

- iOS and Android already show their own menu (Copy, Look Up, Share) by a selection. The site's own Copy · Comment bar
  next to it looked like a second, overlapping menu. So on a touch screen the site shows **only Comment**, as one pill
  with a speech-bubble icon, never a second Copy.
- It docks at the **bottom** of the screen, clear of the phone's menu: `position:fixed; bottom: calc(16px + var(--sab))`,
  44 px tall. When the selection ends in the bottom 120 px of the screen it moves to the **top** instead
  (`.selpop.dock.up`, `top: calc(safe-area-top + 12px)`), so it never covers the words being selected.
- It appears 400 ms after the selection settles (`selectionchange`), not on every handle drag.
- The passage is captured **when the bar appears** (`lastQ`). A tap on the bar can clear the selection on iOS before the
  click arrives; Comment then uses the saved passage.
- The bar is `user-select:none`, and a press on it calls `preventDefault()` on `mousedown`, so tapping it keeps the
  selection where the browser allows.
- With a mouse nothing changed: Copy · Comment floats above the selection.
- Details: `team-chat/references/design.md` §6.

## 8. Taps

- Every control has at least 44 × 44 px to tap on phones (Apple's minimum). Header icons and fields get the real size. Tabs,
  buttons (34 px) and small text controls stay compact and get an invisible 44 px hit area, so a row of them does not grow:
  `.btn{position:relative}` and a `.btn::after` in its middle, `max(100%,44px)` wide and high.
  The chat still has a few smaller ones ([components.md](../../../docs/design/components.md#the-44-px-tap-area-rule)).
- **Hover styles stand in `@media (hover:hover)`,** every one. A phone keeps `:hover` on the control that was tapped last, so
  it stayed shaded until the next tap somewhere else.
- **A press is answered by the page itself:** the control is shaded or dimmed while the finger is down and fades back within .5 s
  (`tokens.css`, `components.css`). The browser's own grey flash is off (`-webkit-tap-highlight-color:transparent`).
- On touch screens a tap anywhere on a date or time field opens the picker, so Chrome's small picker icons are hidden
  (`::-webkit-calendar-picker-indicator{display:none}` under `(pointer:coarse)`).
- iOS date and time inputs keep a built-in minimum width; `min-width:0; -webkit-appearance:none` stops them spilling
  into the next column.

## 9. Viewport units

- Use `dvh` for things that must end at the visible bottom edge (sheets, the phone calendar), with a `vh` line before
  it as the fallback: `max-height:calc(100vh - 32px); max-height:calc(100dvh - 32px)`.
- Use `svh` for a full-screen stage that must not jump when Safari's toolbar collapses (the intro).
- Never `100vh` alone on a phone: on iOS it is the height with the toolbar hidden, so the bottom is cut off.

## 10. Check on a real phone

Headless browsers do not show most of these problems. On an iPhone, in Safari **and** from the Home Screen:

- [ ] Pinch on the calendar upright: nothing happens. On its side: it zooms.
- [ ] Double-tap a button quickly: it presses twice, the page does not zoom.
- [ ] **Nothing springs (still to be confirmed).** Pull the page down at its top, push it up at its end, and flick it against
  both ends: it stops dead. The same in the chat's list, a long sheet, the reader's contents and the guide of Catch up. The
  header stays where it is.
- [ ] On the week calendar: scroll the hours to their end, lift the finger, pull again: the page goes on to Upcoming. Back up
  the same way.
- [ ] Open a page that fits (the Research log of a week without entries): it does not move under a finger.
- [ ] Open the event editor, focus Title: no zoom. Drag on its title bar or on the dim area: the page behind does not
  move. Scroll the sheet to its end and keep dragging: the page does not move.
- [ ] Type a word in the event editor, tap outside: only the keyboard goes. Save or clear it with ×.
- [ ] Pull the event sheet down a little: it goes back. Pull further than about 2 cm, or flick: it closes. Tap the dim
  area: it closes.
- [ ] Open the chat, drag on the dim area or the composer: the page does not move. Type: the composer stays just above
  the keyboard. Close it: the page is where you left it.
- [ ] From the Home Screen app: the last row of every sheet (Save, the composer, the guide's buttons) sits clear of
  the home indicator.
- [ ] From the Home Screen app: open and close a sheet: the strip with the clock darkens and brightens with the page, in
  light and in dark (still to be confirmed).
- [ ] Select words in a chapter: the phone's own menu shows by the words and one Comment button at the bottom. Select
  words near the bottom edge: the button moves to the top.
- [ ] Swipe the week sideways: the next week comes in; the page never pans sideways at 320 px.
