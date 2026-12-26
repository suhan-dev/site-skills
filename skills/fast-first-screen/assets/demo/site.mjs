// Puts a small site together from the skills this one stands on (the calendar first, then the log, the references and the chat), and
// builds it as SKILL.md says. serve.mjs shows it; test-page.mjs and the measurement run on it, so what they say holds for the steps.
// In your own site none of this is needed: the files lie beside each other already.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url)), SKILLS = path.join(HERE, "..", "..", "..");
const a = (skill, ...p) => path.join(SKILLS, skill, "assets", ...p);
const fill = (s) => s.replaceAll("{{TIMEZONE}}", "Asia/Seoul").replaceAll("{{SITE_NAME}}", "Example Lab");
const TOOL = path.join(HERE, "..", "tools", "loading.py");
export const VENDOR = [a("weekly-research-log", "demo", "vendor"), a("references-library", "demo", "vendor")].find((d) => fs.existsSync(path.join(d, "marked"))) || "";

function put(from, to) {
  if (fs.statSync(from).isDirectory()) { for (const f of fs.readdirSync(from)) put(path.join(from, f), path.join(to, f)); return; }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (/\.(js|css|html|json)$/.test(from)) fs.writeFileSync(to, fill(fs.readFileSync(from, "utf8"))); else fs.copyFileSync(from, to);
}
const read = (f) => fill(fs.readFileSync(f, "utf8"));
const piece = (html, start, end) => { const i = html.indexOf(start), j = html.indexOf(end, i); if (i < 0 || j < 0) throw new Error(`"${start}" is not there any more`); return html.slice(i, j + end.length); };

/** → dist/, in a temporary folder that goes when the program ends. before: the same site without what this skill does. */
export function build({ before = false, commit = "a1", change = null } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "first-screen-")), dist = path.join(dir, "dist");
  process.on("exit", () => fs.rmSync(dir, { recursive: true, force: true }));
  for (const f of fs.readdirSync(a("team-site-design-system"))) if (/\.(js|css)$/.test(f)) put(a("team-site-design-system", f), path.join(dist, f.endsWith(".js") ? "js" : "css", f));
  for (const s of ["shared-google-calendar", "weekly-research-log", "lecture-notes-reader", "team-chat", "references-library"]) // the last one's md.js serves the whole site
    for (const k of ["js", "css"]) for (const f of fs.readdirSync(a(s, "site", k))) if (!/^(i18n|theme|sheet|still)\.js$/.test(f)) put(a(s, "site", k, f), path.join(dist, k, f)); // these four are the design system's
  put(a("team-site-setup", "skeleton", "site", "js", "fresh.js"), path.join(dist, "js", "fresh.js"));
  put(a("references-library", "demo", "data"), path.join(dist, "data"));
  put(a("references-library", "demo", "site", "data", "problem.json"), path.join(dist, "data", "problem.json"));
  put(a("weekly-research-log", "demo", "data", "records.json"), path.join(dist, "data", "records.json"));
  if (VENDOR) put(VENDOR, path.join(dist, "vendor"));

  const team = JSON.parse(read(a("weekly-research-log", "demo", "site", "data", "team.json")));
  team.owners = [{ id: "team", label: { en: "Team", ko: "팀" }, colorId: "9" }, { id: "official", label: { en: "Official", ko: "공식" }, colorId: "11" }];
  const built = { commit, time: "2027-01-21 09:00" }, json = (n, o) => fs.writeFileSync(path.join(dist, "data", n), JSON.stringify(o));
  json("team.json", team);
  json("build.json", built);

  const cal = read(a("shared-google-calendar", "site", "calendar.html")), start = read(path.join(HERE, "..", "site", "head-start.html"));
  let html = read(path.join(HERE, "index.html"));
  const set = (k, v) => { html = html.replace(`[[${k}]]`, () => v); };
  set("calendar", piece(cal, '<section class="tab-pane" id="pane-calendar"', "</section>"));
  set("dialogs", cal.slice(cal.indexOf("<dialog")));
  set("records", piece(read(a("weekly-research-log", "site", "records.html")), '<section class="tab-pane"', "</section>"));
  set("refs", piece(read(a("references-library", "site", "refs.html")), '<section class="tab-pane"', "</section>"));
  set("head-start", before ? "" : piece(start, "<script>\n(function(w)", "</script>"));
  put(before ? path.join(HERE, "app.before.js") : path.join(HERE, "..", "site", "js", "app.example.js"), path.join(dist, "js", "app.js"));
  if (!before) put(path.join(HERE, "..", "site", "js", "later.js"), path.join(dist, "js", "later.js"));
  if (change) change(dist);

  const page = path.join(dist, "index.html"), py = (...x) => execFileSync("python3", x, { encoding: "utf8" });
  if (before) html = html.replaceAll(' media="not all"', "");
  fs.writeFileSync(page, html.replace("[[preload]]", ""));
  if (!before) {
    fs.writeFileSync(page, html.replace("[[preload]]", py(TOOL, dist, "--list").trim()));
    py("-c", `import json,sys;sys.path.insert(0,sys.argv[1]);sys.dont_write_bytecode=True
from loading import in_page,mark_files
d=sys.argv[2]
for n in ("team","build"): in_page(d,n,json.load(open(d+"/data/"+n+".json",encoding="utf-8")))
mark_files(d)`, path.dirname(TOOL), dist);
  }
  return dist;
}
