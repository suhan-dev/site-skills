# What is hidden, and who sees what

A conversation with an AI tool holds whatever its member typed: a token pasted to debug a request, a password in a
config file, a teammate's address. This page says what never reaches the site, what is a team's choice, and why.

## Who can read the AI log

Only the signed-in members of the site (`google-signin-team-gate`: the addresses on `ALLOWED_EMAILS`). Everyone sees every
member's conversations; that is the point of the tab. Each member can delete only their own. A deleted conversation
leaves a mark (`{"gone":1}`) so that automatic uploads do not bring it back; its messages are gone from D1.

## Always hidden: keys, tokens and passwords

`hide()` in `assets/site/js/ailog-parse.js` replaces them with `[key]` and `[password]`. It runs in three places, so no
single sender can skip it: in the browser before Add conversations sends, in `tools/ailog_push.mjs` and
`tools/ailog_export.mjs` before anything leaves the computer, and on the server again (`lib/conversations.js`).

| Hidden as | What it matches |
|---|---|
| `[key]` | the site's own upload keys (`sitelog_…`), `sk-…` keys (16 or more characters with a digit somewhere, so a link word such as `sk-learn-tutorial` stays), GitHub tokens (`ghp_`, `gho_`, `ghu_`, `ghs_`, `ghr_` and the fine-grained ones), Google API keys (`AIza…`), AWS access key ids (`AKIA…`), Slack tokens (`xox?-…`), PEM private key blocks, JSON web tokens (`eyJ….….`) |
| `[password]` | `password`, `passwd`, `pwd` and the Korean words for password, followed by `:` or `=` and four or more characters |

`build_verification.py` refuses the same values in `verification/` files, whatever the site's switch says: those files
are in the repository.

What is never read at all: file contents, command output, tool calls and their results, the AI's reasoning, system text
the tools put in front of a message, memory. Only what the member typed and what the AI answered.

## A team's choice: email addresses and phone numbers

`MASK_CONTACTS` at the top of `ailog-parse.js`, **`true` as shipped**: addresses become `[email]`, phone numbers
`[phone]`. One switch for the browser, the scripts and the server, so a page or a sender cannot ask for less than the
site decided. The text that `ailog_push.mjs on` shows the member before their yes and the words in the dialog follow the
switch, so nobody is told something else than what happens; `SETUP.md` sends the member to that text.

**The source site set it to `false`.** Its admin decided that in the AI log only keys and passwords are hidden, and the
team's rules said so (a rule line "only keys and passwords are hidden; email addresses and phone numbers stay as they
were written", For everyone). The log was readable by three signed-in members only, and every teammate was told before
they said yes.

Reasons a team may turn masking off, after they talked about it:

- The log is a record. A conversation about contacting a supplier, booking a lab slot or writing to a course office
  reads wrong with `[email]` where the address was, and the address may be the very thing that was checked.
- The phone rule has false positives in technical text. It hides any three groups of digits whose last has four
  (`sizes 40 120 1024`, `steps 100 200 3000`, `mesh 12 345 6789 nodes` all become `[phone]`), and eleven digits that begin
  like a Korean mobile number, written as one block. Dates, times, DOIs and version numbers stay. In a log of numerical work that can
  remove numbers that matter.
- Only the members can open the page, and they already have each other's contacts.

Reasons to keep it on, which is why it is the default here:

- A conversation may hold the contacts of people who are not members and never agreed to be on any site.
- A member says yes once, for months of conversations; nobody re-reads each one for an address.
- Turning masking on later does not clean what is already up.

If a team turns it off: set `MASK_CONTACTS = false`, say so in the rules (the Q line in
[teammates.md](teammates.md) becomes the team's), and run `node tools/test-ailog.mjs`: it passes with either value
and checks what each one means (94 checks both ways). `tools/ailog_export.mjs show` then marks messages with `HAS A CONTACT`, so a member who chooses by hand can see them.

## What stays on the member's computer

- The home folder is written as `~`, other user folders as `/Users/…`; the account name never leaves.
- A conversation held outside the repository's folder is never read by the automatic upload.
- `#no-log` in a member's message keeps the whole conversation off from then on.
- The key is in `~/.config/{{PAGES_PROJECT}}-ai-log/config.json`, readable only by the member (mode 600). In the cloud it
  is a network secret and not in any file.

## What an assistant may never do

These are rules for the assistants in the team's repository (the lines are in [teammates.md](teammates.md)):

- Switch uploads on before the member said yes to the text the script prints.
- Copy, retell, commit or quote a member's conversation; the scripts move it, the assistant does not read it.
- Print, write or paste an upload key. The member copies it on the site; the script takes it from the clipboard.

## The demo

Every conversation in `assets/demo/` is invented: three made-up members asking an assistant about a made-up project,
"Heat flow in a rod". No real conversation, name, address or key is in this skill.
