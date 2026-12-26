#!/usr/bin/env node
// What the site asks for before its first screen, what waits, and the parts that make it so (later.js, marked.js, head-start.html,
// loading.py). No browser, no network.
//   python3 build.py && node tools/test-loading.mjs [dist]
// In the skill's own folder it runs on the demo site, which it builds itself.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

const BUDGET_KB = 110;                          // the scripts of the first screen, packed: raise it only with a reason
const FOLLOW = ["chat", "push", "guide"];       // files that come after the open page stands, never before it
const PAGE_DATA = ["team", "build"];            // what the page carries itself

const HERE = path.dirname(fileURLToPath(import.meta.url)), own = fs.existsSync(path.join(HERE, "../demo/site.mjs"));
const dist = own ? (await import("../demo/site.mjs")).build() : path.resolve(process.argv[2] || path.join(HERE, "../dist"));
if (!fs.existsSync(path.join(dist, "index.html"))) { console.error("dist/ is not there: python3 build.py first"); process.exit(1); }
const read = (p) => fs.readFileSync(path.join(dist, p), "utf8"), html = read("index.html").replace(/<!--[\s\S]*?-->/g, "");
let n = 0;
const ok = (v, m) => { assert.ok(v, m); n++; console.log("  ✓ " + m); };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; console.log("  ✓ " + m); };

console.log("\nThe first screen");
const bare = (u) => u.split("?")[0], IMPORT = /^\s*(?:import\s*|(?:import|export)\b[^;"']*?[\s}]from\s*)["'](\.\/[^"']+)["']/gm;
const need = (p, seen = []) => { if (seen.includes(p)) return seen; seen.push(p); for (const m of read(p).matchAll(IMPORT)) need(path.posix.join(path.posix.dirname(p), m[1]), seen); return seen; };
const entry = bare(/<script type="module" src="([^"]+)"/.exec(html)[1]), first = need(entry), app = read(entry);
const ahead = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map((m) => bare(m[1]));
eq([...ahead].sort(), [...first].sort(), "index.html names every script that the first screen needs, and no other: they come in one go");
const lazy = [...new Set([...app.matchAll(/import\("\.\/([\w-]+)\.js"\)/g)].map((m) => `/js/${m[1]}.js`))];
ok(lazy.length > 0, `${lazy.length} parts are asked for when they are needed: ${lazy.map((p) => p.slice(4, -3)).join(", ")}`);
eq(lazy.filter((p) => first.includes(p)), [], "and none of them comes in through another file at the start");
eq(FOLLOW.map((f) => `/js/${f}.js`).filter((p) => first.includes(p)), [], "the chat, the bell and the guide are not among the first");
const kb = (l) => Math.round(l.reduce((s, p) => s + gzipSync(read(p)).length, 0) / 1e3);
ok(kb(first) < BUDGET_KB, `the first screen needs ${kb(first)} KB of code (packed), the whole site ${kb(fs.readdirSync(path.join(dist, "js")).filter((f) => f.endsWith(".js")).map((f) => "/js/" + f))} KB`);
const late = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)" media="not all"/g)].map((m) => bare(m[1]).replace(/^\/(css|vendor)\/(.*)\.css$/, "$2"));
const lists = [...app.matchAll(/^const [A-Z]+ = \[([^\]]*)\]/gm), ...app.matchAll(/tab\("[\w-]+", \[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]));
eq([...new Set(lists)].sort(), [...late].sort(), "every style sheet that waits is taken up by a tab, and a tab names no other");
eq(PAGE_DATA.filter((id) => !new RegExp(`<script type="application/json" id="${id}">[{[]`).test(html)), [], `the page carries ${PAGE_DATA.join(" and ")} itself`);

