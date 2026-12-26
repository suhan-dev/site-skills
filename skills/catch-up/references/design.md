# Catch up: design

The page is a document with a list in it: hairlines, no boxes, no bars, no percentages. All colours are tokens of the
design system (`tokens.css`); the styles are in `assets/site/css/catchup.css`.

## The list, at 1440 px

```
Catch up          (Essentials | Everything) [Continue reading]     page-h · segmented 28 px · btn primary 28 px
2 left, about 2 min                                                14/20 ink3, counted in the order chosen

Progress by member                                                 17/24, 650
(18 px: the state of saving, empty most of the time)
Member    1 The question  2 On the bench  3 Where we stand  Reading next        Last read
● Alex    2 / 2           3 / 3           0 / 2             Ends or side           Jan 18
● Blair   2 / 2           3 / 3           1 / 2             What is still open     Jan 20

For everybody                                                             "Everything, in order" in the other order
One line of thought: each text answers the question that …                13/18 ink3: how this order runs
(1) The question                                               2 / 2  ›   folded
    What a rod can tell about a metal …
(3) Where we stand  1 new                                      0 / 2  ⌄   the stage in hand is open
    ◎ Ends or side                                       ●  · 1 min     a ring in the accent: the button leads here
      Three runs side by side, and the decision
      In detail ⌄  0 / 2                                                  13/18 ink2, 28 px: the rest of the study, folded
        ○ How it was measured                                   1 min     a section, 13.5/20, a tick of its own
        ○ Who saw the sag first  Optional                       1 min     12 px ink3 after the name; not in the count
        Questions to check                                                12.5/18, 600, ink3
        › Of the heat that goes in, how much leaves on the way?           a press opens the answer, with its Source
        Where this goes deeper
        The run with foil and grease                                      a link; one line why under it, 12.5/17 ink3

How to read
Where to begin in the other tabs, and what may wait                       13/18 ink3
Paper notes                                                    1 / 2  ⌄   counted by itself, no minutes at the fold
How to find the paper you need
    ✓ One topic of the list                  Look around, 2 min
      Press one topic, such as contact at the ends. A dot marks …        the whole suggestion, two or three sentences
Research log                                                   0 / 2  ›

By topic
Contact at the ends                                   4 min    0 / 2  ⌄   without the papers
    ○ How the ends were understood                          3 min
    ○ Grease or foil                                        1 min
    2 papers of this topic                                  0 / 2  ⌄   a fold of its own, counted apart
    2011
    ○ The gap that is not there                             2 min
      Mira Arden, Tolo Venn, Annals of Invented Heat 3
```

| Part | Computer | Phone (up to 760 px) |
|---|---|---|
| Width | 860 px at most, at the left edge of `.main` | the whole width |
| Main button | 28 px, at the right of the title | 34 px, with a 44 px area (`components.css`) |
| Choice of the order | the segmented control of the design system, left of the button, on its line. Not drawn when the two orders are the same | under the button, beside what is left; 34 px, with a 44 px area |
| Table | one row for each member, one's own first; the stage's name over its count | one line for each member: dot, name, how much of the path (`5 / 7`), 20 px and 8 px between two. The lines are one button; a press unfolds under them a block for each member: name and day, a count for each stage behind its number, the item they are at |
| Fold (stage, topic) | 44 px at least, chevron 6 px; a stage has its number (20 px circle, blue when all is read) and its goal, a topic the minutes that are left. A stage with nothing on the path has a `+` in the circle, and stands in "Everything" only. After the title how many are new or updated, 12 px in the accent | the same |
| Papers of a topic | one more fold behind the reports, 13.5 px ink2, `a / b` and no minutes; inside a heading for each year (12.5 px ink3), the paper's own title, who and where. Drawn when it is opened: there can be hundreds | the same |
| Item | tick 18 px, title 15/20, one line 13/18 ink3, dots 7 px, minutes in a 44 px column (`Video, 5 min` where nothing is read). The tick of the item where the main button leads has a ring in the accent | tick 20 px with a 44 px area, 11 px of air above and below |
| In detail | under the item, in the column of its title: a fold of 28 px, its count over the sections that are not optional. Inside, the sections as rows with ticks, the questions, the longer texts. It stands where the item has its place in the order chosen; an item that a topic shows once more stands there without it | 44 px, the questions and the links too |
| New, Updated | 12 px in the accent, after the title | the same |
| How to read | a fold for each tab, like a stage without a number; under the heading one line, 13 px ink3. Its places carry their whole suggestion, not one line | the same |

