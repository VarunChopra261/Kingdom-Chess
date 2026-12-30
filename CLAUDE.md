# Kingdom Chess

Chess on a 10 by 8 board with two extra pieces, the Unicorn (bishop or knight) and the Dragon (rook or knight). Every normal chess rule applies.

Test command: `npm test`. Full check, the same one CI runs: `bash scripts/check.sh`.

- `src/meshes.js` is generated. The pieces are sculpted in `models/pieces.js` (with the tools in `tools/sculpt.js`), the Classic pieces in `models/classic/*.sculta`, the scenery in `models/*.sculta`. Change those, then run `npm run models`, because hand edits are lost on the next build.
- `src/rules.js` builds the rules for any board size, and the tests check it against published perft counts for ordinary 8 by 8 chess. Keep it generic, because those counts are the only proof that castling, en passant and promotion are right.
- The computer's levels and their Elo ratings are in `src/levels.js`. Up to 1400 the built-in engine (`src/ai.js`) plays; from 1600 up, Fairy-Stockfish (`vendor/fsf/`, driven by `src/engine.js`) does when the page is cross-origin isolated. Otherwise the slider ends at 1600, played by `src/ai.js`. Keep the isolation headers in `apps/desktop/main.cjs`, `serve.json` and the Android `MainActivity.java`, and keep the fallback working: the Claude chat preview can't send headers. Fairy-Stockfish is GPL-3.0; keep its licence and source note in `vendor/fsf/`.
- The Kingdom Engine (`vendor/kingdom/`, driven by `src/kingdom.js`) is a separate opponent, marked as a preview, that players choose under **Menu › Engine**. It has one strength and its own id, `KINGDOM` in `src/levels.js`. Keep the standard engine the default, and keep the fallback: when it can't start or stops answering, `bestMove` in `src/game.js` hands the game to the standard engine and tells the player. Its source is in the owner's private repository, so never add that source here.
- After any change to `src/ai.js` or `src/levels.js`, run `npm run selfplay` to check that games still finish and neither colour wins far more often, and `npm run ladder` to check that each level still beats the one below it.
- There is no bundler: the browser loads `src/*.js` as plain modules. three.js and the font are copied into `vendor/` so the apps work offline; to upgrade three, change `package.json`, then copy `node_modules/three/build/three.module.min.js` over the vendored one.
- The desktop (Electron, `apps/desktop/`) and Android (Capacitor, `android/`) apps both show a copy of the game that `tools/build-www.js` puts in `www/`. Never edit `www/`.
- Every push to `main` that touches the game runs `.github/workflows/release.yml`, which publishes a new release that installed apps update to. Version numbers come from the run number, so never set them by hand.
- Installed apps update from a button in the game (`src/updates.js`): electron-updater on Windows and Linux, `apps/desktop/mac-update.cjs` on a Mac, `UpdaterPlugin.java` on Android. They find files by the names in `release.yml` (`-mac.dmg`, `-android.apk`, `latest*.yml`), so renaming a release file stops updates.
- The Android signing key lives only in the `ANDROID_SIGNING` secret and the owner's backup. A different key stops every installed phone from updating, so never replace it or commit a keystore.
- `src/flat.js` is the 2D board for phones without WebGL 2. It must offer the same functions as `src/scene.js`. Both draw 2D with the pieces in `src/pieces2d.js` and the marks in `src/themes.js`.
- The 3D board has two looks, New and Classic (`LOOKS` in `src/scene.js`). Check a change to the 3D board in both.
- `layout()` in `src/game.js` picks the layout from the window's shape: `wide` (side panel), `slim` (small phone on its side), `compact` and `tiny` (split screen, foldables). Check a layout change at 240×320, 360×300, 412×420, 568×320, 640×360, 673×841 and 841×673 too, with text at 130%.
- Players are often on phones, so a change to `src/scene.js` or the layout must keep every square tappable. The verify skill has the check.
- Never merge pull requests. The owner merges, because nothing else reviews changes to `main`.
