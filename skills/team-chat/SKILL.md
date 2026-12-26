---
name: team-chat
description: Add a small team chat to a private team site, with comments on any selected passage (select text, Copy or Comment, the passage gets a thin underline and a link back). Edit and Reply, a search, an unread count kept across devices, and nothing written gets lost (messages wait in the browser until the server has them, and a message sent twice is stored once). D1 storage, the author taken from the sign-in, rev-based polling with a clear "No connection" state, an optional live line (a small Durable Object Worker) that brings messages at once, soft deletes, a side panel on desktop and a sheet on phones, English and Korean. Use when a signed-in team site needs discussion next to its notes, logs and references.
---

# Team chat

A chat that lives inside the site, so a question about a passage is asked on the passage. Select words anywhere that
allows comments and a small **Copy · Comment** bar appears (on a phone, one **Comment** button, since the phone's own
menu copies). Comment opens the chat with the passage quoted; once sent, the passage gets a thin underline, a tap on it
opens the comment, and **Go to text** in the chat brings anyone back to the same line. Your own messages have **Edit**
and **Delete**, others' have **Reply**; a magnifier searches what is loaded. What you write is never lost: a message is
in the list at once and waits in the browser until the server has it ("Not sent yet", Try again). The panel reads in
English or Korean, by the EN | KO button in the header; messages stay as they were written.

| Desktop: answers, "edited", "New messages from here" | Select → Copy · Comment | Phone sheet | Phone: not sent yet, a reply begun |
|---|---|---|---|
| ![panel](screenshots/chat-1440-light.png) | ![copy comment](screenshots/copy-comment-1440-light.png) | ![sheet](screenshots/chat-390-light.png) | ![unsent](screenshots/unsent-390-dark.png) |

Dark: [screenshots/chat-1440-dark.png](screenshots/chat-1440-dark.png). Search:
[screenshots/find-1440-light.png](screenshots/find-1440-light.png). Phone, quoting a passage:
[screenshots/quote-390-dark.png](screenshots/quote-390-dark.png); phone selection, one docked Comment button:
[screenshots/select-390-light.png](screenshots/select-390-light.png).

## When to use / when not to

- Use on a site behind `google-signin-team-gate` (the author comes from the session; nobody types a name).
- Use when the team keeps pasting screenshots of notes into a messenger to ask about one sentence.
- Not a replacement for a real messenger: no files, no threads, no reactions. By itself it asks
  for news every 4 s while open and every 45 s while closed, which is fine for a handful of people and wrong for hundreds.
  With the optional live line messages arrive at once, and it asks every 60 s and every 5 min.
- Not for public sites: messages are visible to every signed-in member and the endpoint trusts the gate.

## What you get

| Path | What it is |
|---|---|
| `assets/lib/chat.js` | D1 storage: the `chat_messages` and `chat_read` tables (made on first use; a table from before gets its new columns), field cleaning and cutting, `recent`, `since`, `add` (once per `cid`), `edit`, `read`, `remove` (soft). |
| `assets/lib/chat-live.js` | The server's side of the live line: `hasLine`, `openLine`, `tell`. Does nothing without the binding `LIVE`. Needed also without the line, because `messages.js` imports it. |
| `assets/lib/news.js` | The door to the notifications: sends nothing until `ios-webapp-push` puts its own file in this place. Then every message reaches the others' phones: who wrote it (in each device's language) and the first words; a deleted message's notification that has not gone out yet does not go. |
| `assets/functions/api/messages.js` | `GET / POST / PATCH / DELETE /api/messages` and `POST ?read=`, behind the gate. Contract in the file header and in [references/api.md](references/api.md). |
| `assets/functions/api/chat-live.js` | `GET /api/chat-live`: opens a page's WebSocket, behind the gate and only from this site. |
| `assets/live/worker.js`, `wrangler.toml` | **Optional.** The live line itself: a Worker of its own with one Durable Object, `Live`, that passes each change on to every open page. In a site it stands in `tools/live/`. |
| `assets/site/js/chat.js` | The client: header button and unread count, panel or sheet, All / This page tabs, search, Edit · Delete · Reply, the composer and what waits unsent, Copy · Comment, marks in the text, links back to a passage, polling, `show(id)` for a notification. |
| `assets/site/js/chat-rules.js` | The page's small decisions, apart so Node can test them: what counts as read, where an address ends, what a search finds, when to look again. |
| `assets/site/js/chat-strings.js` | The chat's words in English and Korean, added to the `i18n.js` tables. |
| `assets/site/js/chat-live.js` | The page's side of the live line: one socket that only listens, with pings and reopening. `chat.js` imports it; without a line on the server it opens nothing. |
| `assets/site/js/chat-util.js` | The few helpers `chat.js` needs (`api`, `$`, prefs, `dLong`, `TIMEZONE`, `signedOut`). Use your site's own `util.js` instead if it has them. |
| `assets/site/js/i18n.js`, `theme.js`, `sheet.js`, `still.js` | Copies from `team-site-design-system`. `sheet.js` holds the page behind the phone sheet and closes it on a pull down; `still.js`, in the page's `<head>`, keeps the page and the message list from springing at their ends. |
| `assets/site/css/chat.css` | Panel, sheet, list, composer, the selection bar, marks. Every measurement is in [references/design.md](references/design.md). |
| `assets/tools/test-chat.mjs` | 164 checks: the server against an in-memory D1 (Node 22.13+, `node:sqlite`), sent twice, edit, reply, read, a table from before, `chat-rules.js`, the notification door and the words of both languages; with the gate present, 5 more through it (169). |
| `assets/tools/test-chat-live.mjs` | 37 checks of the live line: who may open it, the Worker, what the API says to it (new, edited, sent twice, deleted), what happens when it fails, the page's side. |
| `assets/demo/index.html` | The chat on a sample chapter with an in-memory `/api/messages` (answers, an edited message, `cid`, `?read`). `?state=open`, `here`, `select`, `quote`, `find`, `unsent`. |

