---
name: ai-log
description: Build an AI log tab where every member's conversations with AI tools appear like the Claude project app, uploaded by a hook without AI tokens or deploys, with a log of how each AI answer was checked. Use when a course or competition asks how a team used AI.
---

# AI log

A tab of the signed-in site that shows what each member asked their AI tools and what the tools answered: Claude Code,
Codex, Gemini CLI, ChatGPT exports and Claude project threads, laid out like the Claude project app. A hook uploads the
new messages by itself after each answer, with no AI tokens, no commit and no deploy. A second sub-tab, **Verification**,
holds one row for every result the team took from an AI tool or a paper, and how it was checked, ready for a report's
appendix.

![A project thread at 1440 px, light](screenshots/conversation-1440-light.png)

| ![The list on a phone](screenshots/list-390-light.png) | ![A conversation on a phone, dark](screenshots/conversation-390-dark.png) |
|---|---|

![The verification log at 1440 px](screenshots/verification-1440-light.png)
![Add conversations, Automatic, dark](screenshots/automatic-1440-dark.png)

## When to use / when not to

- Use when a competition, a course or a lab asks the team to show how it used AI tools and how it checked their
  answers, and the members already work with Claude Code, Codex, Gemini CLI, ChatGPT or Claude projects.
- Use on a site behind `google-signin-team-gate`: the log is for the members only, and who owns a conversation comes
  from the session or from the member's upload key.
- Use when members want to read each other's work with AI: what was asked, what came back, what was decided.
- Not for a public site, and not for a team whose members have not agreed. Nothing goes up without each member's own
  yes, and a member who says no is simply not on the tab.
- Not a transcript archive for compliance: a member can delete their own conversations, and `#no-log` keeps one off.
- Not for chat between people: that is `team-chat`.

## What you get

