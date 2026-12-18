// Pure combat rules: move data, hit/hurt boxes, damage and block resolution.

/** HYPE meter: 0..100, one skill costs half a bar so it shows up in a booth match. */
export const METER_MAX = 100;
export const SKILL_COST = 50;

/**
 * Frame data for punch, kick and the meter skill cast. Frames are at 60 fps.
 * startup -> active (can hit) -> recovery.
 */
export const MOVES = Object.freeze({
  punch: Object.freeze({
    id: 'punch',
    startup: 4,
    active: 4,
    recovery: 9,
    damage: 6,
    reach: 66, // how far in front of the fighter's center the fist reaches
    bodyFront: 14,
    heightLow: 62,
    heightHigh: 104,
    hitstun: 16,
    blockstun: 10,
    knockback: 5.5,
    blockPush: 4,
    hitstop: 5,
    heavy: false,
  }),
  kick: Object.freeze({
    id: 'kick',
    startup: 8,
    active: 5,
    recovery: 15,
    damage: 10,
    reach: 88,
    bodyFront: 16,
    heightLow: 24,
    heightHigh: 82,
    hitstun: 22,
    blockstun: 14,
    knockback: 9,
    blockPush: 6,
    hitstop: 9,
    heavy: true,
  }),
  skill: Object.freeze({
    id: 'skill',
    startup: 14,
    active: 2,
    recovery: 24,
    damage: 16, // per-fighter skill damage overrides this (see roster.js)
    reach: 0, // the projectile carries the hit, not the fist
    bodyFront: 30,
    heightLow: 52,
    heightHigh: 104,
    hitstun: 26,
    blockstun: 16,
    knockback: 11,
    blockPush: 8,
    hitstop: 10,
    heavy: true,
    projectile: true,
  }),
});

/** Fraction of damage that still gets through a block ("chip" damage). */
export const BLOCK_DAMAGE_RATIO = 0.15;

export function moveTotalFrames(move) {
  return move.startup + move.active + move.recovery;
}

/** 'startup' | 'active' | 'recovery' | 'done' for a given frame index (0-based). */
export function movePhaseAt(move, frame) {
  if (frame < move.startup) return 'startup';
  if (frame < move.startup + move.active) return 'active';
  if (frame < moveTotalFrames(move)) return 'recovery';
  return 'done';
}

const BASE_HURT_WIDTH = 56;
const BASE_HURT_HEIGHT = 128;

/** Hurtbox in stage coordinates. y is height above the floor (y0 < y1). */
export function hurtbox(fighter) {
  const s = fighter.def.scale;
  const halfW = (BASE_HURT_WIDTH * s) / 2;
  const h = fighter.state === 'ko' ? 40 : BASE_HURT_HEIGHT * s;
  return { x0: fighter.x - halfW, x1: fighter.x + halfW, y0: fighter.y, y1: fighter.y + h };
}

/** Hitbox for the fighter's current attack, or null if it cannot hit this frame. */
export function attackHitbox(fighter) {
  if (fighter.state !== 'attack' || !fighter.move || fighter.move === 'skill') return null;
  const move = MOVES[fighter.move];
  if (movePhaseAt(move, fighter.moveFrame) !== 'active') return null;
  const s = fighter.def.scale;
  const reach = move.reach * fighter.def.stats.reach; // reach is not tied to body size
  const near = fighter.x + fighter.facing * move.bodyFront * s;
  const far = fighter.x + fighter.facing * reach;
  return {
    x0: Math.min(near, far),
    x1: Math.max(near, far),
    y0: fighter.y + move.heightLow * s,
    y1: fighter.y + move.heightHigh * s,
  };
}

export function boxesOverlap(a, b) {
  return !!a && !!b && a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}

/** Damage after power/defense multipliers and blocking. Always at least 1. */
export function computeDamage(move, attackerDef, defenderDef, blocked) {
  const raw = (move.damage * attackerDef.stats.power) / defenderDef.stats.defense;
  const dealt = blocked ? raw * BLOCK_DAMAGE_RATIO : raw;
  return Math.max(1, Math.round(dealt));
}

/**
 * A defender blocks when they are holding block on the ground, not busy
 * attacking or in hitstun, and are facing the attacker.
 */
export function isBlocking(defender, attacker) {
  if (defender.state !== 'block') return false;
  if (defender.y > 0) return false;
  const attackerSide = Math.sign(attacker.x - defender.x) || attacker.facing * -1;
  return attackerSide === defender.facing;
}

/**
 * Work out what happens when `attacker`'s active hitbox touches `defender`.
 * Returns a plain description; applying it is the match's job.
 */
export function resolveHit(attacker, defender, move = MOVES[attacker.move]) {
  const blocked = isBlocking(defender, attacker);
  const damage = computeDamage(move, attacker.def, defender.def, blocked);
  const remaining = Math.max(0, defender.hp - damage);
  return {
    move: move.id,
    blocked,
    damage,
    ko: remaining <= 0,
    knockback: blocked ? move.blockPush : move.knockback,
    stun: blocked ? move.blockstun : move.hitstun,
    hitstop: blocked ? Math.max(3, move.hitstop - 3) : move.hitstop,
    heavy: !blocked && (move.heavy || remaining <= 0),
    direction: attacker.facing,
  };
}
