# Uploads: keys, the gate, hooks and the cloud

How a conversation gets from a member's tool into D1 without a commit, a deploy or an AI call. Files:
`assets/lib/upload-gate.js`, `assets/lib/conversations.js` (keys), `assets/functions/api/ailog.js`,
`assets/functions/api/ailog-key.js`, `assets/tools/ailog_push.mjs`, `assets/tools/ailog_read.mjs`,
`assets/tools/ailog_cloud.sh`, and the dialog in `assets/site/js/ailog.js`.

## Four ways in

| Way | Who sends | Address | Cost in tokens |
|---|---|---|---|
| **Add conversations** on the site (Codex, Claude Code, Gemini CLI, Files) | the member's browser, signed in | `PUT /api/conversations` | none: the browser reads the files itself (`ailog-parse.js`) |
| **Automatic** on a computer | `tools/ailog_push.mjs`, started by the tool's hook | `POST /api/ailog` with an upload key | none |
| **Automatic** in a Claude project thread in the cloud | the same script, in the thread's machine | `POST /api/ailog`, the key added by the network | none |
| **By hand with an assistant** (`tools/ailog_export.mjs`, then Files) | the member, after the assistant read and trimmed | `PUT /api/conversations` | the reading |

## Upload keys

- Made on the site: **AI log → Add conversations → Automatic → Copy a new key** (`POST /api/ailog-key`). A key is
  `sitelog_` and 40 letters and digits (`KEY_PREFIX`, `makeKey`). Each character is drawn from 62 with rejection above
  248, so no character is likelier than another.
- **D1 keeps only its SHA-256** (`upload_keys.hash`). The key is in the answer to that one request and nowhere else.
- **The page never shows it.** It goes straight to the clipboard. Safari allows the clipboard only inside the click
  itself, so the page hands the clipboard a *promise* of the key (`ClipboardItem` with a promise), not the key after the
  request came back (`newKey()`).
- A key belongs to one member and to the **kinds of record** it may add (`scope`, a subset of `SCOPES`). This skill
  ships one kind, `ailog`. A site that uploads other records with the same keys adds a kind to `SCOPES` and its address
  to `UPLOAD` in `lib/upload-gate.js`; the dialog then offers a checkbox per kind.
- At most 5 keys a member (`MAX_KEYS`). The list shows the device name it was made on (Mac, Windows, Linux), what it may
  add, when it was made and when it was last used. `used` is written at most once an hour (`keyMember`), so a busy key
  does not cost a row per upload.
- **Delete** stops the key at once: the next upload with it gets 401.

### What a key can do

Only `POST` to its kind's address, for its own member: add messages and correct them. It cannot read, list, delete,
pin, make keys or open any other address. That is why the key may sit in a file on a laptop or in a cloud
environment's settings: if it leaks, the worst it can do is add conversations under that member's name until they
delete it.

## The gate

`lib/upload-gate.js` is called in the site's `functions/_middleware.js` (`google-signin-team-gate`) right after the line
for public files, and before the sign-in:

```js
import { uploadGate } from "../lib/upload-gate.js";
// …
if (PUBLIC.has(path) || PUBLIC_ICON.test(path)) return secure(await next());
const up = await uploadGate(ctx);
if (up) return secure(up);
```

For an address in `UPLOAD` it checks the `Authorization: Bearer <key>` header and the key's scope, puts the member in
`context.data.upload` and calls the function. `context.data.user` stays unset, so no function that reads the
signed-in member can be reached with a key. Any other method, a missing key, a wrong key or a key of another kind: 401.
For every other address it returns null and the sign-in goes on as before.

It is a file in `lib/`, not in `functions/`, because every file in `functions/` is an address of the site.

Why not the middleware's `MACHINE` table: that one answers 403 for a wrong secret and cannot hand the member on to the
function. The scripts tell the member "the key was deleted" on 401 and "this thread is not on the list" on 403, so the
two must stay apart.

## The script on a member's computer

`tools/ailog_push.mjs`, Node 18 or later, no packages. Its whole guide for the assistant is
`conversations/FOR-LLM.md`; for the member, `conversations/SETUP.md`.

| Command | What it does |
|---|---|
| `on --tool claude-code\|codex\|gemini-cli` | prints what goes up, word for word, and switches nothing on |
| `on --tool … --agreed` | takes the key from the clipboard, stores it in `~/.config/{{PAGES_PROJECT}}-ai-log/config.json` (mode 600), writes the hook. `--from YYYY-MM-DD` for older conversations, `--no-hook` for the clock instead |
| `hook <tool>` | what the hook runs: starts `watch` in the background and returns at once, so the tool never waits |
| `watch` | the loop below |
| `run [--dry]` | sends what is new now; `--dry` prints it and sends nothing |
| `status` | switched on for what, last look, last upload, last error, what is not sent and why |
| `off` | removes the hook and the key from the computer, and prints the line that stops a clock job |

### Hooks

