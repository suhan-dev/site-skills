// Puts a small site together from the skills this one stands on, in a temporary folder, and makes the four changes of SKILL.md's
// steps to it. The demo (serve.mjs) and the tests run on that copy, so what they show is what the steps give.
// In your own site none of this is needed: the files lie beside each other already.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url)), SKILLS = path.join(HERE, "..", "..", "..");
const FILL = { "{{SITE_NAME}}": "Example Lab", "{{SITE_SHORT_NAME}}": "Lab", "{{SITE_ORIGIN}}": "https://example-lab.pages.dev", "{{PAGES_PROJECT}}": "example-lab", "{{REPO}}": "example-org/example-lab", "{{TIMEZONE}}": "Asia/Seoul", "{{GOOGLE_HD}}": "example.edu" };
const TEXT = /\.(js|mjs|py|html|css|json|md)$/;

function put(from, to) {
  if (fs.statSync(from).isDirectory()) { for (const f of fs.readdirSync(from)) if (!/^(demo|vendor|__pycache__)$/.test(f)) put(path.join(from, f), path.join(to, f)); return; }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (!TEXT.test(from)) { fs.copyFileSync(from, to); return; }
  fs.writeFileSync(to, Object.entries(FILL).reduce((s, [k, v]) => s.replaceAll(k, v), fs.readFileSync(from, "utf8")));
}
/** Changes one place of a file; a place that is not there means that a step no longer fits, and stops. */
function change(file, was, now) {
  const s = fs.readFileSync(file, "utf8");
  if (!s.includes(was)) throw new Error(`${file}: "${was}" is not there any more; correct SKILL.md, step 2, too`);
  fs.writeFileSync(file, s.replace(was, now));
}

/** → the folder: lib/, functions/, site/js, site/css, tools/. It is removed when the program ends. */
export function site() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "runs-site-"));
  process.on("exit", () => fs.rmSync(dir, { recursive: true, force: true }));
  const a = (skill, ...p) => path.join(SKILLS, skill, "assets", ...p);
  for (const f of fs.readdirSync(a("team-site-design-system"))) if (/\.(js|css)$/.test(f)) put(a("team-site-design-system", f), path.join(dir, "site", f.endsWith(".js") ? "js" : "css", f));
  for (const [skill, ...parts] of [["cloudflare-free-plan", "lib"], ["google-signin-team-gate", "lib", "functions"], ["lecture-notes-reader", "site"], ["team-reports", "site"], ["ai-log", "lib", "functions", "site", "conversations"], ["run-records", "lib", "functions", "site", "tools"]])
    for (const p of parts) put(a(skill, p), path.join(dir, p));
  // step 2 of SKILL.md
  change(path.join(dir, "lib/conversations.js"), 'export const SCOPES = ["ailog"];', 'export const SCOPES = ["ailog", "sim"];');
  change(path.join(dir, "lib/upload-gate.js"), '{ "/api/ailog": "ailog" }', '{ "/api/ailog": "ailog", "/api/run": "sim" }');
  // ai-log's own step 3: the gate asks for upload keys right after the public files
  const gate = path.join(dir, "functions/_middleware.js");
  change(gate, "\n// The site's gate.", '\nimport { uploadGate } from "../lib/upload-gate.js";\n\n// The site\'s gate.');
  change(gate, "return secure(await next());\n  const machine", "return secure(await next());\n  const up = await uploadGate(ctx);\n  if (up) return secure(up);\n  const machine");
  fs.writeFileSync(path.join(dir, "package.json"), '{"type":"module"}\n');
  return dir;
}

/** D1 as far as the site uses it, on SQLite in memory (node:sqlite, Node 22.13 or later). */
export async function d1() {
  const { DatabaseSync } = await import("node:sqlite");
  const s = new DatabaseSync(":memory:");
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    run: async () => { const r = s.prepare(sql).run(...args); return { results: [], meta: { changes: Number(r.changes) } }; },
    all: async () => ({ results: s.prepare(sql).all(...args) }),
    first: async () => s.prepare(sql).get(...args) ?? null,
  });
  return { prepare: (sql) => stmt(sql), batch: async (l) => { const out = []; for (const x of l) out.push(await x.run()); return out; }, raw: s };
}
