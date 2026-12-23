// Offline tests for the words of the Theory tab and the reader: both languages hold the same keys, the pages use only keys
// that exist, and the Korean keeps to its tone. No browser, no network, no libraries.
//   node assets/demo/test-words.mjs        (Node 20.6+)
import { register } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const at = (...rel) => rel.map((r) => path.join(here, r)).find((p) => existsSync(p));
const read = (f) => readFileSync(at(f), "utf8");
// in a site i18n.js stands beside theory-strings.js; in this library it is the design system's
const i18n = pathToFileURL(at("../site/js/i18n.js", "../../../team-site-design-system/assets/i18n.js")).href;
register("data:text/javascript," + encodeURIComponent(`export const resolve = (s, c, next) => (s === "./i18n.js" ? { url: ${JSON.stringify(i18n)}, shortCircuit: true } : next(s, c));`));
globalThis.document = { documentElement: {}, querySelectorAll: () => [] }; // what setLang() touches
globalThis.window = new EventTarget();
const { t, word } = await import("../site/js/theory-strings.js");
const { D, setLang } = await import(i18n);

let passed = 0, failed = 0;
const eq = (a, b, name) => {
  if (JSON.stringify(a) === JSON.stringify(b)) { passed++; return; }
  failed++;
  console.log(`✗ ${name}\n   got  ${JSON.stringify(a)}\n   want ${JSON.stringify(b)}`);
};

/* ---------- the two tables ---------- */
const own = (l) => Object.keys(D[l]).filter((k) => /^(th|rd)\./.test(k));
const holes = (s) => [...new Set(s.match(/\{\w+\}/g))].sort().join();
eq(own("en"), own("ko"), "the same words in both languages, in the same order");
eq(own("en").filter((k) => holes(D.en[k]) !== holes(D.ko[k])), [], "with the same {placeholders}");
eq(own("ko").filter((k) => /[!！]|당신|(?<![필개주중])요(?=[\s.,?…)<]|$)/.test(D.ko[k])), [], "Korean: no 해요, no exclamation mark, no 당신");

/* ---------- every key that is used has its words ---------- */
const files = ["../site/js/theory-tab.js", "../site/js/reader.js", "../site/js/chapter.js", "../site/reader.html", "index.html"].map(read).join("\n");
const used = [...files.matchAll(/["'`]((?:th|rd)\.[A-Za-z]+)["'`]/g)].map((m) => m[1])
  .concat(["rd.prevPart", "rd.nextPart", "th.prev", "th.next"]); // reader.js puts these together from the link's class
eq([...new Set(used)].filter((k) => !(k in D.en)), [], "the two pages use no key without words");
eq(own("en").filter((k) => !used.includes(k)), [], "and no word is left over");

/* ---------- a word in the page ---------- */
eq([word("rd.toc"), t("th.no", { n: "H1" }), t("rd.part", { n: "II" })], ['<span data-i18n="rd.toc">Contents</span>', "Chapter H1", "Part II"], "English");
setLang("ko");
eq([word("rd.toc"), t("th.no", { n: "H1" }), t("rd.part", { n: "II" })], ['<span data-i18n="rd.toc">목차</span>', "H1장", "파트 II"], "Korean, after the button");

console.log(`${failed ? "✗" : "✓"} ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
