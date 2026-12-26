# Server: storage, endpoints, the minute tick, team news and the alert rules

The logic is in `lib/push.js`, with `lib/notices.js`, `lib/lately.js`, `lib/logs.js` and `lib/push-test.js` beside it.
The Pages Functions in `functions/api/` are thin; the cron Worker only knocks.

```
phone app ──POST /api/push──► Pages Function ──► lib/push.js ──► D1 (DB), through lib/store.js
                                                     ▲   │
cron Worker (every minute) ──POST /api/push/tick ────┘   ├──► Google Calendar (read only)
  X-Push-Tick: <secret from the same D1>                 ├──► lib/due.js: what the team's own tools have to say
                                                         ├──► lib/notices.js: site/data/notices.json (env.ASSETS)
                                                         └──► Apple / Google / Mozilla / Microsoft push services
lib/news.js hands on, from the other skills' APIs:
  calendar: add ──notifyCreated()──────► lib/push.js (a new event right away)
  calendar: change ──notifyChanged()───► lib/push.js (five minutes after the first change)
  calendar: delete ──notifyChanged(was, null)─► lib/push.js (a cancelled event right away)
  polls, chat ──notifyMembers()────────► lib/push.js (right away); chat delete ──forgetMembers()
site/sw.js ──POST /api/push?got { n }──► when the notification was on the screen
```

## D1 tables (made on first use)

```sql
push_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)
  -- vapid (the key pair, JSON), tick_secret, baseline_at, sync_token, jwt:<push service origin> (a kept token)
push_subs (endpoint TEXT PRIMARY KEY, p256dh, auth, who DEFAULT '', notify_new, notify_before, created_at, updated_at,
           notify_team, notify_chat, lang DEFAULT 'en', notify_log, key_id, last_code, last_reason, last_at)
  -- one row per device; who = the member (from the sign-in session, not the page); lang = 'en' | 'ko';
  -- key_id = a short hash of the VAPID public key it was registered with; last_* = the push service's last answer
push_seen (event_id TEXT PRIMARY KEY, at INTEGER)
  -- every event id ever seen, so an event is "new" only once
push_jobs (kind, event_id, start_ms, endpoint, title, body, url, tag, attempts DEFAULT 0, next_at, expires_at,
           code, reason, done_at, PRIMARY KEY (kind, event_id, start_ms, endpoint))      -- and an index on next_at
  -- kind 'new' | 'rem' | 'chg' | 'team' | 'chat' | 'log' | 'notice'; next_at > 0 waiting or leased, 0 done (kept until
  -- expires_at, so never queued again); code and reason: the push service's answer to this message (no code: never sent,
  -- the reason says why, e.g. "not sent: switched off on this device")
push_gone (id TEXT PRIMARY KEY, who, kind, code, reason, at)
  -- a subscription that its push service called gone (404, 410): id = a hash of its address, never the address
push_tries (id TEXT PRIMARY KEY, who, at, step, error, detail, browser, app, auto, ms)
  -- each time a device turns notifications on: one row, brought up to date at each step (at most 40 an hour per member)
push_sent (n TEXT PRIMARY KEY, who, kind, event_id, sent_at, code, got_at, reason, service, opened_at)
  -- one row per push sent: when it left, the push service's code, when the device showed it (got_at), for a test when it was pressed
notice_sent (id TEXT PRIMARY KEY, at)               -- lib/notices.js: a notice queued once
notice_read (member, id, at, PRIMARY KEY (member, id))  -- a notice this member has seen, on any device
```

`lib/store.js` (skill [cloudflare-free-plan](../../cloudflare-free-plan/references/database.md)) makes them once per
isolate, in one round trip. The columns that came later (`notify_team`, `notify_chat`, `lang`, `notify_log`, `key_id`,
`last_*` on `push_subs`; `code`, `reason`, `done_at` on `push_jobs`) are added where they are missing, with their defaults,
so devices that were already saved keep what they had chosen (`lib/push.js:117`).

From the sign-in gate (`lib/auth.js`), used for the install sheet:

```sql
member_seen (member TEXT NOT NULL, what TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (member, what))
  -- what = 'app_ios' | 'app_android': the member has opened the installed app on such a phone
```

