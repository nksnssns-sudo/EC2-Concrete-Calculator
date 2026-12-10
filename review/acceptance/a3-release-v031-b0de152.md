# A3 incremental release acceptance — `b0de152`

## Result

**ACCEPTED.** The `release/v0.3.1-beta` candidate is a release-only delta
from accepted `649d8d6`; it does not change a calculation module or its
dependencies. No previously confirmed numerical test was repeated.

## Acceptance evidence

- Version metadata is consistent in `VERSION`, `package.json`, `index.html`,
  `START_HERE.txt` and the offline package.
- `git diff --check 649d8d6..b0de152` passes.
- The ZIP is structurally valid, SHA-256
  `1e7628535dfb2aab3c0212684822a0e9acfab2ab1a917656ef5c4c4d56f3ff2b`,
  and its twelve relevant files byte-match the release tree.
- Successful Pages deployment `48612722331` publishes
  `/v0.3.1-beta/`; its `VERSION`, accepted-source marker, ten runtime files
  and ZIP byte-match the release candidate.

Direct visual access to the public URL was not possible from this executor
because its network tunnel failed. The deployment and published repository
tree provide independent, exact content evidence. No P0–P3 finding exists to
send to the module owner.

Merge, release promotion and further deployment remain owner actions.
