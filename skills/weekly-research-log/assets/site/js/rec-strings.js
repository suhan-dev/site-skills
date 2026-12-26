// Every word the Research log tab and the to-dos (todos.js) show, in both languages, added to the design system's tables (i18n.js D.en / D.ko): the
// header's EN | KO button changes the tab like the rest of the page. records.html carries the keys (data-i18n…).
// The logs themselves, and the templates of a new file (records.js), stay in the team's documentation language.
import { D, t, LANG } from "./i18n.js";
import { parse, dow } from "./rec-util.js";

Object.assign(D.en, {
  "todo.h": "To-dos", "todo.count": "{open} open · {done} done", "todo.team": "Team", "todo.more": "{n} more", "todo.isOpen": "Open:", "todo.isDone": "Done:",
  "rec.gh": "GitHub folder", "rec.weeks": "Weeks",
  "rec.tip": "Week {n} · {a} – {b}",
  "rec.week": "Week {n}", "rec.thisWeek": "This week", "rec.locked": "Closed", "rec.hasLog": "Has entries",
  "rec.tableSum": "Week dates and closing rule",
  "rec.tableP": "A week runs <b>{a} to the following {b}</b> ({tz}). After {b} 24:00 it closes and is not edited. Add anything missed to this week's log.",
  "rec.thWeek": "Week", "rec.thDates": "Dates", "rec.thCloses": "Closes", "rec.closesAt": "{d}, 00:00",
  "rec.teamCard": "Team notes", "rec.edit": "Edit on GitHub", "rec.viewGh": "View on GitHub",
  "rec.noTeamLocked": "No meeting notes this week.", "rec.noFile": "No file yet.", "rec.create": "Create from template",
  "rec.blankLocked": "Nothing was written this week.", "rec.blank": "Nothing written yet.", "rec.write": "Start writing",
  "rec.noPersonLocked": "{name} has no log for week {n}.", "rec.noPerson": "{name} hasn't started a log for week {n}.",
  "rec.stLocked": "<b>Closed</b> · {a} – {b}",
  "rec.stOpen": "<b>This week</b> · {a} – {b}, closes at 24:00",
  "rec.stSoon": "<b>Not started</b> · {a} – {b}",
  "rec.other": "Other files in this folder", "rec.personal": "Personal logs", "rec.none": "No logs.",
});
Object.assign(D.ko, {
  "todo.h": "할 일", "todo.count": "남은 일 {open} · 끝낸 일 {done}", "todo.team": "팀", "todo.more": "{n}개 더 보기", "todo.isOpen": "남은 일:", "todo.isDone": "끝낸 일:",
  "rec.gh": "GitHub 폴더", "rec.weeks": "주차",
  "rec.tip": "{n}주차 · {a} – {b}",
  "rec.week": "{n}주차", "rec.thisWeek": "이번 주", "rec.locked": "마감", "rec.hasLog": "기록 있음",
  "rec.tableSum": "주차별 기간과 마감 규칙",
  "rec.tableP": "한 주는 <b>{a}부터 그다음 {b}까지</b>입니다 ({tz}). {b} 24:00에 마감되고, 그 뒤에는 고치지 않습니다. 빠뜨린 내용은 이번 주 기록에 적습니다.",
  "rec.thWeek": "주차", "rec.thDates": "기간", "rec.thCloses": "마감", "rec.closesAt": "{d} 00:00",
  "rec.teamCard": "회의 기록", "rec.edit": "GitHub에서 편집", "rec.viewGh": "GitHub에서 보기",
  "rec.noTeamLocked": "이 주의 회의 기록이 없습니다.", "rec.noFile": "아직 파일이 없습니다.", "rec.create": "양식으로 만들기",
  "rec.blankLocked": "이 주에는 적은 내용이 없습니다.", "rec.blank": "아직 적은 내용이 없습니다.", "rec.write": "쓰기 시작",
  "rec.noPersonLocked": "{name}의 {n}주차 기록이 없습니다.", "rec.noPerson": "{name}의 {n}주차 기록이 아직 없습니다.",
  "rec.stLocked": "<b>마감된 주차</b> · {a} – {b}",
  "rec.stOpen": "<b>이번 주</b> · {a} – {b} 24:00 마감",
  "rec.stSoon": "<b>시작 전</b> · {a} – {b}",
  "rec.other": "이 폴더의 다른 파일", "rec.personal": "개인 기록", "rec.none": "기록이 없습니다.",
});

export { t };

/* ---------- dates ---------- */
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DOW = { en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], ko: ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"] };
const ko = () => LANG === "ko";
// the day of the week of a date: "Tuesday" · "화요일"
export const dayName = (s) => DOW[ko() ? "ko" : "en"][dow(s)];
// "Jan 5" · "1.05"
export const dShort = (s) => { const p = parse(s); return ko() ? `${p.m + 1}.${String(p.d).padStart(2, "0")}` : `${MON[p.m]} ${p.d}`; };
// "Tue, Jan 5" · "1월 5일 (화)"
export const dLong = (s) => { const p = parse(s), w = dayName(s); return ko() ? `${p.m + 1}월 ${p.d}일 (${w[0]})` : `${w.slice(0, 3)}, ${MON[p.m]} ${p.d}`; };
