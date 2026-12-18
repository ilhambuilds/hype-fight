// Operator PIN (4-8 digits). Only a salted SHA-256 hash is stored on the device.
const KEY = 'hypefight.operator.pin.v1';

function store() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export const validPin = (pin) => /^\d{4,8}$/.test(String(pin));

export async function hashPin(pin, salt = 'hypefight-operator') {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  const buf = await globalThis.crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function hasPin(storage = store()) {
  try {
    return Boolean(storage?.getItem(KEY));
  } catch {
    return false;
  }
}

export async function setPin(pin, storage = store()) {
  if (!validPin(pin)) return false;
  try {
    storage?.setItem(KEY, await hashPin(pin));
    return true;
  } catch {
    return false;
  }
}

export async function checkPin(pin, storage = store()) {
  try {
    const saved = storage?.getItem(KEY);
    return Boolean(saved) && saved === (await hashPin(pin));
  } catch {
    return false;
  }
}
