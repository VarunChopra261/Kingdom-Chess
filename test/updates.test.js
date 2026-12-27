// Checks when the game offers an update, and that it only offers a file it can verify.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newer, offer } from '../src/updates.js';

test('newer compares version numbers, not text', () => {
  assert.ok(newer('1.0.10', '1.0.9')); assert.ok(newer('1.1.0', '1.0.99')); assert.ok(newer('2.0.0', '1.9.9'));
  assert.ok(!newer('1.0.9', '1.0.10')); assert.ok(!newer('1.0.33', '1.0.33')); assert.ok(!newer('1.0.99', '1.1.0'));
});

const sha = 'a'.repeat(64), asset = (name, digest = 'sha256:' + sha) => ({ name, digest, browser_download_url: 'https://github.com/x/' + name });
const release = { tag_name: 'v1.0.34', html_url: 'https://github.com/x', assets: [asset('kingdom-chess-1.0.34-mac.dmg'), asset('kingdom-chess-1.0.34-mac.dmg.blockmap'), asset('kingdom-chess-1.0.34-android.apk')] };
test('each device is offered its own file', () => {
  assert.equal(offer(release, '1.0.34', 'mac'), null);
  assert.deepEqual(offer(release, '1.0.33', 'mac').file, { version: '1.0.34', url: 'https://github.com/x/kingdom-chess-1.0.34-mac.dmg', sha256: sha });
  assert.match(offer(release, '1.0.33', 'android').file.url, /android\.apk$/);
  assert.equal(offer({ ...release, assets: [] }, '1.0.33', 'android'), null, 'a release without an Android file');
  assert.equal(offer({ ...release, assets: [asset('a-android.apk', null)] }, '1.0.33', 'android').file, undefined, 'no checksum: only the download page');
  assert.deepEqual(offer(release, '1.0.33', 'link'), { version: '1.0.34', page: 'https://github.com/x' });
});
