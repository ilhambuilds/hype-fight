// Saves booth state on this device (localStorage). Swap this module to sync with a server later.
// Storage can be missing or blocked (private mode, embedded frames), so every access is guarded.

const KEY = 'hypefight.booth.v1';

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // reading localStorage itself throws when storage is blocked
  }
}

export function loadBoothData(storage = defaultStorage()) {
  try {
    const data = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (data && typeof data === 'object') return data;
  } catch {
    /* corrupted or unavailable storage: start fresh */
  }
  return null;
}

export function saveBoothData(data, storage = defaultStorage()) {
  try {
    storage?.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
