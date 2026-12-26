// When the intro plays, and when it does not: the demo in a browser, with reduced motion, so that Skip and the end are instant.
// The picture is not looked at here (intro-frames.mjs does that), so WebGL and the vendor files are not needed.
//   node assets/tools/test-intro.mjs        needs Playwright with Chromium; serves the repository itself
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../../..");
const TYPE = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/\/$/, "/index.html"));
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404).end(); return; }
  r.writeHead(200, { "Content-Type": TYPE[path.extname(f)] || "application/octet-stream" }).end(fs.readFileSync(f));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const URL_ = `http://127.0.0.1:${server.address().port}/skills/scroll-3d-intro/assets/demo/`;

let n = 0, bad = 0;
const is = (name, got, want) => { n++; if (got !== want) { bad++; console.log(`✗ ${name}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); } };
const browser = await chromium.launch();
const on = (p) => p.evaluate(() => document.documentElement.classList.contains("intro-on"));
const device = async (o = {}) => {
  const c = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce", ...o });
  await c.route(/^https:|\/vendor\/three\//, (r) => r.abort()); // neither the web font nor the picture is needed
  return c;
};
const open = async (c, at = "") => { const p = await c.newPage(); await p.goto(URL_ + at); await p.waitForFunction(() => window.introDebug); return p; };

const c = await device();
let p = await open(c);
is("the first opening on a device plays it", await on(p), true);
await p.click("[data-skip]");
is("Skip ends it", await on(p), false);
await p.reload(); await p.waitForFunction(() => window.introDebug);
is("not again in the same tab", await on(p), false);
p = await open(c);
is("not again in a new tab", await on(p), false);
is("the switch is on by default", await p.getAttribute("[data-intro-skip]", "aria-checked"), "true");

await p.click("[data-intro-skip]");
is("the switch goes off at the press", await p.getAttribute("[data-intro-skip]", "aria-checked"), "false");
p = await open(c);
is("with Skip the intro off a new tab plays it", await on(p), true);
await p.click("[data-skip]"); await p.reload(); await p.waitForFunction(() => window.introDebug);
is("once per tab", await on(p), false);
is("the switch is still off", await p.getAttribute("[data-intro-skip]", "aria-checked"), "false");

await p.evaluate(() => {
  location.hash = "#notes";
  const d = document.createElement("dialog"); d.id = "sheet"; d.append(document.querySelector(".ix-rows")); document.body.append(d); d.showModal();
});
await p.click("#sheet [data-replay]");
is("Replay plays it", await on(p), true);
is("and closes the sheet that it stands in", await p.evaluate(() => document.querySelector("#sheet").open), false);
await p.click("[data-skip]");
is("at its end the tab is there that was open", await p.evaluate(() => location.hash), "#notes");

const d2 = await device();
is("an address that leads somewhere opens that", await on(await open(d2, "#notes")), false);
const phone = await open(await device({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }));
is("no intro on a phone", await on(phone), false);
is("and no rows about it", await phone.isVisible(".ix-rows"), false);
is("the site's name is a link home", await phone.getAttribute(".brand", "href"), "#home");

await browser.close(); server.close();
console.log(bad ? `✗ ${bad} of ${n} checks failed` : `✓ all ${n} checks of when the intro plays passed`);
process.exit(bad ? 1 : 0);
