// Where the points of the research graph stand (js/graph-space.js moves and draws them). Pure arithmetic without a page, so
// that tools/test-graph-space.mjs can check it. The same input gives the same picture at every visit.
//
// Every large point is a paper of our list or an entry of our own research map, every small one a paper that ours cite or that cites ours. Nothing is drawn for effect.
// The links decide where a point stands, never the topic. More than half of our links join two topics, so nothing here knows a topic's name:
//   disc    links pull, points push, a loose hold in the middle. What has many links ends up in the core, what has none far out
//   sphere, and any figure that a site adds with addFigure() (js/graph-figure-ring.js is an example): figures. In a figure the papers take the
//   places so that linked ones are neighbours, and every cited work goes as near as can be to those that cite it.
//
// Nothing in this file knows what the research is about: another site can take it as it is.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const FORCES = { centre: 1, repel: 1, link: 1, distance: 1 };

/** Numbers that look random and are the same at every visit. */
export function seeded(key) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** nodes: [{ id }], links: [{ a, b, w }], works: [{ by: [id] }] → the same by number; two reasons for one pair are one line.
 *  works: the ones that nobody here cites are left out; `is` holds the number each had before. */
export function graphOf(nodes, links, works = []) {
  const list = [...nodes].sort((p, q) => (String(p.id) < String(q.id) ? -1 : 1)), at = new Map(list.map((x, i) => [x.id, i]));
  const seen = new Map(), near = list.map(() => []), n = list.length;
  for (const l of links) {
    const a = at.get(l.a), b = at.get(l.b);
    if (a === undefined || b === undefined || a === b) continue;
    const key = Math.min(a, b) * n + Math.max(a, b), w = clamp(Number(l.w) || 0.5, 0.05, 1), old = seen.get(key);
    if (old) { old.w = Math.max(old.w, w); old.types.push(l.type); continue; }
    seen.set(key, { a, b, w, types: [l.type] });
  }
  const edges = [...seen.values()];
  edges.forEach((e, k) => { near[e.a].push([e.b, e.w, k]); near[e.b].push([e.a, e.w, k]); });
  const start = [0], who = [], is = [], leaves = new Float64Array(n);
  works.forEach((w, k) => {
    const by = [...new Set(w.by)].map((id) => at.get(id)).filter((i) => i !== undefined);
    if (!by.length) return;
    for (const i of by) { who.push(i); leaves[i] += 1 / by.length; }
    start.push(who.length); is.push(k);
  });
  return { n, list, at, edges, near, ties: tiesOf(start, who, n), degree: Float64Array.from(near, (l) => l.length), leaves, works: { n: is.length, start: Int32Array.from(start), who: Int32Array.from(who), is: Int32Array.from(is) } };
}

/** Two of our papers with many works in common belong together, also without a line of their own: in the first site, two papers that more than
 *  400 works cite together stood at opposite ends of the picture, with those works strewn all across it. → [paper, paper, strength 0 to 1]. A
 *  work that many of ours cite says little about any two of them. */
function tiesOf(start, who, n) {
  const sum = new Map(), out = [];
  for (let w = 0; w + 1 < start.length; w++) {
    const a = start[w], k = start[w + 1] - a;
    if (k > 1 && k <= 30) for (let p = a; p < a + k; p++) for (let q = p + 1; q < a + k; q++) { const key = Math.min(who[p], who[q]) * n + Math.max(who[p], who[q]); sum.set(key, (sum.get(key) || 0) + 1 / (k - 1)); }
  }
  for (const [key, s] of sum) if (s >= 2) out.push([Math.floor(key / n), key % n, s / (s + 25)]);
  return out;
}

/* ---------- a network that arranges itself ---------- */
/** After ForceAtlas2 (Jacomy et al. 2014, doi 10.1371/journal.pone.0098679): the push grows with the links of both points, so that a hub keeps
 *  room for its own; the pull is logarithmic, so that what belongs together comes together. A generator: the page runs it in
 *  slices between two frames. `tall`: a window that is higher than wide. */
