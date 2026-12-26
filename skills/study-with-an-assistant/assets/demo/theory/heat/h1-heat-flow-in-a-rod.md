# H1. Heat flow in a rod

A short sample chapter, made up for the demo.

## Fourier's law

The heat that flows through a cross-section is proportional to the slope of the temperature:

$$
P = -kA\,\frac{dT}{dx} \label{eq:fourier}
$$

## Loss at the side

A thin slice loses heat to the room in proportion to how much warmer it is than the room:

$$
kA\,\frac{d^2T}{dx^2} = hp\,(T - T_0) \label{eq:side}
$$

![A profile with much and with little loss at the side](figures/h1-lengths.svg)

### The length of the sag

The solutions of equation \eqref{eq:side} fall as $e^{-x/\ell}$ with

$$
\ell = \sqrt{kA/(hp)} \label{eq:ell}
$$

**Worked example.** Copper, 10 mm thick, $h = 20\ \mathrm{W/(m^2 K)}$: $\ell = 0.22$ m.

## Key results

- The slope gives the heat, equation \eqref{eq:fourier}.
- A sag in the profile is a loss at the side.
