---
name: cloudflare-free-plan
description: Keep a small team site within Cloudflare's free plan - D1 tables and indexes, batching, polling or a live line, caching, deploys, the cost of each feature a day, how to measure, what to do near a limit. Use before adding anything that stores data or asks the server again and again.
---

# Inside Cloudflare's free plan

The site runs on Cloudflare Pages with Functions, one D1 database, and at most two small Workers beside it (a cron and a
live line). All of that is free up to daily limits that hold for **the whole account, all its sites together**. This
skill holds the few shared files that every feature with a database stands on, the rules that keep a feature cheap, and a
calculator that says what a day costs before the feature is built.

Two numbers decide nearly everything: **100,000 requests a day**, and **100,000 rows written a day**. When the second one
is used up, every database of the account stops until 00:00 UTC, the team chat and the sign-in of the other sites too.

## When to use / when not to

- Use when a site gets its first table, and again before every feature that stores something or asks the server again
  and again: a poll, progress, a chat, presence, a counter.
- Use when a bill or an error says that a limit is near, to find out which feature it is.
- Not for a public site with many visitors. The rules hold, the numbers do not: a paid plan is the answer there.
- Not for files (pictures, videos, uploads). They do not belong in D1; put them into the repository or an object store.

## What you get

| Path in `assets/` | What it is |
|---|---|
| `lib/store.js` | `store([CREATE TABLE …], [[table, column, type]])`: tables and added columns that make themselves on first use, once per isolate, in one round trip |
| `lib/api.js` | `memberApi({ GET, POST, … })`: the frame around an API: who asks, which row, a body of at most 64 KB, errors that tell nothing of the database, `refuse(status, code, message)` |
| `lib/site.js` | `siteFile(env, "/data/…json")`: the deployed site's own files, kept for five minutes; `team(env)`, `memberIds(env)` |
| `lib/meter.js` | what one request costs in rows: with the variable `METER` set, every answer of `memberApi` carries `Server-Timing: rows;desc="read 12, written 1, queries 3"` |
| `tools/cost.mjs` | what a busy day costs, feature by feature, for a team of any size (calculated) |
| `tools/test-free-plan.mjs` | 28 checks of all of these, offline (Node 22.13+) |

`group-poll`, `catch-up` and `ios-webapp-push` need `store.js`; the first two also need the other three. The live line itself,
a Durable Object, is in `team-chat` (`assets/live/`).

## Steps

1. Have the Pages project and the D1 binding `DB` from `team-site-setup`, and the sign-in from `google-signin-team-gate`.
2. Copy `assets/lib/*` → `lib/` and `assets/tools/*` → `tools/`. Fill `{{SITE_ORIGIN}}` in `lib/site.js`.
3. **Have the user set Pages to "Fail closed".** Dashboard → Workers & Pages → the project → Settings → Runtime → Fail
   open / closed → **Fail closed**. On "Fail open" the files of the site are served without running the Functions once the
   requests of the day are used up, and the sign-in gate is a Function: everybody could read them. This is the user's
   click; ask them, and ask again until it is done.
4. For each feature, first write its line in `FEATURES` of `tools/cost.mjs`: how often a page asks, how many rows the
   question reads, how many rows one action writes. Run `node tools/cost.mjs`. A line over 5 % of anything is thought
   through again (see [references/traffic.md](references/traffic.md)).
5. Write the tables after [references/database.md](references/database.md), and the API with `memberApi`:

   ```js
   // lib/notes.js
   import { store } from "./store.js";
   const db = store([
     "CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, member TEXT NOT NULL, text TEXT NOT NULL)",
   ]);
   export async function latest(env) {
     const d = await db(env);
     return (await d.prepare("SELECT * FROM notes ORDER BY id DESC LIMIT 50").all()).results;
   }

   // functions/api/notes.js
   import { memberApi, refuse } from "../../lib/api.js";
   import * as notes from "../../lib/notes.js";
   export const onRequest = memberApi({ GET: async ({ env }) => ({ notes: await notes.latest(env) }) });
   ```

