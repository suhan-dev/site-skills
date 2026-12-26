// The choices that follow a member to every device (site/js/prefs.js asks and sends). Storage: lib/prefs.js. The frame (sign-in,
// errors): lib/api.js (cloudflare-free-plan).
//   GET   /api/prefs           → { me, prefs: { map: { by, lay } } }      only what the member has chosen
//   POST  /api/prefs           { prefs: { map: { by, lay } } } → { me, kept }
// Everybody changes only their own: the member is always the signed-in one. In the first site these went with /api/me (the sign-in
// answer); a site whose /api/me already answers can hand them out there instead and leave this file away.
import { memberApi, refuse } from "../../lib/api.js";
import { prefsFor, keepPrefs } from "../../lib/prefs.js";

export const onRequest = memberApi({
  GET: async ({ env, me }) => ({ me, prefs: await prefsFor(env, me) }),
  POST: async ({ env, me, body }) => {
    const kept = await keepPrefs(env, me, (await body()).prefs);
    if (!kept) throw refuse(400, "prefs", "Nothing in it is a choice that is kept.");
    return { me, kept };
  },
});
