# Server: storage, endpoints, the minute tick, team news and the alert rules

All logic is in `lib/push.js`. The Pages Functions in `functions/api/push/` are thin; the cron Worker only knocks.

```
iPhone app ──POST /api/push──► Pages Function ──► lib/push.js ──► D1 (DB), through lib/store.js
                                                     ▲   │
cron Worker (every minute) ──POST /api/push/tick ────┘   ├──► Google Calendar (read only)
  X-Push-Tick: <secret from the same D1>                 ├──► lib/due.js: what the team's own tools have to say
                                                         └──► Apple / Google push services
lib/news.js hands on, from the other skills' APIs:
  calendar: add ──notifyCreated()──────► lib/push.js (a new event right away)
  calendar: change, delete ──notifyChanged()──► lib/push.js (a change after five minutes, a deleted event right away)
  polls, chat ──notifyMembers()────────► lib/push.js (right away)
```

## D1 tables (made on first use)

```sql
push_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)
  -- vapid (the key pair, JSON), tick_secret, baseline_at, sync_token
push_subs (endpoint TEXT PRIMARY KEY, p256dh TEXT, auth TEXT, who TEXT DEFAULT '',
           notify_new INTEGER DEFAULT 1, notify_before INTEGER DEFAULT 1, created_at INTEGER, updated_at INTEGER,
           notify_team INTEGER DEFAULT 1, notify_chat INTEGER DEFAULT 1, lang TEXT DEFAULT 'en')
  -- one row per device; who = the member (from the sign-in session, not the page); lang = 'en' | 'ko'
push_seen (event_id TEXT PRIMARY KEY, at INTEGER)
  -- every event id ever seen, so an event is "new" only once
push_jobs (kind TEXT, event_id TEXT, start_ms INTEGER, endpoint TEXT, title TEXT, body TEXT, url TEXT, tag TEXT,
           attempts INTEGER DEFAULT 0, next_at INTEGER, expires_at INTEGER,
           PRIMARY KEY (kind, event_id, start_ms, endpoint))      -- and an index on next_at
  -- kind 'new' | 'rem' | 'chg' (then start_ms is when it is due) | 'team' | 'chat' (then event_id holds the key of the news, start_ms 0);
  -- next_at > 0 waiting or leased, 0 done (kept until expires_at, so never queued again)
```

`lib/store.js` (skill [cloudflare-free-plan](../../cloudflare-free-plan/references/database.md)) makes them once per
isolate, in one round trip. `notify_team`, `notify_chat` and `lang` came later: it adds them where they are missing, with their
defaults, so devices that were already saved stay with what they had chosen.

From the sign-in gate (`lib/auth.js`), used for the install pop-up:

```sql
member_seen (member TEXT NOT NULL, what TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (member, what))
```

## Endpoints

| Request | Answer | Notes |
|---|---|---|
| `GET /api/push` | `{ ready, publicKey }` | `ready` false without the `DB` binding |
| `POST /api/push` `{ endpoint, keys, notifyNew?, notifyBefore?, notifyTeam?, notifyChat?, lang?, who? }` | `{ registered, notifyNew, notifyBefore, notifyTeam, notifyChat }` | saves the device and any settings given; what is left out stays as it is. `lang` is `en` or `ko`. With Google sign-in `who` is the signed-in member, whatever the body says. A switch turned off also drops its waiting jobs. |
| `POST /api/push?read` `{ endpoint, keys }` | same | reads only; the `auth` key must match, so knowing an endpoint is not enough |
| `DELETE /api/push` `{ endpoint }` | `{ deleted: true }` | forgets the device and its jobs |
| `POST /api/push/tick` + `X-Push-Tick` | `{ now, sync, reminders, team, delivery }` | only for the cron Worker; checked in constant time in the gate and again here. A part that failed is `syncError`, `reminderError` or `teamError` instead |
| `GET /api/me` / `POST /api/me { seen: "install" }` | `{ auth, member, seen: { install, … } }` | the sign-in gate's; "install" must be in its `ONCE` list |

Every API needs the sign-in session (the gate), JSON only (`415` otherwise), same-origin writes. Errors are JSON
`{ error, message }`; without `DB` the write endpoints answer `503 push-off`.

## The minute tick

Each tick, in order:

1. **Prune:** with the sign-in gate, delete devices whose member is no longer on `ALLOWED_EMAILS`.
2. **New events:** list Google Calendar changes with the stored `syncToken` (all pages). The very first tick has no
   token: it lists everything, marks it all as seen, stores `baseline_at`, and sends nothing. Later ticks:
   - skip cancelled events and single dates of a series (`recurringEventId`): a recurring series counts once;
   - an event seen for the first time (`push_seen` insert succeeded) and created at most 12 hours ago is new;
   - more than 3 new at once → one "New events: N events added · from …" job instead (e.g. the official schedule, which
     the calendar puts in all at once);
   - one job per device with "New events" on, except the device whose member is the event's author;
   - a `410` from Google (the sync token expired) → list everything again; `push_seen` still knows the old events.
