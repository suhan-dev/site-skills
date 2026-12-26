# Runs: the page, the data, the costs

![The list](../screenshots/list-1440-light.png)

## Three views, three addresses

| Address | View |
|---|---|
| `#reports/runs` | the list, the newest first |
| `#reports/runs/<id>` | one run |
| `#reports/runs/<id>,<id>` | two to four side by side, in the order they were picked |

A comparison is an address, so it can be sent to a teammate or put into a report. **Copy command** puts the exact command of a run on the
clipboard. A run with a `baseline` has the link "Compare with its baseline".

## The list

- One row per run: a box to pick it, the title, task · member · date · state, and at the right its main number with name, case and unit.
- Which number is the main one: the metric with the lowest `main` in `run-rules.js`, up to three cases of it. Without such a metric the
  record's first three.
- Chips for task and member, each with a count. A count answers "how many would I see if I pressed this", so it follows the other row.
  The chips of tasks show only tasks that have runs; the row of members is there from two members on.
- Numbers: four significant digits, the full value in the tooltip. Below 0.01 and from 100,000 on as a power of ten. A metric with
  `power: true` is always a power of ten, so that rates of different size can be compared at a glance.
- The box is 16 px, its label is the target: 28 × 24 px and, with the invisible frame around it, 44 px.
- Picking the first run brings a bar at the lower edge: how many are picked, **Clear**, **Compare** (off until two are picked). At four the
  other boxes go off. The bar is sticky, so it is in reach at any place of the list; on a phone it stands above the home indicator.

## The comparison

- **Results** first: a row per name and case, a column per run, a dash where a run does not have the number. Under a value its error
  (`±`), its limit, and for a speedup what it is measured against.
- **What differs** next: parameters by symbol, the terms of the model one by one as On, Off or a dash (not named in that run), then the
  other conditions. The run's own part (script, command, commit, versions, hardware, seconds) is compared line by line, so a changed
  commit shows.
- **The same in all runs (n)** is folded.
- On a phone the table scrolls inside itself and the first column stays (126 px); a column of a run is at least 150 px.

![One run, dark](../screenshots/run-1440-dark.png)

## One run

Title, the line under it (task, member, date, state, Copy command, Note, baseline, Delete for one's own), then Results, the eleven
conditions in the order of `RUN-RECORD.md`, the tables, the files with their SHA-256. A method check has one line in the warning colour
before the results. **Delete** asks once more in the button itself and goes back after four seconds.

## States

| When | What stands there |
|---|---|
| no run on the site yet | nothing: the row "Reports · Runs" is hidden and the tab looks as without this skill |
| the answer takes longer than half a second | "Loading" (`load.js`) |
| the database or the connection fails | "Couldn't load this." with **Try again**; it asks again by itself once the connection is back. The row stays, or the page could not be found again |
| filters leave nothing | "No runs match." |
| an address whose run was deleted | "This run is not there." with the way back to all runs |

A record never changes, so one that was loaded is kept for the visit; only the list is asked for again.

## Words

The frame is in both languages (`run-strings.js`), the names of the numbers too (`run-rules.js`). Titles, conditions and tables are the
record's own words and stay as they were sent.

## Data

One table in D1, made on first use:

```sql
CREATE TABLE sim_runs (id TEXT PRIMARY KEY, member TEXT, saved INTEGER, item TEXT, body TEXT) WITHOUT ROWID
```

`item` is the list entry, `body` the whole record, both JSON. A deleted run keeps its row with empty texts, so its id stays used. The
list reads `item` only; `body` goes to the page as it is stored, without being parsed on the server.

What the server does with a record: only known fields are kept, keys and passwords in the text are hidden (`hide()` of the AI log),
every size has a limit, links go only to the hosts of `run-rules.js` over https, and `note` can only be a `.md` file in the folders named
there.

## Costs on the free plan

| Action | D1 rows |
|---|---|
| sending a run | 2 written and counted against the day's allowance for uploads; the member's runs are counted first, so the whole table is read once |
| the list | one row per run read |
| one run or a comparison | one row each |

Reading a big record (64 KB in the test, 500 metrics and 1,000 table rows) takes about 2 ms, of the 10 ms that a request may use. Nothing
is polled: the list is asked for when the page is opened.
