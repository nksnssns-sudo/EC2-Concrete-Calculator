# Issue #9 — HANDOFF READY

**Branch:** `feat/geometry-auto-dependencies`
**PR base:** `feat/slab-deflection-sgu` at `aa423b640bc0639d4a1fe6cb4b6f687dac4eaccf`
**Tested application source SHA:** `764ae1394b270dd655c62839af46f4536b1f85ea`
**Candidate archive SHA-256:** `83a6eba901f15c643cb37f5f69929ecc6e8c9b7843ebced1064ac295f81dcc0e`

## Delivered

- One dependency map for user inputs, core producers, UI/SVG/report/build consumers, units, modes, missing values, legacy JSON and X/Y behavior: `dependency-map.md`.
- Core-owned support overlap terms (`a₁`, `a₂`, `l_eff`) and free-edge assumed extent (`0,2·l_d` plus correction), separate legacy support handling, explicit auto/manual modes and confirmation provenance.
- Core-owned reinforcement axis, effective depth and steel area results; interactive SVG formulas and readonly result rows consume these values. Editable diameter, spacing and manual actual axis remain separate inputs. The SVG withholds conflicting support terms and uses separate formula rows to prevent overflow.
- Browser regression evidence for atomic invalidation/recalculation through SGN, reverse load, SGU A/B, X/Y, interactive SVG, report and export.
- Offline candidate ZIP and a reusable check that runs the extracted package in Chromium with network requests blocked.

## Task status

A1-G01 through A1-G09 are DONE / READY FOR REVIEW (9/10, 90%). A1-G10 is HANDOFF READY. Independent engineering acceptance is still pending; the candidate is not marked accepted.

## Changed files from the accepted base

- `docs/EC2-szablon-wywolania-v8.svg`
- `review/issue-9/dependency-map.md`
- `review/issue-9/HANDOFF.md`
- `review/issue-9/ec2-concrete-calculator-candidate-764ae13.zip`
- `scripts/browser.cjs`
- `scripts/check-offline-zip.cjs`
- `src/core.js`
- `src/deflection-adapter.js`
- `src/drawing.js`
- `src/template.js` (generated from the SVG source)
- `src/ui.js`
- `test/core.test.js`

## Verification

- Exact application source SHA `764ae1394b270dd655c62839af46f4536b1f85ea`: Actions push run [48607554411](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/actions/runs/48607554411) and PR run [48607577146](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/actions/runs/48607577146) — both unit and browser jobs SUCCESS. No equivalent local full-suite rerun.
- On that exact source SHA in an isolated temporary tree: `npm run package:beta`, `npm run build:site`, `node scripts/check-offline-zip.cjs <zip>`, `unzip -t <zip>` — PASS. Site runtime copies matched source files byte-for-byte; extracted ZIP launched Chromium, calculated, loaded SGN/Stage B/SVG, and made zero external requests.
- `node --test test/core.test.js` 42/42 and `npm run test:browser` passed locally at their targeted checkpoints; see Issue #9 checkpoint comments for commits and exact scope.
- `git diff --check` passed at the checkpoints.

## Boundaries and limitations

- Independent review found duplicate UI calculations of `a₁/a₂` and the free-edge proposal. The fix returns these from core, makes the SVG consume those results, adds regression tests, and separates formula rows to avoid overflow. The revised source SHA passes the full Actions checks above; the independent reviewer was asked to confirm closure of the finding.

- Agent 2's SGU/Stage B formulas were not edited. Agent 3's independent engineering audit remains required; no independent acceptance is claimed here.
- Existing engineering assumptions and declared limitations remain. The application is not certified or a complete structural design and must not be presented as an overall structural PASS.
- Issue #9 assigned no new version. Candidate archive retains internal v0.3.0-beta metadata and is a review snapshot only; it is not a release. The accepted tracked v0.3.0-beta ZIP, `main`, `gh-pages`, and deployment were not changed.
- No merge, release or deployment performed.
