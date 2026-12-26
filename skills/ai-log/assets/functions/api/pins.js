// Pins of the AI log tab (js/ailog.js): the conversations the signed-in member keeps on top of the list.
//   PUT    /api/pins?conv=<member>/<id>   pin it      → { pins: ["<member>/<id>", …] } in the order they were pinned
//   DELETE /api/pins?conv=<member>/<id>   unpin it    → { pins }
// GET /api/conversations gives the same `pins` with the list, so another device shows a change at its next look.
// Storage: lib/conversations.js. The pins are always the signed-in member's own (lib/api.js).
import { memberApi, refuse } from "../../lib/api.js";
import { MAX_PINS, setPin } from "../../lib/conversations.js";

async function pin({ env, me, url, ctx }) {
  const conv = url.searchParams.get("conv") || "";
  if (!/^[a-z0-9_-]{1,32}\/[a-z0-9._-]{1,80}$/.test(conv)) throw refuse(400, "conv", "Which conversation?");
  const r = await setPin(env, me, conv, ctx.request.method === "PUT");
  if (r.error === "none") throw refuse(404, "none", "No such conversation.");
  if (r.error) throw refuse(409, r.error, `At most ${MAX_PINS} pins.`);
  return { pins: r };
}
export const onRequest = memberApi({ PUT: pin, DELETE: pin });
