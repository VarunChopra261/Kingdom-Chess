# Fourfold Chess

A 4D chess game for all ages. The 64 squares of a chessboard are folded into four small 3D boards, floating in a sky that is half day and half night. Pieces move as they do in chess, or jump to the same square on the board next door. That jump is the one big new idea, and a one-minute tutorial teaches it.

Play the computer at three levels, or a friend on the same device. It runs in the browser on phones, tablets and computers, with nothing to install for players.

![Four small boards floating in a sky that is half day and half night](docs/screenshot.png)

## Rules

A normal chessboard's 64 squares become four 4×4 boards: **Day Land, Night Land, Day Sky, Night Sky**. Two directions lie on each board, the third goes from Land to Sky, and the fourth from Day to Night.

1. **Move or jump.** Each turn, move one piece the chess way on its own board, or jump it to the *same square* on the board beside, above or below it.
2. **Capture** by landing on an enemy, whether you move or jump.
3. **Kings can't jump.** Capture the enemy king to win.
4. **No captures for 20 turns each?** The side with more pieces wins. Equal numbers is a draw.

Rooks, bishops, queens, knights and kings move as in chess. Pawns take one step forward, back, left or right, and capture the same way.

## Features

- One-minute tutorial, hints, undo, and markers for risky squares
- Computer opponent at three levels, or two players on one device
- Small game (8 pieces each) or full game (16 each)
- Touch, mouse with drag and drop, or keyboard: arrows, Enter, U for undo, H for hint
- Your game is saved in the browser

## Run it

```sh
npm start     # serves the folder, then open the address it prints
npm test      # rule and computer-player tests
bash scripts/check.sh   # every check CI runs
```

There is no build step. The page needs a web server because it uses JavaScript modules, and it loads three.js and the Fredoka font from the web.

## Code

| Path | What it does |
| --- | --- |
| `src/rules.js` | Board, moves and results, with no drawing code |
| `src/ai.js`, `src/worker.js` | Computer player: alpha-beta search in a web worker |
| `src/scene.js` | 3D boards, pieces, markers and animation (three.js) |
| `src/game.js` | Turns, controls, tutorial and menus |
| `src/sound.js` | Sounds made in code |
| `models/*.sculta` | Source for every piece, island and prop |
| `src/meshes.js` | Generated from the models by `npm run models` |
| `tools/selfplay.js` | Plays the computer against itself to check balance |
| `scripts/check.sh` | Every fast check; CI and the Claude Code stop hook run it |
| `CLAUDE.md`, `.claude/`, `REVIEW.md` | Instructions, safety rules, a stop hook and a verify skill for Claude Code |

The models are sculpted with [Sculta](https://github.com/wrong-nebula/sculta).

## Balance

The king rule came from testing. When kings could jump, most computer-against-computer games had no winner. With kings held to one board, 80 games of each size at search depth 2 gave:

| Game | First player won | Second player won | Draws |
| --- | --- | --- | --- |
| Small | 33 | 32 | 15 |
| Full | 41 | 32 | 7 |

Run `npm run selfplay` to repeat it. Results vary a little because the computer adds some randomness.
