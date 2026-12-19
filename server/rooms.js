// Phone vs phone rooms (pure logic, no sockets, unit tested).
// A room has two player seats and any number of "screens" (a laptop / TV that only watches).
// The server never runs the fight: both phones run the same deterministic simulation and the
// server only relays inputs (lockstep), so it stays tiny and works on any laptop.

export const ROOM_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I / O (look like 1 / 0)
export const INPUT_DELAY = 4; // frames (~67 ms) of input delay, hides Wi-Fi jitter
export const FIGHTER_IDS = ['foxy', 'bolt', 'mimi', 'bruno', 'noct'];
const NAME_MAX = 10;
const clamp = (v, lo, hi, fallback) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback; };
export function cleanBoothRules(raw = {}) {
  return {
    roundSeconds: clamp(raw.roundSeconds, 20, 60, 35),
    roundsToWin: 2,
    maxMatchSeconds: clamp(raw.maxMatchSeconds, 60, 180, 120),
    suddenDeathSeconds: 10,
    lobbyReadySeconds: 20,
  };
}

export function cleanName(raw, fallback) {
  const n = String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9 _.-]/g, '')
    .trim()
    .slice(0, NAME_MAX);
  return n || fallback;
}

export class RoomHub {
  constructor({ rng = Math.random, now = () => Date.now() } = {}) {
    this.rooms = new Map();
    this.rng = rng;
    this.now = now;
    this.nextId = 1;
  }

  newCode() {
    for (let tries = 0; tries < 1000; tries++) {
      let c = '';
      for (let i = 0; i < 4; i++) c += ROOM_LETTERS[Math.floor(this.rng() * ROOM_LETTERS.length)];
      if (!this.rooms.has(c)) return c;
    }
    throw new Error('no free room code');
  }

  /** client: { id, send(msg) }. Returns the room. */
  create(client, { role = 'player', name, booth = false, expected = null, rules = null } = {}) {
    this.leave(client);
    const code = this.newCode();
    const reserved = booth && Array.isArray(expected)
      ? expected.slice(0, 2).map((n, i) => cleanName(n, `P${i + 1}`))
      : null;
    const room = {
      code,
      seats: [null, null],
      screens: new Set(),
      match: 0,
      playing: false,
      created: this.now(),
      booth: Boolean(booth && reserved?.length === 2),
      expected: reserved?.length === 2 ? reserved : null,
      rules: booth ? cleanBoothRules(rules ?? {}) : null,
      callDeadline: null,
    };
    if (room.booth) room.callDeadline = this.now() + room.rules.lobbyReadySeconds * 1000;
    this.rooms.set(code, room);
    if (role === 'screen') {
      room.screens.add(client);
      client.room = room;
      client.side = -1;
      client.send({ t: 'room', code, you: -1, booth: room.booth, expected: room.expected, rules: room.rules, callDeadline: room.callDeadline });
    } else this.sit(room, client, 0, name);
    this.broadcastLobby(room);
    return room;
  }

  join(client, { code, name, role = 'player' } = {}) {
    const room = this.rooms.get(String(code ?? '').toUpperCase().trim());
    if (!room) return client.send({ t: 'error', code: 'no-room', msg: 'Room not found. Check the code.' });
    if (client.room === room) return this.broadcastLobby(room);
    this.leave(client);
    if (role === 'screen') {
      room.screens.add(client);
      client.room = room;
      client.side = -1;
      client.send({ t: 'room', code: room.code, you: -1, booth: room.booth, expected: room.expected, rules: room.rules, callDeadline: room.callDeadline });
      if (room.playing) client.send(room.startMsg); // a screen can watch from the next frame on
      return this.broadcastLobby(room);
    }
    if (room.playing) return client.send({ t: 'error', code: 'busy', msg: 'A fight is running in this room. Try again after it.' });
    let free;
    if (room.booth) {
      const wanted = cleanName(name, '');
      free = room.expected.indexOf(wanted);
      if (free === -1) {
        return client.send({
          t: 'error',
          code: 'booth-reserved',
          msg: `This booth room is reserved for ${room.expected[0]} and ${room.expected[1]}. Enter your queue name exactly.`,
        });
      }
      if (room.seats[free]) return client.send({ t: 'error', code: 'seat-taken', msg: `${wanted} is already connected. Ask the operator if that is not you.` });
    } else {
      free = room.seats.findIndex((s) => s === null);
      if (free === -1) return client.send({ t: 'error', code: 'full', msg: 'This room already has two players.' });
    }
    this.sit(room, client, free, room.booth ? room.expected[free] : name);
    this.broadcastLobby(room);
  }

  sit(room, client, side, name) {
    room.seats[side] = { client, name: cleanName(name, `P${side + 1}`), fighter: null, ready: false };
    client.room = room;
    client.side = side;
    client.send({ t: 'room', code: room.code, you: side, booth: room.booth, expected: room.expected, rules: room.rules, callDeadline: room.callDeadline });
  }

  pick(client, { fighter, ready, name } = {}) {
    const room = client.room;
    const seat = room?.seats[client.side];
    if (!seat || room.playing) return;
    if (fighter !== undefined) seat.fighter = FIGHTER_IDS.includes(fighter) ? fighter : null;
    if (name !== undefined && !room.booth) seat.name = cleanName(name, seat.name);
    seat.ready = Boolean(ready) && seat.fighter !== null;
    this.broadcastLobby(room);
    if (room.seats.every((s) => s?.ready)) this.start(room);
  }

