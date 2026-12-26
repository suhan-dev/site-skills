# UX: journeys, states, words, keyboard

How the site behaves for the people who use it. This page covers every skill. It answers four questions: what a
person sees at each step, what the site does in reply, what each screen says when it is empty, loading, broken or
locked, and how it works from a keyboard, a screen reader and a phone.

Everything here comes from the code and the skill docs in this repository, and each claim cites its source. Where the
code does not handle a case, this page says **not handled**. It does not guess. Example data uses the placeholder
team: Alex, Blair and Casey of "Example Lab".

Related pages: [tokens.md](tokens.md) (values), [motion.md](motion.md) (every transition),
[components.md](components.md) (control states), [screens.md](screens.md) (screenshots),
[mobile.md](../../skills/team-site-design-system/references/mobile.md) (phones, scrolling, closing) and
[language.md](../../skills/team-site-design-system/references/language.md) (English and Korean).

## How to read the citations

Paths are shortened. `file:12` means line 12 and `file:12-20` means lines 12 to 20.

| Short | Full path |
|---|---|
| `ds/` | `skills/team-site-design-system/assets/` |
| `gate/` | `skills/google-signin-team-gate/assets/` |
| `cal/` | `skills/shared-google-calendar/assets/site/` |
| `poll/` | `skills/group-poll/assets/site/` |
| `log/` | `skills/weekly-research-log/assets/` |
| `cu/` | `skills/catch-up/assets/site/` |
| `refs/` | `skills/references-library/assets/` |
| `notes/` | `skills/lecture-notes-reader/assets/site/` |
| `chat/` | `skills/team-chat/assets/site/` |
| `push/` | `skills/ios-webapp-push/assets/` |
| `guide/` | `skills/first-visit-spotlight-guide/assets/` |
| `intro/` | `skills/scroll-3d-intro/assets/` |
| `og/` | `skills/kakao-link-preview/assets/` |
| `rep/` | `skills/team-reports/assets/` |
| `runs/` | `skills/run-records/assets/` |
| `ai/` | `skills/ai-log/assets/` |
| `graph/` | `skills/research-graph/assets/` |

A doc is cited by skill name, for example `team-site-design-system/references/decisions.md:11`, meaning line 11 of
`skills/team-site-design-system/references/decisions.md`. When the code moves, `node tools/move-citations.mjs --write` moves the
numbers with it and names the citations whose own lines have changed.

## Contents

