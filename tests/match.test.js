import { test } from 'node:test';
import assert from 'node:assert/strict';

import { FPS, PHASE_FRAMES } from '../src/core/config.js';
import { MOVES, moveTotalFrames } from '../src/core/combat.js';
import { EMPTY_INPUT } from '../src/core/fighter.js';
import {
  createMatch,
  decideMatchWinner,
  decideRoundWinner,
  stepMatch,
  takeEvents,
  timerSeconds,
} from '../src/core/match.js';

function skipIntro(match) {
  while (match.phase === 'intro') stepMatch(match);
}

function runUntil(match, phase, limit = 20000) {
  for (let i = 0; i < limit && match.phase !== phase; i++) stepMatch(match);
  assert.equal(match.phase, phase);
}

test('a match starts with the VS intro, then ROUND 1, and a full 60 second clock', () => {
  const m = createMatch({ p1: 'foxy', p2: 'bolt' });
  const first = takeEvents(m);
  assert.ok(first.some((e) => e.type === 'vsIntro'), 'the VS intro plays first');
  assert.ok(!first.some((e) => e.text === 'ROUND 1'));
  for (let i = 0; i < PHASE_FRAMES.introVs; i++) stepMatch(m);
  assert.ok(takeEvents(m).some((e) => e.type === 'announce' && e.text === 'ROUND 1'));
  assert.equal(timerSeconds(m), 60);
  assert.equal(m.phase, 'intro');
  skipIntro(m);
  assert.equal(m.phase, 'fighting');
  assert.ok(takeEvents(m).some((e) => e.text === 'FIGHT!'));
});

test('fighters ignore input during the intro', () => {
  const m = createMatch({ p1: 'foxy', p2: 'bolt' });
  const startX = m.fighters[0].x;
  for (let i = 0; i < 20; i++) stepMatch(m, [{ ...EMPTY_INPUT, right: true }, EMPTY_INPUT]);
  assert.equal(m.fighters[0].x, startX);
});

test('round winner logic covers KO, time and draws', () => {
  assert.equal(decideRoundWinner({ hp: 40 }, { hp: 0 }), 0);
  assert.equal(decideRoundWinner({ hp: 0 }, { hp: 10 }), 1);
  assert.equal(decideRoundWinner({ hp: 0 }, { hp: 0 }), -1);
  assert.equal(decideRoundWinner({ hp: 55 }, { hp: 30 }), 0);
  assert.equal(decideRoundWinner({ hp: 30 }, { hp: 30 }), -1);
});

test('best of three: first to two round wins takes the match', () => {
  assert.equal(decideMatchWinner([1, 1], 2), null);
  assert.equal(decideMatchWinner([2, 0], 2), 0);
  assert.equal(decideMatchWinner([1, 2], 2), 1);
  assert.equal(decideMatchWinner([2, 2], 2), -1);
});

test('the clock runs out and the healthier fighter wins on time', () => {
  const m = createMatch({ p1: 'foxy', p2: 'mimi' });
  skipIntro(m);
  m.fighters[1].hp = 50;
  takeEvents(m);
  for (let i = 0; i < 60 * FPS; i++) stepMatch(m);
  assert.equal(m.phase, 'roundOver');
  assert.deepEqual(m.wins, [1, 0]);
  assert.equal(m.roundResult.reason, 'time');
  assert.ok(takeEvents(m).some((e) => e.text === 'TIME UP'));
});

test('a punch in range damages, triggers hitstop, and KO ends the round', () => {
  const m = createMatch({ p1: 'foxy', p2: 'foxy' });
  skipIntro(m);
  const [a, b] = m.fighters;
  a.x = 400;
  b.x = 450;
  b.hp = 4;
  takeEvents(m);
  stepMatch(m, [{ ...EMPTY_INPUT, punch: true }, EMPTY_INPUT]);
  for (let i = 0; i < MOVES.punch.startup + 2 && m.phase === 'fighting'; i++) stepMatch(m);
  const events = takeEvents(m);
  assert.ok(events.some((e) => e.type === 'hit' && !e.blocked));
  assert.ok(events.some((e) => e.type === 'shake'), 'KO counts as a heavy hit');
  assert.equal(b.hp, 0);
  assert.equal(b.state, 'ko');
  assert.equal(m.phase, 'roundOver');
  assert.ok(m.hitstop > 0);
  assert.equal(m.wins[0], 1);
});

test('blocked hits do chip damage and do not shake the screen', () => {
  const m = createMatch({ p1: 'foxy', p2: 'foxy' });
  skipIntro(m);
  const [a, b] = m.fighters;
  a.x = 400;
  b.x = 450;
  takeEvents(m);
  const block = { ...EMPTY_INPUT, block: true };
  stepMatch(m, [{ ...EMPTY_INPUT, kick: true }, block]);
  for (let i = 0; i < moveTotalFrames(MOVES.kick) + 15; i++) stepMatch(m, [EMPTY_INPUT, block]);
  const events = takeEvents(m);
  const hit = events.find((e) => e.type === 'hit');
  assert.ok(hit && hit.blocked);
  assert.ok(b.hp < 100 && b.hp >= 97);
  assert.equal(events.some((e) => e.type === 'shake'), false);
});

test('winning two rounds ends the match, then it reaches done', () => {
  const m = createMatch({ p1: 'bruno', p2: 'noct' });
  for (let round = 0; round < 2; round++) {
    skipIntro(m);
    m.fighters[1].hp = 0; // force a KO for P1
    stepMatch(m);
    assert.equal(m.phase, 'roundOver');
    runUntil(m, round === 0 ? 'intro' : 'matchOver');
  }
  assert.equal(m.winner, 0);
  assert.equal(m.round, 2);
  assert.ok(takeEvents(m).some((e) => e.type === 'matchEnd' && e.winner === 0));
  for (let i = 0; i < PHASE_FRAMES.matchOver; i++) stepMatch(m);
  assert.equal(m.phase, 'done');
});

test('new rounds reset HP, position and the clock', () => {
  const m = createMatch({ p1: 'foxy', p2: 'bolt' });
  skipIntro(m);
  m.fighters[0].hp = 20;
  m.fighters[1].hp = 0;
  runUntil(m, 'intro');
  assert.equal(m.round, 2);
  assert.equal(m.fighters[0].hp, 100);
  assert.equal(m.fighters[1].hp, 100);
  assert.equal(timerSeconds(m), 60);
  assert.ok(m.fighters[0].x < m.fighters[1].x);
});
