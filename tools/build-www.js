// Copies the game into www/ for the desktop and Android apps, and writes www/version.json.
// node tools/build-www.js
import { fileURLToPath } from 'node:url';
import { cpSync, rmSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
const root = fileURLToPath(new URL('../', import.meta.url)), www = root + 'www/', pkg = JSON.parse(readFileSync(root + 'package.json'));
rmSync(www, { recursive: true, force: true }); mkdirSync(www);
for (const p of ['index.html', 'src', 'vendor']) cpSync(root + p, www + p, { recursive: true });
const repo = pkg.repository.url.replace(/^.*github\.com\//, '').replace(/\.git$/, '');
writeFileSync(www + 'version.json', JSON.stringify({ version: pkg.version, repo }) + '\n');
console.log('www/ ready, version', pkg.version);
