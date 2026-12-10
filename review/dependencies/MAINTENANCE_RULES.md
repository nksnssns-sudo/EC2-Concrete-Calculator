# Adoption and maintenance rules

Before a change, pin the baseline SHA, consult the graph, list direct and
transitive nodes/contracts/tests, and CLAIM only owned files. Update the map
in the same branch when a producer, consumer, unit, status, null rule, mode,
event, serialization or artifact dependency changes. Do not silently convert
manual/proposed/actual values or confirmation state.

At handoff, include map delta, graph version/baseline, affected test IDs and
new/reused/deferred evidence. The consumer compares the map to the exact SHA;
independent acceptance records its own evidence and any mismatch. A changed
schema, package path or direction rule requires impact analysis, not a note in
the PR description.

Suggested coordinator amendments (do not apply here): require `map-delta` and
`affected-test-ids` in HANDOFF READY, and add a TEST_MATRIX row for
`review/dependencies/` validator-only changes. Agent 1 updates implementation
inventory; Agent 3 validates and maintains this canonical graph after handoff.
