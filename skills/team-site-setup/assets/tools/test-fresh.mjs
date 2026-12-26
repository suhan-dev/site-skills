#!/usr/bin/env node
// site/js/fresh.js: a page left open takes the new version when it comes back, never in the middle of something.
//   node tools/test-fresh.mjs
import fs from "node:fs";
const src = new URL(fs.existsSync(new URL("../skeleton/site/js/fresh.js", import.meta.url)) ? "../skeleton/site/js/fresh.js" : "../site/js/fresh.js", import.meta.url);
let pass = 0, failed = 0;
const eq = (a, b, name) => { const ok = JSON.stringify(a) === JSON.stringify(b); ok ? pass++ : failed++; if (!ok) console.log(`✗ ${name}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`); };

globalThis.window = new EventTarget();
let build = { commit: "a1", time: "2026-12-22 10:00" }, open = false, fields = [], down = false, now = 1e12;
const store = {};
globalThis.sessionStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
globalThis.fetch = async () => { if (down) throw new Error("offline"); return { ok: true, json: async () => build }; };
Object.defineProperty(globalThis, "navigator", { value: {}, configurable: true });
globalThis.document = Object.assign(new EventTarget(), { visibilityState: "visible", documentElement: { matches: () => false }, querySelector: () => (open ? {} : null), querySelectorAll: () => fields });
Date.now = () => now;
const { keepFresh, busy, renew } = await import(src.href);
let reloads = 0;
eq([await renew(), reloads], [false, 0], "before the page knows its own version nothing starts again");
await keepFresh({ reload: () => reloads++ });
const back = async (min) => { now += min * 60e3; document.dispatchEvent(new Event("visibilitychange")); await new Promise((r) => setTimeout(r, 5)); return reloads; };

eq(await back(5), 0, "the same version: nothing happens");
build = { commit: "b2", time: "2026-12-23 09:00" };
eq(await back(0.5), 0, "less than a minute after the last look: not asked again");
fields = [{ value: "half a sentence", defaultValue: "" }];
eq(await back(5), 0, "a new version while something is half written: it waits");
fields = [{ value: "", defaultValue: "" }];
open = true;
eq(await back(0), 0, "while a window is open: it waits");
open = false;
eq(await back(0), 1, "then, at the next return, one reload");
eq(await back(5), 1, "the server still answers with that version: not again and again");
build = { commit: "c3", time: "2026-12-24 09:00" };
down = true;
eq(await back(5), 1, "no network: nothing");
down = false;
document.visibilityState = "hidden";
eq(await back(5), 1, "in the background: nothing");
document.visibilityState = "visible";
eq(await back(5), 2, "the next version: one more reload");
fields = [{ value: "a filled-in default", defaultValue: "a filled-in default" }, { textContent: "" }];
eq(busy(), false, "a field with its own text is not half written");
// a script that did not come (fast-first-screen, later.js)
fields = [];
eq([await renew(), reloads], [false, 2], "a part did not come, the same version is live: no reload");
down = true;
eq([await renew(), reloads], [false, 2], "no network: no reload");
down = false;
build = { commit: "d4", time: "2026-12-25 09:00" };
fields = [{ value: "half a sentence", defaultValue: "" }];
eq([await renew(), reloads], [false, 2], "another version, but something is half written: no reload");
fields = [];
eq([await renew(), reloads], [true, 3], "another version is live: the page starts again with it");
eq([await renew(), reloads], [false, 3], "once for one version");
console.log(failed ? `✗ ${failed} failed, ${pass} passed` : `✓ all ${pass} tests of fresh.js passed`);
process.exit(failed ? 1 : 0);
