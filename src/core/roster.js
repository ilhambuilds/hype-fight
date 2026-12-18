// The five original HYPE FIGHT fighters.
// Stats are multipliers around 1.0 (FOXY is the balanced baseline).
// attackSpeed scales how fast punch/kick/skill frames play out.
// Every fighter has a different skill projectile: shape, colour, speed and damage.

export const ROSTER = Object.freeze([
  {
    id: 'bolt',
    face: { x: 230, y: 150, r: 115 }, // head position in the roster artwork (384x782)
    name: 'BOLT',
    title: 'Robot Boxer',
    style: 'Heavy hands',
    icon: 'bolt',
    skill: { name: 'VOLT SHOT', shape: 'bolt', color: '#28dcff', core: '#ffe14a', damage: 16, speed: 10.5, radius: 24, height: 78 },
    scale: 1.08,
    stats: { power: 1.06, speed: 0.92, defense: 1.03, jump: 0.92, reach: 1.0, attackSpeed: 0.95 },
  },
  {
    id: 'mimi',
    face: { x: 205, y: 280, r: 95 }, // head position in the roster artwork (384x782)
    name: 'MIMI',
    title: 'Street Cat',
    style: 'Speed rush',
    icon: 'paw',
    skill: { name: 'PAW RUSH', shape: 'paw', color: '#ff3ea5', core: '#ffffff', damage: 14, speed: 11.5, radius: 22, height: 72 },
    scale: 0.94,
    stats: { power: 0.95, speed: 1.3, defense: 0.97, jump: 1.1, reach: 1.0, attackSpeed: 1.2 },
  },
  {
    id: 'foxy',
    face: { x: 150, y: 195, r: 150 }, // head position in the roster artwork (384x782)
    name: 'FOXY',
    title: 'Hype Fox',
    style: 'All-rounder',
    icon: 'fox',
    skill: { name: 'HYPE WAVE', shape: 'wave', color: '#ff3ea5', core: '#ffd6ec', damage: 16, speed: 9.5, radius: 27, height: 80 },
    scale: 1.0,
    stats: { power: 1.04, speed: 1.1, defense: 1.02, jump: 1.05, reach: 1.03, attackSpeed: 1.08 },
  },
  {
    id: 'bruno',
    face: { x: 95, y: 185, r: 100 }, // head position in the roster artwork (384x782)
    name: 'BRUNO',
    title: 'Bear Wrestler',
    style: 'Power tank',
    icon: 'bear',
    skill: { name: 'BEAR QUAKE', shape: 'shock', color: '#ff8a3c', core: '#ffe14a', damage: 19, speed: 7.5, radius: 34, height: 34 },
    scale: 1.14,
    stats: { power: 1.1, speed: 0.82, defense: 1.05, jump: 0.85, reach: 1.0, attackSpeed: 0.88 },
  },
  {
    id: 'noct',
    face: { x: 190, y: 275, r: 105 }, // head position in the roster artwork (384x782)
    name: 'NOCT',
    title: 'Owl Ninja',
    style: 'Long reach',
    icon: 'moon',
    skill: { name: 'MOON BLADE', shape: 'moon', color: '#b52cff', core: '#28dcff', damage: 15, speed: 11, radius: 23, height: 88 },
    scale: 1.0,
    stats: { power: 0.96, speed: 1.12, defense: 0.97, jump: 1.15, reach: 1.06, attackSpeed: 1.08 },
  },
]);

export const DEFAULT_FIGHTER_ID = 'foxy';

export function getFighterDef(id) {
  const def = ROSTER.find((f) => f.id === id);
  if (!def) throw new Error(`Unknown fighter: ${id}`);
  return def;
}

export function randomFighterId(rng = Math.random) {
  return ROSTER[Math.floor(rng() * ROSTER.length) % ROSTER.length].id;
}

/** Official roster artwork for menus (cut from the roster reference image). */
export function portraitUrl(id) {
  return new URL(`../../assets/roster/${id}.webp`, import.meta.url).href;
}