## Endpoints

| Request | Answer | Notes |
|---|---|---|
| `GET /api/push` | `{ ready, publicKey }` | `ready` false without the `DB` binding |
| `POST /api/push` `{ endpoint, keys, notifyNew?, notifyBefore?, notifyTeam?, notifyChat?, notifyLog?, lang?, who?, key?, old? }` | `{ registered, notifyNew, …, notifyLog }` | Saves the device and any settings given; what is left out stays as it is. `key`: the VAPID key it was made with. `old`: the address it replaces; its switches move over and it is forgotten. With Google sign-in `who` is the signed-in member, whatever the body says. A switch turned off also drops its waiting jobs. |
| `POST /api/push?read` `{ endpoint, keys, lang? }` | the same, and `keyed`, `gone` | Reads; keeps only a new language. `keyed`: the server knows its key (else the page tells it once). `gone`: its push service called it gone, so the page makes a new one. The `auth` key must match, so knowing an endpoint is not enough. |
| `POST /api/push?try` `{ try, step, error, detail, app, auto, ms }` | `{ kept }` | how far turning on got (`keepTry`); the detail is cut to 300 characters with addresses and tokens taken out |
| `POST /api/push?got` `{ n }` | `{ kept }` | from `sw.js`: delivery `n` is on the screen of this member's device |
| `GET /api/push?state` | `{ list, devices, gone, tries, sent }` | the admin member (`ADMIN`) only, anyone else `403`. Member ids, push services, codes and times; no address, no key |
| `DELETE /api/push` `{ endpoint }` | `{ deleted: true }` | forgets the device and its jobs |
| `POST /api/push/test` `{ send: list }` | the new state | the admin only. `list` is the `list` of the state that was shown: `409 changed` if the devices changed, `409 none`, `429 wait` within a minute of the last test |
| `POST /api/push/test` `{ opened: n }` | `{ ok }` | a test notification pressed on the member's own device (`?test=<n>` in its address) |
| `POST /api/push/tick` + `X-Push-Tick` | `{ now, sync, reminders, team, notices, delivery }` | only for the cron Worker; checked in constant time in the gate and again here. A part that failed is `syncError`, `reminderError`, `teamError` or `noticeError` instead |
| `GET /api/notices` | `{ notices: [{ id, title, body, url, until, read }], on: [member ids] }` | the member's current notices, newest first, and who has notifications on. The first call after a deploy sends a new notice (`sendNotices`) |
| `POST /api/notices` `{ read: [ids] }` | `{ read, notices }` | ids that are not the member's current notices are ignored |
| `GET /api/lately` | `{ items: [{ kind, at, title, id, start, end, startTime, endTime }], failed }` | see "Lately" |
| `GET /api/me` / `POST /api/me { seen: "app_ios" }` | `{ auth, member, seen: { app_ios, app_android, … } }` | the sign-in gate's; `app_ios` and `app_android` are in its `ONCE` list |

Every API needs the sign-in session (the gate), JSON only (`415` otherwise), same-origin writes. Errors are JSON
`{ error, message }`; without `DB` the write endpoints answer `503 push-off`.

## The minute tick

Each tick, in order (`tick()` in `lib/push.js`):

1. **Prune:** with the sign-in gate, delete devices whose member is no longer on `ALLOWED_EMAILS`.
2. **New events:** list Google Calendar changes with the stored `syncToken` (all pages). The very first tick has no
   token: it lists everything, marks it all as seen, stores `baseline_at`, and sends nothing. Later ticks:
   - skip cancelled events and single dates of a series (`recurringEventId`): a recurring series counts once;
   - an event seen for the first time (`push_seen` insert succeeded) and created at most 12 hours ago is new;
   - more than 3 new at once → one "New events: N events added · from …" job instead (e.g. a schedule imported at once);
   - one job per device with "New events" on, except the device whose member is the event's author;
   - a `410` from Google (the sync token expired) → list everything again; `push_seen` still knows the old events.
