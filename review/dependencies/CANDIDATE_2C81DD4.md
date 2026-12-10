# Final follow-up delta — `2c81dd4dac0904a67b4526411435d154ff24ccd8`

Delta reviewed from handoff refresh
`590c7ff9835ae16d8e669d6316244b22a055e9ad` through documentation refresh
`649d8d687f8c0a485bf5a3522f93b15fe13f63fd`.

## Observed changes

- The interactive SVG now treats auto `t₂` as adopted only when core returns
  finite `derivedBearing2`. A confirmed zero overlap renders `FAIL` and
  `t₂ nieprzyjęte`; it cannot look like an accepted support width.
- The browser regression covers that zero-overlap path.
- A1's human map now explicitly declares `reverseLoad`, the whole `sgu` object
  and `stageB` shared across X/Y. It records invalidation on switch and
  submit-time applicability revalidation. The A3 P3 is therefore closed.

No SGN, reverse, Stage-A, Stage-B or numerical formula changed in this delta.

## Exact evidence

- CI `48608632837` and `48608646988` are SUCCESS, each with unit and browser
  jobs pinned to `2c81dd4`.
- Candidate ZIP SHA-256
  `b77f092efd36cb6274b8797baeab087d886caaad5e10c95b305cf33300b38c43`
  matches handoff; `unzip -t` passed and all 12 packaged runtime files
  byte-match source `2c81dd4`.
