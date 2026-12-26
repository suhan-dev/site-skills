# Decisions, the measurement, and the errors on the way

Each row: what was there before, what is there now, and why. "Source" names the commit of the source repository. *(inferred)*: the
reason is read from the code, nobody wrote it down.

The owner's words were short: both sites take too long to open, the calendar above all; the calendar's own screen first, its events
after it; not all tabs at once; the order by what is being looked at.

## The first screen

| Before | After | Why | Source |
|---|---|---|---|
| `app.js` imported every tab, the chat, the bell and the guide: 42 scripts, 314 KB packed, found over four rounds | Only the calendar is imported. A tab's code comes when it is opened or when the pointer reaches its name: 15 scripts, 95 KB | Each round is a round trip before the first line of the calendar runs, and most visits look at one tab | e20b4a0, a7f513b, 954f596 |
| 16 style sheets and a font's sheet from another server held up the first paint: 64 KB | 8 sheets, 38 KB. The others have `media="not all"`, the font's comes as `print` and is switched on when it is there | The first paint waits for every sheet in the `<head>`, also for those of tabs that nobody opened | e20b4a0, 1d41192 |
| A tab was drawn when its code was there | It waits for its styles, too, but 5 s at the longest | Without the sheet the tab jumps when it comes; with a line that hangs, a tab without its styles is better than none | e20b4a0, cab3813 |
| The scripts of the first screen were found one after the other | `modulepreload` for each of them, and a test that compares the list with the imports | One round instead of four. Written by hand, the list is wrong after the next feature | e20b4a0 |
| `app.js` waited for `team.json`, on a first visit also for `/api/me`, before it drew anything | Team and build stand in the page; the empty week is drawn at once; the member is asked for when something needs one | The grid needs neither | a7f513b |
| The events were asked for when all scripts had run | The `<head>` asks for the member, the events and the status while the scripts are on their way | The answer of Google takes longest, so its question goes first | a7f513b |
| "Nothing scheduled" while the answer was on its way | Empty lines that keep the list's room; the phone's line over the grid keeps its height | Not known is not empty, and the grid must stay where it is | a7f513b |

## What follows

| Before | After | Why | Source |
|---|---|---|---|
| Chat, bell, notices and guide were part of the start | They follow once the open page stands, 2.5 s at the latest, one after the other in idle moments | Nobody needs them in the first second; the limit is there so that a calendar without an answer does not keep the chat away | 954f596 |
| A button did nothing until its part was there | The press is caught, the part loaded, and the press carried out | A press that is lost looks like a broken button | 954f596 |
| The polls would have followed, too | They stay with the calendar | Their card stands beside the grid: coming later it would move the page | 954f596 |
| Catch up and its data (99 KB packed) came at every start, for a dot in the header and for the reading bar | The dot's question lives in the settings' file. Catch up comes at the start only for whoever is in the middle of reading, or whose ticks wait to be sent | A flag in the browser says so and costs nothing to look at | 976bbad |

## Long texts

| Before | After | Why | Source |
|---|---|---|---|
| One file with every report, one with every chapter, 2 MB each in the second language | Lists without texts, and a file for each text | One is read at a time | 697ad41 |
| Markdown, numbering and formulas were found one inside the other | The tab asks for them together with its own code | Each one found inside another costs a round | 697ad41 |
| The next text replaced the old one when it came, and until then nothing happened | The old one stays and turns paler after 0.3 s | A press must be seen to work | 697ad41 |

## Files that stay

| Before | After | Why | Source |
|---|---|---|---|
| Every opening asked the server for every file, only to hear that nothing had changed | A mark of the content in every address, and `immutable` for a year | A later opening asks for the page, the member and the data. A deploy costs the files that it changed | 1e73be1 |
| A second site on the same base answers with the whole page out of a service worker | Not here | Such a worker also hands the page out after the sign-in has ended, and it can't be tried without a browser that is signed in. The one question for the page stays | 1e73be1 |
| (a mark could be trusted as it stands in the address) | The server compares the mark with the file before it lets it stay | During a deploy a file of the other version could be kept under the wrong mark, for a year, on one computer | 1e73be1 |
| Import maps held three.js only | One map for all modules, made by the build | Modules import each other by plain names. Without the map every file would have to be rewritten, or only `app.js` would have a mark | 1e73be1 |
| An open page that was older than the site showed a tab that never came | It looks which version is live and starts again with it, once, unless something is half written | Old code asks for files that the new version no longer has | 1e73be1 |

## Changed for this library

- `later()` writes the reason into the console when a tab does not come. In the source a mistake in a tab's code looked exactly
  like a lost connection. Found while the demo was put together: the log's tab said "Couldn't load this." because two skills bring an
  `md.js`, and the wrong one had been copied last.
- `follow()` is one function here; in the source it is written out in `app.js`.
- The head start works the dates out in the team's own time zone (`Intl`) instead of with a fixed offset from UTC *(so that it also holds
  in a zone with summer time)*.
- `mark_files()` takes every page in `dist/`, and leaves out whatever an import map reaches through a prefix, instead of naming the files.
- `loading.py` as a look at the costs is new. The second site has a program for the same purpose; this one was written for this skill.
- The calendar's `api(path, { boot: true })` asks `window.siteEarly`, so the calendar works without this skill as before.

## Measured

`node assets/demo/test-page.mjs --measure`: the demo site as it was (every tab imported, all styles in front, team and member asked for
first) and as it is, in Chromium (headless, 390 × 844) with a slowed-down line and processor. The API answers after 300 ms. The middle one of
five openings, in milliseconds from the start of the opening. "Next visit": files are in the browser's cache, but the calendar's copy of
last time is taken away, so that only the loading is compared.

| Line | Visit | | First paint | The week's grid | Its events | Files asked for until then |
|---|---|---|---:|---:|---:|---:|
| Slow phone: 150 ms, 1.6 Mbit/s, processor 4 times slower | first | as it was | 740 | 2548 | 2892 | 45 |
| | | as it is | 560 | 1045 | 1185 | 25 |
| | next | as it was | 588 | 2220 | 2571 | 45 |
| | | as it is | 424 | 525 | 643 | 1 |
| Phone: 60 ms, 10 Mbit/s, 2 times slower | first | as it was | 272 | 1127 | 1446 | 45 |
| | | as it is | 196 | 355 | 616 | 25 |
| | next | as it was | 244 | 1083 | 1400 | 45 |
| | | as it is | 184 | 225 | 448 | 1 |

The first paint of the old way is the empty frame of the page: the header without a calendar. What a member waits for is the grid.
25 files on the first visit: the page, 14 scripts, and all ten style sheets, of which six are fetched last.

The sizes in the first table are those of the source site, counted from its files; it was not measured in a browser.
