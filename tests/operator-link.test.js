import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameLink, LINK_TIMEOUT_MS, frameSnapshot } from '../src/booth/operator-link.js';
import { createMatch } from '../src/core/match.js';

const fakeChannel = () => ({ sent: [], postMessage(m) { this.sent.push(m); }, onmessage: null });

test('game link answers pings, runs commands and notices the operator leaving', () => {
  let now = 0;
  const ch = fakeChannel();
  const changes = [];
  const keys = [];
  const link = new GameLink(
    {
      command: (name, args) => (name === 'join' ? { ok: true, msg: `${args.name} joined` } : { ok: false, msg: 'nope' }),
      key: (code, down) => keys.push([code, down]),
      state: () => ({ queue: ['ANA'] }),
      onLinkChange: (on) => changes.push(on),
    },
    ch,
    () => now,
  );
  assert.equal(link.linked, false);
  ch.onmessage({ data: { type: 'hello' } });
  assert.equal(link.linked, true);
  assert.deepEqual(changes, [true]);
  assert.ok(ch.sent.some((m) => m.type === 'pong'));
  assert.ok(ch.sent.some((m) => m.type === 'state' && m.queue[0] === 'ANA'));

  ch.onmessage({ data: { type: 'cmd', id: 7, name: 'join', args: { name: 'BEN' } } });
  assert.deepEqual(ch.sent.find((m) => m.type === 'ack'), { type: 'ack', id: 7, ok: true, msg: 'BEN joined' });

  ch.onmessage({ data: { type: 'key', code: 'KeyF', down: true } });
  assert.deepEqual(keys, [['KeyF', true]]);

  now += LINK_TIMEOUT_MS + 1;
  link.checkLink();
  assert.deepEqual(changes, [true, false], 'unlocks the game when the operator screen closes');
});

test('a crashing command is reported, not thrown', () => {
  const ch = fakeChannel();
  new GameLink({ command: () => { throw new Error('boom'); }, state: () => ({}) }, ch);
  ch.onmessage({ data: { type: 'cmd', id: 1, name: 'x' } });
  assert.equal(ch.sent[0].ok, false);
  assert.match(ch.sent[0].msg, /boom/);
});

test('fight snapshots are plain data with fighter ids', () => {
  const scene = { match: createMatch({ p1: 'foxy', p2: 'bolt' }), time: 5, labels: ['ANA', 'BEN'] };
  const snap = frameSnapshot(scene, { theme: 'neonBooth' });
  assert.equal(snap.match.fighters[0].def, 'foxy');
  assert.doesNotThrow(() => JSON.stringify(snap));
  assert.equal(snap.theme, 'neonBooth');
});
