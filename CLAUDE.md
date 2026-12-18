# Fourfold Chess

Test command: `npm test`. Full check, the same one CI runs: `bash scripts/check.sh`.

- `src/meshes.js` is generated. Change the `models/*.sculta` file, then run `npm run models`, because hand edits are lost on the next build.
- After any change to `src/rules.js` or `src/ai.js`, run `npm run selfplay` and compare with the table in README.md. Kings can't jump because, when they could, most games ended in a draw.
- There is no bundler: the browser loads `src/*.js` as plain modules. three.js and the font are copied into `vendor/` so the apps work offline; to upgrade three, change `package.json`, then copy `node_modules/three/build/three.module.min.js` over the vendored one.
- The desktop (Electron, `apps/desktop/`) and Android (Capacitor, `android/`) apps both show a copy of the game that `tools/build-www.js` puts in `www/`. Never edit `www/`.
- Every push to `main` that touches the game runs `.github/workflows/release.yml`, which publishes a new release that installed apps update to. Version numbers come from the run number, so never set them by hand.
- The Android signing key lives only in the `ANDROID_SIGNING` secret and the owner's backup. A different key stops every installed phone from updating, so never replace it or commit a keystore.
- Players are often on phones, so a change to `src/scene.js` or the layout must keep every square tappable. The verify skill has the check.
- Never merge pull requests. The owner merges, because nothing else reviews changes to `main`.
