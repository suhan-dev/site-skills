// GET /api/chat-live  (Upgrade: websocket) → 101: the page's live line (lib/chat-live.js, tools/live/worker.js, site/js/chat-live.js)
// Behind the sign-in like every API: the member is the signed-in one (context.data.user), never what the page says. A browser
// sends the cookie with a socket opened from any site and does not stop it, so the Origin has to be this site's.
import { hasLine, openLine } from "../../lib/chat-live.js";

const err = (status, error, message) => new Response(JSON.stringify({ error, message }), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

export async function onRequestGet({ request, env, data }) {
  const user = data && data.user;
  if (!user || !user.member) return err(401, "auth", "Please sign in again.");
  if (request.headers.get("Origin") !== new URL(request.url).origin) return err(403, "origin", "Only from this site.");
  if ((request.headers.get("Upgrade") || "").toLowerCase() !== "websocket") return err(426, "upgrade", "A WebSocket is required.");
  if (!hasLine(env)) return err(503, "live", "No live line.");
  try {
    return await openLine(env, user.member);
  } catch (e) {
    console.warn("live", e && e.message);
    return err(503, "live", "The live line didn't answer.");
  }
}
