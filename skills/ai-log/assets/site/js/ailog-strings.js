// Every word the AI log shows, in both languages, added to the design system's tables (i18n.js D.en / D.ko), so the header's
// EN | KO button changes the tab like the rest of the site. Korean: noun phrases on controls, 합니다 in messages.
// What the page says about hidden values follows MASK_CONTACTS (ailog-parse.js): a member is told exactly what is hidden.
import { D, LANG } from "./i18n.js";
import { FORMAT, MASK_CONTACTS } from "./ailog-parse.js";

const PROMPT_EN = `Export threads of this project as files for our team site. Threads: (write the names here)

1. Read each thread with read_thread (order oldest_first, full_bodies true) and follow the cursor until has_more is false.
2. Write one JSON file per thread, in this form:
{"format":"${FORMAT}","id":"short-english-name","tool":"claude-code","kind":"project","project":"<project name>","title":"<thread title>","state":"working | waiting | review | done","messages":[...]}
3. messages holds every message, oldest first. Do not shorten, summarize or leave out any of them.
- a person's message: {"at":"<created_at>","by":"user","text":"..."}
- Claude's reply: {"at":"...","by":"ai","text":"..."}
- a checklist: {"at":"...","type":"steps","text":"<the checklist text as it is>"}
- a message between threads: {"at":"...","type":"note","dir":"in | out","who":"thread | coordinator","text":"..."}
- a decision card: {"at":"...","type":"ask","text":"<question>","options":[{"label":"...","note":"..."}],"chosen":0}
- anything else: {"at":"...","type":"event","text":"..."}
4. Check that the number of entries equals the number of messages, then attach the files to your reply.`;
const PROMPT_KO = PROMPT_EN
  .replace("Export threads of this project as files for our team site. Threads: (write the names here)", "이 프로젝트의 스레드를 팀 사이트에 올릴 파일로 내보내 줘. 스레드: (여기에 이름을 적기)")
  .replace("1. Read each thread with read_thread (order oldest_first, full_bodies true) and follow the cursor until has_more is false.", "1. 스레드마다 read_thread(order oldest_first, full_bodies true)로 읽고, has_more가 false가 될 때까지 cursor를 따라가.")
  .replace("2. Write one JSON file per thread, in this form:", "2. 스레드 하나에 JSON 파일 하나를 이 형식으로 만들어:")
  .replace("3. messages holds every message, oldest first. Do not shorten, summarize or leave out any of them.", "3. messages에는 모든 메시지를 오래된 것부터 넣어. 줄이거나 요약하거나 빼지 마.")
  .replace("4. Check that the number of entries equals the number of messages, then attach the files to your reply.", "4. 항목 수가 메시지 수와 같은지 확인하고, 파일을 답장에 첨부해.");

// what is hidden: both sentences exist, MASK_CONTACTS picks one
const HIDDEN = MASK_CONTACTS
  ? {
    en: { a3: "Keys, passwords, email addresses and phone numbers are hidden before anything leaves the computer.", private: "Keys, passwords, email addresses and phone numbers are hidden automatically. Nothing else is: leave a conversation unticked if it holds something private.", hid: "{n} keys, passwords or contacts hidden" },
    ko: { a3: "키, 비밀번호, 이메일 주소와 전화번호는 컴퓨터를 떠나기 전에 가려집니다.", private: "키, 비밀번호, 이메일 주소와 전화번호는 자동으로 가립니다. 그 밖의 것은 가리지 않으니, 개인적인 내용이 있는 대화는 고르지 마세요.", hid: "키·비밀번호·연락처 {n}개 가림" },
  }
  : {
    en: { a3: "Only keys and passwords are hidden. <b>Email addresses and phone numbers are shown as they are.</b>", private: "Only keys and passwords are hidden automatically. Email addresses and phone numbers are shown as they are.", hid: "{n} keys or passwords hidden" },
    ko: { a3: "키와 비밀번호만 가립니다. <b>이메일과 전화번호는 가려지지 않고 그대로 보입니다.</b>", private: "키와 비밀번호만 자동으로 가립니다. 이메일과 전화번호는 그대로 보입니다.", hid: "키나 비밀번호 {n}개 가림" },
  };

