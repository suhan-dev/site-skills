// Every word of "Find a time", in both languages, added to the design system's tables (i18n.js). The words of dates come from
// cal-strings.js. Another second language: write its words here.
import { D } from "./i18n.js";

Object.assign(D.en, {
  "poll.find": "Find a time", "poll.new": "New poll", "poll.title": "Title", "poll.titlePh": "e.g. Week 1 meeting", "poll.from": "First day", "poll.to": "Last day",
  "poll.hourFrom": "Earliest time", "poll.hourTo": "Latest time", "poll.running": "Still open:", "poll.rename": "Edit title",
  "poll.post": "Post", "poll.list": "All polls", "poll.prev": "Previous days", "poll.next": "Next days",
  "poll.mine": "My times", "poll.all": "Everyone", "poll.mark": "Mark your times", "poll.n": "{n} of {of} answered",
  "poll.yes": "{n} has answered", "poll.no": "{n} hasn't answered yet", "poll.nobody": "Nobody", "poll.save": "Save", "poll.take": "Add to calendar",
  "poll.undo": "Undo", "poll.left": "Not yet: {n}", "poll.allIn": "Everyone has answered.", "poll.silent": "No answer: {n}",
  "poll.unsaved": "Not saved yet", "poll.unsavedLong": "Not saved yet. It will be sent again by itself.", "poll.lost": "Ended before your answer was saved",
  "poll.none": "No time works", "poll.noneSure": "Clear my times?", "poll.noneMine": "You said that no time works. Mark a time to change it.",
  "poll.noneOf": "No time works: {n}", "poll.noneAll": "No time works for anyone.", "poll.allBut": "Everyone but {n}",
  "poll.on": "On the calendar", "poll.endWith": "End poll with this time", "poll.end": "End poll", "poll.endSure": "End for all?",
  "poll.delete": "Delete", "poll.deleteSure": "Click again to delete", "poll.close": "Close window",
  "poll.ended": "Ended", "poll.picked": "Picked", "poll.open": "Open again", "poll.gone": "This poll was deleted.", "poll.noList": "Couldn't load the polls.",
  "poll.err.title": "Add a title.", "poll.err.date": "Pick the first and the last day.", "poll.err.order": "The last day is before the first.",
  "poll.err.hours": "Pick the hours.", "poll.err.maker": "Only the member who asked can change the title.", "poll.err.member": "Another member is signed in now.",
  "poll.err.past": "The first day is over.", "poll.err.long": "At most 31 days, within a year.", "poll.err.done": "This poll has ended.",
  "poll.err.busy": "Somebody else is adding a time.", "poll.err.owner": "Only the member who asked can delete it.", "poll.err.none": "This poll was deleted.",
});
Object.assign(D.ko, {
  "poll.find": "일정 투표", "poll.new": "새 투표", "poll.title": "제목", "poll.titlePh": "예: 1주차 회의", "poll.from": "첫날", "poll.to": "마지막 날",
  "poll.hourFrom": "몇 시부터", "poll.hourTo": "몇 시까지", "poll.running": "진행 중:", "poll.rename": "제목 고치기",
  "poll.post": "올리기", "poll.list": "투표 목록", "poll.prev": "이전 날짜", "poll.next": "다음 날짜",
  "poll.mine": "내 시간", "poll.all": "모두", "poll.mark": "되는 시간 표시하기", "poll.n": "{of}명 중 {n}명 답함",
  "poll.yes": "{n} 님은 답했습니다", "poll.no": "{n} 님은 아직 답하지 않았습니다", "poll.nobody": "되는 사람 없음", "poll.save": "저장", "poll.take": "캘린더에 추가",
  "poll.undo": "되돌리기", "poll.left": "아직: {n}", "poll.allIn": "모두 답했습니다.", "poll.silent": "답 없음: {n}",
  "poll.unsaved": "저장 안 됨", "poll.unsavedLong": "저장 안 됨. 자동으로 다시 보냅니다.", "poll.lost": "답이 저장되기 전에 종료됨",
  "poll.none": "되는 시간 없음", "poll.noneSure": "표시한 시간을 지울까요?", "poll.noneMine": "되는 시간이 없다고 답했습니다. 시간을 표시하면 바뀝니다.",
  "poll.noneOf": "되는 시간 없음: {n}", "poll.noneAll": "모두 되는 시간이 없다고 답했습니다.", "poll.allBut": "{n} 빼고 모두",
  "poll.on": "캘린더에 추가됨", "poll.endWith": "이 시간으로 투표 종료", "poll.end": "투표 종료", "poll.endSure": "전체 종료 확인",
  "poll.delete": "삭제", "poll.deleteSure": "한 번 더 누르면 삭제", "poll.close": "창 닫기",
  "poll.ended": "종료된 투표", "poll.picked": "정해진 시간", "poll.open": "다시 열기", "poll.gone": "지워진 투표입니다.", "poll.noList": "투표를 불러오지 못했습니다.",
  "poll.err.title": "제목을 적어 주세요.", "poll.err.date": "첫날과 마지막 날을 골라 주세요.", "poll.err.order": "마지막 날이 첫날보다 빠릅니다.",
  "poll.err.hours": "시간을 골라 주세요.", "poll.err.maker": "투표를 만든 사람만 제목을 바꿀 수 있습니다.", "poll.err.member": "지금은 다른 팀원이 로그인해 있습니다.",
  "poll.err.past": "첫날이 이미 지났습니다.", "poll.err.long": "1년 안에서 최대 31일까지 고를 수 있습니다.", "poll.err.done": "종료된 투표입니다.",
  "poll.err.busy": "다른 사람이 시간을 추가하는 중입니다.", "poll.err.owner": "투표를 만든 사람만 지울 수 있습니다.", "poll.err.none": "지워진 투표입니다.",
});
