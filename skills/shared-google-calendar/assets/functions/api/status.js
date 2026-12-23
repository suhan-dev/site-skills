// GET /api/status — the Google Calendar connection (the card under "Upcoming", the sync note and the banner)
//   { configured, now }                                         variables missing: the page shows the preview
//   { configured, ok: true, calendarName, calendarId, timeZone, serviceAccount, seed? }
//   { configured, ok: false, error, code }                      connected but failing: the page says why
// The page asks for it side by side with the events, so nothing that is slow here holds up the calendar. It is also where
// the official schedule goes in by itself (lib/seed.js autoSeed): when that has just happened, the answer carries "seed"
// and the page reads the events once more.
import { json, configured, serviceAccount, gcal, calPath } from "../../lib/gcal.js";
import { autoSeed } from "../../lib/seed.js";

export async function onRequestGet({ env }) {
  const out = { configured: configured(env), now: Date.now() };
  if (!out.configured) return json(out);
  try {
    out.serviceAccount = serviceAccount(env).client_email;
    out.calendarId = env.GOOGLE_CALENDAR_ID;
    const [c, seed] = await Promise.all([
      gcal(env, calPath(env)),
      autoSeed(env).catch((e) => { console.warn("seed", e && e.message); return null; }), // the calendar works without it
    ]);
    out.calendarName = c.summary || "";
    out.timeZone = c.timeZone || "";
    out.ok = true;
    if (seed) out.seed = seed;
  } catch (e) {
    out.ok = false;
    out.error = e.message;
    out.code = e.code || "";
  }
  return json(out);
}
