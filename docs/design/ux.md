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

A doc is cited by skill name, for example `team-site-design-system/references/decisions.md:11`, meaning
`skills/team-site-design-system/references/decisions.md`, line 9.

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
| A calm document, not a dashboard | Hairlines and space instead of boxes. No KPI tiles, no progress bars. Catch up counts what is read, without a bar or a percentage. | "Boxes made the site look like a template; hairlines read as a calm document." Status dashboards on the home page were rejected. | `team-site-design-system/references/decisions.md:11`, `:66` |
| The schedule comes first | The calendar sits right under the header. Phones skip the 3D intro and open on the calendar. | The home band "pushed the calendar below the fold and repeated what the calendar shows." "On a phone the visitor wants the schedule now." | `team-site-design-system/references/decisions.md:13`; `scroll-3d-intro/references/decisions.md:18` |
| One source of truth | Events live only in Google Calendar. Edits made in Google show on the site within a minute. | "A second store would have to be kept in sync and would drift." | `shared-google-calendar/references/decisions.md:10-14` |
| The server knows who you are | No "Who are you?" picker. "Added by" comes from the sign-in session. | "A page-supplied name can be faked; the session cannot." | `team-site-design-system/references/decisions.md:73`; `shared-google-calendar/references/decisions.md:18-19` |
| Few words | Labels are one to three words. No line that says what one sees, no helper text that repeats the label. Empty states say what to do, once. | Helper text "that only repeats the label" was rejected. | `team-site-design-system/SKILL.md:110-111`; `references/language.md:70-79`; `references/decisions.md:73` |
| Phones are first-class | 44 px tap areas, bottom sheets, 16 px inputs, room for the home indicator, a page that never slides behind a sheet. | 44 px is "Apple's HIG minimum; teammates use phones." Centred dialogs: "The event editor was unusable on iPhone." The page sliding behind a sheet "felt broken." | `team-site-design-system/references/decisions.md:16`, `:17`, `:21` |
| English first, Korean one press away | EN \| KO changes every word of the interface at once, without a reload, and nobody loses their place or what they typed. Only names, terms, the intro and the sign-in page stay English. | "One switch for the whole site." The rules "keep the two languages from drifting apart." | `team-site-design-system/references/language.md:3-4`; `references/decisions.md:64` |
| Motion is short and optional | 150 ms colour, 220 ms dialog, 320 ms sheet. Reduced motion removes the larger ones. Nothing beside a tab, a segment or Week \| Month moves when it is pressed. | "The heavier weight made the word wider, so the row moved with every press." | `team-site-design-system/SKILL.md:114-116`; `references/decisions.md:50` |
| The page stands still | Only what is longer than its box scrolls, and it stops dead at its ends. The page behind an open window does not move. Not yet confirmed on a real iPhone. | "What is all in view should not move." | `team-site-design-system/references/decisions.md:31`; `references/mobile.md:54` |
| A window closes easily, not by accident | A press outside, Esc or × closes it; on phones a pull down too. While something in it is not saved, only × and Esc do. | "A drag that ended outside, or one tap beside the sheet, threw away what was written." | `team-site-design-system/references/decisions.md:34`; `references/mobile.md:179` |
| Records are kept as written | A closed week stays readable. Its edit links go away. | "A lab notebook is trusted because it is not rewritten." Closed weeks "are the record; they stay readable." | `weekly-research-log/references/decisions.md:15`, `:59` |
| Ask once, at the right moment | The install pop-up shows once per member. The guide shows once per member on a computer and once in the installed app, each new feature the same. Notification permission is asked only from a tap. | "Steps inside a sheet are seen only by people who already look for them … a second device does not nag." | `ios-webapp-push/references/decisions.md:27`; `ios-webapp-push/SKILL.md:109-110` |
| Don't flood people | A deploy sends nothing. More than 3 new events become one summary. A series counts once. | "A deploy must never flood the team." "Ten buzzes in a row teach people to turn notifications off." | `ios-webapp-push/references/decisions.md:21-23` |
| A lock screen is public | A notification shows a title, the day, the time and the event title. It never shows a place, a note or a name. | "No location, notes or names: a lock screen is public." | `push/lib/push.js:179-180` |
| Nobody's text runs as code | Chat messages are set with `textContent`. Links are built as nodes. | "Nothing typed by a member can run as code in a teammate's browser." | `team-chat/references/decisions.md:35` |

---

## 2. Journeys

Each journey is a table. "Sees" is the screen. "Site does" is the code's reply. "Where" is the file that does it.

### 2.1 First visit on a laptop

Sign-in → intro → calendar → guide.

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Opens the link. A dark full-screen poster with one grey pill: **Sign in with Google**. | No session, and this is a page load, so the gate answers with the sign-in page (status 200). It remembers the address asked for as `next`. | `gate/functions/_middleware.js:241-247`, `:147` |
| 2 | Clicks the pill. It fades to half opacity and stops taking clicks. | Clears `intro_seen` and, when `next` is `/`, sets `intro_arrive` so the intro starts from this same picture. | `_middleware.js:171-175`; CSS `.pill.go` at `:123` |
| 3 | Google's account chooser. | Google posts back (form_post). **Cancel** returns to the plain page with no message ("Cancel is not an error"). | `_middleware.js:268`; `google-signin-team-gate/references/decisions.md:42` |
| 4a | Refused: one red line, "This site is for the Example Lab team only." | Not on `ALLOWED_EMAILS`, not verified, or a new Google account reusing a member's address. Status 403. The line never says which. | `_middleware.js:46`, `:274-276`; `google-signin-team-gate/references/design.md:102` |
| 4b | Token problem: "Couldn't sign in. Try again." | Checks 1–7 failed (state, signature, issuer, audience, time, nonce). Status 403. | `_middleware.js:47`, `:276`; `google-signin-team-gate/references/security.md:56` |
| 5 | Signed in. Back at the address they first asked for. | Starts a session for 180 days, counted from sign-in. Redirects (303) to `next`. | `gate/lib/auth.js:18`, `:178-190`; `_middleware.js:278-281` |
| 6 | The intro: the dim lifts over 0.7 s and the site name rises. Scrolling drives a 3D story. **Skip** is at top right, with small scene dots. | A script in `<head>` decides before the first paint. The intro shows only at `/`, with no `#hash`, no `?date=` or `?event=`, not on a phone, and once per browser tab. | `intro/intro-markup.html:12-19`; `google-signin-team-gate/references/design.md:133` |
| 7 | At the end (or on Skip) the picture fades into the site, on the Calendar tab. | Sets `intro_seen`, fires `intro:done`, and swallows wheel and touch moves until they stop (at most 1.5 s), so the momentum does not scroll the page. | `intro/intro.js:168-188` |
| 8 | 0.4 s later, the site guide. The page dims and a panel says "Welcome, Alex", what the chapters are, and lists them, one for each tab. **Start** opens the first: the light falls on the calendar, the panel says "Calendar 1 / 3" over a title and two or three sentences, with **Back** and **Next**. | `firstVisit()`: no install offer on a laptop, so it calls `guide.auto("web")`. That starts after 400 ms, unless this browser or the server says that this member has had the guide on a computer. | `guide/site/js/first-visit.js`; `guide/site/js/guide.js`, `auto()`; `first-visit-spotlight-guide/references/behaviour.md` §4 |
| 9 | Reads a chapter to its end and is back at the list, with a tick. The cross or Esc closes the guide; the page is where it was. | Every way out counts as seen on this kind of device. What was read and where one stopped is kept in `localStorage` (`site_guide_v2_<id>`) and sent as `POST /api/guide`. | `guide.js`, `stop()`; `guide/site/js/guide-state.js`; `first-visit-spotlight-guide/references/decisions.md` |
| 10 | Later: the question mark in the header (**About this page**) explains the page that is open; the bell → **Site guide** shows the list again. | A sheet closes first; the guide starts after 120 ms. | `guide.js`, `wire()` |
| 11 | After an update, at the next opening: "What's new", "2 new features", **Show me**. Each is shown at its own place, once on a computer and once in the installed app. | `guide.auto()` compares the numbers in `NEWS` with the last one seen. Not at an opening that a notification led to. | `guide/site/js/guide-text.js`; `guide.js`, `auto()` |

The intro can be replayed: the site name in the header carries `data-replay` (`intro/intro.js:190-224`;
`scroll-3d-intro/SKILL.md:55`).

### 2.2 First visit on an iPhone

Sign-in → calendar → install offer → Home Screen app → notifications.

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | The link is tapped inside KakaoTalk. The sign-in page shows **Open in Safari** instead of the Google pill, with "Google sign-in works in Safari, not inside this app." | Detects the in-app browser. The button opens `kakaotalk://web/openExternal?url=…`. On Android it reads "Open in browser" and "…works in your browser, not inside this app." | `gate/functions/_middleware.js:155-169` |
| 2 | In Safari: **Sign in with Google** → Google → back. | As in 2.1, steps 2–5. | — |
| 3 | The calendar, at once. No intro. | Phones (≤ 760 px wide, or a phone on its side) never get the intro. | `intro/intro-markup.html:17`; `scroll-3d-intro/references/decisions.md:18` |
| 4 | About 0.6 s later, a sheet from the bottom: "Add Lab to your Home Screen" / "Add it as an app to get notifications.", four steps with the Share glyph, then **Not now** and **Got it**. (`Lab` is the short name, `{{SITE_SHORT_NAME}}`.) | `firstVisit()` waits 600 ms, then `offerInstall()`. The sheet shows only in an iPhone or iPad browser and only once per member: this browser (`install_seen_<member>`) and the server (`seen.install`) must both say "not yet". It never opens over another dialog. Both records are written at once. | `first-visit.js:23`; `push/site/js/push.js:273-279`; `push/site/js/push-strings.js:31-39` |
| 5 | Closes it. 0.3 s later the site guide starts. | The `close` event runs the next step after 300 ms; the guide adds its own 400 ms. | `push.js:264-267`; `guide.js`, `auto()` |
| 6 | Share → Add to Home Screen → Add. The app icon appears with the short name under it. | iOS does this. The manifest gives the name, icons and standalone mode. | `ios-webapp-push/SKILL.md:31-32` |
| 7 | Opens the app from the Home Screen and signs in again. | On iPhone the installed app has its own storage, so it has no session yet. | `ios-webapp-push/references/setup.md:119`; `first-visit.js:6` |
| 8 | 0.4 s after the first start, the **App & notifications** sheet opens by itself, once. No site tour here. | `welcome()`: only in standalone mode, once per device (`push_welcomed`). | `push.js:283-287`; `ios-webapp-push/references/decisions.md:28` |
| 9 | Status: "Notifications are off on this device." The switches, all on: **New events**, **30 minutes before** and, on a site that has them, **Polls and team news** and **Chat messages**. A **Turn on notifications** button. | The switches are only remembered on this device until it subscribes. | `push.js:46-51`, `:106-118` |
| 10 | Taps **Turn on notifications** → iOS asks → **Allow**. "Saving…" → "Notifications are on for this device." | Asks for permission straight from the tap (iOS allows it only from a tap), subscribes, and saves the device with its switches and the language of the page on the server. | `push.js:176-193` |
| 10b | Taps **Don't Allow**: "Notifications are off for this app. Turn them on in Settings → Notifications → Lab." | The browser's permission is now `denied`. The switches are disabled. | `push.js:92-99`, `:111-114`; `push-strings.js:26` |

