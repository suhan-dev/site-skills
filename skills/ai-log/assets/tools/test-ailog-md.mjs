// Checks of site/js/ailog-md.js: the Markdown of a conversation can never act on the page.
//
//   node tools/test-ailog-md.mjs                       against marked, wherever it is found, and the demo's stand-in
//   AILOG_MARKED=path/to/marked.esm.js node tools/test-ailog-md.mjs
//
// marked is looked for in AILOG_MARKED, site/vendor/ and demo/vendor/ (lecture-notes-reader/assets/fetch-vendor.sh puts it
// there); without it only the stand-in (demo/marked-lite.js) is checked, and the script says so.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = fs.readFileSync(path.join(HERE, "site/js/ailog-md.js"), "utf8");
const places = [process.env.AILOG_MARKED, "site/vendor/marked/marked.esm.js", "demo/vendor/marked/marked.esm.js", "../../lecture-notes-reader/assets/demo/vendor/marked/marked.esm.js"]
  .filter(Boolean).map((p) => path.resolve(HERE, p));
const marked = places.find((p) => fs.existsSync(p));
const lite = path.join(HERE, "demo/marked-lite.js");
const subjects = [...(marked ? [["marked", marked]] : []), ...(fs.existsSync(lite) ? [["demo stand-in", lite]] : [])];
if (!marked) console.log("• marked not found (AILOG_MARKED, site/vendor/, demo/vendor/): only the demo's stand-in is checked");
if (!subjects.length) { console.log("✗ nothing to check"); process.exit(1); }

let pass = 0;
const ok = (cond, name, extra = "") => { assert.ok(cond, `${name} ${extra}`); pass++; console.log("  ✓", name); };

for (const [name, file] of subjects) {
  console.log(`\n${name} (${path.relative(HERE, file)})`);
  const code = SRC.replace('"/vendor/marked/marked.esm.js"', JSON.stringify(pathToFileURL(file).href));
  const { renderSafe, SAFE_LINK } = await import("data:text/javascript;base64," + Buffer.from(code).toString("base64"));
  const r = (s) => renderSafe(s);

  let h = await r("look: <script>alert(1)</script> and <img src=x onerror=alert(1)>");
  ok(!/<script|<img/i.test(h) && h.includes("&lt;script&gt;") && h.includes("&lt;img"), "HTML in a message is shown as typed", h);
  h = await r("<div onclick=\"x()\">block</div>");
  ok(!/<div/i.test(h) && h.includes("&lt;div"), "a block of HTML too", h);
  h = await r("[click](javascript:alert(1)) and [file](file:///etc/hosts) and [page](notes.md)");
  ok(!/<a /.test(h) && /click/.test(h) && /file/.test(h) && /page/.test(h), "a link to anything but a web page or a conversation is only its words", h);
  h = await r("[the site](https://example.org/a?b=1&c=2)");
  ok(h.includes('<a href="https://example.org/a?b=1&amp;c=2" target="_blank" rel="noopener">the site</a>'), "a web page opens in a new tab", h);
  h = await r("see [the mesh thread](#ai/blair/mesh-size)");
  ok(h.includes('<a href="#ai/blair/mesh-size">the mesh thread</a>'), "another conversation stays in the site", h);
  ok(!SAFE_LINK.test("#ai/blair/mesh-size/../x\" onclick=") && !SAFE_LINK.test("#calendar"), "only #ai/<member>/<id> of the site's own addresses");
  h = await r("![a plot of the bench run](https://example.org/p.png)");
  ok(!/<img/.test(h) && h.includes("a plot of the bench run"), "a picture becomes its words", h);
  h = await r("first line\nsecond line");
  ok(/first line<br>\s*second line/.test(h), "a line break is a line break", h);
  h = await r("**폭(width)**은 2 mm");
  ok(h.includes("<strong>폭(width)</strong>은"), "bold Korean before a particle", h);
  h = await r("```\n<b>bold?</b>\n```");
  ok(h.includes("&lt;b&gt;bold?&lt;/b&gt;") && !h.includes("<b>"), "code keeps its signs", h);
  h = await r("| a | b |\n|---|---|\n| 1 | 2 |");
  ok(/<table>[\s\S]*<td>1<\/td>/.test(h), "a table", h);
  h = await r("the time constant $\\tau$ and $$T(t)$$");
  ok(h.includes("$\\tau$") && h.includes("$$T(t)$$"), "math without KaTeX stays as typed", h);
  h = await r("MATHPH7X typed by hand, and $x$");
  ok(h.includes("MATHPH7X"), "the placeholder's own letters typed in a message do no harm", h);
  h = await r("\ue000not bold\ue001");
  ok(!h.includes("<strong>"), "the marks of the Korean fix cannot be typed in", h);
}
console.log(`\n✓ all ${pass} Markdown checks passed`);