Object.assign(D.en, {
  "tab.ai": "AI log", "ai.people": "Members", "ai.add": "Add conversations", "ai.search": "Search", "ai.all": "All", "ai.chats": "Chats", "ai.threads": "Threads",
  "ai.st.review": "Ready for review", "ai.st.waiting": "Waiting on {name}", "ai.st.working": "Working", "ai.st.stopped": "Stopped", "ai.st.done": "Done",
  "ai.st1.review": "Ready for review", "ai.st1.waiting": "Waiting for an answer", "ai.st1.working": "Working", "ai.st1.stopped": "Stopped", "ai.st1.done": "Done",
  "ai.asof": "As of {t}", "ai.count": "{n} messages", "ai.count1": "1 message", "ai.back": "Conversations", "ai.nomatch": "No matches.",
  "ai.none": "Nothing here yet.", "ai.noneOther": "{name} hasn't added any conversations yet.",
  "ai.earlier": "Earlier versions ({n})", "ai.edited": "Edited", "ai.more": "Show all", "ai.in.named": "From {t}", "ai.out.named": "To {t}",
  "ai.in.thread": "From another thread", "ai.out.thread": "To another thread", "ai.in.coordinator": "From the coordinator", "ai.out.coordinator": "To the coordinator",
  "ai.in.computer": "From the computer", "ai.out.computer": "To the computer",
  "ai.attached": "{n} of {name}'s messages came with this. They are in the project chat, which is not on the site.", "ai.open": "Open {t}",
  "ai.pick": "Recommended", "ai.chosen": "Chosen", "ai.pin": "Pin", "ai.unpin": "Unpin", "ai.pinned": "Pinned", "ai.delete": "Delete", "ai.sure": "Delete for everyone?",
  "ai.project": "Files", "ai.copy": "Copy", "ai.copied": "Copied", "ai.copyPrompt": "Copy the request", "ai.s1": "Copy the folder's path.",
  "ai.s2mac": "Press <b>Choose folder</b>. In the window, press <kbd>⌘ ⇧ G</kbd>, paste the path and press <kbd>Enter</kbd>, then confirm.",
  "ai.s2win": "Press <b>Choose folder</b>. In the window, click the address bar at the top, paste the path and press <kbd>Enter</kbd>, then confirm.",
  "ai.s3": "Tick the conversations to share. Only those are sent; the rest never leaves this computer.",
  "ai.p1": "<b>ChatGPT:</b> export your data in its settings and use <kbd>conversations.json</kbd>. <b>Claude project:</b> copy the request and paste it into the project's chat, with the names of the threads to share.",
  "ai.p2": "Have the JSON files on this computer.", "ai.p3": "Press <b>Choose files</b> and pick them.", "ai.onMac": "Steps for Mac.", "ai.onWin": "Steps for Windows.",
  "ai.onpc": "Codex, Claude Code and Gemini CLI keep their records on your computer. Open this page there to add them.",
  "ai.folder": "Choose folder", "ai.files": "Choose files", "ai.again": "Back", "ai.send": "Add {n} conversations", "ai.send1": "Add 1 conversation", "ai.send0": "Add",
  "ai.nofolder": "Other", "ai.foundNone": "No conversations in there. Check the path and choose the folder again.",
  "ai.newer": "{n} new messages", "ai.newer1": "1 new message", "ai.new": "New", "ai.older": "Earlier messages", "ai.auto": "Automatic", "ai.newkey": "Copy a new key",
  "ai.a1": "New messages go up by themselves, from the conversations you have in this repository's folder.",
  "ai.a2": "What you typed and what the AI answered goes up. File contents and command output do not.", "ai.a3": HIDDEN.en.a3,
  "ai.a4": "Write <kbd>#no-log</kbd> in a conversation that must not go up. Delete one here and it does not come back.",
  "ai.a5": "Copy the request and paste it into Claude Code, Codex or Gemini CLI, opened in the repository's folder.",
  "ai.a6": "When it asks for the key, press this. The key is copied without being shown. Do not paste it into a chat.",
  "ai.kinds": "This key may add", "ai.kind.ailog": "AI conversations",
  "ai.keymade": "Made {t}", "ai.keyused": "last used {t}", "ai.keynever": "not used yet", "ai.keycopied": "Copied. Go back and tell the assistant.",
  "ai.keyfail": "The key could not be copied. Delete the new one below and try again.",
  "ai.autoPrompt": "Follow conversations/FOR-LLM.md in this repository and switch on automatic upload to the AI log for the tool you are.", "ai.already": "On the site",
  "ai.hid": HIDDEN.en.hid, "ai.private": HIDDEN.en.private, "ai.reading": "Reading {i} of {n}", "ai.sending": "Adding {i} of {n}", "ai.failed": "{n} files couldn't be read.",
  "ai.prompt": PROMPT_EN,
  "vf.h": "Verification", "vf.verified": "Verified", "vf.pending": "Pending", "vf.rejected": "Rejected", "vf.ai": "AI", "vf.literature": "Literature",
  "vf.c.paper": "Paper.", "vf.c.script": "Script.", "vf.c.derivation": "Derivation.", "vf.c.test": "Test.", "vf.c.none": "Not checked yet.",
  "vf.by": "Checked by {who}", "vf.conv": "Conversation", "vf.copy": "Copy table", "vf.clear": "Show every topic", "vf.empty": "No results recorded yet.", "vf.nomatch": "No matches.",
  "vf.n": "Verification · {n}",
});
Object.assign(D.ko, {
  "tab.ai": "AI 기록", "ai.people": "팀원", "ai.add": "대화 추가", "ai.search": "검색", "ai.all": "전체", "ai.chats": "채팅", "ai.threads": "스레드",
  "ai.st.review": "확인할 것", "ai.st.waiting": "{name}의 답을 기다림", "ai.st.working": "진행 중", "ai.st.stopped": "멈춤", "ai.st.done": "끝남",
  "ai.st1.review": "확인할 것", "ai.st1.waiting": "답을 기다림", "ai.st1.working": "진행 중", "ai.st1.stopped": "멈춤", "ai.st1.done": "끝남",
  "ai.asof": "{t} 기준", "ai.count": "메시지 {n}개", "ai.count1": "메시지 1개", "ai.back": "대화 목록", "ai.nomatch": "찾는 대화가 없습니다.",
  "ai.none": "아직 올린 대화가 없습니다.", "ai.noneOther": "{name}이(가) 올린 대화가 아직 없습니다.",
  "ai.earlier": "이전 상태 {n}개", "ai.edited": "수정됨", "ai.more": "모두 보기", "ai.in.named": "{t}에서 옴", "ai.out.named": "{t}에 보냄",
  "ai.in.thread": "다른 스레드에서 옴", "ai.out.thread": "다른 스레드에 보냄", "ai.in.coordinator": "coordinator에서 옴", "ai.out.coordinator": "coordinator에 보냄",
  "ai.in.computer": "컴퓨터에서 옴", "ai.out.computer": "컴퓨터에 보냄",
  "ai.attached": "{name}의 메시지 {n}개가 함께 전달되었습니다. 프로젝트 채팅에 있는 글이라 사이트에는 없습니다.", "ai.open": "{t} 열기",
  "ai.pick": "추천", "ai.chosen": "선택", "ai.pin": "고정", "ai.unpin": "고정 해제", "ai.pinned": "고정됨", "ai.delete": "삭제", "ai.sure": "모두에게서 삭제할까요?",
  "ai.project": "파일", "ai.copy": "복사", "ai.copied": "복사됨", "ai.copyPrompt": "요청문 복사", "ai.s1": "폴더 경로를 복사합니다.",
  "ai.s2mac": "<b>폴더 선택</b>을 누릅니다. 창이 뜨면 <kbd>⌘ ⇧ G</kbd>를 누르고 경로를 붙여 넣은 뒤 <kbd>Enter</kbd>, 확인을 누릅니다.",
  "ai.s2win": "<b>폴더 선택</b>을 누릅니다. 창이 뜨면 위쪽 주소창을 누르고 경로를 붙여 넣은 뒤 <kbd>Enter</kbd>, 확인을 누릅니다.",
  "ai.s3": "공유할 대화를 고릅니다. 고른 것만 올라가고 나머지는 이 컴퓨터 밖으로 나가지 않습니다.",
  "ai.p1": "<b>ChatGPT:</b> 설정에서 데이터를 내보내 <kbd>conversations.json</kbd>을 받습니다. <b>Claude 프로젝트:</b> 요청문을 복사해서 프로젝트 채팅에 붙여 넣고, 공유할 스레드 이름을 적습니다.",
  "ai.p2": "JSON 파일을 이 컴퓨터에 내려받습니다.", "ai.p3": "<b>파일 선택</b>을 누르고 그 파일들을 고릅니다.", "ai.onMac": "Mac 기준입니다.", "ai.onWin": "Windows 기준입니다.",
  "ai.onpc": "Codex, Claude Code, Gemini CLI의 기록은 컴퓨터에 저장됩니다. 컴퓨터에서 이 화면을 열어 추가해 주세요.",
  "ai.folder": "폴더 선택", "ai.files": "파일 선택", "ai.again": "뒤로", "ai.send": "대화 {n}개 올리기", "ai.send1": "대화 1개 올리기", "ai.send0": "올리기",
  "ai.nofolder": "기타", "ai.foundNone": "대화를 찾지 못했습니다. 경로를 확인하고 폴더를 다시 골라 주세요.",
  "ai.newer": "새 메시지 {n}개", "ai.newer1": "새 메시지 1개", "ai.new": "새 메시지", "ai.older": "이전 메시지", "ai.auto": "자동", "ai.newkey": "새 키 복사",
  "ai.a1": "이 저장소 폴더에서 나눈 대화의 새 메시지가 저절로 올라갑니다.",
  "ai.a2": "내가 쓴 글과 AI의 답만 올라갑니다. 파일 내용과 명령 실행 결과는 올라가지 않습니다.", "ai.a3": HIDDEN.ko.a3,
  "ai.a4": "올리고 싶지 않은 대화에는 <kbd>#no-log</kbd>라고 씁니다. 여기서 지운 대화는 다시 올라오지 않습니다.",
  "ai.a5": "요청문을 복사해서 저장소 폴더에서 연 Claude Code, Codex, Gemini CLI에 붙여 넣습니다.",
  "ai.a6": "키를 달라고 하면 이 버튼을 누릅니다. 키는 화면에 보이지 않고 복사만 됩니다. 채팅창에 붙여 넣지 마세요.",
  "ai.kinds": "이 키로 올릴 수 있는 것", "ai.kind.ailog": "AI 대화",
  "ai.keymade": "{t} 만듦", "ai.keyused": "마지막 사용 {t}", "ai.keynever": "아직 안 씀", "ai.keycopied": "복사했습니다. 돌아가서 복사했다고 말해 주세요.",
  "ai.keyfail": "키를 복사하지 못했습니다. 아래에서 새 키를 지우고 다시 눌러 주세요.",
  "ai.autoPrompt": "이 저장소의 conversations/FOR-LLM.md를 따라, 지금 쓰는 도구에서 AI log 자동 올리기를 켜 줘.", "ai.already": "올라가 있음",
  "ai.hid": HIDDEN.ko.hid, "ai.private": HIDDEN.ko.private, "ai.reading": "{n}개 중 {i}번째 읽는 중", "ai.sending": "{n}개 중 {i}번째 올리는 중", "ai.failed": "파일 {n}개는 읽지 못했습니다.",
  "ai.prompt": PROMPT_KO,
  "vf.h": "검증 기록", "vf.verified": "검증됨", "vf.pending": "보류", "vf.rejected": "기각", "vf.ai": "AI", "vf.literature": "문헌",
  "vf.c.paper": "원문 대조.", "vf.c.script": "스크립트.", "vf.c.derivation": "직접 유도.", "vf.c.test": "자동 테스트.", "vf.c.none": "확인 전.",
  "vf.by": "확인: {who}", "vf.conv": "대화 보기", "vf.copy": "표 복사", "vf.clear": "모든 주제 보기", "vf.empty": "아직 기록이 없습니다.", "vf.nomatch": "찾는 기록이 없습니다.",
  "vf.n": "검증 기록 {n}개",
});

/* ---------- days and times, in the team's time zone (team.json program.timeZone) ---------- */
const DOW_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], DOW_KO = ["일", "월", "화", "수", "목", "금", "토"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dow = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
/** "1/19 Tue" · "1/19 (화)" for a YYYY-MM-DD day: a list entry, a verification row */
export const dayText = (s) => { const [, m, d] = s.split("-").map(Number); return LANG === "ko" ? `${m}/${d} (${DOW_KO[dow(s)]})` : `${m}/${d} ${DOW_EN[dow(s)]}`; };
/** "Tue, Jan 19" · "1월 19일 (화)": the line above a day's messages */
export const dLong = (s) => { const [, m, d] = s.split("-").map(Number); return LANG === "ko" ? `${m}월 ${d}일 (${DOW_KO[dow(s)]})` : `${DOW_EN[dow(s)]}, ${MON[m - 1]} ${d}`; };
/** The day ("YYYY-MM-DD") and the 24-hour clock ("15:42") of a moment in one time zone. */
export function clockOf(timeZone) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const h = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return { dayOf: (iso) => f.format(new Date(iso)), hmOf: (iso) => h.format(new Date(iso)) };
}
