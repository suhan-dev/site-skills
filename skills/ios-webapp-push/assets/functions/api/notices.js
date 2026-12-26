// GET  /api/notices              → { notices: [{ id, title, body, url, until, read }], on: [member ids] }
//                                  the signed-in member's current team notices, newest first, and which members have
//                                  notifications on at least one device (the bell shows both)
// POST /api/notices { read: [ids] } → { read: [ids marked], notices } (ids that aren't the member's current notices are ignored)
// Behind the sign-in like every other API (functions/_middleware.js). The list is site/data/notices.json; the logic is in
// lib/notices.js, the pushes in lib/push.js.
import { json, fail, ApiError } from "../../lib/gcal.js";
import { noticesFor, markRead } from "../../lib/notices.js";
import { pushReach, sendNotices } from "../../lib/push.js";

function member(data) {
  const u = data && data.user;
  if (!u || !u.member) throw new ApiError(401, "auth", "Please sign in again.");
  return u.member;
}

export async function onRequestGet({ env, data, waitUntil }) {
  try {
    const me = member(data);
    // the first visit after a deploy sends a new notice at once; the minute tick would find it within a minute anyway
    if (env.DB && waitUntil) waitUntil(sendNotices(env).catch((e) => console.warn("notices", e && e.message)));
    const [notices, on] = await Promise.all([noticesFor(env, me), env.DB ? pushReach(env) : []]);
    return json({ notices, on });
  } catch (e) {
    return fail(e);
  }
}

export async function onRequestPost({ request, env, data }) {
  try {
    const me = member(data);
    if (!env.DB) throw new ApiError(503, "db", "No database.");
    if ((request.headers.get("Content-Type") || "").split(";")[0].trim() !== "application/json") throw new ApiError(415, "json", "Send JSON.");
    const b = await request.json().catch(() => null);
    const ids = b && Array.isArray(b.read) ? b.read.filter((x) => typeof x === "string").slice(0, 50) : null;
    if (!ids) throw new ApiError(400, "json", "Send { read: [ids] }.");
    const read = await markRead(env, me, ids);
    return json({ read, notices: await noticesFor(env, me) });
  } catch (e) {
    return fail(e);
  }
}
