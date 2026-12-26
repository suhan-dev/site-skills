// Demo only: /api/catchup inside the page, with the rules of lib/catchup.js. The "server" is an entry in this browser's storage,
// so a reload keeps it, and a second tab is a second screen: open one with ?member=blair and watch the first one follow.
//   ?member=alex|blair|casey   who is signed in
//   ?net=off      no connection · ?net=refuse  the server answers with an error (both can be changed while the page is open:
//                 demo.net = "on" | "off" | "refuse" in the console)
//   ?fresh=1      begins again: nothing kept in this browser, the made-up progress as it was
const DB = "demo_catchup_db", q = new URLSearchParams(location.search);
export const member = ["alex", "blair", "casey"].includes(q.get("member")) ? q.get("member") : "alex";
globalThis.demo = { net: q.get("net") || "on" };
if (q.get("fresh")) for (const k of Object.keys(localStorage)) if (/^(catchup_|site_ticks_|demo_catchup)/.test(k)) localStorage.removeItem(k);

const at = (day, time) => Date.parse(`2027-01-${String(day).padStart(2, "0")}T${time}:00+09:00`);
const READ = {
  alex: [["why-a-rod", 11, "20:10"], ["straight-or-sagging", 11, "20:14"], ["our-rod", 12, "09:02"], ["bench-calendar", 12, "09:03"], ["first-run", 12, "09:06"], ["story-side", 18, "21:30"], ["note-2009-oster-rods-that-sag", 18, "21:41"], ["way-refs-list", 18, "21:50"]],
  blair: [["why-a-rod", 9, "10:00"], ["straight-or-sagging", 9, "10:03"], ["our-rod", 9, "10:06"], ["bench-calendar", 9, "10:07"], ["first-run", 16, "18:20"], ["ends-or-side", 20, "18:31"], ["story-contact", 13, "22:05"], ["note-2011-arden-gap", 13, "22:12"], ["note-2014-quill-filling-the-gap", 13, "22:16"], ["grease-or-foil", 13, "22:20"]],
  casey: [["why-a-rod", 14, "13:00"], ["straight-or-sagging", 14, "13:04"], ["story-side", 15, "08:40"], ["note-2009-oster-rods-that-sag", 15, "08:49"], ["note-2016-lindqvar-sleeve", 15, "08:55"]],
};
const PLACE = { alex: ["ends-or-side", ""], blair: ["what-is-open", ""], casey: ["our-rod", "What a run is"] };
/** rows: { member: { item: [ms, version] } } · last: { member: the number of their last change } · places: { member: [item, heading, ms] } */
const seed = () => ({
  rows: Object.fromEntries(Object.entries(READ).map(([m, list]) => [m, Object.fromEntries(list.map(([id, d, h]) => [id, [at(d, h), id === "first-run" && m === "blair" ? 2 : 1]]))])),
  last: Object.fromEntries(Object.keys(READ).map((m, i) => [m, at(20, "19:00") + i])),
  places: Object.fromEntries(Object.entries(PLACE).map(([m, p]) => [m, [...p, at(18, "22:00")]])),
});
const load = () => JSON.parse(localStorage.getItem(DB)) || seed();

function answer(method, url, body) {
  const db = load(), now = Date.now(), b = body ? JSON.parse(body) : {}, top = () => Math.max(0, ...Object.values(db.last)), got = {};
  const since = Number(method === "POST" ? b.since : new URL(url, location.href).searchParams.get("since")) || 0, before = db.last[member] || 0;
  if (method === "POST") {
    if (b.member !== member) return [409, { error: "member" }];
    const mine = (db.rows[member] = db.rows[member] || {});
    let changed = false;
    for (const [id, ms, rev] of b.ticks) {
      if (!mine[id] || Math.min(ms, now) > mine[id][0]) { mine[id] = [Math.min(ms, now), rev]; changed = true; }
      got[id] = mine[id];
    }
    if (changed) db.last[member] = Math.max(now, top() + 1);
    if (b.place && b.place[2] > ((db.places[member] || [])[2] || 0)) db.places[member] = b.place;
    localStorage.setItem(DB, JSON.stringify(db));
  }
  const whole = !(since > 0 && since <= top()), skip = method === "POST" && since && before && before <= since ? member : "";
  const read = Object.fromEntries(Object.keys(db.last).filter((m) => whole || (db.last[m] > since && m !== skip)).map((m) => [m, db.rows[m]]));
  return [200, { me: member, now, since: top(), read, at: db.last, places: db.places, ...(method === "POST" ? { got, refused: [] } : {}) }];
}

const real = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (url, opt = {}) => {
  if (!String(url).startsWith("/api/catchup")) return real(url, opt);
  await new Promise((r) => setTimeout(r, 60));
  if (demo.net === "off") throw new TypeError("Failed to fetch");
  const [status, d] = demo.net === "refuse" ? [500, { error: "server" }] : answer(opt.method || "GET", url, opt.body);
  return new Response(JSON.stringify(d), { status, headers: { "Content-Type": "application/json" } });
};
