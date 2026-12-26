---
name: lecture-notes-reader
description: Builds a lecture-notes reader for Markdown + KaTeX chapters, with numbered sections, equations and figures, cross-chapter links, a scroll-spy outline, resume-where-you-stopped, a phone section bar and print styles. Use for course notes on a static or Cloudflare Pages site.
---

# Lecture-notes reader

Chapters written in Markdown with KaTeX become numbered lecture notes on two surfaces: a Theory tab inside the app
(parts as sub-tabs), and a standalone reader page at `/theory/<part>/<chapter>`. The reader sets the text at 72
characters, keeps an outline of every part beside it, remembers where each chapter was left, and prints cleanly on A4. The controls of
both read in English or Korean, by the site's EN | KO button. A chapter can have a Korean version beside it, whole or section by
section; pressing the button then changes the text and keeps the passage one is reading.

![Reader at 1440 px, light](screenshots/reader-1440-light.png)

| | |
|---|---|
| ![Reader, dark](screenshots/reader-1440-dark.png) | ![Theory tab](screenshots/theory-tab-1440-light.png) |
| ![Phone with the section bar](screenshots/reader-390-light.png) | ![Phone contents open](screenshots/reader-contents-390-light.png) |
| ![Phone, dark, inline SVG figure](screenshots/reader-390-dark.png) | ![Print preview, A4](screenshots/reader-print-a4.png) |
| ![Reader in Korean: translated sections in Korean, the others in English](screenshots/reader-1440-light-ko.png) | ![Theory tab on a phone, naming the sections that are in Korean](screenshots/theory-tab-390-light-ko.png) |

Origin: built for a private team site (Nov 2026); every chapter here is a fresh sample.

## When to use / when not to

Use it when:
- a team or a course writes long technical notes (equations, figures, cross-references) in a Git repository and wants
  them readable on a site, on phones and on paper;
- numbers must stay right while chapters are edited (sections, equations and figures are numbered by the site);
- the site already uses the design system skill (`team-site-design-system`) or can load its `tokens.css`.

Do not use it when:
- you need a full book toolchain (PDF books, bibliographies, theorem environments): use Quarto, Jupyter Book or LaTeX;
- the content is a few short pages with no math: plain `.doc` Markdown from the design system is enough;
- you cannot serve a rewrite for `/theory/<part>/<chapter>` (then link to the tab only, `#theory/<part>/<chapter>`).

## What you get

| File | What it does |
|---|---|
| `assets/site/js/md.js` | Markdown → HTML with marked + KaTeX. Takes math out before marked, puts it back as KaTeX. Rewrites relative images and links. |
| `assets/site/js/chapter.js` | One chapter → numbered HTML for both surfaces: sections (H1.1), equations (`\tag`, `\label`, `\eqref`), figures ("Figure H1.1."), cross-chapter links, lazy sections, `fitWide` for wide formulas. `renderReport` does the same for a text without a label (1, 1.1, Figure 1), which `team-reports` uses. |
| `assets/site/js/text-place.js` | The reader's place in a text cut into sections: `sectionAt`, the kept place (`rd_at`; `site_text_at` for other texts, `textPlaces`), the same passage after a change of the language (`placeNow`, `goPlace`), `scrollToEl`. |
| `assets/site/js/reader.js` | The reader page: contents of all parts with scroll-spy, part line, previous / next (with "Previous part" / "Next part"), open at `#section` or the kept place, phone bar and sheet, EN \| KO (words and, where there is one, the Korean text), Copy link, theme toggle, print. |
| `assets/site/js/theory-tab.js` | The Theory tab: sub-tabs = parts, chapter list, "Open in reader" aimed at the section being read, keeps the place while reading, names the sections that are in Korean. |
| `assets/site/js/theory-strings.js` | Every word of the two pages in English and Korean, added to the tables of the design system's `i18n.js`. |
| `assets/site/reader.html` | The reader page template (`{{SITE_NAME}}`). |
| `assets/site/css/doc.css` | Shared Markdown styles (`.doc`), wide-formula number and edge fades. |
| `assets/site/css/reader.css` | The reader: layout at three widths, contents, title, text, equations, figures, phone bar and sheet, print. |
| `assets/site/css/theory.css` | The Theory tab. |
| `assets/lib/reader-route.js` | For the Pages middleware: `/theory/<a>/<b>` → `reader.html` (via `env.ASSETS`, as `/reader`). |
| `assets/build_theory.py` | Chapters folder → the lists `data/theory.json` and `data/theory-ko.json`, one file for each text (`data/theory/…`, `data/theory-ko/…`), figure copies. `--check` enforces the naming rules and that a Korean section matches its English one. Standard library only; with `.ko.md` files it needs `pairs.py` of [bilingual-texts](../bilingual-texts/SKILL.md) beside it. |
| `assets/check_chapters.mjs` | Lints chapters with the pinned KaTeX: parse errors, stray `$`, numbering, unresolved references, captions, images. |
| `assets/fetch-vendor.sh` | Downloads marked 15.0.12 and KaTeX 0.16.22 (MIT) from npm into `vendor/`. Not committed. |
| `assets/demo/` | Three sample chapters in two parts, one of them half in Korean and one whole, a Theory tab host page, `serve.mjs` (static server with the reader rewrite), `test-reader.mjs` (77 browser checks), `test-words.mjs` (7 checks of the words, no browser), `shoot-print.mjs`. |

