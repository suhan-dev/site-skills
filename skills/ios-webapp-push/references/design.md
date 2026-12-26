# Design: the bell, its sheets and the notifications

Everything uses the design system (`team-site-design-system`): `tokens.css` colours, `.dlg` dialogs that become bottom
sheets at ≤ 760 px, `.btn`, `.icon-btn`, and the iOS switch `.sw` (`--sw-on` green). All sizes are CSS px. The words
quoted here are the English ones; the header's EN | KO button changes all of them (`push-strings.js`).

## The bell

- An `.icon-btn` (30 × 30, 44 × 44 on phones) with a 17 px outline bell, first in the header's right side:
  **bell · language · light and dark · chat · Catch up** (`header-right.html` of the design system).
- An 8 px `--accent` dot at its upper right, ringed with the page colour (`.bell-dot`), while a poll waits for this
  member's answer or a notice is unread. Nobody misses a poll even with notifications off.
- Title and label "App & notifications" ("앱 · 알림"), the design system's word `bell`.
- Nobody's name and no sign-out button stand in the header: both are at the foot of what the bell opens.
- In an iPhone or iPad browser (not the installed app) the bell opens the "Add to Home Screen" sheet instead, unless a
  poll or a notice is waiting: the switches cannot work there. The foot moves there with it.

The header with the bell is at the top of every screenshot of the sheet (`bell-sheet-1440-light.png`, `test-1440-dark.png`).

## The sheet: "App & notifications"

From the top: notices, polls waiting, Lately, the status line, the switches, who has notifications on, the iPhone steps,
**Install app**, **Test notification**, the foot.

| Part | Spec |
|---|---|
| Width | `min(460px, 100vw − 32px)`; a bottom sheet at ≤ 760 px (radius 16 px on top, safe-area padding) |
| Title | 17 px / 600 / −.02em, close button 26 × 26 on `--fill` (44 px hit area on phones) |
| Notices | heading "Notices" 12 px / 600 `--ink3`; each a link: title 15 px / 600, body 12.5 px `--ink3`, hairlines; a 6 px `--accent` dot before an unread one, which stays until the sheet closes |
| Polls waiting | heading "Polls waiting for you"; each a button with `data-poll`: title 15 px / 600, its days 12.5 px `--ink3` |
| Lately | heading "Lately"; lines of one height (`--h: 50px`): title 14 px / 600 and the day it happened at the right, under it what happened and when the event is, 12.5 px `--ink3`, one line each, cut with "…". See "Lately" below |
| Status line | 13.5 px, `--ink2`, a 7 px dot before it: green `--sw-on` = on, `--accent` = install first, `--warn` = something to fix (denied, the server out of reach, a step that failed), `--ink4` = checking or a passing note |
| The step | under a failed status line: `subscribe · AbortError`, 12 px `--ink3`. What to tell whoever helps |
| Help | under it on Android when the prompt does not come: "If no prompt appears", two numbered steps, and in a browser other than Chrome a tinted **Open in Chrome**. In Samsung Internet only **Open in Chrome**, primary |
| Switch rows | full-width buttons with `role="switch"`, min-height 60 px, hairline `.5px var(--sep2)` above and below; title 15 px / 600 / −.012em, line under it 12.5 px `--ink3`; the switch 51 × 31 on the right |
| Rows while off | the switches at `opacity .55` while the device is not on: they are remembered here and sent when it subscribes |
| Disabled rows | `opacity .42` on text and switch while the device cannot use them (install, denied, server) or while saving |
| Who has them on | "Notifications on: Alex, Blair · off: Casey", 12.5 px `--ink3`, under the switches. Members, not devices |
| "Turn on notifications" | `.btn.primary`, only in the "off" state; disabled when every switch is off. In Samsung Internet a ghost button: Chrome is the way shown there |
| iPhone steps | `<details>` "On iPhone · iOS 16.4 or later" (15 px / 600, chevron 7 px); open by itself in an iPhone browser, folded elsewhere, gone inside the installed app and on Android; numbered steps 14 px, numbers 13 px / 600 `--ink4` |
| Install app, Test notification | rows of 44 px, 15 px / 600, a chevron at the right, a hairline above (`.push-more`). Install app: Android browsers only, it opens the install sheet. Test notification: the admin member only |
| Foot | one line of 44 px: the member's name (13.5 px `--ink3`, cut with "…") at the left; **Site guide** and **Sign out** (13.5 px / 500 `--ink2`, `--ink` on hover, 20 px apart) at the right. On phones **About this page** and Site guide stand on a line of their own above it |
| Closing | the cross, Esc, a press that begins and ends outside, on phones a pull down (`sheetDialogs()`); the page behind is held at every width |
| Focus | the sheet itself takes the focus when it opens (no ring on the close button after a tap); Tab reaches every control |

