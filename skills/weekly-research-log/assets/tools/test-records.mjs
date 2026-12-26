// Offline tests for the Research log tab: the to-dos out of the logs (todos.js) and the card beside the calendar, the first heading of
// a log, and the words: both languages hold the same keys, the page uses only keys that exist, the Korean keeps to its tone, and the
// dates read right in both. No browser, no network, no libraries. How the tab looks and behaves: demo/test-page.mjs.
//   node tools/test-records.mjs     (Node 20.6+; run from the skill's assets/ folder or a project that copied the files)
import { register } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const find = (...rel) => rel.map((r) => path.join(here, r)).find((p) => existsSync(p));
const js = find("../site/js/rec-strings.js");
const mod = (f) => pathToFileURL(path.join(path.dirname(js), f)).href;
// in a site i18n.js and load.js stand beside rec-strings.js; in this library they are the design system's. marked is not needed here
const shared = (f) => pathToFileURL(find("../site/js/" + f, "../../../team-site-design-system/assets/" + f)).href;
const i18n = shared("i18n.js"), swap = { "./i18n.js": i18n, "./load.js": shared("load.js"), "/vendor/marked/marked.esm.js": "data:text/javascript,export class Marked {}" };
register("data:text/javascript," + encodeURIComponent(`const swap = ${JSON.stringify(swap)};
  export const resolve = (s, c, next) => (swap[s] ? { url: swap[s], shortCircuit: true } : next(s, c));`));
const { D, setLang } = await words();
const own = (l) => Object.keys(D[l]).filter((k) => /^(rec|todo)\./.test(k));

let passed = 0, failed = 0;
const ok = (cond, name, extra = "") => { if (cond) passed++; else { failed++; console.log("✗", name, extra); } };
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, `\n   got  ${JSON.stringify(a)}\n   want ${JSON.stringify(b)}`);
async function words() {
  globalThis.document = { documentElement: {}, querySelectorAll: () => [], querySelector: () => null }; // what setLang() touches
  globalThis.window = new EventTarget();
  globalThis.addEventListener = (...a) => globalThis.window.addEventListener(...a); // load.js
  await import(pathToFileURL(js).href);
  return import(i18n);
}

/* ---------- the two tables ---------- */
eq(own("en"), own("ko"), "the same words in both languages, in the same order");
const holes = (s) => [...new Set(s.match(/\{\w+\}/g))].sort().join();
eq(own("en").filter((k) => holes(D.en[k]) !== holes(D.ko[k])), [], "with the same {placeholders}");
eq(own("ko").filter((k) => /!|！|당신|(?<![필개주중])요(?=[\s.,?…)<]|$)/.test(D.ko[k])), [], "Korean: no 해요, no exclamation mark, no 당신");

