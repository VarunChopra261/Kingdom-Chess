# Fourfold Chess

Test command: `npm test`. Full check, the same one CI runs: `bash scripts/check.sh`.

- `src/meshes.js` is generated. Change the `models/*.sculta` file, then run `npm run models`, because hand edits are lost on the next build.
- After any change to `src/rules.js` or `src/ai.js`, run `npm run selfplay` and compare with the table in README.md. Kings can't jump because, when they could, most games ended in a draw.
- There is no bundler: the browser loads `src/*.js` as plain modules, and three.js comes from a CDN pinned in the import map in `index.html`. Keep that version and `three` in any test tooling the same.
- Players are often on phones, so a change to `src/scene.js` or the layout must keep every square tappable. The verify skill has the check.
- Never merge pull requests. The owner merges, because nothing else reviews changes to `main`.
