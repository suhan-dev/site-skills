# The method, step by step

How a site that has grown for weeks gets its first screen back to a blink, what each part does, and where it goes wrong.
The code is in `assets/`; [decisions.md](decisions.md) has what was there before and why it changed.

## Why such a site is slow

Look for these six before you change anything. Each one is harmless on its own and on the developer's own computer.

1. **One app script imports every tab**, and each tab its helpers. A browser finds the files round by round: `app.js`, then what it
   imports, then what those import. Five rounds are five round trips, before a single line of the calendar runs.
2. **Every style sheet stands in the `<head>`.** The first paint waits for all of them, also for the ones of tabs that nobody opened.
   A font's style sheet from another server adds a connection to that server.
3. **The app script waits** (`await fetch("/data/team.json")`, `await fetch("/api/me")`) before it draws anything, although the
   grid of a week needs neither.
4. **The question whose answer takes longest is asked last.** The calendar's events come from Google, and they are asked for only
   when all the scripts have come and run.
5. **Every later opening asks for every file again** (`Cache-Control: max-age=0, must-revalidate`), only to hear that nothing changed.
   That is 40 questions.
6. **Something large is read for something small**: the whole study order for a dot in the header.

## Look first

```bash
python3 build.py && python3 tools/loading.py dist
```

It counts what stands before the first screen and in how many rounds it is found, and estimates the time on three lines. Keep the
output: it is the "before" of the pull request.

## 1. The tabs' code comes when they are opened

`later()` in `later.js` makes a tab out of three things: how to make it (`import()`), its style sheets, and where it stands.

```js
const refs = later({ styles: ["doc", "papers"], open: () => active === "refs", pane: () => $("#pane-refs"),
  make: async () => (await import("./refs.js")).createRefs({ team }) });
refs.show("papers", id);   // the router calls it as before
```

- `show()` loads the tab the first time. While it is on its way, another address may be opened: only the last one is drawn, and only
  while its tab is still open.
- `warm()` loads it without showing it. The example does so when the pointer reaches the tab's name: by the press the code is
  there.
- What two tabs share (`md.js`, KaTeX) needs nothing special: a module is loaded once, whoever asks first.
- A tab whose code needs who is signed in waits for that inside `make`, not outside: `const [m] = await Promise.all([import("./catchup.js"), known])`.

Check afterwards that nothing leads back: one `import { small } from "./refs.js"` at the top of a shared file brings the whole tab into
the first screen. `test-loading.mjs` fails then. Move the small thing into a file of its own (the source moved the question "is there
something new to read?", which the header's dot needs, out of the tab and into the file that keeps the member's settings; in this library it is
`catchup-dot.js` of [catch-up](../../catch-up/SKILL.md), with `catchupNew()` for the dot and `catchupBusy()` for "load it at once").

## 2. The tabs' styles wait too

```html
<link rel="stylesheet" href="/css/papers.css" media="not all">
```

The browser fetches such a sheet last and holds nothing up for it. `look("papers")`, called by `later()`, sets `media="all"`. Three
things to keep:

- **The order of the lines stays.** The cascade goes by the place in the document and not by the time of loading, so a tab looks the
  same whether it was opened first or last. Don't add sheets with a script at the end of the `<head>`.
- **The tab waits for its sheet**, 5 s at the longest. A tab that is drawn before its styles jumps when they come.
- **What the header or the first screen needs stays at the front**: the chat's sheet, for example, because its button and its dot are in
  the header.

The font: `media="print" onload="this.media='all'"`. The text stands in the system's font until it is there.

## 3. The first screen's own files come in one go

One `<link rel="modulepreload">` for each script that `app.js` needs, straight or through others. Then the browser asks for all of
them at once instead of round after round. Don't write the list by hand:

```bash
python3 tools/loading.py dist --list
```

`test-loading.mjs` compares the list with the imports. A file too many costs bytes before the first screen, a file too few a round.

## 4. The grid before any answer

