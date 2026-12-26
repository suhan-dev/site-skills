# AI log: decisions, and errors met on the way

Three tables: what was chosen and instead of what; what the source site changed after it had tried the first way (its
dates, December 2026); and what changed when the tab became this skill.

## Decisions

| Chosen | Instead of | Why |
|---|---|---|
| Scripts read the records as JSON lines (`ailog-parse.js`, `ailog_read.mjs`) and send them | An assistant reads the conversation and writes it out | Reading a long conversation costs more tokens than the work it records, and an assistant retelling a chat may change it. A script moves it as it was. |
| Only new messages are sent: each has a row key (time + tag) and a content tag (`state.json`) | The whole conversation each time | 300 messages every half hour would write 300 rows each time. Now an update costs one row per new message, and a retry costs nothing. |
| A key may add records of its kinds only, for its own member, and do nothing else | A token that acts as the member | A key sits in a file on a laptop or in a cloud environment. If it leaks, the worst it can do is add conversations under that name until it is deleted. |
| The key goes straight to the clipboard and is never shown; D1 keeps its SHA-256 | Showing it to copy | A key on screen ends up in screenshots and in chats. |
| A `ClipboardItem` given a promise of the key | `clipboard.writeText(await request)` | Safari allows the clipboard only inside the click; after the request came back the click was over and the copy failed. |
| In the cloud, the key as a network secret of the environment | The key in a file in the machine | The thread never sees it and it is in no file that a copy of the machine could carry. |
| Pins in D1, per member, first pinned first | Pins in the browser | A member pins on the computer and looks on the phone. |
| Read marks in `localStorage` | Read marks in D1 | "Unread" is a matter of one screen, and a row per read would cost more than the rest of the tab. |
| At most 20,000 rows a day by upload keys (`DAY_ROWS`) | No limit | Over 100,000 written rows the free plan stops the whole database until 00:00 UTC, chat and notifications too. A runaway sender may cost the AI log a day, never the site. |
| The list entry as one JSON column; count, first and last time worked out on save | Counting messages when the list is read | The list is read once a minute by every open tab; one row per conversation is the cheapest read there is. |
| Search over title and project only | Search over messages | The messages are not in the list entry; searching them would read every row. |
| A conversation read from its end, 150 messages at a time | The whole conversation | The newest part is what people open it for; a long one stays fast and cheap. |
| The home folder written as `~`, other user folders as `/Users/…` | Paths as they are | Paths in a conversation named the member's account on their computer. |
| An `sk-` key must hold a digit | Any `sk-…` | Words in links such as `…/sk-diving-and-hiking-guide` were hidden. |
| `MASK_CONTACTS`, one switch read by browser, scripts and server | A rule in each sender | A page or a sender cannot ask for less than the site decided. |

## Changed after trying (source site)

| Before | After | Why |
|---|---|---|
| Conversations as JSON files in the repository, built into the site | Rows in D1, sent by a script | Every new message needed a commit, a pull request and a deploy, and tokens to copy it (2026-12-22). |
| `sources.json`, imported by a function | `sources.js`, a module holding one JSON list | The Cloudflare Pages build could not bundle the JSON import and the deploy failed (2026-12-22). The list stays valid JSON, so `build_verification.py` reads it too. |
| One kind of upload key | `scope`: the kinds a key may add, one address each (`SCOPES`, `UPLOAD`) | The source also uploaded simulation runs from a server; a key for runs should not add chats, nor the reverse (2026-12-22). |
| A cloud thread waited for 3 quiet minutes like a computer | It sends at once after each answer (4 tries, 3 s apart) and again at `SessionStart` | The thread's machine stops about a minute after an answer, and the waiting sender stopped with it (2026-12-22). |
| A thread's state as it was sent | A thread that says "working" and has been silent for an hour shows as done; a last answer with a result shows as done | A thread stopped by a usage limit or a closed laptop never sends its last state, and the list filled with "Working" (2026-12-22). |
| Upload once an hour | Every 30 minutes while a conversation goes on, and 3 minutes after it falls quiet | An hour was too long to wait for the afternoon's work (2026-12-23). |
| The page and both panes scrolled | On a computer the page stands still; each pane scrolls on its own and stops at its end, without spring | A pane at its end scrolled the page, and the header and tabs moved (2026-12-22). |
| The chosen tab or person in bold | `-webkit-text-stroke` | A change of weight changes the width, and the row moved under the finger (2026-12-23). |
| `3:05 PM` | 24-hour times, one shape for a date | One shape in both languages (2026-12-23). |
| A tab that could not load showed an empty list | "Couldn't load" with **Try again**, and a new try when the network is back | An empty list reads as "nobody shared anything" (2026-12-23). |
| Contacts hidden with keys and passwords | Only keys and passwords hidden, and the teammates told so before their yes | The source's admin wanted the log as written, for three signed-in members (2026-12-22). This skill makes it a switch instead ([privacy.md](privacy.md)). |
| Classes `.chat`, `.list`, `.msg` | Every class starts with `ai-` (and `vf-`) | The team chat's panel, on the same page, used the same names and took the styles over. |
| A lock file kept for as long as it existed | A lock older than 2 minutes is taken over; the sender refreshes it every 15 s | After a restart the old process number may belong to another program, and the sender would never run again. |

