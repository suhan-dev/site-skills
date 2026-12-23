# Decisions: what changed on the way, and why

| Before or asked for | Shipped | Why |
|---|---|---|
| A native app | A web app added to the Home Screen | iOS 16.4+ gives Home Screen web apps real push notifications. No App Store, no build, the same site. |
| Instructions for every platform | iPhone only (Safari and KakaoTalk paths) | The owner asked for iPhone instructions only, and links arrive in KakaoTalk. Android and desktops simply work with the bell. |
| KakaoTalk users told to "open in Safari" in text | An **Open in Safari** button (`kakaotalk://web/openExternal?url=…`) as step 1, with the ⋯ menu path as a fallback | KakaoTalk's in-app browser cannot add to the Home Screen, and the menu path is hard to find. |
| Notifications in English for everybody | Each device's own language, saved with the device | One switch, one language, on the lock screen too. |
| Two switches, events only | A third one, "Polls and team news", with two ways in: `notifyMembers()` at once, `lib/due.js` for what has come due | A poll that nobody hears of gets no answers, and each kind can be turned off by itself. One item with one key for both ways, so nothing comes twice. |
| Lines to take out of comments in the calendar's code | One file, `lib/news.js`, that the calendar, the polls and the chat all call: empty in those skills, the real one here | Three features are connected by copying one file, and the tests run the code that ships. |
| New events only | A changed or deleted event too, under the same switch. A change waits five minutes, a deletion does not | Somebody who comes to a meeting that has moved was told too little. Whoever drags an event around tells the others once, with where it ended up. |
| No notifications for the chat | One for each message, one tag, a switch of its own | A question in the chat waits for an answer that may take a day otherwise. One tag keeps the lock screen to one line; who writes a lot at the table turns it off there. |
| Each tool sends its own notifications | A tool only says what is due; `lib/push.js` decides who gets it, once, in which language | One queue, one set of rules for what may stand on a lock screen. A tool that fails costs only its own news. |
| Old jobs deleted with every tick | Once an hour | Both deletes read the whole table. 1,440 times a day, a table of 3,500 rows uses up D1's free rows by itself, and then every database of the account stops until midnight UTC. |
| The table code inside `push.js` | `lib/store.js` of `cloudflare-free-plan`, shared by every feature with a table | It also adds the new columns to a table that has rows, so nobody has to sign up again after an update. |
| New events kept for a day by the push service, whatever they said | Until the news is over, at most a day | A phone that was off gets no call to a poll that has ended. |
| A server push library | RFC 8291 / 8292 written with WebCrypto, tested against the RFC vector | Pages Functions have no Node crypto; a 120-line file checked against the RFC's test vector is easier to trust than a dependency. |
| VAPID subject `mailto:` an address | The site's https origin | RFC 8292 allows it, and no personal address ends up in code or in push services' logs. |
| VAPID keys and a cron secret as Cloudflare variables | Both made inside D1 on first use | Nothing to generate, paste or leak; nobody copies a secret by hand. |
| A cron on Pages | A tiny companion Worker with a `* * * * *` trigger that calls the tick | Pages has no cron. All logic stays in the site; the Worker only knocks. |
| Notify on deploy or for existing events | The first tick only records a baseline | A deploy must never flood the team. |
| One notification per date of a recurring event | A series counts once | A weekly meeting is one event to the people in it. |
| Many single notifications when a schedule is imported | More than 3 at once → one "N events added" | Ten buzzes in a row teach people to turn notifications off. |
| Reminders 26–30 minutes before | 24–30.5 minutes, once per (event, start, device) | A wider window survives a late or skipped minute tick; the key keeps it to one. |
| A reminder fixed when queued | Checked again before sending; a moved event gets a new one | Events move. A reminder for the old time is worse than none. |
| "Send a test notification" button in the sheet | Removed, with its API and strings | Once the real notifications worked it only added an endpoint to secure and a control to explain; the sheet keeps the two switches. |
| The install steps only inside the sheet | A pop-up once per member in iPhone browsers, ~0.5 s after the page, before the site guide | Steps inside a sheet are seen only by people who already look for them. Shown once, kept in the browser **and** in D1, so a second device does not nag. |
| The full site tour inside the newly installed app | The notifications sheet once instead | The installed app has its own empty storage; the member has seen the tour in Safari already, and the one thing to do in the app is to turn notifications on. |
| A password gate with session cookies (the app asked for the password after iOS closed it) | Google sign-in with 180-day sessions (`google-signin-team-gate`) | An installed app that forgets you after every notification tap is useless. Devices now belong to a member and are dropped when the member leaves the list. |
| Name and sign-out in the header; "Site guide" in a menu under the name | All three at the foot of the bell's sheet | The header keeps only what is used every day. The account is needed rarely, and at the foot of a sheet it has room for words. |
| Sign out as a plain link | `onSignOut` runs before the page leaves | What a browser keeps so that the site opens fast (the calendar's last answer) would stay on a shared computer. |
| The bell's title in English in both languages | It follows the EN \| KO button like the rest of the header | One switch, one language. |
| The full project name under the icon | A one-word short name | iOS cut the full name with "…". |
| A flat icon candidate | A rendered one, in the intro's materials | "Flat" was the look already rejected for the intro. |
