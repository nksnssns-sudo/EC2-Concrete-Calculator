# Permanent dependency map

This directory is the canonical, review-owned dependency description for the
calculator. It is intentionally outside the runtime and is never evidence that
a structural calculation is correct.

## Baseline and scope

The first graph describes source SHA
`aa423b640bc0639d4a1fe6cb4b6f687dac4eaccf`. `dependency-map.json` records
observed source behavior only. A proposal, an assumption and an unresolved
fact must be marked as such; they must not become a dependency by implication.

Read these files in order:

1. `VOCABULARY.md` — terms, IDs and provenance;
2. `dependency-map.schema.json` — portable format contract;
3. `dependency-map.json` — actual graph;
4. `DEPENDENCY_MAP.md` — human-readable paths and conditions;
5. `FORMULA_PROVENANCE.md` — source/derived/SVG-consumer trace and future candidate gate;
6. `IMPACT_ANALYSIS.md` and `MAINTENANCE_RULES.md` — use during a change;
7. `validate-dependency-map.cjs` and its test — static integrity only.

Candidate deltas live beside the baseline map and never overwrite it. The first
such record is `CANDIDATE_27836AD.md`; it distinguishes observed candidate
paths, reused unit evidence and deferred browser evidence from final acceptance.
`CANDIDATE_764AE13.md` records the subsequently audited final geometry-output
delta and its exact-SHA CI/archive evidence.
`CANDIDATE_2C81DD4.md` records the final zero-overlap UI guard and closure of
the X/Y shared-state documentation finding.
`RELEASE_V031_B0DE152.md` records the release-only delta from accepted source
`649d8d6` to `b0de152`, including the immutable offline archive and the
separately published Pages preview tree. It does not replace the baseline or
re-audit calculation paths whose runtime files are byte-identical.

Run `node --test review/dependencies/validate-dependency-map.test.cjs` from
the repository root. This is deliberately not wired into CI yet. It validates
the map, not numerical correctness, completeness, normative applicability or
offline behavior.
