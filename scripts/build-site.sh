#!/usr/bin/env bash
set -euo pipefail

site="$(pwd)/site"
version="$(cat VERSION)"
node scripts/embed-svg-template.cjs
rm -rf "$site"
mkdir -p "$site/src" "$site/release"
cp index.html style.css "$site/"
cp src/core.js src/reverse-load.js src/deflection.js src/deflection-adapter.js src/drawing.js src/report.js src/template.js src/ui.js "$site/src/"
cp "release/ec2-concrete-calculator-v${version}.zip" "$site/release/"
touch "$site/.nojekyll"
printf 'Built static site for v%s at %s\n' "$version" "$site"
