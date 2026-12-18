// Draws any fighter (in-game or in menus) from its state using the pose rig.
import { computePose } from './pose.js';
import { setPaintOverride } from './draw-utils.js';
import { drawFoxy } from './characters/foxy.js';
import { drawBolt } from './characters/bolt.js';
import { drawMimi } from './characters/mimi.js';
import { drawBruno } from './characters/bruno.js';
import { drawNoct } from './characters/noct.js';

const DRAWERS = {
  foxy: drawFoxy,
  bolt: drawBolt,
  mimi: drawMimi,
  bruno: drawBruno,
  noct: drawNoct,
};

/** Height of the drawn character at scale 1 (ears/antenna included). */
export const FIGHTER_DRAW_HEIGHT = 130;

/**
 * Draw a fighter with its feet at (x, y) in the current canvas transform.
 * @param fighter fighter-like object (see pose.computePose)
 * @param opts { scale, time, flash }
 */
export function drawFighter(ctx, fighter, x, y, { scale = 1, time = 0, flash = false } = {}) {
  const draw = DRAWERS[fighter.def.id];
  const pose = computePose(fighter, time);
  const s = scale * fighter.def.scale;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale((fighter.facing || 1) * s, s);
  if (pose.rootRot) {
    // fall backward around a point just above the feet so the body lands on the floor
    ctx.translate(0, -6);
    ctx.rotate(pose.rootRot);
    ctx.translate(0, 6 - 14 * Math.abs(pose.rootRot) / 1.45);
  }
  draw(ctx, pose);
  if (flash) {
    ctx.globalAlpha = 0.7;
    setPaintOverride('#ffffff');
    draw(ctx, pose);
    setPaintOverride(null);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  return pose;
}

/** Soft floor shadow, shrinking while airborne. */
export function drawShadow(ctx, x, floorY, height, scale = 1) {
  const k = Math.max(0.35, 1 - height / 260);
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 20, 0.45)';
  ctx.beginPath();
  ctx.ellipse(x, floorY + 2, 34 * scale * k, 7 * scale * k, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A fake fighter object for menus / attract screens. */
export function makeDisplayFighter(def, state = 'idle', facing = 1) {
  return { def, state, stateFrame: 0, move: null, moveFrame: 0, walkPhase: 0, y: 0, vy: 0, facing, side: 0 };
}
