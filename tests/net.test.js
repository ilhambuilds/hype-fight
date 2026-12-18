import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Lockstep, packInput, unpackInput } from '../src/net/lockstep.js';
import { RoomHub, cleanName } from '../server/rooms.js';
import { decodeFrames, encodeFrame, acceptKey } from '../server/ws.js';
import { createMatch, stepMatch, takeEvents } from '../src/core/match.js';
import { createRng } from '../src/core/rng.js';

function fakeClient() {
  const c = { inbox: [], send: (m) => c.inbox.push(m) };
  c.last = (t) => [...c.inbox].reverse().find((m) => m.t === t);
  return c;
}

test('inputs pack into one byte and back', () => {
  const i = { left: true, right: false, up: true, block: false, punch: true, kick: false, skill: true };
  assert.deepEqual(unpackInput(packInput(i)), i);
  assert.equal(packInput({}), 0);
});

test('room: create, join, pick, start, relay, end, leave', () => {
  const hub = new RoomHub({ rng: createRng(7) });
  const a = fakeClient();
  const b = fakeClient();
  const tv = fakeClient();
  hub.handle(a, { t: 'create', name: 'ana!!' });
  const code = a.last('room').code;
  assert.match(code, /^[A-HJ-NP-Z]{4}$/);
  hub.handle(b, { t: 'join', code: code.toLowerCase(), name: 'ben' });
  hub.handle(tv, { t: 'join', code, role: 'screen' });
  assert.equal(b.last('room').you, 1);
  assert.equal(tv.last('room').you, -1);
  assert.deepEqual(a.last('lobby').seats.map((s) => s.name), ['ANA', 'BEN']);
  const c = fakeClient();
  hub.handle(c, { t: 'join', code });
  assert.equal(c.last('error').code, 'full');

  hub.handle(a, { t: 'pick', fighter: 'foxy', ready: true });
  assert.equal(a.last('start'), undefined);
  hub.handle(b, { t: 'pick', fighter: 'hacker', ready: true });
  assert.equal(a.last('lobby').seats[1].ready, false, 'unknown fighter cannot be ready');
  hub.handle(b, { t: 'pick', fighter: 'bruno', ready: true });
  const start = tv.last('start');
  assert.deepEqual(start.picks, ['foxy', 'bruno']);
  assert.deepEqual(start.names, ['ANA', 'BEN']);

  hub.handle(a, { t: 'in', f: 4, b: 3, m: start.match });
  assert.deepEqual(b.last('in'), { t: 'in', s: 0, f: 4, b: 3, m: start.match });
  assert.equal(a.last('in'), undefined, 'not echoed to the sender');
  assert.equal(tv.last('in').f, 4);
  hub.handle(tv, { t: 'in', f: 5, b: 1, m: start.match });
  assert.equal(b.last('in').f, 4, 'screens cannot send inputs');

  hub.handle(a, { t: 'end', m: start.match });
  assert.equal(b.last('lobby').playing, false);
  hub.leave(b);
  assert.equal(a.last('lobby').seats[1], null);
  hub.leave(a);
  hub.leave(tv);
  assert.equal(hub.rooms.size, 0);
});

test('room: a player leaving mid-fight tells the others', () => {
  const hub = new RoomHub({ rng: createRng(3) });
  const a = fakeClient();
  const b = fakeClient();
  hub.handle(a, { t: 'create' });
  hub.handle(b, { t: 'join', code: a.last('room').code });
  hub.handle(a, { t: 'pick', fighter: 'mimi', ready: true });
  hub.handle(b, { t: 'pick', fighter: 'noct', ready: true });
  hub.leave(b);
  assert.equal(a.last('left').s, 1);
  const lost = fakeClient();
  hub.handle(lost, { t: 'join', code: 'ZZZZ' });
  assert.equal(lost.last('error').code, 'no-room');
  assert.equal(cleanName('  x<script>  '), 'XSCRIPT');
});

test('two phones in lockstep run the exact same fight', () => {
  // wire two Lockstep peers through a jittery fake network
  const rng = createRng(11);
  const wire = [];
  const peers = [0, 1].map((side) => new Lockstep({ side, delay: 4, match: 1, send: (m) => wire.push({ to: 1 - side, msg: { ...m, s: side } }) }));
  const matches = [0, 1].map(() => createMatch({ p1: 'foxy', p2: 'bruno' }));
  const pick = () => ({ left: rng() < 0.3, right: rng() < 0.4, up: rng() < 0.05, block: rng() < 0.1, punch: rng() < 0.15, kick: rng() < 0.08, skill: rng() < 0.05 });
  let stalls = 0;
  for (let tick = 0; tick < 60000 && matches.some((m) => m.phase !== 'done'); tick++) {
    // deliver some packets late, in random order
    for (let i = wire.length - 1; i >= 0; i--) {
      if (rng() < 0.6) {
        const { to, msg } = wire.splice(i, 1)[0];
        peers[to].receive(msg);
      }
    }
    peers.forEach((p, i) => {
      p.pump(pick);
      if (p.ready()) {
        stepMatch(matches[i], p.take());
        takeEvents(matches[i]);
      } else stalls++;
    });
  }
  assert.equal(matches[0].phase, 'done');
  const snap = (m) => JSON.stringify([m.wins, m.winner, m.stats, m.fighters.map((f) => [f.hp, f.x, f.y, f.state])]);
  assert.equal(snap(matches[0]), snap(matches[1]));
  assert.ok(stalls > 0, 'jitter made the peers wait at least once');
});

