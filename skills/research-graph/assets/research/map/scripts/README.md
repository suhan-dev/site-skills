# The paper side of the research graph: points, citation lines, related lines

What the files hold, how they are made and how to make them again. Python 3, standard library only, except `places.py`
(numpy). No random numbers: the same input gives the same files.

## Conditions of the calculation

- Input: `references/notes/*.md` and `references/notes.csv` of the repository (one note per paper, written as
  `references-library` writes them: a title on the first line, the paper's DOI or link on one of the next lines).
- Reference lists: the OpenAlex works API (field `referenced_works`) and the Crossref works API (field `reference`), by DOI,
  without a key, a name or a mail address in the requests (User-Agent `paper-lookup/1.0`). Both lists of a paper are joined.
  Entries are compared by DOI, or by OpenAlex number when there is no DOI.
- Citations read in the papers themselves (optional): `cites_from_pdf.py` looks for the full titles of the other notes in
  plain-text copies of the PDFs and writes the pairs to `text/cites-from-pdf.csv`. The text copies never go into the repository.
- Overlap of two papers = shared references / square root of (length of list 1 × length of list 2). Lists with fewer than
  `MIN_LIST` (5) entries are not compared.
- Related line: overlap of at least `THRESHOLD` (0.15), at least `MIN_SHARED` (3) shared references, no citation between the
  two, and one of the two is among the `KEEP` (3) nearest papers of the other. Check the threshold on your own library: count
  how often two random papers share a topic, and how often two above the threshold do. A lower threshold adds pairs that are
  close to chance.
- Line weight: overlap / `FULL` (0.4), cut at 1. A citation has at least `CITE_MIN` (0.25).

## Commands

```
python3 fetch_refs.py <repo>/references                 # network: the reference lists, raw/refs.json and raw/ids.json
python3 retry_refs.py                                   # network: asks Crossref again for the lists it refused
python3 cites_from_pdf.py <repo>/references <folder>    # optional: a folder with index.csv and text/, the text copies
python3 build_papers.py <repo>/references [map folder]  # no network: papers.json, edges-papers.json, groups.json
python3 fetch_citing.py                                 # network: raw/citing.json, later papers that cite two or more of ours
python3 cited.py [map folder]                           # no network: cited.json, the small points
python3 places.py [map folder]                          # the places of the earlier flat view (numpy)
```

The map folder is `research/map/`, one level above the scripts; `<repo>` is the top folder. `build_papers.py` stops and names
the notes that have no sentence yet: add one line to `text/one-en.txt` and to `text/one-ko.txt` and run it again. It writes
`used_by` as 0; `merge_map.py` counts it.

## Joining both halves

```
python3 merge_map.py <repo> [map folder]                # no network; exit code 1 if something is wrong
```

It reads `ours.json`, `edges_ours.json` (written by hand), the paper files and `config.json`, and writes `edges.json`,
`counts.json` and the field `used_by`. The rules for the weights are at the top of the script. It refuses: ends that do not
exist, a line whose source file is not there, a line to a paper that its source does not cite, text in one language only, a
point without a line, a confirmed result without a verified row of the verification log, a report or a file of code that is not
there, a word of `config.json` → `never`, a mail address, a phone number, a path under `/mnt/` or `/tmp`. It warns about
nicknames and names that are too long to stand under a point.

## Files

| File | What it is |
|---|---|
| `papers.json` | one point per note. `main: false` marks the second or third note of a paper; its lines go to the note named in `same_as` |
| `edges-papers.json` | the types `cites` (from the later paper to the earlier one) and `related`; `overlap` and `shared` are the values behind the weight |
| `groups.json` | per topic: number of papers, papers per year, per kind of evidence, the most cited papers inside the library |
| `text/one-en.txt`, `text/one-ko.txt` | one sentence per note, written by hand from the note in the terms of [WORDS.md](../WORDS.md); copied unchanged |
| `text/cite-roles.txt` | how a later paper uses an earlier one, read in the paper itself: it becomes the reason of that citation line |
| `text/cites-from-pdf.csv` | citations found in the text copies of the papers (`cites_from_pdf.py`) |
| `raw/` | the reference lists as received; `raw/citing.json` the later papers that cite two or more of ours |
| `../cited.json` | the papers around ours without a note here. One line per work: OpenAlex number, DOI, title, year, ours that cite it, ours that it cites |

## Limits

- "Cited" means cited by the papers that have a note here. It is not the number of citations in the world, and older papers
  have had more time to collect them.
- Two papers without a line can still be close: a paper that neither index has a reference list for gets no related line.
  List those papers here after each run, so that a reader knows.
- The sentences say what the paper reports, as written in the note. Say here who wrote them and whether a person checked them.
- `year` is the year in the note, which can differ by one from the year in the file name (early access or print).
