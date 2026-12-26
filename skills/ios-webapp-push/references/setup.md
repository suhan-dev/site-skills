# Setup: from code to a notification on a phone

What you need first:

- The site on Cloudflare Pages with Pages Functions (`team-site-setup`).
- The shared calendar working (`shared-google-calendar`): `GOOGLE_SA_JSON` and `GOOGLE_CALENDAR_ID` set, the calendar
  tab shows events. Its `site/js/cal-config.js` holds the team's zone, which the bell reads too.
- The sign-in gate (`google-signin-team-gate`), so a device belongs to a member. Without it, see "Without the sign-in
  gate" at the end.
- `store.js` and `site.js` from the skill `cloudflare-free-plan`, which make the tables and read the site's own files.
- An iPhone with iOS 16.4 or later, and if the team has them an Android phone, for the real test.

There is **no secret to create or paste** for this skill. The VAPID key pair and the tick secret are made inside D1 the
first time they are needed, and both the site and the cron Worker read them from there. Never paste them into chat, a
file or a variable.

Console labels move from time to time. If a label below is not where it says, look for the same word in the
left-hand menu; the order of the steps does not change.

## A. Put the code in the site

1. Copy from `assets/`:
   - `lib/push.js`, `webpush.js`, `due.js`, `news.js`, `notices.js`, `lately.js`, `logs.js`, `push-test.js` → `lib/`, and
     beside them `store.js` and `site.js` from `cloudflare-free-plan/assets/lib/` (unless they are there already)
   - `functions/api/push/index.js`, `tick.js`, `test.js` → `functions/api/push/`; `functions/api/notices.js`, `lately.js`
     → `functions/api/`
   - `site/sw.js`, `site/manifest.webmanifest` → the site root (served at `/sw.js` and `/manifest.webmanifest`)
   - `site/js/push.js`, `push-util.js`, `push-strings.js`, `lately.js`, `notices.js`, `push-test.js` → `site/js/` (next to
     the design system's `i18n.js`, `theme.js` and `sheet.js`, and the calendar's `cal-config.js`)
   - `site/css/push.css` → `site/css/`; `site/data/notices.json` → `site/data/` (an empty list)
   - `tools/check-notices.mjs` → `tools/`
2. Fill the placeholders:
   - `{{SITE_ORIGIN}}` in `lib/push.js` and `push-cron/worker.js`;
   - `{{SITE_NAME}}` in the manifest and `sw.js`;
   - `{{SITE_SHORT_NAME}}` in the manifest, `head.html` and the `appName` you pass to `createPush`;
   - `{{ADMIN_MEMBER}}` in `lib/push.js` (`ADMIN`) and `site/js/push.js` (the default of `admin`). This is the member who
     looks after the notifications: the test notification and what each device answered.

   The zone is not a placeholder here: `push-util.js` reads `TIMEZONE` from the calendar's `cal-config.js`.