3. **Reminders:** list single events from now to now + 31 minutes. Timed events only (no all-day). An event starting
   **24 to 30.5 minutes** from now gets one job per device with "30 minutes before" on, keyed by (event, start, device).
   The same reminder is never queued twice, and a moved event (a new start) gets a new one. Whose event it is comes from
   `memberOf()`, as the calendar shows it (the owner, else the colour): a member's own event reminds that member alone, the
   team's or an official one everybody.
4. **Team news:** `dueNews()` in `lib/due.js` asks each tool of the team what has come due (see "Team news"). One job per
   device with that kind's switch on.
5. **Notices:** a current notice that has not been sent gets one job per device of its members (see "Team notices").
6. **Deliver** up to 60 due jobs (`deliver()`):
   - take a **lease** first (`next_at = now + 90 s`, only if `next_at` is unchanged): two ticks never send the same job;
   - drop it (done, no code, the reason kept) if the switch was turned off, a change is about an event that is over, or a
     reminder's event has started, moved (its start in this tick's list differs) or is gone;
   - write a `push_sent` row with a new number `n`, then send with urgency `high` and a TTL (see "The push services");
   - `2xx` → done; `404`/`410` → the device is forgotten, `push_gone` keeps that it was; `400`/`413` → done (never works);
     `401`/`403` → one more try with a new token;
   - otherwise retry after 1, 2, 4 minutes, at most 4 tries, and never a reminder after its start.
7. **Clean up, once an hour** (at the full hour): jobs past `expires_at` (new: 2 days; reminders: 1 hour after
   the start; team news: when it expires, at most 28 days), jobs of forgotten devices, and `push_gone`, `push_tries` and
   `push_sent` rows older than 60 days. These read whole tables, and a tick runs 1,440 times a day: done every minute, a few
   thousand rows would use up D1's free rows of the day, for every site of the account (`lib/push.js:745`). `push_seen`
   keeps every event id (a few bytes each), so an old event never counts as new again.

When Google does not answer, steps 2 and 3 are left out of this minute. No reminder is sent then either, because its
start could not be checked. Without the calendar's variables the tick does the rest.

## Events changed on the site

