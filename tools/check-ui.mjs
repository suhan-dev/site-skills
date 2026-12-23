#!/usr/bin/env node
// The interface rules every skill's code keeps (docs/design/ux.md), checked in the files themselves.
//   node tools/check-ui.mjs          report what breaks a rule (exit 1)
//   node tools/check-ui.mjs --fix    first copy the shared files and the pre-paint script to where they are repeated
//
//   hover      a :hover rule stands inside @media (hover:hover); on a phone a pressed control would stay shaded
//   spring     no overscroll-behavior:contain. What scrolls up and down says overscroll-behavior:none; what scrolls sideways only
//              says it for x alone
//   weight     what is selected does not change its font-weight, or the row moves when one chooses
//   gutter     the page keeps the room of its scrollbar at all times (tokens.css), or it moves sideways from tab to tab
//   gaps       a row of tabs is spaced by its gap or by one padding alone: no margin on one tab, and a count in it that is
//              empty takes no room (.n:empty{display:none})
//   height     document.documentElement.scrollHeight is the screen's height where <body> scrolls; use scrollingElement
//   shared     a file that two skills ship is the same in both
//   head       every page starts with theme.js PREPAINT (theme, language, home indicator) and still.js, and .app holds it
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FIX = process.argv.includes("--fix");
const DS = "skills/team-site-design-system/assets";
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const bad = [];
const say = (rule, file, line, what) => bad.push(`✗ ${rule.padEnd(8)} ${file}${line ? ":" + line : ""}  ${what}`);

function files(dir, ext, out = []) {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    if (["node_modules", "vendor", ".git"].includes(e.name)) continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory()) files(f, ext, out);
    else if (ext.some((x) => e.name.endsWith(x))) out.push(f);
  }
  return out;
}

// CSS text → [{ sel, body, at: ["@media …"], line }]; comments are blanked, so line numbers stay right
export function rules(css) {
  const s = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  const out = [], at = [];
  let i = 0, start = 0;
  const line = (p) => s.slice(0, p).split("\n").length;
  while (i < s.length) {
    const c = s[i];
    if (c === "{") {
      const head = s.slice(start, i).trim(), from = start + s.slice(start, i).search(/\S|$/);
      if (/^@(media|supports|layer|container)/.test(head)) { at.push(head); start = ++i; continue; }
      let d = 1, j = i + 1;
      while (d && j < s.length) { if (s[j] === "{") d++; else if (s[j] === "}") d--; j++; }
      if (!head.startsWith("@")) out.push({ sel: head, body: s.slice(i + 1, j - 1), at: [...at], line: line(from) });
      i = start = j;
    } else if (c === "}") { at.pop(); start = ++i; }
    else if (c === ";") { start = ++i; } // @import, @charset
    else i++;
  }
  return out;
}

