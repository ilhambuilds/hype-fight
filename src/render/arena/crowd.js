// Pixel crowd shared by all arena themes. A theme passes a crowd config:
//   rows: [{ base, dim }]   base = art y of the feet line, dim = darkness 0..1 (depth)
//   palette: { shirts, skins, hairs, caps, props }
//   style: 'color' (detailed people) | 'silhouette' (dark figures with neon rim light)
//   robots: share of robot spectators (0..1), skip(x): leave gaps (aisles)
// The stands are split into four sections (blocks). Everyone in a block moves
// on the same beat: a tidy mexican wave rolls block to block as hype rises,
// and on a big cheer (hit, skill, KO) the whole crowd jumps together.
// Reduce motion freezes the crowd still; performance LOW paints half of them.

import { LW, PAL, rect, seeded, shade } from './common.js';

export const DEFAULT_PALETTE = Object.freeze({
  shirts: [PAL.cyan, PAL.pink, PAL.white, '#6b7cff', PAL.yellow, '#b52cff', '#2fd17a', '#ff8a3c'],
  skins: ['#f2c49b', '#e0a878', '#c98b5e', '#8d5a3b', '#ffd9b8', '#6b4430'],
  hairs: ['#1a1020', '#3b2416', '#6b3f1e', '#e8c15a', '#ff3ea5', '#28dcff', '#d9dbe8', '#8a2be2'],
  caps: [PAL.pink, PAL.cyan, PAL.white, PAL.yellow],
  props: [PAL.pink, PAL.cyan, PAL.yellow],
});

export const CROWD_SECTIONS = 4;
export const CROWD_BEAT_FRAMES = 36; // one shared hop beat, ~0.6s at 60fps

/** Which stand block a person sits in (0..3, left to right). */
export function crowdSection(x) {
  return Math.max(0, Math.min(CROWD_SECTIONS - 1, Math.floor((x / LW) * CROWD_SECTIONS)));
}

/** Share of the crowd painted for a performance mode: LOW halves the stands. */
export function crowdDensityFor(settings) {
  return settings?.performance === 'low' ? 0.5 : 1;
}

/**
 * Is this block cheering (arms up) right now? A big cheer pop lifts everyone
 * together; otherwise the mexican wave visits one block at a time, and at
 * high hype the two halves alternate. Same block, same answer, always.
 */
export function crowdCheering(time, section, hype = 0, pop = 0) {
  if (pop > 0.25) return true;
  if (hype > 0.75) return section % 2 === Math.floor(time / CROWD_BEAT_FRAMES) % 2;
  if (hype > 0.35) return section === Math.floor(time / 24) % (CROWD_SECTIONS + 2);
  return false;
}

/**
 * Hop height in art px for a cheering block. All blocks share one beat clock;
 * the wave offsets each block by a quarter beat so the jump rolls across the
 * stands, while a big pop removes the offset and everyone lands together.
 */
export function crowdHop(time, section, hype = 0, pop = 0) {
  if (!crowdCheering(time, section, hype, pop)) return 0;
  const offset = pop > 0.25 ? 0 : section * (CROWD_BEAT_FRAMES / CROWD_SECTIONS);
  const phase = (((time + offset) % CROWD_BEAT_FRAMES) + CROWD_BEAT_FRAMES) % CROWD_BEAT_FRAMES / CROWD_BEAT_FRAMES;
  const amp = 1 + pop * 2 + (hype > 0.75 ? 0.6 : 0);
  return Math.round(Math.sin(phase * Math.PI) * amp);
}

/** Arm/prop beat (0 or 1), shared by a whole block so props wave together. */
export function crowdBeat(time, section) {
  return Math.floor((time + section * 9) / 12) % 2;
}

