# The foam sleeve

A made-up result, to show what one finished text holds. Everything in it can be found without asking anybody.

## Conditions

Copper rod, 200 mm long, 10 mm thick, five thermometers at 10, 55, 100, 145 and 190 mm. Heater 4.00 W, room 21.1 °C, grease at both
ends, foam sleeve 20 mm. Read after two hours. `python3 code/rod.py --run foam-sleeve --seed 11 --draws 2000`, Python 3.12, NumPy 2.1.
Raw result: `code/results/rod_foam-sleeve.txt`.

## Why

Without a sleeve 54 % [rod-lost] of the heat leaves at the side, and the step at the hot end is 7.3 K [rod-step]. Grease made the step
small and left the loss as it was. So the side is next, and only the side: one change at a time.

## The marks, written before the run

- **S1.** At most 15 % of the heat leaves at the side.
- **S2.** The middle of the rod is at least 5 K warmer than with grease alone.

They come from the size of the loss without a sleeve and the thermal conductivity of the foam in its data sheet.

## Result

- **S1 is met:** 13 % [sleeve-lost].
- **S2 is missed:** 4.6 K [sleeve-middle].

## Why it came out so

The foam cuts the loss to about a quarter, as its data sheet says. The middle stays 0.4 K under the mark because the mark took the room for as
warm as on the day of the first run.

**Another explanation:** the sleeve is not closed at the thermometers. Then the two readings beside a cable would lie below the curve through the
others. They don't, by the error of a thermometer (0.2 K). A run with the slits taped would settle it.

## What it does not say

Nothing about a longer rod (mark S3), and nothing about a thicker sleeve.
