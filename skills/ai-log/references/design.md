# The AI log tab: layout, states and phones

Everything here is in `assets/site/js/ailog.js` and `assets/site/css/ailog.css` unless another file is named. The tab
uses the design system's tokens and components (`team-site-design-system`): `.stick`, `.page-h`, `.segmented`, `.btn`,
`.dlg` and `doc.css` for the Markdown of a message. Only what is the AI log's own is described here.

## Why it looks like the Claude project app

Most of the source team's work ran in threads of a Claude project: a coordinator, threads that each do one piece, notes
between them, checklists, decision cards. People who already read that app every day should find the same things in the
same places, so the tab copies its layout: **the conversation on the left, the list on the right**, threads grouped by
project and by state. A plain chat (Codex, Claude Code, Gemini CLI, ChatGPT) has no state and goes in a list by date.

## The parts, top to bottom

| Part | What it does |
|---|---|
| Sub-tabs **Conversations / Verification** | `#ai` and `#ai/checks`. `.ai-tabs` inside `.stick`, so they stay under the header |
| The people row | one button per member of `team.json`: colour dot (`colorId`), name, number of conversations, a blue dot when one of them has something unread. `#ai/<member>` |
| **Add conversations** | only for a signed-in member (`me()`); opens the dialog ([upload.md](upload.md)) |
| The conversation (`#ai-conv`) | title, meta line, messages. Empty when nothing is picked on a phone |
| The list (`#ai-side`) | search, tool filter, Pinned, projects by state, chats |

The first member shown is the signed-in one if they have conversations, else the first member who has any. On a wide
screen with no conversation in the address, the first one of the list is opened (`ordered()`: pinned, then projects by
state, then chats), so the left side is never blank.

## The list

- **Search** appears when the member has more than 5 conversations. It looks at the title and the project name only:
  the messages are not in the list entry, and searching them would read every row of the database.
- **Tool filter** (`.ai-chips`) appears when the member used more than one tool: All, then each tool with its mark.
- **Pinned** comes first, in the order the conversations were pinned: the first pinned stays first. Pins are each
  member's own and live in D1 (`ai_pins`), so they are the same on every device; anyone may pin a teammate's
  conversation. At most 50 a member.
- **Projects**: one section per project name, with "As of <the newest sync>" beside it. Inside, foldable groups in the
  order **Ready for review, Waiting on <member>, Working, Stopped, Done**, each with its count. A group the reader
  folded stays folded when the list is drawn again.
- **Chats**: every conversation that is not a project thread, newest first.
- A row: the state mark (projects only), the title with a blue dot when unread, the time of the last message (today:
  `09:20`; earlier: `1/19 Tue`), the tool, and a pin button. With a mouse the pin shows on hover; on touch it is always
  there, with a 44 px target.

### States

The state is that of the thread's last answer (`update_type` in the thread's record, `tools/ailog_read.mjs`):
`review` (ready for review), `waiting` (needs the member), `working`, `done`, `stopped`. One rule is added on the page:
**a thread that says `working` and has been silent for an hour is shown as done** (`SILENT`, `settle()`), because a
thread stopped by a usage limit or a closed laptop never sends its last state, and a list full of "Working" that
nobody is working on is worse than one wrong "Done".

### Read and unread

What this browser has seen is kept in `localStorage` (`site_ai_read`): for each conversation the time of its newest
message when it was read to the end, and the time of the first visit for everything else. Nothing goes to the server:
it costs no rows, and "unread" is a matter of one screen. A conversation counts as read when the reader has scrolled
to its end while the page is visible (`seen()`).

## A conversation

