// What the server does not have yet of a member's answers to polls (polls.js). It stays in this browser, so a weak signal, a closed
// window or a closed app loses nothing.
//   { me, list: [{ id, slots, at } | { id, lost: true }], marks: { poll id: slots } }
// list: answers that were given ("Save"): polls.js sends them again when the connection is back, at the next opening of the site
//   and every time the polls are loaded. One line per poll: a newer answer takes the place of one that still waits. at: when it
//   was given (ms). lost: the poll had ended by then, so the answer was dropped; the line stays until the member has opened the
//   poll and read so.
// marks: marked on the grid and not saved yet. They only wait for the member.
// me: the member it belongs to. Nobody else ever gets anything out of it. It goes at sign-out, but not when only the session has
//   ended (cal-util.js UNSENT, forgetKept).
import { getPref, setPref, UNSENT } from "./cal-util.js";

const KEY = UNSENT + "_polls";
let mem = ""; // a browser that keeps nothing: for as long as the page is open

// read from the storage every time: another tab may have saved something meanwhile
function read(me) {
  try { const o = JSON.parse(mem || getPref(KEY)); if (o && me && o.me === me && Array.isArray(o.list)) return { list: o.list, marks: o.marks || {} }; } catch (e) { /* not ours */ }
  return { list: [], marks: {} };
}
function write(me, { list, marks }) {
  const v = list.length || Object.keys(marks).length ? JSON.stringify({ me, list, marks }) : "";
  setPref(KEY, v);
  mem = getPref(KEY) === v ? "" : v;
}

export const all = (me) => read(me).list;
export const of = (me, id) => all(me).find((e) => e.id === id) || null;
export function put(me, e) {
  if (!me) return;
  const o = read(me);
  write(me, { ...o, list: [...o.list.filter((x) => x.id !== e.id), e] });
}
// at: only that answer goes; one that was given meanwhile stays
function swap(me, id, at, by) {
  const o = read(me), e = o.list.find((x) => x.id === id);
  if (e && (at === undefined || e.at === at)) write(me, { ...o, list: o.list.flatMap((x) => (x === e ? by : [x])) });
}
export const take = (me, id, at) => swap(me, id, at, []);
export const lose = (me, id, at) => swap(me, id, at, [{ id, lost: true }]);

/** The marks that are not saved: { poll id: slots }. */
export const marks = (me) => read(me).marks;
/** slots: "" when there is nothing left to save. */
export function mark(me, id, slots) {
  if (!me) return;
  const o = read(me), { [id]: was = "", ...others } = o.marks;
  if (was !== slots) write(me, { ...o, marks: slots ? { ...others, [id]: slots } : others });
}
