# Proposed narrow policy amendments

These are proposals for a future coordinator decision only. This branch does
not modify `AGENTS.md`, `TASK_BOARD.md`, `MODULE_CONTRACTS.md`,
`TEST_MATRIX.md`, or `VERIFICATION_LOG.md`.

1. A `HANDOFF READY` for a change that alters a producer, consumer, unit,
   validity status, null rule, import/export shape, event invalidation or
   package content should include `map-delta`, `map-baseline-sha`, and
   `affected-test-ids`.
2. `TEST_MATRIX` should get one review-only row for the map validator. Its
   command is `node --test review/dependencies/validate-dependency-map.test.cjs`.
   A passing validator proves static graph integrity only, never a numerical
   calculation or browser acceptance.
3. The receiving reviewer compares the map to the exact candidate SHA and
   records whether evidence is new, reused unchanged, or deferred. A map
   must label a proposed edge as `proposal`; it must not be presented as an
   observed runtime dependency.
