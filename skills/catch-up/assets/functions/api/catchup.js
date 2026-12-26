// What each member has read in Catch up (site/js/ticks.js asks and sends). Storage: lib/catchup.js. The frame (sign-in, errors):
// lib/api.js.
//   GET   /api/catchup?since=N   → { me, now, since, read: { member: { item: [ms, rev] } }, at: { member: number }, places: { member: [item, heading, ms] } }
//                                  read: all rows of the members with a change after N, the `since` of an earlier answer; without it everybody's.
//                                  at: everybody's own number, by which a browser sees that the database was put back
//   POST  /api/catchup           { member, since, ticks: [[item, ms, rev]], place: [item, heading, ms] }: my changes since the last time,
//                                  at most 200, rev 0 = not read after all → the same, and got: { item: [ms, rev] }, refused: [item]
// Everybody sees all, everybody changes only their own. `member` says whose browser it is, so that one's ticks never become another's
// after a change of account; the member itself is always the signed-in one. Sending a body twice changes nothing more, so a page
// repeats it until it has an answer. Nobody is notified.
import { memberApi, refuse } from "../../lib/api.js";
import * as C from "../../lib/catchup.js";

const number = (v) => (Number.isSafeInteger(Number(v)) && Number(v) > 0 ? Number(v) : 0);

export const onRequest = memberApi({
  GET: async ({ env, me, url }) => ({ me, now: Date.now(), ...(await C.changes(env, number(url.searchParams.get("since")))) }),
  POST: async ({ env, me, body }) => {
    const b = await body(), ticks = b.ticks === undefined ? [] : b.ticks;
    if (b.member !== me) throw refuse(409, "member", "Another member is signed in.");
    if (!Array.isArray(ticks) || ticks.length > C.MOST || (!ticks.length && !b.place)) throw refuse(400, "ticks", `Between 1 and ${C.MOST} changes.`);
    const known = await C.itemIds(env);
    if (!known) throw refuse(503, "list", "The list of items can't be read. Try again later."); // nothing may be refused for good without it
    return { me, now: Date.now(), ...(await C.save(env, me, known, { ticks, place: b.place, since: number(b.since) })) };
  },
});
