// Browser tests for the Reports tab, on the demo reports. Uses the Playwright that is already installed.
//   bash ../lecture-notes-reader/assets/fetch-vendor.sh     (once: marked and KaTeX)
//   node assets/demo/test-reports.mjs
// It starts serve.mjs on a free port and checks the list, the numbering, links, both languages, the kept place, phones, what
// stands there when a file did not come, and paper.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("/opt/node22/lib/node_modules/playwright")); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), PORT = 8200 + Math.floor(Math.random() * 600), BASE = `http://localhost:${PORT}`;
const server = spawn(process.execPath, [path.join(HERE, "serve.mjs"), String(PORT)], { stdio: "ignore" });
await new Promise((r) => setTimeout(r, 500));

let pass = 0;
const ok = (c, msg) => { assert.ok(c, msg); pass++; console.log("  ✓ " + msg); };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log("  ✓ " + msg); };
const ROD = "2026-03-09_cooling-rod", TWO = "2026-03-16_two-sensors", START = "2026-03-02_start-here";

const browser = await chromium.launch(), errors = [];
const context = (w = 1440, h = 900) => browser.newContext({ viewport: { width: w, height: h }, isMobile: w <= 760, hasTouch: w <= 760 });
async function open(hash, { ctx = null, w, h, lang = "" } = {}) {
  const c = ctx || await context(w, h);
  if (lang) await c.addInitScript((l) => { if (!sessionStorage.getItem("t")) { sessionStorage.setItem("t", "1"); localStorage.setItem("site_lang", l); } }, lang);
  const p = await c.newPage();
  p.setDefaultTimeout(4000);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(BASE + "/" + hash, { waitUntil: "networkidle" });
  await p.waitForTimeout(300);
  return p;
}
const texts = (p, sel) => p.$$eval(sel, (els) => els.map((e) => e.textContent.replace(/\s+/g, " ").trim()));
const attr = (p, sel, a) => p.$eval(sel, (e, a) => e.getAttribute(a), a);
const lang = (p) => p.$eval("#lang-btn", (b) => b.click()); // not a real click: Playwright would scroll to the button

