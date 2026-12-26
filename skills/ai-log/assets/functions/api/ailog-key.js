// The signed-in member's upload keys for automatic uploads (functions/api/ailog.js). D1 keeps only their SHA-256.
//   GET    /api/ailog-key                        → { keys: [{ id, name, scope, made, used }] }
//   POST   /api/ailog-key { name, kinds: [...] } → { key }   the only time it leaves the server; the page puts it on the clipboard
//   DELETE /api/ailog-key?id=ID                  → { deleted: ID }   the key stops at once
// kinds: what the key may add, of lib/conversations.js SCOPES; unknown kinds are dropped, none means "ailog".
import { memberApi, refuse } from "../../lib/api.js";
import { listKeys, makeKey, dropKey, MAX_KEYS } from "../../lib/conversations.js";

export const onRequest = memberApi({
  GET: async ({ env, me }) => ({ keys: await listKeys(env, me) }),
  async POST({ env, me, body }) {
    const b = await body();
    const key = await makeKey(env, me, b.name, b.kinds);
    if (!key) throw refuse(409, "full", `You already have ${MAX_KEYS} keys. Delete one first.`);
    return { key };
  },
  async DELETE({ env, me, url }) {
    const id = url.searchParams.get("id") || "";
    if (!(await dropKey(env, me, id))) throw refuse(404, "none", "No such key.");
    return { deleted: id };
  },
});
