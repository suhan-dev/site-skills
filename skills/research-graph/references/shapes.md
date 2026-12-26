# Shapes

The 3D view (`graph-space.js`) stands the same points in one of several shapes. Shape is a choice in the window; a phone always
gets the circle. The skill ships two shapes and a hook for one of the site's own.

| Shape | Name | How the points stand | Forces |
|---|---|---|---|
| Circle | `disc` | a network that arranges itself, after ForceAtlas2 (Jacomy et al. 2014): links pull, points push, a loose hold in the middle. What has many links ends in the core, what has none far out. Shared cited works add pull between papers (`tiesOf`). The edge of the circle comes and goes; it is no drawn circle | centre, repel, link, distance |
| Sphere | `sphere` | a ball that is no perfect one: the crowd on its outside runs together in veins, a few points stand off, the inside is thin enough to look through. Papers sit just under the outside (two of three) or inside | as the circle |
| Your figure | any other name | a crowd of places on the surface of a thing, made by a function of yours (below) | none: a figure has its places |

All of them are worked out in the page from a seeded start, so the same data gives the same picture at every visit, and the
tests can check it without a browser. Nothing is calculated while nothing moves.

## A figure of the site's own

The first site had one figure on a computer: a cut-open picture of the thing its research was about, made of the points
themselves. It is not part of this skill, because it only means something for that subject. The hook it used is, with a
neutral example: `graph-figure-ring.js`, a thick ring like a washer.

```js
import { Figure, cloud, addFigure } from "./graph-shapes.js";

export function* ring(n) {             // n: how many papers (and entries of ours) there are
  const f = new Figure("ring");        // the name seeds its numbers: the same places at every visit
  // … f.puff([x, y, z, nx, ny, nz], weight, fuzz) for every place on the surface, yield now and then …
  // … f.puff([...], 1, 0.01, 1) for the seats of the papers: about 1.7 × n of them …
  // … f.quad(a, b, c, d) for the solid inside …
  return { ...f, home: { yaw: -0.5, pitch: 0.55 } };   // where the camera stands at the start
}
addFigure("ring", ring);
```

Then offer it: `createResearchGraph({ shapes: ["ring", "disc", "sphere"] })`, the first is what a newcomer sees, and import the
file before `graph.js` runs (the demo does both). Give the name its words in `graph-strings.js`: `"mp.space.shape.ring"`, in
English and Korean.

How a figure works:

- **It is drawn by its points only.** No outline, no wireframe, no texture. A place is `[x, y, z]` near the surface with the
  surface's normal `[nx, ny, nz]` (the side it faces), a weight (where places gather thickly: edges, rims, folds) and a fuzz
  (how far it may stray from the surface). `puff` adds a little scatter, and lets a few of them float off.
- **Papers take the seats** (places with the fourth argument `1`): four in five of them on seats, the rest on heavy places.
  Linked papers are given neighbouring seats, starting from a quick 3D layout of the network.
- **Cited works take the other places**, each as near as can be to the papers it is joined to. The crowd is thinned to exactly
  as many places as there are cited works, spread by weight. So a figure is only recognisable with **several hundred cited
  works or more**; with a few dozen it is a scatter. Open the demo with `?many=1` (1,500 made-up cited works) to see the ring
  as a site with a full library would. With a small library, offer the circle and the sphere only.
- **Solids are never seen.** The triangles of `quad` (and `hide`, a box) only hide what is behind them, so the thing looks
  closed. Put them a little inside the surface, so the places on it stay in sight.
- **Yield** between large loops: the page runs the generator in slices between two frames, so the window does not freeze.
- **The camera** starts at `home`, cannot look from far below (pitch down to −0.5), stays over the figure, and stands further
  away when the figure, turned, is larger than the window.
- `Figure` also has `lump(at, half, round, open, {…})` (a block with round corners, places gathering at its edges) and
  `strand(a, b, many, w, {…})` (a line of places that can fray at its end), and `cloud(x, y, z)`, a smooth noise for drifts.

`test-graph-space.mjs` imports every `site/js/graph-figure-*.js` and checks each figure: every point has one place, the same
data gives the same picture, linked papers stand closer than others, and drag, flick, zoom, names and presses work on it. Name
your file that way and it is tested; without a figure those eight checks of the camera are left out (43 checks instead of 54).