1. [Principles](#1-principles)
2. [Journeys](#2-journeys)
3. [States, per screen](#3-states-per-screen)
4. [Wording rules](#4-wording-rules)
5. [Keyboard and accessibility](#5-keyboard-and-accessibility)
6. [Phones](#6-phones)
7. [Feedback and timing](#7-feedback-and-timing)
8. [Not handled, and where docs and code differ](#8-not-handled-and-where-docs-and-code-differ)

---

## 1. Principles

These rules shape every screen. Each reason is the one the repository gives.

| Rule | What it means on screen | Why (the repo's words) | Source |
|---|---|---|---|
| A calm document, not a dashboard | Hairlines and space instead of boxes. No KPI tiles, no progress bars. Catch up counts what is read, without a bar or a percentage. | "Boxes made the site look like a template; hairlines read as a calm document." Status dashboards on the home page were rejected. | `team-site-design-system/references/decisions.md:11`, `:79` |
| The schedule comes first | The calendar sits right under the header. Phones skip the 3D intro and open on the calendar. | The home band "pushed the calendar below the fold and repeated what the calendar shows." "On a phone the visitor wants the schedule now." | `team-site-design-system/references/decisions.md:13`; `scroll-3d-intro/references/decisions.md:20` |
| One source of truth | Events live only in Google Calendar. Edits made in Google show on the site within a minute. | "A second store would have to be kept in sync and would drift." | `shared-google-calendar/references/decisions.md:11-15` |
| The server knows who you are | No "Who are you?" picker. "Added by" comes from the sign-in session. | "A page-supplied name can be faked; the session cannot." | `team-site-design-system/references/decisions.md:83`; `shared-google-calendar/references/decisions.md:19-20` |
| Few words | Labels are one to three words. No line that says what one sees, no helper text that repeats the label. Empty states say what to do, once. | Helper text "that only repeats the label" was rejected. | `team-site-design-system/SKILL.md:128-129`; `team-site-design-system/references/language.md:72-81`; `team-site-design-system/references/decisions.md:84` |
| Phones are first-class | 44 px tap areas, bottom sheets, 16 px inputs, room for the home indicator, a page that never slides behind a sheet. | 44 px is "Apple's HIG minimum; teammates use phones." Centred dialogs: "The event editor was unusable on iPhone." The page sliding behind a sheet "felt broken." | `team-site-design-system/references/decisions.md:16`, `:17`, `:21` |
| English first, Korean one press away | EN \| KO changes every word of the interface at once, without a reload, and nobody loses their place or what they typed. Only names, terms and the intro stay English; the sign-in page speaks the language this browser last used. | "One switch for the whole site." The rules "keep the two languages from drifting apart." | `team-site-design-system/references/language.md:3-4`; `team-site-design-system/references/decisions.md:67` |
| Motion is short and optional | 150 ms colour, 220 ms dialog, 320 ms sheet. Reduced motion removes the larger ones. Nothing beside a tab, a segment or Week \| Month moves when it is pressed. | "The heavier weight made the word wider, so the row moved with every press." | `team-site-design-system/SKILL.md:134-136`; `team-site-design-system/references/decisions.md:53` |
| The page stands still | Only what is longer than its box scrolls, and it stops dead at its ends. The page behind an open window does not move. Not yet confirmed on a real iPhone. | "What is all in view should not move." | `team-site-design-system/references/decisions.md:31`; `references/mobile.md:54` |
| A window closes easily, not by accident | A press outside, Esc or × closes it; on phones a pull down too. While something in it is not saved, only × and Esc do. | "A drag that ended outside, or one tap beside the sheet, threw away what was written." | `team-site-design-system/references/decisions.md:34`; `references/mobile.md:179` |
| Records are kept as written | A closed week stays readable. Its edit links go away. | "A lab notebook is trusted because it is not rewritten." Closed weeks "are the record; they stay readable." | `weekly-research-log/references/decisions.md:15`, `:83` |
| Ask at the right moment, not again and again | On a phone the install sheet comes once a visit until the member has opened the installed app on such a phone, then never again. The installed app asks for notifications at its first opening; "Later" is not asked again that day. The guide shows once per member on a computer and once in the installed app, each new feature the same. On an iPhone the system's question comes only from a tap. | "Steps inside a sheet are seen only by people who already look for them." Once per member "was spent on members who pressed 'Not now' and never came back to it. What counts is that the app is on the phone, and only the app can say that." | `ios-webapp-push/references/decisions.md:8`; `push/site/js/push.js:703-706`; `push/site/js/push.js:580-583` |
| Don't flood people | A deploy sends nothing. More than 3 new events become one summary. A series counts once. | "A deploy must never flood the team." "Ten buzzes in a row teach people to turn notifications off." | `ios-webapp-push/references/decisions.md:35-37` |
| A lock screen is public | News of an event shows a title, the day, the time and the event title: never a place, a note or a name. A chat message shows who wrote it and its first words, on the devices that have **Team chat** on. | "No location, notes or names: a lock screen is public." | `push/lib/push.js:353`; `team-chat/assets/functions/api/messages.js:23-33` |
| Nobody's text runs as code | Chat messages are set with `textContent`. Links are built as nodes. | "Nothing typed by a member can run as code in a teammate's browser." | `team-chat/references/decisions.md:52` |

---

## 2. Journeys

Each journey is a table. "Sees" is the screen. "Site does" is the code's reply. "Where" is the file that does it.

### 2.1 First visit on a laptop

Sign-in → intro → calendar → guide.

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Opens the link. A dark full-screen poster with one grey pill: **Sign in with Google**, or **Google로 로그인** where this browser last used the site in Korean; a browser that has never opened the site gets both. | No session, and this is a page load, so the gate answers with the sign-in page (status 200). It remembers the address asked for as `next`, and what stands after its `#` stays in the tab (`site_hash`). | `gate/functions/_middleware.js:288-294`, `:175`, `:154` |
| 2 | Clicks the pill. It fades to half opacity and stops taking clicks. | Clears `intro_seen` and, when `next` is `/`, sets `intro_arrive` so the intro starts from this same picture. | `_middleware.js:208-219`; CSS `.pill.go` at `:143` |
| 3 | Google's account chooser. | Google posts back (form_post). **Cancel** returns to the plain page with no message ("Cancel is not an error"). | `_middleware.js:315`; `google-signin-team-gate/references/decisions.md:42` |
| 4a | Refused: one red line, "This site is for the Example Lab team only." | Not on `ALLOWED_EMAILS`, not verified, or a new Google account reusing a member's address. Status 403. The line never says which. | `_middleware.js:59`, `:321-323`; `google-signin-team-gate/references/design.md:109` |
| 4b | Token problem: "Couldn't sign in. Try again." | Checks 1–7 failed (state, signature, issuer, audience, time, nonce): status 403. The database gave no answer: the same line with status 503, because the member is not at fault. | `_middleware.js:60`, `:322-323`; `google-signin-team-gate/references/security.md:56` |
| 5 | Signed in. Back at the address they first asked for. | Starts a session for 180 days, counted from sign-in. Redirects (303) to `next`. | `gate/lib/auth.js:18`, `:178-190`; `_middleware.js:325-328` |
| 6 | The intro: the dim lifts over 0.7 s and the site name rises. Scrolling drives a 3D story. **Skip** is at top right, with small scene dots. | A script in `<head>` decides before the first paint. The intro shows only at `/`, with no `#hash`, no `?date=` or `?event=`, not on a phone, and once on a device (once per browser tab where **Skip the intro** is switched off). | `intro/intro-markup.html:12-19`; `google-signin-team-gate/references/design.md:145` |
| 7 | At the end (or on Skip) the picture fades into the site, on the Calendar tab. | Sets `intro_seen` and `intro_played`, fires `intro:done`, and swallows wheel and touch moves until they stop (at most 1.5 s), so the momentum does not scroll the page. | `intro/intro.js:168-188` |
| 8 | 0.4 s later, the site guide. The page dims and a panel says "Welcome, Alex", what the chapters are, and lists them, one for each tab. **Start** opens the first: the light falls on the calendar, the panel says "Calendar 1 / 3" over a title and two or three sentences, with **Back** and **Next**. | `firstVisit()`: no install offer on a laptop, so it calls `guide.auto("web")`. That starts after 400 ms, unless this browser or the server says that this member has had the guide on a computer. | `guide/site/js/first-visit.js`; `guide/site/js/guide.js`, `auto()`; `first-visit-spotlight-guide/references/behaviour.md` §4 |
| 9 | Reads a chapter to its end and is back at the list, with a tick. The cross or Esc closes the guide; the page is where it was. | Every way out counts as seen on this kind of device. What was read and where one stopped is kept in `localStorage` (`site_guide_v2_<id>`) and sent as `POST /api/guide`. | `guide.js`, `stop()`; `guide/site/js/guide-state.js`; `first-visit-spotlight-guide/references/decisions.md` |
| 10 | Later: the question mark in the header (**About this page**) explains the page that is open; the bell → **Site guide** shows the list again. | A sheet closes first; the guide starts after 120 ms. | `guide.js`, `wire()` |
| 11 | After an update, at the next opening: "What's new", "2 new features", **Show me**. Each is shown at its own place, once on a computer and once in the installed app. | `guide.auto()` compares the numbers in `NEWS` with the last one seen. Not at an opening that a notification led to. | `guide/site/js/guide-text.js`; `guide.js`, `auto()` |

On a computer the end of the bell's sheet has two rows for the intro: the switch **Skip the intro** ("It plays once on this
device", on by default) and **Replay the intro**. A replay closes the sheet, and at its end the tab is there that was open. The
site name in the header leads home on every device (`intro/intro-markup.html`, `.ix-rows`; `intro/intro.js`, `[data-replay]`).

### 2.2 First visit on a phone

Sign-in → calendar → install offer → Home Screen app → notifications. The steps are those of an iPhone; what is different on
Android stands under the table.

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | The link is tapped inside KakaoTalk. The sign-in page shows **Open in Safari** instead of the Google pill, with "Google sign-in works in Safari, not inside this app." | Detects the in-app browser. The button opens `kakaotalk://web/openExternal?url=…`. On Android it reads "Open in browser" and "…works in your browser, not inside this app." | `gate/functions/_middleware.js:195-207` |
| 2 | In Safari: **Sign in with Google** → Google → back. | As in 2.1, steps 2–5. | — |
| 3 | The calendar, at once. No intro. | Phones (≤ 760 px wide, or a phone on its side) never get the intro. | `intro/intro-markup.html:18`; `scroll-3d-intro/references/decisions.md:20` |
| 4 | About 0.6 s later, a sheet from the bottom: "Add Lab to your Home Screen" / "Add it as an app to get notifications.", four steps with the Share glyph, then **Not now** and **Got it**. (`Lab` is the short name, `{{SITE_SHORT_NAME}}`.) | `firstVisit()` waits 600 ms, then `offerInstall()`. The sheet comes at each new visit (once per browser session, `site_install`), until the member has opened the installed app on such a phone: the app tells the server when it opens (`seen.app_ios`, `seen.app_android` of `/api/me`), so every browser of the member knows. When the server can't say, the sheet stays away. It never opens over another dialog. | `guide/site/js/first-visit.js`; `push/site/js/push.js:683-735`; `push/site/js/push-strings.js:57-66` |
| 5 | Closes it. 0.3 s later the site guide starts. | The `close` event runs the next step after 300 ms; the guide adds its own 400 ms. | `push.js:674-678`; `guide.js`, `auto()` |
| 6 | Share → Add to Home Screen → Add. The app icon appears with the short name under it. | iOS does this. The manifest gives the name, icons and standalone mode. | `ios-webapp-push/SKILL.md:51-52` |
| 7 | Opens the app from the Home Screen and signs in again. | On iPhone the installed app has its own storage, so it has no session yet. | `ios-webapp-push/references/setup.md:153`; `first-visit.js:6` |
| 8 | At its first opening the app asks: "Turn on notifications" with one button and **Later**. No site tour here. | `welcome()` → `askInApp()`: only in the installed app on a phone, when the device has not answered and nothing else is open. An iPhone wants a tap before the system's question, so a short sheet comes first. **Later**, a press outside or a pull down: not again that day; an iPhone is asked once more on a later day (`push_app_ask`). | `push.js:529-600` |
| 9 | The bell's sheet, at any time. Status: "Notifications are off on this device." The switches, all on: **New events**, **30 minutes before** and, on a site that has them, **Polls and team news**, **Team chat** and **Weekly log**. A **Turn on notifications** button. | The switches are only remembered on this device until it subscribes. | `push.js:71-87`, `:188-210` |
| 10 | Taps **Turn on notifications** → iOS asks → **Allow**. "Waiting for your answer to the permission prompt…" → "Registering this device…" → "Saving…" → "Notifications are on for this device." | Asks for permission straight from the tap, then the service worker, the subscription and the server, each with a time limit; the first two are tried once more with a new service worker. Every step is told to the server, so that a phone that stops halfway can be helped. | `push.js:255-402` |
| 10b | Taps **Don't Allow**: "Notifications are off for this app. Turn them on in Settings → Notifications → Lab." | The browser's permission is now `denied`. The switches are disabled. The words follow the device: on Android they name the browser and the phone's Settings. | `push.js:157`, `:198-202`; `push-strings.js:32` |

**On Android** the same sheet has another way in each browser: in Chrome one button, **Install app**, when Chrome offers it
(`beforeinstallprompt`), else two steps in words; in Samsung Internet **Open in Chrome**, with Samsung Internet's own menu in one
line under it, because an app that Samsung Internet installed may never show the permission prompt; in KakaoTalk **Open in
browser** (`push/site/js/push.js:610-615`). The bell opens the switches there, since notifications work without the app, and
**Install app** stands at the end of its sheet. The installed app brings up the system's question at once; when no answer has come
after 8 s, its own sheet stands under it (`push.js:533`).

### 2.3 Adding and editing an event

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Calendar tab, week view. Clicks **New event**, or clicks an empty hour slot or the all-day row. In month view a click on a day starts an event on that day. On a phone there is no New event button: a tap on a slot adds, and a tap on a day in the month view opens that day's week. A click on a day's header opens that day's list. | A slot opens the editor at that hour; the all-day row opens an all-day event. **New event** while another week or month is on the screen starts with its first day, else with today. | `cal/js/calendar.js:941-970`, `:986-990`; `cal/css/calendar.css:250` |
| 2 | A dialog (a bottom sheet on phones) titled **New event**. Title has focus. Start 14:00, end 15:00, unless a slot gave the hour. The **Calendar** row is preset to their own calendar. | `openEditor()` fills the form and focuses Title after 30 ms. Pressed while the calendar still shows the kept answer, it opens when the new one is there. | `calendar.js:678-729`, `:190-199` |
| 3 | Fields: Title ("e.g. Design review", 300 characters), Calendar, All day, Starts, Ends, each with its weekday, Location ("e.g. Room 101 · Zoom"), Notes ("Links, things to bring…"). | Time inputs step by 5 minutes. When the start moves the end moves along, so the event keeps its length, also over midnight; an end that was set by hand stays as long as it comes after the start. | `cal/calendar.html:64-75`; `calendar.js:628-640`; `cal/js/evrules.js:9-25` |
| 4 | Clicks **Save** (or presses Enter in a one-line field). If something is wrong, one red line under the form: "Add a title." / "Pick a date." / "The end date is before the start." / "The end time is before the start." | Checks in that order. A missing title also puts focus back on Title. | `calendar.js:778-781`; `cal/js/cal-strings.js:28` |
| 5 | The window closes at the press, the calendar goes to the new event's week, and the event is there. A moment later "Saved" stands at the bottom of the screen for about two seconds. | The change is drawn first and sent then (POST to `/api/events`, PATCH for an event that is there). The event as Google returned it takes its place, then the calendar is read again quietly. The server, not the page, records "Added by". | `calendar.js:783-801`, `:809-819`, `:829-841`; `shared-google-calendar/references/decisions.md` |
| 5b | Save refused: the change goes from the calendar, the window comes back with what was typed, and says "Couldn't save: {reason}". The reason is in plain words, for example "The service account has no access to this calendar. Share the calendar with the service account email ("Make changes to events")." | The server's error code is mapped to a sentence. While another window is open only the message shows, for eight seconds; what was typed is there at the next opening. | `calendar.js:802-806`, `:820-828`; `cal-strings.js:29`, `:56-83` |
| 6 | Teammates see the event within a minute, or as soon as they come back to the tab after 15 s away. Their phones get "New event". The author's own devices get nothing. | Polling (§7). The calendar's POST calls `notifyCreated()` right away. | `calendar.js:1000-1001`; `ios-webapp-push/references/server.md:91` |
| 7 | Editing: clicks an event. The title reads **Edit event**. The links of its place and notes stand on top, one to a line. No field has the cursor: an event is mostly opened to be read, and a cursor would bring up a phone's keyboard. A grey note under the form: "Added by Alex · Edited by Blair", plus "Recurring event: changes apply to this one only." when it is part of a series. | Buttons: **Delete**, **Google Calendar ↗**, **Comment** (with the number of comments, "Comment 3"), **Cancel**, **Save**. The links are read when the window opens, so nothing moves while one types. | `calendar.js:601-622`, `:720-728`; `cal/calendar.html:78-85` |
| 8 | **Delete** turns red and reads "Click again to delete". A second click deletes: the window closes, the event is gone at once, then "Deleted". | It stays armed until the dialog is opened again. Refused, the event is back and its window says "Couldn't delete: {reason}". Deleting an event that is already gone counts as success. | `calendar.js:843-863`; `shared-google-calendar/references/decisions.md` |
| 9 | Closes with ×, **Cancel** or Esc, with a press outside the window, or (phone) with a pull down. Once something is typed, a press outside and a pull no longer close it. | Nothing typed is thrown away. The same window (a new event, or that event) opens the next time with it, and with the line "What you typed before. **Clear**". A slot that is pressed the next time gives its own date and hour. It is kept for as long as the tab is open, for this member only, and ends with Save, Clear or signing out. | `calendar.js:642-674`, `:700-709`, `:731-755`; `ds/sheet.js:76-89` |
| 10 | Before Google Calendar is connected, **New event** shakes the banner that says why. A click on an empty slot or day opens that day's list instead. Preview events open as **Event**, read only: "Read only until Google Calendar is connected." | `flashBanner()` nudges the banner for 300 ms. Fields are disabled and Save is hidden. | `calendar.js:680-684`, `:715-716`, `:921-926`, `:950` |
| 11 | Opens the site again: the calendar is there at once, with the events of the last visit. The sync note says how old they are ("As of 09:12"). | The last answer is kept in this browser (`cal_kept`, for 14 days) and drawn first, read only, until the new one is there, usually within a second or two. | `calendar.js:24`, `:36-41`, `:213-228`; `cal/js/cal-util.js:32` |
| 12 | A line of the week's to-dos says "by Fri 12-25". On that day a small open square stands with the to-do's words; a press on it opens the member's log. | The date is read out of the words (`dueIn`): "12/26 (토)", "12월 26일", "Dec 26", "2026-12-26" count, "10-12 papers" does not. Google never sees them. | `calendar.js:201-210`, `:256`; `evrules.js:49-70` |

### 2.4 Writing this week's log

Logs are Markdown files in the repository. The site shows them and links to GitHub to edit; it does not edit them itself
(`weekly-research-log/references/decisions.md:79-80`).

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Opens **Research log**. The week tabs show "Week 3" over "Jan 5 – Jan 11", with "This week" on the current one. The member's own tab is selected. | The default week is the one that holds today, in the team's time zone. The signed-in member's tab is chosen first. An address can name both: `#records/3/alex`. | `log/site/js/records.js:91-100`, `:143`, `:208-223`; `log/site/js/rec-util.js:8-11` |
| 2 | One line under the week's name: "**This week** · Tue, Jan 5 – Mon, Jan 11, closes at 24:00". | — | `records.js:169-174`; `log/site/js/rec-strings.js:21` |
| 3 | The week's to-dos, by whose they are: "7 open · 2 done". An open one has a dot, a done one a tick. | They are the `- [ ]` and `- [x]` lines of the week's logs and stand nowhere else. A line in the team's notes that names a member is theirs. While the week is open **Edit on GitHub ↗** leads to the member's own log when it holds some of them, else to the team's. | `log/site/js/todos.js:22-46`, `:67-79`; `records.js:167-168` |
| 4 | No file yet: "Alex hasn't started a log for week 3." and **Create from template ↗**. | The link opens GitHub's "new file" page with the file name (`alex.md`) and the template filled in. | `records.js:77`, `:151-153`; `rec-strings.js:18` |
| 5 | A file with only the template: "Nothing written yet." and **Start writing ↗**. | Links to GitHub's editor for that file. | `records.js:155-157`; `rec-strings.js:17` |
| 6 | Writes and commits on GitHub, on a branch, then opens a pull request. | The `record-lock` Action runs on pushes and pull requests that touch `logs/**`. If a closed week's file changed, it fails with "A closed week's log was edited. Do not edit past logs; write corrections in this week's log." | `log/.github/workflows/record-lock.yml:7-10`; `log/tools/check_record_lock.py:56` |
| 7 | After the merge and the next deploy, the log shows on the site as formatted text. **Edit on GitHub ↗** sits beside the member tabs. A first heading that only repeats the week, the date or the name is left out. | The site reads `records.json` once per page load (no polling). A page that was already open needs a reload. | `records.js:54-59`, `:88-89`, `:166` |
| 8 | Beside the calendar the week's open to-dos stand in a card, six at most, and one that names a day also on that day. A press leads to that log. | The same to-do of several members is one line with their names. The card asks again every five minutes; the last answer is kept in this browser when the page gives it a name, and goes at sign-out. | `log/site/js/todos.js:83-139`; `cal/js/calendar.js:201-210` |
| 9 | A past week: a lock glyph on its tab and "**Closed** · Tue, Jan 5 – Mon, Jan 11". The links read **View on GitHub ↗**. There is no create link, and the to-dos have no link. | `isLocked(w)` is `today > w.end`, the same rule as the Action. | `records.js:86`, `:120-122`, `:171`, `:166` |

### 2.5 Adding a reference, and finding it again

The site only reads `references/`. There is no "add" form on the site: papers, links and notes are files, and an assistant or a
member writes them. Details: [references-library/references/design.md](../../skills/references-library/references/design.md).

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Adds a row to `references/papers.csv`, or a link line to `references/README.md` ending with `(verified)` or `(unverified)`. | The tag reads **Unverified** or **Verified** (**미확인**, **확인됨**). "(inferred)" also reads as Unverified. | `refs/site/js/refs.js:48-52` |
| 2 | Writes what was read into `references/notes/<year>-<author>-<word>.md` from the template, and its line into `notes.csv`. | The paper gets a page of its own, `#refs/papers/<file name>`, and its one line in the list. The paper in `papers.csv` is found by the DOI. | `refs/build_refs.py:135` |
| 3 | The build check prints exactly what is wrong, for example "papers.csv line 7: doi should look like 10.xxxx/… (no https://doi.org/): https://doi.org/10.1000/x", or "README.md line 12: end the description with (verified) or (unverified): …". When all is well: "references: ok". | `build_refs.py --check` fails the build on a PDF file, a link to a `.pdf`, a DOI written as a URL, a row with no DOI and no URL, a bad year, a missing column, an unmarked link, or a note that has no line in `notes.csv`. | `refs/build_refs.py:239-273`, `:276`, `:330-339` |
| 4 | Opens **References**, then **Papers**. All papers, the newest first, with the note's line. | Filters at the left with a count each, one choice in each group; on a phone each group is the phone's own list. | `refs/site/js/papers.js:154-162`, `:182-194` |
| 5 | Types into "Search titles, authors and notes". The count reads "3 of 41". | Every typed word, in any order, in what the row shows and in the text of the note. Papers that match by their row come first; one that matches only inside its note shows that line, the word in bold. The texts are fetched with the first letter. | `papers.js:148-153`, `:164-172`, `:308-316` |
| 6 | Presses a title. The title of the note is there at once, then its text. | Only this note is fetched. A paper without a note opens the publisher's page in a new tab; its title has an arrow. | `papers.js:79-90`, `:174-179`, `:243-244` |
| 7 | Goes back with **‹ Papers**, or on with **Previous** and **Next**. | The list is where it was left. Previous and next follow the list as it is filtered. | `papers.js:229-231`, `:293` |
| 8 | Comes back later. The papers opened here have a dot, those ticked in Catch up a tick; **Recently opened** and **Read** show only these. | A note opens at the line where it was left. Opening ticks nothing: reading is said in Catch up only. The 50 papers opened last are kept in this browser. | `papers.js:96-105`, `:39`, `:224` |

### 2.6 Reading a chapter and coming back to where you left off

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Opens **Theory**, picks a sub-tab and a chapter. A new chapter starts at the top. | The Theory tab does not jump to a saved place when it opens a chapter. | `notes/js/theory-tab.js:133-142` |
| 2 | Reads. | 700 ms after scrolling stops, the tab saves the section under the reading line (a quarter of the way down the window). | `theory-tab.js:177-187` |
| 3 | Clicks **Open in reader ↗**. | Just before the link is followed, it is pointed at the section being read. On a desktop it opens a new tab; on a phone or in the installed app it opens in the same window. | `theory-tab.js:160-174` |
| 4 | The reader opens at that section. Opened from a bookmark or by its address, it opens where this chapter was last read. | A `#section` in the address wins; otherwise the saved place. | `notes/js/reader.js:275-284` |
| 5 | Reads on. The contents column marks the current section. | Saves the place 400 ms after scrolling stops, and when the page is hidden or left. Not in the first 600 ms (the jump at load is not reading). Back near the top (< 80 px), the saved place is removed. | `reader.js:284-294`; `lecture-notes-reader/references/decisions.md:84-86` |
| 5b | Presses **EN \| KO** in the top line. | The words of the page change in place. A chapter with a Korean version is drawn again in it, and the passage at the reading line stays there (`placeNow()`, `goPlace()`: section, block and how far into it). Without a connection the text stays as it is, and a line at the foot says so for 4 s. | `notes/js/reader.js:263-270`; `notes/js/text-place.js:40-60` |
| 6 | Clicks **‹ Theory**. | If the reader was opened from the main page in this same window, it goes back in history, to the very spot. Otherwise it opens `/#theory/<part>/<chapter>`. | `reader.js:212-219` |
| 7 | Comes back days later. | Places are kept in `localStorage`, per browser: `rd_at` for the 60 most recent chapters, `site_text_at` for the 30 most recent reports and notes. A text read to its end has none. They are not shared between devices; what is ticked in Catch up is. | `notes/js/text-place.js:81-83` |

### 2.7 Commenting on a passage, and someone else finding it

Anything inside an element with `data-chat-page` can be commented on (`team-chat/SKILL.md:70`).

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Alex selects a sentence with the mouse. A small dark bar appears above it: **Copy · Comment**. | Shows 10 ms after the mouse is released. If there is no room under the header, the bar goes below the selection. | `chat/js/chat.js:986-1013`, `:1015-1016` |
| 1b | On a phone: Alex selects text. After the selection settles, one **Comment** bar docks at the bottom of the screen, or at the top when the selection ends near the bottom. | Shows 400 ms after the selection stops changing. No Copy here: the phone's own menu already has it. | `chat.js:994-1001`, `:1015`, `:1019`; `team-chat/references/decisions.md:13` |
| 2 | **Copy**: the bar reads "Copied" and closes 0.9 s later. | Clipboard API, with the old `execCommand` as the fallback. | `chat.js:1034-1040` |
| 3 | **Comment**: the chat opens with "Commenting on" and the quoted words above the box. The cursor is in the box. | Stores the passage with 40 characters of context on each side and the heading it sits under. | `chat.js:1043-1052`; `team-chat/references/decisions.md:11` |
| 4 | Types and presses Enter (Shift+Enter for a new line; on a phone Enter is a new line and the arrow sends). | The message stands in the list at once and goes to `/api/messages`; the passage gets a highlight mark. Without a connection it stays there as "Not sent yet" with **Try again**, is kept in this browser (`site_unsent`), and goes by itself when the connection is back. | `chat.js:892-921` |
| 5 | Blair's page: the chat button gets a number (1 to 9, then 9+). A screen reader hears "Team chat, 1 new" ("팀 채팅, 새 메시지 1개"). | Blair's browser asks every 45 s while the chat is closed (4 s when open). With the optional live line (`chat-live.js`) the message comes by itself, and asking becomes a safety net (§7.4); a notification for it makes every open page look at once. How far a member has read is kept on the server too, so what was read on the phone is not new on the laptop. On a first visit everything already there counts as read. | `chat/js/chat-rules.js:3-4`; `chat.js:313-378` |
| 6 | Blair sees the marked passage in the text and clicks it. | The chat opens on **This page**, scrolls to the comment, and flashes it for 1.6 s. | `chat.js:821-829`; `chat/css/chat.css:85` |
| 7 | Or Blair clicks the quote inside the chat (**Go to text**). | On the same page: opens the right tab, chapter or week, scrolls to the mark, and flashes it (1.8 s). On a phone the sheet closes first. From another page it follows a link such as `/theory/<part>/<chapter>?c=42`. | `chat.js:665-694`; `chat.css:164` |
| 8 | Arriving through such a link, the page scrolls to the mark once it is drawn. | `?c=` is removed from the address. The jump waits up to 10 s for the content. | `chat.js:696-706`, `:637-647` |
| 9 | The passage was later rewritten. | The comment stays in the chat without a mark. | `team-chat/references/decisions.md:11` |
| 10 | Alex deletes a message: **Delete** → "Delete?" for 3 s → tap again. **Edit** changes one's own message; it then says "edited". **Reply** stands under every message. | On failure: "Couldn't delete.", "Couldn't save. Try again." A notification of the deleted message that still waits is taken back. | `chat.js:921-936` |

Comments on an event: the event sheet's **Comment** button closes the sheet and opens the chat with the selected words
(or the title), headed "Event · Tue, Dec 22" (`cal/js/calendar.js:868-874`;
`chat.js:1057-1066`).

### 2.8 Getting a notification and tapping it

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Blair adds an event on the site. | `notifyCreated()` runs at once for that event. An event added in Google Calendar is found at the next minute tick. | `ios-webapp-push/references/server.md:91`; `push/lib/push.js:3-7` |
| 2 | Alex's lock screen: **New event**, "Tue 12/22 · 10:50 · Weekly sync" (**새 일정**, "12/22 (화) · 10:50 · Weekly sync"). More than 3 at once: **New events**, "5 events added · from Tue 12/22". | In the language that the page on this device is set to, day and time in the team's time zone. Titles are cut at 70 characters; an empty title reads "(no title)". Blair, the author, gets nothing. | `push/lib/push.js:346-372`; `push/site/js/push.js:500-504` |
| 3 | 24 to 30.5 minutes before a timed event: **In 30 minutes**, "Tue 12/22 · 10:50 · Weekly sync" (**30분 뒤 시작**). | To everybody for an event of the whole team, for a member's own event to that member alone. Once per event, start time and device. Checked again just before sending; a moved event gets a new reminder, a deleted one gets none. | `push/lib/push.js:67`, `:16-20` |
| 4 | Taps it, and the app is already open. | The service worker focuses the window and sends it `app:open`; the page jumps to that day and opens the event. No reload. | `push/site/sw.js:61-77`; `push/site/js/push.js:770` |
| 5 | Taps it, and the app is closed. | Opens `/?event=<id>&date=<day>#calendar`. The hash and the deep link keep the intro off. | `push/lib/push.js:372`; `intro/intro-markup.html:18` |
| 6 | The calendar shows that week with the event's sheet open. If the event was deleted, the day's list opens instead. | `focus(date, id)` waits for loads to finish. A recurring series is matched by `<id>_<date>`. | `cal/js/calendar.js:900-918` |
| 7 | A second notification for the same event replaces the first. | Same notification `tag`. | `push/site/sw.js:29` |
| 8 | A new poll: **Find a time**, "Week 1 planning · Dec 28 – Jan 3" (**일정 투표**). Taps it: the poll opens. | Goes to everyone but the member who asked, and only where **Polls and team news** is on. The address is `/?poll=<id>#calendar`. Later news of a poll: §2.11. | `group-poll/assets/lib/polls.js:181-182`; `push/lib/push.js:548-563` |
| 9 | A changed event: **Event changed**, "Wed 1/20 · 15:00–16:00 · Dry run" (**일정 변경**); a deleted one: **Event cancelled** (**일정 취소**). | Changes made on the site, to the title, day, time or place. A change is told five minutes after the first one, with the last state, and sooner when the event starts soon; a deleted event at once. It rings again although it takes the place of the one before. Whoever did it last gets nothing. | `push/lib/push.js:8-15`; `:69-70` |
| 10 | A chat message: "Alex", "Have a look at eq. 3". Taps it: the chat opens. | Goes to everyone but the author, where **Team chat** is on. The next message takes its place on the lock screen (one tag) and rings again. Not on a device where a page of the site is on the screen, where the browser allows that. The address is `/?chat=<id>`. | `team-chat/assets/functions/api/messages.js:23-33`; `push/site/sw.js:21-36` |
| 11 | On the last evening of the week, 21:00: the week's log is still empty. Taps it: the log opens. | Only to the members whose log is empty, where **Weekly log** is on. | `push/lib/push.js:27-28` |
| 12 | A notice to the team: what stands in `site/data/notices.json`. It also stands at the top of the bell's sheet, with a dot on the bell until it is opened. | Sent once, within a minute of the deploy that brought it, to the members it names. No switch. | `push/lib/push.js:29-31`; `ios-webapp-push/references/server.md` |
| 13 | The bell → **Lately**: the news of the last 7 days, for whoever missed a notification. | Read from the server when the sheet opens. | `push/site/js/lately.js`; `push/site/js/push-strings.js:54-56` |

### 2.9 Sharing the site link in KakaoTalk

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Pastes the site link into a chat. A card appears: the picture, the site name, one plain sentence. | KakaoTalk's crawler fetches `/` without cookies. The gate answers with the sign-in page itself (200, not a redirect), which carries the link-preview tags. `og:url` is always the site root. | `og/og-tags.js:9-18`; `kakao-link-preview/SKILL.md:43-46`; `kakao-link-preview/references/kakao.md:10-11` |
| 2 | The picture is sharp on a phone and its words are not cut. | 2400 × 1260 JPEG. Everything readable sits in the centre square. | `kakao-link-preview/SKILL.md:32-34`; `references/kakao.md:6-9` |
| 3 | After the picture changes, the old card still shows. | KakaoTalk caches a card per URL for days. The fix: a new `?v=` hash on the picture (`og_version.py`), then Kakao's sharing debugger → Clear cache. | `references/kakao.md:3-5`, `:32`; `kakao-link-preview/SKILL.md:47`, `:54` |
| 4 | A teammate taps the card. | KakaoTalk's in-app browser opens the sign-in page with **Open in Safari** (journey 2.2, step 1). | `references/kakao.md:12-13` |
| 5 | A notice post with a picture. | Attach from the photo album for an inline picture. "File" gives a download box. | `references/kakao.md:15-21` |

### 2.10 Signing out, and an expired session

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | The bell → **Sign out**, at the foot of its sheet. | `onSignOut` runs first (1.5 s at most): the calendar's kept copy, the to-dos beside it, what was typed into the event window and the answers to polls that were not sent are cleared. Then `/__logout` deletes the session row and the cookie, leaves `site_out` for a minute and redirects to `/`, the sign-in page. That page clears what the site kept in this browser for a member (`FORGET`), after **Sign out** also what was not sent yet (`HOLD`). | `push/site/js/push.js:442-446`; `cal/js/cal-util.js:28-45`; `gate/functions/_middleware.js:272-277`, `:48-53` |
| 2 | — | Other things kept in this browser stay: theme and language (`site_theme`, `site_lang`), calendar view and hidden calendars (`cal_view`, `cal_hidden`), reading places (`rd_at`, `site_text_at`), the place and the ticks of Catch up (`catchup_place:<member>`, `site_ticks_<member>`), the chat's read marks (`site_chat_seen`; they count only for the member in `site_chat_who`), the notification switches (`push_prefs`). A feature that keeps something a second member must not see adds its key to `FORGET`. | `_middleware.js:48-53`; `ds/theme.js:13-14`; `notes/js/text-place.js:81`; `cu/js/catchup-dot.js:13-15`; `chat/js/chat.js:39-42`; `push/site/js/push.js:66` |
| 3 | Notifications still arrive on this device. | Sign-out does not unsubscribe the device (**not handled**). A device is dropped only when its member leaves `ALLOWED_EMAILS`. | `push/lib/push.js:455-457`; `ios-webapp-push/references/server.md:85` |
| 4 | The session ends: 180 days after sign-in, or on the next request after the member is removed from the list. Loading any page then shows the sign-in page with "You were signed out. Please sign in again." After signing in, the person is back at that page, at the same `#`. | Sessions are fixed at sign-in and never extended. The allow-list is read on every request. A database that gives no answer ends nobody's session: the API says 503, not 401. | `gate/lib/auth.js:186-187`, `:196-215`; `_middleware.js:62`, `:280-294`; `google-signin-team-gate/references/setup.md:168` |
| 5 | A tab left open: the calendar, the polls or the chat reload it into the sign-in page. | Their API calls get `401 {error:"auth"}`, set `site_out` for the tab and call `location.reload()`; the calendar's call also clears its kept copy. What was not sent yet is kept for the same member: a message (`site_unsent`), marks and answers to a poll (`cal_unsent_polls`), what was typed into the event window (`cal_draft`, in this tab). The chat asks every 45 s while closed and the calendar every 60 s while visible, so this happens within about a minute. | `_middleware.js:264-265`; `cal/js/cal-util.js:47-65`; `chat/js/chat-util.js:16-20` |
| 6 | Other parts of an open tab do not reload by themselves. | Data files get `401 "Sign in first."` as plain text. A tab opened for the first time after expiry then says "Couldn't load this." with **Try again**, and that button reloads the page into the sign-in page. A tick made in Catch up stays in the browser and is sent after the next sign-in. | `_middleware.js:293`; `ds/load.js:59-64`; `cu/js/ticks.js:113` |
| 7 | A removed member signs in again: "This site is for the Example Lab team only." | — | `_middleware.js:59` |

### 2.11 Finding a time

A poll asks everybody for the half hours they can make in a run of days. Details:
[group-poll/references/design.md](../../skills/group-poll/references/design.md).

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Alex clicks **Find a time** beside the calendar's title. On a phone the same button stands in the New event window, beside its title; a title that was typed there goes along. | With polls open it lists them, with **New poll**; with none it goes straight to a new one. Pressed before the polls have loaded, it waits for them, so nobody starts a second poll beside one that is running. | `poll/polls.html:4`, `:10`; `poll/js/polls.js:196-212`, `:614-619` |
| 2 | **New poll**: Title ("e.g. Week 1 meeting"), First day, Last day (tomorrow and the six days after it), **Earliest time** and **Latest time** (9:00 and 24:00). What is running already stands on top: "Still open: Kick-off". | The other end goes along: the last day is never before the first, and the hours are at least one apart. | `polls.js:247-283` |
| 3 | Clicks **Post**. If something is wrong, one red line: "Add a title." / "Pick the first and the last day." / "The last day is before the first." / "The first day is over." / "At most 31 days, within a year." | The first three are checked on the page, the rest on the server. The poll then opens in the same window. A poll keeps the hours it was made with. | `polls.js:284-296`; `poll/js/poll-strings.js:18-20`; `group-poll/assets/lib/polls.js:46-55` |
| 4 | Blair's phone: "Find a time", "Week 1 planning · Dec 28 – Jan 3". On the site the poll is the first line of Upcoming, "Mark your times" in the accent, and on a phone also a line above the calendar. Once Blair has answered that line stays, quietly: it is the way to the overlap. | The list is asked for every 60 s, and on return after 5 s. The list of the last visit is drawn first, so nothing is pushed down when the new one comes. A tap on the notification opens the poll. | `polls.js:37`, `:41`, `:88-107`, `:236-240`, `:620-630`, `:637-638` |
| 5 | The poll: **My times** and **Everyone** side by side from 821 px, one at a time below that. Blair draws over the half hours that fit; a press on a day marks the whole day; **Undo** takes the last stroke back. What is on the calendar shows through. Who can make none of them presses **No time works**: that is an answer, sent at once. | A drag marks or clears, by the first cell it touches. The whole grid is in view, so a finger marks and never scrolls; more than seven days turn like pages. | `polls.js:11-12`, `:38`, `:424-459`, `:494-495`, `:511-535` |
| 6 | Presses **Save** (the window goes to **Everyone**) or **Close window** (saves what is marked and closes). | Until then the marks stay in this browser (`cal_unsent_polls`), also over a reload, and a press outside or a pull does not close the window. A grid with nothing marked is no answer: Blair stays among "Not yet". | `polls.js:77-81`, `:503-510`; `poll/js/outbox.js` |
| 6b | No connection: the answer shows all the same. Under the names, in red, "Not saved yet. It will be sent again by itself."; the poll's line says "Not saved yet". | The answer is written into this browser before it is sent. It goes out again when the connection is back, at the next opening, and whenever the polls are loaded. When the poll has ended meanwhile the answer is dropped, and the line says "Ended before your answer was saved" until Blair has read it. | `polls.js:128-184`, `:394-396` |
| 7 | **Everyone** shades each half hour by how many can make it; the line under the grid names them, and says what is on the calendar then. Under it who is missing: "Not yet: Casey". | One's own marks count as they stand on the screen. While the window is open the poll is asked for every 8 s. | `polls.js:83`, `:363-412` |
| 8 | When everybody has answered, Alex's phone: "Everyone has answered". A member who has not answered gets one reminder, "When are you free?". | The reminder comes a day after the poll was made, or the evening before its first day if that is sooner, and only between 9:00 and 22:00. | `group-poll/assets/lib/polls.js:186`, `:189-195`, `:203` |
| 9 | Alex chooses a time on **Everyone** and clicks **Add to calendar**. A line says "On the calendar Dec 29 10:00 – 12:00" with **End poll with this time**. | The event is made on the server and is on the calendar at once. The poll stays open: nothing ends it, or closes its window, by itself. | `polls.js:541-545`, `:329-335`, `:14-17` |
| 10 | **End poll** asks "End for all?" on the button; a second press ends it. **Open again** takes it back. Only the member who asked sees **Delete** ("Click again to delete") and the pencil that changes the title. | A poll that somebody else ends or deletes says so where it is open ("Ended", "Picked", "This poll was deleted."); the window stays. The days and the hours of a poll can't be changed, because the answers are marked on them. | `polls.js:42`, `:115-127`, `:319-320`, `:583-612` |

### 2.12 Catching up, and going on where one stopped

One page with all of the project's research, in the order somebody can follow. Details:
[catch-up/references/design.md](../../skills/catch-up/references/design.md).

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | The book icon at the end of the header, with a dot when something new has not been seen. Clicks it: "2 left, about 2 min", the choice **Essentials** or **Everything**, one button (**Start reading**, later **Continue reading**), who has read how much, the stages, a line above them on how they are read, **How to read**, then the topics with their papers. | The stage in hand is open, the others are folded. **New** and **Updated** stand as they were when the list was opened. | `cu/js/catchup.js:158-171`, `:232-237`, `:250`; the dot: `cu/js/catchup-dot.js:24-41` |
| 2 | Chooses **Everything**. Between the items of the path stand the other texts of each stage, the stages with nothing on the path are there too (`+`), and what is left counts it all. | One set of ticks: what was read in one order is read in the other. The place that was left stays, and the choice goes along to the member's other devices. The table goes on counting the path, so that everybody is counted alike. | `catchup.js:107-117`, `:177`, `:184`; `cu/js/catchup-data.js:108` |
| 3 | Presses the button. The first open item is there as a text, and the guide beside it: a column at the right from 900 px, a low bar at the bottom below that. | A press on the words of the bar opens it upwards as a sheet; the page behind holds still. Esc, a press outside and a pull close it. | `cu/js/catchup-guide.js:1-2`, `:97`, `:140-143` |
| 4 | Reads, and presses **Read, next** (**Done, next** where something is watched or set up). The item is ticked and the next open one is on the page. | The tick shows at once and is sent 2 s after the last one. The next title is said to a screen reader. | `catchup-guide.js:137-138`, `:113-118`, `:33`; `cu/js/ticks.js:4-5` |
| 5 | Unfolds **In detail** under an item, or reads it in the guide, and presses a section. | The guide goes along with the section: "In detail 1 / 2". **Read, next** ticks it and opens the next one; when the item itself is still open, the last one says **Read, back** and leads to the line that was left. With **Essentials** no section is asked for, with **Everything** they follow their item; those marked **Optional** are in neither order. | `catchup.js:133-142`; `catchup-guide.js:60-65`, `:82`, `:113-115` |
| 6 | Reads a question to check and answers it alone; a press shows the answer. | **Source** behind the answer opens the place that says so. Nothing is ticked or counted by a question. | `catchup.js:140`; `catchup-guide.js:70`, `:83`, `:103-107` |
| 7 | Follows a link in the text, a **Source**, or a text under **Where this goes deeper**. The main button now reads **Back to Catch up**. | It leads back to the same line of the item. A link never moves the guide. | `catchup-guide.js:62`, `:66`, `:124`, `:135`; `cu/js/catchup-place.js:4-6` |
| 8 | Closes the page and comes back later. **Continue reading** opens the item at the line that was left. | The line is written down 0.2 s after scrolling stops, and before anything leads away. It is kept as heading, block and share of the block, so it is found again in the other language and at another size. | `catchup.js:300-314`; `catchup-place.js:4-6` |
| 9 | Goes on on another device. The list and the ticks are the same, and the button leads to the same heading. | The later change of an item counts, whichever device it came from. The page asks for news every 30 s while it is in view, and on return. | `cu/js/ticks.js:6-11`, `:172-179`; `catchup.js:87-95` |
| 10 | Without a connection: the tick stays. "Saved on this device only" beside the table, "Saved on this device. It will be sent to the server later." in the guide. | The queue is sent again after 5 s, 30 s and 5 min, then with the next tick, on return, or when the connection is back. | `cu/js/catchup-strings.js:21`; `ticks.js:16`, `:137-143` |
| 11 | A press on a tick in the list takes it back, or ticks an item without opening it. | Nothing on the page moves by it: only words, colours and ticks change in their places. | `catchup.js:214`, `:173-207` |
| 12 | **How to read**: a part for each other tab, with a few places worth beginning at and what may wait. A press opens the place itself, and the guide says there what to do. | It is a suggestion: its ticks count only in its own fold, not in what is left, in the members' table or in the day of the last tick. | `catchup.js:168`, `:185`; `catchup-guide.js:59`, `:94` |
| 13 | The last item of the order is read: "All caught up". The button goes, its room stays. | The guide closes and the list is shown. Something new comes first only when its stage is before the one in hand; else it waits its turn. | `catchup.js:177-181`; `catchup-guide.js:116-117`; `catchup-data.js:97-104` |

### 2.13 Reading a report, and printing it

Details: [team-reports/references/design.md](../../skills/team-reports/references/design.md).

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Opens **Reports**. The first of the list, or the report that was open before; at the left the list and the contents. | The tab stands in the header only when there is a report: the build leaves an empty one out. | `team-reports/references/design.md`, "Addresses"; `rep/build_reports.py` |
| 2 | Reads, goes away and comes back. The report is where it was left. | The place is kept 0.4 s after scrolling stops, by heading and share of the section, so it holds in the other language too. | `notes/js/text-place.js:93`; `rep/site/js/reports.js:68` |
| 3 | Presses **EN \| KO**. The report changes with the site, and the passage stays under the eye. A report without a Korean version stays in English, and the line under the title says "Korean version to come". | A page in English never loads the Korean texts. | `rep/site/js/reports.js:92` |
| 4 | **Copy link** gives an address that opens this report; `/ko` or `/en` after it opens one language, whatever the site's. | — | `team-reports/references/design.md`, "Addresses" |
| 5 | **Print**. | A4, black on white whatever the theme, the report alone. Formulas, figures and table rows are not cut. | `rep/site/js/reports.js:136`; `rep/site/css/reports.css` |

### 2.14 From a simulation to a comparison

Details: [run-records/references/design.md](../../skills/run-records/references/design.md).

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Alex's script ends. It has written one JSON record with every condition and result; `run_record.py send` sends it. | The server refuses a record without the conditions it must have and says which. It hides keys and paths of somebody's computer. No commit, no deploy. | `runs/tools/run_record.py`; `runs/lib/runs.js` |
| 2 | Blair opens **Reports → Runs**: the run is on top, with its main number at the right. | The list is asked for when the page opens. | `runs/site/js/runs.js` |
| 3 | Ticks it and an earlier one. A bar at the lower edge: "2 runs picked", **Clear**, **Compare**. | Two to four runs; at four the other boxes go off. | `runs/site/js/runs.js:52` |
| 4 | **Compare**: the results side by side, then **What differs**, then what is the same, folded. | The comparison is an address, so it can be sent or put into a report. | `run-records/references/design.md`, "The comparison" |
| 5 | **Copy command** on one run. | The exact command, with the commit and the versions beside it, so that somebody else can repeat it. | `runs/site/js/run-strings.js:10` |

### 2.15 A conversation with an AI tool reaches the log

Details: [ai-log/references/design.md](../../skills/ai-log/references/design.md), [upload.md](../../skills/ai-log/references/upload.md).

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Once: **Add conversations → Automatic → Copy a new key**. The page never shows the key; the assistant's script takes it from the clipboard after the member has said yes to what goes up. | A key belongs to one member and can only add. The server keeps its hash. | `ai-log/references/upload.md`, "Upload keys" |
| 2 | Works with Claude Code, Codex or Gemini CLI as always. | The tool's hook starts a script in the background, which sends only the new messages once the conversation has been quiet for 3 minutes. Keys and passwords are hidden before anything leaves the computer. No AI tokens, no deploy. | `ai-log/references/upload.md`, "When it sends" |
| 3 | A teammate opens **AI log**: the people, at the right the conversations by project and state, at the left the one that is open. A blue dot marks what is not read. | The open tab asks once a minute for what changed. New messages come in under a pill "2 new messages"; the text being read does not jump. | `ai/site/js/ailog.js:48`, `:263` |
| 4 | **Verification**: one row for every result that the team took from an AI tool or a paper, and how it was checked. | The rows are files of the repository, one folder per member. A wrong result stays, marked **Rejected**. | `ai-log/references/verification.md` |
| 5 | Deletes a conversation of one's own: **Delete** → "Delete for everyone?" | It does not come back with the next upload. | `ai/site/js/ailog.js:476` |

### 2.16 Asking the graph how it all hangs together

Details: [research-graph/references/screen.md](../../skills/research-graph/references/screen.md).

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Presses **Map**. The points fly to their places once; names come with the zoom. | The data is fetched when the finger goes down on the tab, before the press ends. With reduced motion there is no opening. | `graph/site/js/graph.js:632`; `graph/site/js/graph-opening.js` |
| 2 | Drags to turn, drags empty space to move, the wheel or two fingers to zoom. On a phone the graph is flat: one finger moves it. | It cannot be drawn into empty space, and small points answer from some way off. | `graph/site/js/graph-space.js`; `graph/site/js/graph-flat.js` |
| 3 | Presses a point. Its card: what it is, one sentence, then every line with its **reason** and **source**. | A line exists only with both. The picture moves the point out from under the card. | `research-graph/references/screen.md`, "The card" |
| 4 | **Open the paper note**, **Open the report**, a source: the page itself. Back goes through what was opened. | Every point, topic and report has an address of its own. | `research-graph/references/screen.md`, "Addresses" |
| 5 | Chooses **Colour by: Year** on the laptop; the phone shows it too. | Colour by and Layout are kept on the server per member; everything else in this browser. Nothing is kept until somebody chooses. | `graph/site/js/prefs.js`; `research-graph/references/screen.md`, "What is kept, and where" |

---

## 3. States, per screen

Exact words from the code, in English and in Korean. Both languages stand side by side in each feature's strings file
([language.md](../../skills/team-site-design-system/references/language.md#how-the-words-are-organised)). The design-system
rule for each state is in `team-site-design-system/references/design.md:300-315`: Empty is one grey line with the action
beside it; Loading is a grey dot and "Loading", "never a spinner over content"; Error is a red line or a red banner "with
what to do"; Not configured is a warning banner "that names the missing setting".

### 3.1 Sign-in page

Always dark. It holds both languages: it shows the one this browser last used on the site, and where the site was never open the
English words with one line in Korean under them. Source: `gate/functions/_middleware.js`.

| State | Words | Where |
|---|---|---|
| Default | **Sign in with Google** / **Google로 로그인** | `:175` |
| Clicked | (no words; the pill fades to half opacity and ignores clicks; coming back with the Back button undoes it) | `:143`, `:208-221` |
| Cancel at Google | (no message) | `:315` |
| Refused | "This site is for the Example Lab team only." / "Example Lab 팀만 쓰는 사이트입니다." (403) | `:59`, `:321-323` |
| Failed check | "Couldn't sign in. Try again." / "로그인하지 못했습니다. 다시 시도하십시오." (403; 503 when the database gave no answer; a Google-side error other than Cancel shows the same line with status 200) | `:60`, `:315`, `:321-323` |
| The session ended | "You were signed out. Please sign in again." / "로그인이 만료되었습니다. 다시 로그인하십시오." | `:62`, `:179` |
| Not configured | "Sign-in isn't set up yet: GOOGLE_CLIENT_ID and the D1 binding DB." (503, message only, no pill) | `:63`, `:158` |
| In-app browser (KakaoTalk) | **Open in Safari** / **Open in browser** (**Safari로 열기** / **브라우저에서 열기**); hint "Google sign-in works in Safari, not inside this app." / "Google sign-in works in your browser, not inside this app." | `:176`, `:197-206` |
| Request from another site | `403 {error:"origin"}` (API writes only; no screen) | `:253-256` |

### 3.2 Calendar

Strings: `cal/js/cal-strings.js` (`:7-30`, `:31-54`).

**Sync note** (beside the title, a 6 px dot and one or two words; not on phones):

| State | EN | KO | Where |
|---|---|---|---|
| Before the script runs | "Loading" | "불러오는 중" | `cal/calendar.html:20` |
| A full load is running | "Syncing" (the dot pulses) | "동기화 중" | `calendar.js:218` |
| What is on the screen is from before (kept from the last visit, or the last reading failed) | "As of 09:12"; from another day "As of 12/24 Thu". The dot pulses while the new answer is on its way and is red after a failure | "09:12 기준", "12/24 (목) 기준" | `calendar.js:216-217` |
| Live | "Synced 14:20", tooltip "Refreshes every minute and when you return to this tab" | "동기화 14:20", "1분마다, 그리고 이 창으로 돌아올 때 새로 읽음" | `calendar.js:219` |
| Not connected | "Not connected" | "연결 전" | `calendar.js:220` |
| Error, and nothing to show | "Calendar error" | "캘린더 오류" | `calendar.js:221` |

A quiet reload (polling, Today, after a save) does not show "Syncing": `load({quiet:true})` passes no busy state
(`calendar.js:150`).

**Banner** (under the toolbar):

| Mode | EN | KO | Where |
|---|---|---|---|
| Not configured | "Google Calendar isn't connected yet. Striped events are a preview of the official schedule." | "Google Calendar가 아직 연결되지 않았습니다. 빗금 일정은 공식 일정 미리 보기입니다." | `calendar.js:242-244` |
| Nothing answers when the page is opened (offline) | "Couldn't reach the calendar." | "캘린더에 닿지 못했습니다." | `calendar.js:243`, `:247-248` |
| Error | "**Couldn't connect to Google Calendar.**" then the reason, for example "Calendar not found. Check GOOGLE_CALENDAR_ID and the sharing." | "**Google Calendar에 연결하지 못했습니다.**" and the reason | `calendar.js:246-249` |
| Live | (hidden) | (hidden) | `calendar.js:250` |

The reasons, by server code (`cal-strings.js:57-83`):

| Code | EN | KO |
|---|---|---|
| `not-configured` | "Google Calendar is not connected yet." | "Google Calendar가 아직 연결되지 않았습니다." |
| `sa-json` | "GOOGLE_SA_JSON is not valid. Paste the whole key file again." | "GOOGLE_SA_JSON 값이 잘못됐습니다. 키 파일 전체를 다시 붙여 넣어 주세요." |
| `sa-key` | "Couldn't read the service account key. Paste the key JSON again." | "서비스 계정 키를 읽지 못했습니다. 키 JSON을 다시 붙여 넣어 주세요." |
| `google-auth` | "Google sign-in failed. Check the service account key." | "Google 로그인에 실패했습니다. 서비스 계정 키를 확인해 주세요." |
| `google-401` | "Google refused the credentials. Check the service account key." | "Google이 인증을 거절했습니다. 서비스 계정 키를 확인해 주세요." |
| `google-403` | "The service account has no access to this calendar. Share the calendar with the service account email ("Make changes to events")." | "서비스 계정에 이 캘린더 권한이 없습니다. 캘린더를 서비스 계정 메일과 공유해 주세요 ("일정 변경" 권한)." |
| `google-404` | "Calendar not found. Check GOOGLE_CALENDAR_ID and the sharing." | "캘린더를 찾지 못했습니다. GOOGLE_CALENDAR_ID와 공유 설정을 확인해 주세요." |
| `google-429` | "Google has had too many requests. It passes by itself." | "Google에 요청이 너무 많습니다. 잠시 뒤 저절로 풀립니다." |
| `offline` (no answer at all) | "The server could not be reached." | "서버에 닿지 못했습니다." |

**Google Calendar card** (side column): live "Connected to **{name}**. Changes here go straight to Google Calendar, and
edits there show up here within a minute." with **Open in Google Calendar**; not connected "Not connected yet."; error: the
reason, or "Checking the connection…", with **Try again** (`calendar.js:573-587`, `:980`).
The official schedule has no button: the first visit after a deploy puts it in
(`shared-google-calendar/references/decisions.md:139-142`).

**Other calendar states:**

| State | EN | KO | Where |
|---|---|---|---|
| Upcoming list empty | "Nothing scheduled." | "앞으로 잡힌 일정 없음" | `calendar.js:553` |
| Week with no events | grid lines only | the same | `shared-google-calendar/references/design.md:483` |
| Too many events in a day | "+2 more" (desktop), "+2" on phones with the full words as `aria-label` | "+2개 더" | `calendar.js:269-274` |
| Day list with no events | an empty list and **New event on this day** (no empty-state line: **not handled**) | **이 날에 일정 추가** | `calendar.js:883-890` |
| Read only (not connected, or not reached) | sheet title **Event**, fields disabled, Save hidden, note "Read only until Google Calendar is connected."; **New event on this day** hidden | "Google Calendar를 연결하기 전에는 읽기만 됩니다." | `calendar.js:699`, `:610-716`, `:890` |
| Opened from the kept copy | the events of the last visit, read only, until the calendar answers. An event that is open by then can be edited from that moment; a **New event** that was asked for meanwhile opens then | the same | `calendar.js:72-73`, `:190-199` |
| The very first opening, nothing known yet | the empty grid with today and the time line, "Syncing"; Upcoming keeps the room of four lines and says nothing | the same | `calendar.js:552-553` |
| Next event (phones, one line over the grid) | "Next · Today 19:00 · Reading group"; nothing within a week: no line; before the first answer the line is there and empty | "다음 · 오늘 19:00 · Reading group" | `calendar.js:556-566` |
| A to-do on its day | an open square and its words, tooltip "To-do: …"; in the day's list "To-do · Alex" | "할 일: …" | `calendar.js:256`, `:540-542` |
| Validation | "Add a title." · "Pick a date." · "The end date is before the start." · "The end time is before the start." | "제목을 적어 주세요." · "날짜를 골라 주세요." · "끝 날짜가 시작 날짜보다 빠릅니다." · "끝 시각이 시작 시각보다 빠릅니다." | `cal-strings.js:28`, `:52` |
| Save / delete refused | the change is taken back and the window is open again with "Couldn't save: {m}" / "Couldn't delete: {m}" | "저장하지 못했습니다: {m}" / "삭제하지 못했습니다: {m}" | `cal-strings.js:29`, `:53` |
| Delete armed | "Click again to delete" (red) | "한 번 더 누르면 삭제" | `calendar.js:846-849` |
| Typed and not saved | the window opens with it: "What you typed before. **Clear**" | "전에 적던 내용입니다. **비우기**" | `cal-strings.js:24`, `:48` |
| Success | the sheet closes at the press and the change shows in the grid; when the server has it, "Saved" or "Deleted" at the bottom of the screen for 2.2 s | "저장했습니다", "삭제했습니다" | `calendar.js:809-819`, `:829-841` |
| Signed out | the page reloads into the sign-in page | the same | `cal/js/cal-util.js:65` |

A quiet reload that fails turns the calendar to **Calendar error**; what is loaded stays on the screen, read only. The next
one that succeeds, a minute later or on return, makes it live again and asks for `/api/status` once more
(`calendar.js:146-188`). The reason in the banner is then the browser's own words. The events stay however often the loading
fails; they go only when the answer says that this site may no longer read the calendar.

### 3.3 Research log

Strings: `log/site/js/rec-strings.js` (`:7-23`, `:24-40`). The logs themselves, and the
templates of a new file, stay as the team writes them.

| State | EN | KO | Where |
|---|---|---|---|
| Loading | "Loading", only after half a second | "불러오는 중" | `ds/load.js:52`; `records.js:209` |
| Load failed | "Couldn't load this." and **Try again**; no week tabs. It is asked for again when the tab is opened and when the connection is back | "불러오지 못했습니다." and **다시 시도** | `records.js:212`; `ds/load.js` |
| No weeks | "No logs." | "기록이 없습니다." | `records.js:137` |
| Week not started | "**Not started** · Tue, Jan 12 – Mon, Jan 18" | "**시작 전** · 1월 12일 (화) – 1월 18일 (월)" | `records.js:174` |
| Open week | "**This week** · Tue, Jan 5 – Mon, Jan 11, closes at 24:00" | "**이번 주** · 1월 5일 (화) – 1월 11일 (월) 24:00 마감" | `records.js:173` |
| Closed week | lock glyph; "**Closed** · Tue, Dec 29 – Mon, Jan 4" | "**마감된 주차** · 12월 29일 (화) – 1월 4일 (월)" | `records.js:171` |
| To-dos | "7 open · 2 done"; none in the week: no list | "남은 일 7 · 끝낸 일 2" | `log/site/js/todos.js:67-79` |
| To-dos beside the calendar | "To-dos", "Week 3"; more than six: "3 more"; nothing open: no card | "할 일", "3주차", "3개 더 보기" | `log/site/js/todos.js:121-134` |
| Team notes missing | open: "No file yet." + **Create from template ↗**; closed: "No meeting notes this week." | "아직 파일이 없습니다." + **양식으로 만들기 ↗**; "이 주의 회의 기록이 없습니다." | `records.js:124` |
| Personal log missing | open: "Alex hasn't started a log for week 3." + **Create from template ↗**; closed: "Alex has no log for week 3." | "Alex의 3주차 기록이 아직 없습니다."; "Alex의 3주차 기록이 없습니다." | `records.js:151-153` |
| Template only | open: "Nothing written yet." + **Start writing ↗**; closed: "Nothing was written this week." | "아직 적은 내용이 없습니다." + **쓰기 시작 ↗**; "이 주에는 적은 내용이 없습니다." | `records.js:155-157` |
| Has entries | a dot on the week tab, tooltip "Has entries" | "기록 있음" | `records.js:109` |
| Week rule | under "Week dates and closing rule": "A week runs **Tuesday to the following Monday** (Asia/Seoul). After Monday 24:00 it closes and is not edited. Add anything missed to this week's log." (days and zone come from the data) | under "주차별 기간과 마감 규칙": "한 주는 **화요일부터 그다음 월요일까지**입니다 (Asia/Seoul). 월요일 24:00에 마감되고, 그 뒤에는 고치지 않습니다. 빠뜨린 내용은 이번 주 기록에 적습니다." | `records.js:112-114` |

### 3.4 References

Strings: `refs/site/js/refs-strings.js` (`:9-22`, `:23-36`); "Loading" and "Couldn't load this." are the design system's
(`ds/load.js:18`). Titles, authors and descriptions show as they were written.

| State | EN | KO | Where |
|---|---|---|---|
| Loading | "Loading", only after half a second. An opened note shows its title at once and "Loading" in the place of the text | "불러오는 중" | `refs/site/js/refs.js:121`; `papers.js:241-244`, `:278` |
| Load failed | "Couldn't load this." + **Try again**, in the place of what is missing: the overview, the list, a note, a survey, or the search when the texts did not come | "불러오지 못했습니다." + **다시 시도** | `refs.js:123-129`; `papers.js:201`, `:248-254`, `:272` |
| No match | "No matching papers." | "맞는 논문이 없습니다." | `papers.js:200` |
| Count | "12 of 41" | "41편 중 12편" | `papers.js:198` |
| A choice that would leave nothing | its count is 0 and it cannot be pressed | the same | `papers.js:189` |
| Marks of a link | **Unverified** / **Verified** | **미확인** / **확인됨** | `refs.js:48-52` |
| How far a paper was read | "Read in full", "Read in part", "Abstract only". The list names only the last two | "전문 읽음", "일부 읽음", "초록만 읽음" | `papers.js:139-140`, `:177` |
| No Korean version | in Korean: the English text under the line | "아직 한국어로 번역되지 않았습니다." | `papers.js:133`; `refs.js:148` |
| Reader line | "Read by Alex" | "읽은 사람: Alex" | `papers.js:177` |

### 3.5 Theory tab and reader

Strings of both: `notes/js/theory-strings.js` (`:7-13`, `:14-20`). Chapters and their
titles show as they are written, and so does "Figure 1.1." before a caption.

| Screen | State | EN | KO | Where |
|---|---|---|---|---|
| Theory tab | No chapters | "Chapters are being written." | "아직 올라온 장이 없습니다." | `notes/js/theory-tab.js:94` |
| Both | Loading | "Loading", only after half a second | "불러오는 중" | `ds/load.js:54-55` |
| Both | The next text takes longer | the one before stays; after 0.3 s it fades to 40 % within 0.2 s, until the new one is there | the same | `ds/load.js:45-50` |
| Both | Load failed | "Couldn't load this." **Try again**; it asks again by itself when the connection is back | "불러오지 못했습니다." **다시 시도** | `ds/load.js:59-66` |
| Reader | EN \| KO without a connection | "The Korean text couldn't be loaded." at the foot for 4 s; the text stays as it is | "한국어 글을 불러오지 못했습니다." | `reader.js:267` |
| Reader | Unknown address | "Chapter not found. Back to Theory" | "찾는 장이 없습니다. 이론으로 돌아가기" | `reader.js:199` |
| Both | Link to a chapter not published yet | plain text, tooltip "Not published yet" | "아직 공개 전" | `notes/js/chapter.js:372-373` |
| Both | Cross-reference that does not exist | "(??)", tooltip: the key that was asked for | the same | `chapter.js:242-246` |
| Both | Jump to an equation, figure or section | a soft accent flash: 2 s in the reader, 1.8 s in the tab | the same | `notes/css/reader.css:140`; `notes/css/theory.css:67` |

### 3.6 Team chat

Strings: `chat/js/chat-strings.js`.

| State | EN | KO | Where |
|---|---|---|---|
| Empty, All, mouse | "No messages yet. Write below, or drag over any text in the notes, logs or papers to comment on it." | "아직 메시지가 없습니다. 아래에 쓰거나, 노트 · 기록 · 논문의 글을 드래그해 코멘트를 남깁니다." | `chat/js/chat-strings.js:10`, `:29` |
| Empty, All, touch | "…or select any text in the notes, logs or papers to comment on it." | "…글을 선택해 코멘트를 남깁니다." | `:11`, `:30` |
| Empty, This page, mouse | "No comments on this page yet. Drag over a passage and choose Comment." | "이 페이지에 단 코멘트가 아직 없습니다. 구절을 드래그하고 "코멘트"를 누릅니다." | `:12`, `:31` |
| Empty, This page, touch | "No comments on this page yet. Select a passage and tap Comment." | "…구절을 선택하고 "코멘트"를 누릅니다." | `:13`, `:32` |
| No chat on the server (no database, 404) | "Chat isn't connected yet. Copy still works." | "채팅이 아직 연결되지 않았습니다. 복사는 됩니다." | `:14`, `:33` |
| No connection | "No connection. Trying again." | "연결이 없습니다. 다시 시도하는 중입니다." | `:17`, `:36`; `chat.js:298-304` |
| A message that did not go | "Not sent yet" under it with **Try again**; the button in the header has a "!" and reads "Team chat, a message is not sent yet" | "전송 안 됨", **다시 시도** | `:17`, `:36` |
| Refused by the server | "Couldn't send. Try again.", "A message holds 4,000 characters at most." | "보내지 못했습니다. 다시 시도하시기 바랍니다.", "메시지는 4,000자까지 쓸 수 있습니다." | `:14`, `:33` |
| Delete failed | "Couldn't delete." | "지우지 못했습니다." | `chat.js:936` |
| Delete armed | "Delete?" | "삭제 확인" | `chat.js:921-926` |
| Editing, replying | "Editing" with **Save**; "Reply to Blair" with **Cancel**; an edited message says "edited", a reply to a deleted one "Deleted message" | "메시지 고치기", "Blair에게 답장", "수정됨", "삭제된 메시지" | `:19`, `:38`, `:20`, `:39` |
| Search | "Search the chat"; nothing found: "No message has these words." | "채팅에서 찾기", "찾은 메시지가 없습니다." | `:21`, `:40` |
| Back after a while | the line "New messages from here" over the first unread one | "여기부터 새 메시지" | `:18`, `:37` |
| Quoting | "Commenting on" | "코멘트할 구절" | `:8`, `:27` |
| Copied | "Copied" | "복사됨" | `chat.js:1037` |
| Unread | the number on the button (9+ from ten), label "Team chat, 2 new" | "팀 채팅, 새 메시지 2개" | `chat.js:373-377` |
| Day separators | "Today", "Yesterday", "Tue, Dec 22" | "오늘", "어제", "12월 22일 (화)" | `chat.js:490-493`; `chat/js/chat-util.js:43-49` |
| Loading | (nothing shows until the first answer) | the same | `chat.js:263-293` |

### 3.7 Bell sheet and install pop-up

One status line for every device state (`push.js:137-157`), and under a try that stopped the step and its error in small type (`#push-code`). The line numbers in the table are those of
`push/site/js/push-strings.js`.

| State | EN | KO | Line |
|---|---|---|---|
| iPhone browser, not installed | "Add the app to your Home Screen to get notifications." | "홈 화면에 앱을 추가하면 알림을 받을 수 있습니다." | `:25`, `:110` |
| Inside KakaoTalk | "Open this page in Safari to install the app."; on Android "… in your browser …" | "앱을 설치하려면 이 페이지를 Safari로 열어야 합니다." | `:26`, `:111` |
| iOS before 16.4 | "Notifications need iOS 16.4 or later." | "알림은 iOS 16.4 이상에서 받을 수 있습니다." | `:28`, `:113` |
| Browser without push | "This browser can't show notifications." | "이 브라우저는 알림을 보여 주지 못합니다." | `:29`, `:114` |
| Checking | "Checking…" | "확인하는 중…" | `:39`, `:124` |
| Not configured | "Notifications aren't set up on the server yet." | "서버에 알림이 아직 설정되지 않았습니다." | `:30`, `:115` |
| Blocked, iPhone app | "Notifications are off for this app. Turn them on in Settings → Notifications → Lab." | "이 앱의 알림이 꺼져 있습니다. 설정 → 알림 → Lab에서 켤 수 있습니다." | `:32`, `:117` |
| Server not reached | "The server could not be reached. Check the connection and open this window again." | "서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 이 창을 다시 여십시오." | `:31`, `:116` |
| Blocked, a browser on a computer | "Notifications are blocked for this site in the settings of {b}." ({b}: the browser's name) | "{b} 설정에서 이 사이트의 알림이 막혀 있습니다." | `:33`, `:118` |
| Blocked, Android | "Notifications are blocked in {b}. In the phone's Settings → Notifications, turn on {b}, then allow this site in its notification settings." An app that Chrome installed is named itself; Samsung Internet points to Chrome. | "{b}에서 알림이 차단되어 있습니다. 휴대폰 설정 → 알림에서 {b}의 알림을 켜고, {b} 설정에서 이 사이트의 알림을 허용하십시오." | `:34`, `:119` |
| Off | "Notifications are off on this device." | "이 기기에서는 알림이 꺼져 있습니다." | `:37`, `:122` |
| On | "Notifications are on for this device." | "이 기기에서 알림을 받습니다." | `:38`, `:123` |
| Turning on, step by step | "Waiting for your answer to the permission prompt…" → "Registering this device…" → "Saving…" | "알림 허용 창의 응답을 기다리고 있습니다." → "이 기기를 등록하고 있습니다." → "저장하는 중…" | `:40`, `:125` |
| It stopped | one sentence for the step: the prompt was not answered, the service did not start, the push service did not answer, the server did not save | the same in Korean | `push.js:160-165` |
| Save failed | "Couldn't save. Try again." (the switch moves back) | "저장하지 못했습니다. 다시 시도하시기 바랍니다." | `:39`, `:124`; `push.js:464-477` |

The switches are disabled unless the state is On or Off. **Turn on notifications** shows only when Off, and is
disabled when all switches are off (`push.js:198-206`). In an iPhone browser the bell opens the
install pop-up instead of the switches, with the foot (name, **Site guide**, **Sign out**) under it, unless a poll or a notice waits
(`push.js:449-453`).

### 3.8 Guide and intro

The words of its buttons are in `guide/site/js/guide-strings.js`; those of the chapters and new features belong to the site
(`guide-text.js`) and stand there in both languages. The intro is English only.

| Screen | State | EN | KO | Where |
|---|---|---|---|---|
| Guide | Buttons | **Start**, **Continue**, **Back**, **Next**, **Done**; **Show me**, **Skip all**, **About this page**; the cross: "Close" | **시작**, **이어서 보기**, **이전**, **다음**, **완료**; **보기**, **모두 건너뛰기**, **이 화면 안내**; "닫기" | `guide/site/js/guide-strings.js`; `guide.js`, `speak()` |
| Guide | The list | "Welcome, Alex" / "Each chapter opens the page itself and shows what is kept there and how to use it. …"; later "Where do you want to begin?" | "Alex님, 환영합니다" / "각 안내는 그 화면을 직접 열어서 무엇이 있고 어떻게 쓰는지 보여 줍니다. …"; "어디부터 볼지 고르기" | `guide/site/js/guide-strings.js` |
| Guide | New features | "What's new" · "2 new features" and their names; then "What's new 1 / 2" | "새 기능" · "새 기능 2개"; "새 기능 1 / 2" | the same |
| Guide | Blocked | does not start during the intro or while any dialog is open; by itself also not beside an open chat, over a half-written text or at an opening from a notification | the same | `guide.js`, `blocked` and `typing`; `first-visit.js`, `goal` |
| Intro | Text | the site name, then one headline per scene (the demo: "Open It Up", "Every Layer", "One Chip"); **Skip** | English | `intro/intro-markup.html:29-36` |
| Intro | Slow 3D | the dimmed arrival is lifted after 4 s even if the scene has not drawn | the same | `intro/intro.js:245` |

### 3.9 Polls

Strings: `poll/js/poll-strings.js` (`:5-22`, `:23-40`).

| State | EN | KO | Where |
|---|---|---|---|
| Waits for me (Upcoming, the line above the calendar) | "Mark your times" | "되는 시간 표시하기" | `polls.js:84` |
| Answered, or over | "2 of 3 answered" | "3명 중 2명 답함" | `polls.js:84` |
| Answered, not on the server yet | "Not saved yet"; in the window "Not saved yet. It will be sent again by itself." | "저장 안 됨", "저장 안 됨. 자동으로 다시 보냅니다." | `polls.js:84`, `:395` |
| Ended before my answer was saved | "Ended before your answer was saved", until the poll was opened once | "답이 저장되기 전에 종료됨" | `polls.js:84`, `:304` |
| Under the grid | a name with a full or an empty dot, tooltip "Blair has answered" / "Casey hasn't answered yet" | "Blair 님은 답했습니다" / "Casey 님은 아직 답하지 않았습니다" | `polls.js:300` |
| Under the names | "Not yet: Alex, Casey"; "Everyone has answered."; once it has ended "No answer: Casey" | "아직: Alex, Casey", "모두 답했습니다.", "답 없음: Casey" | `polls.js:394-395` |
| No time works for me | the button "No time works"; with times marked it asks "Clear my times?"; then under my grid "You said that no time works. Mark a time to change it." | "되는 시간 없음", "표시한 시간을 지울까요?", "되는 시간이 없다고 답했습니다. 시간을 표시하면 바뀝니다." | `polls.js:524`, `:384` |
| Who can make no time, under Everyone | "No time works: Casey"; when all say so "No time works for anyone." | "되는 시간 없음: Casey", "모두 되는 시간이 없다고 답했습니다." | `polls.js:385` |
| A time that all the others can make | "Everyone but Casey" | "Casey 빼고 모두" | `polls.js:408` |
| A time that nobody can make | "Nobody" | "되는 사람 없음" | `polls.js:408` |
| A time is on the calendar | "On the calendar Dec 29 10:00 – 12:00" | "캘린더에 추가됨 12월 29일 10:00 – 12:00" | `polls.js:330-334` |
| Ended | "Picked" and the time, or "Ended"; **Open again** | "정해진 시간", "종료된 투표"; **다시 열기** | `polls.js:334` |
| Ended or deleted by somebody else while it is open | the same words appear in the window; "This poll was deleted." | "지워진 투표입니다." | `polls.js:116-126` |
| **Find a time** pressed before the polls are there | "Loading"; when that fails "Couldn't load the polls." and **Try again** | "불러오는 중", "투표를 불러오지 못했습니다.", "다시 시도" | `polls.js:206-212` |
| Another member has signed in meanwhile | "Another member is signed in now."; the answer is dropped | "지금은 다른 팀원이 로그인해 있습니다." | `poll-strings.js:19`; `polls.js:168-182` |
| Two members add a time at once | "Somebody else is adding a time." | "다른 사람이 시간을 추가하는 중입니다." | `polls.js:560-561` |
| Offline, or no database | the polls of the last visit, or none: the calendar goes on without them (no message) | the same | `polls.js:88-106` |

### 3.10 Catch up

Strings: `cu/js/catchup-strings.js` (`:7-23`, `:24-40`).

| State | EN | KO | Where |
|---|---|---|---|
| Loading | "Loading", only after half a second. A browser that does not know the member's ticks waits up to 1.5 s for them | "불러오는 중" | `cu/js/catchup.js:73-74`, `:277` |
| Load failed | "Couldn't load this." + **Try again** | "불러오지 못했습니다." + **다시 시도** | `catchup.js:373` |
| Text failed | the same, in the place of the text. In Korean also when only the Korean text did not come: the English one would look as if there were no translation | the same | `catchup.js:282` |
| Something left in the order chosen | "2 left, about 2 min" | "남은 항목 2개, 약 2분" | `catchup.js:178` |
| Nothing left | "All caught up" | "모두 따라잡음" | `catchup.js:178` |
| The order | **Essentials** / **Everything** | **필수만 읽기** / **전부 읽기** | `catchup-strings.js:12`, `:29` |
| A section that nobody has to read | **Optional** | **선택** | `catchup-strings.js:11`, `:28` |
| New, changed since it was read | **New** / **Updated**; on a fold "1 new" | **새로 추가** / **내용이 바뀜**; "새 항목 1개" | `cu/js/catchup-dot.js:26-31`; `catchup.js:196` |
| Not sent yet | beside the table "Saved on this device only"; in the guide "Saved on this device. It will be sent to the server later." | "이 기기에만 저장됨"; "이 기기에 저장했습니다. 서버에는 나중에 다시 보냅니다." | `catchup.js:182`; `cu/js/catchup-guide.js:63` |
| The browser's storage takes nothing | "Not saved yet. Keep this page open." | "아직 저장되지 않았습니다. 이 화면을 닫지 마세요." | `cu/js/ticks.js:47` |
| A text without a Korean version | the English text | the same | `cu/js/catchup-text.js:53` |

### 3.11 Reports and Runs

Strings: `rep/site/js/report-strings.js`, `runs/site/js/run-strings.js`.

| Screen | State | EN | KO | Where |
|---|---|---|---|---|
| Both | Loading, load failed | "Loading" after half a second; "Couldn't load this." **Try again** | "불러오는 중"; "불러오지 못했습니다." **다시 시도** | `ds/load.js` |
| Reports | The next report takes longer | the one before stays, paler, as in the Theory tab | the same | `ds/load.js:45-50` |
| Reports | A source, `[2]` | its number is a link with the source as tooltip; at the source an arrow, "Back to the text" for a screen reader | "본문으로 돌아가기" | `rep/site/js/reports.js` |
| Reports | No report | "No reports yet."; on a built site the tab is not there at all | "아직 올라온 보고서가 없습니다." | `rep/site/js/report-strings.js:7` |
| Reports | No Korean version | the English text, and "Korean version to come" | "한국어판 준비 중" | `rep/site/js/report-strings.js:7` |
| Runs | No run yet | the row "Reports · Runs" is not shown | the same | `run-records/references/design.md`, "States" |
| Runs | The filters leave nothing | "No runs match." | "맞는 기록이 없습니다." | `runs/site/js/run-strings.js:7` |
| Runs | One picked | "Pick one more run to compare." | "비교할 기록을 하나 더 고르세요." | `runs/site/js/run-strings.js:8` |
| Runs | A deleted run's address | "This run is not there." and **All runs** | "없는 기록입니다." | `runs/site/js/run-strings.js:7` |
| Runs | A run with assumed values | "Assumed values. This run tests the method and predicts nothing." | "가정한 값을 썼습니다. 방법을 시험한 것이고 예측이 아닙니다." | `runs/site/js/run-strings.js:8` |

### 3.12 AI log

Strings: `ai/site/js/ailog-strings.js`.

| State | EN | KO | Where |
|---|---|---|---|
| Loading, load failed | as in Reports | as in Reports | `ds/load.js` |
| Nothing uploaded, one's own | "Nothing here yet." with **Add conversations** | "아직 올린 대화가 없습니다." | `ai/site/js/ailog-strings.js:43` |
| Nothing uploaded, a teammate | "Blair hasn't added any conversations yet." | "Blair이(가) 올린 대화가 아직 없습니다." | `ai/site/js/ailog-strings.js:43` |
| Search without a result | "No matches." | "찾는 대화가 없습니다." | `ai/site/js/ailog-strings.js:42` |
| States of a thread | **Ready for review**, **Waiting on Alex**, **Working**, **Stopped**, **Done** | **확인할 것**, **Alex의 답을 기다림**, **진행 중**, **멈춤**, **끝남** | `ai/site/js/ailog-strings.js:40`; one that says "working" and was silent for an hour shows as done, `ai/site/js/ailog.js:49` |
| On a phone, Add conversations | "Codex, Claude Code and Gemini CLI keep their records on your computer. Open this page there to add them." | the same in Korean | `ai/site/js/ailog-strings.js:55` |
| No result recorded | "No results recorded yet." | the same in Korean | `ai/site/js/ailog-strings.js:72` |

### 3.13 Research graph

Strings: `graph/site/js/graph-strings.js`.

| State | EN | KO | Where |
|---|---|---|---|
| Loading, load failed | "Loading"; "Couldn't load this." **Try again** | "불러오는 중"; "불러오지 못했습니다." **다시 시도** | `graph/site/js/graph-strings.js:24`, `:18` |
| The site was updated while the tab was open | "The site was updated. A click loads it again." | "사이트가 새로 바뀌었습니다. 누르면 다시 불러옵니다." | `graph/site/js/graph-strings.js:28` |
| Search without a result | "Nothing found." | "찾는 항목이 없습니다." | `graph/site/js/graph-strings.js:35` |
| A screen reader | "3D graph of 40 papers and 12 entries of ours. … Arrow keys move from point to point, Enter opens."; **View as a list** has the same content as text | the same in Korean | `graph/site/js/graph-strings.js:30` |

---

## 4. Wording rules

### 4.1 Tone and length

From `team-site-design-system/references/language.md:72-81` and `team-site-design-system/SKILL.md:128-129`:

- Labels and buttons: one to three words ("New event", "Open in reader", "Not now").
- Sentence case. No full stop on a label; a full stop on a sentence.
- Say what happens, not how it works ("Changes here go straight to Google Calendar").
- No helper text that repeats the label, and no line that says what one sees anyway. An empty state says what to do, once.
- Errors say what to do next ("Add a title.", "The end time is before the start.").

What the code adds:

- Errors that need a setting name it, in words "a teammate can act on": "GOOGLE_SA_JSON is not valid. Paste the whole
  key file again." (`cal/js/cal-strings.js:56-80`). The sign-in page names its missing settings too
  (`gate/functions/_middleware.js:63`).
- A refusal never says why. "Not on the list", "wrong domain" and "not verified" all read as the one team-only line
  (`google-signin-team-gate/references/design.md:109`).
- Failures that the person can retry end with "Try again." ("Couldn't sign in. Try again.", "Couldn't send. Try
  again.", "Couldn't save. Try again."; "다시 시도하시기 바랍니다."), or have a button that says it.
- "Couldn't …" is the standard opening for a failure. Calendar failures add the reason after a colon: "Couldn't save:
  {m}".
- Destructive actions confirm in place, not in a dialog: "Click again to delete" (calendar, polls), "End for all?" (a poll),
  "Delete?" for 3 s (chat) (`team-chat/references/decisions.md:26`).
- Status lines are full sentences that say the state of this device ("Notifications are on for this device.").
- Buttons that leave the site end with ↗ ("Edit on GitHub ↗", "Open in reader ↗", "Google Calendar ↗").
- A button that saves and goes on says both: "Read, next" (Catch up). One that only goes back says where: "Back to Catch up".
- Korean: noun phrases on controls (일정 추가, 보내기, 삭제 확인), 합니다 in sentences.

### 4.2 English and Korean

English is the default. **EN | KO** in the header changes every word of the interface at once: the header, every tab, every
window, the chat, the bell's sheet, the guide, the reader. The sign-in page follows the language this browser last used. English
in both languages: the intro, technical terms and proper names. Chapters, reports and the texts of Catch up have a Korean version
of their own ([bilingual-texts](../../skills/bilingual-texts/SKILL.md)); other content shows as it was written. The full
table of what switches, and how the words are kept, is in
[language.md](../../skills/team-site-design-system/references/language.md#what-switches-and-what-does-not).

What a press does, for the person:

- The button reads **EN** or **KO**, the language in use. Its tooltip says what a press does: "Switch to Korean" / "영어로
  바꾸기". Its label says both: "Language: English. Switch to Korean" / "언어: 한국어. 영어로 바꾸기"
  (`ds/i18n.js:16`, `:21`, `:55-63`).
- The choice is saved as `site_lang` and applied before the first paint (`ds/theme.js:14`, `:19`). It
  fires `site:lang`, and each feature draws its words again (`ds/i18n.js:43-48`).
- Nobody loses their place. The same week, filter, window and typed text stay; in References the row being read stays where it is
  (`refs/site/js/refs.js:103-117`), and a chapter that is drawn again in the other language keeps the passage at the reading line
  (`notes/js/text-place.js:40-60`).
- An open window follows too: a poll keeps its marks (`poll/js/polls.js:632-635`), the
  guide its step (`guide/site/js/guide.js`, `speak()`).
- Notifications come in the language that the device's page is set to (`push/site/js/push.js:500-504`).

Korean strings keep iOS's own Korean labels for iOS steps (공유, 홈 화면에 추가, 웹 앱으로 열기, 추가)
(`push-strings.js:5-6`).

### 4.3 Dates, times and the time zone

Everything is shown in the **team's time zone**, wherever the viewer is. Dates are built by small helpers, not by
`toLocaleString` (`team-site-design-system/references/language.md:50-53`).

| Where | Format | Example | Source |
|---|---|---|---|
| Calendar week title | `Mon D – D, YYYY` (months or years added when they differ) | "Dec 6 – 12, 2026" / "2026년 12월 6 – 12일" | `cal/js/cal-strings.js:108-118` |
| Calendar title on phones | month only; the year only when it is not this year | "December", "Nov – Dec" / "12월", "11월 – 12월" | `cal-strings.js:120-124`; `calendar.js:332` |
| Calendar month title | full month and year | "December 2026" / "2026년 12월" | `cal-strings.js:104` |
| Hour labels, event times | 24 h, `HH:MM` | "08:00", "10:50" | `calendar.js:408-411`, `:263` |
| Now line label | 24 h | "14:05" | `calendar.js:453` |
| Upcoming list | day over month, then weekday and time range or "All day" | "22 / Dec", "Tue · 10:50–11:30 · Room 101" / "22 / 12월", "화 · 10:50–11:30 · Room 101" | `cal-strings.js:106`; `calendar.js:529-541` |
| Sync note | 24 h; the date when what is on the screen was read on another day | "Synced 14:20", "As of 12/24 Thu" / "동기화 14:20", "12/24 (목) 기준" | `cal/js/cal-util.js:14`; `calendar.js:213-228` |
| A day in a tight place (the next event on phones) | `M/D Ddd` | "12/24 Thu" / "12/24 (목)" | `cal-strings.js:98` |
| Research log tabs | `Week n` over `Mon D – Mon D` | "Week 3", "Jan 5 – Jan 11" / "3주차", "1.05 – 1.11" | `records.js:109`; `log/site/js/rec-strings.js:51` |
| Research log state lines | `Ddd, Mon D` | "Tue, Jan 5" / "1월 5일 (화)" | `rec-strings.js:53` |
| Week closes | `{day}, 00:00` | "Tue, Jan 12, 00:00" / "1월 12일 (화) 00:00" | `rec-strings.js:14`, `:31` |
| Chat times | 24 h | "14:05" | `chat/js/chat.js:69`, `:510` |
| Chat days | Today / Yesterday / date | "Tue, Dec 22" / "12월 22일 (화)" | `chat.js:490-493`; `chat-util.js:43-49` |
| Notifications | `Ddd M/D · HH:MM` | "Tue 12/22 · 10:50" / "12/22 (화) 10:50" | `push/lib/push.js:355-358` |
| Polls | days `Mon D – Mon D`; a time `Mon D HH:MM – HH:MM` | "Dec 28 – Jan 3", "Dec 29 10:00 – 12:00" / "12월 28일 – 1월 3일" | `poll/js/polls.js:340`, `:330-334` |
| Catch up, last read | `Mon D`, by the browser's `Intl.DateTimeFormat` | "Jan 12" / "1월 12일" | `cu/js/catchup-strings.js:47` |
| Catch up, reading time | minutes, from 60 in hours | "35 min", "1 h 20 min" / "35분", "1시간 20분" | `cu/js/catchup-strings.js:43` |
| Calendar "day" | runs 07:00 to 07:00, so a 02:00 event belongs to the day before | — | `cal/js/cal-config.js:10`; `calendar.js:791` |

Where the zone comes from: `TIMEZONE` in `cal/js/cal-config.js:6` (calendar), `timeZone` in `records.json`
(Research log, `rec-util.js:6-11`), `TIMEZONE` in `chat/js/chat-util.js:4` (chat; see §8), and the server's zone in
`push/lib/push.js` (notifications). Catch up gets it as `timeZone` from the page.

### 4.4 Numbers

- A number never breaks from its label or unit: "Week 3", "12/22 – 12/28", "10:50 AM". Pairs are wrapped in
  `white-space: nowrap`, and Korean uses `word-break: keep-all` (`team-site-design-system/SKILL.md:106-108`;
  `ds/tokens.css:97`). Logs and references run `keepPairs()`, which turns the space into a no-break space
  ("Step 3", "260 °C", "40 nm") (`log/site/js/rec-util.js:26-32`).
- Counts sit inside the sentence: "{n} of {t}", "+{n} more", "Team chat, 2 new", "5 events added", "2 of 3 answered", "2 left,
  about 2 min". In a table or beside a fold they stand as "1 / 3" (Catch up).
- The sync note uses tabular numbers (`shared-google-calendar/references/design.md:159`).
- Numbers in the research text come from scripts, never by hand (the team rule in `team-project-playbook`).

### 4.5 Notification text

Title, day, time, event title; for a poll its title and its days. Never a place, a note, a guest, an email, a name or an
answer; only a chat message carries its author and its first words (`push/lib/push.js:353`; `group-poll/assets/lib/polls.js:170`). Titles, in the device's language: "New event",
"New events", "Event changed", "Event cancelled", "In 30 minutes" (`push/lib/push.js:346-351`), "Find a time", "Everyone has answered", "When are you free?"
(`group-poll/assets/lib/polls.js:181`, `:186`, `:203`). The notification title falls back to the site name
(`push/site/sw.js:12`, `:27`).

---

## 5. Keyboard and accessibility

### 5.1 Keyboard shortcuts

| Key | Where | Does | Source |
|---|---|---|---|
| ← / → | Calendar tab, focus not in a field or dialog | Previous / next week (or month) | `cal/js/calendar.js:992-996` |
| Enter | Event form, in a one-line field | Submits (the browser's default for a form with a submit button) | `cal/calendar.html:57`, `:84` |
| Esc | Any open `<dialog>`: event, day list, poll, bell sheet, install pop-up | Closes it (the browser's default). What was typed or marked is kept for the next opening. In the field of a poll's title it only leaves the field | `shared-google-calendar/references/design.md:435` |
| ← ↑ → ↓ | A poll's grid | Moves from half hour to half hour | `poll/js/polls.js:465-479` |
| Space, Enter | A poll's grid | **My times**: marks or clears. **Everyone**: takes the hour from there | `polls.js:479-482` |
| Shift + ↑ ↓ | A poll, **Everyone**, a time taken | Makes it shorter or longer | `polls.js:471` |
| Esc | Catch up, the guide open as a sheet | Closes the sheet; the low bar stays | `cu/js/catchup-guide.js:142` |
| Esc | Team chat open, no dialog open | First out of the search, the edit or the answer, then closes the chat | `chat/js/chat.js:797-798` |
| Enter | Chat box, keyboard device | Sends. Shift+Enter is a new line. Never while a Korean syllable is being composed. On touch screens Enter is a new line. | `chat.js:892-899` |
| Shift + arrows | Selecting text with the keyboard | Shows the Copy · Comment bar when Shift is released | `chat.js:1017` |
| Esc | Guide | Closes it, like the cross | `guide/site/js/guide.js`, `onKey()` |
| → / ← | Guide | Next / previous step | `guide.js`, `onKey()` |
| Enter | Guide, focus not on another button of it | The blue button (Next, Done, Start, Show me) | `guide.js`, `onKey()` |
| Space | Guide, focus not on a button | Swallowed | `guide.js`, `onKey()` |
| Tab / Shift+Tab | Guide | Stays inside the panel: cross, lines of the list, Back, second button, blue button | `guide.js`, `onKey()` |
| ↑ ↓ PgUp PgDn Home End | Guide | Swallowed, so the page does not scroll under it | `guide.js`, `onKey()` |
| Any other key | Guide | Stopped from reaching the page's own shortcuts | `guide.js`, `onKey()` |
| Esc | Reader, phone contents sheet open | Closes it and puts focus back on the bar button | `notes/js/reader.js:184` |
| ← ↑ → ↓, Enter, Esc | Research graph, the picture in focus | From point to point; opens its card; lets go | `graph/site/js/graph-space.js:642-649` |
| Enter, Esc | Research graph, the search | Opens the first hit; empties the search | `graph/site/js/graph.js:349` |
| Esc | Research graph, a card open | Closes the card | `graph/site/js/graph.js:150` |
| Space, PgDn, arrows | Intro | The browser's own scrolling drives the story (no key handling of its own) | `intro/intro.js` (no `keydown` handler) |

Tab lists (header tabs, week tabs, member tabs, Theory sub-tabs, chat tabs) use `role="tab"` but have no arrow-key
movement. Each tab is a normal Tab stop. Arrow keys on tab lists: **not handled**.

### 5.2 Focus

| Surface | On open | While open | On close |
|---|---|---|---|
| Event sheet | A new event: Title, after 30 ms. An event that is there: the window itself, so no keyboard comes up (`calendar.js:727-728`) | Native modal dialog | Browser default (returns to the opener) |
| Poll window | Title of a new poll, on devices with a pointer (`poll/js/polls.js:271`); on a phone nothing, so that no keyboard covers the sheet | Native modal dialog. Each grid is one Tab stop, with a shown cell of its own | Browser default |
| Bell sheet, install pop-up | The sheet itself, so no ring shows on the close button after a tap; Tab still reaches every control (`push/site/js/push.js:458`, `:667`) | `.dlg:focus-visible` shows no ring on the sheet itself (`ds/components.css:115`) | Browser default |
| Guide | The blue button, on every panel (`guide.js`, `show()`) | The app behind is `inert`. Tab cycles inside the panel. Focus that escapes is pulled back to it (`guide.js`, `onFocus()`) | What opened it; when that is gone the question mark, the bell or the name pill (`returnFocus`) |
| Catch up, the guide | Not moved: opening an item leaves focus where it was | Not modal. Drawn again after every press, it keeps focus on the same button, else on the main one (`cu/js/catchup-guide.js:109`) | — |
| Team chat | The text box, on non-touch devices (`chat.js:792`). Comment also focuses it (`chat.js:1051`). | Not modal; the page stays usable on wide screens | The text box is blurred. Focus does not return to the chat button (**not handled**) (`chat.js:750-768`). |
| Reader contents (phone) | — | The chapter behind holds still (`notes/js/reader.js:167`) | Esc returns focus to the bar button (`reader.js:180`) |
| Theory "Open in reader" | Re-aimed on `focusin` too, so keyboard users get the right section (`theory-tab.js:174`) | — | — |
| Sign-in page | The pill is a real link and the first Tab stop (`google-signin-team-gate/references/design.md:152`) | — | — |

Focus ring: 3 px accent at 55 %, offset 1 px, on `:focus-visible` only (`ds/tokens.css:102`). Switch rows show the ring
on the switch itself (`ds/components.css:157-158`). Segmented choices ring the visible pill (`components.css:140`). The
sign-in pill uses a white ring on its dark page (`gate/functions/_middleware.js:142`).

### 5.3 Roles and attributes

| Element | Markup | Source |
|---|---|---|
| Header tabs | `nav role="tablist" aria-label="Sections"`, `a role="tab" aria-selected` | `ds/demo/index.html:41-45` |
| Calendar view | `role="group" aria-label="Calendar view"`, buttons `aria-pressed` | `cal/calendar.html:28-29`; `calendar.js:277-278` |
| Calendar grid | `aria-live="polite"` | `cal/calendar.html:38` |
| Calendar legend | buttons `aria-pressed` (true = shown) | `calendar.js:568` |
| Event sheet | `<dialog aria-labelledby>`; error line `role="alert"` | `cal/calendar.html:56`, `:77` |
| Poll window | `<dialog aria-labelledby>`; grids `role="application"` with a label, `tabindex="0"`; the line under them `aria-live="polite"`; error `role="alert"` | `poll/polls.html:13`; `polls.js:358`, `:316` |
| Week tabs | `nav role="tablist" aria-label="Weeks"`; `role="tab" aria-selected`; lock glyph `aria-hidden` | `log/site/records.html:8`; `records.js:108` |
| Member tabs | `role="tablist" aria-label="Personal logs"` | `records.js:188` |
| References | the three parts `role="tablist"`; the search's `aria-label` = its placeholder; filters `aria-pressed` in a `nav` with `aria-label="Filters"`; the count `aria-live="polite"`; tick and dot of a paper `role="img"` with their word | `refs/site/refs.html:10-12`; `papers.js:105`, `:189-191`, `:205-206` |
| Theory sub-tabs | `nav role="tablist"`, `a role="tab" aria-selected`; chapter list `aria-current="page"` | `theory-tab.js:74-75`, `:91-92` |
| Reader | crumbs `aria-label="Breadcrumb"`; contents `aria-label="Contents"`; current section `aria-current="location"`; article `aria-busy` until ready; phone bar `aria-expanded`, `aria-controls` | `notes/reader.html:33`, `:48-49`; `reader.js:120`, `:243-246` |
| Catch up, the list | ticks `button role="checkbox" aria-checked`, labelled with the title; the table `th scope`; the state of saving `role="status"` | `cu/js/catchup.js:129`, `:159`, `:163` |
| Catch up, the guide | `aside aria-label`; the next title in a hidden `aria-live="polite"` line; the current item `aria-current="step"`; the handle `aria-expanded` | `cu/js/catchup-guide.js:33`, `:69`, `:73`, `:99` |
| Chat panel | `aside role="dialog"` with `aria-label`; tabs `role="tablist"`; status `role="status"`; list `aria-live="polite"`; error `role="alert"`; selection bar `role="toolbar"` | `chat.js:162-189`, `:221` |
| Chat button | `aria-expanded`; `aria-label` with the unread count | `chat.js:367-464`, `:742`, `:765` |
| Bell sheet | `<dialog tabindex="-1" aria-labelledby>`; status `role="status" aria-live="polite"`; switches `button role="switch" aria-checked` | `push/site/push-dialogs.html:20-37` |
| Install pop-up | `<dialog aria-labelledby aria-describedby tabindex="-1">` | `push-dialogs.html:103` |
| Guide | `role="dialog" aria-modal="true"`, `aria-labelledby` the title, `aria-describedby` the text; text `aria-live="polite"`; "Calendar 2 / 3" as plain text over the title; "read" beside a tick | `guide.js`, `build()` |
| Intro | `section aria-label="Intro"`; dots `nav aria-label="Scenes"`; each dot labelled with its headline, `aria-current="step"` | `intro/intro-markup.html:24`, `:30`; `intro/intro.js:72`, `:96` |
| Sign-in | poster and mark `aria-hidden`; message `role="alert"` | `google-signin-team-gate/references/design.md:154-155` |
| Theme button | `aria-pressed="true"` means dark | `ds/theme.js:30-45` |
| Header buttons | the chat button `aria-expanded` while the chat is open; Catch up `aria-current` while its page is shown (the site's router sets it) | `ds/header-right.html:14`, `:18`; `ds/components.css:29` |

### 5.4 Labels for icon buttons

Every one has a label in both languages, and the header's have the same words as a tooltip.

| Button | EN | KO | Source |
|---|---|---|---|
| Bell | "App & notifications" | "앱 · 알림" | `ds/header-right.html:6`; `ds/i18n.js:15`, `:20` |
| Language | "Language: English. Switch to Korean" | "언어: 한국어. 영어로 바꾸기" | `ds/i18n.js:16`, `:21` |
| Theme | "Light or dark", with `aria-pressed` | "밝게 · 어둡게" | `ds/header-right.html:10`; `notes/reader.html:36` |
| Chat | "Team chat" / "Team chat, n new" / "Team chat, a message is not sent yet" | "팀 채팅" / "팀 채팅, 새 메시지 n개" / "팀 채팅, 전송 안 된 메시지 있음" | `chat.js:377` |
| Catch up | "Catch up" | "연구 따라잡기" | `ds/header-right.html:18` |
| Calendar arrows and Today | "Previous · Week", "Next · Week" (or "· Month"), "Today" | "이전 · 주", "다음 · 주", "오늘" | `calendar.js:280-285`; `cal/calendar.html:25` |
| Time fields | "Start time", "End time" | "시작 시각", "끝 시각" | `cal/calendar.html:69`, `:72` |
| Dialog close | "Close" | "닫기" | `cal/calendar.html:59-60`; `push-dialogs.html:22`; `chat.js:226` |
| Chat quote remove, send | "Remove the passage", "Send" | "구절 빼기", "보내기" | `chat.js:838`, `:839` |
| Chat search | "Search the chat" | "채팅에서 찾기" | `chat.js:228` |
| Event Comment | "Comment" or "Comment (3)" | "코멘트", "코멘트 (3)" | `calendar.js:618` |
| "+n" on phones | "+2 more" | "+2개 더" | `calendar.js:273` |
| Poll: back, days | "All polls", "Previous days", "Next days" | "투표 목록", "이전 날짜", "다음 날짜" | `poll/polls.html:16`; `polls.js:310` |
| Catch up: the bar's handle, close | "Show more" / "Show less", "Close" | "펼치기" / "접기", "닫기" | `cu/js/catchup-guide.js:73-75` |

Decorative SVGs carry `aria-hidden="true"` throughout (for example `cal/calendar.html:24-26`, `chat.js:62-66`).

### 5.5 Tap sizes

Every control on a phone should have at least 44 × 44 px to tap (`team-site-design-system/SKILL.md:119-120`).
Header icons, fields and checkboxes get the real size. Tabs, buttons (34 px) and small controls keep their look and get an
invisible 44 px `::after` (`ds/components.css:202-224`). Skill-specific: calendar pills and segments
(`cal/css/calendar.css:281`), guide buttons (`guide/site/css/guide.css:16-17`, `:35-40`),
the open guide of Catch up (`cu/css/catchup.css:174-181`), chat close and the docked Comment bar
(`chat/css/chat.css:121`, `:151`), reader chat button (`chat.css:175`), the sign-in pill 232 × 44
(`google-signin-team-gate/references/design.md:42`). A few in the chat, and the line above the calendar, are still smaller:
[components.md](components.md#the-44-px-tap-area-rule).

### 5.6 Reduced motion

`prefers-reduced-motion: reduce` turns off:

| What | Source |
|---|---|
| Dialog rise and switch slide | `ds/components.css:245` |
| Calendar week/month slide and the sync dot pulse (it stops at opacity .6) | `calendar.js:511`; `calendar.css:357-358` |
| Chat panel slide | `chat/css/chat.css:20` |
| Chat scroll to a mark (instant instead of smooth) | `chat.js:643` |
| Guide fades and spotlight movement | `guide.css`, last rule; `guide.js`, `reduced()` |
| Catch up: the guide opening upwards, the turning chevrons | `cu/css/catchup.css:231` |
| Reader and Theory jump flash and the turning chevron | `reader.css:221-224`; `theory.css:130-133` |
| In-chapter links of Theory, a report or a note; references jumps (instant) | `notes/js/text-place.js:27`; `refs.js:181-182` |
| Bell sheet chevron | `push/site/css/push.css:177-178` |
| Intro: headline drift, scene jumps, Skip and replay fades | `intro/intro.js:66`, `:90`, `:212`, `:219-220`; `intro/intro.css:75`, `:88` |
| Sign-in pill transition | `_middleware.js:144` |

Still moving with reduced motion: the chat message flash (1.6 s), the passage mark flash (1.8 s) and the selection
bar's 0.14 s pop-in (`chat.css:85`, `:141`, `:164`). See §8.

### 5.7 Contrast

The only measured contrast in the repo is the sign-in page: pill text 11.6 : 1, the red message 6.7 : 1, the grey hint
7.3 : 1 on the dimmed picture. "Check again with your own poster: a bright picture behind the centre lowers it."
(`google-signin-team-gate/references/design.md:156-157`). Other screens rely on Apple's system colours
(see [tokens.md](tokens.md)).

### 5.8 Korean input (IME)

- Enter in the chat never sends while a syllable is being composed: it checks `isComposing` and `keyCode 229`
  (`chat.js:895`). Reason: "Korean input commits a syllable on Enter; sending then cuts the last letter or sends
  twice." (`team-chat/references/decisions.md:46`).
- Korean text breaks only between words (`ds/tokens.css:97`).
- Other text fields (event form, references search) have no Enter handling of their own; the event form submits on
  Enter through the browser. IME handling there: **not handled** in code.

### 5.9 Zoom

An upright phone cannot zoom: the viewport gets `maximum-scale=1,user-scalable=no`, pinches are stopped at
`gesturestart`, and `touch-action: pan-x pan-y` stops double-tap zoom. Landscape and wider screens keep zoom "for
accessibility" (`ds/theme.js:115-118`; `ds/components.css:244`; `team-site-design-system/references/mobile.md:24`).

---

## 6. Phones

Every phone rule, with its code and its reason, is in
[team-site-design-system/references/mobile.md](../../skills/team-site-design-system/references/mobile.md). In short:

- **Width.** At ≤ 760 px the header becomes two rows, dialogs become bottom sheets, taps are 44 px, inputs are 16 px,
  and there is no intro (mobile.md §4, §8).
- **Zoom.** Upright phones never zoom; landscape does (mobile.md §1).
- **Nothing springs.** The page, a list and a sheet stop dead at their ends, and what fits does not scroll. This has not yet been
  confirmed on a real iPhone (mobile.md §2).
- **The page stays still.** While a window is open the page behind cannot scroll, on a computer too (mobile.md §2).
- **Closing.** Every sheet closes with a press outside or a pull down, unless something in it is not saved; there is no
  half-height state (mobile.md §3).
- **Keyboard.** The chat sheet fits above the keyboard and re-measures a few times while it settles (mobile.md §5).
- **Safe areas.** Sheets keep room for the home indicator, also in the Home Screen app. The strip with the clock has the page's
  colour, and is dimmed with the page (mobile.md §6).
- **Selection.** On touch screens one Comment bar docks at the bottom (mobile.md §7).
- **A press.** The control is shaded while the finger is down; nothing stays shaded after it (mobile.md §8).
- **A real phone.** The checklist in mobile.md §10.

---

## 7. Feedback and timing

### 7.1 At once

| What | Feedback | Source |
|---|---|---|
| Notification switch | The switch moves at once; it moves back with "Couldn't save. Try again." if saving fails | `push/site/js/push.js:464-482` |
| Calendar legend | Hides or shows that calendar's events at once; saved in this browser | `calendar.js:971-979` |
| References: search and filters | The list follows every keystroke (no debounce); the texts of the notes are fetched with the first one | `papers.js:308-316` |
| Theme and language | Switch at once, without a reload, and are saved. Light or dark stays as it was last seen on this device; the device's own setting is asked once, at the very first opening | `ds/theme.js:31-47`; `ds/i18n.js:43-48` |
| Any control | Shaded while it is pressed; the shade fades within 0.5 s after it is let go | `ds/tokens.css:103-105`; `ds/components.css:37-41` |
| Delete (calendar, polls, chat), End poll | The button arms at once ("Click again to delete", "Delete?", "End for all?") | `calendar.js:844-849`; `poll/js/polls.js:522`; `chat.js:921-926` |
| Save or delete an event | The window closes and the change is on the calendar at the press; it is taken back when the server refuses it. "Saved" or "Deleted" when the server has it | `calendar.js:783-841` |
| A mark or an answer in a poll, a tick in Catch up | Shows at once and is kept in this browser; sending comes later, and again until it has arrived | `polls.js:135-184`; `cu/js/ticks.js:2-3` |
| Post a poll, Add to calendar, End poll | The button disables while the request runs | `polls.js:290`, `:539` |
| A chat message | Stands in the list at once, also without a connection; "Not sent yet" under it when it did not go | `chat.js:900-919` |
| Chat text box | Grows with the text up to 132 px | `chat.js:887-891` |

### 7.2 Short delays and timers

| What | Delay | Source |
|---|---|---|
| Title focus in the window of a new event | 30 ms | `calendar.js:728` |
| "Saved", "Deleted" / a refusal while another window is open | 2.2 s / 8 s | `calendar.js:833-841` |
| "Not saved yet" on a poll | 4 s without an answer; after 15 s it stops waiting and tries again later | `polls.js:35`, `:165-171` |
| Copy · Comment bar after a mouse selection | 10 ms | `chat.js:1015` |
| Comment bar after a touch selection | 400 ms | `chat.js:1015` |
| Bar hides after the selection collapses | 150 ms | `chat.js:1020` |
| "Copied" then the bar hides | 0.9 s | `chat.js:1037` |
| Chat delete stays armed | 3 s | `chat.js:926` |
| Chat marks redraw | 60 ms debounce | `chat.js:618-621` |
| Chat panel hidden after closing | 260 ms | `chat.js:766` |
| Chat sheet re-measures for the keyboard | 0, 120, 400, 800 ms | `chat.js:728` |
| Jump to a comment's mark | waits up to 6 s (same page) or 10 s (from a link) | `chat.js:686`, `:700` |
| Calendar banner shake (read only) | 300 ms | `calendar.js:922-926` |
| Calendar week slide | 240 ms | `calendar.js:512` |
| Calendar swipe (phones) | under 700 ms, over 56 px, mostly sideways | `calendar.js:514-527` |
| Now line | moves every 30 s | `calendar.js:457` |
| Sheet pull down | decides after 8 px; closes past 110 px or a flick (> 36 px at > 0.55 px/ms); closes after 240 ms, springs back in 280 ms | `ds/sheet.js:94-143` |
| First-visit order | 600 ms after load (no intro) or 400 ms after the intro ends | `guide/site/js/first-visit.js`, last lines |
| Install pop-up closed → next step | 300 ms; before it opens in Chrome on Android up to 1.2 s for Chrome's own offer | `push.js:678`, `:731` |
| The installed app's own sheet under the system's question (Android) | when there is no answer after 8 s; in the bell's sheet the help comes after 15 s | `push.js:533`, `:79` |
| Guide start | 400 ms after the member is known; 120 ms after the bell's sheet closes | `guide.js`, `delay` and `wire()` |
| Guide step movement / fade out | 280 ms / 240 ms | `guide.js`, `EASE` and `stop()` |
| Theory place saved | 700 ms after scrolling stops | `theory-tab.js:178-186` |
| Catch up place saved | 200 ms after scrolling stops, and before a link, a button or closing leads away | `cu/js/catchup.js:311-312` |
| Catch up: ticks sent | 2 s after the last one, all together; at once when the page is hidden or closed; after a failure again after 5 s, 30 s and 5 min | `cu/js/ticks.js:4-5`, `:16` |
| Sign out | waits up to 1.5 s until what the browser keeps of the calendar is cleared | `push.js:445` |
| "Loading" in a tab whose file has not come | shows after 0.5 s, so a quick answer flashes nothing | `ds/load.js:52` |
| Reader place saved | 400 ms after scrolling stops; not in the first 600 ms | `reader.js:290-291` |
| Intro: Skip fade, replay fade, leave | 0.5 s, 0.65 s, 260 ms | `intro/intro.js:46` |
| Intro: wheel and touch swallowed after the end | until 180 ms pass with no input (400 ms if none comes), at most 1.5 s | `intro.js:183-191` |
| Intro: dimmed arrival lifted anyway | 4 s | `intro.js:245` |

### 7.3 Flashes (where something you jumped to lights up)

| What | Length | Source |
|---|---|---|
| Reader: equation, figure or heading you jumped to | 2 s | `notes/css/reader.css:140` |
| Theory tab: target of an in-chapter link | 1.8 s | `notes/css/theory.css:67` |
| Chat: a comment opened from its mark | 1.6 s | `chat/css/chat.css:85` |
| Text: a mark opened from its comment | 1.8 s | `chat.css:164` |

Success shows as the result itself: the window closes and the event is there, the message appears in the list, the status line
changes. The calendar alone adds a word, "Saved" or "Deleted", because its change is on the screen before the server has it: the
word says that it has arrived. It stands at the lower edge for 2.2 s, nothing moves for it, and there is no other toast.

### 7.4 Polling and refresh

| What | Interval | Conditions | Source |
|---|---|---|---|
| Calendar | 60 s | Tab visible, the calendar is the active tab, the event sheet is closed | `calendar.js:33`, `:1000` |
| Calendar on return | when the window gets focus after more than 15 s | same, sheet closed | `calendar.js:1001` |
| Polls | 60 s; 8 s while their window is open | page visible | `poll/js/polls.js:37`, `:637` |
| Polls on return | when the window gets focus after more than 5 s | — | `polls.js:638` |
| Catch up | 30 s | page visible and Catch up (list, text or guide) in view | `cu/js/ticks.js:17`, `:145` |
| Catch up on return | at once, unless asked less than 2 s ago | in view | `ticks.js:137` |
| Chat, open | 4 s | page visible | `chat/js/chat-rules.js:3` |
| Chat, closed | 45 s | page visible | `chat/js/chat-rules.js:3` |
| Chat with the live line up | 60 s open, 5 min closed; what is new comes by itself | page visible, and `chat-live.js` has a line to the server | `chat/js/chat-rules.js:4` |
| Chat, no answer | after 5, 10 and 30 s, then every 30 s open and every 5 min closed | page visible | `chat/js/chat-rules.js:5` |
| Chat, no chat on the server | 5 min | page visible | `chat/js/chat-rules.js:3` |
| Chat on return | at once when the page becomes visible, when the connection is back, and when a notification for a message arrives | — | `chat.js:330-341` |
| AI log | 60 s | page visible and the tab open; only what changed comes back | `ai/site/js/ailog.js:48`, `:382-383` |
| Notification tick | every minute | the cron Worker calls `/api/push/tick` | `ios-webapp-push/references/server.md:9` |
| Retries of a failed push | after 1, 2 and 4 minutes, at most 4 tries | — | `ios-webapp-push/references/server.md:108`; `push/lib/push.js:72` |
| Research log, References, Theory, Reports, the graph, the list of Catch up | never | read once per page load; what did not load is asked for again when the connection is back | `records.js:88-89`; `refs.js:87-91`; `ds/load.js`; `cu/js/catchup.js:62-64` |
| Sign-in check on the server | cached 60 s per session; the allow-list is read on every request | — | `gate/lib/auth.js:193-215` |

What these questions cost in a day, and why no interval is shorter, is in
[cloudflare-free-plan/references/traffic.md](../../skills/cloudflare-free-plan/references/traffic.md).

---

## 8. Not handled, and where docs and code differ

### 8.1 Not handled

Each line is something the code does not do. They are listed so nobody assumes it does.

- Arrow keys inside tab lists (`role="tab"` without roving focus).
- Focus back to the chat button after the chat closes (`chat/js/chat.js:750-768`).
- A "discard changes?" question when ×, Cancel or Esc closes a window with edits: the calendar and the polls keep them for the next
  opening instead (§2.3, step 9; §2.11, step 6). A press outside and a pull do nothing then (`data-keep`;
  `cal/js/calendar.js:754-755`).
- An empty-state line in the calendar's day list (`calendar.js:883-891`).
- Clearing on sign-out what this browser keeps beside the calendar's copy and the marks of a poll (§2.10, step 2).
- Unsubscribing the device on sign-out (§2.10).
- Opening the site offline: the service worker caches nothing on purpose (`push/site/sw.js:1-2`;
  `ios-webapp-push/SKILL.md:43-44`). In a page that is already open the marks of a poll and the ticks of Catch up last
  without a connection, and the calendar stays on the screen, read only.
- Debounce on the references search (`refs/site/js/papers.js:308-315`).
- Notifications for a change made in Google Calendar itself: only those made on the site send one (§2.8, step 9).
- A reload into the sign-in page by itself from the static tabs when a session ends: they offer **Try again**, which does it (§2.10, step 6).
- Live updates of the Research log, References, Theory, Reports and the texts of Catch up: they need a page reload after a deploy.

### 8.2 Where docs and code differ

Found while writing this page, and still open.

| Topic | Doc says | Code does | Files |
|---|---|---|---|
| Chat time zone | Set `{{TIMEZONE}}` | `chat-util.js` hard-codes `"Asia/Seoul"` with the placeholder only in a comment; the calendar has it in its settings file | `chat/js/chat-util.js:4` |
| Session end seen by the chat first | An expired sign-in clears the calendar's kept copy | The chat's own `signedOut()` reloads without `forgetKept()` (its comment says to call it where the calendar is on the site); the sign-in page then clears the copy (`FORGET`) | `chat/js/chat-util.js:16-20`; `gate/functions/_middleware.js:48` |
| Intro Skip target | Point Skip at `#calendar` | The markup ships `href="#home"` (a step for the builder to change) | `scroll-3d-intro/SKILL.md:57`; `intro/intro-markup.html:29` |
| Sign-in failures | Failures 1–7 answer 403 | True. A Google-side error other than Cancel shows "Couldn't sign in. Try again." with status 200; security.md does not cover it | `google-signin-team-gate/references/security.md:56-57`; `_middleware.js:315` |
| Install pop-up in KakaoTalk | The pop-up has a KakaoTalk variant | Behind the sign-in gate, KakaoTalk's browser sees the sign-in page ("Open in Safari") first, so the variant may only show without the gate (unverified) | `push/site/js/push.js:610-611`; `gate/functions/_middleware.js:197-206` |
