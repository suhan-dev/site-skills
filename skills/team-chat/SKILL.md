---
name: team-chat
description: Add a small team chat to a private team site, with comments on any selected passage (select text, Copy or Comment, the passage gets a thin underline and a link back). D1 storage, the author taken from the sign-in, rev-based polling, an optional live line (a small Durable Object Worker) that brings messages at once, soft deletes, a side panel on desktop and a sheet on phones, English and Korean. Use when a signed-in team site needs discussion next to its notes, logs and references.
---

# Team chat

A chat that lives inside the site, so a question about a passage is asked on the passage. Select words anywhere that
allows comments and a small **Copy · Comment** bar appears (on a phone, one **Comment** button, since the phone's own
menu copies). Comment opens the chat with the passage quoted; once sent, the passage gets a thin underline, a tap on it
opens the comment, and **Go to text** in the chat brings anyone back to the same line. The panel reads in English or
Korean, by the EN | KO button in the header; messages stay as they were written.

| Desktop, panel beside the page | Select → Copy · Comment | Phone sheet, "This page" | Phone, quoting a passage |
|---|---|---|---|
| ![panel](screenshots/chat-1440-light.png) | ![copy comment](screenshots/copy-comment-1440-light.png) | ![sheet](screenshots/chat-390-light.png) | ![quote](screenshots/quote-390-dark.png) |

Dark: [screenshots/chat-1440-dark.png](screenshots/chat-1440-dark.png). Phone selection, one docked Comment button:
[screenshots/select-390-light.png](screenshots/select-390-light.png).

## When to use / when not to

- Use on a site behind `google-signin-team-gate` (the author comes from the session; nobody types a name).
- Use when the team keeps pasting screenshots of notes into a messenger to ask about one sentence.
- Not a replacement for a real messenger: no files, no threads, no editing. By itself it asks
  for news every 4 s while open and every 45 s while closed, which is fine for a handful of people and wrong for hundreds.
  With the optional live line messages arrive at once, and it asks every 60 s and every 5 min.
- Not for public sites: messages are visible to every signed-in member and the endpoint trusts the gate.

## What you get

| Path | What it is |
|---|---|
| `assets/lib/chat.js` | D1 storage: the `chat_messages` table (made on first use), field cleaning and cutting, `recent`, `since`, `add`, `remove` (soft). |
| `assets/lib/chat-live.js` | The server's side of the live line: `hasLine`, `openLine`, `tell`. Does nothing without the binding `LIVE`. Needed also without the line, because `messages.js` imports it. |
| `assets/lib/news.js` | The door to the notifications: sends nothing until `ios-webapp-push` puts its own file in this place. Then every message reaches the others' phones: who wrote it and the first words. |
| `assets/functions/api/messages.js` | `GET / POST / DELETE /api/messages`, behind the gate. Contract in the file header and in [references/api.md](references/api.md). |
| `assets/functions/api/chat-live.js` | `GET /api/chat-live`: opens a page's WebSocket, behind the gate and only from this site. |
| `assets/live/worker.js`, `wrangler.toml` | **Optional.** The live line itself: a Worker of its own with one Durable Object, `Live`, that passes each change on to every open page. In a site it stands in `tools/live/`. |
| `assets/site/js/chat.js` | The client: header button and unread dot, panel or sheet, All / This page tabs, the composer, Copy · Comment, marks in the text, links back to a passage, polling. |
| `assets/site/js/chat-strings.js` | The chat's words in English and Korean, added to the `i18n.js` tables. |
| `assets/site/js/chat-live.js` | The page's side of the live line: one socket that only listens, with pings and reopening. `chat.js` imports it; without a line on the server it opens nothing. |
| `assets/site/js/chat-util.js` | The few helpers `chat.js` needs (`api`, `$`, prefs, `dLong`, `TIMEZONE`). Use your site's own `util.js` instead if it has them. |
| `assets/site/js/i18n.js`, `theme.js`, `sheet.js`, `still.js` | Copies from `team-site-design-system`. `sheet.js` holds the page behind the phone sheet and closes it on a pull down; `still.js`, in the page's `<head>`, keeps the page and the message list from springing at their ends. |
| `assets/site/css/chat.css` | Panel, sheet, list, composer, the selection bar, marks. Every measurement is in [references/design.md](references/design.md). |
| `assets/tools/test-chat.mjs` | 99 checks: the server against an in-memory D1 (Node 22.13+, `node:sqlite`) and the words of both languages; with the gate present, 5 more through it. |
| `assets/tools/test-chat-live.mjs` | 35 checks of the live line: who may open it, the Worker, what the API says to it, what happens when it fails, the page's side. |
| `assets/demo/index.html` | The chat on a sample chapter with an in-memory `/api/messages`. `?state=open`, `here`, `select`, `quote`. |

