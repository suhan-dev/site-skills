---
name: catch-up
description: Build Catch up, a page on which every member of a small team follows all of its research, with the context of the researchers, and ticks off what was read. Shared progress in D1, also offline, and a guide that leads back to the line that was left. Use on a signed-in site with notes and reports.
---

# Catch up

One page, opened from the map icon in the header, that holds every piece of the project's research in an order
somebody can follow: a short path for everybody, and behind it each topic with its story, the team's own reports and
all its papers by year. Every note says in seven lines who did it, against which problem, what they tried and why, and
what came next. A guide stays beside the text, ticks it off with **Read, next**, and leads back from a full report to
the line that was left. Everybody sees how far the others are.

The name of the page is **Catch up** / **연구 따라잡기**, everywhere. It is not the guide that explains the site itself
(`first-visit-spotlight-guide`, "Site guide"); a chapter of that one can end with a button that leads to a reading suggestion here.

## When to use / when not to

- Use when a team's research has grown past what a new member, or an old one after two weeks away, can find their way
  into: notes, reports and papers as Markdown files in the repository.
- Use on a site behind `google-signin-team-gate`: whose tick it is comes from the session.
- Use when the texts are, or can be, written in two languages. As shipped they are English and Korean (`X.md`, `X.ko.md`);
  another second language takes Korean's place in `catchup-strings.js` and in `LABELS` of `build_catchup.py`.
- Not a course with grades: there is no score, no percent, no deadline and no ranking, on purpose.
- Not for a handful of documents. A list of links does that.
- Not for public sites: progress is visible to every signed-in member.

## What you get

| Path in `assets/` | What it is |
|---|---|
| `lib/catchup.js` | D1: the tables `progress` and `progress_last` (made on first use), the rule that the later change stays, reading only what is new. Needs `store.js`, `api.js`, `meter.js` and `site.js` from [cloudflare-free-plan/assets/lib](../cloudflare-free-plan/assets/lib) beside it |
| `functions/api/catchup.js` | `GET` (everything, or `?since=`) and `POST` (a body of changes, may arrive twice) at `/api/catchup` |
| `site/js/ticks.js` | the queue in the browser and all sending: 2 s after the last tick, on hide and close, again after a failure; the question every 30 s; where everybody is. Draws nothing |
| `site/js/catchup.js` | the page: what is left, one button, progress by member, the path, the topics and their papers; the text of an item; the addresses |
| `site/js/catchup-guide.js` | the guide: a column at the right from 900 px, a bar at the bottom below that |
| `site/js/catchup-text.js`, `catchup-place.js` | one text on the page, the part to read, and the reader's line: kept, and found again |
| `site/js/catchup-data.js` | what comes next, what is left, what is new, the addresses (no page, no network) |
| `site/js/catchup-strings.js` | every word in English and Korean, added to the design system's `i18n.js` |
| `site/css/catchup.css` | all styles, on the design system's tokens |
| `build_catchup.py` | the list and the texts → `dist/data/catchup.json`, `dist/data/catchup-ids.json` (what the server lets a member tick), `dist/repo/research/…`; `--check`, `--ids` |
| `research/` | templates: the list, the ids, a paper note, a report of one's own and a story, English and Korean |
| `tools/test-catchup.mjs` | 110 checks: the server on an in-memory D1, two devices, offline, answers that get lost or overtake each other, wrong clocks, the cost of a day (Node 22.13+, about 15 s) |
| `tools/test_catchup.py` | 52 checks of the build and of every sentence `--check` can say |
| `demo/` | a whole invented project, "Heat flow in a rod": three stages, two topics, English and Korean, with a server inside the page |

## Steps

1. Have the base in place: `team-site-setup` (Pages project, `build.py`, the `DB` binding), `team-site-design-system`
   (tokens, components, `doc.css`, `i18n.js`, `sheet.js`, `still.js`, the header), `google-signin-team-gate`
   (`context.data.user.member`; it also refuses writes from another origin), and `md.js` with its libraries from
   `lecture-notes-reader` or `references-library` (`fetch-vendor.sh` downloads marked and KaTeX; never commit them).
