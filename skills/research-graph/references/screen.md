# The screen

What the page needs, what it builds, where everything is, and what a member can change. The pictures are in
[`screenshots/`](../screenshots/).

## Markup

The site gives one pane; `graph.js` builds the rest inside `#mp-graph` on the first show.

```html
<section class="tab-pane" id="pane-map" data-pane="map">
  <!-- a row of sub-tabs may stand here, in a .stick: the picture then begins under it -->
  <div class="mp-frame">
    <div class="mp-view" id="mp-graph" hidden></div>
    <aside class="mp-panel" id="mp-panel" aria-live="polite" hidden></aside>
  </div>
</section>
```

While the graph is shown, `#pane-map` has the class `full`. The pane then fills the window under the header (`graph.css`:
the app becomes a column of `100dvh`, or of `--vh` if the site sets it; the body does not scroll; the footer hides). Another
tab: the site's router hides the pane and calls `hide()`.

## The module

```js
import "./graph-strings.js";                      // the words, added to the design system's i18n.js
import "./graph-figure-ring.js";                  // only if "ring" (or your own figure) is offered
import { createResearchGraph } from "./graph.js";
const graph = createResearchGraph({ repo: "{{REPO}}", shapes: ["disc", "sphere"] });
graph.show(a, b);   // the parts of the address after the base: "#map/graph/topic/side" → show("topic", "side")
graph.hide();       // another tab is open: nothing is drawn or calculated
graph.warm();       // fetch the data now (on pointerdown of the tab's button): it is there before the click ends
```

| Option | Default | Meaning |
|---|---|---|
| `repo`, `branch` | `""`, `"main"` | where a source that is neither a report nor a note links to (`https://github.com/<repo>/blob/<branch>/<path>`); without `repo` such a source is plain text and "Open the code" is left out |
| `base` | `"#map/graph"` | the address of the graph; every link of the page is built on it |
| `data` | `"/data"` | the folder of `map.json`, `cited.json`, `cited-names.json` |
| `shapes` | `["disc", "sphere"]` | what Shape offers, the first for a newcomer; a figure must be added with `addFigure` before (see [shapes.md](shapes.md)). One shape: the row is hidden |
| `noteHref(id)` | `#refs/papers/<id>` | where a paper's note opens: the page of the note in `references-library`. Set it only on a site without that skill (the note on GitHub, or a page of your own) |
| `reportHref(id)` | `#reports/<id>` | where a report opens |
| `checkHref(id)` | `#ai/checks/<id>` | where a row of the verification log opens |

It imports `i18n.js` (`t`, `LANG`), `sheet.js` (`PHONE_Q`, `pullToClose`) and `theme.js` (`getPref`, `setPref`) from the
design system, beside it in `site/js/`. It listens for `site:lang` (another language: everything is written again) and
`site:prefs` (choices that came from another device).

## Addresses

| Address | Shows |
|---|---|
| `<base>` | the whole graph |
| `<base>/<id>` | a paper (its note id; a second note of the same paper leads to the one point) or an entry of ours, with its card |
| `<base>/topic/<topic>` | one topic, alone in the picture |
| `<base>/report/<report id>` | the points that name this report, lit together, with a card that lists them |
| `<base>/work/<OpenAlex number>` | a small point: a work that ours cite or that cites two or more of ours |

A point's card links to the others with these addresses, so the browser's Back goes through what was opened. Closing the card
goes to `<base>`.

## The window on the left

On a computer it stands open until somebody folds it (the fold is kept on the device). On a phone a round button at the top
left opens it, and it covers the picture.

- **Search**: every word must match, in either language: papers by title, authors and year, organisation, sentence and topic;
  our entries by title, short name, plain text and topic; cited works by title (from three letters on; their names are fetched
  for it).
- **Topics and entries**: Read next (the list of `read-next.json`), the topics with their papers, research questions,
  results, gaps. A part that is open stands alone in the picture.
