#!/usr/bin/env node
// What stands in a tab when its file did not come (load.js), and the button that copies a link (link.js), without a browser.
// Needs nothing but node 20.   node tools/test-load.mjs
let pass = 0, failed = 0;
const eq = (a, b, name) => { const ok = JSON.stringify(a) === JSON.stringify(b); ok ? pass++ : failed++; if (!ok) console.log(`✗ ${name}\n    got  ${JSON.stringify(a)}\n    want ${JSON.stringify(b)}`); };

/* ---------- stand-ins ---------- */
const win = new EventTarget();
for (const k of ["addEventListener", "removeEventListener", "dispatchEvent"]) globalThis[k] = win[k].bind(win);
globalThis.window = globalThis;
globalThis.localStorage = { getItem: () => null, setItem() {} };
let reloads = 0;
globalThis.location = { origin: "https://site.example", reload: () => { reloads++; } };
const page = new EventTarget(), html = { lang: "en", dataset: {}, setAttribute() {}, getAttribute: () => null };
globalThis.document = Object.assign(page, { documentElement: html, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null });
let answer = null, asked = [];
globalThis.fetch = async (url) => { asked.push(url); if (!answer) throw new TypeError("no connection"); return answer(); };
const times = () => asked.splice(0).length;
const later = (ms) => new Promise((r) => setTimeout(r, ms));
// a place in the page: what it holds is a string, and its one button
const place = (seen = true) => {
  const b = { on: null, disabled: false, addEventListener: (k, f) => { b.on = f; } }, e = { html: "", offsetParent: seen, isConnected: true, b, writes: 0 };
  Object.defineProperty(e, "innerHTML", { get: () => e.html, set: (v) => { e.html = v; e.writes++; } });
  Object.defineProperty(e, "firstElementChild", { get: () => (e.html ? {} : null) });
  e.querySelector = (q) => (!e.html.includes("no-load") ? null : /button/.test(q) ? b : {});
  return e;
};

const L = await import("../load.js");

/* ---------- a file that did not come ---------- */
const file = L.fileOf("/data/x.json", (d) => Array.isArray(d.weeks));
eq([await file(), times(), await file(), times()], [null, 1, null, 1], "no connection: null, and the next opening asks again");
answer = () => Response.json({ error: "down" }, { status: 503 });
eq(await file(), null, "an error is not the data");
answer = () => Response.json({ error: "auth" });
eq(await file(), null, "nor an answer without what is asked for");
answer = () => new Response("<!doctype html><title>Sign in</title>");
eq(await file(), null, "nor a sign-in page");
times();
answer = () => Response.json({ weeks: [1] });
eq([(await Promise.all([file(), file()])).map((d) => d.weeks), times()], [[[1], [1]], 1], "two that wait for it ask once");
answer = null;
eq([(await file()).weeks, times()], [[1], 0], "what is here stays here, also without a connection");

/* ---------- what is said, and the button ---------- */
const fresh = place(), full = place();
full.innerHTML = "the text";
L.waiting(fresh); L.waiting(full);
eq([/class="loading"/.test(fresh.html), full.html], [true, "the text"], "“Loading” stands only where nothing is yet");
const el = place(), far = place(false), log = [];
let up = false;
const ask = (name, e) => async () => { log.push(name); if (up) e.innerHTML = "the text"; else L.notLoaded(e, ask(name, e)); };
L.notLoaded(el, ask("open tab", el));
L.notLoaded(far, ask("another tab", far));
eq(/Couldn't load this\.[\s\S]*Try again/.test(el.html), true, "it says so, with a button");
el.b.on(); el.b.on();
eq([log.splice(0), el.b.disabled, el.writes], [["open tab"], true, 1], "a press asks once, and what stands there does not blink");
await later(450);
eq(el.b.disabled, false, "still nothing: the button can be pressed again");
up = true;
dispatchEvent(new Event("online"));
await later(450);
eq([log.splice(0), el.html], [["open tab"], "the text"], "back online it asks by itself, and only in the tab that is open");
dispatchEvent(new Event("online"));
await later(450);
eq(log, [], "what is there is not asked for again");
answer = () => Response.json({ error: "auth" }, { status: 401 });
const out = place();
await L.getData("/data/y.json");
L.notLoaded(out, () => {});
out.b.on();
eq(reloads, 1, "the session is over: the button reloads, and the reload leads to the sign-in page");

/* ---------- Copy link ---------- */
const { copyLink } = await import("../link.js");
eq([/data-link="\/#reports\/a&quot;b"/.test(copyLink('/#reports/a"b')), (copyLink("/x").match(/data-i18n=/g) || []).length], [true, 2], "the address is escaped, both words stand in the button");
const clip = [];
Object.defineProperty(globalThis, "navigator", { configurable: true, value: { clipboard: { writeText: async (w) => { clip.push(w); } } } });
const marks = new Set(), button = { dataset: { link: "/#reports/plan" }, classList: { add: (c) => marks.add(c), remove: (c) => marks.delete(c) } };
const press = new Event("click");
Object.defineProperty(press, "target", { value: { closest: () => button } });
document.dispatchEvent(press);
await later(10);
eq([clip, marks.has("done")], [["https://site.example/#reports/plan"], true], "the whole address goes to the clipboard, and the button says so");

console.log(failed ? `${failed} failed, ${pass} passed` : `✓ ${pass} checks passed`);
process.exit(failed ? 1 : 0);
