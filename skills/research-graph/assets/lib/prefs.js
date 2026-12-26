// What a member chose and wants to find again on every device (functions/api/prefs.js, site/js/prefs.js): one row per member and
// choice in the table member_prefs of the database bound as DB (cloudflare-free-plan's lib/store.js makes it on first use).
//   map   { by, lay }   how the research graph looks: colour by topic | year | links | ours (status), and the layout of the earlier
//                       flat view, flat | radial (js/graph.js, look())
// The first site kept more here (light or dark for a browser without a choice of its own, what was read in Catch up, the chapters of
// the site guide). Add a choice of your own to CHOICES: a function that takes what was sent, and the one kept so far, and gives back
// what is kept, or null to refuse it. Nothing that is not in CHOICES is ever written.
import { store } from "./store.js";

const CHOICES = { // the choice, the one kept so far → the choice as it is kept, or null
  map: (v) => {
    const is = (x, l) => (l.includes(x) ? x : l[0]);
    return v && typeof v === "object" && !Array.isArray(v) ? { by: is(v.by, ["topic", "year", "links", "ours"]), lay: is(v.lay, ["flat", "radial"]) } : null;
  },
};
const OLD = []; // choices that need the one kept so far (a list that only grows, say)

const db = store(["CREATE TABLE IF NOT EXISTS member_prefs (member TEXT NOT NULL, what TEXT NOT NULL, value TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (member, what)) WITHOUT ROWID"]);

/** { map, … }: only what the member has chosen. */
export async function prefsFor(env, member) {
  const { results } = await (await db(env)).prepare("SELECT what, value FROM member_prefs WHERE member = ?").bind(member).all();
  return Object.fromEntries(results.filter((r) => Object.hasOwn(CHOICES, r.what)).map((r) => [r.what, JSON.parse(r.value)]));
}

/** Keep one or more choices → what was kept, or null when nothing in it is a choice. An unchanged one is not written again. */
export async function keepPrefs(env, member, body, now = Date.now()) {
  const sent = Object.entries(body && typeof body === "object" ? body : {}).filter(([k]) => Object.hasOwn(CHOICES, k)), had = sent.some(([k]) => OLD.includes(k)) ? await prefsFor(env, member) : {};
  const list = sent.map(([k, v]) => [k, CHOICES[k](v, had[k])]).filter(([, v]) => v !== null);
  if (!list.length) return null;
  const d = await db(env);
  await d.batch(list.map(([k, v]) => d.prepare("INSERT INTO member_prefs (member, what, value, at) VALUES (?, ?, ?, ?) ON CONFLICT (member, what) DO UPDATE SET value = excluded.value, at = excluded.at WHERE value <> excluded.value").bind(member, k, JSON.stringify(v), now)));
  return Object.fromEntries(list);
}
