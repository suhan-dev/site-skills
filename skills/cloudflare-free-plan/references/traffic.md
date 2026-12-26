# Asking, being told, waiting

## Asking again or being told?

| How soon must the others see it? | Way | What it costs (3 members, 2 devices, 4 h in view) |
|---|---|---|
| at the next opening | read it when the page opens | nothing more |
| within a minute (calendar, polls) | ask every 60 s while in view, and at once on return | 1,440 requests a day |
| within half a minute (progress) | "anything since N?" every 30 s, only while its page is in view | 2,880 |
| while somebody waits for it (a poll's window is open) | ask every 8 s, only while the window is open | 450 for one open hour |
| at once (chat) | a live line; asking every 60 s stays as a safety net | under 1,000, and about 260 to the Durable Object |
| when nobody looks | a push notification (`ios-webapp-push`) | the cron's 1,440 ticks, twice |

Calculated with `tools/cost.mjs`. A chat that asks every 4 s while it is open costs 6,900 requests on that day, more than
anything else on the site; that is the only place where the live line pays. For three people it is still under a tenth of the
limit, so a site can do without it.

How a page asks well:

- **Only while it is in view** (`document.visibilityState`), at once on `visibilitychange`, `focus` and `online`, and never
  twice for one return.
- **With the number of its last answer**, and the server answers "nothing" from an index.
- **Not while a write is on its way**: the answer would be older than what is on the screen. Count the writes, and drop an answer
  that was asked before the last one.
- **One question at a time**, with a time-out, so that a request that hangs does not stop the next.
- **Slower after a failure** (5 s, 30 s, 5 min), and a little different for each page, so that they do not all come back
  together after a deploy.

## The live line

A Durable Object holds one WebSocket for each open page and passes a message on to all of them (`team-chat`, `assets/live/`).
What makes it free:

- **It hibernates.** `ctx.acceptWebSocket()` instead of `ws.accept()`, nothing kept in memory, who a socket belongs to in its
  attachment. While nobody writes it is out of memory and costs nothing.
- **Pings are answered without waking it** (`setWebSocketAutoResponse`).
- **It stores nothing and decides nothing.** Messages go through the API into D1, and the API tells the line, after the
  answer, in `waitUntil`.
- **The site works without it.** When the line is not there, or its free requests are used up, the page goes on asking.
- **A socket comes in through the sign-in** and has to come again after an hour, so that somebody who has left the team
  hears no longer. The Origin is checked: a browser sends the cookie with a socket from any site.
- A Durable Object
  [can't be part of a Pages project](https://developers.cloudflare.com/pages/functions/bindings/) (read 2026-12-24): it is a Worker of its own,
  bound to the project. Only its SQLite kind is free (`new_sqlite_classes`).

Measured on one of the two sites the skill comes from, one computer, medians: a message was on the other page after 60 ms
with the line, and after 753 ms while the chat asked every 1.5 s.

## Batching

What somebody does shows at once and is written to `localStorage` at once. The server gets it in one body: 2 s after the last
change, or when the page is hidden or closed (`fetch(…, { keepalive: true })`), and again until it has answered. Forty ticks in
one evening are then a handful of requests, and nothing is lost offline. `catch-up` has the whole of it (`ticks.js`).

Where an answer means something (a poll: "I have answered"), there is a button instead, and the unsent marks are kept.

## Keeping answers

| Where | For what | How long |
|---|---|---|
| a variable of the module | the session, the team, a token from Google | a minute to an hour; each isolate has its own, and a deploy empties it |
| `data/*.json` | everything the build knows | until the next deploy |
| `localStorage` | the last answer, drawn at once on the next opening and then replaced | until the answer comes; goes on sign-out |
| the [Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/) | an expensive answer that is the same for all members | works on `*.pages.dev`; each data centre has its own |
| KV | nothing here: 1,000 writes a day, and it may answer with an old value for a minute | – |

Private answers say `Cache-Control: no-store`.

**The files of an opening** are the largest number after the chat. Behind the gate every one is a request, also when the
browser only asks whether it is still the same (Pages says `max-age=0, must-revalidate`). So:

- load a tab's scripts when the tab is first opened (`import()`), not all at the start;
- let scripts and styles stay in the browser under a mark of their content: a later opening then asks for the page and the data, one
  file instead of 45 in the demo of [fast-first-screen](../../fast-first-screen/SKILL.md), which has the code for both;
- put what holds nothing private (libraries, fonts, icons) under `exclude` in `dist/_routes.json`, where it costs nothing:

  ```json
  { "version": 1, "include": ["/*"], "exclude": ["/vendor/*", "/icons/*"] }
  ```

  Those paths are open to everybody. Never add `/js/*`, `/data/*` or `/repo/*`.

## The cron Worker

Pages has no cron. A Worker with a trigger `* * * * *` calls `POST /api/push/tick` with a secret of its own
(`ios-webapp-push`, `push-cron/`). It is the one part that runs when nobody is there, so it is the one to look at first:

- it asks only what an index answers;
- a tool that wants to say something when its time has come is added to `lib/due.js` and only reads;
- cleaning is done once an hour;
- everything is safe to run twice, and a key makes each notification once.

Five triggers are free in the account. One Worker can serve all sites, and one tick every five minutes is enough for a site
without 30-minute reminders (288 a day).

## Deploys

Each merge to `main` is a build. With 500 a month for the account, two busy sites can use them up:

- collect small changes, and merge at most about once an hour;
- start the message of a merge that changes nothing on the site with `[CF-Pages-Skip]`;
- preview branches off (Pages → Settings → Build → Branch control → None): each push would be a build.

A deploy also starts every isolate again and makes every open page ask for all files (with marks: only for those that changed). A page that has been open for days
notices the new version by itself (`fresh.js` in `team-site-setup`) and never reloads while something is typed.
