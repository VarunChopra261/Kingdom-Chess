<h1><picture><source media="(prefers-color-scheme: dark)" srcset="assets/logo/logo-on-dark.svg"><img src="assets/logo/logo.svg" width="380" alt="Kingdom Chess"></picture></h1>

Chess on a wider board, with two new pieces: the **Unicorn** and the **Dragon**. Every normal chess rule stays, so anyone who knows chess can play at once, and newcomers learn from a one-minute tutorial, a picture guide to every piece, and hints.

Play the computer at 15 levels, from 250 Elo to full strength, with a choice of two engines, or a friend on the same device. It runs in the browser, and as apps for Windows, Mac, Linux and Android.

![A 3D chessboard, 10 squares across, floating on an island in a blue sky](docs/screenshot.png)

### Watch it in action

[![A 112-second video of Kingdom Chess: the Unicorn and Dragon, the lessons, the computer’s rating slider, the Kingdom Engine, arrows and premoves, hints and the move list, the New and Classic 3D looks, the 2D board, the themes, updating inside the game, a checkmate, and Game Review](docs/gameplay-poster.jpg)](docs/gameplay.mp4)

A 112-second tour, narrated and captioned: the new pieces, the lessons, the computer’s rating slider, the Kingdom Engine, arrows and premoves, hints and the move list, both 3D looks and the 2D board, the five themes, updating inside the game, a checkmate with the Dragon, and Game Review. The narration and music were made with [ElevenLabs](https://elevenlabs.io).

## What's new

### Game Review

[![A 36-second video of Game Review: a checkmate, pressing Review, the accuracy scores and the count of each rating, going through the big moments, and finding a better move with Try again](docs/game-review-poster.jpg)](docs/game-review.mp4)

When a game ends, look back at it to see what went well and what to do better. New in version 1.0.49.

- **To open it:** press **Review** when the game ends, or later under **Menu › Moves**.
- **What it shows:** who was ahead at every point, how accurate each side was, and a rating for every move, from Brilliant to Blunder, with the reason.
- **Next** jumps to the next big moment, and an arrow shows the better move.
- **Try again** lets you go back to a mistake and find the better move yourself.

It never rates moves while you're still playing.

### The Kingdom Engine

[![A 36-second video of the Kingdom Engine: a game against it, choosing it and its level in the menu, its test match result, and switching back to the Standard engine](docs/kingdom-engine-poster.jpg)](docs/kingdom-engine.mp4)

A second opponent, made for this board, is in the game since version 1.0.47. It's an early preview, so the Standard engine stays the default.

- **To play it:** open the menu, choose **Kingdom Engine** under **Engine**, set the rating and press **Play**. You can switch back for any new game.
- **How strong it is:** at Max it won 28, drew 1 and lost 9 against the Standard engine at Max, with 2 seconds a move on one computer. Below Max, each level plays about as well as the Standard level with the same number.
- **How it works and how it was tested:** see [vendor/kingdom](vendor/kingdom/README.md).

## Download

Get the newest version from the [Releases page](../../releases/latest).

| Device | File | First launch |
| --- | --- | --- |
| Windows 10 or 11 | `kingdom-chess-…-windows-setup.exe` | If Windows says it protected your PC, choose **More info**, then **Run anyway**. |
| Mac | `kingdom-chess-…-mac.dmg` | Drag the app to Applications. If the Mac won't open it, go to **System Settings › Privacy & Security** and choose **Open Anyway**. |
| Linux | `.AppImage` or `.deb` | Make the AppImage executable and run it, or install the `.deb`. |
| Android 6 or newer | `kingdom-chess-…-android.apk` | Open the file and allow your browser to install apps when asked. |

The warnings appear because the apps aren't signed by Microsoft or Apple, which needs paid developer accounts.

When a new version is out, the game shows a button and updates without leaving the app; your game and settings stay.

- **Windows and Linux** download it in the background. Press **Restart to update**, or just close the game (the `.deb` asks for your password, so it only updates from the button).
- **Mac:** press **Update to …**. The game downloads the new version, closes and opens again.
- **Android:** tap **Update to …**, then **Update** on the screen Android shows. The first time, Android also asks you to allow Kingdom Chess to install updates.

iPhone isn't supported yet, because installing apps there needs a paid Apple developer account.

## Rules

It's chess on a board 10 squares across and 8 deep, so each side has 20 pieces. White moves first, and you win by checkmate.

| Piece | Moves |
| --- | --- |
| King, Queen, Rook, Bishop, Knight, Pawn | As in normal chess |
| **Unicorn** | Slides diagonally like a bishop, or jumps like a knight. Look for the pink mane and gold horn. |
| **Dragon** | Slides straight like a rook, or jumps like a knight. Look for the green wings on a castle tower. |

The classic back row is R N U B Q K B D N R. All the usual rules apply:

- **Castling:** the king moves three squares toward the rook, and the rook jumps to its other side.
- **Promotion:** a pawn that reaches the far side can become a Queen, Dragon, Unicorn, Rook, Bishop or Knight.
- **En passant** works as in normal chess.
- **Draws:** stalemate, three repetitions of a position, 50 moves each without a capture or pawn move, or too few pieces to checkmate.

**Shuffle** mixes up the back row for variety. Both sides get the same order, the rooks and king stay put, and the bishops always stand on different colours.

The board and the two extra pieces come from Capablanca chess, a variant from the 1920s, where they're called the archbishop and the chancellor.

## Features

- Tap a piece to see its name, how it moves and every square it can reach, with risky squares in orange
- A 3D board, or a flat 2D board like most chess sites: tap **2D** or **3D** next to the message to switch
- Two looks for the 3D pieces and board, New and Classic, in **Menu › Settings**
- Soft wooden piece sounds, with a volume slider and a switch for each kind, and one tap in the menu to turn all sound off
- Five colour themes: Meadow, Wood, Ocean, Night and Candy
- One-minute tutorial, hints and undo
- Fits phones, tablets, foldables, split screen and computers, upright or sideways
- Play as White, Black or a surprise, and turn the board whenever you like
- Every game’s moves in chess notation, in **Menu › Moves**: tap one to look back, or copy them all. It lists the game you’re playing, or the last one you finished
- The pieces each side has captured, and who is ahead
- Your wins, draws and losses against each level
- Resign, or agree a draw with a friend, and copy the moves in the format other chess programs read
- Computer opponent with a rating slider: 15 levels from 250 to 2800 Elo, then Max. Or two players on one device. From 1600 up you play [Fairy-Stockfish](https://github.com/fairy-stockfish/Fairy-Stockfish), a strong open-source engine. The ratings are approximate: they come from matches between the levels and from Fairy-Stockfish’s own scale, not from games against people
- A second engine to switch to, the **Kingdom Engine** (preview): made for this board, with the same 15 levels. Each plays about as well as the standard level with the same number, except Max, where it beat Fairy-Stockfish in test matches. Pick it under **Menu › Engine**
- Chess clocks like the big chess sites: Bullet (1 min, 2 | 1), Blitz (3 min, 3 | 2, 5 min), Rapid (10 min, 15 | 10) and Classical (30 min, 30 | 20). The number after the bar is the seconds added after each move. Run out of time and you lose, unless your opponent has only a king left, which is a draw
- Premoves: while the computer is thinking, line up as many moves as you like. Each plays as soon as the computer has moved, if it's still legal; if one isn't, the rest are cancelled. Drag a piece onto one of your own to take back there if it's captured. Tap an empty square, right-click or press Escape to cancel them
- Arrows and marked squares to plan with, on your turn or the computer's: press **Draw** and drag or tap, or use the right mouse button. Undo takes away the last one. A left click, or a tap once Draw is off, clears them all, and so does your next move
- Game Review: once a game has ended, press Review to go back through it. It shows a graph of who was ahead, an accuracy score for each side and a rating for every move, from Brilliant to Blunder, with a sentence that explains it and an arrow for the better move. Try again lets you look for that move yourself. The engine you played against does the review, and the Kingdom Engine reviews games between two friends
- Touch, mouse with drag and drop, or keyboard: arrows, Enter, U for undo, H for hint, F to turn the board, [ and ] to step through the moves
- Your game is saved, so you can close it and come back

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

Fairy-Stockfish needs shared memory, which browsers allow only on pages sent with two headers (`Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`). The desktop app, the Android app and `npm start` (through `serve.json`) send them. Anywhere else, the built-in engine plays and the slider ends at 1600, and the menu says so. The Kingdom Engine doesn't need them. It needs WebAssembly SIMD, which browsers have had since 2021 (Safari since 2023); where it can't start, the standard engine takes over at the same level, or at 1600 where that is the most it can do, and the game says so.

## Code

| Path | What it does |
| --- | --- |
| `src/rules.js` | Chess rules for any board size, with no drawing code |
| `src/ai.js`, `src/worker.js` | Built-in computer player: alpha-beta search in a web worker. It plays the levels up to 1400, and 1600 when Fairy-Stockfish can't run |
| `src/levels.js` | The computer's levels: their ratings and engine settings |
| `src/engine.js` | Talks to Fairy-Stockfish in `vendor/fsf/` over UCI, the text protocol chess engines use |
| `src/kingdom.js`, `src/kingdom-worker.js` | Run the Kingdom Engine in `vendor/kingdom/` in its own web worker |
| `src/review.js` | Game Review: looks over a finished game with an engine |
| `src/ratings.js` | The rules that rate a move, from Brilliant to Blunder, and the accuracy score |
| `src/remarks.js` | The sentence about each move |
| `src/badges.js` | The review's badges, drawn as SVG |
| `src/scene.js` | Board, pieces, markers and animation in 3D and 2D (three.js). |
| `src/flat.js` | A plain 2D board for devices that can't run the 3D one |
| `src/pieces2d.js` | The flat pieces of the 2D board, drawn as SVG |
| `src/themes.js` | Colour themes |
| `src/game.js` | Turns, controls, tutorial and menus |
| `src/sound.js` | Plays the sounds in `src/sounds/`, with simple tones made in code if one can't load |
| `src/sounds/` | Sounds generated with ElevenLabs: soft wooden moves, captures and castling, and quiet piano notes for check, promotion and results, with a melodic chime for a win |
| `models/pieces.js` | Source for the pieces, sculpted with `tools/sculpt.js` |
| `models/classic/` | Source for the Classic pieces |
| `models/*.sculta` | Source for the island and the scenery |
| `src/meshes.js` | Generated from the models by `npm run models` |
| `tools/selfplay.js` | Plays the computer against itself to check that games finish fairly |
| `index.html` | The page: layout, menus and styles |
| `apps/desktop/main.cjs` | Desktop app (Electron); installer settings are under `build` in `package.json` |
| `android/` | Android app (Capacitor) |
| `assets/logo/` | The logo: full, stacked, symbol, dark-background and one-colour versions, and the app icon |
| `tools/make-logo.py` | Draws the logo, the app icons and the Android launch screen |
| `tools/build-www.js` | Copies the game into `www/` for both apps |
| `vendor/` | three.js, the Fredoka font, Fairy-Stockfish and the Kingdom Engine, bundled so the apps work offline |
| `.github/workflows/release.yml` | Builds every installer and publishes a release on each change to the game |
| `scripts/check.sh` | Every fast check; CI and the Claude Code stop hook run it |
| `CLAUDE.md`, `.claude/`, `REVIEW.md` | Instructions, safety rules, a stop hook and a verify skill for Claude Code |

The Classic pieces, the island and the scenery are sculpted with [Sculta](https://github.com/wrong-nebula/sculta).

## Testing

`npm test` checks the move generator against published perft counts, which count every possible sequence of moves a few turns deep. It matches ordinary chess on five standard test positions, and Capablanca chess from the starting position. That covers castling, en passant, promotion and pins.

`npm test` also runs Fairy-Stockfish on random positions and checks that it counts the same moves as the game's own rules, so the engine and the game always agree on what is legal. The Kingdom Engine gets the same check, plays whole games at every level, and must keep to its time.

`npm run selfplay` plays the computer against itself to check that games finish and that neither colour wins far more often.

## Licences

Fairy-Stockfish is free software under the GNU General Public License version 3. Its files, licence, authors and source links are in `vendor/fsf/`. Anyone who shares an app with the engine inside must also share its licence and a way to get its source code.

The Kingdom Engine in `vendor/kingdom/` is the owner's own work and shares no code or data with Fairy-Stockfish.
