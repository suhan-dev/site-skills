// Browser tests for the Runs page, on the demo. Uses the Playwright that is already installed.
//   bash ../lecture-notes-reader/assets/fetch-vendor.sh     (once: marked and KaTeX, for the reports beside the runs)
//   node assets/demo/test-runs-ui.mjs
// It starts serve.mjs, which runs the skill's own functions on an in-memory database, and checks the list, picking and comparing, one
// run, deleting, both languages, phones, paper, and what stands there when the database did not answer or no run is there yet.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("/opt/node22/lib/node_modules/playwright")); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), PORT = 8800 + Math.floor(Math.random() * 90), BASE = `http://localhost:${PORT}`, EMPTY = `http://localhost:${PORT + 100}`;
if (!fs.existsSync(path.join(HERE, "../../../lecture-notes-reader/assets/demo/vendor/marked"))) { console.log("• run `bash skills/lecture-notes-reader/assets/fetch-vendor.sh` once: the reports beside the runs need marked and KaTeX"); process.exit(1); }
const start = (port, ...more) => new Promise((go, no) => {
  const s = spawn(process.execPath, ["--no-warnings", path.join(HERE, "serve.mjs"), String(port), ...more], { stdio: ["ignore", "pipe", "inherit"] });
  s.stdout.once("data", () => go(s));
  s.once("exit", () => no(new Error("the demo's server did not start")));
});
const servers = await Promise.all([start(PORT), start(PORT + 100, "--empty")]);

let pass = 0;
const ok = (c, msg) => { assert.ok(c, msg); pass++; console.log("  ✓ " + msg); };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log("  ✓ " + msg); };
const browser = await chromium.launch(), errors = [];
async function open(hash, { w = 1440, h = 900, lang = "", base = BASE } = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w <= 760, hasTouch: w <= 760, permissions: ["clipboard-read", "clipboard-write"] });
  if (lang) await c.addInitScript((l) => localStorage.setItem("site_lang", l), lang);
  const p = await c.newPage();
  p.setDefaultTimeout(4000);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(base + "/" + hash, { waitUntil: "networkidle" });
  return p;
}
const texts = (p, sel) => p.$$eval(sel, (els) => els.map((e) => e.textContent.replace(/\s+/g, " ").trim()));
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const tick = (p, id) => p.click(`.rn-tick:has([data-id="${id}"])`); // the label: its 44 px touch area lies over the small box
const EX = "2027-01-08_alex_explicit-41", IM = "2027-01-08_alex_implicit-41", CN = "2027-01-11_alex_crank-nicolson-41-3s", AIR = "2027-01-19_blair_air-loss-spread";

