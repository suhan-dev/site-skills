// Days (YYYY-MM-DD) and minutes after midnight in the team's zone (TZ in lib/gcal.js, shared-google-calendar), for what the
// server words or sends by the clock. A day with a change to summer time is an hour shorter or longer, and still comes out right.
import { TZ, addDays, zonedISO } from "./gcal.js";

export { addDays };
export const HOUR = 3600e3;
export const isDay = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z")) && addDays(s, 0) === s;
export const daysFrom = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / (24 * HOUR));

const pad = (n) => String(n).padStart(2, "0");
/** 600 → "10:00" */
export const hm = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

const zone = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
/** A moment → { day, min } on the team's clock. */
export function clockAt(ms) {
  const p = Object.fromEntries(zone.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
}
/** A day and minutes after its midnight → epoch ms (1440 is the next midnight, -240 the evening before at 20:00). */
export function at(day, min = 0) {
  const d = Math.floor(min / 1440);
  return Date.parse(zonedISO(addDays(day, d), hm(min - d * 1440)));
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** A day as a notification says it: { en: "Dec 28", ko: "12월 28일" }. */
export function dayWords(s) {
  const [, m, d] = s.split("-").map(Number);
  return { en: `${MON[m - 1]} ${d}`, ko: `${m}월 ${d}일` };
}
