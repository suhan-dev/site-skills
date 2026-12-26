// Service worker for the installed app: notifications only (js/push.js registers it). It caches nothing
// and has no fetch handler, so every page and API request goes to the network as usual (the sign-in gate, the calendar,
// everything stays live).
// Messages come from lib/push.js: { title, body, url, tag, n }. n: the number of this delivery; it is sent back once the
// notification is on the screen, so the server knows when it arrived (lib/push.js, table push_sent).
// Team chat (tag "chat") and a changed event (tag "chg-…"): each one sounds again although it takes the place of the one
// before (renotify). For the chat every open page loads it at once (team-chat, js/chat.js listens for "site:chat"). While a
// page of the site is on the screen, Chromium browsers show no notification for the chat; the delivery is sent back all the same.
// Serve it at /sw.js with scope "/" and keep it public (the sign-in gate lists it in PUBLIC), or the browser cannot fetch it
// for updates.

const TITLE = "{{SITE_NAME}}";
const HOME = "/#calendar"; // where a notification without its own url opens

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// iOS and Safari stop sending to a site whose push shows nothing (a "silent push"), so there each push has its notification.
// Chromium (its name is in Samsung Internet, Edge and the others too; Chrome on an iPhone says CriOS) allows none while a
// page is visible.
const MAY_SKIP = /Chrome\//.test(self.navigator.userAgent);

self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data ? event.data.text() : "" }; }
  const chat = d.tag === "chat";
  const show = () => self.registration.showNotification(d.title || TITLE, {
    body: d.body || "",
    tag: d.tag || undefined,           // the same tag replaces an older notification instead of stacking
    renotify: chat || /^chg-/.test(d.tag || ""),
    icon: "/icons/app-192.png",        // iPhone shows the app icon by itself; Android and desktops use this
    data: { url: typeof d.url === "string" ? d.url : HOME },
  });
  const wins = chat ? self.clients.matchAll({ type: "window", includeUncontrolled: true }).catch(() => []) : null;
  if (wins) event.waitUntil(wins.then((list) => list.forEach((w) => w.postMessage({ type: "site:chat" }))));
  const shown = wins && MAY_SKIP ? wins.then((list) => (list.some((w) => w.visibilityState === "visible") ? undefined : show())) : show();
  event.waitUntil(typeof d.n !== "string" ? shown : shown.then(() => fetch("/api/push?got", {
    method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ n: d.n }),
  })).catch(() => { /* only a record; the notification is there */ }));
});

// The browser changed this device's subscription by itself (Chrome, Firefox, Safari on a Mac; an iPhone never says, so
// js/push.js also checks each time the app opens): save the new one in place of the old.
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil((async () => {
    const was = event.oldSubscription, push = self.registration.pushManager;
    let sub = event.newSubscription || (await push.getSubscription());
    if (!sub) {
      const { publicKey } = await (await fetch("/api/push", { credentials: "same-origin" })).json();
      if (!publicKey) return;
      const raw = atob(publicKey.replace(/-/g, "+").replace(/_/g, "/") + "=");
      sub = await push.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)) });
    }
    const key = sub.options && sub.options.applicationServerKey;
    const b64 = key ? btoa(String.fromCharCode(...new Uint8Array(key))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : undefined;
    await fetch("/api/push", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...sub.toJSON(), key: b64, old: was ? was.endpoint : undefined }) });
  })().catch(() => { /* the next opening of the app puts it right */ }));
});

// A tap: an open window gets the address through a message (no reload, it jumps to the day and opens the event);
// otherwise the app opens at that address. Only same-origin addresses are followed.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || HOME, self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const win = wins.find((w) => new URL(w.url).pathname === "/") || null;
    if (win) {
      try {
        await win.focus();
        win.postMessage({ type: "app:open", url: url.pathname + url.search + url.hash });
        return;
      } catch (e) { /* the window went away: open a new one */ }
    }
    await self.clients.openWindow(url.href);
  })());
});
