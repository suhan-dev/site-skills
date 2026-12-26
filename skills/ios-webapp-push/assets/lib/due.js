// What has come due in the team's own tools, for the minute tick (lib/push.js). Nothing, until a tool is listed here.
//
// Each tool only reads (D1, the site's own files), stays cheap on an ordinary minute, and may give the same item again as long as
// it is true: a device gets it once per key. A tool that fails is left out of this minute with a warning, so the others still go
// out. The shape of an item: lib/push.js, "the team's own news".
//
//   With group-poll:
//   import { memberIds } from "./site.js";
//   import * as polls from "./polls.js";
//   const TOOLS = { polls: async (env, now) => polls.reminders(await polls.open(env, now), await memberIds(env), now) };
//
//   With weekly-research-log (the "Weekly log" reminder on the evening a week closes, lib/logs.js of this skill):
//   import { logReminders } from "./logs.js";
//   const TOOLS = { logs: logReminders };
//
//   Both: const TOOLS = { polls: …, logs: logReminders };
const TOOLS = {};

export async function dueNews(env, now = Date.now()) {
  const out = [];
  for (const [name, due] of Object.entries(TOOLS)) {
    try { out.push(...(await due(env, now))); } catch (e) { console.warn("due " + name, e && e.message); }
  }
  return out;
}
