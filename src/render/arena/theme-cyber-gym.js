// CYBER GYM: dark navy training hall turned fight stadium, robot arm lamps and
// floodlight banks, wall training screens with live stats, hanging fan banners,
// punching bags, four bleacher tiers of gym members and robots behind a ring
// with pink ropes and an LED ribbon.
import { LF, LW, PAL, PIXEL_FONT, bands, paintBannerCords, paintBeams, paintFloodlights, paintLedRibbon, paintRing, paintRopes, paintScreenFrame, paintTribune, rect } from './common.js';

const ROPES = [{ h: 18, c: '#c0186f' }, { h: 34, c: PAL.pink }, { h: 50, c: '#ff8ccb' }];
const MONITORS = [
  { x: 20, kind: 'pulse' },
  { x: 84, kind: 'bars' },
  { x: 200, kind: 'power', w: 80 },
  { x: 340, kind: 'radar' },
  { x: 404, kind: 'stats' },
];
const MON_Y = 100;
const MON_H = 26;
const ARMS = [{ x: 40, dir: 1 }, { x: LW - 40, dir: -1 }];

function hazard(ctx, ay) {
  for (let x = 0; x < LW; x += 8) {
    for (let k = 0; k < 4; k++) rect(ctx, x + k, ay + 6 + k, 4, 1, PAL.yellow);
  }
  rect(ctx, 0, ay + 5, LW, 1, '#1a2260');
  rect(ctx, 0, ay + 11, LW, 1, '#1a2260');
}

