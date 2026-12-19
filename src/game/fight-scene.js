// One match on screen: owns the simulation, CPU, effects, HUD and arena drawing.

import { STAGE } from '../core/config.js';
import { CpuController, cpuProfileFor } from '../core/cpu.js';
import { effectsScale } from './settings.js';
import { createMatch, stepMatch, takeEvents } from '../core/match.js';
import { Arena } from '../render/arena.js';
import { Effects } from '../render/effects.js';
import { drawFighter, drawShadow } from '../render/fighter-renderer.js';
import { Hud } from '../render/hud.js';
import { drawSpriteFighter } from '../render/sprite-fighter.js';
import { drawFrameFighter } from '../render/frame-fighter.js';
import { say } from '../audio/announcer.js';
import { linesForMatchEvent } from '../audio/announcer-lines.js';
import { playSfx } from '../audio/sfx.js';
import { fighterSay, loadFighterClips } from '../audio/fighter-voice.js';
import { EMPTY_INPUT, resetFighterForRound } from '../core/fighter.js';
import { portraitCameraTarget } from './layout.js';
import {
  createTrainingState,
  currentTrainingTrial,
  recordTrainingHit,
  resetTrainingTrial as resetTrainingTrialState,
  tickTraining,
  trainingTokenForHit,
  trainingTokenLabel,
} from './training.js';

export class FightScene {
  /**
   * @param {{p1:string,p2:string,mode:'cpu'|'versus'|'training',input:import('../input/input-manager.js').InputManager,
   *          arena?:Arena, onEvent?:(e:object)=>void}} opts
   */
  constructor({ p1, p2, mode, input, arena, onEvent, labels, net = null, settings = null, ruleset = null }) {
    this.ruleset = ruleset;
    this.settings = settings ?? {};
    this.net = net; // Lockstep for phone vs phone (mode 'net')
    this.labels = labels ?? ['P1', mode === 'cpu' ? 'CPU' : mode === 'training' ? 'DUMMY' : 'P2'];
    this.mode = mode;
    this.input = input;
    this.arena = arena ?? new Arena();
    this.arena.setSettings(this.settings); // crowd/confetti follow reduce motion + performance
    this.onEvent = onEvent ?? (() => {});
    this.effects = new Effects({ reduceMotion: Boolean(this.settings.reduceMotion), particleScale: effectsScale(this.settings) });
    this.hud = new Hud({ colorblindHp: Boolean(this.settings.colorblindHp), reduceMotion: Boolean(this.settings.reduceMotion) });
    this.time = 0;
    this.paused = false;
    this.start(p1, p2);
  }

  start(p1, p2) {
    loadFighterClips();
    this.match = createMatch({ p1, p2, ruleset: this.ruleset });
    this.training = this.mode === 'training' ? createTrainingState() : null;
    this.trainingJumpFrame = -999;
    if (this.training) {
      this.match.training = true;
      this.match.phase = 'fighting';
      this.match.phaseFrame = 0;
      this.match.timerFrames = 60 * 60;
    }
    // Demo/attract always plays at normal so the booth show never changes.
    this.cpu = this.mode === 'cpu' || this.mode === 'demo'
      ? new CpuController({ profile: cpuProfileFor(this.mode === 'demo' ? 'normal' : this.settings.difficulty) })
      : null;
    this.cpu1 = this.mode === 'demo' ? new CpuController() : null; // attract demo: CPU vs CPU
    this.effects.clear();
    this.camera = null; // portrait touch camera, snapped on first draw
    this.hud.reset(this.match, this.labels);
    this.prev = this.match.fighters.map((f) => ({ y: f.y, state: f.state }));
    this.input.clearPressed();
    if (this.training) {
      takeEvents(this.match); // no VS intro in training; go straight to the lesson
    } else {
      this.handleEvents(takeEvents(this.match));
    }
  }

  get done() {
    return this.match.phase === 'done';
  }

