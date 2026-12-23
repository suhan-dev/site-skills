// Offline tests for the words of the Research log tab: both languages hold the same keys, the page uses only keys that
// exist, the Korean keeps to its tone, and the dates read right in both. No browser, no network, no libraries.
//   node tools/test-records.mjs     (Node 20.6+; run from the skill's assets/ folder or a project that copied the files)
import { register } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const find = (...rel) => rel.map((r) => path.join(here, r)).find((p) => existsSync(p));
const js = find("../site/js/rec-strings.js");
// in a site i18n.js stands beside rec-strings.js; in this library it is the design system's
const i18n = pathToFileURL(find("../site/js/i18n.js", "../../../team-site-design-system/assets/i18n.js")).href;
register("data:text/javascript," + encodeURIComponent(`export const resolve = (s, c, next) => (s === "./i18n.js" ? { url: ${JSON.stringify(i18n)}, shortCircuit: true } : next(s, c));`));
const { D, setLang } = await words();
const own = (l) => Object.keys(D[l]).filter((k) => k.startsWith("rec."));

let passed = 0, failed = 0;
const ok = (cond, name, extra = "") => { if (cond) passed++; else { failed++; console.log("✗", name, extra); } };
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, `\n   got  ${JSON.stringify(a)}\n   want ${JSON.stringify(b)}`);
async function words() {
  globalThis.document = { documentElement: {}, querySelectorAll: () => [] }; // what setLang() touches
  globalThis.window = new EventTarget();
  await import(pathToFileURL(js).href);
  return import(i18n);
}

/* ---------- the two tables ---------- */
eq(own("en"), own("ko"), "the same words in both languages, in the same order");
const holes = (s) => [...new Set(s.match(/\{\w+\}/g))].sort().join();
eq(own("en").filter((k) => holes(D.en[k]) !== holes(D.ko[k])), [], "with the same {placeholders}");
eq(own("ko").filter((k) => /!|！|당신|(?<![필개주중])요(?=[\s.,?…)<]|$)/.test(D.ko[k])), [], "Korean: no 해요, no exclamation mark, no 당신");

/* ---------- every key that is used exists ---------- */
const page = find("../site/records.html", "../site/index.html");
const used = [...readFileSync(path.join(path.dirname(js), "records.js"), "utf8").matchAll(/\bt\("([\w.]+)"/g)].map((m) => m[1])
  .concat([...readFileSync(page, "utf8").matchAll(/data-i18n(?:-\w+)?="(rec\.[\w.]+)"/g)].map((m) => m[1]));
eq([...new Set(used)].filter((k) => !(k in D.en)), [], "records.js and the markup use no key without words");
eq(own("en").filter((k) => !used.includes(k)), [], "and no word is left over");

/* ---------- dates ---------- */
const { dShort, dLong, dayName, t } = await import(pathToFileURL(js).href);
eq([dShort("2027-01-05"), dLong("2027-01-05"), dayName("2027-01-11"), t("rec.week", { n: 3 })], ["Jan 5", "Tue, Jan 5", "Monday", "Week 3"], "English dates");
setLang("ko");
eq([dShort("2027-01-05"), dLong("2027-01-05"), dayName("2027-01-11"), t("rec.week", { n: 3 })], ["1.05", "1월 5일 (화)", "월요일", "3주차"], "Korean dates, after the button in the header");

console.log(`${failed ? "✗" : "✓"} ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
