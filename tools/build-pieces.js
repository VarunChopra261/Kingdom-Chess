// Draws the pictures in src/pieces/, which src/flat.js uses on phones without WebGL 2. Run it after changing a model.
// Start the game first (npm start -- -l 5173), then: node tools/build-pieces.js http://localhost:5173
// Needs Playwright with Chromium.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = new URL('../src/pieces/', import.meta.url); mkdirSync(out, { recursive: true });
const b = await chromium.launch(), p = await b.newPage(); await p.goto(process.argv[2] || 'http://localhost:5173'); await p.waitForFunction(() => window.FF);
const pics = await p.evaluate(async () => {
  const all = {};
  for (let i = 1; i <= 8; i++) for (const n of [i, -i]) {
    const im = new Image(); im.src = FF.view.iconURL(n); await im.decode();
    const c = document.createElement('canvas'); c.width = c.height = 192; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, 192, 192);
    all[(n > 0 ? 'w' : 'b') + i] = c.toDataURL('image/webp', .9).split(',')[1];
  }
  return all;
});
for (const [n, d] of Object.entries(pics)) writeFileSync(new URL(n + '.webp', out), Buffer.from(d, 'base64'));
await b.close(); console.log('src/pieces/ ready');
