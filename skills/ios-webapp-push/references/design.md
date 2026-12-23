# Design: the bell, the sheet, the pop-up and the notifications

Everything uses the design system (`team-site-design-system`): `tokens.css` colours, `.dlg` dialogs that become bottom
sheets at ≤ 760 px, `.btn`, `.icon-btn`, and the iOS switch `.sw` (`--sw-on` green). All sizes are CSS px. The words
quoted here are the English ones; the header's EN | KO button changes all of them (`push-strings.js`).

## The bell

- An `.icon-btn` (30 × 30, 44 × 44 on phones) with a 17 px outline bell, first in the header's right side:
  **bell · language · light and dark · chat · Catch up** (`header-right.html` of the design system).
- Title and label "App & notifications" (앱 · 알림), the design system's word `bell`.
- Nobody's name and no sign-out button stand in the header: both are at the foot of what the bell opens.
- In an iPhone or iPad browser (not the installed app) the bell opens the "Add to Home Screen" pop-up instead of the
  sheet: the switches cannot work there. The foot moves there with it.

(The screenshots below were taken before the account moved out of the header and before the third and the fourth switch.)

![Header with the bell, dark](../screenshots/header-1440-dark.png)

## The sheet: "App & notifications"

| Part | Spec |
|---|---|
| Width | `min(460px, 100vw − 32px)`; a bottom sheet at ≤ 760 px (radius 16 px on top, safe-area padding) |
| Title | 17 px / 600 / −.02em, close button 26 × 26 on `--fill` (44 px hit area on phones) |
| Status line | 13.5 px, `--ink2`, a 7 px dot before it: green `--sw-on` = on, `--accent` = install first, `--warn` = something to fix, `--ink4` = checking or a passing note |
| Switch rows | full-width buttons with `role="switch"`, min-height 60 px, hairline `.5px var(--sep2)` above and below; title 15 px / 600 / −.012em, line under it 12.5 px `--ink3`; the switch 51 × 31 on the right |
| Disabled rows | `opacity .42` on text and switch while the device cannot use them (install, denied, server) or while saving |
| "Turn on notifications" | `.btn.primary`, only in the "off" state; disabled when every switch is off |
| iPhone steps | `<details>` "On iPhone · iOS 16.4 or later" (15 px / 600, chevron 7 px); open by itself in an iPhone browser, folded elsewhere, gone inside the installed app; numbered steps 14 px, numbers 13 px / 600 `--ink4` |
| Foot | one line of 44 px: the member's name (13.5 px `--ink3`, cut with "…") at the left; **Site guide** and **Sign out** (13.5 px / 500 `--ink2`, `--ink` on hover, 20 px apart) at the right. On phones **About this page** and Site guide stand on a line of their own above it. The switches' last hairline stands above it; after the iPhone steps it brings its own |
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
| New events | When someone adds, moves or deletes an event | 새 일정 · 누군가 일정을 추가하거나 바꾸거나 지우면 |
| 30 minutes before | Before each timed event | 30분 전 · 시각이 정해진 일정마다 |
| Polls and team news | When somebody looks for a time | 투표와 팀 소식 · 누군가 일정 투표를 올리면 |
| Chat messages | When someone writes in the team chat | 채팅 메시지 · 누군가 팀 채팅에 글을 쓰면 |

The third row is in the markup only on a site with such a tool (group-poll), the fourth only with team-chat. Before the device is subscribed the
switches are only kept in this browser and sent along when it subscribes. A switch moves at once and moves back if
saving fails ("Couldn't save. Try again.").

### Status lines (one per state)

| State | When | English |
|---|---|---|
| `install` | iPhone or iPad browser, not installed | Add the app to your Home Screen to get notifications. |
| `kakao` | inside KakaoTalk's browser | Open this page in Safari to install the app. |
| `oldios` | iOS below 16.4 | Notifications need iOS 16.4 or later. |
| `nosupport` | no service worker, PushManager or Notification | This browser can't show notifications. |
| `checking` | while asking the server | Checking… |
| `server` | no `DB` binding (or no key) | Notifications aren't set up on the server yet. |
| `denied` | permission refused (iOS: names the Settings path) | Notifications are off for this app. Turn them on in Settings → Notifications → {app}. |
| `off` | can subscribe, has not | Notifications are off on this device. |
| `on` | the server has this device | Notifications are on for this device. |
| note | saving, an error | Saving… · Couldn't save. Try again. |

Korean strings are in `assets/site/js/push-strings.js`. Use the Korean iOS labels there (공유, 홈 화면에 추가,
웹 앱으로 열기, 추가), and the English iOS labels in English. Terms like Safari stay English.

## The pop-up: "Add {app} to your Home Screen"

