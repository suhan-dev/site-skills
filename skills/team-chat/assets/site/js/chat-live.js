// The live line: one WebSocket to /api/chat-live, over which the server says what is new in the chat the moment it is there
// (tools/live/worker.js). It only listens. While it is up chat.js asks for news rarely; when it is not (no line on the server, no
// network, a proxy that breaks sockets) the chat asks as often as before.
const PING = 25_000; // often enough that nothing on the way closes a quiet line; answered without waking the server
const PONG = 10_000; // no answer to a ping for this long: the line is dead, whatever the browser thinks
const WAKE = 3000; // the same, for a page that was just brought back
const OPEN = 8000; // opening may take this long
const AGAIN = 4001; // the server closed the line only to have it opened again (tools/live/worker.js)
const PHONE = matchMedia("(pointer: coarse)").matches;

/** onChat({ messages, rev }): news. onUp(up): the line came up, or went. It opens with want(true), once the server has said there is one. */
export function createLine({ onChat, onUp = () => {} }) {
  let ws = null, wanted = false, isUp = false, tries = 0, again = 0, beat = 0, late = 0, since = 0;
  const setUp = (v) => { if (v !== isUp) { isUp = v; onUp(v); } };

  function connect() {
    clearTimeout(again);
    if (!wanted || ws || (PHONE && document.hidden)) return;
    let s;
    try { s = new WebSocket(location.origin.replace(/^http/, "ws") + "/api/chat-live"); } catch (e) { return retry(); }
    ws = s;
    late = setTimeout(() => drop(s), OPEN);
    s.onopen = () => {
      clearTimeout(late);
      since = Date.now();
      beat = setInterval(() => ping(PONG), PING);
      setUp(true);
    };
    s.onmessage = (e) => {
      clearTimeout(late); // anything said is a sign of life
      if (e.data === "pong") return;
      let d;
      try { d = JSON.parse(e.data); } catch (x) { return; }
      if (d.chat) onChat(d.chat);
    };
    s.onclose = (e) => drop(s, e.code);
  }
  function ping(wait) {
    const s = ws;
    if (!s || s.readyState !== 1) return;
    clearTimeout(late);
    late = setTimeout(() => drop(s), wait);
    try { s.send("ping"); } catch (e) { drop(s); }
  }
  function drop(s, code) {
    if (s !== ws) return;
    ws = null;
    clearTimeout(late);
    clearInterval(beat);
    s.onopen = s.onmessage = s.onclose = null;
    try { s.close(); } catch (e) { /* never opened */ }
    if (code === AGAIN || (since && Date.now() - since > 60_000)) tries = 0;
    since = 0;
    setUp(false);
    if (code === AGAIN) connect(); else retry();
  }
  // 1 s, 2 s, 4 s … a minute, each a little different, so that not all pages come back at once after a deploy
  function retry() {
    clearTimeout(again);
    if (wanted) again = setTimeout(connect, Math.min(60_000, 1000 * 2 ** tries++) * (0.6 + Math.random() * 0.4));
  }
  function wake() {
    if (ws) return ping(WAKE);
    tries = 0;
    connect();
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) wake();
    else if (PHONE && ws) { // an app in the background hears nothing: let the line go
      drop(ws);
      clearTimeout(again);
    }
  });
  addEventListener("online", wake);

  return {
    up: () => isUp,
    want(v) {
      if (v === wanted) return;
      wanted = v;
      if (v) connect(); else if (ws) drop(ws);
    },
  };
}
