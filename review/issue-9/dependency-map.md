# Issue #9 — geometry and calculation dependency map

**Task:** A1-G01 — dependency map before edits
**Inspected baseline:** `aa423b640bc0639d4a1fe6cb4b6f687dac4eaccf`
**Branch:** `feat/geometry-auto-dependencies`
**Scope:** read-only source/dataflow audit; no runtime or test files changed.

## Runtime flow

```mermaid
flowchart TD
  D[EC2.defaults and form controls] --> R[ui.read: input snapshot]
  J[JSON v1 import] --> A[ui.apply]
  A --> R
  C[SVG data-fields callout] --> F[matched form control]
  F --> R
  R --> SGN[EC2.calculate: validation and SGN result]
  SGN --> RL[EC2ReverseLoad: MRd then reverse load]
  SGN --> SGA[EC2.calculateSgu: Stage A]
  RL --> SGA
  SGN --> AD[EC2DeflectionAdapter]
  SGA --> AD
  RL --> AD
  AD --> SGB[EC2Deflection: Stage B]
  SGN --> SVG[EC2Drawing.svg: calculated pathModel]
  SGN --> REP[EC2Report.html and summary]
  RL --> REP
  SGA --> REP
  SGB --> REP
  SGN --> UI[UI summary, result panes, interactive SVG]
  RL --> UI
  SGA --> UI
  SGB --> UI
  R --> OUT[JSON save]
  REP --> EXP[HTML report export]
  SVG --> EXP2[SVG/PNG drawing exports]
  PKG[package-beta/build-site scripts] --> DIST[offline ZIP and static site]
```

`ui.read()` is the live form-to-object boundary. It clones defaults, reads all registered controls, attaches separate `sgu` inputs and `directionData`, and converts the reverse-load self-weight select to boolean/null. `ui.apply()` reconstructs controls from JSON, applies defaults to missing fields, treats legacy JSON without `reverseLoad` as known-load mode, and treats legacy `leff` without `leffMode` as manual. JSON v1 stores `{version:1,input:read()}`; it includes manual/auto modes, route fields, SGU inputs, and the per-direction snapshot when present.

On submit, the UI runs `EC2.calculate(input)` first. For reverse mode it then calls `calculateReverseLoad()` with the SGN result and explicit load assumptions, passes the returned scenario into `calculateSgu()`, and finally calls `calculateStageB()`. Known-load mode calls `calculateSgu()` with the direct SGU object. The SVG drawing and detailed report consume the resulting objects. On form input, `invalidate()` hides the last result, clears reverse/Stage B display and updates the interactive geometry preview; the complete reverse-load/SGU calculation path runs again on submit.

## Data producers and consumers

