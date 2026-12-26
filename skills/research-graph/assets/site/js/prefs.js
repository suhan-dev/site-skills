// Choices that follow a member to every device (functions/api/prefs.js → lib/prefs.js): how the research graph looks. They are kept in
// this browser too, so a page opens with them at once, and a choice made without a connection is sent with the next one.
//   import { fromServer } from "./prefs.js";
//   fetch("/api/prefs").then((r) => (r.ok ? r.json() : null)).then((d) => fromServer(d && d.prefs)).catch(() => fromServer(null));
// Until fromServer() has an answer nothing is sent: a page that is not signed in keeps its choices in this browser only.
// A change from the server fires "site:prefs" on window (js/graph.js draws again with it).
import { getPref, setPref } from "./theme.js";

const KEY = "site_prefs", URL_ = "/api/prefs";
let all = {}, on = false, later = 0, unsent = {};
try { all = JSON.parse(getPref(KEY) || "{}") || {}; } catch (e) { /* not readable: start again */ }

export const mine = (what) => all[what];

/** Remember a choice here and, a moment later, on the server. */
export function keep(what, value) {
  all = { ...all, [what]: value };
  setPref(KEY, JSON.stringify(all));
  unsent[what] = value;
  clearTimeout(later);
  later = setTimeout(send, 600);
}
function send() {
  if (!on || !Object.keys(unsent).length) return;
  const prefs = unsent;
  unsent = {};
  fetch(URL_, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prefs }), keepalive: true })
    .then((r) => { if (!r.ok) throw new Error(r.status); }).catch(() => { unsent = { ...prefs, ...unsent }; }); // with the next one
}
addEventListener("pagehide", () => { clearTimeout(later); send(); });

/** What the server has for this member (at the start), or null without a connection or a sign-in. A choice made meanwhile wins. */
export function fromServer(prefs) {
  on = !!prefs;
  if (!prefs) return;
  const had = JSON.stringify(all);
  all = { ...all, ...prefs, ...unsent };
  setPref(KEY, JSON.stringify(all));
  send();
  if (JSON.stringify(all) !== had) dispatchEvent(new Event("site:prefs"));
}
