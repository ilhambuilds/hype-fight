import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AttractCycle } from '../src/game/attract.js';

const T = { IDLE_MS: 100, DEMO_MS: 500, BOARD_MS: 50 };
const st = (o = {}) => ({ screen: 'title', modal: false, demoDone: false, hasBoard: true, ...o });

test('idle title starts the demo, then leaderboard, then title', () => {
  const a = new AttractCycle(T);
  a.activity(0);
  assert.equal(a.tick(99, st()), null);
  assert.equal(a.tick(100, st()), 'demo');
  assert.equal(a.tick(200, st({ screen: 'fight' })), null);
  assert.equal(a.tick(300, st({ screen: 'fight', demoDone: true })), 'board');
  assert.equal(a.tick(349, st({ screen: 'leaderboard' })), null);
  assert.equal(a.tick(350, st({ screen: 'leaderboard' })), 'title');
  assert.equal(a.tick(449, st()), null, 'idle timer restarts');
  assert.equal(a.tick(450, st()), 'demo');
});

test('demo has a time limit and skips an empty leaderboard', () => {
  const a = new AttractCycle(T);
  a.tick(100, st());
  assert.equal(a.tick(600, st({ screen: 'fight', hasBoard: false })), 'title');
});

test('any input stops the loop; menus and open dialogs never start it', () => {
  const a = new AttractCycle(T);
  a.tick(100, st());
  assert.equal(a.activity(150), true);
  assert.equal(a.running, false);
  assert.equal(a.tick(1000, st({ screen: 'select' })), null);
  assert.equal(a.tick(1000, st({ modal: true })), null);
});
