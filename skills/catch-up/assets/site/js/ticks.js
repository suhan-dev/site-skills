// The ticks of Catch up: what each member has read, and where everybody is. A tick is never lost and costs next to nothing.
//   here first   a tick is written in this browser at once (localStorage) and the page shows it. What the server does not have yet waits
//                in a queue there, also when the page is closed, and is sent with the next opening
//   in batches   2 s after the last tick everything waiting goes out in one request; when the page is hidden or closed, at once. No answer:
//                again after 5 s, 30 s and 5 min, then with the next tick, opening, connection or return
//   the later    of two changes stays, by the time of the change (lib/catchup.js). The server's clock counts. Of two answers the one
//                that was asked for later: an earlier one that arrives after it changes nothing
//   lost there   when an answer holds everything and mine are not in it, the database was put back: this browser sends its own again.
//                My own number in an answer is lower than it was: the same, and the next question is for everything
//   others       while Catch up is in view the page asks every 30 s "anything new since N?", and at once on a return. The answer is empty
//                unless somebody ticked something. No answer: again after 5 s, 30 s, then every 5 min, and at once when the connection is back
// A row is [ms, version]; version 0 = not read after all (kept, so that an older tick of another device does not win).
// Nothing is drawn here. tools/test-catchup.mjs runs several of these at once, each with a made-up browser, clock and connection.
const PREFIX = "site_ticks_"; // one key in localStorage for each member; two sites on one address need two words
const WAIT = 2000, AGAIN = [5e3, 3e4, 3e5], MOST = 200, API = "/api/catchup";
export const EVERY = 30_000, BACK = 2_000; // a return tells of itself in up to three ways: one question is enough
export const keyFor = (account) => PREFIX + account;

/** Does this browser hold ticks that the server does not have? For a site that loads Catch up only when it is opened. */
export function ticksWait(account) {
  try { const v = JSON.parse(localStorage.getItem(keyFor(account)) || "null"); return !!(v && v.q && Object.keys(v.q).length); } catch (e) { return false; }
}