| Data group / canonical editable values | Producer and units | Derived result / consumers | Null, mode, provenance and direction behavior |
|---|---|---|---|
| Section: `h`, `b`, `ringWidth`, `ringHeight`, `wall`, `wallOffset`, `cover`, `stirrupDiameter` | `EC2.defaults` + form; dimensions mm; `b` is fixed at 1000 mm | `core.calculate()` validates inputs and builds anchorage path models; UI preview draws section geometry; report/JSON retain inputs | Empty dimensions are null; `wallOffset` is signed. These values are shared across X/Y in current `directionScoped` set. `b` is readonly and constrained to 1000 mm. |
| Support geometry: `ln`, `bearing1`, `bearing2`, `bearing2Mode`, `secondSupportConfirmed`, `leff`, `leffMode`, `simple`, selected edges | Form/JSON. Lengths in mm; t₂ source is `manual` or `auto-overlap`; the overlap mode requires explicit confirmation that B is the actual second support | `core.calculate()` derives `supportOverlap`, resolves effective t₂, derives `autoSpan`, selects applied `input.leff`, sets `spanGeometry`; reverse load consumes applied `leff` and status; SGU A/B consume the actual span; report and SVG display the same result | Legacy JSON missing `bearing2Mode` stays manual. Auto t₂ is null until confirmed, zero/incomplete overlap is not valid support, and a manual mismatch fails support geometry. `bearing1`, `bearing2`, `ln`, and `leff` remain direction-scoped. `otherSupport` remains separately preserved. |
| Wall/wieniec overlap and support terms: `wall`, `ringWidth`, `wallOffset`, `bearing1`, `bearing2`, `h`, `ln` | User geometry in mm | Core is the sole producer of `supportGeometry.overlap`, `a1`, `a2`, and `automaticSpan`; confirmed auto t₂ consumes core overlap, and `autoSpan` uses those exact components. Interactive SVG renders their core formulas/substitutions/results and withheld/conflict statuses without `Math.min` reconstruction; `a₁`, `a₂`, and `l_eff` occupy separate rows to keep substitutions legible. Auto `t₂` is labeled adopted only when core returns `derivedBearing2`; zero overlap displays FAIL and `t₂` not adopted despite a checked confirmation. Footer selectors track the moved SVG block. | Overlap is null if a source is missing; zero overlap is FAIL for the support model. Conflicting t₂ withholds adopted `a₂` and automatic span. Sign convention is offset relative to the ring origin. |
| Existing top/bottom bars: `top/bottom.phi`, `spacing`, `axis`, `axisMode`, `present` | Form/JSON; diameter, spacing and axis in mm. `axisMode` is auto or manual; legacy JSON infers manual from a numeric axis and auto from null | `core.calculate()` is the sole producer of axes and `barGeometry.top/bottom={axis,d,steelArea}`. It resolves `y=c_nom+φ/2` or preserves the actual manual axis, then derives `d=h−y` and `A_s=πφ²/4·1000/s` with formula/substitution/status. Span resistance consumes the same bottom `d` and `A_s`; report/common operations and interactive SVG consume those core results. `drawing.js`, reverse load and Stage B adapter use resolved axes/depth through the calculation result and do not reconstruct cover + diameter/2 | Missing manual axis, spacing or diameter leaves dependent results null/REVIEW. Cover/diameter affect only auto axes; height changes d; diameter/spacing changes A_s. Stirrup diameter is not included in slab bar axis. Readonly SVG result rows have no editable field mapping; meaningful φ/s and manual axes remain inputs. `axisMode`, axis value and reinforcement are direction-scoped. Top/bottom route geometry stays nested by edge/layer/family and is shared across X/Y. |
| Other legacy support field: `otherSupport` | Legacy form/JSON, positive mm when set | No arithmetic consumer; hidden for new input and retained for imported/round-trip values. Core compares it with resolved t₂ only to surface a REVIEW conflict; it never maps the legacy field to t₂ | Imported non-null values remain visible for verification. A differing legacy value is reported and cannot produce clean span geometry; matching values still remain independent input provenance. |
| Anchoring force/detail inputs: `Mspan`, `Msupport`, `V`, `N`, `T`, layer force fields, axes, `extensionMode`, `extension`, `extensionConfirmationFor`, `freeLd`, `freeExtension`, `geometry.*` | Form/JSON; moments kN·m/m at UI boundary, forces kN/m, geometry mm; `extensionMode` is proposal/manual | `core.calculate()` is producer of B `l_s,req`, rounded proposal, adopted value and required/adopted/available-geometry checks. Proposal confirmation uses a geometry-source key and is invalidated on changes. Core also returns `freeEdgeExtension.base/adopted` including `0.2·l_d`, max proposal, formulas, substitutions and REVIEW provenance; the SVG displays these only from the core result. Actual anchorage routes/pathModels remain distinct. A free-edge A assumption consumes only its independent `freeLd` and optional correction | Legacy JSON with a manual `extension` and no mode remains manual. Auto proposal is not an installed bar and requires explicit confirmation; manual adopted length is rechecked. `l_geom` and `l_n` remain independent. Missing inputs stay REVIEW/null. Route parameters are per edge/layer/basic-or-added; route geometry is still shared across X/Y. |
| Reverse load | `input.reverseLoad`: mode, zone, uniform-load model, G/self-weight, γ, ψ₂, combination and NA text | `calculateReverseResistance()` reads SGN result and actual span bottom bars, checks actual direction/zone/model/span; `calculateReverseLoad()` returns `qkLim` and `pqp` in kN/m² from explicit inputs; reverse result feeds Stage A and the Stage B adapter | `reverseLoad.mode` is `reverse` or `known`; legacy JSON missing this object selects `known`. Missing/unvalidated inputs suppress dependent values; no default coefficients are inferred. Reverse scenario is separate from SGN input. |
| Stage A / Stage B | `input.sgu` includes load mode/data, φ, Ecm rationale, fctEff and limit length; `input.stageB` includes explicit duration, confirmations, shrinkage/history/slenderness sources and values | Stage A `calculateSgu(shared,data)` produces `pqp`, `ecm`, `w`, limits and operations; Stage B adapter maps only confirmed one-way span, `leff`, steel areas/depth, service load and optional evidence to the pure engine | Stage A input is separate under `sgu`. Stage B outputs are nested in `result.stageB`, not written into SGN. Missing values remain null/REVIEW/NA. `stageB.confirmed` is one shared boolean, not scoped by direction. |
| Calculated SGN result | `EC2.calculate(input)` validates before deriving values and returns canonical `input`, `axes`, `barGeometry`, `supportExtension`, `supportOverlap`, t₂/span status/results, operations and edge pathModels | Reverse-load, Stage B adapter, `EC2Drawing.svg`, `EC2Report.summary/html`, interactive UI | `input` contains effective axes and applied lengths with mode/source provenance; editable raw values remain in UI/JSON. `barGeometry` provides the shared top/bottom axis, effective depth and steel area values. Derived state for all downstream modules is still not one universal object. |

