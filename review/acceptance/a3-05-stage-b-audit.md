# A3-05 — независимый инженерный аудит Stage B

**Решение:** `ACCEPTED` на superseding SHA
`e84cbf8ee954a222e9473142df5de1976d0c6719`. Это не разрешение на merge и не
проверка будущей интеграции Agent 1.

| Поле | Значение |
| --- | --- |
| Первичный кандидат | `6cb435b297bff17ab06de6070a3e324da8a561e3` |
| Принятый superseding candidate | `e84cbf8ee954a222e9473142df5de1976d0c6719` |
| Ветка / база | `feat/sgu-stage-b-deflection` / `0cfa9dbd812e15009b0136586a369f3a039f7400` |
| Контракт | `review/issue-5/stage-b-contract.md`, v0.1 |
| Изменённые пути | Только `src/deflection.js`, `test/deflection.test.js`, `review/issue-5/stage-b-contract.md` |
| Граница | Чистый расчёт только подтверждённого one-way, simply-supported, UDL strip; без UI/core/SGN/release интеграции |

## Подтверждённые части

- Модель явно отсекает two-way, Chodor/corner, continuous/cantilever,
  неизвестные direction/zone и неподтверждённую схему как `REVIEW` без
  численного уgięcia. Она не подменяет `l_eff` величиной Chodor.
- Применён согласованный scope EN 1992-1-1:2004 §7.4.1--7.4.3: явный
  `E_c,eff = E_cm/(1+φ)`, transformed phase I/II с фактическими нижней и
  верхней арматурой, `M_cr`, интерполяция §7.4.3 (7.18)--(7.19) только после
  cracking и Simpson-интегрирование с virtual mid-span unit load для
  шарнирно опёртой UDL схемы.
- Нагрузочная конверсия проверена: `p_qp [kN/m²] × b [mm] / 1000 = q [N/mm]`;
  `L/250`, incremental `L/500` и slenderness остаются раздельными локальными
  проверками, а итог не становится global PASS.
- Отсутствующий shrinkage не фабрикует total deflection; L/500 без history
  остаётся `NA`; входные данные не мутируются.

## Независимые проверки

- **NEW PASS:** извлечён точный producer SHA и выполнен
  `node --test test/deflection.test.js`: 10 passed, 0 failed/skipped (Node
  v24.22.3).
- **NEW PASS:** независимая аналитическая проверка незарысованного эталона
  дала `5qL⁴/(384E_c,eff I_I) = 2.096709607584178 mm`; модуль вернул
  `2.0967096075841747 mm` (разность `3.2e-15 mm`). Проверены также
  `w_cs=0.43165504162532436 mm`, `w_total=2.528364649209499 mm`, отсутствие
  мутации и `REVIEW/null` у unsupported two-way.
- **NEW PASS:** `git diff --check 0cfa9db..6cb435b` чист; diff ограничен
  тремя закреплёнными путями.
- **NOT APPLICABLE:** browser/package/full shared-runtime suite. Модуль ещё
  не импортирован shared entrypoint; TEST_MATRIX относит эти проверки к A1-06
  и финальному интегрированному SHA. Результаты старого PR #7 не используются
  как доказательство нового Stage B кода.

## A3-05-P2 — устранено в delta `e84cbf8`

**Приоритет: P2.** В `src/deflection.js:159-161` некорректный, но явно
подтверждённый history добавляет ошибку в глобальный `errors`. Позже
`src/deflection.js:231-233` публикует одновременно `valid: false` и общий
`status: REVIEW`, а L/500 остаётся `REVIEW`. Воспроизведение: корректный
основной input, `history.confirmed=true`, source задан, но
`history.phi=-1`; наблюдается ошибка `φ(t,t₀) przyrostu musi być nieujemne`,
`valid=false`, `status=DO SPRAWDZENIA`, `l500=DO SPRAWDZENIA`.

Это оставляло потребителю неразрешимое правило: считать ли result invalid
или допустимым partial REVIEW. В superseding delta `e84cbf8` выбран и
документирован второй корректный вариант: `incrementalHistory` собирает
ошибки локально, возвращает `L/500=REVIEW` с причиной и null deflection, не
добавляя global `errors` и не меняя `valid`. Новая регрессия закрепляет это
правило.

**Delta verification:** только два добавленных теста были выполнены на
извлечённом точном SHA: оба PASS, остальные десять ранее принятых Stage B
расчётов намеренно не повторялись. Независимый direct probe получил
`valid=true`, `errors=[]`, `L/500=REVIEW/null` с причиной при `history.phi=-1`.
Второй test и direct `node:vm` probe подтвердили неизменный CommonJS export и
тот же `globalThis.EC2Deflection` API для classic offline script. Контракт
уточнён без изменения входной численной схемы.

## Ограничения и следующий gate

Не выявлено P0/P1 дефекта в проверенном чистом one-way алгоритме или его
численном эталоне. A3-05 не принимает Adapter/UI/report, direction mapping,
reverse-load coupling, full browser/package regression либо итоговую
конструкцию: это следующий независимый интеграционный candidate A1-06 и
A3-06.
