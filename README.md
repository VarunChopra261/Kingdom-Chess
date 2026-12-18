# Fourfold Chess

A 4D chess game for all ages. The 64 squares of a chessboard are folded into four small 3D boards, floating in a sky that is half day and half night. Pieces move as they do in chess, or jump to the same square on the board next door. That jump is the one big new idea, and a one-minute tutorial teaches it.

Play the computer at three levels, or a friend on the same device. It runs in the browser on phones, tablets and computers, with nothing to install for players.

![Four small boards floating in a sky that is half day and half night](docs/screenshot.png)

## Download

Get the newest version from the [Releases page](../../releases/latest).

| Device | File | First launch |
| --- | --- | --- |
| Windows 10 or 11 | `…-windows-setup.exe` | If Windows says it protected your PC, choose **More info**, then **Run anyway**. |
| Mac | `…-mac.dmg` | Drag the app to Applications. If the Mac won't open it, go to **System Settings › Privacy & Security** and choose **Open Anyway**. |
| Linux | `.AppImage` or `.deb` | Make the AppImage executable and run it, or install the `.deb`. |
| Android 6 or newer | `…-android.apk` | Open the file and allow your browser to install apps when asked. |

The warnings appear because the apps aren't signed by Microsoft or Apple, which needs paid developer accounts. Windows and Linux apps update themselves. On a Mac or Android, the game shows a **Get version …** button when a newer one is out, which works once this repository is public. iPhone isn't supported yet, because installing apps there needs a paid Apple developer account.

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
npm run desktop        # run the desktop app
npm run dist:desktop   # build installers for this computer into dist/
npm run android        # copy the game into the Android project, then open android/ in Android Studio
bash scripts/check.sh   # every check CI runs
```

The web game has no build step. It needs a web server because it uses JavaScript modules.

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
| `apps/desktop/main.cjs` | Desktop app (Electron); installer settings are under `build` in `package.json` |
| `android/` | Android app (Capacitor) |
| `tools/build-www.js` | Copies the game into `www/` for both apps |
| `vendor/` | three.js and the Fredoka font, bundled so the apps work offline |
| `.github/workflows/release.yml` | Builds every installer and publishes a release on each change to the game |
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