## Steps

1. **Load the design system.** Copy `team-site-design-system/assets/tokens.css` (and `components.css` for the app
   page) into the site's `css/`, and `theme.js`, `i18n.js`, `sheet.js`, `still.js`, `load.js` and `link.js` into its `js/`. The
   reader needs both stylesheets and all six scripts: words, the page held behind the contents sheet, nothing that springs at
   an end, what stands there when the chapters did not come, Copy link.
2. **Copy the code.** `assets/site/js/*` → `site/js/`, `assets/site/css/*` → `site/css/`, `assets/site/reader.html`
   → `site/reader.html`. Replace `{{SITE_NAME}}` in `reader.html`. A site with `references-library` or `weekly-research-log`
   has an `md.js` already: keep the one of `references-library`, which serves all three. The one here lacks what the log imports.
3. **Get the libraries.** `bash assets/fetch-vendor.sh site` puts `vendor/marked/marked.esm.js` and `vendor/katex/`
   under `site/`. Check the two files exist; `md.js` imports `/vendor/marked/marked.esm.js` and loads
   `/vendor/katex/katex.min.js` on first use.
4. **Create the chapters folder.** `theory/sections.json` and one folder per part. Start from
   `assets/demo/theory/` and read [references/authoring.md](references/authoring.md).
5. **Build the data.** In the site build (Cloudflare Pages build command), run
   `python3 build_theory.py --src theory --out dist --repo <owner>/<repo> --check` after copying `site/` to `dist/`.
   Check `dist/data/theory.json` and `dist/data/theory/<part>/<chapter>.json` exist and `dist/repo/theory/<part>/figures/` holds the figures.
6. **Route the reader.** Put `assets/lib/reader-route.js` in `lib/` (not `functions/`, where it would become a route).
   With no other middleware: `functions/_middleware.js` = `export { onRequest } from "../lib/reader-route.js";`. Behind
   the sign-in gate (`google-signin-team-gate`), add `readerRewrite` to the gate's `REWRITES`, so it runs for signed-in
   requests only. Check: `curl -I` on
   `/theory/<part>/<chapter>` gives 200 HTML, and on a figure gives `image/svg+xml`.
7. **Mount the tab.** In the app page, add the pane markup (`#pane-theory` > `#th-tabs`, `#th-layout` > `#th-toc`,
   `#th-body`; see `assets/demo/index.html`), link `doc.css` and `theory.css`, and call `createTheory()` once; call
   `theory.show(part, chapter)` from your router for `#theory/<part>/<chapter>`.
