// Offline tests for the guide's words: both languages hold the same keys, guide.js uses only keys that exist, a step may give
// its words in either language, and the Korean keeps to its tone. No browser, no network, no libraries.
//   node assets/demo/test-words.mjs        (Node 20.6+)
import { register } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const at = (...rel) => rel.map((r) => path.join(here, r)).find((p) => existsSync(p));
const read = (f) => readFileSync(at(f), "utf8");
// in a site i18n.js stands beside guide-strings.js; in this library it is the design system's
const i18n = pathToFileURL(at("../site/js/i18n.js", "../../../team-site-design-system/assets/i18n.js")).href;
register("data:text/javascript," + encodeURIComponent(`export const resolve = (s, c, next) => (s === "./i18n.js" ? { url: ${JSON.stringify(i18n)}, shortCircuit: true } : next(s, c));`));
globalThis.document = { documentElement: {}, querySelectorAll: () => [] }; // what setLang() touches
globalThis.window = new EventTarget();
const { t, say } = await import("../site/js/guide-strings.js");
const { D, setLang } = await import(i18n);

let passed = 0, failed = 0;
const eq = (a, b, name) => {
  if (JSON.stringify(a) === JSON.stringify(b)) { passed++; return; }
  failed++;
  console.log(`✗ ${name}\n   got  ${JSON.stringify(a)}\n   want ${JSON.stringify(b)}`);
};
const TONE = /[!！]|당신|(?<![필개주중])요(?=[\s.,?…)<"`]|$)/;

/* ---------- the two tables ---------- */
const own = (l) => Object.keys(D[l]).filter((k) => k.startsWith("guide."));
const holes = (s) => [...new Set(s.match(/\{\w+\}/g))].sort().join();
eq(own("en"), own("ko"), "the same words in both languages, in the same order");
eq(own("en").filter((k) => holes(D.en[k]) !== holes(D.ko[k])), [], "with the same {placeholders}");
eq(own("ko").filter((k) => TONE.test(D.ko[k])), [], "Korean: no 해요, no exclamation mark, no 당신");
const demo = read("index.html");
const used = [...(read("../site/js/guide.js") + demo).matchAll(/["'](guide\.\w+)["']/g)].map((m) => m[1]);
eq(used.filter((k) => !(k in D.en)), [], "guide.js and the demo use no key without words");
eq(own("en").filter((k) => !used.includes(k)), [], "and no word is left over");

/* ---------- the words of a step ---------- */
const step = { en: ({ name }) => `Welcome, ${name}`, ko: ({ name }) => `${name}님, 환영합니다` };
eq([say(step, { name: "Alex" }), say("Plain", {}), say({ en: "Only English" }, {}), t("guide.step", { n: 2, of: 6 })], ["Welcome, Alex", "Plain", "Only English", "Step 2 of 6"], "English");
setLang("ko");
eq([say(step, { name: "Alex" }), say("Plain", {}), say({ en: "Only English" }, {}), t("guide.step", { n: 2, of: 6 })], ["Alex님, 환영합니다", "Plain", "Only English", "6단계 중 2단계"], "Korean, after the button in the header");

/* ---------- the demo's tour ---------- */
const tour = demo.slice(demo.indexOf("const STEPS"), demo.indexOf("const guide ="));
const parts = tour.match(/\b(?:title|text): \{ en: /g).length;
eq([parts, (tour.match(/\bko: /g) || []).length], [12, 12], "six steps, each title and text in both languages");
eq(tour.split("\n").filter((l) => /[가-힣]/.test(l) && TONE.test(l)), [], "in the same tone");

console.log(`${failed ? "✗" : "✓"} ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
