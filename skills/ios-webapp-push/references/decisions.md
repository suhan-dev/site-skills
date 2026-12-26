# Decisions: what changed on the way, and why

| Before or asked for | Shipped | Why |
|---|---|---|
| A native app | A web app added to the Home Screen | iOS 16.4+ gives Home Screen web apps real push notifications. No App Store, no build, the same site. |
| Instructions for iPhone only (Safari and KakaoTalk paths); Android "simply works with the bell" | Steps for each Android browser too: one **Install app** button in Chrome, **Open in Chrome** first in Samsung Internet, the menu path in Firefox, **Open in browser** in KakaoTalk; **Install app** at the end of the sheet | Team members came with Android phones. Samsung Internet, the default browser on many of them, may never show the permission prompt, least of all in an app it installed: Chrome is the way that works, so it is the big button there. |
| KakaoTalk users told to "open in Safari" in text | An **Open in Safari** button (`kakaotalk://web/openExternal?url=…`) as step 1, with the ⋯ menu path as a fallback | KakaoTalk's in-app browser cannot add to the Home Screen, and the menu path is hard to find. |
| The install pop-up once per member in iPhone browsers, kept in the browser and in D1 (`seen.install`) | At each new visit in a phone's browser, until the member has opened the installed app on such a phone (`seen.app_ios`, `seen.app_android`, told by the app itself) | "Once" was spent on members who pressed "Not now" and never came back to it. What counts is that the app is on the phone, and only the app can say that. Once per browser session, so it never comes twice in one visit. |
| The full site tour, then the sheet opened once by itself, in the newly installed app | The app asks at its first opening: the system's question on Android, one short sheet with one button on iPhone | The one thing to do in the app is to turn notifications on. Opening the whole sheet asked the member to find the button; one question with one button is answered. "Later" waits a day; an iPhone is asked once more, then never. |
| Turning on as one call that either worked or hung | Four steps (ask, worker, subscribe, save), each with a time limit; a failed step tried once more with a new service worker; then advice for that step, with the step and the error's name in small print | Some Android browsers never answer one of the steps, and the page then waited for ever with "Registering this device…". The small print is what a member can read out to whoever helps. |
| Nobody knew why a phone could not turn them on | Each try is kept on the server (`push_tries`: step, error, browser, app or not, how long), member ids only | Without it the only help was "try again". At most 40 a member an hour, cleared after 60 days. |
| "Send a test notification" button in the sheet, then removed with its API and strings | Back, for the admin member only, as a window that shows the devices first and then how far the test got on each: accepted, shown on the screen, pressed | The first button only said "sent" when the push service took it, which proved little and added an endpoint to secure. A test that follows the push to the screen and the press answers "does it reach Blair's phone?", which became the question once Android phones came. One person needs it, so one person sees it. |
| The push service's answer forgotten | Kept with the device and with each message; `push_gone` keeps that a device fell out (a hash of its address) | "It never came" could not be told apart from "Apple refused it" or "the phone was removed". The page uses `gone` to make a new subscription by itself. |
| A new VAPID token for every push | One per push service, kept 12 hours, used for 11 | Apple asks not to make a new one more than once an hour. A 401 or 403 drops the kept one and tries once more. |
| Urgency `normal`, a day to live, for everything | Urgency `high` for every kind; the TTL ends when the news does | An iPhone in Low Power Mode or an Android phone at rest held "normal" pushes back for a long time; a reminder that comes after the start is worse than none. |
| No way to know whether a push arrived | `sw.js` sends the push's number back once the notification is on the screen (`push_sent.got_at`) | The only honest "it arrived". |
| Notifications in English for everybody | Each device's own language, saved with the device and told at each opening | One switch, one language, on the lock screen too. Every kind's words are in `WORDS`. |
| Two switches, events only | A third one, "Polls and team news", with two ways in: `notifyMembers()` at once, `lib/due.js` for what has come due | A poll that nobody hears of gets no answers, and each kind can be turned off by itself. One item with one key for both ways, so nothing comes twice. |
| Lines to take out of comments in the calendar's code | One file, `lib/news.js`, that the calendar, the polls and the chat all call: empty in those skills, the real one here | Three features are connected by copying one file, and the tests run the code that ships. |
| New events only | A changed or cancelled event too, under the same switch. A change waits five minutes, a cancellation does not | Somebody who comes to a meeting that has moved was told too little. Whoever drags an event around tells the others once, with where it ended up. |
| No notifications for the chat | One for each message, one tag, a switch of its own; a deleted message takes back what still waits | A question in the chat waits for an answer that may take a day otherwise. One tag keeps the lock screen to one line; who writes a lot at the table turns it off there. |
| No reminder about the weekly log | "Weekly log" at 21:00 on the week's last day, only to members whose log is still empty, with its own switch | The log is written on the last evening or not at all. One push to those who need it, three hours before the week closes. |
| Messages from the team in the chat | Team notices in `site/data/notices.json`: pushed once with the deploy, kept in the bell with a dot until read | A chat message scrolls away. A notice stays until its day is over, and whoever may merge decides what is sent. |
| What happened lately seen once in a notification, then nowhere | **Lately** at the top of the sheet: seven days of events and polls, from Google Calendar's own record | A moved or cancelled event, or a poll, was gone from view once its notification was swiped away, and members with notifications off never saw it at all. |
| A poll waiting for an answer known only to those with notifications on | A dot on the bell and the list at the top of the sheet | Nobody misses a poll, notifications or not. |
| Who has notifications on unknown | One line under the switches: "Notifications on: Alex, Blair · off: Casey" | A team decides how to reach somebody by knowing whether a push reaches them. |
| Each tool sends its own notifications | A tool only says what is due; `lib/push.js` decides who gets it, once, in which language | One queue, one set of rules for what may stand on a lock screen. A tool that fails costs only its own news. |
| Old jobs deleted with every tick | Once an hour | Both deletes read the whole table. 1,440 times a day, a table of 3,500 rows uses up D1's free rows by itself, and then every database of the account stops until midnight UTC. |
| The table code inside `push.js` | `lib/store.js` of `cloudflare-free-plan`, shared by every feature with a table | It also adds the new columns to a table that has rows, so nobody has to sign up again after an update. |
| New events kept for a day by the push service, whatever they said | Until the news is over, at most a day | A phone that was off gets no call to a poll that has ended. |
| A server push library | RFC 8291 / 8292 written with WebCrypto, tested against the RFC vector | Pages Functions have no Node crypto; a short file checked against the RFC's test vector is easier to trust than a dependency. |
| VAPID subject `mailto:` an address | The site's https origin | RFC 8292 allows it, and no personal address ends up in code or in push services' logs. |
| VAPID keys and a cron secret as Cloudflare variables | Both made inside D1 on first use | Nothing to generate, paste or leak; nobody copies a secret by hand. |
| A cron on Pages | A tiny companion Worker with a `* * * * *` trigger that calls the tick | Pages has no cron. All logic stays in the site; the Worker only knocks. |
| Notify on deploy or for existing events | The first tick only records a baseline | A deploy must never flood the team. |
| One notification per date of a recurring event | A series counts once | A weekly meeting is one event to the people in it. |
| Many single notifications when a schedule is imported | More than 3 at once → one "N events added" | Ten buzzes in a row teach people to turn notifications off. |
| Reminders 26–30 minutes before | 24–30.5 minutes, once per (event, start, device) | A wider window survives a late or skipped minute tick; the key keeps it to one. |
| A reminder fixed when queued | Checked again before sending; a moved event gets a new one | Events move. A reminder for the old time is worse than none. |
| A password gate with session cookies (the app asked for the password after iOS closed it) | Google sign-in with 180-day sessions (`google-signin-team-gate`) | An installed app that forgets you after every notification tap is useless. Devices now belong to a member and are dropped when the member leaves the list. |
| Name and sign-out in the header; "Site guide" in a menu under the name | All three at the foot of the bell's sheet | The header keeps only what is used every day. The account is needed rarely, and at the foot of a sheet it has room for words. |
| Sign out as a plain link | `onSignOut` runs before the page leaves | What a browser keeps so that the site opens fast (the calendar's last answer) would stay on a shared computer. |
| The bell's title in English in both languages | It follows the EN \| KO button like the rest of the header | One switch, one language. |
| The full project name under the icon | A one-word short name | iOS cut the full name with "…". |
| A flat icon candidate | A rendered one, in the intro's materials | "Flat" was the look already rejected for the intro. |

## Bugs and their fixes

| What went wrong | Why | Fix |
|---|---|---|
| A deleted event told nobody, so somebody could come to a meeting that was off | Only additions and changes were sent | "Event cancelled" at once to the others, while the event is still to come (`notifyCancelled`, `lib/push.js:520`). Its tap opens the day, because the event is gone. |
| "In 30 minutes" about one member's own event went to the whole team | Reminders went to every device | `memberOf()` reads whose it is as the calendar shows it (owner, else colour): that member alone; the team's and official ones to all. |
| A moved place was not told | Only title, day and time counted | `location` is in `TOLD` (`lib/push.js:476`). A new note or colour still tells nobody. |
| A change "to 15:00" did not say until when | The text had only the start | `spanText()` says the end too: `14:00–15:00`, or both days for one that runs over midnight. |
| A second change could vanish | Its job got the same key (kind, event, due time, device) as one that had just been sent, and `INSERT OR IGNORE` dropped it | The due time steps back one millisecond until the key is free (`due--`, `lib/push.js:503` and `:530`). |
| Every push was in English | No language was kept with a device | `push_subs.lang`, told when the device registers, at each opening (`?read`) and once when it changes; words for every kind in both languages. A device from before counts as English until its next opening. |
| On some Android phones "Turn on notifications" hung for ever | A step of the browser never answered (Samsung Internet's `getSubscription`, a prompt that never came up) | A time limit per step (`LIMIT` in `site/js/push.js`), one more try with a new service worker, then advice; after 15 s without an answer to the prompt the help shows while it keeps waiting. |
| A phone whose subscription had fallen out still showed "on" | The page trusted its own subscription; iOS never tells a page that it changed | `?read` answers `gone` (from `push_gone`) and the page makes a new subscription by itself; `sw.js` also handles `pushsubscriptionchange` where the browser says it. |
| After the VAPID keys were made again, old devices got nothing and nobody knew | Their subscriptions were made with the old key | Each device keeps a hash of its key (`key_id`); the page compares it with the server's and subscribes again; the admin's view marks the old ones. |
| Pushes could be held back on a phone in Low Power Mode or at rest | They went out with urgency `normal` | Urgency `high` for every kind (`lib/push.js:707`). |
| A new VAPID token was made for every push | Apple asks for a new one at most once an hour ("Sending web push notifications in web apps and browsers") | One token per push service, used for 11 of its 12 hours (`authFor`, `lib/push.js:146`); a refused one is dropped and the job tried once more. |
| A chat notification came up over a page that showed the chat already | The service worker showed every push | In Chromium, which allows it while a page is visible, the chat's notification is skipped and every open page loads the message (`site:chat`). iOS still shows it: it stops sending to sites with silent pushes. |
| A window opened from the app's icon in Samsung Internet looked like a browser tab | Its apps did not always say `display-mode: standalone` | The manifest's `start_url` is `/?app=1`; `head.html` keeps it as `site_app` for the visit. |
| Chrome's Install button did not show on a fast page | `beforeinstallprompt` came before the modules had loaded | `head.html` keeps the event early as `window.siteInstall` and fires `site:install`; the sheet waits up to 1.2 s for it before it shows the menu path instead. |
| The answer of "Lately" made everything under it jump | The list grew when the answer came | The list keeps the room it needed last time (2 to 4 lines), and the rest waits behind "N more". |

## Changes made in porting the source

| In the source | Here | Why |
|---|---|---|
| The admin was one named member | `{{ADMIN_MEMBER}}` in `lib/push.js` and `createPush({ admin })` | A placeholder like the others. |
| The test notification in Korean only | In each device's language (`MESSAGE` in `lib/push-test.js`) | The rest of the notifications already are. |
| The weekly-log reminder inside the tick of `lib/push.js` | `lib/logs.js` with `logReminders`, listed in `lib/due.js` like any other tool | A site without weekly-research-log copies nothing of it; the tick stays the same for every site. |
| Lately's own lines were the source's reports, from its build | `setOwn([{ title, date, href, label }])` for any line the site knows | Another site has other things to announce. |
| The notice check was part of the source's build script | `tools/check-notices.mjs`, with `check()` of `lib/notices.js` | The same rules as the server, without a build script. |
| The zone in each file | Read from the calendar's `cal-config.js` (`push-util.js`) | One place to fill on the page side, and the demo runs with the calendar demo's filled copy. |
| `#push-help`, `#push-who` for the Android help and the members line | `#push-hint`, `#push-reach` | This skill already uses `#push-help` (About this page) and `#push-who` (the member's name). |
| The test window took the focus on its close button | The window takes the focus, as the other sheets do | No focus ring after a tap. |
