// Demo only: /api/prefs inside the page, with the rules of lib/prefs.js. The "server" is an entry in this browser's storage, so a
// reload keeps it, and a second tab is a second device: choose "Colour by: Year" in one, reload the other.
//   ?net=off      no connection: the choices stay in this browser and are sent once it is back (demo.net = "on" in the console)
//   ?fresh=1      begins again: nothing kept in this browser
//   ?many=1       the demo's map with 140 more made-up papers and 1,500 made-up cited works, made here in the page: what a full library
//                 looks like, and how a figure (the ring) is seen, which its cited works draw (references/shapes.md)
const DB = "demo_graph_prefs", q = new URLSearchParams(location.search);
globalThis.demo = { net: q.get("net") || "on" };
if (q.get("fresh")) for (const k of Object.keys(localStorage)) if (/^(site_graph_|site_prefs|demo_graph)/.test(k)) localStorage.removeItem(k);

const is = (x, l) => (l.includes(x) ? x : l[0]);
const CHOICES = { map: (v) => (v && typeof v === "object" && !Array.isArray(v) ? { by: is(v.by, ["topic", "year", "links", "ours"]), lay: is(v.lay, ["flat", "radial"]) } : null) };
function answer(method, body) {
  const db = JSON.parse(localStorage.getItem(DB) || "{}");
  if (method === "GET") return [200, { me: "alex", prefs: db }];
  const sent = (JSON.parse(body || "{}").prefs) || {}, kept = {};
  for (const [k, v] of Object.entries(sent)) if (Object.hasOwn(CHOICES, k) && CHOICES[k](v)) kept[k] = db[k] = CHOICES[k](v);
  if (!Object.keys(kept).length) return [400, { error: "prefs" }];
  localStorage.setItem(DB, JSON.stringify(db));
  return [200, { me: "alex", kept }];
}
// ?many=1: more of everything, seeded, so that it is the same at every visit
function many(name, d) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648), pick = (n) => Math.floor(rnd() * n);
  const mp = d.map, topics = mp.topics.map((x) => x.en), first = mp.papers.length, extra = 140;
  for (let i = 0; i < extra; i++) mp.papers.push({ id: "made-up-" + i, title: "A made-up paper " + (i + 1), year: 1990 + (i % 34), group: topics[i % topics.length], topics: [topics[i % topics.length]], org: "Made-up Institute", evidence: "measurement", read: "abstract",
    one: { en: "A made-up paper of ?many=1, only here to fill the library.", ko: "?many=1의 지어낸 논문. 목록을 채우려고 있다." }, used_by: 0, cited_in_library: 0 });
  for (let i = 1; i < extra; i++) for (let k = 0; k < 2; k++) { const j = rnd() < 0.8 ? (i % topics.length) + topics.length * pick(Math.max(1, Math.floor(i / topics.length))) : pick(i); if (j !== i && j < extra) mp.edges.push({ type: "cites", weight: 0.3, why: { en: "Made up for ?many=1.", ko: "?many=1을 위해 지어냄." }, source: "made up", from: "made-up-" + i, to: "made-up-" + j }); }
  for (let i = 0; i < first; i++) mp.edges.push({ type: "cites", weight: 0.3, why: { en: "Made up for ?many=1.", ko: "?many=1을 위해 지어냄." }, source: "made up", from: "made-up-" + pick(extra), to: mp.papers[i].id });
  const n = mp.papers.length, works = 1500, near = { stamp: "many", year: [], by: [], to: [], next: d.cited.next }, names = { stamp: "many", works: [...d.names.works] };
  ["year", "by", "to"].forEach((k) => { near[k] = [...d.cited[k]]; });
  for (let k = 0; k < works; k++) { near.year.push(1960 + (k % 64)); near.by.push([...new Set([pick(n), ...(k % 3 ? [] : [pick(n)])])].sort((a, b) => a - b)); near.to.push([]); names.works.push(["W" + String(k).padStart(12, "0"), "", "A made-up cited work " + (k + 1)]); }
  return { map: mp, cited: near, "cited-names": names }[name];
}
const MANY = q.get("many") ? /\/data\/(map|cited|cited-names)\.json$/ : null;
const real = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (url, opt = {}) => {
  const m = MANY && String(url).match(MANY);
  if (m) {
    const base = String(url).slice(0, -m[0].length) + "/data/", got = await Promise.all(["map", "cited", "cited-names"].map((f) => real(base + f + ".json").then((r) => r.json())));
    return new Response(JSON.stringify(many(m[1], { map: got[0], cited: got[1], names: got[2] })), { headers: { "Content-Type": "application/json" } });
  }
  if (!String(url).startsWith("/api/prefs")) return real(url, opt);
  await new Promise((r) => setTimeout(r, 60));
  if (demo.net === "off") throw new TypeError("Failed to fetch");
  const [status, d] = answer(opt.method || "GET", opt.body);
  return new Response(JSON.stringify(d), { status, headers: { "Content-Type": "application/json" } });
};
