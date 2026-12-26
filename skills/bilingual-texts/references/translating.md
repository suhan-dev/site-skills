# Translating long technical texts

How the source team turned 352 paper notes, 13 reports and most chapters of its lecture notes (up to 110 KB each) into Korean with
assistants. The examples are English → Korean; the method holds for any pair. Replace the word tables with the words of your field
first: they decide whether many texts read as one.

## 1. Order of work

1. **Write the word tables** (§4, §5) with the person who knows the field, on one page in the repository.
2. **Cut** a long text: `python3 tools/translate.py split theory/heat/h1-….md`. Parts of at most 16,500 characters; a section is never
   cut in two.
3. **Translate** `.translate/h1-…/en01.md` to `ko01.md`, part by part. One assistant takes a whole chapter, so that its
   words stay the same.
4. **Check** every part before the next one: `python3 tools/translate.py --words words.json check h1-… 1`. Mend until every remark
   that is left has been read and is harmless (a digit that English writes as a word).
5. **Join**: `python3 tools/translate.py join h1-…` writes `h1-….ko.md` in the order of the original, and compares the whole once
   more. Sections that were translated before stay as they are.
6. **Check the repository**: `python3 tools/pairs.py`.
7. **Read it** as a reader: on the site, on a phone, without the original.

Short notes need no cutting: translate the file, then `pairs.py`.

**What it costs.** A chapter took one assistant about 4 minutes and 150,000 tokens. Three chapters at the same time used up the
limit that all sessions of the account share, and everything else stood still: one at a time, and the urgent work first.

## 2. What the translator gets

```markdown
The flux follows from the gradient:

@@E1@@
<<<
$$ q = -k\,\nabla T \label{eq:law} $$
>>>
```

The formula is there to be understood. In the translation only its marker line stands, with an empty line before and after. The script
puts the original back, so no formula, no code and no figure can change.

Copied exactly: inline math `$…$`, numbers, units and signs, links and their targets, `code words`, references like `[12]`, labels.
Translated: headings, text, captions, the words of table cells, the description of a picture (`![…]`).

## 3. Rules for the text

- **One paragraph is one paragraph**, one list item one list item, one row one row. Nothing is added, left out or summed up.
- **One claim per sentence.** An English sentence with three clauses becomes two or three Korean ones.
- **It must not read as a translation.** Drop "we" ("…을 유도한다" instead of "우리는 …을 유도한다"), no "…에 의해 …되어진다", no "가지다"
  for "have".
- **Plain form** (`-다`) in texts, polite form (`-습니다`) in the interface. Never mixed in one text.
- **Digits only where the original has digits.** "one side" stays a word (한쪽), otherwise the check counts one digit too many.
- **Ranges** as `1.0–1.3 mV`, not `1.0에서 1.3 mV`. A direction stays in words: "from 85 to −40 °C" is `85 °C에서 −40 °C로`.
- **Large numbers** in the unit of the language: 8 million = `800만`, 800 million = `8억`; not `8백만`.
- **A sentence before a formula is complete** ("다음 식을 얻는다."), and the paragraph after it does not begin with a particle.
- **Particles after symbols** follow the spoken word: `$k$는`, `$\lambda$는`.
- **A title that is a question becomes a statement or a noun phrase**, unless the question is the point.
- **A doubt about the original** goes into a list (`doubts.md`: file, place, what looks wrong). The number stays as it is. When the
  original is corrected, both files change together.

## 4. Word table (fill in for your field)

Decide for every term whether it stays in English. In the source team technical terms of the field stayed in English inside the Korean
sentence, as in Korean papers, and general physics and mathematics were Korean. Mixing both for one term confuses more than either.

| Kind | Rule | Example |
|---|---|---|
| Terms of the field that Korean papers write in English | stay in English, explained once at the first mention in a text | `mesh`, `solver`, `boundary layer` |
| General physics and mathematics | Korean | 온도, 열전도율, 밀도, 적분, 경계 조건, 근사 |
| Names, titles of papers, journals | English | |
| Words of the interface that a text names | exactly as the site shows them in that language | 보고서, 인쇄 |

Then one line per term that has been written in two ways, with the one that holds. `words.json` for `translate.py --words` is the
same list for the script: `{"파라메터": "파라미터", "구성원": "팀원"}`. It reports each wrong word with the right one.

## 5. Fixed phrases

Headings and phrases that return in every text are decided once. Some of them for paper notes and chapters:

| English | Korean |
|---|---|
| What was done / Key values and conditions / Limits / Summary | 연구 내용 / 주요 값과 조건 / 한계 / 요약 |
| Status: verified / part verified / unverified | 상태: 확인됨 / 일부 확인됨 / 미확인 |
| measured / simulated / fitted / assumed | 측정 / 시뮬레이션 / 맞춤(fitting) / 가정 |
| our estimate / our calculation / not given | 우리 추정 / 우리 계산 / 제시되지 않음 |
| read by eye from Fig. 2 | Fig. 2에서 눈으로 읽음 |
| (computed) / (reported) / (estimate) | (계산값) / (보고된 값) / (추정) |
| Units: … / Units: dimensionless | 단위: … / 단위: 무차원 |
| Physically, … | 물리적으로 보면 … |
| Given / Solution / Result / Caution | 조건 / 풀이 / 결과 / 주의 |
| Eq. (H1.2), Section 4, Table 2 | 식 (H1.2), 4절, 표 2 |

Setting them by a script after the translation is safer than asking every assistant to remember them: search and replace over the
headings and the status line, then `pairs.py`. The script must change nothing when it runs a second time.

## 6. Register

| Not | But |
|---|---|
| picture words and nicknames (길, 벽, 언덕) | the term (경로, 장벽, 분포) |
| spoken words (까닭, 견주다, 재다, 쯤) | written ones (이유, 비교하다, 측정하다, 약) |
| 훨씬, 꽤, 아주 | a number that the text has, "크게", or nothing |
| "이것은 …이라는 것을 의미한다" | "곧 …이다" |

The same for other languages: write down the ten things a reader of the field stumbles over, with the better word beside them. The list
grows with every text that somebody has read and marked.

## 7. What to tell an assistant

> Read `en01.md`. Write the whole Korean part to `ko01.md`: one paragraph per paragraph, only the marker line for a block between
> `<<<` and `>>>`. Follow `docs/translating.md` (words, phrases, register). Then run
> `python3 tools/translate.py --words words.json check <name> 1` and mend until the remarks that are left are harmless; list these at the end.
> Do not change numbers that look wrong: write them into `doubts.md`. Then the next part.

Ask for one thing more: sentences of the original that do not agree with their own tables. A translator reads every line, and in the
source team these lists led to corrected originals. Compute each one again before it is written down as a mistake.

The check sees lost blocks, numbers, links, labels, code words and inline formulas, a paragraph that came back much shorter, and words
from your list. It does not see a wrong meaning: somebody who knows the field reads the result once.
