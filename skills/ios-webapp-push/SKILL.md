---
name: ios-webapp-push
description: Turn a Cloudflare Pages team site into an installable phone web app (iPhone and Android) that pushes new, changed and cancelled calendar events, 30-minute reminders, polls, chat messages, a weekly-log reminder and team notices, in each device's language, with a bell sheet that also shows what happened lately and an admin test window that follows each push to the phone (manifest, icons, a notify-only service worker, RFC 8291/8292 in WebCrypto, D1, a cron Worker). Use when a team wants calendar alerts without an App Store app.
---

# Phone web app and push notifications

The site becomes an app on the Home Screen of an iPhone or an Android phone, and the team gets notifications, each kind
with its own switch:

- **New events**: an event added on the site or in Google Calendar. **Event changed** and **Event cancelled** when a member
  does that on the site.
- **30 minutes before**: before each timed event of the team, and before a member's own event to that member alone.
- **Polls and team news** (group-poll), **Team chat** (team-chat), **Weekly log** (weekly-research-log): on a site that has them.
- **Team notices**: an entry in `site/data/notices.json`, pushed once with the deploy that adds it. No switch.

Every notification is worded in the language that the device's page is set to (EN | KO).

A bell in the header opens the sheet "App & notifications". From the top it holds:

- the team's notices;
- the polls that wait for this member;
- **Lately**: the last seven days of events and polls;
- the switches, and the members who have notifications on;
- on Android, "Install app"; for the admin member, "Test notification";
- the member's name, Site guide and Sign out.

A phone's browser offers the app at each new visit until the member has opened it on such a phone. The steps fit the
browser: Safari, KakaoTalk (Open in Safari first), Chrome (one Install button), Samsung Internet (Open in Chrome first) and
Firefox. The installed app asks for notifications the first time it opens. Turning on has four steps, and each has a time
limit. When one fails, the sheet says what to do and names the step.

![The bell sheet in the installed app, 390 px, light](screenshots/bell-sheet-390-light.png)

## When to use / when not to

- Use for a small team site on Cloudflare Pages with these skills already in place:
  - a shared Google Calendar (`shared-google-calendar`);
  - Google sign-in (`google-signin-team-gate`);
  - `store.js` and `site.js` from `cloudflare-free-plan`.
- iPhones need iOS 16.4 or later. Android phones and desktop browsers work with the same bell.
- Use when you want no App Store app, no build step and no secret to manage: the keys are made inside D1.
- Not for offline use. The service worker caches nothing on purpose: the sign-in gate and the live calendar stay in charge
  of every request.
- Not for marketing pushes or anyone outside the team list.

## What you get