## Steps

1. Have `team-site-design-system` (tokens, components, `i18n.js`, `theme.js`, `still.js`) and `google-signin-team-gate`
   (the middleware puts `data.user.member` on every request and refuses cross-origin writes) in place, and the `DB`
   binding from `team-site-setup`.
2. Copy `assets/lib/chat.js`, `chat-live.js` → `lib/`, and `news.js` too unless the site has one already, `assets/functions/api/messages.js`, `chat-live.js` →
   `functions/api/`, and `assets/tools/*.mjs` → `tools/`. The `chat-live.js` files belong to the chat also when the site
   has no live line.
3. Copy `assets/site/js/chat.js`, `chat-strings.js`, `chat-util.js`, `chat-live.js` → `site/js/` (and `sheet.js`, unless
   the design system's copy is already there), and `assets/site/css/chat.css` → `site/css/`. Set `TIMEZONE` in
   `chat-util.js` (`{{TIMEZONE}}`). Link `chat.css` after the design-system CSS.
4. Add the chat button to the header, after the theme button (markup in `assets/demo/index.html` and in the design
   system's `header-right.html`):
   `<button class="icon-btn chat-btn" id="chat-btn" data-i18n-title="chat" data-i18n-aria="chat" aria-expanded="false" aria-controls="chat">`
   with the bubble SVG and `<i class="chat-dot" hidden></i>`.
5. Mark what can be commented on: any element with `data-chat-page="<stable key>"` and `data-chat-title="<words shown
   above the quote>"`. Keys the client knows how to link back to: `theory/<part>/<chapter>`, `log/<week>/<member>`,
   `refs`, `event/<id>`. A new kind needs a line in `hrefOf()` and `goTo()`.
6. In your app script: `const chat = createChat({ team, openEvent })`. `team.members` is `[{ id, name, colorId }]`
   (from `site/data/team.json`); `openEvent(date, id)` is optional and opens a calendar event (the calendar's event
   dialog calls `chat.commentOn(ev, quote)` for its own Comment button).
7. Run `node tools/test-chat.mjs` from the repo root. Open the site, post a message from two accounts, comment on a
   passage, reload, and check the underline comes back.
8. **Optional: the live line.** The chat is complete without it. Offer it when waiting a few seconds for an answer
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
- **One table, one change counter.** Every insert and delete takes `MAX(rev) + 1` in the same statement, so polling
  with `?since=rev` never misses or repeats a change. Deletes are soft (a marker row with its words cleared).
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
| `SEEN` | `chat.js` | `site_chat_seen` | localStorage key for the newest message seen |
| `WIDE` / `PHONE` | `chat.js` | 1100 / 760 px | panel beside the page / sheet from the bottom |
| `POLL_OPEN`, `POLL_SHUT`, `POLL_OFF` | `chat.js` | 4 s, 45 s, 5 min | polling while open, closed, and while the API is missing |
| `LINE_OPEN`, `LINE_SHUT` | `chat.js` | 60 s, 5 min | the same while the live line is up |
| `LIVE` | Pages binding, Durable Object, optional | – | the live line; without it the chat asks |
| `{{PAGES_PROJECT}}` | `tools/live/wrangler.toml` | – | the Worker's name is `{{PAGES_PROJECT}}-live` |
| `OLD`, `MANY` | `tools/live/worker.js` | 1 h, 20 | after how long a socket has to come in again; sockets of one member |
| `PATIENCE` | `lib/chat-live.js` | 2.5 s | how long the server waits for the line, after its answer |
| `MAX_TEXT`, `RECENT`, `SINCE_MAX`, `LIMITS` | `lib/chat.js` | 4000, 500, 1000, see file | message length, first load size, rows per poll, field cuts |
| `SKIP`, `BLOCK` | `chat.js` | see file | what is never quoted (math source, buttons, `[data-chat-skip]`), what counts as a block |

## Self-check before shipping

- [ ] `node tools/test-chat.mjs` passes, including the gate section.
- [ ] Signed out, `GET /api/messages` answers 401; a `DELETE` from another origin answers 403.
- [ ] Two members: each sees the other's message within 5 s with the panel open; the unread dot shows when closed.
- [ ] With the live line: `node tools/test-chat-live.mjs` → `✓ all 35 live line tests passed`; a message is on the other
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
