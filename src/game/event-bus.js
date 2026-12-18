// Tiny publish/subscribe bus. App-level hooks for future booth features:
//   'screen'      { name }
//   'matchStart'  { p1, p2, mode }
//   'roundEnd'    { round, winner, reason }
//   'matchEnd'    { p1, p2, mode, winner, wins }
// A KOTH queue, operator panel, leaderboard or QR winner card can subscribe here
// without changing the fight code.

export class EventBus {
  constructor() {
    this.handlers = new Map();
  }

  on(type, fn) {
    if (!this.handlers.has(type)) this.handlers.set(type, new Set());
    this.handlers.get(type).add(fn);
    return () => this.handlers.get(type)?.delete(fn);
  }

  emit(type, payload) {
    for (const fn of this.handlers.get(type) ?? []) fn(payload);
  }
}
