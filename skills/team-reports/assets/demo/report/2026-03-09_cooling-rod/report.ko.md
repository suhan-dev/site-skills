# 막대의 냉각: 258초, 길이가 정한다

- Date: 2026-03-09
- Status: draft
- Authors: Alex, Blair

**양 끝을 20 °C로 유지한 0.5 m 알루미늄 막대는 초과 온도의 63 %를 258초 만에 잃는다. 길이가 두 배이면 네 배의 시간이 걸린다.**

## 모델

열은 막대를 따라서만 흐르고, 양 끝은 실온을 유지한다. 온도 $T(x,t)$는 다음 식을 따른다 [1].

$$\frac{\partial T}{\partial t} = \alpha\,\frac{\partial^2 T}{\partial x^2}, \qquad \alpha = \frac{k}{\rho c} \label{eq:heat}$$

알루미늄의 경우 $\alpha = 9.8\times10^{-5}$ m²/s이다. 막대를 따라 공기로 빠져나가는 열은 무시하며, 그 크기는 끝에 적었다.

### 줄어드는 것

식 \eqref{eq:heat}의 해에서 가장 느린 부분은 양 끝 사이의 사인 반파이다 [1, 2]. 이 부분은 다음 시간 상수로 줄어든다.

$$\tau = \frac{L^2}{\pi^2 \alpha} \label{eq:tau}$$

고르게 데운 막대에서 그다음 부분은 세 번째 반파이다. 시간 상수가 이 값의 9분의 1이므로 일찍 사라진다.

## 결과

![0초, 258초, 516초 뒤 막대의 온도 분포](figures/rod.ko.svg)

$L = 0.5$ m이면 식 \eqref{eq:tau}에서 258초를 얻는다. Figure \ref{fig:rod}는 세 시점의 온도 분포이다. 가운데는 60 °C에서 시작해 시간 상수의 한 배 뒤에 34.7 °C, 두 배 뒤에 25.4 °C가 된다.

| 길이 | 시간 상수 | 가운데가 1 °C 이내로 들어오는 시간 |
|---|---|---|
| 0.25 m | 65 s | 238 s |
| 0.5 m | 258 s | 953 s |
| 1.0 m | 1034 s | 3814 s |

## 모델에 없는 것

- 공기로 빠져나가는 열. 열전달 계수가 10 W/(m²·K)이고 막대의 지름이 10 mm이면 시간 상수는 30 % 줄어 181초가 된다.
- 양 끝의 접촉. 접촉이 나쁘면 막대가 더 긴 것과 같으므로, 측정한 시간은 접촉이 좋은 경우의 상한이다.

## 다음 일

막대 하나를 측정해 비교한다. 센서 하나로 충분한지는 [센서는 두 개인가 하나인가](../2026-03-16_two-sensors/report.md)에서 다룬다.

## 참고문헌

1. J. Fourier, *Théorie analytique de la chaleur*, Firmin Didot, Paris, 1822.
2. H. S. Carslaw and J. C. Jaeger, *Conduction of Heat in Solids*, 2nd ed., Oxford University Press, 1959.