export function* network(g, dims, { forces = FORCES, tall = false, steps = dims === 3 ? 240 : 300, from = null } = {}) {
  const { n, edges, degree, ties = [] } = g, f = { ...FORCES, ...forces }, d3 = dims === 3;
  const [x, y, z, fx, fy, fz, ox, oy, oz] = Array.from({ length: 9 }, () => new Float64Array(n)), pos = new Float64Array(3 * n);
  if (!n) return pos;
  const mass = Float64Array.from(degree, (d, i) => 1 + d ** 0.9 + 0.30 * (g.leaves?.[i] || 0) ** 0.8), order = [...degree.keys()].sort((a, b) => degree[b] - degree[a] || a - b), rnd = seeded("network");
  order.forEach((i, k) => { // the best linked in the middle, the rest around it
    const r = 4 * Math.sqrt(k + 0.5), a = k * 2.39996323;
    x[i] = r * Math.cos(a) + rnd(); y[i] = r * Math.sin(a) + rnd(); z[i] = d3 ? r * (rnd() * 1.6 - 0.8) : 0;
  });
  if (from) for (let i = 0; i < n; i++) { x[i] = 90 * from[3 * i]; y[i] = 90 * from[3 * i + 1]; z[i] = d3 ? 90 * from[3 * i + 2] : 0; } // a slider goes on from what is on the screen
  const repel = 9 * f.repel, pull = 1.5 * f.link, wide = tall ? [1.32, 0.84] : [0.84, 1.32], hold = 1.25 * f.centre * Math.sqrt(n / 400), rest = 6 * (f.distance - 1);
  let speed = 1;
  for (let t = 0; t < steps; t++) {
    ox.set(fx); oy.set(fy); oz.set(fz);
    fx.fill(0); fy.fill(0); fz.fill(0);
    for (let i = 0; i < n; i++) {
      const xi = x[i], yi = y[i], zi = z[i], mi = mass[i] * repel;
      let sx = 0, sy = 0, sz = 0;
      for (let j = i + 1; j < n; j++) {
        const dx = xi - x[j], dy = yi - y[j], dz = zi - z[j], s = mi * mass[j] / (dx * dx + dy * dy + dz * dz + 0.5);
        sx += dx * s; sy += dy * s; sz += dz * s;
        fx[j] -= dx * s; fy[j] -= dy * s; fz[j] -= dz * s;
      }
      fx[i] += sx; fy[i] += sy; fz[i] += sz;
    }
    for (const { a, b, w } of edges) {
      const dx = x[b] - x[a], dy = y[b] - y[a], dz = z[b] - z[a], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9;
      const s = pull * 14 * (0.35 + w) * Math.log(1 + Math.max(0, d - rest)) / d;
      fx[a] += dx * s; fy[a] += dy * s; fz[a] += dz * s; fx[b] -= dx * s; fy[b] -= dy * s; fz[b] -= dz * s;
    }
    for (const [a, b, w] of ties) {
      const dx = x[b] - x[a], dy = y[b] - y[a], dz = z[b] - z[a], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9, s = pull * 70 * w * Math.log(1 + Math.max(0, d - rest)) / d;
      fx[a] += dx * s; fy[a] += dy * s; fz[a] += dz * s; fx[b] -= dx * s; fy[b] -= dy * s; fz[b] -= dz * s;
    }
    let swing = 0, go = 0;
    for (let i = 0; i < n; i++) {
      const d = Math.sqrt(x[i] * x[i] + y[i] * y[i] + z[i] * z[i]) + 1e-9, s = -hold * mass[i] * (7 + 0.035 * d) / d;
      fx[i] += x[i] * s * wide[0]; fy[i] += y[i] * s * wide[1]; fz[i] += z[i] * s;
      swing += mass[i] * Math.hypot(fx[i] - ox[i], fy[i] - oy[i], fz[i] - oz[i]);
      go += mass[i] * 0.5 * Math.hypot(fx[i] + ox[i], fy[i] + oy[i], fz[i] + oz[i]);
    }
    speed = Math.min(speed * 1.5, go / (swing + 1e-9), 12);
    const cool = t < steps * 0.7 ? 1 : 1 - 0.9 * (t / steps - 0.7) / 0.3;
    for (let i = 0; i < n; i++) {
      const s = cool * 0.5 * speed / (1 + speed * Math.sqrt(Math.hypot(fx[i] - ox[i], fy[i] - oy[i], fz[i] - oz[i]))), l = Math.hypot(fx[i], fy[i], fz[i]) * s, m = l > 14 ? s * 14 / l : s;
      x[i] += fx[i] * m; y[i] += fy[i] * m; z[i] += fz[i] * m;
    }
    if (t % 6 === 5) yield t / steps;
  }
  for (const v of [x, y, z]) { const s = [...v].sort((a, b) => a - b), m = (s[Math.floor(n * 0.03)] + s[Math.floor((n - 1) * 0.97)]) / 2; for (let i = 0; i < n; i++) v[i] -= m; } // the body in the middle, not its weight
  const far = Float64Array.from(x, (_, i) => Math.hypot(x[i], y[i], z[i])), linked = [...far.keys()].filter((i) => degree[i] > 1), sorted = (linked.length ? linked : [...far.keys()]).map((i) => far[i]).sort((a, b) => a - b);
  const size = sorted[Math.floor((sorted.length - 1) * 0.9)] || 1;
  // A little air for the core: nothing is moved past another point, only the distances to the middle are drawn out.
  for (let i = 0; i < n; i++) {
    const r = far[i] / size, k = r ? 1.22 * (r < 1 ? r ** 0.90 : 1 + 0.62 * (r - 1) / (1 + 0.55 * (r - 1))) / r / size : 0;
    x[i] *= k; y[i] *= k; z[i] *= k;
  }
  // no two points on each other
  const gap = (d3 ? 0.075 : 0.052) * Math.sqrt(700 / Math.max(300, n));
  for (let t = 0; t < 14; t++) {
    const byX = [...x.keys()].sort((a, b) => x[a] - x[b]);
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      const i = byX[p], j = byX[q], dx = x[j] - x[i];
      if (dx > gap) break;
      const dy = y[j] - y[i], dz = z[j] - z[i], d = Math.hypot(dx, dy, dz);
      if (d >= gap) continue;
      const s = d > 1e-9 ? 0.5 * (gap - d) / d : 0;
      x[i] -= dx * s; y[i] -= dy * s || 1e-4; z[i] -= dz * s; x[j] += dx * s; y[j] += dy * s; z[j] += dz * s;
    }
  }
  for (let i = 0; i < n; i++) { pos[3 * i] = x[i]; pos[3 * i + 1] = y[i]; pos[3 * i + 2] = d3 ? z[i] : 0; }
  return pos;
}