try {
  console.log("\nThe list and the text");
  let p = await open("");
  eq(await p.$$eval("#rp-toc .rp-list a", (a) => a.map((x) => x.getAttribute("href").slice(9))), [START, "final", TWO, ROD], "the page to begin with, the final report, then the newest");
  eq(await texts(p, "#rp-body h1"), ["Start here: two reports in ten minutes"], "without an address the first one opens");
  eq(await texts(p, "#rp-toc .rp-list small"), ["Mar 2, 2026", "Final report", "Mar 16, 2026", "Mar 9, 2026"], "each with its date, the final report by its name");
  ok((await texts(p, ".rp-meta"))[0].includes("Catch up"), "more(): a further link where the site has one");
  eq(await texts(p, ".th-pn a small"), ["Next"], "the first one has only Next");
  await p.click(`.th-doc a[href="#reports/${ROD}"]`);
  await p.waitForTimeout(400);
  eq(await texts(p, "#rp-body h1"), ["Cooling of a rod: 258 seconds, set by its length"], "a link to another report's file stays in the tab");
  eq(await texts(p, ".rp-meta>span"), ["Mar 9, 2026", "draft", "Alex, Blair"], "date, state, authors: what the report states");
  eq(await texts(p, "#rp-toc a[data-sec] .n"), ["1", "2", "3", "4"], "sections are numbered without a chapter label");
  eq(await texts(p, ".th-doc h3 .hn"), ["1.1"], "and subsections 1.1");
  eq(await p.$$eval(".th-doc .katex-display[id]", (e) => e.map((x) => x.id)), ["eq-1", "eq-2"], "equations are (1), (2)");
  ok((await texts(p, ".th-doc figcaption"))[0].startsWith("Figure 1."), "a picture is Figure 1");
  eq(await texts(p, '.th-doc a.xref[href="#fig-1"]'), ["1"], "\\ref{fig:rod} finds it by its file name");
  eq(await p.$$eval(".th-doc .xref.bad", (e) => e.length), 0, "no unknown references");
  eq(await p.$eval(".th-doc figure img", (i) => [i.getAttribute("src"), i.naturalWidth > 0]), [`/report/${ROD}/figures/rod.svg`, true], "the picture is there");
  eq(await attr(p, ".rp-meta a[target]", "href"), `https://github.com/example-org/example-lab/tree/main/report/${ROD}`, "GitHub folder leads to the report's folder");
  const hash = await p.evaluate(() => location.hash);
  await p.click('#rp-toc a[data-sec]:nth-of-type(3)');
  await p.waitForTimeout(900);
  const top = await p.$eval(".th-doc .cs:nth-of-type(4), .th-doc #what-the-model-leaves-out", () => Math.round(document.getElementById("what-the-model-leaves-out").getBoundingClientRect().top));
  ok(top >= 40 && top < 700 && (await p.evaluate(() => location.hash)) === hash, "a section in the contents scrolls there and leaves the address alone");
  eq(await attr(p, ".th-doc", "data-chat-page"), `report/${ROD}`, "comments of the English text have its page");
  eq(await attr(p, ".rp-meta .copy-link", "data-link"), `/#reports/${ROD}`, "Copy link: the address without a language");
  await p.context().close();

  console.log("\nTwo languages");
  {
    const c = await context(), asked = [];
    c.on("request", (r) => { if (/reports-ko\.json/.test(r.url())) asked.push(1); });
    p = await open("#reports/" + ROD, { ctx: c });
    eq(asked.length, 0, "a page in English never asks for the Korean texts");
    await p.evaluate(() => { const e = document.getElementById("what-decays"); scrollTo(0, e.getBoundingClientRect().top + scrollY - 250); });
    await p.waitForTimeout(200);
    const at = () => p.evaluate(() => { const l = 52 + (innerHeight - 52) / 4; const s = [...document.querySelectorAll(".th-doc .cs")]; return s.findLastIndex((x) => x.getBoundingClientRect().top < l); });
    const before = await at();
    await lang(p); await p.waitForTimeout(700);
    eq([asked.length, await texts(p, "#rp-body h1")], [1, ["막대의 냉각: 258초, 길이가 정한다"]], "EN | KO: the Korean text, asked for once");
    eq([before > 0, await at()], [true, before], "the same section stands at the reading line");
    eq(await texts(p, ".rp-meta>span"), ["2026년 3월 9일", "초안", "Alex, Blair"], "the line under the title too");
    eq([await attr(p, ".th-doc", "lang"), await attr(p, ".th-doc", "data-chat-page")], ["ko", `report/${ROD}/ko`], "the text says its language, and has a page of its own for comments");
    eq(await attr(p, ".th-doc figure img", "src"), `/report/${ROD}/figures/rod.ko.svg`, "a picture with Korean words");
    eq(await texts(p, '.th-doc a.xref[href="#fig-1"]'), ["1"], "which \\ref{fig:rod} still finds");
    await p.evaluate((id) => { location.hash = "#reports/" + id; }, TWO);
    await p.waitForTimeout(500);
    eq([await texts(p, "#rp-body h1"), (await texts(p, ".rp-meta"))[0].includes("한국어판 준비 중"), await attr(p, ".th-doc", "lang")], [["Two sensors or one: one is enough, in the middle"], true, "en"], "without a Korean version: the English one, and it says so");
    await c.close();
  }
  p = await open(`#reports/${ROD}/ko`);
  eq([await texts(p, "#rp-body h1"), await texts(p, "#rp-toc>b")], [["막대의 냉각: 258초, 길이가 정한다"], ["Reports", "Contents"]], "/ko at the end: this text in Korean on an English page");
  await lang(p); await p.waitForTimeout(400); await lang(p); await p.waitForTimeout(500);
  eq([await p.evaluate(() => location.hash), await attr(p, ".th-doc", "lang")], [`#reports/${ROD}`, "en"], "a press on EN | KO takes it out again");
  await p.context().close();

  console.log("\nThe place");
  {
    const c = await context();
    p = await open("#reports/" + ROD, { ctx: c });
    await p.evaluate(() => { const e = document.getElementById("result"); scrollTo(0, e.getBoundingClientRect().top + scrollY - 200); });
    await p.waitForTimeout(700);
    eq(await p.evaluate((k) => (JSON.parse(localStorage.getItem("site_text_at") || "{}")[k] || {}).id, "report/" + ROD), "result", "kept in this browser while reading");
    await p.close();
    p = await open("#reports/" + ROD, { ctx: c });
    const y = await p.$eval("#result", (e) => Math.round(e.getBoundingClientRect().top));
    ok(y > 60 && y < 400, `opened again it goes back there (heading at ${y} px)`);
    await p.evaluate((id) => { location.hash = "#reports/" + id; }, START);
    await p.waitForTimeout(500);
    eq(await p.evaluate(() => scrollY), 0, "a report opened for the first time starts at its top");
    await c.close();
  }

  console.log("\nPhones");
  p = await open("#reports/" + ROD, { w: 390, h: 844 });
  eq(await texts(p, ".th-mtoc summary"), ["4 reports · Contents"], "the list folds into one line that says what is in it");
  eq(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "nothing widens the page");
  await p.tap(".th-mtoc summary");
  await p.tap('.th-mtoc a[data-sec]:last-of-type');
  await p.waitForTimeout(900);
  eq(await p.$eval(".th-mtoc", (d) => d.open), false, "a press on a section closes it");
  eq(await texts(p, ".th-pn a small"), ["Previous"], "the last report ends with Previous");
  ok(await p.$eval(".rp-print", (b) => parseFloat(getComputedStyle(b, "::after").height) >= 44), "44 px to tap for the small links");
  await p.context().close();

  console.log("\nWhat did not come");
  {
    const c = await context();
    let down = true;
    await c.route("**/data/reports*.json", (r) => (down ? r.abort() : r.continue()));
    p = await open("#reports/" + ROD, { ctx: c });
    eq(await texts(p, "#rp-body .no-load p"), ["Couldn't load this."], "it says so, and not “No reports yet”");
    down = false;
    await p.click("#rp-body .no-load button"); await p.waitForTimeout(700);
    eq(await texts(p, "#rp-body h1"), ["Cooling of a rod: 258 seconds, set by its length"], "Try again opens the report that was asked for");
    await c.close();
  }
  {
    const c = await context();
    await c.route("**/data/reports.json", (r) => r.fulfill({ json: { root: "report", base: "/", repo: "", branch: "main", reports: [] } }));
    p = await open("", { ctx: c });
    eq(await texts(p, "#rp-body"), ["No reports yet."], "no report at all: one line");
    await c.close();
  }

  console.log("\nPaper");
  p = await open("#reports/" + ROD);
  await p.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
  await p.emulateMedia({ media: "print" });
  eq(await p.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.querySelector(".th-doc p")).color]), ["rgb(255, 255, 255)", "rgb(0, 0, 0)"], "black on white, also out of the dark theme");
  eq(await p.$$eval(".bar, .rp-print, .th-toc, .th-pn, .copy-link", (e) => e.filter((x) => x.getClientRects().length).length), 0, "the report alone: no header, no contents, no buttons");
  const pdf = await p.pdf({ preferCSSPageSize: true });
  ok(pdf.length > 20000, "and it prints on A4 (@page report)");
  await p.context().close();

  eq(errors, [], "no errors on any page");
  console.log(`\n${pass} checks passed`);
} finally {
  await browser.close();
  server.kill();
}
