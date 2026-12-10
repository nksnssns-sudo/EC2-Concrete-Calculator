# TEST_MATRIX.md — selective regression decision matrix

This matrix is a conservative starting point for the current EC2 calculator (SGN and SGU in a shared core). It is not proof of dependency independence. Inspect diffs and imports/callers; use the union of affected rows. If uncertain, select FULL. Include uncommitted changes. A test scope is reusable only with evidence of equivalent inputs, code, dependencies, environment and normative assumptions.

| Changed scope | During development: minimum targeted verification | Reuse only if proven unaffected |
|---|---|---|
| Pure narrative/agent instructions or audit Markdown not consumed by runtime/build | Review content, links, diff and unchanged runtime paths | Unit/browser, previous reference calculations |
| README, START_HERE, VERSION, packaging documentation | Check content and package inclusion; package verification when shipped | Calculations if inputs and code unchanged |
| FORMULAS.md, SPECIFICATION.md, REVIEW.md, normative assumptions | Review changed claims against sources; compare code/test requirements; new affected reference examples | Unrelated independently verified formulas only |
| TEST_CASES.json, test/core.test.js, test fixtures | Affected tests; check fixture/test coverage and unchanged expected behavior | Unaffected reference calculations; browser only if fixture/contract not consumed |
| src/core.js SGN formulas, anchorage, bending, span | Unit tests for affected SGN functions and shared dependencies; browser/report if output/contract changes; check SGU dependency on SGN | Only demonstrated independent SGU cases |
| src/core.js SGU formulas, loads, deflection | SGU unit tests, reference cases, SGN isolation regression; browser/report if output/contract changes | Unaffected SGN reference calculations if shared dependencies unchanged |
| Shared core utilities, validators, statuses, materials, serialization, public API | Full unit + browser; test both SGN/SGU and relevant exports | No assumption of independence |
| src/ui.js, src/template.js, index.html, style.css, SVG source | Affected browser interactions, input/output synchronization, mobile, geometry, screenshots; verify exports/JSON when affected | Unit/reference calculations only when core, inputs/contract and dependencies demonstrably unchanged |
| src/report.js, HTML/SVG/PNG export | Affected report/export browser checks; formula/value consistency with core; package if affected | Independent reference math only if methodology and core unchanged |
| scripts/browser.cjs, package.json, dependencies, build/package scripts, CI/environment | Relevant test suite and build/package checks; FULL if shared runtime/dependency or uncertainty | Only equivalently verified unaffected scope |
| release ZIP or generated artifacts | Verify provenance against source SHA, contents, offline behavior and applicable build/package tests | Source unit results only when source and environment match |
| Final integration, release candidate, unknown or ambiguous dependencies | FULL unit + browser, relevant package/build/offline, engineering review, actual final SHA | A successful full run on the identical integrated candidate can satisfy automated tests once |

## Commands

- Diff: `git diff --name-status <verified-sha> HEAD`, `git diff <verified-sha> HEAD`, `git status --short`, `git diff`, `git diff --cached`. Verify the chosen SHA and inspect differences, including merges and untracked inputs.
- Focused unit checks (Node 22): `node --test --test-name-pattern='<exact reviewed pattern>' test/core.test.js`. Record pattern, actual executed and skipped counts; confirm at least one intended test executed. If selection is ambiguous or shared core changes, use `npm test`.
- Full unit: `npm test`. Browser: `npm run test:browser`. Package/build (when relevant): `npm run package:beta`, `npm run build:site`. Check `git diff --check` and staged changes.
- Browser checks presently use a combined script; do not invent unsupported subset flags. If affected, run that suite once with the relevant environment and capture logs. Prefer reuse of successful GitHub Actions for the identical tested scope over repeating the same browser run locally.
- Final integrated revision must have full verified automated results; preserve independent engineering review, requirements and release gates.

## Status vocabulary

NEW PASS / NEW FAIL / REUSED PASS (original evidence + equivalence justification) / NOT APPLICABLE (reason) / DEFERRED (owner + gate) / REVIEW (missing or uncertain evidence). A skipped or inherited result is not a new successful test. A pending CI job is not PASS. A numerical preliminary SGU estimate is not overall structural PASS.