export function makeCrowd(cfg) {
  const rnd = seeded(cfg.seed ?? 7);
  const pal = { ...DEFAULT_PALETTE, ...(cfg.palette ?? {}) };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const people = [];
  cfg.rows.forEach((row, ri) => {
    const step = cfg.spacing ?? 9;
    for (let x = 4 + (ri % 2) * 5 + (row.offset ?? 0); x < (row.to ?? LW - 4); x += step + Math.floor(rnd() * 3)) {
      if (x < (row.from ?? 0)) continue;
      if (cfg.skip?.(x, ri)) continue;
      if (rnd() < (cfg.gaps ?? 0.06)) continue;
      const shirt = pick(pal.shirts);
      const r = rnd();
      const p = {
        x,
        base: row.base,
        row: ri,
        section: crowdSection(x),
        densityRank: rnd(), // performance LOW keeps the lowest ranks only
        shirt,
        dark: shade(shirt, 0.62),
        skin: pick(pal.skins),
        hair: pick(pal.hairs),
        style: Math.floor(rnd() * 5), // short, cap, long, bun, spiky
        cap: pick(pal.caps),
        tall: rnd() < 0.3 ? 1 : 0,
        prop: r < 0.15 ? 'stick' : r < 0.23 ? 'flag' : r < 0.29 ? 'sign' : r < 0.33 ? 'finger' : r < 0.39 ? 'phone' : null,
        propColor: pick(pal.props),
        signKind: Math.floor(rnd() * 3), // heart, star, letter bars
        robot: rnd() < (cfg.robots ?? 0),
        rim: null,
      };
      if (cfg.style === 'silhouette') {
        const body = rnd() < 0.5 ? cfg.silhouette?.[0] ?? '#0a0f36' : cfg.silhouette?.[1] ?? '#080c2c';
        p.shirt = p.dark = p.skin = p.hair = p.cap = body;
        p.rim = x < LW / 2 ? cfg.rims?.[0] ?? PAL.pink : cfg.rims?.[1] ?? PAL.cyan;
        if (p.prop === 'finger' || p.prop === 'sign') p.prop = 'stick'; // glow sticks read best in the dark
      }
      people.push(p);
    }
  });
  return people;
}

