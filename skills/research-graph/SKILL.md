---
name: research-graph
description: Build a research graph for a team site - papers, the works they cite and the team's own questions, results and gaps as one WebGL picture, every line with its reason and source, a card, a list view and choices kept per member. Use with paper notes and reports in the repository.
---

# Research graph

One picture of everything a team has read and found. Every large point is a paper the team has a note on, or one of its own
questions, results or gaps; every small point is a real work that those papers cite, or a later one that cites two or more of
them. Every line has a reason and a source that the card shows. The links place the points, so what belongs together stands
together. It moves like Obsidian's graph. The opening is calm, a held point pulls its neighbours along, and names come with
the zoom. The left window has search, Read next, topics, filters and view settings with Set to default. A list view shows the
same as text.

| Computer, light | Computer, dark | Phone |
|---|---|---|
| ![graph](screenshots/graph-1440-light.png) | ![graph, dark](screenshots/graph-1440-dark.png) | ![phone](screenshots/graph-390-light.png) |

More: [a result's card with the reason and source of each line](screenshots/card-1440-dark.png) ·
[a paper's card on a phone](screenshots/card-390-light.png) · [phone, dark](screenshots/graph-390-dark.png) ·
[View as a list](screenshots/list-1440-light.png) ·
[a figure of the site's own (the example ring), colour by year with its key, 1,500 cited works](screenshots/ring-1440-dark.png).

## When to use / when not to

- Use when a team keeps **paper notes** and **reports of its own** in the repository and has more of them than a newcomer can
  hold in their head.
- It pairs with **`references-library`** and **`catch-up`**. `references-library` is where the notes are
  (`references/notes/<year>-<author>-<word>.md`, its folder and file names); the graph adds a line per note in
  `references/notes.csv` and one sentence per note. `catch-up` is where the reports are (`research/reports/<id>.md` and
  `.ko.md`, the path the graph expects by default) and where a reader follows them in order. The graph answers a different
  question: not "what do I read next" but "how does it all hang together, and on what does each claim rest".
- **How the first site linked them.** A paper's card had **Open the paper note**, which went to the paper's page in the
  References tab (`#refs/papers/<note id>`). A result's card had **Open the report** (`#reports/<report id>`), **Open the
  code** (on GitHub) and the rows of the verification log that checked it. Every source under a line's reason was a link of the
  same kind. Back the other way, a note's page and a report's page had **On the map**
  (`#map/graph/<note id>`, `#map/graph/report/<report id>`), only where the graph had something to show: the build marks those
  notes and reports (`build_graph.py` `mark_map()`, which sets `map: true`). `references-library` has that page at the same
  address, so `noteHref` needs no value, and it draws "On the map" itself where the mark is set (its option `mapUrl`, by default
  `#map/graph`). A site without that skill points `noteHref` at the note on GitHub
  (`https://github.com/{{REPO}}/blob/main/references/notes/<id>.md`).
- **One notes folder.** `references-library`, `catch-up` and this skill read the same files, `references/notes/<id>.md` and
  `references/notes.csv`; the id is the file name without `.md`, everywhere: the page `#refs/papers/<id>`, the point
  `#map/graph/<id>`, the tick `note-<id>` in Catch up. The words of `research/map/config.json` (topics, evidence, how far a
  note was read) serve References too as long as it has no `references/words.json` of its own. So a new note is written
  once, and each of the three builds says what it still needs.
- **Reports.** catch-up's build copies the texts under `research/`, so a report kept as `research/reports/<id>.md` opens in its
  reader: `reportHref: (id) => "#doc/research/reports/" + id + ".md"`. Draw "On the map" on those pages from the `map` mark if you have them.
- Use with a signed-in site (`google-signin-team-gate`): the look follows a member to every device through `/api/prefs`. Without
  sign-in the graph works and keeps the choices in the browser.
- Not for a handful of papers: a list does that. Not a citation manager: the reference lists come from OpenAlex and Crossref
  once, by script, and are kept in the repository.
- Not a picture to decorate a page. Nothing is drawn for effect; a figure of the team's own subject is possible
  ([references/shapes.md](references/shapes.md)), but it is drawn by the cited works and needs several hundred of them.

## What you get

| Path in `assets/` | What it is |
|---|---|
| `site/js/graph.js` | `createResearchGraph(options)` → `{ show, hide, warm }`: the window, the card, the list, the addresses, the choices |
| `site/js/graph-space.js` | the 3D view: entrance, camera, pointer, names, what is lit; draws through `graph-gl.js` |
| `site/js/graph-shapes.js` | where the points stand: the circle (a ForceAtlas2-like network), the sphere, `addFigure()` for a shape of the site's own; pure arithmetic |
| `site/js/graph-figure-ring.js` | the example of such a figure: a thick ring. Leave it out if you do not offer it |
| `site/js/graph-tones.js` | the colours, in OKLab: Neon (the default), Vivid, Calm, Deep, each for light and dark |
| `site/js/graph-gl.js` | WebGL2 painter, with a plain canvas when the graphics card gives up |
| `site/js/graph-flat.js`, `graph-opening.js` | the earlier flat view and its opening ("Earlier 2D view"), on the places of `places.py` |
| `site/js/graph-util.js` | `$`, `$$`, `esc`, `keepPairs`; loading the three files, "Loading", "Couldn't load this" with Try again |
| `site/js/graph-strings.js` | every word, English and Korean, added to the design system's `i18n.js`; `L()` for `{en, ko}` texts |
| `site/js/prefs.js` | the per-member choices in the page: kept here at once, sent 600 ms later, merged with the server's at the start |
| `site/css/graph.css` | all styles, on the design system's tokens |
| `lib/prefs.js`, `functions/api/prefs.js` | `GET`/`POST /api/prefs`, the table `member_prefs` in D1 (made on first use); needs `store.js` and `api.js` of `cloudflare-free-plan` |
| `build_graph.py` | build step: `research/map/*` → `dist/data/map.json`, `cited.json`, `cited-names.json`; `--check`; `mark_map()` |
| `research/map/` | templates: `config.json`, `ours.json`, `edges_ours.json`, `read-next.json`, `README.md`, `WORDS.md` |
| `research/map/scripts/` | `fetch_refs.py`, `retry_refs.py`, `fetch_citing.py` (network), `build_papers.py`, `merge_map.py`, `cited.py`, `cites_from_pdf.py`, `places.py`, `text/` templates, `README.md` |
| `references/notes.csv` | the header of the line each note gets: `file,topic,evidence,read,org` |
| `tools/test-graph-space.mjs` | 54 checks of the 3D view on a made-up map of 272 points and 1,500 cited works, canvas and clock (Node 22, about 10 s); every `graph-figure-*.js` is tested, 43 checks without one |
| `tools/test-graph.mjs` | 71 checks of the flat view and its opening, on a made-up map and on a built `map.json` (the demo's by default) |
| `tools/test_graph_build.py` | 54 checks: the scripts on the demo give the demo's files, and 32 broken inputs are each refused by the right step (about 25 s; numpy) |
| `tools/test-prefs.mjs` | 17 checks of `/api/prefs` on SQLite in memory and of `prefs.js` in a made-up browser (Node 22.13+) |
| `demo/` | an invented project, "Heat flow in a rod": 10 papers, 10 entries of ours, 37 lines, 41 cited works, with `/api/prefs` inside the page |

## Steps

1. Have the base in place: `team-site-setup` (repository, `build.py`, the `DB` binding), `team-site-design-system` (tokens,
   components, the header, `i18n.js`, `sheet.js`, `theme.js`, `still.js`), `google-signin-team-gate` (the member of `/api/prefs`)
   and `store.js` and `api.js` from `cloudflare-free-plan/assets/lib`. Paper notes come from `references-library`, reports
   from `catch-up` or the team's own folder.
2. Copy `assets/site/js/*` → `site/js/`, `assets/site/css/graph.css` → `site/css/` (linked after `components.css`),
   `assets/lib/prefs.js` → `lib/`, `assets/functions/api/prefs.js` → `functions/api/`, `assets/build_graph.py` beside
   `build.py`, `assets/research/map/` → `research/map/`, `assets/references/notes.csv` → `references/` and
   `assets/tools/test-graph*.mjs`, `test-prefs.mjs` → `tools/`. Leave `graph-figure-ring.js` behind unless you offer it.
3. Ask the user for the topics (two to eight, each in English and Korean), the kinds of evidence, where reports and the
   verification rows are, and words that must never stand in the graph. Write them into `research/map/config.json`
   ([references/data.md](references/data.md)). Never guess a topic.
4. Write the data with the user: a line in `references/notes.csv` and a sentence in `scripts/text/one-en.txt` and `one-ko.txt`
   for every note; the team's points in `ours.json` and their lines in `edges_ours.json`, each with its reason and source;
   later `read-next.json`. Keep to the terms of `WORDS.md`. Take every line from a note, a report or the log; what no source
   states gets no line.
5. Run the scripts in their order (`research/map/README.md`): `fetch_refs.py` (network, once per new note), `build_papers.py`,
   `merge_map.py` until it has nothing to say, `fetch_citing.py` (network, now and then), `cited.py`, `places.py`. Commit what
   they write, `scripts/raw/` included: the build never goes to the network.
6. Wire the build:

   ```python
   from build_graph import map_data, cited_works, mark_map, write_json, check_map, check_cited, check_notes
   mp = map_data()                        # None while research/map is not complete
   if mp:
       near, names = cited_works(mp)
       write_json(DIST / "data" / "map.json", mp)
       write_json(DIST / "data" / "cited.json", near)
       write_json(DIST / "data" / "cited-names.json", names)
       mark_map(mp, note_list(refs), reports)   # optional: "On the map" on a note's and a report's page
   # in check():  problems = check_notes() + check_map() + check_cited(); print them, exit 1 if there are any
   ```

7. Put the pane into the page ([references/screen.md](references/screen.md)), a tab button with `data-i18n="tab.map"`, and start
   it from the app script:

   ```js
   import "./graph-strings.js";
   import { fromServer } from "./prefs.js";
   import { createResearchGraph } from "./graph.js";
   const graph = createResearchGraph({ repo: "{{REPO}}", reportHref: (id) => `…` }); // noteHref: only without references-library
   document.querySelector('a[href="#map"]').addEventListener("pointerdown", () => graph.warm(), { once: true });
   fetch("/api/prefs").then((r) => (r.ok ? r.json() : null)).then((d) => fromServer(d && d.prefs)).catch(() => fromServer(null));
   function route() {                     // on hashchange, and once at the start
     const hash = decodeURIComponent(location.hash || "#map");
     if (hash === "#map" || hash.startsWith("#map/")) {
       // the site's own: show #pane-map, hide the other panes, mark the tab
       const [, , a, b] = hash.slice(1).split("/");   // map / graph / a / b
       graph.show(a || null, b || null);
     } else graph.hide();                 // and show the other tab
   }
   ```

   Call `wireLangButton()` after the imports. `assets/demo/demo.js` is a complete example.
8. Run the tests (below), `python3 build_graph.py --check`, take the screenshots, and go through the self-check.

## Rules

- **Every point is real.** A paper of the list, an entry of the team's, or a work that the papers cite or that cites two or
  more of them. Nothing is drawn for effect: no particles, no outline, no decoration.
- **A line exists only with a reason and a source.** A line from the team's point to a paper needs a source that cites that
  paper; `merge_map.py` refuses it otherwise. The card shows both.
- **The links place the points.** No topic gets a zone; colour shows the topic.
- **Both languages everywhere.** Every text of the data is `{en, ko}`; the checks refuse one without the other.
- **The build never goes to the network.** Only the fetch scripts do, by hand, and their answers are committed.
- **Nothing is calculated while nothing moves**, and nothing is drawn while another tab is open.
- **It cannot be drawn into empty space**, a press on nothing lets go, small points answer from some way off.
- **Only what does something is shown.** No Shape on a phone, forces only for the circle and the sphere, Year and Links only in
  the 3D view, a key only when the colour means a number.
- **A choice is stored only when somebody makes it.** A member who chose a colour set keeps it when the default changes.
- **Hover styles only for a real pointer** (`@media (hover:hover)`), and nothing moves when something is chosen: what is
  chosen changes colour, never weight.
- **No private value in any text of the graph**: no mail address, phone number, key, password, or path of somebody's computer.
  The checks refuse them.

## Configuration

| Name | Where | Meaning | Example |
|---|---|---|---|
| `{{REPO}}`, `branch` | `createResearchGraph({ repo, branch })` | where a source that is not a report or a note links to; without it such a source is plain text | `example-org/example-lab`, `main` |
| `base` | `createResearchGraph` | the address of the graph | `#map/graph` |
| `data` | `createResearchGraph` | the folder of the three files | `/data` |
| `shapes` | `createResearchGraph` | what Shape offers, the first for a newcomer | `["disc", "sphere"]` |
| `noteHref`, `reportHref`, `checkHref` | `createResearchGraph` | where a note, a report and a row of the verification log open | `#refs/papers/<id>`, `#reports/<id>`, `#ai/checks/<id>` |
| `{{TOPIC_1_EN}}`, `{{TOPIC_1_KO}}`, … | `research/map/config.json` | the topics; the English name is the one in `notes.csv` | `Contact at the ends` |
| `evidence`, `read`, `reports`, `verification`, `nicknames`, `never` | `research/map/config.json` | [references/data.md](references/data.md) | `research/reports/{id}.md` |
| `{{TERM_GROUP_1}}`, `{{TERM}}`, … | `research/map/WORDS.md` | the team's terms and definitions | `side loss` |
| `THRESHOLD`, `MIN_SHARED`, `MIN_LIST`, `KEEP`, `FULL`, `CITE_MIN` | `scripts/build_papers.py` | when two papers get a related line, and the weights | 0.15, 3, 5, 3, 0.4, 0.25 |
| `LEAST`, `COMMON` | `scripts/fetch_citing.py` | a later work must cite this many of ours; works cited more often than this are not asked for | 2, 1500 |
| `CHOICES` | `lib/prefs.js` | what follows a member to every device | `map: {by, lay}` |
| `KEY`, `site_prefs` | `graph.js`, `prefs.js` | the names in the browser's storage; change the prefix when two sites share one address | `site_graph_<k>` |
| words | `graph-strings.js` | every label; the tab is `tab.map` | Map |

## Self-check before shipping

- [ ] `node tools/test-graph-space.mjs` → `54 checks passed.` (43 without a figure of the site's own); `node tools/test-graph.mjs dist/data/map.json` → `… checks, 0
      failed` (71 on the demo); `node tools/test-prefs.mjs` → `17 checks passed.`; in the skill folder,
      `python3 assets/tools/test_graph_build.py` → `54 checks passed.`
- [ ] `python3 research/map/scripts/merge_map.py . research/map` → `errors: 0`; `python3 build_graph.py --check` prints nothing.
- [ ] Signed out, `GET /api/prefs` answers 401. Signed in on two devices: Colour by Year on one, a reload on the other shows Year.
- [ ] Every paper note has a point; a press on a point opens its card with the reason and source of each line; the note and
      the report open from the card, and come back with the browser's Back.
- [ ] `#map/graph/topic/<topic>`, `#map/graph/report/<id>` and `#map/graph/work/<number>` open directly after a reload.
- [ ] Network off, then the tab: "Couldn't load this" with Try again; network on: it loads by itself.
- [ ] Widths 390, 768, 1024, 1440, light and dark: the picture fills the window under the header with no strip above it; on a
      phone the circle, the card at the bottom, the window behind the round button.
- [ ] Reduced motion: everything stands at once, in the 3D view also after the round button (the earlier 2D view still plays
      its opening on the button).
- [ ] A drag at a corner and the wheel out of a corner never leave an empty window.
- [ ] In this library: `node tools/check-ui.mjs`, `bash tools/privacy-scan.sh`.

The demo needs the skills beside it, so serve the **repository root**. Nothing has to be downloaded for it:

```bash
python3 -m http.server 8911 --bind 127.0.0.1             # from the repository root
# http://127.0.0.1:8911/skills/research-graph/assets/demo/index.html
#   ?fresh=1 begins again · ?net=off no connection · ?many=1 140 more papers and 1,500 cited works (to see a figure)
#   #map/graph/r-sleeve a result · #map/graph/2016-lindqvar-sleeve a paper with two notes · #map/graph/report/2027-01-19-foam-sleeve
```

`assets/demo/repo/` is the demo's repository, `assets/demo/data/` what the build made of it. After a change of the demo's
data, run the scripts on a copy, as `test_graph_build.py` does, and copy the results back:

```bash
cp -r demo/repo /tmp/g && cp research/map/scripts/*.py /tmp/g/research/map/scripts/ && cd /tmp/g   # in assets/
python3 research/map/scripts/build_papers.py references research/map && python3 research/map/scripts/merge_map.py . research/map
python3 research/map/scripts/cited.py research/map && python3 research/map/scripts/places.py research/map
python3 <assets>/build_graph.py --root . --out dist    # then: research/map/*.json → demo/repo/research/map/, dist/data/*.json → demo/data/
```

## References

- [references/data.md](references/data.md): every file, its fields and words, what the page reads, what the checks refuse.
- [references/screen.md](references/screen.md): markup, options, addresses, the window, the card, phones, what is kept, and
  what is not included here (Progress and Story).
- [references/shapes.md](references/shapes.md): the circle, the sphere, and how to add a figure of the site's own.
- [references/decisions.md](references/decisions.md): what the team chose, instead of what, and why.
- [references/troubles.md](references/troubles.md): what went wrong and how it was mended.
- [assets/research/map/README.md](assets/research/map/README.md) and
  [assets/research/map/scripts/README.md](assets/research/map/scripts/README.md): the guide that goes into the site's
  repository.
- [team-site-design-system/references/mobile.md](../team-site-design-system/references/mobile.md): the phone rules this skill
  follows.

Origin: a private research team's site (December 2026), where it was the first view of the Map tab; the numbers of its motion
were tuned on the graph of another site first.
