// GET  /api/seed  the official schedule (also the striped preview before Google Calendar is connected)
// POST /api/seed  put it into the shared calendar now, and bring back the official events that were deleted. The site does
//   the first half by itself (lib/seed.js autoSeed), so no page has a button for this; it stays for a deliberate restore:
//     fetch("/api/seed", { method: "POST" })   in the console of a signed-in page
//   Answer: { added, restored, kept, skipped, left }
import { json, fail, requireConfigured } from "../../lib/gcal.js";
import { seedEvents, seedPlain, applySeed } from "../../lib/seed.js";
import { whoFrom } from "./events/index.js";

export async function onRequestGet() {
  return json({ events: seedEvents().map(seedPlain) });
}

export async function onRequestPost({ request, env, data }) {
  try {
    requireConfigured(env);
    const b = await request.json().catch(() => ({}));
    return json(await applySeed(env, { restore: true, who: whoFrom(data, b || {}) || "" }));
  } catch (e) {
    return fail(e);
  }
}
