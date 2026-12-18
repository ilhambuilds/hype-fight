import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { listOfflineFiles } from '../tools/build-sw.mjs';

const root = new URL('../', import.meta.url);

test('service worker precaches every game file and is up to date', async () => {
  const sw = await readFile(new URL('sw.js', root), 'utf8');
  const files = await listOfflineFiles();
  for (const f of files) {
    await access(new URL(f, root));
    assert.ok(sw.includes(JSON.stringify(f === 'index.html' ? './' : f)), `${f} is precached`);
  }
  for (const must of ['src/main.js', 'assets/music/menu.mp3', 'assets/voice/manifest.json', 'assets/logos/cloud9.svg', 'assets/frames/foxy.webp', 'card.html', 'assets/fonts/PressStart2P.ttf']) {
    assert.ok(files.includes(must), must);
  }
});

test('web app manifest is installable', async () => {
  const m = JSON.parse(await readFile(new URL('manifest.webmanifest', root), 'utf8'));
  assert.equal(m.display, 'fullscreen');
  assert.ok(m.icons.some((i) => i.sizes === '512x512'));
  for (const i of m.icons) await access(new URL(i.src, root));
});
