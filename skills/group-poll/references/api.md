# The endpoint, the tables, the cost

`functions/api/polls.js` stands on `memberApi` (`cloudflare-free-plan`): only signed-in members, a body of at most 64 KB, no
answer kept in a cache. The member always comes from the session; a `member` in a body is ignored.

| Request | Answer | Refused with |
|---|---|---|
| `GET /api/polls` | `{ polls, me }`: those that nobody has ended, the oldest first | |
| `GET /api/polls?id=7` | `{ poll, me }`, also after its end | 404 `none` |
| `POST /api/polls` `{ title, from, to }` | 201 `{ poll }` | 400 `title` `date` `order` `past` `long` |
| `PATCH ?id=7` `{ slots: "0110…" }` or `{ slots: "none" }` | `{ poll }`: my marks, all of them, or "no time works for me" | 400 `slots`, 409 `done` |
| `PATCH ?id=7` `{ pick: { day, t0, t1 } }` | `{ poll, event }`: the time is on the calendar and the poll goes on. No `event` when that very time was there already | 400 `pick`, 409 `busy` `done`, 502 `google-…` |
| `PATCH ?id=7` `{ done: true, timed? }` | `{ poll }`: ended for everybody; `timed`: with the time that is on the calendar | |
| `PATCH ?id=7` `{ done: false }` | `{ poll }`: open again, with everything that was in it | |
| `DELETE ?id=7` | `{ deleted: 7 }` | 403 `owner`, 404 `none` |

```
Poll = { id, ts, member, title, from, to,        days as YYYY-MM-DD
         t0, t1, step,                            minutes after midnight in the team's zone: 540, 1440, 30
         done, timed, pick: null | { day, t0, t1, event },
         votes: { alex: "000111…" } }             one 0 or 1 per half hour, day after day
```

"No time works" is the word `none` in place of the zeros and ones, so it can never come from a grid that was only emptied. It counts as answered: no
reminder, and "everyone has answered" can come. A string of zeros is no answer: it takes the row away, and the member is asked again. A member who is
missing in `votes` has not answered. A row of zeros that an earlier version of this skill stored stays what it was, an answer without a time; nobody is made
to say `none` who did not press it.

## Tables

```sql
CREATE TABLE polls (id INTEGER PRIMARY KEY AUTOINCREMENT, ts, member, title, day_from, day_to, t0, t1,
  done INTEGER DEFAULT 0,      -- 0 open, 1 ended with the time that is on the calendar, 2 ended without one
  claim INTEGER DEFAULT 0,     -- when somebody began to add a time
  pick_day, pick_t0, pick_t1, event_id);
CREATE INDEX polls_open ON polls (day_to) WHERE done = 0;
CREATE TABLE poll_votes (poll_id, member, ts, slots, PRIMARY KEY (poll_id, member)) WITHOUT ROWID;
```

They are made on first use (`store()`). The partial index holds the open polls only, so the question of every page reads those and
their answers, however many old polls there are; the test looks at the query plan.

**Adding a time** is claim → event → put:

1. `UPDATE polls SET claim = now WHERE id = ? AND done = 0 AND claim < now - 60 s`. One of two members gets `changes = 1`; the
   other hears `busy`.
2. The event is made through `addEvent` of the calendar, with the poll's title and the owner `team`. When Google refuses, the claim is let go and its error
   goes to the page.
3. The time and the event's id are kept in the poll. The same time again looks for that event first and makes none.

A claim older than a minute had failed (the isolate died between the steps) and counts for nothing.

## What it costs

Calculated, for three members with two devices each and four hours in view, three open polls: 1,440 requests (1.4 % of the free
day), 34,560 rows read (0.7 %), 15 written. While a window is open it asks every 8 s, 450 times an hour. The
minute tick of the notifications reads the open polls once more, about 12 rows. `node tools/cost.mjs polls=…` (cloudflare-free-plan) says it for another team.

## Notifications

`lib/polls.js` only makes the items; `notifyMembers(env, item)` (`lib/news.js`) hands them to `ios-webapp-push`, or to nobody.

| When | To | Key |
|---|---|---|
| a new poll | everybody but the member who asked | `poll:new:<id>` |
| the last missing answer came | the member who asked, unless it was their own | `poll:all:<id>` |
| one reminder | each member without an answer | `poll:remind:<id>:<member>` |

`{ key, to, by, title: { en, ko }, body: { en, ko }, url, expires }`. A key is sent once, whoever asks for it again. `expires` is the end of
the poll's last day, so a phone that was off for a week hears nothing old. The address is `/?poll=<id>#calendar`; a poll that has ended with a time opens its event instead.

## Hooks into the calendar

| From `shared-google-calendar` | For |
|---|---|
| `addEvent(env, body, member, later)`, `hasEvent(env, id)` (`functions/api/events/index.js`) | one place that makes events, with its notifications |
| `createCalendar({ polls: () => polls })` | the calendar asks `polls.lines()` for the first lines of Upcoming |
| `eventsOn(day)` | the bars of what is on the calendar already |
| `onCalendar(day, id)`, `added(event)` | whether the event is still there; showing a new one at once |
| `focus(day, id)` | opening the event of a poll that has ended |
