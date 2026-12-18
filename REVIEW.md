# Review instructions

Failure in this repo means a player can't finish a game: a blank board, a square that can't be tapped on a phone, an illegal move accepted, or the computer freezing the page. That's always Important.

- A claim about behavior needs a file and a line as evidence.
- If a bug is part of a pattern, say so, so every case gets fixed.
- When `src/rules.js` changes, check that `test/rules.test.js` still covers jumps, kings and the 40-move limit, and that self-play balance is reported.
- When `src/scene.js` or `src/game.js` changes, check tapping, dragging and the keyboard, and the layout at about 375 px wide.
- Skip `src/meshes.js`, `models/*.glb` and anything CI already checks.
- Style and naming are a Nit. Report five of those at most.
