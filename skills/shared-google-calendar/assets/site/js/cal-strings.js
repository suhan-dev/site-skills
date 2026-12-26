// Every word the calendar shows, in both languages, added to the design system's tables (i18n.js D.en / D.ko): the header's
// EN | KO button changes the calendar like the rest of the page. Another second language: write its words here, and its
// dates below. calendar.html carries the keys (data-i18n…).
import { D, t, LANG } from "./i18n.js";
import { parse, dow } from "./cal-util.js";

Object.assign(D.en, {
  "cal.prev": "Previous", "cal.next": "Next", "cal.today": "Today", "cal.add": "New event",
  "cal.view": "Calendar view", "cal.week": "Week", "cal.month": "Month", "cal.alldayRow": "all-day", "cal.nEvents": "{n} events: {l}",
  "cal.more": "+{n} more", "cal.allday": "All day", "cal.close": "Close", "cal.nextUp": "Next", "cal.todo": "To-do",
  "sync.loading": "Loading", "sync.busy": "Syncing", "sync.ok": "Synced {t}", "sync.okTitle": "Refreshes every minute and when you return to this tab",
  "sync.kept": "As of {t}", "sync.preview": "Not connected", "sync.error": "Calendar error",
  "banner.noapi": "Couldn't reach the calendar.",
  "banner.preview": "Google Calendar isn't connected yet. Striped events are a preview of the official schedule.",
  "banner.error": "Couldn't connect to Google Calendar.",
  "side.upcoming": "Upcoming", "side.none": "Nothing scheduled.", "side.owners": "Calendars", "side.ownersHint": "Click to hide",
  "gcal.h": "Google Calendar", "gcal.live": "Connected to <b>{name}</b>. Changes here go straight to Google Calendar, and edits there show up here within a minute.",
  "gcal.open": "Open in Google Calendar",
  "gcal.preview": "Not connected yet.", "gcal.checking": "Checking the connection…", "gcal.retry": "Try again", "gcal.shared": "Shared calendar",
  "ev.new": "New event", "ev.edit": "Edit event", "ev.view": "Event", "ev.title": "Title", "ev.titlePh": "e.g. Design review",
  "ev.owner": "Calendar", "ev.start": "Starts", "ev.end": "Ends", "ev.startTime": "Start time", "ev.endTime": "End time",
  "ev.loc": "Location", "ev.locPh": "e.g. Room 101 · Zoom", "ev.memo": "Notes", "ev.memoPh": "Links, things to bring…",
  "ev.delete": "Delete", "ev.deleteSure": "Click again to delete", "ev.cancel": "Cancel", "ev.save": "Save",
  "ev.saved": "Saved", "ev.deleted": "Deleted", "ev.draft": "What you typed before.", "ev.clear": "Clear",
  "ev.comment": "Comment", "ev.commentTip": "Comment in the team chat (select words in the title or notes to quote them)",
  "ev.by": "Added by {n}", "ev.editedBy": "Edited by {n}", "ev.recurring": "Recurring event: changes apply to this one only.",
  "ev.readonly": "Read only until Google Calendar is connected.", "day.add": "New event on this day",
  "err.title": "Add a title.", "err.date": "Pick a date.", "err.endDate": "The end date is before the start.", "err.endTime": "The end time is before the start.",
  "err.save": "Couldn't save: {m}", "err.delete": "Couldn't delete: {m}",
});
Object.assign(D.ko, {
  "cal.prev": "이전", "cal.next": "다음", "cal.today": "오늘", "cal.add": "일정 추가",
  "cal.view": "보기", "cal.week": "주", "cal.month": "월", "cal.alldayRow": "종일", "cal.nEvents": "일정 {n}개: {l}",
  "cal.more": "+{n}개 더", "cal.allday": "하루 종일", "cal.close": "닫기", "cal.nextUp": "다음", "cal.todo": "할 일",
  "sync.loading": "불러오는 중", "sync.busy": "동기화 중", "sync.ok": "동기화 {t}", "sync.okTitle": "1분마다, 그리고 이 창으로 돌아올 때 새로 읽음",
  "sync.kept": "{t} 기준", "sync.preview": "연결 전", "sync.error": "캘린더 오류",
  "banner.noapi": "캘린더에 닿지 못했습니다.",
  "banner.preview": "Google Calendar가 아직 연결되지 않았습니다. 빗금 일정은 공식 일정 미리 보기입니다.",
  "banner.error": "Google Calendar에 연결하지 못했습니다.",
  "side.upcoming": "다가오는 일정", "side.none": "앞으로 잡힌 일정 없음", "side.owners": "캘린더", "side.ownersHint": "눌러서 숨기기",
  "gcal.h": "Google Calendar", "gcal.live": "<b>{name}</b>에 연결됨. 여기서 바꾸면 바로 Google Calendar에 들어가고, 거기서 바꾼 것은 1분 안에 여기 보입니다.",
  "gcal.open": "Google Calendar에서 열기",
  "gcal.preview": "아직 연결 전입니다.", "gcal.checking": "연결 확인 중", "gcal.retry": "다시 시도", "gcal.shared": "공유 캘린더",
  "ev.new": "일정 추가", "ev.edit": "일정 고치기", "ev.view": "일정", "ev.title": "제목", "ev.titlePh": "예: 디자인 검토",
  "ev.owner": "캘린더", "ev.start": "시작", "ev.end": "끝", "ev.startTime": "시작 시각", "ev.endTime": "끝 시각",
  "ev.loc": "장소", "ev.locPh": "예: 101호 · Zoom", "ev.memo": "메모", "ev.memoPh": "링크, 준비물…",
  "ev.delete": "삭제", "ev.deleteSure": "한 번 더 누르면 삭제", "ev.cancel": "취소", "ev.save": "저장",
  "ev.saved": "저장했습니다", "ev.deleted": "삭제했습니다", "ev.draft": "전에 적던 내용입니다.", "ev.clear": "비우기",
  "ev.comment": "코멘트", "ev.commentTip": "팀 채팅에 코멘트 (제목이나 메모에서 고른 글을 인용)",
  "ev.by": "추가: {n}", "ev.editedBy": "수정: {n}", "ev.recurring": "반복 일정입니다. 여기서 고치면 이 회차만 바뀝니다.",
  "ev.readonly": "Google Calendar를 연결하기 전에는 읽기만 됩니다.", "day.add": "이 날에 일정 추가",
  "err.title": "제목을 적어 주세요.", "err.date": "날짜를 골라 주세요.", "err.endDate": "끝 날짜가 시작 날짜보다 빠릅니다.", "err.endTime": "끝 시각이 시작 시각보다 빠릅니다.",
  "err.save": "저장하지 못했습니다: {m}", "err.delete": "삭제하지 못했습니다: {m}",
});

