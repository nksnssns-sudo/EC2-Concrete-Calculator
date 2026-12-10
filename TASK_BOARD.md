# TASK_BOARD.md — coordination and ownership register

Authoritative allocation for the next phase; live progress is in the linked Issue/PR comments. This snapshot was prepared after the completed prior checkpoints on 10 December 2026. A prior stage's completion is not acceptance of the whole project. Do not treat this file as an automatically updated progress feed. The coordinator updates ownership and consolidates evidence; agents post task-specific claims/checkpoints in the linked threads.

## Baselines (immutable references, not promises of current heads)

| Work | Published revision | Evidence / status |
|---|---|---|
| PR #4, SGN and SVG | `b60e022e2fb97646a29d836d4bf7ba1ae88627a9` | [PR #4](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/pull/4); developer reports 10/10 findings addressed; CI success, independent acceptance pending |
| PR #7, preliminary SGU | `0cfa9dbd812e15009b0136586a369f3a039f7400` | [PR #7](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/pull/7); 37 unit passes reported, CI success; based on PR4 revision 7ac5dd5, not b60e022 |
| Independent SGU audit | `1feeabda8089f7ed543e839980f8e03ecb1c5ef0` | [Issue #6](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/issues/6); audit 8/8 at snapshot 738a8ef, P1 reverse mode missing, P2 self-weight conflict in that snapshot |
| Shared policy | PR #8 | Coordination, selective testing, evidence; no runtime changes |

Before beginning, inspect the latest heads and discussion. Agent 1 and Agent 2 must agree on a common pinned SGU base and contract; suggested starting point is 0cfa9db, with eventual integration of accepted PR4 changes. Do not silently substitute a different model or assume the newer PR4 changes are already present.

## Ownership and allowed write scopes

| Owner | Scope | Branch / exclusive paths for next phase | Thread |
|---|---|---|---|
| Agent 1 | Reverse load, SGU orchestration and integration | Continue `feat/slab-deflection-sgu`; own `src/reverse-load.js`, `test/reverse-load.test.js`, and shared `src/core.js`, `src/ui.js`, `src/template.js`, `src/report.js`, `index.html`, `style.css`, `scripts/browser.cjs`, build/package entrypoints, SGU documentation/fixtures and release artifacts on this branch. Integrate Agent 2 only after agreed handoff and approved integration. | [#5](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/issues/5), [PR #7](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/pull/7) |
| Agent 2 | Stage B pure deflection engine | New branch `feat/sgu-stage-b-deflection` from confirmed common SGU base; only new `src/deflection.js`, `test/deflection.test.js`, `review/issue-5/stage-b-contract.md`. No shared entrypoints, report/UI, package, existing tests or Agent 1 module edits. Request integration changes by handoff. | [#5](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/issues/5), tag checkpoint Agent 2 / B-* |
| Agent 3 | Independent audit / acceptance | Read-only implementation review; new `review/agent3-integration-audit` branch from relevant pinned snapshot; only new reports under `review/acceptance/`. Do not modify previous audit branch or implementation. Record exact audited SHA per report. | [PR #4](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/pull/4), [#6](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/issues/6), [PR #7](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/pull/7) |
| Coordinator | Ownership, acceptance gates, common rules and evidence index | `chore/shared-verification-policy`, AGENTS.md, TASK_BOARD.md, MODULE_CONTRACTS.md, TEST_MATRIX.md, VERIFICATION_LOG.md; no runtime edits in policy PR | [PR #8](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/pull/8) |

PR #4 remains frozen for review. If Agent 3 identifies an unresolved SGN defect there, the coordinator assigns a narrowly scoped fix to Agent 2 on PR4 (separate from Stage B) or another explicit owner. Agent 1 must not duplicate it in PR7. No concurrent ownership of the same file on the same integration target. New paths above are reserved; they may not exist yet. Agent 1 must not write Agent 2's reserved module/tests; Agent 2 must not edit shared core to make its module work.

## Stable task queue

Status at allocation: TODO unless evidence explicitly states otherwise. Agents report full lists with X/N and statuses, not a guessed percentage. Previously completed evidence can be reused after dependency analysis; audits and developer implementation are different tasks.

| ID | Owner | Deliverable | Initial status / dependency |
|---|---|---|---|
| A1-01 | 1 | Reconcile audit P1/P2 against current code; verify existing P2 guard and evidence, no duplicate fix | TODO; first priority; audit #6 |
| A1-02 | 1 | Reuse existing verified MRd for actual span reinforcement, direction/zone, validate model and inputs | TODO |
| A1-03 | 1 | Reverse SGN bending limit and EN1990 scenario, actual l_eff, coefficients, G/Q and self-weight checks | TODO; A1-02 |
| A1-04 | 1 | Produce qk,lim and pqp; missing data, G alone exceeds limit, psi2=0, multiple actions and unsupported models | TODO; A1-03 |
| A1-05 | 1 | Handoff API, primary reverse mode and known-load alternative in UI/report, clear limits and other unchecked SGN criteria | TODO; A1-04 |
| A1-06 | 1 | Integrate Stage B and optional qk,SGU bound only when validated; retain REVIEW otherwise; synchronize accepted PR4 changes | BLOCKED for integration pending A2 handoff and PR4 acceptance; independent preparation allowed |
| A1-07 | 1 | Targeted checks during work; final integrated regression, build/package/offline and draft PR evidence | TODO; final gate depends on A1-06 and review |
| A2-01 | 2 | Define confirmed Stage B one-way model, required inputs, source scope, agree contract with Agent 1 | TODO |
| A2-02 | 2 | Uncracked and cracked transformed sections, real tension/compression steel, d, I_I/I_II | TODO |
| A2-03 | 2 | Mcr, section stresses, curvature I/II and zeta/beta interpolation | TODO |
| A2-04 | 2 | Explicit creep parameters and applicable E_c,eff, shrinkage curvature when data available | TODO |
| A2-05 | 2 | Integrate curvature over actual one-way span, convergence and boundary conditions | TODO |
| A2-06 | 2 | L/250 and L/500 incremental history only when supported; missing data REVIEW | TODO |
| A2-07 | 2 | Separate slenderness check per EC2 and NA within validated model; unsupported cases REVIEW | TODO |
| A2-08 | 2 | Independent reference examples and focused module tests, limiting/invalid cases and no SGN feedback | TODO |
| A2-09 | 2 | Document two-way/corner limitations; no pseudo-validated Stage B for Chodor equivalent span | TODO |
| A2-10 | 2 | HANDOFF READY: module/tests, contract, exact SHA, examples, evidence and limitations | TODO; A2-01..09 |
| A3-01 | 3 | Delta-based independent PR4 acceptance, all ten findings; use existing CI evidence | TODO; can start now |
| A3-02 | 3 | Verify delta from audited SGU snapshot to current PR7, specifically P2; report remaining P1 | TODO; can start now |
| A3-03 | 3 | Review agreed interfaces and scope, ensure no overlapping implementation | TODO |
| A3-04 | 3 | Independently assess reverse-load fixes/required scenarios | BLOCKED until A1 handoff |
| A3-05 | 3 | Independently assess Stage B method and numerical reference cases | BLOCKED until A2 handoff |
| A3-06 | 3 | Review final integration, actual SGN/SGU isolation and test evidence | BLOCKED until integrated candidate |
| A3-07 | 3 | Final engineering report with accepted/open findings, limitations and exact SHA | BLOCKED until preceding reviews |
| A3-08 | 3 | Publish final acceptance recommendation (not merge authorization) | BLOCKED until A3-07 |

The scope comes from [Issue #5](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/issues/5), including §7 priority reverse mode and §4 Stage B. Existing requirements and the audit are not replaced by this queue. If an independently validated model or normative data is missing, record REVIEW and precise gap rather than invent a result.

## Claim and handoff format

Post in linked thread before beginning: `CLAIM A*-NN | Agent N | branch | base SHA | allowed paths | dependencies | expected output`. For an overlap, post `BLOCKED — overlap with <ID/owner>` and move to an unblocked task. A claim for someone else's task is invalid absent explicit reassignment. Coordinator resolves competing claims; do not race to edit.

For completion: `HANDOFF READY | task IDs | branch | commit SHA | paths | contract version | evidence | limitations | consumer`. Consumer posts acknowledgement or a specific mismatch, then continues independent work. Review: `ACCEPTED / CHANGES_REQUIRED | task ID | reviewed SHA | evidence | findings`.

For live status use the latest checkpoint in the assigned thread; include full stable list, X/N/%, current/next and blocked dependencies. No duplicate test runs merely to refresh a progress report.
