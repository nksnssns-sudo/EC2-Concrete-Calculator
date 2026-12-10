#!/usr/bin/env bash
set -euo pipefail

site="${SITE_DIR:-$(pwd)/site}"
version="$(cat VERSION)"
source_sha="${SOURCE_SHA:-$(git rev-parse HEAD)}"
node scripts/embed-svg-template.cjs
rm -rf "$site"
mkdir -p "$site/src" "$site/release"
cp index.html style.css "$site/"
cp src/core.js src/reverse-load.js src/deflection.js src/deflection-adapter.js src/drawing.js src/report.js src/template.js src/ui.js "$site/src/"
cp "release/ec2-concrete-calculator-v${version}.zip" "$site/release/"
touch "$site/.nojekyll"
printf '%s\n' "$version" > "$site/VERSION"
printf '%s\n' "$source_sha" > "$site/DEPLOYED_FROM_SHA"
printf 'Built static site for v%s at %s\n' "$version" "$site"
