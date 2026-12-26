// The conversations of the AI log tab (js/ailog.js). Storage: lib/conversations.js. The frame (sign-in, errors): lib/api.js.
//   GET    /api/conversations?since=REV          → { items: [Item], n, rev, me, pins }   entries changed since REV (all without it); pins: api/pins.js
//   GET    /api/conversations?member=ID&id=ID    → the last messages; &before=K the ones before, &after=REV the new ones
//   PUT    /api/conversations   <conversation>   → { item }  add to the member's own, `keep` = all its rows (the rest goes)
//   DELETE /api/conversations?id=ID              → { deleted: ID }  only one's own; 404 "none"
//   Item = { id, member, tool, kind, project, title, state, synced, count, started, updated, rev }
// The owner is the signed-in member (functions/_middleware.js); a member named in the body is not read. Behind the
// sign-in like every other API; the middleware also refuses writes from another origin. Answers are never cached.
// Automatic uploads use /api/ailog with an upload key instead (functions/api/ailog.js).
import { memberApi, refuse, json } from "../../lib/api.js";
import { MAX_CHARS, WHY, readConversation, list, get, save, remove, pins } from "../../lib/conversations.js";

const why = (e) => refuse(WHY[e][0], e, WHY[e][1]);

export const onRequest = memberApi({
  async GET({ env, me, url }) {
    const q = url.searchParams;
    if (!q.get("id")) return { ...(await list(env, Number(q.get("since")) || 0)), me, pins: await pins(env, me) };
    const text = await get(env, q.get("member") || me, q.get("id"), { before: q.get("before") || "", after: Number(q.get("after")) || 0 });
    if (text == null) throw refuse(404, "none", "No such conversation.");
    return new Response(text, { status: 200, headers: json({}).headers }); // the rows are JSON already: put together as text
  },
  // not body(): a part of a conversation may be larger than the 64 KB that lib/api.js reads
  async PUT({ env, me, ctx }) {
    const { request } = ctx;
    if (Number(request.headers.get("Content-Length")) > 4 * MAX_CHARS) throw why("size");
    const c = readConversation(await request.text(), me);
    const r = c.error ? c : await save(env, c);
    if (r.error) throw why(r.error);
    return { item: r.item };
  },
  async DELETE({ env, me, url }) {
    const id = url.searchParams.get("id") || "";
    if (!id || !(await remove(env, me, id))) throw refuse(404, "none", "No such conversation.");
    return { deleted: id };
  },
});
