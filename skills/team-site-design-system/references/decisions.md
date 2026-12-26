# Design decisions: before → after

From the source site's history. Each line: what it looked like, what it became, and why. A later line can change an earlier
one; [design.md](design.md) describes what holds. Reasons marked *(inferred)* are our reading.

## November 2026

| Before | After | Why |
|---|---|---|
| A first version with a password form and default styling | Apple-style system colours, light and dark, EN/KO, week calendar, a new sign-in page and link preview | The owner judged the first deployed look "graphically poor" and asked for a restrained, high-end look with good fonts. |
| Boxed cards with borders around every block | Hairline rows (`.card` = a rule on top), document layout | "No boxes": boxes made the site look like a template; hairlines read as a calm document. |
| Number pairs ("Week 3", "12/22 – 12/28") breaking across lines | `white-space: nowrap` on every label–number pair, `keep-all` for Korean | A pair split over two lines is misread. |
| A home "band": project line, four KPI tiles, a 10-week bar, a cell picture, "Replay intro" link | The calendar directly under the header (the site name replayed the intro then; since December it leads home: scroll-3d-intro) | The band pushed the calendar below the fold and repeated what the calendar shows. |
| Dark mode near black with bright lines | Apple greys (`#1c1c1e` / `#2c2c2e`) with fainter hairlines (`.07` / `.11` white) | Pure black with bright lines was harsh; Apple's dark greys are softer. |
| Tabs that ran under the header buttons at some widths | Three-column grid with `minmax(max-content,1fr)` sides; tabs move over instead of overlapping; small phones close up | Nothing in the header may ever overlap or be cut off. |
| Phone tap targets of 26–32 px | 44 px everywhere (real or invisible `::after`), tabs inside the page margins, fading edges on sideways strips | Apple's HIG minimum; teammates use phones. |
| Centred dialogs on phones that overlapped, panned sideways and zoomed on focus | Bottom sheets with their own vertical scroll, 16 px inputs, Start/End one row each | The event editor was unusable on iPhone. |
| Desktop tabs whose edges did not line up with the header | Rules and edges aligned with the header, a clearer type hierarchy, a reading measure, a contents column that follows the reading | Polish for desktop without changing phones. |
| "EN \| KO" as two buttons side by side | One language button that reads EN or KO (a tap switches), and a chat button with an unread dot after the theme button | Make room for the team chat without crowding the phone header. See `team-chat`. |
| Sheets padded by `env(safe-area-inset-bottom)` only | `--sab`: the larger of `env()` and `--home` (34 px, set in the iPhone Home Screen app) | In the installed app `env()` is 0 without `viewport-fit=cover`, yet the page runs under the home indicator; the chat's composer touched it. |
| `overflow:hidden` on the page while the chat sheet was open | `lockPage()`: `html.locked` plus a touch guard that lets a finger move only what can still scroll, for the chat and every dialog | On iPhone the page still slid behind the sheet under a finger, which felt broken. `body{position:fixed}` was not used: it jumps the page and moves the sticky header. |
| Sheets closed only with × (dialogs also on the dim area) | Tap outside or pull down closes every sheet; a 44 px strip above the chat sheet to tap; no half-height state | How sheets close in iOS, asked for by the team. |
| Copy · Comment docked at the bottom on touch screens | One Comment button (no Copy), at the bottom, or at the top when the selection is low | The phone's own selection menu already has Copy; two menus overlapped. |

## December 2026

### Scrolling and windows

| Before | After | Why |
|---|---|---|
| `overscroll-behavior: contain` on lists and sheets; the page itself sprang at both ends | `overscroll-behavior: none` on every scroll area and `still.js` in `<head>`; on touch devices `<body>` scrolls instead of the window | Pulled past its end, the page went further than its top and came back like a spring, which the team disliked. `contain` still springs, and in an app on the iPhone's Home Screen the window does so whatever it is told. An element with a scroll of its own obeys. The price: a tap on the clock no longer scrolls to the top, and the browser no longer remembers the place for a reload. Not yet confirmed on a real iPhone. |
| `.main{min-height:calc(100vh - 110px)}`: a page with little on it still scrolled a few pixels | `.app`, a column as tall as the window and no taller; `html.fits` on a page that fits | What is all in view should not move. |
| A list that fits its box swallowed the wheel | `data-fits` hands the wheel on to the page; `data-on` does the same for a finger at the end of an area that fills the screen, between two touches | The page seemed stuck while the pointer stood on a short list. |
| A click on the dialog element closed it, whatever was in it | `closeOutside()`: only a press that begins **and** ends outside; `data-keep` keeps the window open while something is not saved | A drag that ended outside, or one tap beside the sheet, threw away what was written. |
| A pull always moved the sheet | `data-nopull` on what a finger marks (the grid of a poll) | Marking downwards closed the sheet. |
| The page behind was held on phones only | `lockPage()` at every width, with the room of the scrollbar kept | On a computer the wheel moved the page under an open window. Without the kept room the page jumped sideways when the scrollbar went. |
| The site followed the device until somebody pressed the button | What was seen last stays; the device is asked once, at the first opening | A site that turns dark at sunset by itself is not how it was left, and the button seemed not to hold. |
| Several sets of colours to pick from | One, in light and dark | The people who had the choice asked for it to go, and one look is one thing to check on every screen. |
| The scrollbar came and went with the length of the tab | Its room is kept at all times | On a Mac with a mouse and on Windows the whole site twitched sideways at every press on a tab. |
| The kept room of the scrollbar stayed white beside an open window | `html.locked:not(.still)` has the colour of the dimmed page | No dim layer reaches that room: it belongs to the window, not to the page. |
| One scroll position for all tabs | `places.js`: each tab opens where it was left, set before the first paint | A tab opened in its middle, or jumped to its top a moment later. |
| The chat beside the page narrowed the header too | Only the text makes room | The buttons of the header slid away under the pointer that had just pressed one of them. |
| An empty count in a tab kept its margin | `.n:empty{display:none}`; one gap for the whole row | The gaps between the sub-tabs were uneven. |
| The strip with the clock kept the page's colour while a sheet dimmed the page | `paintStatusBar()` gives it the dimmed colour (`theme-color`, the page's background and an element at the top edge) | A bright strip over a dimmed page looked broken on phones with a Dynamic Island. |
| `theme-color` `#f5f5f7` and `#000000` | The paper colours, `#ffffff` and `#1c1c1e` | The strip takes the colour of the page below it. |

