# Stage B deflection contract — v0.1

**Producer:** Agent 2.  **Consumer:** Agent 1 only.  **Base:**
`0cfa9dbd812e15009b0136586a369f3a039f7400` pending acknowledgement in
Issue #5.  The module is deliberately pure: it reads no global UI/core state,
has no runtime dependencies and never mutates its argument.

## Entry point

```js
const { calculateDeflection, PASS, FAIL, REVIEW, NA } = require('./deflection');
const result = calculateDeflection(input);
```

Validated initial scope is **one real one-way, simply supported, uniformly
distributed strip**. `model` must explicitly confirm `kind`, `uniformLoad`,
`direction` (`X` or `Y`), `zone: 'span'`, and `confirmed: true`. Two-way,
corner/Chodor, continuous, cantilever, unsupported directions or zones return
`REVIEW` and no deflection number.

## Input schema and units

All internal inputs and results use N, mm, MPa (= N/mm²), N·mm and N/mm.
`pqp` is publicly named in kN/m² and is converted once as
`q = pqp*b/1000` N/mm.

```js
{
  model: { kind: 'one-way-simply-supported', uniformlyDistributed: true,
           direction: 'X', zone: 'span', confirmed: true },
  span: { leff: 4000 },                         // mm, real EC2 span
  section: {
    b: 1000, h: 240, d: 209, dCompression: 31,  // mm; axes from top
    asTension: 565.49, asCompression: 0,         // mm² in this strip
    Es: 200000, Ecm: 31000, fctEff: 2.6          // MPa
  },
  service: { pqp: 8, phi: 2, duration: 'long-term' },
  shrinkage: { epsilonCs: -0.0003, source: '...' }, // optional, dimensionless
  limits: { referenceLength: 4000, confirmed: true },
  history: {                                    // optional L/500 increment
    confirmed: true, source: '...', incrementalPqp: 2,
    phi: 1, duration: 'long-term', epsilonCs: 0
  },
  slenderness: {                                // optional verified NA limit
    limitLoverD: 26, annex: '...', source: '...', asRequired: 400
  }
}
```

`asCompression=0` and `epsilonCs=0` are explicit valid values; omitted values
are not converted to zero. `dCompression` is required only when compression
steel is non-zero. A manual slenderness limit is only a comparison with a
separately verified EC2/NA value; this module does not invent the NA-dependent
limit.

## Output schema and status semantics

```js
{
  valid, status, errors, limitations, model,
  input, phaseI, phaseII, cracking, curvature, shrinkage,
  integration, deflection, limits, slenderness, operations
}
```

- `FAIL`: invalid required input or a visible exceeded numerical deflection
  limit. It is never an overall structural safety verdict.
- `REVIEW`: any valid partial result, incomplete shrinkage/history/slenderness
  data, or an unsupported model. It is the normal overall status, even where a
  local L/250 comparison passes.
- `PASS`: only local comparison items (`L/250`, a provided `l/d` limit), never
  the module's overall status.
- `NA`: L/500 incremental check when history is not supplied.

`deflection.total` is `null` until shrinkage is explicitly supplied; the
separate `mechanical` value remains visible with its limitation. L/500 is
`null`/`NA` until a confirmed post-installation load history is supplied.

## Method (EN 1992-1-1:2004 scope)

1. `E_c,eff = E_cm/(1+phi)` (§7.4.3, (7.20)); beta is 0.5 for long-term and
   1.0 for short-term action, explicitly selected by `duration`.
2. Phase I uses a gross concrete section plus `(E_s/E_c,eff - 1) A_s`;
   Phase II is a cracked transformed section with actual tension and optional
   compression reinforcement. `M_cr = f_ct,eff I_I/y_t`.
3. For each UDL moment station,
   `zeta = clamp(1 - beta (sigma_sr/sigma_s)^2, 0, 1)` after cracking and
   `kappa = (1-zeta) kappa_I + zeta kappa_II` (§7.4.3, (7.18)–(7.19)).
   Curvature is integrated with a simply-supported mid-span unit-load moment;
   the returned convergence metadata records the even Simpson subdivision.
4. When `epsilonCs` and source are provided, transformed-section eigenstrain
   equilibrium yields an explicit shrinkage curvature and `w_sh = kappa_sh
   L²/8` (§7.4.3, (7.21)); otherwise total deflection is not claimed.

## Explicit limitations / integration duties

- No Chodor `L_eq` is accepted as Stage B or SGN span; no two-way, corner,
  point support, continuous slab, shear, punching, anchorage or SGN feedback.
- `L/500` represents only a confirmed increment after installation, never the
  total deflection. Without timing/history its check remains `NA`/`REVIEW`.
- Agent 1 must adapt this API in shared core/UI/report and preserve SGN input,
  directions, manual values and legacy JSON. Agent 2 will not edit those files.
- Contract changes require a new versioned handoff and impact review.