| File | What it does |
|---|---|
| `assets/site/manifest.webmanifest` | Name, short name, standalone, colours, the four icons. `start_url` is `/?app=1`, so a window opened from the icon is known even where `display-mode` does not say it. |
| `assets/site/head.html` | The `<head>` tags: manifest, apple-touch-icon, `apple-mobile-web-app-*`, theme colours, push.css. An inline script keeps `?app=1` in sessionStorage `site_app` and Chrome's `beforeinstallprompt` as `window.siteInstall` (event `site:install`). |
| `assets/site/sw.js` | Shows every push as a notification and opens the app on a tap. It reports each arrival (`?got`), lets the chat and a changed event sound again (`renotify`), tells open pages of a chat message (`site:chat`), and saves a subscription the browser replaced (`pushsubscriptionchange`). No caching, no fetch handler. |
| `assets/site/push-dialogs.html` | The bell with its dot, the sheet with its foot, the test window, the installed app's question, and the "Add to Home Screen" sheet (iPhone steps, Android steps, the big button). |
| `assets/site/js/push.js` | The client. Platform detection (iPhone, KakaoTalk, old iOS, Android, Samsung Internet, Firefox, in-app browsers, standalone). Status line and switches. Turning on in four steps with time limits, a second try and a record of each try. The install sheet, the first-opening question, the test button, the foot. Polls waiting (`setPending`) and a tapped notification (`?test=`, `?notice=`). |
| `assets/site/js/push-util.js` | `$`, `esc`, `api()` (a sign-in that ended reloads once into the sign-in page), `dayText()`, `L()`, the team's zone from the calendar's `cal-config.js`. |
| `assets/site/js/lately.js` | "Lately": the last seven days, at most 12 lines, in a room that never makes the sheet jump. A site can add lines of its own (`setOwn`). |
| `assets/site/js/notices.js` | Team notices in the sheet, with a dot until read on any device, and who has notifications on. |
| `assets/site/js/push-test.js` | The admin's test window: the devices first, then how far the test got on each (accepted, shown, opened). |
| `assets/site/js/push-strings.js` | English and Korean words, merged into the design system's `i18n.js` with the app's name filled in. |
| `assets/site/css/push.css` | Status line, rows, iPhone and Android steps, notices, polls waiting, Lately, the foot, the test window, the bell's dot, glyphs, sheets. |
| `assets/site/data/notices.json` | The team notices: `[]` until the team writes one. |
| `assets/lib/webpush.js` | RFC 8291 (aes128gcm) encryption and RFC 8292 VAPID with WebCrypto only. TTL and urgency per push; the push service's answer as `{ status, reason }`, without addresses or tokens. |
| `assets/lib/push.js` | Subscriptions and the minute tick (new events by syncToken, reminders, team news, notices, a leased job queue with retries). `notifyCreated`, `notifyChanged`, `notifyMembers` and `forgetMembers` for the other features. The texts in both languages. One VAPID token per push service, the push service's answers, tries, arrival times and the admin's view (`pushState`). |
| `assets/lib/notices.js` | The rules of a notice, who gets it, what is read (`notice_sent`, `notice_read`). |
| `assets/lib/lately.js` | What happened in seven days: Google Calendar's own record of made, changed and cancelled events, and the new polls. Nothing stored. |
| `assets/lib/logs.js` | The "Weekly log" reminder at 21:00 on the evening a week closes, for members whose log is still empty (weekly-research-log). |
| `assets/lib/push-test.js` | The test notification: sent now to the devices that were shown, every answer kept. |
| `assets/lib/news.js` | The door through which the calendar, the polls and the chat reach `push.js`. Those skills bring an empty file of the same name; this one takes its place. |
| `assets/lib/due.js` | What the team's own tools want announced by the minute tick (`TOOLS`). Empty until a tool is listed. |
| `assets/functions/api/push/index.js`, `tick.js`, `test.js` | `/api/push` (with `?read`, `?try`, `?got`, `?state`), `POST /api/push/tick`, `POST /api/push/test`. |
| `assets/functions/api/notices.js`, `lately.js` | `GET/POST /api/notices`, `GET /api/lately`. |
| `assets/push-cron/worker.js`, `wrangler.toml` | The companion Worker that calls the tick every minute. |
| `assets/tools/make-icons.mjs` | 1024 master → 512, 192, 180, maskable 512, and a 60 px contact sheet. |
| `assets/tools/check-notices.mjs` | Checks `site/data/notices.json` against the rules before a deploy: `node tools/check-notices.mjs site`. |
| `assets/tests/test-push.mjs` | 169 offline checks. The RFC vector and every alert rule. Changed, cancelled and moved events. Team news, chat and the weekly log. Both languages. The push services' answers, one token per service, a device's key and address, arrival times, the steps of turning on, the admin's view, the test notification. A database from before the later switches, the API, the tick secret. Fake clock, fake Google, fake Apple and Google push services, D1 on `node:sqlite`. |
| `assets/tests/test-notices.mjs` | 46 offline checks: the rules of a notice, who gets it once, read on every device, the API, `check-notices.mjs`. |
| `assets/tests/test-lately.mjs` | 22 offline checks: the seven days from Google and the polls, the API, the dates, the links, the site's own lines, the room the list keeps. |
| `assets/demo/index.html` | Every screen with a fake device and a fake server: `?ua=ios`, `kakao`, `android`, `samsung`, `desktop`; `?app=1`; `?state=on`, `off`, `server`, `denied`, `fail`; `?open=push`, `install`, `ask`, `test`; `?sent=1`, `?polls=1`, `?member=blair`, `?lang=ko`. |
| `assets/demo/test-words.mjs` | 7 offline checks of the words: the same keys and bold words in both languages, none missing in the markup or the scripts, none left over. |
| `assets/.dev.vars.example` | The variables the code reads at run time, all from other skills, empty. |

| Install sheet, Safari | Install sheet, KakaoTalk | Install sheet, Android Chrome |
|---|---|---|
| ![Safari](screenshots/install-safari-390-light.png) | ![KakaoTalk](screenshots/install-kakao-390-light.png) | ![Android](screenshots/install-android-390-dark.png) |

| Sheet, Korean, dark, off, a poll waiting | The admin's test window |
|---|---|
| ![Dark](screenshots/bell-sheet-390-dark.png) | ![Test](screenshots/test-1440-dark.png) |

![The sheet on a desktop, 1440 px](screenshots/bell-sheet-1440-light.png)

## Steps

