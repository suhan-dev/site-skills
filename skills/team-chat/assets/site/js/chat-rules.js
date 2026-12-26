// The team chat's small decisions, without the page, so that tools/test-chat.mjs can try each of them (js/chat.js uses them).

const POLL_OPEN = 4000, POLL_SHUT = 45000, POLL_OFF = 300000; // how often to ask for news: chat open, closed, no chat on the server
const LINE_OPEN = 60000, LINE_SHUT = 300000; // while the live line is up what is new comes by itself; asking is only a safety net
const RETRY = [5000, 10000, 30000]; // no answer: again after these, then no faster than every 30 s (open) or 5 minutes (closed)

// An address ends at a space, a quote mark, a Korean letter ("…/c에서") or a full-width or typographic mark
const ADDRESS = /https?:\/\/[^\s<>"'`\u00b7\u1100-\u11ff\u2018-\u201f\u2026\u3000-\u303f\u3130-\u318f\uac00-\ud7af\uff00-\uff60]+/gi;
const many = (s, c) => s.split(c).length;
/** The words of a message, cut at its addresses → [{ text, url }], url "" for plain words. What closes a sentence or a bracket
 * right after an address is not part of it, unless the bracket was opened inside the address. */
export function pieces(text) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(ADDRESS)) {
    let url = m[0], c;
    while ((c = url.at(-1)) && (".,;:!?".includes(c) || (c === ")" && many(url, ")") > many(url, "(")) || (c === "]" && many(url, "]") > many(url, "[")) || (c === "}" && many(url, "}") > many(url, "{")))) url = url.slice(0, -1);
    try { if (!new URL(url).hostname) continue; } catch (e) { continue; } // "https://" and nothing after it
    if (m.index > last) out.push({ text: text.slice(last, m.index), url: "" });
    out.push({ text: url, url });
    last = m.index + url.length;
  }
  if (last < text.length) out.push({ text: text.slice(last), url: "" });
  return out;
}

const plain = (s) => s.normalize("NFC").toLowerCase();
/** Do all the words of `find` stand in s, in any order? (the search over the loaded messages) */
export const holds = (s, find) => { const t = plain(s); return plain(find).split(/\s+/).every((w) => t.includes(w)); };

/** Did the server say that it has no chat (no database, or no such address)? Anything else is a hiccup that passes. */
export const noChat = (e) => e.code === "db" || e.status === 404;

/**
 * How long until the next look for new messages. down: "" · "off" (the server has no chat) · "net" (no answer, `tries` times
 * in a row): soon again at first, and then no faster than every 30 s in an open chat and every 5 minutes in a closed one.
 * live: the live line is up (js/chat-live.js), so a look is only the safety net.
 */
export function nextLook(down, tries, open, live = false) {
  if (down === "net") return RETRY[tries - 1] || (open ? RETRY[RETRY.length - 1] : POLL_OFF);
  if (down) return POLL_OFF;
  if (live) return open ? LINE_OPEN : LINE_SHUT;
  return open ? POLL_OPEN : POLL_SHUT;
}

/** Others' messages that are not read yet. seen: read up to this id; also: read beyond it, one by one. */
export const unreadOf = (msgs, me, seen, also) => msgs.filter((m) => m.id > seen && m.member !== me && !also.has(m.id));

/**
 * Only what was listed is read. "This page" lists a few messages out of the middle: those go to `also`, and `seen` stops
 * before the first message of someone else that was not listed, so that one stays unread. → { seen, also }
 */
export function readTo(msgs, me, seen, also, listed) {
  const more = new Set([...also].filter((id) => id > seen));
  let on = true;
  for (const m of msgs) { // oldest first
    if (m.id <= seen) continue;
    const read = m.member === me || listed.has(m.id) || more.has(m.id);
    if (on && read) { seen = m.id; more.delete(m.id); } else if (read) { if (m.member !== me) more.add(m.id); } else on = false;
  }
  return { seen, also: more };
}
