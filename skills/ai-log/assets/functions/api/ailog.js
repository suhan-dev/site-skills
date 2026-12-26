// Automatic uploads to the AI log (tools/ailog_push.mjs).
//   POST /api/ailog   Authorization: Bearer <upload key>   <part of a conversation>   → { item: { id, count }, changed }
// The gate (lib/upload-gate.js, called in functions/_middleware.js) lets only this address through with an upload key and
// names its member as context.data.upload. The key can add to that member's own conversations and correct them. It
// cannot read, delete or take messages away.
import { json } from "../../lib/api.js";
import { MAX_CHARS, WHY, readConversation, save } from "../../lib/conversations.js";

const why = (e) => json({ error: e, message: WHY[e][1] }, WHY[e][0]);

export async function onRequestPost({ request, env, data }) {
  const member = data && data.upload;
  if (!member) return json({ error: "auth", message: "No upload key." }, 401);
  if (Number(request.headers.get("Content-Length")) > 4 * MAX_CHARS) return why("size");
  try {
    const c = readConversation(await request.text(), member);
    const r = c.error ? c : await save(env, c, { auto: true });
    return r.error ? why(r.error) : json({ item: { id: r.item.id, count: r.item.count }, changed: r.changed });
  } catch (e) {
    console.warn("ailog", e && e.message);
    return json({ error: "server", message: "The database didn't answer. Try again." }, 500);
  }
}
