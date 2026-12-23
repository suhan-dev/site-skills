// The guide's own words in both languages, added to the design system's tables (i18n.js D.en / D.ko), so it speaks the language the
// member has chosen in the header. The words of the chapters and features belong to the site: guide-text.js.
// "guide.open" and "guide.about" are the buttons that open it: <button data-i18n="guide.open">.
import { D, t, LANG } from "./i18n.js";

Object.assign(D.en, {
  "guide.open": "Site guide", "guide.about": "About this page", "guide.close": "Close", "guide.back": "Back", "guide.next": "Next", "guide.done": "Done",
  "guide.hello": "Welcome, {name}", "guide.hello0": "Welcome", "guide.pick": "Where do you want to begin?",
  "guide.first": "Each chapter opens the page itself and shows what is kept there and how to use it. Pick one, or take them in order. The question mark at the top opens the one for the page you are on.",
  "guide.firstPhone": "Each chapter opens the page itself and shows what is kept there and how to use it. Pick one, or take them in order. Behind the bell, About this page opens the one for the page you are on.",
  "guide.again": "Pick a chapter, or go on with the first open one.",
  "guide.start": "Start", "guide.more": "Continue", "guide.steps": "{n} steps", "guide.read": "read",
  "guide.news": "What's new", "guide.news1": "1 new feature", "guide.newsN": "{n} new features", "guide.show": "Show me", "guide.skipAll": "Skip all",
});
Object.assign(D.ko, {
  "guide.open": "사이트 안내", "guide.about": "이 화면 안내", "guide.close": "닫기", "guide.back": "이전", "guide.next": "다음", "guide.done": "완료",
  "guide.hello": "{name}님, 환영합니다", "guide.hello0": "환영합니다", "guide.pick": "어디부터 볼지 고르기",
  "guide.first": "각 안내는 그 화면을 직접 열어서 무엇이 있고 어떻게 쓰는지 보여 줍니다. 하나를 고르거나 차례로 봅니다. 위쪽의 물음표를 누르면 지금 보는 화면의 안내가 열립니다.",
  "guide.firstPhone": "각 안내는 그 화면을 직접 열어서 무엇이 있고 어떻게 쓰는지 보여 줍니다. 하나를 고르거나 차례로 봅니다. 종 모양 안의 '이 화면 안내'를 누르면 지금 보는 화면의 안내가 열립니다.",
  "guide.again": "하나를 고르거나, 아직 안 본 안내부터 이어서 봅니다.",
  "guide.start": "시작", "guide.more": "이어서 보기", "guide.steps": "{n}단계", "guide.read": "봤음",
  "guide.news": "새 기능", "guide.news1": "새 기능 1개", "guide.newsN": "새 기능 {n}개", "guide.show": "보기", "guide.skipAll": "모두 건너뛰기",
});

export { t };
/** What stands in the language of the page; English where the other is missing. */
export const own = (x) => x[LANG] ?? x.en;
/** Words that differ on a phone are a function of that. */
export const say = (x, phone) => (typeof x === "function" ? x(phone) : x ?? "");
