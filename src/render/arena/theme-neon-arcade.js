// NEON ARCADE: a packed retro arcade hall behind the ring. Rows of glowing
// cabinets with marquees, animated screens, joysticks and buttons fill the
// wall, while three tribune tiers of players and spectators gather around the
// machines. The cabinet wall stays behind the shared screen, sponsor flags,
// crowd, HUD and fighters, and the ring apron stays dark so the fighters pop.
import {
  LF,
  LW,
  PAL,
  PIXEL_FONT,
  bands,
  paintBannerCords,
  paintBeams,
  paintBunting,
  paintFloodlights,
  paintLedRibbon,
  paintRing,
  paintRopes,
  paintScreenFrame,
  paintTribune,
  paintTruss,
  rect,
} from './common.js';

const ROPES = [
  { h: 18, c: PAL.pink },
  { h: 34, c: PAL.white },
  { h: 50, c: PAL.cyan },
];

const CABINET_COLORS = [
  { body: '#25105e', side: '#17083f', marquee: PAL.pink, screen: '#071a3d', accent: PAL.cyan },
  { body: '#062f4d', side: '#042238', marquee: PAL.cyan, screen: '#071233', accent: PAL.yellow },
  { body: '#4d1038', side: '#320a26', marquee: PAL.yellow, screen: '#12072f', accent: PAL.pink },
  { body: '#123d2b', side: '#0a291d', marquee: '#2fd17a', screen: '#061c2b', accent: PAL.cyan },
  { body: '#3b1666', side: '#270d47', marquee: '#b52cff', screen: '#080b35', accent: PAL.yellow },
  { body: '#5c2410', side: '#3d170a', marquee: '#ff8a3c', screen: '#160a2e', accent: PAL.cyan },
];

/**
 * Cabinet geometry in art pixels. Exported for tests so the arcade wall can
 * prove it really has a row of complete machines, not just coloured blocks.
 */
export const ARCADE_CABINETS = Object.freeze(
  Array.from({ length: 12 }, (_, i) => {
    const x = 5 + i * 39;
    const y = 96;
    const w = 35;
    const h = 100;
    return Object.freeze({
      x,
      y,
      w,
      h,
      marquee: Object.freeze({ x: x + 2, y: y + 2, w: w - 4, h: 13 }),
      screen: Object.freeze({ x: x + 5, y: y + 19, w: w - 10, h: 26 }),
      deck: Object.freeze({ x: x + 3, y: y + 49, w: w - 6, h: 15 }),
      joystick: Object.freeze({ x: x + 10, y: y + 53 }),
      buttons: Object.freeze([
        Object.freeze({ x: x + 20, y: y + 54 }),
        Object.freeze({ x: x + 26, y: y + 54 }),
        Object.freeze({ x: x + 23, y: y + 59 }),
      ]),
      coinDoor: Object.freeze({ x: x + 10, y: y + 70, w: 15, h: 20 }),
      color: CABINET_COLORS[i % CABINET_COLORS.length],
      pattern: i % 6,
    });
  }),
);