### 2.3 Adding and editing an event

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Calendar tab, week view. Clicks **New event**, or clicks an empty hour slot or the all-day row. In month view a click on a day starts an event on that day. On a phone there is no New event button: a tap on a slot adds, and a tap on a day in the month view opens that day's week. A click on a day's header opens that day's list. | A slot opens the editor at that hour; the all-day row opens an all-day event. | `cal/js/calendar.js:780-807`, `:825`; `cal/css/calendar.css:217` |
| 2 | A dialog (a bottom sheet on phones) titled **New event**. Title has focus. Start 14:00, end 15:00, unless a slot gave the hour. The **Calendar** row is preset to their own calendar. | `openEditor()` resets the form and focuses Title after 30 ms. | `calendar.js:567-619` |
| 3 | Fields: Title ("e.g. Design review", 300 characters), Calendar, All day, Starts, Ends, Location ("e.g. Room 101 · Zoom"), Notes ("Links, things to bring…"). | Time inputs step by 5 minutes. An end date before the start follows the start. | `cal/calendar.html:59-70`; `calendar.js:626` |
| 4 | Clicks **Save** (or presses Enter in a one-line field). If something is wrong, one red line under the form: "Add a title." / "Pick a date." / "The end date is before the start." / "The end time is before the start." | Checks in that order. A missing title also puts focus back on Title. | `calendar.js:647-650`; `cal/js/cal-strings.js:27` |
| 5 | **Save** greys out and reads "Saving…". The sheet closes, the calendar jumps to the new event's week, and the event is there. | POST to `/api/events`. The event as Google returned it is drawn at once, then the calendar is read again quietly. The server, not the page, records "Added by". | `calendar.js:653-662`, `:725-732`; `shared-google-calendar/references/decisions.md:18` |
| 5b | Save failed: "Couldn't save: {reason}". The reason is in plain words, for example "The service account has no access to this calendar. Share the calendar with the service account email ("Make changes to events")." | The server's error code is mapped to a sentence. Save comes back; nothing typed is lost. | `calendar.js:664-667`; `cal-strings.js:28`, `:55-77` |
| 6 | Teammates see the event within a minute, or as soon as they come back to the tab after 15 s away. Their phones get "New event". The author's own devices get nothing. | Polling (§7). The calendar's POST calls `notifyCreated()` right away. | `calendar.js:835-836`; `ios-webapp-push/references/server.md:70` |
| 7 | Editing: clicks an event. The title reads **Edit event**. A grey note under the form: "Added by Alex · Edited by Blair", plus "Recurring event: changes apply to this one only." when it is part of a series. | Buttons: **Delete**, **Google Calendar ↗**, **Comment** (with the number of comments, "Comment 3"), **Cancel**, **Save**. | `calendar.js:582-614`; `cal/calendar.html:74-79` |
| 8 | **Delete** turns red and reads "Click again to delete". A second click deletes. | It stays armed until the dialog is opened again. The event goes from the screen at once. On failure: "Couldn't delete: {reason}". Deleting an event that is already gone counts as success. | `calendar.js:672-689`; `shared-google-calendar/references/decisions.md:110-111` |
| 9 | Closes with ×, **Cancel** or Esc, with a press outside the window, or (phone) with a pull down. | Once something is typed, a press outside and a pull no longer close it (`data-keep`). ×, Cancel and Esc still do, and drop the edits without asking (**not handled**: there is no "discard changes?" check). | `calendar.js:622-623`, `:705`; `ds/sheet.js:76-89` |
| 10 | Before Google Calendar is connected, **New event** shakes the banner that says why. A click on an empty slot or day opens that day's list instead. Preview events open as **Event**, read only: "Read only until Google Calendar is connected." | `flashBanner()` nudges the banner for 300 ms. Fields are disabled and Save is hidden. | `calendar.js:569`, `:611-614`, `:762-765`, `:789` |
| 11 | Opens the site again: the calendar is there at once, with the events of the last visit. | The last answer is kept in this browser (`cal_kept`, for 14 days) and drawn first, read only, until the new one is there, usually within a second or two. | `calendar.js:22`, `:32-37`; `cal/js/cal-util.js:30` |

### 2.4 Writing this week's log

Logs are Markdown files in the repository. The site shows them and links to GitHub to edit; it does not edit them itself
(`weekly-research-log/references/decisions.md:55-56`).

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Opens **Research log**. The week tabs show "Week 3" over "Jan 5 – Jan 11", with "This week" on the current one. The member's own tab is selected. | The default week is the one that holds today, in the team's time zone. The signed-in member's tab is chosen first. | `log/site/js/records.js:89-98`, `:140`; `log/site/js/rec-util.js:8-11` |
| 2 | A state line: "**This week** · open until the end of Mon, Jan 11." | — | `records.js:163-168`; `log/site/js/rec-strings.js:19` |
| 3 | No file yet: "Alex hasn't started a log for week 3." and **Create from template ↗**. | The link opens GitHub's "new file" page with the file name (`alex.md`) and the template filled in. | `records.js:66`, `:147-149`; `rec-strings.js:17` |
| 4 | A file with only the template: "Template only. Nothing written yet." and **Start writing ↗**. | Links to GitHub's editor for that file. | `records.js:151-153`; `rec-strings.js:16` |
| 5 | Writes and commits on GitHub, on a branch, then opens a pull request. | The `record-lock` Action runs on pushes and pull requests that touch `logs/**`. If a closed week's file changed, it fails with "A closed week's log was edited. Do not edit past logs; write corrections in this week's log." | `log/.github/workflows/record-lock.yml:4-8`; `log/tools/check_record_lock.py:56` |
| 6 | After the merge and the next deploy, the log shows on the site as formatted text. **Edit on GitHub ↗** sits beside the member tabs. | The site reads `records.json` once per page load (no polling). A page that was already open needs a reload. | `records.js:77-87`, `:162` |
| 7 | A past week: a lock glyph on its tab and "**Closed** · closed at the end of Mon, Jan 11. Past logs stay as they are; put corrections in this week's log." The links read **View on GitHub ↗**. There is no create link. | `isLocked(w)` is `today > w.end`, the same rule as the Action. | `records.js:75`, `:117-119`, `:165`, `:162`; `rec-strings.js:18` |

### 2.5 Adding a reference

The site only reads `references/`. There is no "add" form on the site
(`references-library/SKILL.md:148`).

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Opens **References**. Link sections, then "Reading list, by topic" with "Edit the list in references/papers.csv (read_by, note)." | The file name is a link to the file on GitHub. | `refs/site/js/refs.js:159-162`; `refs/site/js/refs-strings.js:12-13` |
| 2 | Adds a row to `references/papers.csv` (columns `group, title, authors, year, venue, doi, url, read_by, note`), or a link line to `references/README.md` ending with `(verified)` or `(unverified)`. | — | `refs/build_refs.py:27-28` |
| 3 | The build check prints exactly what is wrong, for example "papers.csv line 7: doi should look like 10.xxxx/… (no https://doi.org/): https://doi.org/10.1000/x", or "README.md line 12: end the description with (verified) or (unverified): …". When all is well: "references: ok". | `build_refs.py --check` fails the build on a PDF file, a link to a `.pdf`, a DOI written as a URL, a row with no DOI and no URL, a bad year, a missing column, or an unmarked link. | `build_refs.py:55-88`, `:100` |
| 4 | After deploy: the paper sits under its topic. The tag reads **Unverified** or **Verified** (**미확인**, **확인됨**). "(inferred)" also reads as Unverified. | `tagOf()` reads the mark at the end of the description. | `refs/site/js/refs.js:50-54` |
| 5 | Finds it again: types in the search box ("Search title, author, journal"), or picks a topic chip. The count reads "3 of 41". | Matches every typed word, in any order, against title, authors, venue, year and note. It runs on every keystroke with no delay. | `refs.js:99-103`, `:215-217` |

### 2.6 Reading a chapter and coming back to where you left off

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Opens **Theory**, picks a sub-tab and a chapter. A new chapter starts at the top. | The Theory tab does not jump to a saved place when it opens a chapter. | `notes/js/theory-tab.js:100-107` |
| 2 | Reads. | 700 ms after scrolling stops, the tab saves the section under the reading line (a quarter of the way down the window). | `theory-tab.js:142-152` |
| 3 | Clicks **Open in reader ↗**. | Just before the link is followed, it is pointed at the section being read. On a desktop it opens a new tab; on a phone or in the installed app it opens in the same window. | `theory-tab.js:125-139` |
| 4 | The reader opens at that section. Opened from a bookmark or by its address, it opens where this chapter was last read. | A `#section` in the address wins; otherwise the saved place. | `notes/js/reader.js:231-240` |
| 5 | Reads on. The contents column marks the current section. | Saves the place 400 ms after scrolling stops, and when the page is hidden or left. Not in the first 600 ms (the jump at load is not reading). Back near the top (< 80 px), the saved place is removed. | `reader.js:240-249`; `lecture-notes-reader/references/decisions.md:68-70` |
| 5b | Presses **EN \| KO** in the top line. | The few words of the page change in place (`word()`); the chapter is not drawn again, so the line being read stays. | `notes/js/theory-strings.js:23-25`; `notes/js/reader.js:53` |
| 6 | Clicks **‹ Theory**. | If the reader was opened from the main page in this same window, it goes back in history, to the very spot. Otherwise it opens `/#theory/<part>/<chapter>`. | `reader.js:190-197` |
| 7 | Comes back days later. | Places are kept in `localStorage` (`rd_at`) for the 60 most recent chapters, per browser. They are not shared between devices. | `notes/js/chapter.js:364-380` |

### 2.7 Commenting on a passage, and someone else finding it

Anything inside an element with `data-chat-page` can be commented on (`team-chat/SKILL.md:65`).

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Alex selects a sentence with the mouse. A small dark bar appears above it: **Copy · Comment**. | Shows 10 ms after the mouse is released. If there is no room under the header, the bar goes below the selection. | `chat/js/chat.js:627-654`, `:656-657` |
| 1b | On a phone: Alex selects text. After the selection settles, one **Comment** bar docks at the bottom of the screen, or at the top when the selection ends near the bottom. | Shows 400 ms after the selection stops changing. No Copy here: the phone's own menu already has it. | `chat.js:635-642`, `:656`, `:660`; `team-chat/references/decisions.md:13` |
| 2 | **Copy**: the bar reads "Copied" and closes 0.9 s later. | Clipboard API, with the old `execCommand` as the fallback. | `chat.js:669-675` |
| 3 | **Comment**: the chat opens with "Commenting on" and the quoted words above the box. The cursor is in the box. | Stores the passage with 40 characters of context on each side and the heading it sits under. | `chat.js:678-687`; `team-chat/references/decisions.md:11` |
| 4 | Types and presses Enter (Shift+Enter for a new line; on a phone Enter is a new line and the arrow sends). | Sends to `/api/messages`. The message appears, the list scrolls down, and the passage gets a highlight mark. On failure: "Couldn't send. Try again." | `chat.js:532-564` |
| 5 | Blair's page: a dot appears on the chat button. A screen reader hears "Team chat, 1 new" ("팀 채팅, 새 메시지 1개"). | Blair's browser asks every 45 s while the chat is closed (4 s when open). With the optional live line (`chat-live.js`) the message comes by itself, and asking becomes a safety net (§7.4). On a first visit everything already there counts as read. | `chat.js:30-31`, `:220`, `:234-250`, `:252-257` |
| 6 | Blair sees the marked passage in the text and clicks it. | The chat opens on **This page**, scrolls to the comment, and flashes it for 1.6 s. | `chat.js:510-518`; `chat/css/chat.css:57` |
| 7 | Or Blair clicks the quote inside the chat (**Go to text**). | On the same page: opens the right tab, chapter or week, scrolls to the mark, and flashes it (1.8 s). On a phone the sheet closes first. From another page it follows a link such as `/theory/<part>/<chapter>?c=42`. | `chat.js:382-411`; `chat.css:132` |
| 8 | Arriving through such a link, the page scrolls to the mark once it is drawn. | `?c=` is removed from the address. The jump waits up to 10 s for the content. | `chat.js:413-423`, `:358-368` |
| 9 | The passage was later rewritten. | The comment stays in the chat without a mark. | `team-chat/references/decisions.md:11` |
| 10 | Alex deletes a message: **Delete** → "Delete?" for 3 s → tap again. | On failure: "Couldn't delete." | `chat.js:565-580` |