1. **Run the tests** (Node 22.13 or later). They take `store.js` and `site.js` from `cloudflare-free-plan`, `gcal.js` and
   `cal-config.js` from `shared-google-calendar`, and `i18n.js` and `theme.js` from `team-site-design-system`, all next
   door. Each must end as shown:
   - `node assets/tests/test-push.mjs` → `169 checks passed`
   - `node assets/tests/test-notices.mjs` → `46 checks passed`
   - `node assets/tests/test-lately.mjs` → `22 checks passed`
   - `node assets/demo/test-words.mjs` → `✓ 7 passed, 0 failed`
2. **Look at the demo.** Serve the repository root (`python3 -m http.server 8123`) and open
   `/skills/ios-webapp-push/assets/demo/` with each of these:
   - `?ua=ios`, then `?ua=kakao`, `?ua=android`, `?ua=samsung`;
   - `?ua=ios&app=1&open=ask`;
   - `?ua=android&state=fail&open=push`;
   - `?state=on&open=push`;
   - `?ua=desktop&open=test&sent=1`.
3. **Make the icon** ([references/app-icon.md](references/app-icon.md)): a rendered 1024 master,
   `node assets/tools/make-icons.mjs master.png site/icons --name "{{SITE_SHORT_NAME}}"`, then judge the 60 px row of
   `contact-sheet.png`. Do not commit the contact sheet into the site.
4. **Copy and fill the code** ([references/setup.md](references/setup.md) part A):
   - the files, with `store.js` and `site.js` from `cloudflare-free-plan` beside them;
   - the placeholders, `{{ADMIN_MEMBER}}` among them;
   - the `<head>` tags on the main and sign-in pages;
   - the bell first in `.bar-right`, the dialogs at the end of `<body>`;
   - leave out a switch whose feature the site has not got (polls, chat, weekly log), and Lately or the notices if they are not wanted.
5. **Wire the neighbours** (setup A.6):
   - the gate's `MACHINE` entry for `/api/push/tick`. Its `PUBLIC` list already opens the manifest, `sw.js` and `/icons/*.png`.
   - this skill's `lib/news.js` in place of the empty one. It connects the calendar, the polls and the chat at once.
   - `"app_ios"` and `"app_android"` in the gate's `ONCE` (it has them).
   - lines in `lib/due.js` for the poll reminders and the weekly log.
   - `tools/check-notices.mjs` in the deploy checks.
