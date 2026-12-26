// Browser tests for the page of Catch up, on the demo. Uses the Playwright that is already installed; nothing is downloaded.
//   node assets/demo/test-page.mjs
// It serves the skills folder on a free port and checks "How to read", the addresses, the members' table on phones, what stands there
// when a file did not come, the reader's line, and what References takes from here.
import http from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("/opt/node22/lib/node_modules/playwright")); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), SKILLS = path.join(HERE, "../../..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".md": "text/markdown" };
const server = http.createServer((q, r) => {
  let f = path.join(SKILLS, path.normalize(decodeURIComponent(new URL(q.url, "http://x").pathname)));
  if (existsSync(f) && statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (!existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "Content-Type": (TYPES[path.extname(f)] || "application/octet-stream") + "; charset=utf-8", "Cache-Control": "no-store" });
  r.end(readFileSync(f));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const BASE = `http://127.0.0.1:${server.address().port}/catch-up/assets/demo/`;

let pass = 0;
const ok = (c, msg, extra = "") => { assert.ok(c, `${msg} ${extra}`); pass++; console.log("  ✓ " + msg); };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log("  ✓ " + msg); };
const section = (s) => console.log("\n" + s);

const browser = await chromium.launch(), errors = [];
/** A page of the demo. fail: what does not come ("off": no connection, a number: that answer, "html": the sign-in page) · hold: waits for go() */
async function open(hash = "", { w = 1440, h = 900, lang = "en", fail = {}, hold = [], search = "?fresh=1" } = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w <= 760, hasTouch: w <= 760 });
  await c.addInitScript((l) => { if (!localStorage.getItem("site_lang")) localStorage.setItem("site_lang", l); }, lang);
  const p = await c.newPage();
  p.setDefaultTimeout(4000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.fail = { ...fail }; p.hold = new Set(hold); p.asked = [];
  const waits = [];
  p.go = () => { p.hold.clear(); waits.splice(0).forEach((f) => f()); };
  await p.route(/\/demo\/(data|research|references)\//, async (r) => {
    const name = decodeURIComponent(new URL(r.request().url()).pathname.split("/demo/")[1]), how = p.fail[name];
    p.asked.push(name);
    if (p.hold.has(name)) await new Promise((f) => waits.push(f));
    if (how === "off") return r.abort();
    if (how === "html") return r.fulfill({ status: 200, contentType: "text/html", body: "<h1>Sign in</h1>" });
    if (how) return r.fulfill({ status: how, contentType: "application/json", body: "{}" });
    return r.continue();
  });
  await p.goto(BASE + search + hash, { waitUntil: hold.length ? "load" : "networkidle" });
  await p.waitForTimeout(150);
  return p;
}
const texts = (p, sel) => p.$$eval(sel, (els) => els.map((e) => e.textContent.replace(/\s+/g, " ").trim()));
const press = (p, sel) => p.$eval(sel, (b) => b.click()); // not a real click: Playwright would scroll to it first
const goto = async (p, hash, ms = 300) => { await p.evaluate((h) => { location.hash = h; }, hash); await p.waitForTimeout(ms); };
const top = (p, sel) => p.$eval(sel, (e) => Math.round(e.getBoundingClientRect().top));
const shown = (p, sel) => p.$eval(sel, (e) => !!e.getClientRects().length).catch(() => false);
const LIST = "data/catchup.json", QUILL = "references/notes/2014-quill-filling-the-gap";

section("The list, and “How to read” beside it");
{
  const p = await open("#catchup");
  eq(await texts(p, ".cu-list section>h2"), ["Progress by member", "For everybody", "How to read", "By topic"], "the path, then how to read the other tabs, then the topics");
  eq(await texts(p, ".cu-ways .cu-g>span:first-child"), ["Paper notes", "Research log"], "a part for each tab that the path does not teach");
  eq([await texts(p, ".cu-ways .cu-n"), await p.$$eval(".cu-ways .cu-min", (l) => l.length)], [["1 / 2", "0 / 2"], 0], "each counted by itself, without the minutes that are left");
  const left = await texts(p, ".cu-left"), table = await texts(p, ".cu-prog tbody");
  await press(p, '[data-g="way-refs"]>summary');
  await press(p, '[data-id="way-refs-note"] .cu-tick');
  await press(p, '[data-id="way-refs-list"] .cu-tick'); await press(p, '[data-id="way-refs-list"] .cu-tick');
  await p.waitForTimeout(200);
  eq((await texts(p, ".cu-ways .cu-n"))[0], "2 / 2", "a tick there");
  eq([await texts(p, ".cu-left"), await texts(p, ".cu-prog tbody")], [left, table], "changes neither what is left nor the table, not even the day of the last one");
  eq(await p.$$eval(".cu-ways .cu-mark", (l) => l.length), 0, "and nothing there is New");
  await p.setViewportSize({ width: 1440, height: 420 });
  await goto(p, "#catchup/way-records");
  ok(await p.$eval('[data-g="way-records"]', (d) => d.open) && Math.abs(await top(p, '[data-g="way-records"]') - 64) <= 2, "its address opens it, under the header", await top(p, '[data-g="way-records"]'));
  await goto(p, "#catchup/side");
  ok(await p.$eval('[data-g="side"]', (d) => d.open) && (await top(p, '[data-g="side"]')) < 420, "a topic has an address, too");
  await press(p, '[data-g="way-records"] .cu-main');
  await p.waitForTimeout(250);
  eq([await p.evaluate(() => location.hash), await texts(p, ".cu-where span"), await texts(p, ".cu-guide .btn.primary")], ["#records", ["How to read: Research log"], ["Done, next"]], "a place opens on its tab, with the guide beside it");
  ok((await texts(p, ".cu-line"))[0].startsWith("Open the newest entry"), "which says what to do there");
  await press(p, ".cu-guide .btn.primary"); await p.waitForTimeout(250);
  eq(await texts(p, ".cu-guide h2"), ["A word in all entries"], "“Done, next” leads through the part");
  await press(p, ".cu-guide .btn.primary"); await p.waitForTimeout(300);
  eq([await p.evaluate(() => location.hash), (await texts(p, ".cu-ways .cu-n"))[1]], ["#catchup", "2 / 2"], "and back to the list after the last one");
  await p.context().close();
}

