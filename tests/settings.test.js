import { test } from 'node:test';
import assert from 'node:assert/strict';

import { CPU_PROFILES, cpuProfileFor } from '../src/core/cpu.js';
import { Effects } from '../src/render/effects.js';
import {
  cycleValue, effectsScale, loadSettings, normalizeSettings,
  performanceDpr, saveSettings, saveSettingsForContext, settingsLabel,
} from '../src/game/settings.js';
import { isMusicEnabled, musicState, playMusic, setMusicEnabled } from '../src/audio/music.js';

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    map,
  };
}

test('settings defaults are normal CPU, auto performance, motion on', () => {
  const s = loadSettings(fakeStorage());
  assert.deepEqual(s, { difficulty: 'normal', reduceMotion: false, colorblindHp: false, performance: 'auto', sound: true, music: true });
});

test('prefers-reduced-motion seeds the default, saved choice wins', () => {
  assert.equal(loadSettings(fakeStorage(), true).reduceMotion, true);
  const storage = fakeStorage();
  saveSettings({ difficulty: 'hard', reduceMotion: false, colorblindHp: true, performance: 'low', sound: false, music: false }, storage);
  assert.deepEqual(loadSettings(storage, true), {
    difficulty: 'hard', reduceMotion: false, colorblindHp: true, performance: 'low', sound: false, music: false,
  });
});

test('corrupt or unknown saved settings fall back safely', () => {
  assert.equal(loadSettings(fakeStorage({ 'hypefight.settings.v1': '{nope' })).difficulty, 'normal');
  assert.deepEqual(
    normalizeSettings({ difficulty: 'god', reduceMotion: 'yes', colorblindHp: true, performance: 'ultra', sound: 'loud', music: false }),
    { difficulty: 'normal', reduceMotion: false, colorblindHp: true, performance: 'auto', sound: true, music: false },
  );
  assert.equal(saveSettings({}, { setItem() { throw new Error('blocked'); } }), false);
});

test('setting cycles wrap around', () => {
  assert.equal(cycleValue(['easy', 'normal', 'hard'], 'hard'), 'easy');
  assert.equal(cycleValue(['auto', 'full', 'low'], 'auto'), 'full');
  assert.deepEqual(settingsLabel({ difficulty: 'easy', reduceMotion: true, colorblindHp: false, performance: 'low', sound: false, music: true }), {
    difficulty: 'EASY', reduceMotion: 'ON', colorblindHp: 'OFF', performance: 'LOW', sound: 'OFF', music: 'ON',
  });
});

test('CPU difficulty profiles really differ and unknown falls back', () => {
  assert.ok(CPU_PROFILES.easy.reactionFrames > CPU_PROFILES.normal.reactionFrames);
  assert.ok(CPU_PROFILES.hard.reactionFrames < CPU_PROFILES.normal.reactionFrames);
  assert.ok(CPU_PROFILES.easy.aggression < CPU_PROFILES.normal.aggression);
  assert.ok(CPU_PROFILES.hard.blockChance > CPU_PROFILES.normal.blockChance);
  assert.equal(cpuProfileFor('hard'), CPU_PROFILES.hard);
  assert.equal(cpuProfileFor('nope'), CPU_PROFILES.normal);
});

test('performance DPR caps weak phones in auto and low', () => {
  assert.equal(performanceDpr('auto', 3, true), 1);
  assert.equal(performanceDpr('auto', 3, false), 2);
  assert.equal(performanceDpr('full', 3, true), 2);
  assert.equal(performanceDpr('low', 3, false), 1);
  assert.equal(performanceDpr('auto', 0, false), 1);
});

test('reduce motion kills shake and calms particles', () => {
  const calm = new Effects({ reduceMotion: true, particleScale: effectsScale({ reduceMotion: true, performance: 'low' }) });
  calm.shake(10);
  assert.deepEqual(calm.shakeOffset(), { x: 0, y: 0 });
  calm.hitSpark(100, 100, { blocked: false, heavy: true, direction: 1, damage: 9 });
  const full = new Effects();
  full.hitSpark(100, 100, { blocked: false, heavy: true, direction: 1, damage: 9 });
  assert.ok(calm.particles.length < full.particles.length);
  assert.equal(effectsScale({}), 1);
});

test('music toggle remembers the wanted loop without starting it', async () => {
  setMusicEnabled(false);
  assert.equal(isMusicEnabled(), false);
  await playMusic('menu');
  assert.deepEqual(musicState(), { wanted: 'menu', playing: null, enabled: false });
  setMusicEnabled(true);
  assert.equal(isMusicEnabled(), true);
  assert.equal(musicState().enabled, true);
});

test('booth accessibility and performance toggles are session-only', () => {
  const storage = fakeStorage();
  saveSettings({ difficulty: 'normal', reduceMotion: false, colorblindHp: false, performance: 'auto', sound: true, music: true }, storage);
  saveSettingsForContext({ difficulty: 'hard', reduceMotion: true, colorblindHp: true, performance: 'low', sound: false, music: false }, { boothSession: true }, storage);
  assert.deepEqual(loadSettings(storage), { difficulty: 'hard', reduceMotion: false, colorblindHp: false, performance: 'auto', sound: false, music: false });
});