function paintCabinet(ctx, cabinet, index) {
  const { x, y, w, h, color } = cabinet;
  // Cabinet shell with a darker side cheek and a bright front edge.
  rect(ctx, x, y, w, h, color.body);
  rect(ctx, x, y, 3, h, color.side);
  rect(ctx, x + w - 3, y, 3, h, color.side);
  rect(ctx, x + 3, y, 1, h, color.accent);
  rect(ctx, x, y + h - 4, w, 4, '#05071f');

  // Lit marquee with a simple game-title glyph made from pixel bars.
  const m = cabinet.marquee;
  rect(ctx, m.x - 1, m.y - 1, m.w + 2, m.h + 2, '#05071f');
  rect(ctx, m.x, m.y, m.w, m.h, color.marquee);
  rect(ctx, m.x, m.y, m.w, 2, PAL.white);
  rect(ctx, m.x + 3, m.y + 5, 7, 3, '#16082f');
  rect(ctx, m.x + 13, m.y + 4, 4, 5, '#16082f');
  rect(ctx, m.x + 20, m.y + 5, 8, 3, '#16082f');
  rect(ctx, m.x + 5, m.y + 10, m.w - 10, 1, 'rgba(255,255,255,0.75)');

  // Screen bezel. The moving game picture is painted live behind the crowd.
  const s = cabinet.screen;
  rect(ctx, s.x - 2, s.y - 2, s.w + 4, s.h + 4, '#05071f');
  rect(ctx, s.x - 1, s.y - 1, s.w + 2, s.h + 2, color.accent);
  rect(ctx, s.x, s.y, s.w, s.h, color.screen);
  rect(ctx, s.x + 2, s.y + 2, 7, 1, 'rgba(255,255,255,0.35)');

  // Control deck, readable joystick and three chunky buttons.
  const d = cabinet.deck;
  rect(ctx, d.x - 1, d.y - 1, d.w + 2, d.h + 2, '#05071f');
  rect(ctx, d.x, d.y, d.w, d.h, '#1a2050');
  rect(ctx, d.x, d.y, d.w, 2, color.accent);
  const j = cabinet.joystick;
  rect(ctx, j.x - 3, j.y + 7, 7, 3, '#05071f');
  rect(ctx, j.x, j.y + 2, 1, 6, PAL.white);
  rect(ctx, j.x - 2, j.y - 2, 5, 5, index % 2 ? PAL.cyan : PAL.pink);
  rect(ctx, j.x - 1, j.y - 1, 2, 2, PAL.white);
  const buttonColors = [PAL.pink, PAL.yellow, PAL.cyan];
  cabinet.buttons.forEach((button, i) => {
    rect(ctx, button.x - 2, button.y - 2, 5, 5, '#05071f');
    rect(ctx, button.x - 1, button.y - 1, 3, 3, buttonColors[(i + index) % buttonColors.length]);
    rect(ctx, button.x - 1, button.y - 1, 1, 1, PAL.white);
  });

  // Coin door and speaker slits below the deck.
  const coin = cabinet.coinDoor;
  rect(ctx, coin.x, coin.y, coin.w, coin.h, '#0a0f36');
  rect(ctx, coin.x, coin.y, coin.w, 1, color.accent);
  rect(ctx, coin.x + 3, coin.y + 4, 3, 5, '#05071f');
  rect(ctx, coin.x + 9, coin.y + 4, 3, 5, '#05071f');
  rect(ctx, coin.x + 4, coin.y + 5, 1, 3, PAL.yellow);
  rect(ctx, coin.x + 10, coin.y + 5, 1, 3, PAL.yellow);
  rect(ctx, coin.x + 4, coin.y + 14, 7, 2, '#05071f');
  for (let slit = 0; slit < 3; slit++) {
    rect(ctx, x + 5, y + 72 + slit * 5, 3, 1, color.accent);
    rect(ctx, x + w - 8, y + 72 + slit * 5, 3, 1, color.accent);
  }
}

