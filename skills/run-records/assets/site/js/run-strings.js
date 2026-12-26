// The words of the Runs page in both languages, added to the design system's tables (i18n.js). The names of the metrics are the
// project's: run-rules.js. The name of the tab is "rp.runs" (report-strings.js of team-reports). Titles, conditions and tables are the
// record's own words and stay as they were sent.
import { D } from "./i18n.js";

Object.assign(D.en, {
  "rn.any": "All", "rn.empty": "No runs match.", "rn.fail": "The database didn't answer. Try again.", "rn.gone": "This run is not there.", "rn.all": "All runs", "rn.check": "Method check", "rn.result": "Result",
  "rn.checkNote": "Assumed values. This run tests the method and predicts nothing.", "rn.tick": "Compare {title}", "rn.one": "Pick one more run to compare.", "rn.some": "{n} runs picked", "rn.compare": "Compare", "rn.clear": "Clear",
  "rn.h": "{n} runs side by side", "rn.metrics": "Results", "rn.cond": "Simulation conditions", "rn.diff": "What differs", "rn.nodiff": "The conditions are the same.", "rn.same": "The same in all runs ({n})", "rn.files": "Files",
  "rn.copy": "Copy command", "rn.copied": "Copied", "rn.note": "Note", "rn.base": "Compare with its baseline", "rn.del": "Delete", "rn.sure": "Delete for everyone?", "rn.limit": "limit",
  "rn.on": "On", "rn.off": "Off", "rn.seed": "Seed", "rn.gen": "Generator", "rn.split": "Split", "rn.none": "none", "rn.r.script": "Script", "rn.r.command": "Command", "rn.r.commit": "Commit", "rn.r.versions": "Versions", "rn.r.hardware": "Hardware", "rn.r.seconds": "Run time",
  "rn.p.sym": "Symbol", "rn.p.mean": "Meaning", "rn.p.val": "Value", "rn.p.unit": "Unit", "rn.p.src": "Source or assumption",
  "rn.c.purpose": "Purpose", "rn.c.target": "Target", "rn.c.model": "Model", "rn.c.parameters": "Parameters", "rn.c.operation": "Operation", "rn.c.environment": "Environment", "rn.c.numerics": "Numerics", "rn.c.random": "Random numbers", "rn.c.run": "The run", "rn.c.repeat": "Repeat check", "rn.c.limits": "Baseline and limits",
  "ai.kind.sim": "Simulation runs",
});
Object.assign(D.ko, {
  "rn.any": "전체", "rn.empty": "맞는 기록이 없습니다.", "rn.fail": "데이터베이스가 응답하지 않았습니다. 다시 시도하세요.", "rn.gone": "없는 기록입니다.", "rn.all": "모든 실행 기록", "rn.check": "방법 확인용", "rn.result": "결과",
  "rn.checkNote": "가정한 값을 썼습니다. 방법을 시험한 것이고 예측이 아닙니다.", "rn.tick": "{title} 비교에 넣기", "rn.one": "비교할 기록을 하나 더 고르세요.", "rn.some": "{n}개 선택", "rn.compare": "비교", "rn.clear": "선택 해제",
  "rn.h": "실행 기록 {n}개 비교", "rn.metrics": "결과", "rn.cond": "시뮬레이션 조건", "rn.diff": "다른 조건", "rn.nodiff": "조건이 모두 같습니다.", "rn.same": "모두 같은 조건 ({n})", "rn.files": "파일",
  "rn.copy": "명령 복사", "rn.copied": "복사됨", "rn.note": "노트", "rn.base": "기준 기록과 비교", "rn.del": "삭제", "rn.sure": "모두에게서 삭제할까요?", "rn.limit": "한계",
  "rn.on": "켬", "rn.off": "끔", "rn.seed": "시드", "rn.gen": "생성기", "rn.split": "나누는 방법", "rn.none": "없음", "rn.r.script": "스크립트", "rn.r.command": "명령", "rn.r.commit": "커밋", "rn.r.versions": "버전", "rn.r.hardware": "하드웨어", "rn.r.seconds": "실행 시간",
  "rn.p.sym": "기호", "rn.p.mean": "뜻", "rn.p.val": "값", "rn.p.unit": "단위", "rn.p.src": "출처 또는 가정",
  "rn.c.purpose": "목적", "rn.c.target": "대상", "rn.c.model": "모델", "rn.c.parameters": "파라미터", "rn.c.operation": "동작 조건", "rn.c.environment": "환경", "rn.c.numerics": "수치 설정", "rn.c.random": "난수", "rn.c.run": "실행", "rn.c.repeat": "반복 확인", "rn.c.limits": "비교 기준과 한계",
  "ai.kind.sim": "시뮬레이션 기록",
});
