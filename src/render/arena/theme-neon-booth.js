// NEON BOOTH ARENA (main theme): dark blue event stadium, cyan and pink neon tubes,
// floodlight banks, sweeping spotlights, five tiers of bright detailed crowd
// (Ilham asked for the people to read clearly, not dark silhouettes) with
// lightsticks and fan flags, a big "HYPE  FIGHT" neon sign and a glossy floor
// that reflects the lights and the fighters.
import { FLOOR, LF, LW, PAL, PIXEL_FONT, W, bands, makeCanvas, paintBannerCords, paintBeams, paintBunting, paintFloodlights, paintLedRibbon, paintScreenFrame, paintTribune, paintTruss, rect } from './common.js';

const TUBES = [
  { x: 8, c: PAL.pink },
  { x: 20, c: PAL.cyan },
  { x: LW - 10, c: PAL.cyan },
  { x: LW - 22, c: PAL.pink },
];
const SIGN = { x: 250, y: 194, w: 460, h: 62 }; // stage px, under the arena screen

function paintSign(dim) {
  const c = makeCanvas(SIGN.w + 40, SIGN.h + 40);
  const g = c.getContext('2d');
  const ox = 20;
  const oy = 20;
  // backing plate with a pixel frame
  g.fillStyle = 'rgba(4,6,28,0.9)';
  g.fillRect(ox, oy, SIGN.w, SIGN.h);
  g.fillStyle = '#2a3478';
  g.fillRect(ox, oy, SIGN.w, 3);
  g.fillRect(ox, oy + SIGN.h - 3, SIGN.w, 3);
  g.fillRect(ox, oy, 3, SIGN.h);
  g.fillRect(ox + SIGN.w - 3, oy, 3, SIGN.h);
  g.font = `40px ${PIXEL_FONT}`;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  const cy = oy + SIGN.h / 2 + 2;
  // "HYPE" + one character of space + "FIGHT", centered
  const words = [
    { t: 'HYPE', x: ox + SIGN.w / 2 - 200, color: PAL.pink, core: '#ffd6ec', on: !dim },
    { t: 'FIGHT', x: ox + SIGN.w / 2 + 0, color: PAL.cyan, core: '#dcfbff', on: true },
  ];
  for (const w of words) {
    g.save();
    g.globalAlpha = w.on ? 1 : 0.35;
    g.shadowColor = w.color;
    g.shadowBlur = 18;
    g.strokeStyle = w.color;
    g.lineWidth = 5;
    g.strokeText(w.t, w.x, cy);
    g.shadowBlur = 8;
    g.fillStyle = w.color;
    g.fillText(w.t, w.x, cy);
    g.shadowBlur = 0;
    g.lineWidth = 1.5;
    g.strokeStyle = w.core;
    g.strokeText(w.t, w.x, cy);
    g.restore();
  }
  return c;
}