/* ---------- every key that is used exists ---------- */
const page = find("../site/records.html", "../site/index.html");
const code = ["records.js", "todos.js"].map((f) => readFileSync(path.join(path.dirname(js), f), "utf8")).join("\n");
const used = [...code.matchAll(/["'`]((?:rec|todo)\.\w+)["'`]/g)].map((m) => m[1])
  .concat([...readFileSync(page, "utf8").matchAll(/data-i18n(?:-\w+)?="(rec\.[\w.]+)"/g)].map((m) => m[1]));
eq([...new Set(used)].filter((k) => !(k in D.en)), [], "records.js, todos.js and the markup use no key without words");
eq(own("en").filter((k) => !used.includes(k)), [], "and no word is left over");

/* ---------- dates ---------- */
const { dShort, dLong, dayName, t } = await import(pathToFileURL(js).href);
eq([dShort("2027-01-05"), dLong("2027-01-05"), dayName("2027-01-11"), t("rec.week", { n: 3 })], ["Jan 5", "Tue, Jan 5", "Monday", "Week 3"], "English dates");
setLang("ko");
eq([dShort("2027-01-05"), dLong("2027-01-05"), dayName("2027-01-11"), t("rec.week", { n: 3 })], ["1.05", "1월 5일 (화)", "월요일", "3주차"], "Korean dates, after the button in the header");

setLang("en");

/* ---------- to-dos out of the logs ---------- */
const team = { members: [{ id: "alex", name: "Alex", colorId: "7" }, { id: "blair", name: "Blair", colorId: "10" }, { id: "casey", name: "Casey", full: "케이시", colorId: "6" }] };
const week = {
  no: 3, date: "2027-01-19", end: "2027-01-25",
  team: { path: "logs/w/team.md", md: "# Week 3\n## To do\n- [ ] Read the sheet — Alex\n- [ ] Read the sheet — Blair\n- [ ] Read the sheet. — 케이시\n- [x] Print it — Alex\n- [ ] Book a room\n- [ ] \n- not a task" },
  people: { alex: { path: "logs/w/alex.md", md: "## Next week\n- [ ] Read the sheet\n- [ ] Draw **figure 2** ([data](x.csv)) by Sat 01-23" } },
};
{
  const m = await import(mod("todos.js")), all = m.todosOf(week, team), open = all.filter((x) => !x.done);
  eq(all.map((x) => [x.who, x.text, x.done, x.file]), [["alex", "Read the sheet", false, "team"], ["blair", "Read the sheet", false, "team"], ["casey", "Read the sheet.", false, "team"], ["alex", "Print it", true, "team"], ["team", "Book a room", false, "team"],
    ["alex", "Read the sheet", false, "alex"], ["alex", "Draw figure 2 (data) by Sat 01-23", false, "alex"]], "every task line, with whose it is, without the name and without Markdown marks; an empty box is none");
  eq(all.map((x) => x.part), ["To do", "To do", "To do", "To do", "To do", "Next week", "Next week"], "and the heading it stands under");
  const who = (line, t = team) => m.todosOf({ team: { md: "- [ ] " + line } }, t).map((x) => [x.who, x.text])[0];
  eq([who("Ask Alex and Blair"), who("Alexandria's paper"), who("케이시가 정리"), who("Alex: call the shop"), who("Call the shop - Casey")], [["team", "Ask Alex and Blair"], ["team", "Alexandria's paper"], ["casey", "케이시가 정리"], ["alex", "Alex: call the shop"], ["casey", "Call the shop"]], "a line of team.md is the member's it names, one of two or of nobody is the team's; a name inside a longer word is no name");
  eq(m.together(open).map((x) => [x.text, x.who.join("+")]), [["Read the sheet", "alex+blair+casey"], ["Book a room", "team"], ["Draw figure 2 (data) by Sat 01-23", "alex"]], "the same to-do of three people is one, with the three names");

  eq([who("Fit $h$ to the data"), who("Ask for $5 and $6")], [["team", "Fit h to the data"], ["team", "Ask for $5 and $6"]], "a letter of a formula stands there as a letter");

  const files = [], block = m.todoBlock(week, team, (f) => { files.push(...f); return "<a>Edit on GitHub</a>"; }), closed = m.todoBlock(week, team, null);
  eq([(block.match(/<li/g) || []).length, files], [7, ["team", "alex"]], "the log keeps every line under its owner, and its link knows the files they are in");
  ok(block.includes("Edit on GitHub") && !closed.includes("<a"), "a closed week has no link to change them");
  ok(!/<rect|checkbox/.test(block) && (block.match(/<circle/g) || []).length === 6 && block.includes("Done:"), "nothing looks like a box to press: a dot, or a tick when it is done, and a screen reader hears which");
  ok(block.includes("6 open · 1 done"), "with how many are left");
  eq(m.todoBlock({ no: 1, team: { md: "- a" }, people: {} }, team, null), "", "a week without to-dos has no list");
  ok(/\.doc-card \.doc input\[type=checkbox\]\{appearance:none/.test(readFileSync(path.join(path.dirname(js), "../css/records.css"), "utf8")), "nor do the boxes inside a log look pressable");
}

/* ---------- the card beside the calendar ---------- */
{
  const store = new Map(), DateNow = Date, at = (iso) => { const t0 = DateNow.parse(iso); globalThis.Date = class extends DateNow { constructor(...a) { if (a.length) super(...a); else super(t0); } static now() { return t0; } }; };
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  globalThis.setInterval = () => 0;
  const el = { innerHTML: "", hidden: true };
  document.querySelector = (q) => (q === "#todo-card" ? el : null);
  // the week before has a line that this week's log ticks, one that nobody ticked, and one of a day
  const before = { no: 2, date: "2027-01-12", end: "2027-01-18", team: null, people: { alex: { md: "- [ ] Print it\n- [ ] Old one" } } };
  let answer = { timeZone: "Asia/Seoul", weeks: [before, week] }, up = true, drawn = 0;
  globalThis.fetch = async () => { if (!up) throw new TypeError("no connection"); return Response.json(answer); };
  const rest = () => new Promise((r) => setTimeout(r, 20));
  const fresh = async (n) => { const m = await import(mod("todos.js") + "?" + n); m.createTodoCard({ team, keep: "cal_kept_todos", onChange: () => drawn++ }); return m; };
  at("2027-01-21T10:00:00+09:00");
  const m = await fresh(1);
  eq([el.hidden, m.openTodos().length, drawn], [true, 0, 0], "nothing stands there before the logs have come");
  await rest();
  eq([el.hidden, (el.innerHTML.match(/<li>/g) || []).length, /Read the sheet<\/span><span class="todo-m">Alex, Blair, Casey</.test(el.innerHTML)], [false, 3, true], "the card has this week's open ones, one that three have only once");
  eq([...el.innerHTML.matchAll(/href="([^"]+)"/g)].map((x) => x[1]), ["#records/3", "#records/3", "#records/3", "#records/3/alex"], "each leads to its log, one of several to the week");
  eq(m.openTodos().map((x) => [x.who, x.text, x.from, x.href]), [["alex", "Read the sheet", "2027-01-19", "#records/3/alex"], ["blair", "Read the sheet", "2027-01-19", "#records/3/blair"], ["casey", "Read the sheet.", "2027-01-19", "#records/3/casey"], ["team", "Book a room", "2027-01-19", "#records/3"],
    ["alex", "Draw figure 2 (data) by Sat 01-23", "2027-01-19", "#records/3/alex"], ["alex", "Old one", "2027-01-12", "#records/2/alex"]], "for the calendar all open ones, the later week first; one that is ticked in the later week is done");
  eq([m.openTodos() === m.openTodos(), drawn], [true, 1], "the same array while nothing has changed, and the calendar is told once");
  ok(!store.get("cal_kept_todos").includes("not a task") && !store.get("cal_kept_todos").includes("logs/w"), "of the logs only the to-dos are kept in the browser");
  up = false; el.innerHTML = ""; el.hidden = true;
  const again = await fresh(2);
  eq([el.hidden, again.openTodos().length], [false, 6], "the next opening draws from what was kept, before any answer");
  await rest();
  eq([el.hidden, again.openTodos().length], [false, 6], "and without a connection it stays");
  up = true; answer = { ...answer, weeks: [before, { ...week, team: null, people: {} }] };
  at("2027-01-21T10:00:00+09:00");
  await fresh(3); await rest();
  eq(el.hidden, true, "a week without to-dos has no card");
  answer = { timeZone: "Asia/Seoul", weeks: [before, { ...week, people: { alex: { md: Array.from({ length: 9 }, (_, i) => "- [ ] Job " + i).join("\n") } }, team: null }] };
  await fresh(4); await rest();
  eq([(el.innerHTML.match(/<li>/g) || []).length, el.innerHTML.includes(">3 more<")], [6, true], "six at most, and how many more there are");
  at("2027-01-18T23:30:00+09:00");
  await fresh(5); await rest();
  ok(el.innerHTML.includes("Old one") && el.innerHTML.includes("Week 2"), "the week is the team's: at 23:30 on its last day it is still that week");
  globalThis.Date = DateNow;
}

/* ---------- the first heading of a log ---------- */
{
  const { withoutHead: w } = await import(mod("records.js"));
  eq([w("# Week 1 · 1.05 (Tue) — Kickoff · tour\n\n- When", ["Kickoff · tour"]), w("# Alex · Week 1 (1.05)\n\n## Done", ["Alex"]), w("# 케이시 · 1주차 (1.05)\n\n## 한 일", ["케이시", "Casey"])], ["\n- When", "\n## Done", "\n## 한 일"], "it goes when it only repeats the week, the date, the name or the title");
  eq([w("# Alex · Week 1 (1.05) — away until Friday\n", ["Alex"]), w("No heading\n# Later", []), w("## Done\n", [])], ["# Alex · Week 1 (1.05) — away until Friday\n", "No heading\n# Later", "## Done\n"], "and stays when it says more, or is not the first line");
  ok((code.match(/gh\("tree"/g) || []).length === 1, "one folder button, to the week's folder");
}

console.log(`${failed ? "✗" : "✓"} ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
