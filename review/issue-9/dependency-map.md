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
| Support geometry: `ln`, `bearing1`, `bearing2`, `leff`, `leffMode`, `simple`, selected edges | Form/JSON. `bearing1/2` and lengths mm; `leffMode` is `auto` or `manual` | `core.calculate()` derives `supportOverlap`, compares explicit `bearing2`, derives `autoSpan`, selects applied `input.leff`, sets `spanGeometry`; reverse load consumes applied `leff` and its status; SGU A/B consume actual span; report and SVG display both | `null` means absent. `bearing2` is currently an explicit editable number; there is no separate identity-confirmation or auto/manual mode for it. A known mismatch against overlap makes support geometry FAIL and suppresses automatic span. `otherSupport` is also exposed but has no calculation consumer (see risks). `ln`, supports and `leff` are in `directionScoped`. |
| Wall/wieniec overlap: `wall`, `ringWidth`, `wallOffset` | User geometry in mm | Core computes `supportOverlap = max(0, min(ringWidth, wallOffset+wall)-max(0,wallOffset))`; compares it with `bearing2` | Derived overlap is null if any source is missing. Zero overlap is currently a numeric result; the separate support interpretation is not confirmed as an input. Sign convention is offset relative to the ring origin. |
| Existing top/bottom bars: `top/bottom.phi`, `spacing`, `axis`, `present` | Form/JSON; diameter, spacing and axis mm. `axis` is an explicit distance from its nearest face or null | Core uses `cover+phi/2` when axis is null, computes `dBottom=h−yBottom`, `spanAs=1000/s·πφ²/4`, MRd, anchorage forces and route checks. Stage B adapter consumes SGN bars/result. Core validation checks cover, inter-layer clear distance and dimensions | Null axis currently means auto-from-cover; non-null means actual/manual axis. Bars, axes and span forces are direction-scoped. Current JSON stores the scalar/mode-by-null convention, not explicit provenance. Top/bottom route geometry is nested by edge/layer/family, but is not part of `directionScoped`. |
| Other legacy support field: `otherSupport` | Form/JSON, positive mm when set | No arithmetic consumer found in `src/core.js`, reverse-load, adapter, drawing or report; only defaults, validation, UI and direction snapshot reference it | It remains round-trippable in JSON but is currently a duplicate-looking independent input without a documented relationship or conflict check. Must not silently map it to `bearing2`. |
| Anchoring force/detail inputs: `Mspan`, `Msupport`, `V`, `N`, `T`, layer force fields, axes, extension, `freeLd`, `freeExtension`, `geometry.*` | Form/JSON; moments kN·m/m at UI boundary, forces kN/m, geometry mm; route detail fields carry shape/direction, start, segment lengths, mandrel and envelope confirmation | `core.calculate()` converts moments to N·mm/m, produces layer operations and geometry/pathModel; `drawing.js` and detailed report consume those pathModels; interactive SVG callouts edit fields | Empty numeric fields map to null; explicit zero is retained. `freeLd`/`freeExtension` encode a conditional A-detail assumption, separate from B `extension`. Route parameters are per edge/layer/basic-or-added; their current X/Y persistence is shared. |
| Reverse load | `input.reverseLoad`: mode, zone, uniform-load model, G/self-weight, γ, ψ₂, combination and NA text | `calculateReverseResistance()` reads SGN result and actual span bottom bars, checks actual direction/zone/model/span; `calculateReverseLoad()` returns `qkLim` and `pqp` in kN/m² from explicit inputs; reverse result feeds Stage A and the Stage B adapter | `reverseLoad.mode` is `reverse` or `known`; legacy JSON missing this object selects `known`. Missing/unvalidated inputs suppress dependent values; no default coefficients are inferred. Reverse scenario is separate from SGN input. |
| Stage A / Stage B | `input.sgu` includes load mode/data, φ, Ecm rationale, fctEff and limit length; `input.stageB` includes explicit duration, confirmations, shrinkage/history/slenderness sources and values | Stage A `calculateSgu(shared,data)` produces `pqp`, `ecm`, `w`, limits and operations; Stage B adapter maps only confirmed one-way span, `leff`, steel areas/depth, service load and optional evidence to the pure engine | Stage A input is separate under `sgu`. Stage B outputs are nested in `result.stageB`, not written into SGN. Missing values remain null/REVIEW/NA. `stageB.confirmed` is one shared boolean, not scoped by direction. |
| Calculated SGN result | `EC2.calculate(input)` validates before deriving values and returns `{input, materials, common, span, spanAs, dBottom, Mref, spanCapacityStatus, spanGeometry, autoSpan, supportOverlap, supportBearingStatus, edges, chodor, status}` | Reverse-load, Stage B adapter, `EC2Drawing.svg`, `EC2Report.summary/html`, UI | Returned `input` is a shallow copy with applied `leff`; its constituent nested objects may still alias raw input. The public returned derived properties are split across result root, normalized input and `operations`, rather than one canonical `geometry` result object. |

