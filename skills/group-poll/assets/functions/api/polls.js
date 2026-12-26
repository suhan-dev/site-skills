// "Find a time": polls that ask the team when they are free. Rules, storage and notifications: lib/polls.js.
//   GET    /api/polls          → { polls: [Poll], me, hours }   those that nobody has ended, the oldest first. hours: [9, 24],
//                                                          what the form of a new poll starts with
//   GET    /api/polls?id=ID    → { poll, me }            one, also after it was ended; 404 "none"
//   POST   /api/polls  { title, from, to, hourFrom?, hourTo? } → 201 { poll }   (the other members are told). Whole hours from 0
//                                                          to 24; without them those of lib/polls.js
//   PATCH  /api/polls?id=ID  { title }                   → { poll }       another title for an open poll, by the member who asked;
//                                                          403 "maker", 409 "done"
//   PATCH  /api/polls?id=ID  { slots: "0110…", me?, age? } → { poll }     my marks, all of them; "none": no time works for me;
//                                                          only zeros: my answer is taken back; 409 "done"
//            me: whose answer the page thinks it is; 409 "member" if somebody else is signed in by now. age: how long (ms) it
//            waited in the browser for a connection; 409 "newer" if this member has answered since
//   PATCH  /api/polls?id=ID  { pick: { day, t0, t1 } }   → { poll, event } the time becomes an event in the shared calendar and
//                                                          the poll goes on; no event when that very time is there already;
//                                                          409 "busy" while somebody else is adding one
//   PATCH  /api/polls?id=ID  { done: true, timed? }      → { poll }       ends it for everybody, timed: with the time that is
//                                                          on the calendar; { done: false } opens it again
//   DELETE /api/polls?id=ID    → { deleted: ID }          only the member who asked; 403 "owner"
//   Poll = { id, ts, member, title, from, to, t0, t1, step, done, timed, pick: null | { day, t0, t1, event }, votes: { member: slots } }
//   pick: the time that is on the calendar, the last one if there were several.
//   Days are YYYY-MM-DD, t0 and t1 minutes after midnight in the team's zone, slots one 0 or 1 per half hour, day after day,
//   or "none".
import { memberApi, refuse } from "../../lib/api.js";
import { addDays, hm } from "../../lib/days.js";
import { team, memberIds } from "../../lib/site.js";
import { notifyMembers } from "../../lib/news.js";
import * as P from "../../lib/polls.js";
import { addEvent, hasEvent } from "./events/index.js";

const WHY = {
  title: "Add a title.", date: "Dates must be YYYY-MM-DD.", order: "The end date is before the start.",
  hours: "Pick whole hours from 0 to 24, the later one last.", past: "The first day is over.", long: `At most ${P.MAX_DAYS} days, within a year.`,
};
const ended = () => refuse(409, "done", "This poll has ended.");
async function find(env, id) {
  const poll = id ? await P.get(env, id) : null;
  if (!poll) throw refuse(404, "none", "No such poll.");
  return poll;
}

export const onRequest = memberApi({
  GET: async ({ env, me, id, one }) => (one ? { poll: await find(env, id), me } : { polls: await P.open(env), me, hours: [P.DAY_FROM / 60, P.DAY_TO / 60] }),
  POST: async ({ env, me, body, later }) => {
    const r = P.readPoll(await body());
    if (r.error) throw refuse(400, r.error, WHY[r.error]);
    const poll = await P.add(env, me, r.poll);
    later(notifyMembers(env, P.newsAsked(poll)));
    return [201, { poll }];
  },
  PATCH: async ({ env, me, id, body, later }) => {
    const poll = await find(env, id), b = await body();
    if (typeof b.done === "boolean") {
      await P.setDone(env, id, b.done, b.timed === true);
      return { poll: await find(env, id) };
    }
    if (typeof b.title === "string") {
      const no = await P.rename(env, me, id, b.title);
      if (no === "maker") throw refuse(403, "maker", "Only the member who asked can change the title.");
      if (no === "title") throw refuse(400, "title", WHY.title);
      if (no) throw ended();
      return { poll: await find(env, id) };
    }
    if (typeof b.me === "string" && b.me !== me) throw refuse(409, "member", "Another member is signed in now.");
    if (poll.done) throw ended();
    if (b.pick) return putOnCalendar(env, me, poll, b.pick, later);
    if (!P.slotsOk(poll, b.slots)) throw refuse(400, "slots", "One 0 or 1 for every half hour, or none.");
    const no = await P.vote(env, id, me, b.slots, Date.now(), Number.isFinite(b.age) ? b.age : 0);
    if (no === "newer") throw refuse(409, "newer", "A newer answer is saved already.");
    if (no) throw ended();
    const now = await find(env, id);
    const news = P.newsAnswered(now, await memberIds(env), me);
    if (news) later(notifyMembers(env, news));
    return { poll: now };
  },
  DELETE: async ({ env, me, id }) => {
    const no = await P.remove(env, me, id);
    if (no === "owner") throw refuse(403, "owner", "Only the member who asked can delete it.");
    if (no) throw refuse(404, "none", "No such poll.");
    return { deleted: id };
  },
});

async function putOnCalendar(env, me, poll, k, later) {
  if (!P.pickOk(poll, k)) throw refuse(400, "pick", "Pick a time inside the poll.");
  if (!(await P.claim(env, poll.id))) throw (await find(env, poll.id)).done ? ended() : refuse(409, "busy", "Somebody else is adding a time.");
  let event;
  try {
    const { pick } = await find(env, poll.id);
    if (pick && pick.event && ["day", "t0", "t1"].every((x) => pick[x] === k[x]) && await hasEvent(env, pick.event)) { // the same time once more
      await P.release(env, poll.id);
      return { poll: await find(env, poll.id) };
    }
    const color = (await team(env)).owners.find((o) => o.id === "team");
    const late = k.t1 === 1440; // to midnight: the next day at 00:00
    event = await addEvent(env, {
      title: poll.title, allDay: false, start: k.day, startTime: hm(k.t0), end: late ? addDays(k.day, 1) : k.day, endTime: late ? "00:00" : hm(k.t1),
      owner: "team", colorId: color ? color.colorId : "",
    }, me, later);
  } catch (e) {
    await P.release(env, poll.id);
    throw e;
  }
  await P.put(env, poll.id, k, event.id);
  return { poll: await P.get(env, poll.id), event };
}
