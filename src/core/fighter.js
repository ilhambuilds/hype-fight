// Fighter state machine and physics. DOM-free.
//
// States: idle | walk | jump | attack | block | hit | ko | win
// Input shape (one frame): { left, right, up, block, punch, kick, skill }
//   left/right/up/block are "held"; punch/kick/skill are "pressed this frame".

import { MAX_HP, PHYSICS, STAGE } from './config.js';
import { METER_MAX, MOVES, SKILL_COST, moveTotalFrames } from './combat.js';

export const EMPTY_INPUT = Object.freeze({
  left: false,
  right: false,
  up: false,
  block: false,
  punch: false,
  kick: false,
  skill: false,
});

const ATTACK_BUFFER_FRAMES = 7;

export function createFighter(def, side) {
  const f = {
    def,
    side, // 0 = left player (P1), 1 = right player (P2 / CPU)
    x: 0,
    y: 0, // height above the floor
    vx: 0,
    vy: 0,
    facing: side === 0 ? 1 : -1,
    hp: MAX_HP,
    maxHp: MAX_HP,
    meter: 0, // HYPE meter 0..100, persists across rounds of a match
    state: 'idle',
    stateFrame: 0,
    move: null,
    moveFrame: 0,
    moveHit: false,
    stun: 0,
    airAttackUsed: false,
    buffer: null,
    bufferFrames: 0,
    flash: 0,
    walkPhase: 0,
    lastHit: null,
  };
  resetFighterForRound(f);
  return f;
}

export function resetFighterForRound(f) {
  const center = STAGE.width / 2;
  f.x = f.side === 0 ? center - STAGE.startOffset : center + STAGE.startOffset;
  f.y = 0;
  f.vx = 0;
  f.vy = 0;
  f.facing = f.side === 0 ? 1 : -1;
  f.hp = f.maxHp;
  f.move = null;
  f.moveFrame = 0;
  f.moveHit = false;
  f.stun = 0;
  f.airAttackUsed = false;
  f.buffer = null;
  f.bufferFrames = 0;
  f.flash = 0;
  f.lastHit = null;
  setState(f, 'idle');
}

export function setState(f, state) {
  if (f.state !== state) {
    f.state = state;
    f.stateFrame = 0;
  }
}

export function isGrounded(f) {
  return f.y <= 0 && f.vy <= 0;
}

/** True when the fighter is free to take a new action this frame. */
export function canAct(f) {
  if (f.state === 'idle' || f.state === 'walk') return true;
  if (f.state === 'block') return f.stun <= 0;
  if (f.state === 'jump') return !f.airAttackUsed;
  return false;
}

export function gainMeter(f, amount) {
  f.meter = Math.max(0, Math.min(METER_MAX, (f.meter ?? 0) + amount));
  return f.meter;
}

export const skillReady = (f) => (f.meter ?? 0) >= SKILL_COST;

export function startAttack(f, moveId) {
  if (moveId === 'skill') {
    if (!skillReady(f) || !isGrounded(f)) return false;
    f.meter -= SKILL_COST;
  }
  setState(f, 'attack');
  f.stateFrame = 0;
  f.move = moveId;
  f.moveFrame = 0;
  f.moveHit = false;
  if (isGrounded(f)) f.vx = 0;
  else f.airAttackUsed = true;
  return true;
}

function endAttack(f) {
  f.move = null;
  f.moveFrame = 0;
  setState(f, isGrounded(f) ? 'idle' : 'jump');
}

function clampToStage(f) {
  f.x = Math.max(STAGE.minX, Math.min(STAGE.maxX, f.x));
}

function onLand(f) {
  f.y = 0;
  f.vy = 0;
  f.airAttackUsed = false;
  if (f.state === 'jump') setState(f, 'idle');
  else if (f.state === 'attack') endAttack(f);
  else if (f.state === 'ko') f.vx *= 0.45;
}

export function stepPhysics(f) {
  if (f.y > 0 || f.vy > 0) {
    f.vy -= PHYSICS.gravity;
    f.y += f.vy;
    f.x += f.vx;
    if (f.y <= 0) onLand(f);
  } else {
    f.x += f.vx;
    if (f.state !== 'walk') {
      f.vx *= PHYSICS.groundFriction;
      if (Math.abs(f.vx) < 0.05) f.vx = 0;
    }
  }
  clampToStage(f);
}

