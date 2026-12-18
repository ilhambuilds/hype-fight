import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  BLOCK_DAMAGE_RATIO,
  MOVES,
  attackHitbox,
  boxesOverlap,
  computeDamage,
  hurtbox,
  isBlocking,
  movePhaseAt,
  resolveHit,
} from '../src/core/combat.js';
import { createFighter, startAttack } from '../src/core/fighter.js';
import { getFighterDef } from '../src/core/roster.js';

const foxy = getFighterDef('foxy');
const bruno = getFighterDef('bruno');

function pair(distance = 50) {
  const a = createFighter(foxy, 0);
  const b = createFighter(foxy, 1);
  a.x = 400;
  b.x = 400 + distance;
  a.facing = 1;
  b.facing = -1;
  return [a, b];
}

test('move phases follow startup, active, recovery', () => {
  const p = MOVES.punch;
  assert.equal(movePhaseAt(p, 0), 'startup');
  assert.equal(movePhaseAt(p, p.startup), 'active');
  assert.equal(movePhaseAt(p, p.startup + p.active), 'recovery');
  assert.equal(movePhaseAt(p, p.startup + p.active + p.recovery), 'done');
});

test('kick hits harder than punch for a balanced fighter', () => {
  const punch = computeDamage(MOVES.punch, foxy, foxy, false);
  const kick = computeDamage(MOVES.kick, foxy, foxy, false);
  assert.equal(punch, MOVES.punch.damage);
  assert.equal(kick, MOVES.kick.damage);
  assert.ok(kick > punch);
});

test('blocking reduces damage to chip damage, never zero', () => {
  const full = computeDamage(MOVES.kick, foxy, foxy, false);
  const chip = computeDamage(MOVES.kick, foxy, foxy, true);
  assert.equal(chip, Math.max(1, Math.round(full * BLOCK_DAMAGE_RATIO)));
  assert.ok(chip < full);
  assert.ok(computeDamage(MOVES.punch, foxy, bruno, true) >= 1);
});

test('power and defense stats change damage', () => {
  const brunoOnFoxy = computeDamage(MOVES.kick, bruno, foxy, false);
  const foxyOnBruno = computeDamage(MOVES.kick, foxy, bruno, false);
  assert.ok(brunoOnFoxy > foxyOnBruno);
});

test('hitbox only exists during active frames', () => {
  const [a] = pair();
  startAttack(a, 'punch');
  assert.equal(attackHitbox(a), null);
  a.moveFrame = MOVES.punch.startup;
  assert.ok(attackHitbox(a));
  a.moveFrame = MOVES.punch.startup + MOVES.punch.active;
  assert.equal(attackHitbox(a), null);
});

test('punch connects at close range and misses from far away', () => {
  const [a, b] = pair(60);
  startAttack(a, 'punch');
  a.moveFrame = MOVES.punch.startup;
  assert.ok(boxesOverlap(attackHitbox(a), hurtbox(b)));

  const [c, d] = pair(200);
  startAttack(c, 'punch');
  c.moveFrame = MOVES.punch.startup;
  assert.equal(boxesOverlap(attackHitbox(c), hurtbox(d)), false);
});

test('block only works when facing the attacker on the ground', () => {
  const [a, b] = pair();
  b.state = 'block';
  assert.equal(isBlocking(b, a), true);
  b.facing = 1; // turned away
  assert.equal(isBlocking(b, a), false);
  b.facing = -1;
  b.y = 30; // in the air
  assert.equal(isBlocking(b, a), false);
});

test('resolveHit reports block, KO and heavy flags', () => {
  const [a, b] = pair();
  startAttack(a, 'kick');
  let hit = resolveHit(a, b);
  assert.equal(hit.blocked, false);
  assert.equal(hit.heavy, true);
  assert.equal(hit.ko, false);

  b.state = 'block';
  hit = resolveHit(a, b);
  assert.equal(hit.blocked, true);
  assert.equal(hit.heavy, false, 'blocked hits never shake the screen');

  b.state = 'idle';
  b.hp = 3;
  startAttack(a, 'punch');
  hit = resolveHit(a, b);
  assert.equal(hit.ko, true);
  assert.equal(hit.heavy, true, 'a KO always counts as a heavy hit');
});