  update() {
    if (this.paused) return;
    if (this.net) return this.updateNet();
    this.time += 1;
    const [a, b] = this.match.fighters;
    const p1 = this.cpu1 ? this.cpu1.getInput(a, b) : this.input.sample(0);
    if (this.cpu1) this.input.sample(0);
    const p2 = this.training ? EMPTY_INPUT : this.cpu ? this.cpu.getInput(b, a) : this.input.sample(1);
    if (this.cpu || this.training) this.input.sample(1); // keep P2 keys from piling up
    this.step([p1, p2]);
  }

  /** Phone vs phone: run a frame only when both phones' inputs for it have arrived. */
  updateNet() {
    const net = this.net;
    net.pump(() => this.input.sample(0)); // this phone's controls are always the P1 set
    if (!net.ready()) {
      net.stalls += 1;
      return;
    }
    this.step(net.take());
    // a watching screen that fell behind catches up a little faster
    for (let extra = 0; net.side < 0 && extra < 2 && net.backlog() > 6; extra++) this.step(net.take());
  }

  step(inputs) {
    this.time += 1;
    if (this.training) {
      tickTraining(this.training, this.match.frame + 1);
      for (const f of this.match.fighters) f.hp = f.maxHp;
    }
    stepMatch(this.match, inputs);
    this.handleEvents(takeEvents(this.match));
    if (this.training) this.enforceTrainingState();
    this.trackMovementFx();
    this.effects.update();
    this.hud.update(this.match);
  }

  enforceTrainingState() {
    this.match.phase = 'fighting';
    this.match.timerFrames = 60 * 60;
    this.match.wins = [0, 0];
    this.match.winner = null;
    this.match.roundResult = null;
    this.match.fighters[0].meter = 100; // training: skill always ready to practise
    for (const f of this.match.fighters) {
      f.hp = f.maxHp;
      if (f.state === 'ko' || f.state === 'win') {
        f.state = 'idle';
        f.stateFrame = 0;
        f.stun = 0;
        f.vx = 0;
        f.vy = 0;
        f.y = 0;
      }
    }
  }

  resetTrainingPositions() {
    for (const f of this.match.fighters) resetFighterForRound(f);
    this.prev = this.match.fighters.map((f) => ({ y: f.y, state: f.state }));
    this.hud.trail = this.match.fighters.map((f) => f.hp);
    this.input.clearPressed();
    this.trainingJumpFrame = -999;
  }

  resetTrainingTrial() {
    if (!this.training) return;
    resetTrainingTrialState(this.training, this.match.frame);
    this.resetTrainingPositions();
    this.enforceTrainingState();
  }

  recordTrainingEvent(e) {
    if (!this.training || e.attackerSide !== 0 || e.blocked) return;
    const attacker = this.match.fighters[0];
    const jumpedIn = attacker.y > 2 || this.match.frame - this.trainingJumpFrame <= 75;
    const token = trainingTokenForHit(e.move, jumpedIn);
    this.trainingJumpFrame = -999;
    const result = recordTrainingHit(this.training, token, this.match.frame);
    if (result.type === 'complete') {
      playSfx('win');
      this.arena.cheer(1.2);
      this.resetTrainingPositions();
    } else if (result.type === 'progress') {
      playSfx('confirm');
    } else if (result.type === 'reset') {
      playSfx('back');
    }
  }

