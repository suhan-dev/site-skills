// A run record, sent by the code that ran it (tools/run_record.py).
//   POST /api/run           Authorization: Bearer <upload key for simulation runs>   <record>   → { id, same }
//   POST /api/run?check=1   the same, but nothing is stored                                     → { ok: true }
// The gate (lib/upload-gate.js of ai-log, called in functions/_middleware.js) names the key's member as context.data.upload.
// The key can only add.
import { json } from "../../lib/api.js";
import { MAX, readRun, saveRun } from "../../lib/runs.js";

const WHY = {
  exists: [409, "A run with this id is there already, with other content. A record does not change: give the corrected run a new id."],
  gone: [410, "A run with this id was deleted. Use a new id."],
  limit: [429, "The site has written enough for today. Send it again after 00:00 UTC."],
  full: [409, `More than ${MAX.runs} runs. Delete old ones on the site.`],
};
export async function onRequestPost({ request, env, data }) {
  const member = data && data.upload;
  if (!member) return json({ error: "auth", message: "No upload key." }, 401);
  if (Number(request.headers.get("Content-Length")) > 4 * MAX.chars) return json({ error: "size", message: `Longer than ${MAX.chars} characters.` }, 413);
  try {
    const r = readRun(await request.text(), member);
    if (r.error) return json({ error: "record", message: r.error }, 400);
    if (new URL(request.url).searchParams.get("check")) return json({ ok: true });
    const s = await saveRun(env, r.run);
    return s.error ? json({ error: s.error, message: WHY[s.error][1] }, WHY[s.error][0]) : json(s);
  } catch (e) {
    console.warn("run", e && e.message);
    return json({ error: "server", message: "The database didn't answer. Try again." }, 500);
  }
}
