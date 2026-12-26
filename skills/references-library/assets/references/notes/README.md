# notes: one file per paper

Name: `year-firstauthor-keyword.md`, lower case with hyphens, for example `2014-quill-filling-the-gap.md`. The name is the
address of the note on the site (`#refs/papers/2014-quill-filling-the-gap`) and the name of its tick in Catch up, so it never
changes. A second note on the same paper adds a word: `2014-quill-filling-the-gap-tables.md`.

1. Copy [_template.md](_template.md). The first line is the paper's title. The line under it is
   `Authors · Venue · Year · [DOI 10.…](https://doi.org/10.…)`; the site finds the paper in `papers.csv` by this DOI. The line in
   bold says what the paper showed, in one sentence with its number; the list shows it.
2. Read all pages and look at every figure as a picture: the text of a PDF has no curves in it. A value taken from a curve is
   marked "by eye".
3. Write in your own words. Copy no sentence and no figure (copyright). Say what is measured, what is simulated and what is
   assumed. Give every number its unit and its conditions.
4. The part "What it means for our work" says what we do with it. When we do nothing with it, it says that.
5. The last line says how far it was read: *Reading: full text, part or abstract. Figures: all seen, some seen, not seen.* A number
   that is only in an abstract does not go into a report: read the full text first.
6. Add the line to `../notes.csv`: `file,topic,evidence,read,org`. The words are the ones of `../words.json` (or of
   `research/map/config.json`, when the project has the research graph). Several in one cell are separated by `;`.
7. The Korean text goes into `<name>.ko.md` beside it, from `_template.ko.md`: the same headings, numbers and links in the same
   order. The title and the line under it stay as they are.

`python3 build_refs.py --check` says what is missing.
