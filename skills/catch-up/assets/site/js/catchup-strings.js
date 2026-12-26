// Every word Catch up shows, in both languages, added to the design system's tables (i18n.js D.en / D.ko), so the header's
// EN | KO button changes the page and the guide like the rest of the site. The name of the page is "catchup" there.
// Korean: noun phrases on controls, 합니다 in messages to the reader (references/writing.md). "Couldn't load this." and its button are
// the design system's (load.js), the same on every tab.
import { D, t, LANG } from "./i18n.js";

Object.assign(D.en, {
  "cu.left": "{n} left, about {t}", "cu.done": "All caught up", "cu.start": "Start reading", "cu.go": "Continue reading",
  "cu.read": "Read, next", "cu.did": "Done, next", "cu.next": "Next", "cu.prev": "Previous", "cu.skip": "Skip",
  "cu.back": "Back to Catch up", "cu.backS": "Back", "cu.detail": "In detail", "cu.part": "Part to read", "cu.check": "Questions to check",
  "cu.readBack": "Read, back", "cu.detailNo": "In detail {i} / {n}", "cu.optional": "Optional", "cu.source": "Source", "cu.deeper": "Where this goes deeper",
  "cu.order": "What to read", "cu.order.path": "Essentials", "cu.order.all": "Everything", "cu.whole": "Everything, in order",
  "cu.how.path": "One line of thought: each text answers the question that the one before it leaves open.",
  "cu.how.all": "The same order with every text. After each one come the further sections of its report.",
  "cu.how": "Under \"In detail\" there are questions to check. If one stays open, its source leads back to the place that answers it.",
  "cu.ways": "How to read", "cu.waysP": "Where to begin in the other tabs, and what may wait", "cu.wayOf": "How to read: {s}",
  "cu.path": "For everybody", "cu.topics": "By topic", "cu.papersN": "{n} papers of this topic", "cu.paper1": "1 paper of this topic", "cu.papersOf": "Papers: {s}",
  "cu.table": "Progress by member", "cu.member": "Member", "cu.now": "Reading next", "cu.last": "Last read",
  "cu.new": "New", "cu.upd": "Updated", "cu.newN": "{n} new", "cu.readBy": "Read by {m}", "cu.more": "Show more", "cu.less": "Show less",
  "cu.do.watch": "Video", "cu.do.open": "Look around", "cu.do.try": "Set up", "cu.min": "{n} min", "cu.h": "{h} h", "cu.hm": "{h} h {n} min",
  "cu.here": "Saved on this device only", "cu.later": "Saved on this device. It will be sent to the server later.",
  "cu.none": "Not saved yet. Keep this page open.",
});
Object.assign(D.ko, {
  "cu.left": "남은 항목 {n}개, 약 {t}", "cu.done": "모두 따라잡음", "cu.start": "읽기 시작", "cu.go": "이어서 읽기",
  "cu.read": "읽음, 다음", "cu.did": "완료, 다음", "cu.next": "다음", "cu.prev": "이전", "cu.skip": "건너뛰기",
  "cu.back": "연구 따라잡기로 돌아가기", "cu.backS": "돌아가기", "cu.detail": "자세히", "cu.part": "읽을 부분", "cu.check": "확인 질문",
  "cu.readBack": "읽음, 돌아가기", "cu.detailNo": "자세히 {i} / {n}", "cu.optional": "선택", "cu.source": "근거", "cu.deeper": "더 깊이 다루는 글",
  "cu.order": "읽을 범위", "cu.order.path": "필수만 읽기", "cu.order.all": "전부 읽기", "cu.whole": "모든 글, 순서대로",
  "cu.how.path": "하나의 흐름으로 이어집니다. 각 글은 앞의 글이 남긴 질문에 답합니다.",
  "cu.how.all": "같은 순서로 모든 글을 읽습니다. 글마다 그 보고서의 나머지 절이 이어집니다.",
  "cu.how": "'자세히'에는 확인 질문이 있습니다. 답하기 어려우면 '근거'를 눌러 설명한 곳으로 돌아갑니다.",
  "cu.ways": "읽는 법", "cu.waysP": "다른 화면을 어디서 시작하고 무엇을 미뤄도 되는지", "cu.wayOf": "{s} 읽는 법",
  "cu.path": "모두 읽을 항목", "cu.topics": "주제별", "cu.papersN": "이 주제의 논문 {n}편", "cu.paper1": "이 주제의 논문 1편", "cu.papersOf": "논문: {s}",
  "cu.table": "팀원별 진도", "cu.member": "팀원", "cu.now": "읽을 차례", "cu.last": "최근 읽은 날",
  "cu.new": "새로 추가", "cu.upd": "내용이 바뀜", "cu.newN": "새 항목 {n}개", "cu.readBy": "읽은 사람: {m}", "cu.more": "펼치기", "cu.less": "접기",
  "cu.do.watch": "영상", "cu.do.open": "둘러보기", "cu.do.try": "설정", "cu.min": "{n}분", "cu.h": "{h}시간", "cu.hm": "{h}시간 {n}분",
  "cu.here": "이 기기에만 저장됨", "cu.later": "이 기기에 저장했습니다. 서버에는 나중에 다시 보냅니다.",
  "cu.none": "아직 저장되지 않았습니다. 이 화면을 닫지 마세요.",
});

/** Minutes in words: "35 min", "1 h 20 min". */
export const minutes = (n) => (n < 60 ? t("cu.min", { n }) : n % 60 ? t("cu.hm", { h: Math.floor(n / 60), n: n % 60 }) : t("cu.h", { h: n / 60 }));
/** The minutes of an item, and before them what is done there when nothing is read: "Video, 5 min". */
export const long = (x) => [x.do && x.do !== "read" ? t("cu.do." + x.do) : "", x.minutes ? minutes(x.minutes) : ""].filter(Boolean).join(", ");
/** The day of a time in the team's zone: "Jan 12", "1월 12일". */
export const day = (ms, timeZone) => new Intl.DateTimeFormat(LANG === "ko" ? "ko-KR" : "en-US", { month: "short", day: "numeric", timeZone }).format(ms);
/** The words of an item, a group or a report in the language of the site. */
export const L = (x) => x[LANG] || x.en;
