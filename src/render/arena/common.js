// Shared arena building blocks: stage constants, the pixel palette, drawing helpers,
// and pieces every theme reuses (truss, ring, screen frame, banner cords).
// Arena art is painted at half resolution (P = 2) and scaled up for a crisp pixel look.

import { STAGE } from '../../core/config.js';

export const W = STAGE.width;
export const H = STAGE.height;
export const FLOOR = STAGE.floorY;
export const P = 2; // stage pixels per art pixel
export const LW = W / P;
export const LH = H / P;
export const LF = FLOOR / P;
export const PIXEL_FONT = '"Press Start 2P", monospace';

export const PAL = Object.freeze({
  void: '#04061c',
  truss: '#2a3478',
  truss2: '#1a2260',
  seat: '#121a5c',
  seat2: '#0c1348',
  mat: '#1b2a8a',
  mat2: '#16237a',
  apron: '#0a0f3a',
  white: '#ffffff',
  cyan: '#28dcff',
  pink: '#ff3ea5',
  yellow: '#ffe14a',
  ink: '#060a2a',
});

/**
 * Layout shared by every theme, so the HUD, fighters, screen and sponsor banners
 * never move when the theme changes. Stage pixels.
 */
export const SCREEN = Object.freeze({ x: 352, y: 100, w: 256, h: 80 });
export const SCREEN_ART = Object.freeze({ x: SCREEN.x / P, y: SCREEN.y / P, w: SCREEN.w / P, h: SCREEN.h / P });
export const BANNERS = Object.freeze([
  Object.freeze({ logo: 'cloud9', x: 74, y: 112, w: 236, h: 78, logoH: 44 }),
  Object.freeze({ logo: 'jetbrains', x: 650, y: 112, w: 236, h: 78, logoH: 38 }),
]);

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export const rect = (ctx, x, y, w, h, color) => {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

export const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};

/** Small deterministic random generator (same scenery every match). */
export function seeded(seed = 7) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Vertical color bands (pixel-art gradient). stops: [[y, color], ...] */
export function bands(ctx, stops, x = 0, w = LW) {
  for (let i = 0; i < stops.length - 1; i++) {
    const [y0, c] = stops[i];
    const y1 = stops[i + 1][0];
    rect(ctx, x, y0, w, y1 - y0, c);
  }
}

/** Ceiling truss with light cans. */
export function paintTruss(ctx, color = PAL.truss, dark = PAL.truss2, lamp = '#9aa4ff') {
  rect(ctx, 0, 30, LW, 3, color);
  rect(ctx, 0, 40, LW, 3, color);
  for (let x = 0; x < LW; x += 10) {
    for (let i = 0; i < 10; i++) rect(ctx, x + i, 33 + Math.floor((i / 10) * 7), 1, 1, dark);
  }
  for (let x = 30; x < LW; x += 60) {
    rect(ctx, x, 43, 8, 6, shade(color, 1.4));
    rect(ctx, x + 1, 49, 6, 2, lamp);
  }
}

/** Frame around the shared arena screen (content is drawn live by arena-screen.js). */
export function paintScreenFrame(ctx, { frame = PAL.truss, inner = '#0b1650', hanger = true } = {}) {
  const { x, y, w, h } = SCREEN_ART;
  if (hanger) rect(ctx, LW / 2 - 2, 43, 4, 7, frame);
  rect(ctx, x - 3, y - 3, w + 6, h + 6, frame);
  rect(ctx, x - 1, y - 1, w + 2, h + 2, PAL.ink);
  rect(ctx, x, y, w, h, inner);
}

/** Cords from the truss (art y 43) down to the banner rings. */
export function paintBannerCords(ctx, color = '#5a64b0', fromY = 43) {
  for (const b of BANNERS) {
    const bx = b.x / P;
    const bw = b.w / P;
    rect(ctx, bx + 8, fromY, 1, b.y / P - fromY, color);
    rect(ctx, bx + bw - 9, fromY, 1, b.y / P - fromY, color);
  }
}

/** Ring post positions (art px). */
export const POSTS = [22, LW - 26];