section("The papers of a topic are the notes of References");
{
  const p = await open("#catchup/contact");
  await press(p, '[data-g="contact:papers"]>summary');
  eq(await texts(p, '[data-g="contact:papers"] .cu-t'), ["The gap that is not there", "Filling the gap"], "every note of the topic, in order of time");
  eq((await texts(p, '[data-g="contact:papers"] .cu-d'))[1], "Ines Quill et al., Proceedings of the Rod Society 21", "with who and where from the head of the note");
  const events = await p.evaluate(() => { window.said = 0; addEventListener("site:ticks", () => said++); return !!window.catchup.mine()["note-2014-quill-filling-the-gap"]; });
  await press(p, '[data-id="note-2014-quill-filling-the-gap"] .cu-tick');
  eq([events, await p.evaluate(() => [said > 0, !!catchup.mine()["note-2014-quill-filling-the-gap"]])], [false, [true, true]], "a tick there is told to References at once (site:ticks, mine())");
  await press(p, '[data-id="note-2014-quill-filling-the-gap"] .cu-main'); await p.waitForTimeout(300);
  eq([await p.evaluate(() => location.hash), await texts(p, ".cu-doc h1"), await p.$$eval(".cu-ctx li", (l) => l.length)], ["#catchup/note-2014-quill-filling-the-gap", ["Filling the gap"], 7], "it opens beside the guide, its Context in two columns");
  await press(p, "#lang-btn"); await p.waitForTimeout(400);
  eq([await texts(p, ".cu-doc h2"), await p.$eval(".cu-doc", (e) => e.lang)], [["맥락", "수치와 조건", "우리 연구에 주는 뜻", "한계"], "ko"], "in Korean the text beside it, without the names that tie its headings to the English ones");
  await p.context().close();
}

section("Phones: a line for each member");
{
  const p = await open("#catchup", { w: 390, h: 844 });
  eq(await texts(p, ".cu-lines span"), ["Alex5 / 7", "Blair6 / 7", "Casey2 / 7"], "name and how much of the path");
  ok(!(await shown(p, ".cu-prog table")), "the table is folded");
  const y = await top(p, ".cu-list section:nth-of-type(2)");
  ok(y < 422, "so the path begins in the upper half of the first screen", y);
  await press(p, ".cu-lines"); await p.waitForTimeout(100);
  ok(await shown(p, ".cu-prog table") && await p.$eval(".cu-lines", (b) => b.getAttribute("aria-expanded")) === "true", "a press unfolds it");
  await press(p, '[data-id="ends-or-side"] .cu-tick'); await p.waitForTimeout(100);
  eq([(await texts(p, ".cu-lines span"))[0], await shown(p, ".cu-prog table")], ["Alex6 / 7", true], "a tick changes the number, not the fold");
  await press(p, ".cu-lines"); await p.waitForTimeout(100);
  ok(!(await shown(p, ".cu-prog table")), "and folds it again");
  await goto(p, "#catchup/way-records"); await press(p, '[data-g="way-records"] .cu-main'); await p.waitForTimeout(300);
  const [line, bar] = await p.evaluate(() => { const l = document.querySelector(".cu-line"), r = l.getBoundingClientRect(), b = document.querySelector(".cu-guide").getBoundingClientRect(); return [r.height > 30 && l.scrollHeight <= l.clientHeight + 1, r.bottom <= b.bottom && b.bottom <= innerHeight + 1]; });
  ok(line && bar, "the low bar of “How to read” shows its sentences whole");
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nothing is wider than the screen");
  await p.context().close();
  const wide = await open("#catchup");
  ok(!(await shown(wide, ".cu-lines")) && await shown(wide, ".cu-prog table"), "a computer has the table only");
  await wide.context().close();
}