**What is left** counts the order that was chosen: the line under the title, `All caught up`, and the stages. In "Everything" each text and each section
counts as one, with its minutes. The table of the members and its lines count the path in both, so that the numbers of two members mean the same. Topics, papers
and "How to read" are counted in their folds; a place of "How to read" is never New, and a tick there does not change the
day in "Last read". The button goes on at the item that was left, also in a topic, and is not there when that is read and the
path too. When a stage before it has got something new since, it leads there first ([progress.md](progress.md#where-the-button-leads)).

**Choosing the other order** draws the list anew in its place: nothing above the first stage moves, the place that was left stays where it is, and the
keyboard stays on the choice.

**Nothing moves when something is ticked.** The list is drawn once for each visit. After that `update()` changes
words, colours and ticks where they stand: counts have columns of their own with tabular figures, a mark that goes is
only hidden (`visibility`), the dots of the others have their places from the beginning, and the state of saving has a
line of its own under the heading. A stage that is finished stays open until the next visit.

**`#catchup/<group>`** opens the list with that stage, topic or part of "How to read" (`way-<tab>`) unfolded, its head under
the header of the page. The last step of a tab's chapter in the site guide can lead there.

## A text

720 px wide. Above it one link back to the list. The seven lines of Context stand in two columns, label (136 px, ink3)
and sentence; on a phone the label stands over the sentence. The part an item asks for has a line of 2 px in the
accent at its left edge, from the first word to the last.

**While it comes.** The text before stays for half a second. Only then "Loading" stands in its place, so a text that comes at once
does not flash. A text that is opened again stands at its line in the first frame that is painted; there is no jump from the top.

## The guide

| | From 900 px | Below 900 px |
|---|---|---|
| Where | at the right under the header, 300 px, a hairline at its left | at the bottom, 68 px and the room for the home indicator |
| What the page does | makes room at the right; its left edge stays where it was | makes room at the bottom |
| What it shows | link to the list and cross · stage and count · title 17/23 · one line · main button 32 px · Previous and Skip · part to read · in detail (sections with their ticks) · questions to check · where this goes deeper · the items of the stage | title and stage (or the message about saving), main button 34 px |
| More | it scrolls by itself when it is longer than the window | a press on the words, or on the handle, opens it upwards: at most the window less 80 px, main button 40 px, rows 44 px. The page behind stands still; a press outside, a pull down or Esc closes it |

The main button keeps its place from item to item, so one can go on without looking for it: on the computer the line
above it has room for two lines, on the phone the bar has a fixed height.

| State | Main button | Beside it |
|---|---|---|
| in the item's text, not read, or read in an older version | Read, next (Done, next where nothing is read: a video, a place on the site, a set-up) | Previous · Skip |
| in the item's text, read | Next | Previous |
| in a section in detail, opened by hand while its item is not read | Read, back: ticks the section and leads to the line of the item | Back, without a tick |
| in a section, its item read, or in "Everything" | Read, next: the next section, then on from the item | Previous · Skip |
| wherever a link has led, also a source or a longer text | Back to Catch up (Back on the low bar) | Previous · Read, next |
| no answer from the server | the same | the one line says that it is saved on this device |

Beside a section the small line says which one it is and of what: `In detail 1 / 2 · The first profile`. The count at its right is that of the row one is in, so in
"Everything" it runs on from section to section. An answer that was opened stays open while the guide is drawn anew. A source in the text on the page is a jump to its
heading; one in another text opens it, and the main button is the way back.

Beside a paper the guide is headed `Papers:` and the topic, and goes on from paper to paper.

Beside a place of "How to read" it is headed `How to read:` and the tab. The low bar shows the whole suggestion there, as
high as its words need (three or four lines), because the suggestion is what one is there for; everywhere else it holds
the title and the stage only.

With the team chat open beside the page (from 1100 px) the guide gives it the room.

## What did not come

"Couldn't load this." and the button **Try again** (`load.js` of the design system) stand where the list or the text would be.
Beside a text the guide stays, so one can go on to another item. The page asks again by itself when the connection is back. A sign-in page or
an error in place of the list counts as not loaded: an empty list would say "All caught up". On a Korean page a Korean text that
did not come is not shown in English; one that does not exist is.

## Motion

The chevrons turn in 150 ms and the sheet of the phone comes up in 280 ms. With reduced motion none of them does. Going to
a part of the text is a soft scroll; coming back to a line is at once.

## Scrolling

`still.js`, `sheet.js` and `tokens.css` of the design system hold here too: the window does not spring, the guide is a
scroll area with `overscroll-behavior:none`, and `lockPage()` holds the page behind the open sheet. In the installed
app tell the strip with the clock that the sheet dims the page: `paintStatusBar({ dims: DIMS +
",.cu-scrim:not([hidden])" })`.
