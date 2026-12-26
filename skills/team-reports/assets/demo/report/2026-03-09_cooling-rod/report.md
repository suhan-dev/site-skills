# Cooling of a rod: 258 seconds, set by its length

- Date: 2026-03-09
- Status: draft
- Authors: Alex, Blair

**An aluminium rod of 0.5 m, held at 20 °C at both ends, loses 63 % of its excess temperature in 258 s. Twice the length needs four times as long.**

## The model

Heat flows along the rod only, and the ends stay at the temperature of the room. The temperature $T(x,t)$ then follows [1]

$$\frac{\partial T}{\partial t} = \alpha\,\frac{\partial^2 T}{\partial x^2}, \qquad \alpha = \frac{k}{\rho c} \label{eq:heat}$$

For aluminium $\alpha = 9.8\times10^{-5}$ m²/s. The loss to the air along the rod is neglected; its size is given at the end.

### What decays

The slowest part of the solution of \eqref{eq:heat} is a half sine wave between the ends [1, 2]. It decays with the time constant

$$\tau = \frac{L^2}{\pi^2 \alpha} \label{eq:tau}$$

In a rod that was warmed evenly the next part is the third half wave. It has a ninth of this time constant, so it is gone long before.

## Result

![The temperature along the rod after 0, 258 and 516 seconds](figures/rod.svg)

With $L = 0.5$ m, \eqref{eq:tau} gives 258 s. Figure \ref{fig:rod} shows the profile at three times. The middle starts at 60 °C and is at 34.7 °C after one time constant and at 25.4 °C after two.

| Length | Time constant | Middle within 1 °C after |
|---|---|---|
| 0.25 m | 65 s | 238 s |
| 0.5 m | 258 s | 953 s |
| 1.0 m | 1034 s | 3814 s |

## What the model leaves out

- The loss to the air. With 10 W/(m²·K) and a rod 10 mm thick the time constant falls by 30 %, to 181 s.
- The contact at the ends. A poor one works like a longer rod, so the measured time is an upper limit for a good one.

## Next

Measure one rod and compare. Whether one sensor is enough is the question of [Two sensors or one](../2026-03-16_two-sensors/report.md).

## References

1. J. Fourier, *Théorie analytique de la chaleur*, Firmin Didot, Paris, 1822.
2. H. S. Carslaw and J. C. Jaeger, *Conduction of Heat in Solids*, 2nd ed., Oxford University Press, 1959.
