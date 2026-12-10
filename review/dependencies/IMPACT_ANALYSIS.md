# Impact analysis and selective verification

Start from changed node(s), traverse all reachable graph edges and union the
TEST_MATRIX rows for their producers/consumers. Retain exact evidence only when
code, fixtures, assumptions and environment are unchanged.

| Change | Direct / transitive nodes | Minimum evidence |
| --- | --- | --- |
| `h`, `cover`, bar diameter or spacing | reinforcement → SGN span/MRd → reverse → SGU/Stage B → drawing/report/JSON | SGN + reverse/adapter focused tests; browser/report if rendered output changes |
| wall offset, wall/ring width, support width, `l_n` | support geometry/auto span → SGN → reverse/SGU/Stage B → outputs | geometry unit + browser auto/manual/import; unsupported/mismatch null/status cases |
| manual axis/span or reset-to-auto | canonical modes, X/Y snapshot, validation/status and all dependents | mode/legacy/X-Y tests; no stale result after event |
| missing input or confirmation | status/invalidation nodes, dependent nulls and output limitations | focused invalid/missing case; verify no numeric/PASS survives |
| X/Y switch | directionData plus active-direction SGN/reverse/Stage B | browser or UI-focused test; shared reverse/SGU/Stage B must revalidate |
| SGU-only values | Stage A/B and report only | SGN-isolation test plus affected SGU/Stage B test |
| Chodor `lx/ly` | informational Chodor/Stage A branch only | Chodor test; prove no SGN span/MRd/anchorage feedback |
| runtime/export/package files | offline artifact and browser flow | relevant browser/package/site check; full final integrated CI when candidate is final |

Never infer `l_geom=l_n`, free-edge `l_d=l_eff`, Chodor `L_eq=l_eff`, or that
a proposal is installed reinforcement. Manual inputs retain provenance and
must be revalidated, not overwritten by auto values. A final integrated SHA
still needs full unit/browser/offline evidence and independent review.