/** Ring mat, apron and posts. ropes: [{ h, c }] heights above the mat. */
export function paintRing(ctx, { mat, mat2, line, apron, apronTop = PAL.white, apronLine = PAL.cyan, post = '#c8ccec', post2 = '#8c92c8', pads, ropes, trim }) {
  const matTop = LF - 14;
  rect(ctx, 0, matTop, LW, LH - matTop, mat);
  for (let y = matTop; y < LF + 8; y += 3) rect(ctx, 0, y, LW, 1, mat2);
  rect(ctx, 0, matTop, LW, 1, line);
  ctx.save();
  ctx.strokeStyle = line;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(LW / 2, LF - 2, 70, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const ay = LF + 10;
  rect(ctx, 0, ay, LW, LH - ay, apron);
  rect(ctx, 0, ay, LW, 2, apronTop);
  rect(ctx, 0, ay + 2, LW, 1, apronLine);
  if (trim) trim(ctx, ay);
  else for (let x = 0; x < LW; x += 8) rect(ctx, x, LH - 3, 4, 3, x % 16 ? PAL.pink : PAL.cyan);

  for (const [i, px] of POSTS.entries()) {
    rect(ctx, px, matTop - 62, 6, 76, post);
    rect(ctx, px + 4, matTop - 62, 2, 76, post2);
    rect(ctx, px - 1, matTop - 64, 8, 4, PAL.white);
    for (const r of ropes) rect(ctx, px - 1, matTop - r.h - 3, 8, 7, pads[i]);
  }
}

/** Ropes go on a front layer so they sit in front of the crowd. */
export function paintRopes(ctx, ropes) {
  const matTop = LF - 14;
  for (const r of ropes) {
    const y = matTop - r.h;
    rect(ctx, POSTS[0] + 6, y, POSTS[1] - POSTS[0] - 6, 2, r.c);
    rect(ctx, POSTS[0] + 6, y + 2, POSTS[1] - POSTS[0] - 6, 1, PAL.ink);
  }
  for (const px of POSTS) for (const r of ropes) rect(ctx, px + 1, matTop - r.h - 2, 2, 2, PAL.white);
}

/** Moving light cones (art px). beams: [{ x, top, color, speed, phase, sway, spread }] */
export function paintBeams(g, time, beams, bottom = LF, reduceMotion = false) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const b of beams) {
    const sway = reduceMotion ? 0 : Math.round(Math.sin(time * b.speed + b.phase) * (b.sway ?? 60));
    const spread = b.spread ?? 40;
    g.fillStyle = b.color;
    g.beginPath();
    g.moveTo(b.x - 3, b.top);
    g.lineTo(b.x + 3, b.top);
    g.lineTo(b.x + sway + spread, bottom);
    g.lineTo(b.x + sway - spread, bottom);
    g.closePath();
    g.fill();
  }
  g.restore();
}

/**
 * Tiered stadium stands behind the crowd (art px): stepped seat banks with seat
 * speckle, stair aisles with step lights, and a front railing. Painted on the
 * back canvas, so the crowd, banners, screen and fighters all sit in front.
 */
export function paintTribune(ctx, { top, rowH = 18, rows, seat, seat2, edge, rail, seatDot, aisles = [] }) {
  for (let row = 0; row < rows; row++) {
    const y = top + row * rowH;
    rect(ctx, 0, y, LW, rowH, row % 2 ? seat : seat2);
    rect(ctx, 0, y, LW, 1, edge);
    rect(ctx, 0, y + rowH - 3, LW, 3, seat2);
    rect(ctx, 0, y + rowH - 3, LW, 1, edge);
    // empty-seat speckle in the gaps between people
    for (let x = 3 + (row % 2) * 4; x < LW - 3; x += 8) {
      if ((x * 7 + row * 13) % 5 === 0) continue;
      rect(ctx, x, y + rowH - 6, 3, 2, seatDot ?? edge);
    }
  }
  const bottom = top + rows * rowH;
  for (const ax of aisles) {
    rect(ctx, ax, top, 9, rows * rowH, seat2);
    for (let y = top + 2; y < bottom; y += 6) {
      rect(ctx, ax + 1, y, 7, 1, edge);
      rect(ctx, ax + 4, y + 2, 1, 1, PAL.yellow); // aisle step light
    }
  }
  // front railing the front row leans on
  rect(ctx, 0, bottom, LW, 2, rail);
  for (let x = 4; x < LW; x += 12) rect(ctx, x, bottom, 1, 5, rail);
  return bottom;
}

