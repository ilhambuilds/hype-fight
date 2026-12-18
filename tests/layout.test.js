import { test } from 'node:test';
import assert from 'node:assert/strict';

import { STAGE } from '../src/core/config.js';
import { computeStageLayout, portraitCameraTarget } from '../src/game/layout.js';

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

test('tall portrait phone gets a camera viewport and a real control deck', () => {
  const L = computeStageLayout({ width: 360, height: 806, touch: true });
  assert.equal(L.portrait, true);
  assert.ok(Math.abs(L.w - 360) < 0.01, 'HUD and camera viewport use the full phone width');
  assert.equal(L.strip, 330);
  assert.equal(L.controlsTop, 476);
  assert.equal(L.viewportH, 446, 'middle height belongs to the fight camera, not blank space');
});

test('portrait camera zooms in at round start and keeps both fighters framed', () => {
  const L = computeStageLayout({ width: 360, height: 806, touch: true });
  const start = portraitCameraTarget(L, [{ x: 330 }, { x: 630 }]);
  assert.equal(start.zoom, 1.7);
  assert.ok(start.fighterScale > L.scale * 1.69, 'fighters render about 70% larger than the old full-stage scale');
  assert.equal(start.floorScreenY, L.controlsTop - 6, 'floor rests just above the control deck');
  assert.ok(start.arenaTopScreenY >= L.y + 96, 'arena top stays below the HUD plate');
  assert.ok(start.cx - start.visibleWidth / 2 <= 330 && start.cx + start.visibleWidth / 2 >= 630);
});

test('portrait camera zooms out instead of cropping separated fighters', () => {
  const L = computeStageLayout({ width: 360, height: 806, touch: true });
  const wide = portraitCameraTarget(L, [{ x: 72 }, { x: 888 }]);
  assert.equal(wide.zoom, 1);
  assert.equal(wide.visibleWidth, STAGE.width);
  const mid = portraitCameraTarget(L, [{ x: 230 }, { x: 730 }]);
  assert.ok(mid.zoom > 1 && mid.zoom < 1.7);
  assert.ok(mid.cx - mid.visibleWidth / 2 <= 230 && mid.cx + mid.visibleWidth / 2 >= 730);
});

test('landscape touch strip stays compact', () => {
  const L = computeStageLayout({ width: 844, height: 390, touch: true });
  assert.equal(L.portrait, false);
  assert.equal(L.strip, 104);
  assert.equal(L.hintHeight, 0);
});
