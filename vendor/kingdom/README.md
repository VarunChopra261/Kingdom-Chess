# Kingdom Engine

A chess engine made for this board, with the Unicorn and the Dragon and shuffled starts included. It is written in [Blood](https://github.com/anomalyco/blood) and compiled to WebAssembly. In the game it is a separate opponent, marked as a preview: **Menu › Engine › Kingdom Engine**.

- File: `kingdom.wasm`, version 1.2, built with Blood 0.0.25 from the owner's private repository `kingdom-chess-engine`. Its README says how to build it.
- How it plays: an alpha-beta search guided by a small neural network, which learned only from games the engine played against itself. It contains no code or data from Fairy-Stockfish.
- It needs a browser with WebAssembly SIMD (Chrome 91, Firefox 89, Safari 16.4 or later). It doesn't need shared memory, so unlike Fairy-Stockfish it also runs on a plain web page.
- It opens no files and no connections: the only thing it asks of the page is the time.

## Strength

Measured on 30 December 2026 with version 1.1, which plays the same at full strength, in Chromium, on the game's own page and through `src/engine.js` and `src/kingdom.js`, against Fairy-Stockfish at Max: 2 seconds a move for each, every opening played twice with the colours swapped. The Kingdom Engine won 28, drew 1 and lost 9, which is 191 ± 110 Elo better. At a tenth of a second a move it won 77, drew 4 and lost 9. That is a result between two programs on one computer. It isn't a rating against people, and it has not been measured on a phone.

## Levels

The engine can hold itself back to a rating from 250 to 2800. It looks at fewer positions, misjudges moves by a random amount, and at the easiest levels sometimes plays any safe-looking move. The limits count positions and not time, so a level is as strong on a slow phone, as long as it can finish within the time the game gives it.

Each rating was set by matches, on 30 December 2026, to play about as well as the Standard level with the same number. From 250 to 1400 each scored between 45% and 55% over 240 games. From 1600 to 2800 the settings come from 386 games at the thinking time the game uses, and could be 60 to 95 Elo off. Each level also beat the one below it. The numbers haven't been compared with people. The engine's own README has the settings and the results.

## What it exports

`src/kingdom-worker.js` uses all of these except `kingdom_count`, which the tests use. Text is UTF-8 in memory from `blood_alloc`, given as an address and a length.

| Function | What it does |
| --- | --- |
| `kingdom_open(megabytes)` | Starts an engine with that much memory for positions it has seen. Returns a handle, or 0 |
| `kingdom_clear(handle)` | Forgets the last game |
| `kingdom_best(handle, text, length, ms, elo, out, size)` | Takes a UCI `position` command, thinks for at most `ms` milliseconds at the rating `elo`, or at full strength when it is 0, writes `move score depth positions` to `out` and returns its length, or 0 when the position is wrong or has no legal move |
| `kingdom_count(handle, text, length, depth)` | Counts move sequences, to check its rules against the game's |

To update: build the new module, replace `kingdom.wasm`, update this page and run `npm test`.
