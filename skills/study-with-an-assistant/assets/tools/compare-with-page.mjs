// Does where.py count like the page? Draws every report and chapter of the repository with the page's own chapter.js in a browser without
// a window and compares the numbers of sections, equations and figures, and the addresses of the headings, with what where.py says.
//
//   node tools/compare-with-page.mjs            in a site: site/js/chapter.js, site/vendor (marked and KaTeX, fetch-vendor.sh)
//   node tools/compare-with-page.mjs --root DIR --site DIR --vendor DIR      when these lie somewhere else
//
// Run it after a change of chapter.js, md.js or where.py, not on every pull request: it takes a browser. Needs Playwright.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, or) => { const i = process.argv.indexOf("--" + k); return path.resolve(i > 0 ? process.argv[i + 1] : or); };
const ROOT = arg("root", path.join(HERE, "..")), SITE = arg("site", path.join(ROOT, "site")), VENDOR = arg("vendor", path.join(SITE, "vendor"));
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const want = JSON.parse(execFileSync("python3", [path.join(HERE, "where.py"), "--numbers"], { env: { ...process.env, WHERE_ROOT: ROOT }, maxBuffer: 1 << 28 }));
for (const f of [path.join(SITE, "js", "chapter.js"), path.join(VENDOR, "marked", "marked.esm.js"), path.join(VENDOR, "katex", "katex.min.js")])
  if (!fs.existsSync(f)) { console.error(`no file ${f}`); process.exit(2); }

const TYPES = { ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2" };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p === "/") { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); return res.end("<!doctype html><title>compare</title>"); }
  const [base, rest] = p.startsWith("/vendor/") ? [VENDOR, p.slice(8)] : [SITE, p.slice(1)], f = path.normalize(path.join(base, rest));
  if (!f.startsWith(base + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
  res.end(fs.readFileSync(f));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch(), page = await browser.newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/`);

let bad = 0;
for (const w of want) {
  const md = fs.readFileSync(path.join(ROOT, w.file), "utf8");
  const got = await page.evaluate(async ({ md, w }) => {
    const m = await import("/js/chapter.js"), id = w.file.split("/").pop().replace(/\.md$/, ""), dir = w.file.replace(/\/[^/]*$/, "");
    const c = { id, label: w.label, no: 1, title: id, md }, s = { id: w.section, chapters: [c] };
    const { html, outline } = w.section ? await m.renderChapter({ sections: [s], root: dir.replace(/\/[^/]*$/, "") }, s, c) : await m.renderReport({ md, dir });
    const t = document.createElement("template");
    t.innerHTML = html;
    return {
      ids: outline.map((h) => h.id), sections: outline.map((h) => h.num.replace(/\.$/, "")),
      equations: [...t.content.querySelectorAll("[id^='eq-']")].map((x) => x.id.slice(3)),
      figures: [...t.content.querySelectorAll("figure")].map((f) => [f.id.replace(/^fig-/, ""), decodeURIComponent((f.querySelector("img[src]")?.getAttribute("src") || "").split(/[?#]/)[0].split("/").pop())]),
    };
  }, { md, w });
  for (const k of ["ids", "sections", "equations", "figures"]) {
    if (!w[k] || JSON.stringify(w[k]) === JSON.stringify(got[k])) continue;
    const i = w[k].findIndex((x, n) => JSON.stringify(x) !== JSON.stringify(got[k][n])), n = i < 0 ? w[k].length : i;
    bad++;
    console.log(`${w.file}: ${k}, number ${n + 1}: where.py says ${JSON.stringify(w[k][n])}, the page ${JSON.stringify(got[k][n])}`);
  }
}
await browser.close();
server.close();
console.log(`${want.length} texts compared, ${bad ? bad + " differences" : "all agree with the page"}`);
process.exit(bad || !want.length ? 1 : 0);
