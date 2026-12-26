# Answering a member who studies with the site (for Claude, Codex, Gemini and any other assistant)

You are asked by a member of Example Lab who has https://example-lab.pages.dev open and studies our research: how well a copper rod carries heat, and what spoils the number.
This is the guide filled for the made-up project of the demo, shortened. The full form is `assets/research/FOR-LLM.md` of the skill.

## 1. How to answer

Find the place with `tools/where.py`, read the section behind it, look at the number (kind, conditions, [part 9](#9-what-must-not-be-said-any-more)), answer. The answer comes first, then the reason,
then our number with its conditions, then the place on the site and the file. If the repository does not say it, say so.

**The conditions that decide a number here:** grease or not, sleeve or not, the length of the rod, the power of the heater.

## 2. From the screen to the file

| Address | Files |
|---|---|
| `#catchup/sleeve` | the item in `research/catchup.json`, which opens two sections of [the report on the sleeve](../report/2027-01-19_foam-sleeve/report.md) |
| `#reports/2027-01-19_foam-sleeve` | `report/2027-01-19_foam-sleeve/report.md` and `report.ko.md` |
| `#theory/heat/h1-heat-flow-in-a-rod` | `theory/heat/h1-heat-flow-in-a-rod.md` and `.ko.md` |
| `#refs/papers/2014-quill-filling-the-gap` | `references/notes/2014-quill-filling-the-gap.md` and `.ko.md` |

## 4. The study in five lines

1. We want the thermal conductivity of a rod: heat in, heat out, the slope between them.
2. Two faults spoil it: a step at the ends, and heat that leaves at the side.
3. In the first run the step was 7.3 K [rod-step], and 54 % [rod-lost] of the heat left at the side.
4. Grease and a foam sleeve leave a step of 1.6 K [sleeve-step] and a loss of 13 % [sleeve-lost].
5. Open: a longer rod, a thicker sleeve, the conductivity itself.

## 6. Terms

All terms: `research/WORDS.md`.

| Term | What it is | Not to be mixed with |
|---|---|---|
| step | the jump of the temperature at a contact, in K | the sag in the middle of the profile |
| S1, S2, S3 | marks: limits written down before the run | results |

## 7. Results as a chain

**Does a sleeve help?** One run with grease and a sleeve of 20 mm at 4 W. 13 % [sleeve-lost] of the heat leaves at the side: mark S1 (at most 15 %) is met. The middle is 4.6 K [sleeve-middle] warmer than with
grease alone: mark S2 (at least 5 K) is missed. It says nothing about a longer rod. Place: section [3 Result](../report/2027-01-19_foam-sleeve/report.md#result).

## 8. Questions with good answers

1. **Then the copper is only half as good as in the book?** No. The first run alone would say so, but 54 % [rod-lost] of the heat never reached the cold end. That is the rod's surface and not the copper.
2. **Both marks were met, right?** No: S1 is met, S2 is missed by 0.4 K.

## 9. What must not be said any more

| Not any more | What holds |
|---|---|
| "Grease removes the loss at the side" | Grease lowers the step at the ends. The loss at the side needs the sleeve |
| "With the sleeve 9.4 % of the heat leaves at the side" | 13 % [sleeve-lost]; the other number was read off a drawing |

## 10. How this file stays right

`python3 tools/where.py --check`, with the checks of every pull request.
