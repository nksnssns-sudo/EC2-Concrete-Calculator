# Final-candidate dependency delta — `764ae1394b270dd655c62839af46f4536b1f85ea`

Reviewed handoff refresh: `590c7ff9835ae16d8e669d6316244b22a055e9ad`.
This record extends, rather than rewrites, the preliminary
`CANDIDATE_27836AD.md` review. Only `27836ad…764ae13` was re-audited.

## Confirmed new graph edges

```text
wall/ring/offset + t₁/t₂ + h/l_n
  → core.supportGeometry { overlap, a1, a2, automaticSpan }
  → readonly interactive SVG formula rows
  → normalized SGN span → reverse / Stage A / Stage B

freeLd + freeExtension
  → core.freeEdgeExtension { base, adopted, formula, substitution, REVIEW }
  → interactive SVG dimension and free-edge footnote
```

The SVG now consumes these structured core results. A conflicting real `t₂`
withholds `a₂` and automatic span instead of rendering a plausible number.
The free-edge `0.2·l_d` remains a REVIEW-valued detailing assumption and is
not connected to EC2 span or SGU. No SGU, Chodor or Stage-B edge feeds back
into SGN.

## Exact evidence

- Local exact-SHA targeted verification: `test/core.test.js` and
  `test/deflection-adapter.test.js`, **46/46 PASS**.
- CI runs `48607554411` and `48607577146`: unit and browser jobs SUCCESS,
  both pinned to `764ae1394b270dd655c62839af46f4536b1f85ea`.
- Candidate ZIP in `590c7ff` has SHA-256
  `83a6eba901f15c643cb37f5f69929ecc6e8c9b7843ebced1064ac295f81dcc0e`;
  `unzip -t` passed and every packaged runtime file byte-matches source
  `764ae13`.

## Remaining documentation follow-up

P3 remains open in A1's human inventory: its X/Y section must explicitly name
shared `reverseLoad`, the complete `sgu` object and `stageB`, and the submit
time revalidation boundary. The finding was republished against the final
handoff. It is not a calculation or runtime defect.
