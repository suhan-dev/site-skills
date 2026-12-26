// The site of this demo in a real browser: what stands when, what is asked for and what is not, a press that comes too early, a tab
// that can't be loaded, a deploy while the page is open, and what the second opening costs.
//   node assets/demo/test-page.mjs               (Playwright; the site is put together and served by itself, on a free port)
//   node assets/demo/test-page.mjs --measure [5]   how long an opening takes, as it was and as it is, on two slowed-down lines
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { build, VENDOR } from "./site.mjs";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("/opt/node22/lib/node_modules/playwright")); }
if (!VENDOR) { console.error("First, once: bash skills/weekly-research-log/assets/fetch-vendor.sh"); process.exit(1); }
const browser = await chromium.launch(), PC = { viewport: { width: 1440, height: 900 } };
const grid = (p) => p.waitForFunction(() => document.querySelectorAll("#cal-grid [data-wcol]").length === 7);
const there = (p) => p.waitForSelector("#cal-grid [data-ev]");

/* ---------- how long it takes ---------- */
if (process.argv.includes("--measure")) {
  const LINES = { "slow phone (150 ms, 1.6 Mbit/s, a processor 4 times slower)": [150, 200e3, 4], "phone (60 ms, 10 Mbit/s, 2 times slower)": [60, 1.25e6, 2] }, API = 300, TIMES = +(process.argv[process.argv.indexOf("--measure") + 1] || 5);
  const mid = (l) => [...l].sort((x, y) => x - y)[l.length >> 1];
  const dists = { "as it was": build({ before: true }), "as it is": build() };
  console.log(`Milliseconds from the start of the opening, the middle one of ${TIMES}. The API answers after ${API} ms.`);
  for (const [line, [rtt, rate, cpu]] of Object.entries(LINES)) {
    console.log("\n" + line);
    for (const [name, dist] of Object.entries(dists)) {
      const s = await serve({ dist, slow: API }), got = { first: [], again: [] };
      for (let i = 0; i < TIMES; i++) {
        const c = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
        for (const visit of ["first", "again"]) {
          const p = await c.newPage(), cdp = await c.newCDPSession(p);
          await p.addInitScript(() => { for (const k of Object.keys(localStorage)) if (/kept/.test(k)) localStorage.removeItem(k); }); // only the files count here, not the calendar of last time
          await cdp.send("Network.enable");
          await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: rtt, downloadThroughput: rate, uploadThroughput: rate });
          await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
          await p.addInitScript(() => {
            const at = (window.seen = {});
            new MutationObserver(() => {
              if (!at.grid && document.querySelectorAll("#cal-grid [data-wcol]").length) requestAnimationFrame(() => { at.grid = at.grid || performance.now(); });
              if (!at.events && document.querySelector("#cal-grid [data-ev]")) requestAnimationFrame(() => { at.events = at.events || performance.now(); });
            }).observe(document, { childList: true, subtree: true });
          });
          s.asked.length = 0;
          await p.goto(s.base, { waitUntil: "commit" });
          await p.waitForFunction(() => window.seen.events, null, { timeout: 60e3 });
          const t = await p.evaluate(() => ({ ...window.seen, paint: performance.getEntriesByName("first-contentful-paint")[0]?.startTime || 0 }));
          got[visit].push({ ...t, files: s.asked.filter((x) => !x.startsWith("/api/")).length });
          await p.waitForTimeout(3500); // the rest comes, too
          await p.close();
        }
        await c.close();
      }
      for (const [visit, l] of Object.entries(got)) console.log(`  ${name}, ${visit === "first" ? "first visit" : "next visit "}: first paint ${String(Math.round(mid(l.map((x) => x.paint)))).padStart(5)}   the calendar's grid ${String(Math.round(mid(l.map((x) => x.grid)))).padStart(5)}   its events ${String(Math.round(mid(l.map((x) => x.events)))).padStart(5)}   files asked for until then ${mid(l.map((x) => x.files))}`);
      s.close();
    }
  }
  await browser.close();
  process.exit(0);
}

/* ---------- the checks ---------- */
let pass = 0;
const ok = (v, m) => { assert.ok(v, m); pass++; console.log("  ✓ " + m); };
const eq = (x, y, m) => { assert.deepEqual(x, y, m); pass++; console.log("  ✓ " + m); };
const section = (s) => console.log("\n" + s);
const errors = [];
async function open(s, hash = "", ctx = null) {
  const c = ctx || await browser.newContext(PC), p = await c.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(s.base + hash, { waitUntil: "commit" });
  return p;
}
const js = (l) => l.filter((x) => x.startsWith("/js/")).map((x) => x.split("?")[0].slice(4, -3));
const dist = build(), s = await serve({ dist });

