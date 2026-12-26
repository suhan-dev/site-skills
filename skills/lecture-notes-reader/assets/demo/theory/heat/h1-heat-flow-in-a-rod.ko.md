# H1. 예시 장: 막대의 열 흐름

읽기 화면을 보이기 위한 짧은 예시 장이다. 번호가 붙은 절, `\tag`와 `\label`이 있는 식, 긴 설명이 있는 그림, 표, 폭이 넓은 식 하나, 다른 장으로 가는 링크가 있다. 얇은 막대의 한쪽 끝을 가열하고 다른 쪽 끝을 식힌다. 막대의 온도가 어떤 분포로 안정되는지, 그때까지 얼마나 걸리는지를 구한다.

## Fourier 법칙 <!-- Fourier's law -->

열은 뜨거운 쪽에서 차가운 쪽으로 흐르고, 열유속은 온도의 기울기에 비례한다.

$$
q = -k\,\frac{\partial T}{\partial x} \tag{H1.1}
$$

음의 부호는 열이 기울기를 따라 내려간다는 뜻이다. 기울기가 클수록 더 많은 열이 흐른다.

## 열 방정식 <!-- The heat equation -->

막대에서 $x$와 $x + dx$ 사이의 얇은 조각을 생각한다. 1초 동안 얻는 열은 들어온 열유속에서 나간 열유속을 뺀 값이고, 이 열이 조각의 온도를 올린다.

$$
\rho c\,\frac{\partial T}{\partial t} = -\frac{\partial q}{\partial x} \tag{H1.2}
$$

식 \eqref{H1.2}의 열 수지에 Fourier 법칙 \eqref{H1.1}을 넣는다.

$$
\frac{\partial T}{\partial t} = \alpha\,\frac{\partial^2 T}{\partial x^2} \label{eq:heat}
$$

원문의 식 \eqref{eq:heat}에는 `\tag`가 없다. 읽기 화면이 비어 있는 다음 번호를 붙인다.

## 정상 상태 <!-- Steady state -->

양 끝을 $T(0) = T_0$, $T(L) = T_L$로 고정하고 기다린다. 더 이상 변하는 것이 없으므로 \eqref{eq:heat}의 왼쪽 변은 0이고, 온도 분포는 직선이다.

$$
T_\infty(x) = T_0 + (T_L - T_0)\,\frac{x}{L} \label{eq:steady}
$$

![세 시각에서 막대의 온도](figures/h1-profiles.svg)

*Figure H1.1.* 막대의 온도. $t = 0$(점선)에는 안쪽이 균일하고 양 끝만 고정되어 있다. 시간 상수 $\tau$ 하나가 지나면 분포가 직선 쪽으로 휜다. $t \to \infty$에서는 직선인 정상 분포 \eqref{eq:steady}이다.