6. Put `METER=1` into `.dev.vars`, run `npx wrangler pages dev dist --d1 DB`, use the feature for a minute with the Network
   panel open, and compare the rows with your line in `cost.mjs`. A difference is nearly always a missing index.
7. After a day in use, read the real numbers in the dashboard ([references/measuring.md](references/measuring.md)) and
   write them beside the calculated ones, with the date.

## Rules

- **Count before you build.** Requests a day = pages in view × hours × questions an hour. Rows read a day = that × rows of one
  question. A question every 10 s is 360 requests an hour for every open tab.
- **A question that is asked again reads a few rows, whatever the table holds.** It asks "what is new since N?" and is
  answered from an index or from one row per member. It never reads a table that grows.
- **Nothing scans every minute.** Cleaning up old rows reads whole tables: once an hour or once a day, not with every tick. A
  table of 3,500 rows that is scanned every minute uses up the rows of the day by itself.
- **Write when something changed, together, and later.** What somebody does goes to the browser at once and to the server
  in one body a moment after the last change. Never a write per key, per scroll or per second.
- **What only a deploy changes is a file**, not a row: `data/*.json` from the build. Members, colours, the list of papers.
- **A page out of view asks nothing**, and a page that comes back asks at once.
- **Push instead of polling only where seconds matter** (the chat). One Durable Object with hibernating sockets does it, and
  the site works without it.
- **Tables only grow by columns with a default.** So the deploy before still works on the same database.
- **Every limit is checked in Cloudflare's own pages before it is relied on**, and written down with the date
  ([references/limits.md](references/limits.md)). They have changed before.
- **Say which number is measured and which is calculated.**

## Configuration

| Name | Where | Meaning | Example |
|---|---|---|---|
| `{{SITE_ORIGIN}}` | `lib/site.js` | the address of the site, for `env.ASSETS` | `https://example-lab.pages.dev` |
| `METER` | `.dev.vars`, or for a day in the dashboard | the price of every answer in its headers | `1` |
| `MOST` | `lib/api.js` | the biggest body, in characters | 65,536 |
| `TEAM`, `FEATURES`, `FREE` | `tools/cost.mjs` | the team, a line for each feature, the limits | 3 members, 2 devices, 4 h |

## Self-check before shipping

- [ ] `node tools/test-free-plan.mjs` → `✓ all 28 free plan tests passed`.
- [ ] Pages is set to **Fail closed** (the user has looked).
- [ ] Every feature that asks or stores has a line in `cost.mjs`; the sum for the real team is under 50 % of every limit, and
      the other sites of the account have been added.
- [ ] With `METER=1`: the question a page repeats reads no more rows after a month of data than on the first day. Fill the
      table with a thousand old rows and look again.
- [ ] `EXPLAIN QUERY PLAN` of that question says `SEARCH … USING INDEX` or `PRIMARY KEY`, not `SCAN` of a table that grows.
- [ ] No tick or timer deletes, counts or lists a whole table every minute.
- [ ] A tab in the background sends nothing for five minutes (Network panel).
- [ ] Without the database (`DB` unbound) the site still opens and each feature says what is missing.

## References

- [references/limits.md](references/limits.md): every limit that matters here, with its page at Cloudflare and the date it
  was read, what counts, and what stops when it is used up.
- [references/database.md](references/database.md): tables, keys and indexes that keep reads small, with the patterns the
  other skills use.
- [references/traffic.md](references/traffic.md): asking or being told, batching, caching, the cron Worker, deploys.
- [references/measuring.md](references/measuring.md): what the features cost a day, calculated and measured, where to look, and
  what to do near a limit.
- [references/decisions.md](references/decisions.md): what was chosen, and instead of what.

Origin: worked out on the sites of two small research teams that share one free account (December 2026).
