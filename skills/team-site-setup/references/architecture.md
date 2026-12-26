# Architecture

## Request flow

```
browser ──▶ Cloudflare edge
              │
              ▼
        functions/_middleware.js
          ├─ public path? (link-preview image, sign-in posters, manifest, sw.js, icons) ──▶ static file
          ├─ /api/push/tick with the right secret header ──────────────────────────────▶ tick function
          ├─ /__auth/google (Google posts the ID token here) ─▶ verify ─▶ session cookie ─▶ redirect
          ├─ no valid session ──▶ the sign-in page (200, carries the link-preview tags)
          └─ signed in ──▶ context.data.user = { member } ──▶ next()
                                                      ├─ /api/* functions (calendar, polls, push, chat, catchup, me)
                                                      ├─ /theory/<part>/<chapter> ─▶ reader.html
                                                      └─ static files from dist/
```

Every response gets `X-Robots-Tag: noindex, nofollow`, `Referrer-Policy: same-origin`, `X-Content-Type-Options:
nosniff`, `X-Frame-Options: SAMEORIGIN`.

The gate is a Function, and Functions have a number of requests a day. What Cloudflare does after that is a setting of
the Pages project: on **Fail open** it serves the files of `dist/` without running a Function, so without the sign-in; on
**Fail closed** it answers with an error page until 00:00 UTC. A site behind the gate stands on Fail closed
([end-to-end.md](end-to-end.md), §2).

## Where state lives

| State | Where | Why there |
|---|---|---|
| Events | the shared Google Calendar | the source of truth; teammates also use Google Calendar directly |
| Logs, references, theory, the texts of Catch up, code | the repo | reviewed, versioned, built into `dist/` |
| Members, program dates | the repo, `site/data/team.json` | they change only with a deploy; a file costs no query |
| Sessions (hashed tokens) | D1 | must survive deploys; never in the repo |
| Push devices, seen events, sync token, queue, VAPID keys, tick secret | D1 | generated and kept server-side |
| Polls and the times that members marked | D1 | every member sees every answer |
| Progress in Catch up | D1, and a queue in localStorage | the team sees who has read what; ticks made offline are sent later |
| Chat messages | D1 | team-only, small |
| "Seen once" (install pop-up, guide, new features) | D1 **and** localStorage | survives a cleared browser or a new phone |
| Which official schedule has gone into the calendar | D1 (`site_meta`) | it goes in once for everybody |
| Theme, language | localStorage | per browser. The theme stays as it was last seen; the first opening takes it from the device. The language is English until somebody presses EN \| KO |
| The calendar's last answer, marks of a poll that are not saved, last reading position | localStorage | the page opens at once and nothing typed is lost. The first two go on sign-out |

## Build

`python3 build.py` copies `site/` to `dist/` and writes JSON for the pages:

| Output | From | Skill |
|---|---|---|
| `data/records.json` | `logs/weekNN_MMDD/*.md` | `weekly-research-log` |
| `data/refs.json` | `references/papers.csv`, `references/README.md` | `references-library` |
| `data/theory.json` (titles), `data/theory/<part>/<chapter>.json` (one text each) | `theory/sections.json`, `theory/<part>/*.md` | `lecture-notes-reader` |
| `data/reports.json` (titles), `data/reports/<id>.json` (one text each) | `report/<folder>/report.md` | `team-reports` |
| `data/catchup.json`, `data/catchup-ids.json` | `research/`: the list, the notes, the reports and stories | `catch-up` |
| `data/build.json` | git commit, time | this skill |
| `repo/<path>` | images next to the Markdown, and the texts of Catch up | the skills above |

The page fetches these JSON files once; there is no client-side Markdown fetching from GitHub.

`data/build.json` also tells an open page that there is a newer version. `keepFresh()` (`site/js/fresh.js`) asks for it when
the page comes back to the front, at most once a minute, and reloads once. It waits while a dialog, the guide, the chat
or the intro is open or a field is half written, and it does nothing offline. `renew()` in the same file is for a page that is
older than the site: a tab's script that no longer comes makes it look which version is live and start again with it, once.

## Costs and limits

Everything here runs on free plans. Cloudflare's limits, with the date they were read and what stops when one is used
up, are in [cloudflare-free-plan/references/limits.md](../../cloudflare-free-plan/references/limits.md); what each feature
costs on a busy day is in [measuring.md](../../cloudflare-free-plan/references/measuring.md). Three things follow from
them for the architecture:

- **The limits hold for the account**, for all its sites and Workers together, and start again at 00:00 UTC.
- **Behind the gate every file is a request.** `functions/_middleware.js` runs for each script, style and picture of an
  opening, so few and small files count more here than on a public site.
- **Rows written are the scarce part of D1.** A feature sends what changed in one body, a moment after the last change,
  and writes nothing on a timer when nothing has changed.

The Google Calendar API is free at this size; its quotas stand on the API's own page in the Google Cloud console.

## Local development

```bash
python3 build.py --check
npx wrangler pages dev dist --binding DEV_MEMBER=alex            # signed in as alex, no Google
npx wrangler pages dev dist --d1 DB={{D1_NAME}}                   # with a local D1 (sessions, polls, push, chat, progress)
node tools/mock-google.mjs 8790 .dev.vars                         # fake Google Calendar (shared-google-calendar)
```

`.dev.vars` (git-ignored) holds local values; copy `.dev.vars.example`. With `METER=1` in it, the answers of the polls and
of Catch up say in the `Server-Timing` header how many rows of the database they read and wrote.
