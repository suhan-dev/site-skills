// The research graph, the earlier flat view (2D, one canvas). js/graph.js draws the panel, the window with the choices and the list and
// uses this view where WebGL and the 3D view (js/graph-space.js) are switched off ("original" in the window). Papers and our own
// questions, results and gaps as points, joined by a line only where there is a reason for it.
//
// Every point is a circle. A paper is small and has the colour of its topic; what is ours is white (near black on a light
// page) and tells its state by its filling and its rim. The places are worked out beforehand (research/map/places.json,
// research/map/scripts/places.py), so the picture is the same each time and is there at once: a flat one, where topics
// gather by themselves, and a radial one. Pointing at a point or pressing it leaves only what it is joined to. The picture
// is one canvas; its colours come from the style sheet (css/graph.css, --g-…). No library.
// It moves as Obsidian's graph does (the team asked for it; the numbers were tuned on the graph of another site first): at the first
// opening of the page motion ripples through the links in the saved layout (replay(), also available with the round arrow),
// what is joined to a pulled point follows it and the others make room, everything swings back slowly, the picture glides on
// after a flick, the wheel's zoom follows a moment later, and names come in with the zoom, those of the large points first.
// A small point answers from some way off (REACH), and the picture is never drawn away from the window (bound()).
// At rest nothing is calculated or drawn, nor while another tab is open. With "reduce motion" everything stands at once.
import { Opening, OPEN, HOLD_DELAY, STEP, popScale, rise } from "./graph-opening.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = 2 * Math.PI;
const REACH = [14, 24]; // px on the screen around the middle of a point that answer to a mouse and to a finger, whatever the zoom
const GRIP = 6; // px from its rim: how near a mouse has to be to pull a point; farther off a drag moves the picture
const RIM = 6; // px that stay free around the picture where it ends
export const TUNE = { size: 1, line: 1, names: 1 }; // the points, the lines, how early names come: folded in the window (js/graph.js)

/* ---------- the signs, also used by the window, the list and the panel ---------- */
export function mark(kind) {
  const s = (body) => `<g class="k k-${kind}">${body}</g>`;
  switch (kind) {
    case "paper": return s('<circle r=".62"/>');
    case "question": return s('<circle r=".74"/><circle class="o" r="1.15"/>');
    case "confirmed": return s('<circle r=".9"/>');
    case "mixed": return s('<circle class="o" r=".8"/><path d="M0-.8A.8.8 0 0 0 0 .8Z"/>');
    case "open": return s('<circle class="o" r=".72"/>');
    case "withdrawn": return s('<circle class="o" r=".82"/>');
    default: return s('<circle class="o" r=".82"/>'); // a gap: "literature" not in papers, "ours" not done yet
  }
}
export const kindOf = (o) => (o.kind === "question" ? "question" : o.kind === "gap" ? (o.gap_kind === "ours" ? "ours" : "literature") : o.status);
export const markIcon = (kind) => `<svg class="mk" viewBox="-1.35 -1.35 2.7 2.7" aria-hidden="true">${mark(kind)}</svg>`;