// inView: is Catch up on the screen? onChange: somebody's ticks or place changed. onState: status() is another
export function createTicks({ account, inView = () => true, onChange = () => {}, onState = () => {} }) {
  const KEY = keyFor(account);
  // read: everybody's, as the server last said; q: mine that wait; since: the server's number of that answer; places: { member: [item, heading, ms] };
  // issued: when the newest answer that was taken had been asked for; own: my number in it; at, moved: my own place, and that the server
  // does not have it yet
  let s = { read: {}, q: {}, since: 0, asked: 0, issued: 0, own: 0, skew: 0, places: {}, at: null, moved: false }, kept = true;
  let view = {}, seen = "", failed = false, tries = 0, timer = 0, busy = false, asking = null, said = "", ready = false, other = false, gone = ["", 0];
  let missed = 0, quiet = 0; // questions without an answer, and until when the page does not ask by itself

  /* ---------- this browser ---------- */
  function load() { // other windows write there too. Without localStorage the ticks live as long as the page
    if (kept) try { const v = JSON.parse(localStorage.getItem(KEY) || "null"); if (v && v.read && v.q) s = { ...s, ...v }; } catch (e) { /* not readable */ }
    return s;
  }
  function store() {
    try { localStorage.setItem(KEY, JSON.stringify(s)); kept = true; } catch (e) { kept = false; }
    look();
  }
  function look() {
    const all = { ...s.read, [account]: { ...s.read[account], ...s.q } };
    view = Object.fromEntries(Object.entries(all).map(([m, rows]) => [m, Object.fromEntries(Object.entries(rows).filter(([, v]) => v[1]))]));
    const now = JSON.stringify([view, s.places]);
    if (now !== seen) { seen = now; if (ready) onChange(); }
    state();
  }
  const waiting = () => Object.keys(s.q).length;
  // "": all is with the server, or on its way. here: only in this browser so far. none: only on this page
  const status = () => (waiting() && (failed || other || navigator.onLine === false) ? (kept ? "here" : "none") : "");
  function state() { const v = status(); if (v !== said) { said = v; if (ready) onState(v); } }
  /** My rows from the server; whole: all there are. Of two states of one item the later one counts. */
  function mine(rows, whole) {
    const had = s.read[account] || {}, own = whole ? { ...rows } : { ...had };
    for (const [id, v] of Object.entries(rows)) {
      if (!own[id] || v[0] >= own[id][0]) own[id] = v;
      if (s.q[id] && v[0] >= s.q[id][0]) delete s.q[id];
    }
    if (whole) for (const [id, v] of Object.entries(had)) if (!s.q[id] && !(rows[id] && rows[id][0] >= v[0])) s.q[id] = v; // the server lost it: once more
    s.read = { ...s.read, [account]: own };
  }

  /* ---------- the server ---------- */
  /** An answer. from: the number its question carried; issued: when that was sent. sent: the ticks that went with it. */
  function take(r, from, issued, sent = []) {
    load();
    // Two answers can overtake each other, above all with two windows: one from before the last one has nothing new, and what it says of a
    // member would be old. all: it holds everything there is, because nothing was known yet, or because the database knows less than the
    // question did: it was put back to an earlier state. Then what it has lost of mine goes to it once more (mine)
    const late = issued < s.issued && s.issued - issued < 6e4 && r.since < s.since, all = !from || r.since < from;
    const d = r.now - Date.now();
    s.skew = Math.abs(d) > 2000 ? d : 0;
    for (const [id, at] of sent) if (s.q[id] && s.q[id][0] === at) delete s.q[id]; // not if it was changed meanwhile
    if (!late) {
      if (all) s.read = Object.fromEntries(Object.entries(s.read).filter(([m]) => m === account || r.read[m]));
      for (const [m, rows] of Object.entries(r.read)) if (m !== account) s.read = { ...s.read, [m]: rows };
      if (r.read[account] || all) mine(r.read[account] || {}, true);
      s.places = r.places || s.places;
      // put back, and somebody else has ticked since: the number has passed the one of the question again, only mine is lower
      const own = (r.at || {})[account] || 0;
      s.since = !all && !r.read[account] && own < s.own ? 0 : r.since;
      s.own = own;
      s.issued = issued;
    }
    if (r.got) mine(r.got, false);
    for (const id of r.refused || []) if (s.read[account]) delete s.read[account][id]; // an item that is not on the site any more
    s.asked = Date.now();
    store();
  }
  const over = () => (AbortSignal.timeout ? { signal: AbortSignal.timeout(2e4) } : {}); // a request that never ends must not hold the next one
  const ask1 = (url, opts = {}) => fetch(url, { credentials: "same-origin", ...opts }).then((x) => (x.ok ? x.json() : { status: x.status })).catch(() => ({ status: 0 }));
  function later(ms) { clearTimeout(timer); timer = setTimeout(send, ms); }
  async function send(leaving) {
    clearTimeout(timer);
    timer = 0;
    load();
    const ids = Object.keys(s.q).slice(0, MOST), sent = ids.map((id) => [id, ...s.q[id]]), at = s.moved ? s.at : null, from = s.since, issued = Date.now();
    if (other || (!ids.length && !at) || (busy && leaving !== true)) return;
    const body = JSON.stringify({ member: account, since: from, ticks: sent, ...(at ? { place: at } : {}) });
    if (leaving === true) { if (gone[0] === body && Date.now() - gone[1] < 2000) return; gone = [body, Date.now()]; } // hidden, then closed: once
    // a page being closed: only a keepalive request (or a beacon, which gives no answer: it is sent again next time) gets out
    if (leaving === true && !("keepalive" in Request.prototype)) { try { navigator.sendBeacon(API, new Blob([body], { type: "application/json" })); } catch (e) { /* next time */ } return; }
    busy = true;
    const r = await ask1(API, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true, ...over() });
    busy = false;
    if (r.read) {
      load();
      if (at && s.at && s.at[2] === at[2]) s.moved = false;
      failed = false; tries = missed = quiet = 0;
      take(r, from, issued, sent);
      if (waiting()) later(WAIT);
      return;
    }
    if (r.status === 409) other = true; // another member is signed in here now: these ticks stay in this browser for their own
    failed = true;
    if (r.status !== 401 && r.status !== 409 && tries < AGAIN.length) later(AGAIN[tries++]);
    look();
  }
  /** Asks what is new, unless a window of this browser did so less than `age` ms ago. */
  function ask(age = 0) {
    if (asking) return asking;
    if (other || Math.abs(Date.now() - load().asked) < age || (age && Date.now() < quiet)) return Promise.resolve();
    const from = s.since, issued = Date.now();
    asking = ask1(API + (from ? "?since=" + from : ""), { cache: "no-store", ...over() }).then((r) => {
      asking = null;
      if (!r.read) { quiet = Date.now() + AGAIN[Math.min(missed++, AGAIN.length - 1)]; return; }
      missed = quiet = 0;
      if (r.me !== account) { other = true; look(); return; }
      take(r, from, issued);
      if (waiting() && !timer && !busy) later(WAIT);
    });
    return asking;
  }

  load();
  failed = waiting() > 0; // left over from the last time
  look();
  ready = true; // the caller has its first state from all() and status(); from here on it is told about changes
  if (waiting()) later(WAIT);
  const away = () => send(true), back = () => { tries = 0; if (load() && waiting() && !busy) send(); if (inView()) ask(BACK); look(); };
  addEventListener("pagehide", away);
  document.addEventListener("visibilitychange", () => (document.hidden ? away() : back()));
  addEventListener("pageshow", back); // an app on the Home Screen does not always tell of its return in the same way
  addEventListener("focus", back);
  addEventListener("online", () => { missed = quiet = 0; back(); });
  addEventListener("offline", state);
  addEventListener("storage", (e) => { if (e.key === KEY && e.newValue) { load(); look(); } });
  setInterval(() => { if (!document.hidden && inView()) ask(EVERY - 2_500); }, 5_000);
  return {
    /** Everybody's ticks: { member: { item: [ms, version] } }, mine with those that still wait. */
    all: () => view,
    /** version: the one of the item that was read, or 0 = not read after all. */
    set(id, version) {
      load();
      const was = s.q[id] || (s.read[account] || {})[id];
      s.q[id] = [Math.max(Date.now() + s.skew, was ? was[0] + 1 : 0), version];
      tries = 0;
      store();
      later(WAIT);
    },
    /** Where I am: the item and the heading in it. Goes along with the next ticks, or when the page is left. */
    move(item, head = "") {
      load();
      if (s.at && s.at[0] === item && s.at[1] === head) return;
      s.at = [item, head, Date.now() + s.skew];
      s.moved = true;
      store();
    },
    /** [item, heading, ms] of a member, mine from this browser or another device, whichever is later; or null. */
    place(m = account) {
      const p = s.places[m] || null;
      return m === account && s.at && !(p && p[2] > s.at[2]) ? s.at : p;
    },
    /** My place from another device when it is later than the one of this browser, else null; taken over from then on. */
    elsewhere() {
      const p = s.places[account];
      if (!p || (s.at && p[2] <= s.at[2])) return null;
      load();
      s.at = p;
      s.moved = false;
      store();
      return p;
    },
    ask, status,
    /** Has the server ever answered in this browser? */
    known: () => s.asked > 0,
  };
}
