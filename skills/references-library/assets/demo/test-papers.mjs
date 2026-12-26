// Browser tests for the References tab, on the demo. Uses the Playwright that is already installed.
//   bash assets/fetch-vendor.sh                (once: marked and KaTeX)
//   node assets/demo/test-papers.mjs
// It serves the skills folder on a free port and checks the list, the filters and marks, a note (its title at once, one small file),
// the kept place, both languages, surveys, what stands there when a file did not come, and phones.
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
if (!existsSync(path.join(HERE, "vendor/marked/marked.esm.js"))) { console.error("first: bash assets/fetch-vendor.sh"); process.exit(2); }
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2" };
const server = http.createServer((q, r) => {
  let f = path.join(SKILLS, path.normalize(decodeURIComponent(new URL(q.url, "http://x").pathname)));
  if (existsSync(f) && statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (!existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "Content-Type": (TYPES[path.extname(f)] || "application/octet-stream") + "; charset=utf-8", "Cache-Control": "no-store" });
  r.end(readFileSync(f));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const BASE = `http://127.0.0.1:${server.address().port}/references-library/assets/demo/`;

let pass = 0;
const ok = (c, msg, extra = "") => { assert.ok(c, `${msg} ${extra}`); pass++; console.log("  ✓ " + msg); };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log("  ✓ " + msg); };
const QUILL = "2014-quill-filling-the-gap", ARDEN = "2011-arden-gap", OSTER = "2009-oster-rods-that-sag", HART = "2021-hart-side-losses";

const browser = await chromium.launch(), errors = [];
/** A page of the demo. asked: the files of data/ it asked for · fail: names that do not come · hold: names that wait for go() */
async function open(hash = "", { w = 1440, h = 900, lang = "en", fail = [], hold = [], change = null, search = "" } = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w <= 760, hasTouch: w <= 760, permissions: ["clipboard-read", "clipboard-write"] });
  await c.addInitScript((l) => { if (!localStorage.getItem("site_lang")) localStorage.setItem("site_lang", l); }, lang);
  const p = await c.newPage();
  p.setDefaultTimeout(4000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.asked = []; p.fail = new Set(fail); p.hold = new Set(hold);
  const waits = [];
  p.go = () => { p.hold.clear(); waits.splice(0).forEach((f) => f()); };
  await p.route("**/demo/data/**", async (r) => {
    const name = new URL(r.request().url()).pathname.split("/demo/data/")[1];
    p.asked.push(name);
    if (p.hold.has(name)) await new Promise((f) => waits.push(f));
    if (p.fail.has(name) || p.fail.has("*")) return r.abort();
    if (change && change[name]) return r.fulfill({ json: change[name](JSON.parse(readFileSync(path.join(HERE, "data", name), "utf8"))) });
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
const y = (p) => p.evaluate(() => Math.round(scrollY));
const scroll = async (p, to) => { await p.evaluate((n) => scrollTo({ top: n, behavior: "instant" }), to); await p.waitForTimeout(550); };
const titles = (p) => texts(p, "#pp-list .ti");
const side = (p, k, v) => p.$$eval(`#pp-side [data-k="${k}"]`, (b, v) => { b.find((x) => x.dataset.v === v).click(); }, v);

try {
  console.log("\nOverview");
  let p = await open("", { h: 500 });
  eq(await texts(p, "#rf-tabs a"), ["Overview", "Papers", "Surveys"], "three parts under one tab");
  eq(await texts(p, "#refs-toc a"), ["At a glance", "Tasks", "Project links", "Earlier projects", "Notation", "Tools"], "the contents: the project, then every section of the README");
  eq(await texts(p, "#sec-project-links .tag"), ["Verified", "Verified", "Unverified", "Unverified"], "every link has its mark");
  ok(await p.$(".refs-sec .katex-display"), "a text section shows its math");
  eq(await p.$$eval('#refs-body a[href="#refs/papers"]', (a) => a.length), 1, "a link to notes/ leads to the papers");
  await p.evaluate(() => document.querySelector("#sec-notation").scrollIntoView({ block: "start" }));
  await p.waitForTimeout(200);
  eq(await texts(p, "#refs-toc a.on"), ["Notation"], "the contents follow the reading");
  ok(!p.asked.some((x) => /ko|notes|surveys/.test(x)), "the overview in English asks for no text and nothing Korean", p.asked.join());
  const was = await top(p, "#sec-notation h2");
  await press(p, "#lang-btn"); await p.waitForTimeout(400);
  eq(await texts(p, "#refs-toc a"), ["한눈에", "과제", "프로젝트 링크", "지난 프로젝트", "기호", "도구"], "Korean: README.ko.md");
  ok(Math.abs(await top(p, "#sec-notation h2") - was) < 60, "the section that was read stays where it was, under the same address", `${was} → ${await top(p, "#sec-notation h2")}`);
  await p.context().close();

  console.log("\nThe list");
  p = await open("#refs/papers");
  const all = await titles(p);
  eq([all.length, all[0].slice(0, 15), all.at(-1)], [13, "Error estimates", "Rods that sag"], "every paper once, the newest first");
  eq(await texts(p, "#pp-n"), ["13 of 13"], "how many are shown");
  eq(await p.$$eval("#pp-list .ti", (a) => a.map((x) => x.getAttribute("href")).filter((h) => h[0] === "#").length), 6, "a paper with a note opens here, one without opens its own page");
  ok(!p.asked.some((x) => x !== "refs.json"), "the list asks for the list only", p.asked.join());
  await side(p, "topic", "Contact at the ends");
  eq(await titles(p), ["Contact resistance in clamped thermocouples↗", "Rods, ends and sides: a review", "Filling the gap", "The gap that is not there"], "a topic");
  await side(p, "org", "Sandmoor Institute of Rods");
  eq((await titles(p)).length, 3, "and an organisation");
  eq(await p.$$eval('#pp-side [data-k="topic"]', (b) => b.map((x) => [x.dataset.v, x.querySelector("small").textContent, x.disabled])), [["", "3", false], ["Contact at the ends", "3", false], ["Heat lost at the side", "1", false], ["Measuring the profile", "0", true], ["Calculating", "0", true], ["Other", "0", true]], "the counts say what a press would show; an empty one can't be pressed");
  await side(p, "topic", ""); await side(p, "org", "");
  await p.fill("#pp-q", "crept back");
  await p.waitForTimeout(300);
  eq(await titles(p), ["Filling the gap"], "the search looks inside the notes");
  ok((await texts(p, ".pp-hit"))[0].includes("foil had crept back to 70 %"), "and shows the words around the hit");
  ok(p.asked.includes("notes.json"), "the big file comes with the first word");
  await p.fill("#pp-q", "hart lin 2021"); await p.waitForTimeout(100);
  eq(await titles(p), ["Steady heat conduction in slender rods with side losses"], "names and year, in any order");
  eq(await p.$$eval("#pp-list .ve b", (b) => b.map((x) => [x.textContent, x.title])), [["B. Hart", "our advisors"], ["C. Lin", "our advisors"]], "the names that the site points out are bold");
  await p.fill("#pp-q", "zebra"); await p.waitForTimeout(100);
  eq(await texts(p, "#pp-list .none"), ["No matching papers."], "nothing found");
  await p.context().close();

  console.log("\nOne note");
  p = await open("#refs/papers", { hold: [`notes/${QUILL}.json`] });
  await press(p, `#pp-list [href$="${QUILL}"]`);
  await p.waitForTimeout(100);
  eq([await texts(p, "#pp-body h1"), await p.$$eval(".th-doc", (d) => d.length)], [["Filling the gap"], 0], "the title answers the press at once, before the text is there");
  eq(await p.$eval(".pp-text .loading", (e) => getComputedStyle(e).opacity), "0", "no \"Loading\" in the first half second");
  await p.waitForTimeout(600);
  eq(await p.$eval(".pp-text .loading", (e) => [e.textContent, getComputedStyle(e).opacity]), ["Loading", "1"], "then it says so");
  p.go(); await p.waitForTimeout(300);
  eq(await texts(p, ".th-doc h2"), ["Context", "Numbers and conditions", "What it means for our work", "Limits"], "the text takes its place; its headings have no numbers");
  eq(p.asked, ["refs.json", `notes/${QUILL}.json`], "one small file, not all notes");
  eq(await texts(p, ".pp-head .pp-meta:nth-of-type(2)>*"), ["Sandmoor Institute of Rods", "Contact at the ends", "Measurement", "Read in full"], "organisation, topic, what it rests on, how far it was read");
  eq(await p.$eval(".pp-meta a", (a) => a.getAttribute("href")), "#refs/surveys/sandmoor", "the organisation leads to its survey");
  eq(await texts(p, ".th-pn span"), ["A sleeve for the side", "The gap that is not there"], "previous and next: the papers beside it in the list");
  eq(await p.$eval('.th-doc a[href*="arden"]', (a) => a.getAttribute("href")), "#refs/papers/" + ARDEN, "a link to another note opens in the tab");
  await press(p, ".copy-link"); await p.waitForTimeout(100);
  ok((await p.evaluate(() => navigator.clipboard.readText())).endsWith("/#refs/papers/" + QUILL), "Copy link");
  await goto(p, "#refs/papers/" + HART);
  eq([await p.$$eval(".th-doc .katex-display", (k) => k.length), await p.$$eval(".th-doc table", (k) => k.length)], [1, 0], "math in a note");
  await goto(p, "#refs/papers/2016-lindqvar-sleeve");
  eq(await texts(p, ".pp-more"), ["Notes on this papersleevesleeve tables"], "two notes on one paper");
  await press(p, ".pp-more a"); await p.waitForTimeout(300);
  eq(await p.evaluate(() => location.hash), "#refs/papers/2016-lindqvar-sleeve-tables", "each leads to the other");
  ok(!(await p.$(".pp-meta a[href*='#map']")), "no link to the graph when the note has no point there");
  await p.context().close();

  console.log("\nWhat was read, what was opened");
  p = await open("#refs/papers", { change: { "refs.json": (d) => { for (const x of d.papers) for (const n of x.notes) { if (n.id === HART) { n.tick = "the-model"; n.map = true; } } return d; } } });
  eq(await p.$$eval(".pp-mk.isRead", (m) => m.map((x) => x.closest("li").querySelector(".ti").textContent)), ["The gap that is not there", "Rods that sag"], "a tick for what was ticked in Catch up");
  await goto(p, "#refs/papers/" + QUILL); await goto(p, "#refs/papers/" + HART);
  ok(await p.$(`.pp-meta a[href="#map/graph/${HART}"]`), "On the map, when the graph has the note");
  await goto(p, "#refs/papers");
  eq(await p.$$eval(".pp-mk.isOpen", (m) => m.map((x) => [x.closest("li").querySelector(".ti").textContent, x.title])), [["Steady heat conduction in slender rods with side losses", "Opened"], ["Filling the gap", "Opened"]], "a dot for what was opened here");
  await side(p, "mine", "recent");
  eq(await titles(p), ["Steady heat conduction in slender rods with side losses", "Filling the gap"], "Recently opened: the last one first");
  await side(p, "mine", "read");
  eq((await titles(p)).length, 2, "Read");
  await side(p, "mine", "");
  await p.evaluate(() => { demoTicks["the-model"] = 1; dispatchEvent(new Event("site:ticks")); });
  eq(await p.$$eval(".pp-mk.isRead", (m) => m.length), 3, "a tick from another device shows without a reload, also one under the name of its line on the path");
  await p.reload({ waitUntil: "networkidle" });
  eq(await p.$$eval(".pp-mk.isOpen", (m) => m.length), 2, "the dots stay in this browser");
  await p.context().close();

  console.log("\nThe place in a text");
  p = await open("#refs/papers/" + QUILL, { h: 500 });
  await scroll(p, 700);
  const line = await y(p);
  await goto(p, "#records"); await p.waitForTimeout(100);
  await press(p, '.tabs a[href^="#refs"]'); await p.waitForTimeout(400);
  eq([await p.evaluate(() => location.hash), await y(p)], ["#refs/papers/" + QUILL, line], "References in the header opens the paper that was open, where it was");
  await press(p, '.tabs a[href^="#refs"]'); await p.waitForTimeout(300);
  eq([await p.evaluate(() => location.hash), await y(p)], ["#refs", 0], "pressed again: the overview, from its top");
  await goto(p, "#refs/papers/" + ARDEN);
  eq(await y(p), 0, "another paper begins at its top");
  await goto(p, "#refs/papers/" + QUILL, 500);
  ok(Math.abs(await y(p) - line) <= 12, "a paper opened again starts at the line where it was left", `${line} → ${await y(p)}`);
  await scroll(p, 99999);
  await goto(p, "#refs/papers/" + ARDEN); await goto(p, "#refs/papers/" + QUILL, 500);
  eq(await y(p), 0, "one that was read to its end starts at the top");
  await goto(p, "#refs/papers");
  await scroll(p, 300);
  await goto(p, "#refs/papers/" + ARDEN); await goto(p, "#refs/papers");
  eq(await y(p), 300, "the list is where it was left");
  await p.context().close();

  console.log("\nLanguages");
  p = await open("#refs/papers/" + QUILL, { h: 500 });
  await p.evaluate(() => document.querySelector("#limits").scrollIntoView({ block: "start" })); await p.waitForTimeout(400);
  const before = await top(p, "#limits");
  await press(p, "#lang-btn"); await p.waitForTimeout(600);
  eq(await texts(p, ".th-doc h2"), ["맥락", "수치와 조건", "우리 연구에 주는 뜻", "한계"], "the Korean note");
  eq(await p.$$eval(".th-doc h2", (h) => h.map((x) => x.id)), ["context", "numbers-and-conditions", "what-it-means-for-our-work", "limits"], "its sections keep the addresses of the English ones");
  ok(Math.abs(await top(p, "#limits") - before) < 60, "and the passage that was read stays", `${before} → ${await top(p, "#limits")}`);
  eq(p.asked.filter((x) => /ko/.test(x)), ["refs-ko.json", `notes-ko/${QUILL}.json`], "one Korean list, one Korean text");
  eq(await p.$eval(".th-doc", (d) => [d.lang, d.dataset.chatPage, d.dataset.chatAlso]), ["ko", `note/${QUILL}/ko`, `note/${QUILL}`], "what the comments of the team chat need to know");
  await goto(p, "#refs/papers");
  ok((await texts(p, "#pp-list p")).includes("그리스가 끝의 계단을 1/4로 줄이고, 그 값을 유지한다"), "the lines of the list in Korean (papers.ko.csv)");
  ok((await texts(p, "#pp-list p")).includes("같은 구리를 다섯 길이로 쟀더니, 가운데가 직선보다 0.2 m에서는 2 K, 0.6 m에서는 19 K 낮았다. 대략 길이의 제곱에 비례한다."), "or the line in bold of the Korean note");
  await p.fill("#pp-q", "포일은"); await p.waitForTimeout(300);
  eq(await titles(p), ["Filling the gap"], "the search looks in both languages");
  await p.fill("#pp-q", "");
  await goto(p, "#refs/papers/" + HART);
  eq([await texts(p, ".pp-noko"), await p.$eval(".th-doc", (d) => d.lang)], [["아직 한국어로 번역되지 않았습니다."], "en"], "a note without a Korean version says so and stays English");
  await p.context().close();
  p = await open(`#refs/papers/${ARDEN}/ko`);
  eq([await texts(p, ".th-doc h2:first-child"), await texts(p, ".pp-back")], [["맥락", "수치와 조건", "우리 연구에 주는 뜻", "한계"], ["‹ Papers"]], "/ko at the end: this one text in Korean, the page in English");
  await press(p, "#lang-btn"); await press(p, "#lang-btn"); await p.waitForTimeout(400);
  eq([await p.evaluate(() => location.hash), (await texts(p, ".th-doc h2"))[0]], ["#refs/papers/" + ARDEN, "Context"], "a press on the language button ends that");
  await p.context().close();
  p = await open("#refs/papers");
  await scroll(p, 500);
  const row = await p.evaluate(() => { const li = [...document.querySelectorAll("#pp-list li")].find((x) => x.getBoundingClientRect().top >= 118); return [li.dataset.p, li.getBoundingClientRect().top]; });
  await press(p, "#lang-btn"); await p.waitForTimeout(400);
  ok(Math.abs(await p.evaluate((id) => document.querySelector(`[data-p="${id}"]`).getBoundingClientRect().top, row[0]) - row[1]) < 3, "the list: the paper at the top stays there");
  await p.context().close();

  console.log("\nSurveys");
  p = await open("#refs/surveys");
  eq(await texts(p, "#sv-toc a"), ["Sandmoor Institute of Rods: 15 years on the ends of a rod", "Contact at the ends: what is known and what is not", "1In short", "2What they found, in order", "3What we have not read", "4What it means for our work"], "all surveys, then the contents of this one, numbered");
  eq(p.asked, ["refs.json", "surveys/sandmoor.json"], "again one small file");
  await press(p, '#sv-toc [data-sec]:last-child'); await p.waitForTimeout(700);
  ok(await y(p) > 100 && (await p.evaluate(() => location.hash)) === "#refs/surveys", "the contents scroll and leave the address alone");
  await press(p, "[data-papers-of]"); await p.waitForTimeout(300);
  eq([await p.evaluate(() => location.hash), (await titles(p)).length, await p.$eval('#pp-side [data-k="org"][aria-pressed=true]', (b) => b.dataset.v)], ["#refs/papers", 3, "Sandmoor Institute of Rods"], "Papers: 3 opens the list with that filter");
  await goto(p, "#refs/surveys/contact");
  await press(p, "[data-papers-of]"); await p.waitForTimeout(300);
  eq([(await titles(p)).length, await p.$eval('#pp-side [data-k="topic"][aria-pressed=true]', (b) => b.dataset.v)], [4, "Contact at the ends"], "a survey on a topic: the papers of the topic");
  await p.context().close();
  p = await open("#refs/papers", { change: { "refs.json": (d) => ({ ...d, surveys: [], orgs: [], papers: d.papers.map((x) => ({ ...x, org: [] })) }) } });
  eq([await p.$eval("#rf-tabs a:last-child", (a) => a.hidden), (await texts(p, "#pp-side b"))], [true, ["Mine", "Topic"]], "no surveys, no organisations: neither the part nor the filter is there");
  await p.context().close();

  console.log("\nA file that did not come");
  p = await open("#refs/papers", { fail: [`notes/${QUILL}.json`] });
  await goto(p, "#refs/papers/" + QUILL);
  ok((await texts(p, ".th-doc h2")).length === 4 && p.asked.includes("notes.json"), "a small file that does not come: the text is taken from the big one");
  await p.context().close();
  p = await open("#refs/papers", { fail: [`notes/${QUILL}.json`, "notes.json"] });
  await goto(p, "#refs/papers/" + QUILL);
  eq([await texts(p, "#pp-body h1"), await texts(p, ".pp-text .no-load p"), await texts(p, ".pp-text .no-load button")], [["Filling the gap"], ["Couldn't load this."], ["Try again"]], "neither came: the title stays, and it says so under it");
  p.fail.clear();
  await press(p, ".no-load button"); await p.waitForTimeout(600);
  eq((await texts(p, ".th-doc h2")).length, 4, "Try again brings the text");
  await p.context().close();
  p = await open("#refs/papers", { fail: ["notes.json"] });
  await p.fill("#pp-q", "crept back"); await p.waitForTimeout(200);
  eq(await texts(p, "#pp-list .no-load p"), ["Couldn't load this."], "the search that can't look into the notes says so, not \"No matching papers\"");
  await p.fill("#pp-q", "oster"); await p.waitForTimeout(100);
  eq((await titles(p)).length, 2, "what the list knows is found without them");
  p.fail.clear();
  await p.fill("#pp-q", "crept back"); await p.waitForTimeout(100);
  await press(p, ".no-load button"); await p.waitForTimeout(600);
  eq(await titles(p), ["Filling the gap"], "asked again, it finds the word");
  await p.context().close();
  p = await open("#refs/papers", { fail: ["*"] });
  eq(await texts(p, "#pp-body"), ["Couldn't load this.Try again"], "no list: it says so and is not an empty list");
  p.fail.clear();
  await p.evaluate(() => dispatchEvent(new Event("online"))); await p.waitForTimeout(700);
  eq((await titles(p)).length, 13, "back online it asks by itself");
  await p.context().close();
  p = await open("#refs/papers/" + QUILL, { fail: ["refs-ko.json"] });
  await press(p, "#lang-btn"); await p.waitForTimeout(400);
  eq(await texts(p, "#pp-body .no-load p"), ["불러오지 못했습니다."], "no Korean list: it says so in Korean");
  p.fail.clear();
  await press(p, "#pp-body .no-load button"); await p.waitForTimeout(700);
  eq((await texts(p, ".th-doc h2"))[0], "맥락", "and the note is there after Try again");
  await p.context().close();

  console.log("\nPhones");
  for (const w of [320, 390]) {
    p = await open("#refs/papers", { w, h: 760 });
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w} px: the list does not move sideways`);
    if (w === 390) {
      eq(await texts(p, "#pp-picks b"), ["Topic", "University or company", "Mine"], "three pickers instead of the column");
      ok((await p.$$eval("#pp-picks label, #pp-q", (l) => l.map((x) => x.getBoundingClientRect().height))).every((x) => x >= 44), "44 px to tap");
      await p.selectOption('#pp-picks [data-k="topic"]', "Calculating");
      eq([(await titles(p)).length, (await texts(p, "#pp-picks b"))[0]], [3, "Calculating"], "a picker shows what is chosen");
    }
    await goto(p, "#refs/papers/" + QUILL);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w} px: a note does not move sideways`);
    await goto(p, "#refs/surveys/sandmoor");
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w} px: nor a survey`);
    await goto(p, "#refs");
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && await p.$eval("#refs-body .th-mtoc", (d) => d.offsetHeight >= 44), `${w} px: nor the overview; its contents fold out above it`);
    await p.context().close();
  }
  eq(errors, [], "no script error on any page");
  console.log(`\n✓ ${pass} passed`);
} catch (e) {
  console.error("\n✗ " + e.message);
  if (e.actual !== undefined) console.error("   got  " + JSON.stringify(e.actual) + "\n   want " + JSON.stringify(e.expected));
  if (errors.length) console.error("   page errors: " + errors.join(" | "));
  process.exitCode = 1;
}
await browser.close();
server.close();