`notifyCreated(env, googleEvent)` (called by the calendar's `addEvent()`) runs steps 1, 2 and 6 for that one event right
away; the tick then sees it as already seen.

`notifyChanged(env, was, is, by)` (called by the calendar's `PATCH` and `DELETE`, with the event before and after as Google
gives it) follows the switch "New events":

- A new title, day, time or **place** counts (`TOLD`, `lib/push.js:476`). A new note or colour tells nobody, and neither
  does an event that is over.
- A change waits five minutes (`HOLD`) from the first one, so several in a row are one notification with the last state
  ("Event changed"), and at the latest until ten minutes before the start (`SOON`). The minute tick sends it. Its text says
  when the event ends too (`15:00–16:00`).
- `is = null` is a deletion: `notifyCancelled()` tells it at once ("Event cancelled") and drops what waited about it. Only
  while it is still to come: a timed event that has not started, an all-day event whose day is not over. Its tap opens the
  day, because the event is gone.
- Whoever changed it last hears nothing, also not of what somebody else had changed just before.
- Changes made in Google Calendar itself are not told (Lately shows them).

What the tick costs a day is in [cloudflare-free-plan](../../cloudflare-free-plan/references/measuring.md): 2,880
requests (the Worker's and the site's) and about 34,000 rows read, calculated for three members.

## Team news

What the team's own tools have to say: a poll that waits for an answer, a reminder of it, a chat message, a weekly log
still empty. Both ways in take the same item:

| Field | Meaning |
|---|---|
| `key` | what it is, e.g. `poll:new:12`. A device gets an item with the same key once |
| `kind` | `"team"` when it is left out, `"chat"` or `"log"`: the switch that it follows |
| `to` | the member ids it is for, or `null` for everyone |
| `by` | the member who caused it, and who hears nothing; `""` when nobody did |
| `title`, `body` | a text, or `{ en, ko }`. Cut at 70 and 140 characters |
| `tag` | a newer notification with the same tag takes the place of the older one on the device; the key when it is left out. All chat messages have one tag |
| `url` | where a tap leads: a path of this site (`/?poll=12#calendar`). An item with another address is dropped |
| `expires` | epoch ms. An item that is over is not queued, and the push service gives it up at that time. Left out: 28 days |

- **At once:** `notifyMembers(env, item)` from `lib/news.js`, in an API call, after the answer
  (`waitUntil(notifyMembers(…))`). It never throws.
- **Taken back:** `forgetMembers(env, key)` deletes what still waits of that key (kinds team, chat, log). team-chat calls it
  when a message is deleted. What a phone already shows stays there.
- **When it has come due:** a line in `TOOLS` of `lib/due.js`. The tick asks each tool every minute,
  `async (env, now) => [item, …]`:

  ```js
  import { memberIds } from "./site.js";
  import * as polls from "./polls.js";
  import { logReminders } from "./logs.js";
  const TOOLS = { polls: async (env, now) => polls.reminders(await polls.open(env, now), await memberIds(env), now), logs: logReminders };
  ```

  A tool only reads, stays cheap on an ordinary minute, and may give the same item again as long as it is true: the key
  makes it one notification. A tool that throws is left out of this minute with a line in the log; the others still go
  out.

## The weekly log

`lib/logs.js` reads `/data/records.json` of weekly-research-log through `env.ASSETS`. From `LOG_HOUR` (21:00) on the last
day of a week (`week.end`) to its midnight, in the team's zone, each member whose log of that week is still empty gets one
item of kind `"log"`: "Week N log", "Your log for this week is still empty. The week closes at midnight." Its key is
`log:<week folder>`, so it comes once per device and week; it expires at that midnight, so a phone that was off does not
get it the next morning. "Empty" is the same rule as `isBlank()` in weekly-research-log's `site/js/md.js`: only the
template's headings, empty bullets, `Label:` lines, empty tables, comments and quotes. Keep the two the same.

## Team notices

A short message from the team to the members' devices ("please read this"), pushed once. The list is
`site/data/notices.json`, served as `/data/notices.json` and read through `env.ASSETS`:

```json
[{ "id": "2027-01-11-reading", "title": "Reading for this week", "body": "Please read the note on the Records tab.",
   "url": "/#records", "until": "2027-01-18", "to": ["alex"] }]
```

| Field | Rule |
|---|---|
| `id` | letters, digits, `-` and `_`, at most 64. A sent id is never sent again, so a new notice needs a new id |
| `title`, `body` | at most 60 and 180 characters, one line each. A lock screen is public: no names or numbers that shouldn't be seen |
| `url` | a path of this site (`/…`); a tap opens it, with `?notice=<id>` added so that it counts as read |
| `until` | the last day (the team's zone) on which it is sent and kept in the bell |
| `to` | optional member ids from `team.json`; without it, every member |

- A notice goes out with the deploy that adds it: within a minute by the tick, or at once from the first page that asks
  `GET /api/notices` (`sendNotices`). Whoever may merge to `main` decides what is sent.
- It goes to every device of its members that exists then, once (`notice_sent`), with no switch: a device with
  notifications on gets it. A device that subscribes later sees it in the bell only.
- The bell lists the current ones with a dot until the member has opened the bell or the notification, on any device
  (`notice_read`).
- `node tools/check-notices.mjs site` checks the file before a deploy: every rule above, each id once, members that exist.
  A broken entry is never sent; the check says so before the deploy does.

## Lately

`GET /api/lately` (`lib/lately.js`) answers what happened in the last seven days, newest first, at most 12 lines. Nothing
is stored for it:

- **Events:** one Google Calendar list with `updatedMin` = seven days ago and `showDeleted`, read to its last page, asking
  only for ids, names, times and the made and changed times (no places, notes or addresses). One line per event with the
  last thing that happened to it: `new` (changed less than 10 minutes after it was made), `changed`, `cancelled`. A
  cancelled date of a series says only which date it was; it takes the series' name. A cancelled event and a series lead
  to their day, the others open the event.
- **Polls:** group-poll's table, `ts` newer than seven days, with `day_from` and `day_to`. No polls table on the site counts
  as no polls.
- `failed: true` when a source gave no answer: what the other said is there, and the page says that something is missing.
  A calendar that is not connected (a local preview) is no failure.

`lib/push.js` keeps its jobs for two or three days only, for devices with notifications on, and knows nothing of what was
changed in Google Calendar itself. Google Calendar remembers all of it, whoever did it and wherever.

## The device's language

`push_subs.lang` is what the page's EN | KO button says on that device. `push.js` sends it with the subscription, at each
opening (`?read`) and once when it changes. The text is made for each device when the job is queued; a job that waits
keeps its words. Texts: `WORDS` and `dayText()` in `lib/push.js`; examples in [design.md](design.md#the-notifications).
Notices and chat messages are sent as they were written.

## The push services

- **One token per push service** (`authFor`, `lib/push.js:146`). The VAPID JWT for each push service origin is kept in
  `push_meta` as `jwt:<origin>` and used for 11 of its 12 hours. Apple asks not to make a new one more than once an hour. A
  `401` or `403` drops the kept one, and the job is tried once more with a new token.
- **Urgency `high` for every kind.** An iPhone in Low Power Mode, or an Android phone at rest, may hold back a "normal" one
  for a long time.
- **TTL:** a reminder until the event starts; everything else until it expires (a change: when the event is over; the
  weekly log: that midnight), at least 60 seconds, at most a day.
- **Answers:** `sendPush()` returns `{ status, reason }`; `reasonOf()` keeps the push service's reason without addresses
  or tokens. The last answer is kept with the device (`last_code`, `last_reason`, `last_at`) and with the message
  (`push_jobs.code`, `reason`, `done_at`), so a refusal and a success can be told apart afterwards.
- **Gone:** `404`/`410` deletes the device and what waited for it, and `push_gone` keeps a hash of its address. The page's
  next `?read` gets `gone: true` and makes a new subscription by itself.
- **A device's key:** each device is saved with a short hash of the VAPID key it was made with (`key_id`). A device made
  with an older key is shown as such in the admin's view, and the page makes a new subscription when the keys differ.

## Tries, arrivals and the admin's view

- **Tries:** the page reports each step of turning on (`ask`, `worker`, `subscribe`, `save`, `on`) with the error's name, a
  short detail, the browser (`browserOf()`: Safari, Chrome, Samsung Internet, …), whether it was the installed app, whether
  it was asked for, and how long it took. One row per try, brought up to date; at most 40 a member an hour.
- **Arrivals:** each push carries `n`; `sw.js` sends it back with `?got` once the notification is on the screen.
  `push_sent.got_at` then says how long the push took. Only the device's own member can say so, once.
- **`GET /api/push?state`** (`pushState`): the devices (member, push service, registered, last answer, older key), the
  members whose device fell out (`push_gone`), the last 100 tries and the last 100 pushes. For the admin member only.

## The test notification

`lib/push-test.js`, `POST /api/push/test`. The admin member sees the devices first (from `?state`); nothing is sent until
**Send**. The server sends only to the list that was shown (`list`, a hash of the devices): if a device came or went
meanwhile it answers `409 changed`, and the window shows the new list. It goes out within the request, never queued, the
same way as the real ones (urgency high, a day to live), in each device's language. One `push_sent` row per device
(kind `test`), so the window can show the push service's answer, when the phone showed it and when it was pressed
(`?test=<n>` in its address, told by `push.js`). At most one test a minute.

## The secret header

The tick secret is 32 random bytes (base64url) in `push_meta`. Whichever side needs it first makes it with
`INSERT OR IGNORE` and both read the same row, so nobody copies it by hand. The cron Worker sends it as
`X-Push-Tick`; the gate's `MACHINE` entry and `tick.js` compare it in constant time and only for `POST`.

## What is never stored or sent

No email address, no event place, notes or guests, no member names in notification text. A tool that writes team news
keeps to the same rule: `lib/push.js` sends its words as they are. The one exception is the chat: who wrote it and the
first words are what a chat notification is for, and it has a switch of its own. `push_subs.who` is a member id (`alex`),
not an address. The tries, `push_gone` and the admin's view hold member ids, push service names, codes and times: no
address, no key. The VAPID private key, the kept tokens and the tick secret never leave D1.