  trackMovementFx() {
    this.match.fighters.forEach((f, i) => {
      const prev = this.prev[i];
      const id = f.def.id;
      if (i === 0 && this.training && f.state === 'jump' && prev.state !== 'jump') {
        this.trainingJumpFrame = this.match.frame;
      }
      if (f.state !== prev.state) {
        if (f.state === 'ko') fighterSay(id, 'ko', i, { force: true });
        if (f.state === 'win') fighterSay(id, 'win', i, { force: true });
      }
      if (f.state === 'attack' && prev.state !== 'attack') {
        fighterSay(id, f.move === 'punch' ? 'punch' : 'kick', i);
      }
      if (prev.y <= 0 && f.y > 0 && f.state === 'jump') {
        fighterSay(id, 'jump', i);
        playSfx('jump');
        this.effects.dust(f.x, STAGE.floorY);
      }
      if (prev.y > 0 && f.y <= 0) this.effects.dust(f.x, STAGE.floorY, f.state === 'ko' ? f.vx * 0.3 : 0);
      if (f.state === 'attack' && f.stateFrame === 1 && prev.state !== 'attack') playSfx('whiff');
      prev.y = f.y;
      prev.state = f.state;
    });
  }

  handleEvents(events) {
    for (const e of events) {
      const lines = linesForMatchEvent(e, this.match);
      if (lines.length) say(lines, { interrupt: e.type === 'announce' && e.style === 'ko' });
      switch (e.type) {
        case 'announce':
          this.hud.announce(e);
          break;
        case 'sfx':
          playSfx(e.name);
          break;
        case 'hit':
          {
          // Damage numbers float above the defender's head so no face is ever covered.
          const d = this.match.fighters[e.side];
          if (!e.blocked && d.hp > 0) fighterSay(d.def.id, 'hurt', e.side, { force: e.heavy });
          const headTop = STAGE.floorY - d.y - 165 * d.def.scale;
          this.effects.hitSpark(e.x, STAGE.floorY - e.y, e, Math.max(130, headTop - 14));
          this.recordTrainingEvent(e);
        }
          break;
        case 'skillCast': {
          const caster = this.match.fighters[e.side];
          const headTop = STAGE.floorY - caster.y - 165 * caster.def.scale;
          this.effects.skillCast(e.x, e.y, e.skill, e.direction, Math.max(272, headTop - 25));
          this.arena.cheer(0.55);
          break;
        }
        case 'skillClash':
          this.effects.skillClash(e.x, e.y);
          break;
        case 'shake':
          this.effects.shake(e.power);
          this.arena.cheer(e.power / 10);
          break;
        case 'roundEnd':
          this.arena.cheer(1.2);
          break;
        default:
          break;
      }
      this.onEvent(e);
    }
  }

  /** Crowd gets louder when someone is close to a KO. */
  hype() {
    const minHp = Math.min(...this.match.fighters.map((f) => f.hp / f.maxHp));
    return this.match.phase === 'fighting' ? Math.max(0, 1 - minHp) * 0.8 : 0.9;
  }

  /**
   * Portrait touch fights draw in screen pixels: a smoothed camera zooms the
   * world toward both fighters inside the viewport above the control deck,
   * then the HUD plate is drawn full-width so it never crops. Every other
   * view keeps the stage-coordinate transform applied by the caller.
   */
  draw(ctx, layout = null) {
    if (layout?.portrait && layout.touch) {
      const camera = this.portraitCamera(layout);
      ctx.save();
      ctx.beginPath();
      ctx.rect(layout.x, layout.y, layout.w, layout.viewportH);
      ctx.clip();
      ctx.translate(layout.x + layout.w / 2, layout.y + layout.viewportH / 2);
      ctx.scale(layout.scale * camera.zoom, layout.scale * camera.zoom);
      ctx.translate(-camera.cx, -camera.cy);
      this.drawWorld(ctx);
      ctx.restore();
      this.hud.drawPortrait(ctx, this.match, this.time, layout);
      if (this.training) this.drawTrainingPanelPortrait(ctx, layout);
      return;
    }
    this.drawWorld(ctx);
    this.hud.draw(ctx, this.match, this.time);
    if (this.training) this.drawTrainingPanel(ctx);
  }

  portraitCamera(layout) {
    const target = portraitCameraTarget(layout, this.match.fighters);
    if (!this.camera || this.settings.reduceMotion) {
      this.camera = { zoom: target.zoom, cx: target.cx, cy: target.cy };
    } else {
      const k = 0.14;
      this.camera.zoom += (target.zoom - this.camera.zoom) * k;
      this.camera.cx += (target.cx - this.camera.cx) * k;
      this.camera.cy += (target.cy - this.camera.cy) * k;
    }
    return this.camera;
  }

