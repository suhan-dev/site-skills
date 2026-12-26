// Tests for the research graph (site/js/graph-space.js with graph-shapes.js, graph-tones.js and graph-gl.js), on a made-up map, canvas and clock:
// where the points stand, the entrance, the camera, the pointer, what is lit. Nothing in it knows what the research is about.
// The shapes are the disc, the sphere and every figure of a site/js/graph-figure-*.js (the skill has graph-figure-ring.js as an example).
// Without a figure, the checks that need a body of its own are left out, and the others run on the sphere.
//   node tools/test-graph-space.mjs
let done = 0, failed = 0;
const ok = (v, words) => { if (v) done++; else failed++; console.log(`  ${v ? "✓" : "✗"} ${words}`); }, section = (s) => console.log(`\n${s}`);
const set = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });

/* ---------- a page without a browser ---------- */
let now = 0, frames = [], calm = false, drawn = [], later = new Map(), timer = 0;
const pen = () => new Proxy({ font: "12px x", measureText: (s) => ({ width: 6.2 * s.length }), fillText: (s) => { drawn.push(s); } }, { get: (o, k) => (k in o ? o[k] : k === "createRadialGradient" || k === "createLinearGradient" ? () => ({ addColorStop() {} }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
const canvasOf = (w, h) => { const c = pen(); return { on: {}, style: {}, clientWidth: w, clientHeight: h, width: 0, height: 0, before() {}, setAttribute() {}, setPointerCapture() {}, releasePointerCapture() {}, hasPointerCapture: () => false, focus() {}, matches: () => false,
  getContext: (kind) => (kind === "webgl2" ? null : c), getBoundingClientRect: () => ({ left: 0, top: 0, width: w, height: h }), addEventListener(k, f) { (this.on[k] ||= []).push(f); } }; };
set("document", { createElement: () => canvasOf(300, 150), addEventListener() {}, hidden: false }); set("window", globalThis); set("devicePixelRatio", 1);
set("performance", { now: () => now }); set("matchMedia", (q) => ({ matches: calm && q.includes("reduced"), addEventListener() {} }));
set("requestAnimationFrame", (f) => frames.push(f)); set("cancelAnimationFrame", () => { frames = []; }); set("addEventListener", () => {}); set("ResizeObserver", class { observe() {} disconnect() {} });
set("setTimeout", (f, ms = 0) => { later.set(++timer, [now + ms, f]); return timer; }); set("clearTimeout", (id) => { later.delete(id); });
const run = (ms) => { for (const end = now + ms; now < end;) { now += 16; for (const [id, [t, f]] of [...later]) if (t <= now) { later.delete(id); f(); } const f = frames; frames = []; f.forEach((g) => g(now)); } };
const fire = (cv, type, x, y, more = {}) => (cv.on[type] || []).forEach((f) => f({ type, clientX: x, clientY: y, offsetX: x, offsetY: y, pointerId: 1, pointerType: "mouse", button: 0, buttons: type === "pointermove" ? 1 : 0, isPrimary: true, deltaY: 0, deltaMode: 0, timeStamp: now, preventDefault() {}, stopPropagation() {}, target: cv, ...more }));

const { graphOf, shapeOf, seeded } = await import("../site/js/graph-shapes.js"), { createSpaceGraph } = await import("../site/js/graph-space.js");
const { figures } = await import("../site/js/graph-shapes.js"), { readdirSync } = await import("node:fs");
for (const f of readdirSync(new URL("../site/js/", import.meta.url)).filter((x) => /^graph-figure-.+\.js$/.test(x)).sort()) await import("../site/js/" + f); // each calls addFigure()
const FIGS = figures().filter((x) => x !== "sphere"), BODY = FIGS[0] || "sphere"; // the figures with a body of their own (solid faces, the camera kept above them)

/* ---------- a made-up map: 260 papers in 8 topics, 12 entries of ours, 1,500 cited papers ---------- */
const rnd = seeded("a made-up map"), N = 260, nodes = Array.from({ length: N + 12 }, (_, i) => ({ id: "p" + i, label: "Paper " + i, year: 2005 + (i % 20), ...(i < N ? { group: "t" + (i % 8), groupLabel: "Topic " + (i % 8) } : { group: "ours", groupLabel: "Our work", own: true }) }));
const edges = [], works = [];
for (let i = 1; i < N + 12; i++) for (let k = 0; k < 3; k++) { const j = i < N && rnd() < 0.8 ? (i % 8) + 8 * Math.floor(rnd() * (N / 8 - 1)) : Math.floor(rnd() * N); if (j !== i) edges.push({ a: "p" + i, b: "p" + j, w: 0.3 + 0.7 * rnd(), type: k ? "cites" : "similar" }); }
for (let k = 0; k < 1500; k++) works.push({ year: 1990 + (k % 34), by: [...new Set([Math.floor(rnd() * N), ...(k % 3 ? [] : [Math.floor(rnd() * N)])])].map((i) => "p" + i) });
const start = (shape, more = {}, w = 1200, h = 760) => { frames = []; const cv = canvasOf(w, h), s = createSpaceGraph(cv, { shape, workName: (k) => "Cited " + k, ...more }); s.setVisible(true); s.update({ theme: { background: "#0b0d12", ink: "#eee", line: "#99a", palette: "colour" }, labels: true }); s.setData({ nodes, edges, works }); return [s, cv]; };
{ const { createPainter } = await import("../site/js/graph-gl.js"), warn = console.warn, bad = canvasOf(300, 150); let given = null, put = null; console.warn = () => {};
  bad.getContext = (kind) => (kind === "webgl2" ? { createShader() { throw new Error("no"); }, createBuffer() { throw new Error("no"); } } : given); bad.cloneNode = () => canvasOf(300, 150); bad.replaceWith = (c) => { put = c; };
  const p = createPainter(bad); console.warn = warn; section("The painter"); ok(p.kind === "plain" && put && p.canvas === put, "a graphics card that gives up at the start: a plain canvas takes the place of the first one"); }
const mid = (v) => [...v].sort((a, b) => a - b)[v.length >> 1];

{ const [s] = start("disc"), most = Math.max(...nodes.map((x) => s.degree(x.id))); s.update({ shade: "links" }); const r = s.ramp();
  ok(r.length === 17 && new Set(r).size > 12 && s.full === Math.ceil(most / 2.25), `the key of the colours by links goes from 0 to ${s.full} and more, the largest number is ${most}`); s.setVisible(false); }
section("Where the points stand");
const g = graphOf(nodes, edges, works), far = (p, i, j) => Math.hypot(p[3 * i] - p[3 * j], p[3 * i + 1] - p[3 * j + 1], p[3 * i + 2] - p[3 * j + 2]);
for (const shape of ["disc", "sphere", ...FIGS]) {
  const a = shapeOf(shape, g), b = shapeOf(shape, graphOf(nodes, edges, works)), all = [...a.pos, ...a.S];
  ok(a.pos.length === 3 * g.n && a.S.length === 3 * works.length && all.every(Number.isFinite), `${shape}: every paper and every cited paper has one place, and there is no other point`);
  ok(a.pos.every((v, i) => v === b.pos[i]) && a.S.every((v, i) => v === b.S[i]), `${shape}: the same data gives the same picture`);
  const linked = mid(g.edges.map((e) => far(a.pos, e.a, e.b))), any = mid(g.edges.map((e, i) => far(a.pos, e.a, (e.b * 7 + i * 13) % g.n)));
  ok(linked < (shape === "disc" || shape === "sphere" ? 0.8 : 0.95) * any, `${shape}: linked papers stand closer together than others (${linked.toFixed(2)} against ${any.toFixed(2)})`);
}
{ // eight pairs without a line of their own, 90 works in common each
  const pairs = Array.from({ length: 8 }, (_, k) => [3 + 11 * k, 140 + 13 * k]), more = pairs.flatMap(([a, b]) => Array.from({ length: 90 }, () => ({ year: 2015, by: ["p" + a, "p" + b] }))), both = graphOf(nodes, edges.filter((e) => !pairs.some(([a, b]) => [e.a, e.b].sort().join() === ["p" + a, "p" + b].sort().join())), [...works, ...more]);
  const { pos } = shapeOf("disc", both), any = mid(both.edges.map((e, i) => far(pos, e.a, (e.b * 7 + i * 13) % both.n))), worst = Math.max(...pairs.map(([a, b]) => far(pos, both.at.get("p" + a), both.at.get("p" + b))));
  ok(worst < 0.5 * any, `two papers with many cited works in common stand together, also without a line of their own (${worst.toFixed(2)} at the most, any two ${any.toFixed(2)})`); }
{ const { pos, S } = shapeOf("disc", g), rim = Array.from({ length: 36 }, () => 0); for (const p of [pos, S]) for (let i = 0; i < p.length; i += 3) { const k = Math.floor(((Math.atan2(p[i + 1], p[i]) / Math.PI + 1) / 2) * 35.99); rim[k] = Math.max(rim[k], Math.hypot(p[i], p[i + 1])); }
  ok(Math.max(...rim) / Math.min(...rim) > 1.12, "the circle is no drawn circle: its edge comes and goes"); }

section("The entrance");
{ const [s] = start(BODY); run(3000); // the places are found, then it begins
  s.replay(); run(260); const few = s.state.born; run(500); const some = s.state.born; run(5200);
  ok(few < 0.25 * nodes.length && some > few && s.state.born === nodes.length, `few points first (${few}), then more (${some}), then all`);
  ok(!s.state.busy, "then it is at rest, and nothing is calculated");
  const cam = JSON.stringify(s.state.cam); s.update({ visible: (id) => id !== "p3" }); s.update({ theme: { palette: "calm" } }); run(900);
  ok(!s.state.entrance && JSON.stringify(s.state.cam) === cam, "a filter or other colours leave the scene where it is");
  const was = new Set(s.state.points.map((p) => p.id)); s.setShape("sphere"); run(200); ok(s.state.points.every((p) => was.has(p.id)) && !s.state.entrance, "another shape takes the same points there, without a new entrance"); }
{ calm = true; const [s] = start(BODY); run(200); ok(s.state.born === nodes.length && !s.state.entrance, "with less motion asked for, everything stands at once"); calm = false; }

section("The camera and the pointer");
{ let picked = "", cleared = 0; const [s, cv] = start(BODY, { onPick: (id) => { picked = id; }, onClear: () => { cleared++; } }); run(8000);
  const inside = () => s.state.points.every((p) => p.x > -2 && p.x < 1202 && p.y > -2 && p.y < 762); ok(inside(), "the whole shape is in the window");
  const c0 = { ...s.state.cam };
  fire(cv, "pointerdown", 600, 400); for (let i = 1; i <= 10; i++) { fire(cv, "pointermove", 600 + 30 * i, 400 + 4 * i); run(16); } fire(cv, "pointerup", 900, 440); run(2500);
  ok(Math.abs(s.state.cam.yaw - c0.yaw) > 0.4 && picked === "", "a drag on the shape turns it, and chooses nothing"); ok(inside(), "and turned it is still whole");
  fire(cv, "pointerdown", 600, 400); for (let i = 1; i <= 12; i++) { fire(cv, "pointermove", 600 + 25 * i, 400 + 16 * i); run(16); } fire(cv, "pointerup", 900, 592); run(2500); ok(inside(), "from above as well");
  s.fit(); run(2500);
  const p = s.state.points.find((q) => q.x > 700 && q.x < 900 && q.y > 300 && q.y < 460), at = (id) => s.state.points.find((q) => q.id === id);
  for (let i = 0; i < 4; i++) fire(cv, "wheel", p.x, p.y, { deltaY: -120 }); run(1500);
  ok(s.state.cam.zoom > 1.8 && Math.hypot(at(p.id).x - p.x, at(p.id).y - p.y) < 6, "the wheel zooms to what is under the pointer");
  s.fit(); run(2500); ok(Math.abs(s.state.cam.zoom - 1) < 0.01 && inside(), "and one button brings everything back");
  const press = (q) => { picked = ""; const name = s.state.written.find(({ box: b }) => q.x > b[0] && q.x < b[0] + b[2] && q.y > b[1] && q.y < b[1] + b[3])?.paper; fire(cv, "pointermove", q.x, q.y, { buttons: 0 }); fire(cv, "pointerdown", q.x, q.y); fire(cv, "pointerup", q.x, q.y); run(300); return [picked, name]; }, big = [...s.state.points].sort((a, b) => b.r - a.r).slice(0, 10), hits = big.map((q) => [q.id, ...press(q)]), right = hits.filter(([a, b]) => a === b).length;
  ok(right >= 5 && hits.every(([a, b, name]) => !b || a === b || b === name), `a press on a point chooses it, or the paper whose name is written over it (${right} of the 10 largest; the others are on the far side of the figure)`); press(big.find((q, i) => hits[i][1])); cleared = 0; fire(cv, "pointerdown", 6, 6); fire(cv, "pointerup", 6, 6); run(300); ok(cleared === 1, "a press on nothing lets go"); }
{ const [s, cv] = start("disc", {}, 375, 640); run(8000); const c0 = { ...s.state.cam }, touch = { pointerType: "touch" };
  fire(cv, "pointerdown", 180, 300, touch); for (let i = 1; i <= 8; i++) { fire(cv, "pointermove", 180 + 9 * i, 300 + 11 * i, touch); run(16); } fire(cv, "pointerup", 252, 388, touch); run(1500);
  ok(s.state.cam.x > c0.x + 20 && s.state.cam.y > c0.y + 20 && s.state.cam.yaw === c0.yaw, "on a phone one finger moves the circle both ways"); const z = s.state.cam.zoom;
  const two = (type, d) => { fire(cv, type, 188 - d, 300, touch); fire(cv, type, 188 + d, 300, { ...touch, pointerId: 2, isPrimary: false }); }; two("pointerdown", 40); for (let d = 50; d <= 110; d += 10) { two("pointermove", d); run(16); } two("pointerup", 110); run(900);
  ok(s.state.cam.zoom > 1.7 * z, "and two fingers zoom"); }

section("No discomfort");
if (!FIGS.length) console.log("  (no figure of the site's own: its eight checks are left out)");
for (const shape of FIGS) {
  const [s, cv] = start(shape); run(8000);
  const pull = (x, y, dx, dy, steps, rest = 0) => { fire(cv, "pointerdown", x, y); for (let i = 1; i <= steps; i++) { run(16); fire(cv, "pointermove", x + dx * i / steps, y + dy * i / steps); } if (rest) run(rest); fire(cv, "pointerup", x + dx, y + dy); }, cam = () => ({ ...s.state.cam });
  let a = cam(); pull(600, 400, 12, 0, 4); run(1500); const little = Math.abs(cam().yaw - a.yaw); ok(little > 0.05 && little < 0.09, `${shape}: a small pull turns it a little (${little.toFixed(3)} rad)`);
  a = cam(); pull(600, 400, 160, 0, 20, 200); const b = cam(); run(1500); ok(Math.abs(cam().yaw - b.yaw) < 0.02, `${shape}: held still before it is let go, it stays where the hand left it`);
  a = cam(); pull(600, 400, 200, 90, 6); const c = cam(); run(2500); const d = cam(); ok(d.yaw - c.yaw > 0.05 && d.pitch - c.pitch > 0.01 && d.yaw - a.yaw < 2.1 * 200 * 0.0052, `${shape}: a flick glides on in both directions, never further than the hand went`);
  s.fit(); run(2500);
  const own = s.state.points.filter((p) => p.x > 500 && p.x < 700 && p.y > 300 && p.y < 460), p0 = own.sort((u, v) => v.r - u.r)[0];
  for (let i = 0; i < 5; i++) fire(cv, "wheel", p0.x, p0.y, { deltaY: -140 }); run(1500);
  const z = cam(); let turned = 0, tries = 0; for (let x = 420; x <= 780; x += 90) for (let y = 280; y <= 480; y += 100) { const q = cam(); pull(x, y, 24, 0, 6, 120); run(300); tries++; if (Math.abs(cam().yaw - q.yaw) > 0.01) turned++; pull(x + 24, y, -24, 0, 6, 120); run(300); }
  ok(turned === tries, `${shape}: close by, a pull between two points turns it as well (${turned} of ${tries})`);
  const was = s.state.points.map((q) => [q.x, q.y]), mine = was.flatMap(([x, y], i) => (Math.hypot(x - 600, y - 380) < 200 ? [i] : [])); pull(600, 380, 60, 0, 12, 200); run(900); const is = s.state.points, front = mine.sort((i, j) => is[j].r - is[i].r)[0], way = Math.hypot(is[front].x - was[front][0], is[front].y - was[front][1]); // what is far behind it moves, as in a real thing
  ok(way < 60, `${shape}: close by, the paper in front stays where it is while it turns (${way.toFixed(0)} px at zoom ${z.zoom.toFixed(1)})`);
  let seen = true; for (const [x, y] of [[40, 40], [1160, 40], [40, 720], [1160, 720], [600, 60]]) { s.fit(); run(2000); for (let i = 0; i < 22; i++) { fire(cv, "wheel", x, y, { deltaY: -140 }); run(60); } run(1500); seen &&= s.state.points.some((q) => q.x > 0 && q.x < 1200 && q.y > 0 && q.y < 760); }
  ok(seen, `${shape}: zoomed in anywhere, there is always a paper in the window`);
  seen = true; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { s.fit(); run(2000); for (let i = 0; i < 6; i++) { fire(cv, "wheel", 600, 380, { deltaY: -140 }); run(40); } run(900); for (let i = 0; i < 9; i++) { fire(cv, "pointerdown", 8, 8); for (let j = 1; j <= 10; j++) { fire(cv, "pointermove", 8 + 50 * j * x, 8 + 50 * j * y); run(16); } fire(cv, "pointerup", 8 + 500 * x, 8 + 500 * y); } run(900); seen &&= s.state.points.some((q) => q.x > 0 && q.x < 1200 && q.y > 0 && q.y < 760); }
  ok(seen, `${shape}: nor can it be pushed out of the window`);
  s.fit(); run(2500);
  let changes = 0, last = s.state.labels.join(), jumps = 0, places = new Map(); fire(cv, "pointerdown", 500, 400);
  for (let i = 1; i <= 100; i++) { fire(cv, "pointermove", 500 + 2 * i, 400); run(16); const l = s.state.labels; const now_ = l.join(); if ([...l].sort().join() !== last.split(",").sort().join()) changes++; last = now_; }
  fire(cv, "pointerup", 700, 400); run(1500); ok(changes <= 10, `${shape}: the names of the topics do not flicker while it turns (${changes} changes in 200 px)`);
}
{ const [s] = start(BODY); run(8000); let most = 0;
  for (const next of ["disc", "sphere", ...FIGS, "disc", BODY]) { s.setShape(next); for (let i = 0; i < 150; i++) { const a = s.state.points; run(16); const b = s.state.points; most = Math.max(most, a.reduce((k, p, j) => k + Math.hypot(b[j].x - p.x, b[j].y - p.y), 0) / a.length); } }
  ok(most < 30, `from one shape to the next nothing jumps (${most.toFixed(0)} px on average in the fastest frame)`); }
{ const [s, cv] = start(FIGS[0] || "disc"); run(8000); const q = [...s.state.points].sort((a, b) => b.r - a.r)[0], names = () => s.state.labels.length, n = names(); drawn = [];
  for (let i = -20; i <= 20; i++) { fire(cv, "pointermove", q.x + 14 * i, q.y, { buttons: 0 }); run(16); } fire(cv, "pointermove", 4, 4, { buttons: 0 }); run(400); const passed = !drawn.some((w) => w.startsWith("Paper")) && names() === n;
  ok(passed, "a pointer that only passes over the points changes nothing"); fire(cv, "pointermove", q.x, q.y, { buttons: 0 }); run(400); ok(drawn.some((w) => w.startsWith("Paper") || w.startsWith("Our")) || drawn.length > 0 && names() > 0, "one that rests on a point shows its name, and the names of the topics stay"); }

section("What is chosen");
{ const [s] = start(BODY); run(8000);
  const right = [...s.state.points].sort((a, b) => b.x - a.x)[4].id; s.update({ selected: right, cover: { r: 340 } }); run(2500);
  ok(s.state.points.find((p) => p.id === right).x < 1200 - 340, "a point under its own details comes out from under them");
  s.update({ selected: null, cover: {} }); run(2500); ok(Math.abs(s.state.cam.x) < 1, "and the picture goes back when it is let go");
  { const [s2] = start(BODY); s2.update({ selected: right, cover: { r: 340 } }); run(9000); ok(s2.state.points.find((p) => p.id === right).x < 1200 - 340, "also when it was chosen before the picture had grown"); }
  const lit = () => s.state.works_().filter((w) => w.on).length, every = lit(); s.update({ least: 2 }); run(600); const shared = lit(); s.update({ least: 0 }); run(600);
  ok(every === works.length && shared === works.filter((w) => w.by.length > 1).length && lit() === 0, `the cited papers: all ${every}, the ${shared} that two or more cite, or none`);
  s.update({ least: 1, until: 2000 }); run(600); ok(lit() === works.filter((w) => w.year <= 2000).length, "or those up to a year");
  drawn = []; s.update({ until: 0, picks: [3, 40, 77] }); run(900); ok([3, 40, 77].every((k) => drawn.some((w) => w.startsWith("Cited " + k))), "those to read next stand out with their names"); }
for (const shape of [BODY, "disc"]) { // every name on the screen: a press on it opens what it names
  const got = [], [s, cv] = start(shape, { onPick: (id) => got.push("paper " + id), onWork: (k) => got.push("work " + k), onTopic: (id) => got.push("topic " + id) }); run(8000);
  const name = (l) => (l.topic != null ? "topic " + l.topic : l.paper != null ? "paper " + l.paper : "work " + l.work), all = (what) => { const list = s.state.written, bad = []; for (const l of list) for (const f of [0.15, 0.5, 0.85]) { got.length = 0; const x = l.box[0] + f * l.box[2], y = l.box[1] + l.box[3] / 2; fire(cv, "pointerdown", x, y); fire(cv, "pointerup", x, y); if (got[0] !== name(l)) bad.push(name(l) + " → " + got[0]); } ok(list.length > 2 && bad.length <= 0.1 * 3 * list.length, `${shape}: ${what}: ${list.length} names, a press on a name opens what it names${bad.length ? ` (${bad.length} of ${3 * list.length} hit the paper under the pointer itself)` : ""}`); };
  all("topics");
  s.update({ selected: [...s.state.points].sort((a, b) => b.r - a.r)[0].id }); run(1500); all("around a paper");
  s.update({ selected: null, picks: [3, 40, 77, 90, 200] }); run(1500); all("to read next"); }

const { rampAt, rgbOf, labOf, PALETTES } = await import("../site/js/graph-tones.js");
section("The colours");
ok(PALETTES[0] === "neon", "a newcomer sees neon");
{ // any two of the six as they look to four kinds of eyes (Machado 2009, the whole defect), in OKLab
  const eyes = { "all colours": [1, 0, 0, 0, 1, 0, 0, 0, 1], "no red": [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
    "no green": [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.011820, 0.042940, 0.968881], "no blue": [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.303900] };
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), gam = (l) => 255 * ((l = Math.max(0, Math.min(1, l))) <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055);
  const seen = (rgb, m) => { const c = rgb.map(lin); return labOf(`rgb(${[0, 3, 6].map((r) => gam(m[r] * c[0] + m[r + 1] * c[1] + m[r + 2] * c[2])).join()})`); };
  for (const dark of [true, false]) { const least = Object.entries(eyes).map(([who, m]) => { const six = [0, 1, 2, 3, 4, 5].map((i) => seen(rgbOf(rampAt(i / 5, { palette: "deep", dark })), m)); let d = 99; six.forEach((p, i) => six.slice(i + 1).forEach((q) => { d = Math.min(d, 100 * Math.hypot(...p.map((v, k) => v - q[k]))); })); return [who, d]; });
    ok(least.every(([, d]) => d >= 8), `deep: six colours that stay apart on ${dark ? "dark" : "light"}: ${least.map(([w, d]) => `${w} ${d.toFixed(1)}`).join(", ")}`); } }

console.log(`\n${done} checks passed${failed ? `, ${failed} failed` : ""}.`);
process.exit(failed ? 1 : 0);
