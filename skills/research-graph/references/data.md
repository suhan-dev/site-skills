# The data

Where every file comes from, what it holds, and what the checks refuse. The demo's files (`assets/demo/repo/`,
`assets/demo/data/`) are complete examples of each.

```
references/notes/*.md, notes.csv ─┐
research/map/scripts/text/*.txt ──┼─ build_papers.py ─→ papers.json, edges-papers.json, groups.json
research/map/scripts/raw/*.json ──┘          (fetch_refs.py, retry_refs.py, fetch_citing.py fill raw/ from OpenAlex and Crossref)
ours.json, edges_ours.json ───────── merge_map.py ───→ edges.json, counts.json, papers.json (used_by)
papers.json + raw/ ───────────────── cited.py ───────→ cited.json
papers.json, ours.json, edges.json ─ places.py ──────→ places.json                  (the earlier flat view only)
all of research/map + notes ──────── build_graph.py ─→ dist/data/map.json, cited.json, cited-names.json
```

## Written by hand

**`research/map/config.json`**: the team's words.

| Key | Meaning | Example (the demo) |
|---|---|---|
| `topics` | `[{en, ko}]`; the English name is what `references/notes.csv` writes; the order is the order of the colours of the flat view | `{"en": "Contact at the ends", "ko": "…"}` |
| `evidence` | id → `{en, ko}`: what a paper rests on | `measurement`, `model`, `method`, `review` |
| `read` | how far a note was read; the page knows `full text`, `part`, `abstract` | as shipped |
| `reports` | where the report named in `links.report` is, `{id}` for its id; its Korean version is `<name>.ko.md` beside it | `research/reports/{id}.md` |
| `verification` | a glob of the CSV files of the verification log: columns `id` and `status` (`verified`, `pending`, `rejected`) | `verification/*/*.csv` |
| `nicknames` | `{en: [regex], ko: [regex]}`: words that WORDS.md rules out; `merge_map.py` warns | `["leak\\w*", "glue"]` |
| `never` | regular expressions that must not stand in any text of the graph; `merge_map.py` refuses | `["\\bthread\\b"]` |

**`research/map/ours.json`**: a list of the team's own points.

| Field | For | Meaning |
|---|---|---|
| `id` | all | unique among papers and ours; it is the address (`#map/graph/<id>`) |
| `kind` | all | `question`, `result`, `gap` |
| `group` | all | a topic of `config.json` (English name) |
| `status` | all | `confirmed`, `mixed`, `withdrawn`, `open` |
| `short` | all | `{en, ko}`, the name under the point: at most 28 characters in English, 26 in Korean (`merge_map.py` warns) |
| `title`, `plain`, `why_status` | all | `{en, ko}`: the statement, one or two plain sentences, why it has this status |
| `basis` | results that are not withdrawn | `measured`, `calculation`, `paper`, `given`, `none` |
| `assumed` | results | `true` when the result was computed with assumed values: the card says "Computed with assumed values." |
| `gap_kind`, `next` | gaps | `literature` (not in the papers either) or `ours` (not done yet); `{en, ko}`, what would close it |
| `links` | optional | `{report: <report id>, code: <path or https URL>, verification: [<row id>]}` |

A confirmed result needs a `verified` row among `links.verification`, unless its basis is `given`.

**`research/map/edges_ours.json`**: the lines that start at the team's points.

```json
{"from": "r-first-profile", "to": "2009-oster-rods-that-sag", "type": "uses",
 "why": {"en": "The sag of a bare rod is read the way the paper reads it.", "ko": "…"},
 "source": "research/reports/2027-01-08-first-profile.md"}
```

| `type` | From → to | Weight |
|---|---|---|
| `uses`, `agrees`, `disagrees`, `prior`, `near` | ours → a paper note (`near` only from a gap) | 0.3 + 0.1 × n, at most 1; n = sentences and table rows of the source that cite the paper. n = 0 is refused |
| `answers` | a result → a question | 0.8 |
| `leads` | ours → ours | 0.5 |
| `replaces` | a standing result → a withdrawn one | 0.5 |

`source` is a path in the repository (a report, a note, code, a CSV of the log), optionally with `#…`. The card turns a report's
path into a link to the report's page (`report_of`), a note's path into the References tab, anything else into GitHub.

