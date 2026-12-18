// Turns a fighter's game state into a drawable pose (a tiny 2D rig).
// All coordinates are local, unit scale, facing right, feet at (0,0), y up = negative.

import { MOVES, movePhaseAt } from '../core/combat.js';

export const RIG = Object.freeze({ hipY: 32, torso: 27, headLift: 24, armSeg: 13, legSeg: 17 });

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const lerpPt = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
const pt = (x, y) => ({ x, y });

const GUARD_F = pt(15, 1);
const GUARD_B = pt(7, 5);

/**
 * @param f fighter-like object: { state, stateFrame, move, moveFrame, walkPhase, y, vy, side, stun }
 * @param time global animation clock in frames
 */
export function computePose(f, time = 0) {
  const t = f.stateFrame;
  const breath = Math.sin(time * 0.09 + (f.side || 0) * 1.7);
  const p = {
    rootX: 0,
    rootRot: 0,
    bob: breath * 1.2,
    lean: 0,
    headRot: 0,
    expr: 'normal',
    mouth: 0,
    handF: pt(GUARD_F.x, GUARD_F.y + breath),
    handB: pt(GUARD_B.x, GUARD_B.y + breath),
    footF: pt(11, 0),
    footB: pt(-11, 0),
    tail: Math.sin(time * 0.08 + (f.side || 0)),
    shakeX: 0,
    blocking: false,
    attack: null, // 'punch' | 'kick' while the hit is out
    state: f.state,
    time,
  };

  switch (f.state) {
    case 'walk': {
      const ph = f.walkPhase || 0;
      const s = Math.sin(ph);
      const c = Math.cos(ph);
      p.footF = pt(10 + s * 9, -Math.max(0, c) * 6);
      p.footB = pt(-10 - s * 9, -Math.max(0, -c) * 6);
      p.bob = -Math.abs(c) * 2.2;
      p.lean = 2;
      p.handF = pt(GUARD_F.x + s * 2, GUARD_F.y - Math.abs(c));
      p.handB = pt(GUARD_B.x - s * 2, GUARD_B.y);
      break;
    }
    case 'jump':
      airLegs(p, f);
      p.handF = pt(14, -9);
      p.handB = pt(3, -5);
      p.mouth = 0.4;
      break;
    case 'attack':
      attackPose(p, f);
      break;
    case 'block':
      p.blocking = true;
      p.expr = 'focus';
      p.lean = -3;
      p.bob = 3;
      p.handF = pt(17, -9);
      p.handB = pt(13, -2);
      p.footF = pt(13, 0);
      p.footB = pt(-14, 0);
      break;
    case 'hit': {
      const k = Math.min(1, t / 5);
      p.expr = 'hurt';
      p.mouth = 0.7;
      p.lean = -9 * k;
      p.headRot = -0.28 * k;
      p.handF = pt(-1, 12);
      p.handB = pt(-11, 7);
      p.footF = pt(14, 0);
      p.footB = pt(-12, 0);
      p.shakeX = t < 7 ? (t % 2 ? 1.6 : -1.6) : 0;
      if (f.y > 0) airLegs(p, f);
      break;
    }
    case 'ko': {
      const k = ease(Math.min(1, t / 24));
      p.expr = 'ko';
      p.mouth = 0.5;
      p.rootRot = -1.45 * k;
      p.headRot = -0.2;
      p.handF = pt(-6 - 10 * k, -10 * k);
      p.handB = pt(-14 - 6 * k, -4 * k);
      p.footF = pt(12, -3 * k);
      p.footB = pt(-4, -1);
      p.bob = 0;
      break;
    }
    case 'win': {
      const hop = Math.abs(Math.sin(t * 0.11));
      p.expr = 'happy';
      p.mouth = 1;
      p.bob = -hop * 6;
      p.lean = 1;
      p.handF = pt(29, -12 - hop * 3); // fist pumped out to the side, never over the face
      p.handB = pt(-16, -14 + hop * 2);
      p.footF = pt(10, -hop * 3);
      p.footB = pt(-11, -hop * 2);
      break;
    }
    default:
      break;
  }

  return finalize(p);
}

function airLegs(p, f) {
  if ((f.vy || 0) > 1) {
    p.footF = pt(13, -13);
    p.footB = pt(-8, -8);
  } else {
    p.footF = pt(11, -5);
    p.footB = pt(-10, -2);
  }
  p.bob = -2;
}

function attackPose(p, f) {
  const move = MOVES[f.move];
  if (!move) return;
  const fr = f.moveFrame;
  const phase = movePhaseAt(move, fr);
  const air = f.y > 0;
  p.expr = 'focus';

  if (move.id === 'punch' || move.id === 'skill') {
    const wind = pt(3, 6);
    const out = pt(45, -1);
    if (phase === 'startup') {
      const k = ease(fr / move.startup);
      p.handF = lerpPt(GUARD_F, wind, k);
      p.lean = -2 * k;
    } else if (phase === 'active') {
      p.handF = out;
      p.lean = 7;
      p.rootX = 6;
      p.mouth = 1;
      p.attack = 'punch';
    } else {
      const k = ease((fr - move.startup - move.active) / move.recovery);
      p.handF = lerpPt(out, GUARD_F, k);
      p.lean = lerp(7, 0, k);
      p.rootX = lerp(6, 0, k);
      p.mouth = 1 - k;
    }
    p.handB = move.id === 'skill' ? pt(38, 6) : pt(4, 4);
    p.footF = pt(17, 0);
    p.footB = pt(-15, 0);
    if (air) airLegs(p, f);
    return;
  }

  // kick
  const chamber = pt(8, -18);
  const out = air ? pt(56, -16) : pt(62, -34);
  if (phase === 'startup') {
    const k = ease(fr / move.startup);
    p.footF = lerpPt(pt(11, 0), chamber, k);
    p.lean = -3 * k;
  } else if (phase === 'active') {
    p.footF = out;
    p.lean = -9;
    p.rootX = -2;
    p.mouth = 1;
    p.attack = 'kick';
  } else {
    const k = ease((fr - move.startup - move.active) / move.recovery);
    p.footF = lerpPt(out, pt(11, 0), k);
    p.lean = lerp(-9, 0, k);
    p.mouth = 1 - k;
  }
  p.footB = air ? pt(-8, -8) : pt(-10, 0);
  p.handF = pt(11, -4);
  p.handB = pt(-3, 3);
  if (air) p.bob = -2;
}

function finalize(p) {
  const hip = pt(p.rootX + p.lean * 0.2 + p.shakeX, -RIG.hipY + p.bob);
  const shoulder = pt(hip.x + p.lean, hip.y - RIG.torso);
  const head = pt(shoulder.x + p.lean * 0.35 + 2, shoulder.y - RIG.headLift);
  const shoulderF = pt(shoulder.x + 7, shoulder.y + 3);
  const shoulderB = pt(shoulder.x - 7, shoulder.y + 3);
  return {
    ...p,
    hip,
    shoulder,
    head,
    shoulderF,
    shoulderB,
    hipF: pt(hip.x + 6, hip.y + 2),
    hipB: pt(hip.x - 6, hip.y + 2),
    handF: pt(shoulderF.x + p.handF.x, shoulderF.y + p.handF.y),
    handB: pt(shoulderB.x + p.handB.x, shoulderB.y + p.handB.y),
    footF: pt(p.rootX + p.footF.x, p.footF.y),
    footB: pt(p.rootX + p.footB.x, p.footB.y),
  };
}
