# conversations

What the members asked their AI tools and what the tools answered, for the site's **AI log** tab.

**The conversations are in the site's database (D1), not in this folder.** A new message is on the site without a
commit or a deploy. How it gets there:

| Whose | How |
|---|---|
| Conversations on a member's computer (Claude Code, Codex, Gemini CLI) | `tools/ailog_push.mjs`, switched on by the member. A hook after each answer starts it; it sends the new messages after three quiet minutes, and every 30 minutes while a conversation goes on. Or by hand on the site: **AI log → Add conversations** |
| A member's threads of a Claude project in the cloud | The same script, switched on in each thread after the member's yes there, with the line at the top of `tools/ailog_cloud.sh`. The key is a network secret of the environment. [FOR-LLM.md](FOR-LLM.md), section F |
| Threads that a member chose in one place | `sources.js`. A member with a line there gets only those threads on the site; the server refuses the others. Usually empty |
| Web chats (ChatGPT, Gemini, Claude) | **AI log → Add conversations → Files** on the site |

The guide for every tool is **[FOR-LLM.md](FOR-LLM.md)**; the member's own page is **[SETUP.md](SETUP.md)**.

- Keys, tokens and passwords are always hidden. Email addresses and phone numbers are hidden too while `MASK_CONTACTS`
  is `true` in `site/js/ailog-parse.js`. The sender hides them, and the server hides them again. Only the signed-in
  members can open the AI log.
- From a project thread only what the person in the thread was shown goes up: messages, checklists, decision cards,
  notes between threads. Never system text, tool results, thinking or memory (`tools/ailog_read.mjs`).
- Messages that were passed on to a thread from another chat are not copied; the thread's note says how many were
  attached.
- Only the member a conversation belongs to can delete it. A deleted conversation does not come back by itself.

## This folder

```
conversations/
  README.md     this page
  FOR-LLM.md    how an assistant puts a member's conversations on the site
  SETUP.md      the same for the member: what they press, and what goes up
  sources.js    project threads that are taken one by one (optional; valid JSON inside a module)
```

## Format (`site-ai-log/1`)

One conversation, as a file that **Add conversations → Files** takes, and as the server stores it.

| Field | Meaning |
|---|---|
| `format` | `site-ai-log/1` |
| `id`, `member` | the end of the address on the site: `#ai/<member>/<id>`. Small letters, digits, `-`, `_` and `.`. The server sets `member` from who sends it |
| `tool` | `claude-code`, `codex`, `gemini-cli`, `chatgpt`, `claude`, `gemini`, `cursor` or `other` |
| `kind` | `project` (a thread of a Claude project) or `chat` |
| `project`, `title`, `state` | shown in the list; `state` is `working`, `waiting`, `review`, `done`, `stopped` or empty |
| `synced` | when the conversation was last read |
| `messages` | in order, each with `at` (UTC) and `text` |

A message is one of:

| Message | Fields |
|---|---|
| a turn | `{by: "user" or "ai", text}` |
| a checklist | `{type: "steps", text}`; a newer one of the same list hides the older under "Earlier versions" |
| a note between threads | `{type: "note", dir: "in" or "out", who: "coordinator", "thread" or "computer", text, attached?}` |
| a decision card | `{type: "ask", text, options: [{label, note}], pick?, chosen?, reason?}` |
| an event | `{type: "event", text}` |

Any message may carry `files: [{name, href?}]` (only `https:` addresses become links), `edited` and `reactions`.

The sender gives each message a row key `k`, the time to the millisecond and a short tag (`keyed()` in
`site/js/ailog-parse.js`). A file that a member adds needs none: the page adds them. With the keys, sending the same
messages again changes nothing, and only new messages are written.

## Limits

| What | Limit | Where |
|---|---|---|
| one message | 400,000 characters; the rest is cut, and the message says so | `MAX_TEXT`, `lib/conversations.js` |
| one request | 1,000,000 characters; the sender cuts a conversation into parts of 40 messages or 100,000 characters | `MAX_CHARS`; `posts()` in `site/js/ailog-parse.js` |
| conversations per member | 500 | `MAX_ITEMS` |
| messages written by automatic uploads | 20,000 a day for the whole site, until 00:00 UTC | `DAY_ROWS` |
| upload keys per member | 5 | `MAX_KEYS` |
| pins per member | 50 | `MAX_PINS` |
