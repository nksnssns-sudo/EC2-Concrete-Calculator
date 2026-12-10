# VERIFICATION_LOG.md — shared verification evidence index

The coordinator maintains this index. Agents publish checkpoint evidence in their own Issue/PR rather than editing the same file concurrently. Read latest comments and actual CI logs before reuse. Evidence is valid for the recorded scope and SHA only; a later commit requires a dependency/equivalence assessment. A test pass does not close an engineering finding.

## Initial evidence index (10 December 2026)

| Evidence ID | Verified revision | Scope and observed result | Evidence / limitation |
|---|---|---|---|
| SGN-001 | fbf42ca673bba1f8a004756402cdf557f817d94d | unit 31/31, browser success | [Actions 48526545511](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/actions/runs/48526545511); previous manual span conflict finding not resolved at this revision |
| SGN-002 | 7ac5dd56ecf96857db1247255c177db627f9b365 | unit 32/32 (logs), browser success (job status) | [Actions 48530156679](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/actions/runs/48530156679); not a complete engineering acceptance |
| SGU-001 | 738a8ef6df6db87385cc965a1d879337a626d506 | Independent audit: node --test 36/36 as reported by Agent 3; reference calculations match | [Issue #6 final checkpoint](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/issues/6#issuecomment-7583879889), [report commit](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/commit/1feeabda8089f7ed543e839980f8e03ecb1c5ef0); open P1 reverse mode and P2 self-weight conflict at audited SHA |
| SGU-002 | 17b996d00ba6d93c024e94f337578a4f8e5d70f3 | push CI completed successfully; developer reported unit 36/36, browser/package/build passed | [Actions 48530408015](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/actions/runs/48530408015), [PR #7](https://github.com/nksnssns-sudo/EC2-Concrete-Calculator/pull/7); preliminary stage A, not full Issue #5 |

## Checkpoint template (publish in assigned Issue/PR)

- Agent / task / checkpoint / UTC date:
- Progress: X/N tasks = X%, full stable numbered task list with statuses and short results:
- Candidate SHA / branch / baseline verified SHA:
- Diff scope (include uncommitted changes) and transitive dependencies:
- Newly executed: exact command, scope, environment/version, tests passed/failed/skipped, CI link/log:
- Reused: original evidence ID/link, original SHA, exact scope/result, evidence of equivalent code/fixtures/dependencies/environment/assumptions:
- Not applicable / deferred / REVIEW: scope, reason, owner, required gate:
- Engineering findings, severity and reproduction; unresolved findings:
- Next action and limitations:
- Final integration gate: pending / actual evidence URL and integrated SHA:

Count new and reused test cases separately, avoid double counting overlapping suites. Unknown counts remain unknown. Evidence for a previous revision is not a pass for a changed candidate. Do not duplicate a passing full run on the identical candidate just to fill the template.
