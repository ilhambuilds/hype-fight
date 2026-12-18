// Gamepads and USB arcade sticks (Gamepad API). The first connected pad is P1,
// the second is P2. Works with the "standard" mapping (Xbox / PlayStation /
// Switch Pro / most arcade sticks) and falls back to axes 0/1 + buttons 0-3 for
// generic USB encoders. Keyboard-encoder arcade panels just use the keyboard keys.
//
//   move        D-pad or left stick
//   jump        D-pad up / stick up
//   block       D-pad down / stick down, or LB / RB / LT / RT
//   punch       A / Cross (button 0) or X / Square (button 2)
//   kick        B / Circle (button 1)
//   skill       Y / Triangle (button 3), needs half a HYPE meter
//   START       confirm in menus, pause in a fight
//   SELECT/BACK back

import { ACTIONS } from './bindings.js';

const DEAD = 0.5;
const isDown = (b) => Boolean(b && (b.pressed || b.value > 0.5));

/** Read one Gamepad-like object into action flags. Pure, so it can be tested. */
export function readPad(gp) {
  const b = (i) => isDown(gp.buttons?.[i]);
  const ax = gp.axes?.[0] ?? 0;
  const ay = gp.axes?.[1] ?? 0;
  return {
    left: b(14) || ax < -DEAD,
    right: b(15) || ax > DEAD,
    up: b(12) || ay < -DEAD,
    block: b(13) || ay > DEAD || b(4) || b(5) || b(6) || b(7),
    punch: b(0) || b(2),
    kick: b(1),
    skill: b(3),
    start: b(9),
    back: b(8),
  };
}

export class GamepadInput {
  /** @param input InputManager, @param onMenu fn({player, action:'start'|'back'}) */
  constructor(input, onMenu = () => {}, nav = globalThis.navigator) {
    this.input = input;
    this.onMenu = onMenu;
    this.nav = nav;
    this.prev = [{}, {}];
    this.count = 0;
    this.names = [];
  }

  /** Call once per animation frame. */
  poll() {
    const all = this.nav?.getGamepads?.() ?? [];
    const pads = [...all].filter((g) => g && g.connected !== false).slice(0, 2);
    this.count = pads.length;
    this.names = pads.map((g) => String(g.id ?? 'Gamepad').replace(/\s*\(.*$/, '').slice(0, 28));
    for (let player = 0; player < 2; player++) {
      const now = pads[player] ? readPad(pads[player]) : {};
      const was = this.prev[player];
      for (const a of ACTIONS) {
        if (Boolean(now[a]) !== Boolean(was[a])) this.input.setPad(player, a, Boolean(now[a]));
      }
      for (const a of ['start', 'back']) {
        if (now[a] && !was[a]) this.onMenu({ player, action: a });
      }
      this.prev[player] = now;
    }
  }
}