| Tool | Hook | Where | Note |
|---|---|---|---|
| Claude Code | `Stop` | `<repo>/.claude/settings.local.json` | add `.claude/settings.local.json` to `.gitignore`: the hook line holds the member's own paths |
| Codex | `Stop` | `~/.codex/hooks.json` | Codex runs a new hook only after the member approves it with `/hooks` |
| Gemini CLI | `AfterAgent` | `<repo>/.gemini/settings.json` | its timeout is in milliseconds (10000); add `.gemini/` to `.gitignore` for the same reason |
| Claude project thread (cloud) | `Stop` and `SessionStart` | `~/.claude/settings.json` | a thread reads only the user settings |
| no hook | the clock: `crontab` at `7,37 * * * *`, or `schtasks` every 30 minutes | the computer | `on --no-hook` prints the line that adds it and the one that removes it |

Codex and Gemini CLI hooks follow their documentation and source; they were not run on the source site (unverified).

### When it sends

`watch` looks every 15 s. It sends when the conversation has been **quiet for 3 minutes** (no record file changed), or
when **30 minutes** have passed since the last upload while it goes on. It stops after a quiet send, after a fourth
failed try (the next answer starts another round) and after 12 hours. Why both: a member reading the log in the evening
wants the afternoon's conversation, and one that runs for hours should not wait for its end. The source first sent
hourly; half an hour was the longest anyone wanted to wait.

One sender at a time: a lock file holds the process id and is refreshed every loop. A lock older than 2 minutes is
taken over, because after a restart its number may belong to another program.

### What it sends

- Only conversations held **in this repository's folder** (their `cwd`; for Gemini CLI the `.project_root` file beside
  the records), begun after the switch-on time (or `--from`), without `#no-log` in a message of the member.
- **Only new messages.** `state.json` keeps, for every message, its row key and a tag of its content. A message whose tag
  did not change is not sent again. The server keys rows the same way, so sending twice changes nothing.
- **No AI.** The records are read as JSON lines (`readRecord` in `ailog-parse.js`). Not file contents, not command
  output, not the AI's reasoning, not tool results.
- The home folder is written as `~`, and any other `/Users/<name>` or `/home/<name>` as `/Users/…`, so an account name
  never leaves the computer.
- Keys, tokens and passwords are hidden before anything leaves; contacts too while `MASK_CONTACTS` is on
  ([privacy.md](privacy.md)). The server hides them again.
- Long conversations go in parts of 40 messages or 100,000 characters (`posts()`), because a request may use 10 ms of
  CPU time.

What the server answers, and what the script does then: 410 (the member deleted it on the site) and 403 (a thread that
is not on the list of `sources.js`) mark that conversation as never to be sent again. Every other failure (401 key
gone, 409 member full, 429 the day's limit, which resets at 00:00 UTC, no answer) stops the round and is kept for
`status`; nothing is lost, the next round sends what is missing.

## Claude project threads in the cloud

A thread runs in a short-lived machine that has a clone of the repository at `/home/user/{{REPO_NAME}}` and stops about
a minute after an answer. Three things follow from that:

1. **The key is a network secret, not a file.** The member saves it once per Claude account in the environment's
   settings (**Network secrets**, type Bearer, allowed host = the site's host). The network adds the
   `Authorization` header to requests to that host; the thread never sees the key, and it is in no file of the machine.
   `ailog_push.mjs` sets `NODE_USE_ENV_PROXY=1` and passes `SSL_CERT_FILE` as `NODE_EXTRA_CA_CERTS`, so Node's `fetch`
   goes through that network.
2. **It sends at once.** There is no time to wait for 3 quiet minutes: `watch` sends right after the answer, up to 4
   tries 3 s apart. What fails goes up with the next answer or at `SessionStart`.
3. **It is switched on per thread.** `tools/ailog_cloud.sh` copies the three scripts from `origin/main` into
   `~/.config/{{PAGES_PROJECT}}-ai-log/app` (so the thread's own branch and files stay as they are) and writes the hooks.
   The yes must be the member's own message in that thread (FOR-LLM.md, section F).

From a thread only what the person was shown is read (`tools/ailog_read.mjs`): their messages, the answers, checklists,
decision cards, notes between threads. These come from the thread's tool calls whose names start with
`mcp__hearthbot__` (`THREAD_TOOLS`): that is how the Claude app's project threads named them in December 2026. If the app
renames them, the replies of a thread no longer come out: find the new name as the reader's first lines say
(`grep -o 'mcp__[a-z_]*__post_message' <record>.jsonl`), change the prefix, and add a record of the new shape to
`tools/test-ailog.mjs`.

`conversations/sources.js` is optional: a member who has a line there gets only the threads listed (the server refuses
the others); everyone else switches threads on one by one. It is a module and not a `.json` file because the
Cloudflare Pages build could not bundle a JSON import ([decisions.md](decisions.md)).

## Add conversations on the site

- **Codex / Claude Code / Gemini CLI**: the member picks the tool's folder (`~/.codex`, `~/.claude`, `~/.gemini`); the
  browser reads the `.jsonl` (and Gemini's `.json`) files itself, lists the conversations by project folder, and sends
  only the ticked ones, whole. A conversation added again replaces the one on the site (`keep`: rows not in it go).
- **Files**: a `site-ai-log/1` file, a ChatGPT `conversations.json`, or the result of the request the dialog copies for
  a Claude project (the assistant writes the files; this costs tokens).
- **Automatic**: the keys, and the request to paste into the tool that switches the script on.

On a phone the dialog says to open the page on the computer: the records are there.