3. Paste `site/head.html` into the `<head>` of `index.html` **and** of the sign-in page. Keep its inline script early,
   before the modules. It keeps `?app=1` (a window opened from the app's icon) and Chrome's install offer, which comes
   before the modules load.
4. Paste `site/push-dialogs.html`: the bell first in the header's `.bar-right`, the four dialogs at the end of `<body>`.
   - The switches. "Polls and team news" (`data-pref="notifyTeam"`) is for a site with a tool that has news, such as
     group-poll. "Team chat" (`notifyChat`) is for one with team-chat, "Weekly log" (`notifyLog`) for one with
     weekly-research-log. Leave out a row whose feature the site has not got.
   - `#push-notes` (notices), `#push-wait` (polls waiting) and `#push-late` (Lately) may be left out; push.js then makes
     nothing for them.
   - The foot of the sheet (`#push-me`) holds the member's name, **Site guide** and **Sign out**. Leave out of it what the
     site has not got (without the sign-in gate, the name and the link). Site guide stays hidden until the guide shows it.
5. Make the icons (`app-icon.md`) and put them in `site/icons/`.
6. Wire the other skills:
   - **Sign-in gate** (`functions/_middleware.js`): uncomment `import { tickAllowed } from "../lib/push.js";` and add
     `"/api/push/tick": { header: "X-Push-Tick", allowed: tickAllowed }` to `MACHINE`. Its `PUBLIC` list already opens
     `/manifest.webmanifest`, `/sw.js` and `/icons/*.png`; keep them there.
   - **Calendar, polls and chat** (`shared-google-calendar`, `group-poll`, `team-chat`): copy this skill's `lib/news.js`
     over the one they brought, which sends nothing.
     - That is all: new, changed and cancelled events, new polls and chat messages now reach the others.
     - team-chat calls `forgetMembers` when a message is deleted, if `news.js` has it; this one has.
     - The calendar stores the author's member id in `extendedProperties.shared.author`, which is how the author is skipped.
   - **Reminders of a poll** (`group-poll`) and **the weekly log** (`weekly-research-log`): lines in `lib/due.js`, as its
     header shows ([server.md](server.md#team-news)). They need `lib/site.js` from `cloudflare-free-plan`; the weekly log
     reads `/data/records.json`, which weekly-research-log's build writes.
   - **Polls waiting** (`group-poll`): pass the open polls without this member's answer to `push.setPending([{ id, title,
     when }])` (step 7). The bell gets a dot, and the sheet lists them at the top. A row carries `data-poll`; open the poll
     from it with group-poll's `polls.show(id)`.
   - **A tapped notification** leads to an address of the site: `/?event=…&date=…#calendar`, `/?poll=…#calendar`,
     `/?chat=…`, a notice's own path, or `/?test=…#calendar`.
     - push.js takes `?notice=` and `?test=` out itself and tells the server.
     - `openFromAddress()` in step 7 and the start of the page both have to open the rest: `cal.focus(date, id)`,
       `polls.show(id)`, `chat.open()`.
   - **`/api/me`** (sign-in gate): `ONCE` must contain `"app_ios"` and `"app_android"` (the gate has them). The page passes
     `seen` from `GET /api/me` to `createPush()`. The installed app tells the server when it opens, and from then on no
     browser on such a phone offers it to this member.
   - **Site guide** (`first-visit-spotlight-guide`):
     - `createGuide({ …, menuItem: "#push-guide", helpItems: ["#help-btn", "#push-help"] })` shows the two buttons at the
       foot of the sheet and opens the guide from them.
     - Its `appWelcome` is `push.welcome`: in the installed app the question about notifications comes first, and the
       guide waits for the next opening.
   - **Deploy checks:** run `node tools/check-notices.mjs site` next to the other checks (CI or by hand).
7. Start it in the page's script, after the member is known:
   ```js
   import { createPush } from "./push.js";
   import { forgetKept } from "./cal-util.js";              // the calendar's kept answer
   const push = createPush({ appName: "{{SITE_SHORT_NAME}}", member: me.member, name: nameOf(me.member), seen: me.seen,
     team,                                                 // /data/team.json: names in the notices and the test window
     onOpen: (url) => openFromAddress(url),                // a tapped notification while the site is open, a line of Lately
     onSignOut: forgetKept });                             // and whatever else the site keeps for a member
   const after = () => { if (!push.welcome()) setTimeout(() => push.offerInstall(showGuide), 500); };
   document.documentElement.classList.contains("intro-off") ? after() : addEventListener("intro:done", after, { once: true });
   push.setPending(waitingPolls);                          // group-poll: [{ id, title, when }], after each load of the polls
   push.setOwn(newPagesOfTheWeek);                         // optional: [{ title, date, href, label }] for Lately
   sheetDialogs();                                         // sheet.js, once the dialogs are in the page
   wireLangButton();                                       // i18n.js, after every feature has added its words
   ```
   `nameOf()` is your own look-up of the shown name in `team.json`. `waitingPolls` is the open polls without this member's
   answer: not done, not over, no entry of the member in `votes`, as group-poll's `GET /api/polls` gives them. Not included
   here: a ready hook in group-poll that hands this list out; build it where your page loads the polls.
8. Run the tests in the skill's folder (Node 22.13 or later):
   - `node assets/tests/test-push.mjs` → `169 checks passed`
   - `node assets/tests/test-notices.mjs` → `46 checks passed`
   - `node assets/tests/test-lately.mjs` → `22 checks passed`
   - `node assets/demo/test-words.mjs` → `✓ 7 passed, 0 failed`
9. Deploy (push the branch, merge, let Pages build).

## B. D1: the database the notifications live in

