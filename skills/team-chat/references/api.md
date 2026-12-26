# Team chat: API, storage, polling, the live line and anchors

## Endpoints

Everything goes through `functions/_middleware.js` (`google-signin-team-gate`) first: no session → 401, a write from
another origin → 403. The endpoints then read the member from `data.user.member`.

| Request | Answer |
|---|---|
| `GET /api/messages` | `{ messages: [Msg], rev, me, read?, live? }`: the newest 500 messages that are not deleted, oldest first |
| `GET /api/messages?since=REV` | `{ messages: [Msg \| Gone], rev, me, read?, live? }`: every row with `rev > REV`, by rev, 1,000 at most |
| `POST /api/messages` `{ text, page?, title?, anchor?, quote?, prefix?, suffix?, cid?, re? }` | `201 { message: Msg, rev }`; the others hear of it after the answer (`lib/news.js`). The same `cid` from the same member again: `200` with the message as it was stored the first time, and nobody hears of it twice |
| `POST /api/messages?read=ID` | `{ read: N }`: the member has read up to this id, on whichever device. N only rises, and never past the last message |
| `PATCH /api/messages?id=ID` `{ text }` | `{ message: Msg, rev }`: new words; only the author. No notification. The same words change nothing |
| `DELETE /api/messages?id=ID` | `{ deleted: ID, rev }`; only the author. A notification of it that has not gone out yet does not go (`forgetMembers`) |
| `GET /api/chat-live` with `Upgrade: websocket` | `101`, the page's live line (see "The live line") |

```
Msg  = { id, rev, ts, member, text, page, title, anchor, quote, prefix, suffix, cid?, edited?, re? }
       cid: the sending page's own name for it · edited: when its words were changed (ms) · re: { id, member, text } of
       the message it answers, its first 160 characters (member and text "" when that one was deleted)
Gone = { id, rev, deleted: true }
rev  = the highest rev in the table (0 when empty). A since answer cut at 1,000 rows gives the last row's rev instead,
       so the next poll goes on from there and skips nothing.
me   = the signed-in member
read = how far this member has read, once a page has said it (POST ?read=); left out before
live = true when the server has a live line; left out otherwise. The page opens /api/chat-live only then
```

Errors are `{ error, message }`:

| Status | `error` | When |
|---|---|---|
| 400 | `json` | the body isn't a JSON object |
| 400 | `text` | text missing, empty after trimming and removing control characters, or over 4,000 characters (POST and PATCH) |
| 400 | `read` | `?read=` without a number |
| 401 | `auth` | no signed-in member (the client reloads into the sign-in page) |
| 403 | `owner` | editing or deleting someone else's message |
| 404 | `none` | no such message, already deleted, or a bad id |
| 405 | `method` | anything but GET, POST, PATCH, DELETE (with `Allow`) |
| 500 | `server` | D1 failed (logged with `console.warn`) |
| 503 | `db` | no `DB` binding (the client shows "Chat isn't connected yet" and polls every 5 minutes; so too for a 404) |

Any other failure, and no answer at all, is "No connection. Trying again." on the page: it looks again after 5, 10 and
30 s, then every 30 s while the chat is open and every 5 minutes while it is closed, and at once when the browser says
it is online again. A request that takes more than 20 s is given up.

Answers are `application/json` with `Cache-Control: no-store`.

## Fields

