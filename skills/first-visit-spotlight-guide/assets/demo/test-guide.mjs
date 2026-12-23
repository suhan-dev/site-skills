// Browser checks of the guide on the demo page: the list by itself, a chapter with its sub-tab, new features, keys, focus trap,
// read-only page, placement, phone sheet, the ways in, reduced motion. The words: tools/test-guide-text.mjs; what is kept:
// tools/test-guide-state.mjs. Those two need no browser.
//   node assets/demo/test-guide.mjs        (Playwright; serves the skills/ folder itself)
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { serveSkills } from "./shoot.mjs";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("/opt/node22/lib/node_modules/playwright")); }

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log("  ✓ " + msg); };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log("  ✓ " + msg); };
const section = (s) => console.log("\n" + s);

const { server, base } = await serveSkills();
const browser = await chromium.launch();
const errors = [];
async function open(query = "", opts = {}) {
  const ctx = opts.ctx || await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts.context });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base + query);
  return page;
}
const isOpen = (p) => p.evaluate(() => !!document.querySelector(".guide") && window.demoGuide.isOpen());
const title = (p) => p.$eval(".guide-h", (e) => e.textContent);
const rect = (p, sel) => p.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; });
const kicker = (p) => p.$eval(".guide-k", (e) => e.textContent);
const up = (p) => p.waitForSelector(".guide:not(.is-off)", { timeout: 4000 });
const gone = (p) => p.waitForSelector(".guide", { state: "detached" });
const kept = (p, who) => p.waitForTimeout(800).then(() => p.evaluate((w) => (JSON.parse(localStorage.getItem("demo_server_guide")) || {})[w], who));
const settle = (p) => p.waitForTimeout(450);
const focusIn = (p) => p.evaluate(() => document.activeElement && document.activeElement.className);