  drawWorld(ctx) {
    const shake = this.effects.shakeOffset();
    ctx.save();
    ctx.translate(shake.x, shake.y);
    this.arena.draw(ctx, this.time, this.hype(), this.match);

    const fighters = [...this.match.fighters];
    // glossy floors (theme option) mirror the fighters under the floor line
    this.arena.drawReflections(ctx, (c) => {
      for (const f of fighters) drawFrameFighter(c, f, f.x, STAGE.floorY - f.y, { time: this.time });
    });
    for (const f of fighters) drawShadow(ctx, f.x, STAGE.floorY, f.y, f.def.scale);
    // attacker in front so the strike reads clearly; KO'd fighter behind
    fighters.sort((p, q) => rank(p) - rank(q));
    for (const f of fighters) {
      const opts = { time: this.time, flash: !this.settings.reduceMotion && f.flash > 0 && f.flash % 3 !== 0 && f.state !== 'block' };
      // Roster artwork sprite; the code-drawn rig is only a fallback while images load.
      if (!drawFrameFighter(ctx, f, f.x, STAGE.floorY - f.y, opts) && !drawSpriteFighter(ctx, f, f.x, STAGE.floorY - f.y, opts)) drawFighter(ctx, f, f.x, STAGE.floorY - f.y, opts);
    }
    this.effects.drawProjectiles(ctx, this.match.projectiles, this.time);
    this.effects.draw(ctx);
    if (this.net && this.net.side >= 0 && this.time < 300) this.drawYouMarker(ctx, this.match.fighters[this.net.side]);
    ctx.restore();
  }
}

