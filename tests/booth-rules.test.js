import { test } from 'node:test';
import assert from 'node:assert/strict';

import { FPS, RULES, normalizeBoothTiming } from '../src/core/config.js';
import { boothMatchRules, createMatch, stepMatch, suddenDeathWinner, takeEvents } from '../src/core/match.js';
import { CpuController } from '../src/core/cpu.js';
import { normalizeRules } from '../src/booth/rules.js';
import {
  applyLobbyTimeout,
  averageMatchSeconds,
  createBooth,
  ensureLobbyCall,
  estimatedWaitMinutes,
  joinQueue,
} from '../src/booth/booth-session.js';
import { RoomHub, cleanBoothRules } from '../server/rooms.js';
import { createRng } from '../src/core/rng.js';

test('booth preset is capped while arcade defaults stay 60 seconds', () => {
  assert.deepEqual(RULES.booth, { roundSeconds: 35, roundsToWin: 2, maxMatchSeconds: 120, suddenDeathSeconds: 10, lobbyReadySeconds: 20 });
  assert.equal(RULES.arcade.roundSeconds, 60);
  assert.equal(createMatch({ p1: 'foxy', p2: 'bolt' }).config.roundSeconds, 60);
  assert.equal(createMatch({ p1: 'foxy', p2: 'bolt', ruleset: RULES.booth }).timerFrames, 35 * FPS);
});

test('operator booth timing clamps to 20-60 round and 60-180 cap', () => {
  assert.deepEqual(normalizeBoothTiming({ roundSeconds: 1, maxMatchSeconds: 999 }), {
    roundSeconds: 20, roundsToWin: 2, maxMatchSeconds: 180, suddenDeathSeconds: 10, lobbyReadySeconds: 20,
  });
  assert.equal(normalizeRules({ roundSeconds: 99, maxMatchSeconds: 1 }).roundSeconds, 60);
  assert.equal(normalizeRules({ roundSeconds: 99, maxMatchSeconds: 1 }).maxMatchSeconds, 60);
  assert.deepEqual(cleanBoothRules({ roundSeconds: 'x', maxMatchSeconds: 999 }), boothMatchRules({ maxMatchSeconds: 180 }));
});

test('match clock cap enters sudden death and next clean hit wins', () => {
  const m = createMatch({ p1: 'foxy', p2: 'foxy', ruleset: { roundSeconds: 35, roundsToWin: 2, maxMatchSeconds: 5, suddenDeathSeconds: 10 } });
  for (let i = 0; i < 5 * FPS; i++) stepMatch(m);
  assert.equal(m.suddenDeath, true);
  assert.equal(m.phase, 'fighting');
  assert.ok(takeEvents(m).some((e) => e.text === 'SUDDEN DEATH'));
  const [a, b] = m.fighters;
  a.x = 400; b.x = 450;
  const punch = { left: false, right: false, up: false, block: false, punch: true, kick: false, skill: false };
  stepMatch(m, [punch, {}]);
  for (let i = 0; i < 30 && m.winner === null; i++) stepMatch(m);
  assert.equal(m.winner, 0);
  assert.equal(m.roundResult.reason, 'sudden-hit');
});

test('sudden death timeout never draws and uses wins then HP percent', () => {
  const m = createMatch({ p1: 'foxy', p2: 'bolt', ruleset: { roundSeconds: 35, roundsToWin: 2, maxMatchSeconds: 1, suddenDeathSeconds: 1 } });
  m.wins = [1, 0];
  m.fighters[0].hp = 10;
  m.fighters[1].hp = 100;
  assert.equal(suddenDeathWinner(m), 0, 'one round win plus 10% beats no win plus 100%');
  for (let i = 0; i < 2 * FPS + 2 && m.winner === null; i++) stepMatch(m);
  assert.equal(m.winner, 0);
  assert.notEqual(m.winner, -1);
});

test('simulated booth match decision always lands by cap plus sudden death', () => {
  const m = createMatch({ p1: 'foxy', p2: 'bruno', ruleset: RULES.booth });
  let frames = 0;
  while (m.winner === null && frames < 131 * FPS) { stepMatch(m); frames++; }
  assert.notEqual(m.winner, null);
  assert.ok(frames <= 130 * FPS, `decision at ${(frames / FPS).toFixed(2)}s`);
});

