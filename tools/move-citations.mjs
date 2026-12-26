// The pages cite code by line (`push.js:48-66`, catchup.css:9 and then (:10), [tokens.css:99](…/tokens.css#L99)). When the code
// changes, the lines move. This moves the numbers with the code, and names every citation whose own lines were changed, so that a
// person reads those again.
//   node tools/move-citations.mjs            what would change
//   node tools/move-citations.mjs --write    write the new numbers
// A line of a page was right when it was last written: git blame says in which commit, and the code of that commit is compared with
// the code of today. So write a page and the code it cites in one commit, and commit before the next run.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const write = process.argv.includes("--write");
const git = (...a) => execFileSync("git", ["-C", ROOT, ...a], { encoding: "utf8", maxBuffer: 1 << 28 });

const EXT = "js|mjs|css|html|py|md|sh|svg|toml|yml|txt|json";
const CITE = new RegExp(`\\.(${EXT})(:\\d|#L\\d)`);
// a file with a line, a line alone, or a file named without a line ("Strings: `chat-strings.js` (`:7-13`)")
const PLAIN = new RegExp(`(^|[\\s\`(,;])(?:([A-Za-z0-9_./-]+\\.(?:${EXT}))(?![\\w#])(?!:\\d)|([A-Za-z0-9_./-]+\\.(?:${EXT}))?:(\\d+)(?:([–-])(\\d+))?(?![\\d:]))`, "g");
const LINK = /\[([^\]]*?)(:\d+(?:[–-]\d+)?)?\]\(([^)\s#]+)#L(\d+)(?:-L?(\d+))?\)/g;

const now = new Set(git("ls-files").trim().split("\n"));
const DOCS = [...now].filter((f) => /^(docs\/design\/(ux|components|screens)\.md|skills\/[^/]+\/(SKILL\.md|references\/.*\.md))$/.test(f));
// the short names of docs/design/ux.md, "How to read the citations"
const SHORT = Object.fromEntries([...fs.readFileSync(path.join(ROOT, "docs/design/ux.md"), "utf8").matchAll(/^\| `([a-z]+\/)` \| `([^`]+)` \|$/gm)].map((m) => [m[1], m[2]]));

/** The repository at a commit: its files, their lines, and where a line stands today. */
const worlds = new Map();
function world(commit) {
  if (worlds.has(commit)) return worlds.get(commit);
  const files = git("ls-tree", "-r", "--name-only", commit).trim().split("\n").filter((f) => new RegExp(`^skills/.*\\.(${EXT})$`).test(f));
  const lines = {}, hunks = {}, maps = new Map();
  const all = execFileSync("git", ["-C", ROOT, "cat-file", "--batch"], { input: files.map((f) => `${commit}:${f}\n`).join(""), maxBuffer: 1 << 28 });
  let at = 0;
  for (const f of files) {
    const end = all.indexOf(10, at), n = +all.toString("latin1", at, end).split(" ")[2];
    lines[f] = all.toString("utf8", end + 1, end + 1 + n).split("\n");
    at = end + n + 2;
  }
  for (const part of git("diff", "-U0", "--no-color", "--no-ext-diff", "--no-renames", commit, "--", "skills").split(/^diff --git /m).slice(1)) {
    const file = /^--- a\/(.+)$/m.exec(part)?.[1];
    if (file) hunks[file] = [...part.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)]
      .map((m) => ({ a: +m[1], an: m[2] === undefined ? 1 : +m[2], b: +m[3], bn: m[4] === undefined ? 1 : +m[4] }));
  }
  const mover = (file) => {
    if (maps.has(file)) return maps.get(file);
    const a = lines[file], b = now.has(file) ? fs.readFileSync(path.join(ROOT, file), "utf8").split("\n") : null;
    const f = (n) => {
      if (!b) return { n, changed: "the file is gone" };
      if (n > a.length) return { n, changed: "the file had no such line" };
      let d = 0;
      for (const h of hunks[file] || []) {
        if (h.an ? n < h.a : n <= h.a) break;
        if (h.an && n < h.a + h.an) {
          const text = a[n - 1].trim(), same = text.length > 12 ? b.flatMap((l, i) => (l.trim() === text ? [i + 1] : [])) : [];
          return same.length === 1 ? { n: same[0] } : { n: Math.max(1, h.b + Math.min(n - h.a, Math.max(h.bn - 1, 0))), changed: text.slice(0, 110) || "(an empty line)" };
        }
        d += h.bn - h.an;
      }
      return { n: n + d };
    };
    maps.set(file, f);
    return f;
  };
  const w = { files, lines, mover };
  worlds.set(commit, w);
  return w;
}

let moved = 0; const again = [];
for (const doc of DOCS) {
  const text = fs.readFileSync(path.join(ROOT, doc), "utf8");
  if (!CITE.test(text)) continue;
  const written = [...git("blame", "--porcelain", "--", doc).matchAll(/^([0-9a-f]{40}) \d+ \d+(?: \d+)?$/gm)].map((m) => m[1]); // the commit of every line
  const last = new Map(); // short name → the file it stood for the last time
  const find = (w, name, line) => {
    const s = doc.startsWith("docs/") && Object.keys(SHORT).find((k) => name.startsWith(k));
    const rest = s ? name.slice(s.length) : name, skill = /^skills\/[^/]+\//.exec(s ? SHORT[s] : doc)?.[0];
    let hits = [];
    const narrow = (...tests) => { for (const t of tests) if (hits.length > 1 && hits.some(t)) hits = hits.filter(t); };
    if (s) hits = w.files.filter((f) => f === SHORT[s] + rest);
    if (!hits.length && w.files.includes("skills/" + name)) hits = ["skills/" + name];
    if (!hits.length) hits = w.files.filter((f) => f.endsWith("/" + rest));
    narrow((f) => skill && f.startsWith(skill), (f) => w.lines[f].length >= line, (f) => !s && f === last.get(rest), (f) => f.startsWith(SHORT["ds/"]),
      (f) => f.includes("/assets/site/"), (f) => !/\/demo\//.test(f));
    if (hits.length === 1) last.set(path.basename(name), hits[0]);
    return hits;
  };
  let name = ""; // the file named last: "(:10)" is a line of it; forgotten at every heading
  const out = text.split("\n").map((line, i) => {
    if (/^#/.test(line)) name = "";
    if (!written[i] || /^0+$/.test(written[i])) return line; // not committed yet: right as it is
    const w = world(written[i]);
    const go = (file, x, y) => {
      const f = w.mover(file), p = f(+x), q = y ? f(+y) : null;
      if (p.changed || q?.changed || (q && q.n < p.n)) again.push(`${doc}:${i + 1}  ${file.replace(/^skills\//, "")}:${x}${y ? "-" + y : ""} → ${p.n}${q ? "-" + q.n : ""}   ${p.changed || q?.changed || "turned round"}`);
      if (p.n !== +x || (q && q.n !== +y)) moved++;
      return [p.n, q ? Math.max(q.n, p.n) : 0];
    };
    return line.replace(LINK, (all, label, nums, href, x, y) => {
      const file = path.posix.normalize(path.posix.join(path.posix.dirname(doc), href));
      if (!w.lines[file]) { again.push(`${doc}:${i + 1}  ${href}: no such file`); return all; }
      const [p, q] = go(file, x, y);
      return `[${label}${nums ? `:${p}${q ? "–" + q : ""}` : ""}](${href}#L${p}${q ? "-L" + q : ""})`;
    }).replace(PLAIN, (all, pre, only, n = "", x, dash, y) => {
      if (only) { name = only; return all; }
      if (n) name = n;
      if (!name) { again.push(`${doc}:${i + 1}  ${all.trim()}: of which file?`); return all; }
      const hits = find(w, name, +(y || x));
      if (hits.length !== 1) { again.push(`${doc}:${i + 1}  ${name}:${x}: ${hits.length ? hits.length + " files have this name" : "no such file"}`); return all; }
      const [p, q] = go(hits[0], x, y);
      return `${pre}${n}:${p}${q ? dash + q : ""}`;
    });
  }).join("\n");
  if (write && out !== text) fs.writeFileSync(path.join(ROOT, doc), out);
}
console.log(`${moved} citations ${write ? "moved" : "to move"}; ${again.length} to read again${again.length ? ":" : ""}`);
for (const l of again) console.log("  " + l);
