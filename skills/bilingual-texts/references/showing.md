# How the site shows two languages

The rules that the reading tabs of the source site share. `lecture-notes-reader` (chapters), `team-reports` (reports) and
`references-library` (paper notes) have the code; this page is for a view of your own.

## Files

- The build writes the original to `data/<tab>.json` and the second language to a file of its own, `data/<tab>-ko.json`. A page in
  English never asks for the second file, and a page in Korean asks for it once.
- The second file holds only what is different: `{"<id>": {"title", "md"}}`. Date, status, authors and order come from the
  original, so they cannot disagree.
- A list shows the translated title and line of an entry, or the original where there is none.

## Which language

1. An address may ask for one: `#reports/<id>/ko` and `/en`, `reader.html?lang=ko`. Links in comments use it, because a comment
   was written on one of the two texts.
2. Otherwise the site's language (`LANG` of `i18n.js`).
3. No translation: the original, with "Korean version to come" in the small line under the title. No banner.
4. A press on EN | KO takes the `/ko` or `/en` out of the address (`history.replaceState`), and the site's language holds again.

A text says its language in the markup (`lang="ko"` on the text, or on each section when a chapter holds both), so that the browser
breaks lines and a screen reader speaks correctly. Korean breaks between words only: `word-break: keep-all`.

## The place stays

Both texts have the same headings and paragraphs, so a place is "section 5, block 3, 40 % down", not a number of pixels:

```js
const at = placeNow(text, line());   // before: what stands at the reading line, a quarter down the window
draw(otherLanguage);
goPlace(textNow, at, line);          // after: the same block at the same height
```

`text-place.js` in `lecture-notes-reader` does this, and keeps the place of each text for the next visit under one key for both
languages.

Ids of headings come from the **original**, so that an address (`#h1-3`, `#key-results`) opens the same section in both.

## When the second file does not come

The original stays, and a short line says "The Korean text couldn't be loaded." for a moment. An empty page or an English page
without a word would both be wrong. A tab that has not drawn anything yet shows the usual "Couldn't load this." with **Try again**
(`load.js` in `team-site-design-system`).

## Comments and links

- Comments on a marked passage belong to the text they were made on: the page key is `report/<id>` for the original and
  `report/<id>/ko` for the translation. The panel shows both (`data-chat-page`, `data-chat-also`), and a click on a comment opens the
  text in its language.
- A chapter that holds both languages at once marks itself with `data-chat-mixed`; the comment then takes the language of its
  section.
- **Copy link** copies the address without a language: whoever opens it reads in their own.

## Search

A search looks through the texts of the site's language and through the originals, and says so when the second file is not there. A hit
in an original that is shown translated has to open at the same section: again by position, not by words.
