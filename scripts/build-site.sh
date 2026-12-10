#!/usr/bin/env bash
set -euo pipefail

site="$(pwd)/site"
version="$(cat VERSION)"
rm -rf "$site"
mkdir -p "$site/src" "$site/release"
cp index.html style.css "$site/"
cp src/core.js src/drawing.js src/report.js src/ui.js "$site/src/"
cp "release/ec2-concrete-calculator-v${version}.zip" "$site/release/"
touch "$site/.nojekyll"
printf 'Built static site for v%s at %s\n' "$version" "$site"
