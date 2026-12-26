// The demo's server: the page and, behind it, the skill's own functions on an in-memory database with the six runs of demo/records/.
//   bash ../lecture-notes-reader/assets/fetch-vendor.sh      once: marked and KaTeX, for the reports beside the runs
//   node assets/demo/serve.mjs [port] [--empty]              → http://localhost:8123/#reports/runs, signed in as Alex
// --empty: no run is there yet. GET /__fail/on and /__fail/off let the API answer nothing, as with a lost database.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { site, d1 } from "./site.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), SKILLS = path.join(HERE, "..", "..", "..");
const DIR = site(), from = (f) => import(pathToFileURL(path.join(DIR, f)).href);
const { onRequest: runs } = await from("functions/api/runs.js");
const { onRequestPost: run } = await from("functions/api/run.js");
const env = { DB: await d1() };
if (!process.argv.includes("--empty")) {
  // the records come in by the same way as in a site, one second apart so that their order is certain
  const { readRun, saveRun } = await from("lib/runs.js");
  for (const [i, f] of fs.readdirSync(path.join(HERE, "records")).filter((x) => x.endsWith(".json")).sort().entries()) {
    const raw = fs.readFileSync(path.join(HERE, "records", f), "utf8"), r = readRun(raw, JSON.parse(raw).id.split("_")[1]);
    if (r.error) throw new Error(`${f}: ${r.error}`);
    await saveRun(env, r.run, Date.parse(r.id.slice(0, 10)) + i * 1000);
  }
}
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf" };
const REPORTS = path.join(SKILLS, "team-reports", "assets", "demo"), VENDOR = path.join(SKILLS, "lecture-notes-reader", "assets", "demo");
const fileFor = (p) => (p === "/" ? path.join(HERE, "index.html") : /^\/(js|css)\//.test(p) ? path.join(DIR, "site", p) : p.startsWith("/vendor/") ? path.join(VENDOR, p) : path.join(REPORTS, p));

let fail = false;
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://" + req.headers.host), p = decodeURIComponent(url.pathname);
  if (p.startsWith("/__fail/")) { fail = p.endsWith("on"); res.end("ok"); return; }
  if (p.startsWith("/api/")) {
    if (fail) { res.writeHead(500, { "Content-Type": "application/json" }); res.end('{"error":"server","message":"The database didn\'t answer. Try again."}'); return; }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const request = new Request(url, { method: req.method, headers: req.headers, ...(chunks.length ? { body: Buffer.concat(chunks) } : {}) });
    const handler = p === "/api/runs" ? runs : p === "/api/run" && req.method === "POST" ? run : null;
    const r = handler ? await handler({ request, env, data: { user: { member: "alex" } } }) : new Response("{}", { status: 404 });
    res.writeHead(r.status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    res.end(await r.text());
    return;
  }
  const f = path.normalize(fileFor(p));
  if (![HERE, DIR, REPORTS, VENDOR].some((d) => f.startsWith(path.normalize(d) + path.sep)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end("not found"); return; }
  const ext = path.extname(f), body = fs.readFileSync(f);
  res.writeHead(200, { "Content-Type": TYPES[ext] || "application/octet-stream", "Cache-Control": "no-store" });
  res.end(ext === ".html" ? body.toString("utf8").replaceAll("{{SITE_NAME}}", "Example Lab") : body);
});
const port = +(process.argv.find((x) => /^\d+$/.test(x)) || 8123);
server.listen(port, "127.0.0.1", () => console.log(`demo on http://localhost:${port}/#reports/runs`));
