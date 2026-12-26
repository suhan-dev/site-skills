// The research graph as a light body. Every large point is a paper of our list or an entry of our own research map (a question, a result), every
// small one a paper that ours cite or one that cites two or more of ours. Every line is a link between two of them. The links place the points (js/graph-shapes.js), the topics colour them (js/graph-tones.js), js/graph-gl.js paints;
// this file moves the points, holds the camera and answers the reader. Nothing is drawn that is not in the data.
//
// Nothing is calculated while nothing moves. Nothing in this file knows what the research is about: another site can take it as it is.
import { graphOf, shaping, births, seeded, FORCES } from "./graph-shapes.js";
import { labOf, rgbOf, mixLab, rampAt, ownTone, topicRow, PALETTES } from "./graph-tones.js";
import { createPainter, strip } from "./graph-gl.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const soft = (t) => { const v = clamp(t, 0, 1); return v * v * (3 - 2 * v); };
const pack = ([r, g, b], a) => ((clamp(Math.round(255 * a), 0, 255) << 24) | (b << 16) | (g << 8) | r) >>> 0;
const REACH = 8.5, GROWING = 1900, GLIDE = 5.5, SIDES = [0, -22, 22, -42, 42, -62, 62], FONT = '-apple-system,BlinkMacSystemFont,"SF Pro Text","Apple SD Gothic Neo","Segoe UI",sans-serif';
export const LOOK = { points: 1, lines: 1, share: 0.6, names: 1 };

