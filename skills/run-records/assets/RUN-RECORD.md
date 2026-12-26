# Run record: the format of one simulation run

One run gives one JSON file. The code writes it from its config and its output, so nobody types a number. Send it, and the run is on
the site a few seconds later, without a commit or a deploy: **Reports → Runs**, where runs are compared side by side. Only the
signed-in members see it.

```bash
python3 tools/run_record.py key                # once per computer: takes your upload key from the clipboard
python3 tools/run_record.py check run.json     # is it complete? Nothing is stored
python3 tools/run_record.py send run.json
python3 tools/run_record.py md run.json        # the section `Simulation conditions` for a README, a note or a report
```

**The key.** You make it yourself: site → AI log → Add conversations → Automatic, tick "Simulation runs", **Copy a new key**, then run
the `key` command above. The key can only add runs of yours. It cannot read, change or delete. Never type or paste it into a chat, a
file or a command.

**In the code.** `run_info(__file__, t0, ["numpy", "scipy"])` from `tools/run_record.py` fills in the `run` part: script, command,
commit, versions, hardware and seconds.

**The same file** also goes into the result folder of the code (`results/<run id>.json`) if the run belongs to a note or report. Raw
output does not go into the repository: put it into the team's folder, and the record holds the link and the SHA-256.

## Fields

| Field | Required | What |
|---|---|---|
| `format` | yes | `"run-record/1"` |
| `id` | yes | `<YYYY-MM-DD>_<member>_<topic>`, letters, digits, `.` and `-`. The member must be the owner of the key |
| `title` | yes | what the run asks, 80 characters or fewer |
| `task` | yes | one of the project's tasks: `T1`, `T2`, `T3` |
| `status` | yes | `check` (assumed values, tests the method) or `result`. The page says `check` in words on every run |
| `conditions` | yes | the 11 points below |
| `metrics` | yes, one or more | the numbers to compare: `name`, `case`, `value`, `unit`, and `error` or `limit` if there is one. A value above its limit is red |
| `tables` | no | small tables: `title`, `columns`, `rows` |
| `files` | no | big files: `name`, `url`, `sha256`, `bytes` |
| `baseline` | no | the id of the run this one is compared with |
| `note` | no | path of the note or report in the repository |

`conditions` has these keys. All are required. Where one does not apply, write `"none"` or `"not in the model"`: an empty field is a
question for the reader, "none" is an answer.

| Key | Content |
|---|---|
| `purpose` | what the run is meant to find out |
| `target` | what is simulated: the object, its size, how many of them |
| `model_on`, `model_off` | lists of the terms of the model that are in, and of those that are left out |
| `parameters` | list of `symbol`, `meaning`, `value`, `unit`, `source`. An assumption starts its source with `assumed` |
| `operation` | what is done to it: steps, times, order |
| `environment` | the conditions around it: temperature, load, age |
| `numerics` | method, grid, step, tolerance, samples, settings of an optimizer |
| `random` | `seed`, `generator`, `split` (how seeds are divided between parallel parts); or `"none"` |
| `run` | `script`, `command`, `commit`, `versions`, `hardware`, `seconds` |
| `repeat` | the same command run again: same numbers or not |
| `limits` | what it was compared with, and where it cannot be trusted |

## Metric names

The comparison puts metrics with the same `name` and `case` side by side. Use these names where they fit, others are allowed and show
as they are written. The rules stand in `site/js/run-rules.js`; change both together.

| Name | Unit | Meaning |
|---|---|---|
| `error_worst`, `error_mean` | K | difference from the exact answer, at the worst point and on average. A `limit` holds at every point, so only `error_worst` may carry one |
| `time_to_<x>K` | s | time until the middle is within x kelvin of the ends. `case` says where the time comes from: it starts with `model` or `measured` |
| `speedup` | - | time of the reference divided by the time of this method. It needs a `versus` object: `reference` (`explicit scheme` or `fine mesh`), `unknowns` (number), `error` (the equal error, in words), `cores` (number) |

## What the server refuses

- A missing or empty required field, a parameter without `source`, a run without `command` or `commit`, a random run without `seed`.
- An `id` that does not match the key's member, or that exists already with other content. **A record does not change after it is
  sent.** A corrected run gets a new id, and the old one can be deleted on the site by its member. A deleted id is not used again.
- More than 200 KB, 200 parameters, 500 metrics, 10 tables of 200 rows. Bigger things are files.
- A `limit` on `error_mean`, a `time_to_<x>K` whose `case` does not start with `model` or `measured`, a `speedup` without a complete
  `versus`.
- Links to anything but `https://drive.google.com/`, `https://docs.google.com/` and `https://github.com/`.

A key or a password in the text is hidden, as in the AI log. Unknown fields are dropped. Everything is shown as plain text, never as
HTML.

## Example

```json
{"format": "run-record/1", "id": "2027-01-11_alex_crank-nicolson-41-3s", "task": "T1", "status": "check",
 "title": "Crank-Nicolson, 41 points, step 3 s",
 "conditions": {
  "purpose": "Which scheme is accurate enough for the study of the loss to the air",
  "target": "one straight aluminium rod, 0.5 m, 10 mm thick, warm everywhere at the start",
  "model_on": ["conduction along the rod", "ends held at 20 C"],
  "model_off": ["loss to the air", "contact at the ends"],
  "parameters": [
   {"symbol": "alpha", "meaning": "thermal diffusivity", "value": 9.8e-5, "unit": "m2/s", "source": "aluminium, table value"},
   {"symbol": "T0", "meaning": "temperature at the start", "value": 60, "unit": "C", "source": "assumed; the oven gives 55 to 65"}],
  "operation": "1200 s of cooling, compared with the exact series every 60 s at every point",
  "environment": "still air at 20 C",
  "numerics": "Crank-Nicolson; 41 points; step 3 s; 400 steps",
  "random": "none",
  "run": {"script": "code/rod.py", "command": "python3 code/rod.py records", "commit": "<sha>", "versions": "Python 3.13.18", "hardware": "4 CPUs, no GPU", "seconds": 0.085},
  "repeat": "computed twice, the same numbers",
  "limits": "compared with the exact series only, not with a measurement"},
 "metrics": [
  {"name": "error_worst", "case": "60 to 1200 s", "value": 0.02196, "unit": "K", "limit": 0.1},
  {"name": "error_mean", "case": "60 to 1200 s", "value": 0.001943, "unit": "K"}],
 "baseline": "2027-01-08_alex_explicit-41"}
```
