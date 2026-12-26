// Browser checks of the demo: what tools/test-polls.mjs cannot see on its made-up page. A drag with the mouse and with a finger, the
// real <dialog>, the real fields, a connection that goes and comes back.
//   node demo/test-page.mjs       needs Playwright with Chromium. It serves the library itself on a free port.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("/opt/node22/lib/node_modules/playwright")); }

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const server = createServer(async (req, res) => {
  const f = normalize(join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html")));
  try { if (!f.startsWith(ROOT)) throw new Error("outside"); const b = await readFile(f); res.writeHead(200, { "Content-Type": TYPES[extname(f)] || "application/octet-stream" }).end(b); } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}/skills/group-poll/assets/demo/?now=2026-11-25T14:20:00%2B09:00`;

let pass = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log("  ✓ " + msg); };
const section = (s) => console.log("\n" + s);
const browser = await chromium.launch(), errors = [];
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
async function open(query = "", context = {}) {
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...context }), p = await c.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(BASE + query);
  await p.waitForFunction(() => window.demoPolls && window.demoPolls.lines().length);
  return p;
}
const settled = (p) => p.evaluate(() => new Promise(requestAnimationFrame).then(() => Promise.all(document.getAnimations().filter((a) => a.effect.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => 0)))));
const show = async (p, id) => { await p.evaluate((n) => window.demoPolls.show(n), id); await p.waitForSelector("#poll-dlg[open] .pg-b", { state: "attached" }); await settled(p); };
const text = (p, sel) => p.$eval(sel, (e) => e.textContent.trim());
const until = (p, sel, words) => p.waitForFunction(([s, w]) => { const e = document.querySelector(s); return e && e.textContent.trim() === w; }, [sel, words], { timeout: 5000 });
const mine = (p) => p.$$eval("[data-g=mine] .pg-c i.on", (l) => l.length);
const isOpen = (p) => p.$eval("#poll-dlg", (e) => e.open);
const cell = async (p, day, row) => { const b = await p.locator(`[data-g=mine] .pg-c`).nth(day).locator("i").nth(row).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };

try {
  section("Marking, and taking it back");
  let p = await open();
  await show(p, 1);
  await p.mouse.move(...(await cell(p, 1, 4)));
  await p.mouse.down();
  await p.mouse.move(...(await cell(p, 3, 9)), { steps: 5 });
  await p.mouse.up();
  eq(await mine(p), 18, "a drag over three days marks six half hours of each");
  await p.mouse.move(...(await cell(p, 2, 5)));
  await p.mouse.down();
  await p.mouse.move(...(await cell(p, 2, 6)));
  await p.mouse.up();
  eq(await mine(p), 16, "one that begins on a marked slot clears");
  await p.click("[data-do=undo]");
  eq([await mine(p), await p.$eval("[data-do=undo]", (e) => getComputedStyle(e).visibility)], [18, "hidden"], "Undo takes that back, and is gone then");
  await p.keyboard.press("Escape");
  eq([await isOpen(p), await p.$eval("#up-list [data-poll='1'] .mt", (e) => e.textContent)], [false, "Not saved yet"], "Esc closes the window; the poll's line says that my marks are not saved");
  await show(p, 1);
  eq(await mine(p), 18, "and they are there again");

  section("A connection that goes and comes back");
  await p.evaluate(() => { window.demoOffline = true; });
  await p.click("[data-do=save]");
  await until(p, ".pg-left", "Not saved yet. It will be sent again by itself.");
  await p.click("[data-do=close]");
  eq(await isOpen(p), false, "the window can be closed: the answer waits in this browser");
  await p.evaluate(() => { window.demoOffline = false; dispatchEvent(new Event("online")); });
  await until(p, "#up-list [data-poll='1'] .mt", "3 of 3 answered");
  eq(await p.evaluate(() => Object.keys(localStorage).filter((k) => /unsent/.test(k) && localStorage.getItem(k)).length), 0, "it goes out by itself, and nothing is left behind");

  section("The window right after it was closed");
  await show(p, 1);
  await p.evaluate(() => { document.querySelector("#poll-dlg").addEventListener("close", () => { window.cameLate = true; }); document.querySelector("#poll-dlg [data-close]").click(); window.demoPolls.show(1); });
  await p.waitForFunction(() => window.cameLate && document.querySelector("#poll-dlg").open);
  await p.locator("[data-g=mine] .pg-d").first().click();
  eq(await mine(p), 18 + 30, "a poll that is opened again before the late close event comes can be marked");
  await p.click("[data-do=undo]");

  section("A time for the calendar");
  await show(p, 3);
  const all = await p.locator("[data-g=all] .pg-c").nth(1).locator("i").nth(3).boundingBox();
  await p.mouse.move(all.x + 9, all.y + 9);
  await p.mouse.down();
  await p.mouse.move(all.x + 9, all.y + 9 + 2 * all.height);
  await p.mouse.up();
  eq(await text(p, ".pg-line"), "Thu, Dec 3 18:30 – 20:00Everyone but Blair", "a drag over everybody's times names the time and who can make it");
  await p.click("[data-do=take]");
  await p.waitForSelector(".pg-put");
  eq([await text(p, ".pg-put p"), await isOpen(p), await p.locator("[data-g=all] .pg-c").nth(1).locator(".pg-e").count()], ["On the calendarDec 3 18:30 – 20:00", true, 1], "Add to calendar: the event stands in the grid at once, and the poll goes on");

  section("The title");
  await show(p, 2);
  await p.click("#poll-rename");
  eq([await p.evaluate(() => document.activeElement.name), await p.$eval("#poll-name input", (e) => e.value)], ["title", "Poster review"], "the pencil puts a field in the title's place");
  await p.keyboard.type("Posters");
  await p.keyboard.press("Escape");
  eq([await isOpen(p), await text(p, "#poll-h")], [true, "Poster review"], "Esc leaves the title as it was, and the window open");
  await p.click("#poll-rename");
  await p.keyboard.type("Posters");
  await p.keyboard.press("Enter");
  await until(p, "#poll-h", "Posters");
  eq(await text(p, "#up-list [data-poll='2'] .tt"), "Posters", "Enter saves it, and Upcoming says it, too");
  await p.context().close();

  section("A new poll on a phone");
  p = await open("", PHONE);
  eq([await text(p, "#poll-bar b"), await p.$eval("#poll-bar", (e) => e.classList.contains("quiet"))], ["Kick-off", false], "the poll that waits for me stands above the calendar");
  await p.evaluate(() => window.demoPolls.start("Room for the talk"));
  await p.waitForSelector("#poll-form");
  await settled(p);
  eq(await text(p, ".pg-open"), "Still open: Kick-off Poster review Dinner after the talk", "the form names the polls that are open");
  await p.selectOption("[name=hourFrom]", "18");
  await p.selectOption("[name=hourTo]", "14");
  eq(await p.$eval("[name=hourFrom]", (e) => e.value), "13", "the other end goes along");
  const y = await p.$$eval("#poll-form .fld", (l) => l.map((e) => Math.round(e.getBoundingClientRect().top)));
  eq([y[1] === y[2], y[3] === y[4]], [true, true], "the first and the last stand side by side, days and hours");
  await p.selectOption("[name=hourTo]", "16");
  await p.tap("#poll-form [type=submit]");
  await p.waitForSelector(".pg-b");
  await settled(p);
  eq([await text(p, "#poll-h"), await p.$$eval("[data-g=mine] .pg-c:first-of-type i, [data-g=mine] .pg-t span", (l) => l.filter((e) => e.tagName === "SPAN").map((e) => e.textContent))], ["Room for the talk", ["13", "14", "15"]], "Post opens it with these hours");
  const fit = () => p.$eval("#poll-dlg", (d) => d.scrollHeight <= d.clientHeight && new Set([...d.querySelectorAll(".dlg-act .btn")].filter((b) => b.offsetParent).map((b) => Math.round(b.getBoundingClientRect().top))).size === 1);
  await show(p, 2);
  await p.tap(".pg-bar button[data-v=all]");
  await p.tap("[data-do=end]");
  eq([await text(p, "[data-do=end]"), await fit()], ["End for all?", true], "everything is in view, and the buttons stand in one row, also while one asks once more");
  await p.context().close();
  assert.deepEqual(errors, [], "no script error on any of these pages");
  console.log(`\n✓ all ${pass} checks of the page passed`);
} finally {
  await browser.close();
  server.close();
}
