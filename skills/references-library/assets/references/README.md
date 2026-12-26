# references

Material for {{PROJECT_TITLE}}. The site's References tab reads this folder.

- Link lists use the form `- [Name](url) — description`. End the description with `(unverified)` or `(verified)` and
  the site shows a mark.
- Papers go into [papers.csv](papers.csv), one row each. Put your id in `read_by` when you have read it, and a one-line
  memo in `note`.
- A paper that somebody has read gets a note in [notes/](notes/): one file per paper, one line in `notes.csv`. Start from
  `notes/_template.md`; how to write it stands in [notes/README.md](notes/README.md).
- A longer text over many papers (what one group has done, what is known on one question) goes into `surveys/<name>.md`.
- Do not upload paper PDFs (copyright; `.gitignore` blocks them and the build check fails on them). Link the DOI.
  Keep your own copy outside the repository.
- How we searched, and what we left out: [HOW-WE-SEARCHED.md](HOW-WE-SEARCHED.md).

## Project links
- [Name of the page](https://example.org/) — what it is and why it matters. (unverified)

## Background reading
- [Name of the page](https://example.org/) — one line. (unverified)
