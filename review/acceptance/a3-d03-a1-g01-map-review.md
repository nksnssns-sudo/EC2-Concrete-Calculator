# A3-D03 — independent review of A1-G01 inventory

Reviewed A1-G01 `6b2b1e5eca50a79a3ce89d04990397c53c17d6fb` against baseline
`aa423b640bc0639d4a1fe6cb4b6f687dac4eaccf`.

The map correctly identifies the primary submit path, pure-module boundaries,
legacy JSON compatibility, support overlap, manual/auto `l_eff`, output and
offline dependencies. It is suitable source evidence for the canonical graph;
it is not copied as the canonical map.

## P3 — make shared SGU/reverse state explicit

`src/ui.js:13-16` shows that `directionScoped` excludes `reverseLoad` and the
separate `input.sgu`/`input.stageB` panels. The A1 map calls out shared
`stageB.confirmed`, but does not explicitly mark shared `reverseLoad` and all
SGU inputs in its X/Y section. Update `review/issue-9/dependency-map.md` to
state this observed baseline behavior and require revalidation on direction
switch; do not silently copy a reverse/SGU confirmation between directions.

No runtime defect is asserted by this P3 documentation finding. Agent 1 owns
the correction as part of its map delta; Agent 3 records it in the permanent
graph and impact rules.
