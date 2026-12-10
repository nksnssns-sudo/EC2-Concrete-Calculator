#!/usr/bin/env bash
set -euo pipefail

version="$(cat VERSION)"
node scripts/embed-svg-template.cjs
archive_root="$(pwd)/release"
archive="$archive_root/ec2-concrete-calculator-v${version}.zip"
staging="$(mktemp -d)"
bundle="EC2-Concrete-Calculator-v${version}"
trap 'rm -rf "$staging"' EXIT

mkdir -p "$archive_root" "$staging/$bundle/src"
cp index.html style.css START_HERE.txt VERSION "$staging/$bundle/"
cp src/core.js src/reverse-load.js src/deflection.js src/deflection-adapter.js src/drawing.js src/report.js src/template.js src/ui.js "$staging/$bundle/src/"
find "$staging/$bundle" -exec touch -t 198001010000 {} +
rm -f "$archive"
(cd "$staging" && zip -X -q -r "$archive" "$bundle")
printf 'Created %s\n' "$archive"
