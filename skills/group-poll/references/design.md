# Design

Everything is on the design system's tokens. One accent; a member's colour is a dot only.

## Where it lives

| Place | Computer | Phone |
|---|---|---|
| the way in | **Find a time**, a quiet button before "New event" | the same button in the New event window, beside its title (the row above the calendar is full) |
| an open poll | first in Upcoming, with its first day as the date stamp; "Mark your times" in the accent, or "2 of 3 answered" | the same, and until you have answered one 40 px line above the calendar |
| the window | dialog, `min(860px, 100vw - 32px)`; the list and a new poll are as narrow as every dialog | sheet from the bottom |

Upcoming sorts them: those that wait for me first, then the other open ones, then those whose last day is over.

## The window

Three faces in one dialog, `data-face`: `list` (only when there is more than one poll), `new`, `poll`; a fourth, `gone`, holds one sentence.

```
‹  Week 1 planning                                  ×
My times            Everyone   Dec 28 – Jan 3   ‹ ›
     M  T  W  T …        M  T  W  T …
09   ▒  █  █  ▒     09   ░  ▓  █  ░
…
● Alex  ● Blair  ○ Casey
On the calendar  Tue, Dec 29 10:00 – 12:00     End poll with this time
Delete  End poll                Add to calendar  Save  Done
```

- **From 821 px both grids stand side by side.** Below that one at a time with a switch, *My times* first until you have
  answered, then *Everyone*. Only the buttons of the grid in view are shown.
- **A slot** is `clamp(11px, (100dvh - 270px) / 30, 20px)` high, so all fifteen hours are in view; the days share the width, 96 px at most, with 2 px
  between them. The hours stand on the left, two digits, 10 px. A hairline on each hour, half of one on each half hour.
- **My times:** the accent, full. **Everyone:** the accent over `--fill`, 20 % and up to 80 % more with the share of the team that can.
- **The calendar's events** are bars of 4 px on the left edge of their slots, in the event's colour. Hovering or marking there says the title below.
- **The time taken** is a 2 px frame in `--ink`. A press takes an hour, a drag any length.
- **The line under the grids** is 20 px and never changes its height: who has answered (a full dot, or a ring), or the time under the pointer with who can make it.
- **The time on the calendar** has a line of its own (24 px; 34 px on phones, in two lines). The rows of the grid give up that height, so nothing is pushed out of view.
- **A button that asks once more** turns red and says so on itself; pressing anything else takes it back.

## Input

- `touch-action: none` on the grid, `data-nopull` on the window's body: a finger there marks. The sheet is pulled down by its top.
- A drag marks a rectangle; whether it marks or clears is decided by the slot where it began. A `pointercancel` (the system took the finger) takes it
  back.
- A press on a day's name marks the whole day, or clears it.
- Keys: arrows move, Space or Enter marks; in *Everyone* they take the hour from there and Shift + ↑ ↓ changes its length.
- The title field is focused on computers only: on a phone the keyboard would cover the sheet.

## Motion

None of its own. The dialog and the sheet move as all of them do ([motion](../../../docs/design/motion.md)); cells change at once, because a drag must not
lag behind the finger.
