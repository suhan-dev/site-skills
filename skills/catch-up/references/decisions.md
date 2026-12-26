# Catch up: decisions

Two lists. First what went wrong or was missing on the source site, and what stands there now, with the commit in the private
source repository. Then the choices that the skill was built on. A reason that the source does not state is marked
*(inferred)*.

## Errors met, and how they were fixed

### A tick waited for the server (6c42c00)

- **Before:** a tick was a request of its own. Without an answer it was not kept.
- **After:** a tick is written in the browser first and shows at once. What waits goes out together, 2 s after the last one, or when the
  page is hidden or closed, and again after a failure. Of two changes the later one stays.
- **Why:** the comment in the source says it: a tick is never lost and costs next to nothing.

### Everybody's ticks were read for each look at the others (e00bf9a)

- **Before:** the server had one table with all ticks, and an answer was the whole table. So the page asked only when it was opened, and
  when one came back to it after 5 minutes.
- **After:** a second table with one row for each member holds a number that grows with every change. A question reads these rows alone,
  and the ticks of a member only when that number has moved. So the page can ask every 30 s, and everybody's ticks are there
  within half a minute (2f5567b).
- **Why:** rows read are what the free plan counts. The cost of a day is in [progress.md](progress.md).

### The page moved under the finger (2f5567b)

- **Before:** after each tick the list was drawn anew.
- **After:** it is drawn once for each visit, and then only words, colours and ticks change in their places. The way back leads to the same
  line, also in the other language, and a second device goes on where the first one was.
- **Why** *(inferred)*: one ticks several items in a row, and a row that moves takes the next press.

### A second request made everybody read again (6c0c72d)

- **Before:** a body that arrived twice (an answer that got lost, a page hidden while another request was on its way) moved the member's
  number twice. Every open page then fetched all rows of that member again, for nothing.
- **After:** the number moves only when a row really changes.

### A late answer took a tick back (6c0c72d)

- **Before:** an answer was taken when it arrived. One that had been asked for earlier and came later put back an older state.
- **After:** the browser remembers when it asked for the newest answer it has taken, and leaves an earlier one aside.

### A server that refused was asked every 5 s (6c0c72d)

- **Before:** an answer that did not come left the page as if it had not asked yet, and it looked every 5 s whether to ask: 120 questions
  in ten minutes in place of 20. Each of them counts for the free plan, on the day on which it may be used up already.
- **After:** after 5 s, 30 s, then every 5 min, and at once when the browser says that the connection is back.

### A database that was put back stayed empty (6c0c72d)

- **Before:** after a restore the ticks of the time between were gone, though every browser still had its own.
- **After:** each answer carries everybody's number. A browser whose own number is lower than it was, or whose rows are missing from a
  whole answer, sends its ticks again.
- **In this skill:** the check that goes with it empties the table and lets another member tick first. Then the numbers have already
  passed the old one, and only one's own number shows the loss.

### A change of the other device in the same moment was skipped (bdb1f76)

- **Before:** the answer to a tick leaves out one's own rows, since the page has them. The change was written first and the news was read after it.
  When the phone wrote something between the two, the laptop's answer carried the new number without the phone's row, and the laptop never
  asked for it again.
- **After:** one's own rows are left out only when no other change of the member has come in between.
- **In this skill** the change and everybody's numbers are one transaction (`batch`), so nothing can fall between them.

### Somebody else had signed in, and nothing was said (6c0c72d)

- **Before:** after a change of account in one browser the ticks of the first member waited in silence.
- **After:** the page says that they are saved on this device only. They go when their owner is back, never under another name.

### Half of the first phone screen was the table (27ecdfb)

- **Before:** on phones the table of the members took half of the first screen, and the path began below it.
- **After:** a line for each member, name and `5 / 7`; a press unfolds the table. A computer keeps it as it was.
- **Why:** the commit's own rule: what one looks for comes first.

### The path taught the research, and nobody the site's other tabs (806f227)

- **Before:** the path and the topics only. Where to begin among hundreds of paper notes, or in the log, was written nowhere.
- **After:** "How to read": a part for each tab that the path does not teach, with a few places in a good order, what may be skipped, and a link to the
  exact place. It opens in the same guide. The build refuses a tab without its part.
- **Why:** the team asked for suggestions beside the main way, to be read at ease. So they count for themselves only; in what is left or in
  the members' table they would be homework *(inferred)*.
- **In this skill** the parts stand in `catchup.json` under `"ways"`, between the path and the topics on every width. The source has a file of
  its own and a second column beside the path.

### What did not come stayed away until a reload (c7ce987)

- **Before:** after one lost connection the tabs said "No logs" or "No matching papers", and Catch up said that it could not be loaded, with
  no way to ask again.
- **After:** the place says "Couldn't load this." with **Try again**, the same on every tab. A failed question is forgotten, so opening the tab
  again, the button, or the connection coming back asks once more. A sign-in page or an error in place of the data counts as failed.
- **In this skill** a Korean text that did not come is not replaced by the English one. That is a decision of this library: the reader
  would take the translation for missing.