function bufferAttack(f, input) {
  if (input.skill) {
    f.buffer = 'skill';
    f.bufferFrames = ATTACK_BUFFER_FRAMES;
  } else if (input.punch) {
    f.buffer = 'punch';
    f.bufferFrames = ATTACK_BUFFER_FRAMES;
  } else if (input.kick) {
    f.buffer = 'kick';
    f.bufferFrames = ATTACK_BUFFER_FRAMES;
  } else if (f.bufferFrames > 0) {
    f.bufferFrames -= 1;
    if (f.bufferFrames === 0) f.buffer = null;
  }
}

/** Advance one fighter by one frame. */
export function updateFighter(f, input, opponent) {
  f.stateFrame += 1;
  if (f.flash > 0) f.flash -= 1;
  bufferAttack(f, input);

  switch (f.state) {
    case 'ko':
    case 'win':
      stepPhysics(f);
      return;
    case 'hit':
      f.stun -= 1;
      stepPhysics(f);
      if (f.stun <= 0 && isGrounded(f) && f.state === 'hit') setState(f, 'idle');
      return;
    case 'attack':
      f.moveFrame += f.def.stats.attackSpeed ?? 1;
      if (f.moveFrame >= moveTotalFrames(MOVES[f.move])) endAttack(f);
      stepPhysics(f);
      return;
    case 'block':
      if (f.stun > 0) {
        f.stun -= 1;
        stepPhysics(f);
        return;
      }
      break;
    default:
      break;
  }

  controlFree(f, input, opponent);
  stepPhysics(f);
}

function controlFree(f, input, opponent) {
  const grounded = isGrounded(f);
  if (grounded && opponent) {
    f.facing = Math.sign(opponent.x - f.x) || f.facing;
  }

  if (f.buffer && (grounded || !f.airAttackUsed)) {
    const move = f.buffer;
    f.buffer = null;
    f.bufferFrames = 0;
    if (startAttack(f, move)) return;
    // skill pressed without enough meter: fall through to normal control
  }

  if (!grounded) {
    setState(f, 'jump');
    return;
  }

  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const speedStat = f.def.stats.speed;

  if (input.block) {
    setState(f, 'block');
    f.vx = 0;
  } else if (input.up) {
    setState(f, 'jump');
    f.vy = PHYSICS.jumpVelocity * f.def.stats.jump;
    f.vx = dir * PHYSICS.airSpeed * speedStat;
    f.airAttackUsed = false;
  } else if (dir !== 0) {
    setState(f, 'walk');
    const factor = dir === f.facing ? 1 : PHYSICS.backWalkFactor;
    f.vx = dir * PHYSICS.walkSpeed * speedStat * factor;
    f.walkPhase += 0.22 * speedStat;
  } else {
    setState(f, 'idle');
    f.vx = 0;
  }
}

/** Apply a resolved hit (see combat.resolveHit) to the defender. */
export function applyHit(defender, hit) {
  defender.hp = Math.max(0, defender.hp - hit.damage);
  defender.flash = hit.blocked ? 4 : 9;
  defender.lastHit = hit;
  defender.buffer = null;
  defender.bufferFrames = 0;

  if (hit.ko) {
    defender.move = null;
    defender.state = 'ko';
    defender.stateFrame = 0;
    defender.vx = hit.direction * 7.5;
    defender.vy = 9;
    return;
  }

  if (hit.blocked) {
    defender.stun = hit.stun;
    defender.vx = hit.direction * hit.knockback;
    return;
  }

  defender.move = null;
  defender.state = 'hit';
  defender.stateFrame = 0;
  defender.stun = hit.stun;
  defender.vx = hit.direction * hit.knockback;
  if (!isGrounded(defender) || hit.heavy) {
    defender.vy = Math.max(defender.vy, hit.heavy ? 5.5 : 3);
  }
}

export function setWinner(f) {
  f.move = null;
  f.vx = 0;
  setState(f, 'win');
}

/** Keep two fighters from standing inside each other. */
export function separateFighters(a, b) {
  if (a.state === 'ko' || b.state === 'ko') return;
  const minDist = PHYSICS.pushWidth * ((a.def.scale + b.def.scale) / 2);
  const dx = b.x - a.x;
  const verticalOverlap = Math.abs(a.y - b.y) < 90;
  if (!verticalOverlap || Math.abs(dx) >= minDist) return;
  const dir = Math.sign(dx) || a.facing;
  const push = (minDist - Math.abs(dx)) / 2;
  a.x -= dir * push;
  b.x += dir * push;
  // If one is pinned on a wall, move the other one the rest of the way.
  clampToStage(a);
  clampToStage(b);
  const gap = Math.abs(b.x - a.x);
  if (gap < minDist) {
    if (a.x <= STAGE.minX || a.x >= STAGE.maxX) b.x = a.x + dir * minDist;
    else a.x = b.x - dir * minDist;
    clampToStage(a);
    clampToStage(b);
  }
}
