// Remembers the last chosen arena theme on this device. Storage can be blocked
// (private mode, embedded frames), so every access is guarded.
import { ARENA_THEMES, DEFAULT_THEME } from '../render/arena/themes.js';

const KEY = 'hypefight.arena.v1';

function store() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadThemeId(storage = store()) {
  try {
    const id = storage?.getItem(KEY);
    if (id && ARENA_THEMES[id]) return id;
  } catch {
    /* blocked storage */
  }
  return DEFAULT_THEME;
}

export function saveThemeId(id, storage = store()) {
  try {
    storage?.setItem(KEY, id);
    return true;
  } catch {
    return false;
  }
}
