// Offline tests for the words of the bell's sheet, Lately, the notices, the "Add to Home Screen" sheet, the installed app's question
// and the test window: both languages hold the same keys, the markup and the scripts use only keys that exist, and the Korean
// keeps to its tone. No browser, no network, no libraries.
//   node assets/demo/test-words.mjs        (Node 20.6+)
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const at = (...rel) => rel.map((r) => path.join(here, r)).find((p) => existsSync(p));
const read = (f) => readFileSync(at(f), "utf8");
const { pushStrings } = await import("../site/js/push-strings.js");
// in a site i18n.js stands beside push.js; in this library it is the design system's
const { D } = await import(pathToFileURL(at("../site/js/i18n.js", "../../../team-site-design-system/assets/i18n.js")).href);
const { en, ko } = pushStrings("Lab");

let passed = 0, failed = 0;
const eq = (a, b, name) => {
  if (JSON.stringify(a) === JSON.stringify(b)) { passed++; return; }
  failed++;
  console.log(`✗ ${name}\n   got  ${JSON.stringify(a)}\n   want ${JSON.stringify(b)}`);
};

/* ---------- the two tables ---------- */
const keys = Object.keys(en);
eq(keys, Object.keys(ko), "the same words in both languages, in the same order");
eq(keys.filter((k) => en[k].includes("Lab") !== ko[k].includes("Lab")), [], "the app's name stands in the same ones");
const tags = (s) => (s.match(/<[^>]+>/g) || []).sort().join();
eq(keys.filter((k) => tags(en[k]) !== tags(ko[k])), [], "and so do the bold words");
eq(keys.filter((k) => /[!！]|당신|(?<![필개주중])요(?=[\s.,?…)<]|$)/.test(ko[k])), [], "Korean: no 해요, no exclamation mark, no 당신");
eq(keys.filter((k) => k in D.en), [], "no word says again what the design system's table has (bell, close, logout)");

/* ---------- every key that is used has its words ---------- */
const markup = read("../site/push-dialogs.html");
const js = ["push.js", "lately.js", "notices.js", "push-test.js"].map((f) => read("../site/js/" + f)).join("\n");
const inMarkup = [...markup.matchAll(/data-i18n(?:-\w+)?="([\w.]+)"/g)].map((m) => m[1]);
const inJs = [...js.matchAll(/"((?:push|install|ask|test|late|guide)\.[A-Za-z0-9]+)"/g)].map((m) => m[1]);
eq([...inMarkup, ...inJs].filter((k) => !(k in en) && !(k in D.en)), [], "the markup and the scripts use no key without words");
eq(keys.filter((k) => !inMarkup.includes(k) && !inJs.includes(k)), [], "and no word is left over");

console.log(`${failed ? "✗" : "✓"} ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
