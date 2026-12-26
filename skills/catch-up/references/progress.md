# Progress: how a tick gets from one screen to all the others

Three files: `assets/site/js/ticks.js` (the browser), `assets/functions/api/catchup.js` (the endpoint),
`assets/lib/catchup.js` (D1). `assets/tools/test-catchup.mjs` runs all of them together, with made-up devices, clocks
and connections.

## In the browser

| Key in `localStorage` | Holds |
|---|---|
| `site_ticks_<member>` | everything about ticks, one object: `read` (everybody's rows, as the server last said), `q` (the queue: what the server does not have yet), `since` (the number of that answer), `issued` (when that answer had been asked for), `own` (one's own number in it), `asked` (when it came), `skew` (the server's clock less this one), `places` (where everybody is), `at` and `moved` (one's own place, and that the server does not have it yet) |
| `catchup_place:<member>` | the item or section in the guide, whether the guide is open, the order that was chosen (`order`), the row it was opened in (`row`), the line in its text, in the items that were left for a section, and in the last six other texts |
| `catchup_seen:<member>` | which items the list has shown, for New |

A row is `[ms, version]`; version 0 means: not read after all. `PREFIX` in `catchup-dot.js` is the word before the member. The names of all three keys
stand there, because the header reads them before the rest of Catch up is loaded.

A tick goes into the queue and shows at once. The queue is sent

1. 2 s after the last tick, everything together (200 changes in one body at most, the rest 2 s later),
2. at once when the page is hidden or closed (`visibilitychange`, `pagehide`), with `keepalive`, so that the request
   outlives the page; a browser without it sends a beacon,
3. after a failure again after 5 s, 30 s and 5 min, then at the next tick, return to the page, `online` or opening, or
   when the question below gets an answer again.

An entry leaves the queue only when the server has answered, and only if it has not been changed again in the
meantime. All windows of one browser share the queue and the last answer, so they also share the question.

| `ticks.status()` | Means | The page says |
|---|---|---|
| `""` | the server has everything, or it is on its way | nothing |
| `"here"` | the last attempt failed, there is no connection, or somebody else is signed in now | beside the table: Saved on this device only. In the guide: Saved on this device. It will be sent to the server later. |
| `"none"` | the same, and the browser's storage takes nothing (full, or blocked) | Not saved yet. Keep this page open. |

## The question

While Catch up (list, text or guide) is in view, the page asks every 30 s: `GET /api/catchup?since=N`, N being the
`since` of the last answer. Also when it comes back to the front; a browser tells that by up to three events, `focus`,
`pageshow` and `visibilitychange`, which make one question. A server that does not answer is asked less often than one
that does: after 5 s, after 30 s, then every 5 min, and at once when the browser says that the connection is back. Out of
view nothing is asked.

The answer holds `places`, where everybody is, `at`, everybody's own number, and `read`, **all rows of the members who
changed something after N**, and of nobody else. An answer to a tick is the same, without one's own rows unless another
device had changed them.

**Two answers can overtake each other**, above all with two windows of one browser. The browser remembers when it had asked
for the newest answer it has taken. An answer that was asked for earlier and knows less is left aside, or it would put back
what somebody had ticked in between. (After a minute that no longer holds: a clock that was set back must not shut the page
off from the server.)

## A database that was put back

Somebody restores the database to yesterday, or empties it. The ticks of today are in no table any more, but each of them
is still in the browser it was made in. So the browsers fill it again, and nobody has to do anything:

| What the browser sees | What it does |
|---|---|
| the answer's number is lower than the one the question carried | the server sends everybody's rows, and they count as they are. One's own ticks that are not among them go into the queue again |
| its own number (`at[me]`) is lower than it was, though the answer's number is not: another member has ticked since, and the time is past the old number again | it asks once more, for everything, and then does the same |
| an answer to a tick that holds all of one's own rows, and some are missing (the table had none of this member) | those that are missing go into the queue again |

Each browser brings back its own member only. Nobody can send another member's ticks, so what a member had read comes back
when that member next opens the site.

## Times and numbers

- `progress.at`: when the member made the change, on the server's clock. **The later change of an item stays**, whatever
  the order in which they arrive.
- `progress_last.at`: a number that grows with every change of a member, across all members (the time, or one more than
  the highest there is). This is what `?since=` compares with. It moves only when one of the changes is new to the table. A tick made offline at 9:00 that arrives at 11:00 gets a
  number of 11:00, so a page that has asked at 10:00 still gets it.

The clock of a phone or laptop can be wrong. Every answer carries the server's time; the page keeps the difference and
adds it to the time of each tick. A difference under 2 s is only the way of the answer and counts as none. A tick is
always later than what its page showed, and never later than the moment it arrives. Until a browser has had its first
answer, its own clock is taken as it is.

A tick that is taken back stays as a row with `done = 0`. Without it an older tick from another device would bring it
back.

A body may arrive twice: after an answer that got lost, or when a page is hidden while another request is on its way.
The second one writes nothing, and it does not move the member's number either, or every open page would read that
member's rows again for nothing.

## The place

`[item, word, ms]`: the item or the section in the guide, and one word with the row and the heading over the line that is being read,
`<row>|<heading>`: `*|What a run is`. The heading is kept by its English words in both languages. The row is `""` for Essentials, `*` for Everything, or the id of the topic, the papers or
the part of How to read it was opened in. The place goes along with the next ticks, or when the page is left. The browser keeps the line itself; another
device knows the heading and opens the text there. The later place counts, and a text that is open beside the guide is
never taken away: the other device's place is taken over on the list.

