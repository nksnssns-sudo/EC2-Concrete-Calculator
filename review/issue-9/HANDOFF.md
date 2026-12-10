# Issue #9 — HANDOFF READY

**Branch:** `feat/geometry-auto-dependencies`
**PR base:** `feat/slab-deflection-sgu` at `aa423b640bc0639d4a1fe6cb4b6f687dac4eaccf`
**Tested application source SHA:** `2c81dd4dac0904a67b4526411435d154ff24ccd8`
**Candidate archive SHA-256:** `b77f092efd36cb6274b8797baeab087d886caaad5e10c95b305cf33300b38c43`

## Delivered

- One dependency map for user inputs, core producers, UI/SVG/report/build consumers, units, modes, missing values, legacy JSON and X/Y behavior: `dependency-map.md`.
- Core-owned support overlap terms (`a₁`, `a₂`, `l_eff`) and free-edge assumed extent (`0,2·l_d` plus correction), separate legacy support handling, explicit auto/manual modes and confirmation provenance.
- Core-owned reinforcement axis, effective depth and steel area results; interactive SVG formulas and readonly result rows consume these values. Editable diameter, spacing and manual actual axis remain separate inputs. The SVG withholds conflicting support terms and uses separate formula rows to prevent overflow.
- Browser regression evidence for atomic invalidation/recalculation through SGN, reverse load, SGU A/B, X/Y, interactive SVG, report and export. `reverseLoad`, `sgu` and `stageB` are shared across directions; switching X/Y invalidates submitted results, with applicability revalidated at the next submit.
- Offline candidate ZIP and a reusable check that runs the extracted package in Chromium with network requests blocked.

## Task status

A1-G01 through A1-G10 are DONE / READY FOR REVIEW (10/10, 100%). Independent engineering acceptance is still pending; the candidate is not marked accepted. The final documented X/Y boundary explicitly lists shared `reverseLoad`, `sgu`, and `stageB` inputs and the submit-time applicability revalidation.

## Changed files from the accepted base

- `docs/EC2-szablon-wywolania-v8.svg`
- `review/issue-9/dependency-map.md`
- `review/issue-9/HANDOFF.md`
- `review/issue-9/ec2-concrete-calculator-candidate-2c81dd4.zip`
- `scripts/browser.cjs`
- `scripts/check-offline-zip.cjs`
- `src/core.js`
- `src/deflection-adapter.js`
- `src/drawing.js`
- `src/template.js` (generated from the SVG source)
- `src/ui.js`
- `test/core.test.js`

## Verification

- Exact application source SHA `2c81dd4dac0904a67b4526411435d154ff24ccd8`: Actions push run [48608632837](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/actions/runs/48608632837) and PR run [48608646988](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/actions/runs/48608646988) were running at handoff preparation; final status is recorded in the Issue #9 checkpoint. No equivalent local full-suite rerun.
- On that exact source SHA in an isolated temporary tree: `npm run package:beta`, `npm run build:site`, `node scripts/check-offline-zip.cjs <zip>`, `unzip -t <zip>` — PASS. Site runtime copies matched source files byte-for-byte; extracted ZIP launched Chromium, calculated, loaded SGN/Stage B/SVG, and made zero external requests.
- `node --test test/core.test.js` 42/42 and `npm run test:browser` passed locally at their targeted checkpoints; see Issue #9 checkpoint comments for commits and exact scope.
- `git diff --check` passed at the checkpoints.

## Boundaries and limitations

- Independent review found duplicate UI calculations of `a₁/a₂` and the free-edge proposal. The fix returns these from core, makes the SVG consume those results, adds regression tests, and separates formula rows to avoid overflow. The revised source SHA has full Actions checks pending at handoff preparation. Independent follow-up confirmed the zero-overlap case correctly remains failed (`t₂ nieprzyjęte`) even when the confirmation flag is set; browser regression covers it.

- Agent 2's SGU/Stage B formulas were not edited. Agent 3's independent engineering audit remains required; no independent acceptance is claimed here.
- Existing engineering assumptions and declared limitations remain. The application is not certified or a complete structural design and must not be presented as an overall structural PASS.
- Issue #9 assigned no new version. Candidate archive retains internal v0.3.0-beta metadata and is a review snapshot only; it is not a release. The accepted tracked v0.3.0-beta ZIP, `main`, `gh-pages`, and deployment were not changed.
- No merge, release or deployment performed.
