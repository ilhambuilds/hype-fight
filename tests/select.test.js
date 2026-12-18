import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createRng } from '../src/core/rng.js';
import {
  GRID_ORDER,
  createSelectState,
  hoveredId,
  isReady,
  lockIn,
  moveCursor,
  unlock,
} from '../src/game/select-state.js';

test('P1 starts on FOXY', () => {
  const s = createSelectState('cpu');
  assert.equal(hoveredId(s, 0), 'foxy');
});

test('cursor wraps around the 3 x 2 grid', () => {
  const s = createSelectState('versus');
  s.cursors[0] = 0;
  moveCursor(s, 0, -1, 0);
  assert.equal(s.cursors[0], 2);
  moveCursor(s, 0, 0, 1);
  assert.equal(s.cursors[0], 5);
  moveCursor(s, 0, 0, 1);
  assert.equal(s.cursors[0], 2);
});

test('vs CPU: locking P1 makes the CPU pick a different fighter', () => {
  for (let seed = 1; seed < 30; seed++) {
    const s = createSelectState('cpu');
    lockIn(s, 0, createRng(seed));
    assert.ok(isReady(s));
    assert.equal(s.picks[0], 'foxy');
    assert.notEqual(s.picks[1], 'foxy');
    assert.ok(GRID_ORDER.includes(s.picks[1]));
  }
});

test('vs CPU: the player cannot steer the CPU cursor', () => {
  const s = createSelectState('cpu');
  assert.equal(moveCursor(s, 1, 1, 0), false);
});

test('2 players: both must lock in, and can unlock again', () => {
  const s = createSelectState('versus');
  lockIn(s, 0);
  assert.equal(isReady(s), false);
  assert.equal(moveCursor(s, 0, 1, 0), false, 'locked cursor stays put');
  lockIn(s, 1);
  assert.equal(isReady(s), true);
  unlock(s, 1);
  assert.equal(isReady(s), false);
  assert.equal(s.picks[1], null);
});

test('RANDOM resolves to a real fighter', () => {
  const s = createSelectState('versus');
  s.cursors[0] = GRID_ORDER.indexOf('random');
  lockIn(s, 0, createRng(3));
  assert.notEqual(s.picks[0], 'random');
  assert.ok(GRID_ORDER.includes(s.picks[0]));
});

test('rematch keeps the previous picks highlighted', () => {
  const s = createSelectState('versus', ['noct', 'bruno']);
  assert.equal(hoveredId(s, 0), 'noct');
  assert.equal(hoveredId(s, 1), 'bruno');
});
