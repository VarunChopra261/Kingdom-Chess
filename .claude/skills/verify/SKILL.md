---
name: verify
description: Play Kingdom Chess in a real browser to check a change works, on a phone-sized screen and a desktop one. Use after any change to src/, index.html or models/, before saying the work is done.
---

# Verify a change by playing

Works from a fresh clone. Needs Node 20 or later, network access to cdn.jsdelivr.net (three.js) and, optionally, Playwright with Chromium.

1. Run `bash scripts/check.sh`. Stop and fix anything it lists.
2. Start the game: `npx -y serve -l 5173 .` and open http://localhost:5173. There's no test data to seed: the menu opens on a new game. The game is saved in localStorage under `kingdom-chess-v1`, so clear it to start fresh.
3. In a 375×667 touch viewport, and again at 1280×720:
   - Tap **Learn** and finish all four lessons.
   - Start a **Shuffle** game at **1000** and play three turns by tapping, then one by dragging a piece.
   - Use the arrow keys and Enter to make one move on desktop.
   - Press **Undo** and **Hint**, then reload and check the game is still there and **Undo** still works. Do **Undo** against **Max** too: it must be your move afterwards.
   - While the computer thinks, line up three premoves, one of them with a piece that has already premoved, and check they play in turn. Press **Draw**, drag an arrow and tap a square, on your turn and on the computer's; do the same with the right mouse button on desktop. **Undo** must take away the last one, and a left click anywhere on the board, pieces included, must clear them all.
   - Start a game as **Black**: the board turns and the computer moves first.
   - Open **Menu › Moves** and tap a move, step with the arrows, then tap the board to return. Finish a game, reload, and check **Moves** still lists it.
   - Open **Learn** in the middle of a game, then **Leave**: the game must come back.
   - Press **Review** after a game: wait for the summary, step with the buttons and the arrow keys, press **Next**, and use **Try again** on a mistake with a wrong move and with the right one. Leave while it is still working, and check that nothing is left on the board. No rating may show while a game is being played.
   - **Resign** and check the result, then **Take back** and **Play again**.
4. Check every square can be tapped. `window.FF` is exposed for this. In the browser console:
   `[...Array(80).keys()].filter(s => { const [x, y] = FF.view.screen(s); return FF.view.pick(x, y) !== s })`
   This must print `[]` on both screen sizes and in both the 3D and 2D board views (Menu › Settings › Board), and in both 3D looks (New and Classic), with White at the bottom and again after pressing **Turn**. Also select a pawn and check the board doesn't shift: the message above it must keep its height.
5. Try the special moves with `FF.set(fen)`, for example `FF.set('rnubqkbdnr/pppppppppp/10/10/10/10/PPPPPPPPPP/R4K3R w KQkq - 0 1')` to castle, and `FF.set('9k/2P7/10/10/10/10/10/K9 w - - 0 1')` to promote a pawn. Castling must move the rook too, and promotion must ask which piece.
6. Show the evidence: the console output, and screenshots of the phone and desktop views, including whatever the change affected. If the browser shows an error, the change is not done.