test('CPU vs CPU booth match finishes inside the cap', () => {
  const m = createMatch({ p1: 'foxy', p2: 'bruno', ruleset: RULES.booth });
  const cpu = [new CpuController({ rng: createRng(41) }), new CpuController({ rng: createRng(42) })];
  let frames = 0;
  while (m.winner === null && frames < 131 * FPS) {
    stepMatch(m, [cpu[0].getInput(m.fighters[0], m.fighters[1]), cpu[1].getInput(m.fighters[1], m.fighters[0])]);
    takeEvents(m);
    frames++;
  }
  assert.notEqual(m.winner, null);
  assert.ok(frames <= 130 * FPS, `CPU decision at ${(frames / FPS).toFixed(2)}s`);
});

test('lobby READY timeout skips to back once and removes on second miss', () => {
  const b = createBooth();
  ['ANA', 'BUDI', 'CICI', 'DEDE'].forEach((n) => joinQueue(b, n));
  ensureLobbyCall(b, ['ANA', 'BUDI'], 0, 20);
  assert.equal(applyLobbyTimeout(b, ['ANA'], 19999), null);
  let r = applyLobbyTimeout(b, ['ANA'], 20000);
  assert.deepEqual(r.skipped, ['BUDI']);
  assert.deepEqual(b.queue, ['ANA', 'CICI', 'DEDE', 'BUDI']);
  // BUDI is called again after the players ahead finish/leave the front.
  b.queue = ['BUDI', 'CICI', 'DEDE'];
  ensureLobbyCall(b, ['BUDI', 'CICI'], 30000, 20);
  r = applyLobbyTimeout(b, ['CICI'], 50000);
  assert.deepEqual(r.removed, ['BUDI']);
  assert.deepEqual(b.queue, ['CICI', 'DEDE']);
});

test('champion who misses READY steps down and ready challenger stays', () => {
  const b = createBooth();
  b.champion = 'ANA'; b.streak = 3;
  ['BUDI', 'CICI'].forEach((n) => joinQueue(b, n));
  ensureLobbyCall(b, ['ANA', 'BUDI'], 0, 20);
  const r = applyLobbyTimeout(b, ['BUDI'], 20000);
  assert.deepEqual(r.skipped, ['ANA']);
  assert.equal(b.champion, null);
  assert.deepEqual(b.queue, ['BUDI', 'CICI', 'ANA']);
});

test('wait estimate uses real recorded match durations', () => {
  const history = [{ durationSeconds: 60 }, { durationSeconds: 120 }, { durationSeconds: 'bad' }];
  assert.equal(averageMatchSeconds(history), 90);
  const b = createBooth();
  ['ANA', 'BUDI', 'CICI', 'DEDE'].forEach((n) => joinQueue(b, n));
  assert.equal(estimatedWaitMinutes(b, 0, history), 0);
  assert.equal(estimatedWaitMinutes(b, 2, history), 2, 'one 90s match ahead rounds up');
  assert.equal(estimatedWaitMinutes(b, 3, history), 3, 'two KOTH matches ahead');
  b.champion = 'ANA'; b.queue = ['BUDI', 'CICI', 'DEDE'];
  assert.equal(estimatedWaitMinutes(b, 1, history), 2);
});

test('booth room carries sanitized rules and READY deadline to phones', () => {
  let now = 1000;
  const hub = new RoomHub({ rng: createRng(31), now: () => now });
  const screen = { inbox: [], send(m) { this.inbox.push(m); } };
  const ana = { inbox: [], send(m) { this.inbox.push(m); } };
  const budi = { inbox: [], send(m) { this.inbox.push(m); } };
  const last = (c, t) => [...c.inbox].reverse().find((m) => m.t === t);
  hub.handle(screen, { t: 'create', role: 'screen', booth: true, expected: ['ANA', 'BUDI'], rules: { roundSeconds: 99, maxMatchSeconds: 999 } });
  const code = last(screen, 'room').code;
  assert.equal(last(screen, 'room').rules.roundSeconds, 60);
  assert.equal(last(screen, 'room').rules.maxMatchSeconds, 180);
  assert.equal(last(screen, 'room').callDeadline, 21000);
  hub.handle(ana, { t: 'join', code, name: 'ANA' });
  hub.handle(budi, { t: 'join', code, name: 'BUDI' });
  assert.equal(last(ana, 'lobby').callDeadline, 21000);
  hub.handle(ana, { t: 'pick', fighter: 'foxy', ready: true });
  hub.handle(budi, { t: 'pick', fighter: 'bolt', ready: true });
  assert.equal(last(screen, 'start').rules.roundSeconds, 60);
  assert.equal(last(screen, 'lobby').callDeadline, null);
});