Skip step 1 if the site already has a D1 database bound as `DB` (the sign-in gate and the chat use the same one).

1. **dash.cloudflare.com** → **Storage & databases** → **D1 SQL database** → **Create** → name `{{D1_NAME}}`
   (e.g. `example-lab-db`) → **Create**.
2. **Workers & Pages** → your Pages project → **Settings** → **Bindings** → **+ Add** → **D1 database** →
   Variable name `DB` → database `{{D1_NAME}}` → **Save**. Do it for **Production** (and Preview if you use previews).
3. **Deployments** → the latest production deployment → **⋯** → **Retry deployment**. Bindings apply only from the
   next deployment.
4. Check: open the site → the bell → the status line must **not** say "Notifications aren't set up on the server
   yet." (On a computer it says "Notifications are off on this device.")

The tables are created on first use. A site that had an earlier version of this skill keeps its devices: the new columns
are added by themselves, and the switches that it did not have start as on.

## C. The cron Worker: the minute clock

Pages has no cron, so a tiny Worker calls `POST /api/push/tick` every minute. Do it in the dashboard (no tools) or
with wrangler.

**Dashboard:**

1. **Workers & Pages** → **Create** → **Worker** → name `{{PAGES_PROJECT}}-push-cron` → **Deploy**.
2. **Edit code** → replace everything with `assets/push-cron/worker.js` → **Deploy**.
3. That Worker → **Settings** → **Variables and Secrets** → **+ Add** → type **Text**, name `SITE_URL`, value your
   address (`{{SITE_ORIGIN}}`, e.g. `https://example-lab.pages.dev`) → **Deploy**.
4. **Settings** → **Bindings** → **+ Add** → **D1 database** → Variable name `DB` → `{{D1_NAME}}` → **Deploy**.
5. **Settings** → **Trigger events** → **+ Add** → **Cron triggers** → **Every minute** (`* * * * *`) → **Add**.

**Wrangler** (when it is already signed in on your computer):

1. Copy `assets/push-cron/` somewhere outside the repository, fill `{{PAGES_PROJECT}}`, `{{SITE_ORIGIN}}`,
   `{{D1_NAME}}` and the database id (**D1** → your database → copy the ID) in `wrangler.toml`.
2. `cd push-cron && npx wrangler deploy`. Do not commit the filled-in `wrangler.toml`.

**Check:**

- That Worker → **Logs** (turn on **Workers Logs** if asked) → one invocation a minute, no `tick failed` lines.
- **D1** → `{{D1_NAME}}` → **Console** → `SELECT k FROM push_meta;` lists `tick_secret`, `vapid`, `baseline_at` and
  `sync_token` after the first tick, and `jwt:…` rows after the first push. Never select `v`: those are the keys and tokens.

## D. On the iPhone

1. Open the site in **Safari**. The "Add to Home Screen" sheet opens by itself; in KakaoTalk its first step is
   **Open in Safari**.
2. **Share** → **Add to Home Screen** → keep **Open as Web App** on → **Add**.
3. Open the app from the Home Screen and sign in. The app asks "Receive notifications for new events and polls" → **Turn
   on notifications** → **Allow**. (Later, or from the bell: **Turn on notifications**.) The bell's status line says
   "Notifications are on for this device." with a green dot.
4. Test: add an event in Google Calendar starting in about 35 minutes. Within a minute: **New event**. About 30
   minutes before it starts: **In 30 minutes**. Tap one: the app opens on that day with the event open.
5. Add an event on the site yourself: you get nothing (the author is skipped); a teammate gets "New event". Move it: they
   get "Event changed" five minutes later. Delete it: "Event cancelled" at once.
6. With group-poll: ask for a time. The others get "Find a time" at once, you get nothing.
7. Switch the page to KO on one device: the next notification there is Korean, on the others it stays as it was.

## E. On an Android phone

1. Open the site in **Chrome**. The sheet "Add {app} to your Home screen" opens by itself.
   - Chrome offers the app: one **Install app** button, then Chrome's own question. Without the offer the sheet shows
     the menu path: **⋮** → **Install and create shortcut** (earlier versions: **Add to Home screen**) → **Install**.
   - **Samsung Internet**: the big button is **Open in Chrome**, with Samsung Internet's own menu path under it. Apps it
     installs may never show the permission prompt, so Chrome is the way that works.
   - **Firefox**: **⋮** → **Add app to Home screen** → **Add**.
   - **KakaoTalk**: **Open in browser** first.
