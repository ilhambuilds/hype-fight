// Lockstep input sync for phone vs phone (DOM-free, unit tested).
// Both phones run the same deterministic match. Each phone sends its input for frame
// f + delay, and frame f only runs when both inputs for f are known. Late packets make
// the fight wait a moment instead of going out of sync.

const BITS = ['left', 'right', 'up', 'block', 'punch', 'kick', 'skill'];

export function packInput(input) {
  let b = 0;
  BITS.forEach((k, i) => {
    if (input?.[k]) b |= 1 << i;
  });
  return b;
}

export function unpackInput(b) {
  const out = {};
  BITS.forEach((k, i) => (out[k] = (b & (1 << i)) !== 0));
  return out;
}

export class Lockstep {
  /**
   * @param {{side:0|1|-1, delay:number, match:number, send:(msg:object)=>void}} o
   * side -1 = screen only (watches, never sends)
   */
  constructor({ side, delay, match, send }) {
    this.side = side;
    this.delay = delay;
    this.match = match;
    this.send = send;
    this.frame = 0; // next frame to simulate
    this.sent = 0; // next frame we send local input for
    this.inputs = [new Map(), new Map()];
    // the first `delay` frames are empty for both players
    for (let f = 0; f < delay; f++) for (const m of this.inputs) m.set(f, 0);
    if (side >= 0) this.sent = delay;
    this.stalls = 0;
  }

  /** Send local input so we stay `delay` frames ahead. sample() reads the local controls. */
  pump(sample) {
    if (this.side < 0) return;
    while (this.sent < this.frame + this.delay + 1) {
      const b = packInput(sample());
      this.inputs[this.side].set(this.sent, b);
      this.send({ t: 'in', f: this.sent, b, m: this.match });
      this.sent += 1;
    }
  }

  receive({ s, f, b, m }) {
    if (m !== this.match || (s !== 0 && s !== 1) || s === this.side) return;
    if (f >= this.frame) this.inputs[s].set(f, b);
  }

  ready() {
    return this.inputs[0].has(this.frame) && this.inputs[1].has(this.frame);
  }

  /** Inputs for the current frame (call only when ready()), then move on. */
  take() {
    const f = this.frame;
    const out = [unpackInput(this.inputs[0].get(f)), unpackInput(this.inputs[1].get(f))];
    this.inputs[0].delete(f);
    this.inputs[1].delete(f);
    this.frame += 1;
    return out;
  }

  /** How many frames a screen / slow phone is behind the newest input it has. */
  backlog() {
    let n = 0;
    while (this.inputs[0].has(this.frame + n) && this.inputs[1].has(this.frame + n)) n++;
    return n;
  }
}
