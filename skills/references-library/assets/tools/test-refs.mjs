// Offline tests for the References page: how references/README.md becomes link lists and text sections, how a
// description's (verified)/(unverified) becomes a mark, where a file of references/ opens, the papers opened last, and the words of
// both languages. No browser, no network, no libraries. What happens on the page: demo/test-papers.mjs.
//   node tools/test-refs.mjs        (Node 20.6+; run from the skill's assets/ folder or a project that copied the files)
import { register } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const find = (...rel) => rel.map((r) => path.join(here, r)).find((p) => existsSync(p));
const js = find("../site/js/refs.js", "../js/refs.js", "../../site/js/refs.js");
if (!js) { console.error("refs.js not found (looked in ../site/js, ../js, ../../site/js)"); process.exit(2); }

// md.js imports marked from /vendor/…; the parser never calls it, so a stub stands in. The files of the design system and of the
// lecture-notes reader stand beside refs.js in a site; in this library each is in its own skill.
const skills = path.join(here, "../../.."), beside = [path.dirname(js), path.join(skills, "team-site-design-system/assets"), path.join(skills, "lecture-notes-reader/assets/site/js")];
register("data:text/javascript," + encodeURIComponent(`
  import { existsSync } from "node:fs";
  import { pathToFileURL } from "node:url";
  export async function resolve(s, c, next) {
    if (s === "/vendor/marked/marked.esm.js") return { url: "data:text/javascript,export class Marked{}", shortCircuit: true };
    const f = /^\\.\\/[\\w-]+\\.js$/.test(s) ? ${JSON.stringify(beside)}.map((d) => d + s.slice(1)).find((f) => existsSync(f)) : "";
    return f ? { url: pathToFileURL(f).href, shortCircuit: true } : next(s, c);
  }`));
const files = beside.map((d) => path.join(d, "i18n.js")), i18n = pathToFileURL(files.find((f) => existsSync(f))).href;
globalThis.window = globalThis; // what the modules touch while they load
globalThis.addEventListener = () => {};
globalThis.dispatchEvent = () => true;
globalThis.document = { documentElement: {}, querySelectorAll: () => [], addEventListener: () => {}, getElementById: () => null };
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { sections, tagOf, TAG_RE } = await import(pathToFileURL(js).href);
const { newest, refsLink, paperUrl, surveyUrl } = await import(pathToFileURL(path.join(path.dirname(js), "papers.js")).href);
const { t, L } = await import(pathToFileURL(path.join(path.dirname(js), "refs-strings.js")).href);
const { D, setLang } = await import(i18n);

let passed = 0, failed = 0;
const ok = (cond, name, extra = "") => { if (cond) passed++; else { failed++; console.log("✗", name, extra); } };
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, `\n   got  ${JSON.stringify(a)}\n   want ${JSON.stringify(b)}`);

// ---------- sections() ----------
const md = `# references

Text before the first section is the file's own introduction; the page leaves it out.

## Project links
Pages the course gave us.
- [Course page](https://example.edu/c) — the brief and the schedule. (verified)
* [Data sheet](https://example.com/ds) – sensor accuracy. (unverified)
- [Bare link](https://example.org/b)

## Earlier projects
No report from earlier years was found online.

## Mixed
- [A link](https://example.org/a) — fine. (verified)
- a plain bullet, not a link

## Données & outils 2027
- [Outil](https://example.org/o) — un outil. (verified)
`;
const s = sections(md);
eq(s.map((x) => x.title), ["Project links", "Earlier projects", "Mixed", "Données & outils 2027"], "split by ## headings; the intro is left out");
eq(s.map((x) => x.id), ["sec-project-links", "sec-earlier-projects", "sec-mixed", "sec-données-outils-2027"], "ids keep letters of any language");
ok(s[0].cards && s[0].cards.length === 3, "a section of links becomes a link list", JSON.stringify(s[0].cards));
eq(s[0].lead, "Pages the course gave us.", "a sentence before the list is its lead");
eq(s[0].cards[0], { title: "Course page", url: "https://example.edu/c", desc: "the brief and the schedule. (verified)" }, "title, url and description");
eq(s[0].cards[1].desc, "sensor accuracy. (unverified)", "* bullets and an en dash work");
eq(s[0].cards[2].desc, "", "a link without a description");
ok(s[1].cards === null && s[1].md.startsWith("No report"), "a section of text is rendered as Markdown");
ok(s[2].cards === null, "one plain bullet makes the whole section Markdown (nothing is dropped)");
ok(s[3].cards && s[3].cards[0].title === "Outil", "a section title with accents and & works");
eq(sections(""), [], "an empty README → no sections");
eq(sections("## Only a title").map((x) => [x.title, x.cards, x.md]), [["Only a title", null, ""]], "a section with nothing in it");
eq(sections("##No space\n## Real\n- [A](https://example.org/) — d. (verified)").map((x) => x.title), ["Real"], "## needs a space after it");

