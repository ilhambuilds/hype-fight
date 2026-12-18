import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Effects } from '../src/render/effects.js';
import { getFighterDef } from '../src/core/roster.js';

const shapes = (fx) => new Set(fx.particles.map((p) => p.shape));
const count = (fx, shape) => fx.particles.filter((p) => p.shape === shape).length;

test('clean punch bursts streaks shards and stars off the defender', () => {
  const fx = new Effects();
  fx.hitSpark(500, 300, { blocked: false, heavy: false, direction: 1, damage: 6, move: 'punch', combo: 1 });
  assert.deepEqual([...shapes(fx)].sort(), ['shard', 'star', 'streak']);
  assert.ok(fx.particles.length >= 40, `punch burst ${fx.particles.length}`);
  assert.ok(count(fx, 'shard') >= 14);
  assert.ok(count(fx, 'star') >= 6);
  assert.equal(fx.rings.length, 2);
});

test('heavy kick and skill hits burst bigger than a punch', () => {
  const punch = new Effects();
  punch.hitSpark(500, 300, { blocked: false, heavy: false, direction: 1, damage: 6, move: 'punch', combo: 1 });
  const kick = new Effects();
  kick.hitSpark(500, 300, { blocked: false, heavy: true, direction: 1, damage: 10, move: 'kick', combo: 1 });
  const skill = new Effects();
  skill.hitSpark(500, 300, { blocked: false, heavy: true, direction: 1, damage: 16, move: 'skill', skill: getFighterDef('foxy').skill, combo: 1 });
  assert.ok(kick.particles.length > punch.particles.length);
  assert.ok(skill.particles.length > kick.particles.length);
  assert.ok(skill.particles.some((p) => p.color === getFighterDef('foxy').skill.color));
});

test('longer combo makes the hit burst bigger', () => {
  const first = new Effects();
  first.hitSpark(500, 300, { blocked: false, heavy: false, direction: 1, damage: 6, move: 'punch', combo: 1 });
  const chained = new Effects();
  chained.hitSpark(500, 300, { blocked: false, heavy: false, direction: 1, damage: 6, move: 'punch', combo: 6 });
  assert.ok(chained.particles.length > first.particles.length + 10);
});

test('blocked hit sheds only cyan shield shards, no impact stars', () => {
  const fx = new Effects();
  fx.hitSpark(500, 300, { blocked: true, heavy: true, direction: 1, damage: 1, move: 'kick', combo: 0 });
  assert.equal(count(fx, 'star'), 0);
  assert.ok(count(fx, 'shard') > 0);
  assert.ok(fx.particles.every((p) => ['#28dcff', '#ffffff', '#7df3ff'].includes(p.color)));
  assert.ok(fx.popups.some((p) => p.text === 'BLOCK'));
});

test('low performance and reduce motion shrink the hit burst', () => {
  const full = new Effects();
  full.hitSpark(500, 300, { blocked: false, heavy: true, direction: 1, damage: 10, move: 'kick', combo: 3 });
  const low = new Effects({ particleScale: 0.5 });
  low.hitSpark(500, 300, { blocked: false, heavy: true, direction: 1, damage: 10, move: 'kick', combo: 3 });
  const calm = new Effects({ reduceMotion: true, particleScale: 0.175 });
  calm.hitSpark(500, 300, { blocked: false, heavy: true, direction: 1, damage: 10, move: 'kick', combo: 3 });
  assert.ok(low.particles.length < full.particles.length * 0.65);
  assert.ok(calm.particles.length < low.particles.length);
  assert.ok(calm.particles.length > 0);
});

test('shards and stars tumble while they fly', () => {
  const fx = new Effects();
  fx.hitSpark(500, 300, { blocked: false, heavy: true, direction: -1, damage: 10, move: 'kick', combo: 2 });
  const shard = fx.particles.find((p) => p.shape === 'shard' && p.vr);
  assert.ok(shard);
  const rot = shard.rot;
  fx.update();
  assert.notEqual(shard.rot, rot);
});