/* ---------- a figure ---------- */
// A figure is a crowd of places on the surface of a thing, thick where the thing has its edges and thin where it is plain; the papers take
// these places, and nothing else is drawn. A place: [x, y, z, normal x, y, z, weight, seat]. The normal says which way the surface looks: what
// looks away is dark, and the rim, where the surface turns, is bright. seat: 1 for a place that a paper of ours should have (the figure's marks: the papers go there first, the cited works around them). Solids are never seen;
// they hide what is behind them.
/** Thick and thin, 0 to 1. */
export const cloud = (x, y, z) => 0.5 + 0.25 * Math.sin(x + 1.3 * Math.sin(0.7 * y + z)) + 0.25 * Math.sin(1.9 * y - 1.1 * z + 1.7 * Math.sin(0.6 * x + 2));
export class Figure {
  constructor(key) { this.rnd = seeded(key); this.pool = []; this.solid = []; }
  bell() { return Math.sqrt(-2 * Math.log(1 - 0.9999 * this.rnd())) * Math.cos(6.283 * this.rnd()); }
  /** A place near a surface: most lie close to it, a few float. */
  puff([x, y, z, a, b, c], w, fuzz = 0.006, seat = 0) { const far = !seat && this.rnd() < 0.06 ? 4 : 1, e = fuzz * far, g = e * this.bell(); this.pool.push([x + a * g + e * 0.7 * this.bell(), y + b * g + e * 0.7 * this.bell(), z + c * g + e * 0.7 * this.bell(), a, b, c, far > 1 ? w * 0.4 : w, seat]); }
  /** A block with round corners. `open` names the sides that can be seen, `edge` the part of the places that gathers at its edges. */
  lump(at, half, round, open, { many, w = 1, fuzz = 0.006, edge = 0.5, plain = 0.4, back = 0.6 }) {
    const [X, Y, Z] = half, faces = [["f", X * Y], ["b", X * Y], ["t", X * Z], ["r", Y * Z], ["l", Y * Z]].filter(([k]) => open[k]), all = faces.reduce((t, v) => t + v[1], 0);
    if (!all) return;
    for (let i = 0; i < many; i++) {
      let u = this.rnd() * all, k = 0; while (k < faces.length - 1 && u > faces[k][1]) u -= faces[k++][1];
      const near = this.rnd() < edge, which = this.rnd() < 0.5, free = () => 2 * this.rnd() - 1, brim = () => (this.rnd() < 0.5 ? -1 : 1) * (1 - Math.min(1, 0.05 * Math.abs(this.bell()))), a = near && which ? brim() : free(), b = near && !which ? brim() : free();
      const q = { f: [a, b, 1], b: [a, b, -1], t: [a, 1, b], r: [1, a, b], l: [-1, a, b] }[faces[k][0]].map((v, j) => clamp(v, -1, 1) * half[j]);
      const core = q.map((v, j) => clamp(v, round - half[j], half[j] - round)), d = q.map((v, j) => v - core[j]), l = Math.hypot(...d) || 1, v = [...core.map((c, j) => at[j] + c + d[j] / l * round), ...d.map((c) => c / l)];
      this.puff(v, w * (faces[k][0] === "b" ? back : 1) * (near ? 1 : plain * (0.35 + 1.3 * cloud(6 * v[0], 9 * v[1], 7 * v[2]))), fuzz);
    }
  }
  /** A strand from a to b; `fray`: its last part comes loose. */
  strand(a, b, many, w, { fuzz = 0.005, fray = 0, n = [0.2, 0.75, 0.6] } = {}) {
    for (let i = 0; i < many; i++) { const t = (i + this.rnd()) / many, loose = fray && t > 1 - fray ? (t - 1 + fray) / fray : 0; this.puff([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, ...n], w * (1 - 0.8 * loose), fuzz * (1 + 3 * loose)); }
  }
  quad(a, b, c, d) { this.solid.push([...a, ...b, ...c, ...a, ...c, ...d]); }
  hide([x0, x1], [y0, y1], [z0, z1], g = 0.02) {
    const q = (i, j, k) => [i ? x1 - g : x0 + g, j ? y1 - g : y0 + g, k ? z1 - g : z0 + g];
    this.quad(q(0, 0, 0), q(1, 0, 0), q(1, 1, 0), q(0, 1, 0)); this.quad(q(0, 0, 1), q(1, 0, 1), q(1, 1, 1), q(0, 1, 1));
    this.quad(q(0, 0, 0), q(0, 1, 0), q(0, 1, 1), q(0, 0, 1)); this.quad(q(1, 0, 0), q(1, 1, 0), q(1, 1, 1), q(1, 0, 1));
    this.quad(q(0, 1, 0), q(1, 1, 0), q(1, 1, 1), q(0, 1, 1)); this.quad(q(0, 0, 0), q(1, 0, 0), q(1, 0, 1), q(0, 0, 1));
  }
}