/** Stadium floodlight bank: framed 3x2 lamp grid with a soft glow (art px). */
export function paintFloodlights(g, x, y, { frame = '#2a3478', lamp = '#fff6c0', glow = 'rgba(255,246,192,0.10)' } = {}) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = glow;
  g.fillRect(x - 4, y - 3, 32, 20);
  g.restore();
  rect(g, x, y, 24, 14, frame);
  rect(g, x + 1, y + 1, 22, 12, PAL.ink);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      rect(g, x + 3 + c * 7, y + 3 + r * 6, 5, 4, lamp);
      rect(g, x + 4 + c * 7, y + 3 + r * 6, 2, 2, PAL.white);
    }
  }
  rect(g, x + 10, y + 14, 4, 3, frame); // mount
}

/**
 * Pennant bunting on a sagging string (art px). Flags flap in blocks of four
 * on one shared beat, so the string waves in tidy sections, never at random.
 */
export function paintBunting(g, time, { x0 = 0, x1 = LW, y, sag = 7, colors = [PAL.pink, PAL.cyan, PAL.yellow], reduceMotion = false }) {
  const n = Math.max(2, Math.floor((x1 - x0) / 11));
  for (let i = 0; i < n; i++) {
    const t0 = i / n;
    const t1 = (i + 1) / n;
    const x = x0 + (x1 - x0) * t0;
    const yy = y + Math.sin(t0 * Math.PI) * sag;
    const yNext = y + Math.sin(t1 * Math.PI) * sag;
    rect(g, x, yy, (x1 - x0) / n + 1, 1, '#8c92c8');
    const flap = reduceMotion ? 0 : Math.round(Math.sin(time * 0.09 + Math.floor(i / 4) * (Math.PI / 2)));
    const c = colors[i % colors.length];
    for (let k = 0; k < 5; k++) rect(g, x + 2 + flap * (k / 5), yy + 1 + k + (yNext - yy) * 0.3, 7 - k, 1, c);
  }
}

/**
 * LED ribbon board along the front of the stands (art px): chasing dot border
 * on one shared beat plus a static label. Reduce motion freezes the chase.
 */
export function paintLedRibbon(g, time, { x = 0, y, w = LW, h = 10, bg = '#0a0f3a', colors = [PAL.pink, PAL.cyan], text = '', textColor = PAL.white, reduceMotion = false }) {
  rect(g, x, y, w, h, bg);
  rect(g, x, y, w, 1, colors[0]);
  rect(g, x, y + h - 1, w, 1, colors[1] ?? colors[0]);
  const step = reduceMotion ? 0 : Math.floor(time / 5);
  for (let dx = 3, i = 0; dx < w - 3; dx += 7, i++) {
    const lit = (i + step) % 4 < 2;
    rect(g, x + dx, y + 2, 2, 2, lit ? colors[i % colors.length] : '#1a2260');
    rect(g, x + dx, y + h - 4, 2, 2, lit ? colors[(i + 1) % colors.length] : '#1a2260');
  }
  if (text) {
    g.save();
    g.font = `8px ${PIXEL_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = PAL.ink;
    g.fillText(text, x + w / 2 + 1, y + h / 2 + 1);
    g.fillStyle = textColor;
    g.fillText(text, x + w / 2, y + h / 2);
    g.restore();
  }
}

/** Confetti pieces for a cheer pop. Pure, so density/reduce-motion are testable. */
export function confettiCount(pop = 0, density = 1, reduceMotion = false) {
  if (reduceMotion || pop < 0.4) return 0;
  const d = Math.max(0, Math.min(1, density));
  return Math.round(58 * Math.min(1.4, pop) * d);
}

/**
 * Confetti raining over the stands on big moments (KO, round end, skill cast).
 * Deterministic fall cycle per piece; drawn behind the fighters. Nothing at
 * all under reduce motion, half the pieces on performance LOW (density 0.5).
 */
export function paintConfetti(g, time, { pop = 0, density = 1, reduceMotion = false, colors = [PAL.pink, PAL.cyan, PAL.yellow, PAL.white], top = 96, bottom = 216 } = {}) {
  const count = confettiCount(pop, density, reduceMotion);
  for (let i = 0; i < count; i++) {
    const lane = (i * 53 + 17) % LW;
    const fall = (time * (1.1 + (i % 5) * 0.22) + i * 37) % (bottom - top);
    const sway = Math.round(Math.sin(time * 0.12 + Math.floor(i / 6) * (Math.PI / 2)) * 2);
    rect(g, lane + sway, top + fall, 3, 2, colors[i % colors.length]);
  }
}