// server error codes (lib/gcal.js) → what to do, in words a teammate can act on
const ERR = {
  en: {
    "not-configured": "Google Calendar is not connected yet.",
    "sa-json": "GOOGLE_SA_JSON is not valid. Paste the whole key file again.",
    "sa-key": "Couldn't read the service account key. Paste the key JSON again.",
    "google-auth": "Google sign-in failed. Check the service account key.",
    "google-401": "Google refused the credentials. Check the service account key.",
    "google-403": "The service account has no access to this calendar. Share the calendar with the service account email (\"Make changes to events\").",
    "google-404": "Calendar not found. Check GOOGLE_CALENDAR_ID and the sharing.",
    "google-429": "Google has had too many requests. It passes by itself.",
    offline: "The server could not be reached.",
  },
  ko: {
    "not-configured": "Google Calendar가 아직 연결되지 않았습니다.",
    "sa-json": "GOOGLE_SA_JSON 값이 잘못됐습니다. 키 파일 전체를 다시 붙여 넣어 주세요.",
    "sa-key": "서비스 계정 키를 읽지 못했습니다. 키 JSON을 다시 붙여 넣어 주세요.",
    "google-auth": "Google 로그인에 실패했습니다. 서비스 계정 키를 확인해 주세요.",
    "google-401": "Google이 인증을 거절했습니다. 서비스 계정 키를 확인해 주세요.",
    "google-403": "서비스 계정에 이 캘린더 권한이 없습니다. 캘린더를 서비스 계정 메일과 공유해 주세요 (\"일정 변경\" 권한).",
    "google-404": "캘린더를 찾지 못했습니다. GOOGLE_CALENDAR_ID와 공유 설정을 확인해 주세요.",
    "google-429": "Google에 요청이 너무 많습니다. 잠시 뒤 저절로 풀립니다.",
    offline: "서버에 닿지 못했습니다.",
  },
};