// A ball that is no perfect one: its outside swells and sinks a little, the crowd on it runs together in veins, some stand off, and the inside is
// thin enough to look through.
function* sphere(n) {
  const f = new Figure("sphere"), R = () => f.rnd(), out = (x, y, z) => 1.12 + 0.050 * Math.sin(2.3 * x + 1.1 * y + 0.4) + 0.040 * Math.sin(2.9 * y - 1.7 * z + 1.9) + 0.026 * Math.sin(5.1 * z + 3.3 * x);
  const vein = (x, y, z) => { const a = Math.sin(3.1 * x + 1.9 * Math.sin(2.2 * y + 1) + 0.6), b = Math.sin(3.7 * y + 1.7 * Math.sin(2.6 * z + 2)), c = Math.sin(3.3 * z + 1.8 * Math.sin(2.4 * x)); return (1 - Math.min(Math.abs(a), Math.abs(b), Math.abs(c))) ** 5; };
  const way = () => { const u = 2 * R() - 1, a = 6.283 * R(), k = Math.sqrt(1 - u * u); return [k * Math.cos(a), u, k * Math.sin(a)]; };
  for (let i = 0; i < 42000; i++) { const [x, y, z] = way(), r = out(x, y, z), v = vein(x, y, z); f.puff([x * r, y * r, z * r, x, y, z], 0.42 + 1.9 * v, 0.007 + 0.012 * (1 - v)); if (i % 14000 === 13999) yield; }
  for (let i = 0; i < 1500; i++) { const [x, y, z] = way(), r = out(x, y, z) * (1.02 - 0.14 * Math.log(1 - 0.92 * R())); f.puff([x * r, y * r, z * r, x, y, z], 0.2, 0.01); }
  for (let i = 0; i < 9000; i++) { const [x, y, z] = way(), r = 0.95 * R() ** 0.5; f.puff([x * r, y * r, z * r, 0, 0, 0], 0.3, 0.01); }
  for (let i = 0, m = Math.round(1.7 * n); i < m; i++) { // ours: two of three just under the outside, the rest inside
    const u = 1 - (2 * i + 1) / m, a = 2.39996 * i, k = Math.sqrt(1 - u * u), x = k * Math.cos(a), y = u, z = k * Math.sin(a), deep = i % 3 === 0, r = out(x, y, z) * (deep ? 0.30 + 0.55 * R() ** 0.6 : 0.985);
    f.puff([x * r, y * r, z * r, ...(deep ? [0, 0, 0] : [x, y, z])], deep ? 0.8 : 1, 0.012, 1);
  }
  return { ...f, home: { yaw: -0.4, pitch: 0.24 } };
}