## Current mode and persistence boundaries

- **Automatic versus manual:** effective span uses `leffMode`; t₂ uses `bearing2Mode` plus `secondSupportConfirmed`; B extension uses proposal/manual plus source-key confirmation; bar axis uses per-layer `axisMode`. UI provides reset-to-auto actions for l_eff and both axes.
- **Direction X/Y:** `directionData` snapshots only keys in `directionScoped`; `read()` persists both snapshots and the active input, and direction changes restore the selected snapshot or clear its scoped controls. Shared wall/ring dimensions, route geometry, `reverseLoad`, the complete `sgu` object and `stageB` (including `stageB.confirmed`) do not have independent X/Y snapshots. Switching X/Y invalidates submitted results; reverse-load and SGU/Stage-B applicability is recalculated and revalidated against the selected direction only when the user submits again.
- **Legacy JSON:** v1 supports missing `reverseLoad`, `leffMode`, `directionData`, and route subobjects through defaults/compatibility logic. `otherSupport` remains in the raw object if saved, even though no calculation uses it.
- **Null versus zero:** blank numeric controls become null; numeric zero stays zero. Core SGN applies positive/non-negative constraints by field, and Stage A/B have their own validators. `read()` does not apply schema-level validation before JSON save; validation occurs on calculation/import.
- **Result freshness:** changes clear the submitted result and hide the result section, but the live SVG preview is a separate SGN-only preview. Reverse-load and SGU A/B are not fully recalculated until submit. The UI has separate SVG preview and final drawing/report paths.

## Duplicate derivations and integrity risks for A1-G02…G08

1. Core owns support overlap/terms, free-edge assumed extension, bar axes, effective depth and steel area. Interactive SVG displays these readonly results; relevant manual inputs remain editable only in their manual modes. Continue checking freshness/consistency across report, X/Y and exports under G08/G09.
2. `otherSupport` remains a legacy uncertainty: it is preserved and reported but never maps to t₂; imported mismatches need review.
3. Proposal confirmation and X/Y key scope need end-to-end testing against direction changes, import/export and dependent SGN/reverse/SGU results.
4. Route geometry and Stage-B confirmation remain shared rather than direction-scoped. Check these boundaries without expanding ownership into Agent 2's formulas.
5. `renderInteractive()` previews SGN only, while final `EC2Drawing.svg()` and report/export use the submitted result; G08/G09 verified freshness and parity across those outputs. Shared `reverseLoad`, `sgu`, and `stageB` inputs have no independent X/Y snapshots; switching direction invalidates submitted outputs, and their applicability is revalidated at the next submit.

These are dependency findings, not fixes or engineering deviations. A1-G02…G08 must make the canonical input/derived split explicit, preserve manual and legacy data, and ensure the result/report/SVG consume the same calculations without moving formulas into UI code. The acceptance values and conditions remain those in Issue #9; this mapping does not recalculate or replace them.

## Contract and build dependencies

## SVG missing-geometry regression follow-up

In v0.3.1-beta, `ui.read()` intentionally maps blank numeric controls for `ringHeight`, `wall`, `stirrupDiameter`, and `lGeom` to `null`; these values have no safe source from which to infer actual geometry. `ringWidth` may remain available independently. `lGeom` is independent of `ln` and is not inferred from span or wall dimensions. This is the correct form-to-input mapping; the regression was in presentation, not input conversion.