export const neonBooth = {
  id: 'neonBooth',
  name: 'NEON BOOTH',
  music: 'fight-1.mp3',
  surround: { top: '#03051a', bottom: '#080e3a' },
  trims: [PAL.cyan, PAL.pink],
  reflect: { alpha: 0.22, fade: '8,14,58' },
  confetti: [PAL.pink, PAL.cyan, PAL.yellow, PAL.white],
  crowd: {
    // Bright detailed people (faces, hair, caps, colourful shirts) so the
    // stands read as a real crowd at booth distance; only a whisper of depth
    // dimming on the back tiers, fighters still pop in front.
    palette: {
      shirts: [PAL.cyan, PAL.pink, PAL.white, PAL.yellow, '#6b7cff', '#ff8a3c', '#2fd17a', '#b52cff'],
      caps: [PAL.pink, PAL.cyan, PAL.white, PAL.yellow],
      props: [PAL.pink, PAL.cyan, PAL.yellow],
    },
    rows: [
      { base: 134, dim: 0.16 },
      { base: 152, dim: 0.11 },
      { base: 170, dim: 0.07 },
      { base: 188, dim: 0.03 },
      { base: 208, dim: 0 },
    ],
    dimColor: '16,26,110',
    skip: (x) => x < 28 || x > LW - 28 || (x > 92 && x < 109) || (x > LW - 109 && x < LW - 92), // edges + stair aisles
    spacing: 7,
  },

  init() {
    this.signOn = paintSign(false);
    this.signDim = paintSign(true);
    document.fonts?.load(`40px ${PIXEL_FONT}`).then(() => {
      this.signOn = paintSign(false);
      this.signDim = paintSign(true);
    }).catch(() => {});
  },

  paintBack(ctx) {
    bands(ctx, [[0, '#03051a'], [20, '#050824'], [50, '#070b2e'], [90, '#0a1040'], [128, '#0e175a'], [150, '#13207a'], [176, '#1a2a8e'], [200, '#14207a'], [210, '#14207a']]);
    paintTruss(ctx, '#232c6e', '#161d58', '#c7ccff');
    // five tiers of stands behind the crowd, aisles with step lights
    paintTribune(ctx, {
      top: 118, rowH: 18, rows: 5,
      seat: '#1c2c7c', seat2: '#162464', edge: '#3d50c4', rail: '#5a6fe0', seatDot: '#2e409c',
      aisles: [96, LW - 105],
    });
    // floodlight banks in the top corners, clear of the HP bars and banners
    paintFloodlights(ctx, 4, 44, { frame: '#2a3478' });
    paintFloodlights(ctx, LW - 28, 44, { frame: '#2a3478' });
    // neon tubes on the side walls
    for (const t of TUBES) {
      rect(ctx, t.x, 52, 3, 156, t.c);
      rect(ctx, t.x + 1, 52, 1, 156, PAL.white);
      rect(ctx, t.x - 1, 50, 5, 3, '#2a3478');
      rect(ctx, t.x - 1, 207, 5, 3, '#2a3478');
    }
    paintScreenFrame(ctx, { frame: '#2a3478' });
    paintBannerCords(ctx, '#5a64b0');
    // sign rods
    rect(ctx, 140, 43, 1, 55, '#3a4490');
    rect(ctx, LW - 141, 43, 1, 55, '#3a4490');
    // stage riser behind the fighters
    rect(ctx, 0, 210, LW, 25, '#070b30');
    rect(ctx, 0, 210, LW, 2, PAL.cyan);
    rect(ctx, 0, 233, LW, 2, PAL.pink);
    for (let x = 0; x < LW; x += 40) rect(ctx, x, 212, 1, 21, '#0d1450');
    // glossy floor
    bands(ctx, [[235, '#0d1758'], [240, '#0b1450'], [248, '#0a1146'], [258, '#080e3a'], [270, '#080e3a']]);
    rect(ctx, 0, 236, LW, 1, '#2a3a9e');
    for (const t of TUBES) {
      for (let y = 238; y < 270; y += 2) rect(ctx, t.x, y, 3, 1, t.c === PAL.pink ? 'rgba(255,62,165,0.25)' : 'rgba(40,220,255,0.25)');
    }
  },

  liveBack(g, time, hype, opts = {}) {
    // pennant bunting in the gaps beside the neon sign, over the top tier
    paintBunting(g, time, { x0: 48, x1: 150, y: 104, sag: 5, reduceMotion: opts.reduceMotion });
    paintBunting(g, time, { x0: LW - 150, x1: LW - 48, y: 104, sag: 5, colors: [PAL.cyan, PAL.pink, PAL.yellow], reduceMotion: opts.reduceMotion });
    // big fan flags on poles flanking the neon sign, waving on the shared beat
    const beat = opts.reduceMotion ? 0 : Math.floor(time / 12) % 2;
    for (const [px, dir, c] of [[26, 1, PAL.pink], [LW - 27, -1, PAL.cyan]]) {
      rect(g, px, 96, 2, 34, '#8c92c8');
      rect(g, px - 1, 93, 4, 4, PAL.yellow);
      for (let k = 0; k < 11; k++) {
        const w = 20 - Math.floor(k / 3);
        const fx = dir > 0 ? px + 2 : px - w;
        rect(g, fx + (beat && k > 5 ? dir : 0), 97 + k, w, 1, k === 5 ? PAL.white : c);
      }
    }
  },

  liveFront(g, time, hype, opts = {}) {
    // tube glow (flickers a little)
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const [i, t] of TUBES.entries()) {
      const a = opts.reduceMotion ? 0.13 : 0.13 + Math.sin(time * 0.21 + i * 2) * 0.03;
      g.fillStyle = t.c === PAL.pink ? `rgba(255,62,165,${a})` : `rgba(40,220,255,${a})`;
      g.fillRect(t.x - 4, 50, 11, 160);
    }
    g.restore();
    // LED chase on the riser
    const step = opts.reduceMotion ? 0 : Math.floor(time / 4);
    for (let x = 3, i = 0; x < LW; x += 6, i++) {
      const lit = (i + step) % 6 < 2;
      rect(g, x, 221, 2, 2, lit ? (i % 12 < 6 ? PAL.pink : PAL.cyan) : '#141c5a');
    }
    paintBeams(g, time, [
      { x: 30, top: 49, color: 'rgba(40,220,255,0.10)', speed: 0.013, phase: 0, sway: 70 },
      { x: 150, top: 49, color: 'rgba(255,62,165,0.09)', speed: 0.01, phase: 1.5, sway: 60 },
      { x: 330, top: 49, color: 'rgba(255,62,165,0.09)', speed: 0.011, phase: 3, sway: 60 },
      { x: 450, top: 49, color: 'rgba(40,220,255,0.10)', speed: 0.012, phase: 4.5, sway: 70 },
    ], LF, opts.reduceMotion);
    // LED ribbon labels on the riser, clear of the fighters' start spots
    paintLedRibbon(g, time, { x: 34, y: 216, w: 86, h: 12, text: 'HYPE!', textColor: PAL.pink, reduceMotion: opts.reduceMotion });
    paintLedRibbon(g, time, { x: LW - 120, y: 216, w: 86, h: 12, text: 'FIGHT!', textColor: PAL.cyan, colors: [PAL.cyan, PAL.pink], reduceMotion: opts.reduceMotion });
    // light pools where the beams hit the floor
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const [i, x] of [30, 150, 330, 450].entries()) {
      const sx = opts.reduceMotion ? x : x + Math.sin(time * [0.013, 0.01, 0.011, 0.012][i] + i * 1.5) * [70, 60, 60, 70][i];
      g.fillStyle = i % 3 ? 'rgba(255,62,165,0.08)' : 'rgba(40,220,255,0.09)';
      g.beginPath();
      g.ellipse(sx, LF + 4, 34, 4, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  },

  /** Full-resolution layer: the neon sign and its reflection in the glossy floor. */
  hires(ctx, time, opts = {}) {
    const flicker = !opts.reduceMotion && Math.sin(time * 0.7) * Math.sin(time * 0.131) > 0.93;
    const sign = flicker ? this.signDim : this.signOn;
    if (!sign) return;
    ctx.drawImage(sign, SIGN.x - 20, SIGN.y - 20);
    // reflection: flipped, squashed and faint
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, FLOOR + 2, W, 68);
    ctx.clip();
    ctx.globalAlpha = 0.16;
    ctx.translate(0, FLOOR + 4);
    ctx.scale(1, -0.45);
    ctx.drawImage(sign, SIGN.x - 20, -(SIGN.h + 40) - 30);
    ctx.restore();
  },
};