  start(room) {
    room.playing = true;
    room.callDeadline = null;
    room.match += 1;
    room.startMsg = {
      t: 'start',
      match: room.match,
      picks: room.seats.map((s) => s.fighter),
      names: room.seats.map((s) => s.name),
      delay: INPUT_DELAY,
      seed: Math.floor(this.rng() * 2 ** 31),
      booth: room.booth,
      expected: room.expected,
      rules: room.rules,
    };
    room.inputs = []; // kept so a screen that joins late could catch up
    for (const s of room.seats) s.ready = false;
    this.send(room, room.startMsg);
    this.broadcastLobby(room);
  }

  /** Relay one input frame to everyone else in the room. */
  input(client, { f, b, m } = {}) {
    const room = client.room;
    if (!room?.playing || client.side < 0 || m !== room.match) return;
    if (!Number.isInteger(f) || f < 0 || !Number.isInteger(b)) return;
    const msg = { t: 'in', s: client.side, f, b: b & 0xff, m };
    this.send(room, msg, client);
  }

  /** Both phones report the end; the room goes back to the lobby. */
  end(client, { m } = {}) {
    const room = client.room;
    if (!room || m !== room.match || !room.playing) return;
    // In booth KOTH the watcher screen is the result authority. Phone end
    // messages cannot reopen the lobby early or create a rematch bypass.
    if (room.booth && client.side !== -1) return;
    room.playing = false;
    this.broadcastLobby(room);
  }

  /**
   * Booth KOTH advance: the watcher screen creates the next reserved room,
   * the champion phone is invited straight into it, and the loser is sent out
   * to the queue. The challenger scans the new QR shown on the big screen.
   */
  advanceBooth(client, { expected = null, champion = null, keep = null, rules = null, reason = null } = {}) {
    const old = client.room;
    if (!old?.booth || client.side !== -1) return client.send({ t: 'error', code: 'booth-screen-only', msg: 'Only the booth screen can open the next KOTH room.' });
    const reserved = Array.isArray(expected) ? expected.slice(0, 2).map((n, i) => cleanName(n, `P${i + 1}`)) : [];
    if (reserved.length !== 2) return client.send({ t: 'error', code: 'booth-waiting', msg: 'Waiting for the next challenger.' });
    const oldSeats = old.seats.map((s) => s && { client: s.client, name: s.name });
    const champ = cleanName(champion, reserved[0]);
    const keepNames = new Set((Array.isArray(keep) ? keep : [champ]).map((n) => cleanName(n, '')).filter((n) => reserved.includes(n)));
    // Detach the screen first so create() does not broadcast a half-empty old lobby.
    old.screens.delete(client);
    client.room = null;
    client.side = undefined;
    const room = this.create(client, { role: 'screen', booth: true, expected: reserved, rules: rules ?? old.rules });
    for (const seat of oldSeats) {
      if (!seat) continue;
      if (keepNames.has(seat.name)) {
        seat.client.send({ t: 'booth-next', code: room.code, name: seat.name, expected: reserved });
      } else {
        seat.client.send({ t: 'booth-out', name: seat.name, champion: champ, expected: reserved, reason });
      }
    }
    if (old.seats.every((s) => s === null) && old.screens.size === 0) this.rooms.delete(old.code);
    return room;
  }

  /** Booth watcher releases the loser while the champion waits for a challenger. */
  releaseBoothLoser(client, { champion = null, keep = null, reason = null } = {}) {
    const room = client.room;
    if (!room?.booth || client.side !== -1) return;
    const champ = cleanName(champion, '');
    const keepNames = new Set((Array.isArray(keep) ? keep : [champ]).map((n) => cleanName(n, '')).filter(Boolean));
    room.playing = false;
    room.callDeadline = null;
    room.seats.forEach((seat, side) => {
      if (!seat || keepNames.has(seat.name)) return;
      seat.client.send({ t: 'booth-out', name: seat.name, champion: champ, expected: null, reason });
      seat.client.room = null;
      seat.client.side = undefined;
      room.seats[side] = null;
    });
    this.broadcastLobby(room);
  }

  leave(client) {
    const room = client.room;
    if (!room) return;
    client.room = null;
    if (client.side >= 0 && room.seats[client.side]?.client === client) {
      room.seats[client.side] = null;
      if (room.playing) {
        room.playing = false;
        this.send(room, { t: 'left', s: client.side, m: room.match });
      }
    }
    room.screens.delete(client);
    client.side = undefined;
    if (room.seats.every((s) => s === null) && room.screens.size === 0) this.rooms.delete(room.code);
    else this.broadcastLobby(room);
  }

  lobbyMsg(room) {
    return {
      t: 'lobby',
      code: room.code,
      playing: room.playing,
      booth: room.booth,
      expected: room.expected,
      rules: room.rules,
      callDeadline: room.callDeadline,
      serverNow: this.now(),
      screens: room.screens.size,
      seats: room.seats.map((s) => (s ? { name: s.name, fighter: s.fighter, ready: s.ready } : null)),
    };
  }

  broadcastLobby(room) {
    this.send(room, this.lobbyMsg(room));
  }

  send(room, msg, except = null) {
    for (const s of room.seats) if (s && s.client !== except) s.client.send(msg);
    for (const c of room.screens) if (c !== except) c.send(msg);
  }

  handle(client, msg) {
    if (!msg || typeof msg !== 'object') return;
    switch (msg.t) {
      case 'create':
        return this.create(client, msg);
      case 'join':
        return this.join(client, msg);
      case 'pick':
        return this.pick(client, msg);
      case 'in':
        return this.input(client, msg);
      case 'end':
        return this.end(client, msg);
      case 'booth-advance':
        return this.advanceBooth(client, msg);
      case 'booth-release':
        return this.releaseBoothLoser(client, msg);
      case 'leave':
        return this.leave(client);
      case 'ping':
        return client.send({ t: 'pong', at: msg.at });
      default:
    }
  }
}
