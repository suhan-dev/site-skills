// The words of the Reports tab in both languages, added to the design system's tables (i18n.js). The name of the tab is one of
// them: "tab.reports". The titles and texts of the reports are content: English, and Korean where a report.ko.md says so.
import { D, LANG, t } from "./i18n.js";

Object.assign(D.en, {
  "tab.reports": "Reports", "rp.list": "Reports", "rp.contents": "Contents", "rp.fold": "{n} reports · Contents", "rp.back": "Back to the text", "rp.print": "Print",
  "rp.source": "GitHub folder", "rp.final": "Final report", "rp.noKo": "Korean version to come", "rp.empty": "No reports yet.",
  "rp.s.draft": "draft", "rp.s.final": "final", "rp.pn": "Previous and next report", "rp.prev": "Previous", "rp.next": "Next", "rp.runs": "Runs",
});
Object.assign(D.ko, {
  "tab.reports": "보고서", "rp.list": "보고서", "rp.contents": "목차", "rp.fold": "보고서 {n}편 · 목차", "rp.back": "본문으로 돌아가기", "rp.print": "인쇄",
  "rp.source": "GitHub 폴더", "rp.final": "최종 보고서", "rp.noKo": "한국어판 준비 중", "rp.empty": "아직 올라온 보고서가 없습니다.",
  "rp.s.draft": "초안", "rp.s.final": "최종본", "rp.pn": "이전 보고서와 다음 보고서", "rp.prev": "이전", "rp.next": "다음", "rp.runs": "실행 기록",
});

export { t, LANG };
/** "Mar 9, 2026" · "2026년 3월 9일". A date is a day, not a moment: no time zone moves it. */
export const day = (d) => (/^\d{4}-\d\d-\d\d$/.test(d || "") ? new Date(d + "T00:00:00Z").toLocaleDateString(LANG === "ko" ? "ko-KR" : "en-US", { year: "numeric", month: LANG === "ko" ? "long" : "short", day: "numeric", timeZone: "UTC" }) : d || "");
/** "draft" and "final" in the language of the site; any other word as it was written. */
export const state = (s) => { const k = "rp.s." + String(s || "").toLowerCase(), v = t(k); return v === k ? String(s || "") : v; };
