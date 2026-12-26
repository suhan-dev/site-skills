# Decisions: before, after, why

The source site added the page on 2026-12-22 (commit `b039528`). Reasons marked *(inferred)* are read out of the code and its rules, not
out of a note.

| Before, or instead of | Shipped | Why | Source |
|---|---|---|---|
| Results in notes and chats, each with some of its settings | One record per run, every condition required, the seed included | The team's rule: whoever reads a result must be able to get the same numbers from its conditions alone. A form that refuses a gap keeps the rule without anybody checking. | rules/research.md S11 |
| Numbers copied into a note by hand | The code writes the record; `md` prints the section for the note from it | The rule that numbers in a text come from the output of a script, never from a calculation by hand. | rules/research.md Q3 |
| A file per run in the repository, shown by the build | D1, filled by a request with a key | A run shows within seconds and needs no commit and no deploy; deploys are limited. The same JSON may still lie beside the code. | RUN-RECORD.md |
| One key for everything | The kind of record is part of the key (`sim`, `ailog`) | A key that lies on a computing server should be able to add runs and nothing else *(inferred)*. | lib/conversations.js |
| A run that can be corrected in place | A record never changes; the corrected run gets a new id, a deleted id is not used again | A report or a comparison that names a run must not change its meaning later *(inferred)*. | lib/runs.js |
| "Assumed values" in the notes only | `status: check` in the warning colour wherever the run appears | Many of the model's values were assumed. A number that leaves the page without that word is taken for a result. | research guide of the team |
| Any number beside any limit | The mean of an error rate may not carry the limit that holds for the worst case | The limit was meant for every single unit. A mean below it hides the ones above. | lib/runs.js |
| "N times faster" | A speedup needs the reference, the size of the problem, the equal error and the cores | Without them two speedups can't be compared, and the largest one is usually the one with the weakest reference *(inferred)*. | lib/runs.js |
| The same quantity under two definitions | `case` must begin with the definition | Two runs that mean different things would stand in one row of the comparison. | lib/runs.js |
| All conditions in two long columns | Equal ones folded, different ones first; terms of the model one by one | Two runs of one study share almost everything. The eye should land on the one line that differs *(inferred)*. | site/js/runs.js |
| "No runs" when the database did not answer | "Couldn't load this." with **Try again**, and the row stays | One lost connection made every reading tab look empty until a reload. | `c7ce987` |
| An empty box while the first answer is on its way | "Loading" after half a second | The same change as in the other tabs. | `2ff5db1` |
| Hover colours on touch screens | Only for a real pointer (`@media (hover:hover)`) | On a phone the colour of the last tap stayed. | `1b2601f` |

## Changed in the port

| Source | Here | Why |
|---|---|---|
| Tasks, names and rules of one research project inside `lib/runs.js` and the page | `run-rules.js`: a table with four kinds of rule, read by the server and the page | Another project fills in one file. The rules above are the source's, told with the example of a warm rod. |
| `physics_on`, `physics_off` | `model_on`, `model_off` | Not every simulation is physics. |
| Main number: one fixed name, else a second one | the lowest `main` in the rules, else the first three | The same behaviour for any name. |
| Its own frame around the API | `memberApi()` and `store()` of `cloudflare-free-plan` | One frame for all of the library's functions. |
| `baseline` and `note` tested as text only | Also refused when they are not text | A number or an object would have been turned into text by the test and stored as it was. |
| Demo with invented numbers | `demo/code/rod.py` computes them, twice, and compares | The skill's own rule: nobody types a number. |
