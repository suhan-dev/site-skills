# Language rules (EN / KO)

The site is English by default. Korean is one press away: the **EN | KO** button in the header changes every word of the
interface at once, without a reload. These rules keep the two languages from drifting apart.

## What switches and what does not

| Area | EN | KO |
|---|---|---|
| Header: tabs, buttons, their tooltips and labels | English | Korean |
| Calendar, its windows, the status line, polls | English | Korean |
| Research log, References, Theory, the reader: every word of the interface | English | Korean |
| Catch up: the page and its guide | English | Korean |
| Team chat, the bell's sheet, the install pop-up, the site guide with its steps | English | Korean |
| Notifications | in the language that the device's page is set to | the same |
| **Terms and proper names** (technical terms, a company's name, a simulator's name …) | English | English |
| Sign-in page, in the language that this browser last used on the site; a browser that never opened it gets both | English | Korean |
| **Intro** | English | English |
| Content: logs, notes, chapters, papers, messages | as it was written | as it was written |
| Content kept in both languages: the texts of Catch up (`X.md`, `X.ko.md`), the overview in `problem.json` | the English one | the Korean one, else the English one |

The templates of a new log file and "Figure 1.1" before a caption are content too: they stay in the team's documentation
language.

The intro has no Korean words at all. The sign-in page holds its own words in both languages, because nothing of the site is
loaded before the sign-in (google-signin-team-gate). A part of any other page that must never change gets
`data-lang-fixed`; `i18n.js` then uses the English table inside it, whatever the language.

## How the words are organised

- **One object with two tables,** `D.en` and `D.ko`, in the design system's `i18n.js`. It holds the words of the header.
- **Each feature brings its own words** in a file beside its script (`cal-strings.js`, `rec-strings.js`, `refs-strings.js`,
  `theory-strings.js`, `chat-strings.js`, `push-strings.js`, `guide-strings.js`, `poll-strings.js`, `catchup-strings.js`) and
  adds them to the same tables:

  ```js
  import { D, t, LANG } from "./i18n.js";
  Object.assign(D.en, { "rec.none": "No logs.", "rec.week": "Week {n}" });
  Object.assign(D.ko, { "rec.none": "기록이 없습니다.", "rec.week": "{n}주차" });
  ```

  The keys begin with the feature's own short word (`cal.`, `ev.`, `rec.`, `cu.` …), so two features never share one.
- **Every key stands in both tables,** in the same order, side by side in one file, so that a missing translation is seen in
  review. `check()` in `i18n.js` returns the keys that only one table has; the skills' tests check the same.
- **Markup carries keys**, with the English words in it for the moment before the script runs: `data-i18n` (the text),
  `data-i18n-html` (trusted markup with `<b>`), `data-i18n-title`, `data-i18n-ph` (placeholder), `data-i18n-aria` (label). A key
  that stands in no table leaves the markup's own words, so a page never shows a key.
- **Script-made words** come from `t("rec.week", { n: 3 })`. A label that belongs to the site's data may be `{ en, ko }` (a
  calendar's name in `team.json`, a step of the guide).
- **Dates and weekdays** come from small helpers per language ("Tue, Dec 22" · "12월 22일 (화)"), not from `toLocaleString`, whose
  output differs from browser to browser. Two exceptions: the calendar's "Synced 2:20 PM" · "동기화 오후 2:20" (`clock()` in
  `cal-util.js`) and the days in Catch up (`day()` in `catchup-strings.js`).

## What a press on EN | KO does

1. `setLang()` saves the choice in this browser (`localStorage` `site_lang`), sets `<html lang>`, and `apply()` writes the words
   of the new table into everything with a `data-i18n…` attribute.
2. It fires `site:lang` on the window. Each feature that has drawn something by script draws it again.
3. **Nobody loses their place or their work.** The same week, filter and window stay; typed text, marks of a poll and the quoted
   passage in the chat stay; the row that is being read stays where it is on the screen (References); a chapter is not drawn
   again, because its few words change in place (`word()` in `theory-strings.js`).

Call `wireLangButton()` once, after every feature has added its words: it also puts the saved language on the page. The pre-paint
script sets `<html lang>` before the first paint, and the reader follows a change made in another window of the site.

The button reads the language in use, **EN** or **KO**. Its title and label say what a press does: "Switch to Korean",
"Language: English. Switch to Korean" · "영어로 바꾸기", "언어: 한국어. 영어로 바꾸기".

The code knows two languages, `en` and `ko`. Another second language takes Korean's place: its words in the `ko` tables, its code
in `i18n.js` and in the pre-paint script, its dates in the helpers.

## Writing UI text

- One to three words for labels and buttons ("New event", "Open in reader", "Not now").
- Sentence case. No trailing full stops on labels; full stops on sentences.
- Say what happens, not how it works ("Changes here go straight to Google Calendar").
- No helper text that repeats the label, and no line that says what one sees anyway.
- Errors say what to do next ("Add a title.", "The end time is before the start.").
- Korean: noun phrases on controls (일정 추가, 보내기, 삭제 확인), 합니다 in sentences (아직 메시지가 없습니다). Terms stay in English inside a
  Korean sentence. Lines break only between words (`word-break: keep-all`).
- The words of iOS steps are exactly those that iOS shows, in Korean too (공유, 홈 화면에 추가, 웹 앱으로 열기, 추가).
