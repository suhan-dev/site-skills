# Behaviour: when it shows, how it moves, what it blocks

Code: [`assets/site/js/guide.js`](../assets/site/js/guide.js), [`guide-text.js`](../assets/site/js/guide-text.js),
[`guide-state.js`](../assets/site/js/guide-state.js), [`first-visit.js`](../assets/site/js/first-visit.js),
[`lib/guide.js`](../assets/lib/guide.js).

## 1. API

```js
const guide = createGuide({ chapters: CHAPTERS, news: NEWS, me: () => ({ id, name }), state: createGuideState({ member: id }),
  home: "#calendar", menuItem: "#push-guide", helpItems: ["#help-btn", "#push-help"] });
```

| Option | Default | Meaning |
|---|---|---|
| `chapters`, `news` | (required), `[]` | see §2 |
| `me` | `() => null` | the member `{ id, name }`; without one nothing comes by itself |
| `state` | (required) | `createGuideState()`: `{ get, save, ready }`, see §4 |
| `page` | the part of `location.hash` before the first `/`, else the first chapter | the chapter of the page that is open |
| `menuItem` | `null` | "Site guide": opens the list |
| `helpItems` | `[]` | "About this page": each opens the chapter of the page |
| `home` | `""` | the address the site opens with, for an empty `location.hash`: closing the guide goes back there |
| `noAuto` | `[]` | member ids that get nothing by themselves |
| `app` | `"#app"` | the wrapper made `inert` while the guide is open (header and main, not dialogs) |
| `bar` | `".bar"` | the sticky header; the hole never goes under it, and targets inside it are not scrolled to |
| `returnFocus` | `"#help-btn,#push-btn,#me-btn"` | focus goes to the first visible one when the button that opened the guide is gone |
| `blocked` | intro playing or a `<dialog open>` | the guide never starts over these, also not when a button asks |
| `typing` | the chat is open, or a field with text has the focus | nothing comes by itself over these |
| `delay` | 400 ms | from `auto()` to the start |

| Returned | Does |
|---|---|
| `auto(where)` | by itself: `"web"` on a computer or in a phone's browser, `"app"` in the installed app. A promise, true when something will start |
| `start()` | the list; a site with one chapter goes straight into it |
| `open(id)` | a chapter, by default that of the page that is open: at the sub-tab that is open, on the tab's first view where it was left |
| `stop()`, `isOpen()` | closes it; whether it is open |

The buttons in `menuItem` and `helpItems` may stand `hidden` in the markup: the guide shows them. One that is in a dialog closes it
first.

## 2. Chapters, steps, features

```js
{ id: "records", en: "Research log", ko: "연구 기록", more: { go: "#catchup", en: "How to read", ko: "읽는 법" }, steps: [
  { id: "todo", go: "#records/todo", at: ["#rec-todo"], alt: "#pane-records",
    en: { title: "To-do", text: "…" }, ko: { title: "할 일", text: (phone) => (phone ? "…" : "…") } } ] }
{ n: 7, day: "2027-02-01", step: "records/todo", en: { title, text }, ko: { title, text } }   // a feature
```

- `go`: the address that shows the step's page. The guide sets it with `location.replace`, so the browser's way back is not
  filled with steps, and the site's router does the rest. Without `go` the page stays where it is.
- `at`: CSS selectors. Every visible one is measured and the hole covers all of them together. Visible means: connected, not
  `visibility: hidden`, at least 2 × 2 px, and at least partly inside the window horizontally.
- `alt`: used when none of `at` is visible (a button that phones do not show, a list that is still empty).
- `tight`: the hole follows the text (2 px wider, 3 px taller), not the element box. For header tabs, whose link is 52 px tall.
- Nothing visible: no hole, the panel centred (desktop) or the sheet (phone).
- `more` puts a second, grey button on the last step of the chapter. It counts the chapter as read, closes the guide and goes to
  that address. Use it where the site has something to read after the explanation.
- A feature takes its place from a step (`step: "chapter/step"`) and brings its own words. `n` is its number, only rising: what a
  member has seen is one number for each kind of device. Never use a number twice and never renumber.
- A step's `id` may change (the place where one stopped is kept as a number); a chapter's `id` may not, the ticks hang on it.

## 3. Every frame

While open, one `requestAnimationFrame` loop:

1. measures the target again (it may move: smooth scrolling, a resize, fonts, a page that is still loading). In the first 4 s of a
   step it is also brought into view again when it has left its place, at most every 350 ms (`look()`): a step opens a tab whose
   content may come a second later;
2. pads it by 6 px, keeps it 4 px inside the window, below the sticky header (+4 px) unless the target is in the header,
   and above the sheet (−10 px) on phones; a hole thinner than 16 px is dropped;