/* ---------- who stands where ---------- */
/** `count` places out of a crowd: a heavy place is taken sooner and leaves less room around it. First far apart, then closer and closer. */
function* thin(pool, count, key, taken = []) {
  const rnd = seeded(key), n = pool.length, order = Int32Array.from({ length: n }, (_, i) => i), rank = Float64Array.from(pool, (p) => -Math.log(1e-9 + rnd()) / Math.max(0.01, p[6])), out = [], used = new Uint8Array(n);
  order.sort((a, b) => rank[a] - rank[b]);
  const size = 1 << 16, head = new Int32Array(size), next = [], all = [...taken], cell = (x, y, z) => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (size - 1);
  for (let gap = 2.6 / Math.sqrt(count), pass = 0; out.length < count && pass < 22; gap *= 0.8, pass++) {
    const c = gap * 2.2, put = (p, i) => { const h = cell(Math.floor(p[0] / c), Math.floor(p[1] / c), Math.floor(p[2] / c)); next[i] = head[h]; head[h] = i + 1; };
    head.fill(0); all.forEach(put);
    for (const i of order) {
      if (used[i]) continue;
      const p = pool[i], own = Math.min(c, gap / Math.sqrt(Math.max(0.2, p[6]))), r = own * own, a = Math.floor(p[0] / c), b = Math.floor(p[1] / c), d = Math.floor(p[2] / c);
      let free = true;
      for (let x = a - 1; free && x <= a + 1; x++) for (let y = b - 1; free && y <= b + 1; y++) for (let z = d - 1; free && z <= d + 1; z++) for (let k = head[cell(x, y, z)]; k; k = next[k - 1]) { const q = all[k - 1]; if ((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2 < r) { free = false; break; } }
      if (!free) continue;
      used[i] = 1; out.push(p); put(p, all.length); all.push(p);
      if (out.length >= count) break;
    }
    yield;
  }
  for (const i of order) { if (out.length >= count) break; if (!used[i]) { used[i] = 1; out.push(pool[i]); } }
  while (out.length < count && out.length) { const p = out[Math.floor(rnd() * out.length)]; out.push([p[0] + 0.02 * (rnd() - 0.5), p[1] + 0.02 * (rnd() - 0.5), p[2] + 0.02 * (rnd() - 0.5), p[3], p[4], p[5], p[6], 0]); } // more papers than places
  return out;
}

/** Pushes the small ones apart where they stand on each other, and off the papers; the papers stay. */
function* loosen(S, T, room, gap, rounds = 26) {
  const m = S.length / 3, n = T.length / 3, size = 1 << 16, head = new Int32Array(size), next = new Int32Array(m + n), cell = (x, y) => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) & (size - 1);
  let wide = gap; for (const r of room) wide = Math.max(wide, r);
  const c = wide, at = (k, j) => (k < m ? S[3 * k + j] : T[3 * (k - m) + j]);
  for (let t = 0; t < rounds; t++) {
    head.fill(0);
    for (let k = 0; k < m + n; k++) { const h = cell(Math.floor(at(k, 0) / c), Math.floor(at(k, 1) / c)); next[k] = head[h]; head[h] = k + 1; }
    for (let i = 0; i < m; i++) {
      const x = S[3 * i], y = S[3 * i + 1], a = Math.floor(x / c), b = Math.floor(y / c);
      let mx = 0, my = 0;
      for (let p = a - 1; p <= a + 1; p++) for (let q = b - 1; q <= b + 1; q++) for (let k = head[cell(p, q)]; k; k = next[k - 1]) {
        const j = k - 1; if (j === i) continue;
        const want = j < m ? gap : room[j - m], dx = x - at(j, 0), dy = y - at(j, 1), d = Math.sqrt(dx * dx + dy * dy);
        if (d >= want) continue;
        const s = (j < m ? 0.42 : 0.8) * (want - d) / (d + 1e-6); mx += dx * s; my += dy * s + (d < 1e-6 ? 1e-3 * (i - j) / m : 0);
      }
      const l = Math.hypot(mx, my), k = l > gap ? gap / l : 1;
      S[3 * i] += mx * k; S[3 * i + 1] += my * k;
    }
    yield 0.9;
  }
}

