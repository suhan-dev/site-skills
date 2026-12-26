# Team chat: design

Document style, like the rest of the site: no bubbles and no boxes. Name and time on one line, the message under it, a
quote as a hairline on the left. Colours come only from `team-site-design-system` tokens.

## 1. Where it opens

| Width | Shape | Page |
|---|---|---|
| ≥ 1100 px | Panel on the right, 380 px, under the header (in the reader, whose top line scrolls away, from the top) | The text makes room at once, without sliding: `html.chat-open` sets `--side: 380px`, `.app` gets `padding-right: var(--side)` and `.bar` the same as a negative margin, so the header keeps its width and no tab or button moves. The reader's `.rd-main` stays in the middle of what is left. A bar fixed at the bottom of the window (if the site has one) sets `--rb` to its height and the panel ends above it. No shadow. |
| 761–1099 px | Panel on the right, 380 px, under the header (`--chat-top` = the header's bottom, kept in place on scroll) | The panel covers the page's right edge. Shadow `-18px 0 40px -32px rgba(0,0,0,.35)`. |
| ≤ 760 px | Sheet from the bottom, full width, from 44 px below the top (or the safe-area top if larger) to the bottom edge. While the keyboard is up: from `max(safe-area top, 10px)` to the top of the keyboard | Dimmed with a scrim `rgba(0,0,0,.28)`. The page behind is locked (`lockPage`, it does not move under a finger) and returns to its scroll position on close. A tap on the scrim or the 44 px strip closes; so does a pull down (§1a). |

```
≥ 1100 px                                                ≤ 760 px
┌──────────────────────────────────────────────────┐    ┌───────────────────────┐
│ header (stays where it is)                       │    │       ▔▔▔▔ grab       │
├────────────────────────────────┬─────────────────┤    │ Team chat   All│2   × │
│ page (makes room, 380 px)      │ Team chat All│2 ×│    │ Today                 │
│                                │ ● Blair 21:40   │    │ ● Alex 09:12   Delete │
│ …a passage that two people     │   message       │    │   ┃ A1 › 2. Two ideas │
│   ‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾  │ ● Alex 09:12    │    │   ┃ a passage that…   │
│   read differently…            │   ┃ quote       │    │   ┃ Go to text →      │
│   ‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾             │   ┃ Go to text →│    │   message             │
│                                │   message       │    │                       │
│                                ├─────────────────┤    ├───────────────────────┤
│                                │ (Message…)    ⬆ │    │ (Message the team)  ⬆ │
└────────────────────────────────┴─────────────────┘    └───────────────────────┘
```

Motion: the panel slides in from the right (`translateX(100%)` → 0), the sheet from below (`translateY(100%)` → 0),
both 280 ms `cubic-bezier(.2,.8,.2,1)`; with reduced motion, no transition. Closing hides it after 260 ms. The page
beside the panel does not slide with it: text that changes its width at every frame reflows at every frame.

### 1a. Phone sheet: lock, keyboard, close

| Part | Value |
|---|---|
| Page behind | `lockPage()` on open, `unlockPage()` on close (`sheet.js` from the design system); `scrollY` saved on open and restored on close if it moved more than 2 px |
| Keyboard | `.chat.kb` while `visualViewport.height < innerHeight − 120`: `--vv-t`, `--vv-h` from `visualViewport`, top gap 10 px, composer bottom padding 8 px. Measured on `visualViewport` `resize`/`scroll` and on the composer's focus and blur at 0, 120, 400, 800 ms |
| Pull to close | `pullToClose(box, { scroller: () => list, close })`: from the head, or from the list when it is at the top; decided after 8 px, down only, not with text selected; closes past 110 px or on a flick (> 36 px, > 0.55 px/ms); otherwise springs back in 260 ms |
| Close | blurs the composer first (the keyboard goes down with the sheet) |
| Turned or resized across 760 px while open | locks or unlocks the page to match |

## 2. Header button

- `.chat-btn`: the standard 30 px icon button (44 px on phones) with an 18 px speech bubble (stroke 1.6).
- Open: `aria-expanded=true`, the bubble in `--accent`.
- Unread: `.chat-dot` grows from the design system's 8 px dot into a count: 14 px tall pill, min 14 px wide, 0 3 px,
  radius 7, `--accent` with a 2 px `--paper` ring, 9.5 px 600 `--on-accent` tabular figures, at `top: calc(50% - 14px);
  left: calc(50% + 2px)`. It lies over the button and takes no room. 1 to 9, then "9+". A message that could not be
  sent turns it into "!" on `--bad`, with the label "Team chat, a message is not sent yet".
  Unread = messages from others that this browser has not listed: an id above `site_chat_seen`, and not among the ids
  in `site_chat_also` (read in This page while older ones were not). The server keeps how far the member has read on
  any device (`chat_read`), so a phone and a computer agree. A first visit starts with nothing unread. The label
  becomes "Team chat, 3 new" (팀 채팅, 새 메시지 3개).
- The button opens **All**; a tap on a marked passage opens **This page**.
- Order on the right of the header: bell · language · light and dark · **chat** · Catch up.

## 3. Panel head

| Part | Desktop | Phone |
|---|---|---|
| Grab handle | none | 36 × 5 px, radius 3, `--fill2`, 6 px from the top |
| Head padding | 12 10 10 20 px, hairline `--sep` under it | 4 6 8 16 px |
| Title "Team chat" | 15 px, 650, −.01em | 17 px |
| Tabs (All · This page n) | Segmented: track `--fill`, radius 8, 2 px inset; buttons 26 px, 0 10 px, 12.5 px 500 `--ink2`; selected `--seg-on`, `--ink`, `0 1px 2px rgba(0,0,0,.08)` | 30 px, 0 12 px, 13 px |
| Count after "This page" | 600, `--accent`; hidden at 0 | same |
| Search (magnifier) | 30 px circle before ×, margin 0 −8 0 −4 px; `--accent` while searching | 44 px |
| Search field | Takes the place of the title and the tabs (`.chat.finding`): 30 px pill, radius 15, `--fill`, 0 12 px, 13 px, no border | 34 px, 16 px text |
| Close × | 30 px circle, 15 px icon, stroke 2 | 44 px |
| Status line | "No connection. Trying again." when the server does not answer; "Chat isn't connected yet. Copy still works." only when it has no database or no `/api/messages`. 12.5 px `--ink3`, 10 20 px, hairline under. It takes its room from the list, which stays at its end | 10 16 px |
| Narrow (≤ 340 px) | | The title goes; the tabs and the two buttons need the room |

**This page** lists only comments whose `page` is on screen now (every visible `[data-chat-page]` with its
`data-chat-also`, plus the event the chat was opened from), and the answers to them. It follows tab, chapter and week
changes. A plain message written there brings back All, so what was just written is in sight.

**Search** looks for every word typed, in any order and either case (Korean letters compared after NFC), in the
messages that are loaded (the newest 500 and what came since): their words, the quoted passage, its title and the
author's name. "No message has these words." when none does. A tap on a result closes the search and shows it among the
others. Esc or the magnifier again closes it.

## 4. Messages

| Part | Value |
|---|---|
| List padding | 6 20 14 px (phones 4 16 12 px), scrolls on its own and stops dead at its ends (`overscroll-behavior: none`) |
| Day label | Scrolls with its messages (not sticky: a label pinned to the top sat over the message under it). 11.5 px 600 +.02em `--ink4`, padding 12 0 6 px, no background. "Today", "Yesterday", else "Mon, Dec 22" / "12월 22일 (월)" |
| Item | 9 px above, 10 px below; a `.5px --sep` hairline between items |
| Name line | 12.5 px: 7 px dot in the member colour (`--gc-N`), name 600 `--ink` (your own: `--accent`), time `--ink4` tabular |
| Edited | "edited" (수정됨) after the time, 11.5 px `--ink4` |
| Actions | At the right end, 12 px `--ink4` (phones 13 px, 18 px apart, a 40 px tap area). Your own: **Edit** · **Delete**; others': **Reply**. They show under the mouse, or on a phone after a tap on the message; their room is always there, so nothing moves. Delete: first press "Delete?" in `--bad` 600 for 3 s, the second deletes |
| Not sent yet | Pale (opacity .5) while on its way. When it could not go: "Not sent yet" in `--bad` in place of the time, and **Try again** · **Delete** in `--accent`, always shown |
| Answer | Above the text, as a quote: the answered member's name (or "Deleted message") and its first words, 2 lines; a press goes to that message and flashes it |
| New messages from here | Over the first message that was unread when the chat was opened: 11.5 px 600 `--accent` between two `.5px` lines; the list opens there. No hairline on the message under it |
| Text | 14 px / 1.5 (phones 15 px), 14 px left indent (under the name, past the dot), `pre-wrap`, `keep-all` for Korean, `overflow-wrap: anywhere`. `https://` links in `--accent` |
| Quote | 14 px indent, 2 px `--sep2` left rule (hover: `--accent`), 10 px inside. Where: 11.5 px 600 `--ink4`, one line with an ellipsis ("A1 Sample chapter › 2. Two ideas"). The words: 13 px / 1.45 `--ink3`, at most 3 lines. "Go to text →" 12 px 500 `--accent` |
| Flash | A message opened from a mark, an answer or a notification: `--accent` at 12 % fading out over 1.6 s |
| Empty | 13.5 px / 1.55 `--ink3`, 28 px padding: how to write or comment (touch wording on touch screens) |

## 5. Composer

| Part | Desktop | Phone |
|---|---|---|
| Area | 10 20 12 px + safe area, hairline above | 8 16 px, bottom `max(12px, var(--sab))` (8 px while the keyboard is up), `--card` |
| Quoted passage, answer or edit | 2 px `--accent` rule; "Commenting on", "Reply to Blair" or "Editing" 11.5 px 600 `--accent`; the words 13 px / 1.4 `--ink3`, 2 lines; × 28 px circle `--ink4`. While editing the arrow saves and × gives the field back to what was there before | × 36 px |
| Field | Pill, radius 18, `.5px --sep2`, 8 12 px, 14 px / 1.4, 36 px min, grows to 132 px. Focus: border `--accent` 60 %, ring 3 px `--accent` 16 % | 16 px text (no zoom on focus), 38 px min, 8 14 px |
| Send | 32 px `--accent` circle, white up arrow 16 px stroke 2.4; disabled while sending (opacity .5) | 34 px |
| Error | 12 px `--bad` under the field, hidden when empty: "A message holds 4,000 characters at most.", "Couldn't save. Try again." | |

Keys: Enter sends and Shift+Enter is a new line with a keyboard; on touch screens Enter is a new line and the arrow
sends. Enter never sends while a Korean syllable is being composed. Esc ends an edit or a reply.

Nothing written gets lost: a message is in the list at once and waits in this browser (`site_unsent`) until the server
has it; the half-written text, the quoted passage and the answer are kept there too, so a reload or another tab finds
them. A message that waits goes out by itself, once, when there is a connection again.

## 6. Copy · Comment bar

| | Mouse | Touch |
|---|---|---|
| Buttons | Copy · Comment | **Comment only** (the phone's own menu already has Copy), with a 17 px speech-bubble icon before the word |
| Where | Centred 8 px above the selection's first line; under its last line when that would hide under the header; kept 8 px inside the window (and clear of an open panel) | Docked: fixed, centred, `calc(16px + var(--sab))` above the bottom, so the phone's own menu by the words stays usable. When the selection ends in the bottom 120 px: `.up`, `calc(safe-area top + 12px)` from the top |
| Size | 34 px tall, radius 9, 0 4 px; buttons 0 11 px, 13 px 500 | 44 px tall, radius 22, 0 4 px; the button 0 20 0 16 px, radius 20, 15 px, icon gap 8 px |
| Look | `#1d1d1f` (dark mode `#3a3a3c`), white text, shadow `0 8px 24px rgba(0,0,0,.22)` + `.5px` white 8 % ring, a `.5px` white 28 % divider 16 px tall. Fades in over 140 ms | same, no divider |
| Shows | 10 ms after mouse-up or Shift-select | 400 ms after the selection settles; the passage is captured then, because a tap on the bar may clear the selection before the click |

Copy (mouse only) writes to the clipboard, shows "Copied" alone for 0.9 s, then hides. Comment captures the passage,
clears the selection, opens the chat with the quote in the composer and focuses the field. The bar never appears for a selection
outside a `[data-chat-page]` root.

## 7. Marks in the text

- `mark.cm-mark`: no background, the text's own colour, an underline 1.5 px in `--accent` at 55 %, offset 3 px,
  `skip-ink: none`. Hover: `--accent` at 9 % behind it. Title "Show the comment".
- One mark per text node, so a passage across bold, links or several paragraphs still underlines. Math (KaTeX) is never
  split.
- A tap on a mark (without a selection) opens the chat on **This page** and flashes the comment.
- A link in a message to one of the site's own tabs opens there, in the same window (on phones a chapter in the reader
  too); other addresses open in a new tab. An address ends before Korean letters, closing brackets and punctuation, and
  full-width or typographic marks.
- **Go to text** opens the tab, chapter or week first if needed, scrolls the mark to the centre and flashes it
  (`--accent` 22 % fading over 1.8 s). On a phone the sheet closes first.
- Printing hides the chat and the bar, and drops the underline.

## 8. Words

All words are in `chat-strings.js`, English and Korean with the same keys, and follow the header's EN | KO button; the
header button's own word is `chat` in `i18n.js`. Dates ("Mon, Dec 22" · "12월 22일 (월)") and times use the team's time zone
(`TIMEZONE`), not the browser's. Korean: noun phrases on controls (보내기, 삭제 확인, 고치기, 답장), 합니다 in sentences.
