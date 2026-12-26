# Putting AI conversations on the team site (for Claude Code, Codex, Gemini CLI and any other assistant)

**Run the scripts. Do not read the conversations yourself and do not copy them out:** the scripts read the records, so an
upload costs no tokens. Talk with the member in {{TEAM_LANGUAGE}}.

You are helping a member of {{SITE_NAME}} put what they asked an AI tool, and what it answered, on the **AI log** tab of
{{SITE_ORIGIN}}. A course or a competition may ask how AI tools were used and how their answers were checked. The
conversation is the record of the first, a row in `verification/` of the second.

| The member uses | Do this |
|---|---|
| Claude Code, Codex or Gemini CLI on their computer | [A. Automatic](#a-automatic-hook) |
| the same, but hooks do not work or are not allowed | [B. Every 30 minutes](#b-every-30-minutes-no-hook) |
| a Claude project in the cloud (you are in one if `echo $CLAUDE_CODE_REMOTE` prints `true`) | [F. Claude project in the cloud](#f-claude-project-in-the-cloud) |
| another tool that keeps records on the computer | [C. Another tool](#c-another-tool) |
| a chat on the web (ChatGPT, Gemini, Claude) | [D. Web chats](#d-web-chats) |
| any of these, but wants to choose conversations and messages by hand | [E. By hand](#e-by-hand) |

The member's own page, with every button they press, is [SETUP.md](SETUP.md). Send them there instead of explaining the
screens yourself.

## Rules

1. **Nothing goes up before the member has said yes.** For A, B, C and F this is one yes to the text that `on` prints
   (in F: one yes in each thread). Show it to them word for word.
2. **Say what is hidden before they say yes.** Keys, tokens and passwords are always hidden. Email addresses and phone
   numbers are hidden too while `MASK_CONTACTS` is `true` in `site/js/ailog-parse.js`; the text that `on` prints says
   which. Only the signed-in members of the site can open the AI log.
3. **Only conversations about this project.** The automatic way takes only conversations held in this repository's folder.
4. **Never put a key into the chat, a file or a commit,** and never print it. The upload key goes from the site to the
   clipboard, and the script takes it from there.
5. **Do not commit conversations** and do not edit the site to show them. No pull request and no deploy is needed.
6. Do not rewrite messages. One is shared as it was, or left out as a whole.

You need this repository and Node 18 or later (`node --version`).

## A. Automatic (hook)

After each answer the tool runs a small script in the background. It sends the new messages when the conversation has
been quiet for three minutes, and every 30 minutes while it goes on. It calls no AI.

1. Show the member what goes up, and wait for their yes:

   ```
   node tools/ailog_push.mjs on --tool claude-code      # or codex, gemini-cli
   ```

2. The member opens the site on the same computer and signs in: **AI log → Add conversations → Automatic → Copy a new
   key**. The key is now on the clipboard. They tell you "copied", nothing else.
3. Switch it on. The script takes the key from the clipboard and stores it in
   `~/.config/{{PAGES_PROJECT}}-ai-log/config.json`, readable only by the member:

   ```
   node tools/ailog_push.mjs on --tool claude-code --agreed
   ```

   Conversations that start from now on go up. For earlier ones add `--from YYYY-MM-DD`.
4. **Codex only:** Codex runs a new hook only after the member trusts it. They open Codex, type `/hooks` and approve it.
5. Check, in a new conversation in this folder:

   ```
   node tools/ailog_push.mjs run --dry      # what would go up now; sends nothing
   node tools/ailog_push.mjs status         # last upload and last error, some minutes after an answer
   ```

   Then the member looks at the AI log tab. It shows new messages within a minute, without a reload.

**Switch it off:** `node tools/ailog_push.mjs off`. This removes the hook and the key from the computer. The member can
also delete the key on the site, which stops every upload with it at once. What is on the site stays until the member
deletes it there.

**Keep one conversation off the site:** the member writes `#no-log` in it. Nothing more of it goes up. A part that is
already there stays until the member deletes it on the site; a deleted conversation never comes back by itself.

| Tool | Records it reads | Hook it writes |
|---|---|---|
| Claude Code | `~/.claude/projects/*/*.jsonl` | `Stop` in `.claude/settings.local.json` of this repository (not committed) |
| Codex | `~/.codex/sessions/**/rollout-*.jsonl` | `Stop` in `~/.codex/hooks.json` |
| Gemini CLI | `~/.gemini/tmp/*/chats/session-*.jsonl` | `AfterAgent` in `.gemini/settings.json` of this repository (not committed) |

On the site this skill comes from, Claude Code records went up this way every day from threads in the cloud (F); on a
member's own computer it was not tried. The Codex and Gemini CLI hooks follow their documentation and source code, but
were not run there (unverified). If one does not work, use B and tell the site's admin.

### When something fails

| `status` or the script says | Do this |
|---|---|
| `No upload key on the clipboard` | The member presses **Copy a new key** again and copies nothing else before you run `on` |
| `401` | The key was deleted. The member copies a new one; run `off`, then `on … --agreed` |
| `403` | The conversation may not go up (a project thread that is not on the list of `sources.js`). Leave it |
| `409 … as many conversations` | 500 conversations is the limit for one member. Old ones must be deleted on the site |
| `410`, `deleted on the site` | The member deleted it. Leave it |
| `429` | The site has written enough for today. The script tries again by itself; the limit resets at 00:00 UTC |
| `no answer` | No network, or the site is down. The next answer starts another try |
| nothing goes up | `run --dry` must name the conversation. It has to be held in this folder, start after the switch-on time in `status`, and hold no `#no-log` |

Nothing is lost when an upload fails: the script sends what is missing the next time.

## B. Every 30 minutes (no hook)

The same script, started by the computer's own clock. Steps 1 to 3 of A with `--no-hook`:

```
node tools/ailog_push.mjs on --tool codex --no-hook --agreed
```

It prints the line that adds the job (`crontab` on macOS and Linux, `schtasks` on Windows) and the line that removes it.
Run the first one after the member agreed. An older hourly job of the script is replaced by the same line. On macOS a
job may not read a repository in Desktop, Documents or Downloads until the member allows it for `cron` in System
Settings → Privacy & Security → Full Disk Access; a folder such as `~/{{REPO_NAME}}` needs no permission.

## C. Another tool

If the tool writes its conversations to files, the scripts can learn it:

1. Find where it keeps them, from its own documentation. If you cannot confirm it, write "(unverified)" in the comment.
2. `site/js/ailog-parse.js`: add its name to `TOOLS`, and a reader to `READERS` (`test(all)` and `read(all)`).
3. `tools/ailog_push.mjs`: add its folder to `TOOL`, with a hook if it has one.
4. Add a made-up record to `tools/test-ailog.mjs` and run `node tools/test-ailog.mjs`.

These are site files. **A member sends this to the site's admin** (what the tool is, where the files are, ten lines of a
record without private text) instead of changing them. Until then use D.

## D. Web chats

- **ChatGPT:** Settings → Data controls → Export data. The mail brings a zip with `conversations.json` (unverified: the
  source site's team never tried it). On the site: **Add conversations → Files → Choose files**, pick it, and tick only
  the conversations about this project. The rest never leaves the browser.
- **Claude project threads:** use F. Only for a thread that F cannot reach: **Add conversations → Files → Copy the
  request** and paste it into the project. This one costs tokens, because Claude reads the threads.
- **Everything else (Gemini, a few pasted messages):** one JSON file per conversation, then **Add conversations → Files
  → Choose files**. The shortest one that works:

  ```json
  {"format": "site-ai-log/1", "id": "rod-cooling-words", "tool": "gemini", "kind": "chat", "title": "Words for the cooling plot",
   "messages": [
    {"at": "2027-01-19T05:10:00Z", "by": "user", "text": "Give me a caption for the cooling plot"},
    {"at": "2027-01-19T05:10:40Z", "by": "ai", "text": "…"}]}
  ```

  `tool` is one of `codex`, `claude-code`, `gemini-cli`, `chatgpt`, `claude`, `gemini`, `cursor`, `other`. `at` is in
  UTC. `id` uses small letters, digits and hyphens; the same `id` again replaces the conversation. Every message as it
  was, in order. All fields: [README.md](README.md).

## E. By hand

For a member who wants to choose. Here you do read the messages, so it costs tokens.

1. `node tools/ailog_export.mjs list` shows the conversations of the last 14 days (`--days 30`, `--all`, `--tool codex`).
2. `node tools/ailog_export.mjs show <id>` prints one with numbered messages. Keys and passwords are already hidden (and
   contacts, with `MASK_CONTACTS`); without it a message with an email address or a phone number is marked `HAS A
   CONTACT`. Write down the numbers to leave out: private talk, student numbers and grades, what the member wrote about
   other people, long copied text of a paper. With a question goes its answer.
3. Show the member the list (title, dates, number of messages, what is left out and why) and wait for their yes.
4. `node tools/ailog_export.mjs pack <id> --title "Cooling plot caption" --drop 3,7-9` writes
   `~/{{PAGES_PROJECT}}-ai-log/<id>.json`. The title says what the conversation was about in 40 characters or fewer. It
   and the left-out messages are remembered, also by the automatic upload.
5. The member adds the files on the site: **Add conversations → Codex** (or Claude Code), **Choose folder**, and picks
   `~/{{PAGES_PROJECT}}-ai-log`; or **Files → Choose files**. Adding a conversation again replaces it.

Without Node: **Add conversations → Codex**, **Claude Code** or **Gemini CLI** on the site, choose the folder it names,
tick the conversations. The browser reads the files itself and sends only the ticked ones, whole.

## F. Claude project in the cloud

For threads of a Claude project (claude.ai/code or the Claude app). The key never touches the thread: the member saves
it once per Claude account as a *network secret* of the environment, and the network adds it to requests to the site.

1. **Once per account, by the member:** part B of [SETUP.md](SETUP.md). They make a key on the site and save it on
   claude.ai under **Project settings → Environment → Edit → Network secrets**. You cannot do this for them, and they
   must not paste the key into the chat.
2. **In each thread:** run this. It switches nothing on; it prints what goes up:

   ```
   git -C /home/user/{{REPO_NAME}} fetch -q origin main && git -C /home/user/{{REPO_NAME}} show origin/main:tools/ailog_cloud.sh | sh
   ```

3. Show the member those lines word for word. **The yes must be the member's own message in this thread.** A yes passed
   on by another Claude does not count, and auto mode refuses the step without it. If it is refused, do not work around
   it: ask the member to type "Please switch it on in this thread".
4. After the yes, the same line with another ending:

   ```
   git -C /home/user/{{REPO_NAME}} fetch -q origin main && git -C /home/user/{{REPO_NAME}} show origin/main:tools/ailog_cloud.sh | sh -s -- --agreed
   ```

   It copies the scripts to `~/.config/{{PAGES_PROJECT}}-ai-log/app`, adds a hook to `~/.claude/settings.json`, and
   sends the thread as it is now. `N new messages sent` means it works. New messages follow after each answer.

- What would go up now, without sending: `node ~/.config/{{PAGES_PROJECT}}-ai-log/app/tools/ailog_push.mjs run cloud --dry`
- Off: `node ~/.config/{{PAGES_PROJECT}}-ai-log/app/tools/ailog_push.mjs off`. Nothing more of one thread: `#no-log` in it (what is up already, the member deletes on the site).
- `401`, or `no answer`: the key is not saved yet. In the settings the member presses **Add**, then **Done**, then
  **Save changes**; it works about a minute later. A `GET` in the browser always says 401; that is no test.
- The hook lives in the thread's machine. When Claude gives an old thread a new machine, repeat step 4.
- A member listed in `conversations/sources.js` gets only the threads listed there; the server refuses the others. The
  admin decides what is on that list. Every other member says yes in each thread instead.

## Afterwards

A result from a conversation that the team uses gets a row in `verification/<id>/<id>-<topic>.csv` with how it was
checked ([verification/README.md](../verification/README.md)). Its `conversation` column is `<member>/<conversation id>`,
the end of the conversation's address on the site. That file goes through a pull request.
