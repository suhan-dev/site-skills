# Bringing teammates in

The AI log is only as good as the conversations on it, and every one of them is a member's own. This page is about
asking for them in a way people can say yes or no to, and about the lines that hold their assistants to it.

## The two pages that go into the repository

| File | For | What it does |
|---|---|---|
| `conversations/SETUP.md` | the member | one page: a line to paste into their AI, what goes up and what does not, the buttons to press on the site and in Claude's settings, a table of what goes wrong |
| `conversations/FOR-LLM.md` | the member's assistant | sections A to F, one per way in; the rules (no upload before the yes, never print a key, never read or copy a conversation); every command; a table of errors |

The member does not read FOR-LLM.md and the assistant does not need SETUP.md: each says what the other one does, and
sends there. Both name the site with `{{SITE_ORIGIN}}`, the repository with `{{REPO}}`, and the language of the
conversation with `{{TEAM_LANGUAGE}}`; fill them when you copy.

The entry the assistant reads first (`AGENTS.md` of `team-project-playbook`) needs one row in its table "What to read
for what you are about to do":

```
| share AI conversations, or note how an AI answer was checked | [rules/records.md](rules/records.md), then [conversations/FOR-LLM.md](conversations/FOR-LLM.md) |
```

## How to ask

1. Show the tab first, with your own conversations on it. A filled log explains itself; an empty one asks for trust.
2. Send `conversations/SETUP.md`. The paste line makes their assistant do the work: it runs `ailog_push.mjs on`, which
   prints what goes up, and **switches nothing on**.
3. The member reads that text and answers. Only then: **Copy a new key** on the site, "copied" to the assistant,
   `on … --agreed`. In a Claude project thread the yes is the member's own message in that thread; a yes passed on by
   another assistant does not count, and Claude's auto mode refuses the step without it.
4. Nobody is switched on by someone else, and a no is fine: the tab says "<name> hasn't added any conversations yet"
   for that member, and Add conversations stays there for later.

Off again is one sentence to the assistant ("switch off the AI log upload"), or **Delete** next to the key on the site.
`#no-log` in a conversation keeps that one off from then on.

## Lines for `rules/records.md`

Add these to the team's rules on the day the AI log goes in. The template of `team-project-playbook` uses U1 to U9 and
Q1 to Q9, so they are numbered U10, Q10 and Q11 here; take the next free numbers if the team has added rules since. A
U rule needs `From:` one of team, competition, law, privacy, repository; a Q rule stays open until the team settles it
(`rules/open.md`).

```markdown
- **U10. A member's AI conversations go on the site only after that member said yes.** The scripts send them. An assistant never copies, retells or commits a conversation, and never prints, writes or pastes an upload key.
  For: everyone | From: privacy, a conversation holds what one person typed | Record: conversations/FOR-LLM.md | Files: conversations/** tools/ailog_*.mjs | Check: none
- **Q10. In the AI log, email addresses and phone numbers are hidden as well as keys and passwords.** `MASK_CONTACTS` in `site/js/ailog-parse.js` is `true`. A team that wants them shown in its signed-in log sets it to `false`, and this line says so.
  For: everyone | From: ? | Record: template of the ai-log skill | Files: site/js/ailog-parse.js | Check: tools/test-ailog.mjs
- **Q11. A result taken from an AI tool or a paper gets one row in `verification/<id>/<id>-<topic>.csv`, with how it was checked.** Rows are never deleted; a wrong result stays, marked `rejected`.
  For: everyone | From: ? | Record: verification/README.md | Files: verification/** | Check: build_verification.py
```

Why Q10 is a Q rule and not a U rule: whether contacts are shown is the team's call, made in the open, not a rule of
privacy law. The source site's admin decided to show them; another team may well decide the other way
([privacy.md](privacy.md)). Why Q11 is a Q: a competition may require it (then it becomes a U rule `From: competition`),
or a team may simply want it.

`tools/rules.py` of the playbook checks that every `Files:` pattern matches a file and every `Check:` exists, so add
the lines after the files are in.

## When the members use different tools

| A member uses | They do |
|---|---|
| Claude Code, Codex or Gemini CLI on a computer | SETUP.md, part A: one key, one hook |
| Claude projects in the cloud | part B: the key once as a network secret, then one line in each thread |
| ChatGPT or another web chat | part C: an export now and then, through Add conversations → Files |
| a tool that keeps records and has no reader here | their assistant tells the admin where the files are (FOR-LLM.md, section C); a reader is one short function in `READERS` of `ailog-parse.js` |
| nothing they want to share | nothing; the verification log still takes their rows |