| Field | Rule |
|---|---|
| `text` | Trimmed, control characters removed (new lines and tabs stay), 1–4,000 code points |
| `page` | The `data-chat-page` key, cut to 200 |
| `title` | The words above the quote, cut to 300 |
| `anchor` | The id of the heading the passage is under (or an event's date), cut to 200 |
| `quote` | The selected words, white space made single, cut to 2,000 |
| `prefix` | Up to 40 characters before the quote (stored up to 80, keeping the end) |
| `suffix` | Up to 40 characters after it (stored up to 80, keeping the start) |
| `cid` | The page's own name for the message, `^[A-Za-z0-9_-]{8,40}$`; anything else is left out. The same member's same `cid` among the last 500 ids is the same message |
| `re` | The id of the message this one answers, a whole number > 0. One that is deleted or was never there makes a plain message. Its words are not copied: they are read with the row (`told`), so they follow an edit and are gone after a delete |
| `member`, `ts`, `id`, `rev`, `edited` | Set by the server; values in the body are ignored |

Non-string values become `""`. No field is ever `NULL`.

## Table

```sql
CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT, rev INTEGER NOT NULL, ts INTEGER NOT NULL, member TEXT NOT NULL,
  text TEXT NOT NULL, page TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', anchor TEXT NOT NULL DEFAULT '',
  quote TEXT NOT NULL DEFAULT '', prefix TEXT NOT NULL DEFAULT '', suffix TEXT NOT NULL DEFAULT '',
  deleted INTEGER NOT NULL DEFAULT 0,
  cid TEXT NOT NULL DEFAULT '', edited INTEGER NOT NULL DEFAULT 0, re INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS chat_messages_rev ON chat_messages (rev);
CREATE TABLE IF NOT EXISTS chat_read (member TEXT PRIMARY KEY, upto INTEGER NOT NULL);
```

Made on the first request of each isolate (and again after a failure). A table from before without `cid`, `edited`
and `re` gets them then (`PRAGMA table_info`, then `ALTER TABLE … ADD COLUMN`; "duplicate column" from another isolate
that was a moment earlier is fine). Its messages come as they were. There is no email column.

## rev and polling

- `rev` is one counter for the whole table. An insert sets `rev = (SELECT COALESCE(MAX(rev),0)+1 FROM chat_messages)`
  in the same statement; an edit sets the row's `rev` the same way with the new `text` and `edited`; a delete too,
  with `deleted = 1`, and clears `text`, `quote`, `prefix`, `suffix`, `title` and `re`. D1 runs one write at a time, so
  no two changes share a rev.
- The insert is `INSERT … SELECT … WHERE NOT EXISTS (the same member's same cid among the last 500 ids)`, one statement,
  so a message sent twice at the same moment is still stored once.
- A row appears once in a `since` answer, at its newest rev: a message posted and then deleted comes back as `Gone`.
- The client keeps the highest `rev` it has seen and polls `?since=rev`: every 4 s while the chat is open, 45 s while
  closed, 5 min while the API is missing, and at once when the tab becomes visible again, when the browser is back
  online, and when the service worker of `ios-webapp-push` says a notification for a new message came (`site:chat`).
  While the live line is up it asks every 60 s and every 5 min instead. It never polls a hidden tab. The times are in
  `nextLook()` of `site/js/chat-rules.js`.
- One request at a time. A question asked meanwhile is asked again when the answer is there.
- The client remembers which ids were deleted, so an answer from before the deletion does not bring a message back.
- A `since` past the end (the table was reset) returns no rows and the real `rev`.

## The live line

Optional. One Durable Object (`Live`, in a Worker of its own) holds a WebSocket for every open page and hands each
change to all of them. It is bound to the Pages project as `LIVE` and has no address of its own.

```
POST /api/messages ─► D1 ─► answer 201 ─► (waitUntil) tell() ─► Live ─► every open page
page ─► GET /api/chat-live ─► the gate ─► openLine() ─► Live
```

**Opening** (`functions/api/chat-live.js`):

| Status | `error` | When |
|---|---|---|
| 101 | – | the socket is open. It belongs to the signed-in member, whatever the page says |
| 401 | `auth` | no signed-in member |
| 403 | `origin` | the `Origin` is missing or another site's |
| 426 | `upgrade` | not a WebSocket |
| 503 | `live` | no binding `LIVE`, or the Worker did not answer |

**What is sent.** The server sends one kind of message, the change as the API gives it:

```
{ "chat": { "messages": [Msg | Gone], "rev": REV } }
```

The page sends only `ping` and gets `pong`, which Cloudflare answers without waking the object. Anything else a page
says is dropped: messages are written through `POST /api/messages`.

**What the page does with it** (`chat.js`). Changes are numbered without gaps. When the number is the next one, the
change is put in and nothing is asked. When a number is missing, the page asks `?since=rev`. It also asks each time the
line comes up, for what happened while it was not.

**Keeping it alive** (`site/js/chat-live.js`):

| When | Then |
|---|---|
| every 25 s | a ping. No answer for 10 s (3 s for a page that was just brought back): the line counts as dead |
| opening takes more than 8 s | given up, tried again |
| the line breaks | again after 1 s, 2 s, 4 s … at most a minute, each time a little different, so that not all pages come back together after a deploy |
| a phone goes to the background | the line is let go, and opened again on return |
| the socket is older than an hour | after the next message the Worker closes it with code 4001, and the page opens a new one at once, through the sign-in |
| a member has more than 20 sockets | the oldest go |

**When it fails.** `tell()` never throws and gives up after 2.5 s; the message is stored and answered before. One line
in the log. The pages go on asking as if there were no line.

**What it costs.** The object keeps nothing in memory and hibernates: while nobody writes it costs nothing. It stores
nothing; its SQLite class is only the kind that the free plan has. The numbers are in
[cloudflare-free-plan](../../cloudflare-free-plan/references/traffic.md#the-live-line).

## What a page keeps

| Key (localStorage) | What |
|---|---|
| `site_chat_seen` | Read up to this message id in this browser |
| `site_chat_also` | Ids after it that were read in This page while older ones were not |
| `site_chat_who` | The member those two belong to; another member starts again |
| `site_unsent` | `{ m: member, out: [{ cid, ts, body, re?, late?, no? }], text, pending, answer }`: what is not stored yet, and the half-written message with its passage or answer |

How far a member has read is also told to the server (`POST ?read=`), at most every 20 s and when the page goes away,
and every list brings it back: a page takes the server's number when it is higher.

`site_unsent` belongs to one member. Another member signing in on the same browser never sees it, and it is dropped
then. When a session ends by itself, the sign-in page of `google-signin-team-gate` keeps it, so the member finds it
after signing in again; **Sign out** clears it (the chat empties it on the click, and the gate's page removes it after
a sign-out). Messages in it go out one after the other, in the order they were written, each with its `cid`, so a
message whose answer got lost is stored once. A message the server refused (400, 403, 413) waits for Try again.

## How a quote finds its place again

1. The client turns the comment root (`[data-chat-page]`) into one string: text nodes in order, runs of white space made
   single, a space between blocks, skipping `SKIP` (KaTeX's hidden source, buttons, inputs, `[data-chat-skip]`). It
   keeps, for each character, the text node and offset it came from.
2. On Comment, the selection becomes `quote` plus 40 characters on each side (`prefix`, `suffix`), and the nearest heading
   above it gives `anchor` (its id) and the second half of `title`.
3. To mark it, every occurrence of `quote` in the string is scored by how many characters of `prefix` (from its end) and
   `suffix` (from its start) match around it. The best one wins.
4. The characters are wrapped in `<mark class="cm-mark" data-id>`, one per text node; math is not split.
5. A `MutationObserver` re-marks when another script draws new content (a tab, chapter or week). Each root remembers
   which comment ids it has marked, so nothing is redrawn needlessly.

If the quoted words are gone, nothing is marked and the comment stays in the chat. Quotes never depend on DOM paths or
character offsets, so edits elsewhere on the page don't break them.

## Links back

`hrefOf()` turns a comment into a URL that works from anywhere, with `c=<id>` to scroll to it:

| `page` | URL |
|---|---|
| `theory/<part>/<chapter>` | `/theory/<part>/<chapter>?c=<id>` (the reader page) |
| `log/<week>/<member>` | `/?c=<id>#records/<week>/<member>` |
| `refs` | `/?c=<id>#refs` |
| `event/<id>` | `/?event=<id>&date=<anchor>#calendar` |

On the same page, `goTo()` switches tab first and scrolls without a reload. `?c=` is removed from the address after use.
A key with one more part (`theory/<part>/<chapter>/ko`, the Korean sections of a root with `data-chat-mixed`) opens the
same place. A link in a message to one of the site's own tabs (`/`, and on phones `/theory/…`) opens in the same window
through the same functions.

A notification of `ios-webapp-push` opens `/?chat=<id>`; the page calls `chat.show(id)`: a comment on a passage shows
the passage, with the chat beside it on wide screens; a plain message, a deleted one or a passage that is gone opens
the chat at the message and flashes it.
