// The words of the site guide (guide.js): a chapter for every tab, and the list of new features. This file belongs to the site; what
// stands here is an example, made for the demo page.
//
// A chapter: first what the tab is for and when one comes here, then every sub-tab: what is kept there and why, how to read one entry, what
// one can do. A step has a title of one to four words and two or three short sentences; rather one step more than a longer one.
// A new tab, sub-tab or feature brings its step, and a feature its line in NEWS, in the same pull request: tools/test-guide-text.mjs says
// what is missing.
const s = (id, go, at, en, ko, more = {}) => ({ id, go, at, en: { title: en[0], text: en[1] }, ko: { title: ko[0], text: ko[1] }, ...more });
const n = (n, day, step, en, ko) => ({ n, day, step, en: { title: en[0], text: en[1] }, ko: { title: ko[0], text: ko[1] } });

export const CHAPTERS = [
  { id: "calendar", en: "Calendar", ko: "캘린더", steps: [
    s("week", "#calendar", ["#cal-grid"],
      ["The team's week", "This is the team's shared Google Calendar. The site opens here, so the first thing you see is what is on today. An event added here or in Google Calendar shows in both."],
      ["팀의 한 주", "팀이 함께 쓰는 Google Calendar입니다. 사이트가 이 화면에서 시작해서 오늘 일정이 먼저 보입니다. 여기서 추가한 일정도, Google Calendar에서 추가한 일정도 양쪽에 보입니다."]),
    s("add", "#calendar", ["#cal-add"],
      ["Adding an event", (ph) => `Press an empty slot${ph ? "" : " or New event"}. Your name is attached, so everybody sees who added it. Press an event to change it.`],
      ["일정 추가", (ph) => `빈 시간${ph ? "을" : "이나 일정 추가를"} 누릅니다. 이름이 함께 남아서 누가 추가했는지 모두 볼 수 있습니다. 있는 일정은 누르면 고칠 수 있습니다.`], { alt: "#cal-grid" }),
    s("next", "#calendar", ["#up-list"],
      ["Upcoming", "The next events in their order. Press a line to open it."],
      ["다가오는 일정", "다음 일정이 순서대로 있습니다. 줄을 누르면 열립니다."], { alt: "#cal-grid" }),
  ] },
  { id: "records", en: "Research log", ko: "연구 기록", steps: [
    s("what", "#records", ["#rec-tabs"],
      ["What we did, and why", "Two views: the logs of each week and the to-dos. Come here before a meeting to see where the others are, and at the end of a working day to write down your own."],
      ["무엇을 왜 했는지 남기는 곳", "주마다 쓰는 일지와 할 일, 두 화면입니다. 회의 전에는 다른 사람이 어디까지 했는지 보고, 하루 일을 마치면 자기 기록을 적습니다."]),
    s("mine", "#records", ["#rec-logs"],
      ["Personal logs", "Press a name to read that person's week. A good entry says what you tried, what came out in numbers, and what comes next."],
      ["개인 일지", "이름을 누르면 그 사람의 한 주가 보입니다. 무엇을 해 봤고, 숫자로 무엇이 나왔고, 다음에 무엇을 할지 적으면 됩니다."]),
    s("todo", "#records/todo", ["#rec-todo"],
      ["To-do", "Who does what, and by when. Press the circle when something is done. Whoever is given one gets a notification."],
      ["할 일", "누가 무엇을 언제까지 하는지 적습니다. 끝나면 동그라미를 누릅니다. 일을 맡은 사람에게 알림이 갑니다."]),
  ] },
  { id: "refs", en: "References", ko: "참고 자료", more: { go: "#catchup", en: "How to read", ko: "읽는 법" }, steps: [
    s("papers", "#refs", ["#ref-list"],
      ["The team's papers", "Every paper somebody has read, with a note. The note says who wrote it, what they tried and what it means for us, so read it before the paper."],
      ["팀이 읽은 논문", "누군가 읽은 논문이 노트와 함께 있습니다. 노트에 누가 썼고, 무엇을 시도했고, 우리에게 무슨 뜻인지 있으니 논문보다 먼저 읽습니다."]),
    s("find", "#refs", ["#ref-find"],
      ["Finding one", "Type an author, a year or a word of the title. Verified means that somebody checked the note against the paper."],
      ["찾기", "저자, 연도, 제목의 한 단어를 넣습니다. '확인함'은 누군가 노트를 논문과 대조했다는 뜻입니다."]),
  ] },
  { id: "bell", en: "App and settings", ko: "앱과 설정", steps: [
    s("bell", "", ["#push-btn"],
      ["The bell", "Notifications, this guide and Sign out are behind it. On a phone, About this page is there too."],
      ["종 모양", "알림, 이 안내, 로그아웃이 그 안에 있습니다. 휴대폰에서는 '이 화면 안내'도 여기 있습니다."], { alt: ".bar-right" }),
    s("look", "", ["#lang-btn", "#theme-btn"],
      ["Language and light", "Everything changes with the language but the terms of the field. Light or dark stays as you left it on this device."],
      ["언어와 밝기", "언어를 바꾸면 전문 용어를 빼고 모두 바뀝니다. 밝은 화면과 어두운 화면은 이 기기에서 마지막에 고른 대로 유지됩니다."], { alt: ".bar-right" }),
    s("help", "", ["#help-btn"],
      ["This page, explained", (ph) => (ph ? "Press the bell, then About this page: the chapter of the page you are on opens, at the view that is open." : "The question mark opens the chapter of the page you are on, at the view that is open.")],
      ["지금 화면 설명", (ph) => (ph ? "종 모양을 누르고 '이 화면 안내'를 고르면 지금 보는 화면의 안내가 열립니다." : "물음표를 누르면 지금 보는 화면의 안내가 그 화면부터 열립니다.")], { alt: "#push-btn" }),
  ] },
];

// n only rises and is never used twice; the day; the step whose screen and place it uses; a title and one or two sentences.
export const NEWS = [
  n(1, "2027-01-05", "bell/help", ["A guide for every page", "Each page explains itself, step by step, on the page itself."],
    ["화면마다 안내", "지금 보는 화면을 그 화면 위에서 하나씩 설명합니다."]),
  n(2, "2027-01-08", "records/todo", ["To-do", "Who does what by when. Whoever is given one gets a notification."],
    ["할 일", "누가 무엇을 언제까지 하는지 적습니다. 맡은 사람에게 알림이 갑니다."]),
  n(3, "2027-01-12", "refs/find", ["Search in the papers", "Find a paper by its author, its year or a word of its title."],
    ["논문 찾기", "저자, 연도, 제목의 한 단어로 논문을 찾습니다."]),
];