Comments on an event: the event sheet's **Comment** button closes the sheet and opens the chat with the selected words
(or the title), headed "Event · Tue, Dec 22" (`cal/js/calendar.js:696-702`;
`chat.js:692-701`).

### 2.8 Getting a notification and tapping it

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Blair adds an event on the site. | `notifyCreated()` runs at once for that event. An event added in Google Calendar is found at the next minute tick. | `ios-webapp-push/references/server.md:70`; `push/lib/push.js:3-12` |
| 2 | Alex's lock screen: **New event**, "Tue 12/22 · 10:50 · Weekly sync" (**새 일정**, "12/22 (화) 10:50 · Weekly sync"). More than 3 at once: **New events**, "5 events added · from Tue 12/22". | In the language that the page on this device is set to, day and time in the team's time zone. Titles are cut at 70 characters; an empty title reads "(no title)". Blair, the author, gets nothing. | `push/lib/push.js:171-186`, `:191-211`; `push/site/js/push.js:223` |
| 3 | 24 to 30.5 minutes before a timed event: **In 30 minutes**, "Tue 12/22 · 10:50 · Weekly sync" (**30분 후**). | Once per event, start time and device. Checked again just before sending; a moved event gets a new reminder, a deleted one gets none. | `push/lib/push.js:42`, `:358-384`; `ios-webapp-push/SKILL.md:96-97` |
| 4 | Taps it, and the app is already open. | The service worker focuses the window and sends it `app:open`; the page jumps to that day and opens the event. No reload. | `push/site/sw.js:27-42`; `push/site/js/push.js:84-87` |
| 5 | Taps it, and the app is closed. | Opens `/?event=<id>&date=<day>#calendar`. The hash and the deep link keep the intro off. | `push/lib/push.js:188`; `intro/intro-markup.html:17` |
| 6 | The calendar shows that week with the event's sheet open. If the event was deleted, the day's list opens instead. | `focus(date, id)` waits for loads to finish. A recurring series is matched by `<id>_<date>`. | `cal/js/calendar.js:740-758` |
| 7 | A second notification for the same event replaces the first. | Same notification `tag`. | `push/site/sw.js:19` |
| 8 | A new poll: **Find a time**, "Week 1 planning · Dec 28 – Jan 3" (**일정 투표**). Taps it: the poll opens. | Goes to everyone but the member who asked, and only where **Polls and team news** is on. The address is `/?poll=<id>#calendar`. Later news of a poll: §2.11. | `group-poll/assets/lib/polls.js:160-161`; `push/lib/push.js:330-344` |

| 9 | A changed event: **Event changed**, "Wed 1/20 · 15:00 · Dry run" (**일정 변경**); a deleted one: **Event cancelled** (**일정 취소**). | Changes made on the site, to the title, day or time. A change is told five minutes after the first one, with the last state; a deleted event at once. Whoever did it last gets nothing. | `push/lib/push.js:290-321` |
| 10 | A chat message: "Alex", "Have a look at eq. 3". Taps it: the chat opens. | Goes to everyone but the author, where **Chat messages** is on. The next message takes its place on the lock screen (one tag). The address is `/?chat=<id>`. | `chat/functions/api/messages.js:17-26`; `push/lib/push.js:330-344` |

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
| 1 | The bell → **Sign out**, at the foot of its sheet. | `onSignOut` runs first (1.5 s at most): the calendar's kept copy and the marks of a poll that were not saved are cleared. Then `/__logout` deletes the session row and the cookie and redirects to `/`, which shows the sign-in page. | `push/site/js/push.js:155-159`; `cal/js/cal-util.js:31-35`; `gate/functions/_middleware.js:228-233` |
| 2 | — | Other things kept in this browser stay: theme and language (`site_theme`, `site_lang`), calendar view and hidden calendars (`cal_view`, `cal_hidden`), reading places (`rd_at`), the place and the ticks of Catch up (`catchup_place:<member>`, `site_ticks_<member>`), chat read mark (`site_chat_seen`), notification switches (`push_prefs`), "seen" flags for the guide and the install pop-up. Clearing them on sign-out is **not handled**. | `ds/theme.js:13-14`; `cal/js/calendar.js:445`, `:814`; `notes/js/chapter.js:367`; `cu/js/catchup-place.js:47`; `cu/js/ticks.js:11`; `chat/js/chat.js:24`; `push/site/js/push.js:21-23`; `guide/site/js/guide.js`, `onKey()` |
| 3 | Notifications still arrive on this device. | Sign-out does not unsubscribe the device (**not handled**). A device is dropped only when its member leaves `ALLOWED_EMAILS`. | `push/lib/push.js:271-273`; `ios-webapp-push/references/server.md:63` |
| 4 | The session ends: 180 days after sign-in, or on the next request after the member is removed from the list. Loading any page then shows the sign-in page, with no message. After signing in, the person is back at that page. | Sessions are fixed at sign-in and never extended. The allow-list is read on every request. | `gate/lib/auth.js:186-187`, `:196-215`; `_middleware.js:241-247`; `google-signin-team-gate/references/setup.md:163` |
| 5 | A tab left open: the calendar, the polls or the chat reload it into the sign-in page. | Their API calls get `401 {error:"auth"}` and call `location.reload()`; the calendar's call also clears its kept copy. The chat asks every 45 s while closed and the calendar every 60 s while visible, so this happens within about a minute. | `_middleware.js:220-222`, `:241`; `cal/js/cal-util.js:43`; `chat/js/chat-util.js:15` |
| 6 | Other parts of an open tab do not reload. | Data files get `401 "Sign in first."` as plain text. A tab opened for the first time after expiry then shows: Research log "Couldn't load the logs (HTTP 401)."; References "0 of 0" and "No matching papers."; Theory "Chapters are being written."; Catch up "Couldn't load the list." with **Try again**; the bell sheet "Notifications aren't set up on the server yet." (see §8). A tick made in Catch up stays in the browser and is sent after the next sign-in. | `_middleware.js:246`; `records.js:77-87`; `refs.js:75-82`; `theory-tab.js:45-48`; `cu/js/catchup.js:278-283`; `cu/js/ticks.js:108`; `push/site/js/push.js:135-147` |
| 7 | A removed member signs in again: "This site is for the Example Lab team only." | — | `_middleware.js:46`, `:274-276` |

### 2.11 Finding a time

A poll asks everybody for the half hours they can make in a run of days. Details:
[group-poll/references/design.md](../../skills/group-poll/references/design.md).

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | Alex clicks **Find a time** beside the calendar's title. On a phone the same button stands in the New event window, beside its title. | With polls open it lists them, with **New poll**; with none it goes straight to a new one. | `poll/polls.html:4`, `:10`; `poll/js/polls.js:117-118` |
| 2 | **New poll**: Title ("e.g. Week 1 meeting"), First day, Last day (tomorrow and the six days after it). | — | `polls.js:154-169` |
| 3 | Clicks **Post**. If something is wrong, one red line: "Add a title." / "Pick the first and the last day." / "The last day is before the first." / "The first day is over." / "At most 31 days, within a year." | The first three are checked on the page, the rest on the server. The poll then opens in the same window. | `polls.js:177-188`; `poll/js/poll-strings.js:15-16` |
| 4 | Blair's phone: "Find a time", "Week 1 planning · Dec 28 – Jan 3". On the site the poll is the first line of Upcoming, "Mark your times" in the accent, and on a phone also a line above the calendar until Blair has answered. | The list is asked for every 60 s, and on return after 5 s. A tap on the notification opens the poll. | `polls.js:27`, `:144-146`, `:455-459`, `:467-468` |
| 5 | The poll: **My times** and **Everyone** side by side from 821 px, one at a time below that. Blair draws over the half hours that fit; a press on a day marks the whole day. What is on the calendar shows through. Who can make none of them presses **No time works**: that is an answer, sent at once. | A drag marks or clears, by the first cell it touches. The whole grid is in view, so a finger marks and never scrolls; more than seven days turn like pages. | `polls.js:11-12`, `:28`, `:308-321`, `:376-377` |
| 6 | Presses **Save** (the window goes to **Everyone**) or **Done** (saves and closes). | Until then the marks stay in this browser (`cal_kept_polls`), also over a reload, and a press outside or a pull does not close the window. Save works with nothing marked too: that says that no time fits. | `polls.js:60-62`, `:402-406`; `:276` |
| 7 | **Everyone** shades each half hour by how many can make it; the line under the grid names them, and says what is on the calendar then. "2 of 3 answered". | One's own marks count as they stand on the screen. While the window is open the poll is asked for every 8 s. | `polls.js:66`, `:285-295` |
| 8 | When everybody has answered, Alex's phone: "Everyone has answered". A member who has not answered gets one reminder, "When are you free?". | The reminder comes a day after the poll was made, or the evening before its first day if that is sooner, and only between 9:00 and 22:00. | `group-poll/assets/lib/polls.js:165`, `:168-173`, `:182` |
| 9 | Alex chooses a time on **Everyone** and clicks **Add to calendar**. A line says "On the calendar Dec 29 10:00 – 12:00" with **End poll with this time**. | The event is made on the server. The poll stays open: nothing ends it, or closes its window, by itself. | `polls.js:412-416`, `:218-222`, `:14-17` |
| 10 | **End poll** asks "End for all?" on the button; a second press ends it. **Open again** takes it back. Only the member who asked sees **Delete** ("Click again to delete"). | A poll that somebody else ends or deletes says so where it is open ("Ended", "Picked", "This poll was deleted."); the window stays. | `polls.js:33`, `:92-102`, `:207-208` |

### 2.12 Catching up, and going on where one stopped

One page with all of the project's research, in the order somebody can follow. Details:
[catch-up/references/design.md](../../skills/catch-up/references/design.md).