- `in_page()` puts the team and the build into `index.html`, as JSON in a `<script type="application/json">`. `<` is written as
  `\u003c`, so no name can end the script. The page is behind the sign-in like every other file.
- `app.js` makes the calendar and draws it at once. Nothing of it waits for `/api/me`: the member is asked for by a function (`me()`)
  when somebody presses something.
- **Not known is not empty.** While nothing has answered, the list beside the grid keeps its room with empty lines (`.up-wait`), and
  does not say "Nothing scheduled". On a phone the line over the grid keeps its height. Nothing offers "Try again" yet.
- With a copy of last time (`shared-google-calendar` keeps one) the events stand there at once, too, marked with their age.

What depends on the member and can't be guessed (progress, windows that show once) waits for the answer. Drawing it from memory shows
one member's things to the next one on a shared computer.

## 5. The slowest question first

The script of `head-start.html` stands first in the `<head>`, right after the title, and asks for the member, the events and the calendar's status before the first
module has arrived. `window.siteEarly(path)` hands an answer over, **once**; `api(path, { boot: true })` in the calendar uses it.

- The address must be the same to the letter. The script works the dates out in the team's time zone as `calendar.js` does;
  45 and 125 are its `BACK` and `AHEAD`. If they differ, nothing breaks, but the question is asked twice: look at the Network panel.
- Before `still.js` of the design system: a script that is a file stops the page until it has arrived, and the question would wait with it.
- Only for the address that opens the calendar. `#refs` asks for the member alone.
- Answers older than 15 s (a tab that was restored and started late) and failed ones are asked for again.

## 6. The rest follows

```js
follow(route(), [() => { askCal(); }, chat, bell, guide]);
```

`follow()` waits until the open page stands, 2.5 s at the longest, then calls the rest one after the other, each in an idle moment.

- `part()` makes a function that loads such a thing once and gives a promise of it. `chat.now` is the thing itself or `null`: for code
  that has something to say only if the chat is there.
- **A press before it is there is not lost.** `pressed("#chat-btn", chat)` catches it, loads the chat now and presses again.
- What stands on the first screen does not belong here: the poll's card beside the calendar would push the page down when it comes.
- A part that ran before the page's `load` event and now runs after it: check `document.readyState`, and count times from
  `performance.timeOrigin`, not from its own start.
- For whoever is in the middle of reading (a reading bar that goes along on every tab), load that part early. A flag in the
  browser says so; it costs nothing to look.

## 7. Files stay in the browser

`mark_files()` runs last in the build. It hashes every script and style sheet and writes the mark into every address: in the page
itself (`/css/tokens.css?h=935a8336776c`), and for modules in an **import map**, so that `import "./util.js"` inside another module
gets the marked address as well, without a bundler and without a change in any file.

`markedFile()` on the server compares the mark with the file it hands out. Only when they agree it answers with
`Cache-Control: private, max-age=31536000, immutable`. Then a later opening asks for the page, the member and the data, and nothing
else, and a deploy costs only the files that it changed.

- **Compare on the server, don't trust the address.** While a deploy spreads, a page of one version may meet a file of the other. Kept
  for a year under the wrong mark, that is a site that is broken on one computer only, and no reload mends it.
- `private`: the files stand behind the sign-in, so no cache between the server and the browser may hold them.
- Only scripts and styles. Pages, `/data/*` and the API are asked for every time: the page is also the sign-in check.
- The import map must stand before the first module and the first `modulepreload`.
- A folder that is reached through a prefix in the import map (`"three/addons/"`) keeps its plain addresses: with a second,
  marked address each file would be loaded twice.
- A browser without import maps asks as before. It loses the gain, not the site.

## 8. An open page that is older than the site

With code that comes later, a page opened yesterday can ask for a file that today's version no longer has. `later()` then calls `renew()`
(`fresh.js` of `team-site-setup`): it looks which version is live, and if it is another one, the page starts again, once, on the same
address. Not while a window is open or something is half written. If the same version is live, it was the connection, and the tab says
"Couldn't load this." with **Try again**.

