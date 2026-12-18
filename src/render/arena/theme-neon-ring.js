// NEON RING: wrestling-ring stadium hall, six tiered stands of colorful fans
// with flags, signs and lightsticks, pennant bunting, floodlight banks and an
// LED ribbon along the front rail.
import { LF, LW, PAL, paintBannerCords, paintBeams, paintBunting, paintFloodlights, paintLedRibbon, paintRing, paintRopes, paintScreenFrame, paintTribune, paintTruss, rect } from './common.js';

const STAND = { top: 102, rows: 6, rowH: 18 };
const ROPES = [{ h: 18, c: PAL.pink }, { h: 34, c: PAL.white }, { h: 50, c: PAL.cyan }];
const aisle = (x) => (x > 92 && x < 108) || (x > LW - 108 && x < LW - 92);

export const neonRing = {
  id: 'neonRing',
  name: 'NEON RING',
  music: 'fight-2.mp3',
  surround: { top: PAL.void, bottom: PAL.apron },
  trims: [PAL.cyan, PAL.pink],
  confetti: [PAL.pink, PAL.cyan, PAL.yellow, PAL.white],
  crowd: {
    rows: Array.from({ length: STAND.rows }, (_, i) => ({ base: STAND.top + i * STAND.rowH + STAND.rowH - 2, dim: [0.5, 0.42, 0.33, 0.24, 0.14, 0.05][i] })),
    skip: aisle,
    spacing: 8,
  },

  paintBack(ctx) {
    rect(ctx, 0, 0, LW, 270, PAL.void);
    for (let y = 0; y < 120; y += 4) rect(ctx, 0, y, LW, 2, y % 8 ? PAL.void : '#070a28');
    paintTruss(ctx);
    paintFloodlights(ctx, 4, 44, { frame: '#2a3478' });
    paintFloodlights(ctx, LW - 28, 44, { frame: '#2a3478' });
    paintTribune(ctx, {
      top: STAND.top, rowH: STAND.rowH, rows: STAND.rows,
      seat: PAL.seat, seat2: PAL.seat2, edge: '#26307a', rail: '#3a4490', seatDot: '#1c2666',
      aisles: [96, LW - 104],
    });
    paintScreenFrame(ctx);
    paintBannerCords(ctx);
    paintRing(ctx, { mat: PAL.mat, mat2: PAL.mat2, line: PAL.cyan, apron: PAL.apron, pads: [PAL.pink, PAL.cyan], ropes: ROPES });
  },

  paintFront(ctx) {
    paintRopes(ctx, ROPES);
  },

  liveBack(g, time, hype, opts = {}) {
    // pennant bunting under the truss, behind the banners and screen
    paintBunting(g, time, { x0: 30, x1: LW / 2, y: 52, sag: 6, reduceMotion: opts.reduceMotion });
    paintBunting(g, time, { x0: LW / 2, x1: LW - 30, y: 52, sag: 6, colors: [PAL.cyan, PAL.pink, PAL.yellow], reduceMotion: opts.reduceMotion });
  },

  liveFront(g, time, hype, opts = {}) {
    paintBeams(g, time, [
      { x: 60, top: 49, color: 'rgba(40,220,255,0.10)', speed: 0.012, phase: 0 },
      { x: 240, top: 49, color: 'rgba(255,62,165,0.08)', speed: 0.009, phase: 2 },
      { x: 420, top: 49, color: 'rgba(40,220,255,0.10)', speed: 0.011, phase: 4 },
    ], LF, opts.reduceMotion);
    // LED ribbon on the front rail of the stands
    paintLedRibbon(g, time, { y: STAND.top + STAND.rows * STAND.rowH + 1, h: 11, text: 'NEON RING', textColor: PAL.yellow, reduceMotion: opts.reduceMotion });
  },
};
