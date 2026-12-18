// In-fight fighters drawn from the hand-made 20-frame sprite sheets (assets/frames/*.png).
// Each fight state picks a real drawn pose; small transforms (breathing, hop, shake)
// and flashes are layered on top. Fighters without a sheet fall back to sprite-fighter.js.

import { MOVES, movePhaseAt } from '../core/combat.js';
import { FRAME_BOXES } from './frame-data.js';

/** Sheet index of every pose (see frame-data.js for order). */
const BASE_POSES = {
  idle: [0, 1],
  walk: [2, 3, 4, 5],
  jumpUp: 6,
  jumpDown: 7,
  punch: [8, 9, 10],
  kick: [11, 12, 13],
  block: 14,
  hit: 15,
  ko: [16, 17],
  win: [18, 19],
};

/**
 * Per-fighter setup. height = standing height in stage pixels.
 * Overrides replace frames in a sheet that came out wrong (off-model poses).
 */
export const FRAME_FIGHTERS = Object.freeze({
  foxy: { height: 152, poses: {} },
  bolt: { height: 150, poses: {} },
  mimi: { height: 140, poses: {} },
  bruno: { height: 160, poses: {} },
  noct: { height: 150, poses: {} },
});

const cache = new Map();

function tinted(img, color) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = color;
  x.fillRect(0, 0, c.width, c.height);
  return c;
}

function sheet(id) {
  if (!FRAME_BOXES[id]) return null;
  if (!cache.has(id)) {
    const e = { img: new Image(), white: null, pink: null, ready: false };
    e.img.onload = () => {
      e.white = tinted(e.img, '#ffffff');
      e.pink = tinted(e.img, '#ff3ea5');
      e.ready = true;
    };
    e.img.src = new URL(`../../assets/frames/${id}.webp`, import.meta.url).href;
    cache.set(id, e);
  }
  return cache.get(id);
}

export const hasFrames = (id) => Boolean(FRAME_BOXES[id]);

export function preloadFrames(ids) {
  return Promise.all(
    ids.filter(hasFrames).map(
      (id) =>
        new Promise((resolve) => {
          const s = sheet(id);
          if (s.ready) return resolve();
          s.img.addEventListener('load', () => setTimeout(resolve, 0), { once: true });
          s.img.addEventListener('error', resolve, { once: true });
        }),
    ),
  );
}

/** Which sheet frame + small transform to use right now (pure, testable). */
export function framePose(f, time = 0) {
  const cfg = FRAME_FIGHTERS[f.def.id] ?? { poses: {} };
  const poses = { ...BASE_POSES, ...cfg.poses };
  const t = f.stateFrame || 0;
  const p = { frame: poses.idle[0], dx: 0, dy: 0, sy: 1, shakeX: 0, tint: 0, shield: false, smear: null, skillAura: false };
  switch (f.state) {
    case 'walk': {
      const step = Math.floor(((f.walkPhase || 0) / (Math.PI / 2)) % 4);
      p.frame = poses.walk[(step + 4) % 4];
      break;
    }
    case 'jump':
      p.frame = (f.vy || 0) > 0 ? poses.jumpUp : poses.jumpDown;
      break;
    case 'attack': {
      const move = MOVES[f.move];
      const list = poses[move?.id === 'kick' ? 'kick' : 'punch'];
      const phase = move ? movePhaseAt(move, f.moveFrame) : 'active';
      p.frame = list[phase === 'startup' ? 0 : phase === 'active' ? 1 : 2];
      if (move?.id === 'skill') {
        p.skillAura = phase !== 'recovery';
        p.dx = phase === 'startup' ? -3 : 5;
      } else if (phase === 'active') {
        p.dx = 4;
        p.smear = move?.id ?? null;
      }
      break;
    }
    case 'block':
      p.frame = poses.block;
      p.shield = Boolean(cfg.shield);
      p.dx = -2;
      break;
    case 'hit':
      p.frame = poses.hit;
      p.shakeX = t < 8 ? (t % 2 ? 2 : -2) : 0;
      p.tint = t < 10 ? 0.45 * (1 - t / 10) : 0;
      break;
    case 'ko':
      p.frame = t < 22 ? poses.ko[0] : poses.ko[1];
      p.tint = t < 12 ? 0.5 : 0;
      if (t < 22) p.dy = -Math.sin((t / 22) * Math.PI) * 18; // short airborne arc while falling
      break;
    case 'win':
      p.frame = poses.win[Math.floor(t / 28) % 2];
      p.dy = -Math.abs(Math.sin(t * 0.11)) * 8;
      break;
    default: {
      // idle: breathe between the two drawn stance frames
      p.frame = poses.idle[Math.floor((time + (f.side || 0) * 13) / 26) % 2];
      p.sy = 1 + Math.sin(time * 0.1 + (f.side || 0)) * 0.012;
    }
  }
  return p;
}

