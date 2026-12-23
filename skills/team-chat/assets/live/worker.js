// The live line: one Durable Object holds a WebSocket for every open page and hands a new chat message to all of them at once.
// It is an extra. Without it the chat asks for news every few seconds (site/js/chat.js), and D1 is the only store in both cases.
// Bound to the Pages project as LIVE; nothing else can reach it (no address of its own).
//   GET  /open   header X-Member     → 101, the page's socket. functions/api/chat-live.js has checked who it is
//   POST /tell   news                → { sent }    every page gets it as it is
// A page only says "ping", which is answered with "pong" without waking the object. Nothing a page says goes to another page:
// messages are written through POST /api/messages.
//
// The sockets hibernate: while nothing is said the object is out of memory and costs nothing. So it keeps nothing in memory, and
// who a socket belongs to is kept with the socket.
const OLD = 3600_000; // after an hour a page has to come in through the sign-in again: somebody who left the team hears no longer
const MANY = 20; // sockets a member may hold; the oldest goes first
const AGAIN = 4001; // closed only to be opened again

export class Live {
  constructor(ctx) {
    this.ctx = ctx;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === "/open") return this.open(request.headers.get("X-Member") || "");
    if (path === "/tell" && request.method === "POST") return Response.json(this.tell(await request.text()));
    return new Response(null, { status: 404 });
  }

  open(member) {
    if (!member) return new Response(null, { status: 400 });
    const mine = this.ctx.getWebSockets(member);
    if (mine.length >= MANY) {
      mine.sort((a, b) => since(a) - since(b)).slice(0, mine.length - MANY + 1).forEach((ws) => shut(ws, 1000, "too many"));
    }
    const [page, here] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(here, [member]);
    here.serializeAttachment({ at: Date.now() });
    return new Response(null, { status: 101, webSocket: page });
  }

  tell(news) {
    let sent = 0;
    for (const ws of this.ctx.getWebSockets()) {
      try { ws.send(news); sent++; } catch (e) { continue; } // closing
      if (Date.now() - since(ws) > OLD) shut(ws, AGAIN, "again");
    }
    return { sent };
  }

  webSocketMessage() {} // a page has nothing to say here
  webSocketClose(ws) { shut(ws, 1000, ""); }
  webSocketError(ws) { shut(ws, 1000, ""); }
}

const since = (ws) => (ws.deserializeAttachment() || { at: 0 }).at;
function shut(ws, code, why) { try { ws.close(code, why); } catch (e) { /* closed already */ } }

export default { fetch: () => new Response(null, { status: 404 }) }; // no address of its own
