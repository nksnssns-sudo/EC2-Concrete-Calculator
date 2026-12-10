# A3-04 — независимая приёмка reverse-load

**Решение:** `ACCEPTED` на `aa423b640bc0639d4a1fe6cb4b6f687dac4eaccf`.
Это принятие ограниченного reverse scenario, не общий PASS конструкции и не
разрешение на merge.

## Проверенный метод

`calculateReverseResistance` берёт только существующий результат
`EC2.calculate().span.result` для подтверждённого one-way, simply-supported,
UDL span c реальными нижними прутьями и auto `l_eff`. Для эталона:

- `m_Rd=49.5720586893 kN·m/m`, `l_eff=4 m`;
- `p_Ed,lim=8m_Rd/l_eff²=24.7860293447 kN/m²`;
- при `g_k,total=6.5`, `γ_G=1.35`, `γ_Q=1.5`, `ψ₂=0.3`:
  `q_k,lim=(24.7860293447−1.35×6.5)/1.5=10.6740195631 kN/m²` и
  `p_qp=6.5+0.3×q_k,lim=9.7022058689 kN/m²`.

Независимый direct probe получил те же значения. Он также подтвердил, что
support-zone возвращает `REVIEW`, `qkLim=null`, `pqp=null`; вход SGN не
мутируется.

## Границы и нормативные защиты

- Формула `p_Ed,lim=8m_Rd/l_eff²` корректна для явно ограниченного метра
  однопролётного шарнирно опёртого равномерно нагруженного паса.
- G учитывается ровно один раз; double-counting, отсутствующие γ/ψ/NA,
  несколько Q, неподтверждённые direction/zone/model не создают `q_k,lim` или
  `p_qp`. G-only exceedance даёт видимый `FAIL` без производных чисел.
- `p_qp` передаётся в Stage A/B только при `reverseLoad.valid=true`; результат
  остаётся `REVIEW`, потому что не заменяет shear, punching, anchorage,
  detailing и прочие SGN/SGU проверки.

## Evidence

- **NEW PASS:** ручная численная проверка выше и direct boundary probe на
  точном SHA.
- **REUSED PASS:** exact CI [48543700245](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/actions/runs/48543700245), jobs unit и browser
  successful на том же SHA; повторять идентичный suite не требуется.
- **REUSED PASS:** Stage B producer `e84cbf8` принят в A3-05; его API не
  пересчитывался здесь.

Ограничение остаётся намеренным: один leading variable action и пользователь
должен явно подтвердить EN 1990/NA коэффициенты. Для иных комбинаций результат
должен оставаться `REVIEW`.
