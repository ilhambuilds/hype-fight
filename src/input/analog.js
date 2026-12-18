WORKFLOW.md
// Virtual analog stick math (DOM-free, unit tested).
// The stick only translates thumb direction into the existing held actions:
// left/right walk, up jumps and down blocks. Gameplay semantics do not change.

export const ANALOG_DEADZONE = 0.28;
export const ANALOG_VERTICAL = 0.55;
export const ANALOG_HORIZONTAL = 0.38;

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

/** Clamp a thumb offset to the stick radius and normalize it to -1..1. */
export function normalizeAnalog(dx, dy, radius) {
  const r = Math.max(1, Number(radius) || 1);
  let x = (Number(dx) || 0) / r;
  let y = (Number(dy) || 0) / r;
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  return { x: clamp(x, -1, 1), y: clamp(y, -1, 1), magnitude: Math.min(1, len) };
}

/** Existing held actions for a normalized stick vector. */
export function analogActions(x, y) {
  const magnitude = Math.hypot(x, y);
  if (magnitude < ANALOG_DEADZONE) return { left: false, right: false, up: false, block: false };
  return {
    left: x <= -ANALOG_HORIZONTAL,
    right: x >= ANALOG_HORIZONTAL,
    up: y <= -ANALOG_VERTICAL,
    block: y >= ANALOG_VERTICAL,
  };
}

export function analogFromOffset(dx, dy, radius) {
  const vector = normalizeAnalog(dx, dy, radius);
  return { ...vector, actions: analogActions(vector.x, vector.y) };
}

export const ANALOG_REST = Object.freeze({ left: false, right: false, up: false, block: false });
