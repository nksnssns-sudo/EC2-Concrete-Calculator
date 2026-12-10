# Dependency-map vocabulary v1

Every stable item has a lowercase dotted ID. IDs name a concept, not a UI
label, so they survive Polish copy edits. Nodes have a `kind`, `valueState`,
unit, producer file/symbol, direction/model scope, null semantics, invalidation
rule, source and evidence. Edges identify producer → consumer and are either
data/status/render/serialization/package/test edges. User events are stored
separately: an event is not computational evidence.

Value states are `canonical-input`, `manual`, `confirmed`, `derived`,
`proposal`, `actual`, `status`, `artifact` and `assumption`. `null` means
unknown/not applicable unless the node explicitly permits a physical zero.
`REVIEW`, `FAIL`, `PASS` and `NA` are statuses, never numeric substitutes.

`directionScope` is `per-direction`, `shared`, `active-direction` or `none`.
`modelScope` names applicability such as `one-way/simple/UDL`; an empty value
is not confirmation. A value can be present yet unusable when its validation
edge is not satisfied.

The graph separates `l_eff` (EC2 span), `L_eq` (informational Stage-A/Chodor
length), `L_lim` (deflection limit reference), `l_geom` and `l_d`. No edge may
silently equate them. SGU and Chodor edges may consume SGN-normalized input but
never write back to SGN result nodes.
