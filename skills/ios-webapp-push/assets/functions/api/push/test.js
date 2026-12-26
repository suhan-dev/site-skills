// The test notification (lib/push-test.js). Behind the sign-in and the same-origin check like every other API
// (functions/_middleware.js). The devices and the results are in GET /api/push?state.
// POST /api/push/test { send: list } → send to the devices of that list now, then the new state (the admin member only, anyone else 403)
//                                      409 the devices changed or there are none · 429 less than a minute after the last one
// POST /api/push/test { opened: n }  → { ok } pressed on a member's own device (push.testOpened); n: the number of the delivery
import { json, fail, ApiError } from "../../../lib/gcal.js";
import { ADMIN, hasStore, pushState } from "../../../lib/push.js";
import { sendTest, testOpened } from "../../../lib/push-test.js";

const WHY = {
  changed: [409, "The devices changed. Check the list again."],
  none: [409, "No device has notifications on."],
  wait: [429, "Wait a minute before sending again."],
};

export async function onRequestPost({ request, env, data }) {
  try {
    const who = data && data.user && data.user.member;
    if (!who) throw new ApiError(401, "auth", "Please sign in again.");
    if (!hasStore(env)) throw new ApiError(503, "push-off", "Notifications aren't set up on the server yet.");
    if ((request.headers.get("Content-Type") || "").split(";")[0].trim() !== "application/json") throw new ApiError(415, "json", "Send JSON.");
    const b = await request.json().catch(() => null);
    if (b && typeof b.opened === "string") return json({ ok: await testOpened(env, who, b.opened) });
    if (who !== ADMIN) throw new ApiError(403, "forbidden", "Not for this account.");
    if (!b || typeof b.send !== "string") throw new ApiError(400, "json", "Send { send: list }.");
    const no = await sendTest(env, b.send);
    if (no) throw new ApiError(WHY[no][0], no, WHY[no][1]);
    return json(await pushState(env));
  } catch (e) {
    return fail(e);
  }
}
