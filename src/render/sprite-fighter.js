// In-fight fighters drawn from the original roster artwork (assets/sprites/*.png).
// The artwork is never redrawn: each animation state is made from transforms of
// the exact sprite (bob, squash/stretch, lean, lunge, fall) plus effect overlays
// (motion smear, block shield, hit flash).

import { MOVES, movePhaseAt } from '../core/combat.js';

/** Stage pixels per artwork pixel. All sprites share one scale, like the roster image. */
const ART_SCALE = 0.205;

/**
 * Per-fighter sprite info.
 * facing: which way the artwork looks (1 = right, -1 = left).
 * anchorX: x of the body center inside the trimmed sprite (0..1).
 */
export const SPRITES = Object.freeze({
  foxy: { facing: -1, anchorX: 0.5 },
  bolt: { facing: -1, anchorX: 0.47 },
  mimi: { facing: -1, anchorX: 0.52 },
  bruno: { facing: -1, anchorX: 0.5 },
  noct: { facing: 1, anchorX: 0.5 },
});

const cache = new Map();

function makeTinted(img, color) {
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

function sprite(id) {
  if (!cache.has(id)) {
    const entry = { img: new Image(), white: null, pink: null, ready: false };
    entry.img.onload = () => {
      entry.white = makeTinted(entry.img, '#ffffff');
      entry.pink = makeTinted(entry.img, '#ff3ea5');
      entry.ready = true;
    };
    entry.img.src = new URL(`../../assets/sprites/${id}.webp`, import.meta.url).href;
    cache.set(id, entry);
  }
  return cache.get(id);
}

/** Start loading every sprite; resolves when all are ready. */
export function preloadSprites(ids) {
  return Promise.all(
    ids.map(
      (id) =>
        new Promise((resolve) => {
          const s = sprite(id);
          if (s.ready) return resolve();
          s.img.addEventListener('load', () => setTimeout(resolve, 0), { once: true });
          s.img.addEventListener('error', resolve, { once: true });
        }),
    ),
  );
}

const ease = (t) => t * t * (3 - 2 * t);

/** Transform + overlay description for the current animation frame (pure, testable). */
export function spritePose(f, time = 0) {
  const t = f.stateFrame;
  const breath = Math.sin(time * 0.1 + (f.side || 0) * 1.7);
  const p = { dx: 0, dy: 0, sx: 1, sy: 1, rot: 0, smear: null, shield: false, tint: null, tintAlpha: 0, shakeX: 0 };

  switch (f.state) {
    case 'idle':
      p.sy = 1 + breath * 0.018;
      p.sx = 1 - breath * 0.012;
      break;
    case 'walk': {
      const ph = f.walkPhase || 0;
      p.dy = -Math.abs(Math.sin(ph)) * 4;
      p.rot = Math.sin(ph) * 0.035;
      p.sy = 1 + Math.abs(Math.cos(ph)) * 0.02;
      break;
    }
    case 'jump': {
      const up = (f.vy || 0) > 0;
      p.sy = up ? 1.07 : 0.97;
      p.sx = up ? 0.94 : 1.03;
      p.rot = up ? -0.05 : 0.06;
      break;
    }
    case 'attack': {
      const move = MOVES[f.move];
      if (!move) break;
      const fr = f.moveFrame;
      const phase = movePhaseAt(move, fr);
      const kick = move.id === 'kick';
      if (phase === 'startup') {
        const k = ease(fr / move.startup);
        p.dx = -6 * k;
        p.rot = (kick ? 0.1 : 0.05) * k; // wind-up leans back
        p.sx = 1 - 0.04 * k;
      } else if (phase === 'active') {
        p.dx = kick ? 16 : 20;
        p.rot = kick ? -0.2 : -0.1; // lean into the strike
        p.sx = 1.08;
        p.sy = kick ? 0.97 : 0.98;
        if (kick) p.dy = -4;
        p.smear = kick ? 'kick' : 'punch';
      } else {
        const k = ease((fr - move.startup - move.active) / move.recovery);
        p.dx = (kick ? 16 : 20) * (1 - k);
        p.rot = (kick ? -0.2 : -0.1) * (1 - k);
        p.sx = 1 + 0.08 * (1 - k);
      }
      break;
    }
    case 'block':
      p.shield = true;
      p.sy = 0.93;
      p.sx = 1.04;
      p.dx = -3;
      p.rot = 0.06;
      break;
    case 'hit': {
      const k = Math.min(1, t / 4);
      p.dx = -8 * k;
      p.rot = 0.16 * k;
      p.sx = 0.96;
      p.sy = 1.03;
      p.shakeX = t < 8 ? (t % 2 ? 2 : -2) : 0;
      p.tint = 'pink';
      p.tintAlpha = t < 10 ? 0.45 * (1 - t / 10) : 0;
      break;
    }
    case 'ko': {
      const k = ease(Math.min(1, t / 26));
      p.rot = (Math.PI / 2) * 0.96 * k; // falls over backwards
      p.dx = -10 * k;
      p.tint = 'pink';
      p.tintAlpha = t < 12 ? 0.5 : 0;
      break;
    }
    case 'win': {
      const hop = Math.abs(Math.sin(t * 0.12));
      p.dy = -hop * 14;
      p.sy = 1 + hop * 0.05;
      p.sx = 1 - hop * 0.03;
      p.rot = Math.sin(t * 0.06) * 0.04;
      break;
    }
    default:
      break;
  }
  return p;
}

/**
 * Draw a fighter with its feet at (x, y). Returns false when the sprite is not loaded yet.
 * @param opts { scale, time, flash }
 */
export function drawSpriteFighter(ctx, f, x, y, { scale = 1, time = 0, flash = false } = {}) {
  const id = f.def.id;
  const info = SPRITES[id];
  const s = sprite(id);
  if (!s.ready) return false;
  const img = s.img;
  const p = spritePose(f, time);
  const k = ART_SCALE * scale * (f.def.scale > 1.1 ? 1.02 : 1);
  const w = img.naturalWidth * k;
  const h = img.naturalHeight * k;
  const facing = f.facing || 1;
  const flip = facing * info.facing; // mirror the art so it looks at the opponent

  ctx.save();
  ctx.translate(x + (p.dx + p.shakeX) * facing * scale, y + p.dy * scale);
  ctx.rotate(-p.rot * facing);
  ctx.scale(p.sx * flip, p.sy);
  const ox = -w * info.anchorX; // mirroring happens around the anchor, so this works both ways
  ctx.drawImage(img, ox, -h, w, h);
  if (p.tint && p.tintAlpha > 0) {
    ctx.globalAlpha = p.tintAlpha;
    ctx.drawImage(s.pink, ox, -h, w, h);
  }
  if (flash) {
    ctx.globalAlpha = 0.75;
    ctx.drawImage(s.white, ox, -h, w, h);
  }
  ctx.restore();

  if (p.smear) drawSmear(ctx, f, x, y, p.smear, scale, f.def.stats.reach);
  if (p.shield) drawShield(ctx, x + 22 * facing * scale, y - h * 0.5, h * 0.42, facing, time);
  return true;
}

/** Speed lines + impact streak in front of the fighter during active frames. */
function drawSmear(ctx, f, x, y, kind, scale, reach) {
  const dir = f.facing || 1;
  const move = MOVES[kind];
  const heightMid = ((move.heightLow + move.heightHigh) / 2) * f.def.scale * scale;
  const from = x + dir * 20 * scale;
  const to = x + dir * move.reach * reach * scale;
  const cy = y - heightMid;
  ctx.save();
  const grad = ctx.createLinearGradient(from, 0, to, 0);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(1, kind === 'kick' ? 'rgba(255,62,165,0.85)' : 'rgba(40,220,255,0.85)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(from, cy - 10 * scale);
  ctx.lineTo(to, cy - 4 * scale);
  ctx.quadraticCurveTo(to + dir * 10 * scale, cy, to, cy + 4 * scale);
  ctx.lineTo(from, cy + 10 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2;
  for (const off of [-16, 0, 16]) {
    ctx.beginPath();
    ctx.moveTo(from - dir * 6, cy + off * scale);
    ctx.lineTo(from + (to - from) * 0.6, cy + off * 0.4 * scale);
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
  ctx.arc(cx, cy, r, -Math.PI / 2.6, Math.PI / 2.6, facing < 0);
  if (facing < 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI - Math.PI / 2.6, Math.PI + Math.PI / 2.6);
  }
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
