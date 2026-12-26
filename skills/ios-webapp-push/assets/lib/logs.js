// The weekly logs (skill weekly-research-log), read on the server: which members' logs are still empty on the evening their week
// closes. build_records.py puts the logs in /data/records.json, which the functions read with env.ASSETS (lib/site.js). A week
// closes after 24:00 of its last day (week.end) in the team's zone, so at LOG_HOUR that day each member whose log is still
// empty gets one push. List it in lib/due.js:
//   import { logReminders } from "./logs.js";
//   const TOOLS = { logs: logReminders };
// An item of kind "log" (lib/push.js): it follows the device's "Weekly log" switch, once per device and week, and is not sent
// after that midnight. Tests: tests/test-push.mjs, section "Weekly log".
import { siteFile, team } from "./site.js";
import { zonedISO, TZ } from "./gcal.js";

export const LOG_HOUR = 21; // 21:00 on the last day of the week, in the team's zone

// The same rule as isBlank() in weekly-research-log's site/js/md.js (keep the two the same): only the template's headings,
// empty bullets, "Label:" lines, empty tables, comments and quotes → nothing written yet.
export function blank(src) {
  return !String(src || "").split("\n").some((l) => {
    const s = l.trim();
    if (!s) return false;
    if (/^#{1,6}\s/.test(s)) return false;
    if (/^[-*+]\s*(\[[ xX]?\])?\s*$/.test(s)) return false;
    if (/^[-*+]\s*[^:：]{1,20}[:：]\s*$/.test(s)) return false;
    if (/^\|[\s|:-]*\|?$/.test(s)) return false;
    if (/^\|[^|]*\|(\s*\|)*\s*$/.test(s)) return false;
    if (/^<!--.*-->$/.test(s)) return false;
    if (/^>\s/.test(s)) return false;
    return true;
  });
}

const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const ymd = (ms) => DAY.format(ms); // the day in the team's zone, YYYY-MM-DD
const nextDay = (d) => new Date(Date.parse(d + "T12:00:00Z") + 86400e3).toISOString().slice(0, 10);

/** The week that closes tonight, when it is LOG_HOUR:00–24:00 of its last day → { week, from, until }, else null. */
export function closingWeek(records, now) {
  const today = ymd(now);
  const week = ((records && records.weeks) || []).find((w) => w.end === today);
  if (!week) return null;
  const from = Date.parse(zonedISO(week.end, String(LOG_HOUR).padStart(2, "0") + ":00"));
  const until = Date.parse(zonedISO(nextDay(week.end)));
  return now >= from && now < until ? { week, from, until } : null;
}

/** The members (ids from team.json) whose log of that week is missing or still the template. */
export const emptyLogs = (week, members) => members.filter((m) => blank(((week.people || {})[m] || {}).md));

/** For lib/due.js: one item for the members whose log of the week closing tonight is still empty, or none. */
export async function logReminders(env, now = Date.now()) {
  const close = closingWeek(await siteFile(env, "/data/records.json"), now);
  if (!close) return [];
  const to = emptyLogs(close.week, (await team(env)).members.map((m) => m.id));
  if (!to.length) return [];
  const no = close.week.no;
  return [{
    key: "log:" + close.week.dir, kind: "log", to, by: "",
    title: { en: `Week ${no} log`, ko: `${no}주차 일지` },
    body: { en: "Your log for this week is still empty. The week closes at midnight.", ko: "이번 주 일지가 아직 비어 있습니다. 오늘 자정에 마감됩니다." },
    url: `/#records/${no}`, tag: `log-${no}`, expires: close.until,
  }];
}