try {
  section("By itself, once: the list of chapters");
  let p = await open("?reset&as=alex");
  await up(p);
  eq([await kicker(p), await title(p)], ["Site guide", "Welcome, Alex"], "a new member gets the list shortly after the page is up");
  ok(await p.$eval(".guide", (e) => e.getAttribute("role") === "dialog" && e.getAttribute("aria-modal") === "true"), "it is a modal dialog for screen readers");
  eq(await p.$$eval(".guide-list button", (b) => b.length), 4, "one line for each chapter");
  ok(await p.$eval(".guide-hole", (e) => e.classList.contains("none")), "no hole (only the dim)");
  let pr = await rect(p, ".guide-panel");
  ok(Math.abs((pr.l + pr.r) / 2 - 720) < 2 && Math.abs((pr.t + pr.b) / 2 - 450) < 2, "and the panel is centred");
  ok(await p.evaluate(() => document.getElementById("app").inert), "the page under it is inert");
  ok(await p.evaluate(() => document.elementFromPoint(200, 300).closest(".guide") !== null), "a click on the page lands on the guide, not the page");
  eq(await focusIn(p), "guide-next", "focus is on Start");
  ok(await p.$eval(".guide-back", (e) => e.disabled && getComputedStyle(e).visibility === "hidden"), "Back is not there");

  section("A chapter: keys, focus, placement");
  await p.keyboard.press("Enter");
  await settle(p);
  eq([await kicker(p), await title(p)], ["Calendar 1 / 3", "The team's week"], "Start opens the first chapter");
  const hole = await rect(p, ".guide-hole"), grid = await rect(p, "#cal-grid");
  ok(Math.abs(hole.l - (grid.l - 6)) < 1.5 && Math.abs(hole.r - (grid.r + 6)) < 1.5, "the hole wraps the calendar with 6 px to spare");
  ok(hole.t >= (await rect(p, ".bar")).b, "and never goes under the sticky header");
  pr = await rect(p, ".guide-panel");
  ok(pr.r < hole.l - 8 || pr.l > hole.r + 8 || pr.b < hole.t - 8 || pr.t > hole.b + 8 || pr.t >= hole.b - 8, "the panel does not cover the hole");
  await p.keyboard.press("ArrowRight");
  await settle(p);
  eq(await title(p), "Adding an event", "→ goes on");
  const add = await rect(p, "#cal-add"), h3 = await rect(p, ".guide-hole");
  ok(h3.l <= add.l - 5 && h3.r >= add.r + 5 && h3.t <= add.t - 5 && h3.b >= add.b + 5, "the hole fits the button");
  pr = await rect(p, ".guide-panel");
  ok(pr.t >= h3.b + 8 && pr.l >= 16 && pr.r <= 1440 - 16, "the panel sits below it, inside a 16 px margin");
  await p.keyboard.press("ArrowLeft");
  eq(await title(p), "The team's week", "← goes back");
  const round = [];
  for (let k = 0; k < 4; k++) { await p.keyboard.press("Tab"); round.push(await focusIn(p)); }
  eq(round, ["guide-x", "guide-back", "guide-next", "guide-x"], "Tab stays inside the panel");
  await p.keyboard.press("Shift+Tab");
  eq(await focusIn(p), "guide-next", "Shift+Tab goes the other way");
  const y0 = await p.evaluate(() => scrollY);
  await p.keyboard.press("PageDown");
  await p.mouse.wheel(0, 600);
  await settle(p);
  eq(await p.evaluate(() => scrollY), y0, "the page does not scroll under it (wheel, PageDown)");
  await p.focus("#push-btn").catch(() => {});
  ok(["guide-next", "guide-x", "guide-back"].includes(await focusIn(p)), "focus cannot leave the panel");
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("ArrowRight");
  eq(await p.$eval(".guide-next", (e) => e.textContent), "Done", "the last step says Done");
  await p.keyboard.press("Enter");
  eq([await kicker(p), await p.$$eval(".guide-list i.on", (x) => x.length)], ["Site guide", 1], "and leads back to the list, with a tick");

  section("A sub-tab, and what is kept");
  await p.click('.guide-list [data-c="records"]');
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("ArrowRight");
  await settle(p);
  ok(await p.$eval("#rec-todo", (e) => !e.hidden) && (await p.evaluate(() => location.hash)) === "#records/todo", "a step opens its sub-tab itself");
  await p.click(".guide-x");
  await gone(p);
  ok(await p.evaluate(() => !document.getElementById("app").inert && ["", "#calendar"].includes(location.hash)), "the cross closes it: the page is live again, where it was");
  eq(await kept(p, "alex"), { r: ["calendar"], at: { records: 2 }, web: 3, app: null }, "the server knows what was read, where it stopped and that a computer has had the guide");
  await p.goto(base + "?as=alex");
  await p.waitForTimeout(1500);
  ok(!(await isOpen(p)), "a reload does not start it again");
  await p.evaluate(() => localStorage.removeItem("site_guide_v2_alex"));
  await p.reload();
  await p.waitForTimeout(1500);
  ok(!(await isOpen(p)), "nor does a second device");

  section("The ways in");
  await p.click("#help-btn");
  await up(p);
  eq(await kicker(p), "Calendar 1 / 3", "the question mark opens the chapter of the page");
  await p.keyboard.press("Escape");
  await gone(p);
  eq(await p.evaluate(() => document.activeElement.id), "help-btn", "and gets the focus back");
  await p.evaluate(() => { location.hash = "#records/todo"; });
  await p.click("#help-btn");
  await up(p);
  eq(await kicker(p), "Research log 3 / 3", "at the sub-tab that is open");
  await p.keyboard.press("Escape");
  await gone(p);
  eq(await p.evaluate(() => location.hash), "#records/todo", "which stays open");
  await p.click("#push-btn");
  await p.click("#push-guide");
  await up(p);
  ok(await isOpen(p) && !(await p.$eval("#push-dlg", (d) => d.open)), "Site guide closes the bell's sheet and opens the list");
  await p.keyboard.press("Escape");
  await gone(p);
  await p.click("#push-btn");
  await p.evaluate(() => window.demoGuide.start());
  ok(!(await isOpen(p)), "it never starts while a dialog is open");
  await p.context().close();

  section("New features");
  p = await open("?reset&seen=1&as=blair");
  await up(p);
  eq([await kicker(p), await title(p)], ["What's new", "2 new features"], "what came since comes by itself");
  await p.keyboard.press("Enter");
  await settle(p);
  eq([await kicker(p), await title(p), await p.evaluate(() => location.hash)], ["What's new 1 / 2", "To-do", "#records/todo"], "each at its own place");
  const todo = await rect(p, "#rec-todo"), hn = await rect(p, ".guide-hole");
  ok(Math.abs(hn.l - Math.max(4, todo.l - 6)) < 1.5, "with the light on it");
  await p.click(".guide-x");
  await gone(p);
  eq((await kept(p, "blair")).web, 2, "shown is seen, the other one is not");
  await p.goto(base + "?as=blair");
  await up(p);
  eq(await title(p), "1 new feature", "it comes with the next opening");
  await p.click(".guide-back"); // Skip all
  await gone(p);
  eq((await kept(p, "blair")).web, 3, "Skip all: none of them again");
  await p.context().close();
  p = await open("?reset&seen=1&as=blair&poll=7");
  await p.waitForTimeout(1500);
  ok(!(await isOpen(p)), "not at an opening that a notification led to");
  await p.context().close();

  section("Phones");
  p = await open("?reset&as=alex", { context: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } });
  await up(p);
  pr = await rect(p, ".guide-panel");
  eq([Math.round(pr.l), Math.round(pr.r), Math.round(pr.b)], [0, 390, 844], "the panel is a sheet across the bottom");
  ok(await p.$$eval(".guide-list button", (b) => b.every((x) => x.getBoundingClientRect().height >= 44)), "the lines of the list are 44 px targets");
  await p.keyboard.press("Enter");
  await settle(p);
  pr = await rect(p, ".guide-panel");
  const hp = await rect(p, ".guide-hole");
  ok(hp.b <= pr.t - 10 + 0.5, "the light stays above the sheet");
  ok(await p.$eval(".guide-panel", (e) => getComputedStyle(e).borderTopLeftRadius === "14px" && getComputedStyle(e).borderBottomLeftRadius === "0px"), "rounded on top only");
  await p.keyboard.press("ArrowRight");
  await settle(p);
  ok(await p.$eval(".guide-p", (e) => e.textContent.startsWith("Press an empty slot. Your name")), "phone wording (no New event button there)");
  const h3p = await rect(p, ".guide-hole"), gridp = await rect(p, "#cal-grid");
  ok(Math.abs(h3p.l - Math.max(4, gridp.l - 6)) < 1.5, "the hidden button falls back to the calendar (alt)");
  for (const b of [".guide-back", ".guide-next"]) {
    const r = await rect(p, b);
    ok(r.h >= 44 && r.w >= 44, `${b.slice(7)} is a 44 px target`);
  }
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nothing wider than the screen");
  await p.keyboard.press("Escape");
  await gone(p);
  await p.click("#push-btn");
  await p.click("#push-help");
  await up(p);
  eq(await kicker(p), "Calendar 2 / 3", "About this page behind the bell goes on where the chapter was left");
  await p.context().close();

  section("Reduced motion");
  p = await open("?reset&as=alex", { context: { reducedMotion: "reduce" } });
  await up(p);
  eq(await p.$eval(".guide", (e) => getComputedStyle(e).transitionDuration), "0s", "no fade");
  await p.keyboard.press("Enter");
  await p.waitForTimeout(50);
  const g2 = await rect(p, "#cal-grid"), h2 = await rect(p, ".guide-hole");
  ok(Math.abs(h2.l - (g2.l - 6)) < 1.5, "the light jumps, no easing");
  await p.context().close();

  eq(errors, [], "no page errors");
} finally {
  await browser.close();
  server.close();
}
console.log(`\n${pass} checks passed`);
