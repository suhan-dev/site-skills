// GET /api/lately → { items: [{ kind, at, title, id, start, end, startTime, endTime }], failed }: what happened to the team's
// calendar and polls in the last seven days, newest first. Asked for when the bell's sheet opens. Behind the sign-in like
// every other API (functions/_middleware.js). The logic is in lib/lately.js.
import { json, fail, ApiError } from "../../lib/gcal.js";
import { lately } from "../../lib/lately.js";

export async function onRequestGet({ env, data }) {
  try {
    if (!data || !data.user || !data.user.member) throw new ApiError(401, "auth", "Please sign in again.");
    return json(await lately(env));
  } catch (e) {
    return fail(e);
  }
}
