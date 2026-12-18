// QR codes are checked by decoding them with jsQR (Apache-2.0, test-only copy in tools/vendor).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { encodeQr } from '../src/ui/qr.js';

const jsQR = createRequire(import.meta.url)('../tools/vendor/jsQR.cjs');

function decode(qr, px = 4) {
  const n = (qr.size + 8) * px;
  const img = new Uint8ClampedArray(n * n * 4).fill(255);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (qr.get(Math.floor(x / px) - 4, Math.floor(y / px) - 4)) {
        const i = (y * n + x) * 4;
        img[i] = img[i + 1] = img[i + 2] = 0;
      }
    }
  }
  return jsQR(img, n, n)?.data ?? null;
}

const samples = [
  'HELLO',
  'http://192.168.137.1:3000/play.html?room=K7QF',
  `https://3000-example.proxy.onbash.tv/card.html#${'x'.repeat(180)}`,
  'HYPE FIGHT CARD\nANA · FOXY\nWIN 2-1 · ACC 64%\nHITS 23/36 · DMG 186',
  'Ünïcödé ✓ 日本',
  'y'.repeat(600),
];

for (const text of samples) {
  test(`QR round trip: ${text.slice(0, 30).replace(/\n/g, ' ')}… (${text.length} chars)`, () => {
    for (const level of ['L', 'M', 'Q']) {
      const qr = encodeQr(text, level);
      assert.equal(decode(qr), text, `level ${level}, version ${qr.version}`);
    }
  });
}
