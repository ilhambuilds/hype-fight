import { test } from 'node:test';
import assert from 'node:assert/strict';

import { CpuController, decideCpuIntent, intentToInput } from '../src/core/cpu.js';
import { createFighter, startAttack } from '../src/core/fighter.js';
import { createMatch, stepMatch } from '../src/core/match.js';
import { createRng } from '../src/core/rng.js';
import { ROSTER, getFighterDef } from '../src/core/roster.js';

function pair(distance) {
  const self = createFighter(getFighterDef('bolt'), 1);
  const opp = createFighter(getFighterDef('foxy'), 0);
  opp.x = 300;
  self.x = 300 + distance;
  return [self, opp];
}

function tally(self, opp, n = 400, seed = 7) {
  const rng = createRng(seed);
  const counts = {};
  for (let i = 0; i < n; i++) {
    const { action } = decideCpuIntent(self, opp, rng);
    counts[action] = (counts[action] || 0) + 1;
  }
  return counts;
}

test('CPU approaches when far away and sometimes jumps in', () => {
  const [self, opp] = pair(450);
  const counts = tally(self, opp);
  assert.ok(counts.approach > counts.wait);
  assert.ok((counts.jump || 0) > 0);
  assert.equal(counts.punch || 0, 0, 'never swings at the air from across the stage');
});

test('CPU attacks when in range', () => {
  const [self, opp] = pair(55);
  const counts = tally(self, opp);
  assert.ok((counts.punch || 0) + (counts.kick || 0) > 200);
});

test('CPU sometimes blocks an incoming attack, but not always', () => {
  const [self, opp] = pair(60);
  startAttack(opp, 'kick');
  const counts = tally(self, opp);
  assert.ok(counts.block > 100);
  assert.ok(counts.block < 400);
});

test('CPU waits while it cannot act', () => {
  const [self, opp] = pair(60);
  self.state = 'hit';
  self.stun = 10;
  assert.equal(decideCpuIntent(self, opp, createRng(1)).action, 'wait');
});

test('intents map to input pointing toward or away from the opponent', () => {
  const [self, opp] = pair(200); // opponent is to the left
  assert.equal(intentToInput({ action: 'approach' }, self, opp, true).left, true);
  assert.equal(intentToInput({ action: 'retreat' }, self, opp, true).right, true);
  assert.equal(intentToInput({ action: 'punch' }, self, opp, true).punch, true);
  assert.equal(intentToInput({ action: 'punch' }, self, opp, false).punch, false);
  const jump = intentToInput({ action: 'jump' }, self, opp, true);
  assert.equal(jump.up && jump.left, true);
});

test('a full CPU vs CPU match always finishes with a result', () => {
  for (const [i, def] of ROSTER.entries()) {
    const other = ROSTER[(i + 2) % ROSTER.length];
    const m = createMatch({ p1: def.id, p2: other.id });
    const cpus = [new CpuController({ rng: createRng(11 + i) }), new CpuController({ rng: createRng(99 + i) })];
    let hits = 0;
    let frames = 0;
    while (m.phase !== 'done' && frames < 60 * 60 * 6) {
      const [a, b] = m.fighters;
      stepMatch(m, [cpus[0].getInput(a, b), cpus[1].getInput(b, a)]);
      hits += m.events.filter((e) => e.type === 'hit').length;
      m.events.length = 0;
      frames++;
    }
    assert.equal(m.phase, 'done', `${def.id} vs ${other.id} finished`);
    assert.notEqual(m.winner, null);
    assert.ok(hits > 5, 'CPUs actually fight');
  }
});
