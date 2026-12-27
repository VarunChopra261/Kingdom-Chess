// Updates the Mac app. macOS only lets electron-updater update apps signed with a paid Apple account, so this does it:
// download the .dmg, check it against the SHA-256 GitHub publishes, then let mac-update.sh swap the app while it is closed.
const { app, net, shell } = require('electron');
const fs = require('node:fs'), path = require('node:path'), { createHash } = require('node:crypto'), { spawn } = require('node:child_process');

module.exports = async function install({ url, sha256 }, progress) {
  if (!/^https:\/\/github\.com\/VarunChopra261\/Kingdom-Chess\/releases\/download\//i.test(url)) throw new Error('Not one of our releases');
  const dmg = path.join(app.getPath('temp'), 'kingdom-chess-update.dmg');
  const res = await net.fetch(url); if (!res.ok) throw new Error('Download failed: ' + res.status);
  const total = +res.headers.get('content-length') || 0, hash = createHash('sha256'), out = await fs.promises.open(dmg, 'w');
  let got = 0, shown = -1;
  try {
    for await (const part of res.body) {
      hash.update(part); await out.writeFile(part); got += part.length;
      const percent = total ? Math.floor(got / total * 100) : 0; if (percent !== shown) progress(shown = percent);
    }
  } finally { await out.close(); }
  if (hash.digest('hex') !== sha256) { fs.rmSync(dmg, { force: true }); throw new Error('The download was damaged'); }

  // macOS runs an app that was never moved out of Downloads from a hidden read-only copy, which can't be swapped.
  const bundle = path.resolve(app.getPath('exe'), '../../..'), home = path.dirname(bundle);
  let swappable = bundle.endsWith('.app') && !bundle.includes('/AppTranslocation/');
  try { fs.accessSync(home, fs.constants.W_OK); } catch { swappable = false; }
  if (!swappable) { await shell.openPath(dmg); return 'by hand'; }
  // Passed as text, because a script inside the packaged app isn't a real file that bash could open.
  spawn('/bin/bash', ['-c', fs.readFileSync(path.join(__dirname, 'mac-update.sh'), 'utf8'), 'mac-update', dmg, bundle, String(process.pid)], { detached: true, stdio: 'ignore' }).unref();
  app.quit();
};
