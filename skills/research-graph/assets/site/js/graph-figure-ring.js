// An example of a shape of the site's own for the research graph (js/graph-shapes.js, addFigure): a thick ring, like a washer. It means
// nothing; it is here to show how a figure is built, so that a team can draw the thing its research is about instead (references/shapes.md).
//
// How a figure works: it is a crowd of places on the surface of a thing, thick where the thing has its edges and thin where it is plain. The
// papers take the places marked as seats, the cited works the others, and nothing else is drawn: no outline, no wireframe. Solids are never
// seen; they only hide what is behind them, so that the thing looks closed.
import { Figure, cloud, addFigure } from "./graph-shapes.js";

const INNER = 0.62, OUTER = 1.18, HALF = 0.17;

/** n: how many papers there are. A generator: the page runs it in slices between two frames (yield where a slice may end). */
export function* ring(n) {
  const f = new Figure("ring"), R = () => f.rnd(), TAU = 2 * Math.PI;
  const at = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
  // the two flat faces: thick near the inner and the outer rim, in drifts between
  for (let i = 0; i < 16000; i++) {
    const top = R() < 0.7, a = TAU * R(), edge = R() < 0.42, out = R() < 0.55, r = edge ? (out ? OUTER - 0.03 * Math.abs(f.bell()) : INNER + 0.03 * Math.abs(f.bell())) : INNER + (OUTER - INNER) * R();
    const drift = cloud(5 * Math.cos(a), 5 * Math.sin(a), 4 * r), y = top ? HALF : -HALF;
    f.puff([...at(r, a, y), 0, top ? 1 : -1, 0], edge ? 2.6 : (0.30 + 0.9 * drift) * (top ? 1 : 0.5), edge ? 0.004 : 0.008);
  }
  yield;
  // the walls, outside and inside: thick at the top and the bottom, where the wall turns into a face
  for (let i = 0; i < 12000; i++) {
    const outside = R() < 0.68, a = TAU * R(), t = R(), rim = t < 0.36, y = rim ? (R() < 0.5 ? 1 : -1) * (HALF - 0.025 * Math.abs(f.bell())) : HALF * (2 * R() - 1);
    const r = outside ? OUTER : INNER, s = outside ? 1 : -1, drift = cloud(7 * Math.cos(a), 6 * y, 3 * s);
    f.puff([...at(r, a, y), s * Math.cos(a), 0, s * Math.sin(a)], rim ? 2.2 : (0.25 + 0.7 * drift) * (outside ? 1 : 0.6), rim ? 0.004 : 0.008);
  }
  yield;
  // seats for the papers: two of three on the top face, the rest on the outside wall, spread evenly round the ring
  for (let i = 0, m = Math.round(1.7 * n); i < m; i++) {
    const a = 2.39996 * i, onTop = i % 3 !== 0, r = onTop ? INNER + (OUTER - INNER) * (0.15 + 0.7 * ((i * 0.618034) % 1)) : OUTER, y = onTop ? HALF : HALF * (1.6 * ((i * 0.381966) % 1) - 0.8);
    f.puff([...at(r, a, y), ...(onTop ? [0, 1, 0] : [Math.cos(a), 0, Math.sin(a)])], 1, 0.01, 1);
  }
  // the solid inside, a little within the surface so that the places on it stay in sight
  const g = 0.02, parts = 48;
  for (let k = 0; k < parts; k++) {
    const a = (TAU * k) / parts, b = (TAU * (k + 1)) / parts, o = OUTER - g, i = INNER + g, h = HALF - g;
    f.quad(at(o, a, -h), at(o, b, -h), at(o, b, h), at(o, a, h));
    f.quad(at(i, a, -h), at(i, b, -h), at(i, b, h), at(i, a, h));
    f.quad(at(i, a, h), at(i, b, h), at(o, b, h), at(o, a, h));
    f.quad(at(i, a, -h), at(i, b, -h), at(o, b, -h), at(o, a, -h));
  }
  return { ...f, home: { yaw: -0.5, pitch: 0.55 } };
}

addFigure("ring", ring);
