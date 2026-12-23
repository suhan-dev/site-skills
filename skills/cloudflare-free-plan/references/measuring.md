# What it costs, and how to know

Two kinds of numbers, never mixed: **calculated** ones say what a feature may cost before it is there, **measured** ones say
what the account used.

## Calculated: a busy day

`node tools/cost.mjs` for three members with two devices each, the site in view for four hours on each, 60 chat messages, 3
open polls, 40 ticks of each member in Catch up with 200 items read before:

| | requests | rows read | rows written |
|---|---|---|---|
| opening the site (10 times on each device, 45 files) | 2,700 (2.7 %) | 60 (0.0 %) | 0 |
| calendar | 1,500 (1.5 %) | 0 | 0 |
| polls | 1,440 (1.4 %) | 34,560 (0.7 %) | 15 (0.0 %) |
| chat, asking | 6,900 (6.9 %) | 14,040 (0.3 %) | 120 (0.1 %) |
| chat, with the live line | 636 (0.6 %) | 1,212 (0.0 %) | 120 (0.1 %) |
| catch up | 2,880 (2.9 %) | 142,320 (2.8 %) | 360 (0.4 %) |
| site guide (each member looks at 20 steps) | 120 (0.1 %) | 120 (0.0 %) | 60 (0.1 %) |
| notifications, the minute tick | 2,880 (2.9 %) | 33,984 (0.7 %) | 336 (0.3 %) |
| **all together, chat asking** | **18,420 (18.4 %)** | **225,084 (4.5 %)** | **891 (0.9 %)** |

For each member of the three that is about 6,100 requests, 75,000 rows read and 300 rows written.

Requests grow with the devices that have the site in view. Rows read grow with the square of the team, because everybody asks
about everybody: six members for eight hours are 59 % of the requests and 20 % of the rows read. For a team of more than six,
use the live line and look at Catch up again.

## Measured: one account with two sites

Read in the dashboard on a day in December 2026, about 14 hours after 00:00 UTC, all sites of the account together: **14.5 % of
the requests, 4.7 % of the rows read, 3.6 % of the rows written**. Two small teams had been building and testing all day, and old
texts were being uploaded in bulk, which is most of the written rows. It fits the calculation as a size, and is no proof of any
single line of it.

## Where to look

| Question | Where |
|---|---|
| What does one request cost? | locally: `METER=1` in `.dev.vars`, then the `Server-Timing` header of the answer (Network panel → Timing) |
| What did the database do? | dashboard → Storage & databases → D1 → the database → **Metrics**: rows read and written, for up to 31 days |
| Which query is the expensive one? | `npx wrangler d1 insights <database> --sort-type=sum --sort-by=reads --limit=5` (Cloudflare calls it experimental), or `--sort-by=writes` |
| How many requests did the site get? | Workers & Pages → the project → **Functions Metrics** |
| And the Workers? | Workers & Pages → the Worker → **Metrics** |

The limits are the account's: add up all databases and all projects. Look on the day after a new feature, and once a month.
Pages: [D1 metrics](https://developers.cloudflare.com/d1/observability/metrics-analytics/),
[Functions metrics](https://developers.cloudflare.com/pages/functions/metrics/) (both read on 2026-12-24).

A number that grows from week to week with the same people is a table that is scanned: it grows with its rows, not with the
team. Find it with `insights`.

## Near a limit

At **50 %** on an ordinary day, look for the feature. At **80 %** act on the same day, in this order:

1. **Requests:** is a page asking in the background, or in short steps? Is a tab open somewhere on a screen that nobody looks
   at? Then: the live line for the chat; longer intervals (60 s → 120 s is half); fewer files in an opening, `_routes.json` for
   libraries.
2. **Rows read:** `insights`, then the plan of the first query. An index, a small table beside the big one, or cleaning up less
   often.
3. **Rows written:** what is written again though nothing changed? What writes a row for each step instead of one for all?
   Uploads get a limit of their own for the day, well below the account's (20,000 rows on the site this comes from), and go on
   the next day, so that they never take the chat with them.
4. **Builds:** collect merges; `[CF-Pages-Skip]`.
5. **Tell the user** what is near, what you have done and what it changes for the team. Moving to the paid plan is their decision
   and their money: name it, with the page of prices, and do nothing about it yourself.

Used up already: everything starts again at 00:00 UTC. The site shows an error page until then (Fail closed). Nothing is lost
that waits in a browser; it is sent when the server answers again.