2. Copy `assets/lib/catchup.js` → `lib/`, `assets/functions/api/catchup.js` → `functions/api/`, `assets/tools/*` →
   `tools/`, `assets/site/js/*` → `site/js/`, `assets/site/css/catchup.css` → `site/css/` (linked after `doc.css`),
   `assets/build_catchup.py` beside `build.py`, and `assets/research/*` → `research/`. Copy `lib/store.js`, `lib/api.js`, `lib/meter.js` and
   `lib/site.js` from `cloudflare-free-plan` unless the site has them, and fill `{{SITE_ORIGIN}}` in `site.js`.
3. Wire the build:

   ```python
   from build_catchup import catchup, catchup_ids, copy_texts, check_catchup
   STEPS = {"build": build_info, "catchup": catchup, "catchup-ids": catchup_ids}
   # in main(), after the steps:   copy_texts(DIST / "repo")
   # in check():                   for p in check_catchup(): print("✗ " + p)  … and exit 1 if there was one
   ```

   Without `data/catchup-ids.json` the server answers 503 and every tick waits in its browser.

4. Put the map icon at the far right of the header on every tab (`header-right.html` of the design system:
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

   Call `wireLangButton()` after the imports, and tell the strip with the clock about the guide's sheet:
   `paintStatusBar({ dims: DIMS + ",.cu-scrim:not([hidden])" })`.
6. If the page had another address before, lead it on in `route()` and replace it:
   `if (/^#(guide|tutorial)/.test(location.hash)) return location.replace("#catchup")`.
7. Read [references/writing.md](references/writing.md), then write with the user: the stages of the path first (which
   few texts would you give somebody on their first day?), then the topics: the story, the reports, the papers. Every
   paper note and report gets its **Context**, every topic its **story**. Take every line from the note, the paper or
   the team's index of citations; what is not stated there is not written.
8. `python3 build_catchup.py --ids`, then `python3 build_catchup.py --check` until it has nothing to say. Add both to
   the repository's own checks, so that a pull request with a new note and no place for it is refused.
9. Run the tests: `node tools/test-catchup.mjs` and `python3 tools/test_catchup.py`.
10. Open the site on two devices with two members: tick on one, see it on the other within 30 s; switch off the
    network, tick, switch it on again.

## Rules

- **Everything has a place.** A new note, report or document comes with its item, a line under In detail or a place among
  the papers of its topic, and with its Context, in the same pull request. The build refuses it otherwise.
- **Nothing is made up.** A motive, a date or a "builds on" that no source states is not written; the line says
  `not stated in what we read` / `읽은 자료에 없음`.
- **Ids are for ever.** The ticks hang on them. An item that goes is retired in `research/catchup-ids.txt`, never
  deleted there, and its id is never used again.
- **`rev` goes up when a conclusion changed**, not for a comma. Everybody who has read the text sees Updated.
- **The path stays short.** Something new for everybody takes the place of something else (`"limit"` in the list).
- **What is left is the path.** Topics are counted in their folds, papers in a fold of their own and never in the minutes.
- **The main button goes on at the place that was left**, while that item is not read, also when it was left on another
  device; else at the first open item of the path. When all is read there is no button.
- **A tick is never lost and never argued with.** It stands in the browser at once; the server gets it when it can.
  The only message is a quiet line.
- **The later change stays, by the server's clock.** A tick taken back is kept as `done = 0`.
- **The member comes from the session.** A body can't name another one. Everybody sees all progress, everybody changes
  only their own, nobody is notified.
- **The question every 30 s reads one row for each member**, and nothing is asked while Catch up is out of view, nor more
  often when the server does not answer. Whoever adds something to it counts the cost again
  ([references/progress.md](references/progress.md)).
- **A link in a text never moves the guide; opening an item by hand does.** Closing the guide keeps the place. It
  comes back only with Continue reading or a press on an item.
- **The way back leads to the same line**, also after a link inside the report, a change of language and a reload.
- **Nothing moves when something is ticked, chosen or saved.** Marks are hidden in their places, counts have columns
  of their own, what is chosen changes its colour and never its weight.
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
| `"limit"`, `"paperPart"` | `research/catchup.json` | minutes the path may take; the headings that are read in every paper note | `60`, `["Context", "Summary"]` |
| `PREFIX` | `ticks.js` | the word before the member in `localStorage`; change it when two sites share one address | `site_ticks_` |
| `EVERY`, `WAIT`, `AGAIN` | `ticks.js` | the question, the wait after a tick, the repeats | 30 s, 2 s, 5 s · 30 s · 5 min |
| `WPM`, `STORY`, `CONTEXT_DIRS`, `SRC` | `build_catchup.py` | words a minute, words of a story, the folders whose texts need a Context, the folder of the texts | 200, 500–1000, `notes` `reports`, `research` |

The shape of an item and of the seven lines: [references/writing.md](references/writing.md).

## Self-check before shipping

- [ ] `node tools/test-catchup.mjs` → `✓ all 110 Catch up tests passed`; `python3 tools/test_catchup.py` → no failure;
      `python3 build_catchup.py --check` → every text has its place, its context and its Korean version.
- [ ] Signed out, `GET /api/catchup` answers 401. Signed in, `/data/catchup-ids.json` shows the ids.
- [ ] Two members on two devices: a tick shows on the other within 30 s, and at once when one comes back to the page.
- [ ] Network off: ticks stay, "Saved on this device only" stands beside the table; network on: it goes, and the other
      device has them.
- [ ] A tick, and the page closed within a second: the other device has it.
- [ ] A text left in the middle on one device: Continue reading on the other opens it at that heading.
- [ ] A paper ticked in its fold changes that fold's count and nothing else.
- [ ] In the middle of an item: In detail → a link in the report → another language → reload → **Back to Catch up** →
      the same line.
- [ ] Ticking, unfolding and saving move nothing above them; the main button of the guide stays under the finger from
      item to item.
- [ ] Widths 320, 390, 768, 899, 900, 1440, light and dark: no sideways scroll; from 900 px the guide stands at the
      right and the left edge of the text stays where it was.
- [ ] Phone: a press on the bar opens it, the page behind stands still, a pull down and a press outside close it, the
      last row stands clear of the home indicator; a flick past either end of the page, a text and the guide does not
      spring (only a phone can show this).
- [ ] Reduced motion: the sheet does not slide, the way to a part is not animated.
- [ ] Korean: controls are noun phrases, messages say 합니다, every text has its Korean version.
- [ ] In this library: `node tools/check-ui.mjs`, `bash tools/privacy-scan.sh`.

The demo needs the skills beside it, so serve the **repository root**. Nothing has to be downloaded for it:

```bash
python3 -m http.server 8123 --bind 127.0.0.1        # from the repository root
# http://127.0.0.1:8123/skills/catch-up/assets/demo/                    Alex, in the middle of the path
#   ?fresh=1 begins again · ?member=blair in a second tab: another member · ?net=off, ?net=refuse: no connection, no good answer
#   #catchup/ends-or-side  a text with the guide's item · #catchup/story-contact  a story
python3 build_catchup.py --root demo --out demo --no-texts              # in assets/, after a change of the demo's texts
```

## References

- [references/writing.md](references/writing.md): the seven lines of Context, a story, the path, an item, with an
  invented example in English and Korean, and what is never written.
- [references/progress.md](references/progress.md): the queue, times and clocks, two devices, the tables, the
  endpoint, and what a day costs.
- [references/design.md](references/design.md): sizes, states, phone and computer.
- [references/decisions.md](references/decisions.md): what was chosen, and instead of what.
- [team-site-design-system/references/mobile.md](../team-site-design-system/references/mobile.md): the phone rules
  this skill follows (scrolling, sheets, safe areas), with the reason for each.

Origin: made for two small research teams' sites (2026), which share one Catch up.