At 320 px the foot has 288 px: "이 화면 안내" (about 78) and "사이트 안내" (72) on the first line, the name and "로그아웃" (54) on the
second. "About this page" is for phones, whose header has no room for the question mark. Both show only when the site has a guide
(first-visit-spotlight-guide, `helpItems` and `menuItem`); without one the name and Sign out stay on one line. A site
without a sign-in leaves the name and the link out of the markup, one with none of the three the whole line. "Sign out"
goes to `/__logout`; before that `onSignOut` runs, at most 1.5 s, so that nothing the browser kept for the member is
left behind.

The switches are all **on by default** and saved **per device**:

| Switch | Line under it | Korean |
|---|---|---|
| New events | When someone adds, changes or cancels an event | 새 일정 · 누군가 일정을 추가하거나 바꾸거나 취소하면 |
| 30 minutes before | Before the team's events and your own | 30분 전 · 팀 일정과 내 일정마다 |
| Polls and team news | When somebody looks for a time | 투표와 팀 소식 · 누군가 일정 투표를 올리면 |
| Team chat | When someone writes a message or a comment | 팀 채팅 · 메시지나 코멘트가 올라오면 |
| Weekly log | 21:00 on the last day of the week, if your log is still empty | 주간 일지 · 주의 마지막 날 21:00에 일지가 아직 비어 있으면 |

The third row is in the markup only on a site with such a tool (group-poll), the fourth only with team-chat, the fifth
only with weekly-research-log. Before the device is subscribed the switches are only kept in this browser and sent along
when it subscribes. A switch moves at once and moves back if saving fails ("Couldn't save. Try again.").

### Status lines (one per state)

| State | When | English |
|---|---|---|
| `install` | iPhone or iPad browser, not installed | Add the app to your Home Screen to get notifications. |
| `kakao` | inside KakaoTalk's browser (iPhone; Android says "your browser") | Open this page in Safari to install the app. |
| `oldios` | iOS below 16.4 | Notifications need iOS 16.4 or later. |
| `nosupport` | no service worker, PushManager or Notification | This browser can't show notifications. |
| `checking` | while asking the server | Checking… |
| `server` | no `DB` binding (or no key) | Notifications aren't set up on the server yet. |
| `lost` | no answer from the server in 10 s | The server could not be reached. Check the connection and open this window again. |
| `denied` | permission refused; the words fit the place: the iPhone app, Chrome's app, an Android browser, Samsung Internet, a computer's browser by name | Notifications are off for this app. Turn them on in Settings → Notifications → {app}. · Notifications are blocked for this site in the settings of {browser}. |
| `off` | can subscribe, has not | Notifications are off on this device. |
| `on` | the server has this device | Notifications are on for this device. |
| note | while turning on, saving, an error | Waiting for your answer to the permission prompt… · Registering this device… · Trying once more… · Saving… · Couldn't save. Try again. |

### What to do when a step fails

| Step | Advice |
|---|---|
| `ask` | The permission prompt was not answered. Press the button again and choose Allow. (On a computer: …or allow notifications from the icon beside the address.) |
| `worker` | The notification service did not start. Close the app completely, open it again and press the button. |
| `subscribe` | The push service did not answer. Check the connection and press the button again. (Android browsers other than Chrome: open this site in Chrome.) |
| `save` | The registration could not be saved on the server. Check the connection and press the button again. |

Korean strings are in `assets/site/js/push-strings.js`. Use the Korean iOS and Android labels there ("공유", "홈 화면에 추가",
"웹 앱으로 열기", "추가"), and the English ones in English. Terms like Safari and Chrome stay English.

## Lately

The last seven days, newest first, at most 12 lines: new, changed and cancelled events, new polls, and lines the site adds
itself (`setOwn`: a new log, a new page). One line per event, with the last thing that happened to it.