| Path in `assets/` | What it is |
|---|---|
| `site/js/ailog.js` | the tab: people row, list (pins, projects by state, chats), conversation, Add conversations dialog, keys; `createAiLog()` |
| `site/js/ailog-parse.js` | reads Codex, Claude Code, Gemini CLI, ChatGPT and `site-ai-log/1` records; `hide()` (keys, passwords, contacts with `MASK_CONTACTS`); row keys; the cut into requests. Shared by the browser, the scripts and the server |
| `site/js/ailog-md.js` | `renderSafe()`: Markdown of a message with no raw HTML, no images, links only to http(s) and other conversations; KaTeX when the site has it |
| `site/js/ailog-strings.js`, `ailog-util.js` | every word in English and Korean, added to `i18n.js`; asking the API; "Loading" and "Try again" come from `load.js` |
| `site/js/verify.js` | the Verification sub-tab: filters, search, Copy table, CSV, deep links |
| `site/css/ailog.css`, `verify.css` | all styles, on the design system's tokens; class names start with `ai-` and `vf-` |
| `site/ailog-pane.html` | the pane and the dialog to paste into `index.html` |
| `lib/conversations.js` | D1: five tables made on first use, saving only new messages, paging, pins, upload keys (`SCOPES`), the day's limit |
| `lib/upload-gate.js` | lets a request with a member's upload key reach its upload address, and nothing else (`UPLOAD`) |
| `functions/api/conversations.js`, `ailog.js`, `pins.js`, `ailog-key.js` | the endpoints ([references/api.md](references/api.md)) |
| `conversations/` | `README.md` (the format), `FOR-LLM.md` (for a member's assistant), `SETUP.md` (for the member), `sources.js` (optional list of threads) |
| `tools/ailog_push.mjs` | the automatic upload: `on`, `hook`, `watch`, `run`, `status`, `off`. Node 18+, no packages |
| `tools/ailog_read.mjs`, `ailog_cloud.sh` | what a person was shown in a Claude project thread; one line that switches a cloud thread on |
| `tools/ailog_export.mjs` | choose conversations and leave messages out by hand, then add the files on the site |
| `build_verification.py`, `verification/` | `verification/<id>/<id>-<topic>.csv` → `/data/verification.json`, and `--check`; the README and the header line |
| `tools/verification_table.py` | the appendix table for a report written outside the site |
| `tools/test-ailog.mjs` | **94 checks**: every reader, hiding, the server on an in-memory D1, keys at the gate, the scripts on a made-up home (Node 22.13+, a few seconds) |
| `tools/test-ailog-md.mjs` | **14 checks per Markdown engine**: nothing in a message can act on the page (14 with the demo's stand-in, 28 with marked 15.0.12 too) |
| `tools/test_verification.py` | **31 checks** of the build, the check and the table (26 in a site, where the demo is not) |
| `tools/test-ailog-ui.mjs` | **45 checks** in Chromium on the demo: order, panes, pins, a new message, keys, phones, Korean, no network. Runs in this library only |
| `demo/` | three made-up members, fourteen made-up conversations about "Heat flow in a rod", nine verification rows, the API inside the page |

## Steps

1. Have the base in place: `team-site-setup` (`build.py`, the `DB` binding, `site/data/team.json`), `cloudflare-free-plan`
   (`lib/store.js`, `api.js`, `meter.js`, `site.js`), `team-site-design-system` (`tokens.css`, `components.css`,
   `doc.css`, `i18n.js`, `load.js`, `sheet.js`, `still.js`, `theme.js`, the header) and `google-signin-team-gate`. Fetch marked (and
   KaTeX, for math) into `site/vendor/` with `lecture-notes-reader/assets/fetch-vendor.sh`; never commit them.
2. Copy `assets/lib/*` → `lib/`, `assets/functions/api/*` → `functions/api/`, `assets/site/js/*` → `site/js/`,
   `assets/site/css/*` → `site/css/` (linked after `doc.css`), `assets/conversations/` → `conversations/`,
   `assets/verification/` → `verification/`, `assets/tools/*` → `tools/`, `assets/build_verification.py` beside `build.py`.
3. Let upload keys in. In `functions/_middleware.js`, right after the line for public files:

   ```js
   import { uploadGate } from "../lib/upload-gate.js";
   // …
   if (PUBLIC.has(path) || PUBLIC_ICON.test(path)) return secure(await next());
   const up = await uploadGate(ctx);
   if (up) return secure(up);
   ```

4. Put the page together: the pane and the dialog of `site/ailog-pane.html` into `index.html`, a header tab
   `<a role="tab" href="#ai" data-i18n="tab.ai">AI log</a>`, and in the app script:

   ```js
   import "./ailog-strings.js";                 // before wireLangButton()
   import { createAiLog } from "./ailog.js";
   const ailog = createAiLog({ team, me: () => currentMember }); // team.json; { id } of the signed-in member
   function route() {                           // on hashchange, and once at the start
     const ours = ailog.route(location.hash);   // true for #ai, #ai/<member>[/<id>], #ai/checks[/…]
     // show #pane-ai when ours, else the tab of the address
   }
   ```

5. Wire the build: `from build_verification import verification, check_verification`, a step
   `"verification": verification` (→ `dist/data/verification.json`), and `check_verification(team)` in `--check`
   ([references/verification.md](references/verification.md)).
6. Fill the placeholders: `{{SITE_ORIGIN}}` and `{{PAGES_PROJECT}}` in `tools/ailog_push.mjs`, `{{TIMEZONE}}` and
   `{{PAGES_PROJECT}}` in `tools/ailog_export.mjs`, `{{REPO_NAME}}` and `{{PAGES_PROJECT}}` in `tools/ailog_cloud.sh`, and
   `{{SITE_NAME}}`, `{{SITE_ORIGIN}}`, `{{REPO}}`, `{{REPO_NAME}}`, `{{PAGES_PROJECT}}`, `{{TEAM_LANGUAGE}}` in
   `conversations/*.md`. Add `.claude/settings.local.json` and `.gemini/` to `.gitignore`: the hooks are written there.
7. Decide with the user, and write it down: `MASK_CONTACTS` (hide email addresses and phone numbers, `true` as
   shipped; [references/privacy.md](references/privacy.md)) and `KOREAN` in `ailog_push.mjs` (the consent text in
   Korean too). Add the three rule lines of [references/teammates.md](references/teammates.md) to `rules/records.md`
   and the row to the table in `AGENTS.md`.
8. Count the cost: a line for the AI log in `cloudflare-free-plan`'s `tools/cost.mjs`
   ([references/api.md](references/api.md)).
9. Run the tests: `node tools/test-ailog.mjs`, `node tools/test-ailog-md.mjs`, `python3 tools/test_verification.py`,
   `python3 build_verification.py --check`.
10. Deploy. Signed out, `GET /api/conversations` answers 401 and `POST /api/ailog` without a key answers 401. Signed in:
    **Add conversations → Automatic → Copy a new key**, then on the same computer
    `node tools/ailog_push.mjs on --tool claude-code`, read it, `… --agreed`, `run --dry`, and a new conversation in the
    repository's folder shows on the tab within a few minutes.
11. Bring teammates in with `conversations/SETUP.md`, one at a time, and only with their yes
    ([references/teammates.md](references/teammates.md)).

## Rules

- **Nothing goes up without the member's own yes**, to the text the script prints. In a Claude project thread the yes is
  the member's message in that thread. Nobody switches on someone else.
- **An assistant never reads, copies, retells or commits a conversation, and never prints a key.** The scripts move
  conversations as they were; the key goes from the site to the clipboard to the script.
- **No AI in the upload path.** Records are read as JSON lines; an upload costs no tokens.
- **Keys and passwords are always hidden**, in the browser, in the scripts and on the server again. Contacts follow
  `MASK_CONTACTS`, one switch for all three.
- **A key adds; it never reads or deletes.** One member, the kinds in its `scope`, one address each. Only its hash is kept;
  the page never shows it.
- **Only conversations held in the repository's folder** go up automatically, begun after the switch-on (or `--from`).
- **A member deletes only their own**, and a deleted conversation never comes back by itself.
- **Only new messages are written**; the same message sent twice changes nothing.
- **Automatic uploads stop at 20,000 rows a day.** Over the free plan's limit the whole database stops.
- **The page asks once a minute, only while the tab is on screen.** The text being read never jumps.
- **On a computer the page stands still**; the conversation and the list scroll on their own and stop at their ends. On a
  phone the page scrolls, the list comes first, and the way back sticks under the header.
- **Class names start with `ai-` and `vf-`.** A bare `.chat` was taken over by the team chat's panel.
- **Nothing in a message can act on the page**: `renderSafe`, never `innerHTML` of raw text.
- **Verification rows are never deleted**; a wrong result stays, marked `rejected`. `pr-checks` guards the format.

## Configuration

| Name | Where | Meaning | Example |
|---|---|---|---|
| `{{SITE_ORIGIN}}` | `tools/ailog_push.mjs`, `conversations/*.md` | where the scripts send (`AILOG_SITE` overrides) | `https://example-lab.pages.dev` |
| `{{PAGES_PROJECT}}` | `tools/ailog_*`, `conversations/*.md` | names `~/.config/<name>-ai-log` and the clock job | `example-lab` |
| `{{TIMEZONE}}` | `tools/ailog_export.mjs` | times in `list` and `show` (`AILOG_TZ` overrides); the page uses `team.program.timeZone` | `Asia/Seoul` |
| `{{REPO}}`, `{{REPO_NAME}}` | `conversations/*.md`, `tools/ailog_cloud.sh` | the repository, and its name part (a cloud thread clones it to `/home/user/<name>`) | `example-org/example-lab`, `example-lab` |
| `{{SITE_NAME}}`, `{{TEAM_LANGUAGE}}` | `conversations/*.md` | the site's name; the language assistants talk in | `Example Lab`, `Korean` |
| `MASK_CONTACTS` | `site/js/ailog-parse.js` | hide email addresses and phone numbers too | `true` |
| `KOREAN` | `tools/ailog_push.mjs` | print the consent text in Korean after the English | `true` |
| `kinds` | `createAiLog({ kinds })` | the kinds an upload key may add; checkboxes appear when more than one | `["ailog"]` |
| `SCOPES`, `UPLOAD` | `lib/conversations.js`, `lib/upload-gate.js` | the kinds of record, and the address of each | `["ailog"]`, `{ "/api/ailog": "ailog" }` |
| `renderMd`, `timeZone`, `checks` | `createAiLog` | Markdown renderer, zone of the times, where the rows are | `renderSafe`, team's zone, `/data/verification.json` |
| `PAGE`, `MAX_ITEMS`, `MAX_TEXT`, `DAY_ROWS`, `MAX_KEYS`, `MAX_PINS` | `lib/conversations.js` | messages per answer, conversations and keys per member, the day's rows | 150, 500, 400,000, 20,000, 5, 50 |
| `EVERY`, `SILENT` | `site/js/ailog.js` | how often the tab asks; when a silent "working" thread shows as done | 60 s, 1 h |
| `EVERY`, quiet time | `tools/ailog_push.mjs` | upload while a conversation goes on; after it falls quiet | 30 min, 3 min |
| `THREAD_TOOLS` | `tools/ailog_read.mjs` | the prefix of a Claude project thread's own tools in its record | `/^mcp__hearthbot__/` |
| members | `site/data/team.json` | id, name, `colorId` (the dots) | `alex` Alex 7, `blair` Blair 10, `casey` Casey 6 |

The upload key is not configuration: each member makes their own on the site. It is never a placeholder, never in a
file of the repository, and in the cloud it is a network secret that the member saves themselves.

## Not included here

- **Run records.** Other kinds of record can use the same keys: a key's `scope`, `SCOPES` and the `UPLOAD` map are made for
  that. The skill `run-records` adds simulation runs that way (scope `sim`, `POST /api/run`). For a kind of your own, add its
  name and address there and write its table and function.
- **Search inside messages**: the list searches titles and project names only ([references/design.md](references/design.md)).
- **Cursor and other tools' records**: `cursor` and `other` are accepted in the `site-ai-log/1` format, but there is no
  reader for their files ([conversations/FOR-LLM.md](assets/conversations/FOR-LLM.md), section C).
- **A run on Cloudflare itself.** The server code ran on an in-memory D1 and a local server; the source site ran the
  same code on Cloudflare.

## Self-check before shipping

- [ ] `node tools/test-ailog.mjs` → `✓ all 94 AI log tests passed` (also with `MASK_CONTACTS = false`, if the team chose
      that); `node tools/test-ailog-md.mjs` → `✓ all 14 Markdown checks passed` with marked found;
      `python3 tools/test_verification.py` → no failure; `python3 build_verification.py --check` → 0 problems.
- [ ] Signed out: the tab's API answers 401. With a deleted key, `POST /api/ailog` answers 401 at once.
- [ ] A new key goes to the clipboard and is nowhere on screen; Safari copies it too.
- [ ] `ailog_push.mjs on` without `--agreed` switches nothing on (`status` says off) and its text says what the switch
      `MASK_CONTACTS` really does.
- [ ] A conversation in the repository's folder shows within a few minutes of a quiet answer; one outside the folder,
      or with `#no-log`, never does. `run --dry` names what would go.
- [ ] Two members on two devices: a new message shows on the other within a minute, and the text being read does not
      move. A pin shows on the member's other device.
- [ ] A long conversation opens at its end; scrolling up brings the earlier messages without a jump.
- [ ] Widths 390, 760, 761, 1100, 1440 and a window lower than 521 px, light and dark: no sideways scroll; on a computer
      only the panes scroll; on a phone the back bar stays under the header.
- [ ] Network off: "Couldn't load" with **Try again**, never an empty list.
- [ ] Korean: every label from `ailog-strings.js`, dates as `1/19 (화)`.
- [ ] No real conversation, name, address or key in a screenshot, a test or the demo.
- [ ] In this library: `node tools/test-ailog-ui.mjs` (45 checks), `node tools/check-ui.mjs`, `bash tools/privacy-scan.sh`.

The demo needs the skills beside it, so serve the **repository root**:

```bash
python3 -m http.server 8123 --bind 127.0.0.1        # from the repository root
# http://127.0.0.1:8123/skills/ai-log/assets/demo/                Alex signed in, 2027-01-21 10:00
#   ?fresh=1 begins again · ?member=blair another member · ?net=off, ?net=refuse no connection, no good answer
#   #ai/alex/fit-cooling-curve a project thread · #ai/alex/read-thermocouple-log a Codex chat · #ai/checks the rows
#   in the console: demo.say("…") adds an answer to "Plot the bench run", as an upload would
python3 build_verification.py --root demo --out .   # in assets/, after a change of the demo's rows
```

## References

- [references/design.md](references/design.md): the list, a conversation, states, read marks, scrolling, phones, names.
- [references/upload.md](references/upload.md): keys, the gate, the script, hooks, timings, Claude project threads in
  the cloud, the dialog.
- [references/privacy.md](references/privacy.md): what is always hidden, the contact switch and the source's choice,
  what stays on the computer.
- [references/api.md](references/api.md): endpoints, refusals, tables, limits, and what a day costs on the free plan.
- [references/verification.md](references/verification.md): the rows, the build, the page, `pr-checks`.
- [references/teammates.md](references/teammates.md): the two guides, how to ask, the rule lines for the repository.
- [references/decisions.md](references/decisions.md): what was chosen, what was changed after trying, and the port.
- [assets/conversations/FOR-LLM.md](assets/conversations/FOR-LLM.md), [SETUP.md](assets/conversations/SETUP.md),
  [README.md](assets/conversations/README.md), [verification/README.md](assets/verification/README.md): the pages that go
  into the team's repository.
- [cloudflare-free-plan](../cloudflare-free-plan/SKILL.md): the limits, `store.js`, `api.js`, `cost.mjs`.
- [team-site-design-system/references/mobile.md](../team-site-design-system/references/mobile.md): the phone rules
  followed here.

Origin: built from the AI log tab of the NAND Capstone 2026 Winter team site (December 2026), where the team's Claude
project threads went up this way every day; generalised here with made-up members and conversations.