6. **Start it in the page** (setup A.7):
   - `createPush({ appName, member, name, seen, team, onOpen, onSignOut })`.
   - After the intro (or at once without it): `welcome()` in the installed app, or `offerInstall(showGuide)` after ~0.5 s in a browser.
   - `push.setPending(list)` with the polls that wait for this member (built from group-poll's list; setup A.7), and
     `push.setOwn(lines)` for the site's own lines in Lately.
   - Call the design system's `sheetDialogs()` (sheet.js) once the dialogs are in the page, and `wireLangButton()` (i18n.js) after `createPush()`.
7. **The user does the console part** (setup B and C). Give the exact clicks from setup.md and wait. There is no secret to paste.
   - D1 bound as `DB` on the Pages project, then Retry deployment.
   - A Worker with `worker.js`, `SITE_URL`, the `DB` binding and a `* * * * *` cron trigger.
8. **Verify** (setup B.4, C, D):
   - the bell's status line no longer says "aren't set up on the server yet";
   - the Worker's logs show one run a minute;
   - on an iPhone and on an Android phone: add the app, turn notifications on, and get both notifications for a test event 35 minutes ahead;
   - as the admin: Test notification, and see each device's answer, arrival and press.

## Rules

- iOS delivers web push only to the app opened from the Home Screen (iOS 16.4+). In an iPhone browser the bell shows the
  steps, never dead switches. Android browsers can turn notifications on in the tab too.
- Ask for permission only from a tap ("Turn on notifications", or the installed app's question). Never on load in a browser.
  The installed app on Android asks the system at its first opening; an iPhone needs the tap.
- Each step of turning on has a time limit. A failed step is tried once more with a new service worker. Then the sheet says
  what to do, with the step and the error in small print, and the server keeps the try: no address, no keys.
- In Samsung Internet (and an app it installed) the permission prompt may never come up. "Open in Chrome" is the way shown there.
- One switch for each kind, all on by default, saved per device. The server, not the page, decides who a device belongs to.
- Each device is written to in its own language. The page sends it when it subscribes, at each opening and when it changes.
- The account stands at the foot of what the bell opens, on one line: the member's name, Site guide, Sign out. Nobody's
  name stands in the header. Before the page leaves for `/__logout`, `onSignOut` lets the site forget what this browser kept.
- First tick = baseline only. A series counts once. More than 3 at once → one summary. The author is skipped.
- Reminders only for timed events, 24–30.5 minutes ahead, once per (event, start, device), checked again before sending. A
  moved event gets a new one, a deleted one none. A member's own event reminds that member alone.
- A cancelled event is told only while it is still to come. A change is told once, five minutes after the first, with the
  last state. A new place counts as a change, a new note does not.
- Team news goes to the members it names, not to the one who caused it, once per key, and not when it is over. A tool that
  fails costs only its own news. A deleted chat message takes back what still waits of it (`forgetMembers`).
- Every kind is sent with urgency `high` and a TTL that ends when the news does: a reminder at the start, the rest at its
  expiry, at most a day.
- One VAPID token per push service, used for 11 of its 12 hours. A 401 or 403 drops it and tries once more with a new one.
- Nothing that grows is scanned every minute. Old rows are cleaned up once an hour: a tick runs 1,440 times a day, and
  scanning whole tables that often can use up D1's free rows for every site of the account.
- Notification text: a title, the day, the time and the event title (team news: the poll's title and days). Never a
  place, a note, a guest, an email or a name. Tap → that day with the event open, no intro.
- Every push shows a notification on iOS (it stops sending to sites with silent pushes). Chromium may skip the chat's
  notification while a page of the site is visible; the page loads the message at once instead.
- No secret in code, variables or chat. VAPID keys and the tick secret are made in D1 and read from there. The VAPID
  subject is the site's URL.
- The manifest, `sw.js` and the icons open without signing in. The push API stays behind the gate. The tick passes only
  with its header, compared in constant time. `?state` and the test are for the admin member only.
- The install sheet shows at each new visit in a phone's browser, until the member has opened the installed app on such a
  phone (kept in D1). Never over another dialog, before the site guide.
- A notice goes out with the deploy that adds it, once per id, so whoever may merge decides what is sent.
- Icons: square, opaque, rendered (not flat), legible at 60 px; the short name fits under the icon (≤ 12 characters).

## Configuration

| Placeholder or setting | Where | Meaning | Example |
|---|---|---|---|
| `{{SITE_NAME}}` | manifest `name`, `sw.js` default title | Full site name | `Example Lab` |
| `{{SITE_SHORT_NAME}}` | manifest `short_name`, `head.html`, `createPush({ appName })` | Name under the icon, ≤ 12 characters | `Lab` |
| `{{SITE_ORIGIN}}` | `lib/push.js` (VAPID subject), `push-cron/worker.js`, `wrangler.toml` | Production origin | `https://example-lab.pages.dev` |
| `{{ADMIN_MEMBER}}` | `lib/push.js` (`ADMIN`), `site/js/push.js` (`createPush({ admin })`) | The member who sees "Test notification" and what each device answered | `alex` |
| `{{PAGES_PROJECT}}` | `wrangler.toml` Worker name | Pages project name | `example-lab` |
| `{{D1_NAME}}` | `wrangler.toml`, setup | D1 database name (shared with the other skills) | `example-lab-db` |
| `TIMEZONE` | the calendar's `site/js/cal-config.js` (and `TZ` in `lib/gcal.js`) | The days and times in the bell, Lately and the test window | `Asia/Seoul` |
| `theme_color`, `background_color` | manifest | Splash and status bar before the page paints | `#111216` |
| `DB` | Pages and Worker binding | D1 | — |
| `SITE_URL` | Worker variable (Text) | Where the Worker sends the tick | `https://example-lab.pages.dev` |
| `member`, `name`, `seen`, `team` | `createPush()` | The signed-in member's id and shown name, `GET /api/me`'s `seen`, and `team.json` | `alex`, `Alex`, `{ app_ios: false, app_android: false }` |
| `onOpen`, `onSignOut` | `createPush()` | Where a tapped notification or a line of Lately leads; what to forget before Sign out leaves (1.5 s at most) | `openFromAddress`, `forgetKept` |
| words | `push-strings.js` | Every word of the bell and its sheets, in both tables with the same keys | `"push.on": "Turn on notifications"` · `"알림 켜기"` |
| `push_prefs`, `push_auto`, `push_app_ask`, `site_lately` | `localStorage` keys | Switches before subscribing; the last try nobody asked for; the installed app's answer; the room Lately keeps | — |
| `site_install`, `site_app` | `sessionStorage` keys | The install sheet came in this visit; this window came from the app's icon | — |
| `LIMIT`, `ASK_LONG`, `AUTO_EVERY` | `site/js/push.js` | Time limits per step (ask 60 s, worker 10 s, subscribe 20 s, save 10 s); 15 s before Android help shows; 10 min between unasked tries | — |
| `NEW_WINDOW`, `LEAD_MIN`, `LEAD_MAX`, `BULK`, `HOLD`, `SOON`, `MAX_TRIES` | `lib/push.js` | 12 h, 24 min, 30.5 min, 3, 5 min, 10 min, 4 | — |
| `WORDS`, `DOW` | `lib/push.js` | The texts of the notifications in both languages | `"In 30 minutes"` · `"30분 뒤 시작"` |
| `TOOLS` | `lib/due.js` | The tools that the minute tick asks for news | `logs: logReminders` |
| `LOG_HOUR` | `lib/logs.js` | When the weekly-log reminder goes out on the last day of the week | `21` |
| `MESSAGE` | `lib/push-test.js` | The test notification's words, in both languages | `"Test notification"` |

The variables the code reads (`GOOGLE_SA_JSON`, `GOOGLE_CALENDAR_ID`, `GOOGLE_CLIENT_ID`, `ALLOWED_EMAILS`) belong
to the calendar and sign-in skills; see `assets/.dev.vars.example`.

## Self-check before shipping

- **Widths:**
  - the sheet, the install sheet, the question and the test window at 375, 390 and 430 px: bottom sheets, nothing cut, buttons ≥ 44 px;
  - 820 px (iPad: a centred dialog) and 1440 px;
  - the header keeps bell · language · light and dark · chat · Catch up at every width;
  - the foot is one line at 320 px in both languages; a long name is cut with "…".
- **Light and dark:** every dialog, all status dots, the bell's dot and the test window's red lines readable.
- **Reduced motion:** sheets appear without sliding; switches and the chevron jump.
- **Every state** in the demo:
  - `?ua=ios`, `?ua=kakao`, `?ua=android`, `?ua=samsung`;
  - `?ua=oldios&open=push`, `?ua=ios&app=1&state=off&open=push`, `?ua=ios&app=1&open=ask`;
  - `?state=server&open=push`, `?state=denied&open=push`, `?ua=android&state=fail&open=push`;
  - `?polls=1&open=push`, `?ua=desktop&open=test`, `?ua=desktop&open=test&sent=1`, `?member=blair&open=push` (no test button);
  - `?lang=ko&ua=ios`.
- **Lately:** opening the sheet moves nothing under the list when the answer comes; "N more" shows the rest.
- **EN | KO:** switch with the sheet closed, then open it again.
  - The status line, the switches, Lately and the steps are in the other language.
  - The bold words are the labels iOS and Android show in that language.
  - The next notification on this device is in that language too.
- **Switches:** as many rows as the site has kinds of news. Turning one off stops that kind only, on this device only.
- **Sign out:** what `onSignOut` clears is gone before the sign-in page shows. Site guide is there only when the site has a guide.
- **Tests:** the four commands of step 1, each with its count. In Chrome DevTools → Application:
  - Manifest: no errors, and the icons load signed out;
  - Service workers: `/sw.js`, scope `/`.
- **On the phones:** add, open (the app asks), turn on, receive every kind, tap one (opens the day), add one yourself
  (nothing for you). As the admin: Test notification shows accepted, shown and opened for each device.
- **Privacy:**
  - notification bodies carry no place, note or address;
  - `?state` and the tries hold member ids, no address or key;
  - `bash tools/privacy-scan.sh` prints only ✓;
  - the filled-in `wrangler.toml` is not committed.

## References

- [references/setup.md](references/setup.md): code wiring, D1, the cron Worker (dashboard or wrangler), the iPhone and
  Android tests, a phone that can't turn them on, sending a notice, common failures, local runs.
- [references/design.md](references/design.md): the bell, the sheet, Lately, the notices, the install sheets, the
  installed app's question, the test window, every status line, the notification text.
- [references/server.md](references/server.md): D1 tables, endpoints, the minute tick, team news, notices, Lately, the
  weekly log, every alert rule, retries, leases, the push services' answers, tries and arrivals.
- [references/protocol.md](references/protocol.md): RFC 8291 encryption and RFC 8292 VAPID, byte by byte.
- [references/app-icon.md](references/app-icon.md): making and checking the icon; the candidates the source site tried.
- [references/decisions.md](references/decisions.md): what changed on the way, and why, with each bug and its fix.
- [cloudflare-free-plan](../cloudflare-free-plan/SKILL.md): `store.js`, `site.js`, the limits of the free plan, and what
  the tick costs.
- [team-site-design-system/references/mobile.md](../team-site-design-system/references/mobile.md): the phone rules this
  skill follows (zoom, where scrolling is locked, sheets, keyboard, safe areas), with the code and the reason for each.

Origin: a private team site (winter 2026).
