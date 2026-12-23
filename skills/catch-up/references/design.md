# Catch up: design

The page is a document with a list in it: hairlines, no boxes, no bars, no percentages. All colours are tokens of the
design system (`tokens.css`); the styles are in `assets/site/css/catchup.css`.

## The list, at 1440 px

```
Catch up                                   [Continue reading]      page-h · btn primary 28 px
2 left, about 2 min                                                14/20 ink3

Progress by member                                                 17/24, 650
(18 px: the state of saving, empty most of the time)
Member    1 The question  2 On the bench  3 Where we stand  Reading next        Last read
● Alex    2 / 2           3 / 3           0 / 2             Ends or side           Jan 18
● Blair   2 / 2           3 / 3           1 / 2             What is still open     Jan 20

For everybody
(1) The question                                               2 / 2  ›   folded
    What a rod can tell about a metal …
(3) Where we stand  1 new                                      0 / 2  ⌄   the stage in hand is open
    ◎ Ends or side                                       ●  · 1 min     a ring in the accent: the button leads here
      Three runs side by side, and the decision

By topic
Contact at the ends                                   4 min    0 / 2  ⌄   without the papers
    ○ How the ends were understood                          3 min
    ○ Grease or foil                                        1 min
    2 papers of this topic                                  0 / 2  ⌄   a fold of its own, counted apart
    2011
    ○ The gap that is not there                             1 min
      Arden & Venn, Annals of Invented Heat
```

| Part | Computer | Phone (up to 760 px) |
|---|---|---|
| Width | 860 px at most, at the left edge of `.main` | the whole width |
| Main button | 28 px, at the right of the title | 34 px, with a 44 px area (`components.css`) |
| Table | one row for each member, one's own first; the stage's name over its count | one block for each member: name and day, a count for each stage behind its number, the item they are at |
| Fold (stage, topic) | 44 px at least, chevron 6 px; a stage has its number (20 px circle, blue when all is read) and its goal, a topic the minutes that are left. After the title how many are new or updated, 12 px in the accent | the same |
| Papers of a topic | one more fold behind the reports, 13.5 px ink2, `a / b` and no minutes; inside a heading for each year (12.5 px ink3), the paper's own title, who and where. Drawn when it is opened: there can be hundreds | the same |
| Item | tick 18 px, title 15/20, one line 13/18 ink3, dots 7 px, minutes in a 44 px column (`Video, 5 min` where nothing is read). The tick of the item where the main button leads has a ring in the accent | tick 20 px with a 44 px area, 11 px of air above and below |
| New, Updated | 12 px in the accent, after the title | the same |

**What is left** counts the path only: the line under the title, `All caught up` and the table. Topics and papers are counted in
their folds. The button goes on at the item that was left, also in a topic, and is not there when that is read and the
path too.

**Nothing moves when something is ticked.** The list is drawn once for each visit. After that `update()` changes
words, colours and ticks where they stand: counts have columns of their own with tabular figures, a mark that goes is
only hidden (`visibility`), the dots of the others have their places from the beginning, and the state of saving has a
line of its own under the heading. A stage that is finished stays open until the next visit.

## A text

720 px wide. Above it one link back to the list. The seven lines of Context stand in two columns, label (136 px, ink3)
and sentence; on a phone the label stands over the sentence. The part an item asks for has a line of 2 px in the
accent at its left edge, from the first word to the last.

## The guide

| | From 900 px | Below 900 px |
|---|---|---|
| Where | at the right under the header, 300 px, a hairline at its left | at the bottom, 68 px and the room for the home indicator |
| What the page does | makes room at the right; its left edge stays where it was | makes room at the bottom |
| What it shows | link to the list and cross · stage and count · title 17/23 · one line · main button 32 px · Previous and Skip · part to read · in detail · check questions · the items of the stage | title and stage (or the message about saving), main button 34 px |
| More | it scrolls by itself when it is longer than the window | a press on the words, or on the handle, opens it upwards: at most the window less 80 px, main button 40 px, rows 44 px. The page behind stands still; a press outside, a pull down or Esc closes it |

The main button keeps its place from item to item, so one can go on without looking for it: on the computer the line
above it has room for two lines, on the phone the bar has a fixed height.

| State | Main button | Beside it |
|---|---|---|
| in the item's text, not read, or read in an older version | Read, next (Done, next where nothing is read: a video, a place on the site, a set-up) | Previous · Skip |
| in the item's text, read | Next | Previous |
| in a report in detail, or wherever a link has led | Back to Catch up (Back on the low bar) | Previous · Read, next |
| no answer from the server | the same | the one line says that it is saved on this device |

Beside a paper the guide is headed `Papers:` and the topic, and goes on from paper to paper.

With the team chat open beside the page (from 1100 px) the guide gives it the room.

## Motion

The chevron turns in 150 ms and the sheet of the phone comes up in 280 ms. With reduced motion neither does. Going to
a part of the text is a soft scroll; coming back to a line is at once.

## Scrolling

`still.js`, `sheet.js` and `tokens.css` of the design system hold here too: the window does not spring, the guide is a
scroll area with `overscroll-behavior:none`, and `lockPage()` holds the page behind the open sheet. In the installed
app tell the strip with the clock that the sheet dims the page: `paintStatusBar({ dims: DIMS +
",.cu-scrim:not([hidden])" })`.
