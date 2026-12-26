// Check site/data/notices.json before it is deployed: every entry by the same rules as the server (lib/notices.js check), each
// id once, member ids from site/data/team.json. A refused entry is never sent, so a typo would otherwise go unnoticed.
//   node tools/check-notices.mjs [site folder]        (default: ./site; lib/ stands beside it) → exit 1 and one line per problem
// Run it in CI next to the other checks, or by hand after adding a notice.
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const site = resolve(process.argv[2] || "site");
const { check } = await import(pathToFileURL(join(site, "..", "lib", "notices.js")).href);
const read = (f) => JSON.parse(readFileSync(join(site, "data", f), "utf8"));

const problems = [];
let list = null, members = [];
try { list = read("notices.json"); } catch (e) { problems.push("notices.json: " + e.message); }
try { members = (read("team.json").members || []).map((m) => m.id); } catch (e) { problems.push("team.json: " + e.message); }
if (list && !Array.isArray(list)) problems.push("notices.json must be a list: [ … ]");
const ids = new Set();
for (const n of Array.isArray(list) ? list : []) {
  const c = check(n, members);
  if (c.error) { problems.push(c.error); continue; }
  if (ids.has(c.notice.id)) problems.push(`${c.notice.id}: this id is used twice (a sent id is never sent again)`);
  ids.add(c.notice.id);
}
if (problems.length) { problems.forEach((p) => console.log("✗ " + p)); process.exit(1); }
console.log(`✓ notices.json: ${ids.size} notice${ids.size === 1 ? "" : "s"}, all fine`);