try {
  console.log("\nThe list");
  let p = await open("#reports/runs");
  eq((await texts(p, ".rn-r h3")).length, 6, "six runs");
  eq((await texts(p, ".rn-r h3"))[0], "The time constant from one noisy sensor", "the newest first");
  eq((await texts(p, "#rp-tabs a[aria-selected=true]")), ["Runs"], "the row Reports · Runs marks Runs");
  eq(await texts(p, ".rn-f button"), ["All6", "T14", "T21", "T31", "All6", "Casey1", "Blair1", "Alex4"], "chips with how many each has");
  eq(await texts(p, ".rn-r .over"), ["0.1882", "0.5431"], "only a value above its limit is red");
  eq((await texts(p, ".rn-r dl"))[1], "Time until within 1 Kmodel, mean of the rods715.3 sTime until within 1 Kmodel, 95 of 100 rods803.4 s", "the main number has its name in words, its case and its unit");
  eq((await texts(p, ".rn-check")).length, 5, "a method check says so in words on every run");
  await p.click('.rn-f [data-v="alex"]');
  eq([(await texts(p, ".rn-r h3")).length, (await texts(p, '.rn-f [data-k="task"]')).join(" ")], [4, "All4 T14 T20 T30"], "a filter counts again what the other row would leave");
  eq(await p.evaluate(() => document.activeElement.dataset.v), "alex", "and keeps the focus on its button");
  await p.click('.rn-f [data-k="task"][data-v="T2"]');
  eq(await texts(p, ".rn-list"), ["No runs match."], "nothing found is said");
  await p.click('.rn-f [data-k="task"][data-v=""]');
  await p.click('.rn-f [data-k="member"][data-v=""]');

  console.log("\nPicking and comparing");
  ok(await p.$eval(".rn-bar", (b) => b.hidden), "no bar before something is picked");
  await tick(p, EX);
  eq([await texts(p, ".rn-bar span"), await p.$eval("[data-compare]", (b) => b.disabled)], [["Pick one more run to compare."], true], "one is not enough");
  for (const id of [IM, CN, AIR]) await tick(p, id);
  eq([await texts(p, ".rn-bar span"), await p.$$eval(".rn-tick input:disabled", (l) => l.length)], [["4 runs picked"], 2], "four at most: the other boxes are off");
  await tick(p, AIR);
  await p.click("[data-compare]");
  await p.waitForSelector("#rp-runs h1");
  eq([await p.evaluate(() => location.hash), await texts(p, "#rp-runs h1")], [`#reports/runs/${EX},${IM},${CN}`, ["3 runs side by side"]], "the comparison has an address of its own");
  eq(await texts(p, "#rp-runs h2"), ["Results", "What differs"], "the results first, then what differs");
  eq(await texts(p, "#rp-runs section:nth-of-type(2) tbody th"), ["Numerics", "The runRun time"], "only the conditions that differ");
  ok(/^The same in all runs \(\d+\)$/.test((await texts(p, ".rn-same summary"))[0]) && !(await p.$eval(".rn-same", (d) => d.open)), "the equal ones are folded and counted");
  ok(/^Speedup––[\d.]+against the explicit scheme, 39 unknowns, both within 0\.1 K, cores: 1$/.test((await texts(p, "#rp-runs section:nth-of-type(1) tbody tr:last-child"))[0]), "a speedup says against what; a number that a run does not have is a dash");
  ok((await p.content()).includes("9.915×10<sup>−3</sup>"), "small numbers as powers of ten");
  await p.goto(`${BASE}/#reports/runs/${EX},${AIR}`);
  await p.waitForFunction(() => /2 runs/.test(document.querySelector("#rp-runs h1")?.textContent || ""));
  const rows = await texts(p, "#rp-runs section:nth-of-type(2) tbody tr");
  ok(rows.some((r) => r === "loss to the airModelOffOn") && rows.some((r) => r === "hloss to the air, mean–10 W/(m2 K)"), "terms of the model one by one, on or off; a parameter that only one run has");
  await p.goto(`${BASE}/#reports/runs/${EX},${EX}`);
  await p.waitForFunction(() => /same/.test(document.querySelector("#rp-runs section:nth-of-type(2)")?.textContent || ""));
  ok(true, "two equal ones: the conditions are the same");

  console.log("\nOne run");
  await p.goto(`${BASE}/#reports/runs/${CN}`);
  await p.waitForSelector(".rn-c");
  eq(await texts(p, ".rn-c>div>dt"), ["Purpose", "Target", "Model", "Parameters", "Operation", "Environment", "Numerics", "Random numbers", "The run", "Repeat check", "Baseline and limits"], "all eleven conditions, in the order of the format");
  ok((await texts(p, ".rn-warn"))[0].startsWith("Assumed values."), "a method check says what that means");
  eq(await p.$eval(".rp-meta a", (a) => a.getAttribute("href")), `#reports/runs/${EX},${CN}`, "a link to the comparison with its baseline");
  await p.click("[data-copy]");
  await p.waitForFunction(() => document.querySelector("[data-copy]").textContent === "Copied");
  eq(await p.evaluate(() => navigator.clipboard.readText()), "python3 code/rod.py records", "Copy command puts the command on the clipboard");
  await p.click("#lang-btn");
  await p.waitForFunction(() => /목적/.test(document.querySelector(".rn-c dt").textContent));
  eq([await texts(p, "#rp-runs h1"), (await texts(p, ".rn-c>div>dd"))[0]], [["Crank-Nicolson, 41 points, step 3 s"], "Which scheme is accurate enough for the study of the loss to the air"], "in Korean the frame changes, the record's own words stay");
  await p.click("#lang-btn");
  await p.goto(`${BASE}/#reports/runs/${AIR}`);
  await p.waitForFunction(() => /Rods that are cool/.test(document.querySelector("#rp-runs").textContent));
  eq([(await texts(p, ".rp-meta a")).map((x) => x.replace("↗", "")), await p.$$eval("[data-del]", (l) => l.length)], [["Note"], 0], "a table, a link to the note, and no Delete on a teammate's run");
  await p.goto(`${BASE}/#reports/runs/2027-01-01_alex_nothing`);
  await p.waitForSelector(".rn-none");
  eq(await texts(p, ".rn-none"), ["This run is not there."], "an address without a run says so");

  console.log("\nDeleting");
  await p.goto(`${BASE}/#reports/runs/${IM}`);
  await p.waitForSelector("[data-del]");
  await p.click("[data-del]");
  eq(await texts(p, "[data-del]"), ["Delete for everyone?"], "Delete asks once more");
  await p.click("[data-del]");
  await p.waitForSelector(".rn-list");
  eq([await p.evaluate(() => location.hash), (await texts(p, ".rn-r h3")).length], ["#reports/runs", 5], "then the run is gone and the list is back");

  console.log("\nWhen the database does not answer");
  await p.request.get(BASE + "/__fail/on");
  p = await open("#reports/runs");
  eq([await texts(p, "#rp-runs .no-load p"), await p.$eval(".stick", (e) => e.hidden)], [["Couldn't load this."], false], "it says that it could not be loaded, and the row stays");
  await p.request.get(BASE + "/__fail/off");
  await p.click("#rp-runs .no-load button");
  await p.waitForSelector(".rn-r");
  ok(true, "Try again brings the list");

  console.log("\nBefore the first run");
  p = await open("#reports", { base: EMPTY });
  ok(await p.$eval(".stick", (e) => e.hidden), "no row Reports · Runs");
  await p.waitForSelector("#rp-body h1");
  ok(await p.$eval("#rp-runs", (e) => e.hidden), "the reports stand there as without this skill");

  console.log("\nPhones and paper");
  for (const [w, h] of [[390, 844], [320, 568]]) {
    p = await open("#reports/runs", { w, h });
    eq(await wide(p), 0, `${w} px: the list is not wider than the screen`);
    ok(await p.$$eval(".rn-f button", (l) => l.every((b) => b.getBoundingClientRect().height >= 44)), `${w} px: chips are 44 px high`);
    await p.goto(`${BASE}/#reports/runs/${EX},${CN}`);
    await p.waitForSelector(".rn-t");
    eq(await wide(p), 0, `${w} px: the comparison scrolls inside itself`);
    await p.$eval("#rp-runs .tbl", (t) => { t.scrollLeft = 200; });
    ok(await p.$eval("#rp-runs .tbl tbody th", (th) => Math.abs(th.getBoundingClientRect().left - th.closest(".tbl").getBoundingClientRect().left) < 1), `${w} px: the names of the rows stay in sight`);
  }
  p = await open(`#reports/runs/${AIR}`, { lang: "ko" });
  eq(await texts(p, ".rn-c>div>dt").then((x) => x[0]), "목적", "a page opened in Korean is in Korean");
  await p.emulateMedia({ media: "print" });
  eq(await p.$$eval(".bar,.stick,.rn-back", (l) => l.filter((e) => getComputedStyle(e).display !== "none").length), 0, "paper holds the run alone");
  eq(errors, [], "no errors in the console");
  console.log(`\n✓ all ${pass} checks passed`);
} finally {
  await browser.close();
  for (const s of servers) { s.removeAllListeners("exit"); s.kill(); }
}
