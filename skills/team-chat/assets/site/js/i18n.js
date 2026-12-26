// UI words in two languages, side by side. English is the default; the EN / KO button in the header changes everything:
// tabs, calendar, dialogs, notices. The choice is kept in this browser (LANG_KEY).
//
// Rules (see references/language.md):
// - What stays English in both: terms, proper names and the intro. The sign-in page has both too, words of its own. A part of a
//   page that must never change gets data-lang-fixed.
// - Markup: data-i18n="key" (textContent), data-i18n-html, data-i18n-title, data-i18n-ph (placeholder), data-i18n-aria.
// - A feature brings its own words in a file of its own and adds them here: Object.assign(D.en, {…}); Object.assign(D.ko, {…}).
// - Every key exists in both tables; check() lists the missing ones.
import { LANG_KEY, getPref, setPref } from "./theme.js";

export const D = {
  en: {
    "nav": "Sections", "tab.calendar": "Calendar", "tab.records": "Research log", "tab.refs": "References", "tab.theory": "Theory",
    "bell": "App & notifications", "theme": "Light or dark", "chat": "Team chat", "catchup": "Catch up", "logout": "Sign out", "close": "Close",
    "lang.to": "Switch to Korean", "lang.aria": "Language: English. Switch to Korean",
  },
  ko: {
    "nav": "메뉴", "tab.calendar": "캘린더", "tab.records": "연구기록", "tab.refs": "자료", "tab.theory": "이론",
    "bell": "앱 · 알림", "theme": "밝게 · 어둡게", "chat": "팀 채팅", "catchup": "연구 따라잡기", "logout": "로그아웃", "close": "닫기",
    "lang.to": "영어로 바꾸기", "lang.aria": "언어: 한국어. 영어로 바꾸기",
  },
};

export let LANG = getPref(LANG_KEY) === "ko" ? "ko" : "en";
const fill = (s, v) => (v ? s.replace(/\{(\w+)\}/g, (_, k) => (k in v ? v[k] : `{${k}}`)) : s);
export const t = (k, v) => fill((D[LANG] && D[LANG][k]) ?? D.en[k] ?? k, v);
export const EN = { t: (k, v) => fill(D.en[k] ?? k, v) };

// A key that is in no table leaves the markup's own words: a feature whose words are not loaded yet never shows a key.
export function apply(root = document) {
  root.querySelectorAll("[data-i18n],[data-i18n-html],[data-i18n-title],[data-i18n-ph],[data-i18n-aria]").forEach((el) => {
    const tr = el.closest("[data-lang-fixed]") ? EN.t : t;
    const put = (k, f) => { if (k && k in D.en) f(tr(k)); };
    put(el.dataset.i18n, (s) => { el.textContent = s; });
    put(el.dataset.i18nHtml, (s) => { el.innerHTML = s; });
    put(el.dataset.i18nTitle, (s) => { el.title = s; });
    put(el.dataset.i18nPh, (s) => { el.placeholder = s; });
    put(el.dataset.i18nAria, (s) => { el.setAttribute("aria-label", s); });
  });
}

export function setLang(l) {
  LANG = l === "ko" ? "ko" : "en";
  setPref(LANG_KEY, LANG);
  document.documentElement.lang = LANG;
  apply();
  window.dispatchEvent(new CustomEvent("site:lang", { detail: LANG }));
}

export const check = () => Object.keys(D.en).filter((k) => !(k in D.ko)).concat(Object.keys(D.ko).filter((k) => !(k in D.en)));

// The header's one language button (#lang-btn): it reads EN or KO, the language in use, and a tap switches to the other.
// Call it once, after every feature has added its words: it also puts the saved language on the page.
export function wireLangButton(b = document.getElementById("lang-btn")) {
  if (b) {
    b.dataset.i18nTitle = "lang.to";
    b.dataset.i18nAria = "lang.aria";
    const paint = () => { b.textContent = LANG.toUpperCase(); };
    b.addEventListener("click", () => { setLang(LANG === "ko" ? "en" : "ko"); paint(); });
    paint();
  }
  apply();
}