// ---------- tagOf() and TAG_RE ----------
eq(tagOf("what it is. (verified)"), ["ok", "Verified"], "(verified) → Verified");
eq(tagOf("what it is. (unverified)"), ["guess", "Unverified"], "(unverified) → Unverified, not Verified");
eq(tagOf("what it is. (inferred)"), ["guess", "Unverified"], "the source's old word (inferred) still reads as a guess");
eq(tagOf("what it is. (Unverified)"), ["guess", "Unverified"], "case does not matter");
eq(tagOf("what it is."), null, "no mark → no tag (the lint asks for one)");
eq("the brief. (verified)".replace(TAG_RE, " ").trim(), "the brief.", "the mark is taken out of the description");
eq("a (verified) b".replace(TAG_RE, " ").trim(), "a b", "…wherever it is");

// ---------- addresses, and what was opened last ----------
eq([paperUrl("2014-quill-filling-the-gap"), surveyUrl("sandmoor")], ["#refs/papers/2014-quill-filling-the-gap", "#refs/surveys/sandmoor"], "the address of a note and of a survey");
eq(["references/notes/2014-quill.md", "references/notes/2014-quill.ko.md", "references/surveys/contact.md"].map(refsLink), ["#refs/papers/2014-quill", "#refs/papers/2014-quill", "#refs/surveys/contact"], "a link from one text to another opens in the tab, also to its Korean file");
eq(["references/README.md", "references/notes/", "references/notes/README.md", "references/notes/_template.md", "theory/heat/h1.md"].map(refsLink), ["#refs", "#refs/papers", null, null, null], "the README is the overview; what the tab does not show opens elsewhere");
eq(newest(["b", "a"], "c"), ["c", "b", "a"], "the paper opened last comes first");
eq(newest(["c", "b", "a"], "a"), ["a", "c", "b"], "opened again it moves up and stands there once");
const many = Array.from({ length: 50 }, (_, i) => "p" + i);
eq([newest(many, "new").length, newest(many, "new")[49]], [50, "p48"], "the newest 50 are kept");

// ---------- words ----------
const keys = (l) => Object.keys(D[l]).filter((k) => /^(refs|pp)\./.test(k));
const holes = (s) => [...new Set(s.match(/\{\w+\}/g))].sort().join();
eq(keys("en"), keys("ko"), "the same words in both languages, in the same order");
eq(keys("en").filter((k) => holes(D.en[k]) !== holes(D.ko[k])), [], "with the same {placeholders}");
eq(keys("ko").filter((k) => /[!！]|당신|(?<![필개주중])요(?=[\s.,?…)<]|$)/.test(D.ko[k])), [], "Korean: no 해요, no exclamation mark, no 당신");
const page = readFileSync(find("../site/refs.html", "../site/index.html", "../index.html", "../../site/index.html"), "utf8");
const src = readFileSync(js, "utf8") + readFileSync(path.join(path.dirname(js), "papers.js"), "utf8");
const used = [...src.matchAll(/"((?:refs|pp)\.[\w. ]+)"/g), ...page.matchAll(/data-i18n(?:-\w+)?="((?:refs|pp)\.[\w.]+)"/g)].map((m) => m[1]);
eq(used.filter((k) => !(k in D.en)), [], "refs.js, papers.js and the markup use no key without words");
eq(keys("en").filter((k) => !used.includes(k)), [], "and no word is left over");
const say = () => [t("refs.count", { n: 3, t: 8 }), t("refs.step", { n: 2 }), tagOf("d. (verified)")[1], L({ en: "our advisors", ko: "지도 교수" }), L("Lin group")];
eq(say(), ["3 of 8", "Task 2", "Verified", "our advisors", "Lin group"], "English");
setLang("ko");
eq(say(), ["8편 중 3편", "과제 2", "확인됨", "지도 교수", "Lin group"], "Korean, after the button in the header");
setLang("en");

// ---------- the page and the build agree ----------
const py = find("../build_refs.py", "../../build_refs.py", "build_refs.py");
if (py) {
  const pyRe = readFileSync(py, "utf8").match(/^LINK = re\.compile\(r"(.+)"\)$/m);
  const jsRe = readFileSync(js, "utf8").match(/const m = tt\.match\(\/(.+)\/\);/);
  ok(pyRe && jsRe && pyRe[1] === jsRe[1], "build_refs.py LINK and refs.js use the same link pattern", `\n   py ${pyRe && pyRe[1]}\n   js ${jsRe && jsRe[1]}`);
  const own = readFileSync(py, "utf8").match(/^COLUMNS = \[(.+)\]$/m)[1].replace(/[" ]/g, "");
  const csv = find("../references/papers.csv", "../../references/papers.csv");
  if (csv) eq(readFileSync(csv, "utf8").split("\n")[0].trim(), own, "the first row of papers.csv is what build_refs.py reads");
}

console.log(`${failed ? "✗" : "✓"} ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
