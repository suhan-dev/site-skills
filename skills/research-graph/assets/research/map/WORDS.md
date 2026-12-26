# Terms of the research graph

The texts of `ours.json`, `edges_ours.json`, the sentences on the papers (`scripts/text/`) and `read-next.json` use these terms
and definitions. The table has two languages because the texts have.

How to use them:

1. The technical term is the default. The first time it appears in a text, one clause from this table defines it; after that
   only the term.
2. A term may stay English in the Korean text. The column "In Korean text" is empty when only the English term is used.
3. A short text (`plain` on the card) defines at most three new terms.
4. Short, formal sentences: one claim each, numbers with units and conditions, limits as they are.
5. Titles are noun phrases or precise statements, no questions and no slogans.
6. No nicknames. Put the ones that come up in `config.json` → `nicknames` (one list per language, regular expressions):
   `scripts/merge_map.py` reports them.
7. Data that was handed to the team is called what it is (processed, simulated, measured by others), never "measured" by us.

## {{TERM_GROUP_1}}

| Term | In Korean text | Definition (Korean) | Definition |
|---|---|---|---|
| {{TERM}} | {{TERM_KO}} | {{DEFINITION_KO}} | {{DEFINITION}} |

<!-- An example, from the made-up field of the demo ("Heat flow in a rod"):
| side loss | 측면 손실 | 막대 옆면에서 공기로 빠져나가는 열 | the heat that leaves the rod through its side into the air |
| contact step | 접촉 단차 | 막대 끝과 블록 사이의 온도 차이 | the temperature difference between the end of the rod and its block |
-->
