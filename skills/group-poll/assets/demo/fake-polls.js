// A stand-in for functions/api/polls.js inside the page, beside the calendar's (shared-google-calendar demo/fake-api.js): the demo
// runs on any static server. Three polls: one that waits for your answer, one that everybody has answered, one with hours of
// its own, for which Blair can make no time. The answers of the others are made up.
//   ?other=ends    somebody else ends the first poll 10 seconds after the page has opened: an open window says so and stays
//   ?now=…         the time that the page believes it is, as in the calendar's demo
//   window.demoOffline = true    no answer from the server until it is false again: what is saved then waits in this browser
//                                (dispatchEvent(new Event("online")) sends it at once)
import { addDays, todayYMD, dow } from "../site/js/cal-util.js";
import { rows, dayCount, NONE } from "../site/js/poll-grid.js";

const ME = "alex", q = new URLSearchParams(location.search);
const T0 = 540, T1 = 1440, STEP = 30;
const next = addDays(todayYMD(), 1 + ((8 - dow(addDays(todayYMD(), 1))) % 7)); // a Monday that is still to come
let seq = 0;
const poll = (o) => ({ id: ++seq, ts: Date.now(), member: ME, t0: T0, t1: T1, step: STEP, done: false, timed: false, pick: null, votes: {}, ...o });
/** Marks out of hours: day → [[from, to], …] */
function when(p, f) {
  const R = rows(p);
  return Array.from({ length: dayCount(p) * R }, (_, i) => {
    const h = (p.t0 + (i % R) * p.step) / 60;
    return (f(Math.floor(i / R)) || []).some(([a, b]) => h >= a && h < b) ? "1" : "0";
  }).join("");
}
const polls = [
  poll({ title: "Kick-off", member: "blair", from: next, to: addDays(next, 6) }),
  poll({ title: "Poster review", from: addDays(next, 7), to: addDays(next, 16) }),
  poll({ title: "Dinner after the talk", member: "casey", from: addDays(next, 2), to: addDays(next, 4), t0: 1020, t1: 1380 }),
];
polls[0].votes = { blair: when(polls[0], (d) => (d < 5 ? [[10, 12], [14, 18]] : [])), casey: when(polls[0], (d) => (d % 2 ? [[11, 16]] : [[13, 17], [19, 22]])) };
polls[1].votes = { alex: when(polls[1], (d) => (d % 7 < 5 ? [[13, 18]] : [])), blair: when(polls[1], () => [[15, 20]]), casey: when(polls[1], (d) => (d % 3 ? [[9, 17]] : [])) };
polls[2].votes = { alex: when(polls[2], (d) => (d ? [[17, 21]] : [])), casey: when(polls[2], () => [[18, 22]]), blair: NONE };

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
const no = (status, error, message) => json({ error, message }, status);
const hm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const calendar = window.fetch.bind(window); // the calendar's stand-in

window.fetch = async (input, init = {}) => {
  const u = new URL(typeof input === "string" ? input : input.url, location.href);
  if (u.pathname !== "/api/polls") return calendar(input, init);
  if (window.demoOffline) throw new TypeError("offline");
  await new Promise((r) => setTimeout(r, 120));
  const method = (init.method || "GET").toUpperCase(), b = init.body ? JSON.parse(init.body) : {}, one = u.searchParams.get("id");
  const p = polls.find((x) => x.id === Number(one));
  if (one && !p) return no(404, "none", "No such poll.");
  if (method === "GET") return json(p ? { poll: p, me: ME } : { polls: polls.filter((x) => !x.done), me: ME, hours: [T0 / 60, T1 / 60] });
  if (method === "POST") {
    polls.push(poll({ title: b.title, from: b.from, to: b.to, t0: b.hourFrom * 60, t1: b.hourTo * 60 }));
    return json({ poll: polls.at(-1) }, 201);
  }
  if (method === "DELETE") {
    if (p.member !== ME) return no(403, "owner", "Only the member who asked can delete it.");
    polls.splice(polls.indexOf(p), 1);
    return json({ deleted: p.id });
  }
  const put = (o) => { polls[polls.indexOf(p)] = { ...p, ...o }; return polls.find((x) => x.id === p.id); };
  if (typeof b.done === "boolean") return json({ poll: put({ done: b.done, timed: b.done && !!b.timed && !!p.pick }) });
  if (p.done) return no(409, "done", "This poll has ended.");
  if (b.title) return p.member === ME ? json({ poll: put({ title: b.title }) }) : no(403, "maker", "Only the member who asked can change the title.");
  if (b.slots) {
    const { [ME]: mine, ...others } = p.votes; // nothing marked: no answer
    return json({ poll: put({ votes: b.slots === NONE || b.slots.includes("1") ? { ...others, [ME]: b.slots } : others }) });
  }
  const late = b.pick.t1 === 1440;
  const made = await calendar("/api/events", { method: "POST", body: JSON.stringify({
    title: p.title, allDay: false, start: b.pick.day, startTime: hm(b.pick.t0), end: late ? addDays(b.pick.day, 1) : b.pick.day, endTime: hm(b.pick.t1), owner: "team", colorId: "9",
  }) }).then((r) => r.json());
  return json({ poll: put({ pick: { ...b.pick, event: made.event.id } }), event: made.event });
};

if (q.get("other") === "ends") setTimeout(() => { polls[0] = { ...polls[0], done: true }; }, 10_000);
