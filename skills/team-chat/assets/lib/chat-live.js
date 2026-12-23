// The live line: what the site's functions say to the Worker in tools/live/, which holds a WebSocket for every open page.
// It is an extra. Without the binding LIVE, or when the Worker does not answer (its free requests of the day are used up), the
// pages ask for news as before (site/js/chat.js), and D1 stays the only place where a message is kept.
const PATIENCE = 2500; // ms

export const hasLine = (env) => !!(env && env.LIVE);
const room = (env) => env.LIVE.get(env.LIVE.idFromName("team")); // made where the first request comes from

/** The answer that opens a page's socket. member: the signed-in one. */
export const openLine = (env, member) => room(env).fetch("https://live/open", { headers: { Upgrade: "websocket", "X-Member": member } });

/** Tell every open page what changed in the chat: { messages: [Msg | Gone], rev }. After the answer (waitUntil). Never throws. */
export async function tell(env, chat) {
  if (!hasLine(env)) return;
  let late;
  try {
    const said = room(env).fetch("https://live/tell", { method: "POST", body: JSON.stringify({ chat }) }).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); });
    await Promise.race([said, new Promise((_, no) => { late = setTimeout(() => no(new Error("no answer")), PATIENCE); })]);
  } catch (e) {
    console.warn("live", e && e.message);
  } finally {
    clearTimeout(late);
  }
}
