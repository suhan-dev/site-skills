---
name: run-records
description: Add a Runs page to the Reports tab where every simulation run is one record with its full conditions, sent by the code that ran it and compared side by side. Use when a team runs simulations or experiments and must be able to repeat and compare them.
---

# Run records

One simulation run is one JSON record: what was asked, what was in the model and what was left out, every parameter with its source, the
seed, the command, the commit, and the numbers that came out. The code writes it and sends it with one command. A few seconds later it
is on the site under **Reports → Runs**, without a commit or a deploy, and two to four runs stand side by side with what differs first.

![Two or more runs side by side](screenshots/compare-1440-light.png)

## When to use / when not to

- Use when several people run simulations, fits or measurements and later ask "which settings was that?".
- Use when a result must be repeatable by somebody else: a course project, a paper, a competition.
- Not for raw output. A record is at most 200 KB; big files stay in the team's folder and the record holds the link and the SHA-256.
- Not a tracker of training runs with live curves. A record is written once, at the end, and never changes.
- Not a check of what the reports say about a run: `checked-research` holds each number against its result file.
- Not needed for one person with one script: keep the JSON beside the code (`results/<run id>.json`) and skip the site.

## What you get

| File | What it is |
|---|---|
| `assets/RUN-RECORD.md` | The format for people and assistants, with an example. It goes into the repository beside the code. |
| `assets/site/js/run-rules.js` | What is special to your project: tasks, names of the numbers in two languages, the rules they follow, where files may lie. Server and page read the same file. |
| `assets/lib/runs.js` | Reads and refuses a record, and keeps it in D1 (one table, made on first use). |
| `assets/functions/api/run.js`, `runs.js` | `POST /api/run` with an upload key (`?check=1` stores nothing); `GET /api/runs`, `?id=` up to four, `DELETE ?id=` one's own. |
| `assets/site/js/runs.js`, `run-strings.js`, `assets/site/css/runs.css` | The page: the list with chips, picking, the comparison, one run. |
| `assets/tools/run_record.py` | `check`, `send`, `md`, `key`, and `run_info()` for the code that runs. Standard library only. |
| `assets/tools/test-runs.mjs` | 51 tests of the server, the rules and the script. |
| `assets/demo/` | `code/rod.py`, a small real simulation that wrote the six records of `records/`; `serve.mjs`, which runs the skill's own functions on a database in memory; `test-runs-ui.mjs`, 45 checks in a browser. |