function paintScreenPattern(g, cabinet, time, lowDetail) {
  const s = cabinet.screen;
  const { accent, marquee } = cabinet.color;
  const t = Math.floor(time / (lowDetail ? 8 : 4));
  rect(g, s.x, s.y, s.w, s.h, cabinet.color.screen);

  if (cabinet.pattern === 0) {
    // Maze corridors and pellets.
    for (let row = 0; row < 4; row++) {
      rect(g, s.x + 2, s.y + 4 + row * 7, s.w - 4, 1, accent);
      rect(g, s.x + 3 + ((row * 7 + t) % 17), s.y + 4 + row * 7, 4, 4, cabinet.color.screen);
    }
    for (let x = s.x + 3; x < s.x + s.w - 2; x += 5) rect(g, x, s.y + 25, 2, 2, PAL.yellow);
    rect(g, s.x + 3 + (t % 18), s.y + 11, 4, 4, PAL.yellow);
  } else if (cabinet.pattern === 1) {
    // Invader rows marching in tidy steps.
    const shift = (t % 5) - 2;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4; col++) {
        const x = s.x + 3 + col * 6 + shift;
        const y = s.y + 4 + row * 7;
        rect(g, x, y, 4, 3, row % 2 ? marquee : accent);
        rect(g, x - 1, y + 3, 2, 2, row % 2 ? marquee : accent);
        rect(g, x + 3, y + 3, 2, 2, row % 2 ? marquee : accent);
      }
    }
    rect(g, s.x + 10, s.y + 26, 5, 3, PAL.white);
  } else if (cabinet.pattern === 2) {
    // Vertical racer with scrolling lane stripes.
    rect(g, s.x + 4, s.y, 1, s.h, accent);
    rect(g, s.x + s.w - 5, s.y, 1, s.h, accent);
    for (let y = -6; y < s.h; y += 8) rect(g, s.x + 12, s.y + ((y + t * 2) % (s.h + 8)), 2, 5, PAL.white);
    rect(g, s.x + 9 + (t % 3) * 3, s.y + 22, 6, 6, marquee);
    rect(g, s.x + 11 + (t % 3) * 3, s.y + 24, 2, 2, PAL.white);
  } else if (cabinet.pattern === 3) {
    // Platform shelves, coins and a little jumper.
    for (const [x, y, w] of [[2, 9, 10], [13, 16, 10], [4, 24, 17]]) {
      rect(g, s.x + x, s.y + y, w, 2, accent);
    }
    for (let i = 0; i < 4; i++) rect(g, s.x + 4 + i * 6, s.y + 4 + (i % 2) * 7, 3, 3, PAL.yellow);
    rect(g, s.x + 4 + (t % 16), s.y + 19 - (t % 4 === 1 ? 4 : 0), 4, 5, marquee);
  } else if (cabinet.pattern === 4) {
    // Starfield shooter.
    for (let i = 0; i < 14; i++) {
      const x = s.x + ((i * 11 + 3) % (s.w - 2));
      const y = s.y + ((i * 7 + t * (1 + (i % 3))) % s.h);
      rect(g, x, y, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1, i % 3 ? PAL.white : accent);
    }
    rect(g, s.x + 10, s.y + 23, 5, 4, marquee);
    rect(g, s.x + 12, s.y + 20, 1, 4, PAL.yellow);
  } else {
    // Falling blocks.
    const colors = [PAL.cyan, PAL.pink, PAL.yellow, '#2fd17a', '#b52cff'];
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 5; col++) {
        if ((row * 3 + col + t) % 5 === 0) continue;
        rect(g, s.x + 2 + col * 5, s.y + 8 + row * 5, 4, 4, colors[(row + col) % colors.length]);
      }
    }
    rect(g, s.x + 7 + (t % 3) * 5, s.y + 2, 9, 4, marquee);
  }

  // Glass shine stays subtle so the screens glow without washing out fighters.
  rect(g, s.x + 2, s.y + 2, 8, 1, 'rgba(255,255,255,0.4)');
  rect(g, s.x + 2, s.y + 4, 4, 1, 'rgba(255,255,255,0.22)');
}

function carpetTrim(ctx, ay) {
  const colors = [PAL.pink, PAL.cyan, PAL.yellow, '#b52cff'];
  for (let x = 4, i = 0; x < LW - 8; x += 16, i++) {
    rect(ctx, x, ay + 7, 5, 2, colors[i % colors.length]);
    rect(ctx, x + 7, ay + 12, 3, 3, colors[(i + 2) % colors.length]);
    rect(ctx, x + 2, ay + 17, 7, 1, colors[(i + 1) % colors.length]);
  }
}

