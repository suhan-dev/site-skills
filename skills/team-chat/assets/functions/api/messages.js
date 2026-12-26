// The team chat and page comments. Storage and field rules: lib/chat.js.
//   GET    /api/messages            → { messages: [Msg], rev, me, read?, live? }  the newest 500 messages (not deleted), oldest first
//   GET    /api/messages?since=REV  → { messages: [Msg | Gone], rev, me, read?, live? }  every row with rev > REV, by rev (1000 at most)
//   POST   /api/messages  { text, page?, title?, anchor?, quote?, prefix?, suffix?, cid?, re? } → 201 { message: Msg, rev };
//                         everyone else hears of it right after the answer (lib/news.js). The same cid again → 200 with
//                         the message as it was stored the first time, and nobody hears of it twice
//   POST   /api/messages?read=ID    → { read: ID }  the member has read up to this message, on whichever device
//   PATCH  /api/messages?id=ID  { text } → { message: Msg, rev }  new words, no notification; only the author, as DELETE
//   DELETE /api/messages?id=ID      → { deleted: ID, rev }  only the author; 403 "owner" otherwise, 404 "none" if gone
//   Msg  = { id, rev, ts, member, text, page, title, anchor, quote, prefix, suffix, cid?, edited?, re? }
//          cid: the sending page's own name for it · edited: when its words were changed · re: { id, member, text } of the
//          message it answers (no words when that one was deleted)                Gone = { id, rev, deleted: true }
//   rev  = the highest rev in the table (0 when empty); me = the signed-in member; read = what ?read= was told last.
//          A since answer cut at 1000 rows gives the last row's rev instead, so polling with since = rev skips nothing.
//   live = true when the server has a live line (lib/chat-live.js): the page opens /api/chat-live and hears what changes at once
// The author is the signed-in member (functions/_middleware.js puts it on data.user). Names typed by the page are not
// read, and no email address is stored or sent. Behind the sign-in like every other API; the middleware also refuses
// writes from another origin. Answers are never cached.
import { readMessage, recent, since, add, edit, read, remove } from "../../lib/chat.js";
import { hasLine, tell } from "../../lib/chat-live.js";
import * as news from "../../lib/news.js"; // as a whole: only the one of ios-webapp-push has forgetMembers

// What a phone shows of a message: who wrote it and its first words, the name in the language of each device. One tag, so
// the newest one takes the place of the one before; after an hour nobody needs to hear of it. The name comes from the site's
// /data/team.json (en and full when a member has them), else it is the member's id.
async function item(env, m) {
  let x = {};
  try {
    const r = await env.ASSETS.fetch(new Request("https://site/data/team.json"));
    x = ((await r.json()).members || []).find((y) => y.id === m.member) || {};
  } catch (e) { /* no such file: the id */ }
  const title = { en: String(x.en || x.name || m.member), ko: String(x.full || x.name || m.member) };
  return { key: "chat:" + m.id, kind: "chat", to: null, by: m.member, title, body: m.text, url: "/?chat=" + m.id, tag: "chat", expires: m.ts + 3600e3 };
}

// JSON answer, never cached
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const err = (status, error, message) => json({ error, message }, status);
// a whole number written in digits, or null
function count(v) {
  if (v == null || !/^\d+$/.test(v)) return null;
  return Math.min(Number(v), Number.MAX_SAFE_INTEGER);
}

export async function onRequest({ request, env, data, waitUntil }) {
  // goes on after the answer; an error there is only written down
  const later = (p) => { const q = Promise.resolve(p).catch((e) => console.warn("chat after", e && e.message)); if (waitUntil) waitUntil(q); };
  const user = data && data.user;
  if (!user || !user.member) return err(401, "auth", "Please sign in again.");
  if (!env || !env.DB) return err(503, "db", "No database.");
  const url = new URL(request.url);
  const me = user.member;
  const live = hasLine(env) ? { live: true } : {};
  try {
    if (request.method === "GET") {
      const after = count(url.searchParams.get("since"));
      const out = after == null ? await recent(env, me) : await since(env, after, me);
      return json({ ...out, me, ...live });
    }

    if (request.method === "POST" && url.searchParams.has("read")) {
      const id = count(url.searchParams.get("read"));
      return id == null ? err(400, "read", "A message id is required.") : json({ read: await read(env, me, id) });
    }

    if (request.method === "POST" || request.method === "PATCH") {
      const b = await request.json().catch(() => null);
      if (!b || typeof b !== "object" || Array.isArray(b)) return err(400, "json", "A JSON body is required.");
      const r = readMessage(b);
      if (r.error) return err(400, "text", r.error);
      if (request.method === "PATCH") {
        const id = count(url.searchParams.get("id"));
        const e = id ? await edit(env, me, id, r.msg.text) : { error: "none" };
        if (e.error === "owner") return err(403, "owner", "Only the author can edit this message.");
        if (e.error) return err(404, "none", "No such message.");
        later(tell(env, { messages: [e.message], rev: e.message.rev }));
        return json({ message: e.message, rev: e.message.rev });
      }
      const { message, again } = await add(env, me, r.msg);
      if (again) return json({ message, rev: message.rev }); // sent twice: the first answer got lost
      // the open pages, and a notification to the others, after the answer is sent; the message is there whatever becomes of them
      later(tell(env, { messages: [message], rev: message.rev }));
      if (news.on) later(item(env, message).then((x) => news.notifyMembers(env, x)));
      return json({ message, rev: message.rev }, 201);
    }

    if (request.method === "DELETE") {
      const id = count(url.searchParams.get("id"));
      const r = id ? await remove(env, me, id) : { error: "none" };
      if (r.error === "owner") return err(403, "owner", "Only the author can delete this message.");
      if (r.error) return err(404, "none", "No such message.");
      later(tell(env, { messages: [{ id, rev: r.rev, deleted: true }], rev: r.rev }));
      // a notification that has not gone out yet does not go out (what a phone already shows stays there)
      if (news.on && news.forgetMembers) later(news.forgetMembers(env, "chat:" + id));
      return json({ deleted: id, rev: r.rev });
    }
  } catch (e) {
    console.warn("chat", e && e.message);
    return err(500, "server", "The database didn't answer. Try again.");
  }

  const res = err(405, "method", "Use GET, POST, PATCH or DELETE.");
  res.headers.set("Allow", "GET, POST, PATCH, DELETE");
  return res;
}
