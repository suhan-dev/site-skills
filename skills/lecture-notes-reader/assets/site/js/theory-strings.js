// Every word of the Theory tab and the reader page, in both languages, added to the design system's tables (i18n.js D.en /
// D.ko): the EN | KO button of the header, and of the reader's top line, changes both. The name of the tab is "tab.theory" there.
// Not here: the chapters, their titles and the names of the parts. They are content: English, and Korean where a .ko.md says so.
// "Figure H1.1." in front of a caption stays as it is, because the chapter's own sentences say "Figure" too.
import { D, t } from "./i18n.js";

Object.assign(D.en, {
  "th.chapters": "Chapters", "th.no": "Chapter {n}", "th.reader": "Open in reader", "th.prev": "Previous", "th.next": "Next",
  "th.pn": "Previous and next chapter", "th.empty": "Chapters are being written.", "th.soon": "Not published yet", "th.ko": "In Korean",
  "rd.crumbs": "Breadcrumb", "rd.print": "Print", "rd.toc": "Contents", "rd.part": "Part {n}",
  "rd.prevPart": "Previous part", "rd.nextPart": "Next part", "rd.back": "Back to Theory",
  "rd.noChapter": "Chapter not found.", "rd.noKo": "The Korean text couldn't be loaded.",
});
Object.assign(D.ko, {
  "th.chapters": "장 목록", "th.no": "{n}장", "th.reader": "읽기 화면에서 열기", "th.prev": "이전", "th.next": "다음",
  "th.pn": "이전 장과 다음 장", "th.empty": "아직 올라온 장이 없습니다.", "th.soon": "아직 공개 전", "th.ko": "한국어로 옮긴 절",
  "rd.crumbs": "현재 위치", "rd.print": "인쇄", "rd.toc": "목차", "rd.part": "파트 {n}",
  "rd.prevPart": "이전 파트", "rd.nextPart": "다음 파트", "rd.back": "이론으로 돌아가기",
  "rd.noChapter": "찾는 장이 없습니다.", "rd.noKo": "한국어 글을 불러오지 못했습니다.",
});

export { t };
/** An element's words with their key beside them, so that i18n.js changes them in place: the chapter is not drawn again, and the
    reader stays at the same line. */
export const word = (k) => `<span data-i18n="${k}">${t(k)}</span>`;
