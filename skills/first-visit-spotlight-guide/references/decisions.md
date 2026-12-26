# Decisions, and what was tried first

From the source site's spec for the guide (November 2026), its git history and the earlier project it was modelled on.
"Before → after" where the design changed.

## Where it came from

The owner asked for a tour "only on a teammate's real first visit, after they've logged in and we know who they are",
explaining that the calendar is linked to their school account and how the site works, "popup feel", modelled on the
tutorial of an earlier game-like project. That tutorial had the right mechanics and the wrong look for a quiet,
document-like team site.

| Kept from the earlier tutorial | Changed for this site |
|---|---|
| A spotlight over the **real** page: a dim layer with a rounded hole (`box-shadow: 0 0 0 200vmax`) | Dim `rgba(12,14,34,.64)` → neutral `rgba(0,0,0,.55)`; hole radius 16 → 12 px |
| The rest of the page can't be clicked | Five transparent blocker `div`s around and over the hole → the app wrapper made `inert` (also blocks focus and screen readers) |
| Title + one or two sentences, Skip, Back / Next, dots | 8-bit box (black, 2 px white border, 4 px radius, hard shadow), yellow pixel title, blinking cursor → the site's paper card: one hairline, 14 px radius, soft shadow, 15 px type |
| Skip at the top right, 44 px | A fixed button in the window's corner → a text button inside the panel's title row |
| Next as the strong button | Red 3D button → the site's blue pill |
| Arrow keys, Enter, Esc, focus trapped | same |
| The box places itself where it doesn't cover the hole | It also slid toward the centre and could narrow itself to fit beside the hole → whole panel or nothing: below, above, right, left, else bottom with a shortened hole, else centred |
| Phones: docked at the bottom above the safe area | same, as a sheet with 14 px top corners |
| Reduced motion: no animation | same |
| | A dashed white outline that pulsed around the hole and confetti at the end → none; a 1 px white hairline at 60 % |

## Timeline

1. **The guide (Nov 17–18).** Spotlight tour of the calendar, the tabs and the header, started about 400 ms after a member
   picked their name in "Who are you?", once per member per browser (`localStorage`), never by itself for the owner,
   reopened from "Site guide" in that dialog. Eight steps, always English.
2. **Phones say it differently (Nov 23).** Phones had no "New event" button and no intro, so steps that mentioned them
   were wrong there. → `text` can be a function of the screen: "Tap an empty slot" without "or New event", and no
   "replay the intro" on phones.
3. **Google sign-in (Nov 23).** "Who are you?" went away: the account says who it is. → The tour starts on the
   member's first signed-in visit on a device, and "Site guide" moved to the name menu.
4. **One thing at a time (Nov 23).** In an iPhone browser, "Add to Home Screen" (once per member, kept in D1) opens
   first, and the tour follows when it closes. Inside the installed app the notifications sheet opens once instead of
   the tour. Both conditions belong to ios-webapp-push and have changed since: Add to Home Screen now comes at each new visit
   until the app has been opened, on Android too, and the app asks its question without the sheet. The order stayed.
5. **Chapters (Dec 24).** The one tour named the parts of the site in a sentence each. The owner found that far too brief: every
   part should be explained in detail, on its own tab, as if one had pressed it. → A chapter for every tab, which opens every sub-tab and explains it, a list with ticks, and "About this page" on the page
   itself. The tour of six steps is gone.
6. **New features (Dec 24).** What was added was told in a chat, if at all. The owner asked for what games do after an update: the
   new thing presents itself once, at its own place, on a phone and on a computer each. → `NEWS`, numbered, with the light and the
   engine of the chapters.

## Rules that came from use

- **Nothing is written while it is open.** The page under it is inert; a step can point at "New event" but not press it.
- **Closing counts as seen.** Someone who closed the guide does not want it again; it is one tap away. Of new features only those
  that were shown count, because a feature that was never on the screen has not been told.
- **Once on a computer and once in the app.** The two look different (no question mark, other buttons), and a feature is often
  only useful on one of them.
- **The owner is a member too.** Version 1 left them out, because they built the site. With assistants writing the code, the owner
  has not seen a new feature either. `noAuto` is there for a site that wants it.
- **Never over something the member came for.** An opening from a notification stays quiet, and so does one with a half-written
  text.
- **Spotlight what is visible.** A step whose element is hidden at this width spotlights its container (`alt`), or shows
  centred without a hole.
- **Tabs are spotlit by their words.** A header tab's link is the full 52 px bar height; the hole around the words reads
  as "this tab", the box read as "this whole bar".
- **Never under the header.** The header is sticky; a hole below it is clipped at its bottom edge, and the page scrolls
  so the target sits between the header and the panel.
- **Nothing cut off at 375 × 600.** The smallest phone in the spec. The sheet's max height is the screen minus 72 px and
  scrolls inside if it ever has to.
- **No address in a step.** "Your school Google account", never the address itself.

## From version 1 to version 2 of this skill

| Version 1 | Version 2 | Why |
|---|---|---|
| `steps`, one tour | `chapters` and `news` | see the timeline |
| `serverSeen`, `markSeen` with the gate's `/api/me` | `guide-state.js` with `/api/guide` | ticks, the open step and two numbers do not fit into one yes or no |
| Skip and dots | the cross, and "Calendar 2 / 3" | with this many steps dots say nothing, and in a chapter Skip could mean the step or all of it |
| the language given to `text` with the name | `text: (phone) => …` | only the list greets by name |
| `home: { pane, hash }` | each step has its own `go` | a chapter moves through the site |
| `site_guide_v1_<id>` | `site_guide_v2_<id>` | another form |

A site that comes from version 1: write the tour's steps into the chapters of their tabs, add `/api/guide`, pass `had` (what
`/api/me` says of `guide`), so that members who know the site get only what is new. Keep `"guide"` in the gate's `ONCE` as long as
`had` is read. The class names that are gone: `.guide-skip`, `.guide-dots`, `.guide-sr`.

## Changes made in version 1 (not in the source)

- **Seen on the server too.** The source kept "seen" in the browser only. Here `markSeen` posts
  `{ seen: "guide" }` to `/api/me` and `serverSeen` reads it back (google-signin-team-gate keeps it in D1 by member id),
  so a second device or the installed app does not start the tour again.
- **Configuration instead of site constants.** Steps, the owner list, the app wrapper, the header, the home pane, the
  menu item, the storage key and the button words are options; the source had them in the file.
- **`first-visit.js`** holds the order (install sheet → app sheet → guide) that lived in the source's main script.
- **Storage key** `site_guide_v1_<id>` (the source used its own prefix), and the menu link class is `.guide-link`.
- **English only → English and Korean.** The header now changes its language, so a tour in the other language would point at
  words that are not there. The steps carry both side by side, so nobody can change one and forget the other.
- **"Site guide" moved from the name menu to the bell's sheet.** The header no longer shows anybody's name; the name, the
  guide and Sign out stand together at the foot of the sheet that the bell opens.
