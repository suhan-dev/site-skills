// The line somebody is reading, and the way back to it. No page here (the first half is arithmetic, the second a small record
// in the browser's storage), so tools/test-catchup.mjs can test it.
//
// A line is kept as { h, b, n, f }: the h-th heading of the text (0: before the first), the b-th of the n blocks of that
// section, and how far into the block. Not as pixels: a language, a font size, a window or a picture that arrives late moves
// every line, and the same place is found again all the same. In the same window it is the same pixel.

/** blocks: [{ y, head }] of a text from top to bottom, end: its lower edge, line: the height that is asked for.
    → the place, or null above the text (that is its beginning). */
export function placeOf(blocks, end, line) {
  const i = blocks.findLastIndex((x) => x.y <= line);
  if (i < 0) return null;
  const start = blocks.slice(0, i + 1).findLastIndex((x) => x.head), from = Math.max(0, start);
  const next = blocks.findIndex((x, k) => k > i && x.head), to = next < 0 ? blocks.length : next;
  const low = i + 1 < blocks.length ? blocks[i + 1].y : end;
  return { h: blocks.slice(0, i + 1).filter((x) => x.head).length, b: i - from, n: to - from, f: Math.min(1, (line - blocks[i].y) / Math.max(1, low - blocks[i].y)) };
}

/** The height of a place in a text. In the other language a section may have another number of blocks: then as far into it. */
export function heightOf(blocks, end, p) {
  if (!blocks.length || !p) return 0;
  const heads = blocks.flatMap((x, i) => (x.head ? [i] : [])), h = Math.min(p.h, heads.length);
  const from = h ? heads[h - 1] : 0, to = h < heads.length ? heads[h] : blocks.length, n = Math.max(1, to - from);
  let at = from + p.b, f = p.f;
  if (n !== p.n) { const x = Math.min(n - 1e-6, ((p.b + p.f) / Math.max(1, p.n)) * n); at = from + Math.floor(x); f = x - Math.floor(x); }
  at = Math.min(at, blocks.length - 1);
  const low = at + 1 < blocks.length ? blocks[at + 1].y : end;
  return blocks[at].y + f * (low - blocks[at].y);
}

/**
 * Where the reader is: the item the guide stands at, its line, and the lines of the other texts that were open last. Kept in
 * this browser for each member, so a reload changes nothing. The server gets the item and the heading (ticks.js move()).
 *   trail.item, trail.open       the item, and whether the guide is there
 *   trail.go(id, from)           the guide goes to an item: opened by hand, or "Read, next". from: a line to begin at
 *   trail.route(hash, id)        another address is shown; id: the item whose own text it is, or "" for a report, a link, a page
 *   trail.at(place, head)        the reader has come to this line of what is shown, under this heading
 *   trail.take(id, head)         another device has read on: from here on it is that item, at that heading, the line unknown
 *   trail.line                   the line at which what is shown now opens, or null for its beginning
 *   trail.away                   the item's text has been left: the guide's main button is the way back
 *   trail.forget(hash)           a link was pressed: that text opens at its beginning, or at the heading the link names. Without
 *                                it (the browser's own Back) it opens where it was left
 * A link never moves the guide: only an item's own address does, and links in a text never have one (catchup-text.js).
 */
const OTHERS = 6;
export function createTrail({ member, storage = globalThis.localStorage }) {
  const KEY = `catchup_place:${member}`;
  let r = { item: "", open: false, place: null, head: "", others: [] }; // others: [[hash, place]], the last one last
  let here = "", own = false;
  try { r = { ...r, ...JSON.parse(storage.getItem(KEY)) }; } catch (e) { /* the first time, or no storage */ }
  const save = (x) => { r = { ...r, ...x }; try { storage.setItem(KEY, JSON.stringify(r)); } catch (e) { /* for this visit only */ } };
  const but = (hash) => r.others.filter((x) => x[0] !== hash);
  return {
    get item() { return r.item; },
    get open() { return r.open; },
    get place() { return r.place; },
    get head() { return r.head; },
    get away() { return !own; },
    get line() { return own ? r.place : (r.others.find((x) => x[0] === here) || [])[1] || null; },
    go(id, from) { save({ item: id, open: true, ...(id === r.item && (from === undefined || from === r.place) ? {} : { place: from || null, head: "" }) }); },
    route(hash, id = "") {
      here = hash;
      own = !!id && (id === r.item || r.open);
      if (own && id !== r.item) save({ item: id, place: null, head: "" });
    },
    at(place, head = "") {
      if (own) save({ place, head });
      else save({ others: [...but(here), [here, place]].slice(-OTHERS) });
    },
    take(id, head) { save({ item: id, place: head ? { head } : null, head }); },
    forget(hash) { save({ others: but(hash) }); },
    close() { save({ open: false }); },
  };
}
