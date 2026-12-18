// Keyboard bindings per player. Uses KeyboardEvent.code so layouts like AZERTY
// still use the same physical keys.

export const KEY_BINDINGS = Object.freeze([
  Object.freeze({
    left: ['KeyA'],
    right: ['KeyD'],
    up: ['KeyW'],
    block: ['KeyS'],
    punch: ['KeyF'],
    kick: ['KeyG'],
    skill: ['KeyH'],
  }),
  Object.freeze({
    left: ['ArrowLeft'],
    right: ['ArrowRight'],
    up: ['ArrowUp'],
    block: ['ArrowDown'],
    punch: ['KeyK'],
    kick: ['KeyL'],
    skill: ['Semicolon'],
  }),
]);

/** Human-readable labels for the help panel. */
export const KEY_LABELS = Object.freeze([
  { move: 'A / D', jump: 'W', block: 'S', punch: 'F', kick: 'G', skill: 'H' },
  { move: '← / →', jump: '↑', block: '↓', punch: 'K', kick: 'L', skill: ';' },
]);

export const ACTIONS = ['left', 'right', 'up', 'block', 'punch', 'kick', 'skill'];

/** Map a key code to { player, action } or null. */
export function lookupKey(code) {
  for (let player = 0; player < KEY_BINDINGS.length; player++) {
    for (const action of ACTIONS) {
      if (KEY_BINDINGS[player][action].includes(code)) return { player, action };
    }
  }
  return null;
}
