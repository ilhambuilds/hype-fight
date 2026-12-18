import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY_INPUT } from '../src/core/fighter.js';
import { COMBO_WINDOW_FRAMES, comboRank, createMatch, stepMatch, takeEvents } from '../src/core/match.js';

function fighting() {
  const m = createMatch({ p1: 'foxy', p2: 'foxy' });
  while (m.phase === 'intro') stepMatch(m);
  m.fighters[0].x = 400; m.fighters[1].x = 450;
  takeEvents(m);
  return m;
}
function punch(m, block=false) {
  stepMatch(m, [{ ...EMPTY_INPUT, punch: true }, { ...EMPTY_INPUT, block }]);
  for (let i=0;i<40;i++) stepMatch(m, [EMPTY_INPUT, { ...EMPTY_INPUT, block }]);
  return takeEvents(m);
}

test('combo ranks climb for spectators', () => {
  assert.equal(comboRank(1), '');
  assert.equal(comboRank(2), 'HYPE');
  assert.equal(comboRank(3), 'HOT');
  assert.equal(comboRank(5), 'BLAZING');
  assert.equal(comboRank(8), 'LEGEND');
});

test('clean hits chain combo count damage and best combo', () => {
  const m = fighting();
  punch(m); assert.equal(m.combos[0].count, 1);
  const ev = punch(m);
  assert.equal(m.combos[0].count, 2);
  assert.ok(m.combos[0].damage > 0);
  assert.equal(m.stats[0].bestCombo, 2);
  assert.ok(ev.some(e => e.type==='hit' && e.combo===2));
});

test('blocked hit breaks attacker combo', () => {
  const m = fighting(); punch(m); punch(m);
  assert.equal(m.combos[0].count, 2);
  m.fighters[0].x=400; m.fighters[1].x=450; m.fighters[1].state='idle'; m.fighters[1].stun=0;
  punch(m, true);
  assert.equal(m.combos[0].count, 0);
  assert.equal(m.stats[0].bestCombo, 2);
});

test('combo expires after window', () => {
  const m = fighting(); punch(m); punch(m);
  for (let i=0;i<COMBO_WINDOW_FRAMES+5;i++) stepMatch(m);
  assert.equal(m.combos[0].count, 0);
});

test('getting hit resets defender combo', () => {
  const m = fighting(); m.combos[1] = { count: 4, damage: 30, timer: 90 };
  punch(m);
  assert.equal(m.combos[1].count, 0);
});

import { Effects } from '../src/render/effects.js';
import { getFighterDef } from '../src/core/roster.js';
test('skill cast and impact are spectator sized with name plates', () => {
  const fx = new Effects();
  const skill = getFighterDef('foxy').skill;
  fx.skillCast(300, 80, skill, 1, 220);
  assert.ok(fx.particles.length >= 40);
  assert.equal(fx.rings.length, 2);
  assert.ok(fx.popups.some(p => p.text === skill.name && p.plate && p.size >= 20));
  const before = fx.particles.length;
  fx.hitSpark(500, 300, { blocked:false, heavy:true, direction:1, damage:16, move:'skill', skill });
  assert.ok(fx.particles.length - before >= 40);
  assert.ok(fx.rings.some(r => r.max >= 90));
});
