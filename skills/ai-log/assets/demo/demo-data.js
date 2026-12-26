// Demo only: made-up conversations of three made-up members with their assistants, about a made-up project, "Heat flow in a
// rod". Times are the team's (Asia/Seoul here); the demo's clock stands at Thu 2027-01-21 10:00 (index.html).
// Each entry is in the site's own format (conversations/README.md) without its keys; fake-api.js gives them their keys.
const at = (day, hm) => new Date(`2027-01-${String(day).padStart(2, "0")}T${hm}:00+09:00`).toISOString().replace(".000Z", "Z");
const u = (day, hm, text) => ({ at: at(day, hm), by: "user", text });
const a = (day, hm, text) => ({ at: at(day, hm), by: "ai", text });
const steps = (day, hm, text) => ({ at: at(day, hm), type: "steps", text });
const note = (day, hm, dir, who, text, more = {}) => ({ at: at(day, hm), type: "note", dir, who, text, ...more });
const ask = (day, hm, text, options, more = {}) => ({ at: at(day, hm), type: "ask", text, options, ...more });
const ev = (day, hm, text) => ({ at: at(day, hm), type: "event", text });
const P = "Heat flow in a rod";

export const CONVERSATIONS = [
  /* ---------- Alex ---------- */
  { member: "alex", id: "fit-cooling-curve", tool: "claude-code", kind: "project", project: P, title: "Fit the cooling curve", state: "review", messages: [
    u(20, "14:02", "The bench run from Monday is in data/bench/2027-01-18.csv. Fit the cooling curve of the middle sensor and tell me the time constant. Say how sure you are."),
    steps(20, "14:03", "Fit the cooling curve\n✱ Read the bench file\n○ Fit an exponential to the middle sensor\n○ Check the fit by hand\n○ Write the result"),
    a(20, "14:05", "I read the file: three sensors, one reading every 2 s, **1,840 rows**. The middle sensor starts at 61.4 °C and ends at 24.9 °C; the room sensor stays at 22.0 °C the whole time."),
    steps(20, "14:20", "Fit the cooling curve\n✓ Read the bench file\n✓ Fit an exponential to the middle sensor\n✱ Check the fit by hand\n○ Write the result"),
    note(20, "14:21", "out", "coordinator", "Should the room temperature be fitted too, or taken from the room sensor? The two give different time constants."),
    note(20, "14:24", "in", "coordinator", "Take it from the room sensor: it is the one to trust. Fitting it as well lets the time constant drift.", { attached: 1 }),
    a(20, "14:40", "## Result\n\nThe middle sensor falls to the room temperature along one exponential, closely.\n\n| Quantity | Value |\n|---|---|\n| time constant | **412 s** |\n| room temperature | 22.0 °C, from the room sensor |\n| largest gap to the data | 0.3 K |\n\nChecked by hand: after 412 s the excess temperature should be 1/e of 39.4 K, which is 14.5 K. The file says 14.7 K at that time.\n\n```python\npopt, _ = curve_fit(cool, t, temp, p0=(40.0, 400.0))\ntau = popt[1]  # 412 s\n```"),
    steps(20, "14:41", "Fit the cooling curve\n✓ Read the bench file\n✓ Fit an exponential to the middle sensor\n✓ Check the fit by hand\n✓ Write the result"),
    ask(20, "14:45", "Which time constant goes into the report?", [{ label: "412 s from the whole run", note: "All 1,840 readings, the room temperature from its sensor" }, { label: "405 s from the first ten minutes", note: "Where the rod is still far from the room" }], { pick: 0, chosen: 0 }),
    u(20, "17:30", "412 s it is. Put it in the report draft and add a row to the verification log."),
    a(20, "17:38", "Done. The draft says 412 s, and the row is `alex-heat-model-01` in verification/alex/alex-heat-model.csv, with the script as its check."),
    ev(20, "17:39", "Marked ready for review"),
    a(21, "09:20", "Good morning. The second bench run of last night fits to **409 s**, within 1 % of the first. The plot is in [the plotting thread](#ai/alex/plot-bench-run). Ready for you to look at."),
  ] },
  { member: "alex", id: "sensor-spacing", tool: "claude-code", kind: "project", project: P, title: "Sensor spacing along the rod", state: "waiting", messages: [
    u(19, "10:12", "We have five more thermocouples. Where along the 400 mm rod should they go?"),
    a(19, "10:20", "Closer together near the heated end, where the temperature falls fastest:\n\n- 0, 20, 45, 80, 130, 200, 300 and 400 mm\n- the gaps grow by about 1.5 each time\n\nThis keeps the error of the slope under 2 % everywhere."),
    u(19, "10:31", "The clamp takes the first 15 mm. Does that change it?"),
    a(19, "10:36", "Then the first sensor goes to 15 mm and the second to 35 mm; the rest stays. **Before I write it into the bench plan:** should the spare sensor go on the clamp itself, to measure what it takes away?"),
  ] },
  { member: "alex", id: "plot-bench-run", tool: "claude-code", kind: "project", project: P, title: "Plot the bench run", state: "working", messages: [
    u(21, "09:05", "Plot both bench runs on one figure, the temperature of each sensor against time, and the fit over the middle one."),
    steps(21, "09:06", "Plot the bench runs\n✓ Read both files\n✱ Draw the figure\n○ Put it in the report"),
    a(21, "09:40", "The figure is drawn: two runs, six curves, the fits as dashed lines. I am putting it into the report now."),
  ] },
  { member: "alex", id: "order-second-rod", tool: "claude-code", kind: "project", project: P, title: "Order parts for the second rod", state: "working", messages: [
    u(18, "16:00", "Make a list of what we need for the second rod, with a price for each part."),
    a(18, "16:25", "| Part | Price |\n|---|---|\n| aluminium rod, 400 mm | 18.00 |\n| foam sleeve | 6.50 |\n| thermocouples, 5 | 22.00 |\n\nIn all **46.50**. The list is in the bench notes."),
  ] },
  { member: "alex", id: "clean-bench-notes", tool: "claude-code", kind: "project", project: P, title: "Clean the bench notes", state: "done", messages: [
    u(16, "11:00", "The bench notes have three tables that say the same thing. Make them one."),
    a(16, "11:12", "Made one table of the three, sorted by date; nothing was lost. The old ones are gone from the notes."),
  ] },
  { member: "alex", id: "read-thermocouple-log", tool: "codex", kind: "chat", title: "Read the thermocouple log in Python", messages: [
    u(17, "13:40", "How do I read the logger's file in Python? It has a header of 6 lines and semicolons between the values."),
    a(17, "13:41", "Like this:\n\n```python\nimport pandas as pd\nlog = pd.read_csv(\"bench.csv\", sep=\";\", skiprows=6, decimal=\",\")\n```\n\nThe `decimal=\",\"` is for the comma in numbers that the logger writes."),
    u(17, "13:50", "The times come out as text."),
    a(17, "13:51", "Add `parse_dates=[\"time\"]`, or turn them into seconds: `log[\"s\"] = (log.time - log.time[0]).dt.total_seconds()`."),
  ] },
  { member: "alex", id: "fix-solver-test", tool: "claude-code", kind: "chat", title: "Fix the unit test of the solver", messages: [
    u(15, "20:10", "tests/test_solver.py fails since I changed the time step. Why?"),
    a(15, "20:14", "The test compares with a value worked out for the old step of 0.1 s. With 0.05 s the answer moves by 0.004 K, more than the test allows. I made the test take the step from the solver and widened it to 0.01 K, which is still a tenth of what the sensors can see."),
  ] },
  { member: "alex", id: "biot-number", tool: "gemini-cli", kind: "chat", title: "Explain the Biot number", messages: [
    u(14, "09:30", "In two sentences: what does the Biot number say about our rod?"),
    a(14, "09:30", "It compares how hard it is for heat to leave the surface with how easy it is to move inside the rod. Ours is about 0.02, so the rod is nearly the same temperature across its width and a one-dimensional model is enough."),
  ] },
  { member: "alex", id: "poster-words", tool: "chatgpt", kind: "chat", title: "Words for the poster", messages: [
    u(10, "18:00", "Give me a title for our poster about heat flow in a rod, under ten words."),
    a(10, "18:00", "\"How fast does a rod cool? Four sensors and a fit\""),
  ] },

  /* ---------- Blair ---------- */
  { member: "blair", id: "mesh-size", tool: "claude-code", kind: "chat", title: "Mesh size for the solver", messages: [
    u(20, "20:40", "Is a 2 mm mesh fine enough for the solver, or do I need 1 mm?"),
    a(20, "20:52", "2 mm is enough: with 1 mm the peak moves by 0.05 K and the time constant by 0.3 s. I added tests/test_mesh.py, which runs both and fails if they part by more than 0.1 K."),
    u(20, "21:05", "And the time step?"),
    a(20, "21:10", "For the explicit solver it must stay under dx² / (2α), which is 0.18 s here. I have not checked that against a run yet."),
  ] },
  { member: "blair", id: "units-bench-script", tool: "codex", kind: "chat", title: "Units in the bench script", messages: [
    u(18, "09:15", "The bench script prints watts but the heater is set in volts. Can you make it say both?"),
    a(18, "09:17", "It now prints `12.0 V, 6.0 W` from the heater's resistance of 24 Ω."),
  ] },
  { member: "blair", id: "insulation-plan", tool: "claude-code", kind: "project", project: P, title: "Insulation test plan", state: "done", messages: [
    u(19, "14:00", "Plan a test: the rod with and without the foam sleeve, the same heater."),
    a(19, "14:30", "Two runs of 40 minutes each, the sleeve on in the second. The plan is in the bench notes, with the order of the sensors."),
  ] },

  /* ---------- Casey ---------- */
  { member: "casey", id: "fin-derivation", tool: "chatgpt", kind: "chat", title: "Check my derivation of the fin equation", messages: [
    u(16, "22:00", "I derived the fin equation for our rod. Is the step from the heat balance to the second derivative right?"),
    a(16, "22:04", "Yes, if the temperature is the same across the rod's width, which a Biot number of 0.02 allows. One sign is off in the third line: the heat leaving the side is subtracted, not added."),
  ] },
  { member: "casey", id: "sleeve-paper", tool: "claude-code", kind: "chat", title: "Summary of the sleeve paper", messages: [
    u(12, "15:20", "Sum up the paper on foam sleeves in five lines."),
    a(12, "15:24", "- A sleeve cuts the heat lost through the side by about half\n- The joint between rod and sleeve matters more than the foam\n- A thin layer of grease halves the joint's resistance\n- The ends were not insulated\n- No numbers for rods thinner than 10 mm"),
  ] },
];

// Alex's upload key for automatic uploads, made on the site (only its name and times are ever shown)
export const KEYS = { alex: [{ id: "4f1c9a2be07d", name: "Mac", scope: "ailog", made: Date.parse(at(12, "18:20")), used: Date.parse(at(21, "09:41")) }] };
// what Alex keeps on top, the first pinned first
export const PINS = { alex: ["alex/sensor-spacing"] };
// what this browser "had shown" before the demo begins: everything until Wed 12:00, and Alex's cooling fit until 17:39
export const SEEN = { "": at(20, "12:00"), "alex/fit-cooling-curve": at(20, "17:39") };
