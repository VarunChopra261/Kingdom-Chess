#!/usr/bin/env bash
# Every fast check. Runs on Ubuntu from a fresh clone with Node 20 or later, nothing to install.
# Lists every failure, then exits non-zero if there was any.
cd "$(dirname "$0")/.." || exit 1
fail=()

for f in src/*.js tools/*.js; do node --check "$f" 2>&1 || fail+=("syntax: $f"); done
npm test --silent || fail+=("npm test")

# meshes.js must hold a mesh for every model source
for m in models/*.sculta; do n=$(basename "$m" .sculta); grep -q "\"$n\":" src/meshes.js || fail+=("missing mesh: $n (run npm run models)"); done

# the three.js version in the import map must stay pinned
grep -q 'three@[0-9][0-9.]*/build/three.module.min.js' index.html || fail+=("three.js is not pinned in index.html")

if ((${#fail[@]})); then printf 'FAILED: %s\n' "${fail[@]}" >&2; exit 1; fi
echo "All checks passed."
