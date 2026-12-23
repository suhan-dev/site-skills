# Team chat: API, storage, polling, the live line and anchors

## Endpoints

Everything goes through `functions/_middleware.js` (`google-signin-team-gate`) first: no session → 401, a write from
another origin → 403. The endpoints then read the member from `data.user.member`.

| Request | Answer |
|---|---|
| `GET /api/messages` | `{ messages: [Msg], rev, me, live? }`: the newest 500 messages that are not deleted, oldest first |
| `GET /api/messages?since=REV` | `{ messages: [Msg \| Gone], rev, me, live? }`: every row with `rev > REV`, by rev, 1,000 at most |
| `POST /api/messages` `{ text, page?, title?, anchor?, quote?, prefix?, suffix? }` | `201 { message: Msg, rev }` |
| `DELETE /api/messages?id=ID` | `{ deleted: ID, rev }`; only the author |
| `GET /api/chat-live` with `Upgrade: websocket` | `101`, the page's live line (see "The live line") |

```
Msg  = { id, rev, ts, member, text, page, title, anchor, quote, prefix, suffix }
Gone = { id, rev, deleted: true }
rev  = the highest rev in the table (0 when empty). A since answer cut at 1,000 rows gives the last row's rev instead,
       so the next poll goes on from there and skips nothing.
me   = the signed-in member
live = true when the server has a live line; left out otherwise. The page opens /api/chat-live only then
```

Errors are `{ error, message }`:

| Status | `error` | When |
|---|---|---|
| 400 | `json` | the body isn't a JSON object |
| 400 | `text` | text missing, empty after trimming and removing control characters, or over 4,000 characters |
| 401 | `auth` | no signed-in member (the client reloads into the sign-in page) |
| 403 | `owner` | deleting someone else's message |
| 404 | `none` | no such message, already deleted, or a bad id |
| 405 | `method` | anything but GET, POST, DELETE (with `Allow`) |
| 500 | `server` | D1 failed (logged with `console.warn`) |
| 503 | `db` | no `DB` binding (the client shows "Chat isn't connected yet" and polls every 5 minutes) |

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
| `member`, `ts`, `id`, `rev` | Set by the server; values in the body are ignored |

Non-string values become `""`. No field is ever `NULL`.

## Table

```sql
CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT, rev INTEGER NOT NULL, ts INTEGER NOT NULL, member TEXT NOT NULL,
  text TEXT NOT NULL, page TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', anchor TEXT NOT NULL DEFAULT '',
  quote TEXT NOT NULL DEFAULT '', prefix TEXT NOT NULL DEFAULT '', suffix TEXT NOT NULL DEFAULT '',
  deleted INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS chat_messages_rev ON chat_messages (rev);
```

Made on the first request of each isolate (and again after a failure). There is no email column.

## rev and polling

- `rev` is one counter for the whole table. An insert sets `rev = (SELECT COALESCE(MAX(rev),0)+1 FROM chat_messages)`
  in the same statement; a delete sets the row's `rev` the same way, `deleted = 1`, and clears `text`, `quote`,
  `prefix`, `suffix`, `title`. D1 runs one write at a time, so no two changes share a rev.
- A row appears once in a `since` answer, at its newest rev: a message posted and then deleted comes back as `Gone`.
- The client keeps the highest `rev` it has seen and polls `?since=rev`: every 4 s while the chat is open, 45 s while
  closed, 5 min while the API is missing, and at once when the tab becomes visible again. While the live line is up it
  asks every 60 s and every 5 min instead. It never polls a hidden tab.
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