function css(file, text = read(file), shift = 0) {
  const all = rules(text);
  for (const r of all) {
    const line = r.line + shift, sel = r.sel.replace(/\s+/g, " ");
    // a tab of a row, picked out by its place or its address, with room of its own
    if (/\.(?:[a-z]+-)?tabs(?![\w-])[ >]+(?:a|button)[^ ,]*(?::nth|:first|:last|\[href|\[data-)/.test(sel) && /(?:margin|padding)[^;]*:/.test(r.body)) say("gaps", file, line, sel.slice(0, 80));
    // a count in a tab
    const n = sel.match(/(\.(?:[a-z]+-)?tabs)(?: [a-z.\[\]=-]+)? (\.[\w-]+)$/);
    if (n && /(?:margin|min-width|padding|(?<![-\w])width)\s*[^;]*:/.test(r.body) && !all.some((x) => x.sel.includes(n[2]) && /position\s*:\s*absolute/.test(x.body))
      && !all.some((x) => x.sel.includes(`${n[2]}:empty`) && /display\s*:\s*none/.test(x.body)) && !/flex\s*:\s*1/.test(r.body)) say("gaps", file, line, `${sel.slice(0, 60)} takes room while it is empty: add ${n[1]} ${n[2]}:empty{display:none}`);
  }
  for (const r of all) {
    const line = r.line + shift;
    if (/:hover/.test(r.sel) && !r.at.some((a) => /hover\s*:\s*hover/.test(a))) say("hover", file, line, r.sel.slice(0, 80));
    if (/overscroll-behavior[^;]*:\s*contain/.test(r.body)) say("spring", file, line, `${r.sel.slice(0, 60)} says contain; none stops at the end`);
    const of = (k) => (r.body.match(new RegExp(`(?:^|[;\\s])${k}\\s*:\\s*([^;}]*)`)) || [])[1] || "";
    const both = of("overflow").split(/\s+/), moves = (v) => /auto|scroll/.test(v || "");
    const up = moves(of("overflow-y") || both[1] || both[0]), side = moves(of("overflow-x") || both[0]);
    const none = /overscroll-behavior(-y)?\s*:\s*none/.test(r.body), noneX = /overscroll-behavior(-x)?\s*:\s*none/.test(r.body);
    if (up && !none && !/^html/.test(r.sel)) say("spring", file, line, `${r.sel.slice(0, 60)} scrolls without overscroll-behavior:none`);
    if (side && !up && !noneX) say("spring", file, line, `${r.sel.slice(0, 60)} scrolls sideways without overscroll-behavior-x:none`);
    if (side && !up && none) say("spring", file, line, `${r.sel.slice(0, 60)} scrolls sideways only, and overscroll-behavior:none takes the wheel from the page: say it for x`);
    if (/aria-(pressed|selected|current|checked)|\.(on|cur)(?![\w-])/.test(r.sel) && /font-weight\s*:\s*[5-9]00/.test(r.body)) say("weight", file, line, r.sel.slice(0, 80));
  }
}

{
  const all = rules(read(`${DS}/tokens.css`)).filter((r) => /scrollbar-gutter\s*:\s*stable/.test(r.body) && !r.at.length).map((r) => r.sel.replace(/\s+/g, ""));
  if (!all.some((s) => s.split(",").includes("html:not(.still)"))) say("gutter", `${DS}/tokens.css`, 0, "html:not(.still){scrollbar-gutter:stable} is missing: the site moves sideways between a long tab and a short one");
}

/* ---------- files that are repeated ---------- */
const SHARED = [
  ...["sheet.js", "theme.js", "still.js", "i18n.js"].map((f) => [`${DS}/${f}`, `skills/team-chat/assets/site/js/${f}`]),
  // the door to the notifications, empty until ios-webapp-push puts its own over it
  ...["group-poll", "team-chat"].map((x) => ["skills/shared-google-calendar/assets/lib/news.js", `skills/${x}/assets/lib/news.js`]),
];
for (const [from, to] of SHARED) {
  if (FIX) fs.copyFileSync(path.join(ROOT, from), path.join(ROOT, to));
  if (!fs.existsSync(path.join(ROOT, to))) say("shared", to, 0, `missing: a copy of ${from}`);
  else if (read(from) !== read(to)) say("shared", to, 0, `differs from ${from} (--fix copies it)`);
}
// the same rules under another heading
const rest = (f) => read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim();
for (const [a, b] of [[`${DS}/doc.css`, "skills/lecture-notes-reader/assets/site/css/doc.css"]]) if (rest(a) !== rest(b)) say("shared", b, 0, `its rules differ from ${a}`);

/* ---------- pages ---------- */
const { PREPAINT } = await import(path.join(ROOT, DS, "theme.js"));
const TAG = `<script>\n${PREPAINT}\n</script>`;
const stillAt = (f, s) => (/\/demo\//.test(f) && !s.includes('href="/css/tokens.css"') ? path.relative(path.dirname(f), `${DS}/still.js`) : "/js/still.js");
const OLD = /<script>\s*(?:try\{var t=|\(function\(d,t\)\{try\{t=)localStorage\.getItem\("site_theme"\)[\s\S]*?<\/script>/; // also as it was before
const PAGES = files("skills", [".html"]).filter((f) => /^<!doctype/i.test(read(f)) && !/og\.html$/.test(f));
for (const f of PAGES) {
  let s = read(f);
  if (FIX) {
    if (OLD.test(s)) s = s.replace(OLD, () => TAG);
    else s = s.replace(/<\/title>\n/, (m) => `${m}${TAG}\n`);
    if (!/src="[^"]*still\.js"/.test(s)) s = s.replace(TAG, () => `${TAG}\n<script src="${stillAt(f, s)}"></script>`);
    fs.writeFileSync(path.join(ROOT, f), s);
  }
  if (!new RegExp(`</script>\\s*<script src="[^"]*still\\.js"></script>`).test(s)) say("head", f, 0, "still.js does not follow the inline script in <head> (--fix writes it)");
  if (!s.includes(TAG)) say("head", f, 0, "the inline script in <head> is not theme.js PREPAINT (--fix writes it)");
  if (s.lastIndexOf('<meta name="theme-color"') > s.indexOf(TAG)) say("head", f, 0, "a theme-color stands after the inline script, which could not give it the site's own mode");
  if (/<header/.test(s) && !/<div id="app" class="app[ "]/.test(s)) say("head", f, 0, 'the page is not inside <div id="app" class="app">');
  for (const m of s.matchAll(/<style>([\s\S]*?)<\/style>/g)) css(f, m[1], s.slice(0, m.index).split("\n").length - 1);
}

for (const f of files("skills", [".css"])) css(f);
for (const f of files("skills", [".js"])) {
  const s = read(f);
  if (f.endsWith("still.js")) continue;
  s.split("\n").forEach((l, i) => { if (/(documentElement|\bhtml|\broot)\.scrollHeight/.test(l)) say("height", f, i + 1, l.trim().slice(0, 90)); });
}

if (bad.length) { console.log(bad.join("\n")); console.log(`\n${bad.length} to mend`); process.exit(1); }
console.log(`✓ interface rules hold in ${files("skills", [".css"]).length} stylesheets and ${PAGES.length} pages`);
