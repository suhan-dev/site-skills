// The chat's words in both languages. Imported by chat.js; adds to the tables in i18n.js (team-site-design-system).
// The header's button is "chat" there; with unread messages its label is "chat.unread".
import { D } from "./i18n.js";

Object.assign(D.en, {
  "chat.unread": "Team chat, {n} new",
  "chat.title": "Team chat", "chat.all": "All", "chat.here": "This page", "chat.close": "Close",
  "chat.ph": "Message the team", "chat.send": "Send", "chat.quoting": "Commenting on", "chat.unquote": "Remove the passage",
  "chat.go": "Go to text", "chat.delete": "Delete", "chat.deleteSure": "Delete?",
  "chat.empty": "No messages yet. Write below, or drag over any text in the notes, logs or papers to comment on it.",
  "chat.emptyTouch": "No messages yet. Write below, or select any text in the notes, logs or papers to comment on it.",
  "chat.emptyHere": "No comments on this page yet. Drag over a passage and choose Comment.",
  "chat.emptyHereTouch": "No comments on this page yet. Select a passage and tap Comment.",
  "chat.off": "Chat isn't connected yet. Copy still works.", "chat.err": "Couldn't send. Try again.", "chat.errDel": "Couldn't delete.",
  "chat.copy": "Copy", "chat.copied": "Copied", "chat.comment": "Comment", "chat.today": "Today", "chat.yesterday": "Yesterday",
  "chat.markTitle": "Show the comment", "chat.event": "Event",
  "chat.net": "No connection. Trying again.", "chat.unsent": "Not sent yet", "chat.again": "Try again", "chat.waiting": "Team chat, a message is not sent yet",
  "chat.long": "A message holds 4,000 characters at most.", "chat.since": "New messages from here", "chat.gone": "Deleted message",
  "chat.edit": "Edit", "chat.edited": "edited", "chat.editing": "Editing", "chat.save": "Save", "chat.errEdit": "Couldn't save. Try again.",
  "chat.reply": "Reply", "chat.replyTo": "Reply to {name}", "chat.cancel": "Cancel",
  "chat.find": "Search the chat", "chat.findNone": "No message has these words.",
});

Object.assign(D.ko, {
  "chat.unread": "팀 채팅, 새 메시지 {n}개",
  "chat.title": "팀 채팅", "chat.all": "전체", "chat.here": "이 페이지", "chat.close": "닫기",
  "chat.ph": "팀에게 메시지", "chat.send": "보내기", "chat.quoting": "코멘트할 구절", "chat.unquote": "구절 빼기",
  "chat.go": "본문으로", "chat.delete": "삭제", "chat.deleteSure": "삭제 확인",
  "chat.empty": "아직 메시지가 없습니다. 아래에 쓰거나, 노트 · 기록 · 논문의 글을 드래그해 코멘트를 남깁니다.",
  "chat.emptyTouch": "아직 메시지가 없습니다. 아래에 쓰거나, 노트 · 기록 · 논문의 글을 선택해 코멘트를 남깁니다.",
  "chat.emptyHere": "이 페이지에 단 코멘트가 아직 없습니다. 구절을 드래그하고 \"코멘트\"를 누릅니다.",
  "chat.emptyHereTouch": "이 페이지에 단 코멘트가 아직 없습니다. 구절을 선택하고 \"코멘트\"를 누릅니다.",
  "chat.off": "채팅이 아직 연결되지 않았습니다. 복사는 됩니다.", "chat.err": "보내지 못했습니다. 다시 시도하시기 바랍니다.", "chat.errDel": "지우지 못했습니다.",
  "chat.copy": "복사", "chat.copied": "복사됨", "chat.comment": "코멘트", "chat.today": "오늘", "chat.yesterday": "어제",
  "chat.markTitle": "코멘트 보기", "chat.event": "일정",
  "chat.net": "연결이 없습니다. 다시 시도하는 중입니다.", "chat.unsent": "전송 안 됨", "chat.again": "다시 시도", "chat.waiting": "팀 채팅, 전송 안 된 메시지 있음",
  "chat.long": "메시지는 4,000자까지 쓸 수 있습니다.", "chat.since": "여기부터 새 메시지", "chat.gone": "삭제된 메시지",
  "chat.edit": "고치기", "chat.edited": "수정됨", "chat.editing": "메시지 고치기", "chat.save": "저장", "chat.errEdit": "저장하지 못했습니다. 다시 시도하시기 바랍니다.",
  "chat.reply": "답장", "chat.replyTo": "{name}에게 답장", "chat.cancel": "취소",
  "chat.find": "채팅에서 찾기", "chat.findNone": "찾은 메시지가 없습니다.",
});
