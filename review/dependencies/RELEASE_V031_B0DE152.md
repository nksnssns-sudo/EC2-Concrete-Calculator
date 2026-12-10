# Release dependency record — `b0de152`

## Scope and comparison boundary

This incremental record audits release branch `release/v0.3.1-beta` at
`b0de1524187c4caea7110e7079c294ee7ac6002f` only against accepted application
revision `649d8d687f8c0a485bf5a3522f93b15fe13f63fd`.

The changed paths are release metadata and packaging only:

- `README.md`, `RELEASE_NOTES_v0.3.1-beta.md`, `START_HERE.txt`, `VERSION`,
  `index.html`, `package.json`;
- `scripts/build-site.sh`;
- `release/ec2-concrete-calculator-v0.3.1-beta.zip`.

There is no change below `src/`, to tests, or to the dependency graph's
calculation nodes. Consequently previously accepted SGN, reverse-load,
Stage-A and Stage-B numerical evidence is reused; no calculation test is
rerun for this release-only delta.

## Release paths and invariants

`VERSION`, `package.json`, visible `index.html` version text, `START_HERE.txt`
and the release archive all identify `0.3.1-beta`. `index.html` retains the
same eight runtime scripts and their ordering. `build-site.sh` adds only a
destination override (`SITE_DIR`) and the two non-runtime provenance files:
`VERSION` and `DEPLOYED_FROM_SHA`.

The resulting publication relation is:

```text
accepted calculation source 649d8d6
        │ (version/package presentation only)
        ▼
release candidate b0de152 ──► offline v0.3.1-beta ZIP
        │                         │
        │ build-site               └─ runtime content byte-identical
        ▼
gh-pages 5bdc99e /v0.3.1-beta/ ──► public Pages preview
```

The Pages provenance marker intentionally points to `649d8d6`, the accepted
calculation source, rather than to the metadata-only release commit.

## Verified artifacts

- `git diff --check 649d8d6..b0de152`: PASS.
- The ZIP passes `unzip -t` and contains the expected root directory,
  `index.html`, `style.css`, `START_HERE.txt`, `VERSION`, and eight runtime
  modules.
- Its SHA-256 is
  `1e7628535dfb2aab3c0212684822a0e9acfab2ab1a917656ef5c4c4d56f3ff2b`.
  All twelve packaged runtime/service files byte-match `b0de152`.
- GitHub Pages deployment `48612722331` is SUCCESS. Published tree
  `gh-pages` commit `5bdc99e87a30d2faedef11685d8417f273922114` has
  `v0.3.1-beta/VERSION=0.3.1-beta` and
  `v0.3.1-beta/DEPLOYED_FROM_SHA=649d8d6…`.
- All ten published runtime/page files and the published ZIP byte-match the
  release candidate.

Direct HTTP and browser rendering from this audit environment were blocked
respectively by a `403` proxy response and `ERR_TUNNEL_CONNECTION_FAILED`.
Those are environment transport failures, not a release finding: the public
Pages configuration is `built`, public, HTTPS-enforced, and its immutable
published Git tree and successful deployment were independently verified.

## Result

**ACCEPTED for the audited release delta.** No P0–P3 finding was raised.
This document verifies distribution provenance and does not authorize merge,
release promotion, deployment, or use as a structural design tool.