- **View settings** with **Set to default**: Shape; Colours (Neon, Vivid, Calm, Deep); Colour by (Topic, Year, Links, Status;
  Year and Links only in the 3D view); a key under it when the colour means the year or the number of links; Layout (the flat
  view only: flat, radial); sliders for how many lines are shown, line width, point size, name size; switches for the topic
  names, **Earlier 2D view** and **View as a list**.
- **Filters**: prior work, questions, results (and each status), gaps (and each kind) on and off; a year up to which papers
  are shown; cited works: all, those joined to two or more, none; lines: all, citations, related.
- **Forces** (the circle and the sphere only): centre, repel, link, distance.

Only what does something in the current view is shown: no Shape on a phone, no forces for a figure, no Layout in the 3D view.

## The card

A point opens a card: on a computer it floats at the right of the picture, on a phone it rises from the bottom (pull down or
press outside to close). The picture moves the chosen point out from under it.

- **A paper**: its kind, topic, organisation and evidence; title; authors and year; how far it was read; its sentence; how many
  papers of the library cite it; **Open the paper note**; "Only around it" (off, 1, 2 or 3 lines away); the other notes of the
  same paper; then its lines in groups (answers, leads, uses, cites, …), each with the other end, the **reason** and the
  **source**; with the names loaded, the cited works it cites and is cited by.
- **An entry of ours**: kind and topic; title and plain sentences; status with its reason, what confirmed it (basis), and
  "Computed with assumed values." where it applies; **Open the report** and **Open the code**; the rows of the verification
  log that checked it; then its lines as above.
- **A line**: its type, both ends, the reason and the source.
- **A topic**: how many papers it has, the entries of ours joined to them, and its papers with their sentences.
- **A cited work**: title and year, the reason when it is on the reading list, a link to the paper (its DOI, else its OpenAlex
  page), which of ours cite it and which of ours it cites.

A source becomes a link: a report's path → its page (`reportHref`), a note's path → `noteHref`, any other path in the
repository → GitHub (`repo`), a URL → itself.

## Phones

Below 760 px (`PHONE_Q`): the circle only, at full point size; one finger moves the picture both ways, two fingers zoom; the
card at the bottom (`max-height: 52dvh`); the window over the picture, closed when a point is opened.

## What is kept, and where

| Choice | Where | Key |
|---|---|---|
| Colour by, Layout | this browser and the server, per member (`site/js/prefs.js` → `/api/prefs` → D1 `member_prefs`) | `site_prefs` → `map: {by, lay}` |
| Shape, Colours, cited works, lines, sliders and forces, topic names, Earlier 2D view, View as a list, the window folded | this browser | `site_graph_shape`, `_colours`, `_works`, `_kinds`, `_set`, `_zone_labels`, `_original`, `_list`, `_win` |

Nothing is stored until somebody chooses: a newcomer gets the first of each list, and Set to default empties the keys again.
`_colours` stays empty until a set is pressed, so a member who chose keeps the choice when the default changes. The prefix
`site_` is the design system's; change it in `graph.js` (`KEY`) and `prefs.js` when two sites share one address.

## Not included here

- **Progress** and **Story**, the two other views of the first site's tab: a page of the plan (boxes, checks, weeks) and the
  questions in their order. They read files of their own (`progress.json`, `story.json`) and were written around that team's
  plan. A site that wants them gives the tab sub-tabs (a `.stick` row above `.mp-frame`; `graph.css` leaves room for it) and
  puts its own views in further panes. `lights()` in `graph.js` is where a set of points is lit together: it holds `report/<id>`, and
  the first site added the points of a story step there (`step/<step>`).
- The first site's own figure, a picture of its subject (see [shapes.md](shapes.md)).
- The "On the map" link on a note's and a report's page: `build_graph.py` `mark_map()` marks them, and the References tab and
  the reports page draw the link (see the SKILL.md, "When to use").
