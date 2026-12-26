// compare-with-page.mjs over the texts of this demo and of the two readers' demos, which hold what is hard to count: numbers written by hand,
// \tag beside \label, long captions, headings that repeat, a chapter that is translated in parts. Puts a small site together in a folder of its own.
//   bash ../../lecture-notes-reader/assets/fetch-vendor.sh      (once: marked and KaTeX)
//   node assets/demo/test-compare.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url)), SKILLS = path.join(HERE, "..", "..", "..");
const READER = path.join(SKILLS, "lecture-notes-reader", "assets"), DS = path.join(SKILLS, "team-site-design-system", "assets");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "compare-"));
const copy = (a, b) => fs.cpSync(a, path.join(dir, b), { recursive: true });
try {
  copy(path.join(READER, "site", "js"), "site/js");
  for (const f of fs.readdirSync(DS)) if (f.endsWith(".js")) copy(path.join(DS, f), `site/js/${f}`);
  copy(path.join(READER, "demo", "vendor"), "site/vendor");
  let code = 0;
  for (const [name, from] of [["this demo", [path.join(HERE, "theory"), path.join(HERE, "report")]],
    ["the readers' demos", [path.join(READER, "demo", "theory"), path.join(SKILLS, "team-reports", "assets", "demo", "report")]]]) {
    for (const d of ["theory", "report"]) fs.rmSync(path.join(dir, d), { recursive: true, force: true });
    from.forEach((f) => copy(f, path.basename(f)));
    const r = spawnSync("node", [path.join(HERE, "..", "tools", "compare-with-page.mjs"), "--root", dir], { encoding: "utf8" });
    console.log(`${name}: ${(r.stdout + r.stderr).trim()}`);
    code ||= r.status;
  }
  process.exitCode = code;
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