export { t };
export const errText = (code, fallback) => (code && (ERR[LANG] || ERR.en)[code]) || fallback || "";
// a plain label, or { en, ko, … } (team.json labels may carry several languages)
export const L = (v) => (v && typeof v === "object" ? v[LANG] ?? v.en ?? "" : v ?? "");

/* ---------- dates ---------- */
// One shape everywhere: "Thu, Dec 24" · "12월 24일 (목)" (dLong), in tight places "12/24 Thu" · "12/24 (목)" (dayText), and without the
// weekday only where it would say nothing (the first cell of a month).
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOW = { en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], ko: ["일", "월", "화", "수", "목", "금", "토"] };
const ko = () => LANG === "ko";
export const dows = () => DOW[LANG] || DOW.en;
// "Dec 22" · "12월 22일"
export const dShort = (s) => { const p = parse(s); return ko() ? `${p.m + 1}월 ${p.d}일` : `${MON[p.m]} ${p.d}`; };
// a day in a tight place: "12/24 Thu" · "12/24 (목)"
export const dayText = (s) => { const p = parse(s), w = dows()[dow(s)]; return ko() ? `${p.m + 1}/${p.d} (${w})` : `${p.m + 1}/${p.d} ${w}`; };
// the weekday beside a date field: "(Thu)" · "(목)". [data-wd] names the field of the form that it belongs to
export const paintWeekdays = (form) => form.querySelectorAll("[data-wd]").forEach((el) => { const v = form.elements[el.dataset.wd].value; el.textContent = v ? `(${dows()[dow(v)]})` : ""; });
// "Tue, Dec 22" · "12월 22일 (화)"
export const dLong = (s) => { const p = parse(s), w = dows()[dow(s)]; return ko() ? `${p.m + 1}월 ${p.d}일 (${w})` : `${w}, ${MON[p.m]} ${p.d}`; };
// "December 2026" · "2026년 12월"
export const monthTitle = (y, m) => (ko() ? `${y}년 ${m + 1}월` : `${MONTH[m]} ${y}`);
// the date stamp in a list: { big: "22", mon: "Dec", dow: "Tue" }
export const stamp = (s) => { const p = parse(s); return { big: String(p.d), mon: ko() ? `${p.m + 1}월` : MON[p.m], dow: dows()[dow(s)] }; };
// a run of days in one line, month and year said once when they are shared: "Dec 6 – 12, 2026" · "2026년 12월 6 – 12일"
export const daySpan = (a, b) => {
  const p = parse(a), q = parse(b);
  if (ko()) {
    if (p.y !== q.y) return `${p.y}년 ${p.m + 1}월 ${p.d}일 – ${q.y}년 ${q.m + 1}월 ${q.d}일`;
    if (p.m !== q.m) return `${p.y}년 ${p.m + 1}월 ${p.d}일 – ${q.m + 1}월 ${q.d}일`;
    return `${p.y}년 ${p.m + 1}월 ${p.d} – ${q.d}일`;
  }
  if (p.y !== q.y) return `${MON[p.m]} ${p.d}, ${p.y} – ${MON[q.m]} ${q.d}, ${q.y}`;
  if (p.m !== q.m) return `${MON[p.m]} ${p.d} – ${MON[q.m]} ${q.d}, ${q.y}`;
  return `${MON[p.m]} ${p.d} – ${q.d}, ${q.y}`;
};
// only its month or months, for a phone: "November" · "Nov – Dec" · "11월 – 12월"; year: say it too
export const monthSpan = (a, b, year) => {
  const p = parse(a), q = parse(b);
  if (ko()) return `${year ? q.y + "년 " : ""}${p.m === q.m ? "" : p.m + 1 + "월 – "}${q.m + 1}월`;
  return `${p.m === q.m ? MONTH[q.m] : MON[p.m] + " – " + MON[q.m]}${year ? " " + q.y : ""}`;
};