/** The works that our papers cite, around the papers of a network. Cited by one of ours: beside it. By several: between them. */
function* around(g, T) {
  const { n: m, start, who } = g.works, S = new Float64Array(3 * m), D = new Float64Array(3 * m), rnd = seeded("around"), nth = new Int32Array(g.n), phase = Float64Array.from({ length: g.n }, () => 6.283 * rnd());
  if (!m) return { S, D };
  const step = 1.45 / Math.sqrt(m), bell = () => Math.sqrt(-2 * Math.log(1 - 0.9999 * rnd())) * Math.cos(6.283 * rnd());
  const same = new Map(), of = Array.from({ length: m }, (_, w) => { const key = who.subarray(start[w], start[w + 1]).join(), l = same.get(key) || { n: 0, j: 0, turn: 6.283 * rnd() }; l.n++; same.set(key, l); return l; }); // many that the same papers cite need room
  for (let w = 0; w < m; w++) {
    const a = start[w], k = start[w + 1] - a, l = of[w]; let x = 0, y = 0;
    for (let q = a; q < a + k; q++) { x += T[3 * who[q]] / k; y += T[3 * who[q] + 1] / k; }
    if (k === 1) { const i = who[a], j = nth[i]++, r = step * Math.sqrt(j + 1.6) * (0.75 + 0.5 * rnd()), t = 2.39996 * j + phase[i]; x += r * Math.cos(t); y += r * Math.sin(t); } else if (l.n > 9) { const j = l.j++, r = step * Math.sqrt(j + 0.6) * (0.75 + 0.5 * rnd()), t = 2.39996 * j + l.turn; x += r * Math.cos(t); y += r * Math.sin(t); } else { x += 0.05 * bell(); y += 0.05 * bell(); }
    S[3 * w] = x; S[3 * w + 1] = y;
    if (w % 3000 === 2999) yield 0.85;
  }
  yield* loosen(S, T, Float64Array.from(g.degree, (d) => 0.012 + 0.0035 * Math.sqrt(d)), 1.75 / Math.sqrt(m));
  return { S, D };
}

