// The Runs page (site/js/runs.js), for signed-in members.
//   GET    /api/runs               → { items: [list entry] }, the newest first
//   GET    /api/runs?id=A&id=B     → { runs: [record] }, up to four
//   DELETE /api/runs?id=A          → { deleted: A }   one's own
// An upload key opens none of this: it only adds (functions/api/run.js).
import { memberApi, refuse } from "../../lib/api.js";
import { listRuns, getRuns, removeRun } from "../../lib/runs.js";

const ids = (url) => url.searchParams.getAll("id").filter((x) => /^[\w.-]{1,120}$/.test(x));
export const onRequest = memberApi({
  GET: async ({ env, url }) => {
    const l = ids(url);
    if (!url.searchParams.has("id")) return { items: await listRuns(env) };
    return new Response(`{"runs":${await getRuns(env, l)}}`, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
  },
  DELETE: async ({ env, url, me }) => {
    const l = ids(url);
    if (l.length !== 1 || !(await removeRun(env, me, l[0]))) throw refuse(404, "none", "No such run of yours.");
    return { deleted: l[0] };
  },
});
