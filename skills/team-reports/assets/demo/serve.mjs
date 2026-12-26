// A small static server for the demo. No dependencies.
//   node assets/demo/serve.mjs [port]          → http://localhost:8123/
// It serves this folder and, beside it as in a site, this skill's files, what they share with the lecture-notes reader (chapter.js,
// text-place.js, md.js, theory-strings.js, doc.css, theory.css) and the design system's files.
// marked and KaTeX come from the reader's demo: run `bash ../lecture-notes-reader/assets/fetch-vendor.sh` once first.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.join(HERE, "..", "site");
const SKILLS = path.join(HERE, "..", "..", "..");
const DS = path.join(SKILLS, "team-site-design-system", "assets"), READER = path.join(SKILLS, "lecture-notes-reader", "assets");
const FILL = { "{{SITE_NAME}}": "Example Lab" }; // the demo's placeholder values
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".md": "text/markdown; charset=utf-8",
  ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".png": "image/png" };

function fileFor(p) {
  if (p === "/" || p === "/index.html") return path.join(HERE, "index.html");
  if (p.startsWith("/vendor/")) return path.join(READER, "demo", p);
  const m = /^\/(js|css)\/([\w-]+\.(?:js|css))$/.exec(p);
  // the first folder that has the file, in the order of a site: its own skill, the reader, the design system
  if (m) return [path.join(SITE, m[1], m[2]), path.join(READER, "site", m[1], m[2]), path.join(DS, m[2])].find((f) => fs.existsSync(f)) || "";
  return path.join(HERE, p);
}

const server = http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch (e) { p = "/"; }
  const f = path.normalize(fileFor(p));
  const okRoot = [HERE, SITE, DS, READER].some((r) => f.startsWith(path.normalize(r) + path.sep));
  if (!okRoot || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    res.writeHead(404, { "Content-Type": "text/plain" });
    return res.end("not found");
  }
  const ext = path.extname(f);
  let body = fs.readFileSync(f);
  if (ext === ".html") body = Object.entries(FILL).reduce((s, [k, v]) => s.split(k).join(v), body.toString("utf8"));
  res.writeHead(200, { "Content-Type": TYPES[ext] || "application/octet-stream", "Cache-Control": "no-store" });
  res.end(req.method === "HEAD" ? undefined : body);
});
const port = +(process.argv[2] || 8123);
server.listen(port, () => console.log(`demo on http://localhost:${port}/`));
export default server;
