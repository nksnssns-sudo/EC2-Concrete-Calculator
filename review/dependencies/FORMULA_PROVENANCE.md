# Formula provenance and SVG-consumer gates

This register keeps source values, derived values and visible SVG/report
consumers distinct. “Observed” rows describe baseline
`aa423b640bc0639d4a1fe6cb4b6f687dac4eaccf`; “candidate gate” rows are not
baseline facts and must be verified against the final A1 SHA.

| State | Source → derived value | Baseline producer | Current consumer / boundary |
| --- | --- | --- | --- |
| Observed | wall, ring width, wall offset → `b_overlap` / `t₂` check | `src/core.js` `calculate` / `supportOverlap` | `common` evidence and auto-span eligibility; mismatch is `FAIL`, never an invented bearing. |
| Observed | `l_n`, `h`, `t₁`, `t₂` → `a₁`, `a₂`, `l_eff,auto` | `src/core.js` `calculate` / `autoSpan` | result plus `src/ui.js` `renderInteractive`; manual `l_eff` remains a separate applied value. |
| Observed | cover, diameter, optional actual axis → bar axis / `d` | `src/core.js` `calculate`; `src/ui.js` `renderInteractive` | calculation `common` evidence and SVG text. Missing axis uses stated cover/diameter assumption, not an adopted actual axis. |
| Observed | diameter, spacing, 1 m strip → `A_s` | `src/core.js` `steelArea` / `calculate` | calculation `common` evidence; provided/required/candidate values must not be conflated. |
| Observed | applicable `l_eff` → `l_s,req=0.2·l_eff` | `src/core.js` `calculate` | SVG formula text; `l_s,przyj` is an independent manual/adopted input. |
| Observed | plan `l_x/l_y` → Chodor `L_eq` | `src/core.js` `chodor` / `calculateSgu` | informational SGU branch and SVG; no edge to EC2 span, SGN, anchorage or `h`. |
| Candidate gate | any source change → SVG symbolic formula, substitution, units and dependent result | final A1 source only | Inspect field IDs and rendered text in browser/offline package; values must come from the same submitted/invalidated state, not a UI reimplementation. |
| Candidate gate | auto result → explicit manual override/reset and provenance | final A1 source only | Verify X/Y snapshot, JSON import/export, recalculation and report preserve source vs manual/actual/proposed state. |

## Final-candidate checks

For each affected formula, trace source control/SVG edit → core-derived result →
SVG/report/JSON consumer. Change `h`, cover, diameter, spacing, wall offset,
support width, `l_n`, span mode and X/Y; verify the formula substitution and
all reachable outputs are coherently invalidated/recomputed. Test a missing or
unsupported precondition too: it must show `REVIEW`/null, not a plausible
number. This is a review plan, not an assertion that future A1 behavior exists.