**The order goes along with the place.** A device that takes the place over has the same order chosen then. A row of a topic leaves the choice as it is. A word without
a `|` was written before there were two orders; it, a row that is gone and an order that nobody knows change nothing here, and the item goes on where it stands. Neither the server
nor its table knows about orders.

## Where the button leads

`resume()` in `catchup-data.js`, for the reader and for "Reading next" in the table:

1. Nothing was begun, or the item that was left is read: the first open one of the order chosen.
2. A stage **before** the one that was left has got something new since: there first, because the later stages build on it. The day of an item
   (`added`) has no hour and no time zone, so it counts until it is over everywhere (noon UTC of the next day).
3. Else the place that was left, also in a topic, also an optional section.
4. It was left in Everything, and Essentials is chosen now: a section stands for its item, and an item off the path for nothing.

`nextOpen()`, after **Read, next** and **Skip**: the next open one of the row, and when the row is through, the first that was skipped. After a section that was opened
by hand while its item was not read, the item. `null` when nothing is left.

## Tables

```sql
progress      (member, item, done, at, rev)             PRIMARY KEY (member, item) WITHOUT ROWID
progress_last (member, at, place, placed)               PRIMARY KEY (member) WITHOUT ROWID
```

Both are made on first use (`store.js` of `cloudflare-free-plan`). `place` is a JSON list, the item and the word above.

A site that has kept its ticks in another table takes them over once, in the D1 console, right after the new page was
opened for the first time (that makes the tables):

```sql
INSERT OR IGNORE INTO progress (member, item, done, at, rev) SELECT member, step, 1, ts, 1 FROM old_table;
INSERT OR IGNORE INTO progress_last (member, at) SELECT member, max(ts) FROM old_table GROUP BY member;
```

## Which items there are

The build writes `data/catchup-ids.json`, every id that can be ticked today: the items, their sections (`<item>--<section>`), the papers and the places of "How to
read". The server takes no
other name, so the table can't fill up with anything else. An item that is refused leaves the browser's queue for good;
otherwise it would be sent for ever. Retired ids are not in the list, because nobody can open them any more. While the
list can't be read the server refuses nothing for good: it answers 503, and the ticks wait.

## The dot, before the rest is loaded

A site that loads a tab's code when the tab is opened has the book icon on every page all the same. `catchup-dot.js` answers what the header needs, without the
other files and without the list:

| | |
|---|---|
| `catchupNew(member)` | is there something New or Updated that this member has not been shown? From `data/catchup-new.json` (id, version and day of what can be marked at all) and from what the browser keeps. No answer: `false` |
| `catchupBusy(member)` | does the guide stand beside a text here, or do ticks wait to be sent? Then load Catch up at once and call `start()` |
| `ticksWait(member)` | the second half of that alone |

A tick that was made on another device is not known before Catch up has asked the server. Until then the dot may stand for something that was read
there; `start()` corrects it.

## What a day costs

**These numbers are calculated, not measured on Cloudflare.** The test plays a day through on SQLite and counts rows the way
D1 bills them, from the query plans.

M members, D devices each, H hours in view on each of them, K ticks by each member a day, N items a member has read
already.

| All members together, a day | Formula | M = 3, D = 2, H = 4, K = 40, N = 200 |
|---|---|---|
| Requests | 120 · D · H · M | 2,880 |
| Rows read by the question | 120 · D · H · M² | 8,640 |
| Rows read by the sender | K · M · (2M + 8) | 1,680 |
| Rows read by the other pages, which get all rows of the member | K · M · (D · M − 1) · N | 132,000 (N grows to 240 on that day) |
| Rows written | 3 · K · M (the tick; the member's row for the number and for the place) | 360 |
| **Of the free limits** | requests of 100,000 · rows read of 5,000,000 · rows written of 100,000 | **2.9 % · 2.8 % · 0.4 %** |

Played through: 2,880 requests, 142,182 rows read, 359 written.

The free limits are those of one Cloudflare account and are shared by all its sites. Rows read grow with the square of
the team and with what has been read: on such a busy day four members with 200 read items each need 5 % of them, six
members 12 %, three members with 400 each 5 %. Whoever is past that keeps the number of the change in `progress` as
well, with an index, and sends only the rows after N; it costs one more written row for each tick.

What keeps it small: the question reads `progress_last` alone, one row for each member, and never the table of ticks
when nothing has changed. And a page keeps the last state in the browser, so that opening the site is a question too,
not a read of everything.

Everything of one body goes through a few statements (`json_each`), whatever its length: a Worker on the free plan may
run 50 queries for one request, and this takes ten at most.

## The endpoint

| Request | Answer |
|---|---|
| `GET /api/catchup`, `GET /api/catchup?since=N` | `{ me, now, since, read: { member: { item: [ms, rev] } }, at: { member: number }, places: { member: [item, word, ms] } }` |
| `POST /api/catchup` with `{ member, since, ticks: [[item, ms, rev]], place: [item, word, ms] }`, one of the two may be missing | the same, and `got: { item: [ms, rev] }`, what the table now holds for these items, and `refused: [item]` |
| no signed-in member | 401 `auth` |
| `member` in the body is not the signed-in member | 409 `member`: the ticks stay in the browser for their owner |
| no change at all, or more than 200 | 400 `ticks` |
| no JSON | 400 `json` |
| more than 64 KB | 413 `size` |
| the list of items can't be read | 503 `list` |

An unknown id, a time or a version that makes no sense is refused by itself, and the rest of the body is kept: refusing
the whole body would keep the good entries waiting in that browser for ever.
