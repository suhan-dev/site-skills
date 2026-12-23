# Limits of the free plan

Read in Cloudflare's documentation on **2026-12-24**. "Updated" is the date that the page itself gave on that day. Limits
change: open the page again before you rely on a number, and write the new date here.

All daily limits start again at **00:00 UTC** (09:00 in Seoul) and hold for the **account**, so for all its sites together.

## What a team site meets

| What | Free | Page (updated) |
|---|---|---|
| Requests to Functions and Workers | 100,000 a day | [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) (2026-12-22) |
| CPU time of one request | 10 ms | same |
| Subrequests of one request | 50 to the outside, 1,000 to Cloudflare's own services | same |
| Cron triggers | 5 in the account | same |
| D1: rows read | 5,000,000 a day | [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) (2026-10-30) |
| D1: rows written | 100,000 a day | same |
| D1: storage | 5 GB in all, 500 MB for one database, 10 databases | [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) (2026-11-30) |
| D1: queries in one request | 50 | same |
| D1: one statement | 100 KB of SQL, 100 bound values, 30 s; a row or a value of 2 MB | same |
| D1: going back in time (Time Travel) | 7 days | same |
| Durable Objects: requests | 100,000 a day, counted apart from the ones above | [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) (2026-12-11) |
| Durable Objects: duration | 13,000 GB-s a day | same |
| KV | 100,000 reads, 1,000 writes, 1,000 deletes, 1,000 lists a day | [KV pricing](https://developers.cloudflare.com/kv/platform/pricing/) (2026-11-24) |
| Pages: builds | 500 a month, one at a time, 20 minutes each | [Pages limits](https://developers.cloudflare.com/pages/platform/limits/) (2026-11-28) |
| Pages: files | 20,000 for a site, 25 MiB each | same |

## What counts

- **A request** is one call of a Function or a Worker. A static file is free and unlimited, but
  [only if no Function runs for it](https://developers.cloudflare.com/pages/functions/pricing/) (2026-12-03). Behind a sign-in
  gate `functions/_middleware.js` runs for every path, so **every script, style and picture of an opening is a request**.
  Paths under `exclude` in [`_routes.json`](https://developers.cloudflare.com/pages/functions/routing/) (2026-12-06) run no
  Function and count nothing; they are also open to everybody.
- **A subrequest** (from a Function to Google, D1 or a Durable Object) is not a request.
- **A row read** is a row the query looked at, not one that it gave back. Reading a table of 5,000 rows to find one counts
  5,000. An index makes it one or two.
- **A row written** is each row that an INSERT, UPDATE or DELETE changed, and one more for each index that holds a column of
  it. An `INSERT OR IGNORE` or an `ON CONFLICT … WHERE` that changes nothing writes nothing.
- **`CREATE TABLE IF NOT EXISTS`** may count a few rows. Once per isolate that is nothing; with every request it is not.
- **A WebSocket** is one request when it opens. What a page then sends to a Durable Object counts as one request for 20
  messages; what the object sends to the page counts nothing. A sleeping object
  ([hibernation](https://developers.cloudflare.com/durable-objects/best-practices/websockets/), 2026-12-18) costs no duration.
- **A cron trigger** runs a Worker: one request each time. Every minute is 1,440 a day, and as many again when the Worker
  then calls the site.
- **A deploy** is a build, also of a preview branch. A commit message that begins with `[CF-Pages-Skip]` (or `[CI Skip]`)
  [builds nothing](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/) (2026-12-22).

## What stops

| Used up | Then |
|---|---|
| Requests of the day | the Functions do not run. With **Fail closed** the site shows an error page; with **Fail open** its files are served without them, **so without the sign-in** (Settings → Runtime; the page names authentication as the reason to fail closed) |
| Rows read or written of the day | every query of the account's databases answers with an error, reads too, until 00:00 UTC |
| Storage | nothing can be inserted until something is deleted |
| Durable Object requests | the live line fails; the chat goes on by asking |
| Builds of the month | no deploy until the next month; the site stays as it is |

Cloudflare does not write a bill on the free plan: things stop. That is why the calculation comes first.
