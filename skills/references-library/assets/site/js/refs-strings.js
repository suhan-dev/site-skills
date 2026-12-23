// Every word the References tab shows, in both languages, added to the design system's tables (i18n.js D.en / D.ko): the
// header's EN | KO button changes the tab like the rest of the page. refs.html carries the keys (data-i18n…).
// Write your project's own words here, in both tables: "refs.steps", "refs.stepsH", "refs.step", "refs.papersH", "refs.papersLead".
// What stands in references/README.md and papers.csv is content: it shows as it was written, in both.
import { D, t, LANG } from "./i18n.js";

Object.assign(D.en, {
  "refs.toc": "Contents",
  "refs.comp": "Project", "refs.overview": "Overview", "refs.steps": "Tasks", "refs.links": "Links", "refs.papers": "Papers",
  "refs.lab": "Reading list",
  "refs.premises": "Premises", "refs.stepsH": "Tasks", "refs.step": "Task {n}",
  "refs.papersH": "Reading list, by topic",
  "refs.papersLead": "Papers we read or plan to read, by topic.{hl} PDFs are not stored here for copyright; follow the DOI. Edit the list in {link} (read_by, note).",
  "refs.hl": " Bold names are {label}.",
  "refs.search": "Search title, author, journal", "refs.all": "All", "refs.count": "{n} of {t}", "refs.n": "{n}",
  "refs.none": "No matching papers.", "refs.readBy": "Read by {n}", "refs.other": "Other",
  "refs.guess": "Unverified", "refs.ok": "Verified",
});
Object.assign(D.ko, {
  "refs.toc": "목차",
  "refs.comp": "프로젝트", "refs.overview": "개요", "refs.steps": "과제", "refs.links": "링크", "refs.papers": "논문",
  "refs.lab": "논문 목록",
  "refs.premises": "전제", "refs.stepsH": "과제", "refs.step": "과제 {n}",
  "refs.papersH": "주제별 논문 목록",
  "refs.papersLead": "읽었거나 읽을 논문을 주제별로 모았습니다.{hl} 저작권 때문에 PDF는 여기에 두지 않으므로, 원문은 DOI로 찾아갑니다. 목록은 {link}에서 고칩니다 (read_by, note).",
  "refs.hl": " 굵은 이름은 {label}입니다.",
  "refs.search": "제목, 저자, 저널 검색", "refs.all": "전체", "refs.count": "{t}편 중 {n}편", "refs.n": "{n}편",
  "refs.none": "맞는 논문이 없습니다.", "refs.readBy": "읽은 사람: {n}", "refs.other": "기타",
  "refs.guess": "미확인", "refs.ok": "확인됨",
});

export { t };
/** A plain label, or one in several languages: { en, ko }. */
export const L = (v) => (v && typeof v === "object" ? v[LANG] ?? v.en ?? "" : v ?? "");
