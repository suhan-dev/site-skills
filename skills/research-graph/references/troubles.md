# Troubles that were fixed

Each one with what was seen, why, and what holds it now. The first part was found in the first site, the second while the
graph was taken out for this skill. A test named in the last column fails if it comes back.

## In the first site

| Seen | Why | Now |
|---|---|---|
| The flat view stopped drawing in the first frames of its opening, on a real canvas with the real data | The hollow signs of the team's own entries asked for a radius below zero while they grew; a 2D canvas throws on a negative radius, and the frame ends there | A point that comes out is smaller than its rim and never below zero. The made-up canvas of `test-graph.mjs` throws on a negative radius too, like a real one |
| Names of the flat view kept the fallback font after the web font arrived | They were measured and kept as pictures before the font had loaded | `document.fonts` → `loadingdone` draws them again (`graph-flat.js`) |
| A long name broke into one long line and one short word | The break was left to the width alone | Two lines of about the same length (`graph-flat.js`, "two lines of about the same length") |
| The flat view stuttered while it moved | Every frame wrote every faint line and every name again | The faint lines are kept as a picture somewhat larger than the screen, each name as a small picture with a rim in the colour of the page |
| The points spread out in one second, the wheel zoomed in steps, a pulled point snapped back, and a press beside the picture left a point chosen | The first flat view was written as a still picture with a quick layout | The movement of an Obsidian-like graph: point by point, neighbours follow a pull, everything swings back slowly, the zoom follows the wheel, a flick glides on, a press on nothing lets go. `test-graph.mjs` holds each of them |
| The opening swung, small points were hard to press, and a drag could leave only empty space on the screen | Springs that overshot; the press used the drawn radius; nothing kept the picture in the window | A calm opening out of the middle, a reach around small points, `bound()` that keeps the picture in. `test-graph.mjs`, sections "The opening", "What answers to a press", "The edge of the picture" |
| One lost connection made the tab look empty ("no papers") until a reload | A failed request was treated as empty data | "Couldn't load this" with Try again. A failed request is forgotten, so opening the tab again, the button, or the connection coming back asks again (`graph-util.js`: `getData`, `notLoaded`) |

Three guards were in the code from the start, not after a fault, and are easy to remove by mistake:

- the names of the small points come in a second file with the stamp of the points; with another stamp (the site was rebuilt
  while the page was open) the page reloads instead of putting names on the wrong points (`build_graph.py` `cited_works`,
  `graph.js` `names()`);
- a graphics card that gives up on WebGL at the start gets a plain canvas in place of the first one, which draws the same
  (`graph-gl.js` `createPainter`; `test-graph-space.mjs`, "The painter");
- after a context loss (a laptop waking up) everything is sent to the card again (`webglcontextrestored`, `painter.restored`).

## In the port

| Seen | Why | Now |
|---|---|---|
| Opening a report's address directly (`#map/graph/report/<id>`) threw `Cannot read properties of undefined (reading 'has')`, and the picture stayed empty. The first site had the same code | The first drawing asked for the lit points of the report before `marks()` had worked them out | `updateSpace()` lights them only when they are there; `marks()` follows a moment later |
| A strip of page above the graph, 28 px, in another colour in dark mode | The rule that takes the page's top padding away used `:has()` inside `:has()`, which CSS does not allow, so the whole rule was dropped | Two `:has()` side by side: `.main:has(>#pane-map.full:not([hidden])):not(:has(>#pane-map>.stick))` |
| `build_graph.py --check` crashed on a site with paper notes but no `research/map/` yet | It read `config.json` to check the notes against | With no `config.json` there is nothing to check the notes against, and no error (`test_graph_build.py`, last section) |
| `build_papers.py` could divide by zero on a very small library | The threshold for a "related" line was worked out from the number of pairs | `max(1, …)` |
| The library's privacy scan reported a token in `build_graph.py` | The pattern that finds keys contained the literal prefix of one kind of token | The prefix is written as `github_(?:pat)_`, which matches the same and is not itself the prefix |
| The demo's verification rows were read wrong ("confirmed without a verified row") | A note with a comma split a row of the CSV | Fields with commas are quoted |
