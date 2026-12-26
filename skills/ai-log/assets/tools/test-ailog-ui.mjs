// The AI log tab in a real browser, on the skill's demo (demo/index.html, its API inside the page): what the list shows and
// in which order, a conversation, the panes that scroll on their own, pins, deleting, the verification log, the upload keys,
// phones, another language, no connection, and a new message while the tab is open.
//   node tools/test-ailog-ui.mjs        (Playwright with Chromium; run from the library, where the design system lies beside it)
// It serves the library on a free port of 127.0.0.1 and writes nothing.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), ROOT = path.resolve(HERE, "../../..");
if (!fs.existsSync(path.join(ROOT, "skills/team-site-design-system/assets/tokens.css"))) { console.log("• the demo needs the library around it (skills/team-site-design-system): skipped"); process.exit(0); }
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { try { ({ chromium } = require("/opt/node22/lib/node_modules/playwright")); } catch { console.log("• Playwright is not installed: skipped"); process.exit(0); } }

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
const server = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(new URL(q.url, "http://x").pathname));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const DEMO = `http://127.0.0.1:${server.address().port}/skills/ai-log/assets/demo/index.html`;

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log("  ✓ " + msg); };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log("  ✓ " + msg); };
const section = (s) => console.log("\n" + s);
const browser = await chromium.launch();
async function open(hash = "#ai", { w = 1440, h = 900, q = "", clock = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w <= 760, isMobile: w <= 760 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  if (clock) await page.clock.install({ time: new Date("2027-01-21T01:00:00Z") });
  await page.goto(`${DEMO}?fresh=1${q}${hash}`);
  await page.waitForSelector("#ai-conv .ai-msgs, #ai-conv .ai-empty, #ai-checks .vf-list, #ai-side .ai-list", { timeout: 5000 });
  await page.waitForTimeout(300);
  return { page, ctx, errors };
}
const texts = (page, sel) => page.$$eval(sel, (l) => l.map((e) => e.textContent.trim()));

section("The list (1440 × 900, Alex signed in)");
let { page, ctx, errors } = await open("#ai");
eq(await texts(page, "#ai-people button"), ["Alex9", "Blair3", "Casey2"], "each member with how many conversations");
ok(await page.$eval('#ai-people [data-person="blair"]', (b) => !!b.querySelector(".ai-dot")), "a dot on a member with something new");
eq((await texts(page, "#ai-side .ai-h")).map((s) => s.split("As of")[0]), ["Pinned", "Heat flow in a rod", "Chats"], "pinned first, then the project's threads, then the chats");
eq(await page.$$eval("#ai-side .ai-g summary", (l) => l.map((e) => e.textContent)), ["Ready for review · 1", "Working · 1", "Done · 2"], "threads grouped by state, in the app's order");
ok((await texts(page, '#ai-side .ai-g[data-g$="/done"] .ai-go')).includes("Order parts for the second rod"), "a thread still 'working' after an hour of silence is shown as done");
ok(await page.$eval("#ai-conv .page-h", (e) => e.textContent) === "Sensor spacing along the rod", "nothing picked on a wide screen: the first of the list is open");
const sizes = await page.evaluate(() => ({ page: [document.scrollingElement.scrollHeight, document.scrollingElement.clientHeight], conv: [document.querySelector("#ai-conv").scrollHeight, document.querySelector("#ai-conv").clientHeight], side: [document.querySelector("#ai-side").scrollHeight, document.querySelector("#ai-side").clientHeight] }));
ok(sizes.page[0] <= sizes.page[1] && sizes.side[0] > sizes.side[1], "the page itself does not scroll; the list beside it does");
eq(await texts(page, "#ai-side .ai-chips button"), ["All", "Claude Code", "Codex", "Gemini CLI", "ChatGPT"], "a filter for each tool in the list");
await page.click('#ai-side [data-tool="codex"]');
eq(await texts(page, "#ai-side .ai-go"), ["Read the thermocouple log in Python"], "one tool");
await page.click('#ai-side [data-tool=""]');
await page.fill("#ai-side .ai-q", "bench");
eq(await texts(page, "#ai-side .ai-go"), ["Plot the bench run", "Clean the bench notes"], "search in the titles");
await page.fill("#ai-side .ai-q", "");

section("Pins: each member's own, the first pinned first");
await page.hover("#ai-side li:has(a[href$='/fit-cooling-curve'])");
await page.click("#ai-side li:has(a[href$='/fit-cooling-curve']) .ai-pin");
await page.waitForTimeout(400);
eq(await texts(page, "#ai-side .ai-pinned .ai-go"), ["Sensor spacing along the rod", "Fit the cooling curve"], "a new pin goes under the older one");
await page.goto(`${DEMO}#ai`); // loaded again, without ?fresh=1, which would begin the demo again
await page.waitForSelector("#ai-side .ai-pinned li + li");
eq(await texts(page, "#ai-side .ai-pinned .ai-go"), ["Sensor spacing along the rod", "Fit the cooling curve"], "and stays after a reload (the server keeps it)");
await page.hover("#ai-side .ai-pinned li:first-child");
await page.click("#ai-side .ai-pinned li:first-child .ai-pin");
await page.waitForTimeout(400);
eq(await texts(page, "#ai-side .ai-pinned .ai-go"), ["Fit the cooling curve"], "unpinned");

section("A conversation");
await page.goto(`${DEMO}#ai/alex/fit-cooling-curve`);
await page.waitForTimeout(600);
const conv = await page.evaluate(() => {
  const m = document.querySelector("#ai-conv .ai-msgs"), kids = [...m.children];
  const at = (sel) => kids.findIndex((e) => e.matches(sel));
  return {
    steps: m.querySelectorAll(".ai-steps").length, earlier: m.querySelector(".ai-steps summary").textContent, newAt: at(".ai-new"), last: kids.length - 1,
    notes: [...m.querySelectorAll(".ai-note summary b")].map((b) => b.textContent), chosen: m.querySelector(".ai-ask li.on span").textContent,
    table: !!m.querySelector(".ai-ai .doc table"), code: !!m.querySelector(".ai-ai .doc pre code"), link: m.querySelector('.ai-ai .doc a[href="#ai/alex/plot-bench-run"]')?.textContent,
    meta: [...document.querySelector("#ai-conv .ai-meta").children].map((e) => e.textContent.trim()),
  };
});
eq([conv.steps, conv.earlier], [1, "Earlier versions (2)"], "a checklist sent three times: the last version, the earlier ones folded under it");
eq([conv.newAt, conv.last], [conv.last - 1, conv.last], "a line above what is new since this browser last read it");
eq(conv.notes, ["To the coordinator", "From the coordinator"], "messages between threads, each way");
ok(conv.chosen.startsWith("412 s from the whole run") && conv.chosen.endsWith("Chosen"), "a decision card with the option that was chosen");
ok(conv.table && conv.code && conv.link === "the plotting thread", "Markdown: a table, code, a link to another conversation");
eq(conv.meta, ["Claude Code", "Heat flow in a rod", "Ready for review", "13 messages", "As of 1/21 Thu 09:45", "Verification · 3", "Unpin", "Delete"], "under the title: tool, project, state, count, time, its verification rows, pin (pinned above), delete");
ok(!(await page.$eval("#ai-side li.on", (li) => li.hasAttribute("data-new"))), "read to the end: it is not new any more");

section("Deleting: only one's own, with a second press");
await page.goto(`${DEMO}#ai/blair/mesh-size`);
await page.waitForTimeout(500);
ok(!(await page.$("#ai-conv .ai-del")) && !!(await page.$("#ai-conv .ai-pint")), "a teammate's conversation can be pinned, not deleted");
await page.goto(`${DEMO}#ai/alex/poster-words`);
await page.waitForTimeout(500);
await page.click("#ai-conv .ai-del");
eq(await page.$eval("#ai-conv .ai-del", (b) => b.textContent), "Delete for everyone?", "the first press asks");
await page.click("#ai-conv .ai-del");
await page.waitForTimeout(600);
ok(page.url().endsWith("#ai/alex") && !(await texts(page, "#ai-side .ai-go")).includes("Words for the poster") && (await texts(page, '#ai-people [data-person="alex"]'))[0].startsWith("Alex8"), "the second deletes it, for everyone");
eq(errors, [], "no errors in the page");
await ctx.close();

section("A new message while the tab is open");
({ page, ctx } = await open("#ai/alex/plot-bench-run", { clock: true }));
await page.evaluate(() => { document.querySelector("#ai-conv").scrollTop = 0; demo.say("The figure is in the report now, on page 3."); });
await page.clock.runFor(61_000);
await page.waitForTimeout(400);
ok((await texts(page, "#ai-conv .ai-ai .doc")).pop() === "The figure is in the report now, on page 3.", "once a minute the tab asks what changed and adds it");
ok(await page.$eval("#ai-conv .ai-meta", (e) => /4 messages/.test(e.textContent)), "the count under the title follows");
await ctx.close();

section("Verification");
({ page, ctx } = await open("#ai/checks"));
eq(await page.$$eval("#ai-checks .vf-r", (l) => l.length), 9, "every row");
eq(await texts(page, "#ai-checks .vf-h"), ["Heat modelAlex", "Solver meshBlair", "Fin equationCasey"], "a section per file, with its member");
await page.click('#ai-checks [data-k="status"][data-v="rejected"]');
eq(await page.$$eval("#ai-checks .vf-r", (l) => l.map((e) => e.id)), ["vf-alex-heat-model-02"], "a filter");
ok((await texts(page, '#ai-checks [data-k="kind"] small')).join() === "1,0", "the other filters count what they would show with it");
await page.goto(`${DEMO}#ai/checks/fit-cooling-curve`);
await page.waitForTimeout(400);
eq(await page.$$eval("#ai-checks .vf-r", (l) => l.map((e) => e.id)), ["vf-alex-heat-model-01", "vf-alex-heat-model-02", "vf-alex-heat-model-04"], "the rows of one conversation (its link under the title)");
await page.goto(`${DEMO}#ai/checks/blair-solver-mesh-01`);
await page.waitForTimeout(400);
ok(await page.$eval("#vf-blair-solver-mesh-01", (e) => e.classList.contains("on")), "the row a report cites is marked");
await ctx.close();

section("Upload keys: on the clipboard, never on the screen");
({ page, ctx } = await open("#ai"));
await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(DEMO).origin });
await page.click("#ai-add");
await page.click('#ai-dlg [data-tab="auto"]');
await page.waitForSelector("#ai-dlg .ai-keys p");
eq((await texts(page, "#ai-dlg .ai-keys p span")), ["Mac"], "the member's keys, by name");
ok(!(await page.$("#ai-dlg [data-kind]")), "one kind of record on this site: no choice of kinds");
await page.click("#ai-dlg [data-newkey]");
await page.waitForFunction(() => document.querySelectorAll("#ai-dlg .ai-keys p").length === 2);
const key = await page.evaluate(() => navigator.clipboard.readText());
ok(/^sitelog_[A-Za-z0-9]{40}$/.test(key), "a new key goes to the clipboard");
ok(!(await page.content()).includes(key) && (await page.$eval("#ai-add-note", (e) => e.textContent)) === "Copied. Go back and tell the assistant.", "and is nowhere on the page");
await page.click("#ai-dlg .ai-keys p:last-child .ai-del");
await page.waitForFunction(() => document.querySelectorAll("#ai-dlg .ai-keys p").length === 1);
eq(await texts(page, "#ai-dlg .ai-keys p span"), ["Mac"], "a key is deleted with one press");
await ctx.close();

