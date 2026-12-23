// What the signed-in member has seen of the site guide (site/js/guide-state.js). Storage: lib/guide.js. The frame (sign-in, errors): lib/api.js.
//   GET   /api/guide                       → { member, state }
//   POST  /api/guide { member, state }     → { member, state } as it is kept now, joined with what other devices sent
// `member` says whose browser it is, so that one's state never becomes another's after a change of account.
import { memberApi, refuse } from "../../lib/api.js";
import { guideFor, keepGuide } from "../../lib/guide.js";

export const onRequest = memberApi({
  GET: async ({ env, me }) => ({ member: me, state: await guideFor(env, me) }),
  POST: async ({ env, me, body }) => {
    const b = await body();
    if (b.member !== me) throw refuse(409, "member", "Another member is signed in.");
    const state = await keepGuide(env, me, b.state);
    if (!state) throw refuse(400, "state", "Not a state of the guide.");
    return { member: me, state };
  },
});
