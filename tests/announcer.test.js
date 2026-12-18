import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch } from '../src/core/match.js';
import { ANNOUNCER_LINES, linesForMatchEvent, linesForBoothResult, linesForBoothStart } from '../src/audio/announcer-lines.js';

test('VS intro says both names joined by versus', () => {
  assert.deepEqual(linesForMatchEvent({ type: 'vsIntro', fighters: ['foxy', 'bruno'] }), ['name_foxy', 'versus', 'name_bruno']);
});

test('round, fight and end-of-round calls', () => {
  const say = (text, m) => linesForMatchEvent({ type: 'announce', text }, m);
  assert.deepEqual(say('ROUND 1'), ['round_1']);
  assert.deepEqual(say('ROUND 2'), ['round_2']);
  assert.deepEqual(say('FINAL ROUND'), ['round_final']);
  assert.deepEqual(say('FIGHT!'), ['fight']);
  assert.deepEqual(say('DOUBLE K.O.'), ['double_ko']);
  assert.deepEqual(say('TIME UP'), ['time_up']);
  assert.deepEqual(say('DRAW GAME'), ['draw']);
  assert.deepEqual(say('K.O.', { roundResult: { perfect: true } }), ['ko', 'perfect']);
});

test('winner call uses the winning fighter name', () => {
  const m = createMatch({ p1: 'foxy', p2: 'bruno' });
  m.winner = 1;
  assert.deepEqual(linesForMatchEvent({ type: 'announce', text: 'BRUNO WINS' }, m), ['name_bruno', 'wins']);
  m.winner = 0;
  assert.deepEqual(linesForMatchEvent({ type: 'announce', text: 'FOXY WINS' }, m), ['name_foxy', 'wins', 'you_win']);
});

test('booth calls', () => {
  assert.deepEqual(linesForBoothResult({ winner: 'ANA', streak: 1 }), ['new_champion']);
  assert.deepEqual(linesForBoothResult({ winner: 'ANA', streak: 3 }), ['win_streak']);
  assert.deepEqual(linesForBoothStart({ mode: 'versus' }, true), ['new_challenger']);
  assert.deepEqual(linesForBoothStart({ mode: 'cpu' }, false), ['next_player']);
});

test('every line the game can ask for is in the recording script', () => {
  const m = createMatch({ p1: 'noct', p2: 'mimi' });
  const asked = [
    ...linesForMatchEvent({ type: 'vsIntro', fighters: ['noct', 'mimi'] }),
    ...['ROUND 1', 'ROUND 2', 'FINAL ROUND', 'FIGHT!', 'K.O.', 'DOUBLE K.O.', 'TIME UP', 'DRAW'].flatMap((t) => linesForMatchEvent({ type: 'announce', text: t }, m)),
  ];
  for (const l of asked) assert.ok(ANNOUNCER_LINES.includes(l), l);
});
