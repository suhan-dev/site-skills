// Tests of how the flat graph moves (site/js/graph-flat.js, js/graph-opening.js) on a made-up page with a clock of its
// own: the force-driven opening and phone visibility (with a built map.json), that nobody can draw the picture away from the
// window, what answers to a press, a pulled point and what is joined to it, the wheel, the flick, the names that come with the
// zoom, the press on nothing, and that nothing is drawn at rest or while another tab is open.
//   node tools/test-graph.mjs [data/map.json]      (without a path: the demo's map, ../demo/data/map.json)
// Whether it is beautiful, only a screen can show.
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
let bad = 0, n = 0;
const ok = (c, m) => { n++; if (!c) bad++; console.log(`${c ? "  ok  " : "  FAIL"} ${m}`); };
const section = (s) => console.log(`\n${s}`);

section("The scripts of the graph");
{ // read as modules: one name declared twice, and the whole tab stays empty
  const from = fileURLToPath(new URL("../site/js/", import.meta.url)), dir = mkdtempSync(join(tmpdir(), "mapjs-"));
  for (const f of readdirSync(from).filter((x) => /^(graph|prefs)/.test(x) && x.endsWith(".js"))) { const to = join(dir, f.replace(/js$/, "mjs")); copyFileSync(join(from, f), to); ok(spawnSync(process.execPath, ["--check", to]).status === 0, `${f} can be read`); }
  rmSync(dir, { recursive: true });
}

/* ---------- a page with a clock ---------- */
let now = 0, frames = [], timers = [], calm = false, drawn = 0, arcs = [], words = [];
globalThis.performance = { now: () => now };
globalThis.requestAnimationFrame = (f) => { frames.push(f); return frames.length; };
globalThis.setTimeout = (f, ms = 0) => { const t = { f, at: now + ms }; timers.push(t); return t; };
globalThis.clearTimeout = (t) => { timers = timers.filter((x) => x !== t); };
globalThis.matchMedia = () => ({ matches: calm });
globalThis.getComputedStyle = () => ({ getPropertyValue: (k) => (k === "--g-t" ? "#111,#222,#333,#444" : k === "--g-la" || k === "--g-dim" ? "0.1" : "#000"), fontFamily: "x" });
globalThis.devicePixelRatio = 1;
globalThis.ResizeObserver = class { observe() {} };
const context = (main) => new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === "measureText" ? (s) => ({ width: s.length * 6 }) : (...a) => { if (k === "arc") { if (!(a[2] >= 0)) throw new RangeError("arc: radius " + a[2]); if (main) arcs.push(a); } if (k === "fillText") words.push(a[0]); if (k === "fillRect" && main) { drawn++; arcs = []; } }), set: (o, k, v) => { o[k] = v; return true; } });
const element = (main) => { const on = {}, c = context(main); return { style: {}, dataset: {}, hidden: false, on, classList: { add() {}, remove() {} }, getContext: () => c, addEventListener: (k, f) => { on[k] = f; }, setPointerCapture() {}, closest: () => null, offsetWidth: 80, offsetHeight: 20 }; };
globalThis.document = { createElement: () => element(false), fonts: { addEventListener() {} } };
/** Lets ms go by, sixty frames a second. */
function run(ms) {
  for (const end = now + ms; now < end;) {
    now += 1000 / 60;
    for (const t of timers.filter((x) => x.at <= now)) { timers = timers.filter((x) => x !== t); t.f(); }
    const f = frames; frames = [];
    f.forEach((g) => g(now));
  }
}