export const cyberGym = {
  id: 'cyberGym',
  name: 'CYBER GYM',
  music: 'fight-3.mp3',
  surround: { top: '#03051a', bottom: '#070a26' },
  trims: [PAL.cyan, PAL.pink],
  confetti: [PAL.cyan, PAL.pink, PAL.white, PAL.yellow],
  crowd: {
    rows: [
      { base: 144, dim: 0.5 },
      { base: 162, dim: 0.4 },
      { base: 180, dim: 0.22 },
      { base: 198, dim: 0.05 },
    ],
    skip: (x) => x < 24 || x > LW - 24 || (x > 108 && x < 125) || (x > LW - 125 && x < LW - 108), // edges + stair aisles
    spacing: 8,
    robots: 0.28,
    palette: {
      shirts: [PAL.cyan, '#1b2a8a', '#9aa4c8', PAL.white, PAL.pink, '#3a4490', '#2b3566'],
      caps: [PAL.cyan, '#1b2a8a', PAL.pink],
      props: [PAL.cyan, PAL.pink],
    },
  },

  paintBack(ctx) {
    bands(ctx, [[0, '#03051a'], [40, '#050824'], [100, '#060a28'], [150, '#080d32'], [235, '#080d32']]);
    for (let x = 0; x < LW; x += 32) rect(ctx, x, 40, 1, 195, '#0c1440');
    rect(ctx, 0, 96, LW, 1, '#0c1440');
    rect(ctx, 0, 140, LW, 1, '#0c1440');
    // ceiling beam with rivets
    rect(ctx, 0, 30, LW, 7, '#1c2458');
    rect(ctx, 0, 36, LW, 1, '#0c1238');
    for (let x = 4; x < LW; x += 16) rect(ctx, x, 32, 1, 1, '#4a5498');
    // robot arms holding lamps
    for (const a of ARMS) {
      for (let i = 0; i < 18; i++) rect(ctx, a.x + a.dir * i * 0.6, 37 + i, 3, 1, '#3a4490');
      rect(ctx, a.x - 2, 36, 7, 4, '#4a5498');
      rect(ctx, a.x + a.dir * 11 - 2, 54, 7, 4, '#4a5498'); // joint
      rect(ctx, a.x + a.dir * 11 - 5, 58, 13, 6, '#2a3478');
      rect(ctx, a.x + a.dir * 11 - 3, 63, 9, 2, PAL.cyan); // lens
    }
    // center arm holds the arena screen
    rect(ctx, LW / 2 - 2, 37, 4, 10, '#3a4490');
    paintScreenFrame(ctx, { frame: '#3a4490', hanger: false });
    paintBannerCords(ctx, '#4a5498', 37);
    // training monitors
    for (const m of MONITORS) {
      const w = m.w ?? 56;
      rect(ctx, m.x - 2, MON_Y - 2, w + 4, MON_H + 4, '#2a3478');
      rect(ctx, m.x, MON_Y, w, MON_H, '#04122e');
      rect(ctx, m.x + w / 2 - 2, MON_Y + MON_H + 2, 4, 3, '#2a3478');
    }
    // four bleacher tiers under the monitors, aisles with step lights
    paintTribune(ctx, {
      top: 128, rowH: 18, rows: 4,
      seat: '#0d1548', seat2: '#0a113c', edge: '#2a3a8e', rail: '#3a4aa8', seatDot: '#1a2666',
      aisles: [112, LW - 121],
    });
    // floodlight banks hanging from the ceiling beam, between the robot arms
    paintFloodlights(ctx, 108, 38, { frame: '#2a3478', glow: 'rgba(40,220,255,0.10)' });
    paintFloodlights(ctx, LW - 132, 38, { frame: '#2a3478', glow: 'rgba(40,220,255,0.10)' });
    // hanging fan banners flanking the arena screen
    for (const [bx, c, glyph] of [[162, PAL.pink, 'star'], [306, PAL.cyan, 'bolt']]) {
      rect(ctx, bx + 5, 37, 1, 6, '#5a6290');
      rect(ctx, bx, 43, 12, 46, c);
      rect(ctx, bx, 43, 12, 3, PAL.white);
      rect(ctx, bx + 1, 84, 10, 3, PAL.white);
      for (let k = 0; k < 4; k++) rect(ctx, bx + k, 89 + k, 12 - k * 2, 1, c); // pointed tail
      if (glyph === 'star') {
        rect(ctx, bx + 5, 56, 2, 14, PAL.white);
        rect(ctx, bx + 2, 61, 8, 3, PAL.white);
        rect(ctx, bx + 3, 58, 6, 2, PAL.white);
      } else {
        for (let k = 0; k < 7; k++) rect(ctx, bx + 7 - Math.floor(k / 2), 55 + k, 3, 1, PAL.white);
        for (let k = 0; k < 7; k++) rect(ctx, bx + 4 - Math.floor(k / 2), 62 + k, 3, 1, PAL.white);
      }
    }
    // punching bag chains
    for (const x of [10, LW - 11]) rect(ctx, x, 37, 1, 80, '#5a6290');
    paintRing(ctx, {
      mat: '#0e1440',
      mat2: '#0b1036',
      line: PAL.cyan,
      apron: '#070a26',
      apronTop: '#5a6290',
      apronLine: PAL.cyan,
      post: '#5a6290',
      post2: '#3a4270',
      pads: [PAL.cyan, PAL.cyan],
      ropes: ROPES,
      trim: hazard,
    });
    // cyan floor grid on the mat
    for (let x = 20; x < LW; x += 40) rect(ctx, x, LF - 13, 1, 20, 'rgba(40,220,255,0.18)');
  },

  paintFront(ctx) {
    paintRopes(ctx, ROPES);
  },

  liveBack(g, time, hype, opts = {}) {
    const t = opts.reduceMotion ? 0 : time;
    // robot "eye" lights along the wall
    const step = Math.floor(t / 6);
    for (let x = 8, i = 0; x < LW; x += 20, i++) {
      const on = (i + step) % 8 < 3;
      rect(g, x, 132, 4, 4, on ? PAL.cyan : '#123060');
      if (on) rect(g, x + 1, 133, 2, 2, PAL.white);
    }
    // punching bags swinging a little
    for (const [i, x] of [10, LW - 11].entries()) {
      const sw = Math.round(Math.sin(t * 0.04 + i * 2) * 1.5);
      rect(g, x - 5 + sw, 117, 11, 46, '#c0186f');
      rect(g, x - 4 + sw, 117, 8, 46, PAL.pink);
      rect(g, x - 5 + sw, 124, 11, 2, PAL.white);
      rect(g, x - 5 + sw, 154, 11, 2, PAL.white);
      rect(g, x - 3 + sw, 114, 7, 3, '#5a6290');
    }
    this.monitors(g, t);
  },

  monitors(g, time) {
    g.save();
    for (const m of MONITORS) {
      const w = m.w ?? 56;
      const x = m.x;
      const y = MON_Y;
      if (m.kind === 'pulse') {
        for (let i = 0; i < w; i++) {
          const t = (i + Math.floor(time)) % 28;
          const dy = t === 10 ? -8 : t === 11 ? 7 : t === 12 ? -3 : 0;
          rect(g, x + i, y + 14 + dy, 1, 1, PAL.pink);
        }
        g.font = `8px ${PIXEL_FONT}`;
        g.fillStyle = PAL.white;
        g.textBaseline = 'top';
        g.fillText(String(118 + Math.round(Math.sin(time * 0.05) * 9)), x + 2, y + 2);
      } else if (m.kind === 'bars') {
        for (let i = 0; i < 7; i++) {
          const h = 4 + Math.round(Math.abs(Math.sin(time * 0.06 + i * 0.9)) * 16);
          rect(g, x + 3 + i * 7, y + MON_H - 2 - h, 5, h, i % 2 ? PAL.cyan : '#1aa8d0');
        }
      } else if (m.kind === 'power') {
        g.font = `8px ${PIXEL_FONT}`;
        g.textBaseline = 'top';
        g.fillStyle = PAL.cyan;
        g.fillText('POWER', x + 4, y + 3);
        const fill = (Math.sin(time * 0.03) * 0.5 + 0.5) * (w - 8);
        rect(g, x + 4, y + 15, w - 8, 6, '#123060');
        rect(g, x + 4, y + 15, fill, 6, fill > (w - 8) * 0.8 ? PAL.pink : PAL.cyan);
      } else if (m.kind === 'radar') {
        const cx = x + w / 2;
        const cy = y + MON_H / 2;
        g.strokeStyle = 'rgba(40,220,255,0.5)';
        g.lineWidth = 1;
        g.beginPath();
        g.arc(cx, cy, 10, 0, Math.PI * 2);
        g.stroke();
        const a = time * 0.08;
        g.strokeStyle = PAL.cyan;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(a) * 10, cy + Math.sin(a) * 10);
        g.stroke();
        if (Math.floor(time / 10) % 3 === 0) rect(g, cx + 5, cy - 4, 2, 2, PAL.pink);
      } else {
        for (let r = 0; r < 4; r++) {
          const len = 10 + ((r * 13 + Math.floor(time / 9)) % 30);
          rect(g, x + 3, y + 3 + r * 6, len, 3, r % 2 ? PAL.cyan : PAL.white);
        }
      }
    }
    g.restore();
  },

  liveFront(g, time, hype, opts = {}) {
    paintBeams(g, time, [
      ...ARMS.map((a, i) => ({ x: a.x + a.dir * 12, top: 64, color: 'rgba(40,220,255,0.11)', speed: 0.01 + i * 0.002, phase: i * 2.5, sway: 70, spread: 36 })),
      { x: 120, top: 54, color: 'rgba(255,62,165,0.07)', speed: 0.009, phase: 1.2, sway: 55, spread: 34 },
      { x: LW - 120, top: 54, color: 'rgba(255,62,165,0.07)', speed: 0.011, phase: 3.7, sway: 55, spread: 34 },
    ], LF, opts.reduceMotion);
    // LED ribbon along the front of the bleachers, above the ring ropes
    paintLedRibbon(g, time, { y: 204, h: 11, text: 'CYBER GYM', textColor: PAL.cyan, colors: [PAL.cyan, PAL.pink], reduceMotion: opts.reduceMotion });
  },
};
