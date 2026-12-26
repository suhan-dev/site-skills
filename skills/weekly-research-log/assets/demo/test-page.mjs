// Browser checks of the Research log on the demo page: the head of a week, the to-dos and their link, a week picked further down, a
// file that did not come, a link to a member's log, both languages at four widths; and the to-dos beside the calendar, on the demo
// of shared-google-calendar.
//   bash assets/fetch-vendor.sh           once: marked and KaTeX for the demo
//   node assets/demo/test-page.mjs        (Playwright; serves the library's root itself, on a free port)
// The rules without a page: tools/test-records.mjs, which needs no browser.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("/opt/node22/lib/node_modules/playwright")); }

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, "../../../..");
if (!fs.existsSync(path.join(HERE, "vendor/marked/marked.esm.js"))) { console.log("The demo has no libraries yet: bash assets/fetch-vendor.sh"); process.exit(1); }
const TYPE = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
let down = false; // records.json does not come
const server = http.createServer((q, r) => {
  let f = path.join(ROOT, decodeURIComponent(new URL(q.url, "http://x").pathname));
  if (f.endsWith("/")) f += "index.html";
  if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || (down && f.endsWith("records.json"))) { r.writeHead(down ? 503 : 404); r.end(); return; }
  r.writeHead(200, { "Content-Type": TYPE[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}/skills`, LOG = "/weekly-research-log/assets/demo/";

let pass = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log("  ✓ " + msg); };
const section = (s) => console.log("\n" + s);
const browser = await chromium.launch();
const errors = [];
async function open(where, { lang = "en", ...context } = {}) {
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...context });
  await c.addInitScript((l) => { if (!localStorage.getItem("site_lang")) localStorage.setItem("site_lang", l); }, lang);
  const p = await c.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(BASE + where);
  await p.waitForFunction(() => window.demoRec || window.demoCal);
  return p;
}
const text = (p, sel) => p.$eval(sel, (e) => e.textContent.replace(/[\s\u00a0]+/g, " ").trim());
const texts = (p, sel) => p.$$eval(sel, (l) => l.map((e) => e.textContent.replace(/[\s\u00a0]+/g, " ").trim()));
const count = (p, sel) => p.locator(sel).count();
const GH = "https://github.com/example-org/example-lab/";

try {
  section("The head of a week");
  let p = await open(LOG);
  eq([await text(p, ".wk-top"), await text(p, ".wk-state")], ["Week 3 — Model vs data", "This week · Tue, Jan 19 – Mon, Jan 25, closes at 24:00"], "one line says the week and when it closes");
  eq([await p.getAttribute("#rec-repo", "href"), await count(p, `#pane-records a[href*="/tree/"]`)], [GH + "tree/main/logs/week03_0119", 1], "one folder button, to this week's folder");
  eq(await count(p, ".doc h1"), 0, "a first heading that only repeats the week is left out");

  section("To-dos");
  eq([await text(p, ".todo-h small"), await texts(p, ".todo-who")], ["7 open · 2 done", ["Team", "Alex", "Blair", "Casey"]], "the week's to-dos stand over the logs, by whose they are");
  eq(await p.getAttribute(".todo-h a", "href"), GH + "edit/main/logs/week03_0119/alex.md", "the link leads to my own log when it holds some of them");
  eq(await p.$$eval(".doc input[type=checkbox]", (l) => [l.length, l.every((e) => getComputedStyle(e).appearance === "none" && getComputedStyle(e).borderTopWidth === "0px")]), [9, true], "and no box in a log looks pressable");

  section("Other weeks, other logs");
  await p.click("[data-week='1']");
  await p.waitForFunction(() => /^Week\s2/.test(document.querySelector(".wk-top").textContent));
  eq([await text(p, ".wk-state"), await count(p, `#week-body a[href*="/edit/"], #week-body a[href*="/new/"]`), await count(p, ".todo-block")], ["Closed · Tue, Jan 12 – Mon, Jan 18", 0, 1], "a closed week keeps its to-dos and has no link to change anything");
  await p.click("[data-person=blair]");
  await p.waitForFunction(() => document.querySelector("[data-person=blair]").getAttribute("aria-selected") === "true");
  eq([await text(p, ".wk-top"), await p.getAttribute(".doc-card:last-of-type .doc", "data-chat-page")], ["Week 2 — First measurements", "log/2/blair"], "another member's log in the same week; the text can take comments (team-chat)");
  await p.evaluate(() => { document.querySelector(".wk-top").dataset.mark = "1"; return window.demoRec.show(2); });
  eq(await count(p, ".wk-top[data-mark]"), 1, "the same page again is not drawn a second time");
  await p.evaluate(() => window.demoRec.show(1, "casey"));
  eq([await text(p, ".wk-top"), await p.getAttribute("[data-person=casey]", "aria-selected")], ["Week 1 — Kickoff", "true"], "a link to a member's log opens that week with that log (#records/1/casey)");
  await p.evaluate(() => window.demoRec.show(4));
  eq([await text(p, ".wk-state"), await count(p, ".todo-block"), await texts(p, ".empty-box a")], ["Not started · Tue, Jan 26 – Mon, Feb 1", 0, ["Create from template↗", "Create from template↗"]], "a week that has not started has its dates and no list");
  await p.context().close();

  section("On a phone");
  p = await open(LOG + "?week=1", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await p.evaluate(() => scrollTo(0, 900));
  await p.waitForFunction(() => scrollY > 800);
  const tops = () => p.evaluate(() => { const y = (s) => Math.round(document.querySelector(s).getBoundingClientRect().top); return { bar: Math.round(document.querySelector(".bar").getBoundingClientRect().bottom), strip: y(".stick"), week: y(".wk-top") }; });
  let at = await tops();
  eq([Math.abs(at.strip - at.bar) <= 1, at.week < 0], [true, true], "the week tabs stay under the header while a long log scrolls");
  await p.click("[data-week='1']");
  await p.waitForFunction(() => /^Week\s2/.test(document.querySelector(".wk-top").textContent) && document.querySelector(".wk-top").getBoundingClientRect().top > 0);
  at = await tops();
  eq([Math.abs(at.strip - at.bar) <= 1, at.week > at.strip], [true, true], "another week picked down there starts at its first line");
  await p.context().close();

  section("A file that did not come");
  down = true;
  p = await open(LOG);
  eq([await text(p, "#week-body .no-load p"), await count(p, "[data-week]"), await p.$eval("#week-table", (e) => e.hidden)], ["Couldn't load this.", 0, true], "it says so, and shows no empty weeks");
  down = false;
  await p.click("#week-body .no-load button");
  await p.waitForSelector(".wk-top");
  eq([await text(p, ".wk-top"), await count(p, "[data-week]")], ["Week 3 — Model vs data", 10], "the button asks again");
  await p.context().close();

  section("Both languages, four widths");
  const wide = [];
  for (const lang of ["en", "ko"]) for (const [width, height] of [[1440, 900], [768, 1024], [390, 844], [320, 568]]) {
    p = await open(LOG, { lang, viewport: { width, height }, isMobile: width < 761 });
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), rows = await p.$eval(".todo-h", (e) => e.getBoundingClientRect().height);
    if (over > 0 || rows > 30) wide.push([lang, width, over, rows]);
    await p.context().close();
  }
  eq(wide, [], "nothing is wider than the page, and the head of the list is one line");
  p = await open(LOG);
  await p.click("#lang-btn");
  await p.waitForFunction(() => /^3주차/.test(document.querySelector(".wk-top").textContent));
  eq([await text(p, ".wk-state"), await text(p, ".todo-h small"), await text(p, ".todo-g li")], ["이번 주 · 1월 19일 (화) – 1월 25일 (월) 24:00 마감", "남은 일 7 · 끝낸 일 2", "남은 일:Book the room for the midterm talk"], "the button in the header changes the words and leaves the logs");
  await p.context().close();

  section("Beside the calendar");
  p = await open("/shared-google-calendar/assets/demo/?logs=1&now=2027-01-21T10:00:00%2B09:00");
  await p.waitForSelector("#todo-card li");
  eq([await texts(p, "#todo-card .todo-t"), (await texts(p, "#todo-card .todo-m"))[2]], [["Runs at 15 and 20 W by Sat 01-23", "One plot with all runs and the model", "Read the safety sheet of the heater", "Book the room for the midterm talk", "Write up the contact problem"], "Alex, Blair, Casey"], "the card has this week's open ones, the same one of three members once");
  const marks = () => p.$$eval("#cal-grid a.todo", (l) => l.map((a) => [a.textContent, a.getAttribute("href")]));
  await p.waitForSelector("#cal-grid a.todo");
  eq(await marks(), [["Runs at 15 and 20 W by Sat 01-23", "#records/3/alex"]], "the one that names a day stands on it and leads to its log");
  down = true;
  await p.reload();
  await p.waitForFunction(() => window.demoCal);
  eq([await count(p, "#todo-card li"), (await marks()).length], [5, 1], "at the next opening both stand there without waiting for the logs");
  await p.context().close();
  eq(errors, [], "no error in the page");
  console.log(`\n✓ all ${pass} checks of the page passed`);
} catch (e) {
  console.log("\n✗ " + e.message);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
