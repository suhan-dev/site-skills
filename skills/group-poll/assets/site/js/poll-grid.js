// The arithmetic of a "Find a time" poll (polls.js draws it, tools/test-polls.mjs tests it). Nothing of the page is in here.
// A poll covers the days from … to and the minutes t0 … t1 of each day in slots of `step` minutes. A member's marks are one
// string of 0s and 1s: day after day, `rows` slots a day (the same string lib/polls.js keeps), or NONE: no time works.
import { addDays, diffDays } from "./cal-util.js";

export const NONE = "none";
export const rows = (p) => (p.t1 - p.t0) / p.step;
export const dayCount = (p) => diffDays(p.from, p.to) + 1;
export const dayAt = (p, d) => addDays(p.from, d);
export const blank = (p) => "0".repeat(dayCount(p) * rows(p));
export const minAt = (p, s) => p.t0 + s * p.step;

/** The days in sevens, as they are shown: [[0 … 6], [7 …]]. */
export function pages(p) {
  const n = dayCount(p), out = [];
  for (let d = 0; d < n; d += 7) out.push(Array.from({ length: Math.min(7, n - d) }, (_, i) => d + i));
  return out;
}

/** marks with every slot of the rectangle between two corners { d, s } turned on or off. */
export function paint(p, marks, a, b, on) {
  const R = rows(p), out = [...marks], v = on ? "1" : "0";
  for (let d = Math.min(a.d, b.d); d <= Math.max(a.d, b.d); d++) {
    for (let s = Math.min(a.s, b.s); s <= Math.max(a.s, b.s); s++) out[d * R + s] = v;
  }
  return out.join("");
}
/** A press on a day's name: the whole day on, or off when it was all on. */
export function wholeDay(p, marks, d) {
  const R = rows(p), all = !marks.slice(d * R, (d + 1) * R).includes("0");
  return paint(p, marks, { d, s: 0 }, { d, s: R - 1 }, !all);
}

/** Who can make every slot from s0 to s1 (both included) of day d: ids, in the order of `ids`. */
export function free(p, votes, ids, d, s0, s1 = s0) {
  const R = rows(p);
  return ids.filter((m) => votes[m] && votes[m] !== NONE && !votes[m].slice(d * R + s0, d * R + s1 + 1).includes("0"));
}
/** Who has said that no time works. */
export const never = (votes, ids) => ids.filter((m) => votes[m] === NONE);

/** The time a press or a drag in one day's column asks for, as slots { d, s0, s1 }: a press means one hour. */
export function span(p, a, b = a) {
  const last = rows(p) - 1;
  if (a.s === b.s) {
    const len = Math.max(1, Math.round(60 / p.step)), s0 = Math.max(0, Math.min(a.s, last - len + 1));
    return { d: a.d, s0, s1: Math.min(last, s0 + len - 1) };
  }
  return { d: a.d, s0: Math.min(a.s, b.s), s1: Math.max(a.s, b.s) };
}
export const pickOf = (p, r) => ({ day: dayAt(p, r.d), t0: minAt(p, r.s0), t1: minAt(p, r.s1 + 1) });

const pad2 = (n) => String(n).padStart(2, "0");
export const hm = (min) => `${pad2(Math.floor(min / 60))}:${pad2(min % 60)}`;

/** How many of ids have answered. */
export const answered = (p, ids) => ids.filter((m) => m in p.votes).length;
