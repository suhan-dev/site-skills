// Checks the words of the site guide: both languages, a chapter for every tab and a step for every sub-tab, places that exist, and new
// features that are numbered and lead to a step. Run it before every pull request that adds a tab, a sub-tab or a feature.
//   node tools/test-guide-text.mjs [index.html …]        (Node 20.6+; no browser, no network, no libraries)
// Without a name it reads site/index.html, in the library the demo page.
import { register } from "node:module";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

// what the site leaves out on purpose
const NO_CHAPTER = []; // tabs, by data-tab
const NO_STEP = []; // sub-tabs, by address: "#records/archive"
const WORDS = 60; // of a step's text, at most: two or three short sentences
const TITLE = 6;

const here = path.dirname(fileURLToPath(import.meta.url));
const first = (...rel) => rel.map((r) => path.join(here, r)).find((p) => existsSync(p));
const JS = path.join(here, "../site/js");
// in a site i18n.js stands beside guide-strings.js; in the library it is the design system's
const i18n = pathToFileURL(first("../site/js/i18n.js", "../../../team-site-design-system/assets/i18n.js")).href;
register("data:text/javascript," + encodeURIComponent(`export const resolve = (s, c, next) => (s === "./i18n.js" ? { url: ${JSON.stringify(i18n)}, shortCircuit: true } : next(s, c));`));
globalThis.document = { documentElement: {}, querySelectorAll: () => [] }; // what i18n.js touches
globalThis.window = new EventTarget();
await import(pathToFileURL(path.join(JS, "guide-strings.js")).href);
const { D } = await import(i18n);
const { CHAPTERS, NEWS } = await import(pathToFileURL(path.join(JS, "guide-text.js")).href);
const { find } = await import(pathToFileURL(path.join(JS, "guide.js")).href);

const pages = process.argv.slice(2);
const html = (pages.length ? pages : [first("../site/index.html", "../demo/index.html")]).map((f) => readFileSync(f, "utf8")).join("\n");
const js = readdirSync(JS).filter((f) => f.endsWith(".js") && f !== "guide-text.js").map((f) => readFileSync(path.join(JS, f), "utf8")).join("\n");

let passed = 0, failed = 0;
const none = (list, name) => {
  if (!list.length) { passed++; console.log("  ✓ " + name); return; }
  failed++;
  console.log(`  ✗ ${name}\n      ${list.join("\n      ")}`);
};
const TONE = /[!！]|당신|(?<![필개주중])요(?=[\s.,?…)<"`]|$)/;
const same = (list) => list.filter((x, i) => list.indexOf(x) !== i);
const steps = CHAPTERS.flatMap((c) => c.steps.map((s) => ({ ...s, ref: `${c.id}/${s.id}` })));
const said = (x) => (typeof x === "function" ? [x(false), x(true)] : [x]);

/* ---------- the buttons' words ---------- */
const own = (l) => Object.keys(D[l]).filter((k) => k.startsWith("guide.")), holes = (s) => [...new Set(s.match(/\{\w+\}/g))].sort().join();
none(own("en").filter((k) => !D.ko[k] || holes(D.en[k]) !== holes(D.ko[k])).concat(own("ko").filter((k) => !D.en[k])), "the buttons: the same words and {placeholders} in both languages");
none([...js.matchAll(/["'](guide\.\w+)["']/g)].map((m) => m[1]).filter((k) => !(k in D.en)), "no button without words");
none(own("ko").filter((k) => TONE.test(D.ko[k])), "Korean: no 해요, no exclamation mark, no 당신");

/* ---------- the chapters ---------- */
none([...same(CHAPTERS.map((c) => c.id)), ...same(steps.map((s) => s.ref))], "every chapter and every step has a name of its own");
none(CHAPTERS.filter((c) => !/^[a-z][a-z0-9-]{0,31}$/.test(c.id)).map((c) => c.id), "names that the server keeps (lib/guide.js)");
const words = [...CHAPTERS.map((c) => ({ ref: c.id, title: [c.en, c.ko], text: [] })), ...CHAPTERS.filter((c) => c.more).map((c) => ({ ref: c.id + " more", title: [c.more.en, c.more.ko], text: [] })),
  ...[...steps, ...NEWS.map((x) => ({ ...x, ref: "news " + x.n }))].map((s) => ({ ref: s.ref, title: [s.en?.title, s.ko?.title], text: [s.en?.text, s.ko?.text].map((x) => (x ? said(x) : [""])) }))];
none(words.filter((w) => w.title.some((x) => !x) || w.text.flat().some((x) => !x)).map((w) => w.ref), "a title and a text in English and in Korean");
none(words.filter((w) => TONE.test([w.title[1], ...(w.text[1] || [])].join("\n"))).map((w) => w.ref), "Korean in the same tone");
none(words.filter((w) => w.title[0]?.split(" ").length > TITLE || (w.text[0] || []).some((x) => x.split(/\s+/).length > WORDS)).map((w) => w.ref), `a title of ${TITLE} words and a text of ${WORDS} at most`);

/* ---------- the page ---------- */
const tabs = [...new Set([...html.matchAll(/data-tab="([\w-]+)"/g)].map((m) => m[1]))], goes = new Set(steps.map((s) => s.go));
none(tabs.filter((x) => !NO_CHAPTER.includes(x) && !CHAPTERS.some((c) => c.id === x)), `a chapter for each of the ${tabs.length} tabs`);
const subs = [...new Set([...html.matchAll(/href="(#[\w-]+\/[\w/-]+)"/g)].map((m) => m[1]))].filter((x) => tabs.includes(x.slice(1).split("/")[0]));
none(subs.filter((x) => !NO_STEP.includes(x) && !goes.has(x)), "a step for each sub-tab that stands in the page");
none(steps.filter((s) => s.go && tabs.length && !tabs.includes(s.go.slice(1).split("/")[0])).map((s) => `${s.ref}: ${s.go}`), "no step opens a tab that is not there");
// a place may be written in the page or by a script: its name has to stand in one of them
const known = (q) => q.match(/[#.][\w-]+/g)?.every((n) => new RegExp(`["'\\s.#]${n.slice(1)}["'\\s.:>\\[]`).test(n[0] === "#" ? html + js : html + js)) ?? new RegExp(q.replace(/[^\w-]/g, ".*")).test(html + js);
none(steps.flatMap((s) => [...(s.at || []), s.alt].filter((q) => q && !known(q)).map((q) => `${s.ref}: ${q}`)), "every place of the light is in the page or made by a script");

/* ---------- the new features ---------- */
none(NEWS.filter((x, i) => !Number.isInteger(x.n) || x.n < 1 || (i && x.n <= NEWS[i - 1].n)).map((x) => "news " + x.n), "their numbers rise, none twice");
none(NEWS.filter((x, i) => !/^\d{4}-\d\d-\d\d$/.test(x.day) || (i && x.day < NEWS[i - 1].day)).map((x) => `news ${x.n}: ${x.day}`), "each has its day");
none(NEWS.filter((x) => !find(CHAPTERS, x.step)).map((x) => `news ${x.n}: ${x.step}`), "each leads to a step that is there");

console.log(`\n${failed ? "✗" : "✓"} ${passed} passed, ${failed} failed (${CHAPTERS.length} chapters, ${steps.length} steps, ${NEWS.length} features)`);
process.exit(failed ? 1 : 0);
