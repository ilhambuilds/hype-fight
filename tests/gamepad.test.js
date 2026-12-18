import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GamepadInput, readPad } from '../src/input/gamepad.js';
import { InputManager } from '../src/input/input-manager.js';

const pad = (pressed = [], axes = [0, 0]) => ({
  connected: true,
  axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })),
});

test('standard pad buttons map to fight actions', () => {
  assert.equal(readPad(pad([14])).left, true);
  assert.equal(readPad(pad([], [0.9, 0])).right, true);
  assert.equal(readPad(pad([12])).up, true);
  assert.equal(readPad(pad([5])).block, true);
  assert.equal(readPad(pad([0])).punch, true);
  assert.equal(readPad(pad([1])).kick, true);
  assert.equal(readPad(pad([3])).skill, true);
  assert.equal(readPad(pad([], [0.3, 0.2])).right, false, 'small stick drift is ignored');
});

test('first pad drives P1, second pad drives P2, presses become edges', () => {
  const input = new InputManager();
  const pads = [pad([0]), pad([15])];
  const menu = [];
  const gi = new GamepadInput(input, (e) => menu.push(e), { getGamepads: () => pads });
  gi.poll();
  const p1 = input.sample(0);
  const p2 = input.sample(1);
  assert.equal(p1.punch, true);
  assert.equal(p2.right, true);
  gi.poll(); // still held: no new punch edge
  assert.equal(input.sample(0).punch, false);
  pads[1] = pad([9]);
  gi.poll();
  assert.deepEqual(menu, [{ player: 1, action: 'start' }]);
  assert.equal(input.sample(1).right, false, 'release is seen');
});
