# A3 preliminary independent audit — `27836ad598a960693f1c705487bbfc71af2ba68c`

Compared with accepted baseline `aa423b640bc0639d4a1fe6cb4b6f687dac4eaccf`.
Scope: Issue #9 geometry automation and Issue #10 dependency integrity;
calculation code was read but not modified.

## Reviewed paths

- Confirmed wall/ring overlap → automatic `t₂` → automatic `l_eff`;
- automatic/manual bar axis → canonical `d` and `A_s` → SGN, reverse/SGU and
  Stage-B adapter;
- required/proposed/manual extension provenance and confirmation invalidation;
- form/SVG/import/X-Y invalidation boundary and final-output transaction;
- absence of SGU/Chodor/Stage-B feedback to SGN.

The adapter consumes the normalized `sgnResult.input`, which contains resolved
axes; an initially suspected loss of auto top axis was disproved by a direct
exact-SHA runtime scenario. With a confirmed simple support, it receives the
canonical resolved axis rather than rebuilding `cover + φ/2` itself.

## Evidence

- `git diff --check baseline..candidate`: PASS.
- `node --test` in an isolated exact-SHA archive: **68/68 PASS**.
- Current permanent-map validator: **3/3 PASS**, canonical graph PASS.
- Candidate browser suite: **not run**. The audit runtime lacks `playwright`;
  this is deferred evidence and does not count as browser acceptance.

## Finding and disposition

P3, documentation only, was sent to Agent 1 in Issue #9: the human map must
explicitly classify `reverseLoad` and the full `sgu` input object as shared at
the X/Y boundary together with `stageB`, and state revalidation on switch.

No calculation/normative defect is confirmed in this preliminary revision.
The result is **PRELIMINARY / NOT FINAL**. Do not merge or publish on this
record. Final A3-D08 must inspect the exact final SHA, restrict its diff review
to changes after this candidate, obtain the missing browser evidence, and
check the final handoff/acceptance criteria.
