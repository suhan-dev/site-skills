// The frame around an API of the team's own (functions/api/*.js): who asks, which row, the answers, the errors.
//   export const onRequest = memberApi({ GET: …, POST: …, PATCH: …, DELETE: … });
// A handler gets { env, me, id, one, url, body(), later(promise), ctx } and returns the answer's body, [status, body] or a
// whole Response.
//   me     the signed-in member (functions/_middleware.js puts it on data.user), never a name that the page sends
//   id     ?id= as a whole number, 0 when there is none or it is not one; one: the address has an id at all
//   body   the JSON object that was sent. It is read as text first: navigator.sendBeacon() has no JSON content type
//   later  work after the answer, such as a push; an error there is only logged
// It throws refuse(status, code, message) for anything it does not do; the page translates the code.
// The sign-in gate has already refused writes from another origin. Answers are never cached.
// With the variable METER set, every answer says how many rows of the database it cost (lib/meter.js).
import { meter } from "./meter.js";

export function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}
export function refuse(status, code, message) {
  const e = new Error(message);
  return Object.assign(e, { status, code });
}
const MOST = 64 * 1024; // characters in a body: a page never sends more, and nothing bigger is parsed

export function memberApi(handlers) {
  return async (ctx) => {
    const { request, env, data } = ctx;
    const no = (status, error, message) => json({ error, message }, status);
    const me = data && data.user && data.user.member;
    if (!me) return no(401, "auth", "Please sign in again.");
    if (!env || !env.DB) return no(503, "db", "No database.");
    const handler = Object.hasOwn(handlers, request.method) && handlers[request.method];
    if (!handler) {
      const list = Object.keys(handlers).join(", "), res = no(405, "method", `Use ${list}.`);
      res.headers.set("Allow", list);
      return res;
    }
    const url = new URL(request.url), q = url.searchParams.get("id"), count = env.METER ? meter(env.DB) : null;
    const priced = (res) => {
      if (count) { const c = count.sum(); res.headers.set("Server-Timing", `rows;desc="read ${c.read}, written ${c.written}, queries ${c.queries}"`); }
      return res;
    };
    try {
      const out = await handler({
        env: count ? { ...env, DB: count.db } : env, me, url, ctx,
        one: q != null,
        id: q != null && /^[1-9]\d{0,14}$/.test(q) ? Number(q) : 0,
        body: async () => {
          if (Number(request.headers.get("Content-Length")) > MOST * 3) throw refuse(413, "size", "Too much at once.");
          const text = await request.text();
          if (text.length > MOST) throw refuse(413, "size", "Too much at once.");
          let b = null;
          try { b = JSON.parse(text); } catch (e) { /* refused below */ }
          if (!b || typeof b !== "object" || Array.isArray(b)) throw refuse(400, "json", "A JSON body is required.");
          return b;
        },
        later: (p) => { if (ctx.waitUntil) ctx.waitUntil(Promise.resolve(p).catch((e) => console.warn("later", url.pathname, e && e.message))); },
      });
      if (out instanceof Response) return out;
      return priced(Array.isArray(out) ? json(out[1], out[0]) : json(out));
    } catch (e) {
      if (e && Number.isInteger(e.status) && e.code) return priced(no(e.status, e.code, e.message)); // refuse(), and lib/gcal.js errors
      console.warn(url.pathname, e && e.message);
      return no(500, "server", "The database didn't answer. Try again.");
    }
  };
}
