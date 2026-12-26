// GET    /api/push               { publicKey, ready } — ready: the server can send (the D1 database DB is bound)
// POST   /api/push               { endpoint, keys, notifyNew?, notifyBefore?, notifyTeam?, notifyChat?, notifyLog?, lang?, who?, key?, old? } → save this
//                                 device and its settings; lang: "ko" or "en", what its notifications are written in; key: the VAPID public key it was registered with, old: the address it replaces
//                                 (with Google sign-in `who` is the signed-in member, not the body's)
// POST   /api/push?read          { endpoint, keys, lang? } → { registered, the switches, keyed, gone } (lib/push.js subState); only the
//                                 language is kept, when it is another than before
// POST   /api/push?try           { try, step, error, detail, app, auto, ms } → { kept }: how far turning on got (lib/push.js keepTry)
// POST   /api/push?got           { n } → { kept }: delivery n was shown on the member's device just now (site/sw.js)
// GET    /api/push?state         { list, devices, gone, tries, sent } for the admin member (lib/push.js ADMIN) only, anyone else 403 (pushState)
// DELETE /api/push               { endpoint } → forget this device
// Behind the sign-in like every other API (functions/_middleware.js). Logic: lib/push.js.
import { json, fail, ApiError } from "../../../lib/gcal.js";
import { ADMIN, hasStore, publicKey, subFrom, saveSub, readSub, subState, keepLang, deleteSub, pushHostOk, keepTry, keepArrival, pushState } from "../../../lib/push.js";

async function body(request) {
  if ((request.headers.get("Content-Type") || "").split(";")[0].trim() !== "application/json") throw new ApiError(415, "json", "Send JSON.");
  const b = await request.json().catch(() => null);
  if (!b || typeof b !== "object") throw new ApiError(400, "json", "A JSON body is required.");
  return b;
}
function store(env) {
  if (!hasStore(env)) throw new ApiError(503, "push-off", "Notifications aren't set up on the server yet.");
}

export async function onRequestGet({ request, env, data }) {
  try {
    if (request && new URL(request.url).searchParams.has("state")) {
      store(env);
      if (!data || !data.user || data.user.member !== ADMIN) throw new ApiError(403, "forbidden", "Not for this account.");
      return json(await pushState(env));
    }
    return json({ ready: hasStore(env), publicKey: hasStore(env) ? await publicKey(env) : null });
  } catch (e) {
    return fail(e);
  }
}

export async function onRequestPost({ request, env, data }) {
  try {
    store(env);
    const b = await body(request);
    // signed in with Google: the device belongs to that member, whatever the page says (lib/auth.js)
    if (data && data.user) b.who = data.user.member;
    if (new URL(request.url).searchParams.has("try")) return json({ kept: await keepTry(env, b.who, b, request.headers.get("User-Agent")) });
    if (new URL(request.url).searchParams.has("got")) return json({ kept: await keepArrival(env, b.who, b.n) });
    const sub = subFrom(b);
    if (!sub) throw new ApiError(400, "push-sub", "Not a push subscription from a supported browser.");
    if (new URL(request.url).searchParams.has("read")) {
      await keepLang(env, sub, b.lang);
      return json({ ...(await readSub(env, sub)), ...(await subState(env, sub)) });
    }
    return json(await saveSub(env, sub, b));
  } catch (e) {
    return fail(e);
  }
}

export async function onRequestDelete({ request, env }) {
  try {
    store(env);
    const b = await body(request);
    if (!pushHostOk(b.endpoint)) throw new ApiError(400, "push-sub", "Unknown endpoint.");
    await deleteSub(env, b.endpoint);
    return json({ deleted: true });
  } catch (e) {
    return fail(e);
  }
}