| # | Sees | Site does | Where |
|---|---|---|---|
| 1 | The map icon at the end of the header, with a dot when something new has not been seen. Clicks it: "2 left, about 2 min", one button (**Start reading**, later **Continue reading**), who has read how much, the stages for everybody, then the topics with their papers. | The stage in hand is open, the others are folded. **New** and **Updated** stand as they were when the list was opened. | `cu/js/catchup.js:69`, `:108-116`, `:169-183` |
| 2 | Presses the button. The first open item is there as a text, and the guide beside it: a column at the right from 900 px, a low bar at the bottom below that. | A press on the words of the bar opens it upwards as a sheet; the page behind holds still. Esc, a press outside and a pull close it. | `cu/js/catchup-guide.js:1-2`, `:82`, `:123-126` |
| 3 | Reads, and presses **Read, next** (**Done, next** where something is watched or set up). The item is ticked and the next open one is on the page. | The tick shows at once and is sent 2 s after the last one. The next title is said to a screen reader. | `catchup-guide.js:120-121`, `:96-101`, `:30`; `cu/js/ticks.js:4-5` |
| 4 | Follows a link in the text, or a report under **In detail**. The main button now reads **Back to Catch up**. | It leads back to the same line of the item. A link never moves the guide. | `catchup-guide.js:55`, `:118`; `cu/js/catchup-place.js:4-6` |
| 5 | Closes the page and comes back later. **Continue reading** opens the item at the line that was left. | The line is written down 0.2 s after scrolling stops, and before anything leads away. It is kept as heading, block and share of the block, so it is found again in the other language and at another size. | `catchup.js:218-231`; `catchup-place.js:4-6` |
| 6 | Goes on on another device. The list and the ticks are the same, and the button leads to the same heading. | The later change of an item counts, whichever device it came from. The page asks for news every 30 s while it is in view, and on return. | `cu/js/ticks.js:6-8`, `:168-175`; `catchup.js:72-76` |
| 7 | Without a connection: the tick stays. "Saved on this device only" beside the table, "Saved on this device. It will be sent to the server later." in the guide. | The queue is sent again after 5 s, 30 s and 5 min, then with the next tick, on return, or when the connection is back. | `cu/js/catchup-strings.js:14`; `ticks.js:12`, `:133-139` |
| 8 | A press on a tick in the list takes it back, or ticks an item without opening it. | Nothing on the page moves by it: only words, colours and ticks change in their places. | `catchup.js:155`, `:119-121` |
| 9 | The last item for everybody is read: "All caught up". The button goes, its room stays. | The guide closes and the list is shown. | `catchup.js:124-126`; `catchup-guide.js:99-100` |

---

## 3. States, per screen

