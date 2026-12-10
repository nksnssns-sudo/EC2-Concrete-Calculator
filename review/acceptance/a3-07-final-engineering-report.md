# A3-07 — итоговый инженерный отчёт независимого аудита

## Reviewed final candidate

`feat/slab-deflection-sgu` at
`aa423b640bc0639d4a1fe6cb4b6f687dac4eaccf`.

## Accepted evidence

| Gate | Result |
| --- | --- |
| A3-01 | PR #4 ten SGN/SVG findings accepted at `b60e022` (`9d965d4`). |
| A3-02 | SGU P2 self-weight correction accepted; original P1 was carried forward. |
| A3-03 | Ownership, public contracts and PR4→PR7 synchronization gate reviewed. |
| A3-04 | Reverse bending/load workflow accepted on final candidate. |
| A3-05 | Pure Stage B accepted at producer `e84cbf8`, including P2 correction. |
| A3-06 | Integrated UI/report/offline candidate accepted. |

Exact CI [48543700245](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/actions/runs/48543700245) is success for the final SHA: unit and browser jobs. Independent direct checks reproduced reverse-load reference values, confirmed SGN isolation, invalid-model null outputs and offline bundle module provenance.

## Remaining engineering limitations (not defects silently accepted)

- Reverse load is a bending-only, one-way, simply-supported, UDL scenario with
  one explicit leading variable action. γ/ψ/NA remain user-confirmed.
- It does not replace shear, punching, anchorage, detailing, fire, vibration,
  robustness or the project-wide structural model.
- Stage B accepts only an actual confirmed one-way strip. Two-way/corner/
  Chodor, continuous/cantilever and incomplete inputs return `REVIEW`.
- Total deflection needs sourced shrinkage; L/500 needs confirmed post-
  installation history; slenderness needs an explicit verified EC2/NA limit.
- Local `PASS` checks and numerical estimates are never overall structural
  acceptance.

No outstanding P0/P1/P2 actionable defect was found in the reviewed final
candidate. Any code, dependency, formula, UI or package change after this SHA
invalidates this evidence and requires a new final audit.
