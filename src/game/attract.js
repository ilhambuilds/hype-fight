// Arcade attract loop, like a cabinet left alone at a booth:
//   title (idle IDLE_MS) -> demo fight CPU vs CPU (max DEMO_MS or until it ends)
//   -> leaderboard (BOARD_MS, only if anyone has played) -> title -> ...
// Any button, key or tap leaves the loop and returns to the title menu.
// Pure state machine: the App feeds it time and the current screen.

export const ATTRACT = Object.freeze({ IDLE_MS: 20000, DEMO_MS: 45000, BOARD_MS: 9000 });

export class AttractCycle {
  constructor(timing = ATTRACT) {
    this.t = timing;
    this.step = 'off'; // off | demo | board
    this.since = 0;
    this.lastActivity = 0;
  }

  /** A person did something: stop the loop. Returns true if the loop was running. */
  activity(now) {
    this.lastActivity = now;
    const was = this.step !== 'off';
    this.step = 'off';
    return was;
  }

  get running() {
    return this.step !== 'off';
  }

  /**
   * @param {{screen:string, modal:boolean, demoDone:boolean, hasBoard:boolean}} s
   * @returns {null|'demo'|'board'|'title'} what the app should show next
   */
  tick(now, s) {
    if (this.step === 'off') {
      if (s.screen === (s.home ?? 'title') && !s.modal && now - this.lastActivity >= this.t.IDLE_MS) {
        this.step = 'demo';
        this.since = now;
        return 'demo';
      }
      return null;
    }
    if (this.step === 'demo' && (s.demoDone || now - this.since >= this.t.DEMO_MS)) {
      this.since = now;
      if (s.hasBoard) {
        this.step = 'board';
        return 'board';
      }
      return this.toTitle(now);
    }
    if (this.step === 'board' && now - this.since >= this.t.BOARD_MS) return this.toTitle(now);
    return null;
  }

  toTitle(now) {
    this.step = 'off';
    this.lastActivity = now;
    return 'title';
  }
}
