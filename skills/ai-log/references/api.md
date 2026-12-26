# Endpoints, tables and what a day costs

Server files: `assets/lib/conversations.js` (all storage), `assets/lib/upload-gate.js`, `assets/functions/api/*.js`. They
use `store.js` and `api.js` of `cloudflare-free-plan` (`memberApi`, `refuse`, `json`): who asks comes from the session,
a body is at most 64 KB, errors say nothing about the database. `PUT /api/conversations` reads `request.text()` itself,
because a conversation is longer than 64 KB.

## Endpoints

| Method and address | Who | What |
|---|---|---|
| `GET /api/conversations` | signed in | `{ items, n, rev, me, pins }`: every list entry, the newest first; `?since=REV` only those changed since (with 5 s of overlap, for two servers' clocks) |
| `GET /api/conversations?member=M&id=ID` | signed in | the entry and its last 150 messages, each with its key `k`, and `more`; `&before=K` the 150 before that key; `&after=REV` every row written after that |
| `PUT /api/conversations` | signed in | adds or replaces the member's own conversation (body: `site-ai-log/1`); `keep` on the last part names all its rows, the others go |
| `DELETE /api/conversations?id=ID` | signed in, owner | deletes it and leaves a `{"gone":1}` mark |
| `PUT /api/pins?conv=M/ID`, `DELETE …` | signed in | pin, unpin → `{ pins }` in pin order |
| `GET /api/ailog-key` | signed in | the member's keys: `{ id, name, scope, made, used }`, never the key |
| `POST /api/ailog-key` | signed in | `{ name, kinds }` → `{ key }`, the only time it leaves the server; 409 at 5 keys |
| `DELETE /api/ailog-key?id=ID` | signed in | the key stops at once |
| `POST /api/ailog` | upload key | adds and corrects messages of the key's member → `{ item: { id, count }, changed }`. Never reads, never deletes |

A member named in a body is never read: the owner is the session's member, or the key's.

### Refusals

The same words in the page, the scripts and the guides (`WHY` in `lib/conversations.js`):

| Status | Code | Says |
|---|---|---|
| 400 | `json`, `format`, `id`, `messages` | not a conversation file, no usable id, a message not readable |
| 401 | `key` / `auth` | no valid upload key; signed out |
| 403 | `thread` | a project thread that is not on the list of `sources.js` (for a member who has a list) |
| 409 | `full` | 500 conversations for this member |
| 410 | `gone` | the member deleted this conversation on the site |
| 413 | `size` | more than 1,000,000 characters in one request |
| 429 | `limit` | the automatic uploads of today used their 20,000 rows; again after 00:00 UTC |

## Tables

Made on first use (`store.js`), in the database bound as `DB`:

| Table | Key | Holds |
|---|---|---|
| `ai_conversations` | `member, id` | the list entry as JSON (`item`), and `saved` (ms) for `?since` |
| `ai_messages` | `member, id, k` (WITHOUT ROWID) | one row per message: `k` = ISO time to the ms + `~` + a short tag, `rev` = when written, `body` = the message as JSON |
| `upload_keys` | `hash` | SHA-256 of a key, `member`, `scope`, `name`, `made`, `used` |
| `ai_pins` | `member, conv` (WITHOUT ROWID) | a member's pins, `at` = when pinned |
| `ai_usage` | `day` | rows written by automatic uploads on a UTC day |

Why a message row key is its time and a tag: the key order is the reading order, so a page of messages is one range
read on the primary key; and the same message sent twice lands on the same row, so a retry costs nothing. A message
whose body did not change is not written again (`ON CONFLICT … WHERE body <> excluded.body`).

Why the list entry is one JSON column: the list is read whole on every look, and one row per conversation is the
cheapest read there is. The message count, the first and last time are worked out when a conversation is saved, not
when it is read.

## Limits in the code

| Name | Value | Why |
|---|---|---|
| `PAGE` | 150 messages | an answer stays far below the CPU limit; the reader rarely goes further back |
| `MAX_TEXT` | 400,000 characters a message | a D1 row holds 2 MB; the rest is cut and the message says so |
| `MAX_CHARS` | 1,000,000 characters a request | senders cut into 40 messages or 100,000 characters (`posts()`) |
| `MAX_ITEMS` | 500 conversations a member | the list is read whole |
| `DAY_ROWS` | 20,000 rows a day by upload keys | a fifth of the free plan's 100,000 writes, for the whole site |
| `MAX_KEYS`, `MAX_PINS` | 5, 50 a member | |
| `EVERY` (page) | 60 s | how often an open tab asks what changed |

## What a day costs on the free plan

The free plan's daily limits are for the whole account: 100,000 requests to functions, 5,000,000 rows read, 100,000
rows written, 10 ms of CPU a request ([cloudflare-free-plan](../../cloudflare-free-plan/SKILL.md),
`references/limits.md`). **Over a daily limit the whole database stops until 00:00 UTC**, the team chat and
notifications included. That is why automatic uploads stop by themselves at `DAY_ROWS` and go on the next day, while a
member adding conversations by hand on the site is not counted against it.

The source site's estimate for one day, made from its code on 2026-12-22, with 30 conversations of 300 messages, 500
new messages in 300 uploads, and three people with the tab open for 8 hours each:

| | Limit | Estimate |
|---|---|---|
| D1 rows written | 100,000 a day | 1,100 (1.1 %) |
| D1 rows read | 5,000,000 a day | 143,100 (2.9 %) |
| Requests to functions | 100,000 a day | 1,740 (1.7 %) |
| CPU time per request | 10 ms | below 1 ms for 40 messages (measured on a server, not on Cloudflare) |

Where the reads come from: the look once a minute reads every list entry and the member's pins (about 31 rows for 30
conversations), 1,440 times in a day; an upload reads the conversation's entry and counts its rows (about 300 for a
long one) to set the count, first and last time. The writes are one row per new message and two per upload (the entry
and the day's count).

What makes it cheaper or dearer:

- Rows read grow with **conversations × looks**. Hundreds of conversations and a tab left open all day on several
  devices is the case to count again. The look asks nothing while the tab is hidden or another tab of the site is open.
- An upload of a very long conversation reads all its rows once (the count). Splitting a conversation that runs for
  weeks into several keeps that small.
- `used` on a key is written at most once an hour, not per upload.

`cloudflare-free-plan/assets/tools/cost.mjs` has a line per feature. Add this one with your team's numbers before you ship
(its rule: a feature that costs more than 5 % of anything is thought through again):

```js
// in TEAM: conversations, uploads of the day, new messages of the day, rows of the conversation that an upload counts
talks: 30, uploads: 300, news: 500, long: 300,
// in FEATURES
"AI log": (t) => ({ requests: t.inView * 60 + t.uploads, read: t.inView * 60 * (t.talks + 1) + t.uploads * t.long, written: t.news + 2 * t.uploads }),
```

With 24 hours in view it gives the requests and the writes of the table, and 134,640 rows read: it leaves out the few rows
of the key and the day's count that an upload also reads.

Not measured here: this skill was not run on Cloudflare itself. Measure a real day with `METER=1`
(`cloudflare-free-plan/references/measuring.md`).