- Each line: the title (a series' name for a cancelled date of it; "New poll" or "Recurring event" when there is none),
  the day it happened at the right, and under it "New event · Mon 12/28 10:00–11:00" in the one shape of dates
  ("12/28 (월) 10:00–11:00" in Korean).
- A line leads where a notification would: the event (`/?event=…&date=…#calendar`), the day of a cancelled event or a
  series, the poll. More than two lines of the site's own on one day are one line, "3 new items", with their titles under it.
- **It never makes the sheet jump.** The answer comes after the sheet is open, so the list keeps the room it needed last
  time (`site_lately`, 2 to 4 lines) and shows no more than fits; the rest waits behind "N more" in the last line's place.
  Every line and the button have one height (`--h`), and the list keeps its height while it waits.
- Opened again within 30 seconds: what was read a moment ago stands. Without an answer: "Couldn't load this." with
  **Try again**, and what was known stays. Nothing at all: "Nothing new in the last 7 days."

## The install sheet: "Add {app} to your Home Screen"

| Part | Spec |
|---|---|
| When | in a phone's browser (iPhone, iPad, Android), **at each new visit** (once per browser session, `site_install`), about 0.5 s after the page opens (after `intro:done` when the intro shows), before the site guide; never while another dialog is open; also from the bell there |
| Until | the member has opened the installed app on such a phone: the app tells the server (`POST /api/me { seen: "app_ios" }` or `"app_android"`), so no browser of that member offers it again. If the server cannot say (`seen` is null), it never opens by itself |
| Width | `min(440px, 100vw − 32px)`; a bottom sheet on phones |
| Title | 20 px / 700 / −.022em, balanced wrapping; under it one line, 14 px `--ink3` |
| Steps (Safari) | 1 Tap **Share** (with Safari's Share glyph). If it isn't there, tap **⋯** first. · 2 Scroll down and tap **Add to Home Screen**. · 3 Keep **Open as Web App** on if it shows, then tap **Add**. · 4 Open **{app}** (with the app's own icon, 1.3 em, rounded) from your Home Screen. |
| Steps (KakaoTalk, iPhone) | 1 KakaoTalk can't add apps. Open this page in Safari first. + a tinted **Open in Safari** button (`kakaotalk://web/openExternal?url=…`) · 2 Tap **Share** → **Add to Home Screen**. · 3 and 4 as above |
| Android, Chrome | "Add {app} to your Home screen" (Android writes "Home screen"). Under it: "The app opens from your Home screen. Notifications also work without it: turn them on from the bell." One big **Install app** button when Chrome offers it (Chrome's own question follows); else the menu path: **⋮** → **Install and create shortcut** → **Install** → open it. Once accepted: "{app} will be added to your Home screen shortly." and the sheet goes |
| Android, Samsung Internet | the line says that its apps may not show the permission prompt and Chrome is recommended; the big button **Open in Chrome** (an `intent://` link that opens this sheet there); under it, Samsung Internet's own way in one line: **≡** → **Add page to** → **Home screen** → **Add** |
| Android, Firefox | **⋮** → **Add app to Home screen** → **Add** → open it |
| Android, KakaoTalk | "Apps can't be installed from KakaoTalk. Open this page in your browser." and **Open in browser** |
| Steps text | 15 px, line-height 1.45; numbers in `--ink4` |
| Buttons | desktop and iPad: "Not now" (plain) and "Got it" (primary), 36 px, right-aligned. Phones: the primary button full width 50 px 16 px / 600, "Not now" under it 44 px, both within thumb reach. No close cross. A big button that leaves for another browser closes the sheet after it |
| Foot | the same line as in the sheet, under the buttons with a hairline, when the bell opened it; not when it opened by itself |
| Focus | the sheet takes the focus (no ring on a tap-first screen) |

| Safari, 390 | KakaoTalk, 390 | Android Chrome, 390, dark |
|---|---|---|
| ![Safari](../screenshots/install-safari-390-light.png) | ![KakaoTalk](../screenshots/install-kakao-390-light.png) | ![Android](../screenshots/install-android-390-dark.png) |

## The installed app

- Opens standalone (no browser bars). The status bar takes the colour of what is under it (`paintStatusBar()` in the
  design system's `theme.js`): the intro's dark stage, then the page. `start_url` `/?app=1` marks a window opened from the
  icon, for the phones whose apps do not say `display-mode: standalone`.
- **It asks at its first opening** (`askInApp`, or `welcome()` for first-visit-spotlight-guide), once the member is
  signed in and nothing else is open:
  - iPhone (which wants a tap): a short sheet, "Receive notifications for new events and polls", with **Turn on
    notifications** and **Later**. If the registration stops, the advice stands above the button, which tries again.
  - Android: the system's question at once. If it has not come up after 8 s while the page has the focus, the sheet opens.
  - An app that Samsung Internet installed: the sheet with **Open in Chrome**.
  - **Later**, a press outside, a pull down: not again that day. An iPhone is asked once more on a later day, then never
    again; Android at every opening until there is an answer (`push_app_ask`).
- A device with the permission that is not registered (it stopped halfway, or its subscription fell out) is registered at
  the next opening without asking, at most every 10 minutes (`push_auto`).

## The test window (the admin member)

| Part | Spec |
|---|---|
| Width | `min(460px, 100vw − 32px)`; a bottom sheet on phones |
| Before sending | "Send a test notification to all registered devices (3)?", then one row per device: the member (15 px / 600), the kind of device at the right ("iPhone, iPad or Mac", "Android or Chrome", 12.5 px `--ink3`), and lines under it, 13 px `--ink2`: registered when, the answer to the last real push. A device with an older server key, a member whose device fell out, and a member without any device have a red line (`--bad`). **Cancel** and **Send** |
| After sending | "Results of the test sent {day time}", then per device: the push service's answer with its code and reason ("Accepted by Apple (201)", "Refused by Apple (403 BadJwtToken)", "Subscription expired (410)"), "Displayed …, 2 s after sending", and "Opened …" (bold `--ink`) or "Not opened yet". **Send again** and **Refresh** |
| Errors | "Another test can be sent one minute after the last." · "The list of devices has changed. Review it again." (the new list is shown) |
| Focus | the window takes the focus when it opens |

![The test window after a test, 1440, dark](../screenshots/test-1440-dark.png)

## The notifications

| | New event | 30 minutes before | Many at once | Team news, e.g. a poll |
|---|---|---|---|---|
| Title | New event | In 30 minutes | New events | Find a time |
| Body | `Tue 12/22 · 10:50 · Weekly sync` (all-day: `Tue 12/22 · Weekly sync`) | `Tue 12/22 · 10:50 · Design review` | `5 events added · from Tue 12/22` | the tool's own words: the poll's title and its days |
| Korean title | 새 일정 | 30분 뒤 시작 | 새 일정 | 일정 투표 |
| Korean body | `12/22 (화) · 10:50 · Weekly sync` | `12/22 (화) · 10:50 · Design review` | `일정 5개 추가 · 12/22 (화)부터` | the same in Korean |
| Tap opens | `/?event=<id>&date=<day>#calendar`: that day, the event open, no intro | same | `/?date=<first day>#calendar` | the tool's own address: `/?poll=<id>#calendar` |
| Switch | New events | 30 minutes before (the team's events to all, a member's own to that member) | New events | Polls and team news |

| | Event changed | Event cancelled | Chat message | Weekly log | Team notice | Test |
|---|---|---|---|---|---|---|
| Title | Event changed | Event cancelled | the writer's name | Week N log | the notice's title | Test notification |
| Body | the new time with its end and the title, `Wed 12/23 · 14:00–15:00 · Design review` | what it was | the message, cut at 140 characters | Your log for this week is still empty. The week closes at midnight. | the notice's body | If you can see this, tap it to open it. |
| When | once, 5 minutes after the first change, with the last state | at once, while it is still to come | at once | 21:00 on the week's last day | within a minute of the deploy | when the admin sends it |
| Tap opens | the event | its day | `/?chat=<id>` | `/#records/<N>` | its path, `?notice=<id>` marks it read | `?test=<n>` tells the admin it was pressed |
| Replaces | the last one of the same event, and sounds again | the same | the last one of the chat, and sounds again | — | — | — |
| Switch | New events | New events | Team chat | Weekly log | none | none |

- In the language that the device's page is set to (EN | KO), whatever the others read. The event's own title, a notice
  and a chat message stay as they were written.
- The team's time zone. The event's title is cut at 70 characters, the text of team news at 140.
- **Never** a place, a note, a guest, an email address or a member's name: a lock screen is public. The chat is the one
  exception, because a message without its writer says nothing; it has a switch of its own.
- The icon is the app icon (iOS shows it by itself; Android and desktops use `/icons/app-192.png`).
- The same tag replaces an older notification instead of stacking. The chat and a changed event sound again
  (`renotify`); the rest replace quietly.
- While a page of the site is on the screen, Chromium browsers show no chat notification; every open page loads the
  message at once instead (`site:chat`).
- A tap while the site is already open focuses that window and sends `{ type: "app:open", url }` to the page (no
  reload); otherwise it opens the app at that address.

## Light, dark, reduced motion

Every dialog follows the theme through the tokens. Reduced motion: no sheet animation, the switch and the chevron jump
(components.css and push.css). Screenshots:

- `bell-sheet-390-light.png`: the installed app, on, one switch off, a notice, Lately;
- `bell-sheet-390-dark.png`: Korean, off, with a poll waiting;
- `bell-sheet-1440-light.png`: desktop, the iPhone steps folded, Test notification at the end;
- `install-android-390-dark.png`: Chrome on Android with its Install button;
- `test-1440-dark.png`: the test window after a test.