## Steps

1. Have `team-site-design-system` (tokens, components, `i18n.js`, `theme.js`, `still.js`) and `google-signin-team-gate`
   (the middleware puts `data.user.member` on every request and refuses cross-origin writes) in place, and the `DB`
   binding from `team-site-setup`.
2. Copy `assets/lib/chat.js`, `chat-live.js` → `lib/`, and `news.js` too unless the site has one already, `assets/functions/api/messages.js`, `chat-live.js` →
   `functions/api/`, and `assets/tools/*.mjs` → `tools/`. The `chat-live.js` files belong to the chat also when the site
   has no live line.
3. Copy `assets/site/js/chat.js`, `chat-rules.js`, `chat-strings.js`, `chat-util.js`, `chat-live.js` → `site/js/` (and `sheet.js`, unless
   the design system's copy is already there), and `assets/site/css/chat.css` → `site/css/`. Set `TIMEZONE` in
   `chat-util.js` (`{{TIMEZONE}}`). Link `chat.css` after the design-system CSS.
4. Add the chat button to the header, after the theme button (markup in `assets/demo/index.html` and in the design
   system's `header-right.html`):
   `<button class="icon-btn chat-btn" id="chat-btn" data-i18n-title="chat" data-i18n-aria="chat" aria-expanded="false" aria-controls="chat">`
   with the bubble SVG and `<i class="chat-dot" hidden></i>`.
5. Mark what can be commented on: any element with `data-chat-page="<stable key>"` and `data-chat-title="<words shown
   above the quote>"`. Keys the client knows how to link back to: `theory/<part>/<chapter>`, `log/<week>/<member>`,
   `refs`, `event/<id>`. A new kind needs a line in `hrefOf()` and `goTo()`. A text that has a version in each
   language can name the other one's key in `data-chat-also` (This page lists both); a root that holds both languages'
   sections, each with its `lang`, gets `data-chat-mixed` too, and its Korean sections' comments go under that key.
6. In your app script: `const chat = createChat({ team, openEvent, member })`. `team.members` is `[{ id, name,
   colorId }]` (from `site/data/team.json`; `en` and `full` give a name per language); `openEvent(date, id)` is optional
   and opens a calendar event (the calendar's event dialog calls `chat.commentOn(ev, quote)` for its own Comment
   button); `member`, when the page knows who is signed in (`/api/me`), shows what that member left unsent at once.
   With notifications (`ios-webapp-push`): for an address `/?chat=<id>` call `chat.show(id)` and then take `chat` out
   of the address.
7. Sign-in: with `google-signin-team-gate` the sign-in page keeps `site_unsent` when a session ended by itself and
   drops it after **Sign out** (its `HOLD` list). Keep `site_unsent` in that list.
8. Run `node tools/test-chat.mjs` from the repo root. Open the site, post a message from two accounts, comment on a
   passage, reload, and check the underline comes back. Turn the network off, send, turn it on: the message goes once.
9. **Optional: the live line.** The chat is complete without it. Offer it when waiting a few seconds for an answer
   disturbs the team, or when `cloudflare-free-plan` says that asking costs too much
   ([references/api.md](references/api.md#the-live-line) has what it sends,
   [traffic.md](../cloudflare-free-plan/references/traffic.md) why it is free).
   - You: copy `assets/live/` → `tools/live/`, fill `{{PAGES_PROJECT}}` in its `wrangler.toml`, run
     `node tools/test-chat-live.mjs`.
   - The user, once: `cd tools/live && npx wrangler deploy` (wrangler signed in to the account of the site). Then in the
     dashboard: the Pages project → **Settings** → **Bindings** → **+ Add** → **Durable Object**, name `LIVE`, class
     `Live` → **Save**. Then deploy the site once more (a binding holds from the next deployment). There is no secret to
     set.
   - Check: `GET /api/messages` answers with `"live": true`, and the Network panel shows `chat-live` with status 101.
   - To take it out again: remove the binding and deploy. The chat goes back to asking.

## Rules

- **The author is the session's member.** The server ignores any `member`, `name`, `email`, `id`, `rev`, `ts` in the
  body. No email address is stored or returned (the test checks every answer for `@`).
- **Others' words only go on the page with `textContent`.** Links are made from `https://` text as `<a>` nodes with
  `rel="noopener noreferrer"`, never with `innerHTML`.
- **One table, one change counter.** Every insert, edit and delete takes `MAX(rev) + 1` in the same statement, so
  polling with `?since=rev` never misses or repeats a change. Deletes are soft (a marker row with its words cleared).
- **Nothing written gets lost, and nothing is sent twice.** A message is in the list at once and waits in
  `site_unsent` until the server has it; the page names it (`cid`) and the server stores one `cid` of a member once,
  so a message whose answer got lost is not stored or notified twice. The half-written text is kept there too. It
  belongs to one member: another member on the same browser never sees it, and **Sign out** clears it.
- **Only what was listed counts as read.** The count on the button is what others wrote and this member has not had in
  front of them; how far they have read is kept on the server as well (at most every 20 s), so devices agree.
- **An edit and a read are silent.** Only a new message notifies; an edit reaches the others with the next look or
  the live line.
- **Say what is wrong.** No answer is "No connection. Trying again." (5, 10, 30 s, then every 30 s open); only a server
  without a database is "not connected yet".
- **The live line is an extra and holds nothing.** D1 is the only store. A message goes through `POST /api/messages`;
  after the answer the server tells the line, which hands the news to every open page. When the line is missing, does
  not answer within 2.5 s or has used up its free requests, the message is stored all the same and the pages ask as
  before.
- **A socket comes in through the sign-in,** like every API, and only from this site: a browser sends the cookie with a
  socket from any site, so the server checks the `Origin`. After an hour it has to come in again, so somebody who left
  the team hears no longer. The Worker has no address of its own, and what a page says over the socket goes to nobody.
- **Cut, don't refuse,** long quote, title and context fields; refuse only empty or over-long message text (4,000
  characters, counted as code points so an emoji is never split).
- **Quotes are found again by their words,** with up to 40 characters on each side, never by DOM offsets. A comment
  whose passage was rewritten stays in the chat without a mark.
- **Typing Korean:** Enter never sends while a syllable is being composed (`isComposing`, keyCode 229). On touch
  screens Enter is a new line and the arrow sends.
- **Phones:** the page behind the sheet never moves (`lockPage`) and is back where it was on close; a tap outside or a
  pull down closes the sheet; the composer keeps room for the home indicator (`--sab`) and sits right above the
  keyboard only while the keyboard is up; inputs are 16 px (no zoom on focus). On touch screens the site shows only a
  Comment button (the phone's own menu copies), docked at the bottom, or at the top when the selection is low. Every
  rule with its code and reason: [mobile.md](../team-site-design-system/references/mobile.md).
- **Everything of the panel follows the header's EN | KO button,** the label of the chat button with its count of unread
  messages too. What members wrote stays as it is.

## Configuration

| Name | Where | Default | Meaning |
|---|---|---|---|
| `TIMEZONE` | `chat-util.js` | `Asia/Seoul` | `{{TIMEZONE}}`: day labels and times |
| `SEEN`, `ALSO`, `WHO` | `chat.js` | `site_chat_seen`, `site_chat_also`, `site_chat_who` | localStorage: read up to this id, read after it, whose these are |
| `UNSENT` | `chat.js` | `site_unsent` | localStorage: what is not stored yet and the half-written message (keep it in the gate's `HOLD`) |
| `WIDE` / `PHONE` | `chat.js` | 1100 / 760 px | panel beside the page / sheet from the bottom |
| `SAME` | `chat.js` | phones and the installed app | where a link to a chapter opens in the same window |
| `WAIT`, `TELL` | `chat.js` | 20 s, 20 s | a request without an answer is given up; how often at most the server hears how far a member has read |
| `POLL_OPEN`, `POLL_SHUT`, `POLL_OFF` | `chat-rules.js` | 4 s, 45 s, 5 min | polling while open, closed, and while the API is missing |
| `LINE_OPEN`, `LINE_SHUT` | `chat-rules.js` | 60 s, 5 min | the same while the live line is up |
| `RETRY` | `chat-rules.js` | 5, 10, 30 s | looking again without a connection; then every 30 s open, 5 min closed |
| `LIVE` | Pages binding, Durable Object, optional | – | the live line; without it the chat asks |
| `{{PAGES_PROJECT}}` | `tools/live/wrangler.toml` | – | the Worker's name is `{{PAGES_PROJECT}}-live` |
| `OLD`, `MANY` | `tools/live/worker.js` | 1 h, 20 | after how long a socket has to come in again; sockets of one member |
| `PATIENCE` | `lib/chat-live.js` | 2.5 s | how long the server waits for the line, after its answer |
| `MAX_TEXT`, `RECENT`, `SINCE_MAX`, `LIMITS`, `RE_TEXT` | `lib/chat.js` | 4000, 500, 1000, see file, 160 | message length, first load size (and what search covers), rows per poll, field cuts, words of an answered message |
| `SKIP`, `BLOCK` | `chat.js` | see file | what is never quoted (math source, buttons, `[data-chat-skip]`), what counts as a block |

## Self-check before shipping

- [ ] `node tools/test-chat.mjs` passes, including the gate section.
- [ ] Signed out, `GET /api/messages` answers 401; a `DELETE` from another origin answers 403.
- [ ] Two members: each sees the other's message within 5 s with the panel open; the unread count shows when closed,
      and after reading on one device the other's count goes within a minute.
- [ ] Edit: "edited" shows on both; Reply: the answer shows the first words, a press goes to the message; Delete needs
      two presses.
- [ ] Offline (devtools): a message shows "Not sent yet" and "!"; back online it goes by itself, once. Reload while
      offline: it is still there, and so is the half-written text. Sign out and in as another member: nothing of it.
- [ ] The status line says "No connection. Trying again." when the network is off, not "not connected yet".
- [ ] The magnifier finds a message by two words in any order; Esc ends the search.
- [ ] With the live line: `node tools/test-chat-live.mjs` → `✓ all 37 live line tests passed`; a message is on the other
      page at once, also with the panel closed (the dot); with the panel open no `/api/messages` request for a minute;
      after the computer has slept, what was missed is there.
- [ ] Without the live line: no request to `/api/chat-live`, and everything else as above.
- [ ] A comment on a passage underlines it after a reload, and "Go to text" scrolls to it from another tab.
- [ ] A message with `<img src=x onerror=alert(1)>` shows as text.
- [ ] Korean typing: Enter in the middle of a syllable doesn't send.
- [ ] Phone: dragging on the open sheet or the dim area never moves the page; a pull down or a tap outside closes it;
      the composer stays above the keyboard and clear of the home indicator in the Home Screen app; selection shows
      one Comment button; no zoom on focus.
- [ ] EN | KO with the panel open: tabs, field, days and the "Copy · Comment" bar change; the list, the draft and the
      quoted passage stay.
- [ ] 1440 and 390 px, light and dark, look like the screenshots.

## References

- [references/design.md](references/design.md): every measurement, state and motion.
- [references/api.md](references/api.md): the endpoints, the table, polling with rev, the live line, and how quotes are
  anchored.
- [references/decisions.md](references/decisions.md): why it works this way.
- [cloudflare-free-plan/references/traffic.md](../cloudflare-free-plan/references/traffic.md): asking or being told, and
  what makes the live line free.
- [team-site-design-system/references/mobile.md](../team-site-design-system/references/mobile.md): the phone rules this skill follows (zoom, where scrolling is locked, sheets, keyboard, safe areas), with the code and the reason for each.

Origin: a private team site (winter 2026).