### A page jumped from its top to its line (b777ff2)

- **Before:** a text was painted at its top and then moved to the line that was left.
- **After:** it is put at its line before the first frame is painted.

### Two folders of notes for one team (this library)

- **Before:** `catch-up` had its notes in `research/notes/`, `references-library` in `references/notes/`, and the papers of a topic were typed once
  more into `catchup.json`, with title, names and year.
- **After:** all read `references/notes/` and `notes.csv`. A topic names a topic of the CSV and holds all its notes; the head of the note
  says the rest.
- **Why:** a paper would have been written down three times. With one id everywhere, a paper that is ticked here shows its tick in the list of
  References.

### The Korean word for a member (2f3c229)

- **Before:** 구성원. **After:** 팀원, one word on every page.

## Choices

| Decision | Instead of | Why |
|---|---|---|
| One page holds every piece of research, on a short path, in a topic or among its papers | A reading list for beginners only | A list of selected texts leaves the rest unread and is out of date after the next report. With a place for everything, the build can refuse what has none. |
| Seven fixed lines of context in every note and report | A free summary | Fixed lines can be checked, compared and skimmed; a missing reason shows as "not stated" instead of being guessed. |
| The papers of a topic in a fold of their own, by year, counted apart | Papers between the reports, in the minutes that are left | A hundred papers would make every topic look endless. Whoever wants them finds all of them, in the order in which they came. |
| What is left counts the path only | The topics and "How to read" too | The path is what everybody reads. "All caught up" has to be within reach. |
| "Done, next" where nothing is read | "Read, next" everywhere | A video or a set-up is not read, and a button that says so is not believed. |
| A story for each topic, told in order of time | A table of papers | People follow a question better than a list. It also shows where our own work enters. |
| Reading on the site, with a guide that stays | A checklist that links away | Every link away is a place where somebody stops. The guide knows the way back. |
| The way back goes to the line, kept as heading, block and fraction | A scroll position in pixels | Pixels are wrong after a change of language, of the window or when a picture arrives late. In the same window the fraction gives the same pixel. |
| Another device gets the item and the heading, by its English words | The line itself, or the number of the heading | A line means nothing on another screen, and a number is wrong as soon as a section is added. |
| A link in a text never moves the guide; an item's own address does | The guide follows whatever is open | Following a reference is a detour, and one wants to come back from it. |
| A report opened "in detail" keeps the item's guide and turns its main button into the way back | A back link at the top of the report | One is at the end of a long report when one needs it, and the button is where it always is. |
| Ticks stand in the browser first and are sent later, together | A request for each tick, with an error when it fails | Reading happens on trains. A tick that shows at once and is never lost needs no error message, only a quiet line. |
| The later change stays, by the server's clock, and a tick that is taken back is kept as a row | The last request to arrive stays; the row is deleted | A phone that comes back online after hours must not undo what was changed on the laptop since. |
| A number for each member that grows with every change, across all members | Asking for ticks later than a time | A tick made offline at 9:00 that arrives at 11:00 would never reach the pages that had already asked at 10:00. |
| An answer holds all rows of a member who changed something | Only the rows that changed | No second number and no index for each tick, and nothing can be missed. It costs more rows read, too many from four or five members on ([progress.md](progress.md)). |
| The server knows the list of items and refuses other names | Taking every name | The table can't fill up with anything, and an item that is gone does not wait in a browser for ever. |
| The question every 30 s reads one row for each member | Reading all ticks each time, or a line that stays open | It costs next to nothing, so it can run all day on the free plan. Pages Functions keep no connection open. |
| The last state is kept in the browser | Reading everything at each opening | The list is there at once, also without a connection, and opening the site costs as little as the question. |
| The list is drawn once for each visit and then only updated in place | Drawing it again after each tick | The row under the finger must not move, and the finished stage must not fold away while one looks at it. |
| `New` ends after two looks at the list, `Updated` when the new version is read | A mark that stays until everything is read | A mark on everything says nothing. A changed conclusion matters to those who know the old one. |
| New is counted at the closed fold as well | A mark at the item only | The dot on the icon leads to a list of closed folds; without the count one has to open them all. |
| Counts only, own row first, then the order of the team file | Percent, bars, points, a ranking | It is there to see where the others are and what to talk about, not who is ahead. |
| Nobody is notified | A push when somebody has read something | Reading is not news. |
| Minutes are counted from the words | Estimated by the author | Guesses are always too low, and nobody corrects them when the text grows. |
| Items have ids of their own, kept in a list and never used again | Ids made from the file name | A file can be renamed; the ticks must not be lost, and an old tick must not count for another text. |
| A paper's id is `note-` and the name of its file | An id written by hand for each paper | There can be hundreds, and three skills name the note by its file. So a note is never renamed; the list of ids refuses it when somebody does. |
| "How to read" uses the list, the guide and the ticks that are there | A page of help texts | The help is needed on the tab itself, and the guide stands beside every tab *(inferred)*. |
| The build says one sentence for each problem | A list of codes | The person who reads it is about to write a text, not to debug a script. |
