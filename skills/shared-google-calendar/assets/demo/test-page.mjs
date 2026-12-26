// Browser checks of the calendar on the demo page: what shows at once and is taken back, what was typed and not saved, an event that
// is only read, the end that follows the start, to-dos on their day, the next event on a phone, the kept answer, the first opening.
//   node assets/demo/test-page.mjs        (Playwright; serves the library's root itself, on a free port)
// The rules without a page (evrules.js), the server and the words: tools/test-calendar.mjs, which needs no browser.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("/opt/node22/lib/node_modules/playwright")); }

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const TYPE = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
const server = http.createServer((q, r) => {
  let f = path.join(ROOT, decodeURIComponent(new URL(q.url, "http://x").pathname));
  if (f.endsWith("/")) f += "index.html";
  if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { "Content-Type": TYPE[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}/skills/shared-google-calendar/assets/demo/?now=2026-11-25T14:20:00%2B09:00`;

let pass = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log("  ✓ " + msg); };
const section = (s) => console.log("\n" + s);

const browser = await chromium.launch();
const errors = [];
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
async function open(query = "", context = {}, ctx = null) {
  const c = ctx || await browser.newContext({ viewport: { width: 1440, height: 900 }, ...context });
  const p = await c.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(BASE + query);
  await p.waitForFunction(() => window.demoCal && window.demoCal.state.mode !== "loading");
  return p;
}
const field = (p, n) => p.$eval(`#ev-form [name=${n}]`, (e) => e.value);
const set = (p, n, v) => p.$eval(`#ev-form [name=${n}]`, (e, x) => { e.value = x; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); }, v);
const isOpen = (p) => p.$eval("#ev-dlg", (e) => e.open);
const seen = (p, sel) => p.$eval(sel, (e) => !e.hidden && !!e.getClientRects().length && getComputedStyle(e).visibility !== "hidden");
const text = (p, sel) => p.$eval(sel, (e) => e.textContent.trim());
const blocks = (p, title) => p.$$eval("#cal-grid [data-ev]", (l, t) => l.filter((e) => e.querySelector(".t").textContent === t).length, title);
const cancel = async (p) => { // and waits for the dialog's close event: the draft is put away there
  const gone = p.evaluate(() => new Promise((r) => document.querySelector("#ev-dlg").addEventListener("close", () => setTimeout(r), { once: true })));
  await p.click("#ev-form .dlg-act [data-close]");
  await gone;
};
const press = (p, title) => p.click(`#cal-grid [data-ev]:has(.t:text-is("${title}"))`);
const said = (p, t) => p.waitForFunction((w) => { const e = document.querySelector(".cal-said"); return e.classList.contains("on") && e.textContent === w; }, t, { timeout: 4000 });
// every opening motion has ended (the pulsing dot never does)
const settled = (p) => p.evaluate(() => new Promise(requestAnimationFrame).then(() => Promise.all(document.getAnimations().filter((a) => a.effect.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => 0)))));
const slot = async (p, day, hour) => { // presses the calendar's column at that hour
  const b = await p.locator(`#cal-grid [data-wcol="${day}"]`).boundingBox();
  await p.mouse.click(b.x + b.width - 6, b.y + (hour - 7) * 46 + 20);
};

try {
  section("A change shows at once");
  let p = await open("&slow=500");
  await p.click("#cal-add");
  await p.waitForFunction(() => document.activeElement.name === "title").catch(() => 0);
  eq(await p.evaluate(() => document.activeElement.name), "title", "a new event begins in its title");
  await set(p, "title", "Rig booking");
  await set(p, "startTime", "10:00");
  await p.click("#ev-save");
  eq([await isOpen(p), await blocks(p, "Rig booking")], [false, 1], "Save: the window goes and the event stands there, before the server has answered");
  await press(p, "Rig booking");
  eq(await isOpen(p), false, "it cannot be opened until Google has given it its number");
  await said(p, "Saved");
  eq(await blocks(p, "Rig booking"), 1, "then \"Saved\" shows, and it is still there once");
  await p.waitForTimeout(700);
  await press(p, "Rig booking");
  await p.click("#ev-del");
  eq(await text(p, "#ev-del"), "Click again to delete", "Delete asks twice");
  await p.click("#ev-del");
  eq([await isOpen(p), await blocks(p, "Rig booking")], [false, 0], "Delete: gone at once");
  await said(p, "Deleted");
  await p.context().close();

  section("Refused");
  p = await open("&refuse=1&slow=300");
  await p.click("#cal-add");
  await set(p, "title", "Rig booking");
  await set(p, "memo", "Bring the key.");
  await p.click("#ev-save");
  eq(await blocks(p, "Rig booking"), 1, "a new event stands there at first");
  await p.waitForFunction(() => document.querySelector("#ev-dlg").open);
  eq([await blocks(p, "Rig booking"), await field(p, "title"), await field(p, "memo")], [0, "Rig booking", "Bring the key."], "refused: the calendar is as before, and the window is back with what was typed");
  eq(/^Couldn't save: /.test(await text(p, "#ev-err")), true, "with the reason");
  await cancel(p);
  await press(p, "Weekly sync");
  await p.click("#ev-del"); await p.click("#ev-del");
  eq(await blocks(p, "Weekly sync"), 0, "a deleted one is gone at first");
  await p.waitForFunction(() => document.querySelector("#ev-dlg").open);
  eq([await blocks(p, "Weekly sync"), /^Couldn't delete: /.test(await text(p, "#ev-err"))], [1, true], "refused: it is there again, with its window and the reason");
  await p.evaluate(() => { document.querySelector("#ev-dlg").close(); window.demoOffline = true; });
  await press(p, "Weekly sync");
  await set(p, "title", "Weekly sync, moved");
  await p.click("#ev-save");
  await p.waitForFunction(() => document.querySelector("#ev-dlg").open);
  eq(await text(p, "#ev-err"), "Couldn't save: The server could not be reached.", "without a connection it says that");
  await p.context().close();

  section("What was typed and not saved");
  p = await open();
  await p.click("#cal-add");
  await set(p, "title", "Half a thought");
  await cancel(p);
  await p.click("#cal-add");
  eq([await field(p, "title"), await seen(p, "#ev-draft")], ["Half a thought", true], "Cancel throws nothing away: the next new event has it, and says so");
  await p.keyboard.press("Escape");
  await slot(p, "2026-11-24", 17);
  eq([await field(p, "title"), await field(p, "start"), await field(p, "startTime")], ["Half a thought", "2026-11-24", "17:00"], "Esc neither; a slot that is pressed gives the day and the hour");
  await settled(p);
  const top = () => p.$eval("#ev-form [name=title]", (e) => e.getBoundingClientRect().top), was = await top();
  await p.click("#ev-clear");
  eq([await field(p, "title"), await field(p, "start"), await top() === was], ["", "2026-11-24", true], "Clear empties it, and nothing under the line moves");
  await cancel(p);
  await p.click("#cal-add");
  eq([await field(p, "title"), await seen(p, "#ev-draft")], ["", false], "then nothing is left of it");
  await cancel(p);
  await press(p, "Office hours");
  await set(p, "memo", "Room changed?");
  await cancel(p);
  await press(p, "Design review");
  eq([await field(p, "title"), await seen(p, "#ev-draft")], ["Design review", false], "an event has a draft of its own: another one opens as it is");
  await cancel(p);
  await press(p, "Office hours");
  eq([await field(p, "memo"), await seen(p, "#ev-draft")], ["Room changed?", true], "and this one with what was typed");
  await p.click("#ev-save");
  await said(p, "Saved");
  await p.waitForTimeout(400);
  await press(p, "Office hours");
  eq([await field(p, "memo"), await seen(p, "#ev-draft")], ["Room changed?", false], "saving ends it");
  await cancel(p);
  await p.click("#cal-add");
  await set(p, "title", "Before the call");
  await p.evaluate(() => dispatchEvent(new Event("pagehide")));
  await p.reload();
  await p.waitForFunction(() => window.demoCal && window.demoCal.state.mode === "live");
  await p.click("#cal-add");
  eq(await field(p, "title"), "Before the call", "a phone that puts the site away with the window open loses nothing either");
  await cancel(p);
  await p.evaluate(async () => (await import("../site/js/cal-util.js")).forgetKept(true));
  eq(await p.evaluate(() => [!!sessionStorage.getItem("demo_cal_draft"), !!localStorage.getItem("demo_cal_kept")]), [true, false], "a session that only ended leaves it for the same member");
  await p.evaluate(async () => (await import("../site/js/cal-util.js")).forgetKept());
  eq(await p.evaluate(() => [sessionStorage.length, Object.keys(localStorage).filter((k) => /kept|unsent/.test(k)).length]), [0, 0], "signing out takes everything");
  await p.context().close();

  section("An event that another feature has made");
  p = await open();
  eq(await p.evaluate(async () => {
    const day = "2026-12-03", b = { title: "Rehearsal", allDay: false, start: day, end: day, startTime: "18:30", endTime: "20:00", owner: "team", colorId: "9" };
    const { event } = await (await fetch("/api/events", { method: "POST", body: JSON.stringify(b) })).json();
    const was = window.demoCal.onCalendar(day, event.id), titles = () => window.demoCal.eventsOn(day).map((e) => e.title), one = window.demoCal.added(event);
    const now = [window.demoCal.onCalendar(day, event.id), ...titles()];
    await window.demoCal.added(); // asked for while the first one reads the calendar
    return [was, now, [window.demoCal.onCalendar(day, event.id), ...titles()], window.demoCal.state.pool.events.some((e) => e.id === event.id), await one];
  }), [false, [true, "Rehearsal"], [true, "Rehearsal"], true, undefined], "added(): on the calendar at once, and once when it has been read again");
  await p.context().close();

  section("An event that is only read");
  p = await open("", PHONE);
  eq(await text(p, "#next-line"), "NextToday 19:00 · Reading group", "phones: one line over the calendar names the next event");
  await p.tap("#next-line");
  eq([await isOpen(p), await field(p, "title"), await p.evaluate(() => document.activeElement.id)], [true, "Reading group", "ev-dlg"], "a tap opens it, and no field has the cursor, so no keyboard comes up");
  eq(await p.$$eval("#ev-links a", (l) => l.map((a) => [a.textContent.replace("↗", ""), a.rel, a.target, a.offsetHeight >= 44])), [["meet.example.org/reading-group", "noopener", "_blank", true], ["example.org/library/heat-in-a-rod", "noopener", "_blank", true]], "its links stand on top, to press");
  eq([await text(p, "#ev-form [data-wd=start]"), await text(p, "#ev-form [data-wd=end]")], ["(Wed)", "(Wed)"], "the weekday stands beside the dates");
  await p.context().close();

  section("The end follows the start");
  p = await open();
  await slot(p, "2026-11-25", 17);
  await set(p, "startTime", "23:30");
  eq([await field(p, "end"), await field(p, "endTime"), await text(p, "#ev-form [data-wd=end]")], ["2026-11-26", "00:30", "(Thu)"], "over midnight too, with its weekday");
  await set(p, "endTime", "03:00");
  await set(p, "start", "2026-11-27");
  eq([await field(p, "end"), await field(p, "endTime")], ["2026-11-28", "03:00"], "an end set by hand keeps its hour when the day moves");
  await p.evaluate(async () => { (await import("../../../team-site-design-system/assets/i18n.js")).setLang("ko"); });
  eq([await text(p, "#ev-dlg-h"), await field(p, "endTime"), await text(p, "#ev-form [data-wd=start]")], ["일정 추가", "03:00", "(금)"], "another language changes the open window's words and none of its fields");
  await p.evaluate(async () => { (await import("../../../team-site-design-system/assets/i18n.js")).setLang("en"); });
  await p.evaluate(() => document.querySelector("#ev-dlg").close());
  await p.click("#cal-next");
  await p.click("#cal-add");
  eq(await field(p, "start"), "2026-11-27", "New event proposes a day only: the date that was typed before stands");
  await p.click("#ev-clear");
  eq(await field(p, "start"), "2026-11-29", "without it, New event in another week begins with that week's first day");
  await p.evaluate(() => document.querySelector("#ev-dlg").close());
  await p.click("#cal-today");

  section("A window filled in by another feature");
  await p.evaluate(() => { sessionStorage.clear(); window.back = []; });
  await p.reload();
  await p.waitForFunction(() => window.demoCal && window.demoCal.state.mode === "live");
  await p.evaluate(() => { window.back = []; window.demoCal.newEvent({ title: "Planning", date: "2026-11-27", startTime: "10:00", endTime: "11:00", owner: "team", key: "from-a-poll", onCancel: () => window.back.push("back"), onSaved: (e) => window.back.push(e.title) }); });
  eq([await field(p, "title"), await field(p, "startTime")], ["Planning", "10:00"], "opens with what was given");
  await cancel(p);
  eq(await p.evaluate(() => window.back), ["back"], "Cancel leads back to where it came from");
  await p.evaluate(() => window.demoCal.newEvent({ title: "Planning", date: "2026-11-27", startTime: "10:00", endTime: "11:00", owner: "team", key: "from-a-poll", onCancel: () => window.back.push("back"), onSaved: (e) => window.back.push(e.title) }));
  await p.click("#ev-save");
  await said(p, "Saved");
  eq(await p.evaluate(() => window.back), ["back", "Planning"], "Save tells it the event, and does not lead back");
  await p.context().close();

  section("To-dos on their day");
  p = await open();
  const marks = () => p.$$eval("#cal-grid a.todo", (l) => l.map((a) => [a.textContent, a.getAttribute("href")]));
  eq(await marks(), [["Send the room plan by Thu 11-26", "#records/3/blair"]], "a to-do that names a day stands on it, after the events, and leads to its log");
  await p.click('#cal-grid [data-wday="2026-11-27"]');
  eq((await p.$$eval("#day-list li", (l) => l.map((x) => (x.querySelector("a") ? "to-do" : "event")))).join(" ").replace(/(event )+/, "events, "), "events, to-do", "the day's list has the one that had no room, last");
  eq(await p.evaluate(() => /"Read 10-12/.test(JSON.stringify(window.demoCal.state.events))), false, "one that names no day stands nowhere");
  await p.click("#day-list a");
  eq(await p.evaluate(() => [document.querySelector("#day-dlg").open, location.hash]), [false, "#records/3"], "a press goes to the log and closes the list");
  await p.context().close();

  section("The calendar of last time");
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  p = await open("", {}, ctx);
  await p.close();
  p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(BASE + "&slow=1200");
  await p.waitForFunction(() => document.querySelector("#cal-grid [data-ev]"));
  eq([await p.evaluate(() => window.demoCal.state.mode), /^As of 14:2\d$/.test(await text(p, "#sync"))], ["loading", true], "it is drawn before the server answers, and says from when it is");
  await press(p, "Office hours");
  eq([await seen(p, "#ev-save"), await text(p, "#ev-dlg-h")], [false, "Event"], "an event can be read");
  await p.waitForFunction(() => window.demoCal.state.mode === "live");
  eq([await seen(p, "#ev-save"), await text(p, "#ev-dlg-h"), /^Synced /.test(await text(p, "#sync"))], [true, "Edit event", true], "and changed once the answer is there");
  await cancel(p);
  await p.evaluate(() => { window.demoOffline = true; return window.demoCal.load({ quiet: true }); });
  await p.waitForFunction(() => window.demoCal.state.mode === "error");
  eq([await blocks(p, "Office hours"), /^As of /.test(await text(p, "#sync")), await seen(p, "#cal-banner")], [1, true, true], "without a connection the events stay, with their time and the reason");
  await ctx.close();

  section("The very first opening");
  p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(BASE + "&slow=1200");
  await p.waitForFunction(() => document.querySelector("#cal-grid [data-wcol]"));
  const line = () => p.evaluate(() => { const b = document.querySelector("#next-line"); return [b.disabled, Math.round(b.getBoundingClientRect().height)]; });
  const [off, high] = await line();
  eq([await p.$$eval("#up-list .up-wait", (l) => l.length), await p.$$eval("#up-list .up-empty", (l) => l.length), await p.$$eval("#cal-grid [data-ev]", (l) => l.length)], [4, 0, 0], "the grid stands before the server answers, and Upcoming keeps its room and does not say that nothing is planned");
  eq([off, high > 30], [true, true], "the line for the next event keeps its place on a phone");
  await p.waitForFunction(() => window.demoCal.state.mode === "live");
  eq([await line(), await p.$$eval("#up-list .up-wait", (l) => l.length)], [[false, high], 0], "and has the same height with the event in it");
  await p.close();

  section("One screen");
  for (const [w, h] of [[1440, 900], [1280, 720]]) for (const v of ["week", "month"]) {
    p = await open("", { viewport: { width: w, height: h } });
    await p.evaluate((x) => window.demoCal.setView(x), v);
    await p.waitForTimeout(100);
    eq(await p.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight && document.scrollingElement.scrollWidth <= innerWidth), true, `${w} × ${h}, ${v}: nothing on the page scrolls`);
    await p.context().close();
  }
  eq(errors, [], "no error on the page in all of this");
  console.log(`\n✓ all ${pass} checks of the page passed`);
} finally {
  await browser.close();
  server.close();
}