console.log("\nFiles that stay in the browser");
const sum = (p) => createHash("sha256").update(fs.readFileSync(path.join(dist, p))).digest("hex").slice(0, 12);
{
  const map = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(html)[1]).imports, js = fs.readdirSync(path.join(dist, "js")).filter((f) => f.endsWith(".js")).map((f) => "/js/" + f);
  eq(js.filter((p) => map[p] !== `${p}?h=${sum(p)}`), [], "every script has the mark of its content in the import map, so one that another one imports has it too");
  const named = [...html.matchAll(/(?:<link rel="(?:stylesheet|modulepreload)" href|<script (?:type="module" )?src)="(\/[^"]+)"/g)].map((m) => m[1]);
  eq(named.filter((u) => u.split("?h=")[1] !== sum(bare(u))), [], "and so has every file that the page names itself");
  eq(named.filter((u) => /\.js/.test(u) && map[bare(u)] !== u), [], "a script has one address only: none is loaded twice");
  ok(html.indexOf("importmap") < Math.min(...["modulepreload", '<script type="module"'].map((x) => html.indexOf(x))), "the import map stands before the first module");
}
{
  const { markedFile } = await import("../lib/marked.js"), body = "export const x = 1;\n", mark = createHash("sha256").update(body).digest("hex").slice(0, 12);
  const get = async (p, { status = 200, method = "GET" } = {}) => { let passed = 0; const r = await markedFile({ request: new Request("https://x.test" + p, { method }), next: async () => { passed++; return new Response(body, { status, headers: { "Cache-Control": "public, max-age=0" } }); } }); return r ? [r.headers.get("Cache-Control"), await r.text(), passed] : null; };
  eq(await get(`/js/util.js?h=${mark}`), ["private, max-age=31536000, immutable", body, 1], "a script under the mark of its content stays for good, and only in this browser");
  eq(await get("/js/util.js?h=000000000000"), ["public, max-age=0", body, 1], "a file of another version is answered, but not kept under the wrong mark");
  eq((await get(`/css/a.css?h=${mark}`, { status: 404 }))[0], "public, max-age=0", "nor is an error");
  eq([await get("/js/util.js"), await get(`/data/team.json?h=${mark}`), await get(`/?h=${mark}`), await get(`/api/me?h=${mark}`), await get(`/js/util.js?h=${mark}`, { method: "POST" })], [null, null, null, null, null], "files without a mark, pages, data and the API go the usual way");
}

console.log("\nOne text, one file");
{
  const lists = ["reports", "reports-ko", "theory", "theory-ko"].filter((k) => fs.existsSync(path.join(dist, "data", k + ".json")));
  if (lists.length) eq(lists.filter((k) => /"md":/.test(read(`data/${k}.json`))), [], `the lists hold titles only (${lists.join(", ")}): one text is loaded, not all of them`);
  else console.log("  (no reports and no chapters on this site)");
}

console.log("\nThe head start");
{
  const src = /<script>\s*(\(function\(w\)[\s\S]*?\}\)\(window\))\s*<\/script>/.exec(html);
  ok(src, "the page asks ahead");
  const run = (hash, answer, at = [0]) => {
    const asked = [], w = { fetch: true };
    const F = async (u) => { asked.push(u); return answer(u, asked.filter((x) => x === u).length); };
    class D extends Date { constructor(...a) { super(...(a.length ? a : [Date.UTC(2027, 0, 20, 23) + at[0]])); } static now() { return Date.UTC(2027, 0, 20, 23) + at[0]; } }
    new Function("window", "location", "fetch", "Date", "Promise", "Intl", src[1])(w, { hash }, F, D, Promise, Intl);
    return { asked, early: w.siteEarly };
  };
  const good = async (u) => "answer to " + u;
  let r = run("", good);
  eq(r.asked, ["/api/me", "/api/events?from=2026-12-07&to=2027-05-26", "/api/status"], "for the calendar: the member, its events around the team's day, its status");
  eq([await r.early("/api/me"), r.asked.length], ["answer to /api/me", 3], "the answer is handed over");
  eq([await r.early("/api/me"), r.asked.length], ["answer to /api/me", 4], "once: the next question is a new one");
  eq(run("#refs/papers", good).asked, ["/api/me"], "for another tab only the member");
  const at = [0]; r = run("", good, at); at[0] = 16_000; await r.early("/api/status");
  eq(r.asked.length, 4, "an answer older than 15 s is asked for again");
  r = run("", async (u, i) => { if (i === 1) throw new Error("offline"); return "second"; });
  eq(await r.early("/api/me"), "second", "one that failed, too");
}