Exact words from the code, in English and in Korean. Both languages stand side by side in each feature's strings file
([language.md](../../skills/team-site-design-system/references/language.md#how-the-words-are-organised)). The design-system
rule for each state is in `team-site-design-system/references/design.md:300-313`: Empty is one grey line with the action
beside it; Loading is a grey dot and "Loading", "never a spinner over content"; Error is a red line or a red banner "with
what to do"; Not configured is a warning banner "that names the missing setting".

### 3.1 Sign-in page

Always dark, always English. Source: `gate/functions/_middleware.js`.

| State | Words | Where |
|---|---|---|
| Default | **Sign in with Google** | `:147` |
| Clicked | (no words; the pill fades to half opacity and ignores clicks; coming back with the Back button undoes it) | `:123`, `:173`, `:177` |
| Cancel at Google | (no message) | `:268` |
| Refused | "This site is for the Example Lab team only." (403) | `:46`, `:276` |
| Failed check | "Couldn't sign in. Try again." (403; a Google-side error other than Cancel shows the same line with status 200) | `:47`, `:268`, `:276` |
| Not configured | "Sign-in isn't set up yet: GOOGLE_CLIENT_ID and the D1 binding DB." (503, message only, no pill) | `:48`, `:132`, `:201` |
| In-app browser (KakaoTalk) | **Open in Safari** / **Open in browser**; hint "Google sign-in works in Safari, not inside this app." / "Google sign-in works in your browser, not inside this app." | `:148`, `:155-169` |
| Request from another site | `403 {error:"origin"}` (API writes only; no screen) | `:209-212` |

### 3.2 Calendar

Strings: `cal/js/cal-strings.js` (`:7-29`, `:30-52`).

**Sync note** (beside the title, a 6 px dot and one or two words; not on phones):

| State | EN | KO | Where |
|---|---|---|---|
| Before the script runs | "Loading" | "불러오는 중" | `cal/calendar.html:20` |
| A full load is running | "Syncing" (the dot pulses) | "동기화 중" | `calendar.js:187-190` |
| Live | "Synced 2:20 PM", tooltip "Refreshes every minute and when you return to this tab" | "동기화 오후 2:20", "1분마다, 그리고 이 창으로 돌아올 때 새로 읽음" | `calendar.js:193-195` |
| Not connected | "Not connected" | "연결 전" | `calendar.js:197-198` |
| Error | "Calendar error" | "캘린더 오류" | `calendar.js:201-202` |

A quiet reload (polling, Today, after a save) does not show "Syncing": `load({quiet:true})` passes no busy state
(`calendar.js:142`).

**Banner** (under the toolbar):

| Mode | EN | KO | Where |
|---|---|---|---|
| Not configured | "Google Calendar isn't connected yet. Striped events are a preview of the official schedule." | "Google Calendar가 아직 연결되지 않았습니다. 빗금 일정은 공식 일정 미리 보기입니다." | `calendar.js:219-221` |
| Nothing answers when the page is opened (offline) | "Couldn't reach the calendar." | "캘린더에 닿지 못했습니다." | `calendar.js:220`, `:224-225` |
| Error | "**Couldn't connect to Google Calendar.**" then the reason, for example "Calendar not found. Check GOOGLE_CALENDAR_ID and the sharing." | "**Google Calendar에 연결하지 못했습니다.**" and the reason | `calendar.js:223-226` |
| Live | (hidden) | (hidden) | `calendar.js:227` |

The reasons, by server code (`cal-strings.js:55-77`):

| Code | EN | KO |
|---|---|---|
| `not-configured` | "Google Calendar is not connected yet." | "Google Calendar가 아직 연결되지 않았습니다." |
| `sa-json` | "GOOGLE_SA_JSON is not valid. Paste the whole key file again." | "GOOGLE_SA_JSON 값이 잘못됐습니다. 키 파일 전체를 다시 붙여 넣어 주세요." |
| `sa-key` | "Couldn't read the service account key. Paste the key JSON again." | "서비스 계정 키를 읽지 못했습니다. 키 JSON을 다시 붙여 넣어 주세요." |
| `google-auth` | "Google sign-in failed. Check the service account key." | "Google 로그인에 실패했습니다. 서비스 계정 키를 확인해 주세요." |
| `google-401` | "Google refused the credentials. Check the service account key." | "Google이 인증을 거절했습니다. 서비스 계정 키를 확인해 주세요." |
| `google-403` | "The service account has no access to this calendar. Share the calendar with the service account email ("Make changes to events")." | "서비스 계정에 이 캘린더 권한이 없습니다. 캘린더를 서비스 계정 메일과 공유해 주세요 ("일정 변경" 권한)." |
| `google-404` | "Calendar not found. Check GOOGLE_CALENDAR_ID and the sharing." | "캘린더를 찾지 못했습니다. GOOGLE_CALENDAR_ID와 공유 설정을 확인해 주세요." |

**Google Calendar card** (side column): live "Connected to **{name}**. Changes here go straight to Google Calendar, and
edits there show up here within a minute." with **Open in Google Calendar**; not connected "Not connected yet."; error: the
reason, or "Checking the connection…", with **Try again** (`calendar.js:534-548`, `:819`).
The official schedule has no button: the first visit after a deploy puts it in
(`shared-google-calendar/references/decisions.md:104-107`).

**Other calendar states:**

| State | EN | KO | Where |
|---|---|---|---|
| Upcoming list empty | "Nothing scheduled." | "앞으로 잡힌 일정 없음" | `calendar.js:527` |
| Week with no events | grid lines only | the same | `shared-google-calendar/references/design.md:446` |
| Too many events in a day | "+2 more" (desktop), "+2" on phones with the full words as `aria-label` | "+2개 더" | `calendar.js:245-250` |
| Day list with no events | an empty list and **New event on this day** (no empty-state line: **not handled**) | **이 날에 일정 추가** | `calendar.js:711-719` |
| Read only (not connected, or not reached) | sheet title **Event**, fields disabled, Save hidden, note "Read only until Google Calendar is connected."; **New event on this day** hidden | "Google Calendar를 연결하기 전에는 읽기만 됩니다." | `calendar.js:582`, `:611-614`, `:718` |
| Opened from the kept copy | the events of the last visit, read only, until the calendar answers. An event that is open by then can be edited from that moment | the same | `calendar.js:68-69`, `:177-178` |
| Validation | "Add a title." · "Pick a date." · "The end date is before the start." · "The end time is before the start." | "제목을 적어 주세요." · "날짜를 골라 주세요." · "끝 날짜가 시작 날짜보다 빠릅니다." · "끝 시각이 시작 시각보다 빠릅니다." | `cal-strings.js:27`, `:50` |
| Saving | Save disabled, "Saving…" | "저장 중…" | `calendar.js:652-653` |
| Save / delete failed | "Couldn't save: {m}" / "Couldn't delete: {m}" | "저장하지 못했습니다: {m}" / "삭제하지 못했습니다: {m}" | `cal-strings.js:28`, `:51` |
| Delete armed | "Click again to delete" (red) | "한 번 더 누르면 삭제" | `calendar.js:674-677` |
| Success | the sheet closes and the event shows in the grid at once; there is no toast | the same | `calendar.js:658-661`, `:684` |
| Signed out | the page reloads into the sign-in page | the same | `cal/js/cal-util.js:43` |

A quiet reload that fails turns the calendar to **Calendar error**; what is loaded stays on the screen, read only. The next
one that succeeds, a minute later or on return, makes it live again and asks for `/api/status` once more
(`calendar.js:138-180`). The reason in the banner is then the browser's own words. The events stay however often the loading
fails; they go only when the answer says that this site may no longer read the calendar.

### 3.3 Research log

Strings: `log/site/js/rec-strings.js` (`:7-23`, `:24-40`). The logs themselves, and the
templates of a new file, stay as the team writes them.

| State | EN | KO | Where |
|---|---|---|---|
| Loading | the pane stays empty until `records.json` arrives (no spinner) | the same | `weekly-research-log/references/design.md:171` |
| Load failed | "Couldn't load the logs (HTTP 404)." | "기록을 불러오지 못했습니다 (HTTP 404)." | `records.js:134` |
| No weeks | "No logs." | "기록이 없습니다." | `records.js:134` |
| Week not started | "**Not started** · runs Tue, Jan 12 – Mon, Jan 18." | "**시작 전** · 기간은 1월 12일 (화) – 1월 18일 (월)입니다." | `records.js:168` |
| Open week | "**This week** · open until the end of Mon, Jan 11." | "**이번 주** · 1월 11일 (월)까지 쓸 수 있습니다." | `records.js:167` |
| Closed week | lock glyph; "**Closed** · closed at the end of Mon, Jan 4. Past logs stay as they are; put corrections in this week's log." | "**마감** · 1월 4일 (월)까지 쓴 기록입니다. 지난 기록은 그대로 두고, 고칠 내용은 이번 주 기록에 적습니다." | `records.js:165` |
| Team notes missing | open: "No file yet." + **Create from template ↗**; closed: "No meeting notes this week." | "아직 파일이 없습니다." + **양식으로 만들기 ↗**; "이 주의 회의 기록이 없습니다." | `records.js:121` |
| Personal log missing | open: "Alex hasn't started a log for week 3." + **Create from template ↗**; closed: "Alex has no log for week 3." | "Alex의 3주차 기록이 아직 없습니다."; "Alex의 3주차 기록이 없습니다." | `records.js:147-149` |
| Template only | open: "Template only. Nothing written yet." + **Start writing ↗**; closed: "Nothing was written this week." | "양식만 있고, 아직 적은 내용이 없습니다." + **쓰기 시작 ↗**; "이 주에는 적은 내용이 없습니다." | `records.js:151-153` |
| Has entries | a dot on the week tab, tooltip "Has entries" | "기록 있음" | `records.js:107` |
| Week rule | under "Week dates and closing rule": "A week runs **Tuesday to the following Monday** (Asia/Seoul). After Monday 24:00 it closes and is not edited. Add anything missed to this week's log." (days and zone come from the data) | under "주차별 기간과 마감 규칙": "한 주는 **화요일부터 그다음 월요일까지**입니다 (Asia/Seoul). 월요일 24:00에 마감되고, 그 뒤에는 고치지 않습니다. 빠뜨린 내용은 이번 주 기록에 적습니다." | `records.js:110-112` |

### 3.4 References

Strings: `refs/site/js/refs-strings.js` (`:7-18`, `:19-30`). Titles, authors and descriptions show as they were written.

| State | EN | KO | Where |
|---|---|---|---|
| Loading | the body is empty until `refs.json` arrives (no spinner) | the same | `references-library/references/design.md:260` |
| Load failed | (no message: the list is treated as empty, so "0 of 0" and "No matching papers.") | "0편 중 0편", "맞는 논문이 없습니다." | `refs.js:75-82` |
| No match | "No matching papers." | "맞는 논문이 없습니다." | `refs.js:103` |
| Count | "12 of 41" | "41편 중 12편" | `refs.js:102` |
| Marks | **Unverified** / **Verified** | **미확인** / **확인됨** | `refs.js:50-54` |
| Reader line | "Read by Alex · note" | "읽은 사람: Alex · note" | `refs.js:112` |

### 3.5 Theory tab and reader

Strings of both: `notes/js/theory-strings.js` (`:7-13`, `:14-20`). Chapters and their
titles show as they are written, and so does "Figure 1.1." before a caption.

| Screen | State | EN | KO | Where |
|---|---|---|---|---|
| Theory tab | No chapters, or load failed | "Chapters are being written." | "아직 올라온 장이 없습니다." | `notes/js/theory-tab.js:45-48`, `:70` |
| Reader | Loading | `<article aria-busy="true">`, empty; no spinner | the same | `notes/reader.html:48`; `lecture-notes-reader/references/design.md:278` |
| Reader | Load failed | "Couldn't load the chapters. Back to Theory"; tab title "Couldn't load the chapters · Example Lab" | "장을 불러오지 못했습니다. 이론으로 돌아가기" | `reader.js:56-62`, `:175` |
| Reader | Unknown address | "Chapter not found. Back to Theory" | "찾는 장이 없습니다. 이론으로 돌아가기" | `reader.js:177` |
| Both | Link to a chapter not published yet | plain text, tooltip "Not published yet" | "아직 공개 전" | `notes/js/chapter.js:302-303` |
| Both | Cross-reference that does not exist | "(??)", tooltip: the key that was asked for | the same | `chapter.js:235-239` |
| Both | Jump to an equation, figure or section | a soft accent flash: 2 s in the reader, 1.8 s in the tab | the same | `notes/css/reader.css:134`; `notes/css/theory.css:67` |

### 3.6 Team chat

Strings: `chat/js/chat-strings.js`.

| State | EN | KO | Where |
|---|---|---|---|
| Empty, All, mouse | "No messages yet. Write below, or drag over any text in the notes, logs or papers to comment on it." | "아직 메시지가 없습니다. 아래에 쓰거나, 노트 · 기록 · 논문의 글을 드래그해 코멘트를 남깁니다." | `chat/js/chat-strings.js:10`, `:24` |
| Empty, All, touch | "…or select any text in the notes, logs or papers to comment on it." | "…글을 선택해 코멘트를 남깁니다." | `:11`, `:25` |
| Empty, This page, mouse | "No comments on this page yet. Drag over a passage and choose Comment." | "이 페이지에 단 코멘트가 아직 없습니다. 구절을 드래그하고 "코멘트"를 누릅니다." | `:12`, `:26` |
| Empty, This page, touch | "No comments on this page yet. Select a passage and tap Comment." | "…구절을 선택하고 "코멘트"를 누릅니다." | `:13`, `:27` |
| Not set up, offline, or 404/503 | "Chat isn't connected yet. Copy still works." | "채팅이 아직 연결되지 않았습니다. 복사는 됩니다." | `:14`, `:28`; `chat.js:224` |
| Send failed | "Couldn't send. Try again." | "보내지 못했습니다. 다시 시도하시기 바랍니다." | `chat.js:560` |
| Delete failed | "Couldn't delete." | "지우지 못했습니다." | `chat.js:579` |
| Delete armed | "Delete?" | "삭제 확인" | `chat.js:568` |
| Quoting | "Commenting on" | "코멘트할 구절" | `chat.js:183` |
| Copied | "Copied" | "복사됨" | `chat.js:672` |
| Unread | button label "Team chat, 2 new" and a dot | "팀 채팅, 새 메시지 2개" | `chat.js:252-257` |
| Day separators | "Today", "Yesterday", "Tue, Dec 22" | "오늘", "어제", "12월 22일 (화)" | `chat.js:275-278`; `chat/js/chat-util.js:32-38` |
| Loading | (nothing shows until the first answer) | the same | `chat.js:210-229` |

### 3.7 Bell sheet and install pop-up

One status line for every device state (`push.js:92-103`). The line numbers in the table are those of
`push/site/js/push-strings.js`.

| State | EN | KO | Line |
|---|---|---|---|
| iPhone browser, not installed | "Add the app to your Home Screen to get notifications." | "홈 화면에 앱을 추가하면 알림을 받을 수 있습니다." | `:21`, `:54` |
| Inside KakaoTalk on iPhone | "Open this page in Safari to install the app." | "앱을 설치하려면 이 페이지를 Safari로 열어야 합니다." | `:22`, `:55` |
| iOS before 16.4 | "Notifications need iOS 16.4 or later." | "알림은 iOS 16.4 이상에서 받을 수 있습니다." | `:23`, `:56` |
| Browser without push | "This browser can't show notifications." | "이 브라우저는 알림을 보여 주지 못합니다." | `:24`, `:57` |
| Checking | "Checking…" | "확인하는 중…" | `:30`, `:63` |
| Not configured (or the API failed) | "Notifications aren't set up on the server yet." | "서버에 알림이 아직 설정되지 않았습니다." | `:25`, `:58` |
| Blocked, iPhone app | "Notifications are off for this app. Turn them on in Settings → Notifications → Lab." | "이 앱의 알림이 꺼져 있습니다. 설정 → 알림 → Lab에서 켤 수 있습니다." | `:26`, `:59` |
| Blocked, other browsers | "Notifications are blocked for this site in your browser settings." | "브라우저 설정에서 이 사이트의 알림이 막혀 있습니다." | `:27`, `:60` |
| Off | "Notifications are off on this device." | "이 기기에서는 알림이 꺼져 있습니다." | `:28`, `:61` |
| On | "Notifications are on for this device." | "이 기기에서 알림을 받습니다." | `:29`, `:62` |
| Saving | "Saving…" | "저장하는 중…" | `:30`, `:63` |
| Save failed | "Couldn't save. Try again." (the switch moves back) | "저장하지 못했습니다. 다시 시도하시기 바랍니다." | `:30`, `:63`; `push.js:208-209` |

The switches are disabled unless the state is On or Off. **Turn on notifications** shows only when Off, and is
disabled when all switches are off (`push.js:111-118`). In an iPhone browser the bell opens the
install pop-up instead of the switches, with the foot (name, **Site guide**, **Sign out**) under it
(`push.js:163-165`).

### 3.8 Guide and intro

The words of its buttons are in `guide/site/js/guide-strings.js`; those of the chapters and new features belong to the site
(`guide-text.js`) and stand there in both languages. The intro is English only.

| Screen | State | EN | KO | Where |
|---|---|---|---|---|
| Guide | Buttons | **Start**, **Continue**, **Back**, **Next**, **Done**; **Show me**, **Skip all**, **About this page**; the cross: "Close" | **시작**, **이어서 보기**, **이전**, **다음**, **완료**; **보기**, **모두 건너뛰기**, **이 화면 안내**; "닫기" | `guide/site/js/guide-strings.js`; `guide.js`, `speak()` |
| Guide | The list | "Welcome, Alex" / "Each chapter opens the page itself and shows what is kept there and how to use it. …"; later "Where do you want to begin?" | "Alex님, 환영합니다" / "각 안내는 그 화면을 직접 열어서 무엇이 있고 어떻게 쓰는지 보여 줍니다. …"; "어디부터 볼지 고르기" | `guide/site/js/guide-strings.js` |
| Guide | New features | "What's new" · "2 new features" and their names; then "What's new 1 / 2" | "새 기능" · "새 기능 2개"; "새 기능 1 / 2" | the same |
| Guide | Blocked | does not start during the intro or while any dialog is open; by itself also not beside an open chat, over a half-written text or at an opening from a notification | the same | `guide.js`, `blocked` and `typing`; `first-visit.js`, `goal` |
| Intro | Text | the site name, then one headline per scene (the demo: "Open It Up", "Every Layer", "One Chip"); **Skip** | English | `intro/intro-markup.html:28-35` |
| Intro | Slow 3D | the dimmed arrival is lifted after 4 s even if the scene has not drawn | the same | `intro/intro.js:234` |

### 3.9 Polls

Strings: `poll/js/poll-strings.js` (`:5-19`, `:20-34`).

| State | EN | KO | Where |
|---|---|---|---|
| Waits for me (Upcoming, the line above the calendar) | "Mark your times" | "되는 시간 표시하기" | `polls.js:67` |
| Answered, or over | "2 of 3 answered" | "3명 중 2명 답함" | `polls.js:67` |
| Under the grid | a name with a full or an empty dot, tooltip "Blair has answered" / "Casey hasn't answered yet" | "Blair 님은 답했습니다" / "Casey 님은 아직 답하지 않았습니다" | `polls.js:193` |
| No time works for me | the button "No time works"; with times marked it asks "Clear my times?"; then under my grid "You said that no time works. Mark a time to change it." | "되는 시간 없음", "표시한 시간을 지울까요?", "되는 시간이 없다고 답했습니다. 시간을 표시하면 바뀝니다." | `polls.js:387`, `:272` |
| Who can make no time, under Everyone | "No time works: Casey"; when all say so "No time works for anyone." | "되는 시간 없음: Casey", "모두 되는 시간이 없다고 답했습니다." | `polls.js:273` |
| A time that all the others can make | "Everyone but Casey" | "Casey 빼고 모두" | `polls.js:292` |
| A time that nobody can make | "Nobody" | "되는 사람 없음" | `polls.js:292` |
| A time is on the calendar | "On the calendar Dec 29 10:00 – 12:00" | "캘린더에 추가됨 12.29 10:00 – 12:00" | `polls.js:218-222` |
| Ended | "Picked" and the time, or "Ended"; **Open again** | "정해진 시간", "종료된 투표"; **다시 열기** | `polls.js:222` |
| Ended or deleted by somebody else while it is open | the same words appear in the window; "This poll was deleted." | "지워진 투표입니다." | `polls.js:92-102` |
| Marks not saved, no connection | "No connection. Your marks are kept in this browser." | "연결이 없습니다. 표시한 시간은 이 브라우저에 남아 있습니다." | `polls.js:34` |
| Two members add a time at once | "Somebody else is adding a time." | "다른 사람이 시간을 추가하는 중입니다." | `polls.js:431-432` |
| Offline, or no database | no polls: the calendar goes on without them (no message) | the same | `polls.js:88` |

### 3.10 Catch up

Strings: `cu/js/catchup-strings.js` (`:6-16`, `:17-27`).

| State | EN | KO | Where |
|---|---|---|---|
| Loading | the tab stays empty until the list arrives (no spinner). A browser that does not know the member's ticks waits up to 1.5 s for them | the same | `cu/js/catchup.js:59-60` |
| Load failed | "Couldn't load the list." + **Try again** | "목록을 불러오지 못했습니다." + **다시 시도** | `catchup.js:283` |
| Text failed | "Couldn't load this text." | "글을 불러오지 못했습니다." | `catchup.js:204` |
| Something left | "2 left, about 2 min" | "남은 항목 2개, 약 2분" | `catchup.js:124` |
| Nothing left | "All caught up" | "모두 따라잡음" | `catchup.js:124` |
| New, changed since it was read | **New** / **Updated**; on a fold "1 new" | **새로 추가** / **내용이 바뀜**; "새 항목 1개" | `cu/js/catchup-data.js:57-62` |
| Not sent yet | beside the table "Saved on this device only"; in the guide "Saved on this device. It will be sent to the server later." | "이 기기에만 저장됨"; "이 기기에 저장했습니다. 서버에는 나중에 다시 보냅니다." | `catchup.js:128`; `cu/js/catchup-guide.js:52` |
| The browser's storage takes nothing | "Not saved yet. Keep this page open." | "아직 저장되지 않았습니다. 이 화면을 닫지 마세요." | `cu/js/ticks.js:47` |
| A text without a Korean version | the English text | the same | `cu/js/catchup-text.js:53` |

---

## 4. Wording rules

### 4.1 Tone and length

From `team-site-design-system/references/language.md:70-79` and `SKILL.md:109-110`:

- Labels and buttons: one to three words ("New event", "Open in reader", "Not now").
- Sentence case. No full stop on a label; a full stop on a sentence.
- Say what happens, not how it works ("Changes here go straight to Google Calendar").
- No helper text that repeats the label, and no line that says what one sees anyway. An empty state says what to do, once.
- Errors say what to do next ("Add a title.", "The end time is before the start.").

What the code adds:

- Errors that need a setting name it, in words "a teammate can act on": "GOOGLE_SA_JSON is not valid. Paste the whole
  key file again." (`cal/js/cal-strings.js:54-74`). The sign-in page names its missing settings too
  (`gate/functions/_middleware.js:48`).
- A refusal never says why. "Not on the list", "wrong domain" and "not verified" all read as the one team-only line
  (`google-signin-team-gate/references/design.md:102`).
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
window, the chat, the bell's sheet, the guide, the reader. English in both languages: the sign-in page, the intro, technical
terms and proper names. Content shows as it was written; the texts of Catch up have a Korean version of their own. The full
table of what switches, and how the words are kept, is in
[language.md](../../skills/team-site-design-system/references/language.md#what-switches-and-what-does-not).

What a press does, for the person:

- The button reads **EN** or **KO**, the language in use. Its tooltip says what a press does: "Switch to Korean" / "영어로
  바꾸기". Its label says both: "Language: English. Switch to Korean" / "언어: 한국어. 영어로 바꾸기"
  (`ds/i18n.js:16`, `:21`, `:55-63`).
- The choice is saved as `site_lang` and applied before the first paint (`ds/theme.js:14`, `:19`). It
  fires `site:lang`, and each feature draws its words again (`ds/i18n.js:43-48`).
- Nobody loses their place. The same week, filter, window and typed text stay; in References the row being read stays where it is
  (`refs/site/js/refs.js:189-195`), and a chapter changes only its few interface words
  (`notes/js/theory-strings.js:23-25`).
- An open window follows too: a poll keeps its marks (`poll/js/polls.js:462-465`), the
  guide its step (`guide/site/js/guide.js`, `speak()`).
- Notifications come in the language that the device's page is set to (`push/site/js/push.js:223`).

Korean strings keep iOS's own Korean labels for iOS steps (공유, 홈 화면에 추가, 웹 앱으로 열기, 추가)
(`push-strings.js:4-5`).

### 4.3 Dates, times and the time zone

Everything is shown in the **team's time zone**, wherever the viewer is. Dates are built by small helpers, not by
`toLocaleString` (`team-site-design-system/references/language.md:48-51`).

| Where | Format | Example | Source |
|---|---|---|---|
| Calendar week title | `Mon D – D, YYYY` (months or years added when they differ) | "Dec 6 – 12, 2026" / "2026년 12월 6 – 12일" | `cal/js/cal-strings.js:97-107` |
| Calendar title on phones | month only; the year only when it is not this year | "December", "Nov – Dec" / "12월", "11월 – 12월" | `cal-strings.js:109-113`; `calendar.js:307` |
| Calendar month title | full month and year | "December 2026" / "2026년 12월" | `cal-strings.js:93` |
| Hour labels, event times | 24 h, `HH:MM` | "08:00", "10:50" | `calendar.js:383-386`, `:239` |
| Now line label | 24 h | "14:05" | `calendar.js:428` |
| Upcoming list | day over month, then weekday and time range or "All day" | "22 / Dec", "Tue · 10:50–11:30 · Room 101" / "22 / 12월", "화 · 10:50–11:30 · Room 101" | `cal-strings.js:95`; `calendar.js:504-516` |
| Sync note | 12 h (the only 12 h time on screen), by the browser's own `toLocaleTimeString` | "Synced 2:20 PM" / "동기화 오후 2:20" | `cal/js/cal-util.js:15` |
| Research log tabs | `Week n` over `Mon D – Mon D` | "Week 3", "Jan 5 – Jan 11" / "3주차", "1.05 – 1.11" | `records.js:107`; `log/site/js/rec-strings.js:51` |
| Research log state lines | `Ddd, Mon D` | "Tue, Jan 5" / "1월 5일 (화)" | `rec-strings.js:53` |
| Week closes | `{day}, 00:00` | "Tue, Jan 12, 00:00" / "1월 12일 (화) 00:00" | `rec-strings.js:13`, `:30` |
| Chat times | 24 h | "14:05" | `chat/js/chat.js:46`, `:288` |
| Chat days | Today / Yesterday / date | "Tue, Dec 22" / "12월 22일 (화)" | `chat.js:275-278`; `chat-util.js:32-38` |
| Notifications | `Ddd M/D · HH:MM` | "Tue 12/22 · 10:50" / "12/22 (화) 10:50" | `push/lib/push.js:181-184` |
| Polls | days `Mon D – Mon D`; a time `Mon D HH:MM – HH:MM` | "Dec 28 – Jan 3", "Dec 29 10:00 – 12:00" / "12.28 – 1.03" | `poll/js/polls.js:228`, `:218-222` |
| Catch up, last read | `Mon D`, by the browser's `Intl.DateTimeFormat` | "Jan 12" / "1월 12일" | `cu/js/catchup-strings.js:34` |
| Catch up, reading time | minutes, from 60 in hours | "35 min", "1 h 20 min" / "35분", "1시간 20분" | `cu/js/catchup-strings.js:30` |
| Calendar "day" | runs 07:00 to 07:00, so a 02:00 event belongs to the day before | — | `cal/js/cal-config.js:10`; `calendar.js:659` |

Where the zone comes from: `TIMEZONE` in `cal/js/cal-config.js:6` (calendar), `timeZone` in `records.json`
(Research log, `rec-util.js:6-11`), `TIMEZONE` in `chat/js/chat-util.js:4` (chat; see §8), and the server's zone in
`push/lib/push.js` (notifications). Catch up gets it as `timeZone` from the page.

### 4.4 Numbers

- A number never breaks from its label or unit: "Week 3", "12/22 – 12/28", "10:50 AM". Pairs are wrapped in
  `white-space: nowrap`, and Korean uses `word-break: keep-all` (`team-site-design-system/SKILL.md:88-90`;
  `ds/tokens.css:94`). Logs and references run `keepPairs()`, which turns the space into a no-break space
  ("Step 3", "260 °C", "40 nm") (`log/site/js/rec-util.js:24-30`).
- Counts sit inside the sentence: "{n} of {t}", "+{n} more", "Team chat, 2 new", "5 events added", "2 of 3 answered", "2 left,
  about 2 min". In a table or beside a fold they stand as "1 / 3" (Catch up).
- The sync note uses tabular numbers (`shared-google-calendar/references/design.md:147`).
- Numbers in the research text come from scripts, never by hand (the team rule in `team-project-playbook`).

### 4.5 Notification text

Title, day, time, event title; for a poll its title and its days. Never a place, a note, a guest, an email, a name or an
answer (`push/lib/push.js:179-180`; `group-poll/assets/lib/polls.js:149`). Titles, in the device's language: "New event",
"New events", "In 30 minutes" (`push/lib/push.js:171-176`), "Find a time", "Everyone has answered", "When are you free?"
(`group-poll/assets/lib/polls.js:160`, `:165`, `:182`). The notification title falls back to the site name
(`push/site/sw.js:7`, `:17`).

---

## 5. Keyboard and accessibility

### 5.1 Keyboard shortcuts

| Key | Where | Does | Source |
|---|---|---|---|
| ← / → | Calendar tab, focus not in a field or dialog | Previous / next week (or month) | `cal/js/calendar.js:827-831` |
| Enter | Event form, in a one-line field | Submits (the browser's default for a form with a submit button) | `cal/calendar.html:54`, `:79` |
| Esc | Any open `<dialog>`: event, day list, poll, bell sheet, install pop-up | Closes it (the browser's default), also with something not saved in it | `shared-google-calendar/references/design.md:400` |
| ← ↑ → ↓ | A poll's grid | Moves from half hour to half hour | `poll/js/polls.js:347-361` |
| Space, Enter | A poll's grid | **My times**: marks or clears. **Everyone**: takes the hour from there | `polls.js:361-364` |
| Shift + ↑ ↓ | A poll, **Everyone**, a time taken | Makes it shorter or longer | `polls.js:353` |
| Esc | Catch up, the guide open as a sheet | Closes the sheet; the low bar stays | `cu/js/catchup-guide.js:125` |
| Esc | Team chat open, no dialog open | Closes the chat | `chat/js/chat.js:493` |
| Enter | Chat box, keyboard device | Sends. Shift+Enter is a new line. Never while a Korean syllable is being composed. On touch screens Enter is a new line. | `chat.js:532-539` |
| Shift + arrows | Selecting text with the keyboard | Shows the Copy · Comment bar when Shift is released | `chat.js:658` |
| Esc | Guide | Closes it, like the cross | `guide/site/js/guide.js`, `onKey()` |
| → / ← | Guide | Next / previous step | `guide.js`, `onKey()` |
| Enter | Guide, focus not on another button of it | The blue button (Next, Done, Start, Show me) | `guide.js`, `onKey()` |
| Space | Guide, focus not on a button | Swallowed | `guide.js`, `onKey()` |
| Tab / Shift+Tab | Guide | Stays inside the panel: cross, lines of the list, Back, second button, blue button | `guide.js`, `onKey()` |
| ↑ ↓ PgUp PgDn Home End | Guide | Swallowed, so the page does not scroll under it | `guide.js`, `onKey()` |
| Any other key | Guide | Stopped from reaching the page's own shortcuts | `guide.js`, `onKey()` |
| Esc | Reader, phone contents sheet open | Closes it and puts focus back on the bar button | `notes/js/reader.js:171` |
| Space, PgDn, arrows | Intro | The browser's own scrolling drives the story (no key handling of its own) | `intro/intro.js` (no `keydown` handler) |

Tab lists (header tabs, week tabs, member tabs, Theory sub-tabs, chat tabs) use `role="tab"` but have no arrow-key
movement. Each tab is a normal Tab stop. Arrow keys on tab lists: **not handled**.

### 5.2 Focus

| Surface | On open | While open | On close |
|---|---|---|---|
| Event sheet | Title, after 30 ms, when it can be edited (`calendar.js:619`) | Native modal dialog | Browser default (returns to the opener) |
| Poll window | Title of a new poll, on devices with a pointer (`poll/js/polls.js:169`); on a phone nothing, so that no keyboard covers the sheet | Native modal dialog. Each grid is one Tab stop, with a shown cell of its own | Browser default |
| Bell sheet, install pop-up | The sheet itself, so no ring shows on the close button after a tap; Tab still reaches every control (`push/site/js/push.js:170`, `:260`) | `.dlg:focus-visible` shows no ring on the sheet itself (`ds/components.css:101`) | Browser default |
| Guide | The blue button, on every panel (`guide.js`, `show()`) | The app behind is `inert`. Tab cycles inside the panel. Focus that escapes is pulled back to it (`guide.js`, `onFocus()`) | What opened it; when that is gone the question mark, the bell or the name pill (`returnFocus`) |
| Catch up, the guide | Not moved: opening an item leaves focus where it was | Not modal. Drawn again after every press, it keeps focus on the same button, else on the main one (`cu/js/catchup-guide.js:92`) | — |
| Team chat | The text box, on non-touch devices (`chat.js:489`). Comment also focuses it (`chat.js:686`). | Not modal; the page stays usable on wide screens | The text box is blurred. Focus does not return to the chat button (**not handled**) (`chat.js:463-479`). |
| Reader contents (phone) | — | The chapter behind holds still (`notes/js/reader.js:155`) | Esc returns focus to the bar button (`reader.js:168`) |
| Theory "Open in reader" | Re-aimed on `focusin` too, so keyboard users get the right section (`theory-tab.js:139`) | — | — |
| Sign-in page | The pill is a real link and the first Tab stop (`google-signin-team-gate/references/design.md:140`) | — | — |

Focus ring: 3 px accent at 55 %, offset 1 px, on `:focus-visible` only (`ds/tokens.css:99`). Switch rows show the ring
on the switch itself (`ds/components.css:143-144`). Segmented choices ring the visible pill (`components.css:126`). The
sign-in pill uses a white ring on its dark page (`gate/functions/_middleware.js:122`).

### 5.3 Roles and attributes

| Element | Markup | Source |
|---|---|---|
| Header tabs | `nav role="tablist" aria-label="Sections"`, `a role="tab" aria-selected` | `ds/demo/index.html:41-45` |
| Calendar view | `role="group" aria-label="Calendar view"`, buttons `aria-pressed` | `cal/calendar.html:28-29`; `calendar.js:253-254` |
| Calendar grid | `aria-live="polite"` | `cal/calendar.html:36` |
| Calendar legend | buttons `aria-pressed` (true = shown) | `calendar.js:529` |
| Event sheet | `<dialog aria-labelledby>`; error line `role="alert"` | `cal/calendar.html:53`, `:72` |
| Poll window | `<dialog aria-labelledby>`; grids `role="application"` with a label, `tabindex="0"`; the line under them `aria-live="polite"`; error `role="alert"` | `poll/polls.html:13`; `polls.js:246`, `:205` |
| Week tabs | `nav role="tablist" aria-label="Weeks"`; `role="tab" aria-selected`; lock glyph `aria-hidden` | `log/site/records.html:11`; `records.js:106` |
| Member tabs | `role="tablist" aria-label="Personal logs"` | `records.js:182` |
| References | search `aria-label` = its placeholder; topic chips `aria-pressed`; phone jump row `nav aria-label="Contents"` | `refs.js:164-170` |
| Theory sub-tabs | `nav role="tablist"`, `a role="tab" aria-selected`; chapter list `aria-current="page"` | `theory-tab.js:51-52`, `:67-68` |
| Reader | crumbs `aria-label="Breadcrumb"`; contents `aria-label="Contents"`; current section `aria-current="location"`; article `aria-busy` until ready; phone bar `aria-expanded`, `aria-controls` | `notes/reader.html:32`, `:47-48`; `reader.js:115`, `:209-212` |
| Catch up, the list | ticks `button role="checkbox" aria-checked`, labelled with the title; the table `th scope`; the state of saving `role="status"` | `cu/js/catchup.js:90`, `:109`, `:111` |
| Catch up, the guide | `aside aria-label`; the next title in a hidden `aria-live="polite"` line; the current item `aria-current="step"`; the handle `aria-expanded` | `cu/js/catchup-guide.js:30`, `:58`, `:60`, `:84` |
| Chat panel | `aside role="dialog"` with `aria-label`; tabs `role="tablist"`; status `role="status"`; list `aria-live="polite"`; error `role="alert"`; selection bar `role="toolbar"` | `chat.js:130-155`, `:177` |
| Chat button | `aria-expanded`; `aria-label` with the unread count | `chat.js:252-258`, `:455`, `:476` |
| Bell sheet | `<dialog tabindex="-1" aria-labelledby>`; status `role="status" aria-live="polite"`; switches `button role="switch" aria-checked` | `push/site/push-dialogs.html:14-25` |
| Install pop-up | `<dialog aria-labelledby aria-describedby tabindex="-1">` | `push-dialogs.html:60` |
| Guide | `role="dialog" aria-modal="true"`, `aria-labelledby` the title, `aria-describedby` the text; text `aria-live="polite"`; "Calendar 2 / 3" as plain text over the title; "read" beside a tick | `guide.js`, `build()` |
| Intro | `section aria-label="Intro"`; dots `nav aria-label="Scenes"`; each dot labelled with its headline, `aria-current="step"` | `intro/intro-markup.html:23`, `:29`; `intro/intro.js:69`, `:93` |
| Sign-in | poster and mark `aria-hidden`; message `role="alert"` | `google-signin-team-gate/references/design.md:142-143` |
| Theme button | `aria-pressed="true"` means dark | `ds/theme.js:30-45` |
| Header buttons | the chat button `aria-expanded` while the chat is open; Catch up `aria-current` while its page is shown (the site's router sets it) | `ds/header-right.html:14`, `:18`; `ds/components.css:29` |

### 5.4 Labels for icon buttons

Every one has a label in both languages, and the header's have the same words as a tooltip.

| Button | EN | KO | Source |
|---|---|---|---|
| Bell | "App & notifications" | "앱 · 알림" | `ds/header-right.html:6`; `ds/i18n.js:15`, `:20` |
| Language | "Language: English. Switch to Korean" | "언어: 한국어. 영어로 바꾸기" | `ds/i18n.js:16`, `:21` |
| Theme | "Light or dark", with `aria-pressed` | "밝게 · 어둡게" | `ds/header-right.html:10`; `notes/reader.html:35` |
| Chat | "Team chat" / "Team chat, n new" | "팀 채팅" / "팀 채팅, 새 메시지 n개" | `chat.js:257` |
| Catch up | "Catch up" | "연구 따라잡기" | `ds/header-right.html:18` |
| Calendar arrows and Today | "Previous · Week", "Next · Week" (or "· Month"), "Today" | "이전 · 주", "다음 · 주", "오늘" | `calendar.js:256-261`; `cal/calendar.html:25` |
| Time fields | "Start time", "End time" | "시작 시각", "끝 시각" | `cal/calendar.html:64`, `:67` |
| Dialog close | "Close" | "닫기" | `cal/calendar.html:56-57`; `push-dialogs.html:16`; `chat.js:181` |
| Chat quote remove, send | "Remove the passage", "Send" | "구절 빼기", "보내기" | `chat.js:184-188` |
| Event Comment | "Comment" or "Comment (3)" | "코멘트", "코멘트 (3)" | `calendar.js:605` |
| "+n" on phones | "+2 more" | "+2개 더" | `calendar.js:249` |
| Poll: back, days | "All polls", "Previous days", "Next days" | "투표 목록", "이전 날짜", "다음 날짜" | `poll/polls.html:16`; `polls.js:199` |
| Catch up: the bar's handle, close | "Show more" / "Show less", "Close" | "펼치기" / "접기", "닫기" | `cu/js/catchup-guide.js:60-62` |

Decorative SVGs carry `aria-hidden="true"` throughout (for example `cal/calendar.html:24-26`, `chat.js:41-44`).

### 5.5 Tap sizes

Every control on a phone should have at least 44 × 44 px to tap (`team-site-design-system/SKILL.md:101-102`).
Header icons, fields and checkboxes get the real size. Tabs, buttons (34 px) and small controls keep their look and get an
invisible 44 px `::after` (`ds/components.css:188-210`). Skill-specific: calendar pills and segments
(`cal/css/calendar.css:242`), guide buttons (`guide/site/css/guide.css:16-17`, `:35-40`),
the open guide of Catch up (`cu/css/catchup.css:146-153`), chat close and the docked Comment bar
(`chat/css/chat.css:93`, `:119`), reader chat button (`chat.css:139`), the sign-in pill 232 × 44
(`google-signin-team-gate/references/design.md:35`). A few in the chat, and the line above the calendar, are still smaller:
[components.md](components.md#the-44-px-tap-area-rule).

### 5.6 Reduced motion

`prefers-reduced-motion: reduce` turns off:

| What | Source |
|---|---|
| Dialog rise and switch slide | `ds/components.css:231` |
| Calendar week/month slide and the sync dot pulse (it stops at opacity .6) | `calendar.js:486`; `calendar.css:315-316` |
| Chat panel slide and the page making room | `chat/css/chat.css:19` |
| Chat scroll to a mark (instant instead of smooth) | `chat.js:364` |
| Guide fades and spotlight movement | `guide.css`, last rule; `guide.js`, `reduced()` |
| Catch up: the guide opening upwards, the turning chevrons | `cu/css/catchup.css:182` |
| Reader and Theory jump flash and the turning chevron | `reader.css:213-216`; `theory.css:125-128` |
| Theory in-chapter links, references jumps (instant) | `theory-tab.js:118-119`; `refs.js:203-204` |
| Bell sheet chevron | `push/site/css/push.css:85-86` |
| Intro: headline drift, scene jumps, Skip and replay fades | `intro/intro.js:63`, `:87`, `:209`, `:217-220`; `intro/intro.css:75`, `:88` |
| Sign-in pill transition | `_middleware.js:124` |

Still moving with reduced motion: the chat message flash (1.6 s), the passage mark flash (1.8 s) and the selection
bar's 0.14 s pop-in (`chat.css:57`, `:109`, `:132`). See §8.

### 5.7 Contrast

The only measured contrast in the repo is the sign-in page: pill text 11.6 : 1, the red message 6.7 : 1, the grey hint
7.3 : 1 on the dimmed picture. "Check again with your own poster: a bright picture behind the centre lowers it."
(`google-signin-team-gate/references/design.md:144-145`). Other screens rely on Apple's system colours
(see [tokens.md](tokens.md)).

### 5.8 Korean input (IME)

- Enter in the chat never sends while a syllable is being composed: it checks `isComposing` and `keyCode 229`
  (`chat.js:535`). Reason: "Korean input commits a syllable on Enter; sending then cuts the last letter or sends
  twice." (`team-chat/references/decisions.md:29`).
- Korean text breaks only between words (`ds/tokens.css:94`).
- Other text fields (event form, references search) have no Enter handling of their own; the event form submits on
  Enter through the browser. IME handling there: **not handled** in code.

### 5.9 Zoom

An upright phone cannot zoom: the viewport gets `maximum-scale=1,user-scalable=no`, pinches are stopped at
`gesturestart`, and `touch-action: pan-x pan-y` stops double-tap zoom. Landscape and wider screens keep zoom "for
accessibility" (`ds/theme.js:115-118`; `ds/components.css:230`; `team-site-design-system/references/mobile.md:24`).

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
| Notification switch | The switch moves at once; it moves back with "Couldn't save. Try again." if saving fails | `push/site/js/push.js:196-214` |
| Calendar legend | Hides or shows that calendar's events at once; saved in this browser | `calendar.js:810-818` |
| References search and chips | The list filters on every keystroke (no debounce) | `refs.js:207-217` |
| Theme and language | Switch at once, without a reload, and are saved. Light or dark stays as it was last seen on this device; the device's own setting is asked once, at the very first opening | `ds/theme.js:31-47`; `ds/i18n.js:43-48` |
| Any control | Shaded while it is pressed; the shade fades within 0.5 s after it is let go | `ds/tokens.css:100-102`; `ds/components.css:37-41` |
| Delete (calendar, polls, chat), End poll | The button arms at once ("Click again to delete", "Delete?", "End for all?") | `calendar.js:672-677`; `poll/js/polls.js:385`; `chat.js:565-570` |
| Save or delete an event | The change is on the calendar as soon as Google has answered; the quiet reload follows | `calendar.js:723-724` |
| A mark in a poll, a tick in Catch up | Shows at once and is kept in this browser; sending comes later | `polls.js:321-326`; `cu/js/ticks.js:2-3` |
| Save, Send, Post | The button disables while the request runs ("Saving…" in the event sheet) | `calendar.js:652-653`; `chat.js:548`; `polls.js:400` |
| Chat text box | Grows with the text up to 132 px | `chat.js:527-531` |

### 7.2 Short delays and timers

| What | Delay | Source |
|---|---|---|
| Title focus in the event sheet | 30 ms | `calendar.js:619` |
| Copy · Comment bar after a mouse selection | 10 ms | `chat.js:656` |
| Comment bar after a touch selection | 400 ms | `chat.js:656` |
| Bar hides after the selection collapses | 150 ms | `chat.js:661` |
| "Copied" then the bar hides | 0.9 s | `chat.js:672` |
| Chat delete stays armed | 3 s | `chat.js:569` |
| Chat marks redraw | 60 ms debounce | `chat.js:340-343` |
| Chat panel hidden after closing | 260 ms | `chat.js:477` |
| Chat sheet re-measures for the keyboard | 0, 120, 400, 800 ms | `chat.js:445` |
| Jump to a comment's mark | waits up to 6 s (same page) or 10 s (from a link) | `chat.js:403`, `:417` |
| Calendar banner shake (read only) | 300 ms | `calendar.js:762-766` |
| Calendar week slide | 240 ms | `calendar.js:487` |
| Calendar swipe (phones) | under 700 ms, over 56 px, mostly sideways | `calendar.js:489-502` |
| Now line | moves every 30 s | `calendar.js:432` |
| Sheet pull down | decides after 8 px; closes past 110 px or a flick (> 36 px at > 0.55 px/ms); closes after 240 ms, springs back in 280 ms | `ds/sheet.js:94-143` |
| First-visit order | 600 ms after load (no intro) or 400 ms after the intro ends | `guide/site/js/first-visit.js`, last lines |
| Install pop-up closed → next step | 300 ms | `push.js:267` |
| Installed app's first-start sheet | 400 ms | `push.js:286` |
| Guide start | 400 ms after the member is known; 120 ms after the bell's sheet closes | `guide.js`, `delay` and `wire()` |
| Guide step movement / fade out | 280 ms / 240 ms | `guide.js`, `EASE` and `stop()` |
| Theory place saved | 700 ms after scrolling stops | `theory-tab.js:143-151` |
| Catch up place saved | 200 ms after scrolling stops, and before a link, a button or closing leads away | `cu/js/catchup.js:228-229` |
| Catch up: ticks sent | 2 s after the last one, all together; at once when the page is hidden or closed; after a failure again after 5 s, 30 s and 5 min | `cu/js/ticks.js:4-5`, `:12` |
| Sign out | waits up to 1.5 s until what the browser keeps of the calendar is cleared | `push.js:158` |
| Reader place saved | 400 ms after scrolling stops; not in the first 600 ms | `reader.js:246-247` |
| Intro: Skip fade, replay fade, leave | 0.5 s, 0.65 s, 260 ms | `intro/intro.js:43` |
| Intro: wheel and touch swallowed after the end | until 180 ms pass with no input (400 ms if none comes), at most 1.5 s | `intro.js:180-188` |
| Intro: dimmed arrival lifted anyway | 4 s | `intro.js:234` |

### 7.3 Flashes (where something you jumped to lights up)

| What | Length | Source |
|---|---|---|
| Reader: equation, figure or heading you jumped to | 2 s | `notes/css/reader.css:134` |
| Theory tab: target of an in-chapter link | 1.8 s | `notes/css/theory.css:67` |
| Chat: a comment opened from its mark | 1.6 s | `chat/css/chat.css:57` |
| Text: a mark opened from its comment | 1.8 s | `chat.css:132` |

There are no toasts. Success shows as the result itself: the sheet closes and the event appears, the message appears in
the list, the status line changes.

### 7.4 Polling and refresh

| What | Interval | Conditions | Source |
|---|---|---|---|
| Calendar | 60 s | Tab visible, the calendar is the active tab, the event sheet is closed | `calendar.js:29`, `:835` |
| Calendar on return | when the window gets focus after more than 15 s | same, sheet closed | `calendar.js:836` |
| Polls | 60 s; 8 s while their window is open | page visible | `poll/js/polls.js:27`, `:467` |
| Polls on return | when the window gets focus after more than 5 s | — | `polls.js:468` |
| Catch up | 30 s | page visible and Catch up (list, text or guide) in view | `cu/js/ticks.js:13`, `:141` |
| Catch up on return | at once, unless asked less than 2 s ago | in view | `ticks.js:133` |
| Chat, open | 4 s | page visible | `chat.js:30`, `:246-249` |
| Chat, closed | 45 s | page visible | `chat.js:30`, `:246-249` |
| Chat with the live line up | 60 s open, 5 min closed; what is new comes by itself | page visible, and `chat-live.js` has a line to the server | `chat.js:31`, `:232-234` |
| Chat, not connected | 5 min | page visible | `chat.js:30`, `:246-249` |
| Chat on return | at once when the page becomes visible | — | `chat.js:250` |
| Notification tick | every minute | the cron Worker calls `/api/push/tick` | `ios-webapp-push/SKILL.md:77` |
| Retries of a failed push | after 1, 2 and 4 minutes, at most 4 tries | — | `ios-webapp-push/references/server.md:82`; `push/lib/push.js:47` |
| Research log, References, Theory, the list of Catch up | never | read once per page load | `records.js:77-86`; `refs.js:75-82`; `theory-tab.js:45-48`; `cu/js/catchup.js:50-51` |
| Sign-in check on the server | cached 60 s per session; the allow-list is read on every request | — | `gate/lib/auth.js:193-215` |

What these questions cost in a day, and why no interval is shorter, is in
[cloudflare-free-plan/references/traffic.md](../../skills/cloudflare-free-plan/references/traffic.md).

---

## 8. Not handled, and where docs and code differ

### 8.1 Not handled

Each line is something the code does not do. They are listed so nobody assumes it does.

- Arrow keys inside tab lists (`role="tab"` without roving focus).
- Focus back to the chat button after the chat closes (`chat/js/chat.js:463-479`).
- A "discard changes?" check when ×, Cancel or Esc closes a window with edits. A press outside and a pull do nothing then
  (`data-keep`; `cal/js/calendar.js:622-623`).
- An empty-state line in the calendar's day list (`calendar.js:711-720`).
- Clearing on sign-out what this browser keeps beside the calendar's copy and the marks of a poll (§2.10, step 2).
- Unsubscribing the device on sign-out (§2.10).
- Opening the site offline: the service worker caches nothing on purpose (`push/site/sw.js:1-2`;
  `ios-webapp-push/SKILL.md:23-24`). In a page that is already open the marks of a poll and the ticks of Catch up last
  without a connection, and the calendar stays on the screen, read only.
- Debounce on the references search (`refs/site/js/refs.js:215-217`).
- Notifications for a change made in Google Calendar itself: only those made on the site send one (§2.8, step 9).
- A reload into the sign-in page from the static tabs when a session ends (§2.10, step 6).
- Live updates of the Research log, References, Theory and the texts of Catch up: they need a page reload after a deploy.

### 8.2 Where docs and code differ

Found while writing this page, and still open.

| Topic | Doc says | Code does | Files |
|---|---|---|---|
| Chat time zone | Set `{{TIMEZONE}}` | `chat-util.js` hard-codes `"Asia/Seoul"` with the placeholder only in a comment; the calendar has it in its settings file | `chat/js/chat-util.js:4` |
| Session end seen by the chat first | An expired sign-in clears the calendar's kept copy | The chat's own `api()` reloads without `forgetKept()`; the copy goes only when the calendar's call gets the 401 | `chat/js/chat-util.js:15`; `cal/js/cal-util.js:43` |
| Session end in static tabs | — | `/data/*.json` gets 401 text; the tabs show their load-failed or empty text instead of sending the person to sign in | `gate/functions/_middleware.js:246`; §2.10 step 6 |
| Chat offline | "Chat isn't connected yet." is the not-set-up line | Any network failure shows the same line and switches to asking every 5 minutes | `chat/js/chat.js:224`, `:246-249` |
| Papers list link | "Edit the list in references/papers.csv" | The link opens the file's view page (`/blob/`), not the editor | `refs/site/js/refs-strings.js:13`; `refs.js:159` |
| Intro Skip target | Point Skip at `#calendar` | The markup ships `href="#home"` (a step for the builder to change) | `scroll-3d-intro/SKILL.md:55`; `intro/intro-markup.html:28` |
| Sign-in failures | Failures 1–7 answer 403 | True. A Google-side error other than Cancel shows "Couldn't sign in. Try again." with status 200; security.md does not cover it | `google-signin-team-gate/references/security.md:56-57`; `_middleware.js:268` |
| Install pop-up in KakaoTalk | The pop-up has a KakaoTalk variant | Behind the sign-in gate, KakaoTalk's browser sees the sign-in page ("Open in Safari") first, so the variant may only show without the gate (unverified) | `push/site/js/push.js:92-102`; `gate/functions/_middleware.js:155-169` |