- **Title** (`.page-h`) and the **meta line**: tool, project, state, number of messages, "As of" (when it was last
  synced), **Verification · N** when rows of the verification log name this conversation (a link to
  `#ai/checks/<id>`), **Pin / Unpin**, and **Delete** for the owner only. Delete asks once more in place ("Delete for
  everyone?") instead of a dialog.
- On a wide screen the title is sticky at the top of the conversation pane, so the reader always knows which one it is.
- **Messages.** The member's on the right in a tinted bubble with their name; the AI's on the left under its tool mark.
  A long message is cut at 520 px with **Show all**. Times are 24-hour, in the team's zone (`timeZone`); a day line
  ("Thu, Jan 21") stands before the first message of each day.
- **Checklists** (`steps`): the newest version of a list is shown where it was last sent; the older versions of the
  same list (same first line) fold under **Earlier versions (N)**. Marks: ✓ done, ✱ now, ○ to do.
- **Decision cards** (`ask`): the question, the options with their notes, **Recommended** on the one the AI proposed
  and **Chosen** on the one the member took.
- **Notes between threads** (`note`): one folded line with an arrow (in or out), who (the coordinator, another thread,
  the member's computer) and a link to that thread when it is on the site too.
- **Events**: a quiet grey line ("Marked ready for review 17:39").
- **New**: a blue line before the first message that came after the last visit, and a pill at the bottom ("2 new
  messages") while new messages arrive below the part being read.
- **Markdown** goes through `renderSafe` (`ailog-md.js`): no raw HTML, no images, links only to `https://`, `http://`
  and other conversations (`#ai/<member>/<id>`). The words were written by people and AI tools elsewhere, so nothing in
  them may act on the page. Math is set with KaTeX when the site has it (`/vendor/katex/`).
- A conversation is read **from its end**: the last 150 messages (`PAGE`), and the 150 before them when the reader
  scrolls within 500 px of the top. The text being read does not jump while older messages come in above it (`hold()`).

## Staying current

While the tab is on screen and the page visible, it asks once a minute for what changed (`EVERY`,
`GET /api/conversations?since=<rev>`), and again when the page becomes visible. Only changed entries come back; an open
conversation then fetches only its new rows (`&after=<rev>`). A count that differs from the list means something was
deleted, and the list is read whole. Nothing is asked while another tab is open.

## Scrolling and sizes

| Window | Layout |
|---|---|
| at least 761 × 521 | **The page does not scroll.** The pane fills the window below the header; the conversation and the list each scroll on their own (`overflow:hidden auto`, `overscroll-behavior:none`). The list column is 316 px plus the gutter, narrower below 1100 px |
| up to 760 wide (phones) | **The page scrolls** (the body, as everywhere on phones: `still.js`). The list first; a tap opens the conversation in its place, with a back bar **‹ Conversations** and the pin, sticky under the header. The sub-tabs and the people row are hidden while reading |
| wider than 760 but lower than 521 | the same two columns, but the page scrolls and the list sticks beside the conversation with its own scroll: a laptop window made very low has no room for a fixed pane |

Why the page itself stands still on a computer: two lists that each scroll, inside a page that also scrolls, scroll the
page when one of them reaches its end. With the page fixed, each pane stops at its own end.

Why the back bar sticks at `var(--bar-h, 82px)`: the design system's header is two rows on phones (82 px) and does not
set `--bar-h` (see its `SKILL.md`). A site that sets `--bar-h` gets its own height.

Code that scrolls asks `document.scrollingElement` on phones and `#ai-conv` on a computer (`scroller()`), never
`document.documentElement`: on touch devices the body is the scrolling element (`still.js`).

## Names

Every class starts with `ai-` (and `vf-` for the verification log). The first version used `.chat`, `.list` and `.msg`,
and the team chat's panel, loaded on the same page, took them over. The design system's own components keep their names.

## The Add conversations dialog

`.dlg` of the design system with a `.segmented` row of five tabs: **Codex**, **Claude Code**, **Gemini CLI** (each: choose
the tool's folder, tick conversations), **Files** (Claude project threads, and any `site-ai-log/1` or ChatGPT file) and
**Automatic** (upload keys). On a touch phone it says that the records are on the member's computer, because a phone
cannot open those folders. What each tab sends, and why the key is never shown: [upload.md](upload.md).

## Other languages

Every word is in `ailog-strings.js` (English and Korean), added to the design system's `i18n.js`. The page listens for
`site:lang` and draws itself again. Dates follow the language: `1/19 Tue` and `1/19 (화)`, `Tue, Jan 19` and
`1월 19일 (화)`. Another second language takes Korean's place there.

## Print

The list, the tabs, the buttons and the back bar are hidden; a printed conversation is the title, the meta line and the
messages.
