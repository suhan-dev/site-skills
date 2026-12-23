// What a member has seen of the guide, and where they stopped. It is written in this browser at once and a moment later on the server
// (lib/guide.js), so that a second device goes on from there. What the server does not have yet waits here, also when the page is
// closed, and goes with the next change or the next opening.
//
//   r    chapters read to their end          at   { chapter: step } of those left open
//   web  app    the number of the newest feature seen on a computer and in the installed app; null: the guide was never shown there
//
// createGuideState({ member, had, api }) → { get, save, ready }
//   member   the signed-in member's id. "": nobody is known, everything stays on this page
//   had      true when an older version of the site has shown this member the guide already: then only new features come by themselves
//   ready    a promise, true once the server has answered. Without an answer no new feature is shown: it might be an old one
const KEY = (member) => "site_guide_v2_" + member;
const WAIT = 600;
const EMPTY = { r: [], at: {}, web: null, app: null };
const max = (a, b) => (a === null ? b : b === null ? a : Math.max(a, b));
const num = (v) => (Number.isInteger(v) ? v : null);

export function createGuideState({ member = "", had = false, api = "/api/guide" } = {}) {
  let page = null; // a browser that keeps nothing has it until the page closes
  let timer = 0, on = false;

  function read() {
    let v = page;
    if (member) try { v = JSON.parse(localStorage.getItem(KEY(member))) || page; } catch (e) { /* not readable */ }
    v = v || {};
    const s = { r: Array.isArray(v.r) ? v.r : [], at: v.at && typeof v.at === "object" ? v.at : {}, web: num(v.web), app: num(v.app), wait: !!v.wait };
    return had ? { ...s, web: max(s.web, 0), app: max(s.app, 0) } : s;
  }
  function write(v) {
    page = v;
    if (member) try { localStorage.setItem(KEY(member), JSON.stringify(v)); } catch (e) { /* works without saving */ }
  }
  const open = ({ r, at, web, app }) => ({ r, at, web, app });

  function save(patch) {
    write({ ...read(), ...patch, wait: true });
    clearTimeout(timer);
    timer = setTimeout(send, WAIT);
  }
  function send() {
    clearTimeout(timer);
    const s = read();
    if (!on || !s.wait) return;
    const sent = JSON.stringify(open(s));
    fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ member, state: open(s) }), keepalive: true })
      .then(async (res) => {
        if (!res.ok) return; // it still waits, and goes with the next change or opening
        const now = read(), a = await res.json();
        if (JSON.stringify(open(now)) === sent) write({ ...join(now, a.state, now.at), wait: false }); // changed again meanwhile: that goes with the next one
      }).catch(() => { /* with the next opening */ });
  }
  /** Two devices together: what one has seen stays seen. */
  const join = (a, b, at) => ({ r: [...new Set([...a.r, ...(b.r || [])])], at, web: max(a.web, num(b.web)), app: max(a.app, num(b.app)) });

  const ready = !member ? Promise.resolve(false) : fetch(api).then((res) => (res.ok ? res.json() : null)).then((a) => {
    if (!a || a.member !== member || !a.state) return false; // somebody else is signed in by now, or no answer
    on = true;
    const s = read();
    write({ ...join(s, a.state, s.wait ? s.at : a.state.at || {}), wait: s.wait });
    send();
    return true;
  }).catch(() => false);
  addEventListener("pagehide", send);

  return { get: () => ({ ...EMPTY, ...open(read()) }), save, ready };
}
