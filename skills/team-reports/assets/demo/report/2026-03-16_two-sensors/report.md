# Two sensors or one: one is enough, in the middle

- Date: 2026-03-16
- Status: draft
- Authors: Blair

**A sensor in the middle sees the slowest part alone. A second one at a quarter of the length only tells whether the rod was warmed evenly.**

## Why the middle

The second half wave is zero in the middle, so a sensor there never sees it. The third is there, and it decays nine times faster than the first:

$$\frac{T(L/2,t)-T_0}{T(L/2,0)-T_0} \approx e^{-t/\tau} \label{eq:middle}$$

With the time constant of [Cooling of a rod](../2026-03-09_cooling-rod/report.md) the third half wave has 12 % of its first height after one minute.

## What a second sensor would show

| Place | What it sees | Use |
|---|---|---|
| $L/2$ | first and third half wave | the time constant |
| $L/4$ | the second as well | whether the rod was warm evenly |

## Decision

One sensor at $L/2$, read once a second for 15 minutes.