export function createSpaceGraph(canvas, { shape = "disc", workName, onWork, onPick, onClear, onTopic, onSay, onSettled } = {}) {
  const first_ = document.createElement("canvas"), pen = canvas.getContext("2d");
  first_.setAttribute("aria-hidden", "true"); first_.className = "gs-paint";
  first_.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  canvas.before(first_);
  const painter = createPainter(first_), under = painter.canvas, still = matchMedia("(prefers-reduced-motion:reduce)");
  let W = 0, H = 0, dpr = 1, fine = 1, visible = false, frame = 0, last = 0;
  let theme = { background: "#fff", ink: "#333", line: "#99a", accent: "#07f", palette: PALETTES[0] }, dark = false, back = [255, 255, 255];
  let look = { ...LOOK }, forces = { ...FORCES }, names = true, shadeBy = "topic";
  let inset = { l: 0, r: 0, t: 0, b: 0 };

  /* ---------- the data ---------- */
  let g = graphOf([], []), nodes = [], groups = [], group = new Int32Array(0), row = [], signature = "", order = null;
  let P = new Float64Array(0), V = P, T = P, N = null, born = P, out = new Uint8Array(0), base = P, shade = P, hot = P, flash = P, tone = [], paint8 = [], threads = [];
  let shapes = new Map(), job = null, now_ = null, bounds = null;
  let lines = strip(7, 1), lights = strip(5, 1), sx = P, sy = P, sr = P, sz = P;
  const slot = (id) => (id == null ? -1 : g.at.get(id) ?? -1);
  const LOST = -1e9;

  function setData({ nodes: list = [], edges = [], works: cited = [] } = {}) {
    const mark = list.map((x) => `${x.id} ${x.group}`).sort().join("|") + "#" + cited.length + "#" + edges.length + "#" + edges.reduce((s, e) => s + e.a.length * 3 + e.b.length * 7 + (e.w || 0), 0).toFixed(3);
    const same = mark === signature, old = new Map(g.list.map((x, i) => [x.id, i])), [P0, V0, b0, s0] = [P, V, born, shade];
    signature = mark;
    if (same) { nodes = g.list.map((x) => list.find((y) => y.id === x.id) || x); g.list = nodes; for (const x of groups) x.label = (nodes.find((y) => y.group === x.id) || x).groupLabel; request(); return; }
    g = graphOf(list, edges, cited); nodes = g.list;
    const n = g.n, seen = new Map();
    nodes.forEach((x) => { if (!seen.has(x.group)) seen.set(x.group, { id: x.group, label: x.groupLabel, own: !!x.own, size: 0 }); seen.get(x.group).size++; });
    groups = [...seen.values()];
    const at = new Map(groups.map((x, i) => [x.id, i]));
    group = Int32Array.from(nodes, (x) => at.get(x.group));
    row = topicRow(groups.length, Int32Array.from(group, (k) => (groups[k].own ? -1 : k)), g.edges).filter((k) => !groups[k].own);
    [P, V, T] = [0, 1, 2].map(() => new Float64Array(3 * n));
    [born, shade, hot, flash, sx, sy, sr, sz] = Array.from({ length: 8 }, () => new Float64Array(n));
    shade.fill(1); born.fill(Infinity); out = new Uint8Array(n); N = null;
    nodes.forEach((x, i) => { const o = old.get(x.id); if (o === undefined || b0[o] === Infinity) return; born[i] = b0[o]; out[i] = 1; shade[i] = s0[o]; for (let k = 0; k < 3; k++) { P[3 * i + k] = P0[3 * o + k]; V[3 * i + k] = V0[3 * o + k]; } });
    base = Float64Array.from(nodes, (x, i) => { const r = clamp(1.05 + 0.60 * Math.sqrt(g.degree[i]), 1.3, 8.2); return x.own ? clamp(r + 0.5, 2.2, 5.0) : r; });
    threads = g.edges.map((e) => ({ ...e, on: 1 })); ranks();
    lines = strip(7, threads.length + 512); lights = strip(5, n + 128);
    order = births(g); shapes = new Map(); now_ = null; body = null; tags = [];
    crowd(cited); colours(); states(); arrange();
  }

  /* The cited works. data: x, y, z, normal, size, light of each; off: where it stands from the paper it goes with, was: where it came from. */
  let w_ = { n: 0 }, body = null;
  function crowd(cited) {
    const { n, start, who, is } = g.works, all = who.length;
    w_ = { n, start, who, is, year: Int32Array.from(is, (k) => +cited[k].year || 0), data: new Float32Array(8 * n), tones: new Uint8Array(4 * n).fill(255), moved: 1, tinted: 1, with: new Int32Array(n), off: new Float32Array(3 * n), was: new Float32Array(3 * n),
      since: new Float64Array(n).fill(Infinity), long: new Float32Array(n).fill(900), size: new Float32Array(n), shade: new Float32Array(n).fill(1), aim: new Float32Array(n).fill(1), go: false, x: new Float32Array(n), y: new Float32Array(n),
      spokes: { count: all, data: new Float32Array(7 * all), tones: new Uint8Array(8 * all).fill(255), moved: 1, tinted: 1, of: new Int32Array(all), rank: new Float32Array(all), fade: new Float32Array(all) } };
    const rnd = seeded("works");
    for (let k = 0; k < n; k++) { const c = start[k + 1] - start[k]; w_.size[k] = Math.min(7.5, 1.55 + 0.62 * Math.sqrt(c - 1)); w_.data[8 * k + 7] = 0; w_.long[k] = 760 + 520 * rnd(); for (let q = start[k]; q < start[k + 1]; q++) w_.spokes.of[q] = k; }
  }
  /** The works take their places in a new shape: each goes with the nearest of the papers that cite it. */
  function lodge(first) {
    const { S, D, E } = now_, { n, start, who, data, off, was, spokes } = w_, t = performance.now(), rnd = seeded("lodge");
    for (let k = 0; k < n; k++) {
      const o = 3 * k, x = S[o], y = S[o + 1], z = S[o + 2], list = [];
      for (let q = start[k]; q < start[k + 1]; q++) { const p = 3 * who[q]; list.push([Math.hypot(x - T[p], y - T[p + 1], z - T[p + 2]), q]); }
      list.sort((a, b) => a[0] - b[0]);
      const i = who[list[0][1]], here = w_.since[k] !== Infinity && !first;
      list.forEach(([d, q], j) => { spokes.rank[q] = Math.min(1, (j + rnd()) / 4); spokes.fade[q] = (E ? 0.006 + 0.34 / (1 + (d / 0.10) ** 3) : 0.030 + 0.30 / (1 + (d / 0.16) ** 2)) / (1 + 0.10 * j); });
      data[8 * k + 6] = w_.size[k] * (E ? E[k] : 1);
      for (let j = 0; j < 3; j++) { was[o + j] = here ? data[8 * k + j] - P[3 * i + j] : 0; off[o + j] = S[o + j] - T[3 * i + j]; data[8 * k + 3 + j] = D[o + j]; }
      w_.with[k] = i; w_.since[k] = still.matches ? LOST : first ? Infinity : t + (here ? 260 * rnd() : 300 + 900 * rnd());
    }
    w_.go = true;
  }
  /** Where the works are now. They go with their papers; true while one is still on its way. */
  function carry(t) {
    const { n, data, off, was, since, long, start, who, spokes } = w_;
    let more = false;
    for (let k = 0; k < n; k++) {
      const i = w_.with[k], o = 3 * k, p = 3 * i, d = 8 * k;
      if (since[k] === Infinity) { if (born[i] > t) { more = true; continue; } since[k] = born[i] === LOST ? t : born[i] + 160 + 1.1 * (long[k] - 760); }
      const e = since[k] === LOST ? 1 : clamp((t - since[k]) / long[k], 0, 1), v = 1 - (1 - e) ** 3;
      if (e < 1) more = true; else since[k] = LOST;
      for (let j = 0; j < 3; j++) data[d + j] = P[p + j] + was[o + j] + (off[o + j] - was[o + j]) * v;
    }
    const f = spokes.data;
    for (let k = 0, q = 0; k < n; k++) for (; q < start[k + 1]; q++) { const a = 8 * k, b = 3 * who[q], o = 7 * q; f[o] = data[a]; f[o + 1] = data[a + 1]; f[o + 2] = data[a + 2]; f[o + 3] = P[b]; f[o + 4] = P[b + 1]; f[o + 5] = P[b + 2]; }
    w_.moved++; spokes.moved++;
    return more;
  }
  /** How bright each work and its lines are: what is born, what the reader has chosen, how many lines are wanted. */
  function dim(t) {
    const { n, data, since, long, shade, spokes, who } = w_, f = spokes.data;
    for (let k = 0; k < n; k++) data[8 * k + 7] = since[k] === Infinity ? 0 : (since[k] === LOST ? 1 : was0(k) ? 1 : clamp((t - since[k]) / (0.45 * long[k]), 0, 1)) * shade[k];
    for (let q = 0; q < spokes.count; q++) { const k = spokes.of[q], i = who[q], few = clamp((look.share - spokes.rank[q]) * 8 + 1, 0, 1); f[7 * q + 6] = born[i] > t ? 0 : data[8 * k + 7] * shade[i] * (spokes.fade[q] * few * (k === overWork ? 0 : 1)); }
    w_.moved++; spokes.moved++;
  }
  const was0 = (k) => w_.was[3 * k] !== 0 || w_.was[3 * k + 1] !== 0; // it was there before and only changes its place

  /** The order in which lines go when the reader wants fewer: what holds the net together stays longest, then the strongest of every paper. */
  function ranks() {
    const up = Int32Array.from(nodes, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, nth = threads.map(() => 1e9), by = [...threads.keys()].sort((a, b) => threads[b].w - threads[a].w || a - b), tree = new Uint8Array(threads.length);
    for (const k of by) { const a = root(threads[k].a), b = root(threads[k].b); if (a !== b) { up[a] = b; tree[k] = 1; } }
    g.near.forEach((l) => [...l].sort((p, q) => q[1] - p[1] || p[2] - q[2]).forEach(([, , k], i) => { nth[k] = Math.min(nth[k], i); }));
    by.sort((a, b) => tree[b] - tree[a] || nth[a] - nth[b] || threads[b].w - threads[a].w).forEach((k, i) => { threads[k].rank = i / threads.length; });
  }

  /* ---------- the colours ---------- */
  let along = (t) => t; // where on the ramp a value stands that lies t of the way from the lowest to the highest
  const FULL = 2.25; // coloured by links: from this part of the largest number on it is the last colour, so that not a single paper has the bright end for itself
  const byCount = (c, most) => Math.min(1, Math.sqrt(FULL * c / most));
  function colours() {
    const opt = { dark, palette: theme.palette }, all = row.reduce((s, k) => s + groups[k].size ** 0.6, 0) || 1, of = groups.map((x) => (x.own ? ownTone(dark) : null));
    let done = 0, nth = 0; // large topics take more of the ramp, so that no single hue rules the picture
    for (const k of row) { const v = groups[k].size ** 0.6; of[k] = rampAt((done + v / 2) / all, opt); of[k][0] += [0.045, -0.05, 0][nth++ % 3] * (dark ? 1 : 0.8); done += v; } // the hues of neighbours are close: every third one is lighter, every third darker
    groups.forEach((x, k) => { x.tone = of[k] || labOf("#888"); });
    const years = nodes.map((x) => +x.year || 0), known = years.filter(Boolean).sort((a, b) => a - b), rankOf = new Map(known.map((y, i) => [y, i / Math.max(1, known.length - 1)]));
    const most = Math.max(1, ...g.degree), own = nodes.map((x, i) => (shadeBy === "topic" || x.own && shadeBy !== "given" ? groups[group[i]].tone
      : shadeBy === "given" ? labOf(x.color) : shadeBy === "year" ? (years[i] ? rampAt(rankOf.get(years[i]), opt) : labOf("#888")) : rampAt(byCount(g.degree[i], most), opt)));
    // a paper takes on something of the papers it is joined to
    tone = own.map((c, i) => {
      if (nodes[i].own || shadeBy !== "topic") return c;
      let s = 0; const v = [0, 0, 0];
      for (const [j, w] of g.near[i]) if (!nodes[j].own) { s += w; for (let k = 0; k < 3; k++) v[k] += w * own[j][k]; }
      return s ? mixLab(c, v.map((x) => x / s), 0.30) : c;
    });
    paint8 = tone.map(rgbOf);
    const first = known[0], last_ = known[known.length - 1];
    along = shadeBy === "links" ? Math.sqrt : shadeBy === "year" && known.length ? (t) => near(first + t * (last_ - first)) : (t) => t;
    // a cited work has the colours of the papers that cite it
    const { n, start, who, tones, spokes, year } = w_, years_ = [...rankOf.keys()], near = (y) => rankOf.get(years_.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a), years_[0]));
    for (let k = 0; k < n; k++) {
      const c = start[k + 1] - start[k]; let v = [0, 0, 0];
      if (shadeBy === "year" && year[k] && years_.length) v = rampAt(near(year[k]), opt); else if (shadeBy === "links") v = rampAt(byCount(c, most), opt);
      else { const m = Math.min(c, 16); for (let q = start[k]; q < start[k] + m; q++) for (let j = 0; j < 3; j++) v[j] += tone[who[q]][j] / m; }
      const rgb = rgbOf(v); tones.set(rgb, 4 * k);
      for (let q = start[k]; q < start[k + 1]; q++) { spokes.tones.set(rgb, 8 * q); spokes.tones.set(paint8[who[q]], 8 * q + 4); }
    }
    if (n) { w_.tinted++; spokes.tinted++; }
  }

  /* ---------- the shapes ---------- */
  const flat = () => shape === "disc", tall = () => H - inset.t - inset.b > 1.12 * (W - inset.l - inset.r);
  const plainForces = () => Object.keys(FORCES).every((k) => forces[k] === FORCES[k]);
  const keyOf = () => shape + (flat() && tall() ? "|" : "-") + (flat() || shape === "sphere" ? Object.values(forces).join() : "");
  function arrange(from = null) {
    if (!g.n || !W) return;
    const key = keyOf();
    if (now_?.key === key) return;
    if (shapes.has(key)) { job = null; settle(shapes.get(key)); return; }
    job = { key, run: shaping(shape, g, { forces, tall: tall(), ...(from && { from, steps: 110 }) }), warm: !!from };
    request();
  }
  function work() {
    const until = performance.now() + 13; // a little in every frame: the page answers in between
    let r;
    do r = job.run.next(); while (!r.done && performance.now() < until);
    if (!r.done) return;
    const s = { ...r.value, key: job.key };
    if (!job.warm) shapes.set(job.key, s);
    job = null;
    settle(s);
  }
  let entrance = null, waiting = true, turning = false, closed = 0, bodies = 0;
  function settle(s) {
    const first = !now_, other = now_ && now_.shape !== s.shape, was = now_ && W ? view() : null;
    now_ = s; T = s.pos; N = s.face;
    measure();
    closed = 0; body = s.solid.length ? { data: s.solid instanceof Float32Array ? s.solid : (s.solid = Float32Array.from(s.solid.flat())), moved: ++bodies } : null;
    lodge(first || waiting);
    place();
    if (was && !still.matches) keepView(was);
    if (still.matches) { finish(); return; }
    if (waiting || first && born.every((b) => b === Infinity)) { enter(); return; }
    const t = performance.now();
    for (let i = 0; i < g.n; i++) if (born[i] === Infinity) { // a new paper comes out of the ones it is joined to
      const near = g.near[i].map(([j]) => j).filter((j) => born[j] !== Infinity), k = near[0]; born[i] = t + 120 + 300 * Math.random();
      for (let c = 0; c < 3; c++) P[3 * i + c] = k === undefined ? 0 : P[3 * k + c];
    } else if (other) for (let c = 0; c < 3; c++) V[3 * i + c] += 0.9 * (Math.random() - 0.5);
    if (other) cam.go({ ...home(), rate: 3.2 });
    turning = true; request();
  }
  function finish() {
    P.set(T); V.fill(0); born.fill(LOST); out.fill(1); entrance = null; waiting = false; turning = false;
    w_.since?.fill(LOST); w_.go = true; closed = body ? 1 : 0;
    cam.go({ ...home() }); before = null; toChosen(); Object.assign(cam.at, cam.to); request(); onSettled?.();
  }
  /** Everything comes out of the middle: a few hubs first, then one paper out of the other, along the links. */
  function enter() {
    if (still.matches) { finish(); return; }
    const t = performance.now(), n = Math.max(1, g.n), rnd = seeded("enter");
    entrance = { t }; waiting = false; turning = true;
    P.fill(0); V.fill(0); flash.fill(0); hot.fill(0); out.fill(0);
    for (let i = 0; i < g.n; i++) born[i] = t + 90 + GROWING * (order.rank[i] / n) ** 0.46 + 60 * rnd();
    w_.since?.fill(Infinity); w_.was?.fill(0); w_.go = true; closed = 0;
    const h = home();
    Object.assign(cam.at, h, { x: 0, y: 0, zoom: 1.28, yaw: h.yaw - (flat() ? 0 : 0.85), pitch: h.pitch + (flat() ? 0 : 0.18) });
    cam.go({ ...h, rate: 1.7 }); moved = false; before = null; toChosen(); cam.rate = 1.7;
    request();
  }
  function birth(i, t) {
    const from = order.parent[i], o = 3 * i, alive = from >= 0 && born[from] <= t, rnd = seeded("way" + nodes[i].id);
    for (let c = 0; c < 3; c++) P[o + c] = alive ? P[3 * from + c] : 0;
    const d = [0, 1, 2].map((c) => T[o + c] - P[o + c]), a = (rnd() - 0.5) * 2.3, cs = Math.cos(a), sn = Math.sin(a), speed = 1.6 + 1.8 * rnd();
    V[o] = (d[0] * cs - d[1] * sn) * speed; V[o + 1] = (d[0] * sn + d[1] * cs) * speed + 0.12; V[o + 2] = flat() ? 0 : d[2] * speed + 0.5 * (rnd() - 0.5);
    flash[i] = 1;
    if (alive) for (let c = 0; c < 3; c++) V[3 * from + c] -= 0.25 * V[o + c] / (2 + g.degree[from]); // the one it leaves gives way a little
  }

  /* ---------- the movement ---------- */
  let held = null; // { i, at: [x, y, z] }
  function move(dt, t) {
    const n = g.n, home_ = held ? 11 : 27, tie = held ? 30 : 7, c = 2 * 0.66 * Math.sqrt(home_), h = dt / 2;
    let most = 0;
    for (let s = 0; s < 2; s++) for (let i = 0; i < n; i++) {
      if (born[i] > t || held?.i === i) continue;
      const o = 3 * i, grown = born[i] === LOST ? 1 : clamp((t - born[i]) / 700, 0.12, 1), k = home_ * grown;
      let mx = 0, my = 0, mz = 0, w = 0;
      for (const e of g.near[i]) { const j = e[0]; if (born[j] > t) continue; const q = 3 * j, v = e[1]; w += v; mx += v * (P[q] - T[q]); my += v * (P[q + 1] - T[q + 1]); mz += v * (P[q + 2] - T[q + 2]); }
      const dx = P[o] - T[o], dy = P[o + 1] - T[o + 1], dz = P[o + 2] - T[o + 2], b = w ? tie * grown : 0;
      if (w) { mx /= w; my /= w; mz /= w; }
      V[o] += h * (-k * dx - c * V[o] + b * (mx - dx)); V[o + 1] += h * (-k * dy - c * V[o + 1] + b * (my - dy)); V[o + 2] += h * (-k * dz - c * V[o + 2] + b * (mz - dz));
      P[o] += h * V[o]; P[o + 1] += h * V[o + 1]; P[o + 2] += h * V[o + 2];
      if (s) most = Math.max(most, Math.abs(dx) + Math.abs(dy) + Math.abs(dz), 0.2 * (Math.abs(V[o]) + Math.abs(V[o + 1]) + Math.abs(V[o + 2])));
    }
    return most;
  }

  /* ---------- the camera ---------- */
  const cam = { at: { x: 0, y: 0, zoom: 1, yaw: 0, pitch: 0 }, to: { x: 0, y: 0, zoom: 1, yaw: 0, pitch: 0 }, rate: 6, go(v) { const { rate = 6, ...rest } = v; Object.assign(cam.to, rest); cam.rate = rate; request(); } };
  let scale = 1, moved = false, before = null, spin = null;
  const home = () => ({ x: 0, y: 0, zoom: 1, yaw: now_?.home?.yaw || 0, pitch: now_?.home?.pitch || 0 });
  const turnOf = ({ yaw, pitch }) => { const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), d = Math.sin(pitch); return [a, d * b, -c * b, 0, c, d, b, -d * a, c * a]; };
  function boxOf() { // what the camera sees at home, without the few works that stand far out
    const m = turnOf(home()), box = [1e9, -1e9, 1e9, -1e9], see = (x, y, z) => { const k = REACH / (REACH - (m[2] * x + m[5] * y + m[8] * z)), a = (m[0] * x + m[3] * y + m[6] * z) * k, b = -(m[1] * x + m[4] * y + m[7] * z) * k; if (a < box[0]) box[0] = a; if (a > box[1]) box[1] = a; if (b < box[2]) box[2] = b; if (b > box[3]) box[3] = b; };
    if (shape === "sphere") { let r = 0; for (let i = 0; i < g.n; i++) r = Math.max(r, Math.hypot(T[3 * i], T[3 * i + 1], T[3 * i + 2])); see(-r, -r * 0.9, 0); see(r, r * 0.9, 0); }
    else for (let i = 0; i < g.n; i++) see(T[3 * i], T[3 * i + 1], T[3 * i + 2]);
    if (w_.n) {
      const u = [], v = [], { S } = now_;
      for (let i = 0; i < w_.n; i += 2) { const x = S[3 * i], y = S[3 * i + 1], z = S[3 * i + 2], k = REACH / (REACH - (m[2] * x + m[5] * y + m[8] * z)); u.push((m[0] * x + m[3] * y + m[6] * z) * k); v.push(-(m[1] * x + m[4] * y + m[7] * z) * k); }
      for (const [l, j] of [[Float64Array.from(u).sort(), 0], [Float64Array.from(v).sort(), 2]]) { box[j] = Math.min(box[j], l[Math.floor(l.length * 0.004)]); box[j + 1] = Math.max(box[j + 1], l[Math.floor(l.length * 0.996)]); }
    }
    return box;
  }
  function measure() {
    if (!now_) return;
    const box = bounds = now_.box ||= boxOf();
    const w = Math.max(80, W - inset.l - inset.r), h = Math.max(80, H - inset.t - inset.b), pad = Math.min(46, w * 0.05);
    scale = Math.min((w - 2 * pad) / Math.max(0.2, box[1] - box[0]), (h - 2 * pad) / Math.max(0.2, box[3] - box[2]));
  }
  /** The outermost points of a figure, seen from many sides: enough to say how large it is from any side. */
  function hullOf() {
    const out = [], { S } = now_, n = g.n, m = Math.ceil(w_.n / 3);
    for (let d = 0; d < 80; d++) {
      const y = 1 - (2 * d + 1) / 80, r = Math.sqrt(1 - y * y), a = 2.39996 * d, u = [r * Math.cos(a), y, r * Math.sin(a)];
      const last = (from, step, count, part) => { const v = new Float64Array(count); for (let i = 0; i < count; i++) { const o = step * i; v[i] = u[0] * from[o] + u[1] * from[o + 1] + u[2] * from[o + 2]; } const edge = Float64Array.from(v).sort()[Math.floor(part * (count - 1))], o = step * v.indexOf(edge); return [edge, [from[o], from[o + 1], from[o + 2]]]; };
      const ours = last(T, 3, n, 1), other = m ? last(S, 9, m, 0.996) : ours; // a few of the small ones may stand far out
      out.push((ours[0] > other[0] ? ours : other)[1]);
    }
    return out;
  }
  const around = (hull, c) => { const m = turnOf(c), b = [1e9, -1e9, 1e9, -1e9]; for (const [x, y, z] of hull) { const k = REACH / (REACH - (m[2] * x + m[5] * y + m[8] * z)), u = (m[0] * x + m[3] * y + m[6] * z) * k, v = -(m[1] * x + m[4] * y + m[7] * z) * k; b[0] = Math.min(b[0], u); b[1] = Math.max(b[1], u); b[2] = Math.min(b[2], v); b[3] = Math.max(b[3], v); } return b; };
  /** What the camera has in sight from where it stands: the middle of the shape, its width and height, and the scale. A figure that is turned stays
      in the middle and whole: seen from a side that is larger than the window, it stands a little further away. */
  function lens(c = cam.at) {
    const b = bounds || [0, 0, 0, 0], whole = [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2, b[1] - b[0], b[3] - b[2], scale];
    if (!now_ || flat() || shape === "sphere") return whole;
    const hull = now_.hull ||= hullOf(), front = now_.front ||= around(hull, home()), h = around(hull, c), w = whole[2] * (h[1] - h[0]) / (front[1] - front[0]), t = whole[3] * (h[3] - h[2]) / (front[3] - front[2]);
    const fit = Math.min(1, (W - inset.l - inset.r - 24) / (w * scale), (H - inset.t - inset.b - 24) / (t * scale));
    return [whole[0] + (h[0] + h[1] - front[0] - front[1]) / 2, whole[1] + (h[2] + h[3] - front[2] - front[3]) / 2, w, t, scale * clamp(fit, 0.5, 1)];
  }
  const middle = (c) => { const [a, b, , , s] = lens(c); return [(inset.l + W - inset.r) / 2, (inset.t + H - inset.b) / 2, a, b, s]; };
  function view() { const [x, y, a, b, s] = middle(), z = s * cam.at.zoom; return { turn: turnOf(cam.at), x: x + cam.at.x - a * z, y: y + cam.at.y - b * z, scale: z, zoom: cam.at.zoom, reach: REACH }; }
  /** It cannot be drawn into empty space: the middle of the window stays over the shape. */
  function kept(c) { const [, , u, v, s] = lens({ yaw: c.yaw ?? cam.to.yaw, pitch: c.pitch ?? cam.to.pitch }), w = 0.5 * u * s * c.zoom, h = 0.5 * v * s * c.zoom; c.x = clamp(c.x, -w, w); c.y = clamp(c.y, -h, h); c.zoom = clamp(c.zoom, 0.55, 16); if (c.zoom < 1) { const free = (c.zoom - 0.55) / 0.45; c.x *= free; c.y *= free; } return c; } // small on the screen, it stands in the middle
  function follow(dt) {
    const k = 1 - Math.exp(-dt * cam.rate);
    let far = 0;
    for (const v of ["x", "y", "zoom", "yaw", "pitch"]) { const d = cam.to[v] - cam.at[v]; cam.at[v] += d * k; far = Math.max(far, Math.abs(d) * (v === "x" || v === "y" ? 1 : v === "zoom" ? 120 / cam.at.zoom : 260)); }
    if (far < 0.25) { Object.assign(cam.at, cam.to); return false; }
    return true;
  }
  function place() { if (now_) measure(); }
  /** What is on the screen stays where it is when the frame or the shape becomes another, and glides to its new place. */
  function keepView(was) { const [x, y, a, b, s] = middle(), z = was.scale / s; cam.at.zoom = z; cam.at.x = was.x - x + a * s * z; cam.at.y = was.y - y + b * s * z; }
  /** Where a place of the shape is on the screen for the camera c. */
  function spotOf([x, y, z], c) { const m = turnOf(c), [mx, my, a, b, s] = middle(c), k = s * c.zoom, q = REACH / (REACH - (m[2] * x + m[5] * y + m[8] * z)) * k; return [mx + c.x - a * k + (m[0] * x + m[3] * y + m[6] * z) * q, my + c.y - b * k - (m[1] * x + m[4] * y + m[7] * z) * q]; }
  /** The paper nearest to a place on the screen: [distance, x, y]. */
  function nearest(px, py, c) { let best = [1e9, px, py]; if (now_) for (let i = 0; i < g.n; i++) if (shown(i)) { const [x, y] = spotOf([T[3 * i], T[3 * i + 1], T[3 * i + 2]], c), d = Math.hypot(x - px, y - py); if (d < best[0]) best = [d, x, y]; } return best; }
  const inSight = (c) => { const e = 28; for (let i = 0; i < g.n; i++) if (shown(i)) { const [x, y] = spotOf([T[3 * i], T[3 * i + 1], T[3 * i + 2]], c); if (x > inset.l + e && x < W - inset.r - e && y > inset.t + e && y < H - inset.b - e) return true; } return !g.n; };
  /** Close by, the picture turns about what the reader looks at, the papers in front, and not about the middle of the shape. */
  let pivot = null;
  function hold() {
    pivot = null;
    if (flat() || !now_ || cam.to.zoom < 1.12) return;
    const [mx, my] = middle(), m = turnOf(cam.to); let x = 0, y = 0, z = 0, all = 0;
    for (let i = 0; i < g.n; i++) { if (!shown(i) || (N ? alive_(i) < 0.5 : sz[i] < 0)) continue; const near = m[2] * T[3 * i] + m[5] * T[3 * i + 1] + m[8] * T[3 * i + 2], w = Math.exp(4 * near - ((sx[i] - mx) ** 2 + (sy[i] - my) ** 2) / 26000); x += w * T[3 * i]; y += w * T[3 * i + 1]; z += w * T[3 * i + 2]; all += w; }
    if (all > 1e-6) pivot = [x / all, y / all, z / all];
  }
  function turnBy(yaw, pitch) {
    const was = { ...cam.to }, next = { ...was, yaw: was.yaw + yaw, pitch: clamp(was.pitch + pitch, body && now_?.shape !== "sphere" ? -0.5 : -1.25, 1.4) };
    if (pivot) { const [a, b] = spotOf(pivot, was), [c, d] = spotOf(pivot, next), k = clamp((was.zoom - 1.12) / 0.5, 0, 1); next.x += k * (a - c); next.y += k * (b - d); }
    Object.assign(cam.to, kept(next));
  }

  /* ---------- what is lit ---------- */
  let cover = { r: 0, b: 0 }, ownWork = -1, hintWork = -1, selected = -1, chosen = null, focus = null, members = null, visibleFn = null, highlight = null, hidden = null, over = -1, hint = -1, overWork = -1, chosenWork = -1, least = 1, until = 0, picks = null, aimShade = P, aimHot = P, lit = null;
  const shown = (i) => !visibleFn || visibleFn(nodes[i].id) || i === selected;
  /** The points of what is in focus: a topic, or what the page named one by one. */
  const within = () => (members ? members.map(slot).filter((i) => i >= 0) : nodes.flatMap((x, i) => (x.group === focus ? [i] : [])));
  const pointed = () => (over >= 0 ? over : hint >= 0 ? hint : selected), workAt = () => (overWork >= 0 ? overWork : chosenWork);
  const picked = (k) => !!picks && picks.has(w_.is[k]);
  const workShown = (k) => w_.aim[k] > 0 && w_.data[8 * k + 7] > 0.02;
  const one_ = () => pointed() >= 0;
  function states() {
    w_.dim = true;
    const low = selected < 0 && ownWork < 0 && hintWork < 0 && focus == null && !picks && !highlight ? (dark ? 0.60 : 0.50) : dark ? 0.30 : 0.22; // the rest steps back, less for a pointer that only looks; the figure stays
    const n = g.n, one = pointed(), work = one < 0 || over < 0 && overWork >= 0 ? workAt() : -1;
    aimShade = new Float64Array(n); aimHot = new Float64Array(n); lit = null;
    const some = highlight && nodes.some((x) => highlight(x.id));
    if (work >= 0) lit = new Set(w_.who.subarray(w_.start[work], w_.start[work + 1]));
    else if (one >= 0) lit = new Set([one, ...g.near[one].filter(([, , k]) => threads[k]?.on).map(([j]) => j)]);
    else if (focus != null) lit = new Set(within());
    else if (some) lit = new Set(nodes.flatMap((x, i) => (highlight(x.id) ? [i] : [])));
    else if (picks) lit = new Set();
    for (let i = 0; i < n; i++) {
      const see = shown(i);
      aimShade[i] = !see ? 0 : !lit || lit.has(i) ? 1 : low;
      aimHot[i] = !see || !lit ? 0 : i === one && work < 0 ? 1 : lit.has(i) ? 0.55 : 0;
    }
    const { n: m = 0, start, who, year, aim } = w_, alone = work < 0 && one >= 0; // the works of one paper, or of a topic
    for (let k = 0; k < m; k++) {
      let see = false, on = 0; const c = start[k + 1] - start[k];
      if (least && c >= least && !(until && year[k] > until)) for (let q = start[k]; q < start[k + 1]; q++) { const i = who[q]; if (!see && shown(i)) see = true; if (lit && (alone ? i === one : lit.has(i))) on++; }
      aim[k] = k === work || picked(k) ? 1 : !see ? 0 : !lit ? 1 : work >= 0 ? low : on && (alone || on >= 0.34 * c) ? 1 : low;
    }
    request();
  }
  function fade(dt) {
    const k = still.matches ? 1 : 1 - Math.exp(-dt * 11);
    let far = 0;
    for (let i = 0; i < g.n; i++) { const a = aimShade[i] - shade[i], b = aimHot[i] - hot[i]; shade[i] += a * k; hot[i] += b * k; far = Math.max(far, Math.abs(a), Math.abs(b)); if (flash[i] > 0) { flash[i] = Math.max(0, flash[i] - dt * 1.5); far = 1; } }
    for (let i = 0; i < (w_.n || 0); i++) { const a = w_.aim[i] - w_.shade[i]; w_.shade[i] += a * k; if (a > far || -a > far) far = Math.abs(a); }
    if (far > 0) w_.dim = true;
    if (far < 0.004) { shade.set(aimShade); hot.set(aimHot); w_.shade?.set(w_.aim); return false; }
    return true;
  }

  /* ---------- the picture ---------- */
  let sorted = [], labels = [];
  function draw(t, dt = 0) {
    const v = view(), m = v.turn, d3 = !flat() || Math.abs(cam.at.yaw) + Math.abs(cam.at.pitch) > 0.001, n = g.n, dense = clamp(Math.sqrt(620 / Math.max(120, n)), 0.72, 1.3);
    const figure = !!body, unit = look.points * dense * clamp(scale / 300, 0.62, 1.35) ** 0.6 * cam.at.zoom ** 0.52, lf = lines.f, lu = lines.u, pf = lights.f, pu = lights.u, neon = { neon: 1.25, calm: 0.80, deep: 0.85 }[theme.palette] || 1;
    const front = (i) => (N && (N[3 * i] || N[3 * i + 1] || N[3 * i + 2]) ? m[2] * N[3 * i] + m[5] * N[3 * i + 1] + m[8] * N[3 * i + 2] : 0.42), alive = new Float64Array(n);
    let l = 0, p = 0;
    // while the picture grows a point is as large as the links it has so far
    let has = null;
    if (entrance) { has = new Float64Array(n); for (let i = 0; i < n; i++) { let k = 0; for (const e of g.near[i]) k += clamp((t - born[e[0]]) / 700, 0, 1); has[i] = g.near[i].length ? Math.sqrt(k / g.near[i].length) : 1; } }
    for (let i = 0; i < n; i++) {
      const o = 3 * i, x = P[o], y = P[o + 1], z = P[o + 2], q = m[2] * x + m[5] * y + m[8] * z, k = REACH / (REACH - q) * v.scale;
      sx[i] = v.x + (m[0] * x + m[3] * y + m[6] * z) * k; sy[i] = v.y - (m[1] * x + m[4] * y + m[7] * z) * k; sz[i] = q;
      const age = born[i] === LOST ? 1 : (t - born[i]) / 520;
      sr[i] = age <= 0 ? 0 : (has ? 1.1 + (base[i] - 1.1) * has[i] : base[i]) * unit * (k / v.scale) * (age < 1 ? 0.25 + 0.75 * soft(age) : 1) * (1 + 0.28 * hot[i]) * (figure ? 1.18 : 1);
      alive[i] = age <= 0 ? 0 : clamp(age * 2.4, 0, 1) * (d3 ? clamp(0.72 + 0.24 * q, 0.30, 1) * (N ? 1 - soft(closed) * (1 - clamp(0.62 + 0.9 * front(i), 0.22, 1)) : 1) : 1);
    }
    const glare = 0.85 * (lit ? clamp(6.5 / Math.sqrt(lit.size), 0.34, 1) : 1), line = (ax, ay, bx, by, w, a, ca, b, cb) => { const o = 7 * l++; lf[o] = ax; lf[o + 1] = ay; lf[o + 2] = bx; lf[o + 3] = by; lf[o + 4] = w; lu[o + 5] = pack(ca, a); lu[o + 6] = pack(cb, b); };
    const light = (x, y, r, glow, c, a) => { const o = 5 * p++; pf[o] = x; pf[o + 1] = y; pf[o + 2] = r; pf[o + 3] = glow; pu[o + 4] = pack(c, a); };
    // the threads: all of them, the nearer and the stronger ones clearer
    const weight = look.lines * (dark ? 1 : 1.7) * clamp(Math.sqrt(2600 / Math.max(500, threads.length * look.share)), 0.62, 1.35) * neon, far = (figure ? 0.24 : 0.42) * v.scale, thick = clamp(0.75 * look.lines ** 0.5 * cam.at.zoom ** 0.22, 0.5, 2.2);
    for (const e of threads) {
      const { a, b } = e, s = Math.min(alive[a], alive[b]);
      if (s <= 0 || !e.on) continue;
      const h = Math.min(hot[a], hot[b]) * (Math.max(hot[a], hot[b]) > 0.6 ? 1.8 : 0.35), dx = sx[a] - sx[b], dy = sy[a] - sy[b], len = Math.sqrt(dx * dx + dy * dy);
      if (sx[a] < 0 && sx[b] < 0 || sx[a] > W && sx[b] > W || sy[a] < 0 && sy[b] < 0 || sy[a] > H && sy[b] > H) continue;
      const few = clamp((look.share - e.rank) * 24 + 1, 0, 1); // a line that is not shown comes back when its point is lit
      if (few <= 0 && h < 0.02) continue;
      const fine = few * weight * (figure ? 0.20 + 0.32 * e.w : 0.085 + 0.22 * e.w) * (figure ? 0.09 + 1.25 / (1 + (len / far) ** 3) : 0.26 + 0.74 / (1 + (len / far) ** 2)), at = s * (fine * shade[a] * shade[b] + glare * clamp(h, 0, 0.9));
      if (at < 0.004) continue;
      line(sx[a], sy[a], sx[b], sy[b], thick * (1 + 0.9 * clamp(h, 0, 1)), at, paint8[a], at, paint8[b]);
    }
    const work = workAt(); // the lines of the work in hand
    if (work >= 0 && w_.n && now_) { const [x, y] = seen(work, v); for (let q = w_.start[work], c = 0; q < w_.start[work + 1] && c < 400; q++, c++) { const i = w_.who[q]; if (alive[i] > 0 && shown(i)) line(x, y, sx[i], sy[i], 1.1, (work === overWork || overWork < 0 ? 0.62 : 0.3) * clamp(9 / Math.sqrt(w_.start[work + 1] - w_.start[work] + 40), 0.4, 1), [w_.tones[4 * work], w_.tones[4 * work + 1], w_.tones[4 * work + 2]], 0.5 * alive[i], paint8[i]); } }
    if (sorted.length !== n) sorted = Array.from({ length: n }, (_, i) => i);
    if (d3) sorted.sort((a, b) => sz[a] - sz[b]);
    for (const i of sorted) {
      if (alive[i] <= 0 || sr[i] <= 0) continue;
      const a = alive[i] * (0.05 + 0.95 * shade[i]) * (shown(i) || shade[i] > 0.02 ? 1 : 0), hub = clamp((base[i] - 2.4) / 4, 0, 1);
      if (a < 0.012) continue;
      light(sx[i], sy[i], sr[i], (dark ? 0.16 + 0.55 * hub + (figure ? 0.22 : 0) - (nodes[i].own ? 0.12 : 0) : 0.05 + 0.20 * hub) * shade[i] * neon + 0.75 * hot[i] + 0.5 * flash[i], paint8[i], a);
    }
    if (work >= 0 && w_.n && now_ && workShown(work)) { const [x, y] = seen(work, v); light(x, y, Math.max(2.6, 0.5 * w_.data[8 * work + 6] * unit + 1.2), 0.55, [w_.tones[4 * work], w_.tones[4 * work + 1], w_.tones[4 * work + 2]], 1); }
    if (picks && w_.n && now_ && !entrance) for (let k = 0; k < w_.n; k++) if (picked(k) && k !== work) { const [x, y] = seen(k, v); light(x, y, Math.max(3.4, 0.6 * w_.data[8 * k + 6] * unit + 1.6), 0.7, [w_.tones[4 * k], w_.tones[4 * k + 1], w_.tones[4 * k + 2]], work >= 0 || one_() ? 0.45 : 1); }
    lines.count = l; lights.count = p;
    if (w_.dim) { w_.dim = false; dim(t); }
    const cited = clamp(Math.sqrt(9000 / Math.max(400, w_.n)), 0.86, 1.5), open = clamp(scale / 300, 0.62, 1.35) ** 0.6 * cam.at.zoom ** 0.5;
    painter.draw({ w: W, h: H, dpr: fine, background: back, add: dark ? 0.55 : 0, star: dark ? 0.42 : 0, camera: v, lines, lights,
      works: { ...w_, count: w_.n, unit: look.points * open * cited, light: (dark ? 0.86 : 0.80) * Math.min(1.15, neon), deep: figure || flat() ? 0 : 1, behind: figure ? 0.16 : 0.42, solid: body, closed: soft(closed) },
      spokes: { ...w_.spokes, count: w_.spokes?.count || 0, light: look.lines * (dark ? 0.62 : 0.85) * neon * cited * (figure ? 0.8 : 1) } });
    return write(alive, unit, front, t, dt);
  }
  /** Where a cited work is on the screen. */
  function seen(k, v = view()) { const m = v.turn, d = w_.data, o = 8 * k, x = d[o], y = d[o + 1], z = d[o + 2], q = REACH / (REACH - (m[2] * x + m[5] * y + m[8] * z)) * v.scale; return [v.x + (m[0] * x + m[3] * y + m[6] * z) * q, v.y - (m[1] * x + m[4] * y + m[7] * z) * q]; }

  /* ---------- the names ---------- */
  let heart = null; // where a topic is densest: the points around which its name stands
  function hearts() {
    heart = { key: now_, of: groups.map((_, k) => {
      const mine = nodes.flatMap((x, i) => (group[i] === k ? [i] : []));
      let best = -1, at = [];
      for (const i of mine) { const near = mine.filter((j) => (T[3 * i] - T[3 * j]) ** 2 + (T[3 * i + 1] - T[3 * j + 1]) ** 2 + (T[3 * i + 2] - T[3 * j + 2]) ** 2 < 0.075); if (near.length > best) { best = near.length; at = near; } }
      return at;
    }) };
  }
  const ink = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  /** Writes the names. Says whether they are at rest. */
  let tags = [];
  function write(alive, unit, front, t, dt) {
    pen.setTransform(dpr, 0, 0, dpr, 0, 0); pen.clearRect(0, 0, W, H);
    labels = [];
    if (!now_) return true;
    if (heart?.key !== now_) hearts();
    const air = body ? 26 : 9, taken = [], free = (x, y, w, h) => !taken.some((b) => x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1]) && x > inset.l + 2 && y > inset.t + 2 && x + w < W - inset.r - cover.r - 2 && y + h < H - inset.b - cover.b - 2; // what lies under the details gets no name
    const text = (s, x, y, size, bold, colour, a, chip) => {
      pen.font = `${bold} ${size}px ${FONT}`; pen.textBaseline = "middle"; pen.textAlign = "left"; pen.globalAlpha = a; pen.lineJoin = "round";
      if (chip) { const w = pen.measureText(s).width; pen.fillStyle = ink(back, 0.80); pen.beginPath(); pen.roundRect(x - 7, y - size * 0.95, w + 14, size * 1.9, 7); pen.fill(); }
      else { pen.strokeStyle = ink(back, 0.88); pen.lineWidth = 3.5; pen.strokeText(s, x, y); }
      pen.fillStyle = colour; pen.fillText(s, x, y); pen.globalAlpha = 1;
    };
    const wide = (s, size, bold) => { pen.font = `${bold} ${size}px ${FONT}`; return pen.measureText(s).width; }, cut = (s) => (s.length > 46 ? s.slice(0, 44).trimEnd() + "…" : s);
    const work = w_.n ? workAt() : -1, one = work >= 0 ? -1 : pointed(), k = look.names, pointInk = theme.ink;
    if (work >= 0 && workShown(work)) { // a cited work, and the papers of ours that cite it
      const s = cut(workName?.(w_.is[work]) || ""), size = 12.5 * k, w = wide(s, size, 600), [X, Y] = seen(work), x = clamp(X - w / 2, inset.l + 10, W - inset.r - cover.r - w - 10), y = Y + 17 * k > H - inset.b - cover.b - 12 ? Y - 17 * k : Y + 17 * k;
      if (s) { taken.push([x - 8, y - size, w + 16, 2 * size]); }
      let left = 12;
      for (const j of [...w_.who.subarray(w_.start[work], w_.start[work + 1])].filter((j) => shown(j) && alive[j] > 0.34).sort((a, b) => base[b] - base[a])) {
        if (!left) break;
        const q = cut(nodes[j].label), z = 10.5 * k, v = wide(q, z, 500), a = sx[j] - v / 2, b = sy[j] + sr[j] + 9 * k;
        if (!free(a - 3, b - z * 0.6, v + 6, z * 1.2)) continue;
        taken.push([a - 3, b - z * 0.6, v + 6, z * 1.2]); labels.push({ id: null, node: j, box: [a - 3, b - z * 0.8, v + 6, z * 1.6] }); text(q, a, b, z, 500, pointInk, 0.9); left--;
      }
      if (s) text(s, x, y, size, 600, pointInk, 1, true);
    }
    if (one >= 0 && alive[one] > 0.02) { // the point, and the ones it is joined to
      const s = cut(nodes[one].label), size = 13 * k, w = wide(s, size, 600), x = clamp(sx[one] - w / 2, inset.l + 10, W - inset.r - cover.r - w - 10), y = sy[one] + sr[one] + 15 * k > H - inset.b - cover.b - 12 ? sy[one] - sr[one] - 15 * k : sy[one] + sr[one] + 15 * k;
      taken.push([x - 8, y - size, w + 16, 2 * size], [sx[one] - sr[one], sy[one] - sr[one], 2 * sr[one], 2 * sr[one]]);
      const near = g.near[one].filter(([j, , e]) => threads[e].on && shown(j) && alive[j] > 0.34).sort((a, b) => b[1] * (2 + base[b[0]]) - a[1] * (2 + base[a[0]]));
      let left = Math.min(26, Math.round((W - inset.l - inset.r - cover.r) * (H - inset.t - inset.b - cover.b) / 26000));
      for (const [j] of near) {
        if (!left) break;
        const q = cut(nodes[j].label), z = 10.5 * k, v = wide(q, z, 500), X = sx[j] - v / 2, Y = sy[j] + sr[j] + 9 * k;
        if (!free(X - 3, Y - z * 0.6, v + 6, z * 1.2)) continue;
        taken.push([X - 3, Y - z * 0.6, v + 6, z * 1.2]); labels.push({ id: null, node: j, box: [X - 3, Y - z * 0.8, v + 6, z * 1.6] }); text(q, X, Y, z, 500, pointInk, 0.92 * clamp(hot[j] * 2, 0, 1)); left--;
      }
      text(s, x, y, size, 600, pointInk, 1, true);
    }
    if (picks && one < 0 && work < 0 && !entrance) { // each name beside its own point, joined to it where it had to step aside; a press on the name opens the paper
      const mine = [], many = picks.size > 24; let left_ = many ? 12 : 99; for (let i = 0; i < w_.n; i++) if (picked(i)) { const [X, Y] = seen(i); mine.push([i, X, Y]); taken.push([X - 5, Y - 5, 10, 10]); }
      for (const [i, X, Y] of mine.sort((a, b) => a[2] - b[2])) {
        if (!left_) break;
        const s = cut(workName?.(w_.is[i]) || ""), z = 11 * k, w = wide(s, z, 600), left = X > (inset.l + W - inset.r) / 2 ? 1 : 0;
        const spot = s && (many ? [0] : [0, 18, -18, 36, -36, 54, -54, 72, -72, 90, -90]).flatMap((d) => [left, 1 - left].map((q) => [q ? X - w - 11 - Math.abs(d) * 0.35 : X + 11 + Math.abs(d) * 0.35, Y + d * k, q, d])).find(([a, b]) => free(a - 4, b - z * (many ? 2.4 : 0.75), w + 8, z * (many ? 4.8 : 1.5)));
        if (!spot) continue;
        left_--;
        const [a, b, q, d] = spot; taken.push([a - 4, b - z * 0.75, w + 8, z * 1.5]); labels.push({ id: null, work: i, box: [a - 4, b - z * 0.9, w + 8, z * 1.8] });
        if (d) { pen.globalAlpha = 0.55; pen.strokeStyle = pointInk; pen.lineWidth = 1; pen.beginPath(); pen.moveTo(X, Y); pen.lineTo(q ? a + w + 4 : a - 4, b); pen.stroke(); pen.globalAlpha = 1; }
        text(s, a, b, z, 600, pointInk, 0.95);
      }
    }
    const quiet = selected >= 0 && one >= 0 || ownWork >= 0 || hintWork >= 0 ? 0 : one >= 0 || work >= 0 ? 0.42 : 1; // around a chosen point its own neighbours have the names
    let still_ = true;
    if (now_) {
      const showing = !names || picks ? 0 : entrance ? soft((t - entrance.t - 1700) / 700) : quiet, ease = still.matches ? 1 : 1 - Math.exp(-dt * 9);
      const list = groups.map((x, i) => { const tag = (tags[i] ||= { a: 0, on: false, since: -1e9, off: 0, goal: 0 }), at = heart.of[i].filter((j) => shown(j) && alive[j] > 0), n = at.length || 1; return { x, i, tag, at, cx: at.reduce((s, j) => s + sx[j], 0) / n, cy: at.reduce((s, j) => s + sy[j], 0) / n, near: flat() ? 1 : clamp(0.62 + (body ? 0.55 * at.reduce((s, j) => s + (N ? front(j) : 0.4), 0) / n : 0.75 * at.reduce((s, j) => s + sz[j], 0) / n), 0, 1) }; })
        .sort((a, b) => (b.x.id === focus) - (a.x.id === focus) || b.tag.on - a.tag.on || b.x.size - a.x.size);
      let left = Math.max(8, Math.round((W - inset.l - inset.r) * H / (body ? 62000 : 24000))); // a small screen carries fewer names
      for (const { x, tag, at, cx, cy, near } of list) {
        const size = (x.id === focus ? 14 : 12) * k, w = wide(x.label, size, 650), from = SIDES.includes(tag.goal) ? [tag.goal, ...SIDES.filter((d) => d !== tag.goal)] : SIDES;
        const ready = showing > 0.02 && left > 0 && at.length && near > (tag.on ? 0.34 : 0.46), d = ready ? from.find((d) => free(cx - w / 2 - air, cy + d - size * 0.8 - air / 2, w + 2 * air, size * 1.6 + air)) : undefined, fits = d !== undefined;
        if (fits !== tag.on) { if (tag.since < 0) tag.since = t; if (still.matches || t - tag.since > (fits ? 170 : 90) || tag.a < 0.02 && !fits) { tag.on = fits; tag.since = -1; if (fits) tag.off = d; } else still_ = false; } else tag.since = -1;
        if (fits) { left--; tag.goal = d; taken.push([cx - w / 2 - 6, cy + d - size * 0.8, w + 12, size * 1.6]); }
        const aim = tag.on ? showing * (focus != null && x.id !== focus ? 0 : 0.95) * (0.30 + 0.70 * near) : 0;
        tag.a += (aim - tag.a) * ease; tag.off += (tag.goal - tag.off) * ease;
        if (Math.abs(aim - tag.a) > 0.01 || tag.on && Math.abs(tag.goal - tag.off) > 0.4) still_ = false; else { tag.a = aim; tag.off = tag.goal; }
        if (tag.a < 0.02 || !at.length) continue;
        const X = cx - w / 2, Y = cy + tag.off;
        if (tag.on && tag.a > 0.3) labels.push({ id: x.id, box: [X - 6, Y - size * 0.9, w + 12, size * 1.8] });
        text(x.label, X, Y, size, 650, shadeBy === "topic" ? `rgb(${rgbOf(mixLab(x.tone, dark ? [0.97, 0, 0] : [0.22, 0, 0], 0.42)).join()})` : pointInk, tag.a * (shadeBy === "topic" ? 1 : 0.8)); // the colours tell something else then
      }
    }
    // names of papers come as the reader goes nearer, the best linked first
    const from = 5.4 / clamp(look.names, 0.6, 1.6);
    if (one < 0 && work < 0 && cam.at.zoom > 1.25 && !entrance) for (const i of [...sorted].filter((j) => sr[j] > from && alive[j] > 0.3 && shade[j] > 0.5 && sx[j] > 0 && sx[j] < W && sy[j] > 0 && sy[j] < H).sort((a, b) => base[b] - base[a]).slice(0, 70)) {
      const s = cut(nodes[i].label), z = 10.5 * k, w = wide(s, z, 500), x = sx[i] - w / 2, y = sy[i] + sr[i] + 9 * k;
      if (!free(x - 4, y - z * 0.6, w + 8, z * 1.2)) continue;
      taken.push([x - 4, y - z * 0.6, w + 8, z * 1.2]); text(s, x, y, z, 500, pointInk, 0.86 * soft((sr[i] - from) / 1.4));
    }
    return still_;
  }

  /* ---------- the clock ---------- */
  function request() { if (!frame && visible && W) frame = requestAnimationFrame(tick); }
  function tick(t) {
    frame = 0;
    const dt = Math.min(0.034, last ? (t - last) / 1000 : 0.016);
    last = t;
    let go = false;
    if (job) { work(); go = !!job || go; }
    if (now_) {
      for (let i = 0; i < g.n; i++) if (!out[i] && born[i] <= t) { out[i] = 1; if (entrance) birth(i, t); else flash[i] = 1; }
      if (turning || held) {
        const most = move(dt, t), all = !entrance || t - entrance.t > GROWING + 700 && !w_.go;
        go = true;
        if (all && most < 0.0016 && !held) { P.set(T); V.fill(0); for (let i = 0; i < g.n; i++) if (born[i] <= t) born[i] = LOST; turning = born.some((b) => b === Infinity); if (entrance) { entrance = null; onSettled?.(); } }
      }
      if (w_.go || turning || held || entrance) { const more = w_.n ? carry(t) : false; w_.go = more; w_.dim = true; go = more || go; }
      if (body && closed < 1 && !w_.go && !entrance) { closed = Math.min(1, closed + dt / 0.9); go = true; }
    }
    if (spin && !drag) { const w = { ...cam.to }; turnBy(spin[0] * dt, spin[1] * dt); for (const v of ["x", "y", "yaw", "pitch"]) cam.at[v] += cam.to[v] - w[v]; spin = spin.map((v) => v * Math.exp(-dt * GLIDE)); if (Math.hypot(...spin) < 0.03) spin = null; else go = true; }
    go = follow(dt) || go; go = fade(dt) || go;
    go = !draw(t, dt) || go;
    if (go) request(); else last = 0;
  }

  /* ---------- the reader ---------- */
  const pointers = new Map(), at = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let drag = null, pinch = null, pickedAt = -1e9;
  function hit([x, y], reach = 7) {
    let best = -1, d0 = 1e9;
    for (let i = 0; i < g.n; i++) { if (sr[i] <= 0 || !shown(i) || (N && alive_(i) < 0.3)) continue; const d = Math.hypot(sx[i] - x, sy[i] - y) - sr[i]; if (d < reach && d < d0) { d0 = d; best = i; } }
    return best;
  }
  /** A paper on the far side of a figure is not under the pointer. */
  const alive_ = (i) => { if (!N || !(N[3 * i] || N[3 * i + 1] || N[3 * i + 2])) return 1; const m = turnOf(cam.at); return 0.62 + 0.9 * (m[2] * N[3 * i] + m[5] * N[3 * i + 1] + m[8] * N[3 * i + 2]); };
  function hitWork([x, y], reach = 6) {
    if (!w_.n || !now_ || entrance) return -1;
    const v = view(), m = v.turn, d = w_.data; let best = -1, d0 = reach;
    for (let k = 0; k < w_.n; k++) {
      const o = 8 * k; if (d[o + 7] < 0.3) continue;
      const [a, b] = seen(k, v), e = Math.abs(a - x) + Math.abs(b - y);
      if (e > 2 * d0) continue;
      if (body && m[2] * d[o + 3] + m[5] * d[o + 4] + m[8] * d[o + 5] < 0) continue;
      const q = Math.hypot(a - x, b - y) - 0.4 * d[o + 6]; if (q < d0) { d0 = q; best = k; }
    }
    return best;
  }
  /** The point, name or cited paper at a place. A name lies on top of the points: it goes first, except on the point that is under the pointer itself. */
  function target(p, touch) {
    const l = label(p), i = hit(p, touch ? 13 : 7);
    if (l && !(i >= 0 && l.id == null && hit(p, 0) === i)) return l.node >= 0 ? { i: l.node, k: -1, l } : { i: -1, k: l.work >= 0 ? l.work : -1, l };
    return { i, k: i >= 0 ? -1 : hitWork(p, touch ? 12 : 6) };
  }
  const label = ([x, y]) => labels.find(({ box: b }) => x > b[0] && x < b[0] + b[2] && y > b[1] && y < b[1] + b[3]);
  /** On the figure, gaps between its points included: a drag that begins here turns it, one that begins beside it moves it. */
  function inside([x, y]) {
    if (!now_) return false;
    const p = (now_.hull ||= hullOf()).map((q) => spotOf(q, cam.at)).sort((a, b) => a[0] - b[0] || a[1] - b[1]), side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const half = (list) => { const o = []; for (const q of list) { while (o.length > 1 && side(o[o.length - 2], o[o.length - 1], q) <= 0) o.pop(); o.push(q); } return o.slice(0, -1); };
    const edge = [...half(p), ...half([...p].reverse())];
    return edge.length > 2 && edge.every((a, i) => { const b = edge[(i + 1) % edge.length]; return side(a, b, [x, y]) > -14 * Math.hypot(b[0] - a[0], b[1] - a[1]); });
  }
  let soon = 0, wish = [-1, -1];
  function hover(i, k = -1) { clearTimeout(soon); wish = [i, k]; if (i === over && k === overWork) return; over = i; overWork = k; states(); }
  /** The pointer that only passes changes nothing: a point answers when the pointer rests on it for a moment. */
  function pass(i, k = -1) {
    if (i === wish[0] && k === wish[1]) return;
    clearTimeout(soon); wish = [i, k];
    if (i === over && k === overWork) return;
    soon = setTimeout(() => hover(i, k), i < 0 && k < 0 ? 110 : over >= 0 || overWork >= 0 ? 50 : i >= 0 ? 80 : 130);
  }
  const mine = () => { moved = true; before = null; };
  function zoomTo(f, x, y, rate = 14) {
    const [mx, my] = middle(), z = clamp(cam.to.zoom * f, 0.55, 16), k = z / cam.to.zoom, px = x - mx, py = y - my;
    const to = { x: px - (px - cam.to.x) * k, y: py - (py - cam.to.y) * k, zoom: z };
    if (k > 1 && z > 1.3) { const [d, a, b] = nearest(x, y, cam.to), far = 0.3 * Math.min(W - inset.l - inset.r, H - inset.t - inset.b); if (d * k > far && d < 1e8) { const e = (d * k - far) / d; to.x -= (a - x) * e; to.y -= (b - y) * e; } } // there is always a paper near the place one goes to
    cam.go({ ...kept(to), rate });
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    const p = at(e); pointers.set(e.pointerId, p); spin = null; canvas.setPointerCapture?.(e.pointerId);
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; drag = null; letGo(); return; }
    const touch = e.pointerType === "touch", i = hit(p, touch ? 13 : 7);
    drag = { on: target(p, touch), from: p, last: p, i, moved: false, way: [], far: [0, 0], touch, kind: !flat() && (i >= 0 || inside(p)) ? "turn" : "pan" };
    if (i >= 0 && (touch || !flat())) drag.press = setTimeout(() => { if (drag && !drag.moved) { drag.kind = "pull"; grab(drag.i); } }, 420);
    else if (i >= 0 && hit(p, 1.5) === i) drag.kind = "pull"; // on the point itself; close beside it the picture moves
    if (drag.kind === "turn") hold();
  });
  function grab(i) { held = { i }; turning = true; hover(i); }
  function letGo() { if (!held) return; held = null; turning = true; request(); }
  canvas.addEventListener("pointermove", (e) => {
    const p = at(e);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
      mine(); zoomTo(d / pinch.d, x, y, 40); cam.go({ ...kept({ x: cam.to.x + x - pinch.x, y: cam.to.y + y - pinch.y, zoom: cam.to.zoom }), rate: 40 }); pinch = { d, x, y };
      return;
    }
    if (!drag) { if (e.pointerType !== "touch") { const { i, k, l } = target(p); pass(i, k); canvas.style.cursor = i >= 0 || l || k >= 0 ? "pointer" : ""; } return; }
    const dx = p[0] - drag.last[0], dy = p[1] - drag.last[1];
    if (!drag.moved) { if (Math.hypot(p[0] - drag.from[0], p[1] - drag.from[1]) < (drag.touch ? 9 : 4)) return; drag.moved = true; clearTimeout(drag.press); if (drag.kind === "pull" && !held) grab(drag.i); if (drag.kind !== "pull") hover(-1); canvas.style.cursor = "grabbing"; }
    drag.last = p;
    if (held) {
      const v = view(), k = REACH / (REACH - sz[held.i]) * v.scale, a = dx / k, b = -dy / k, m = v.turn, o = 3 * held.i;
      P[o] += m[0] * a + m[1] * b; P[o + 1] += m[3] * a + m[4] * b; P[o + 2] += m[6] * a + m[7] * b; V[o] = V[o + 1] = V[o + 2] = 0;
      request(); return;
    }
    mine();
    if (drag.kind === "turn") {
      const k = 0.0052 / Math.max(1, cam.to.zoom) ** 0.6, a = dx * k, b = dy * k * 0.85; // close by, the same way of the hand turns less
      drag.way.push([e.timeStamp, a, b]); while (drag.way[0][0] < e.timeStamp - 90) drag.way.shift();
      drag.far[0] += a; drag.far[1] += b; turnBy(a, b); cam.go({ rate: 30 });
    } else { const next = kept({ x: cam.to.x + dx, y: cam.to.y + dy, zoom: cam.to.zoom }); if (cam.to.zoom <= 1 || inSight({ ...cam.to, ...next }) || !inSight(cam.to)) cam.go({ ...next, rate: 40 }); }
  });
  function up(e) {
    pointers.delete(e.pointerId);
    if (pinch) { if (!pointers.size) pinch = null; return; }
    if (!drag) return;
    const d = drag, p = at(e); drag = null; clearTimeout(d.press); canvas.style.cursor = "";
    const pulled = !!held; letGo();
    if (d.kind === "turn" && d.moved && !still.matches) { // a flick glides on, never further than the hand has gone
      const way = d.way.filter(([t]) => t > e.timeStamp - 90), time = way.length > 1 ? Math.max(0.016, (e.timeStamp - way[0][0]) / 1000) : 1, v = [1, 2].map((q) => way.reduce((u, w) => u + w[q], 0) / time);
      if (Math.hypot(...v) > 1.3) { const most = 0.8 * GLIDE * clamp(Math.hypot(...d.far) / 0.35, 0, 1); spin = v.map((u, q) => clamp(0.7 * u, -Math.abs(d.far[q]) * most, Math.abs(d.far[q]) * most)); request(); }
    }
    if (d.moved || pulled || e.type === "pointercancel") return;
    pickedAt = performance.now();
    const { i, k, l } = d.on;
    if (i >= 0) onPick?.(nodes[i].id, false); else if (k >= 0) onWork?.(w_.is[k]); else if (l) onTopic?.(l.id); else onClear?.();
  }
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("pointerleave", () => { if (!drag) pass(-1); });
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); const [x, y] = at(e); mine(); zoomTo(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 18 : 1), -160, 160) * (e.ctrlKey ? 0.011 : 0.0021)), x, y); }, { passive: false });
  let walk = -1;
  canvas.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (way) {
      const [mx, my] = middle(), s = walk >= 0 ? walk : selected, x0 = s >= 0 ? sx[s] : mx, y0 = s >= 0 ? sy[s] : my;
      let best = 1e9, next = -1;
      for (let i = 0; i < g.n; i++) { const a = (sx[i] - x0) * way[0] + (sy[i] - y0) * way[1], b = Math.abs((sx[i] - x0) * way[1]) + Math.abs((sy[i] - y0) * way[0]); if (i !== s && a > 1 && a + 2 * b < best && shown(i)) { best = a + 2 * b; next = i; } }
      if (next >= 0) { walk = next; hover(next); onSay?.(nodes[next].label); }
    } else if (e.key === "+" || e.key === "=") api.zoom(1.4); else if (e.key === "-") api.zoom(1 / 1.4); else if (e.key === "0" || e.key === "Home") api.fit();
    else if (e.key === "Enter" && walk >= 0) { pickedAt = performance.now(); onPick?.(nodes[walk].id, true); } else if (e.key === "Escape") { walk = -1; hover(-1); onClear?.(); } else return;
    e.preventDefault();
  });
  canvas.addEventListener("blur", () => { if (walk >= 0) hover(-1); });
  const hand = (on) => canvas.classList?.toggle("by-hand", on); // the frame of the keyboard is there only for the keyboard
  canvas.addEventListener("pointerdown", () => hand(true)); canvas.addEventListener("keydown", (e) => { if (e.key.startsWith("Arrow")) hand(false); }); canvas.addEventListener("blur", () => hand(false));

  /* ---------- the camera goes to what is chosen ---------- */
  const store = () => { if (!before && !moved) before = { ...cam.to }; };
  function giveBack() { if (before) cam.go({ ...before, rate: 4.5 }); before = null; }
  function frameOf(list) {
    if (!list.length || !now_) return;
    store();
    if (!flat()) {
      let x = 0, y = 0, z = 0;
      for (const i of list) { const from = shape === "sphere" ? T : N || T; x += from[3 * i]; y += from[3 * i + 1]; z += from[3 * i + 2]; }
      if (shape === "sphere") { const a = -Math.atan2(x, z), d = a - cam.to.yaw; cam.go({ x: 0, y: 0, yaw: cam.to.yaw + Math.atan2(Math.sin(d), Math.cos(d)), pitch: clamp(Math.atan2(y, Math.hypot(x, z)), -0.7, 0.8), zoom: Math.max(1, Math.min(1.25, cam.to.zoom)), rate: 4 }); }
      else if (Math.hypot(x, z) > 0.4 * list.length && z * Math.cos(cam.to.yaw) - x * Math.sin(cam.to.yaw) < 0) cam.go({ yaw: cam.to.yaw + Math.PI * (Math.sin(cam.to.yaw) > 0 ? -1 : 1), rate: 3.2 }); // round to the other side
      return;
    }
    const span = (c) => { const v = list.map((i) => T[3 * i + c]).sort((a, b) => a - b), q = (f) => v[Math.round(f * (v.length - 1))]; return [q(0.08), q(0.92)]; }, [l, r] = span(0), [d, u] = span(1), b = bounds;
    const part = (c, all) => Math.max(0.4, 1 - c / Math.max(1, all)), zoom = clamp(Math.min(0.8 * part(cover.r, W - inset.l - inset.r) * (b[1] - b[0]) / Math.max(0.3, r - l), 0.8 * part(cover.b, H - inset.t - inset.b) * (b[3] - b[2]) / Math.max(0.3, u - d)), 1, list.length > 1 ? 2.1 : 2.6);
    cam.go({ ...kept({ x: -((l + r) / 2 - (b[0] + b[1]) / 2) * scale * zoom - cover.r / 2, y: ((u + d) / 2 + (b[2] + b[3]) / 2) * scale * zoom - cover.b / 2, zoom }), rate: 4 });
  }
  /** An address that names a paper: the camera goes there while the picture is still growing. */
  function toChosen() {
    if (selected >= 0) frameOf([selected, ...g.near[selected].map(([j]) => j)].slice(0, 40)); else if (focus != null) frameOf(within());
    reveal();
  }
  /** What is chosen lies neither under its own details nor outside the window: the picture glides as far as it must and no further. */
  function reveal() {
    if (!now_ || (selected < 0 && ownWork < 0)) return;
    const from = ownWork >= 0 ? w_.data : T, o = ownWork >= 0 ? 8 * ownWork : 3 * selected, p = [from[o], from[o + 1], from[o + 2]];
    const m = turnOf(cam.to), [mx, my, a, b, s] = middle(cam.to), z = s * cam.to.zoom, q = REACH / (REACH - (m[2] * p[0] + m[5] * p[1] + m[8] * p[2])) * z;
    const x = mx + cam.to.x - a * z + (m[0] * p[0] + m[3] * p[1] + m[6] * p[2]) * q, y = my + cam.to.y - b * z - (m[1] * p[0] + m[4] * p[1] + m[7] * p[2]) * q;
    const l = inset.l, r = W - inset.r - cover.r, u = inset.t, d = H - inset.b - cover.b, e = Math.min(130, 0.24 * (r - l)), f = Math.min(80, 0.24 * (d - u));
    const dx = clamp(x, l + e, r - e) - x, dy = clamp(y, u + f, d - f) - y;
    if (Math.abs(dx) + Math.abs(dy) > 1) { store(); cam.go({ x: cam.to.x + dx, y: cam.to.y + dy, rate: 4 }); }
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(2.5, devicePixelRatio || 1);
    if (!w || !h) return;
    if (w !== W || h !== H || d !== dpr) {
      W = w; H = h; dpr = d;
      fine = Math.min(dpr, Math.max(1, Math.sqrt(8.5e6 / (W * H)))); // a very large window: the points a little coarser, the names stay sharp, the hand stays free
      for (const [c, q] of [[canvas, dpr], [under, fine]]) { c.width = Math.round(W * q); c.height = Math.round(H * q); }
      place(); arrange();
      if (now_) draw(performance.now()); // at once: a canvas that has changed its size is empty
    }
    request();
  }
  new ResizeObserver(resize).observe(canvas);
  painter.restored(() => { if (w_.n) { w_.moved++; w_.tinted++; w_.spokes.moved++; w_.spokes.tinted++; } if (body) body.moved = ++bodies; request(); });

  const api = {
    setData,
    update(o = {}) {
      let light = false;
      if (o.theme) {
        const was = theme.background + theme.palette;
        theme = { ...theme, ...o.theme };
        const lab = labOf(theme.background); back = rgbOf(lab); dark = lab[0] < 0.55;
        if (was !== theme.background + theme.palette) colours();
      }
      if ("shade" in o && o.shade !== shadeBy) { shadeBy = o.shade; colours(); }
      if (o.look) look = { ...look, ...o.look };
      if ("labels" in o) names = !!o.labels;
      const was = `${ownWork} ${cover.r} ${cover.b}`;
      if ("cover" in o) cover = { r: 0, b: 0, ...o.cover }; // so much of the right side and of the bottom lies under the details of what is chosen
      if ("visible" in o) visibleFn = o.visible;
      if ("highlight" in o) highlight = o.highlight;
      if ("kinds" in o) for (const e of threads) e.on = !o.kinds || e.types.some((k) => o.kinds(k)) ? 1 : 0;
      if ("hint" in o) { hint = slot(o.hint); }
      const place_ = (k) => (k == null || !w_.n ? -1 : w_.is.indexOf(k)), had = ownWork;
      if ("work" in o) ownWork = place_(o.work);
      if ("hintWork" in o) hintWork = place_(o.hintWork); // the one that a row of a list stands for: it is lit, and nothing moves
      chosenWork = hintWork >= 0 ? hintWork : ownWork;
      if ("picks" in o) picks = o.picks?.length ? new Set(o.picks) : null; // cited works that stand out, by their place in the list
      if ("least" in o) least = o.least; // cited works: 0 none, 1 all, 2 only those that two or more of ours cite
      if ("until" in o) until = +o.until || 0;
      if ("focus" in o && (o.focus?.id ?? null) !== focus) { focus = o.focus?.id ?? null; members = o.focus?.points || null; light = true; }
      if ("selected" in o) { const i = slot(o.selected); if (i !== selected || o.selected !== chosen) { selected = i; chosen = o.selected ?? null; light = true; } }
      if (o.forces && Object.keys(FORCES).some((k) => k in o.forces && o.forces[k] !== forces[k])) {
        forces = { ...forces, ...o.forces };
        if (now_ && (shape === "disc" || shape === "sphere")) arrange(plainForces() ? null : Float64Array.from(P));
      }
      if (light && performance.now() - pickedAt > 500) {
        if (selected >= 0) frameOf([selected, ...g.near[selected].map(([j]) => j)].slice(0, 40)); else if (focus != null) frameOf(within()); else giveBack();
      } else if ((light || had >= 0) && selected < 0 && ownWork < 0 && focus == null) giveBack(); else if (light) store();
      if (light || was !== `${ownWork} ${cover.r} ${cover.b}`) reveal();
      states();
    },
    setShape(v) { if (v === shape) return; shape = v; over = overWork = -1; moved = false; before = null; spin = null; arrange(); },
    setInsets(v) { const next = { l: 0, r: 0, t: 0, b: 0, ...v }; if (Object.keys(next).every((k) => next[k] === inset[k])) return; const was = now_ && W ? view() : null; inset = next; place();
      if (was) {
        keepView(was); cam.go({ ...kept({ x: cam.to.x, y: cam.to.y, zoom: cam.to.zoom }), rate: 5 });
      }
      arrange(); request(); },
    setVisible(v) { if (visible === v) return; visible = v; under.style.display = v ? "" : "none"; if (v) { last = 0; resize(); request(); } else if (frame) { cancelAnimationFrame(frame); frame = 0; } },
    resize,
    fit() { moved = false; before = null; spin = null; const h = home(), d = h.yaw - cam.to.yaw; cam.go({ ...h, yaw: h.yaw }); if (Math.abs(d) > Math.PI) cam.at.yaw += 2 * Math.PI * Math.round(d / (2 * Math.PI)); },
    zoom(f) { const [x, y] = middle(); mine(); zoomTo(f, x, y, 8); },
    replay() { if (!g.n) return; if (!now_ || job) { waiting = true; request(); } else enter(); },
    /** The colour of every topic, as the points have it, for the list beside the picture. */
    tones: () => new Map(groups.map((x) => [x.id, `rgb(${rgbOf(x.tone).join()})`])),
    /** For the key: the colours from the first year to the last, or from no link to `full` of them, in even steps of the year or the number. */
    ramp: () => Array.from({ length: 17 }, (_, i) => `rgb(${rgbOf(rampAt(along(i / 16), { dark, palette: theme.palette })).join()})`),
    get full() { return Math.ceil(Math.max(1, ...g.degree) / FULL); },
    degree: (id) => g.degree[slot(id)] ?? 0,
    /** For the tests: what is on the screen. */
    get state() { return { painter: painter.kind, shape: now_?.shape, busy: !!frame, entrance: !!entrance, born: born.reduce((s, b) => s + (b <= performance.now()), 0), cam: { ...cam.at }, points: nodes.map((x, i) => ({ id: x.id, x: sx[i], y: sy[i], r: sr[i] })), labels: labels.flatMap((l) => (l.id == null ? [] : [l.id])), written: labels.map((l) => ({ topic: l.id, paper: l.node >= 0 ? nodes[l.node].id : null, work: l.work >= 0 ? w_.is[l.work] : null, box: l.box })), lines: lines.count, lights: lights.count, works: w_.n, works_: () => Array.from({ length: w_.n }, (_, k) => ({ k: w_.is[k], at: seen(k), on: workShown(k) })) }; },
  };
  return api;
}
