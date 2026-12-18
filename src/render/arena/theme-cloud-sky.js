// CLOUD NINE SKY ARENA: blue sky stadium, drifting pixel clouds, a floating fight
// platform, fans in three cloud-bank tiers with flags and signs, cyan-pink pennant
// bunting, pole floodlights and balloon-lifted sponsor banners.
import { BANNERS, LH, LW, P, PAL, SCREEN_ART, bands, paintBunting, paintFloodlights, paintScreenFrame, rect, seeded } from './common.js';

const CLOUD = '#ffffff';
const CLOUD_SHADE = '#cfe4fa';
const CLOUD_DEEP = '#a9cbef';

/** Chunky pixel cloud made of stacked rounded rows. */
function cloud(g, x, y, w, light = CLOUD, mid = CLOUD_SHADE, deep = CLOUD_DEEP) {
  const h = Math.max(6, Math.round(w * 0.32));
  const rows = [
    [0.3, 0.45],
    [0.15, 0.75],
    [0.05, 0.92],
    [0, 1],
    [0.04, 0.96],
  ];
  const rh = Math.max(1, Math.round(h / rows.length));
  rows.forEach(([a, b], i) => rect(g, x + w * a, y + i * rh, w * (b - a), rh, i >= 3 ? mid : light));
  rect(g, x + w * 0.08, y + rows.length * rh - 1, w * 0.84, 1, deep);
  // a second puff on top
  rect(g, x + w * 0.5, y - rh, w * 0.28, rh, light);
  rect(g, x + w * 0.45, y, w * 0.38, rh, light);
}

function makeClouds() {
  const rnd = seeded(31);
  return Array.from({ length: 9 }, (_, i) => ({
    x: rnd() * LW,
    y: 8 + rnd() * 88,
    w: 30 + rnd() * 44,
    speed: 0.02 + rnd() * 0.04,
    far: i % 3 === 0,
  }));
}

/** Pennant string between two points with a sag; returns flag positions. */
function pennants(g, x0, x1, y, sag, time, offset) {
  const n = Math.floor((x1 - x0) / 9);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x0 + (x1 - x0) * t;
    const yy = y + Math.sin(t * Math.PI) * sag;
    rect(g, x, yy, 9, 1, '#e8f4ff');
    if (i === n) break;
    const flap = Math.round(Math.sin(time * 0.12 + i + offset));
    const c = (i + offset) % 2 ? PAL.pink : PAL.cyan;
    for (let k = 0; k < 4; k++) rect(g, x + 2 + k * 0.5 + flap * (k / 4), yy + 1 + k, 5 - k, 1, c);
  }
}

