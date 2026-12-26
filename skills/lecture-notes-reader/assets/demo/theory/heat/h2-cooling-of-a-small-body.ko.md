# H2. 예시 장: 작은 물체의 냉각

두 번째 짧은 예시 장이다. 읽기 화면에서 옆 장으로 넘어가고 [H1](h1-heat-flow-in-a-rod.md)로 돌아오는 링크를 보이려고 두었다.

## 집중 정수 모델 <!-- The lumped model -->

작은 금속 공이 온도 $T_\infty$인 흐르는 공기 안에 있다. 공 안의 열 이동이 표면의 열 손실보다 훨씬 빠르면 공의 온도는 $T(t)$ 하나로 나타낼 수 있다. 표면적 $A$에서 열전달 계수 $h$로 잃는 열만큼 온도가 내려간다.

$$
m c\,\frac{dT}{dt} = -h A\,(T - T_\infty) \tag{H2.1}
$$

해는 공기의 온도에 지수 함수로 다가간다.

$$
T(t) = T_\infty + (T_i - T_\infty)\,e^{-t/\tau_c}, \qquad \tau_c = \frac{m c}{h A} \tag{H2.2}
$$

## 모델이 성립하는 조건 <!-- When the model holds -->

공 안에서도 열은 H1의 Fourier 법칙 \eqref{H1.1}에 따라 이동한다. 이 안쪽 흐름이 표면의 손실보다 빠를 때 공을 "하나의 덩어리"로 볼 수 있다. 두 흐름의 비가 Biot 수이다.

$$
\mathrm{Bi} = \frac{h L_c}{k}, \qquad L_c = \frac{V}{A} \label{eq:biot}
$$

> 흔히 쓰는 기준: $\mathrm{Bi} < 0.1$이면 이 모델의 오차는 몇 퍼센트이다.

복사는 손실 항을 하나 더한다. 이 내용은 [H3](h3-radiation.md)에서 다룬다. 아직 공개되지 않은 장이므로 링크가 회색 글자로 보인다.