## When it became this skill

| Before (source) | After (skill) | Why |
|---|---|---|
| The source site's own prefix in key, storage and format names | `sitelog_`, `site_ai_read`, `site-ai-log/1`; `{{PAGES_PROJECT}}-ai-log` for folders | Generic names; each site still checks only its own keys. |
| Simulation run records (`sim_runs`, `POST /api/run`) beside the conversations | A skill of its own, `run-records`; here only the key's `scope` | A site can have the AI log without them. The fields that were one project's became a table of rules there. |
| `MASK_CONTACTS` effectively `false` | `true` as shipped | A library cannot know who will read a team's log; hiding is the safe default. |
| A migration mark (`base`) for threads moved from files into D1 | Gone | A new site has no files to move. |
| List fields `line`, `prs` and an `account` switch | Gone | Left over from the file-based version; always empty in D1. |
| The dialog offered Codex, Claude Code, Files, Automatic | A **Gemini CLI** tab too | The parser and the script already read Gemini CLI; a member using it had no button. |
| The site's own Markdown module | `ailog-md.js` with `renderSafe` | The library's `md.js` renders the team's own files; conversations are not trusted (no raw HTML, no images, links only to http(s) and other conversations). |
| An upload hook written into the site's middleware | `lib/upload-gate.js`, two lines in the middleware | `google-signin-team-gate` has no hook for keys. Its `MACHINE` table answers 403 for a wrong secret and cannot pass the member on; the scripts need 401 for a deleted key. |
| `verification/<id>/<topic>.csv`, ids `<topic>-NN` | `verification/<id>/<id>-<topic>.csv`, ids `<id>-<topic>-NN` | The format the `pr-checks` skill guards: two members can never make the same id. |
| `checked_by` free | Empty while `check` is `none` | A name under "not checked yet" says the opposite of the row. |
| The verification topic titled by the whole file name | The member's id taken off ("Heat model") | The member is shown beside it already. |
| Links in messages broke inside words | `overflow-wrap:anywhere` for message links | `doc.css` sets `word-break:break-all` on links, which split ordinary words in a message. |
| The phone's back bar at `top: var(--bar-h)` | `var(--bar-h, 82px)` | The design system does not set `--bar-h`, and its phone header is two rows (82 px); at the 52 px default the bar hid under it. |
| The checklist's `<summary>` with the browser's marker | Our own chevron, the marker off | Chromium painted a sliver of the marker through the sticky conversation title (seen in a 1440 px screenshot). |
| The Korean consent text always printed | `KOREAN` in `ailog_push.mjs`, on as shipped | The source team read both; a team without Korean readers sets it off and gets the English text alone. |
| A slip of the port: `build_verification.py --check` read `site/team.json` | `site/data/team.json`, as in the source and in `team-site-setup` | With no members found, the check refused every folder. Now `--root` and `--team` are relative to the repository, and the demo's files are checked by the test. |