test('websocket frames encode and decode (masked client frames)', () => {
  assert.equal(acceptKey('dGhlIHNhbXBsZSBub25jZQ=='), 's3pPLMBiTxaQ9kYGzzhZRbK+xOo=');
  const text = JSON.stringify({ t: 'in', f: 99, b: 5, m: 1, pad: 'x'.repeat(300) });
  const plain = encodeFrame(text);
  const mask = Buffer.from([1, 2, 3, 4]);
  const body = Buffer.from(text);
  const masked = Buffer.concat([Buffer.from([0x81, 0x80 | 126, body.length >> 8, body.length & 255]), mask, body.map((v, i) => v ^ mask[i & 3])]);
  const { frames, rest } = decodeFrames(Buffer.concat([masked, plain.subarray(0, 3)]));
  assert.equal(frames.length, 1);
  assert.equal(frames[0].payload.toString(), text);
  assert.equal(rest.length, 3);
  assert.equal(decodeFrames(plain).frames[0].payload.toString(), text);
});

test('booth QR room reserves seats for the KOTH pair only', () => {
  const hub = new RoomHub({ rng: createRng(21) });
  const screen = fakeClient();
  const ana = fakeClient();
  const wrong = fakeClient();
  const budi = fakeClient();
  hub.handle(screen, { t: 'create', role: 'screen', booth: true, expected: ['ANA', 'BUDI'] });
  const code = screen.last('room').code;
  assert.equal(screen.last('room').booth, true);
  hub.handle(wrong, { t: 'join', code, name: 'CICI' });
  assert.equal(wrong.last('error').code, 'booth-reserved');
  hub.handle(budi, { t: 'join', code, name: 'budi' });
  assert.equal(budi.last('room').you, 1, 'challenger gets reserved P2 seat even if they scan first');
  hub.handle(ana, { t: 'join', code, name: 'ana' });
  assert.equal(ana.last('room').you, 0);
  hub.handle(ana, { t: 'pick', name: 'HACKER', fighter: 'foxy', ready: true });
  assert.equal(screen.last('lobby').seats[0].name, 'ANA', 'booth name cannot be changed in lobby');
  hub.handle(budi, { t: 'pick', fighter: 'bolt', ready: true });
  const start = screen.last('start');
  assert.equal(start.booth, true);
  assert.deepEqual(start.names, ['ANA', 'BUDI']);
  hub.handle(ana, { t: 'end', m: start.match });
  assert.equal(hub.rooms.get(code).playing, true, 'phone cannot end or rematch-bypass booth KOTH');
  hub.handle(screen, { t: 'end', m: start.match });
  assert.equal(hub.rooms.get(code).playing, false);
});

test('booth advance invites champion to next room and sends loser out', () => {
  const hub = new RoomHub({ rng: createRng(22) });
  const screen = fakeClient();
  const ana = fakeClient();
  const budi = fakeClient();
  hub.handle(screen, { t: 'create', role: 'screen', booth: true, expected: ['ANA', 'BUDI'] });
  const code = screen.last('room').code;
  hub.handle(ana, { t: 'join', code, name: 'ANA' });
  hub.handle(budi, { t: 'join', code, name: 'BUDI' });
  hub.handle(ana, { t: 'pick', fighter: 'foxy', ready: true });
  hub.handle(budi, { t: 'pick', fighter: 'bolt', ready: true });
  hub.handle(screen, { t: 'end', m: screen.last('start').match });
  hub.handle(screen, { t: 'booth-advance', expected: ['ANA', 'CICI'], champion: 'ANA' });
  const nextCode = screen.last('room').code;
  assert.notEqual(nextCode, code);
  assert.deepEqual(ana.last('booth-next'), { t: 'booth-next', code: nextCode, name: 'ANA', expected: ['ANA', 'CICI'] });
  assert.equal(budi.last('booth-out').champion, 'ANA');
  hub.handle(ana, { t: 'join', code: nextCode, name: 'ANA' });
  assert.equal(ana.last('room').you, 0);
  const cici = fakeClient();
  hub.handle(cici, { t: 'join', code: nextCode, name: 'CICI' });
  assert.equal(cici.last('room').you, 1);
});

test('booth disconnect frees a lobby seat and champion can reconnect by name', () => {
  const hub = new RoomHub({ rng: createRng(23) });
  const screen = fakeClient();
  const ana = fakeClient();
  hub.handle(screen, { t: 'create', role: 'screen', booth: true, expected: ['ANA', 'BUDI'] });
  const code = screen.last('room').code;
  hub.handle(ana, { t: 'join', code, name: 'ANA' });
  hub.leave(ana);
  assert.equal(screen.last('lobby').seats[0], null);
  const anaAgain = fakeClient();
  hub.handle(anaAgain, { t: 'join', code, name: 'ANA' });
  assert.equal(anaAgain.last('room').you, 0);
});
