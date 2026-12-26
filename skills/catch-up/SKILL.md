---
name: catch-up
description: Add Catch up to a team site - all of its research in an order somebody can follow, the essentials or everything, by stage, topic and paper, with questions to check. Members tick off what they read, also offline, progress is shared in D1, and a guide leads back to the line that was left.
---

# Catch up

One page, opened from the book icon in the header, that holds every piece of the project's research in an order
somebody can follow: a short path for everybody, and behind it each topic with its story, the team's own reports and
all its papers by year. The reader chooses between two orders over the same ticks: **Essentials**, the path, and **Everything**, each text at its place in one line
of thought, followed by the further sections of its report. Questions to check stand under each text, with an answer and the place that explains it. Between path and topics stands **How to read**: a few suggestions on where to begin in the site's other
tabs. Every note says in seven lines who did it, against which problem, what they tried and why, and what came next. A
guide stays beside the text, ticks it off with **Read, next**, and leads back from a full report to the line that was
left. Everybody sees how far the others are.

| The list | A text and the guide | On a phone |
|---|---|---|
| ![the list](screenshots/list-1440-light.png) | ![a text with the guide](screenshots/text-1440-light.png) | ![a line for each member](screenshots/list-390-dark.png) |

More: [Everything, with a study unfolded](screenshots/everything-1440-dark.png) · [the same choice on a phone](screenshots/everything-390-light.png) ·
[sections and questions of a study on a phone](screenshots/inside-390-dark.png) · [a topic with its papers](screenshots/topic-1440-dark.png) · [How to read](screenshots/ways-1440-light.png) ·
[the same in the low bar of a phone](screenshots/ways-390-light.png) · [a section in detail, with the way back](screenshots/detail-1440-dark.png) ·
[the guide opened on a phone, Korean](screenshots/text-ko-390-dark.png).

The name of the page is **Catch up** / **연구 따라잡기**, everywhere. It is not the guide that explains the site itself
(`first-visit-spotlight-guide`, "Site guide"); a chapter of that one can end with a button that leads to a reading suggestion here.

## When to use / when not to

- Use when a team's research has grown past what a new member, or an old one after two weeks away, can find their way
  into: notes, reports and papers as Markdown files in the repository.
