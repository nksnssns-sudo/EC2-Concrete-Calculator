# A3-D01…D07 map-ready acceptance record

Baseline inspected: `aa423b640bc0639d4a1fe6cb4b6f687dac4eaccf`.
Canonical map revision: schema `1.0`, observed 2026-12-10.

## Scope and findings

The graph inventories current UI import/read/apply/invalidate boundaries,
geometry, support, materials, reinforcement, SGN, reverse load, Stage A,
Chodor, Stage-B adapter/pure engine, drawing, report, JSON and offline package
and site paths. It separates data/computation edges from UI events and marks
applicability, units, null behavior, invalidation and evidence for every node.
It contains no proposed future implementation edges.

`FORMULA_PROVENANCE.md` separately traces the observed `t₂`, `l_eff`, axis/
`d`, `A_s`, anchorage extension and Chodor source-to-consumer paths. It records
the new SVG provenance requirements only as final-candidate gates, so a
requested behavior cannot accidentally become a claimed baseline fact.

The independently checked A1-G01 inventory had one P3 documentation finding:
its X/Y explanation must explicitly list shared `reverseLoad` and the whole
`sgu` input object, not only `stageB.confirmed`. The finding was given to the
owner in Issue #9; it asserts no runtime defect.

## Static evidence

`git diff --check` passed.

`node --test review/dependencies/validate-dependency-map.test.cjs` passed 3/3:
canonical graph, deliberately dangling edge rejection, and deliberately
forbidden SGU/Chodor-to-SGN feedback rejection. `node
review/dependencies/validate-dependency-map.cjs` passed for the canonical map.

The validator additionally checks schema version, immutable baseline form,
IDs, node/edge kinds, source file/symbol presence, test file presence,
conditional text, event targets and computation cycles. It cannot prove that
the source has no omitted edge, nor numerical/normative/browser correctness.

## Deferred final gate

A3-D08 remains blocked until the final A1 Issue #9 candidate and its exact
SHA/HANDOFF are available. This record is a map-ready milestone, not an
integrated acceptance or release recommendation.