`renderInteractive()` had hidden the template's reference reinforcement paths and conditionally hidden the ring, wall, and geometric-length dimension unless a complete set of dimensions was present. Its hide rules coupled unrelated fields, so one missing value removed the wieniec/ściana outline and bars. It now preserves the illustrative template bars, displays incomplete section outlines with explicit “szkic”/illustrative text, shows each missing callout as `brak danych`, and leaves the `l_geom` dimension visible independently. It does not write placeholder dimensions back into the form or calculation input.

`EC2Drawing.svg(result)` previously returned early when `ringHeight` was missing, suppressing the entire section, wall, and derived reinforcement axes. It now renders the slab, ring, support wall, and bars independently, using graphic-only placeholder extents where needed and labeling them as schematic/not dimensioned. Actual input values remain null and calculation results remain the source of reported numeric values. `l_geom` is explicitly reported separately from `l_n`. `EC2Report.html()` embeds this same drawing, so the form preview, submitted SVG, and report share the rendering behavior. Browser regression coverage imports a partial-geometry fixture and verifies visible independent elements and null callouts in both interactive and report SVG.

- `core.js` is loaded before reverse-load and deflection adapters; classic-script browser globals are `EC2`, `EC2ReverseLoad`, `EC2Deflection`, `EC2DeflectionAdapter`, `EC2Drawing`, `EC2Report`, and `EC2Template`.
- `reverse-load.js` depends on `core.js`; `deflection-adapter.js` depends on core and `deflection.js`; report depends on core/drawing; UI coordinates form state and orchestration. `index.html`, `scripts/browser.cjs`, package/site scripts, release ZIP, and Pages source must include the same runtime module set.
- G07 result-display path: `core.js → result.barGeometry + common operations → ui.js → EC2Template`; `docs/EC2-szablon-wywolania-v8.svg` is the template source and `npm run embed:svg-template` regenerates `src/template.js`. Readonly SVG rows map no inputs; existing input rows still map only diameter/spacing and manual axis. SVG formats A_s for readability to 3 decimal places; core retains full precision for SGN/SGU/report consumers. `test/core.test.js` covers numeric producer outputs and dependency changes; the browser suite covers rendered values and auto-axis updates.
- G08 reactive invalidation path: form and SVG callouts dispatch to the same controls; changes invalidate the submitted SGN/reverse/SGU/Stage-B result, clear stale result panes and update the open report with a recalculate notice; live SVG previews consume canonical core geometry results. Submit is the transaction boundary that rebuilds dependent calculations, final drawing, summary and report from one input snapshot. Direction switch snapshots/restores direction-scoped inputs, then invalidates dependent outputs. Browser coverage exercises manual SVG callout edits, stale output clearing, open-report refresh, recalculation, direction-specific depth, conflicting manual t₂ and zero overlap with confirmation, asserting the result remains `NIE SPEŁNIA` and `t₂ nieprzyjęte`.
- G09/G10 final offline artifact path: `package-beta.sh` copies the runtime modules into the versioned ZIP; `check-offline-zip.cjs <zip>` extracts the exact candidate into a temporary directory, serves it locally, launches Chromium, calculates and rejects any external network request. `build-site.sh` copies those same runtime files and ZIP into the static site. Candidate at `review/issue-9/ec2-concrete-calculator-candidate-2c81dd4.zip` is built from source SHA `2c81dd4dac0904a67b4526411435d154ff24ccd8`; `HANDOFF.md` records its source and checksum. The checked-in v0.3.0-beta artifact was not overwritten. This check is separate from the monolithic browser suite so an old tracked beta ZIP cannot stand in for the new candidate.
- v0.3.0-beta offline ZIP and `gh-pages` deployment are immutable accepted artifacts from baseline SHA. Issue #9 explicitly forbids editing `main`, `gh-pages`, and that accepted candidate. New release artifacts, if later assigned, belong only to the new feature branch until approval.

## A1-G01 disposition

Dependency inventory complete. No runtime formula, test contract, existing artifact, common task board, or verification log was changed. No unit/browser suite is applicable to this documentation-only mapping; final diff/links are reviewed at checkpoint. **Proceed to A1-G02** after publishing this checkpoint.