- Use with `references-library` when the team keeps notes on papers: both read the same notes
  ([One notes folder](#one-notes-folder-three-skills)). Without it Catch up works too, with reports and stories alone.
- Use on a site behind `google-signin-team-gate`: whose tick it is comes from the session.
- Use when the texts are, or can be, written in two languages. As shipped they are English and Korean (`X.md`, `X.ko.md`);
  another second language takes Korean's place in `catchup-strings.js` and in `LABELS` of `build_catchup.py`.
- Not a course with grades: there is no score, no percent, no deadline and no ranking, on purpose.
- Not for a handful of documents. A list of links does that.
- Not for public sites: progress is visible to every signed-in member.
- Members who study here ask an assistant about what they read: **`study-with-an-assistant`** reads the same list and lets it answer right.

## What you get

| Path in `assets/` | What it is |
|---|---|
| `lib/catchup.js` | D1: the tables `progress` and `progress_last` (made on first use), the rule that the later change stays, reading only what is new. Needs `store.js`, `api.js`, `meter.js` and `site.js` from [cloudflare-free-plan/assets/lib](../cloudflare-free-plan/assets/lib) beside it |
| `functions/api/catchup.js` | `GET` (everything, or `?since=`) and `POST` (a body of changes, may arrive twice) at `/api/catchup` |
| `site/js/ticks.js` | the queue in the browser and all sending: 2 s after the last tick, on hide and close, again after a failure; the question every 30 s; answers in the wrong order; a database that was put back; where everybody is. Draws nothing |
| `site/js/catchup.js` | the page: what is left, the choice of the order, one button, progress by member, the stages with their sections and questions, How to read, the topics and their papers; the text of an item; the addresses; "Try again" for what did not come |
| `site/js/catchup-guide.js` | the guide: a column at the right from 900 px, a bar at the bottom below that |
| `site/js/catchup-text.js`, `catchup-place.js` | one text on the page, the part to read, and the reader's line: kept, and found again |
| `site/js/catchup-data.js` | the two orders, what comes next, what is left, the place for other devices, the addresses (no page, no network) |
| `site/js/catchup-dot.js` | what the header needs on every page, also when the rest is loaded only when it is opened: `catchupNew()` for the dot, `catchupBusy()`; the rule for New and the names of the kept things |
| `site/js/catchup-strings.js` | every word in English and Korean, added to the design system's `i18n.js` |
| `site/css/catchup.css` | all styles, on the design system's tokens |
| `build_catchup.py` | the list and the texts → `dist/data/catchup.json`, `dist/data/catchup-ids.json` (what the server lets a member tick), `dist/data/catchup-new.json` (for the dot), `dist/repo/research/…`, `dist/repo/references/notes/…`; `--check`, `--tabs`, `--ids`; `mark_ticks()` for References |
| `research/` | templates: the list with a topic and a part of How to read, the ids, the line of thought (`_chain.md`, not shown), a report of one's own and a story, English and Korean. The template of a paper note is `references/notes/_template.md` of `references-library` |
| `tools/test-catchup.mjs` | 156 checks: the two orders and the place, the server on an in-memory D1, two devices, offline, answers that get lost or overtake each other, a database that was put back, wrong clocks, the cost of a day (Node 22.13+, about 10 s) |
| `tools/test_catchup.py` | 93 checks of the build and of every sentence `--check` can say |
| `demo/` | a whole invented project, "Heat flow in a rod": three stages and one that only Everything has, sections in detail (one optional), questions with their sources, two topics with four papers, two parts of How to read, English and Korean, with a server inside the page; `demo/test-page.mjs`, 65 checks in a browser |

## Steps

1. Have the base in place: `team-site-setup` (Pages project, `build.py`, the `DB` binding), `team-site-design-system`
   (tokens, components, `doc.css`, `i18n.js`, `load.js`, `sheet.js`, `still.js`, the header), `google-signin-team-gate`
   (`context.data.user.member`; it also refuses writes from another origin), and `md.js` with its libraries from
   `lecture-notes-reader` or `references-library` (`fetch-vendor.sh` downloads marked and KaTeX; never commit them).
2. Copy `assets/lib/catchup.js` → `lib/`, `assets/functions/api/catchup.js` → `functions/api/`, `assets/tools/*` →
   `tools/`, `assets/site/js/*` → `site/js/`, `assets/site/css/catchup.css` → `site/css/` (linked after `doc.css`),
   `assets/build_catchup.py` beside `build.py`, and `assets/research/*` → `research/`. Copy `lib/store.js`, `lib/api.js`, `lib/meter.js` and
   `lib/site.js` from `cloudflare-free-plan` unless the site has them, and fill `{{SITE_ORIGIN}}` in `site.js`.
3. Wire the build:

   ```python
   from build_catchup import catchup, catchup_ids, catchup_new, copy_texts, check_catchup, mark_ticks
   STEPS |= {"catchup": catchup, "catchup-ids": catchup_ids, "catchup-new": catchup_new}
   # in main(), after the steps:   copy_texts(DIST / "repo")
   # in check():                   for p in check_catchup(tabs=["refs", "records"]): print("✗ " + p)  … and exit 1 if there was one
   # with references-library:      def refs_marked(): rf = refs(); mark_ticks(note_list(rf)); return rf      STEPS["refs"] = refs_marked
   ```

   `tabs` are the tabs that need their part of How to read: those that hold more than one sees at a glance.

   Without `data/catchup-ids.json` the server answers 503 and every tick waits in its browser.

4. Put the book icon at the far right of the header on every tab (`header-right.html` of the design system:
   `#catchup-btn` with its `.btn-dot`), and an empty pane into the page:
   `<section class="tab-pane" id="pane-catchup" hidden></section>`.
5. Start it from the app script, once the signed-in member is known:

   ```js
   import { createCatchup } from "./catchup.js";
   import { renderMd } from "./md.js";
   const catchup = createCatchup({
     host: document.getElementById("pane-catchup"),
     team,                          // { members: [{ id, name, colorId }] }, site/data/team.json
     me: () => currentMember,       // { id }, from /api/me
     renderMd, repo: "{{REPO}}", timeZone: "{{TIMEZONE}}",
   });
   catchup.start();                 // the dot on the icon, and a guide that was open
   function route() {               // on hashchange, and once at the start
     const ours = catchup.route(location.hash); // true for #catchup…, #doc/…
     // show the pane of Catch up when ours, else the tab of the address
   }
   ```

   A site that loads each tab's code when the tab is opened asks `catchup-dot.js` first, and loads the rest on the press, on an address of Catch up, or at once when somebody is in the
   middle of reading here or ticks wait to be sent:

   ```js
   import { catchupNew, catchupBusy } from "./catchup-dot.js";
   const start = () => import("./catchup.js").then(({ createCatchup }) => { /* as above */ });
   if (catchupBusy(currentMember.id)) start();
   else catchupNew(currentMember.id).then((yes) => { document.querySelector("#catchup-btn .btn-dot").hidden = !yes; });
   ```

   References gets the same object: `createRefs({ …, reading: catchup })`. It takes `catchup.mine()` (this member's ticks),
   `catchup.look()` and the event `site:ticks`, and shows a small tick at each paper that was read.

   Call `wireLangButton()` after the imports, and tell the strip with the clock about the guide's sheet:
   `paintStatusBar({ dims: DIMS + ",.cu-scrim:not([hidden])" })`.
6. If the page had another address before, lead it on in `route()` and replace it:
   `if (/^#(guide|tutorial)/.test(location.hash)) return location.replace("#catchup")`.
7. Read [references/writing.md](references/writing.md), then write with the user: the line of thought first (`research/_chain.md`: which question does each text answer,
   and which one does it leave?), from it the stages (which few texts would you give somebody on their first day? these are the path; the others are named with `"as"`),
   then the topics: the story, the reports, and `"notes"` with the
   topics of `references/notes.csv` whose papers belong there. Every paper note and report gets its **Context**, every
   topic its **story**, every text that carries an argument its questions with their sources. Take every line from the note, the paper or the team's index of citations; what is not stated
   there is not written. Then the parts of How to read, with the tabs open beside you.
   Last, somebody who did not write it reads both orders from the first item to the last; what they stop at is mended in the text, at that place.
8. `python3 build_catchup.py --ids`, then `python3 build_catchup.py --check --tabs refs,records` until it has nothing to say. Add both to
   the repository's own checks, so that a pull request with a new note and no place for it is refused.
9. Run the tests: `node tools/test-catchup.mjs` and `python3 tools/test_catchup.py`; in this library also
   `node demo/test-page.mjs`.
10. Open the site on two devices with two members: tick on one, see it on the other within 30 s; switch off the
    network, tick, switch it on again.

## One notes folder, three skills

`references/notes/` with `references/notes.csv` is the only place for notes on papers. `references-library`,
`research-graph` and this skill read it, and none of them has a copy.

| | here |
|---|---|
| Which papers a topic has | the topic says `"notes": ["Contact at the ends"]`, and every note whose first topic in `notes.csv` is that one stands in it, by year. Its title, names, venue and year come from the head of the note |
| The id | the file name without `.md`, everywhere: `#refs/papers/<id>` in References, the point `#map/graph/<id>` in the graph, and here the tick `note-<id>`, opened by `#catchup/note-<id>`. So a note is never renamed |
| The tick | made here only. References shows it in its list; reading a note there ticks nothing, because opening is not reading |
| A note that is an item, or stands in `"papers"` under an id of its own | keeps that id for its tick; `mark_ticks()` tells References |
| Korean | `<id>.ko.md`. A note without it is shown in English, as in References; reports, stories and the path need theirs |

A site without `references-library` can keep its notes elsewhere: `"notes": "research/notes"` at the top of the list, with
`notes.csv` (`file,topic,…`) beside that folder.

## Rules

- **Everything has a place.** A new note, report or document comes with its item, as a section in detail of one or among
  the papers of its topic, and with its Context, in the same pull request; an item of a topic is named in the stage where it is read. The build refuses it otherwise.
- **Each item is a question that follows from the one before it**, and theory stands before our own work. A new item that fits no question waits until it does
  ([the rules of the order](references/writing.md#one-line-of-thought)).
- **Two orders, one set of ticks.** Changing the order takes no tick away and moves nobody from their place. An optional section is in neither.
- **A question has its answer in a text that was read by then, and leads there.** No score, and nobody learns who opened an answer.
- **Nothing is made up.** A motive, a date or a "builds on" that no source states is not written; the line says
  `not stated in what we read` / `읽은 자료에 없음`.
- **Ids are for ever**, those of the sections (`<item>--<section>`) too. The ticks hang on them. An item that goes is retired in `research/catchup-ids.txt`, never
  deleted there, and its id is never used again.
- **`rev` goes up when a conclusion changed**, not for a comma. Everybody who has read the text sees Updated.
- **The path stays short.** Something new for everybody takes the place of something else (`"limit"` in the list).
- **What is left is the order that was chosen**; the members' table is always the path, so that its numbers mean the same for all. Topics are counted in their folds, papers in a fold of their own and never in the minutes.
- **How to read is a suggestion.** It counts for itself only: not in what is left, not in the members' table, not in the day
  of the last tick, and it is never New.
- **The main button goes on at the place that was left**, while that item is not read, also when it was left on another
  device; else at the first open one of the order chosen. What came into an earlier stage since goes first. When all is read there is no button.
- **The choice of the order goes along with the place** to the other devices. A row or an order that a browser does not know is left aside, never an error.
- **A tick is never lost and never argued with.** It stands in the browser at once; the server gets it when it can, and
  once more when its database was put back. The only message is a quiet line.
- **The later change stays, by the server's clock.** A tick taken back is kept as `done = 0`.
- **The member comes from the session.** A body can't name another one. Everybody sees all progress, everybody changes
  only their own, nobody is notified.
- **The question every 30 s reads one row for each member.** Nothing is asked while Catch up is out of view, and a server that
  does not answer is asked less often. Whoever adds something to it counts the cost again
  ([references/progress.md](references/progress.md)).
- **A link in a text never moves the guide; opening an item by hand does.** Closing the guide keeps the place. It
  comes back only with Continue reading or a press on an item.
- **The way back leads to the same line**, also after a link inside the report, a change of language and a reload.
- **Nothing moves when something is ticked, chosen or saved.** Marks are hidden in their places, counts have columns
  of their own, what is chosen changes its colour and never its weight.
- **What did not come says so**, with Try again. It never looks like an empty list or like "All caught up".
- **No ranking, no percent, no points.**
- **One scroll area at a time.** Every one says `overscroll-behavior:none`; the page behind the guide's sheet on a
  phone stands still (`lockPage`).
- **One name**: Catch up / 연구 따라잡기. Not tutorial, guide or reading list.

## Configuration

| Name | Where | Meaning | Example |
|---|---|---|---|
| `{{REPO}}`, `branch` | `createCatchup({ repo, branch })` | links of a text to files that are not Markdown go to GitHub | `example-org/example-lab`, `main` |
| `{{TIMEZONE}}` | `createCatchup({ timeZone })` | the zone of "Last read" | `Asia/Seoul` |
| `{{SITE_ORIGIN}}` | `lib/site.js` | the site's address, for reading `data/catchup-ids.json` | `https://example-lab.pages.dev` |
| `base`, `data` | `createCatchup` | where the build puts the texts and the list | `/repo/`, `/data/catchup.json` |
| `textAt`, `catchup.drawn(el)` | `createCatchup`, the app | optional, for items that open another page of the site (`#theory/…`): its text, so that the reader's line is kept there too | |
| members | `site/data/team.json` | id, shown name, `colorId` 1–11 (the dots) | `alex` Alex 7, `blair` Blair 10, `casey` Casey 6 |
| `"limit"`, `"paperPart"`, `"notes"` | `research/catchup.json` | minutes the path may take; the headings that are read in every paper note; the folder of the notes | `60`, `["Context", "What it means for our work"]`, `references/notes` |
| `tabs`, `--tabs` | `check_catchup(tabs=…)` | the tabs that need their part `way-<tab>` of How to read | `refs,records` |
| `PREFIX` | `catchup-dot.js` | the word before the member in `localStorage`; change it when two sites share one address | `site_ticks_` |
| `EVERY`, `WAIT`, `AGAIN` | `ticks.js` | the question, the wait after a tick, the repeats | 30 s, 2 s, 5 s · 30 s · 5 min |
| `WPM`, `STORY`, `SRC`, `REPORTS` | `build_catchup.py` | words a minute, words of a story, the folder of the texts, the folder whose texts need a Context (the notes always do) | 200, 500–1000, `research`, `research/reports` |

The shape of an item, of the seven lines and of How to read: [references/writing.md](references/writing.md).

## Self-check before shipping

- [ ] `node tools/test-catchup.mjs` → `✓ all 156 Catch up tests passed`; `python3 tools/test_catchup.py` → no failure
      (93 checks in this library); `node demo/test-page.mjs` → `✓ 65 passed`; `python3 build_catchup.py --check` → every
      text has its place, its context and its Korean version.
- [ ] Signed out, `GET /api/catchup` answers 401. Signed in, `/data/catchup-ids.json` shows the ids.
- [ ] Two members on two devices: a tick shows on the other within 30 s, and at once when one comes back to the page.
- [ ] Network off: ticks stay, "Saved on this device only" stands under the table's heading; network on: it goes, and the other
      device has them.
- [ ] `DELETE FROM progress; DELETE FROM progress_last;` in a test database, then the page open for a minute: this member's
      ticks are back.
- [ ] `/data/catchup.json` blocked in the browser's developer tools: "Couldn't load this." with Try again, not an empty list;
      unblocked, the button brings the list.
- [ ] A tick, and the page closed within a second: the other device has it.
- [ ] A text left in the middle on one device: Continue reading on the other opens it at that heading.
- [ ] Everything chosen: the stages have their other texts, what is left is more, the members' table is the same, nothing above the list has moved. A reload and the other device
      (after it took the place over) have the same choice.
- [ ] In the middle of a text a section in detail opened from the guide: **Read, back** leads to the line. With the text read, it leads to the next section.
- [ ] A question opens its answer; Source leads to the heading that says so, in both languages.
- [ ] An item added with today's `added` in a stage before one's place: Continue reading leads there, and back to the place after it.
- [ ] A paper ticked in its fold changes that fold's count and nothing else, and has its small tick in References.
- [ ] A place of How to read opens on its tab, the guide says what to do there; its tick changes neither what is left nor the
      table. `#catchup/way-refs` opens the list with that part in sight.
- [ ] In the middle of an item: Where this goes deeper → a link in the report → another language → reload → **Back to Catch up** →
      the same line.
- [ ] Ticking, unfolding and saving move nothing above them; the main button of the guide stays under the finger from
      item to item.
- [ ] Widths 320, 390, 768, 899, 900, 1440, light and dark: no sideways scroll; from 900 px the guide stands at the
      right and the left edge of the text stays where it was.
- [ ] Phone: one line for each member, and the path begins on the first screen; a press on the bar opens it, the page behind stands still, a pull down and a press outside close it, the
      last row stands clear of the home indicator; a flick past either end of the page, a text and the guide does not
      spring (only a phone can show this).
- [ ] Reduced motion: the sheet does not slide, the way to a part is not animated.
- [ ] Korean: controls are noun phrases, messages say 합니다, every text has its Korean version.
- [ ] In this library: `node tools/check-ui.mjs`, `bash tools/privacy-scan.sh`.

The demo needs the skills beside it, so serve the **repository root**. Nothing has to be downloaded for it:

```bash
python3 -m http.server 8123 --bind 127.0.0.1        # from the repository root
# http://127.0.0.1:8123/skills/catch-up/assets/demo/                    Alex, in the middle of the path; Everything is beside the button
#   ?fresh=1 begins again · ?member=blair in a second tab: another member · ?net=off, ?net=refuse: no connection, no good answer
#   #catchup/ends-or-side  a text · #catchup/story-contact  a story · #catchup/contact  a topic · #catchup/way-refs  How to read
python3 build_catchup.py --root demo --out demo --no-texts              # in assets/, after a change of the demo's texts
```

**Not included here**, though the source site has it: the sources of a study (its folders, its run and its papers) as a list under the questions, the guide's bar inside the
separate reader page of `lecture-notes-reader`, a heading as the target of a place of How to read, and How to read in a
second column beside the path (here it stands under it on every width).

## References

- [references/writing.md](references/writing.md): the seven lines of Context, a story, the path and the order of everything, the line of thought, an item with its sections and questions, How to read, with
  an invented example in English and Korean, and what is never written.
- [references/progress.md](references/progress.md): the queue, times and clocks, two devices, answers in the wrong order, a
  database that was put back, the place and where the button leads, the dot, the tables, the endpoint, and what a day costs.
- [references/design.md](references/design.md): sizes, states, phone and computer.
- [references/decisions.md](references/decisions.md): errors met and how they were fixed, what was chosen, and instead of what.
- [team-site-design-system/references/mobile.md](../team-site-design-system/references/mobile.md): the phone rules
  this skill follows (scrolling, sheets, safe areas), with the reason for each.

Origin: made for two small research teams' sites (2026), which share one Catch up.
