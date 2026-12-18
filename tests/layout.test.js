import { test } from 'node:test';
import assert from 'node:assert/strict';

import { STAGE } from '../src/core/config.js';
import { computeStageLayout } from '../src/game/layout.js';

const views = [
  { width: 1440, height: 900, touch: false },
  { width: 1280, height: 720, touch: false },
  { width: 844, height: 390, touch: true },
  { width: 390, height: 844, touch: true },
  { width: 768, height: 1024, touch: true },
  { width: 667, height: 375, touch: true, insets: { top: 0, right: 44, bottom: 21, left: 44 } },
];

for (const v of views) {
  test(`stage fits ${v.width}x${v.height}${v.touch ? ' (touch)' : ''}`, () => {
    const L = computeStageLayout(v);
    const ins = v.insets || { top: 0, right: 0, bottom: 0, left: 0 };
    assert.ok(L.x >= ins.left - 0.01, 'left edge visible');
    assert.ok(L.x + L.w <= v.width - ins.right + 0.01, 'right edge visible');
    assert.ok(L.y >= ins.top - 0.01, 'top edge visible');
    const floorOnScreen = L.y + STAGE.floorY * L.scale;
    if (v.touch) assert.ok(floorOnScreen <= L.controlsTop + 0.01, 'fighters stay above touch controls');
    else assert.ok(L.y + L.h <= v.height + 0.01, 'whole stage visible');
  });
}

test('portrait reserves room for the compact rotate hint', () => {
  const L = computeStageLayout({ width: 390, height: 844, touch: true });
  assert.equal(L.portrait, true);
  assert.equal(L.hintHeight, 30);
  assert.ok(L.y >= 30);
  assert.ok(L.y <= 36, 'arena is anchored under the hint instead of floating mid-screen');
});

test('tall portrait phone gets a full-width arena and a tall control deck', () => {
  const L = computeStageLayout({ width: 360, height: 806, touch: true });
  assert.equal(L.portrait, true);
  assert.ok(Math.abs(L.w - 360) < 0.01, 'whole stage uses the full phone width');
  assert.ok(L.strip > 300 && L.strip <= 380, `control strip is ${L.strip}`);
  assert.ok(L.controlsTop - (L.y + L.h) >= 120, 'spare height stays clean above the control deck');
  assert.ok(L.y + STAGE.floorY * L.scale <= L.controlsTop, 'fighters stay above controls');
});

test('landscape touch strip stays compact', () => {
  const L = computeStageLayout({ width: 844, height: 390, touch: true });
  assert.equal(L.portrait, false);
  assert.equal(L.strip, 104);
  assert.equal(L.hintHeight, 0);
});
