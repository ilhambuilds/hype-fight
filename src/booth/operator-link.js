// Link between the game window (participants' monitor) and operator.html (the
// operator's monitor) on the same PC. Uses BroadcastChannel, so it works offline
// with no server. The game window owns the booth data; the operator screen sends
// commands and receives the booth state plus a live copy of the fight.

export const CHANNEL = 'hypefight-booth-v1';
export const LINK_TIMEOUT_MS = 5000;
export const PING_MS = 1500;

export function openChannel() {
  return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL);
}

/** Only what the renderers need; fighter defs travel as their id. */
export function frameSnapshot(scene, extra = {}) {
  const m = scene.match;
  return {
    type: 'frame',
    ...extra,
    time: scene.time,
    labels: scene.labels,
    match: {
      round: m.round,
      wins: m.wins,
      phase: m.phase,
      phaseFrame: m.phaseFrame,
      timerFrames: m.timerFrames,
      hitstop: m.hitstop,
      roundResult: m.roundResult,
      winner: m.winner,
      config: m.config,
      frame: m.frame,
      fighters: m.fighters.map((f) => ({ ...f, def: f.def.id, lastHit: null, buffer: null })),
    },
  };
}

/** Game side: answers the operator screen and tells it what is happening. */
export class GameLink {
  /** @param handlers {{ command:(name,args)=>any, key:(code,down)=>void, state:()=>object, onLinkChange:(linked)=>void }} */
  constructor(handlers, channel = openChannel(), clock = () => Date.now()) {
    this.h = handlers;
    this.ch = channel;
    this.clock = clock;
    this.lastSeen = -Infinity;
    this.wasLinked = false;
    if (this.ch) this.ch.onmessage = (e) => this.receive(e.data);
  }

  get linked() {
    return this.clock() - this.lastSeen < LINK_TIMEOUT_MS;
  }

  receive(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'ping' || msg.type === 'hello') {
      this.lastSeen = this.clock();
      this.checkLink();
      this.post({ type: 'pong' });
      if (msg.type === 'hello') this.sendState();
      return;
    }
    if (msg.type === 'bye') {
      this.lastSeen = -Infinity;
      this.checkLink();
      return;
    }
    if (msg.type === 'key') {
      this.h.key?.(String(msg.code), Boolean(msg.down));
      return;
    }
    if (msg.type === 'cmd') {
      this.lastSeen = this.clock();
      this.checkLink();
      let reply;
      try {
        reply = this.h.command(msg.name, msg.args ?? {}) ?? { ok: true };
      } catch (err) {
        reply = { ok: false, msg: String(err?.message ?? err) };
      }
      this.post({ type: 'ack', id: msg.id, ...reply });
      this.sendState();
    }
  }

  /** Call regularly: notices when the operator screen goes away. */
  checkLink() {
    const now = this.linked;
    if (now !== this.wasLinked) {
      this.wasLinked = now;
      this.h.onLinkChange?.(now);
    }
  }

  sendState() {
    this.post({ type: 'state', ...this.h.state() });
  }

  post(msg) {
    try {
      this.ch?.postMessage(msg);
    } catch {
      /* closed channel */
    }
  }
}
