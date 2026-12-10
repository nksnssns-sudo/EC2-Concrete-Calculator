# A3-03 — интерфейсы, ownership и границы интеграции

**Статус задачи:** ACCEPTED как независимая проверка границ. Это не handoff и
не приёмка будущих reverse-load/Stage B модулей.

## Проверенные ревизии и scope

- Policy/contract: PR #8, `266398b99a4cecade0dc858247b121d0c6d84ce4`,
  `MODULE_CONTRACTS.md` v0.1.
- Текущий опубликованный PR #7: `0cfa9dbd812e15009b0136586a369f3a039f7400`.
- Принятый audit candidate PR #4: `b60e022e2fb97646a29d836d4bf7ba1ae88627a9`.

### Положительные результаты

1. Публичный Stage-A API существует и соответствует переходному контракту:
   [`EC2.calculate(input)`](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/blob/0cfa9dbd812e15009b0136586a369f3a039f7400/src/core.js#L488-L742)
   нормализует SGN input, а
   [`EC2.calculateSgu(result.input, sguInput)`](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/blob/0cfa9dbd812e15009b0136586a369f3a039f7400/src/core.js#L761-L855)
   остаётся отдельной pure Stage-A оценкой.
2. Есть regression на отсутствие мутации входа и отсутствие обратного влияния
   SGU на span/common/edges/status SGN:
   [test](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/blob/0cfa9dbd812e15009b0136586a369f3a039f7400/test/core.test.js#L65-L82).
3. Изменённые в PR #7 общие entrypoints (`core`, `ui`, `report`, `template`,
   browser/build artifacts) принадлежат Agent 1 согласно доске. В текущем
   tree нет `src/deflection.js`, `test/deflection.test.js` или
   `review/issue-5/stage-b-contract.md`; следовательно, зарезервированные
   Agent 2 пути не затронуты. Новый A1 reverse adapter пока только claimed и
   не имеет HANDOFF READY, поэтому не рассмотрен как принятый API.

### Обязательные integration gates (DEFERRED, не обходить)

1. `reverse-load.js` / `calculateReverseLoad` и `deflection.js` /
   `calculateDeflection` остаются **proposed** до взаимного handoff с schema,
   units, statuses, samples и SHA. Agent 1 — единственный интегратор; Agent 2
   не должен менять shared entrypoints, а Agent 3 не реализует адаптеры.
2. PR #7 содержит `acc767d` и `7ac5dd5`, но отстаёт от принятого PR #4 на
   `676eced` (независимое X/Y JSON) и `b60e022` (усиленная UDL-regression).
   Это видно из `origin/pr/7..origin/pr/4`. До final integration A1-06 обязан
   перенести/эквивалентно реализовать и независимо проверить эти принятые
   изменения; не предполагается, что они уже есть в Stage-A UI.
3. Stage A остаётся `REVIEW`; Chodor `L_eq` не может стать SGN span, `MRd` —
   SGU moment, а bending capacity — общим PASS. P1 reverse-load и Stage B
   остаются отдельными acceptance gates.

## Доказательства проверки

- NEW static audit: полный name/status diff `738a8ef..0cfa9db`, comparison
  `origin/pr/7..origin/pr/4`, exports, callers и SGN-isolation test.
- REUSED PASS: [Actions 48531300159](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/actions/runs/48531300159)
  на точном `0cfa9db`: `npm test` и `npm run test:browser` successful.
  Новый runtime-test не запускался, потому что эта задача меняет только
  аудиторский Markdown, а implementation candidate идентичен тому CI SHA.
- Не найдены пересечение с зарезервированными путями Agent 2, silent
  cherry-pick/merge или нарушение ownership. Интеграционный gap из пункта 2
  выше записан как DEFERRED и требует A1-06, а не изменения из audit branch.
