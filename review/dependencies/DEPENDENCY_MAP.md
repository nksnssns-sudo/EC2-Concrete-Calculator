# Dependency map — baseline `aa423b6`

The canonical machine graph is `dependency-map.json`; this document is its
human reading aid. It records actual baseline behavior, not desired Issue #9
behavior.

## Concurrent branches, not one pipeline

```text
form / JSON / X-Y snapshot → canonical input → EC2.calculate → SGN result
                                               ├→ drawing / report / SVG
                                               ├→ reverse-load (conditional) → Stage A
known SGU input ───────────────────────────────┘                         ├→ Stage B adapter → pure Stage B
Chodor plan (perimeter/corners) ─→ informational Stage A only             └→ report
form snapshot ───────────────────────────────────────────────────────────→ JSON export
runtime modules ─→ package/site scripts ─→ ZIP/site
```

No arrow returns from Stage A, Stage B or Chodor to SGN. `l_eff`, `L_eq`,
`L_lim`, `l_geom` and free-edge `l_d` are distinct nodes/units/purposes.
Reverse-load is only a source for Stage A/B when valid. The UI preview is an
event/render path; it is not an authoritative replacement for submitted SGN.

## Canonical boundaries

`ui.read()` is canonical form state. `ui.apply()` is the JSON/legacy boundary.
`EC2.calculate()` owns SGN derivations including overlap, span and resistance.
`calculateReverseLoad`, `calculateSgu`, `calculateStageB` and
`calculateDeflection` are separate consumers. Drawing/report consume submitted
objects; package/site consume runtime modules, never formulas.

Direction snapshots cover listed geometry/reinforcement/force fields only.
At this baseline `reverseLoad`, `sgu` and `stageB` are shared state, so a
direction/model switch must invalidate and explicitly revalidate their
applicability. This is a documented observed limitation, not a proposal to
copy values across directions.

## Direct paths and conditions

| Source group | Direct consumer | Conditional/transitive path | Boundary |
| --- | --- | --- | --- |
| Geometry: `h`, plan dimensions, wall offset | SGN validation / support geometry | SGN → reverse when eligible → Stage A/B → drawing/report | Missing or mismatched support geometry remains `REVIEW`/null; it is never silently a span. |
| Supports: width, bearing, `l_n`, `l_eff` and auto/manual mode | SGN validation / support geometry | SGN → reverse/Stage A/B/output | Manual and auto values retain their own provenance. |
| Materials and reinforcement: cover, diameter, spacing, axis | SGN resistance | SGN → reverse/Stage A/B/output | An invalid datum blocks its dependent result, rather than becoming zero. |
| Reverse-load panel | Reverse module | valid reverse result → Stage A/B/report | Only the confirmed one-way/simple/UDL/one-Q domain can source `qkLim`/`pqp`. |
| Known SGU and Chodor inputs | Stage A | Stage A → Stage B adapter → pure Stage B → report | Chodor is informational SGU data; it never sets SGN `l_eff`. |
| Stage-B panel | Adapter | adapter → pure `calculateDeflection` → report | Confirmation/applicability is required; unknown inputs are `REVIEW`/`NA`. |
| Submitted SGN result | drawing, report | SVG/PNG and HTML only | Preview/render is not a calculation producer. |
| JSON form snapshot | import/export | import → form/invalidation; form → export | The export stores modes/snapshots, not a computed guarantee. |
| Runtime modules | ZIP and static site | package → site release ZIP | Packaging copies files; it consumes no calculated drawing/result. |

## Schema and static checks

See `dependency-map.schema.json` and run the validator described in README.
The validator enforces IDs, known kinds, dangling references, local file/symbol
references, test IDs, conditional text, computation-cycle absence and the
SGN/SGU one-way boundary. It cannot prove missing edges, engineering validity,
numeric correctness or browser behavior.