function paintPerson(g, p, time, cheering, hop, silhouette) {
  const x = p.x;
  const b = p.base - hop;
  const top = b - 12 - p.tall;
  const beat = crowdBeat(time, p.section);
  rect(g, x - 3, b - 6, 7, 6, p.shirt);
  rect(g, x - 3, b - 1, 7, 1, p.dark);
  if (!silhouette) rect(g, x + 2, b - 6, 1, 5, p.dark);
  if (cheering) {
    rect(g, x - 4, top - 1 + beat, 1, 7, p.shirt);
    rect(g, x + 4, top - beat, 1, 7, p.shirt);
    rect(g, x - 4, top - 2 + beat, 1, 1, p.rim ?? p.skin);
    rect(g, x + 4, top - 1 - beat, 1, 1, p.rim ?? p.skin);
  } else {
    rect(g, x - 4, b - 5, 1, 4, p.dark);
    rect(g, x + 4, b - 5, 1, 4, p.dark);
  }

  if (p.robot) {
    const metal = silhouette ? p.shirt : '#9aa4c8';
    rect(g, x - 2, top + 1, 5, 5, metal);
    rect(g, x - 2, top + 3, 5, 1, PAL.cyan); // glowing visor
    rect(g, x, top - 1, 1, 2, metal);
    rect(g, x, top - 2, 1, 1, beat ? PAL.pink : PAL.cyan);
  } else {
    rect(g, x - 2, top + 1, 5, 5, p.skin);
    if (!silhouette) {
      rect(g, x - 1, top + 3, 1, 1, PAL.ink);
      rect(g, x + 1, top + 3, 1, 1, PAL.ink);
      if (cheering) rect(g, x, top + 5, 1, 1, '#7a1a3a');
    }
    switch (p.style) {
      case 1:
        rect(g, x - 2, top, 5, 2, p.cap);
        rect(g, x + 2, top + 1, 2, 1, p.cap);
        break;
      case 2:
        rect(g, x - 2, top, 5, 1, p.hair);
        rect(g, x - 3, top + 1, 1, 5, p.hair);
        rect(g, x + 3, top + 1, 1, 5, p.hair);
        break;
      case 3:
        rect(g, x - 2, top, 5, 1, p.hair);
        rect(g, x - 1, top - 2, 3, 2, p.hair);
        break;
      case 4:
        rect(g, x - 2, top, 5, 1, p.hair);
        rect(g, x - 2, top - 1, 1, 1, p.hair);
        rect(g, x, top - 1, 1, 1, p.hair);
        rect(g, x + 2, top - 1, 1, 1, p.hair);
        break;
      default:
        rect(g, x - 2, top, 5, 2, p.hair);
    }
  }
  // neon rim light on silhouettes
  if (p.rim) {
    rect(g, x - 2, top + (p.style === 3 ? -2 : 0), 5, 1, p.rim);
    rect(g, p.x < LW / 2 ? x - 3 : x + 3, b - 6, 1, 4, p.rim);
  }

  if (p.prop === 'stick') {
    const sx = cheering ? x + 4 : x + 3;
    const sy = (cheering ? top - 7 : b - 9) + beat;
    rect(g, sx, sy, 2, 5, p.propColor);
    rect(g, sx, sy, 2, 1, PAL.white);
  } else if (p.prop === 'flag') {
    // little fan flag on a pole, flapping on the block beat
    const px = x + 4;
    const py = (cheering ? top - 8 : b - 12) + beat;
    rect(g, px, py, 1, 8, '#c8ccec');
    const dir = p.section < 2 ? 1 : -1;
    for (let k = 0; k < 4; k++) {
      const fx = dir > 0 ? px + 1 : px - 7;
      rect(g, fx + (beat && k > 1 ? dir : 0), py + k, 6 - (k === 3 ? 2 : 0), 1, k === 1 ? PAL.white : p.propColor);
    }
  } else if (p.prop === 'finger' && cheering) {
    rect(g, x + 3, top - 6, 3, 4, p.propColor);
    rect(g, x + 4, top - 8, 1, 2, p.propColor);
  } else if (p.prop === 'sign') {
    const sy = (cheering ? top - 9 : top - 6) - (cheering ? beat : 0);
    rect(g, x - 6, sy, 13, 7, PAL.white);
    rect(g, x - 5, sy + 1, 11, 5, p.propColor);
    if (p.signKind === 0) {
      // heart
      rect(g, x - 2, sy + 2, 2, 2, PAL.white);
      rect(g, x + 1, sy + 2, 2, 2, PAL.white);
      rect(g, x - 1, sy + 4, 3, 1, PAL.white);
      rect(g, x, sy + 5, 1, 1, PAL.white);
    } else if (p.signKind === 1) {
      // star
      rect(g, x, sy + 1, 1, 5, PAL.white);
      rect(g, x - 2, sy + 3, 5, 1, PAL.white);
      rect(g, x - 1, sy + 2, 3, 1, PAL.white);
    } else {
      rect(g, x - 3, sy + 2, 1, 3, PAL.white);
      rect(g, x - 1, sy + 2, 3, 1, PAL.white);
      rect(g, x, sy + 2, 1, 3, PAL.white);
      rect(g, x + 3, sy + 2, 1, 3, PAL.white);
    }
  } else if (p.prop === 'phone') {
    rect(g, x + 3, top - 3, 2, 3, silhouette ? '#9ad8ff' : '#2a2f55');
    // camera flashes ripple block by block on big cheers, never at random
    if (cheering && (time + p.section * 15) % 90 < 3) {
      rect(g, x + 2, top - 4, 4, 1, PAL.white);
      rect(g, x + 3, top - 6, 2, 5, PAL.white);
    }
  }
}

/**
 * Paint the crowd for one frame.
 * @param pop 0..1.6 big-hit excitement, hype 0..1 match tension
 * @param opts reduceMotion freezes everyone still, density 0..1 thins the stands
 */
export function paintCrowd(g, people, cfg, time, hype, pop, opts = {}) {
  const silhouette = cfg.style === 'silhouette';
  const density = Math.max(0, Math.min(1, opts.density ?? 1));
  const still = Boolean(opts.reduceMotion);
  const t = still ? 0 : time;
  let row = -1;
  const dim = (ri) => {
    const r = cfg.rows[ri];
    if (!r?.dim) return;
    g.fillStyle = `rgba(${cfg.dimColor ?? '4,6,28'},${r.dim})`;
    g.fillRect(0, r.base - 16 - (ri === 0 ? 12 : 0), LW, 18 + (ri === 0 ? 12 : 0));
  };
  for (const p of people) {
    if (p.row !== row) {
      if (row >= 0) dim(row);
      row = p.row;
    }
    if (p.densityRank > density) continue;
    const cheering = !still && crowdCheering(t, p.section, hype, pop);
    const hop = still ? 0 : crowdHop(t, p.section, hype, pop);
    paintPerson(g, p, t, cheering, hop, silhouette);
  }
  if (row >= 0) dim(row);
}
