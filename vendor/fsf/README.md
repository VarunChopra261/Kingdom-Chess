# Fairy-Stockfish (WebAssembly build)

The Hard and Master computer players use Fairy-Stockfish, a free chess engine that plays many chess variants, including Capablanca chess (the 10 x 8 board with the Archbishop and Chancellor, which Kingdom Chess calls the Unicorn and the Dragon).

- Files: `stockfish.js`, `stockfish.wasm` and `stockfish.worker.js`, copied unchanged from the npm package `fairy-stockfish-nnue.wasm` version 1.1.12 (the large-board build).
- Source code: https://github.com/fairy-stockfish/fairy-stockfish.wasm and https://github.com/fairy-stockfish/Fairy-Stockfish
- Authors: see `AUTHORS`.
- Licence: GNU General Public License version 3, in `Copying.txt`. You may share and change it under that licence, and anyone who passes on an app with this engine inside must also pass on this licence and a way to get its source code.

The engine needs shared memory, which a browser gives only to pages that are cross-origin isolated. The desktop app, the Android app and `npm start` send the two headers that turn this on. Anywhere else, such as a plain web host or the Claude chat preview, the game uses its built-in engine instead.

To update: `npm install -D fairy-stockfish-nnue.wasm@<version>`, copy the three files and `Copying.txt` from `node_modules/fairy-stockfish-nnue.wasm/`, update the version above and in `scripts/check.sh`, then run `npm test`.
