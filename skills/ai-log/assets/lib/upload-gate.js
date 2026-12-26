// The one way past the sign-in without a browser: a member's upload key, for the addresses that take records from a
// script (tools/ailog_push.mjs). Called first thing in functions/_middleware.js (google-signin-team-gate), right after
// the public files:
//
//   import { uploadGate } from "../lib/upload-gate.js";
//   …
//   if (PUBLIC.has(path) || PUBLIC_ICON.test(path)) return secure(await next());
//   const up = await uploadGate(ctx);
//   if (up) return secure(up);
//
// Each address takes one kind of record (a key's `scope`, lib/conversations.js SCOPES), and only POST. The key's member
// reaches the function as context.data.upload; context.data.user stays unset, so no function that reads the signed-in
// member can be opened with a key. Any other method, a missing key, a wrong one or one for another kind: 401.
// Not a file in functions/: every file there is an address of the site.
import { keyMember } from "./conversations.js";

export const UPLOAD = { "/api/ailog": "ailog" }; // a site that sends other records with the same keys adds their address and kind here

/** null when the request is not for an upload address; otherwise the answer: the function's, or 401. */
export async function uploadGate(ctx) {
  const path = new URL(ctx.request.url).pathname;
  if (!Object.hasOwn(UPLOAD, path)) return null;
  const member = ctx.request.method === "POST" ? await keyMember(ctx.env, ctx.request, UPLOAD[path]).catch(() => "") : "";
  if (!member) return new Response(JSON.stringify({ error: "key", message: "No valid upload key." }), { status: 401, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  ctx.data = { upload: member };
  return ctx.next();
}
