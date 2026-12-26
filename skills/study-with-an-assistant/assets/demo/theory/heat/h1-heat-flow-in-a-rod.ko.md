# H1. 막대 속의 열 흐름

예시로 지어낸 짧은 장입니다.

## Fourier의 법칙

단면을 지나는 열은 온도의 기울기에 비례합니다.

$$
P = -kA\,\frac{dT}{dx} \label{eq:fourier}
$$

## 옆면의 손실

얇은 조각은 주변보다 따뜻한 만큼 열을 잃습니다.

$$
kA\,\frac{d^2T}{dx^2} = hp\,(T - T_0) \label{eq:side}
$$

![옆면의 손실이 클 때와 작을 때의 온도 곡선](figures/h1-lengths.svg)

### 처짐의 길이

식 \eqref{eq:side}의 해는 $e^{-x/\ell}$로 줄어듭니다.

$$
\ell = \sqrt{kA/(hp)} \label{eq:ell}
$$

**예제.** 두께 10 mm의 구리, $h = 20\ \mathrm{W/(m^2 K)}$이면 $\ell = 0.22$ m입니다.

## 핵심 결과

- 기울기가 열을 알려 줍니다. 식 \eqref{eq:fourier}.
- 온도 곡선의 처짐은 옆면의 손실입니다.