2. Open the app from the Home screen. It asks the system for notifications at once (Android needs no tap first) → **Allow**.
3. Notifications also work in an ordinary Chrome tab, without the app: the bell → **Turn on notifications**. The bell's
   sheet has **Install app** at its end for later.
4. Test as in D.4 to D.7.

## F. Checking that it arrives (the admin's test)

The admin member (`{{ADMIN_MEMBER}}`) has **Test notification** at the end of the bell's sheet.

1. Press it. The window lists every device that would get it: member, kind of device (by its push service), when it was
   registered and the answer to the last real push. A member without any device, or whose device fell out, is listed in
   red. Nothing is sent yet.
2. **Send**. Each device then shows how far it got:
   - "Accepted by Apple (201)": the push service took it.
   - "Displayed …, 2 s after sending": the phone put it on the screen and said so.
   - "Opened …": somebody pressed it.
   - **Refresh** reads the state again.
3. Read the red lines with section I. "Not yet confirmed by the device" after a minute usually means the phone is off,
   in Low Power Mode, or the app was removed.

## G. A phone that can't turn them on

Turning on has four steps: the permission (`ask`), the service worker (`worker`), the push service (`subscribe`), our
server (`save`). Each has a time limit, a failed step is tried once more with a new service worker, and then the status
line says what to do with the step and the error's name in small print (e.g. `subscribe · AbortError`).

