# How to write a report

The form is what the site and the check need. The rest is what the source team agreed on after its first weeks, so that a report can be
read by somebody who was not there, and trusted by somebody who wants to do it again.

## Form

```markdown
# Cooling of a rod: 258 seconds, set by its length

- Date: 2026-03-09
- Status: draft
- Authors: Alex, Blair

**An aluminium rod of 0.5 m loses 63 % of its excess temperature in 258 s.**

## The model
```

- **Folder**: `report/YYYY-MM-DD_topic/`, lower-case letters, digits and hyphens. It is the address and never changes. A new edition
  of the same report changes the text in the same folder; a new question gets a new folder.
- **The list under the title** has these three English words in both languages. Leave out `Status` or `Authors` when there is nothing to
  say. `draft` and `final` are translated on the page; another word is shown as written.
- **Headings** without numbers. `##` is a section and stands in the contents, `###` a subsection.
- **Equations**: `$$ … \label{eq:x} $$` gets the next number, `\eqref{eq:x}` reads "(2)" and links to it. One that is never referred
  to needs no label and gets no number.
- **Pictures**: a paragraph with only `![What it shows](figures/x.svg)` becomes "Figure 1. What it shows". Refer to it as
  `Figure \ref{fig:x}`, by the file name. SVG in black on transparent: the page turns it light in the dark theme.
- **Sources**: a last section `## References` (Korean `## 참고문헌`) with a numbered list, and the number in the text: `[2]`, `[1, 3]`,
  `[2–4]`. The page links them both ways. Every report counts its sources anew.
- **Links** between reports are plain file links (`../2026-03-16_two-sensors/report.md`). They work on GitHub and stay in the tab on
  the site.
- **Korean**: `report.ko.md`, `figures/x.ko.svg` for a picture with words. See `bilingual-texts`.

Everything about Markdown, formulas and figures: `authoring.md` in `lecture-notes-reader`.

## What stands where

1. **Title**: what was found, with its main number, not the name of the topic.
2. **The result in bold**, in one or two sentences, with its conditions.
3. **The conditions in full**, before any result: every value with its unit and where it comes from, the version of the code, the seed of
   the random numbers, the machine and the time it took. Somebody else must get the same numbers from this section alone.
4. **Method, then result**, each figure with its conditions in the caption.
5. **What it does not show.** Assumed values, what the model leaves out, how far the numbers reach.
6. **Next**, one line per step, with who does it.

A long report begins with a table of its symbols and terms. A page `…_start-here` says which report answers what, and in which order to
read them; a page `…_from-zero` explains everything to a reader without any background.

## Rules for the text

- **Numbers come from the output of scripts** in the repository, never from a calculation in a chat or by hand.
- **A guess says that it is one**: "assumed", "our estimate", "read by eye from Fig. 2".
- **Professional wording**: the terms of the field, short complete sentences, no nicknames for methods, no praise. "The first" and
  "better than" need a proof that a report seldom has.
- **A prediction that was written down before the data came is never edited.** A better idea is a new prediction with its own date.
- **A correction says what was wrong**, in one line at the place, and in the pull request. A withdrawn number is named as withdrawn, so
  that nobody quotes it from an older print.
- **What an AI tool wrote or computed** is named, with how it was checked (`ai-log`).

## Before the pull request

- [ ] `python3 tools/build_reports.py --check`.
- [ ] Somebody who did not write it has read the preview, on a phone too.
- [ ] Every number in the text stands in a table, a figure or the output of a script.
- [ ] Nothing private: names of people outside the team, addresses, unpublished material of others.
- [ ] The guide (`catch-up`) has an item for it, if the site has one.
