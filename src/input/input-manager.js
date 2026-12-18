// Collects keyboard + touch input into per-player frame inputs.
// "held" actions are true while a key/button is down; punch/kick/skill become
// one-frame "pressed" edges that are consumed by the next simulation step.

import { ACTIONS, lookupKey } from './bindings.js';

const blank = () => Object.fromEntries(ACTIONS.map((a) => [a, false]));

export class InputManager {
  constructor() {
    this.held = [blank(), blank()]; // from keyboard
    this.touchHeld = [blank(), blank()]; // from touch buttons
    this.analogHeld = [blank(), blank()]; // from virtual analog sticks
    this.padHeld = [blank(), blank()]; // from gamepads / arcade sticks
    this.pressed = [blank(), blank()]; // edges waiting to be consumed
    this.listeners = new Set();
    this.lastInputType = 'keyboard';
    this._onKeyDown = (e) => this.handleKey(e, true);
    this._onKeyUp = (e) => this.handleKey(e, false);
    this._onBlur = () => this.releaseAll();
  }

  attach(target = window) {
    target.addEventListener('keydown', this._onKeyDown);
    target.addEventListener('keyup', this._onKeyUp);
    target.addEventListener('blur', this._onBlur);
  }

  /** Subscribe to menu-style presses: fn({ player, action, source }). Returns unsubscribe. */
  onPress(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  handleKey(e, down) {
    const hit = lookupKey(e.code);
    const isMenuKey = ['Enter', 'Space', 'Escape'].includes(e.code);
    if (!hit && !isMenuKey) return;
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    e.preventDefault();
    this.lastInputType = 'keyboard';
    if (!hit) {
      if (down && !e.repeat) this.emitPress({ player: 0, action: e.code.toLowerCase(), source: 'keyboard' });
      return;
    }
    this.setAction(this.held, hit.player, hit.action, down, e.repeat, 'keyboard');
  }

  /** Touch buttons call this. */
  setTouch(player, action, down) {
    this.lastInputType = 'touch';
    this.setAction(this.touchHeld, player, action, down, false, 'touch');
  }

  /** Virtual analog sticks call this with the four held movement actions. */
  setAnalog(player, actions) {
    this.lastInputType = 'touch';
    for (const action of ['left', 'right', 'up', 'block']) {
      this.setAction(this.analogHeld, player, action, Boolean(actions?.[action]), false, 'touch');
    }
  }

  /** Gamepads call this (see gamepad.js). */
  setPad(player, action, down) {
    this.lastInputType = 'gamepad';
    this.setAction(this.padHeld, player, action, down, false, 'gamepad');
  }

  setAction(store, player, action, down, repeat, source) {
    const was = store[player][action];
    store[player][action] = down;
    if (down && !was && !repeat) {
      this.pressed[player][action] = true;
      this.emitPress({ player, action, source });
    }
  }

  emitPress(evt) {
    for (const fn of this.listeners) fn(evt);
  }

  /** Input for one simulation frame. Consumes punch/kick/skill edges. */
  sample(player) {
    const k = this.held[player];
    const t = this.touchHeld[player];
    const a = this.analogHeld[player];
    const g = this.padHeld[player];
    const p = this.pressed[player];
    const out = {
      left: k.left || t.left || a.left || g.left,
      right: k.right || t.right || a.right || g.right,
      up: k.up || t.up || a.up || g.up,
      block: k.block || t.block || a.block || g.block,
      punch: p.punch,
      kick: p.kick,
      skill: p.skill,
    };
    p.punch = false;
    p.kick = false;
    p.skill = false;
    p.left = p.right = p.up = p.block = false;
    return out;
  }

  /** Drop stale edges (e.g. presses made in menus) before a fight starts. */
  clearPressed() {
    this.pressed = [blank(), blank()];
  }

  releaseAll() {
    this.held = [blank(), blank()];
    this.touchHeld = [blank(), blank()];
    this.analogHeld = [blank(), blank()];
    this.padHeld = [blank(), blank()];
    this.clearPressed();
  }
}