- Ask the member for that small print, or look at the tries in `GET /api/push?state` (the admin's view): step, error,
  browser, installed app or not, how long it took.
- `ask · Timeout` or `NoAnswerYet` on Android: the prompt never came up. The sheet shows "If no prompt appears": the
  phone's **Settings** → **Notifications** → **App notifications** → turn on the browser (or the app), then press the
  button again. In Samsung Internet: **Open in Chrome**.
- `worker`: close the app completely and open it again.
- `subscribe`: the connection, or a browser that cannot register (then Chrome).
- `save · HTTP …`: our server; see its logs.
- A permission given later (a small prompt, the phone's Settings) goes on by itself when the page comes back.

## H. Sending a notice

1. Add an entry to `site/data/notices.json` (rules in [server.md](server.md#team-notices)): a new `id`, a title and body
   that can stand on a lock screen, a path of the site, the last day, and `to` if it is not for everyone.
2. `node tools/check-notices.mjs site` → `✓ notices.json: 1 notice, all fine`.
3. Merge. Within a minute of the deploy every device of those members gets it once. In the bell it stays, with a dot until
   read, until its last day. Never reuse an id: a sent id is never sent again.

## I. Common failures

| What you see | Why | Fix |
|---|---|---|
| "Notifications aren't set up on the server yet." | No `DB` binding in this environment (Production vs Preview), or no redeploy since. | B.2, then B.3 (Retry deployment). |
| "The server could not be reached." | No answer from `/api/push` in 10 s. | The connection; then open the sheet again. |
| The bell opens the "Add to Home Screen" steps on the iPhone | It is Safari, not the installed app. Notifications work only in the app opened from the Home Screen. | Follow the steps, open the app from the Home Screen. |
| "Notifications need iOS 16.4 or later." | Older iOS has no web push. | Update iOS. |
| "Notifications are off for this app. Turn them on in Settings → Notifications → …" | **Don't Allow** was tapped once; iOS never asks again. | iPhone Settings → Notifications → the app → Allow Notifications. |
| Android: "Notifications are blocked in Chrome …" | Blocked for the site, or the browser has no notifications in the phone's Settings. | The phone's Settings → Notifications → the browser (or the app) on, then the site's notification settings. |
| Samsung Internet: no prompt ever, the button seems to do nothing | Samsung Internet does not always show the prompt, least of all in an app it installed. | **Open in Chrome** and turn them on there; the old app can be removed. |
| "The push service did not answer." with `subscribe · AbortError` | The push service gave no subscription in time. | Section G. |
| Everything says on, but nothing ever arrives | The cron Worker is missing, has no trigger, no `DB` binding, or the wrong `SITE_URL`. | C, then its Logs. A `403` in the logs: the Worker and the site use different databases. |
| The test says "Refused by Apple (403 BadJwtToken)" or "(403 …)" | The token was refused. The next try makes a new one by itself. | Send again. If it stays: the VAPID subject (`{{SITE_ORIGIN}}`) must be an https address. |
| The test says "Subscription expired (410)" | The app was removed, or iOS dropped the subscription. | The member opens the app on that device: it registers again by itself. |
| "Registered with a previous server key" | The VAPID keys were rotated after that device registered. | The member opens the app on that device. |
| New events arrive, reminders do not | The event is all-day (no reminder by design), starts in less than 24 minutes, or is another member's own event. | Use a timed team event at least 31 minutes ahead. |
| Nothing for events that were already there | By design: the first tick only records what exists, so a deploy never floods anyone. | Add a new event. |
| The Home Screen icon is a grey letter, or the app opens in Safari's frame | `/manifest.webmanifest` or `/icons/…` needs a sign-in. | Keep them in the gate's `PUBLIC` list (A.6). Remove the app and add it again. |
| The install sheet comes back on every visit of a member who has the app | The installed app never told the server (`seen.app_ios` or `app_android`). | `ONCE` in the gate must list them (A.6), and `seen` must be passed to `createPush()`. |
| `lib/store.js` or `lib/site.js` cannot be resolved when the site is built | They belong to the skill `cloudflare-free-plan` and were not copied. | A.1. |
| `cal-config.js` cannot be resolved in the page | The calendar's settings file is not next to `push-util.js`. | A.1. |
| Notifications come in English though the page is in Korean | The device was saved by an earlier version of this skill, which kept no language. | Open the app once on that device: the opening tells the language. |
| Google Calendar's own additions arrive, but nothing at once: no polls, no chat, no changes | `lib/news.js` is still the empty one of the calendar, group-poll or team-chat. | A.6. |
| A notice was not sent | Its entry broke a rule (the server leaves it out), its `until` has passed, or its id was sent before. | `node tools/check-notices.mjs site`; a new id. |
| Lately says "Couldn't load this." | Google Calendar did not answer. | It shows what the polls said; **Try again**. |
| No news of polls, the chat or the weekly log, but events arrive | The switch is off on this device. | Turn it on. |
| A member who left the team still gets notifications | — | Remove them from `ALLOWED_EMAILS` and redeploy; the next tick forgets their devices. |

## J. Turning it off, and keys

- **Off for everyone:** remove the Worker's cron trigger. Devices stay registered; nothing is sent (a notice still goes
  out from the first page after a deploy; leave `notices.json` empty).
- **One device:** the member turns every switch off, or removes the app from the Home Screen (the push service then
  answers 410 and the device is forgotten).
- **Rotating keys:**
  - The tick secret can be rotated any time: `DELETE FROM push_meta WHERE k = 'tick_secret';` in the D1 console. Both
    sides make and read a new one.
  - Rotate the VAPID keys only if they leaked: delete the `vapid` and `jwt:%` rows. Each device then makes a new
    subscription the next time its app opens; the admin's view marks the ones that haven't yet.

## K. Local runs

| What | How |
|---|---|
| The server logic, offline | `node assets/tests/test-push.mjs` (fake clock, fake Google, fake Apple and Google push services, D1 on `node:sqlite`) |
| Notices and Lately, offline | `node assets/tests/test-notices.mjs`, `node assets/tests/test-lately.mjs` |
| The screens, no server | serve the repository root, open `/skills/ios-webapp-push/assets/demo/?ua=ios` (see the demo's header for all switches) |
| The words of both languages | `node assets/demo/test-words.mjs` |
| Your site with a local D1 | `npx wrangler pages dev dist --d1 DB={{D1_NAME}}`, then `curl -X POST -H "X-Push-Tick: <the value from the local D1>" http://localhost:8788/api/push/tick` to run one tick by hand |

## Without the sign-in gate

In `lib/push.js` replace `import { allowedMembers } from "./auth.js";` with `const allowedMembers = () => null;`.
Devices then belong to no member (`who` is whatever the page sends), nobody is pruned, news for named members reaches only
devices whose page sent that name, the admin's view and the test are for nobody, and the tick needs your own gate to let
`POST /api/push/tick` through with the `X-Push-Tick` header checked by `tickAllowed`.