3. **Reminders:** list single events from now to now + 31 minutes. Timed events only (no all-day). An event starting
   **24 to 30.5 minutes** from now gets one job per device with "30 minutes before" on, keyed by
   (event, start, device): the same reminder is never queued twice, and a moved event (a new start) gets a new one.
4. **Team news:** `dueNews()` in `lib/due.js` asks each tool of the team what has come due (see "Team news"). One job per
   device with that kind's switch on.
5. **Deliver** up to 60 due jobs:
   - take a **lease** first (`next_at = now + 90 s`, only if `next_at` is unchanged): two ticks never send the same job;
   - drop it (mark done) if the switch was turned off, or for a reminder if the event has started, moved (its start in
     this tick's list differs) or is gone;
   - send; `2xx` → done; `404`/`410` → forget the device; `400`/`403`/`413` → done (never works);
   - otherwise retry after 1, 2, 4 minutes, at most 4 tries, and never a reminder after its start.
6. **Clean up, once an hour** (at the full hour): jobs past `expires_at` (new: 2 days; reminders: 1 hour after the
   start; team news: when it expires, at most 28 days) and jobs of forgotten devices. Both read the whole table, and a
   tick runs 1,440 times a day: done every minute, a few thousand rows would use up D1's free rows of the day, for every
   site of the account. `push_seen` keeps every event id (a few bytes each), so an old event never counts as new again.

When Google does not answer, steps 2 and 3 are left out of this minute. No reminder is sent then either, because its
start could not be checked. Without the calendar's variables the tick does the rest.

`notifyCreated(env, googleEvent)` (called by the calendar's `addEvent()`) runs steps 1, 2 and 5 for that one event right
away; the tick then sees it as already seen.

`notifyChanged(env, was, is, by)` (called by the calendar's `PATCH` and `DELETE`, with the event before and after as Google
gives it) follows the switch "New events":

- Only a new title, day or time counts. A new place or note tells nobody, and neither does an event that is over.
- A change waits five minutes from the first one, so several in a row are one notification with the last state
  ("Event changed"), and at the latest until ten minutes before the start. The minute tick sends it.
- A deleted event is told at once ("Event cancelled"), and what waited about it is dropped.
- Whoever changed it last hears nothing, also not of what somebody else had changed just before.
- Changes made in Google Calendar itself are not told.

What the tick costs a day is in [cloudflare-free-plan](../../cloudflare-free-plan/references/measuring.md): 2,880
requests (the Worker's and the site's) and about 34,000 rows read, calculated for three members.

## Team news

What the team's own tools have to say: a poll that waits for an answer, a reminder of it, a chat message. Both ways in
take the same item:

| Field | Meaning |
|---|---|
| `key` | what it is, e.g. `poll:new:12`. A device gets an item with the same key once |
| `kind` | `"team"` when it is left out, or `"chat"`: the switch that it follows |
| `to` | the member ids it is for, or `null` for everyone |
| `by` | the member who caused it, and who hears nothing; `""` when nobody did |
| `title`, `body` | a text, or `{ en, ko }`. Cut at 70 and 140 characters |
| `tag` | a newer notification with the same tag takes the place of the older one on the device; the key when it is left out. All chat messages have one tag |
| `url` | where a tap leads: a path of this site (`/?poll=12#calendar`). An item with another address is dropped |
| `expires` | epoch ms. An item that is over is not queued, and the push service gives it up at that time. Left out: 28 days |

- **At once:** `notifyMembers(env, item)` from `lib/news.js`, in an API call, after the answer
  (`waitUntil(notifyMembers(…))`). It never throws.
- **When it has come due:** a line in `TOOLS` of `lib/due.js`. The tick asks each tool every minute,
  `async (env, now) => [item, …]`:

  ```js
  import { memberIds } from "./site.js";
  import * as polls from "./polls.js";
  const TOOLS = { polls: async (env, now) => polls.reminders(await polls.open(env, now), await memberIds(env), now) };
  ```

  A tool only reads, stays cheap on an ordinary minute, and may give the same item again as long as it is true: the key
  makes it one notification. A tool that throws is left out of this minute with a line in the log; the others still go
  out.

## The device's language

`push_subs.lang` is what the page's EN | KO button says on that device. `push.js` sends it with the subscription and
again each time it changes. The text is made for each device when the job is queued; a job that waits keeps its words.
Texts: `WORDS` and `whenText()` in `lib/push.js`; examples in [design.md](design.md#the-notifications).

## The secret header

The tick secret is 32 random bytes (base64url) in `push_meta`. Whichever side needs it first makes it with
`INSERT OR IGNORE` and both read the same row, so nobody copies it by hand. The cron Worker sends it as
`X-Push-Tick`; the gate's `MACHINE` entry and `tick.js` compare it in constant time and only for `POST`.

## What is never stored or sent

No email address, no event place, notes or guests, no member names in notification text. A tool that writes team news
keeps to the same rule: `lib/push.js` sends its words as they are. The one exception is the chat: who wrote it and the
first words are what a chat notification is for, and it has a switch of its own. `push_subs.who` is a member id (`alex`), not an
address. The VAPID private key and the tick secret never leave D1.
