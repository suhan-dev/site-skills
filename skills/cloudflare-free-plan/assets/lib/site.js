// The deployed site's own files (/data/*.json, written by build.py) for the functions:
//   await siteFile(env, "/data/team.json")   → the parsed JSON, or null when there is none
// What only changes with a deploy belongs in such a file and not in the database: static files cost no request and no row.
// Kept for five minutes per isolate; a deploy starts new isolates, so what it changed is there at once.
const SITE = "{{SITE_ORIGIN}}"; // only the path counts for env.ASSETS, but it has to be a whole address
const KEEP = 5 * 60_000;
const kept = new Map(); // path → { assets, at, value }

export async function siteFile(env, path) {
  const k = kept.get(path);
  if (k && k.assets === env.ASSETS && Date.now() - k.at < KEEP) return k.value;
  let value = null;
  try {
    const r = env.ASSETS ? await env.ASSETS.fetch(new Request(SITE + path)) : null;
    if (r && r.ok) value = await r.json();
  } catch (e) { /* no such file */ }
  if (value) kept.set(path, { assets: env.ASSETS, at: Date.now(), value }); // a failed read is asked again
  return value;
}

/** Who is on the team: ids, names and colours from /data/team.json. */
export async function team(env) {
  const t = (await siteFile(env, "/data/team.json")) || {};
  const list = (k) => (Array.isArray(t[k]) ? t[k] : []).filter((m) => m && typeof m.id === "string" && m.id);
  return { members: list("members"), owners: list("owners") };
}
export const memberIds = async (env) => (await team(env)).members.map((m) => m.id);