### Header, controls and type

| Before | After | Why |
|---|---|---|
| Name pill (its menu held the tour), sign-out icon, bell, language, theme and chat in the header | Bell, EN \| KO, light/dark, chat, Catch up (`header-right.html`). Name, Site guide and Sign out are at the foot of the bell's sheet | The header keeps only what is used every day; the account is needed rarely. See `ios-webapp-push`. |
| Catch up had the picture of a folded map | An open book | It leads to reading. The picture of a map stood for something else once the site had a graph of its research *(inferred)*; the commit only names the map as what was wrong. |
| Tab in use: weight 600 and a 2 px line under it, 52 px tall | A 28 px capsule without fill or line; the tab in use has the darker ink and a `.3px` stroke | The heavier weight made the word wider, so the row moved with every press. |
| Selected segment and choice pill in weight 600 | The same weight, selected or not | The same: nothing may move when one chooses. |
| Buttons 32 px, on phones 44 px tall | 28 px, on phones 34 px, with an invisible 44 px area to tap (dialog actions 40 px) | Small controls leave the page to its content. The area, not the look, decides how easily a finger hits. *(inferred)* |
| Icon buttons 32 px, icons 18 px | 30 px and 17 px; on phones still 44 px | To match the smaller buttons. |
| ‹ Today › as three loose buttons | One capsule in `--fill` | It reads as one control, like Week \| Month beside it. *(inferred)* |
| A fill under the pointer on header buttons, ghost buttons and pills; hover rules for every device | The pointer only darkens the word or icon; hover rules stand in `@media (hover:hover)`; a **press** shades the control at once and fades within .5 s | On a phone the hover fill stayed after the tap and looked like a selected state. A press needs an answer, a resting pointer does not. |
| The button of an open window filled | In the accent colour | A fill now means "pressed". |
| Dialogs 20 px round, sheets 18 px; title 19 px / 700; fields 38 px tall, 10 px round | 14 px and 16 px; 17 px / 600; 32 px (44 px on phones), 8 px round | The windows follow the smaller controls and text of the page. *(inferred)* |
| Page title `clamp(26px, 2.6vw, 34px)`, card title 15 px, `.main` padded 36 / 56 px | `clamp(24px, 2.2vw, 28px)`, 14 px, 28 / 44 px | More of the content is in view. *(inferred)* |

### Words and colour

| Before | After | Why |
|---|---|---|
| Header, calendar, log, references and Theory in English in both modes (`data-lang-fixed`) | EN \| KO changes every word of the interface at once, without a reload. English stays in terms, names and the intro; the sign-in page followed later, with words of its own | One switch for the whole site. |
| English words in the features, some with a function to hand in another table | Both languages side by side in a file of each feature (`cal-strings.js` and so on), added to the tables of `i18n.js` | A feature can be added or left out with its words, and a missing translation is seen in review and by a test. |

### What did not come, and links

| Before | After | Why |
|---|---|---|
| A tab whose file did not come showed its empty state ("No matching papers", "No reports yet") until a reload | `load.js`: "Couldn't load this." with **Try again**; a failed ask is forgotten, so opening the tab again, the button or the connection coming back asks again (source commit `c7ce987`) | One lost connection made the site say something untrue about the team's work, and it stayed like that. |
| An error page or a sign-in page in place of the data was taken for the data | `is(d)` says what the data must hold; anything else counts as not loaded. After "sign in first" (401) the button reloads, which leads to the sign-in page (`c7ce987`) | An answer with status 200 is not yet the file. |
| No way to pass on the page one is reading from the installed app | **Copy link** in the small line of a paper note, a report, a chapter and in the reader (`2f3c229`) | A web app on the Home Screen has no address bar. |

## Rejected

- Neon colours, glow and bloom.
- Status dashboards on the home page (KPI rows, progress bars).
- Decorative project motifs on the home page (the cell picture, header icon).
- A "Who are you?" picker once Google sign-in told the site who you are.
- Helper text under controls that only repeats the label.
- A near-black night: see the row on dark mode above. Soft grey stays.
- Lines that say what one sees anyway.
- `overscroll-behavior: contain`: it keeps the scroll inside, and still springs.
- A script that only stops the finger at an end: after a flick the finger is gone, and the momentum still runs over it.
- A heavier weight, or an underline, for what is selected.
