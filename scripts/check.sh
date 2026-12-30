#!/usr/bin/env bash
# Every fast check. Runs on Ubuntu from a fresh clone with Node 20 or later, nothing to install.
# Lists every failure, then exits non-zero if there was any.
cd "$(dirname "$0")/.." || exit 1
fail=()

for f in src/*.js tools/*.js; do node --check "$f" 2>&1 || fail+=("syntax: $f"); done
npm test --silent || fail+=("npm test")

# meshes.js must hold a mesh for every model source
for n in pawn rook knight bishop queen king unicorn dragon; do grep -q "\"$n\":" src/meshes.js && grep -q "\"classic/$n\":" src/meshes.js || fail+=("missing mesh: $n (run npm run models)"); done
for m in models/*.sculta; do n=$(basename "$m" .sculta); grep -q "\"$n\":" src/meshes.js || fail+=("missing mesh: $n (run npm run models)"); done

# every sound the game plays must be there
for n in $(grep '^const FILES' src/sound.js | grep -o "\['[^]]*\]" | grep -o "[a-z0-9-]*" ); do [ -s "src/sounds/$n.mp3" ] || fail+=("missing sound: src/sounds/$n.mp3"); done

# the three.js version in the import map must stay pinned
# three.js and the font are bundled so the apps work offline
grep -q '"three":"./vendor/three.module.min.js"' index.html || fail+=("index.html must load three.js from vendor/")
v=$(node -p "require('./package.json').devDependencies.three.split('.')[1]")
head -c 300 vendor/three.module.min.js | grep -q "const t=\"$v\"" || fail+=("vendor/three.module.min.js is not three 0.$v (copy it from node_modules/three/build)")
grep -q 'googleapis\|jsdelivr\|unpkg' index.html && fail+=("index.html loads something from the internet")

# the Fairy-Stockfish engine files must match the pinned npm package
for f in stockfish.js stockfish.wasm stockfish.worker.js Copying.txt; do cmp -s "vendor/fsf/$f" "node_modules/fairy-stockfish-nnue.wasm/$f" 2>/dev/null || [ ! -d node_modules/fairy-stockfish-nnue.wasm ] || fail+=("vendor/fsf/$f differs from node_modules/fairy-stockfish-nnue.wasm"); [ -f "vendor/fsf/$f" ] || fail+=("missing vendor/fsf/$f"); done
# the Kingdom Engine must be there and be WebAssembly
[ "$(head -c 4 vendor/kingdom/kingdom.wasm 2>/dev/null | od -An -tx1 | tr -d ' ')" = 0061736d ] || fail+=("vendor/kingdom/kingdom.wasm is missing or broken")
grep -q '"fairy-stockfish-nnue.wasm": "1.1.12"' package.json || fail+=("update the Fairy-Stockfish version in scripts/check.sh and vendor/fsf/README.md")
grep -q 'Cross-Origin-Embedder-Policy' serve.json && grep -q 'cross-origin-embedder-policy' apps/desktop/main.cjs && grep -q 'Cross-Origin-Embedder-Policy' android/app/src/main/java/com/varunchopra/fourfoldchess/MainActivity.java || fail+=("an app lost the isolation headers Fairy-Stockfish needs")

node tools/build-www.js >/dev/null && [ -f www/index.html ] && [ -f www/version.json ] || fail+=("tools/build-www.js")
node -e "JSON.parse(require('fs').readFileSync('capacitor.config.json'))" || fail+=("capacitor.config.json")

if ((${#fail[@]})); then printf 'FAILED: %s\n' "${fail[@]}" >&2; exit 1; fi
echo "All checks passed."
