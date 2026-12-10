# A3-06 — независимая интеграционная приёмка

**Решение:** `ACCEPTED` для integrated candidate
`aa423b640bc0639d4a1fe6cb4b6f687dac4eaccf`, с ограничениями ниже. Не является
разрешением на merge/release или общим заключением о безопасности.

## Контракты и изоляция

- `e84cbf8` (принятый Stage B) является предком кандидата. Его pure engine не
  редактировался интегратором; `deflection-adapter.js` отделяет SGN/SGU mapping
  от формул Stage B.
- Adapter передаёт только подтверждённый one-way/simple/UDL span: actual EC2
  `l_eff`, actual span steel, `E_s/E_cm/f_ct,eff`, explicit duration и только
  valid reverse/known `p_qp`. Missing/unsupported data дают `REVIEW/null`.
- Direct probe подтвердил отсутствие обратной мутации SGN и цепочку
  reverse `p_qp=9.7022058689` → Stage A → Stage B. Unsupported support zone
  не фабрикует load/deflection number.
- PR #4 финальные fixes синхронизированы эквивалентными commits
  `1abee59` (direction JSON) и `a7193b2` (manual UDL regression), хотя
  `b60e022` не является git-предком этой линейной ветки.

## Runtime, report и offline

Classic-script export сохраняет CommonJS API и добавляет
`globalThis.EC2Deflection`; adapter/UI/report имеют отдельные Stage B и
reverse sections с nested operation links. Статический аудит beta ZIP
подтвердил наличие `src/reverse-load.js`, `src/deflection.js`,
`src/deflection-adapter.js`, `src/ui.js` и `index.html`. Package/site scripts
копируют те же модули.

## Evidence

- **REUSED PASS:** exact CI [48543700245](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/actions/runs/48543700245): `npm test` (unit) и `npm run test:browser` (offline Chromium,
  report/export/ZIP) successful на `aa423b`.
- **NEW PASS:** direct end-to-end API probe и static ZIP/provenance check;
  `git diff --check 0cfa9db..aa423b` clean.
- **DEFERRED / not duplicated:** package and site build were already run by
  Agent 1 for this candidate; exact CI/browser evidence covers the shipped
  runtime. No identical local full suite was run.

Stage B remains deliberately narrow: no two-way/corner/Chodor, continuous or
cantilever model; missing shrinkage/history/slenderness data remain REVIEW.
No local PASS is a global structural PASS.
