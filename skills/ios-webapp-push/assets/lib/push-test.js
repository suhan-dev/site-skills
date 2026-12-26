// The test notification: does a push reach every device? Only the admin member (lib/push.js ADMIN) sees the button (the bell,
// js/push-test.js) and may send (functions/api/push/test.js). Nothing here runs by itself: no tick, no queue, no retry.
// - It goes out within the request, the same way as the real ones (lib/webpush.js, a day to live, urgency high), to every
//   device in push_subs.
// - One row per device in push_sent, like every push: kind 'test', event_id = when the test was sent; code and reason = the
//   push service's answer (201: Apple or Google took it, 0: no answer), got_at = the phone put it up (site/sw.js sends the
//   number n back), opened_at = it was pressed (the page sends the same number, from the link /?test=<n>#calendar: push.testOpened).
// - The page reads all of it from GET /api/push?state (pushState). No address or key of a device is in it.
// - In the device's language (push_subs.lang).
// Tests: tests/test-push.mjs (offline).
import { ready, prune, authFor, keepAnswer, kindOf, deviceRows, listId } from "./push.js";
import { b64u, sendPush } from "./webpush.js";

export const MESSAGE = {
  en: { title: "Test notification", body: "If you can see this, tap it to open it." },
  ko: { title: "알림 시험", body: "이 알림이 보이면 눌러서 열어 주십시오." },
};
const GAP = 60_000; // at most one send a minute

/** Send to the devices of the confirmed list → "" (sent), "changed" (another list by now), "none" or "wait" (sent less than a minute ago). */
export async function sendTest(env, list, now = Date.now()) {
  const d = await ready(env);
  await prune(env, d); // a member who left the list has no devices
  const subs = await deviceRows(d);
  if (!subs.length) return "none";
  if (list !== (await listId(subs))) return "changed";
  // one row, one statement: two presses at once can't both pass
  const turn = await d.prepare(`INSERT INTO push_meta (k, v) VALUES ('test_at', ?1) ON CONFLICT (k) DO UPDATE SET v = excluded.v
    WHERE CAST(push_meta.v AS INTEGER) <= ?2`).bind(String(now), now - GAP).run();
  if (!turn.meta.changes) return "wait";

  const auth = await authFor(d, subs.map((s) => s.endpoint), now);
  const jobs = subs.map((s) => ({ s, n: b64u(crypto.getRandomValues(new Uint8Array(12))) }));
  // written before it is sent: a device may answer sooner than this request goes on
  await d.batch(jobs.map(({ s, n }) => d.prepare("INSERT INTO push_sent (n, who, kind, event_id, sent_at, service) VALUES (?, ?, 'test', ?, ?, ?)")
    .bind(n, s.who, String(now), now, kindOf(s.endpoint))));
  await Promise.all(jobs.map(async ({ s, n }) => {
    // a tag of its own each time: with the same tag a second test would silently replace the first
    const answer = await sendPush(s, { ...MESSAGE[s.lang === "ko" ? "ko" : "en"], url: `/?test=${n}#calendar`, tag: "test-" + n, n }, { authorization: auth(s.endpoint), urgency: "high" })
      .catch((e) => ({ status: 0, reason: String((e && e.message) || "").slice(0, 200) })); // the device's keys, before anything was sent
    await d.prepare("UPDATE push_sent SET code = ?, reason = ? WHERE n = ?").bind(answer.status, answer.reason, n).run();
    await keepAnswer(d, s, answer, Date.now());
  }));
  return "";
}

/** Pressed, on one of the member's own devices: the first time is kept. → whether it was theirs */
export async function testOpened(env, member, n, now = Date.now()) {
  if (!/^[A-Za-z0-9_-]{16}$/.test(n)) return false;
  const d = await ready(env);
  const r = await d.prepare("UPDATE push_sent SET opened_at = coalesce(opened_at, ?) WHERE n = ? AND who = ? AND kind = 'test'").bind(now, n, member).run();
  return r.meta.changes > 0;
}
