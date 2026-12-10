# Issue #9 — HANDOFF READY

**Branch:** `feat/geometry-auto-dependencies`  
**PR base:** `feat/slab-deflection-sgu` at `aa423b640bc0639d4a1fe6cb4b6f687dac4eaccf`  
**Tested application source SHA:** `21d9c4850e6c0997864eaea98c39453d2f0a2b49`  
**Candidate archive SHA-256:** `839cca571d1a91c6219824a06cd4dad2486935e4583a6201a20802cb09da8ae1`

## Delivered

- One dependency map for user inputs, core producers, UI/SVG/report/build consumers, units, modes, missing values, legacy JSON and X/Y behavior: `dependency-map.md`.
- Core-owned support overlap and effective span, separate legacy support handling, explicit auto/manual modes and confirmation provenance.
- Core-owned reinforcement axis, effective depth and steel area results; interactive SVG formulas and readonly result rows consume these values. Editable diameter, spacing and manual actual axis remain separate inputs.
- Browser regression evidence for atomic invalidation/recalculation through SGN, reverse load, SGU A/B, X/Y, interactive SVG, report and export.
- Offline candidate ZIP and a reusable check that runs the extracted package in Chromium with network requests blocked.

## Task status

A1-G01 through A1-G09 are DONE / READY FOR REVIEW (9/10, 90%). A1-G10 is HANDOFF READY. Independent engineering acceptance is still pending; the candidate is not marked accepted.

## Changed files from the accepted base

- `docs/EC2-szablon-wywolania-v8.svg`
- `review/issue-9/dependency-map.md`
- `review/issue-9/HANDOFF.md`
- `review/issue-9/ec2-concrete-calculator-candidate-21d9c48.zip`
- `scripts/browser.cjs`
- `scripts/check-offline-zip.cjs`
- `src/core.js`
- `src/deflection-adapter.js`
- `src/drawing.js`
- `src/template.js` (generated from the SVG source)
- `src/ui.js`
- `test/core.test.js`

## Verification

- GitHub Actions run `48603939522` for exact application source SHA `21d9c4850e6c0997864eaea98c39453d2f0a2b49`: unit and browser jobs SUCCESS. No equivalent local full-suite rerun.
- On that source SHA in an isolated temporary tree: `npm run package:beta`, `npm run build:site`, `node scripts/check-offline-zip.cjs <zip>`, `unzip -t <zip>` — PASS. Site runtime copies matched source files byte-for-byte; extracted ZIP launched Chromium, calculated, loaded SGN/Stage B/SVG, and made zero external requests.
- `node --test test/core.test.js` 42/42 and `npm run test:browser` passed locally at their targeted checkpoints; see Issue #9 checkpoint comments for commits and exact scope.
- `git diff --check` passed at the checkpoints.

## Boundaries and limitations

- Agent 2's SGU/Stage B formulas were not edited. Agent 3's independent engineering audit remains required; no independent acceptance is claimed here.
- Existing engineering assumptions and declared limitations remain. The application is not certified or a complete structural design and must not be presented as an overall structural PASS.
- Issue #9 assigned no new version. Candidate archive retains internal v0.3.0-beta metadata and is a review snapshot only; it is not a release. The accepted tracked v0.3.0-beta ZIP, `main`, `gh-pages`, and deployment were not changed.
- No merge, release or deployment performed.