| Part | Spec |
|---|---|
| When | in an iPhone or iPad browser, **once per member**, about 0.5 s after the page opens (after `intro:done` when the intro shows), before the site guide; never while another dialog is open; also from the bell there |
| "Once" | kept twice: in this browser (`install_seen_<member>` in `localStorage`) and on the server (`member_seen`, `POST /api/me { seen: "install" }`), so a second device or browser does not show it again. If the server cannot say (`seen` is null), it never opens by itself. |
| Width | `min(440px, 100vw − 32px)`; a bottom sheet on phones |
| Title | 20 px / 700 / −.022em, balanced wrapping; under it "Add it as an app to get notifications." 14 px `--ink3` |
| Steps (Safari) | 1 Tap **Share** (with Safari's Share glyph). If it isn't there, tap **⋯** first. · 2 Scroll down and tap **Add to Home Screen**. · 3 Keep **Open as Web App** on if it shows, then tap **Add**. · 4 Open **{app}** (with the app's own icon, 1.3 em, rounded) from your Home Screen. |
| Steps (KakaoTalk) | 1 KakaoTalk can't add apps. Open this page in Safari first. + a tinted **Open in Safari** button (`kakaotalk://web/openExternal?url=…`) · 2 Tap **Share** → **Add to Home Screen**. · 3 and 4 as above |
| Steps text | 15 px, line-height 1.45; numbers in `--ink4` |
| Buttons | desktop and iPad: "Not now" (plain) and "Got it" (primary), 36 px, right-aligned. Phones: "Got it" full width 50 px 16 px / 600, "Not now" under it 44 px, both within thumb reach. No close cross. |
| Foot | the same line as in the sheet, under the buttons with a hairline, when the bell opened the pop-up; not when it opened by itself |
| Focus | the sheet takes the focus (no ring on a tap-first screen) |

| Safari, 390 | KakaoTalk, 390 |
|---|---|
| ![Safari](../screenshots/install-safari-390-light.png) | ![KakaoTalk](../screenshots/install-kakao-390-light.png) |

## The installed app

- Opens standalone (no Safari bars). The status bar takes the colour of what is under it (`paintStatusBar()` in the
  design system's `theme.js`): the intro's dark stage, then the page.
- iOS gives the installed app its own storage, separate from Safari, so local flags start empty. On its first start
  on a device the sheet opens once by itself (0.4 s after the page), so "Turn on notifications" is one tap away. This
  replaces the site guide there; the guide stays at the foot of the sheet.
- The permission is asked only from the "Turn on notifications" tap (iOS allows it only from a tap).

## The notifications

| | New event | 30 minutes before | Many at once | Team news, e.g. a poll |
|---|---|---|---|---|
| Title | New event | In 30 minutes | New events | Find a time |
| Body | `Tue 12/22 · 10:50 · Weekly sync` (all-day: `Tue 12/22 · Weekly sync`) | `Tue 12/22 · 10:50 · Design review` | `5 events added · from Tue 12/22` | the tool's own words: the poll's title and its days |
| Korean title | 새 일정 | 30분 후 | 새 일정 | 일정 투표 |
| Korean body | `12/22 (화) 10:50 · 주간 회의` (all-day: `12/22 (화) · 주간 회의`) | `12/22 (화) 10:50 · 디자인 검토` | `5개 추가됨 · 12/22 (화)부터` | the same in Korean |
| Tap opens | `/?event=<id>&date=<day>#calendar`: that day, the event open, no intro | same | `/?date=<first day>#calendar` | the tool's own address: `/?poll=<id>#calendar` |

- In the language that the device's page is set to (EN | KO), whatever the others read. The event's own title stays as
  it was written.
- The team's time zone. The event's title is cut at 70 characters, the text of team news at 140.
- **Never** a place, a note, a guest, an email address or a member's name: a lock screen is public. The chat is the one
  exception, because a message without its writer says nothing; it has a switch of its own.

| | Event changed | Event cancelled | Chat message |
|---|---|---|---|
| Title | Event changed | Event cancelled | the writer's name |
| Body | the new time and title, `Wed 12/23 · 14:00 · Design review` | what it was | the message, cut at 140 characters |
| Korean title | 일정 변경 | 일정 취소 | the name |
| When | once, 5 minutes after the first change, with the last state | at once | at once |
| Tap opens | the event | its day | `/?chat=<id>` |
| Replaces | the last one of the same event | the same | the last one of the chat: one line on the lock screen, not a pile |
| Switch | New events | New events | Chat messages |

- The icon is the app icon (iOS shows it by itself; Android and desktops use `/icons/app-192.png`).
- The same tag replaces an older notification for the same event instead of stacking.
- A tap while the site is already open focuses that window and sends `{ type: "app:open", url }` to the page (no
  reload); otherwise it opens the app at that address.

## Light, dark, reduced motion

Both dialogs follow the theme through the tokens. Reduced motion: no sheet animation, the switch and the chevron jump
(components.css and push.css). Screenshots: `bell-sheet-390-light.png` (on, one switch off), `bell-sheet-390-dark.png`
(off, with the button), `bell-sheet-1440-light.png` (desktop, the iPhone steps folded).
