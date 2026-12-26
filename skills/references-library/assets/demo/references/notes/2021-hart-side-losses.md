# Steady heat conduction in slender rods with side losses

B. Hart, C. Lin · Journal of Example Thermal Science 12(3) · 2021 · [DOI 10.0000/jets.2021.0312](https://doi.org/10.0000/jets.2021.0312)

**One number, the loss coefficient, is enough to describe the sag of a thin rod within 2 % of the measured temperatures.**

## Context

- **Who and where:** B. Hart and C. Lin, Example Lab; Journal of Example Thermal Science 12(3), 2021.
- **The problem then:** The sag was measured in several places, and every group described it with a curve of its own.
- **Known before:** Three measurements of rods with a bare side, none of them in our list.
- **What they tried, and why:** One equation for all of them, with the loss at the side proportional to how much warmer the rod is than the room.
- **What came out:** A single coefficient per rod fits every sensor within 2 %.
- **What came next:** Their second paper fits the coefficient from the profile; we have not read it yet.
- **In our work:** It is the model of our report, and the fit starts from their equation.

## What they did

With $T_\infty$ the temperature of the room, a round rod of diameter $d$ and conductivity $k$ that loses heat at its side with the coefficient $h$ obeys

$$\frac{d^2T}{dx^2} = m^2\,(T - T_\infty), \qquad m^2 = \frac{4h}{kd}.$$

## What it means for our work

For our rod, aluminium with $k = 237$ W/(m K), $d = 6$ mm and $L = 0.30$ m, and with $h = 10$ W/(m² K) for still air, $m^2 = 40/(237 \cdot 0.006) = 28$ per m², so $m = 5.3$ per metre and $mL = 1.6$. That is not small: the loss at the side can't be left out.

## Limits

The coefficient of still air changes with the temperature of the rod. They keep it constant and say so.

*Made up for this demo: there is no such paper. Reading: full text. Figures: all 6 seen.*
