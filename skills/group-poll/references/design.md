# Design

Everything is on the design system's tokens. One accent; a member's colour is a dot only.

## Where it lives

| Place | Computer | Phone |
|---|---|---|
| the way in | **Find a time**, a quiet button before "New event" | the same button in the New event window, beside its title (the row above the calendar is full) |
| an open poll | first in Upcoming, with its first day as the date stamp; "Mark your times" in the accent, or "2 of 3 answered" | the same, and one 40 px line above the calendar: filled, with the accent, while it waits for you; a hairline round it and grey words once you have answered (`.poll-bar.quiet`) |
| the window | dialog, `min(860px, 100vw - 32px)`; the list and a new poll are as narrow as every dialog | sheet from the bottom |

Upcoming sorts them: first those where something is left to do or to know for me (my times, "Not saved yet", "Ended before your answer was saved"),
then the other open ones, then those whose last day is over. The line above the calendar is the first of them that is not over.

## The window

Three faces in one dialog, `data-face`: `list` (the button, while a poll is open), `new`, `poll`. Two more hold one sentence: `gone` (the poll was deleted) and
`wait` ("Loading", for a press before the list has come; "Couldn't load the polls." with "Try again" when it does not come).

```
‹  Week 1 planning  ✎                               ×
My times  Undo  No time works    Everyone   Dec 28 – Jan 3   ‹ ›
     M  T  W  T …               M  T  W  T …
09   ▒  █  █  ▒            09   ░  ▓  █  ░
…
                           No time works: Casey
● Alex  ● Blair  ○ Casey
Not yet: Casey
On the calendar  Dec 29 10:00 – 12:00     End poll with this time
Delete  End poll         Add to calendar  Save  Close window
```

- **From 821 px both grids stand side by side.** Below that one at a time with a switch, *My times* first until you have
  answered, then *Everyone*. Only the buttons of the grid in view are shown.
- **A slot** is `clamp(min(11px, 330px / rows), (100dvh - 316px) / rows, 20px)` high (`--rh`; phones 374 px and the safe area instead of 316), so the whole
  day of the poll is in view: fifteen hours at 11 px or more, twenty-four at 7 px or more. On phones lower than 700 px the floor is `min(9px, 270px / rows)`.
  A short poll does not stretch its rows over 20 px. The days share the width, 96 px at most, with 2 px between them, and those 2 px belong to the
  columns, so a finger there marks, too. The hours stand on the left, two digits, 10 px. A hairline on each hour, half of one on each half hour.
- **My times:** the accent, full. **Everyone:** the accent over `--fill`, 20 % and up to 80 % more with the share of the team that can.
- **No time works:** a small button over my grid, on phones too. While it is my answer it is dark (`aria-pressed`), the grid is faint (.4) and the line under
  it says so and how to change it. With times marked it first asks "Clear my times?". Under *Everyone* a line names those who can make no time; a time that
  all the others can make reads "Everyone but …" in the line below; when nobody can make any: "No time works for anyone."
- **The line under each grid** is 20 px, also when it is empty, so nothing moves when it fills. On phones that of *Everyone* stands above its grid, where *My
  times* has the button: the grid keeps its place when one switches.
- **The calendar's events** are bars of 4 px on the left edge of their slots, in the event's colour. Hovering or marking there says the title below.
- **The time taken** is a 2 px frame in `--ink`. A press takes an hour, a drag any length.
- **The line under the grids** is 20 px and never changes its height: who has answered (a full dot, or a ring), or the time under the pointer with who can make it.
- **Undo** stands left of "No time works" (right of it on phones). It keeps its place while there is nothing to take back, so nothing moves when it comes.
- **Who is missing** is one line under the names, 18 px, always there: "Not yet: Casey", then "Everyone has answered.". A poll that has ended says "No answer: Casey" or nothing.
  While my answer is not saved it says that instead, in `--bad`: "Not saved yet. It will be sent again by itself."
- **The time on the calendar** has a line of its own (24 px; 34 px on phones, in two lines). The rows of the grid give up that height, so nothing is pushed out of view.
- **The title** of an open poll has a pencil for the member who asked (14 px in a 26 px button, no background until it is pointed at). Pressed, a field with Cancel and
  Save stands in the title's place. A changed title that is not saved keeps the window open; Esc leaves the title and not the window.
- **The buttons** stand in one row. On phones they are 14 px with 9 px at the sides and 6 px between, on phones up to 374 px wide 13 px and 7 px, so that the row holds also while
  "End for all?" asks. "Close window" is the longest word there, and shorter ones ("Done", "Close") read as if they ended the poll.
- **A button that asks once more** turns red and says so on itself; pressing anything else takes it back.

## A new poll

Title, first and last day with their weekday, the earliest and the latest time (whole hours, 9:00 and 24:00 at first), Post. The two hours are never the wrong way
round: when one passes the other, the other goes along and one hour is left. On phones the two days stand side by side, and so do the two hours, with their
words above: four rows would push the button off a short screen. While polls are open, a line on top names them ("Still open: …"), and each name is the way to its poll.

## What an answer's line says

| State | Line in Upcoming and above the calendar | In the window |
|---|---|---|
| waits for me | Mark your times | Not yet: … |
| marked, not saved | Not saved yet | "Save" can be pressed |
| on its way | 2 of 3 answered: mine counts once the server has it | the overlap has my times already; my dot is still a ring |
| on its way for longer than 4 s, or it could not be sent | Not saved yet | Not saved yet. It will be sent again by itself. |
| the poll ended before it was saved | Ended before your answer was saved | the same, once; then the line is gone |
| saved | 3 of 3 answered | my dot is full |

## Input

- `touch-action: none` on the columns of days, `data-nopull` on the window's body: a finger there marks. The sheet is pulled down by its top. The hours at the left let the
  window scroll, for a screen that is too short for the lowest rows.
- A drag marks a rectangle; whether it marks or clears is decided by the slot where it began. A `pointercancel` (the system took the finger) takes it
  back.
- **Undo** takes back the last thing: a stroke, a whole day, a key, or the press on "No time works", which was sent already and is therefore sent back. It holds one step and goes with
  "Save", with the window and with the poll.
- A press on a day's name marks the whole day, or clears it.
- Keys: arrows move, Space or Enter marks; in *Everyone* they take the hour from there and Shift + ↑ ↓ changes its length.
- The title field is focused on computers only: on a phone the keyboard would cover the sheet.

## Motion

None of its own. The dialog and the sheet move as all of them do ([motion](../../../docs/design/motion.md)); cells change at once, because a drag must not
lag behind the finger.
