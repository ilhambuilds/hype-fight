import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANALOG_REST, analogActions, analogFromOffset, normalizeAnalog } from '../src/input/analog.js';
import { InputManager } from '../src/input/input-manager.js';

test('analog deadzone keeps small thumb drift at rest', () => {
  assert.deepEqual(analogActions(0.1, -0.12), ANALOG_REST);
  assert.deepEqual(analogFromOffset(4, -3, 50).actions, ANALOG_REST);
});

test('analog directions map to existing held actions', () => {
  assert.deepEqual(analogActions(-0.9, 0), { left: true, right: false, up: false, block: false });
  assert.deepEqual(analogActions(0.9, 0), { left: false, right: true, up: false, block: false });
  assert.deepEqual(analogActions(0.2, -0.9), { left: false, right: false, up: true, block: false });
  assert.deepEqual(analogActions(-0.2, 0.9), { left: false, right: false, up: false, block: true });
  assert.deepEqual(analogActions(0.8, -0.8), { left: false, right: true, up: true, block: false });
});

test('analog thumb travel is clamped to the stick radius', () => {
  const v = normalizeAnalog(200, 0, 50);
  assert.equal(v.x, 1);
  assert.equal(v.magnitude, 1);
});

test('analog release resets movement without clearing face-button block', () => {
  const input = new InputManager();
  input.setAnalog(0, { left: false, right: true, up: false, block: true });
  input.setTouch(0, 'block', true);
  assert.equal(input.sample(0).right, true);
  input.setAnalog(0, ANALOG_REST);
  const after = input.sample(0);
  assert.equal(after.right, false);
  assert.equal(after.block, true, 'separate BLOCK button still holds block');
  input.setTouch(0, 'block', false);
  assert.equal(input.sample(0).block, false);
});

test('multi-touch analog plus punch kick and skill edges survive together', () => {
  const input = new InputManager();
  input.setAnalog(0, { left: false, right: true, up: true, block: false });
  input.setTouch(0, 'punch', true);
  input.setTouch(0, 'kick', true);
  input.setTouch(0, 'skill', true);
  const frame = input.sample(0);
  assert.deepEqual(
    { right: frame.right, up: frame.up, punch: frame.punch, kick: frame.kick, skill: frame.skill },
    { right: true, up: true, punch: true, kick: true, skill: true },
  );
  input.setTouch(0, 'punch', false);
  input.setTouch(0, 'kick', false);
  input.setTouch(0, 'skill', false);
  const held = input.sample(0);
  assert.equal(held.right, true, 'analog remains held after face buttons release');
  assert.equal(held.skill, false, 'skill is still a one-frame pressed edge');
});
