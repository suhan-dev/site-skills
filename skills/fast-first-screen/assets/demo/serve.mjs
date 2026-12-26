// The demo site with a small server behind it: the files with the marks (lib/marked.js), and made-up answers for the API.
//   bash ../weekly-research-log/assets/fetch-vendor.sh     once: marked and KaTeX, which the log and the references need
//   node assets/demo/serve.mjs [port] [--before] [--slow 900]      → http://localhost:8140/
// --before: the same site as it was · --slow: every answer of the API takes that many ms
import http from "node:http";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";
import { build } from "./site.mjs";
import { markedFile } from "../lib/marked.js";

const TYPE = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
const day = (now, n) => { const x = new Date(now + (9 - 7) * 36e5); x.setUTCDate(x.getUTCDate() - x.getUTCDay() + n); return x.toISOString().slice(0, 10); }; // of the week that is shown: Seoul, and the calendar's day begins at 07:00
const events = (now) => [["Weekly sync", 1, "09:00", "10:00", "team"], ["Mesh review", 1, "13:00", "14:30", "alex"], ["Lab session", 2, "13:00", "15:30", "blair"], ["Reading group", 3, "16:00", "17:30", "casey"],
  ["Office hours", 4, "10:00", "11:00", "alex"], ["Sensor check", 4, "14:00", "16:00", "casey"], ["Draft of the report", 5, "", "", "official"], ["Measurement", 5, "15:00", "18:00", "blair"], ["Weekly sync", 8, "09:00", "10:00", "team"], ["Lab session", 9, "13:00", "15:30", "blair"]]
  .map(([title, n, startTime, endTime, owner], i) => ({ id: "demo" + i, title, start: day(now, n), end: day(now, n), startTime, endTime, allDay: !startTime, owner, colorId: "", author: "alex", editor: "", location: "", memo: "", link: "", recurring: false, updated: "" }));

/** → { base, asked, hold, free, deploy, slow, close }. asked: every address that was asked for, in order · hold(p), free(p): keep the
 *  answers of an address back, and let them go · deploy(dist): another version is live from now on */
export async function serve({ dist = build(), port = 0, now = Date.now(), slow = 0 } = {}) {
  const asked = [], gates = new Map(), S = { dist, slow, down: "" };
  const api = async (url) => {
    const p = url.pathname, json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
    if (S.slow) await new Promise((r) => setTimeout(r, S.slow));
    if (p === "/api/me") return json({ auth: "google", member: "alex", seen: {}, prefs: {} });
    if (p === "/api/status") return json({ configured: true, ok: true, calendarId: "demo-calendar", calendarName: "Example Lab" });
    if (p === "/api/events") return json({ events: events(now) });
    if (p === "/api/messages") return json({ messages: [], rev: 0 });
    return json({ error: "server", message: "Not in the demo" }, 404);
  };
  const file = async (url, known) => { // as Pages does it: every file has a mark of its own, and one that the browser has already is not sent again
    const f = path.join(S.dist, url.pathname === "/" ? "index.html" : path.normalize(decodeURIComponent(url.pathname)));
    if (!f.startsWith(S.dist + path.sep) || !fs.existsSync(f) || (S.down && url.pathname.includes(S.down))) return new Response("not found", { status: 404 });
    const body = fs.readFileSync(f), etag = `"${createHash("sha256").update(body).digest("hex").slice(0, 32)}"`, headers = { ETag: etag, "Cache-Control": "public, max-age=0, must-revalidate" };
    return known === etag ? new Response(null, { status: 304, headers }) : new Response(body, { headers: { ...headers, "Content-Type": TYPE[path.extname(f)] || "application/octet-stream" } });
  };
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://" + req.headers.host), request = new Request(url, { method: req.method });
    asked.push(url.pathname + url.search);
    const gate = gates.get(url.pathname);
    if (gate) await gate.p;
    const next = () => file(url, req.headers["if-none-match"]), r = url.pathname.startsWith("/api/") ? await api(url) : (await markedFile({ request, next })) || (await next());
    const body = Buffer.from(await r.arrayBuffer()), text = body.length > 500 && /javascript|css|json|html|svg/.test(r.headers.get("Content-Type") || "");
    res.writeHead(r.status, { ...Object.fromEntries(r.headers), ...(text ? { "Content-Encoding": "gzip" } : {}) });
    res.end(text ? gzipSync(body) : body);
  });
  await new Promise((r) => server.listen(port, "127.0.0.1", r));
  return Object.assign(S, {
    base: `http://localhost:${server.address().port}/`, asked,
    hold: (p) => { let go; gates.set(p, { p: new Promise((r) => { go = r; }), go: () => go() }); },
    free: (p) => { gates.get(p).go(); gates.delete(p); },
    deploy: (d) => { S.dist = d; },
    close: () => { server.closeAllConnections(); server.close(); },
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const n = (k) => +(process.argv[process.argv.indexOf(k) + 1] || 0);
  const s = await serve({ dist: build({ before: process.argv.includes("--before") }), port: +(process.argv.slice(2).find((x) => /^\d{4,5}$/.test(x)) || 8140), slow: process.argv.includes("--slow") ? n("--slow") : 0 });
  console.log(`demo on ${s.base}`);
}
