// CPU opponent. decideCpuIntent() is a pure decision function (easy to test);
// CpuController turns intents into frame-by-frame input with a reaction delay.

import { MOVES } from './combat.js';
import { EMPTY_INPUT, canAct, skillReady } from './fighter.js';

export const CPU_PROFILES = Object.freeze({
  easy: Object.freeze({
    reactionFrames: 16,
    blockChance: 0.22,
    jumpChance: 0.03,
    aggression: 0.38,
    retreatChance: 0.22,
    skillChance: 0.2,
  }),
  normal: Object.freeze({
    reactionFrames: 9, // delay before reacting to a new threat
    blockChance: 0.5, // chance to block an incoming attack it notices
    jumpChance: 0.06, // chance per decision to jump in from mid range
    aggression: 0.65, // how often it attacks when in range
    retreatChance: 0.12,
    skillChance: 0.45, // casts its skill at mid range when the meter is ready
  }),
  hard: Object.freeze({
    reactionFrames: 5,
    blockChance: 0.72,
    jumpChance: 0.1,
    aggression: 0.85,
    retreatChance: 0.06,
    skillChance: 0.7,
  }),
});

/** Profile for a difficulty name; unknown names fall back to normal. */
export function cpuProfileFor(difficulty) {
  return CPU_PROFILES[difficulty] ?? CPU_PROFILES.normal;
}

/** Effective reach of a move for a fighter, in stage pixels. */
export function moveReach(fighter, moveId) {
  return MOVES[moveId].reach * fighter.def.stats.reach;
}

function isThreatening(opp, dist) {
  if (opp.state !== 'attack' || !opp.move) return false;
  const move = MOVES[opp.move];
  const reach = move.reach * opp.def.stats.reach;
  const stillComing = opp.moveFrame < move.startup + move.active;
  return stillComing && dist < reach + 40;
}

/**
 * Decide what the CPU wants to do next.
 * Returns { action, frames } where action is one of
 * 'wait' | 'approach' | 'retreat' | 'punch' | 'kick' | 'block' | 'jump'.
 */
export function decideCpuIntent(self, opp, rng, profile = CPU_PROFILES.normal) {
  if (!canAct(self) || opp.state === 'ko') return { action: 'wait', frames: 4 };

  const dist = Math.abs(opp.x - self.x);
  const punchReach = moveReach(self, 'punch');
  const kickReach = moveReach(self, 'kick');

  if (isThreatening(opp, dist) && rng() < profile.blockChance) {
    return { action: 'block', frames: 14 + Math.floor(rng() * 10) };
  }

  if (dist <= punchReach + 6) {
    const r = rng();
    if (r < profile.aggression * 0.6) return { action: 'punch', frames: 1 };
    if (r < profile.aggression) return { action: 'kick', frames: 1 };
    if (r < profile.aggression + profile.retreatChance) return { action: 'retreat', frames: 12 };
    return { action: 'block', frames: 12 };
  }

  // Skill projectile at mid range: far enough that the cast cannot be stuffed
  // for free, close enough that it actually reaches the opponent.
  if (skillReady(self) && dist > kickReach + 30 && dist < 540 && rng() < (profile.skillChance ?? 0.4)) {
    return { action: 'skill', frames: 1 };
  }

  if (dist <= kickReach + 4) {
    const r = rng();
    if (r < profile.aggression * 0.7) return { action: 'kick', frames: 1 };
    if (r < 0.85) return { action: 'approach', frames: 6 };
    return { action: 'wait', frames: 8 };
  }

  if (rng() < profile.jumpChance * (dist < 320 ? 2 : 1)) return { action: 'jump', frames: 1 };
  if (rng() < 0.08) return { action: 'wait', frames: 10 };
  return { action: 'approach', frames: 10 + Math.floor(rng() * 12) };
}

/** Translate an intent into one frame of input. `first` is true on the intent's first frame. */
export function intentToInput(intent, self, opp, first) {
  const toward = Math.sign(opp.x - self.x) || self.facing;
  const input = { ...EMPTY_INPUT };
  switch (intent.action) {
    case 'approach':
      input[toward > 0 ? 'right' : 'left'] = true;
      break;
    case 'retreat':
      input[toward > 0 ? 'left' : 'right'] = true;
      break;
    case 'block':
      input.block = true;
      break;
    case 'jump':
      input.up = true;
      input[toward > 0 ? 'right' : 'left'] = true;
      break;
    case 'punch':
      input.punch = first;
      break;
    case 'kick':
      input.kick = first;
      break;
    case 'skill':
      input.skill = first;
      break;
    default:
      break;
  }
  return input;
}

export class CpuController {
  constructor({ rng = Math.random, profile = CPU_PROFILES.normal } = {}) {
    this.rng = rng;
    this.profile = profile;
    this.intent = { action: 'wait', frames: 30 };
    this.framesLeft = 30;
    this.first = true;
    this.reactTimer = -1;
    this.airPunchPlanned = false;
  }

  /** Called once per simulation frame. */
  getInput(self, opp) {
    const dist = Math.abs(opp.x - self.x);

    // Notice an incoming attack, then react after a human-like delay.
    if (this.reactTimer < 0 && isThreatening(opp, dist) && this.intent.action !== 'block') {
      this.reactTimer = this.profile.reactionFrames;
    }
    if (this.reactTimer >= 0) {
      this.reactTimer -= 1;
      if (this.reactTimer < 0) this.framesLeft = 0; // force a fresh decision now
    }

    // Jump-in attack: kick on the way down when close enough.
    if (self.state === 'jump' && !self.airAttackUsed && self.vy < 2 && dist < moveReach(self, 'kick') + 20) {
      return { ...EMPTY_INPUT, kick: true };
    }

    if (this.framesLeft <= 0) {
      this.intent = decideCpuIntent(self, opp, this.rng, this.profile);
      this.framesLeft = this.intent.frames;
      this.first = true;
    }
    const input = intentToInput(this.intent, self, opp, this.first);
    this.first = false;
    this.framesLeft -= 1;
    return input;
  }
}
