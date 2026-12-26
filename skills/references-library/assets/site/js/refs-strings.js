// Every word the References tab shows, in both languages, added to the design system's tables (i18n.js D.en / D.ko): the
// header's EN | KO button changes the tab like the rest of the page. refs.html carries the keys (data-i18n…).
// Write your project's own words here, in both tables: "refs.steps", "refs.stepsH", "refs.step".
// What stands in references/ is content and brings its own Korean: the topics and kinds of evidence in words.json, the texts in
// files of their own (<name>.ko.md, papers.ko.csv). "Loading", "Couldn't load this" and "Copy link" are the design system's (load.js,
// link.js), "On the map" stands here because only a paper note asks for it.
import { D, t, LANG } from "./i18n.js";

Object.assign(D.en, {
  "refs.toc": "Contents",
  "refs.over": "Overview", "refs.papers": "Papers", "refs.surveys": "Surveys",
  "refs.comp": "Project", "refs.overview": "At a glance", "refs.steps": "Tasks", "refs.links": "Links",
  "refs.premises": "Premises", "refs.stepsH": "Tasks", "refs.step": "Task {n}",
  "refs.count": "{n} of {t}", "refs.none": "No matching papers.", "refs.readBy": "Read by {n}",
  "refs.guess": "Unverified", "refs.ok": "Verified",
  "pp.topic": "Topic", "pp.org": "University or company", "pp.all": "All", "pp.filter": "Filters",
  "pp.search": "Search titles, authors and notes", "pp.back": "Papers", "pp.paper": "Paper", "pp.notes": "Notes on this paper", "pp.of": "Papers: {n}",
  "pp.noKo": "Not translated into Korean yet.", "pp.map": "On the map",
  "pp.prev": "Previous", "pp.next": "Next", "pp.pn": "Previous and next paper in the list",
  "pp.r.full text": "Read in full", "pp.r.part": "Read in part", "pp.r.abstract": "Abstract only",
  "pp.mine": "Mine", "pp.m.recent": "Recently opened", "pp.m.read": "Read", "pp.isRead": "Read", "pp.isOpen": "Opened",
});
Object.assign(D.ko, {
  "refs.toc": "목차",
  "refs.over": "개요", "refs.papers": "논문", "refs.surveys": "종합 정리",
  "refs.comp": "프로젝트", "refs.overview": "한눈에", "refs.steps": "과제", "refs.links": "링크",
  "refs.premises": "전제", "refs.stepsH": "과제", "refs.step": "과제 {n}",
  "refs.count": "{t}편 중 {n}편", "refs.none": "맞는 논문이 없습니다.", "refs.readBy": "읽은 사람: {n}",
  "refs.guess": "미확인", "refs.ok": "확인됨",
  "pp.topic": "주제", "pp.org": "대학 · 회사", "pp.all": "전체", "pp.filter": "필터",
  "pp.search": "제목 · 저자 · 노트 내용 찾기", "pp.back": "논문", "pp.paper": "논문 원문", "pp.notes": "이 논문의 노트", "pp.of": "논문 {n}편",
  "pp.noKo": "아직 한국어로 번역되지 않았습니다.", "pp.map": "연구 그래프에서 보기",
  "pp.prev": "이전", "pp.next": "다음", "pp.pn": "목록의 이전 논문과 다음 논문",
  "pp.r.full text": "전문 읽음", "pp.r.part": "일부 읽음", "pp.r.abstract": "초록만 읽음",
  "pp.mine": "내 기록", "pp.m.recent": "최근에 연 것", "pp.m.read": "읽은 것", "pp.isRead": "읽음", "pp.isOpen": "열어 봄",
});

export { t };
/** A plain label, or one in several languages: { en, ko }. */
export const L = (v) => (v && typeof v === "object" ? v[LANG] ?? v.en ?? "" : v ?? "");