console.log("\nWhat comes later");
const listeners = [];
const node = () => ({ remove() { this.gone = true; }, addEventListener() {}, querySelector: (q) => (q === "button" ? { addEventListener() {} } : null) });
Object.assign(globalThis, { window: globalThis, addEventListener: (k, f) => listeners.push([k, f]), matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  document: { documentElement: { lang: "en", dataset: {}, matches: () => false, classList: { contains: () => false, add() {}, toggle() {} }, style: { setProperty() {} } }, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: node } });
console.warn = () => {}; // a tab that could not be loaded says why
const { later, look, part, pressed, follow } = await import(pathToFileURL(path.join(dist, "js/later.js")).href);
{
  const link = { media: "not all", sheet: null }, root = { querySelector: () => link };
  let done = false; const p = look("papers", root).then(() => (done = true));
  await null; eq([link.media, done], ["all", false], "styles still on their way: asked for at once, and the tab waits for them");
  link.onload(); await p;
  eq([link.media, look("papers", root)], ["all", null], "once there, they are not waited for again");
  const there = { media: "not all", sheet: {} };
  eq([look("x", { querySelector: () => there }), there.media], [null, "all"], "styles that are there already count at once");
}
{
  let made = 0, open = true; const calls = [], x = { show: (...a) => { calls.push(a); return "up"; }, warm: () => calls.push("warm") };
  const t = later({ make: async () => { made++; return x; }, open: () => open });
  eq(made, 0, "nothing is fetched before somebody asks");
  t.warm(); await t.get();
  eq([await t.show("a", 1), made, calls], ["up", 1, ["warm", ["a", 1]]], "made once, on the way to its name or when it opens");
  await Promise.all([t.show("b"), t.show("c")]);
  eq(calls.slice(2), [["c"]], "two addresses in a row: only the last one is drawn");
  const left = t.show("d"); open = false; await left;
  eq(calls.length, 3, "a tab that was left meanwhile draws nothing");
}
{
  let tries = 0; const added = [], t = later({ make: async () => { if (++tries < 2) throw new Error("offline"); return { show: () => "up" }; }, pane: () => ({ append: (e) => added.push(e) }) });
  await t.show();
  eq([tries, added.length, added[0].className], [1, 1, "tab-fail"], "no connection: the tab says so");
  eq([await t.show(), tries, added[0].gone], ["up", 2, true], "the next opening asks again, and the line goes");
}
{
  let tries = 0; const get = part(async () => { if (++tries < 2) throw new Error("offline"); return "chat"; });
  eq([get.now, await get().catch(() => "failed"), get.now], [null, "failed", null], "a part that did not come");
  eq([await get(), await get(), get.now, tries], ["chat", "chat", "chat", 2], "is asked for again, and once it is there it stays");
  let clicks = 0, stopped = 0; const b = { isConnected: true, click: () => clicks++ }, bell = part(async () => "bell");
  pressed("#bell", bell);
  const press = () => { for (const [k, f] of listeners) if (k === "click") f({ target: { closest: (q) => (q === "#bell" ? b : null) }, preventDefault() {}, stopImmediatePropagation() { stopped++; } }); };
  press(); await bell(); await null; await null;
  eq([clicks, stopped], [1, 1], "a press on its button before it is there comes after it");
  press(); eq([clicks, stopped], [1, 1], "and later presses go straight to it");
}
{
  globalThis.requestIdleCallback = (f) => setTimeout(f, 0);
  const did = []; let go; const page = new Promise((r) => { go = r; }), one = follow(page, [async () => { await new Promise((r) => setTimeout(r, 20)); did.push("chat"); }, () => { throw new Error("offline"); }, () => did.push("bell")]);
  await new Promise((r) => setTimeout(r, 30)); eq(did, [], "the rest waits for the open page");
  go(); await one; eq(did, ["chat", "bell"], "then it comes one after the other, also after one that failed");
  await follow(new Promise(() => {}), [() => did.push("late")], 20); eq(did.at(-1), "late", "a page that never answers holds nothing up for good");
}

console.log("\nThe look at the costs (loading.py)");
{
  const out = (...a) => execFileSync("python3", ["-B", path.join(HERE, "loading.py"), dist, ...a], { encoding: "utf8" });
  ok(new RegExp(`scripts .* in \\d+ files, found in 1 round;`).test(out()), "one round: " + /scripts .*;/.exec(out())[0].replace(/\s+/g, " ").slice(0, -1));
  eq(out("--list").trim().split("\n").map((l) => /href="([^"]+)"/.exec(l)[1]).sort(), [...first].sort(), "--list gives the lines for index.html");
}
console.log(`\n✓ all ${n} checks of the loading passed`);
process.exit(0);