section("A first visit");
for (const a of ["/api/me", "/api/events", "/api/status"]) s.hold(a);
let p = await open(s);
await grid(p);
ok(true, "the calendar's grid stands before the server has said anything");
eq(await p.evaluate(() => [document.querySelectorAll("#up-list .up-wait").length, document.querySelectorAll("#up-list .up-empty").length, !!document.querySelector("#retry-btn")]), [4, 0, false], "the list beside it keeps its room, says nothing about an empty week and offers no second try");
const box = () => p.evaluate(() => { const r = document.querySelector("#cal-grid").getBoundingClientRect(); return [r.top, r.left, r.width, r.height]; }), before = await box();
await p.waitForTimeout(200);
eq(js(s.asked).filter((x) => /^(records|refs|papers|chapter|md|chat|todos)/.test(x)), [], "no code of another tab and none of the chat has been asked for");
ok(s.asked.filter((x) => x.startsWith("/api/")).length === 3 && s.asked.findIndex((x) => x.startsWith("/api/events")) < s.asked.length, "the member, the events and the calendar's status were asked for once each");
for (const a of ["/api/me", "/api/events", "/api/status"]) s.free(a);
await there(p);
eq(await box(), before, "the events come into the same grid: it doesn't move");
eq(s.asked.filter((x) => /^\/api\/(me|events|status)\b/.test(x)).length, 3, "and the page takes the answers of the head start: nothing is asked for twice");
await p.waitForFunction(() => document.querySelector("#chat"));
ok(js(s.asked).includes("chat") && !js(s.asked).includes("refs"), "then the chat comes, and the other tabs still wait");
eq(new Set(s.asked.filter((x) => /\.(js|css)/.test(x)).map((x) => x.split("?")[0])).size, s.asked.filter((x) => /\.(js|css)/.test(x)).length, "no file came twice");

section("The next opening");
s.asked.length = 0;
let q = await open(s, "", p.context());
await there(q);
await q.waitForFunction(() => document.querySelector("#chat"));
eq(s.asked.filter((x) => /\.(js|css)/.test(x)), [], "asks for no script and no style sheet: they stay in the browser under the mark of their content");
await q.close();

section("Another tab");
s.asked.length = 0;
await p.hover('.tabs a[href="#refs"]');
await p.waitForTimeout(300);
ok(js(s.asked).includes("refs"), "the pointer on its name: its code comes already");
await p.click('.tabs a[href="#refs"]');
await p.waitForSelector("#refs-body h2");
eq(await p.evaluate(() => [...document.querySelectorAll('link[rel="stylesheet"]')].filter((l) => l.media === "not all").map((l) => l.getAttribute("href").split("?")[0])), ["/css/records.css"], "its styles are switched on, those of a tab that nobody opened are not");
await p.close();
s.asked.length = 0;
p = await open(s, "#records");
await p.waitForSelector("#week-body *");
const first = (w) => s.asked.findIndex((x) => x.startsWith(w));
await p.waitForFunction(() => document.querySelector("#chat"));
ok(first("/data/records.json") >= 0 && first("/data/records.json") < first("/api/events"), "opened by its address: its own data comes before the calendar's events");
await p.close();

section("A press that comes too early");
s.hold("/js/chat.js");
p = await open(s);
await there(p);
await p.waitForTimeout(100);
await p.click("#chat-btn");
eq(await p.evaluate(() => !!document.querySelector("#chat")), false, "the chat is not there yet when its button is pressed");
s.free("/js/chat.js");
await p.waitForFunction(() => { const c = document.querySelector("#chat"); return c && !c.hidden; });
ok(true, "once it is there it opens, without a second press");
await p.close();

section("A tab that can't be loaded");
s.down = "/refs.js";
p = await open(s);
await there(p);
await p.click('.tabs a[href="#refs"]');
await p.waitForSelector("#pane-refs .no-load button");
ok((await p.textContent("#pane-refs .no-load")).includes("Couldn't load this."), "the tab says so and offers to try again");
await p.click('.tabs a[href="#calendar"]');
await there(p);
ok(true, "the rest of the site goes on");
await p.click('.tabs a[href="#refs"]');
await p.waitForSelector("#pane-refs .no-load button");
s.down = "";
await p.click("#pane-refs .no-load button");
await p.waitForSelector("#refs-body h2");
eq(await p.locator("#pane-refs .no-load").count(), 0, "Try again: the tab is there, and the line is gone");
await p.close();

section("A deploy while the page is open");
const next = build({ commit: "b2", change: (d) => { const f = path.join(d, "js", "refs.js"); fs.writeFileSync(f, fs.readFileSync(f, "utf8") + "\n// another version\n"); } });
p = await open(s);
await there(p);
await p.waitForFunction(() => document.querySelector("#chat"));
s.deploy(next); // from now on the server holds the new version only
s.asked.length = 0;
let q2 = await open(s, "", p.context());
await there(q2);
await q2.waitForFunction(() => document.querySelector("#chat"));
eq(s.asked.filter((x) => /\.(js|css)/.test(x)), [], "a new version in which only one tab changed: the first screen asks for nothing again");
await q2.click('.tabs a[href="#refs"]');
await q2.waitForSelector("#refs-body h2");
eq(js(s.asked).filter((x) => x === "refs").length, 1, "and the tab that changed is fetched");
await q2.close();
// the old page asks for its own mark of refs.js: the server answers with the new file, which is not kept under that mark
s.down = "/js/refs.js";
let loads = 0;
p.on("load", () => loads++);
await p.click('.tabs a[href="#refs"]');
await p.waitForEvent("load");
s.down = "";
ok(loads === 1, "an old page whose tab doesn't come any more starts again with the version that is live");
await p.close();

section("The whole time");
eq(errors, [], "no error on any page");
await browser.close();
s.close();
console.log(`\n✓ all ${pass} checks of the page passed`);
