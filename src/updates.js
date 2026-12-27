// Updating from inside the game: one button that downloads the new version, checks it and installs it.
//   Windows and Linux  electron-updater downloads by itself (apps/desktop/main.cjs); the button restarts into the new version.
//   Mac                the button downloads the .dmg, swaps the app for the new one and reopens it (apps/desktop/mac-update.cjs).
//   Android            the button downloads the .apk and opens Android's own "Update this app?" screen (UpdaterPlugin.java).
// Anywhere else, and after two failures in a row, the button opens the download page instead.
const FILE = { mac: /-mac\.dmg$/, android: /-android\.apk$/ }, AGAIN = 6 * 3600e3;

export function newer(a, b) {
  const [x, y] = [a, b].map(s => String(s).split('.').map(Number)), i = x.findIndex((k, j) => k !== (y[j] ?? 0));
  return i >= 0 && x[i] > (y[i] ?? 0);
}

// What GitHub's newest release offers this device, or null when there is nothing newer to install.
export function offer(release, current, kind) {
  const version = String(release.tag_name).replace(/^v/, ''); if (!newer(version, current)) return null;
  const page = release.html_url; if (!FILE[kind]) return { version, page };
  const file = (release.assets || []).find(a => FILE[kind].test(a.name)); if (!file) return null; // a release can go out without this device's file
  const sha256 = /^sha256:([0-9a-f]{64})$/.exec(file.digest || '')?.[1];
  return { version, page, ...(sha256 && { file: { version, url: file.browser_download_url, sha256 } }) };
}

export function updates(el, moved) {
  const shell = new URLSearchParams(location.search).get('shell'), phone = window.Capacitor?.Plugins?.Updater, desk = window.desktop;
  if (!(window.Capacitor || location.protocol === 'app:')) return;
  const kind = desk && (shell === 'auto' || shell === 'mac') ? shell : phone ? 'android' : 'link';
  let found = null, busy = false, failed = 0, checked = 0;
  const show = text => { const was = el.hidden; el.textContent = text; el.hidden = false; if (was) moved(); };
  const progress = p => { if (busy) show(p.percent >= 100 ? 'Almost done…' : `Downloading ${Math.floor(p.percent)}%`); };
  const broke = e => { console.warn(e); busy = false; show(++failed < 2 ? 'That didn’t work. Try again' : 'Get it from the website'); };

  async function check() {
    if (busy || Date.now() - checked < AGAIN) return; checked = Date.now();
    try {
      const me = await (await fetch('./version.json')).json();
      const r = await fetch(`https://api.github.com/repos/${me.repo}/releases/latest`); if (!r.ok) return;
      const next = offer(await r.json(), me.version, kind); if (!next || busy || next.version === found?.version) return;
      found = next; failed = 0; el.href = found.page; show(`Update to ${found.version}`);
    } catch { checked = 0; /* offline: look again next time the game is opened */ }
  }

  if (kind === 'auto') desk.onUpdate(s => {
    if (s.page) el.href = s.page;
    if (s.state === 'ready') { found = s; busy = false; failed = 0; show('Restart to update'); }
    else if (s.state === 'progress') progress(s);
    else if (s.state === 'failed') { found = s; if (busy) broke(s.error); else show(`Update to ${s.version}`); }
  });
  else {
    if (kind === 'mac') desk.onUpdate(progress);
    if (kind === 'android') phone.addListener('progress', progress);
    check(); document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  }

  el.addEventListener('click', async e => {
    if (kind === 'link' || failed > 1 || (kind !== 'auto' && !found?.file)) return; // the link opens the download page
    e.preventDefault(); if (busy || !found) return;
    busy = true; show(found.state === 'ready' ? 'Restarting…' : 'Downloading 0%');
    try {
      if (kind === 'android') { await phone.install(found.file); busy = false; failed = 0; show(`Install ${found.version}`); } // still here if the player says no
      else if (await desk.install(found.file) === 'by hand') { busy = false; show('Drag the game into Applications'); }
    } catch (err) { broke(err); }
  });
}
