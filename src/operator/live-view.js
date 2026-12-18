// Draws the participants' fight on the operator screen from the snapshots the game
// window sends (~30 per second). Same arena, fighters and HUD as the game itself.
import { STAGE } from '../core/config.js';
import { getFighterDef } from '../core/roster.js';
import { Arena } from '../render/arena.js';
import { drawShadow } from '../render/fighter-renderer.js';
import { drawFrameFighter, preloadFrames } from '../render/frame-fighter.js';
import { Hud } from '../render/hud.js';
import { ROSTER } from '../core/roster.js';

const SCREEN_TEXT = {
  booth: 'BOOTH SCREEN',
  select: 'CHOOSING FIGHTERS',
  vs: 'VS SCREEN',
  winner: 'RESULT SCREEN',
  leaderboard: 'LEADERBOARD',
  title: 'TITLE SCREEN',
};

export class LiveView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    canvas.width = STAGE.width;
    canvas.height = STAGE.height;
    this.arena = new Arena();
    this.hud = new Hud();
    this.frame = null;
    this.frameAt = 0;
    this.screen = 'booth';
    this.idleTime = 0;
    preloadFrames(ROSTER.map((f) => f.id));
  }

  setScreen(screen, theme) {
    this.screen = screen;
    if (theme && theme !== this.arena.theme.id) this.arena.setTheme(theme);
  }

  /** New snapshot from the game. */
  push(snap) {
    if (snap.theme && snap.theme !== this.arena.theme.id) this.arena.setTheme(snap.theme);
    const fresh = !this.frame || this.frame.match.config.p1 !== snap.match.config.p1 || this.frame.match.config.p2 !== snap.match.config.p2;
    snap.match.fighters.forEach((f) => (f.def = getFighterDef(f.def)));
    if (fresh) this.hud.reset(snap.match, snap.labels);
    this.hud.labels = snap.labels ?? this.hud.labels;
    this.hud.update(snap.match);
    this.frame = snap;
    this.frameAt = performance.now();
  }

  announce(e) {
    this.hud.announce(e);
  }

  draw() {
    const { ctx } = this;
    const live = this.frame && this.screen === 'fight' && performance.now() - this.frameAt < 1500;
    ctx.save();
    if (live) {
      const { match, time } = this.frame;
      this.arena.draw(ctx, time, 0.4, match);
      for (const f of match.fighters) drawShadow(ctx, f.x, STAGE.floorY, f.y, f.def.scale);
      const order = [...match.fighters].sort((a, b) => (a.state === 'ko' ? -1 : b.state === 'ko' ? 1 : 0));
      for (const f of order) drawFrameFighter(ctx, f, f.x, STAGE.floorY - f.y, { time });
      this.hud.draw(ctx, match, time);
      if (this.frame.paused) this.label('PAUSED', '#ffe14a');
      if (this.frame.demo) this.label('ATTRACT DEMO', '#ffe14a', 0.7);
    } else {
      this.idleTime += 1;
      this.arena.draw(ctx, this.idleTime, 0.2, null);
      this.label(this.screen === 'fight' ? 'WAITING FOR GAME...' : SCREEN_TEXT[this.screen] ?? 'GAME NOT CONNECTED', '#ffffff');
    }
    ctx.restore();
  }

  label(text, color, y = 0.5) {
    const { ctx } = this;
    ctx.font = '28px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + 40;
    ctx.fillStyle = 'rgba(6,10,42,0.85)';
    ctx.fillRect(STAGE.width / 2 - w / 2, STAGE.height * y - 30, w, 60);
    ctx.fillStyle = color;
    ctx.fillText(text, STAGE.width / 2, STAGE.height * y + 2);
  }
}
