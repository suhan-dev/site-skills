// What a run record of this project looks like, in one place. The server reads it to refuse a record (lib/runs.js), the page to name
// the numbers (js/runs.js), so both always mean the same. Fill it in for your project; the example is the demo's warm rod.
// The guide for people, with the same names: RUN-RECORD.md.
export const RULES = {
  format: "run-record/1", // a record says which format it follows. Change the number when a field changes its meaning
  tasks: ["T1", "T2", "T3"], // the parts of the work a run belongs to. The page filters by them
  links: ["drive.google.com", "docs.google.com", "github.com"], // where a record's files may lie: the team's own places, nothing else
  notes: ["research", "report", "code"], // folders of the repository a record's `note` may point into

  // The numbers that need a rule, or a name in words. Any other name is allowed and shows as it is written.
  //   name       as in the record; <x> stands for one part that varies ("time_to_<x>K" is time_to_1K, time_to_5K, …)
  //   en, ko     what the page calls it; {x} is that part
  //   main       the list shows the metric with the lowest number here; without any, the record's first ones
  //   power      always as a power of ten, for a rate that is compared at a glance
  //   noLimit    this number may not carry a `limit`: the reason, which the sender reads
  //   cases      `case` must begin with one of these words, because the number means something else in each; casesWhy: what they say
  //   versus     a number that means nothing without what it is measured against. For each field: the words it may be, "number" or "text"
  //   against    how the page says it, in both languages
  metrics: [
    { name: "error_worst", en: "Largest error", ko: "가장 큰 오차", main: 1 },
    { name: "error_mean", en: "Mean error", ko: "평균 오차", main: 2, noLimit: "the limit holds at every point; compare error_worst with it, not the mean" },
    { name: "time_to_<x>K", en: "Time until within {x} K", ko: "{x} K 이내가 되는 시간", main: 3, cases: ["model", "measured"], casesWhy: "where the time comes from" },
    { name: "speedup", en: "Speedup", ko: "속도 배수",
      versus: { reference: ["explicit scheme", "fine mesh"], unknowns: "number", error: "text", cores: "number" },
      against: { en: "against the {reference}, {unknowns} unknowns, {error}, cores: {cores}", ko: "{reference} 대비, 미지수 {unknowns}개, {error}, 코어 {cores}개" } },
  ],
};

const FORMS = RULES.metrics.map((r) => ({ r, re: new RegExp("^" + r.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/<(\w+)>/g, "(?<$1>\\w+?)") + "$") }));
/** The rule of a metric's name with the part that varies → { rule, part }, or { rule: null, part: {} }. */
export function ruleOf(name) {
  for (const { r, re } of FORMS) { const m = re.exec(name); if (m) return { rule: r, part: { ...m.groups } }; }
  return { rule: null, part: {} };
}
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => (k in v ? v[k] : `{${k}}`));
/** A metric's name in words, and what its `versus` says: text, not HTML. */
export const nameOf = (name, lang) => { const { rule, part } = ruleOf(name); return rule && rule[lang] ? fill(rule[lang], part) : name; };
export const againstOf = (m, lang) => { const { rule } = ruleOf(m.name); return rule && rule.against && m.versus ? fill(rule.against[lang] || rule.against.en, m.versus) : ""; };
