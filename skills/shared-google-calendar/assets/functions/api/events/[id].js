// GET    /api/events/:id
// PATCH  /api/events/:id   {…the event's fields}   (on a recurring event, only this occurrence changes)
// DELETE /api/events/:id
// With notifications on the site (lib/news.js) the others hear of a new title, day or time, and of a deleted event.
import { json, fail, requireConfigured, gcal, calPath, fromGoogle, toGoogle, ApiError } from "../../../lib/gcal.js";
import { on, notifyChanged } from "../../../lib/news.js";
import { whoFrom } from "./index.js";

function eventPath(env, params) {
  const id = String(params.id || "");
  if (!/^[A-Za-z0-9_\-]{1,1024}$/.test(id)) throw new ApiError(400, "id", "Invalid event id.");
  return calPath(env, "/events/" + encodeURIComponent(id));
}

export async function onRequestGet({ env, params }) {
  try {
    requireConfigured(env);
    return json({ event: fromGoogle(await gcal(env, eventPath(env, params))) });
  } catch (e) {
    return fail(e);
  }
}

// the event as it was, for the others; without notifications nobody needs it. A change never fails for this
const before = (env, path) => (on && env.DB ? gcal(env, path).catch(() => null) : null);
const tell = (env, was, is, by, waitUntil) => { if (was) waitUntil(notifyChanged(env, was, is, by).catch((e) => console.warn("news", e && e.message))); };

async function update({ request, env, params, data, waitUntil }) {
  try {
    requireConfigured(env);
    const b = await request.json().catch(() => null);
    if (!b) throw new ApiError(400, "json", "A JSON body is required.");
    const by = whoFrom(data, b), path = eventPath(env, params), body = JSON.stringify(toGoogle(b, { patch: true, who: by }));
    const was = await before(env, path);
    const ev = await gcal(env, path, { method: "PATCH", body });
    tell(env, was, ev, by, waitUntil);
    return json({ event: fromGoogle(ev) });
  } catch (e) {
    return fail(e);
  }
}
export const onRequestPatch = update;
export const onRequestPut = update;

export async function onRequestDelete({ env, params, data, waitUntil }) {
  try {
    requireConfigured(env);
    const path = eventPath(env, params), was = await before(env, path);
    await gcal(env, path, { method: "DELETE" });
    if (was && was.status !== "cancelled") tell(env, was, null, (data && data.user && data.user.member) || "", waitUntil);
    return json({ deleted: params.id });
  } catch (e) {
    if (e.google === 410) return json({ deleted: params.id }); // already deleted: the same result
    return fail(e);
  }
}
