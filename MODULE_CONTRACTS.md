# MODULE_CONTRACTS.md — shared integration boundary

This is a coordination contract proposal v0.1 for the next phase, not a claim that the new APIs already exist. Agent 1 and Agent 2 must publish acknowledgement or precise amendments in Issue #5 before shared integration. Work independently on pure modules and local fixtures meanwhile. The coordinator approves changes to ownership; Agent 1 owns shared integration. Read existing source at the pinned base before designing adapters; do not duplicate verified material/section helpers.

## Existing interface (as published in PR #7)

`EC2.calculate(input)` produces SGN and normalized `result.input`. Existing `EC2.calculateSgu(result.input, sguInput)` provides preliminary Stage A. Preserve compatibility, existing SGN values, direction-specific data, manual inputs and old JSON. SGU must not mutate normalized input, h, reinforcement, SGN l_eff/M/V/F/anchorage/status or use L_eq Chodor as SGN span. Do not assume latest PR4 fixes are in PR7 until verified.

## Proposed reverse load interface — Agent 1

Pure function in `src/reverse-load.js`, proposed name `calculateReverseLoad(input)`. Final naming/export mechanics agreed by implementers, compatible with Node tests and offline browser (no external runtime dependencies). Inputs: explicit direction/zone, real effective span and statical model, actual span reinforcement and section/material provenance (reuse verified MRd function rather than duplicate), G including explicit self-weight accounting, Q scenario, gamma_G/gamma_Q, psi_0/psi_2 where required, combination/NA assumptions. For multi-action or two-way/point supports require independently justified model and scaling; otherwise REVIEW.

Output record: status/validity, model/source, bending capacity mRd, pEdLim, qkLim, pqp, contributions and units, limitations, errors, operations. Distinguish capacity from actual moment; G-only exceedance FAIL, missing coefficients/unsupported models REVIEW, no fabricated numbers. Do not return an overall structural PASS based on bending alone. Chodor is never an SGN strength coefficient.

## Proposed Stage B interface — Agent 2

Pure function in `src/deflection.js`, proposed name `calculateDeflection(input)`. Initial validated scope: one-way, simply supported actual span, explicit uniformly distributed scenario; other conditions REVIEW unless separately validated. Required data: confirmed model/direction/zone and actual span, b/h/d and actual tension/compression steel locations/areas, E_s, concrete properties, E_cm/creep and tensile strength assumptions, actual service load pqp or justified moment distribution (not MRd), shrinkage/history parameters where required, real limit span and applicable criteria. Missing data are not zero; distinguish explicit zero from absent.

Output record: status/validity, model, phase I/II section properties, Mcr and stresses, curvature I/II, zeta/beta, creep/shrinkage contributions, integration/convergence metadata, deflection and limits/utilization, separate incremental/slenderness checks with applicability, operations, errors and limitations. Use EC2 2004 §7.4.1–7.4.3; do not mix editions. Two-way or corner Chodor estimates remain Stage A REVIEW until a validated plate model exists. L/500 is incremental after installation, not total deflection.

## Shared conventions

- Internally N, mm, MPa, N·mm and N/mm for a strip; public load p in kN/m², moment per unit width in kNm/m when explicitly named. For b=1000 mm, q [N/mm]=p [kN/m²]. Declare each field's unit and conversion once; no implicit double conversion. Distinguish actual l_eff, L_eq and L_lim.
- Existing PASS/FAIL/REVIEW/NA semantics, no global PASS from incomplete/preliminary evaluation. Unknown numeric result is null or documented absent, never silently zero. Validation errors suppress affected numerical outputs; explicit zero is valid only where physically/model-wise permitted.
- Operations follow project report convention: goal/title, symbolic formula = numerical substitution = result and unit, exact source, symbols/assumptions, inequality/status and conclusion. Keep Polish user-facing language.
- Handoff must specify concrete schema, function names, exports, dependency list, version, tested examples and unsupported cases. Producer and consumer record acknowledgement at immutable SHA. Do not edit a foreign module to adapt the consumer; submit a change request.
- Agent 1 is sole shared integration owner; Agent 2 supplies separate module and tests plus contract report, not edits to core/UI/build. Agent 3 independently reviews, does not implement. Existing API compatibility and final integrated regression are mandatory.
- No merge or deployment without approval; independent review is not replaced by passing tests.

## Shared reference examples (reuse verified evidence where unchanged)

Reverse example, single G/Q and confirmed one-way span: mRd=49.572 kNm/m, l_eff=4 m, pEdLim=24.786 kN/m², gk=6.5, gammaG=1.35, gammaQ=1.5, psi2=0.3, qkLim=10.674 kN/m², pqp=9.7022 kN/m². These are example coefficients, not defaults or an NA decision.

Stage A benchmark from Issue #5/audit: Chodor L_eq=3512/6012 mm; b=1000 mm, h=240 mm, Ecm=31000 MPa, phi=2, pqp=8 kN/m² yields w_I=1.331232/11.431724 mm, one-way 4000 mm yields 2.240143 mm. This is not a Stage B benchmark; Agent 2 must provide genuinely independent Stage B reference cases. Agent 3 should verify changed/new logic, not repeat unchanged confirmed references without cause.