section("What did not come says so");
{
  const p = await open("#catchup", { fail: { [LIST]: "off" } });
  eq([await texts(p, ".cu-list .no-load"), await p.$$eval(".cu-top", (l) => l.length)], [["Couldn't load this.Try again"], 0], "the list: no empty page, and no “All caught up”");
  await press(p, ".no-load button"); await p.waitForTimeout(600);
  eq((await texts(p, ".cu-list .no-load")).length, 1, "asked again without an answer: it still says so");
  p.fail = {};
  await press(p, ".no-load button"); await p.waitForTimeout(700);
  eq([(await texts(p, ".cu-top h1"))[0], await p.$$eval(".no-load", (l) => l.length)], ["Catch up", 0], "asked again with one: the list");
  await p.context().close();
  const q = await open("#catchup", { fail: { [LIST]: "html" } });
  eq((await texts(q, ".cu-list .no-load")).length, 1, "a sign-in page in place of the list counts as not loaded");
  q.fail = {};
  await q.evaluate(() => dispatchEvent(new Event("online"))); await q.waitForTimeout(700);
  eq((await texts(q, ".cu-top h1"))[0], "Catch up", "the connection is back: it asks by itself");
  q.fail = { "research/path/01-why-a-rod.md": 500 };
  await press(q, '[data-g="question"]>summary'); await press(q, '[data-id="why-a-rod"] .cu-main'); await q.waitForTimeout(300);
  eq([await texts(q, ".cu-text .no-load"), await texts(q, ".cu-guide h2")], [["Couldn't load this.Try again"], ["Why a rod"]], "a text: the guide stays, and there is a button");
  await press(q, ".cu-text .no-load button"); await q.waitForTimeout(600);
  eq((await texts(q, ".cu-text .no-load")).length, 1, "the server still refuses");
  q.fail = {};
  await press(q, ".cu-text .no-load button"); await q.waitForTimeout(700);
  eq((await texts(q, ".cu-doc h1"))[0], "Why a rod", "now it answers: the text");
  await q.context().close();
  const k = await open("#catchup/why-a-rod", { lang: "ko", fail: { "research/path/01-why-a-rod.ko.md": "off" } });
  eq((await texts(k, ".cu-text .no-load"))[0], "불러오지 못했습니다.다시 시도", "a Korean text that did not come is not replaced by the English one");
  k.fail = { "research/path/01-why-a-rod.ko.md": 404 };
  await press(k, ".cu-text .no-load button"); await k.waitForTimeout(700);
  eq([await texts(k, ".cu-doc h1"), await k.$eval(".cu-doc", (e) => e.lang)], [["Why a rod"], "en"], "one that does not exist is");
  await k.context().close();
}

section("The reader's line");
{
  const p = await open("#catchup/contact", { h: 600 });
  await press(p, '[data-id="grease-or-foil"] .cu-main'); await p.waitForTimeout(400);
  await p.mouse.move(400, 300); await p.mouse.wheel(0, 500); await p.waitForTimeout(400);
  const at = () => p.evaluate(() => { const b = [...document.querySelectorAll(".cu-doc>*")].findIndex((x) => x.getBoundingClientRect().bottom > 200), e = document.querySelectorAll(".cu-doc>*")[b]; return [b, Math.round(e.getBoundingClientRect().top)]; });
  const was = await at();
  await goto(p, "#catchup"); await press(p, ".cu-go"); await p.waitForTimeout(400);
  eq(await at(), was, "“Continue reading” goes back to the line");
  await p.goto(BASE + "#catchup/grease-or-foil", { waitUntil: "networkidle" }); // without ?fresh=1, which would forget it await p.waitForTimeout(300);
  eq(await at(), was, "so does a reload");
  await goto(p, "#catchup");
  p.hold = new Set(["research/path/01-why-a-rod.md"]);
  await goto(p, "#catchup/why-a-rod", 1200);
  eq((await texts(p, ".cu-doc .loading")).length, 1, "a text that takes long: “Loading”, not the one before it");
  await goto(p, "#catchup"); p.go(); await p.waitForTimeout(300);
  ok(await shown(p, ".cu-top") && !(await shown(p, ".cu-text")), "left meanwhile, it does not come over the list");
  await goto(p, "#catchup/grease-or-foil", 400);
  await p.mouse.wheel(0, 500); await p.waitForTimeout(400);
  const jumps = await p.evaluate(async () => { // every height the window has until the text stands
    location.hash = "#catchup"; await new Promise((r) => setTimeout(r, 200));
    const seen = []; let on = true;
    const look = () => { const d = document.querySelector(".cu-doc"); if (d && d.getClientRects().length) seen.push(Math.round(scrollY)); if (on) requestAnimationFrame(look); };
    requestAnimationFrame(look);
    location.hash = "#catchup/grease-or-foil"; await new Promise((r) => setTimeout(r, 400)); on = false;
    return [...new Set(seen)];
  });
  eq([jumps.length, jumps[0] > 100], [1, true], "opened again it stands at its line in the first frame: no jump from the top");
  await p.context().close();
}

eq(errors, [], "no error on any page");
await browser.close();
server.close();
console.log(`\n✓ ${pass} passed`);
