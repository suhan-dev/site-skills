# Tables and indexes

One database for one site, bound as `DB`. Each feature has its own module in `lib/`, with its tables at the top and every
query in it; `functions/api/` holds no SQL.

## Tables that make themselves

```js
const db = store([
  "CREATE TABLE IF NOT EXISTS polls (id INTEGER PRIMARY KEY AUTOINCREMENT, …)",
  "CREATE INDEX IF NOT EXISTS polls_open ON polls (day_to) WHERE done = 0",
], [["polls", "place", "TEXT NOT NULL DEFAULT ''"]]);
```

Nobody opens the dashboard for a new table, and a preview or a local run has them by itself. A column that comes later stands in
the second list with a default, never in the CREATE TABLE, because the table is there already and `IF NOT EXISTS` would leave
it out silently. Columns are never renamed and never dropped: the deploy before must still work while the new one goes out.

## Reads: a question that is repeated

It is asked thousands of times a day. Its price is the number of rows it looks at, so it is written backwards, from the
answer:

| Question | Table | Read |
|---|---|---|
| What is new in the chat since change N? | a number `rev` that grows with every change, also with a deletion; index on `rev` | the new rows, and one for the highest number |
| Has anybody ticked something since N? | one row for each member in a small table beside the big one (`progress_last`) | the members, never the ticks |
| Which polls are open? | a **partial index**: `… ON polls (day_to) WHERE done = 0` | the open ones, however many old ones there are |
| Which jobs are due? | index on `next_at`; done jobs have `next_at = 0` | the due ones |
| Who is this (every request)? | the session by the hash of its token, the primary key; kept for a minute in the isolate | one row, or none |

What they have in common: a table that grows is only touched through a key.

- **`SELECT count(*)`, `max(ts)` without an index, `LIKE '%…'`, `ORDER BY` on a column without an index, `NOT IN (SELECT …)`** look at
  the whole table. Fine once a day, not once a minute.
- **`LIMIT 50` saves nothing** when the rows first have to be sorted. With an index in that order it reads 50.
- **`EXPLAIN QUERY PLAN SELECT …`** says it: `SEARCH … USING INDEX` or `PRIMARY KEY` is good, `SCAN` reads everything. Put the
  check into the feature's test: `group-poll` and `catch-up` do.

## Keys

- **`(member, item)` as the primary key, `WITHOUT ROWID`**, for what a member has or has done. The table is its own index: a
  change writes one row and not two.
- **`INTEGER PRIMARY KEY`** for things in a row (messages, polls).
- **One row for one answer.** The free half hours of a member in a poll of two weeks are one string of 420 characters in one
  row, not 420 rows. What is always read and written together belongs together.
- **An index costs a row with each write** and is worth it when the question it answers is asked more often than the table
  is written. On a team site that is nearly always so for the one repeated question, and nearly never for a second index.

## Writes

- **Everything of one body in one statement**, whatever its length:

  ```sql
  INSERT INTO progress (member, item, done, at, rev)
  SELECT ?1, json_extract(value, '$[0]'), … FROM json_each(?2) WHERE true
  ON CONFLICT (member, item) DO UPDATE SET … WHERE excluded.at > progress.at
  ```

  A request may run 50 queries, a statement may bind 100 values. `json_each` needs one of each.
- **`WHERE` after `DO UPDATE`** keeps a repeated or late body from writing: the later change stays, the same one again costs
  nothing. So the page may send until it has an answer.
- **`batch([…])` is one round trip and one transaction.** What belongs together (the row, and the number that says something
  changed) goes in one batch, or a reader comes between them.
- **Two people at once:** claim with an UPDATE and look at `meta.changes`. `UPDATE polls SET claim = ? WHERE id = ? AND claim < ?` lets
  one of them through.
- **Never trust the member in a body.** It comes from the session. A body may say whose browser it was, so that somebody
  else's changes are refused and not stored under a new name.
- **Deleting:** a list that others keep a copy of needs a mark (`deleted = 1` with a new number, the words emptied), or they never
  hear of it. Everything else is deleted for good.
- **Old rows go once an hour or once a day** in the cron's tick (`if (minute % 60 === 0)`).

## What is no table

| Thing | Where |
|---|---|
| members, colours, papers, chapters, logs | files in the repository → `data/*.json` by the build |
| events | Google Calendar, the only store of them |
| what one browser remembers (the open tab, a draft, the last answer for a fast start) | `localStorage`, forgotten on sign-out |
| pictures and uploads | the repository, or an object store |
| secrets | variables of type Secret; keys that the site makes for itself (push) may live in D1 |

## Backups

Time Travel goes back 7 days on the free plan: `npx wrangler d1 time-travel restore <database> --timestamp=…`. Before a change
that touches rows, export once: `npx wrangler d1 export <database> --remote --output=backup.sql`, and keep the file out of the
repository.
