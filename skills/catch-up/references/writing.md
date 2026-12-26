# What to write for Catch up

Somebody who opens Catch up wants to follow the research as somebody's work: who had which problem, what they knew,
what they tried and why, what came out, what the next ones did with it, and where our own work stands in that line.
Three kinds of text carry this: the **Context** of every note and report, the **story** of each topic, and the short
texts of the **path**. A fourth, **How to read**, is a few sentences on where to begin in the other tabs. What joins them is the
[order](#3-the-path-and-the-order-of-everything): one line of thought from the first question to what is open.

Everything below is invented: the field, the people, the papers and the numbers. The whole invented project is in
`assets/demo/`, in English and Korean: the paper notes in `references/notes/`, everything else in `research/`.

## 1. Context: seven lines

A section `## Context` (Korean file: `## 맥락`) in every paper note and every report of our own, before anything else.
Always these seven lines, in this order; the build refuses a text without them.

| English | Korean | Holds |
|---|---|---|
| Who and where | 누가, 어디서 | up to three names, then et al. (외); university or company; where and when it came out |
| The problem then | 그때의 문제 | what did not work or was not known when they started, as they say it |
| Known before | 그전까지 알던 것 | the work they start from, by name |
| What they tried, and why | 무엇을, 왜 시도했나 | the idea, and the reason they give |
| What came out | 나온 결과 | the one or two results that matter, with number, unit and data |
| What came next | 그다음 연구 | works in our own list that build on it or cite it, with links |
| In our work | 우리 연구에서 | where we use it or decided against it, with a link |

One sentence for each line, two at most. In a report of our own the same lines say who asked and when, what we knew,
what we tried, what came out, what followed and what it decided.

**What is never written**

- A motive that the source does not state. "They wanted to beat the other group" and "probably to save cost" are
  inventions, however likely they sound. When the paper gives no reason, the line says so: `not stated in what we
  read` / `읽은 자료에 없음`.
- "Builds on" for a paper that only cites. *Builds on* needs a sentence in that paper that says it; everything else
  *cites*.
- A result without its number, or a number without its unit and what it was measured on.
- Praise: groundbreaking, elegant, surprisingly.

The paper notes are those of `references-library`: one folder, `references/notes/`, and one form, its `_template.md`. The title
is the paper's own; the line under it says who, where, when and the DOI; a bold line says what came out. Then the
Context:

```markdown
# Filling the gap

Ines Quill, Tolo Venn, Rana Hollis, Ode Marrow · Proceedings of the Rod Society 21 · 2014 · [DOI 10.0000/prs.2014.21](https://doi.org/10.0000/prs.2014.21)

**Between rod and block, foil brings the temperature step down to 1/2 and heat grease to 1/4, and only the grease keeps its value over 20 heatings.**

## Context

- **Who and where:** Ines Quill, Tolo Venn, Rana Hollis et al., Sandmoor Institute of Rods; Proceedings of the Rod Society 21, 2014.
- **The problem then:** Pressing harder stopped helping at 8 N, and a step of 3 K was left.
- **Known before:** [Arden 2011](2011-arden-gap.md): the ends touch at a few points, with air between them.
- **What they tried, and why:** Soft foil and heat grease between rod and block, because both push the air out without more force.
- **What came out:** In 12 rods foil brought the step down to 1/2 and grease to 1/4; after 20 heatings grease was the same and foil had crept back to 70 %.
- **What came next:** Nothing in our list yet.
- **In our work:** We tried both and stayed with grease ([grease or foil](../../research/reports/2027-01-13-grease-or-foil.md)).
```

The same in Korean, in `2014-quill-filling-the-gap.ko.md`. Title, second line, numbers and links stay as they are. A heading
names the English one it stands for in a comment, which the page does not show:

```markdown
# Filling the gap

Ines Quill, Tolo Venn, Rana Hollis, Ode Marrow · Proceedings of the Rod Society 21 · 2014 · [DOI 10.0000/prs.2014.21](https://doi.org/10.0000/prs.2014.21)

**막대와 블록 사이에 넣은 포일은 온도 계단을 1/2로, 열 그리스는 1/4로 줄이고, 20번 가열해도 값을 지키는 것은 그리스뿐이다.**

## 맥락 <!-- Context -->

- **누가, 어디서:** Ines Quill, Tolo Venn, Rana Hollis 외, Sandmoor Institute of Rods; Proceedings of the Rod Society 21, 2014.
- **그때의 문제:** 8 N에서는 더 눌러도 나아지지 않았고, 3 K의 계단이 남았다.
- **그전까지 알던 것:** [Arden 2011](2011-arden-gap.md): 끝면은 몇 점에서만 닿고 그 사이는 공기다.
- **무엇을, 왜 시도했나:** 막대와 블록 사이에 무른 포일과 열 그리스를 넣었다. 둘 다 힘을 더 주지 않고 공기를 밀어내기 때문이다.
- **나온 결과:** 막대 12개에서 포일은 계단을 1/2로, 그리스는 1/4로 줄였다. 20번 가열한 뒤 그리스는 그대로였고 포일은 70 %까지 되돌아갔다.
- **그다음 연구:** 우리 목록에는 아직 없음.
- **우리 연구에서:** 둘 다 써 보고 그리스로 정했다([그리스인가 포일인가](../../research/reports/2027-01-13-grease-or-foil.md)).
```

A report of our own (`research/reports/`, template `_template.md`), the lines that differ in sense:

```markdown
- **Who and where:** Blair, on the bench of Example Lab, 13 January 2027; asked for by Alex after the first profile.
- **What came next:** The [foam sleeve](2027-01-19-foam-sleeve.md), since the sag had hardly changed.
- **In our work:** Grease at both ends, in every run since.
```

"What came next" of an old note changes when a new note comes. Whoever adds a note looks through the notes it cites
and adds itself there, in both languages.

## 2. The story of a topic

One text for each topic, 600 to 900 words, English and Korean, the first item of its topic. It tells in order of time
how people came to what is known.

1. **The first question.** Who met it, where, in which year, and what they had expected instead.
2. **Who tried what, and why.** One paragraph for each step: the idea, the reason they gave, what failed, what the
   next group did with it. The steps are joined by cause, not by "then".
3. **Our work.** Where we come in, run by run, with the numbers.
4. **What is still open.** Also what we have not repeated or not explained.

- Every person, date and number links the note it comes from. What stands in no note is not in the story.
- Failures are told as fully as successes: they are why the next step was taken.
- When a result changes the story, the story changes in the same pull request, in both languages, and its `rev` goes up.

How one begins (the whole text: `assets/demo/research/stories/contact.md`, `contact.ko.md`):

```markdown
# How the ends were understood

## Two rods that should have been one

The story begins with an annoyance. At the Sandmoor Institute of Rods, Mira Arden and Tolo Venn had cut two rods from one bar, turned
them to the same size and measured how well they carried heat. The two values lay up to 30 % apart. Nothing about the metal could explain
that, and the ends looked perfect: they had been polished until one could see one's face in them.
```

```markdown
# 끝을 이해하기까지

## 하나여야 했던 두 막대

이야기는 성가신 일 하나에서 시작한다. Sandmoor Institute of Rods의 Mira Arden과 Tolo Venn은 봉 하나에서 막대 두 개를 잘라 같은 크기로 깎고,
열을 얼마나 잘 나르는지 쟀다. 두 값은 최대 30 %나 달랐다. 금속으로는 설명할 수 없었고, 끝면은 완벽해 보였다. 얼굴이 비칠 만큼 연마한 면이었다.
```

## 3. The path, and the order of everything

The path is a few short texts that everybody reads, in stages. A stage has a goal in one line: what one can say after it. The path
stays under an hour (`"limit"` in the list, in minutes). Something new for everybody takes the place of something
else.

The same stages carry a second order. The reader chooses beside the main button, and the ticks are the same in both:

| Order | What stands in it |
|---|---|
| **Essentials** / 필수만 읽기 | the items that are written in the stages |
| **Everything** / 전부 읽기 | these, and at their place the items of the topics that a stage names (`{"as": "grease-or-foil"}`); after each item its sections in detail that are not optional |

A stage may hold nothing but names: it is there for whoever reads everything, has a `+` in place of a number, and is not shown in Essentials.
The build refuses an item of a topic that no stage names, because "Everything" would leave it out without a word. A topic
that rests is in no order, and the papers of a topic neither: they are looked up, not read through.

### One line of thought

An order is good when nobody asks "why this now?". So write the line before the list, as a table (`research/_chain.md`; the page does not
show it). The demo has its own: `assets/demo/research/_chain.md`.

| Item | Question | Answer | Then |
|---|---|---|---|
| `straight-or-sagging` | Which shape does each fault have? | A step at the end is the contact, a sag in the middle the side | What does our own rod show? |
| `first-run` | How large are the two? | A step of 7.3 K, and 54 % of the heat gone | One change at a time: first the ends |

1. **Every item is a question that follows from the answer before it.** When the column "Then" can't be written, the item stands in the wrong
   place, or one is missing.
2. **The whole once, short, before the grounds.** The first stage says what is asked, what is known today and what is open, without derivations. Whoever
   stops after it knows where the project stands.
3. **Theory before our own work.** Where a rule comes from stands before the first report that uses it, and what others found before what we did with it.
4. **Our work in the order in which the results were found**, not by topic and not by author: each report was the answer to the one before.
5. **A word, a symbol and a unit are explained where they are used first**, in the text that everybody has read. When an item moves, these places move too.
6. **The path holds without the rest.** An item of the path never leans on one that only "Everything" has, nor on a section in detail.
7. **Optional is what the line does not need**: the same numbers once more, an older version, a side way. It has `"optional": true`, stands in neither order,
   and is opened by hand.

**A second reader.** Before an order is given to the team, one or two people (or assistants) who did not write it read it from the first item to the last,
once in each order, and write down every place where they stopped: a word used before it was explained, a number without its
condition, a step from one item to the next that they could not make, a question whose source does not answer it. Each of these is **mended in the
text, at the place where they stopped**. A footnote, a glossary or one more item in front only moves the stop. Then the line of
thought is read once more, since the mended text may answer the next question already.

## 4. An item of the list

`research/catchup.json` holds the path (`"path"`: stages), the topics (`"topics"`) and "How to read" (`"ways"`, section 5). A
topic has its items, the story first and then the reports of our own, and its papers. An item:

```json
{"id": "first-run", "to": "research/reports/2027-01-08-first-profile.md", "part": ["What came out", "What it decided"], "rev": 2,
 "detail": [{"id": "measured", "to": "research/reports/2027-01-08-first-profile.md", "part": ["How it was measured"],
             "en": "How it was measured", "ko": "측정 방법", "why": {"en": "What every later run has to keep the same", "ko": "이후 측정이 똑같이 지켜야 할 조건"}},
            {"id": "first-sag", "to": "references/notes/2009-oster-rods-that-sag.md", "part": ["Context"], "optional": true,
             "en": "Who saw the sag first", "ko": "처짐을 처음 본 사람"}],
 "check": [{"en": "Why were the ends treated before the side?", "ko": "왜 옆면보다 끝을 먼저 다루었는가?",
            "answer": {"en": "Grease takes ten minutes, and only one thing is changed at a time.", "ko": "그리스는 10분이면 되고, 한 번에 하나만 바꾸기 때문입니다."},
            "to": "research/reports/2027-01-08-first-profile.md", "part": ["What it decided"]}],
 "en": {"title": "The first profile", "text": "Both faults at their full size: 7.3 K and 54 %"},
 "ko": {"title": "첫 온도 분포", "text": "본래 크기로 드러난 두 결함: 7.3 K와 54 %"}}
```

| Field | |
|---|---|
| `id` | small letters, digits, single hyphens. The ticks hang on it: it never changes and is never used again. `research/catchup-ids.txt` keeps all that were ever given out |
| `to` | a Markdown file of the repository, a page of the site (`#theory/…`) or an address (`https://…`) |
| `do` | left out where something is read. `watch` (a video), `open` (a place on the site to look around), `try` (a set-up): the button says `Done, next` / `완료, 다음`, and the word stands before the minutes |
| `part` | headings of the English file, when only a part is to be read. The Korean ones are found by their place in the row, so both files have the same headings in the same order |
| `en`, `ko` | `title`, and `text`: one line that says what it is, a noun phrase, or the question of the line of thought that it answers; one of the two through the whole list. No urging ("read this first"), no promise |
| `detail` | the further sections of the same study, in the order in which they are read ([below](#in-detail)) |
| `check` | questions to check oneself, with answer and source ([below](#questions-to-check)) |
| `more` | where this goes deeper: longer texts behind the item ([below](#where-this-goes-deeper)) |
| `minutes` | only for a page of the site or an address. For a text they are counted from its words |
| `added` | the day it came. Left out for what was there when Catch up began: those items are never "New" |
| `rev` | 1 when it is left out. Goes up when the content really changed (another number, another conclusion), not for a comma: everybody who has read it sees "Updated" |
| `story` | `true` for the first item of a topic |

A topic with `"rest": true` stands last, in grey, and in neither order.

### In detail

What everybody needs of a long report goes into `part`. The rest of it, and what else belongs to the same study, are sections:

| Field | |
|---|---|
| `id` | its name under the item. The tick is kept as `<item>--<id>`, so it never changes either; `--ids` writes it down |
| `to`, `part`, `minutes` | as for an item |
| `en`, `ko` | its name |
| `why` | one line on what one gets from it. Left out when the name says it |
| `optional` | `true`: in neither order, marked **Optional** / 선택, opened by hand |

Any number is allowed. The address of the n-th is `#catchup/<item>/<n>`; it changes with the order, the tick does not.

### Questions to check

Two to four for an item that carries an argument, none for one that is only looked at.

- **The answer stands in a text that the reader has read by then**, and `to` with the first heading of `part` leads to it: the same text, or an earlier one. The
  build checks that the heading is there.
- The answer is one or two sentences, with its number. Korean: 합니다.
- Ask for a reason or a comparison ("Why were the ends treated before the side?"), not for a word or a date.
- A question whose answer stands nowhere shows a gap in the text. Mend the text.
- A question for the discussion has no answer in a text. It stands without `answer` and `to`, and the page shows it as it is.

Nothing is scored, and an opened answer is told to nobody.

### Where this goes deeper

`more` names the places that carry the grounds of an item, above all from the first stage to the later ones: `to`, the heading in `part`, a name in both languages, and
`why`, one line on what stands there. They are links like any other: they have no tick, count nowhere, and the guide stays where it is. What
belongs to the study itself is a section, not a link.

**The papers of a topic** need no list. The topic names topics of `references/notes.csv`, and every note whose first topic is
one of them stands in it, under the id `note-<file name>`:

```json
{"id": "contact", "notes": ["Contact at the ends"], "en": {"title": "Contact at the ends"}, "ko": {"title": "끝의 접촉"}, "items": [ … ]}
```

The page shows them in one fold behind the reports, by year, each with a tick of its own; they are not in the minutes
that are left. Title, names, venue and year come from the first two lines of the note: one or two names as they are, of
more the first with "et al.". A note that is an item already, on the path or in a topic, shares the tick of that item.

A paper that needs something of its own stands in `"papers"`, a list beside `"items"`, and keeps what is written there:

```json
"papers": [
 {"id": "note-2014-quill-filling-the-gap", "to": "references/notes/2014-quill-filling-the-gap.md", "part": ["Context"], "rev": 2},
 {"as": "first-run", "title": "A report that counts as a paper here", "by": "Blair", "year": 2027}
]
```

| Field | |
|---|---|
| `id`, `to` | `to` is the note of the paper. The id stays `note-<file name>`, or the ticks made so far count no more; another one is for a paper that had it before the notes moved here |
| `title`, `by`, `venue`, `year` | left out for a note of `references/notes/`: its head says them. The title stays as it is in Korean. The year is a number; the build sorts by it |
| `as` | in place of `id` and `to`, for a paper that stands in the list already: the two share one tick |
| `part`, `added`, `rev` | as for an item |

Where the notes are long, `"paperPart": ["Context", "What it means for our work"]` at the top of the list says which
headings of every note are to be read; a paper with a `part` of its own keeps that. `"notes": "<folder>"` at the top names
another folder for the notes, for a site that does not use `references-library`.

## 5. How to read the other tabs

The path teaches the research. It does not say where to begin among hundreds of papers or in a long research log. "How to
read" does, with a part for each tab that the path does not teach, and two to six places in each, in a good order:

```json
"ways": [
 {"id": "way-refs",
  "en": {"title": "Paper notes", "goal": "How to find the paper you need"},
  "ko": {"title": "논문 노트", "goal": "필요한 논문을 찾는 순서"},
  "items": [
   {"id": "way-refs-list", "to": "#refs/papers", "do": "open", "minutes": 2,
    "en": {"title": "One topic of the list", "text": "Press one topic, such as contact at the ends. A dot marks what you have opened, a tick what you have read here."},
    "ko": {"title": "목록에서 주제 하나", "text": "끝의 접촉처럼 주제 하나를 누릅니다. 점은 열어 본 논문, 체크는 여기에서 읽은 논문입니다."}},
   …
  ]}
]
```

| Field | |
|---|---|
| the part | `id` is `way-<tab>`; `title` is the name of the tab or of what is in it, `goal` one line |
| `id` of a place | `way-<tab>-<place>`. No other item may begin with `way-` |
| `to`, `part`, `minutes` | as for an item. `to` leads to the exact place, not to the tab. `minutes` may be 0 for a mere pointer |
| `do` | `open` where one looks around (Done, next), left out where a text is read |
| `text` | two or three sentences to the reader: what to press, what one sees, what may wait. Korean: 합니다 |

- **It is a suggestion.** It says what may be skipped, and it counts nowhere: not in what is left, not in the table of the
  members, not in "Last read", and it is never New.
- It says how to use a tab, not what is in it. A place that names a certain paper is out of date after the next one,
  unless it shows the form that all of them have.
- When a tab changes, its part changes in the same pull request. `python3 build_catchup.py --check --tabs refs,records`
  refuses a site on which one of the named tabs has no part.

## 6. New research

A new note or report comes with its place in the same pull request, and with its Context: a paper by its line in
`references/notes.csv`, a report as an item of its topic that a stage names, or as sections in the `detail` of one. Its line in `research/_chain.md` comes
first: which question does it answer, and does the next item still follow? When a stage that somebody has passed gets something new, the main button leads there
first ([progress.md](progress.md#where-the-button-leads)). Then:

```bash
python3 build_catchup.py --ids      # writes the new id into research/catchup-ids.txt
python3 build_catchup.py --check    # one sentence for each thing that is missing
```

## 7. Words and tone

- Controls are noun phrases or short verbs: `Read, next` / `읽음, 다음`, `Done, next` / `완료, 다음`, `In detail` / `자세히`. All of them are in
  `assets/site/js/catchup-strings.js`.
- Texts are plain: short sentences, the field's own terms, numbers with units. Korean running text ends in the plain
  style (한다); a message to the reader, and a suggestion in "How to read", says 합니다. No 해요, no exclamation marks, no
  nicknames for things.
- The page has one name: Catch up / 연구 따라잡기. The guide that explains the site is another thing with
  another name (Site guide / 사이트 안내).
