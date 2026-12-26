# The five kinds of pairs

`pairs.py` compares a text with its second version and says in one sentence what does not match. It cannot say whether a translation
is good; it can say that nothing is missing, that no number changed, and that the site can hold the reader's place. How strict it
is depends on what the site does with the text.

| Kind | For | Must be the same | May differ |
|---|---|---|---|
| `whole` | paper notes, surveys: complete translations of one to five pages | heading levels in order, number of table rows and list items, all links, **every number** | wording, line breaks |
| `sections` | long chapters, translated part by part | for every section that is there: its number, its level, pictures, `\label` and `\tag` | which sections are there; numbers in the text |
| `report` | texts with formulas and pictures, complete | the date, headings in order, pictures, `\label`, `\tag` | numbers in the text |
| `lines` | a long page of links and tables that changes every week | the number of lines, heading levels, table rows, folds, links | everything else |
| `rows` | a table with one line of text per row | every translated row exists in the original, once; its marks | which rows are there |

Every kind also refuses: a second version whose original is gone or renamed, a picture that is not in the repository, and private
values (email addresses, phone numbers, keys, and what `never` names).

`whole` alone counts the numbers, because its texts are short enough to have none that the wording needs. In a long chapter an
English "one of the two" becomes a digit in good Korean and the other way round; there `translate.py check` lists the differences
block by block for a person to read, and the build does not fail on them.

## What the messages mean

```
references/notes/rod.ko.md (numbers differ: only in English 12, only in Korean 21)
```
A digit was turned, or a sentence is missing. Large numbers are read alike: `100,000` = `100 thousand` = `100k` = `10만 개`.
`만` counts as ten thousand only in front of something that is counted, because it also means "only".

```
references/notes/rod.ko.md (heading levels: 6 in English, 5 in Korean)
theory/heat/h1-….ko.md (section 2.4 is not in the English text)
```
A heading was added, dropped or renumbered. In a chapter the original may have changed since: translate the new section or take the
old one out.

```
report/2026-03-02_plan/report.ko.md (equation labels differ: 7 here, 8 in English, first difference at number 5)
```
The fifth `\label` is not the same. Look at the formula before it.

```
references/notes/rod.ko.md (hardly any Korean)
```
Somebody saved the original under the second name.

```
references/papers.ko.csv (10.1/a: another mark than in the English row)
```
The original says "(verified)" and the translation does not, or the other way round.

## How a section finds its partner

In `sections`, a heading with a number is found by the number (`### 3.2 …` ↔ `### 3.2 …`, `### Worked example H3.4 — …` by
`H3.4`). A heading without a number names the English one in a comment:

```markdown
## 핵심 결과 <!-- Key results -->
```

The site takes the comment out. In `whole` the comment is optional; when it is there, the check makes sure that it stands where the
English heading stands.

## Pictures with words

A picture without words is used by both texts. One with words gets a second file beside it, `figures/rod.svg` and
`figures/rod.ko.svg`, and the Korean text names the Korean one. The check counts both as the same picture.

## A table with one text per row

`papers.ko.csv` has only the columns that name a row, and the translated one:

```csv
doi,title,note
10.1000/heat.1,Heat flow in thin rods,얇은 막대의 열전달을 측정하였다 (verified)
```

`key` lists the columns that may name a row, in order of preference: a paper without a DOI is found by its title. `same` holds what
must not be translated away, such as the "(verified)" at the end.

## Use from a build script

```python
from pairs import check_all, merge_sections, plain_heads, second_of

ko = second_of(path)                         # rod.md → rod.ko.md
if ko.exists():
    entry = merge_sections(read(path), read(ko))   # {"title", "md", "ko", "list"}: the text as the site shows it
```

`merge_sections` puts the translated sections into the original at their place. `ko` are the numbers of the translated sections (0 is
the introduction), `list` is the same for the reader: "In Korean 1.2 3 4.1". A `##` whose `###` are all translated stands for them.