A mistake in a tab's code ends in the same place, because a module that can't be read is a module that did not come. `later()`
writes the error into the console: look there before you look at the network.

## One text, one file

A tab of reports or chapters needs a list and one text. If the build writes all the texts into the list, opening one report waits for
every other one too: 2 MB in the source, for a text of 60 KB. `team-reports` and `lecture-notes-reader` therefore write `{id}.json` for
each text and a list without texts; `textsOf()` of `load.js` asks for the one that is opened.

- **Ask at once for what the address names.** `#reports/2026-03-09_cooling-rod` says which text it will be, so its question goes out
  beside the one for the list, not after it.
- **The text before stays** until the next is there, and turns paler after 0.3 s (`meanwhile()`). An empty page or "Loading" would jump.
- **What is read is what is drawn.** While the next text is on its way the old one can be scrolled: keep places, counts and links under
  the id of the text on the screen.
- **Files that need each other come together.** Under a long text lie a Markdown reader, a formula typesetter and the code that
  numbers sections. Found one inside the other they cost a round each: let `make` of the tab ask for all of them side by side
  (`words()` in `app.example.js`).
- `test-loading.mjs` fails when a list holds texts again.

Measured in the source with a phone line (60 ms, 10 Mbit/s) and a processor four times slower, one opening each, from the address to the
page standing still, in seconds:

| Opened by its address | first visit, before | after | second visit, before | after |
|---|---:|---:|---:|---:|
| a long report | 2.8 | 1.8 | 2.4 | 1.5 |
| a short report | 2.7 | 1.5 | 2.2 | 1.1 |
| the first chapter | 3.9 | 2.7 | 3.2 | 2.5 |
| a long chapter | 4.4 | 3.7 | 4.4 | 3.1 |

Tabs that were not changed differed by 0.2 to 0.4 s from one opening to the next. What is left of a long chapter is the drawing of its
formulas, about 1.5 s on that slow processor.

## With a service worker that keeps the files

A site can go one step further and let the service worker answer with the page itself, so a later opening waits for nothing at all. The
source site left that out: such a worker also hands the page out after the sign-in has ended, and it is hard to try without a
browser that is signed in. A second site on the same base has it. What it needed there:

- The worker answers from what it holds and asks which version is live **behind** the answer (`waitUntil`), never in front of it.
- After a deploy it copies from the old store what has the same hash and fetches only the rest.
- Sign out and every 401 empty the whole store, also when the 401 comes from the question behind the answer.
- A tab that is opened for the first time after a new version took over starts the page again, so an old page never runs a new part.

## Pitfalls

| What goes wrong | What to do |
|---|---|
| The list beside the calendar says "Nothing scheduled" while nothing is known yet | Not known is not empty (step 4) |
| A press on a button whose part is still on its way does nothing; or the part draws the button anew, and the press goes to one that is gone | `pressed()` catches the press and looks the button up again before it presses |
| A small helper that lives in a tab's file is imported by the header, and with it the whole tab | A file of its own for it (step 1); `test-loading.mjs` finds it |
| A test puts an event at "today, 02:00", and it stands in yesterday's column | The calendar's day begins at `DAY_START_HOUR`: take the day of a test event from that |
| Two requests of a Pages Function share one promise (a Google token that both wait for): a Worker may hang on the answer that belongs to another request | Share the finished value, never the promise |
| A tab of another skill fails with "does not provide an export named …" | Two skills bring a file of the same name (`md.js`). Take the one that serves the whole site: `references-library` has it |

## What nobody has tried

The source site was counted and tested without a browser; the measurements in [decisions.md](decisions.md#measured) are of this skill's
demo, in Chromium with a slowed-down line. A real phone, Safari and Firefox are still to be looked at: open each tab by its address, once
with an empty cache and once again, and turn the network off and on while a tab loads.
