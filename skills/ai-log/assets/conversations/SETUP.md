# Put your AI conversations on the AI log (one page, for every member)

Your AI does the work. You paste one line and press a few buttons. It takes about ten minutes, once.

**Paste this into your AI** (write your own name):

```
Set me up for https://github.com/{{REPO}}: follow AGENTS.md, then conversations/FOR-LLM.md to switch on automatic upload to the AI log. I am Alex. Talk to me in {{TEAM_LANGUAGE}}.
```

If GitHub asks you to sign in, use the account that was invited to the repository. Then do the part for your tool:

- [Claude Code, Codex or Gemini CLI on your computer](#a-on-your-computer)
- [A Claude project in the cloud](#b-a-claude-project-in-the-cloud) (threads on claude.ai/code or in the Claude app)
- [Web chats](#c-web-chats-chatgpt-gemini-claude) (ChatGPT, Gemini, Claude)

## Before you say yes

- **What goes up:** what you typed and what the AI answered, on the **AI log** tab of {{SITE_NAME}}. Not the contents
  of files, not command output.
- **Keys and passwords are hidden.** Email addresses and phone numbers are hidden too, unless your team switched that off
  (`MASK_CONTACTS`); your AI shows you which before you say yes. Only the members can open the page, after signing in.
- **To leave a conversation out:** write `#no-log` in it. Nothing more of it goes up; what is up already you delete on the
  site (**Delete** beside its title).
- **To switch it off:** tell your AI "switch off the AI log upload". Or on the site: **AI log → Add conversations →
  Automatic → Delete** next to your key. That stops every upload with it at once.

## A. On your computer

1. Your AI shows you what goes up. Answer yes.
2. Open the site **on the same computer**: {{SITE_ORIGIN}}, and sign in.
3. Press **AI log → Add conversations → Automatic**, then **Copy a new key** once.
4. Go back to your AI and say "copied". Do not paste the key; the AI's script takes it from the clipboard.
5. **Codex only:** type `/hooks` in Codex and approve the new hook.
6. Start a new conversation in the repository's folder. Only conversations that begin after this go up. For earlier
   ones, tell your AI from which day.

| Tool | Does it work? |
|---|---|
| Claude Code | Threads of a Claude project in the cloud went up this way every day on the site this skill comes from. On a member's own computer it was not tried there (unverified) |
| Codex, Gemini CLI | Made from their documentation; not tried there yet (unverified). If nothing shows up, tell your AI "use section B of FOR-LLM.md" and tell the site's admin |

## B. A Claude project in the cloud

Do this on a computer, not on a phone. The key goes into **Claude's settings, not into the site** and not into the
chat. Once for your Claude account:

1. **On the site** ({{SITE_ORIGIN}}): **AI log → Add conversations → Automatic → Copy a new key**, once.
2. **On https://claude.ai/code**, open your project and press the gear at the top (**Project settings**), then
   **Environment**.
3. Under **Repositories in every thread**, press **Add** and choose `{{REPO}}`, if it is not there.
4. Next to **Cloud environment**, press **Edit → Network secrets → Add secret**.
   - **Secret type:** leave **Bearer**.
   - **Allowed websites:** the host of {{SITE_ORIGIN}}, without `https://`
   - **Value** (at the bottom, under **Custom headers**): paste the key.
5. Press **Add**, then **Done**, then **Save changes**. All three.

The names of these buttons are those of December 2026; Claude's settings may move them.

Then once in every thread that should go up, **type this in the thread yourself**:

```
Follow section F of conversations/FOR-LLM.md and switch on the AI log upload in this thread.
```

It shows what goes up; answer yes. The whole thread goes up, from its first message.

## C. Web chats (ChatGPT, Gemini, Claude)

There is no automatic way. On the site press **AI log → Add conversations → Files** and follow the steps there. For
ChatGPT: **Settings → Data controls → Export data** in ChatGPT, then **Choose files** on the site and tick only the
conversations about this project (unverified: nobody has tried the export yet).

## If you get stuck

| What happens | What to do |
|---|---|
| I cannot find **Value** | It is on claude.ai, not on the site: part B, steps 2 and 4 |
| The key does not work (`401`), or the thread says it is not saved | Only **Add** was pressed. Do **Add → Done → Save changes** again. It works about a minute later |
| I pressed **Copy a new key** several times | Each press makes a new key, and only the last one is on the clipboard. Use that one, and press **Delete** next to those that say "not used yet" |
| I pasted the key into a chat or a file | **Delete** that key on the site and make a new one |
| Claude says the step was blocked | Type "Please switch it on in this thread" yourself, in that thread. Claude needs to see your own words |
| Nothing shows on the site | Wait a few minutes after an answer. Then ask your AI: "check the AI log upload status" |