/* ---------- a made-up map: four topics in the four corners, 120 papers of 1990-2025, eight entries of ours ---------- */
const { createGraph } = await import("../site/js/graph-flat.js");
const { OPEN, Opening, popScale } = await import("../site/js/graph-opening.js");
function data() {
  const topics = ["a", "b", "c", "d"].map((id, i) => ({ id, i, papers: [] })), papers = [], edges = [], flat = {};
  for (let i = 0; i < 120; i++) {
    const t = topics[i % 4], p = { id: "p" + i, type: "paper", topic: t.id, year: 1990 + ((i * 7) % 36), deg: 0 }, turn = i * 2.4, far = 9 * Math.sqrt(i / 4);
    t.papers.push(p); papers.push(p);
    flat[p.id] = [(i % 2 ? 110 : -110) + far * Math.cos(turn), (i % 4 > 1 ? 70 : -70) + far * Math.sin(turn)];
    if (i >= 4) edges.push({ from: p.id, to: "p" + (i - 4), weight: 0.6 });
  }
  const ours = Array.from({ length: 8 }, (_, i) => ({ id: "o" + i, type: "result", kind: "result", status: ["confirmed", "mixed", "open", "withdrawn"][i % 4], deg: 0 }));
  ours[7].kind = ours[7].type = "gap"; ours[3].kind = ours[3].type = "question";
  ours.forEach((o, i) => { flat[o.id] = [(i - 4) * 12, (i % 3) * 10 - 10]; edges.push({ from: o.id, to: "p" + (i * 9), weight: 1 }); });
  const by = new Map([...papers, ...ours].map((x) => [x.id, x]));
  for (const e of edges) { by.get(e.from).deg++; by.get(e.to).deg++; }
  return { papers, ours, topics, edges, by, places: { flat, radial: flat } };
}
let calls = [];
function start(quiet = false, G = data(), w = 1000, h = 640, pads = null) {
  calm = quiet; frames = []; timers = []; calls = [];
  const canvas = element(true), bubble = element(), say = element(), box = Object.assign(element(), { clientWidth: w, clientHeight: h, getBoundingClientRect: () => ({ left: 0, top: 0 }), querySelector: (s) => (s === "canvas" ? canvas : s === ".mg-tip" ? bubble : say) });
  const g = createGraph(box, { onOpen: (id) => calls.push(id), onEdge: () => calls.push("edge"), onClear: () => calls.push("nothing"), name: (x) => "name of " + x.id, short: (x) => x.id, tip: () => "" });
  if (pads) g.pads(pads);
  g.set(G); g.state({});
  const send = (type, x, y, more = {}) => box.on[type]({ type, clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", button: 0, target: canvas, preventDefault() { calls.stopped = true; }, ...more });
  return { g, G, box, send };
}
const place = (g, id) => g.where(id).slice(0, 2), home = (g, id) => g.where(id).slice(2), gap = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const visibleDots = () => new Set(arcs.map((a) => a.slice(0, 2).join())).size;
const share = (v, k) => [...v].sort((a, b) => a - b)[Math.floor(v.length * k)]; // the value that this share of them does not reach

section("The opening");
ok(popScale(0) > 0.6 && popScale(0) < 0.8 && popScale(OPEN.pop / 2) > 1.03 && popScale(OPEN.pop) === 1, "a point is visible right away and gently lifts to its regular radius");
{
  const { g, G } = start();
  ok(g.playing, "it plays when the graph opens for the first time");
  run(20); const first = visibleDots();
  run(800); const during = visibleDots();
  ok(first === 128 && during === 128, `the entire layout is drawn on the first frame and throughout the opening: ${first}, ${during}`);
  run(4000);
  ok(!g.playing && G.papers.every((p) => gap(place(g, p.id), home(g, p.id)) < 0.5), "and end in their places");
  const was = drawn; run(1000);
  ok(drawn === was, "at rest nothing is drawn");
  g.replay(); run(300);
  ok(g.playing, "the round button plays it again");
  g.state({ lit: new Set(["p5"]), near: new Set(), edges: [] });
  ok(!g.playing, "somebody chooses a point: the rest is there at once");
  run(4000);
  ok(G.papers.every((p) => gap(place(g, p.id), home(g, p.id)) < 0.5), "every point in its place");
}
{
  const { g } = start(true);
  ok(!g.playing && gap(place(g, "p5"), home(g, "p5")) === 0, "with less motion asked for, everything stands at once");
  g.replay();
  ok(g.playing, "the button plays it even then: it was asked for by hand");
}

{
  const dotRadius = (w, h) => {
    const { g } = start(true, data(), w, h);
    run(100);
    const [x, y] = place(g, "p0");
    return arcs.find((p) => p[0] === x && p[1] === y)?.[2];
  };
  const desktop = dotRadius(1000, 640), phone = dotRadius(390, 620);
  ok(phone > 0 && Math.abs(phone - desktop) < 0.01, "a paper point keeps its full radius on a phone");
}

section("Linked points follow a pull during the opening");
{
  const make = () => new Opening([-160, -25, 30, 150, 95], [-96, 0, 0, 96, -68], [[1, 2, 1], [0, 4, 1], [3, 4, 1]], [0, 1, 1, 0, 0]);
  const still = make(), pulled = make();
  for (let i = 0; i < 54; i++) { still.step(); pulled.step(); }
  const gripY = pulled.y[1] + 40;
  pulled.y[1] = pulled.oy[1] = gripY;
  for (let i = 0; i < 12; i++) { still.step(1); pulled.step(1); }
  const follows = pulled.y[2] - still.y[2], elsewhere = Math.max(...[0, 3, 4].map((i) => Math.hypot(pulled.x[i] - still.x[i], pulled.y[i] - still.y[i])));
  ok(pulled.y[1] === gripY && follows > 3 && follows > elsewhere + 2, `held point stays pinned and its linked neighbour follows the pull (${follows.toFixed(1)} vs ${elsewhere.toFixed(1)} elsewhere)`);
}

/* ---------- a built map (build_graph.py writes it): how it moves, in numbers ---------- */
const real = JSON.parse(readFileSync(process.argv[2] || fileURLToPath(new URL("../demo/data/map.json", import.meta.url)), "utf8"));
function realData() {
  const G = JSON.parse(JSON.stringify(real)), by = new Map([...G.papers, ...G.ours].map((x) => [x.id, Object.assign(x, { type: x.type || "paper", deg: 0 })]));
  G.ours.forEach((o) => { if (o.type === "paper") o.type = "result"; });
  for (const e of G.edges) { by.get(e.from).deg++; by.get(e.to).deg++; }
  const names = [...new Set(G.papers.map((p) => p.group))];
  G.topics = names.map((n, i) => ({ id: "t" + i, i, name: n, papers: G.papers.filter((p) => p.group === n) }));
  G.papers.forEach((p) => { p.topic = "t" + names.indexOf(p.group); });
  return G;
}
const LAPTOP = [1280, 740, { t: 8, r: 8, b: 10, l: 272 }], PHONE = [390, 620, { t: 14, r: 8, b: 10, l: 8 }];
section("Holding a point wakes its neighbours without moving the view");
for (const [name, pointerType] of [["mouse", "mouse"], ["finger", "touch"]]) {
  const { g, send } = start(true);
  calm = false;
  const [x, y] = place(g, "p60"), neighbour = place(g, "p64"), before = g.frame.zoom;
  send("pointerdown", x, y, { pointerType });
  run(180);
  ok(gap(neighbour, place(g, "p64")) < 0.1, `${name}: the short click window does not start a simulation`);
  run(620);
  ok(g.playing && gap(place(g, "p60"), [x, y]) < 0.1 && gap(neighbour, place(g, "p64")) > 2 && g.frame.zoom === before, `${name}: a held point stays pinned as its neighbours move`);
  send("pointerup", x, y, { pointerType });
  run(2600);
  ok(!g.playing && calls.length === 0 && gap(neighbour, place(g, "p64")) < 0.5, `${name}: release settles the graph without opening the point`);
}

section("The full map moves in place on both screens");
for (const [name, [w, h, pads]] of [["a laptop", LAPTOP], ["a phone", PHONE]]) {
  const { g, G } = start(false, realData(), w, h, pads), ids = [...G.papers, ...G.ours].map((x) => x.id), n = ids.length, frame = JSON.stringify(g.frame);
  const f = g.frame.free, mx = (f[0] + f[2]) / 2, my = (f[1] + f[3]) / 2;
  const homes = ids.map((id) => home(g, id)), moved = new Float64Array(n), spread = [], t0 = process.hrtime.bigint();
  const full = share(homes.map(([x, y]) => Math.hypot(x - mx, y - my)), 0.95);
  let was = homes, steady = true, ticks = 0, peak = 0, first = 0;
  while (g.playing) {
    run(16); ticks++;
    const at = ids.map((id) => place(g, id));
    at.forEach((p, j) => { moved[j] = Math.max(moved[j], gap(p, homes[j])); peak = Math.max(peak, gap(p, was[j])); });
    was = at;
    if (g.playing && JSON.stringify(g.frame) !== frame) steady = false;
    if (ticks === 1) first = visibleDots();
    if (ticks % 12 === 0) spread.push(share(at.map(([x, y]) => Math.hypot(x - mx, y - my)), 0.95) / full);
  }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / ticks;
  ok(first === n && visibleDots() === n, `${name}: all ${n} points are visible on the first frame and at rest`);
  ok(share(moved, 0.75) > 0.025 * full && Math.min(...spread) > 0.90 && Math.max(...spread) < 1.10 && peak < 7, `${name}: local motion reaches ${share(moved, 0.75).toFixed(1)} px with the full layout on screen`);
  ok(steady && g.zoomed === 1, "the view stands still");
  let end = 0;
  for (let i = 0; i < 120; i++) { const old = ids.map((id) => place(g, id)); run(16); end = Math.max(end, ...ids.map((id, j) => gap(place(g, id), old[j]))); }
  ok(end < 0.6 && ids.every((id) => gap(place(g, id), home(g, id)) < 0.5), `nothing jumps at its end: ${end.toFixed(2)} pixels in a frame at the most`);
  ok(ms < 8, `a frame of it is worked out in ${ms.toFixed(1)} ms here, without the drawing`);
}

section("The edge of the picture (the team asked: not so far that only empty space is left)");
for (const [name, [w, h, pads]] of [["a laptop", LAPTOP], ["a phone", PHONE]]) {
  const { g, send } = start(true, realData(), w, h, pads), bad = []; calm = false;
  // what fits is wholly in the free part; of what does not, no side comes farther in than the margin
  const inside = (what) => { const { box: b, free: f } = g.frame; for (const i of [0, 1]) if (b[i + 2] - b[i] <= f[i + 2] - f[i] - 11.9 ? b[i] < f[i] + 5.9 || b[i + 2] > f[i + 2] - 5.9 : b[i] > f[i] + 6.1 || b[i + 2] < f[i + 2] - 6.1) bad.push(`${what} ${"xy"[i]} ${b.map(Math.round)} in ${f.map(Math.round)}`); };
  const said = () => (bad.length ? ": " + bad.slice(0, 2) : "");
  const touch = { pointerType: "touch" }, [X, Y] = [w - 30, 30];
  const pull = (dx, dy, flick) => {
    send("pointerdown", X, Y, touch);
    for (let i = 1; i <= 8; i++) { run(16); send("pointermove", X + (dx * i) / 8, Y + (dy * i) / 8, touch); run(16); inside(`pulled ${dx} ${dy}`); }
    if (!flick) run(200);
    send("pointerup", X + dx, Y + dy, touch);
    for (let i = 0; i < 40; i++) { run(32); inside(`after ${dx} ${dy}`); }
  };
  const ways = [[900, 0], [-900, 0], [0, 900], [0, -900], [700, 700], [-700, -700]];
  inside("at rest");
  for (const v of ways) pull(...v);
  ok(!bad.length, `${name}: the whole picture cannot be drawn out of the window, to no side${said()}`);
  bad.length = 0;
  g.zoom(3); run(900);
  for (const v of ways) { pull(...v); pull(...v, true); }
  ok(!bad.length, `closer, its edge comes in by the margin and stops there, also after a flick${said()}`);
  bad.length = 0;
  for (const [x, y] of [[4, 4], [w - 4, h - 4]]) {
    for (let i = 0; i < 12; i++) { send("wheel", x, y, { deltaX: 0, deltaY: -120, deltaMode: 0 }); run(40); inside("wheel in"); }
    for (let i = 0; i < 40; i++) { send("wheel", x, y, { deltaX: 0, deltaY: 120, deltaMode: 0 }); run(40); inside("wheel out"); }
    run(800);
    ok(!bad.length && Math.abs(g.zoomed - 1) < 0.002, `the wheel out of a corner ends at the whole picture and not smaller${said()}`);
  }
  // something comes over the picture: nothing jumps at the next touch, and it goes no farther out than it is
  g.pads({ r: w > 700 ? 380 : 8, b: w > 700 ? 10 : 260 }); g.state({ lit: new Set([real.papers[0].id]), near: new Set(), edges: [] });
  const was = place(g, real.papers[0].id); send("pointerdown", X, Y, touch); send("pointermove", X - 10, Y, touch); run(50);
  ok(gap(place(g, real.papers[0].id), was) <= 10.5, `the panel over it, then a touch: nothing jumps (${gap(place(g, real.papers[0].id), was).toFixed(1)} px for 10)`);
}

section("What answers to a press (the team asked: small points are easier to press)");
{
  const { g, G, send } = start(true, realData(), ...LAPTOP), ids = [...G.papers, ...G.ours].map((x) => x.id), at = ids.map((id) => place(g, id));
  // points that stand alone: a press beside them, seen from the middle, in eight directions
  const near = (x, y, but) => Math.min(...at.map((p, i) => (i === but ? 1e9 : gap(p, [x, y])))), press = (x, y, type) => { calls.length = 0; send("pointerdown", x, y, { pointerType: type }); send("pointerup", x, y, { pointerType: type }); return calls[0]; };
  const tries = (far, type, room) => { let hit = 0, all = 0; at.forEach((p, i) => { if (G.papers[i] === undefined) return; for (let d = 0; d < 8; d++) { const x = p[0] + far * Math.cos((d * Math.PI) / 4), y = p[1] + far * Math.sin((d * Math.PI) / 4); if (near(x, y, i) < room || g.named(x, y)) continue; all++; if (press(x, y, type) === ids[i]) hit++; } }); return [hit, all]; };
  const mouse = tries(13, "mouse", 24), finger = tries(22, "touch", 40), off = tries(30, "touch", 45);
  // enough tries to mean something: 60 and 20 on a map of a hundred papers or more, fewer on a small one (the demo has ten)
  const enough = (k) => Math.min(k, 2 * G.papers.length);
  ok(mouse[1] > enough(60) && mouse[0] === mouse[1], `13 pixels beside the middle of a point the mouse still means it (${mouse.join(" of ")})`);
  ok(finger[1] > enough(20) / 2 && finger[0] === finger[1], `22 pixels beside it a finger does (${finger.join(" of ")})`);
  ok(off[1] > 5 && off[0] === 0, `30 pixels are too far (${off.join(" of ")})`);
  let wrong = 0; for (let x = 280; x < 1270; x += 7) for (let y = 12; y < 730; y += 7) { const id = press(x, y, "mouse"); if (id && ids.includes(id)) { const i = ids.indexOf(id), d = gap(at[i], [x, y]); if (d > 24) wrong++; } }
  ok(wrong === 0, "whatever answers is there where the press was");
  // a drag beside a point moves the picture, on the point it pulls the point
  const alone = (p, j) => Math.min(...at.map((q, m) => (m === j ? 1e9 : gap(p, q)))), id = G.papers.map((o, j) => [o.deg < 8 && !g.named(at[j][0], at[j][1]) ? alone(at[j], j) : 0, o.id]).sort((a, b) => b[0] - a[0])[0][1];
  g.zoom(3); run(900); g.reveal([id]); run(900); calm = false;
  // away from the edge: a point left of the middle after reveal() is one at the left edge of the picture, which does not go further right
  const p0 = place(g, id), way = p0[0] < 760 ? -1 : 1;
  send("pointerdown", p0[0] + 13 * way, p0[1]); send("pointermove", p0[0] + 23 * way, p0[1]); send("pointermove", p0[0] + 43 * way, p0[1]); run(20);
  const moved = (home(g, id)[0] - p0[0]) * way; send("pointerup", p0[0] + 43 * way, p0[1]); run(3000);
  const p1 = place(g, id); send("pointerdown", p1[0] + 1, p1[1]); send("pointermove", p1[0] + 11, p1[1]); send("pointermove", p1[0] + 31, p1[1]); run(20);
  ok(moved > 20 && gap(home(g, id), p1) < 1 && gap(place(g, id), [p1[0] + 30, p1[1]]) < 1.5, "a drag beside a point moves the picture, one that begins on it pulls the point, by the place where it was taken");
}

section("A pulled point");
{
  const { g, send } = start(true); calm = false;
  const [x, y] = place(g, "p60"), friend = place(g, "p64");
  send("pointerdown", x, y); send("pointermove", x + 60, y + 90); send("pointermove", x + 120, y + 180); run(700);
  ok(gap(place(g, "p60"), [x + 120, y + 180]) < 1, "it follows the pointer");
  ok(gap(place(g, "p64"), friend) > 8, `what is joined to it comes along (${Math.round(gap(place(g, "p64"), friend))} px)`);
  send("pointerup", x + 120, y + 180); run(100);
  const half = gap(place(g, "p60"), [x, y]);
  run(5000);
  ok(half > 20 && gap(place(g, "p60"), [x, y]) < 0.5, "let go, it swings back slowly to its place");
  ok(calls.length === 0, "a pull chooses nothing");
  const was = drawn; run(500);
  ok(drawn === was, "and then nothing moves");
}

section("The wheel, the flick, the fingers");
{
  const { g, send } = start(true); calm = false;
  g.zoom(2.4); run(900);
  const z0 = g.zoomed, spot = place(g, "p60"), wheel = (more) => send("wheel", ...spot, { deltaX: 0, deltaY: 0, deltaMode: 0, ...more });
  wheel({ deltaY: -100 }); run(17); const early = g.zoomed / z0; run(600);
  ok(calls.stopped && early > 1 && early < (g.zoomed / z0) * 0.97 && Math.abs(g.zoomed / z0 - Math.exp(0.24)) < 0.01, `the zoom follows the wheel a moment later (${early.toFixed(2)}, then ${g.zoomed.toFixed(2)}); the page does not scroll`);
  ok(gap(place(g, "p60"), spot) < 1.5, "towards the pointer");
  const z = g.zoomed, from = place(g, "p60"); wheel({ deltaX: 40, deltaY: 5 }); run(200);
  ok(g.zoomed === z && Math.abs(place(g, "p60")[0] - from[0] + 40) < 0.5, "sideways it moves the picture");
  const a = place(g, "p60");
  send("pointerdown", 500, 20); for (let i = 1; i < 6; i++) { now += 16; send("pointermove", 500 + i * 14, 20); }
  const let_go = place(g, "p60")[0]; send("pointerup", 570, 20); run(1500);
  ok(let_go - a[0] > 50 && place(g, "p60")[0] - let_go > 30, `after a flick it glides on (${Math.round(place(g, "p60")[0] - let_go)} px)`);
  for (let i = 0; i < 60; i++) wheel({ deltaX: 400 });
  run(300);
  const xs = Array.from({ length: 120 }, (_, i) => place(g, "p" + i)[0]);
  ok(Math.max(...xs) >= 495, "it never leaves the window altogether");
}

section("Names, presses, only what is around");
{
  const { g, G, send } = start(true); calm = false; run(200);
  words = []; g.state({}); run(400); const none = words.filter((w) => /^[po]\d/.test(w)).length;
  g.zoom(2.6); run(1200); const some = new Set(words.filter((w) => /^[po]\d/.test(w)));
  ok(none === 0 && some.size > 0, `names come with the zoom (${some.size})`);
  g.fit(true); run(300);
  send("pointerdown", 500, 4); send("pointerup", 500, 4);
  ok(calls.join() === "nothing", "a press on nothing says so: graph.js lets go of the chosen point");
  const [x, y] = place(g, "p60"); send("pointerdown", x, y); send("pointerup", x, y);
  ok(calls.at(-1) === "p60", "a press on a point chooses it");
  const only = new Set(["p60", "p56", "p64"]);
  g.state({ lit: new Set(["p60"]), near: new Set(["p56", "p64"]), edges: [], around: only, hide: (id) => !only.has(id) }); run(800); arcs = [];
  g.tune({ size: 1.4 }); run(200);
  ok(new Set(arcs.map((a) => a.slice(0, 2).join())).size === 3, "only around it: the other points are gone");
  g.state({}); run(800); arcs = []; g.tune({ size: 1 }); run(50);
  ok(new Set(arcs.map((a) => a.slice(0, 2).join())).size >= G.papers.length, "and come back");
}

section("Another tab of the site is open");
{
  const { g, box } = start(); run(500);
  box.clientWidth = 0; run(100); const was = drawn; run(2000);
  ok(drawn === was && g.playing, "nothing is drawn, and the opening waits");
  box.clientWidth = 1000; g.size(); run(9000);
  ok(!g.playing && gap(place(g, "p60"), home(g, "p60")) < 0.5, "it goes on when the tab is back");
}
console.log(`\n${n} checks, ${bad} failed`);
process.exit(bad ? 1 : 0);
