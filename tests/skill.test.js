import { test } from 'node:test';
import assert from 'node:assert/strict';

import { SKILL_COST } from '../src/core/combat.js';
import { decideCpuIntent, intentToInput } from '../src/core/cpu.js';
import { EMPTY_INPUT, createFighter, gainMeter, skillReady, startAttack } from '../src/core/fighter.js';
import { createMatch, stepMatch, takeEvents } from '../src/core/match.js';
import { ROSTER, getFighterDef } from '../src/core/roster.js';
import { createRng } from '../src/core/rng.js';

function fighting(p1 = 'foxy', p2 = 'bruno', distance = 320) {
  const m = createMatch({ p1, p2 });
  m.phase = 'fighting';
  m.phaseFrame = 0;
  takeEvents(m);
  m.fighters[0].x = 480 - distance / 2;
  m.fighters[1].x = 480 + distance / 2;
  m.fighters[0].facing = 1;
  m.fighters[1].facing = -1;
  return m;
}

function castAndRun(m, inputs2 = EMPTY_INPUT, frames = 90) {
  const events = [];
  stepMatch(m, [{ ...EMPTY_INPUT, skill: true }, inputs2]);
  events.push(...takeEvents(m));
  for (let i = 0; i < frames; i++) {
    stepMatch(m, [EMPTY_INPUT, inputs2]);
    events.push(...takeEvents(m));
  }
  return events;
}

test('every fighter has a different skill effect', () => {
  const shapes = ROSTER.map((f) => f.skill.shape);
  assert.deepEqual([...shapes].sort(), ['bolt', 'moon', 'paw', 'shock', 'wave']);
  assert.equal(new Set(ROSTER.map((f) => f.skill.name)).size, 5);
  assert.equal(new Set(ROSTER.map((f) => f.skill.color)).size, 4, 'foxy/mimi share pink, shapes differ');
  for (const f of ROSTER) {
    assert.ok(f.skill.damage >= 14 && f.skill.damage <= 19, f.id);
    assert.ok(f.skill.speed > 0 && f.skill.radius > 0, f.id);
  }
  // bruno is the slow heavy ground shock, mimi the fastest light paw
  assert.ok(getFighterDef('bruno').skill.damage > getFighterDef('mimi').skill.damage);
  assert.ok(getFighterDef('mimi').skill.speed > getFighterDef('bruno').skill.speed);
  assert.ok(getFighterDef('bruno').skill.height < getFighterDef('noct').skill.height);
});

test('skill needs half a meter and spends it', () => {
  const f = createFighter(getFighterDef('foxy'), 0);
  assert.equal(skillReady(f), false);
  assert.equal(startAttack(f, 'skill'), false);
  gainMeter(f, 999);
  assert.equal(f.meter, 100, 'meter caps at 100');
  assert.equal(startAttack(f, 'skill'), true);
  assert.equal(f.meter, 100 - SKILL_COST);
  assert.equal(f.move, 'skill');
});

test('melee hits build meter for both fighters', () => {
  const m = fighting('foxy', 'foxy', 60);
  stepMatch(m, [{ ...EMPTY_INPUT, punch: true }, EMPTY_INPUT]);
  for (let i = 0; i < 30; i++) stepMatch(m);
  assert.ok(m.fighters[0].meter >= 12, `attacker meter ${m.fighters[0].meter}`);
  assert.ok(m.fighters[1].meter >= 8, `defender meter ${m.fighters[1].meter}`);
});

test('skill projectile travels, hits, and reports its own effect', () => {
  const m = fighting('foxy', 'bruno', 340);
  m.fighters[0].meter = 100;
  const hpBefore = m.fighters[1].hp;
  const events = castAndRun(m);
  const cast = events.find((e) => e.type === 'skillCast');
  assert.ok(cast, 'skillCast event');
  assert.equal(cast.skill.name, 'HYPE WAVE');
  assert.equal(cast.skill.shape, 'wave');
  const hit = events.find((e) => e.type === 'hit' && e.move === 'skill');
  assert.ok(hit, 'skill hit event');
  assert.equal(hit.skill.shape, 'wave');
  assert.ok(m.fighters[1].hp < hpBefore - 10, `hp ${hpBefore} -> ${m.fighters[1].hp}`);
  assert.equal(m.stats[0].skills, 1);
  assert.equal(m.stats[0].skillHits, 1);
  assert.equal(m.projectiles.length, 0, 'projectile consumed on hit');
});

test('skill can be blocked for chip damage only', () => {
  const m = fighting('bolt', 'foxy', 340);
  m.fighters[0].meter = 100;
  const hpBefore = m.fighters[1].hp;
  const events = castAndRun(m, { ...EMPTY_INPUT, block: true });
  const hit = events.find((e) => e.type === 'hit' && e.move === 'skill');
  assert.ok(hit?.blocked, 'blocked skill hit');
  assert.ok(hpBefore - m.fighters[1].hp <= 4, 'chip only');
  assert.ok(m.fighters[1].meter >= 12, 'blocking a skill builds meter');
});

test('opposing skills clash and cancel', () => {
  const m = fighting('foxy', 'noct', 420);
  m.fighters[0].meter = 100;
  m.fighters[1].meter = 100;
  const events = [];
  stepMatch(m, [{ ...EMPTY_INPUT, skill: true }, { ...EMPTY_INPUT, skill: true }]);
  events.push(...takeEvents(m));
  for (let i = 0; i < 90; i++) {
    stepMatch(m);
    events.push(...takeEvents(m));
  }
  assert.ok(events.some((e) => e.type === 'skillClash'), 'clash event');
  assert.equal(m.fighters[0].hp, m.fighters[0].maxHp);
  assert.equal(m.fighters[1].hp, m.fighters[1].maxHp);
  assert.equal(m.projectiles.length, 0);
});

test('meter persists across rounds, projectiles do not', () => {
  const m = fighting('mimi', 'foxy', 300);
  m.fighters[0].meter = 80;
  m.fighters[1].hp = 1;
  m.fighters[0].x = m.fighters[1].x - 55;
  stepMatch(m, [{ ...EMPTY_INPUT, punch: true }, EMPTY_INPUT]);
  for (let i = 0; i < 200 && m.phase !== 'intro'; i++) stepMatch(m);
  assert.equal(m.phase, 'intro', 'next round started');
  assert.ok(m.fighters[0].meter >= 80, `meter kept ${m.fighters[0].meter}`);
  assert.equal(m.projectiles.length, 0);
});

test('CPU casts its skill at mid range when the meter is ready', () => {
  const self = createFighter(getFighterDef('noct'), 1);
  const opp = createFighter(getFighterDef('foxy'), 0);
  opp.x = 300;
  self.x = 620;
  self.facing = -1;
  assert.equal(decideCpuIntent(self, opp, createRng(3)).action === 'skill', false, 'no meter, no skill');
  self.meter = 100;
  const rng = createRng(5);
  let skills = 0;
  for (let i = 0; i < 200; i++) if (decideCpuIntent(self, opp, rng).action === 'skill') skills++;
  assert.ok(skills > 30, `cpu skill intents ${skills}`);
  assert.equal(intentToInput({ action: 'skill' }, self, opp, true).skill, true);
  assert.equal(intentToInput({ action: 'skill' }, self, opp, false).skill, false);
});
