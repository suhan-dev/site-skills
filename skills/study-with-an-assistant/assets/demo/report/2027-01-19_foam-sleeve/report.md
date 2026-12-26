# The foam sleeve

Made up for the demo.

## Conditions

Copper rod, 200 mm, heater 4.00 W, room 21.1 °C, grease at both ends, foam sleeve of 20 mm.

## How the loss is found

### The balance

What enters at the hot end and does not arrive at the cold end has left at the side:

$$
P_\mathrm{side} = P_\mathrm{heater} - P_\mathrm{cold} \label{eq:balance}
$$

### The curve

With a loss at the side the profile sags. The length that decides it is

$$
\ell = \sqrt{\frac{kA}{hp}} \label{eq:length}
$$

with the cross-section $A$, the perimeter $p$ and the loss coefficient $h$. In equation \eqref{eq:length} only $h$ changes with the sleeve.

![Temperature along the rod, without and with the sleeve](figures/profile.svg)

## Result

Of the heat 13 % [sleeve-lost] leaves at the side, against 54 % [rod-lost] without a sleeve. The middle is 4.6 K [sleeve-middle] warmer than with
grease alone. The mark S1 is met, S2 is missed.

## What it does not say

Nothing about a longer rod, and nothing about a thicker sleeve.