/* ---------- the picture ---------- */
export function createGraph(box, { onOpen, onEdge, onClear, name, short, tip }) {
  box.innerHTML = '<canvas class="mg" aria-hidden="true"></canvas><div class="mg-tip" hidden></div><p class="mg-say" aria-live="polite"></p>';
  const cv = box.querySelector("canvas"), c = cv.getContext("2d", { alpha: false }), bubble = box.querySelector(".mg-tip"), say = box.querySelector(".mg-say");
  let G = null, N = [], E = [], T = [], ix = new Map(), adj = [];
  let W = 0, H = 0, dpr = 1, tall = false, k = 1, tx = 0, ty = 0, k0 = 1, fitted = true; // screen = world · k + t
  let pads = { t: 0, r: 0, b: 0, l: 0 }, look = { lay: "flat", by: "topic" }, ink = {};
  const tune = { ...TUNE };
  let st = { lit: null, near: new Set(), edges: [], pass: null, hide: null, topic: "" };
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- points and lines ---------- */
  function set(data) {
    G = data;
    N = []; ix = new Map();
    for (const x of [...G.papers, ...G.ours]) {
      const ours = x.type !== "paper", d = Math.sqrt(x.deg);
      ix.set(x.id, N.length);
      N.push({ id: x.id, d: x, ours, kind: ours ? kindOf(x) : "paper", t: ours ? -1 : G.topics.findIndex((t) => t.id === x.topic), r: ours ? (x.kind === "question" ? 6.6 : 3.7 + 0.3 * d) : 1.9 + 0.5 * d, hx: 0, hy: 0, x: 0, y: 0, vx: 0, vy: 0, e: 1, te: 1, s: 1, ts: 1, la: 0, lt: 0, lab: null });
    }
    adj = N.map(() => []);
    E = G.edges.map((e, i) => { const a = ix.get(e.from), b = ix.get(e.to); adj[a].push(i); adj[b].push(i); return { a, b, w: e.weight || 0.3, e }; });
    T = G.topics.map((t) => ({ id: t.id, t, n: t.papers.map((p) => ix.get(p.id)), text: "", a: 1 }));
    size();
  }
  // where the points belong: the places of the file; a point that has none stands beside what it is joined to
  function homes() {
    const P = (G.places || {})[look.lay] || {}, at = N.map((n) => P[n.id] || null);
    const mean = (l) => l.length && [l.reduce((s, p) => s + p[0], 0) / l.length, l.reduce((s, p) => s + p[1], 0) / l.length];
    N.forEach((n, i) => {
      if (at[i]) return;
      const near = mean(adj[i].map((j) => at[E[j].a === i ? E[j].b : E[j].a]).filter(Boolean)) || mean(N.map((m, j) => (m.t === n.t && !n.ours ? P[m.id] : null)).filter(Boolean)) || [0, 0];
      at[i] = [near[0] + 16 * Math.cos(i * 2.4), near[1] + 16 * Math.sin(i * 2.4)];
    });
    const f = { w: W - pads.l - pads.r, h: H - pads.t - pads.b }, s = clamp(f.w / Math.max(1, f.h), 0.64, 1.3); // the radial one becomes an oval
    return look.lay === "flat" ? at.map(([x, y]) => (tall ? [y, x] : [x, y])) : at.map(([x, y]) => [x * Math.sqrt(s), y / Math.sqrt(s)]);
  }

  /* ---------- movement: one clock for everything that moves ---------- */
  let raf = 0, before = 0, tween = null, view = null, held = -1, loose = false, mix = 0, seen = 1, called = 1;
  let play = null; // a replay or a point held by hand: { t, spare, sim } in ms
  let glide = null, reach = null; // the picture goes on after a flick, in pixels per ms; the zoom of the wheel on its way: { k, x, y }
  const wake = () => { if (!raf) { before = 0; raf = requestAnimationFrame(tick); } };
  function tick(now) {
    raf = 0;
    if (!box.clientWidth) { before = 0; return; } // another tab of the site is open: size() goes on when this one is back
    const dt = before ? Math.min(0.05, (now - before) / 1000) : 1 / 60;
    let on = false;
    if (play) { on = true; live(dt * 1000); }
    if (tween) {
      const u = (now - tween.t0) / tween.ms;
      N.forEach((n, i) => { const v = clamp((u - tween.late[i]) / (1 - 0.3), 0, 1), e = 1 - (1 - v) ** 3; n.x = tween.from[i][0] + (n.hx - tween.from[i][0]) * e; n.y = tween.from[i][1] + (n.hy - tween.from[i][1]) * e; });
      if (u >= 1) { tween = null; for (const n of N) { n.x = n.hx; n.y = n.hy; } label(); } else on = true;
    }
    if (view) {
      const u = clamp((now - view.t0) / view.ms, 0, 1), e = u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2, a = view.a, b = view.b;
      k = Math.exp(a.l + (b.l - a.l) * e);
      tx = view.cx - (a.x + (b.x - a.x) * e) * k;
      ty = view.cy - (a.y + (b.y - a.y) * e) * k;
      if (u >= 1) { view = null; label(); } else on = true;
    }
    if (reach) {
      const v = k * (reach.k / k) ** (1 - Math.exp((-dt * 1000) / 70)), end = Math.abs(reach.k / v - 1) < 0.002;
      zoomAt(end ? reach.k : v, reach.x, reach.y, reach.wx, reach.wy);
      if (end) reach = null;
      on = true;
    }
    if (glide) {
      tx += glide.x * dt * 1000; ty += glide.y * dt * 1000;
      glide.x *= Math.exp((-dt * 1000) / 240); glide.y *= Math.exp((-dt * 1000) / 240);
      if (Math.hypot(glide.x, glide.y) < 0.02) glide = null;
      const was = [tx, ty];
      bound(); settle();
      if (glide && Math.abs(was[0] - tx) > 0.01) glide.x = 0; // at the edge that way ends, the other goes on
      if (glide && Math.abs(was[1] - ty) > 0.01) glide.y = 0;
      on = true;
    }
    if (!play && (held >= 0 || loose)) { on = true; for (let i = 0, n = Math.max(1, Math.round(dt * 60)); i < n; i++) physics(); if (!view) bound(); }
    // brightness follows its aim
    const quick = still() ? 1 : 1 - Math.exp(-dt * 13);
    const go = (v, to) => { const d = to - v; if (Math.abs(d) < 0.004) return to; on = true; return v + d * quick; };
    for (const n of N) { n.e = go(n.e, n.te); n.s = go(n.s, n.ts); n.la = go(n.la, n.lt); }
    for (const t of T) t.a = go(t.a, t.ta);
    mix = go(mix, focus ? 1 : 0);
    seen = go(seen, 1);
    if (play?.sim.intro) called = 0.55 + 0.45 * rise(play.t / OPEN.names); else called = go(called, 1);
    draw(!on && !later);
    if (on && !raf) raf = requestAnimationFrame(tick);
    before = now;
  }
  // pulled by hand: what is joined follows, the others make room, and everything swings back to its place (in about 2 s)
  function physics() {
    for (const n of N) { n.ax = n.ay = n.sw = 0; }
    for (const { a, b, w } of E) {
      const p = N[a], q = N[b];
      const s = a === held || b === held ? w * 5 : w, dx = q.x - q.hx - p.x + p.hx, dy = q.y - q.hy - p.y + p.hy;
      p.ax += s * dx; p.ay += s * dy; p.sw += s;
      q.ax -= s * dx; q.ay -= s * dy; q.sw += s;
    }
    let most = 0;
    const home = held >= 0 ? 0.022 : 0.007, damp = held >= 0 ? 0.82 : 0.92;
    N.forEach((n, i) => {
      if (i === held) { n.vx = n.vy = 0; return; }
      const g = 0.11 / (n.sw + 0.9);
      n.vx = (n.vx + n.ax * g - (n.x - n.hx) * home) * damp;
      n.vy = (n.vy + n.ay * g - (n.y - n.hy) * home) * damp;
      n.x += n.vx; n.y += n.vy;
      most = Math.max(most, Math.abs(n.vx) + Math.abs(n.vy), Math.abs(n.x - n.hx) + Math.abs(n.y - n.hy));
    });
    // room for one another: only around points that are away from their places, and never more than they have there
    const near = 26 / k0, r = N.map((n) => n.r / k0);
    N.forEach((n, i) => {
      if (n.ts === 0 || (i !== held && Math.abs(n.x - n.hx) + Math.abs(n.y - n.hy) < 1.5 / k0)) return;
      N.forEach((m, j) => {
        const dx = m.x - n.x, dy = m.y - n.y;
        if (j === i || dx > near || dx < -near || dy > near || dy < -near || m.ts === 0) return;
        const l = Math.hypot(dx, dy) || 0.01, need = Math.min(1.25 * (r[i] + r[j]) + (i === held ? 7 / k0 : 0), Math.hypot(m.hx - n.hx, m.hy - n.hy));
        if (l >= need) return;
        const s = (0.22 * (need - l)) / l;
        if (j !== held) { m.x += dx * s; m.y += dy * s; }
        if (i !== held) { n.x -= dx * s; n.y -= dy * s; }
      });
    });
    if (held < 0 && most * k < 0.2) { loose = false; for (const n of N) { n.x = n.hx; n.y = n.hy; n.vx = n.vy = 0; } label(); }
  }

  function moveGraph(intro) {
    const x = Float64Array.from(N, (n) => n.hx), y = Float64Array.from(N, (n) => n.hy);
    const starting = intro ? {} : { fromX: N.map((n) => n.x), fromY: N.map((n) => n.y) };
    const sim = new Opening(x, y, E.map(({ a, b, w }) => [a, b, w]), N.map((n) => n.t), { intro, ...starting });
    play = { t: 0, spare: 0, sim };
    back.old = true;
    wake();
  }
  function replay() {
    N.forEach((n) => { n.x = n.hx; n.y = n.hy; n.vx = n.vy = n.la = n.lt = 0; });
    tween = view = glide = reach = null; held = -1; loose = false; called = 0;
    moveGraph(true);
  }
  // Run whole simulation steps and interpolate the last step for the display.
  function live(ms) {
    const o = play.sim;
    if (held >= 0) { o.x[held] = o.ox[held] = N[held].x; o.y[held] = o.oy[held] = N[held].y; }
    for (play.spare += ms; play.spare >= STEP; play.spare -= STEP) o.step(held);
    play.t = o.t;
    N.forEach((n, i) => { [n.x, n.y] = o.between(i, play.spare / STEP); });
    back.old = true;
    if (o.done && held < 0) { play = null; loose = true; label(); }
  }

  /* ---------- what is bright ---------- */
  let hover = "", focus = null; // focus: { main, near: Set of ids, lines: Set of edges }
  function aim() {
    if (!G) return;
    if (st.lit) focus = { main: st.lit, near: st.near, lines: new Set(st.edges) };
    else if (hover && ix.has(hover) && !st.pass) {
      const i = ix.get(hover), near = new Set(), lines = new Set();
      for (const j of adj[i]) { const o = N[E[j].a === i ? E[j].b : E[j].a]; if (!st.hide || !st.hide(o.id)) { near.add(o.id); lines.add(E[j].e); } }
      focus = { main: new Set([hover]), near, lines };
    } else focus = null;
    if (st.lit && play) { play = null; loose = back.old = true; } // somebody has chosen a point: the rest is there at once
    for (const n of N) {
      const was = n.ts;
      n.ts = st.hide && st.hide(n.id) && !(focus && focus.main.has(n.id)) ? 0 : 1;
      n.te = focus ? (focus.main.has(n.id) || focus.near.has(n.id) || st.around ? 1 : 0) : !st.pass || st.pass(n.id) ? 1 : 0;
      if (n.ts !== was) back.old = true;
    }
    for (const t of T) t.ta = st.topic ? (t.id === st.topic ? 1.6 : small() ? 0 : 0.35) : focus || st.pass ? (small() ? 0 : 0.35) : 1;
    label();
    wake();
  }

  /* ---------- drawing ---------- */
  const grow = () => tune.size * clamp(Math.pow(k / k0, 0.52), 0.8, 3.2); // points grow slower than the picture
  const rad = (n, g) => n.r * g * (look.by === "ours" && n.ours && n.kind !== "question" ? 1.25 : 1) * (focus && focus.main.has(n.id) ? 1.3 : 1);
  function colours() {
    const cs = getComputedStyle(box), v = (s) => cs.getPropertyValue("--g-" + s).trim();
    ink = { bg: v("bg"), ink: v("ink"), research: v("research"), off: v("off"), one: v("one"), acc: v("acc"), name: v("name"), line: v("line"), la: +v("la") || 0.1, dim: +v("dim") || 0.12, topics: v("t").split(",").map((s) => s.trim()).filter(Boolean), confirmed: v("ok"), mixed: v("half"), open: v("open"), font: cs.fontFamily };
    pics = new Map(); back.old = true;
  }
  const colour = (n) => {
    if (!n.ours) return look.by === "ours" || !ink.topics.length ? ink.one : ink.topics[G.topics[n.t].i] || ink.one;
    return n.kind === "withdrawn" ? ink.off : (look.by === "ours" && ink[n.kind]) || ink.research || ink.ink;
  };
  function dot(n, g) {
    const age = play?.sim.intro ? play.t - play.sim.at[ix.get(n.id)] : OPEN.pop;
    const x = n.x * k + tx, y = n.y * k + ty, r = rad(n, g) * popScale(age);
    if (r < 0.05 || x < -20 || y < -20 || x > W + 20 || y > H + 20) return;
    const visible = n.s * seen * (0.68 + 0.32 * rise(age / OPEN.fade));
    const a = visible * (ink.dim + (1 - ink.dim) * n.e), main = focus && focus.main.has(n.id) && focus.main.size < 4;
    if (a < 0.01) return;
    const col = main && !n.ours && !ink.topics.length ? ink.acc : colour(n), disc = (q) => { c.beginPath(); c.arc(x, y, Math.max(0, q), 0, TAU); }; // a point that comes out is smaller than its rim
    c.globalAlpha = a;
    c.fillStyle = c.strokeStyle = col;
    if (!n.ours || n.kind === "confirmed") { disc(r); c.fill(); } else {
      c.globalAlpha = Math.max(a, visible * 0.9); // the lines end at the rim
      c.fillStyle = ink.bg; disc(r + 0.6); c.fill();
      c.globalAlpha = a;
      c.fillStyle = col;
      if (n.kind === "question") {
        disc(r); c.fill();
        c.lineWidth = Math.max(1, 0.15 * r); c.globalAlpha = a * 0.55; disc(r * 1.55); c.stroke();
      } else if (n.kind === "mixed") {
        c.lineWidth = Math.max(1, 0.24 * r); disc(r - c.lineWidth / 2); c.stroke();
        c.beginPath(); c.arc(x, y, r, TAU / 4, (3 * TAU) / 4); c.fill();
      } else if (n.kind === "open") { c.lineWidth = Math.max(1.5, 0.42 * r); disc(r - c.lineWidth / 2); c.stroke(); } else if (n.kind === "withdrawn") { c.lineWidth = Math.max(0.9, 0.17 * r); disc(r - c.lineWidth / 2); c.stroke(); } else {
        const q = r - 0.5, bits = n.kind === "ours" ? 9 : 6, seg = (TAU * q) / bits;
        c.lineWidth = Math.max(1.1, 0.22 * r);
        c.setLineDash(n.kind === "ours" ? [seg * 0.45, seg * 0.55] : [seg * 0.62, seg * 0.38]);
        disc(q); c.stroke(); c.setLineDash([]);
      }
    }
    if (main) { c.globalAlpha = visible * mix; c.strokeStyle = ink.acc; c.lineWidth = 1.8; disc((n.kind === "question" ? 1.55 * r : r) + 3.6); c.stroke(); }
  }
  // The faint lines are the most work, and few see them move: they are kept as a picture somewhat larger than the screen,
  // which is shifted and stretched with the view and drawn again when it no longer covers the screen or the view rests.
  const back = { cv: document.createElement("canvas"), k: 0, x: 0, y: 0, m: 0, old: true };
  function lines() {
    const live = play || tween || held >= 0 || loose, q = Math.min(dpr, live ? 1.5 : 2), m = live ? 0 : Math.round(0.22 * Math.max(W, H)), w = Math.round((W + 2 * m) * q), h = Math.round((H + 2 * m) * q);
    if (back.cv.width !== w || back.cv.height !== h) { back.cv.width = w; back.cv.height = h; }
    const d = back.cv.getContext("2d"), X = (n) => n.x * k + tx, Y = (n) => n.y * k + ty;
    d.setTransform(q, 0, 0, q, m * q, m * q);
    d.clearRect(-m, -m, W + 2 * m, H + 2 * m);
    d.strokeStyle = ink.line;
    d.lineWidth = clamp(0.55 + 0.12 * (k / k0), 0.6, 1) * tune.line;
    d.globalAlpha = Math.min(1, ink.la * Math.sqrt(tune.line));
    // in five passes: where many run, they add up. In the opening a line comes up in five shades, after its second end
    const intro = play?.sim.intro, all = d.globalAlpha;
    const age = (a, b) => (!intro ? 5 : Math.max(1, Math.ceil(5 * rise((play.t - Math.max(play.sim.at[a], play.sim.at[b]) - OPEN.line[0]) / OPEN.line[1]))));
    for (let on = intro ? 1 : 5; on <= 5; on++) {
      d.globalAlpha = (all * on) / 5;
      for (let z = 0; z < 5; z++) {
        d.beginPath();
        for (let i = z; i < E.length; i += 5) { const p = N[E[i].a], q1 = N[E[i].b]; if (p.ts && q1.ts && age(E[i].a, E[i].b) === on) { d.moveTo(X(p), Y(p)); d.lineTo(X(q1), Y(q1)); } }
        d.stroke();
      }
    }
    Object.assign(back, { k, x: tx, y: ty, m, old: !!live });
  }
  function faint(calm) {
    let s, x, y, w, h;
    const place = () => { s = k / back.k; x = tx - (back.x + back.m) * s; y = ty - (back.y + back.m) * s; w = (W + 2 * back.m) * s; h = (H + 2 * back.m) * s; };
    const all = () => N.every((n) => { const a = n.x * back.k + back.x, b = n.y * back.k + back.y; return a > -back.m && b > -back.m && a < W + back.m && b < H + back.m; });
    place();
    if (back.old || !(s > 0.55 && s < 1.8) || (calm && Math.abs(s - 1) > 1e-3) || ((x > 0 || y > 0 || x + w < W || y + h < H) && !all())) { lines(); place(); }
    c.globalAlpha = (st.around ? 1 : 1 - 0.72 * mix) * (st.pass ? 0.4 : 1) * (1 - 0.4 * clamp((k / k0 - 1.4) / 1.6, 0, 1)) * seen;
    c.drawImage(back.cv, x, y, w, h);
  }
  function draw(calm) {
    if (!W || !G) return;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.globalAlpha = 1;
    c.fillStyle = ink.bg;
    c.fillRect(0, 0, W, H);
    const g = grow(), X = (n) => n.x * k + tx, Y = (n) => n.y * k + ty;
    faint(calm);
    const top = [];
    for (const n of N) if (focus && (focus.main.has(n.id) || focus.near.has(n.id))) top.push(n); else dot(n, g);
    if (focus) {
      c.strokeStyle = ink.acc;
      c.globalAlpha = (focus.lines.size > 40 ? 0.45 : 0.85) * mix;
      for (const { a, b, w, e } of E) if (focus.lines.has(e)) { const p = N[a], q = N[b]; c.lineWidth = 0.8 + 0.7 * w; c.beginPath(); c.moveTo(X(p), Y(p)); c.lineTo(X(q), Y(q)); c.stroke(); }
      for (const n of top) if (!focus.main.has(n.id)) dot(n, g);
      for (const n of top) if (focus.main.has(n.id)) dot(n, g);
    }
    text();
  }

  /* ---------- names ---------- */
  const type = (size, weight) => `${weight} ${size}px ${ink.font}`;
  const wide = (s, size, weight) => { c.font = type(size, weight); return c.measureText(s).width; };
  function wrap(s, max, size, weight, rows) {
    const out = [""];
    for (const w of s.split(" ")) {
      const next = out[out.length - 1] ? out[out.length - 1] + " " + w : w;
      if (!out[out.length - 1] || wide(next, size, weight) <= max) out[out.length - 1] = next; else if (out.length < rows) out.push(w); else { out[out.length - 1] += "…"; break; }
    }
    // two lines of about the same length: no single short word is left alone under the first
    if (out.length === 2 && !out[1].endsWith("…")) {
      const w = s.split(" "), cut = w.slice(1).map((_, i) => [w.slice(0, i + 1).join(" "), w.slice(i + 1).join(" ")]);
      const long = (r) => Math.max(...r.map((x) => wide(x, size, weight)));
      return cut.reduce((a, b) => (long(b) <= long(a) ? b : a));
    }
    return out;
  }
  // a name with a rim in the colour of the page, kept as a small picture: writing it again each time is slow
  let pics = new Map();
  function block(rows, x, y, a) { // rows: [[text, size, weight, how strong]]
    const id = rows.map((r) => r.join("|")).join("\n");
    let p = pics.get(id);
    if (!p) {
      const w = Math.ceil(Math.max(...rows.map((r) => wide(r[0], r[1], r[2])))) + 8, h = Math.ceil(rows.reduce((s, r) => s + r[1] * 1.3, 0)) + 8, o = document.createElement("canvas"), d = o.getContext("2d");
      o.width = w * dpr; o.height = h * dpr;
      d.scale(dpr, dpr);
      d.textAlign = "center"; d.textBaseline = "alphabetic"; d.lineJoin = "round"; d.strokeStyle = ink.bg; d.fillStyle = ink.name; d.lineWidth = 3.4;
      let b = 4;
      for (const [s, size, weight, strong] of rows) {
        b += size * 1.3;
        d.font = type(size, weight);
        d.globalAlpha = 1; d.strokeText(s, w / 2, b - size * 0.3);
        d.globalAlpha = strong; d.fillText(s, w / 2, b - size * 0.3);
      }
      if (pics.size > 260) pics = new Map();
      pics.set(id, p = { o, w, h });
    }
    c.globalAlpha = a;
    c.drawImage(p.o, Math.round((x - p.w / 2) * dpr) / dpr, Math.round((y - 4) * dpr) / dpr, p.w, p.h);
  }
  const small = () => W < 700;
  // the topics' names stand at the edge of their points, on the side with fewer points in the way
  function topicNames() {
    if (!W) return;
    const dots = N.map((n) => [n.hx * k0, n.hy * k0, n.r + 1]), put = [], S = small() ? 10.5 : 12, f = free(), at0 = least();
    for (const t of [...T].sort((a, b) => b.n.length - a.n.length)) {
      const P = t.n.map((i) => dots[i]), mid = (j) => { const v = P.map((p) => p[j]).sort((a, b) => a - b); return v[v.length >> 1]; }, cx = mid(0), cy = mid(1);
      const near = P.map((p) => [Math.hypot(p[0] - cx, p[1] - cy), p]).sort((a, b) => a[0] - b[0]).slice(0, Math.max(3, Math.ceil(P.length * 0.86))).map((p) => p[1]);
      const x0 = Math.min(...near.map((p) => p[0])), x1 = Math.max(...near.map((p) => p[0])), y0 = Math.min(...near.map((p) => p[1])), y1 = Math.max(...near.map((p) => p[1])), mx = (x0 + x1) / 2;
      t.text = name(t.t);
      t.w = wide(t.text, S, 500); t.h = S * 1.3; t.size = S;
      let best = null;
      const out = look.lay === "radial" ? Math.atan2(cy, cx) : null, far = Math.max(...P.map((p) => Math.hypot(p[0], p[1])));
      if (out != null) { // around the ring the names stand outside
        const wx = Math.cos(out), wy = Math.sin(out), R = Math.max(...P.map((p) => p[0] * wx + p[1] * wy)) + 8, y = wy * R + (wy * t.h) / 2 - t.h / 2;
        const x = clamp(wx * R + (wx * t.w) / 2, 5 - at0.x + t.w / 2, W - 5 - at0.x - t.w / 2), r = [x - t.w / 2 - 3, y - 2, x + t.w / 2 + 3, y + t.h + 1];
        if (!put.some((o) => o[0] < r[2] && o[2] > r[0] && o[1] < r[3] && o[3] > r[1])) best = { bad: 0.5 + dots.filter((d) => d[0] + d[2] > r[0] && d[0] - d[2] < r[2] && d[1] + d[2] > r[1] && d[1] - d[2] < r[3]).length, x, y, r };
      }
      for (const [x, y] of [0, -14, 14, -30, 30].flatMap((d) => [[mx + d, y0 - t.h - 7], [mx + d, y1 + 7], [mx + d, y0 - t.h - 18], [mx + d, y1 + 18]]).concat([[x0 - t.w / 2 - 10, cy - t.h / 2], [x1 + t.w / 2 + 10, cy - t.h / 2]])) {
        const r = [x - t.w / 2 - 3, y - 2, x + t.w / 2 + 3, y + t.h + 1], sx = at0.x, sy = at0.y;
        let bad = Math.abs(x - mx) * 0.02 + Math.abs(y + t.h / 2 - cy) * 0.004;
        for (const d of dots) if (d[0] + d[2] > r[0] && d[0] - d[2] < r[2] && d[1] + d[2] > r[1] && d[1] - d[2] < r[3]) bad += 1;
        for (const o of put) if (o[0] < r[2] && o[2] > r[0] && o[1] < r[3] && o[3] > r[1]) bad += 12;
        if (out != null && Math.hypot(x, y + t.h / 2) < far) bad += 3;
        if (r[0] + sx < f.x - 6 || r[2] + sx > f.x + f.w + 6 || r[1] + sy < f.y - 14 || r[3] + sy > f.y + f.h + 14) bad += 6;
        if (!best || bad < best.bad) best = { bad, x, y, r };
      }
      put.push(best.r);
      // kept as a place in the picture (the middle of the topic) and a distance on the screen that grows with it
      t.x = best.x / k0; t.y = (best.y + t.h / 2) / k0;
    }
  }
  const shut = (t) => st.hide && t.n.every((i) => N[i].ts === 0);
  // how far the name of a point is there at this zoom: the large points first
  const far = (n, early = 1) => clamp(((k / k0) * tune.names * early - 1.3 - 1.9 * (1 - (n.ours ? 0.75 : clamp((n.r - 2.2) / 4, 0, 1)))) / 0.45, 0, 1);
  function label() {
    if (!W || !G) return;
    const g = grow(), taken = [], hit = (r) => taken.some((t) => r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1]);
    const S = small() ? 11 : 12, L = [];
    for (const n of N) {
      n.lt = 0;
      if (play) continue;
      const x = n.x * k + tx, y = n.y * k + ty, r = rad(n, g);
      if (!n.ts || x < -40 || y < -20 || x > W + 40 || y > H + 20) continue;
      const main = focus && focus.main.has(n.id), near = focus && focus.near.has(n.id);
      if (!focus || main || near) taken.push([x - r, y - r, x + r, y + r]);
      if (focus ? !(main || near || st.around) : st.pass ? !n.te : !far(n, 1.12)) continue;
      L.push({ n, x, y, r: n.kind === "question" ? r * 1.55 : r, main, rank: (main ? 1e5 : 0) + (n.ours ? 1e3 : 0) + (n.kind === "question" ? 1e3 : 0) + n.d.deg });
    }
    for (const t of T) if (t.w && !shut(t) && (!focus || t.id === st.topic)) { const x = t.x * k + tx, y = t.y * k + ty; taken.push([x - t.w / 2, y - t.h / 2, x + t.w / 2, y + t.h / 2]); }
    L.sort((a, b) => b.rank - a.rank || (a.n.id < b.n.id ? -1 : 1));
    const many = focus && focus.main.size > 1, most = st.around ? 40 : focus ? (L.length > 14 ? (many ? 10 : 9) : 14) : st.pass ? 40 : 90;
    let put = 0;
    for (const { n, x, y, r, main } of L) {
      if (put >= most) break;
      const x0 = n.d;
      let rows;
      if (main && !many && st.lit) rows = wrap(short(x0), 190, S + 2, 600, 2).map((s) => [s, S + 2, 600, 1]); // the panel has the whole title
      else if (main && !many) {
        const full = name(x0), first = n.ours ? "" : short(x0), M = small() ? 220 : 270;
        rows = first ? [[first, S + 2, 600, 1], ...wrap(full.replace(first + ". ", ""), M, S, 400, 2).map((s) => [s, S, 400, 0.72])] : wrap(full, M, S + 2, 600, 3).map((s) => [s, S + 2, 600, 1]);
      } else rows = wrap(short(x0), n.ours ? 110 : 140, n.ours ? S : S - 0.5, n.ours ? 500 : 400, 2).map((s) => [s, n.ours ? S : S - 0.5, n.ours ? 500 : 400, n.ours ? 0.95 : 0.75]);
      const w = Math.max(...rows.map((o) => wide(o[0], o[1], o[2]))), h = rows.reduce((s, o) => s + o[1] * 1.3, 0);
      const spots = [[0, r + 3], [0, -r - h - 2], [r + 5 + w / 2, -h / 2], [-r - 5 - w / 2, -h / 2]];
      if (main && !many) spots[0][1] += 4;
      let at = spots.find(([dx, dy]) => x + dx - w / 2 > 4 && x + dx + w / 2 < W - 4 && y + dy > 4 && y + dy + h < H - 4 && !hit([x + dx - w / 2 - 2, y + dy, x + dx + w / 2 + 2, y + dy + h]));
      if (!at && main && !many) at = [clamp(0, 6 + w / 2 - x, W - 6 - w / 2 - x), y + spots[0][1] + h < H - 4 ? spots[0][1] : spots[1][1]];
      if (!at) continue;
      taken.push([x + at[0] - w / 2 - 3, y + at[1], x + at[0] + w / 2 + 3, y + at[1] + h]);
      n.lab = { rows, dx: at[0], dy: at[1] };
      n.lt = 1;
      put++;
    }
    wake();
  }
  function text() {
    if (called < 0.01) return;
    const less = 1 - 0.45 * clamp((k / k0 - 1.6) / 1.4, 0, 1), soft = focus || st.pass ? () => seen : (n) => far(n) * seen;
    for (const t of T) if (t.w && !shut(t)) block([[t.text, t.size, t.ta > 1 ? 600 : 500, 1]], t.x * k + tx, t.y * k + ty - t.h / 2, clamp(t.a * 0.62 * (t.ta > 1 ? 1 : less), 0, 1) * seen * called);
    for (const n of N) if (n.la > 0.02 && n.lab && !(focus && focus.main.has(n.id))) block(n.lab.rows, n.x * k + tx + n.lab.dx, n.y * k + ty + n.lab.dy, n.la * soft(n));
    if (focus) for (const n of N) if (n.la > 0.02 && n.lab && focus.main.has(n.id)) block(n.lab.rows, n.x * k + tx + n.lab.dx, n.y * k + ty + n.lab.dy, n.la * seen);
  }
  let later = 0;
  const settle = () => { clearTimeout(later); later = setTimeout(() => { later = 0; label(); }, 90); };

  // the site's font comes in pieces, a piece when its first letter is drawn: measured and drawn again once it is there
  let piece = 0;
  document.fonts.addEventListener("loadingdone", (e) => {
    if (!G || !W || !e.fontfaces.some((f) => /pretendard/i.test(f.family))) return;
    clearTimeout(piece);
    piece = setTimeout(() => { pics = new Map(); topicNames(); label(); wake(); }, 40);
  });

  /* ---------- the view ---------- */
  const free = () => ({ x: pads.l, y: pads.t, w: Math.max(80, W - pads.l - pads.r), h: Math.max(80, H - pads.t - pads.b) });
  function target(list, most, room) { // the points in the free part of the picture, with room around them
    const f = free();
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const n of list) { x0 = Math.min(x0, n.hx); y0 = Math.min(y0, n.hy); x1 = Math.max(x1, n.hx); y1 = Math.max(y1, n.hy); }
    const kk = clamp(Math.min((f.w - 2 * room[0]) / Math.max(1, x1 - x0), (f.h - 2 * room[1]) / Math.max(1, y1 - y0)), 0.1, most);
    return { k: kk, x: f.x + f.w / 2 - ((x0 + x1) / 2) * kk, y: f.y + f.h / 2 - ((y0 + y1) / 2) * kk };
  }
  const least = () => target(N, 2.2, look.lay === "radial" ? (small() ? [46, 34] : [70, 32]) : small() ? [16, 24] : [34, 30]);
  function go(v, now, ms = 460) {
    glide = reach = null;
    if (now || still() || !W) { view = null; k = v.k; tx = v.x; ty = v.y; label(); wake(); return; }
    const f = free(), cx = f.x + f.w / 2, cy = f.y + f.h / 2;
    view = { t0: performance.now(), ms, cx, cy, a: { l: Math.log(k), x: (cx - tx) / k, y: (cy - ty) / k }, b: { l: Math.log(v.k), x: (cx - v.x) / v.k, y: (cy - v.y) / v.k } };
    wake();
  }
  function fit(now) {
    if (!G || !W) return;
    fitted = true;
    const v = least(), [dx, dy] = need(v.k, v.x, v.y); // with the names at its edges
    go({ k: v.k, x: v.x + dx, y: v.y + dy }, now);
  }
  // bring points into the free part of the picture; nothing moves when they are there already
  function reveal(ids, whole) {
    if (!G || !W) return;
    const f = free(), list = ids.map((id) => N[ix.get(id)]).filter(Boolean);
    if (!list.length) return;
    if (!whole && list.every((n) => { const x = n.hx * k + tx, y = n.hy * k + ty; return x >= f.x + 8 && x <= f.x + f.w - 8 && y >= f.y + 8 && y <= f.y + f.h - 14; })) return;
    fitted = false;
    const v = target(list, whole ? k0 * 2.4 : Math.max(k, k0 * 1.4), whole ? [40, 44] : small() ? [36, 34] : [60, 60]);
    if (v.k < k0) { // no room for all of it: the pressed point and what is around it
      const n = list[0], q = k0, put = (c0, lo, hi, p) => clamp(c0, lo + 40 - p, hi - 40 - p);
      v.x = put(f.x + f.w / 2 - ((f.x + f.w / 2 - v.x) / v.k) * q, f.x, f.x + f.w, n.hx * q);
      v.y = put(f.y + f.h / 2 - ((f.y + f.h / 2 - v.y) / v.k) * q, f.y, f.y + f.h, n.hy * q);
      v.k = q;
    }
    const [dx, dy] = need(v.k, v.x, v.y);
    go({ k: v.k, x: v.x + dx, y: v.y + dy });
  }
  const most = (v) => clamp(v, k0, k0 * 9); // out to the whole picture and no farther
  function zoomAt(to, x, y, wx = (x - tx) / k, wy = (y - ty) / k) { // wx, wy: the place of the picture that stays under x, y
    k = most(to);
    tx = x - wx * k; ty = y - wy * k;
    fitted = false;
    bound(); settle(); wake();
  }
  // of the wheel and the buttons: the zoom follows a moment later, so that its steps are not seen; soft false: a pinch, at once
  function zoom(by, x = pads.l + free().w / 2, y = pads.t + free().h / 2, soft = true) {
    view = glide = null;
    if (!soft || still()) { reach = null; zoomAt(k * by, x, y); return; }
    const same = reach && Math.hypot(reach.x - x, reach.y - y) < 2; // the place under the pointer stays the same one, also when an edge was in the way for a moment
    reach = { k: most((reach ? reach.k : k) * by), x, y, wx: same ? reach.wx : (x - tx) / k, wy: same ? reach.wy : (y - ty) / k };
    wake();
  }
  let edge = [0, 0, 0, 0]; // left, right, top, bottom of the points in their places
  /** The picture with the names of its topics, in pixels at this zoom, from its zero point. While points are pulled, where they are now. */
  function sizeAt(z) {
    let [l, r, u, b] = edge;
    if (!play && (held >= 0 || loose)) { l = u = Infinity; r = b = -Infinity; for (const n of N) { if (n.x < l) l = n.x; if (n.x > r) r = n.x; if (n.y < u) u = n.y; if (n.y > b) b = n.y; } }
    const e = 4 + 4 * (z / k0), o = [l * z - e, r * z + e, u * z - e, b * z + e];
    for (const t of T) if (t.w && !shut(t)) { o[0] = Math.min(o[0], t.x * z - t.w / 2); o[1] = Math.max(o[1], t.x * z + t.w / 2); o[2] = Math.min(o[2], t.y * z - t.h / 2); o[3] = Math.max(o[3], t.y * z + t.h / 2); }
    return o;
  }
  /** How far a view has to move so that nobody looks at empty space: all of the picture if it fits, else no empty strip wider than RIM. */
  function need(z, x, y) {
    const f = free(), o = sizeAt(z), one = (l, r, from, size) => { const a = from + RIM - l, b = from + size - RIM - r; return clamp(0, Math.min(a, b), Math.max(a, b)); };
    return [one(o[0] + x, o[1] + x, f.x, f.w), one(o[2] + y, o[3] + y, f.y, f.h)];
  }
  let owed = [0, 0]; // a view may stand out by so much (the panel has come over the picture): then it only never goes farther, without a jump
  function bound() {
    const now = need(k, tx, ty), move = now.map((v, i) => (v * owed[i] > 0 ? Math.sign(v) * Math.max(0, Math.abs(v) - Math.abs(owed[i])) : v));
    tx += move[0]; ty += move[1];
    owed = [now[0] - move[0], now[1] - move[1]];
  }
  // the picture has another size, or other things lie over it
  let first = true, shape = "";
  function size() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!G || !w || !h) return;
    const was = { w: W, h: H }, d = Math.min(3, devicePixelRatio || 1);
    W = w; H = h;
    if (was.w !== w || was.h !== h || d !== dpr) { dpr = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    colours();
    tall = h * 0.95 > w;
    const next = `${look.lay} ${tall} ${look.lay === "radial" ? Math.round((10 * w) / h) : ""}`;
    if (next !== shape) arrange(first ? "open" : "", next); else if (was.w !== w || was.h !== h) {
      k0 = least().k;
      topicNames();
      if (fitted) fit(true); else { tx += (w - was.w) / 2; ty += (h - was.h) / 2; label(); wake(); }
    }
    first = false;
    if (play || loose || tween) wake(); // the tab was left while something moved
  }
  // put the points where they belong: at once, or moving from where they are ("move"), or moving in place ("open")
  function arrange(how, next) {
    shape = next;
    const from = N.map((n) => [n.x, n.y]);
    homes().forEach((p, i) => { N[i].hx = p[0]; N[i].hy = p[1]; });
    edge = [Math.min(...N.map((n) => n.hx)), Math.max(...N.map((n) => n.hx)), Math.min(...N.map((n) => n.hy)), Math.max(...N.map((n) => n.hy))];
    k0 = least().k;
    topicNames();
    held = -1; loose = false; play = null;
    if (!how || still()) { for (const n of N) { n.x = n.hx; n.y = n.hy; } tween = null; fit(true); return; }
    if (how === "open") { fit(true); replay(); return; }
    fit();
    const out = Math.max(...N.map((n) => Math.hypot(n.hx, n.hy)));
    tween = { t0: performance.now(), ms: 950, from, late: N.map((n) => (0.3 * Math.hypot(n.hx, n.hy)) / out) };
    N.forEach((n, i) => { [n.x, n.y] = from[i]; });
    for (const n of N) n.la = n.lt = 0;
    wake();
  }
  new ResizeObserver(size).observe(box);

  /* ---------- pointer, touch, wheel, keys ---------- */
  const beside = (px, py, x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, u = clamp(((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(px - x0 - u * dx, py - y0 - u * dy); };
  /** The point that answers there: the one whose rim is nearest, a dimmed one only when no bright one is about as near. tight: only close by. */
  function under(px, py, finger, tight) {
    const g = grow(), dims = st.lit || st.pass;
    let best = null, d = Infinity;
    for (const n of N) {
      if (n.ts === 0) continue;
      const r = rad(n, g), l = Math.hypot(n.x * k + tx - px, n.y * k + ty - py), to = l - r + (n.te || !dims ? 0 : 7);
      if (to < d && (tight ? l - r < GRIP : l < Math.max(REACH[+!!finger], r + 4))) { d = to; best = n; }
    }
    return best;
  }
  /** What a press there means; hover and the hand of the pointer go by the same. On a topic's name a point has to be right under it. */
  function find(px, py, finger) {
    const named = !play?.sim.intro && T.find((t) => t.w && !shut(t) && Math.abs(t.x * k + tx - px) < t.w / 2 + 6 && Math.abs(t.y * k + ty - py) < t.h / 2 + (finger ? 12 : 4));
    let best = under(px, py, finger, !!named), d = Infinity;
    if (best) return { id: best.id };
    if (st.lit) for (const { a, b, e } of E) {
      if (!focus || !focus.lines.has(e)) continue;
      const l = beside(px, py, N[a].x * k + tx, N[a].y * k + ty, N[b].x * k + tx, N[b].y * k + ty);
      if (l < (finger ? 12 : 5) && l < d) { d = l; best = { edge: e }; }
    }
    return best || (named ? { id: named.id, topic: true } : null);
  }
  const at = (e) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const ui = (e) => e.target.closest("button,a,input,select,label");
  const down = new Map();
  let moved = false, pinch = 0, hold = 0, grip = null, flick = { x: 0, y: 0, at: 0 };
  function over(h) {
    cv.style.cursor = h ? "pointer" : "";
    const id = h && h.id && !h.topic ? h.id : "", words = h && h.edge ? tip(h.edge) : id && st.lit && !(focus.main.has(id) || focus.near.has(id)) ? name(N[ix.get(id)].d) : "";
    bubble.hidden = !words;
    bubble.textContent = words;
    if (id !== hover) { hover = id; if (!st.lit) aim(); }
  }
  const take = (id, reheat = false) => {
    held = ix.get(id); loose = true; grip = N[held]; hover = id;
    if (!st.lit) aim();
    if (reheat && !still() && !play) moveGraph(false);
    wake();
  };
  box.addEventListener("pointerdown", (e) => {
    if (e.button || !G || ui(e)) return;
    const p = at(e), finger = e.pointerType !== "mouse", h = find(p[0], p[1], finger);
    down.set(e.pointerId, p);
    clearTimeout(hold);
    grip = null;
    if (down.size === 1) {
      moved = false;
      // A short click still opens a point. Holding on it wakes the graph with the point pinned.
      if (h && h.id && !h.topic && (finger || under(p[0], p[1], false, true))) {
        if (!finger) box.dataset.on = h.id;
        hold = setTimeout(() => { if (down.size === 1 && !moved) { moved = true; take(h.id, true); } }, HOLD_DELAY);
      }
    }
    if (down.size === 2) { const [a, b] = [...down.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = true; held = -1; }
    try { box.setPointerCapture(e.pointerId); } catch (err) { /* the pointer is gone already */ }
    view = glide = reach = null;
    owed = need(k, tx, ty);
    flick = { x: 0, y: 0, at: performance.now() };
  });
  box.addEventListener("pointermove", (e) => {
    if (!G) return;
    const p = at(e), was = down.get(e.pointerId);
    if (!was) {
      if (e.pointerType !== "mouse" || ui(e)) return;
      over(find(p[0], p[1], false));
      if (!bubble.hidden) { const w = bubble.offsetWidth; bubble.style.transform = `translate(${clamp(p[0] + 14, 6, W - w - 8)}px,${clamp(p[1] + 16, 6, H - bubble.offsetHeight - 8)}px)`; }
      return;
    }
    if (down.size === 1) {
      if (!moved && Math.hypot(p[0] - was[0], p[1] - was[1]) < (e.pointerType === "mouse" ? 4 : 8)) return;
      if (!moved) { moved = true; bubble.hidden = true; clearTimeout(hold); if (box.dataset.on) take(box.dataset.on); else box.classList.add("drag"); }
      down.set(e.pointerId, p);
      if (grip) { grip.x += (p[0] - was[0]) / k; grip.y += (p[1] - was[1]) / k; settle(); wake(); return; }
      const now = performance.now(), ms = Math.max(4, now - flick.at);
      flick = { x: 0.6 * flick.x + (0.4 * (p[0] - was[0])) / ms, y: 0.6 * flick.y + (0.4 * (p[1] - was[1])) / ms, at: now };
      tx += p[0] - was[0]; ty += p[1] - was[1];
      fitted = false;
      bound(); settle(); wake();
    } else if (down.size === 2) {
      const [a0, b0] = [...down.values()];
      down.set(e.pointerId, p);
      const [a, b] = [...down.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      tx += (a[0] + b[0] - a0[0] - b0[0]) / 2; ty += (a[1] + b[1] - a0[1] - b0[1]) / 2;
      if (pinch > 0 && d > 0) zoom(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, false);
      pinch = d;
    }
  });
  const up = (e) => {
    if (!down.has(e.pointerId)) return;
    const p = at(e), finger = e.pointerType !== "mouse";
    down.delete(e.pointerId);
    clearTimeout(hold);
    delete box.dataset.on;
    box.classList.remove("drag");
    if (grip) { held = -1; grip = null; loose = true; if (finger) hover = ""; if (!st.lit) aim(); wake(); return; }
    if (moved && !down.size && !pinch && !still() && performance.now() - flick.at < 60 && Math.hypot(flick.x, flick.y) > 0.12) { glide = { x: clamp(flick.x, -3, 3), y: clamp(flick.y, -3, 3) }; wake(); }
    if (!down.size) pinch = 0;
    if (down.size || moved || e.type === "pointercancel") return;
    const h = find(p[0], p[1], finger);
    bubble.hidden = true;
    hover = "";
    if (!h) onClear(); else if (h.edge) onEdge(h.edge); else onOpen(h.id);
  };
  box.addEventListener("pointerup", up);
  box.addEventListener("pointercancel", up);
  box.addEventListener("pointerleave", () => { if (G && !down.size) over(null); });
  box.addEventListener("wheel", (e) => {
    if (!G || ui(e)) return;
    e.preventDefault();
    const [x, y] = at(e), unit = e.deltaMode === 1 ? 16 : 1, dx = (e.deltaX || 0) * unit, dy = (e.deltaY || 0) * unit;
    if (!e.ctrlKey && Math.abs(dx) > Math.abs(dy)) { view = glide = reach = null; owed = need(k, tx, ty); tx -= dx; fitted = false; bound(); settle(); wake(); return; } // sideways it moves
    if (!reach) owed = need(k, tx, ty);
    zoom(Math.exp(-clamp(dy, -120, 120) * (e.ctrlKey ? 0.011 : 0.0024)), x, y);
  }, { passive: false });
  // Safari tells of two fingers on a trackpad with events of its own, and would zoom the page
  let squeeze = 1;
  box.addEventListener("gesturestart", (e) => { e.preventDefault(); squeeze = 1; }, { passive: false });
  box.addEventListener("gesturechange", (e) => {
    e.preventDefault();
    if (!G || down.size || !(e.scale > 0)) return; // on a touch screen the fingers have done it already
    zoom(e.scale / squeeze, ...at(e), false);
    squeeze = e.scale;
  }, { passive: false });
  // arrows: the next point that way; Enter opens it; + − 0 for the view; Esc closes (js/graph.js)
  let key = "";
  box.addEventListener("keydown", (e) => {
    if (!G || e.target !== box || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "+" || e.key === "=") zoom(1.3); else if (e.key === "-") zoom(1 / 1.3); else if (e.key === "0") fit(); else if (e.key === "Enter" && key) onOpen(key); else if (/^Arrow/.test(e.key)) {
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], f = free();
      const from = N[ix.get(key)] || (st.lit && N[ix.get([...st.lit][0])]) || { x: (f.x + f.w / 2 - tx) / k, y: (f.y + f.h / 2 - ty) / k };
      let best = Infinity, next = "";
      for (const n of N) {
        if (n.id === key || !n.ts || (st.pass && !n.te)) continue;
        const dx = n.x - from.x, dy = n.y - from.y, a = dx * way[0] + dy * way[1], b = Math.abs(dx * way[1]) + Math.abs(dy * way[0]);
        if (a > 1 && a + 2 * b < best) { best = a + 2 * b; next = n.id; }
      }
      if (next) { key = next; hover = next; say.textContent = name(N[ix.get(next)].d); if (!st.lit) aim(); reveal([next]); }
    } else return;
    e.preventDefault();
  });
  box.addEventListener("blur", () => { if (key) { key = ""; hover = ""; if (G) aim(); } });

  return {
    set, fit, reveal, zoom, size,
    // around: only the points within so many lines of the chosen one are left (hide), and all of them are bright
    state(s) { st = { lit: null, near: new Set(), edges: [], pass: null, hide: null, topic: "", around: false, ...s }; aim(); },
    /** The opening once more, from the button: also where less motion is asked for, because it was asked for by hand. */
    replay() { if (!G || !W) return; fit(true); replay(); },
    get playing() { return !!play; },
    tune(v) { Object.assign(tune, v); if (G && W) { back.old = true; label(); wake(); } },
    where(id) { const n = N[ix.get(id)]; return n ? [n.x * k + tx, n.y * k + ty, n.hx * k + tx, n.hy * k + ty] : null; }, // for the tests
    get zoomed() { return k / k0; },
    named: (x, y) => T.some((t) => Math.abs(t.x * k + tx - x) < t.w / 2 + 8 && Math.abs(t.y * k + ty - y) < t.h / 2 + 14),
    get frame() { const o = sizeAt(k), f = free(); return { box: [o[0] + tx, o[2] + ty, o[1] + tx, o[3] + ty], free: [f.x, f.y, f.x + f.w, f.y + f.h] }; }, // for the tests
    pads(p) { const was = JSON.stringify(pads); pads = { ...pads, ...p }; if (G && W && was !== JSON.stringify(pads) && !st.lit) { k0 = least().k; topicNames(); } },
    // lay: "flat" or "radial"; by: what the colours say, "topic" or "ours"
    look(l) { const was = look; look = { ...look, ...l }; if (G && W) { colours(); if (was.lay !== look.lay) arrange("move", `${look.lay} ${tall} ${look.lay === "radial" ? Math.round((10 * W) / H) : ""}`); else { label(); wake(); } } },
    words() { if (G && W) { topicNames(); label(); wake(); } }, // another language
    paint() { if (G && W) { colours(); wake(); } }, // light, dark or other colours
  };
}
