// The guide's own words in both languages, added to the design system's tables (i18n.js D.en / D.ko), so the tour is in the
// language the member has chosen in the header. The words of the steps belong to the site: each title and text is { en, ko }
// (guide.js). "guide.open" is the entry that opens the tour again: <button data-i18n="guide.open">.
import { D, t, LANG } from "./i18n.js";

Object.assign(D.en, {
  "guide.open": "Site guide", "guide.skip": "Skip", "guide.back": "Back", "guide.next": "Next", "guide.done": "Done",
  "guide.step": "Step {n} of {of}",
});
Object.assign(D.ko, {
  "guide.open": "사이트 안내", "guide.skip": "건너뛰기", "guide.back": "이전", "guide.next": "다음", "guide.done": "완료",
  "guide.step": "{of}단계 중 {n}단계",
});

export { t };
/** A step's words: a string, a function of { name, phone }, or { en, ko } of either. */
export function say(v, who) {
  const x = v && typeof v === "object" ? v[LANG] ?? v.en : v;
  return typeof x === "function" ? x(who) : x ?? "";
}
