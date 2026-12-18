import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARENA_THEMES, DEFAULT_THEME, THEME_LIST, getTheme } from '../src/render/arena/themes.js';
import { loadThemeId, saveThemeId } from '../src/game/theme-pref.js';
import { TRACKS } from '../src/audio/music.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};

test('main theme is NEON BOOTH and every theme is complete', () => {
  assert.equal(DEFAULT_THEME, 'neonBooth');
  assert.equal(THEME_LIST.length, 5);
  for (const t of THEME_LIST) {
    assert.equal(typeof t.name, 'string');
    assert.equal(typeof t.paintBack, 'function', t.id);
    assert.ok(t.crowd?.rows?.length > 0, `${t.id} has a crowd`);
    assert.equal(t.trims.length, 2, `${t.id} frames both sponsor banners`);
    assert.ok(TRACKS.fight.includes(t.music), `${t.id} music exists`);
    assert.ok(t.surround?.top && t.surround?.bottom);
  }
  for (const id of ['neonBooth', 'cloudSky', 'cyberGym', 'neonRing', 'neonArcade']) assert.ok(ARENA_THEMES[id], id);
});

test('unknown theme ids fall back to the main theme', () => {
  assert.equal(getTheme('nope').id, 'neonBooth');
});

test('the chosen theme is remembered', () => {
  const s = memory();
  assert.equal(loadThemeId(s), 'neonBooth');
  saveThemeId('neonArcade', s);
  assert.equal(loadThemeId(s), 'neonArcade');
  s.setItem('hypefight.arena.v1', 'deletedTheme');
  assert.equal(loadThemeId(s), 'neonBooth');
});

test('blocked storage does not break theme choice', () => {
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.equal(loadThemeId(blocked), 'neonBooth');
  assert.equal(saveThemeId('cloudSky', blocked), false);
});