export const neonArcade = {
  id: 'neonArcade',
  name: 'NEON ARCADE',
  music: 'fight-3.mp3',
  surround: { top: '#07031f', bottom: '#120733' },
  trims: [PAL.pink, PAL.yellow],
  reflect: { alpha: 0.12, fade: '18,7,51' },
  confetti: [PAL.pink, PAL.cyan, PAL.yellow, '#2fd17a', PAL.white],
  crowd: {
    seed: 41,
    palette: {
      shirts: [PAL.cyan, PAL.pink, PAL.white, PAL.yellow, '#6b7cff', '#ff8a3c', '#2fd17a', '#b52cff'],
      caps: [PAL.pink, PAL.cyan, PAL.yellow, PAL.white],
      props: [PAL.pink, PAL.cyan, PAL.yellow],
    },
    rows: [
      { base: 170, dim: 0.14 },
      { base: 190, dim: 0.07 },
      { base: 208, dim: 0 },
    ],
    dimColor: '18,7,51',
    spacing: 7,
    gaps: 0.05,
    skip: (x) => x < 18 || x > LW - 18,
  },

  paintBack(ctx) {
    bands(ctx, [[0, '#07031f'], [34, '#0b0630'], [72, '#120842'], [101, '#170a4a'], [214, '#10063a'], [235, '#0b0430']]);
    // Arcade carpet wall pattern behind the cabinets.
    for (let y = 48; y < 101; y += 12) {
      for (let x = (y % 24 === 0 ? 8 : 20); x < LW; x += 36) {
        rect(ctx, x, y, 5, 2, 'rgba(255,62,165,0.18)');
        rect(ctx, x + 12, y + 5, 3, 3, 'rgba(40,220,255,0.16)');
      }
    }
    paintTruss(ctx, '#34206e', '#21134d', '#ffe9a8');
    paintFloodlights(ctx, 4, 44, { frame: '#34206e', glow: 'rgba(255,225,74,0.10)' });
    paintFloodlights(ctx, LW - 28, 44, { frame: '#34206e', glow: 'rgba(255,62,165,0.10)' });

    // Tribune steps first, then the cabinet wall in front of them. Crowd rows
    // are painted live over both, so people read as gathered around machines.
    paintTribune(ctx, {
      top: 148,
      rowH: 20,
      rows: 3,
      seat: '#1b0f4d',
      seat2: '#140a3d',
      edge: '#4a2a8e',
      rail: '#6b3fb8',
      seatDot: '#2c1766',
      aisles: [96, LW - 105],
    });
    ARCADE_CABINETS.forEach((cabinet, i) => paintCabinet(ctx, cabinet, i));

    paintScreenFrame(ctx, { frame: '#34206e' });
    paintBannerCords(ctx, '#7a5ac8');

    // Dark riser and ring keep a clean separation from the busy cabinet wall.
    rect(ctx, 0, 211, LW, 10, '#08042a');
    rect(ctx, 0, 211, LW, 2, PAL.pink);
    rect(ctx, 0, 219, LW, 1, PAL.cyan);
    paintRing(ctx, {
      mat: '#17105e',
      mat2: '#120b4d',
      line: PAL.yellow,
      apron: '#0d0638',
      apronTop: PAL.white,
      apronLine: PAL.pink,
      post: '#c8ccec',
      post2: '#7a5ac8',
      pads: [PAL.pink, PAL.cyan],
      ropes: ROPES,
      trim: carpetTrim,
    });
  },

  paintFront(ctx) {
    paintRopes(ctx, ROPES);
  },

  liveBack(g, time, hype, opts = {}) {
    const t = opts.reduceMotion ? 0 : time;
    const lowDetail = (opts.density ?? 1) <= 0.5;
    paintBunting(g, t, { x0: 42, x1: 154, y: 52, sag: 5, colors: [PAL.pink, PAL.yellow, PAL.cyan], reduceMotion: opts.reduceMotion });
    paintBunting(g, t, { x0: LW - 154, x1: LW - 42, y: 52, sag: 5, colors: [PAL.cyan, PAL.pink, PAL.yellow], reduceMotion: opts.reduceMotion });

    ARCADE_CABINETS.forEach((cabinet, i) => {
      // PERFORMANCE LOW keeps every cabinet readable but animates only half
      // of the screens and marquee chase lights.
      if (!lowDetail || i % 2 === 0) paintScreenPattern(g, cabinet, t + i * 7, lowDetail);
      const m = cabinet.marquee;
      const step = opts.reduceMotion ? 0 : Math.floor(t / 5);
      for (let x = m.x + 2, bulb = 0; x < m.x + m.w - 2; x += 5, bulb++) {
        const lit = (bulb + step + i) % 3 !== 0;
        if (lowDetail && bulb % 2) continue;
        rect(g, x, m.y + m.h - 2, 2, 2, lit ? PAL.white : '#3a1a5e');
      }
    });
  },

  liveFront(g, time, hype, opts = {}) {
    const lowDetail = (opts.density ?? 1) <= 0.5;
    paintBeams(g, time, [
      { x: 58, top: 49, color: 'rgba(255,62,165,0.07)', speed: 0.01, phase: 0, sway: 52, spread: 34 },
      { x: LW - 58, top: 49, color: 'rgba(40,220,255,0.07)', speed: 0.011, phase: 2.4, sway: 52, spread: 34 },
    ], LF, opts.reduceMotion);
    if (!lowDetail) {
      paintLedRibbon(g, time, { x: 30, y: 216, w: 92, h: 12, text: 'INSERT COIN', textColor: PAL.yellow, colors: [PAL.pink, PAL.yellow], reduceMotion: opts.reduceMotion });
      paintLedRibbon(g, time, { x: LW - 122, y: 216, w: 92, h: 12, text: 'NEON ARCADE', textColor: PAL.cyan, colors: [PAL.cyan, PAL.pink], reduceMotion: opts.reduceMotion });
    } else {
      paintLedRibbon(g, time, { x: LW / 2 - 46, y: 216, w: 92, h: 12, text: 'NEON ARCADE', textColor: PAL.cyan, colors: [PAL.cyan, PAL.pink], reduceMotion: opts.reduceMotion });
    }
  },
};
