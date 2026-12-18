// Arena theme registry. A theme changes only scenery, lighting, crowd and music;
// gameplay, HUD, fighters and the sponsor banner layout stay identical.
// To add a theme: write theme-<name>.js with the same shape and list it here.
import { neonBooth } from './theme-neon-booth.js';
import { cloudSky } from './theme-cloud-sky.js';
import { cyberGym } from './theme-cyber-gym.js';
import { neonRing } from './theme-neon-ring.js';
import { neonArcade } from './theme-neon-arcade.js';

export const THEME_LIST = Object.freeze([neonBooth, cloudSky, cyberGym, neonRing, neonArcade]);
export const DEFAULT_THEME = 'neonBooth';
export const ARENA_THEMES = Object.freeze(Object.fromEntries(THEME_LIST.map((t) => [t.id, t])));

/** Theme for an id; unknown or old saved ids fall back to the main theme. */
export function getTheme(id) {
  return ARENA_THEMES[id] ?? ARENA_THEMES[DEFAULT_THEME];
}