section("Phones (390 × 844)");
({ page, ctx } = await open("#ai", { w: 390, h: 844 }));
ok(await page.$eval("#ai-layout", (e) => e.dataset.view === "list") && !(await page.$eval("#ai-conv", (e) => e.offsetParent)), "the list alone first");
await page.tap("#ai-side a[href$='/fit-cooling-curve']");
await page.waitForTimeout(600);
const ph = await page.evaluate(() => ({ view: document.querySelector("#ai-layout").dataset.view, side: !!document.querySelector("#ai-side").offsetParent, scroll: document.scrollingElement.scrollHeight > document.scrollingElement.clientHeight, top: document.querySelector("#ai-people").offsetParent }));
ok(ph.view === "conv" && !ph.side && !ph.top && ph.scroll, "a tap opens the conversation alone, and the page itself scrolls");
await page.evaluate(() => { document.scrollingElement.scrollTop = 400; });
await page.waitForTimeout(200);
const stick = await page.evaluate(() => [document.querySelector(".ai-back").getBoundingClientRect().top, document.querySelector(".bar").getBoundingClientRect().bottom]);
ok(Math.abs(stick[0] - stick[1]) < 2, "the way back stays under the header");
await page.tap(".ai-back a");
await page.waitForTimeout(400);
ok(await page.$eval("#ai-layout", (e) => e.dataset.view === "list"), "and leads to the list");
await page.tap("#ai-add");
eq(await page.$eval("#ai-dlg-body", (e) => e.textContent.trim()), "Codex, Claude Code and Gemini CLI keep their records on your computer. Open this page there to add them.", "Add conversations on a phone says where the records are");
await ctx.close();

section("Korean, and no connection");
({ page, ctx } = await open("#ai/alex/sensor-spacing"));
await page.click("#lang-btn");
await page.waitForTimeout(300);
eq([await page.$eval("#ai-tabs a", (a) => a.textContent), await page.$eval("#ai-side .ai-h", (h) => h.textContent)], ["대화 목록", "고정됨"], "the EN | KO button changes the tab");
await ctx.close();
({ page, ctx } = await open("#ai", { q: "&net=off" }));
eq(await page.$eval("#ai-conv .no-load p", (p) => p.textContent), "Couldn't load this.", "no connection: it says so, not an empty list");
await page.evaluate(() => { demo.net = "on"; });
await page.click("#ai-conv .no-load button");
await page.waitForSelector("#ai-side .ai-go");
ok((await texts(page, "#ai-side .ai-go")).length === 9, "Try again loads it");
await ctx.close();

await browser.close();
server.close();
console.log(`\n✓ all ${pass} AI log screen checks passed`);