/** Draw with the feet at (x, y). Returns false if this fighter has no loaded sheet. */
export function drawFrameFighter(ctx, f, x, y, { scale = 1, time = 0, flash = false } = {}) {
  const s = sheet(f.def.id);
  if (!s?.ready) return false;
  const boxes = FRAME_BOXES[f.def.id];
  const cfg = FRAME_FIGHTERS[f.def.id];
  const p = framePose(f, time);
  const [bx, by, bw, bh, off] = boxes[p.frame];
  const k = (cfg.height / boxes[0][3]) * scale;
  const facing = f.facing || 1;

  if (p.skillAura && f.def.skill) {
    // charging aura in the fighter's own skill colour, behind the sprite
    ctx.save();
    ctx.globalAlpha = 0.5 + Math.sin(time * 0.6) * 0.18;
    ctx.strokeStyle = f.def.skill.color;
    ctx.lineWidth = 5 * scale;
    ctx.beginPath();
    ctx.ellipse(x, y - cfg.height * 0.48 * scale, 52 * scale, cfg.height * 0.52 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha *= 0.55;
    ctx.strokeStyle = f.def.skill.core;
    ctx.lineWidth = 2.5 * scale;
    ctx.beginPath();
    ctx.ellipse(x, y - cfg.height * 0.48 * scale, 62 * scale, cfg.height * 0.58 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false; // keep the pixel art crisp
  ctx.translate(Math.round(x + (p.dx + p.shakeX) * facing * scale), Math.round(y + p.dy * scale));
  ctx.scale(facing, p.sy);
  const dx = off * k;
  const dw = bw * k;
  const dh = bh * k;
  ctx.drawImage(s.img, bx, by, bw, bh, dx, -dh, dw, dh);
  if (p.tint > 0) {
    ctx.globalAlpha = p.tint;
    ctx.drawImage(s.pink, bx, by, bw, bh, dx, -dh, dw, dh);
  }
  if (flash) {
    ctx.globalAlpha = 0.75;
    ctx.drawImage(s.white, bx, by, bw, bh, dx, -dh, dw, dh);
  }
  ctx.restore();

  if (p.shield) drawShield(ctx, x + 26 * facing * scale, y - cfg.height * 0.55 * scale, cfg.height * 0.4 * scale, facing, time);
  if (p.smear) drawSpark(ctx, f, x, y, p.smear, scale);
  return true;
}

/** Small speed lines behind the striking limb (the drawn pose already shows the strike). */
function drawSpark(ctx, f, x, y, kind, scale) {
  const move = MOVES[kind];
  const dir = f.facing || 1;
  const cy = y - ((move.heightLow + move.heightHigh) / 2) * f.def.scale * scale;
  const tip = x + dir * move.reach * f.def.stats.reach * scale * 0.85;
  ctx.save();
  ctx.strokeStyle = kind === 'kick' ? 'rgba(255,62,165,0.9)' : 'rgba(40,220,255,0.9)';
  ctx.lineWidth = 3 * scale;
  for (const [o, len] of [[-12, 26], [0, 38], [12, 26]]) {
    ctx.beginPath();
    ctx.moveTo(tip - dir * (len + 20) * scale, cy + o * scale);
    ctx.lineTo(tip - dir * 20 * scale, cy + o * scale);
    ctx.stroke();
  }
  ctx.restore();
}

function drawShield(ctx, cx, cy, r, facing, time) {
  ctx.save();
  ctx.globalAlpha = 0.55 + Math.sin(time * 0.4) * 0.1;
  ctx.strokeStyle = '#28dcff';
  ctx.fillStyle = 'rgba(40,220,255,0.16)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  if (facing > 0) ctx.arc(cx, cy, r, -Math.PI / 2.6, Math.PI / 2.6);
  else ctx.arc(cx, cy, r, Math.PI - Math.PI / 2.6, Math.PI + Math.PI / 2.6);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