## Current mode and persistence boundaries

- **Automatic versus manual:** effective span uses `leffMode`; bar axis uses `axis === null` versus a number. Other automatically displayed geometry lacks an explicit origin/mode field. In particular there is no `bearing2Mode`/identity confirmation or general reset-to-auto control.
- **Direction X/Y:** `directionData` snapshots only keys in `directionScoped`; `read()` persists both snapshots and the active input, and direction changes restore the selected snapshot or clear its scoped controls. Shared wall/ring dimensions, route geometry, `stageB.confirmed`, and other unlisted inputs do not have independent X/Y snapshots.
- **Legacy JSON:** v1 supports missing `reverseLoad`, `leffMode`, `directionData`, and route subobjects through defaults/compatibility logic. `otherSupport` remains in the raw object if saved, even though no calculation uses it.
- **Null versus zero:** blank numeric controls become null; numeric zero stays zero. Core SGN applies positive/non-negative constraints by field, and Stage A/B have their own validators. `read()` does not apply schema-level validation before JSON save; validation occurs on calculation/import.
- **Result freshness:** changes clear the submitted result and hide the result section, but the live SVG preview is a separate SGN-only preview. Reverse-load and SGU A/B are not fully recalculated until submit. The UI has separate SVG preview and final drawing/report paths.

## Duplicate derivations and integrity risks for A1-G02…G08

1. `supportOverlap` is derived in `core.calculate()`, but `bearing2` is always a user field. No explicit “this measured overlap is the actual second support for this span” confirmation is persisted.
2. `otherSupport` is validated and editable but unused by calculations. Removing/hiding it requires backward-compatible import/export and explicit conflict behavior if it is mapped to any other support dimension.
3. Closest bar axis `cover + phi/2` is independently derived in core validation/depth, `ui.renderInteractive()`, `drawing.section()`, and `deflection-adapter.js` for compression steel. Display and calculation can drift if one copy changes.
4. `a₁/a₂` and automatic `l_eff` are calculated in core and reconstructed again by the interactive SVG renderer. The field `leff` is both the editable manual value and the applied value returned by core; the automatic result currently appears in SVG, not as the main form field's readonly calculated value.
5. Free-edge `0.2·l_d` / adopted extension is partly recomputed in UI for the SVG and independently in core for operations/checks. It is a conditional detailing assumption, not universal EC2 geometry.
6. During direction switching, route geometry and Stage-B confirmation are shared rather than direction-scoped. A result is invalidated, but those assumptions are not separately confirmed for X and Y.
7. `renderInteractive()` derives display geometry from a form snapshot plus an SGN preview. Final `EC2Drawing.svg()` instead uses calculated `pathModel`; report/export objects come from the submitted result. A single authoritative calculated-geometry record is not currently passed to all three consumers.

These are dependency findings, not fixes or engineering deviations. A1-G02…G08 must make the canonical input/derived split explicit, preserve manual and legacy data, and ensure the result/report/SVG consume the same calculations without moving formulas into UI code. The acceptance values and conditions remain those in Issue #9; this mapping does not recalculate or replace them.

## Contract and build dependencies

- `core.js` is loaded before reverse-load and deflection adapters; classic-script browser globals are `EC2`, `EC2ReverseLoad`, `EC2Deflection`, `EC2DeflectionAdapter`, `EC2Drawing`, `EC2Report`, and `EC2Template`.
- `reverse-load.js` depends on `core.js`; `deflection-adapter.js` depends on core and `deflection.js`; report depends on core/drawing; UI coordinates form state and orchestration. `index.html`, `scripts/browser.cjs`, package/site scripts, release ZIP, and Pages source must include the same runtime module set.
- v0.3.0-beta offline ZIP and `gh-pages` deployment are immutable accepted artifacts from baseline SHA. Issue #9 explicitly forbids editing `main`, `gh-pages`, and that accepted candidate. New release artifacts, if later assigned, belong only to the new feature branch until approval.

## A1-G01 disposition

Dependency inventory complete. No runtime formula, test contract, existing artifact, common task board, or verification log was changed. No unit/browser suite is applicable to this documentation-only mapping; final diff/links are reviewed at checkpoint. **Proceed to A1-G02** after publishing this checkpoint.