It stands on `team-reports` (the page is the second one of its tab), `ai-log` (upload keys, the gate for them, hiding of keys, the
day's allowance), `cloudflare-free-plan` (`store.js`, `api.js`), `google-signin-team-gate` and `team-site-design-system`.

## Steps

1. Have `team-reports` and `ai-log` in the site, with their tests passing.
2. Let an upload key add runs. Two lines of `ai-log`'s files:

   ```js
   // lib/conversations.js
   export const SCOPES = ["ailog", "sim"];
   // lib/upload-gate.js
   export const UPLOAD = { "/api/ailog": "ailog", "/api/run": "sim" };
   ```

   and offer the kind where a member makes a key: `createAiLog({ …, kinds: ["ailog", "sim"] })`. Its name in both languages comes with
   `run-strings.js`, which the page of the runs loads.
3. Copy `lib/runs.js`, `functions/api/run.js`, `functions/api/runs.js`, `site/js/run-rules.js`, `site/js/runs.js`,
   `site/js/run-strings.js`, `site/css/runs.css`, `tools/run_record.py` and `tools/test-runs.mjs`. Link `runs.css` after `reports.css`.
4. **Fill in `run-rules.js` with the team**, before the first run: the tasks, the numbers they compare and the words for them. For each
   number ask one question: "what must stand beside it, or it misleads?" The answer is a rule (`noLimit`, `cases`, `versus`).
   Then write the same names into the table of `RUN-RECORD.md`; the test compares the two.
5. Put the row and the place into the Reports pane, as in `assets/demo/index.html`:

   ```html
   <section class="tab-pane" id="pane-reports" hidden>
     <div class="stick" hidden><nav class="th-tabs" id="rp-tabs" role="tablist" data-i18n-aria="tab.reports" aria-label="Reports">
       <a role="tab" href="#reports" aria-selected="true" data-i18n="tab.reports">Reports</a><a role="tab" href="#reports/runs" aria-selected="false" data-i18n="rp.runs">Runs</a>
     </nav></div>
     <div class="th-layout" id="rp-layout">…</div>
     <div id="rp-runs" hidden></div>
   </section>
   ```

   and give the page to the tab:

   ```js
   import { createRuns } from "./runs.js";
   const reports = createReports({ …, runs: createRuns({ team, me: () => user }) });   // team: data/team.json, user: { id }
   ```
6. Copy `RUN-RECORD.md` into the folder of the simulation code and name it in the repository's `AGENTS.md`, so that every assistant that
   runs something finds it.
7. In the simulation code, write the record at the end:

   ```python
   t0 = time.perf_counter()
   …
   record["conditions"]["run"] = run_info(__file__, t0, ["numpy", "scipy"])
   Path(f"results/{record['id']}.json").write_text(json.dumps(record))
   ```
8. Each member makes a key once (AI log → Add conversations → Automatic, "Simulation runs", **Copy a new key**) and runs
   `python3 tools/run_record.py key`. The key goes from the clipboard into a file that only this user can read. It never goes into a
   chat, a command or the repository.
9. `python3 tools/run_record.py check run.json`, then `send`. The row "Reports · Runs" appears with the first record.

## Rules

- **Nobody types a number.** The record comes from the config and the output of the code. `run_info()` fills in script, command, commit,
  versions, hardware and seconds, and says "with uncommitted changes" when that is so.
- **Every condition is required.** Where one does not apply, the record says `"none"` or `"not in the model"`. A missing field is refused
  with its name in the message.
- **What was left out stands beside what is in**: `model_on` and `model_off`.
- **Every parameter has a source.** An assumption begins with `assumed`.
- **A record never changes.** A corrected run gets a new id; a deleted id is not used again. So an address or a sentence that names a run
  stays true.
- **Assumed values say so everywhere.** `status: "check"` shows as "Method check" on the list, on the run and in every comparison.
- **A number carries what it needs to be read right**: a speedup against what, a mean without the limit that is meant for the worst case.
  These rules live in `run-rules.js`, and the server enforces them.
- **What differs comes first.** Equal conditions are folded and counted.
- **Red means above its limit and nothing else.** A limit is an upper one. For a value that must not fall below something, record the
  distance to it, or change `over()` in `runs.js`.
- **The key only adds, and only its member's runs.** Reading and deleting need the sign-in.
- **Everything is shown as plain text.** Records come from outside; links go only to the hosts in `run-rules.js`.

## Configuration

| What | Where | Default |
|---|---|---|
| tasks, metric names and rules, hosts of files, folders of notes | `site/js/run-rules.js` | the example of a warm rod |
| `{{SITE_ORIGIN}}` | `tools/run_record.py` (`RUN_SITE` overrides it for a test) | |
| `{{PAGES_PROJECT}}` | `tools/run_record.py`: the folder `~/.config/{{PAGES_PROJECT}}-ai-log`, the same as the AI log's | |
| sizes | `MAX` in `lib/runs.js` | 200 KB, 200 parameters, 500 metrics, 10 tables of 200 rows, 300 runs per member |
| runs side by side | `MOST` in `site/js/runs.js` and `getRuns()` in `lib/runs.js` | 4 |
| rows a day for automatic uploads | `DAY_ROWS` in `ai-log`'s `lib/conversations.js` | shared with the AI log; a run writes 2 |

## Self-check before shipping

- [ ] `node tools/test-runs.mjs` passes (51 tests in the library, 48 in a site, where the guide and the demo's records lie elsewhere).
- [ ] `node assets/demo/test-runs-ui.mjs` passes in the library (45 checks; needs `fetch-vendor.sh` of `lecture-notes-reader` once).
- [ ] `run_record.py check` on a record with one condition taken out names that condition.
- [ ] A key made for conversations only is refused by `/api/run`, and a key for runs by `/api/ailog`.
- [ ] Without any run the tab looks as before; with the database off it says "Couldn't load this." with **Try again**.
- [ ] 1440, 390 and 320 px, light and dark: the page is never wider than the screen, the names of the rows stay at the left edge while the
      comparison scrolls.
- [ ] Two runs that differ in one parameter show exactly that parameter (and the run time) under "What differs".

## References

- [assets/RUN-RECORD.md](assets/RUN-RECORD.md): the format, field by field.
- [references/design.md](references/design.md): the page, its sizes and states, the data and the costs.
- [references/decisions.md](references/decisions.md): what was chosen, instead of what, and why.

Origin: the NAND Capstone 2026 Winter team site.