**`research/map/read-next.json`**: `{note, works: [{work, title, doi, year, why: {en, ko}}]}`, in the order to read. `work` is an
OpenAlex number of `cited.json`, and `title` must be the title written there.

**`research/map/scripts/text/`**: `one-en.txt` and `one-ko.txt` (`<note id> | <one sentence>`), `cite-roles.txt`
(`<later note>><earlier note> | <English> | <Korean>`), `cites-from-pdf.csv` (`citing,cited`). Lines that begin with `#` are
comments.

**`references/notes.csv`**: `file,topic,evidence,read,org`. `topic` may hold several topics separated by `;`.

## Made by the scripts

| File | Shape |
|---|---|
| `papers.json` | `[{id, title, year, group, topics, org, evidence, read, one: {en, ko}, doi, used_by, cited_in_library}]`; a second note of a paper has `main: false` and `same_as` |
| `edges-papers.json` | `[{from, to, type: "cites" \| "related", weight, overlap, shared, why: {en, ko}, source}]` |
| `groups.json` | `{info, groups}`: per topic, papers per year and per kind of evidence, the most cited papers inside the library |
| `edges.json` | all lines with their weights; a line to a paper's second note goes to its main note |
| `counts.json` | counts of points, kinds, statuses, bases, gaps, notes, papers, lines and line types |
| `cited.json` | `{fetched, source, papers: [note ids], works: [[OpenAlex number, DOI, title, year, [ours that cite it], [ours that it cites]]]}`; the two lists hold places in `papers` |
| `places.json` | `{flat: {id: [x, y]}, radial: {id: [x, y]}}` |

## What the page reads

`build_graph.py` writes three files to `dist/data/`:

| File | Shape | When |
|---|---|---|
| `map.json` | `{topics, evidence, papers, alias, ours, edges, places, reports, report_of}`. `papers` holds main notes only, with `notes` for the others; `alias` leads a second note to its main one; `reports` holds the title of every report a point names, `{en, ko}`, from its first heading; `report_of` is a regular expression that finds a report's id in a source path | when the tab opens (or on the first touch of its button: `warm()`) |
| `cited.json` | `{stamp, year: [], by: [], to: [], next: [{k, id, title, en, ko}]}`: one entry per small point, `by` and `to` as places in `map.papers`; a work that has a note by now is left out | with `map.json` |
| `cited-names.json` | `{stamp, works: [[OpenAlex number, DOI, title]]}`, in the same order | when somebody points at a small point, searches or opens a paper |

The stamp is the first 12 hex digits of a SHA-256 over the names, the places and the paper ids. A page whose `cited.json` has
another stamp than the `cited-names.json` it gets was opened before a rebuild: it reloads.

While none of `papers.json`, `ours.json` and `edges.json` exists, the check passes, `build_graph.py --out` writes nothing and
stops, and the page says "Couldn't load this" (hide the tab until then, as the first site did). While only some exist, the check
names the missing ones.

## What the checks refuse

`build_graph.py --check` prints one line per problem and exits 1. It sees what was changed by hand after the scripts ran:

- notes: a note without `# title` on its first line, without a DOI or link in the lines under it, without its line in
  `notes.csv`, with a topic, evidence or read that `config.json` does not know, or holding a private value; a line of
  `notes.csv` without its note;
- the map: a missing file of the three; a text in one language only, or Korean in the English text; a paper without its note,
  or a note without its paper; an id used twice; a kind, status, basis or group that is not known; a gap without `gap_kind`;
  a report, a file of code or a verification row that is not there; a line between points that do not exist, of an unknown
  type, with a weight outside (0, 1], without its reason, or with a source path that is not there; an email address, a phone
  number, a key, a password or a path of somebody's computer (`/mnt/`, `/tmp`, `/home/`, `C:\Users`) in any of the files;
- the cited works: a work without a paper of ours, or twice, with a DOI twice, or a year that cannot be; `read-next.json`
  missing, naming a work that is not in `cited.json` or with another title, or without its reason in both languages.

`merge_map.py` refuses more, because it can read the sources: [`scripts/README.md`](../assets/research/map/scripts/README.md).
`test_graph_build.py` breaks the demo in 32 ways, one at a time, and asks that the right step refuses each with the right words.
