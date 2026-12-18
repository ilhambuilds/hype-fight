// Player settings: CPU difficulty, sound, accessibility and performance.
// Persisted on this device only; every storage access is guarded because
// storage can be blocked (private mode, embedded frames).

export const SETTINGS_KEY = 'hypefight.settings.v1';

export const DIFFICULTIES = Object.freeze(['easy', 'normal', 'hard']);
export const PERFORMANCE_MODES = Object.freeze(['auto', 'full', 'low']);

export const DEFAULT_SETTINGS = Object.freeze({
  difficulty: 'normal',
  reduceMotion: false,
  colorblindHp: false,
  performance: 'auto',
  sound: true,
  music: true,
});

function store() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Keep only known values; anything else falls back to the default. */
export function normalizeSettings(raw, defaults = DEFAULT_SETTINGS) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    difficulty: DIFFICULTIES.includes(src.difficulty) ? src.difficulty : defaults.difficulty,
    reduceMotion: typeof src.reduceMotion === 'boolean' ? src.reduceMotion : defaults.reduceMotion,
    colorblindHp: typeof src.colorblindHp === 'boolean' ? src.colorblindHp : defaults.colorblindHp,
    performance: PERFORMANCE_MODES.includes(src.performance) ? src.performance : defaults.performance,
    sound: typeof src.sound === 'boolean' ? src.sound : defaults.sound,
    music: typeof src.music === 'boolean' ? src.music : defaults.music,
  };
}

export function loadSettings(storage = store(), prefersReducedMotion = false) {
  const defaults = { ...DEFAULT_SETTINGS, reduceMotion: Boolean(prefersReducedMotion) };
  try {
    const text = storage?.getItem(SETTINGS_KEY);
    if (text) return normalizeSettings(JSON.parse(text), defaults);
  } catch {
    /* blocked storage or corrupt JSON: use defaults */
  }
  return defaults;
}

export function saveSettings(settings, storage = store()) {
  try {
    storage?.setItem(SETTINGS_KEY, JSON.stringify(normalizeSettings(settings)));
    return true;
  } catch {
    return false;
  }
}

/** Next value in a cycle, wrapping around. Unknown current starts at index 0. */
export function cycleValue(values, current) {
  const i = values.indexOf(current);
  return values[(i + 1) % values.length];
}

/**
 * Canvas pixel ratio for a performance mode. AUTO keeps weak/touch devices
 * at 1x (the phone-lag lesson) and desktops up to 2x; FULL is
 * always up to 2x; LOW is always 1x.
 */
export function performanceDpr(mode, deviceDpr = 1, coarsePointer = false) {
  const dpr = Math.max(1, Number(deviceDpr) || 1);
  if (mode === 'low') return 1;
  if (mode === 'full') return Math.min(2, dpr);
  return coarsePointer ? 1 : Math.min(2, dpr);
}

/** Particle density multiplier: reduce-motion calms it, LOW halves it. */
export function effectsScale(settings) {
  let scale = 1;
  if (settings?.performance === 'low') scale *= 0.5;
  if (settings?.reduceMotion) scale *= 0.35;
  return scale;
}

export function settingsLabel(settings) {
  return {
    difficulty: settings.difficulty.toUpperCase(),
    reduceMotion: settings.reduceMotion ? 'ON' : 'OFF',
    colorblindHp: settings.colorblindHp ? 'ON' : 'OFF',
    performance: settings.performance.toUpperCase(),
    sound: settings.sound ? 'ON' : 'OFF',
    music: settings.music ? 'ON' : 'OFF',
  };
}

/** Booth visitors may toggle accessibility/performance for their match only.
 * Persisted operator preset values are preserved, so the next visitor does
 * not inherit a stranger's settings. */
export function saveSettingsForContext(settings, { boothSession = false } = {}, storage = store()) {
  if (!boothSession) return saveSettings(settings, storage);
  const preset = loadSettings(storage);
  return saveSettings({ ...settings, reduceMotion: preset.reduceMotion, colorblindHp: preset.colorblindHp, performance: preset.performance }, storage);
}
