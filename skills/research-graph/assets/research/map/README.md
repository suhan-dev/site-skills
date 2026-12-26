# research/map: the data of the research graph

What the team asked, how it answered, what is confirmed, wrong or still missing, and how all of it hangs together with the
papers it read. The site's graph shows it to a person who is new to the field. The page reads these files as they are: nothing
about the research is written in the page's code.

| File | What it holds | Changed by |
|---|---|---|
| `config.json` | the topics (English and Korean), the kinds of evidence, how far a note was read, where a report and the verification rows are, the nicknames and the words that must not stand anywhere | hand, once |
| `ours.json` | our points: questions, results, gaps | hand |
| `edges_ours.json` | the lines that start at our points, each with a reason (`why`) and its source | hand |
| `papers.json`, `edges-papers.json`, `groups.json` | one point per paper note, the citation and the related lines, counts per topic | `scripts/build_papers.py` |
| `edges.json`, `counts.json` | all lines with their weights, all counts | `scripts/merge_map.py` |
| `places.json` | where every point of the earlier flat view stands, flat and radial | `scripts/places.py` |
| `cited.json` | the papers around ours that have no note here: the small points | `scripts/fetch_refs.py`, `fetch_citing.py`, then `scripts/cited.py` |
| `read-next.json` | which of them to read next, in this order, and why | hand |

How the lines and numbers are worked out, with every condition: [scripts/README.md](scripts/README.md). The words to use:
[WORDS.md](WORDS.md). The site's build (`build_graph.py`) checks all of it and writes `/data/map.json`, `/data/cited.json` and
`/data/cited-names.json`.

## Rules

1. A line exists only with a reason (`why`, English and Korean) and a source: a report, a note, a file of code, a row of the
   verification log. No line from a feeling.
2. A line from one of ours to a paper needs a source that cites that paper. `merge_map.py` counts the sentences and table rows
   of the source that do, and refuses the line when there are none.
3. A state comes only from the verification log. A withdrawn result stays as a point, with the reason. `basis` says what
   confirmed a result: `measured` (a measurement that was not used to choose the values it confirms), `calculation` (a second,
   independent calculation), `paper` (a value read in a paper), `given` (data handed to the team, taken as it is), `none`.
4. No invented percentages. Only what can be counted is shown.
5. Every text in English and Korean, in the words of WORDS.md.
6. No raw data, no manuals or access details of others, no names of people outside the team, no mail addresses, no paths of
   somebody's computer. `merge_map.py` and `build_graph.py --check` refuse them.

## Changing something

- **A new result, question or gap:** a point in `ours.json` and its lines in `edges_ours.json`, then `merge_map.py`.
- **A new paper note:** `python3 build_graph.py --check` names it until it has a point. Add its sentence to
  `scripts/text/one-en.txt` and `one-ko.txt`, then run the scripts from the first one.

```
python3 research/map/scripts/fetch_refs.py references            # network, only when notes were added: their reference lists
python3 research/map/scripts/build_papers.py references research/map
python3 research/map/scripts/merge_map.py . research/map          # always; stops with the name of what is wrong
python3 research/map/scripts/fetch_citing.py                       # network, now and then: later papers that cite two or more of ours
python3 research/map/scripts/cited.py research/map
python3 research/map/scripts/places.py research/map                # when points or lines were added (needs numpy)
python3 build_graph.py --check
```

## The papers around ours

A small point is a paper without a note here that one of ours cites, or a later one that cites two or more of ours. Every
point is a real paper, also the smallest, and together they say what to read next. One line in `cited.json`: OpenAlex number,
DOI, title, year, which of ours cite it, which of ours it cites. A paper that gets a note becomes a large point by itself at the
next build.

`read-next.json` is the reading list, chosen by hand from these papers. Whoever writes the note of one of them takes it out
there. Until a paper is read, its reason rests on its abstract and says no more.

## Values

| Field | Values |
|---|---|
| `kind` | question · result · gap (`gap_kind`: literature, not in the papers either · ours, not done yet) |
| `status` | confirmed · mixed (partly right) · withdrawn · open (not known) |
| `group` | a topic of `config.json`, as written in `references/notes.csv` |
| `type` of a line | uses · agrees · disagrees · prior (did it, or a part of it, before us) · near (the paper closest to a gap) · answers · leads · replaces · cites · related |

Addresses on the site (base `#map/graph`): `<base>/<point or note>`, `<base>/topic/<topic>`, `<base>/report/<report>` (the
points of a report, lit together), `<base>/work/<OpenAlex number>` (a small point).
