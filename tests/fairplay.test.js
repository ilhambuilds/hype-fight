import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  blockName, createBooth, disqualify, joinQueue, moveInQueue, reportResult, startNextMatch, unblockName,
} from '../src/booth/booth-session.js';
import { normalizeRules } from '../src/booth/rules.js';
import { addHistory, historyToCsv } from '../src/booth/history.js';
import { checkPin, hasPin, setPin, validPin } from '../src/booth/pin.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};

test('champion steps down at the streak limit', () => {
  const rules = normalizeRules({ maxStreak: 2 });
  const b = createBooth();
  for (const n of ['ANA', 'BEN', 'CAT']) joinQueue(b, n);
  startNextMatch(b);
  assert.equal(reportResult(b, 0, { rules }).retired, null);
  startNextMatch(b);
  const r = reportResult(b, 0, { rules });
  assert.equal(r.retired, 'ANA');
  assert.equal(b.champion, null);
  assert.equal(b.streak, 0);
});

test('cooldown stops a player from rejoining straight away', () => {
  const rules = normalizeRules({ cooldownMin: 5 });
  const b = createBooth();
  joinQueue(b, 'ANA');
  joinQueue(b, 'BEN');
  startNextMatch(b);
  reportResult(b, 0, { rules, now: 1000 });
  const res = joinQueue(b, 'BEN', { rules, now: 1000 + 60000 });
  assert.equal(res.ok, false);
  assert.match(res.reason, /4 min/);
  assert.equal(joinQueue(b, 'BEN', { rules, now: 1000 + 5 * 60000 }).ok, true);
});

test('disqualified player loses, is blocked, and can be unblocked', () => {
  const b = createBooth();
  joinQueue(b, 'ANA');
  joinQueue(b, 'BEN');
  startNextMatch(b);
  const r = disqualify(b, 0);
  assert.equal(r.winner, 'BEN');
  assert.equal(r.dq, 'ANA');
  assert.equal(joinQueue(b, 'ANA').ok, false);
  assert.ok(unblockName(b, 'ANA'));
  assert.equal(joinQueue(b, 'ANA').ok, true);
});

test('blocking the champion removes the crown; line order can be changed', () => {
  const b = createBooth();
  b.champion = 'ANA';
  b.streak = 3;
  for (const n of ['BEN', 'CAT', 'DAN']) joinQueue(b, n);
  assert.ok(moveInQueue(b, 'DAN', -1));
  assert.deepEqual(b.queue, ['BEN', 'DAN', 'CAT']);
  assert.equal(moveInQueue(b, 'BEN', -1), false);
  blockName(b, 'ana');
  assert.equal(b.champion, null);
});

test('rules are clamped to safe values', () => {
  assert.deepEqual(normalizeRules({ maxStreak: -3, cooldownMin: 999, blockOnDq: 0 }), { roundSeconds: 35, maxMatchSeconds: 120, maxStreak: 0, cooldownMin: 120, blockOnDq: false, cardBase: '' });
  assert.equal(normalizeRules({ maxStreak: 'x' }).maxStreak, 5);
  assert.equal(normalizeRules({ cardBase: 'https://hype.example/game' }).cardBase, 'https://hype.example/game');
  assert.equal(normalizeRules({ cardBase: 'javascript:alert(1)' }).cardBase, '');
});

test('history keeps every match and exports CSV', () => {
  const h = [];
  addHistory(h, { p1: 'ANA', p2: 'BEN', outcome: 'win', winner: 'ANA', score: '2-1' }, 0);
  addHistory(h, { p1: 'ANA', p2: 'CAT, JR', outcome: 'dq', winner: 'ANA', note: 'button mashing macro' }, 1000);
  assert.equal(h[0].id, 2);
  const csv = historyToCsv(h).split('\n');
  assert.equal(csv.length, 3);
  assert.match(csv[1], /^1,/);
  assert.match(csv[2], /"CAT, JR"/);
});

test('operator PIN is stored as a hash and checked', async () => {
  const s = memory();
  assert.equal(validPin('12'), false);
  assert.equal(hasPin(s), false);
  assert.ok(await setPin('2468', s));
  assert.equal(s.getItem('hypefight.operator.pin.v1').includes('2468'), false);
  assert.equal(await checkPin('2468', s), true);
  assert.equal(await checkPin('0000', s), false);
});
