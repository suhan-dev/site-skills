// What is looked at comes first. A tab's code, styles and data come when the tab is opened (or the pointer reaches its name), never
// all tabs at once; the chat, the bell and the guide follow once the open page stands. index.html names the styles of the other tabs
// with media="not all": the browser fetches them last, and nothing waits for them.
//
//   import { later, part, pressed, follow } from "./later.js";
//   const refs = later({ styles: ["papers"], open: () => active === "refs", pane: () => $("#pane-refs"),
//     make: async () => (await import("./refs.js")).createRefs({ team }) });
//   refs.show("papers")                        // opens it: the code comes now, unless it is here · refs.warm() on the way to its name
//   const chat = part(async () => (await import("./chat.js")).createChat({ team }));
//   pressed("#chat-btn", chat);                // a press before it is there is carried out when it is
//   follow(cal.load(), [chat, bell]);          // the open page first, then these, one after the other
//
// It stands beside load.js (team-site-design-system) and fresh.js (team-site-setup).
import { notLoaded } from "./load.js";
import { renew } from "./fresh.js";

/** The styles of a tab, in their place among the others: fetched already or not, they count from now on. → null when they are
 *  there, else a promise: a tab that is drawn without its styles jumps when they come. */
export function look(name, root = document) {
  const l = root.querySelector(`link[rel="stylesheet"][href*="/${name}.css"]`);
  if (!l || l.media !== "not all") return null;
  const there = !!l.sheet;
  l.media = "all"; // from here on the browser fetches it like any other, whatever it did with it before
  return there ? null : new Promise((ok) => { l.onload = l.onerror = () => ok(); setTimeout(ok, 5000); }); // never longer: a tab without its styles is better than none
}

/** { get, warm, show } of a tab. make: imports the code and creates it (what it gives has show(), and warm() if there is something to
 *  fetch ahead) · styles: the files in site/css that it needs · open: is it still the open tab? · pane: where a failed load says so */
export function later({ make, styles = [], open = () => true, pane = null }) {
  let made = null, turn = 0, bad = null; // bad: the line that says it could not be loaded
  const get = () => made || (made = Promise.all([make(), ...styles.map((s) => look(s))]).then(([x]) => x, (e) => { made = null; throw e; }));
  const failed = (again) => {
    const el = pane && pane();
    if (!el) return;
    if (!bad) { bad = document.createElement("div"); bad.className = "tab-fail"; el.append(bad); }
    notLoaded(bad, again);
  };
  function show(...args) {
    const mine = ++turn, here = () => mine === turn && open(); // the last address counts, and only while its tab is open
    return get().then((x) => { if (bad) { bad.remove(); bad = null; } return here() ? x.show(...args) : null; },
      async (e) => {
        console.warn("this tab could not be loaded:", e); // a mistake in its code ends here too: say which
        if (!(await renew()) && here()) failed(() => show(...args)); // the page may be older than the site by now
      });
  }
  return { get, show, warm: () => { get().then((x) => x.warm && x.warm()).catch(() => { /* asked for again when it is opened */ }); } };
}

/** Something that every page has and nobody needs at first (the chat, the bell, the guide). const chat = part(async () => …): chat()
 *  loads it once and gives a promise of it; chat.now is the part itself, null until it is there. One that did not come is asked for
 *  again the next time. */
export function part(load) {
  let p = null;
  const get = () => p || (p = load().then((x) => (get.now = x), (e) => { p = null; throw e; }));
  get.now = null;
  return get;
}

/** A press on a button whose part is not there yet is not lost: the part is loaded now, and the press comes after it. The button is
 *  looked up again then, because the part may have drawn it anew. */
export function pressed(q, get) {
  addEventListener("click", (e) => {
    const b = !get.now && e.target.closest && e.target.closest(q);
    if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    get().then(() => (b.isConnected ? b : document.querySelector(q)).click(), renew); // no connection: with the next press
  }, true);
}

/** A moment in which the browser has nothing else to do. */
export const idle = () => new Promise((go) => ("requestIdleCallback" in window ? requestIdleCallback(() => go(), { timeout: 800 }) : setTimeout(go, 100)));

/** The rest, once the open page stands. shown: a promise of the open page; it is waited for `most` ms at the longest, so that
 *  something that doesn't answer holds nothing up · next: functions, called one after the other, each in an idle moment. A promise
 *  that one gives is waited for; one that fails is asked for again when it is needed. */
export function follow(shown, next, most = 2500) {
  const stands = Promise.race([Promise.resolve(shown).catch(() => {}), new Promise((ok) => setTimeout(ok, most))]);
  return stands.then(async () => {
    for (const f of next) { await idle(); try { await f(); } catch (e) { /* asked for again when it is needed */ } }
  });
}