3. on desktop, places the panel (design.md §3), which may shorten the hole above a bottom panel;
4. eases hole and panel from their last place to the new one over 280 ms (cubic ease-out); with reduced motion the
   ease is skipped;
5. writes `transform`, `width`, `height` and `border-radius` (≤ 12 px, ≤ half of either side) to the hole, and the
   panel's `transform` (desktop only; on phones the sheet is CSS).

The first hole opens from its target's centre. A step without a target closes the hole into a point where it
was.

## 4. What comes by itself, and what is kept

| The member | On a computer or in a browser | In the installed app |
|---|---|---|
| has never had the guide there | the list of chapters, once | the list, once, at the opening after the notifications sheet |
| has had it | the features with a number above the last one seen there | the same, counted on its own |
| has seen them all | nothing | nothing |

- The first panel says how many there are and names them, with **Show me** and **Skip all**. Each one that was shown is seen at
  once. The cross leaves the others for the next opening; Skip all marks them all.
- Closing the first list, also at once, marks the guide and all features up to today as seen there: the guide itself has just
  shown the site as it is.
- **About this page** on a feature goes into the chapter of its page.
- What a member has seen, `{ r: chapters read, at: { chapter: step }, web, app }`, is written in the browser at once
  (`site_guide_v2_<id>`) and 600 ms after the last change on the server (`POST /api/guide`), at the latest when the page closes.
  Without a connection it waits in the browser and goes with the next change or opening.
- The server joins what two devices send: chapters read are united, of `web` and `app` the higher number stays, the open steps
  are the last ones sent. What has not changed is not written again.
- **Without the server's answer** the browser's own record decides about the guide, and no feature is shown.
- A state carries the member's id. After a change of account in the same browser the old one's is refused (409) and stays with
  them.

## 5. Keys, focus and the page underneath

| Input | Does |
|---|---|
| → | next step (nothing on the last) |
| ← | previous step |
| Enter | the blue button, unless focus is on another button (then that one acts) |
| Space | the focused button; otherwise nothing |
| Esc | closes the guide, like the cross |
| Tab / Shift+Tab | cross → lines of the list → Back → second button → blue button, never out of the panel |
| ↑ ↓ PageUp PageDown Home End | swallowed: the page does not scroll (↑ ↓ scroll a long list on a small screen) |
| any other key | stopped from reaching the page's own shortcuts |
| wheel, touchmove | swallowed, unless the panel itself can scroll |
| pointer down outside a button | `preventDefault`: no text selection, no focus change |

- Keys are caught on `window` in the capture phase, so they win over the page's own handlers.
- Focus moves to Next on every step (`preventScroll`). If focus ever lands outside the guide (`focusin`), it goes back
  to Next.
- The app wrapper (`app`) is `inert` while the guide is open: nothing under it can be clicked, focused or read out. Its
  earlier `inert` value is restored afterwards.
- So nothing is written by accident during the guide (no event added to the shared calendar, no log edited).

## 6. What comes first (first-visit.js)

When a member opens the site, one thing at a time:

1. a phone's **browser**: "Add to Home Screen" (ios-webapp-push `offerInstall(after)`), at each new visit until the member has
   opened the installed app on such a phone; the guide comes after it closes;
2. the **installed app**: the question about notifications when it opens for the first time (`appWelcome()`); the guide comes
   with the next opening;
3. then `guide.auto("app" | "web")`: the guide, or the features that are new.

It runs 600 ms after load when there is no intro, or 400 ms after `intro:done` (scroll-3d-intro). Nothing of it happens at an opening
with a goal of its own: a notification leads to `?event=`, `?poll=` or `?chat=` (option `goal`).

## 7. Start and end

- **Start**: remember the address, `scrollY`, the focus and the app's `inert`; build the dialog (`role="dialog"`, `aria-modal`,
  labelled by the title, described by the text); make the app inert; listen to keys and focus; show the first panel; fade in on
  the next frame.
- **End**: stop listening; restore `inert`; fade out and remove (at once with reduced motion); go back to the remembered address
  and, after its `hashchange`, to the remembered scroll position; focus the button that opened the guide, or `returnFocus`.
- A chapter that was chosen in the list leads back to the list, with its tick. One that was opened with "About this page" ends
  with Done.

## 8. Accessibility

- `role="dialog"`, `aria-modal="true"`, `aria-labelledby` the title, `aria-describedby` the text; the text is
  `aria-live="polite"`, so each step is read out.
- Where one is ("Calendar 2 / 3") is plain text over the title. A tick in the list has the word "read" beside it.
- The cross has a name ("Close"); its target and those of all buttons are at least 44 × 44 px on phones.
- The hole and the dim are `aria-hidden` and never take focus.
