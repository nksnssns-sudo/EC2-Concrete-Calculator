# Preliminary candidate delta — `27836ad598a960693f1c705487bbfc71af2ba68c`

Status: preliminary independent audit only; this is not an acceptance, release
recommendation, or replacement for the immutable baseline map. Baseline
`dependency-map.json` remains pinned to
`aa423b640bc0639d4a1fe6cb4b6f687dac4eaccf`.

## Observed candidate delta

| Changed source / state | New producer → consumer path | Applicability and invalidation |
| --- | --- | --- |
| `bearing2Mode`, confirmation, wall/ring/offset | `core.calculate`: confirmed overlap → resolved `t₂` → `autoSpan` → normalized `input.leff` | Auto `t₂` is null until an actual second support is confirmed; zero/mismatch is FAIL. Any geometry/mode change invalidates SGN, reverse, Stage A/B, report and final drawing. |
| top/bottom `axisMode`, cover, diameter | `core.calculate`: canonical axis → `barGeometry.{top,bottom}.{d,steelArea}` → SGN/reverse/Stage-B adapter/UI/report | Auto axes change with cover/diameter; manual axes remain actual values. Missing manual value stays REVIEW/null. The adapter reads normalized SGN input, not a UI recomputation. |
| `extensionMode` and source-key confirmation | resolved `l_eff` → required/proposed extension → optional adopted value → geometry/detail checks and SVG | Proposal is not adopted reinforcement until confirmed for current geometry; a manual value remains separate. Change of a key source invalidates confirmation. |
| SVG form rows and preview | canonical form → `calculate` preview → readonly formula/substitution/value rows | SVG edits route to form controls. Preview is SGN-only; final drawing/report/SGU are rebuilt only at submit. |
| X/Y change | `directionData` restores scoped span/reinforcement/mode state → invalidate | `reverseLoad`, the full `sgu` input object and `stageB` are shared in this candidate: they are not copied per X/Y and must be revalidated against the new SGN direction on submit. |

No edge from SGU/Chodor/Stage B to SGN was observed. Chodor remains an
informational SGU branch and does not set `l_eff`, resistance, anchorage or
reinforcement.

## Evidence and open gate

`git diff --check` for baseline → candidate passed. Exact-SHA unit tests passed
68/68, including overlap, auto/manual span, axes, `d`, `A_s`, proposal
confirmation, SGU isolation and the Stage-B adapter. Those results replace
baseline evidence only for the changed unit paths; unrelated accepted evidence
is merely reused where dependencies stayed unchanged.

The candidate browser suite includes the needed form/SVG/X-Y/import/export and
invalidation cases, but it was not executable in this audit environment because
the `playwright` package is absent. This is deferred browser evidence, not a
PASS and not a product defect.

An outstanding P3 was sent to Agent 1: the Issue #9 human inventory must state
the shared `reverseLoad` and complete `sgu` object explicitly alongside shared
`stageB` at the X/Y boundary. Final audit must inspect only commits after this
SHA plus final acceptance criteria and must rerun/obtain browser evidence.
