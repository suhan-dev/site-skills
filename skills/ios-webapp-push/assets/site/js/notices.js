// Team notices in the bell (lib/notices.js, functions/api/notices.js; the list is site/data/notices.json). push.js makes this
// when the markup has #push-notes.
// - The member's current notices sit at the top of the bell's sheet, newest first; a tap opens the notice's page.
// - A dot on the bell while one is unread. Opening the bell, or the notice's own notification (?notice=<id>, js/app.js),
//   marks it read for this member on every device (push.js tells opened(id) for ?notice=<id>). The ones that were new stay
//   marked until the sheet closes.
// - Under the switches: which members have notifications on at least one device (on or off only).
import { api } from "./push-util.js";

export function createNotices({ push, team, dlg }) {
  let list = [];          // [{ id, title, body, url, until, read }]
  let on = null;          // member ids with notifications on, or null when the server can't say
  const fresh = new Set(); // read while the sheet is open: still shown as new until it closes

  function show() {
    const who = on && ((team && team.members) || []).map((m) => ({ name: m.name || m.id, on: on.includes(m.id) }));
    push.setNotices(list.map((n) => ({ ...n, fresh: !n.read || fresh.has(n.id) })), who, list.some((n) => !n.read));
  }
  async function load() {
    try {
      const r = await api("/api/notices");
      list = r.notices || [];
      on = Array.isArray(r.on) ? r.on : null;
    } catch (e) { /* the bell works without them */ }
    show();
  }
  async function markRead(ids) {
    if (!ids.length) return;
    list = list.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n));
    show();
    try {
      const r = await api("/api/notices", { method: "POST", body: JSON.stringify({ read: ids }) });
      if (Array.isArray(r.notices)) list = r.notices;
    } catch (e) { /* read again on the next open */ }
    show();
  }

  push.onSheet(async () => {
    await load();
    const ids = list.filter((n) => !n.read).map((n) => n.id);
    ids.forEach((id) => fresh.add(id));
    markRead(ids);
  });
  dlg.addEventListener("close", () => { fresh.clear(); show(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") load(); });
  load();

  /** The member opened a notice from its notification. */
  function opened(id) { markRead([id]); }
  return { opened, reload: load };
}
