// The rules of the calendar that need no page: where the end of an event goes when its start moves, the links in an event, the
// day that a to-do names, the next event. calendar.js uses them, tools/test-calendar.mjs tries them out.
import { addDays, diffDays, mins, pad2 } from "./cal-util.js";

const DAY1 = "1970-01-01";
const abs = (d, hm) => diffDays(DAY1, d) * 1440 + mins(hm);

/**
 * The start of an event was changed: where its end goes. was: { allDay, start, end, startTime, endTime } before the change.
 * The end moves along, so the event keeps its length, also over midnight. An end that was set by hand ({ date, time }: which of
 * the two) stays where it is as long as it comes after the new start; a new day takes along an end of which only the time was set.
 */
export function endAfter(was, start, startTime, hand = {}) {
  if (was.allDay) {
    if (hand.date && was.end >= start) return { end: was.end, endTime: was.endTime };
    return { end: addDays(start, Math.max(0, diffDays(was.start, was.end))), endTime: was.endTime };
  }
  const a = abs(start, startTime), z = abs(was.end, was.endTime);
  if ((hand.date || (hand.time && start === was.start)) && z > a) return { end: was.end, endTime: was.endTime };
  const len = z - abs(was.start, was.startTime), end = a + (len > 0 ? len : 60);
  return { end: addDays(DAY1, Math.floor(end / 1440)), endTime: `${pad2(Math.floor((end % 1440) / 60))}:${pad2(end % 60)}` };
}

// a link ends at a space, and also at a Korean letter ("…/j/123에서") and at East Asian punctuation
const LINK = /https:\/\/[^\s<>"`\\\u1100-\u11ff\u3000-\u303f\u3130-\u318f\uac00-\ud7a3\uff00-\uffef]+/gi;
const PAIR = { ")": "(", "]": "[", "}": "{" };
const count = (s, c) => s.split(c).length - 1;
/** The https links in what was written, each once, at most six: [{ href, label }]. label: the site and the path, no query. */
export function linksIn(...texts) {
  const found = new Map();
  for (let [s] of texts.join("\n").matchAll(LINK)) {
    // a full stop, a comma or a closing bracket after it belongs to the sentence, unless the link opened that bracket itself
    while (/[.,;:!?'’”»…*_~|)\]}]$/.test(s) && !(PAIR[s.at(-1)] && count(s, PAIR[s.at(-1)]) >= count(s, s.at(-1)))) s = s.slice(0, -1);
    let u = null;
    try { u = new URL(s); } catch (e) { continue; }
    if (u.protocol !== "https:" || u.username || !u.hostname.includes(".")) continue; // an address with a name before the "@" is not what it looks like
    let path = u.pathname;
    try { path = decodeURI(path); } catch (e) { /* as it is */ }
    if (!found.has(u.href)) found.set(u.href, { href: u.href, label: u.hostname.replace(/^www\./, "") + path.replace(/\/$/, "") });
  }
  return [...found.values()].slice(0, 6);
}

const real = (y, m, d) => { const x = new Date(Date.UTC(y, m - 1, d)); return x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? x.toISOString().slice(0, 10) : ""; };
const EN = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const DUE = [
  "(20\\d\\d)[-./](\\d\\d?)[-./](\\d\\d?)", // 2026-12-26
  "(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat)[a-z]*\\.?,?\\s+(\\d\\d?)[-/](\\d\\d?)", // Sat 12-26
  "(\\d\\d?)[-/](\\d\\d?)\\s*\\((?:일|월|화|수|목|금|토)\\)", // 12/26 (토)
  "(\\d\\d)[-/](\\d\\d)", // 12-26
  "(\\d\\d?)월\\s*(\\d\\d?)일", // 12월 26일
  `(${EN.join("|")})[a-z]*\\.?\\s+(\\d\\d?)`, // Dec 26
].map((p) => `(?:${p})`).join("|");
const NOT_A_DAY = "(?![\\w./-]*\\d)(?![_-]\\w)(?!\\s*(?:nm|um|µm|mm|cm|mV|V|K|h|%|°C|layers?|papers?|pages?|편|층|장|개|명|시간|분)(?![a-z]))";
/**
 * The day that a to-do names in its words, or "": "by Sat 12-26", "12/26 (토)까지", "12월 26일", "Dec 26", "2026-12-26". from: the
 * first day of the week whose log it stands in. A pair of numbers that falls before that, or more than ten weeks after it, is
 * no date ("10-12 papers"). The first one counts.
 */
export function dueIn(text, from) {
  for (const m of String(text).matchAll(new RegExp(`(?<![\\w./-])(?:${DUE})${NOT_A_DAY}`, "g"))) {
    const [y, a, b] = m[1] ? [+m[1], m[2], m[3]] : [0, ...m.slice(4).filter((x) => x !== undefined)];
    const mon = EN.indexOf(a) + 1 || +a;
    for (const year of y ? [y] : [+from.slice(0, 4), +from.slice(0, 4) + 1]) {
      const day = real(year, mon, +b);
      if (day && day >= from && day <= addDays(from, 70)) return day;
    }
  }
  return "";
}

/** The next event within a week, or null. now: "HH:MM". One that has begun is not next; what lasts all of today comes after the
 *  hours of today, any other day begins with its first hour. */
export function nextOf(events, today, now) {
  const key = (e) => `${e.start} ${e.allDay || !e.startTime ? "99" : e.startTime}`;
  return events.filter((e) => e.start >= today && e.start <= addDays(today, 7) && (e.allDay || !e.startTime || key(e) > `${today} ${now}`)).sort((a, b) => key(a).localeCompare(key(b)))[0] || null;
}