/** Every work on a place of the figure, as near as can be to the papers that cite it: two change places whenever that brings them nearer. */
function* lodge(g, T, places) {
  const { n: m, start, who } = g.works, S = new Float64Array(3 * m), D = new Float64Array(3 * m), E = new Float64Array(m), rnd = seeded("lodge"), slot = new Int32Array(m), on = new Int32Array(m);
  if (!m) return { S, D };
  const mean = new Float64Array(3 * m), load = new Float64Array(g.n), most = 10;
  for (let w = 0; w < m; w++) { const k = start[w + 1] - start[w]; for (let q = start[w]; q < start[w + 1]; q++) { load[who[q]] += 1 / k; for (let j = 0; j < 3; j++) mean[3 * w + j] += T[3 * who[q] + j] / k; } }
  const slice = Math.max(1, Math.round(Math.sqrt(m) * 0.8)), byX = [...slot.keys()].sort((a, b) => places[a][0] - places[b][0]), them = [...slot.keys()].sort((a, b) => mean[3 * a] - mean[3 * b]);
  for (let s = 0; s < m; s += slice) { const here = byX.slice(s, s + slice).sort((a, b) => places[a][1] - places[b][1]), w = them.slice(s, s + slice).sort((a, b) => mean[3 * a + 1] - mean[3 * b + 1]); w.forEach((i, k) => { slot[i] = here[k]; on[here[k]] = i; }); }
  yield 0.92;
  const near = []; // the places around every paper
  for (let i = 0; i < g.n; i++) {
    const want = Math.min(m, Math.round(10 + 2.2 * load[i])), x = T[3 * i], y = T[3 * i + 1], z = T[3 * i + 2], d = new Float64Array(m);
    for (let p = 0; p < m; p++) { const q = places[p]; d[p] = (q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2; }
    const bins = new Int32Array(400); for (let p = 0; p < m; p++) bins[Math.min(399, Math.floor(60 * Math.sqrt(d[p])))]++;
    let b = 0, sum = 0; while (b < 399 && (sum += bins[b]) < want) b++;
    const edge = ((b + 1) / 60) ** 2, list = []; for (let p = 0; p < m; p++) if (d[p] < edge) list.push(p);
    near.push(list.length ? list : [0]); if (i % 24 === 23) yield 0.94;
  }
  const cost = (w, p) => { const q = places[p], a = start[w], k = Math.min(most, start[w + 1] - a); let c = 0; for (let j = a; j < a + k; j++) { const o = 3 * who[j]; c += Math.log(1 + 9 * Math.sqrt((q[0] - T[o]) ** 2 + (q[1] - T[o + 1]) ** 2 + (q[2] - T[o + 2]) ** 2)); } return c / Math.sqrt(k); };
  for (let t = 0; t < 26 * m; t++) {
    if (t % 6000 === 5999) yield 0.96;
    const a = Math.floor(rnd() * m), p = who[start[a] + Math.floor(rnd() * (start[a + 1] - start[a]))], to = near[p][Math.floor(rnd() * near[p].length)], b = on[to], was = slot[a];
    if (a === b) continue;
    if (cost(a, to) + cost(b, was) < cost(a, was) + cost(b, to)) { slot[a] = to; slot[b] = was; on[to] = a; on[was] = b; }
  }
  for (let w = 0; w < m; w++) for (let j = 0; j < 3; j++) { S[3 * w + j] = places[slot[w]][j]; D[3 * w + j] = places[slot[w]][3 + j]; }
  for (let w = 0; w < m; w++) E[w] = clamp(0.62 + 0.42 * Math.sqrt(places[slot[w]][6]), 0.7, 1.4);
  return { S, D, E };
}

/** Papers on the places of a figure, linked ones side by side. It starts from the network in space and lets two points change places
 *  whenever their links get shorter by it. */
function* seat(g, seats, from) {
  const { n, near } = g, pos = new Float64Array(3 * n), slot = new Int32Array(n), who = new Int32Array(n), rnd = seeded("seat");
  const byX = [...seats.keys()].sort((a, b) => seats[a][0] - seats[b][0]), nodes = [...slot.keys()].sort((a, b) => from[3 * a] - from[3 * b]);
  // slices along the figure; inside a slice by height
  const slice = Math.max(1, Math.round(Math.sqrt(n) * 0.9));
  for (let s = 0; s < n; s += slice) {
    const here = byX.slice(s, s + slice).sort((a, b) => seats[a][1] - seats[b][1]), them = nodes.slice(s, s + slice).sort((a, b) => from[3 * a + 1] - from[3 * b + 1]);
    them.forEach((i, k) => { slot[i] = here[k]; who[here[k]] = i; });
  }
  const close = [];
  for (const p of seats) {
    close.push(seats.map((q, j) => [(p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2, j]).sort((a, b) => a[0] - b[0]).slice(1, 13).map((v) => v[1]));
    if (close.length % 24 === 0) yield 0.85;
  }
  const cost = (i, at, not) => { const p = seats[at]; let c = 0; for (const [j, w] of near[i]) { if (j === not) continue; const q = seats[slot[j]]; c += (0.3 + w) * Math.log(1 + 7 * Math.sqrt((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2)); } return c; };
  const linked = nodes.filter((i) => near[i].length);
  for (let t = 0; t < 90 * linked.length; t++) {
    if (t % 1500 === 1499) yield 0.9;
    const a = linked[Math.floor(rnd() * linked.length)], b = near[a][Math.floor(rnd() * near[a].length)][0], around = close[slot[b]], to = around[Math.floor(rnd() * around.length)], c = who[to], was = slot[a];
    if (c === a || c === undefined) continue;
    if (cost(a, to, c) + cost(c, was, a) < cost(a, was, c) + cost(c, to, a)) { slot[a] = to; slot[c] = was; who[to] = a; who[was] = c; }
  }
  const face = new Float64Array(3 * n); // which way the surface looks where a paper sits; a place inside the figure (normal 0, 0, 0) looks nowhere
  for (let i = 0; i < n; i++) { pos.set(seats[slot[i]].slice(0, 3), 3 * i); face.set(seats[slot[i]].slice(3, 6), 3 * i); }
  return { pos, face };
}

const CROWD = new Map(), FIGURES = { sphere };
/** A shape of the site's own: `make(n)` is a generator like sphere() above (n: how many papers); it fills a Figure and returns
 *  { ...figure, home: { yaw, pitch } }. Give it a name that is not "disc". See references/shapes.md and js/graph-figure-ring.js. */
export function addFigure(name, make) { if (name === "disc") throw new Error("disc is the flat network"); FIGURES[name] = make; for (const k of CROWD.keys()) if (k.startsWith(name + " ")) CROWD.delete(k); }
export const figures = () => Object.keys(FIGURES);
/** Everything about a shape that does not change while it is on the screen. A generator, like network().
 *  → pos: where the papers stand, face: which way they look; S and D: the same for the cited works; solid: triangles that hide what is behind */
export function* shaping(shape, g, options = {}) {
  if (!FIGURES[shape]) {
    const pos = yield* network(g, 2, options);
    return { shape, pos, face: null, ...(yield* around(g, pos)), solid: [], home: { yaw: 0, pitch: 0 } };
  }
  const from = yield* network(g, 3, { steps: 130 }), key = `${shape} ${g.n} ${g.works.n}`;
  yield 0.6;
  if (!CROWD.has(key)) {
    const f = yield* FIGURES[shape](g.n), cells = f.pool.filter((p) => p[7]), rest = f.pool.filter((p) => !p[7]), first = yield* thin(cells, Math.min(cells.length, Math.round(0.8 * g.n)), "cells");
    const seats = [...first, ...(yield* thin(rest.filter((p) => p[6] > 0.22), g.n - first.length, "seats", first))], taken = new Set(seats);
    CROWD.set(key, { seats, places: yield* thin([...rest, ...cells].filter((p) => !taken.has(p)), g.works.n, "places", seats), solid: f.solid, home: f.home });
  }
  const { seats, places, solid, home } = CROWD.get(key), s = g.n ? yield* seat(g, seats, from) : { pos: new Float64Array(0), face: null };
  return { shape, ...s, ...(yield* lodge(g, s.pos, places)), solid, home };
}
export function shapeOf(shape, g, options) { const job = shaping(shape, g, options); let r = job.next(); while (!r.done) r = job.next(); return r.value; }

/** The order in which the points are born: a few hubs, then along the links. parent: the point somebody comes out of. */
export function births(g) {
  const { n, near, degree } = g, rank = new Int32Array(n).fill(-1), parent = new Int32Array(n).fill(-1), hubs = [...degree.keys()].sort((a, b) => degree[b] - degree[a] || a - b), rnd = seeded("birth");
  let next = 0, seed = 0, ring = [];
  const start = () => { while (seed < n && rank[hubs[seed]] >= 0) seed++; if (seed < n) { rank[hubs[seed]] = next++; ring.push([rnd(), hubs[seed]]); } };
  start(); start(); start();
  while (next < n) {
    if (!ring.length) { start(); continue; }
    ring.sort((a, b) => a[0] - b[0]);
    const [t, i] = ring.shift();
    for (const [j] of near[i]) if (rank[j] < 0) { rank[j] = next++; parent[j] = i; ring.push([t + 0.2 + rnd(), j]); }
  }
  return { rank, parent };
}