export const cloudSky = {
  id: 'cloudSky',
  name: 'CLOUD NINE SKY',
  music: 'fight-2.mp3',
  surround: { top: '#1546a8', bottom: '#2c3d86' },
  trims: [PAL.cyan, PAL.pink],
  confetti: [PAL.pink, PAL.cyan, PAL.yellow, PAL.white],
  crowd: {
    rows: [
      { base: 176, dim: 0.1 },
      { base: 192, dim: 0.05 },
      { base: 208, dim: 0 },
    ],
    dimColor: '21,70,168',
    skip: (x) => x < 34 || x > LW - 34,
    spacing: 8,
    palette: {
      shirts: [PAL.cyan, PAL.pink, PAL.white, PAL.yellow, '#6b7cff', '#ff8a3c', '#2fd17a'],
    },
  },

  init() {
    this.clouds = makeClouds();
  },

  paintBack(ctx) {
    bands(ctx, [[0, '#1546a8'], [30, '#1a55bd'], [60, '#2064cc'], [90, '#2a74d8'], [120, '#3684e0'], [150, '#4594e6'], [180, '#55a3ea'], [210, '#62acec'], [235, '#62acec']]);
    // sun peeking past the right banner
    rect(ctx, 452, 60, 20, 20, '#fff6c0');
    rect(ctx, 449, 63, 26, 14, '#fff6c0');
    rect(ctx, 455, 57, 14, 26, '#fff6c0');
    rect(ctx, 455, 63, 14, 14, '#ffffff');
    // far floating islands
    for (const [x, y, w] of [[40, 128, 26], [180, 120, 18], [300, 124, 22], [430, 132, 28]]) {
      rect(ctx, x, y, w, 3, '#7fe0a0');
      rect(ctx, x + 2, y + 3, w - 4, 3, '#4a6aa8');
      rect(ctx, x + w * 0.3, y + 6, w * 0.4, 3, '#3a5898');
    }
    // three cloud-bank tiers the fans sit in, pink/cyan trim on each step
    for (const [tier, y] of [[0, 158], [1, 174], [2, 190]]) {
      for (let x = -10; x < LW + 10; x += 34) {
        cloud(ctx, x + tier * 12, y + ((x / 34 + tier) % 2) * 3, 52, '#eef6ff', '#d6e8fa', '#b7d3f2');
      }
      rect(ctx, 0, y + 14, LW, 4, '#d6e8fa');
      rect(ctx, 0, y + 17, LW, 1, tier % 2 ? PAL.cyan : PAL.pink);
    }
    rect(ctx, 0, 206, LW, 8, '#d6e8fa');
    // corner poles with long flags and a floodlight bank on top
    for (const px of [12, LW - 14]) {
      rect(ctx, px, 112, 3, 120, '#f2f8ff');
      rect(ctx, px + 2, 112, 1, 120, '#b8d0ee');
      rect(ctx, px - 1, 109, 5, 4, PAL.yellow);
    }
    paintFloodlights(ctx, 1, 92, { frame: '#eaf6ff', lamp: '#fff6c0', glow: 'rgba(255,246,192,0.16)' });
    paintFloodlights(ctx, LW - 25, 92, { frame: '#eaf6ff', lamp: '#fff6c0', glow: 'rgba(255,246,192,0.16)' });
    // the arena screen floats: white frame with cyan trim
    paintScreenFrame(ctx, { frame: '#eaf6ff', inner: '#0b1650', hanger: false });
    rect(ctx, SCREEN_ART.x - 3, SCREEN_ART.y + SCREEN_ART.h + 3, SCREEN_ART.w + 6, 1, PAL.cyan);
    // floating platform: tiled top, pink edge, underside
    rect(ctx, 0, 222, LW, 18, '#eaf6ff');
    for (let y = 224; y < 240; y += 5) rect(ctx, 0, y, LW, 1, '#c9e2f8');
    for (let x = 0; x < LW; x += 24) rect(ctx, x, 222, 1, 18, '#c9e2f8');
    rect(ctx, 0, 222, LW, 1, PAL.white);
    rect(ctx, 0, 240, LW, 4, PAL.pink);
    rect(ctx, 0, 244, LW, 1, PAL.cyan);
    for (let y = 245; y < LH; y++) {
      const inset = Math.round((y - 245) * 1.4);
      rect(ctx, inset, y, LW - inset * 2, 1, y % 4 ? '#2c3d86' : '#24336f');
    }
    // sky visible under the tapering platform
    for (let y = 245; y < LH; y++) {
      const inset = Math.round((y - 245) * 1.4);
      rect(ctx, 0, y, inset, 1, '#62acec');
      rect(ctx, LW - inset, y, inset, 1, '#62acec');
    }
  },

  liveBack(g, time, hype, opts = {}) {
    const t = opts.reduceMotion ? 0 : time;
    // drifting clouds (far ones slower and paler)
    for (const c of this.clouds) {
      const x = ((c.x - t * c.speed) % (LW + 80) + LW + 80) % (LW + 80) - 60;
      if (c.far) cloud(g, x, c.y, c.w * 0.7, '#d9ecff', '#bcd8f6', '#a3c6ee');
      else cloud(g, x, c.y, c.w);
    }
    // long cyan / pink flags on the poles
    for (const [i, px] of [12, LW - 14].entries()) {
      for (let k = 0; k < 40; k++) {
        const wave = Math.round(Math.sin(t * 0.1 + k * 0.25) * 1.5);
        const c = i === 0 ? PAL.pink : PAL.cyan;
        const dir = i === 0 ? 1 : -1;
        rect(g, i === 0 ? px + 3 : px - 9, 116 + k + wave * 0, 9, 1, k % 10 === 9 ? PAL.white : c);
        if (k % 8 === 0) rect(g, i === 0 ? px + 12 + wave * dir : px - 10 + wave * dir, 116 + k, 1, 1, c);
      }
    }
    pennants(g, 0, LW / 2, 98, 10, t, 0);
    pennants(g, LW / 2, LW, 98, 10, t, 1);
    // second bunting string over the cloud stands
    paintBunting(g, t, { x0: 16, x1: LW / 2, y: 142, sag: 8, reduceMotion: opts.reduceMotion });
    paintBunting(g, t, { x0: LW / 2, x1: LW - 16, y: 142, sag: 8, colors: [PAL.cyan, PAL.pink, PAL.yellow], reduceMotion: opts.reduceMotion });
  },

  liveFront(g, time, hype, opts = {}) {
    const t = opts.reduceMotion ? 0 : time;
    // front cloud puffs hide the fans' legs, so they look seated in the clouds
    for (let x = -14, i = 0; x < LW + 14; x += 26, i++) {
      const bob = Math.round(Math.sin(t * 0.03 + i) * 1);
      cloud(g, x, 199 + (i % 2) * 3 + bob, 40, '#f6fbff', '#d6e8fa', '#b7d3f2');
    }
    rect(g, 0, 212, LW, 10, '#f6fbff');
    rect(g, 0, 220, LW, 2, '#d6e8fa');
    // thruster glow under the platform and the screen
    g.save();
    g.globalCompositeOperation = 'lighter';
    const flick = opts.reduceMotion ? 0.75 : 0.5 + Math.abs(Math.sin(time * 0.5)) * 0.5;
    for (const x of [90, 190, 290, 390]) {
      g.fillStyle = `rgba(40,220,255,${0.35 * flick})`;
      g.fillRect(x - 6, LH - 6, 12, 6);
      g.fillStyle = `rgba(255,255,255,${0.4 * flick})`;
      g.fillRect(x - 2, LH - 4, 4, 4);
    }
    for (const x of [SCREEN_ART.x + 14, SCREEN_ART.x + SCREEN_ART.w - 18]) {
      g.fillStyle = `rgba(40,220,255,${0.45 * flick})`;
      g.fillRect(x, SCREEN_ART.y + SCREEN_ART.h + 4, 4, 3 + Math.round(flick * 2));
    }
    g.restore();
    // LED chase dots along the platform's pink edge
    const step = opts.reduceMotion ? 0 : Math.floor(time / 5);
    for (let x = 4, i = 0; x < LW - 4; x += 8, i++) {
      rect(g, x, 241, 3, 2, (i + step) % 4 < 2 ? PAL.white : PAL.cyan);
    }
    // balloons lifting the sponsor banners
    for (const [bi, b] of BANNERS.entries()) {
      const bx = b.x / P;
      const bw = b.w / P;
      for (const [k, x] of [bx + 9, bx + bw - 9].entries()) {
        const bob = Math.round(Math.sin(t * 0.05 + bi * 2 + k) * 1.5);
        const c = k ? PAL.cyan : PAL.pink;
        rect(g, x, 44 + bob, 1, 12 - bob, '#e8f4ff');
        rect(g, x - 4, 36 + bob, 9, 8, c);
        rect(g, x - 3, 35 + bob, 7, 10, c);
        rect(g, x - 2, 37 + bob, 2, 2, PAL.white);
        rect(g, x, 45 + bob, 1, 1, c);
      }
    }
  },
};