FightScene.prototype.drawYouMarker = function drawYouMarker(ctx, f) {
  const x = Math.round(f.x);
  const y = Math.round(STAGE.floorY - f.y - (f.def.id === 'bruno' ? 182 : 172)) + Math.round(Math.sin(this.time / 8) * 3);
  ctx.save();
  ctx.font = '14px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0a0d2c';
  ctx.fillText('YOU', x + 2, y + 2);
  ctx.fillStyle = '#ffe14a';
  ctx.fillText('YOU', x, y);
  ctx.beginPath();
  ctx.moveTo(x - 8, y + 6);
  ctx.lineTo(x + 8, y + 6);
  ctx.lineTo(x, y + 15);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

FightScene.prototype.drawTrainingPanel = function drawTrainingPanel(ctx) {
  const state = this.training;
  const trial = currentTrainingTrial(state);
  const panelW = 420;
  const panelH = 104;
  const x = STAGE.width / 2 - panelW / 2;
  const y = 86;
  const font = '"Press Start 2P", "Courier New", monospace';
  ctx.save();
  ctx.fillStyle = 'rgba(10,13,44,0.88)';
  ctx.strokeStyle = '#28dcff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.rect(x, y, panelW, panelH);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff3ea5';
  ctx.fillRect(x, y, panelW, 5);

  ctx.textBaseline = 'middle';
  ctx.font = `10px ${font}`;
  ctx.fillStyle = '#28dcff';
  ctx.textAlign = 'left';
  ctx.fillText('TRAINING COMBO', x + 18, y + 20);
  ctx.fillStyle = '#ffe14a';
  ctx.textAlign = 'right';
  ctx.fillText(`CLEAR ${state.completed}  LV ${state.level}`, x + panelW - 18, y + 20);

  ctx.font = `16px ${font}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(trial.name, STAGE.width / 2, y + 42);

  const labels = trial.sequence.map(trainingTokenLabel);
  ctx.font = `11px ${font}`;
  const widths = labels.map((label) => Math.max(82, ctx.measureText(label).width + 28));
  const gap = 10;
  const totalW = widths.reduce((sum, w) => sum + w, 0) + gap * (widths.length - 1);
  let chipX = STAGE.width / 2 - totalW / 2;
  const chipY = y + 56;
  labels.forEach((label, i) => {
    const w = widths[i];
    const done = i < state.progress;
    const current = i === state.progress;
    const pulse = current && !this.settings.reduceMotion ? 0.72 + Math.sin(this.time * 0.22) * 0.28 : 1;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = done ? '#ffe14a' : current ? '#ff3ea5' : 'rgba(22,32,90,0.95)';
    ctx.strokeStyle = done ? '#ffffff' : current ? '#ffe14a' : '#28dcff';
    ctx.lineWidth = current ? 3 : 2;
    ctx.beginPath();
    ctx.rect(chipX, chipY, w, 28);
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = done ? '#0a0d2c' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(label, chipX + w / 2, chipY + 15);
    chipX += w + gap;
  });

  const message = this.match.frame <= state.messageUntilFrame
    ? state.message
    : 'DUMMY NEVER ATTACKS - SKILL METER FULL';
  ctx.font = `9px ${font}`;
  ctx.fillStyle = '#ffe14a';
  ctx.textAlign = 'center';
  ctx.fillText(message, STAGE.width / 2, y + 96);
  ctx.restore();
};

/** Portrait training panel in screen pixels, below the HUD plate. */
FightScene.prototype.drawTrainingPanelPortrait = function drawTrainingPanelPortrait(ctx, layout) {
  const state = this.training;
  const trial = currentTrainingTrial(state);
  const panelW = Math.min(layout.w - 20, 336);
  const panelH = 78;
  const x = layout.x + layout.w / 2 - panelW / 2;
  const y = layout.y + 104;
  const font = '"Press Start 2P", "Courier New", monospace';
  ctx.save();
  ctx.fillStyle = 'rgba(10,13,44,0.9)';
  ctx.strokeStyle = '#28dcff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.rect(x, y, panelW, panelH); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff3ea5';
  ctx.fillRect(x, y, panelW, 4);
  ctx.textBaseline = 'middle';
  ctx.font = `8px ${font}`;
  ctx.fillStyle = '#28dcff';
  ctx.textAlign = 'left';
  ctx.fillText('TRAINING COMBO', x + 10, y + 14);
  ctx.fillStyle = '#ffe14a';
  ctx.textAlign = 'right';
  ctx.fillText(`CLEAR ${state.completed} LV ${state.level}`, x + panelW - 10, y + 14);
  ctx.font = `14px ${font}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(trial.name, x + panelW / 2, y + 32);

  const labels = trial.sequence.map(trainingTokenLabel);
  ctx.font = `9px ${font}`;
  const widths = labels.map((label) => Math.max(62, ctx.measureText(label).width + 20));
  const gap = 7;
  const totalW = widths.reduce((sum, w) => sum + w, 0) + gap * (widths.length - 1);
  let chipX = x + panelW / 2 - totalW / 2;
  labels.forEach((label, i) => {
    const w = widths[i];
    const done = i < state.progress;
    const current = i === state.progress;
    ctx.globalAlpha = current && !this.settings.reduceMotion ? 0.72 + Math.sin(this.time * 0.22) * 0.28 : 1;
    ctx.fillStyle = done ? '#ffe14a' : current ? '#ff3ea5' : 'rgba(22,32,90,0.95)';
    ctx.strokeStyle = done ? '#ffffff' : current ? '#ffe14a' : '#28dcff';
    ctx.lineWidth = current ? 2.5 : 1.5;
    ctx.beginPath(); ctx.rect(chipX, y + 46, w, 22); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = done ? '#0a0d2c' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(label, chipX + w / 2, y + 58);
    chipX += w + gap;
  });
  ctx.restore();
};

function rank(f) {
  if (f.state === 'ko') return 0;
  if (f.state === 'attack') return 2;
  return 1;
}