8. **Korean versions (optional).** Copy `pairs.py` from [bilingual-texts](../bilingual-texts/SKILL.md) beside `build_theory.py`.
   Put `<chapter>.ko.md` beside a chapter, whole or with some of its sections
   ([authoring.md](references/authoring.md#a-korean-version)). Nothing else is to be switched on: without such a file the page
   never asks for `data/theory-ko.json`.
9. **Share the two choices.** The app saves light / dark under `site_theme` and the language under `site_lang` (design
   system `theme.js`, `i18n.js`); the reader reads and writes the same keys. A site in one language takes the button
   `#lang-btn` out of its header and out of `reader.html`; nothing else changes.
10. **Lint the chapters.** `node assets/check_chapters.mjs theory` must report 0 issues.
11. **Run the demo tests** (below) once on the skill as shipped, then point a copy at your site to check your chapters.
12. **Screenshots.** Shoot the reader at 1440 light and dark, 390 light with the bar, the phone contents open, the tab,
    and print; look at each one.

## Rules

- **Never number by hand in the HTML.** Numbers come only from `chapter.js`, so the tab, the reader and paper agree.
- **No boxes.** No card background, shadow or rounded panel. Parts are set apart by space, a roman numeral and a
  0.5 px hairline. Code and quotes are a 1.5 px left rule.
- **Measure in `ch`.** The text column is `minmax(0, 72ch)` at 17 px (tab: 70ch at 15 px).
- **Numbers are quiet.** Section, equation and list numbers are `--ink4`, tabular. Links are the only colour.
- **A wide formula never hides its number.** It scrolls on its own; the number moves under it. Nothing ever widens
  the page.
- **Measure sections, not headings,** for the scroll-spy and the kept place (lazy layout must stay lazy).
- **One place key for both surfaces** (`rd_at`), kept per chapter, 60 chapters at most, every access in `try/catch`.
- **The top of a chapter is not a place** and **the first 600 ms are not reading** (see decisions).
- **Phones get 44 px targets** everywhere, anchors clear the 48 px bar (`scroll-margin-top: 64px`).
- **Fetch `/reader`, not `/reader.html`,** in the rewrite (Pages redirects `.html`).
- **Figures are black on transparent** files or token-coloured inline SVG; never a white background.
- **A change of the language never loses the place.** The same section, the same block in it, the same depth into that block
  ([behaviour.md §7](references/behaviour.md#7-keeping-the-place)).
- **English addresses in both languages.** A translated section keeps the anchor of its English heading, so a link works
  whatever language the site is in.
- **What did not load says so,** with "Try again". It never looks like a tab without chapters.
- **Print is plain:** A4, black on white, no controls, nothing split.

## Configuration

| Name | Where | Meaning | Demo value |
|---|---|---|---|
| `{{SITE_NAME}}` | `reader.html` (title, `application-name`, first crumb) | site name | `Example Lab` |
| `--src` | `build_theory.py` | chapters folder | `assets/demo/theory` |
| `--root` | `build_theory.py` | that folder's path in the repository (for links) | `theory` |
| `--base` | `build_theory.py` | where figures are served | `/repo/` (demo `/`) |
| `--repo`, `--branch` | `build_theory.py` | GitHub repository for non-chapter links | empty (demo) |
| `READER_PATH` | `chapter.js` (+ `READER` in `reader-route.js`) | reader address prefix | `/theory/` |
| `THEME_KEY` | `reader.js`, inline script in `reader.html` | saved light / dark | `site_theme` |
| `AT_KEY`, `TEXT_KEY` | `text-place.js` | kept places of the chapters, and of other texts | `rd_at`, `site_text_at` |
| `place` | `createTheory({ place })` | the address on the site of a file that is not a chapter (a report, a paper note), or `null` for GitHub | none |
| `HOME` | `reader.js` | the tab's address for "Back to Theory" | `/#theory` |
| words | `theory-strings.js` | every word of the tab and the reader, in both tables with the same keys | `"th.reader": "Open in reader"` · `"읽기 화면에서 열기"` |

No secrets. Nothing here needs an environment variable.

## Self-check before shipping

```bash
bash assets/fetch-vendor.sh                                       # once
python3 assets/build_theory.py --src assets/demo/theory --out assets/demo --base / --no-images --check
node assets/check_chapters.mjs assets/demo/theory                 # 3 chapters and 2 Korean versions, 0 issues
node assets/demo/test-words.mjs                                   # 7 passed, 0 failed
node assets/demo/test-reader.mjs                                  # 82 checks passed (needs Playwright, about 20 s)
node assets/demo/serve.mjs 8123                                   # then open the two addresses below
```

- `http://localhost:8123/theory/heat/h1-heat-flow-in-a-rod` (reader) and `http://localhost:8123/#theory/heat/h1-heat-flow-in-a-rod` (tab).
- Widths: 1440, 1024, 390, 375 and 340. At each, no sideways page scroll; the wide formula H1.5 scrolls on its own.
- Light and dark, by the button and by the system. Figures invert in dark; inline SVG follows tokens.
- Phones: the bar names the section; the sheet opens at this chapter; Esc and the scrim close it; anchors land below the bar.
- EN | KO, in the tab and in the reader: the controls change in place, a chapter without a Korean version does not move by a
  line, one with a Korean version shows the same passage in the other language, and the choice made in one page holds in the other.
- Place: read to the middle, reload: back at the same spot. "Open in reader" from the tab opens at the same section.
- Print preview: A4, no contents, no controls, equations whole.
- Reduced motion: no flash on jumps, no turning chevron.
- `bash tools/privacy-scan.sh` and `node tools/check-skills.mjs` print only ✓.

The checker reports 0 issues on the demo chapters. Run `test-reader.mjs` after every change to the scripts or styles: it is
the one that sees a page.

## References

- [references/design.md](references/design.md): every size, weight, line height, colour token, margin and state, per width, with layout sketches; phone bar; print.
- [references/behaviour.md](references/behaviour.md): data shape, the numbering pipeline, lazy layout, fitWide, links, scroll-spy, the reading line, kept places, routing.
- [references/authoring.md](references/authoring.md): how to write a chapter (files, labels, math, figures, links, the checker).
- [references/decisions.md](references/decisions.md): why it is built this way, and the before → after history.
- [team-site-design-system/references/mobile.md](../team-site-design-system/references/mobile.md): the phone rules this skill follows (zoom, where scrolling is locked, sheets, keyboard, safe areas), with the code and the reason for each.
