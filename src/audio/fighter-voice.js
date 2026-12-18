// Fight voices for each fighter: attack shouts, hurt grunts, KO cries, win cheers, jump.
//
// Every fighter has its own synthesized voice (Web Audio, no files needed):
//   FOXY  bright, cheerful, high      MIMI  very high, cat-like "nya" bends
//   BOLT  robot: square wave, ring modulation, monotone
//   BRUNO deep growl with rumble      NOCT  calm ninja, breathy "hoo"
// Recorded clips can replace any line: list them in assets/voice/fighters/manifest.json
// ({ "foxy": { "punch": ["foxy_punch_1.mp3", ...], ... } }). Missing clips use the synth.

import { getContext, getOutput } from './sfx.js';

/** Voice character per fighter. f0 = base pitch (Hz); vowels = formant pairs (Hz). */
export const VOICES = Object.freeze({
  foxy: { f0: 430, wave: 'sawtooth', formants: { a: [900, 1500], e: [600, 2300], u: [380, 1000], o: [560, 1000] }, breath: 0.08, vibrato: 7, gain: 0.5 },
  mimi: { f0: 560, wave: 'triangle', formants: { a: [1000, 1700], e: [700, 2500], u: [420, 1200], o: [620, 1200] }, breath: 0.05, vibrato: 9, gain: 0.55, meow: true },
  bolt: { f0: 150, wave: 'square', formants: { a: [700, 1300], e: [500, 1900], u: [320, 900], o: [450, 900] }, breath: 0, vibrato: 0, gain: 0.32, robot: true },
  bruno: { f0: 92, wave: 'sawtooth', formants: { a: [600, 1000], e: [420, 1600], u: [280, 700], o: [400, 750] }, breath: 0.12, vibrato: 3, gain: 0.6, growl: true },
  noct: { f0: 230, wave: 'sawtooth', formants: { a: [750, 1200], e: [500, 1900], u: [330, 850], o: [460, 850] }, breath: 0.3, vibrato: 2, gain: 0.42 },
});

/**
 * Line shapes: vowel, length (s), pitch curve [start, peak, end] as multiples of f0,
 * and loudness. 'attack' is a short shout, 'kick' a longer "hi-YAH".
 */
export const LINES = Object.freeze({
  punch: [{ v: 'a', len: 0.13, pitch: [1.1, 1.25, 0.95], amp: 0.8 }, { v: 'e', len: 0.11, pitch: [1.2, 1.3, 1.0], amp: 0.75 }],
  kick: [{ v: 'a', len: 0.24, pitch: [1.0, 1.45, 1.05], amp: 1, pre: 'e' }, { v: 'o', len: 0.22, pitch: [1.05, 1.4, 1.0], amp: 1, pre: 'e' }],
  hurt: [{ v: 'u', len: 0.16, pitch: [1.0, 0.95, 0.75], amp: 0.85, noisy: true }, { v: 'a', len: 0.14, pitch: [1.15, 1.05, 0.8], amp: 0.85, noisy: true }],
  ko: [{ v: 'o', len: 0.75, pitch: [1.3, 1.1, 0.5], amp: 1, noisy: true }],
  win: [{ v: 'a', len: 0.42, pitch: [1.0, 1.55, 1.35], amp: 1, pre: 'e', twice: true }],
  jump: [{ v: 'u', len: 0.08, pitch: [1.1, 1.3, 1.25], amp: 0.5 }],
});

/** How often a line is said (so it doesn't get tiring) and the gap per fighter. */
const CHANCE = { punch: 0.55, kick: 0.9, hurt: 0.85, ko: 1, win: 1, jump: 0.35 };
const MIN_GAP = { punch: 0.25, kick: 0.2, hurt: 0.18, ko: 0, win: 0, jump: 0.4 };
const PRIORITY = { jump: 0, punch: 1, kick: 2, hurt: 3, win: 4, ko: 5 };

const clips = {}; // fighter -> line -> AudioBuffer[]
let manifestLoaded = false;
const speaking = new Map(); // fighter side -> { until, priority, nodes }

export async function loadFighterClips() {
  if (manifestLoaded) return;
  manifestLoaded = true;
  const ctx = getContext();
  if (!ctx) {
    manifestLoaded = false;
    return;
  }
  try {
    const res = await fetch(new URL('../../assets/voice/fighters/manifest.json', import.meta.url));
    if (!res.ok) return;
    const data = await res.json();
    for (const [id, lines] of Object.entries(data.fighters ?? data)) {
      if (typeof lines !== 'object') continue;
      for (const [line, files] of Object.entries(lines)) {
        for (const file of [].concat(files)) {
          fetch(new URL(`../../assets/voice/fighters/${file}`, import.meta.url))
            .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
            .then((b) => ctx.decodeAudioData(b))
            .then((buf) => (((clips[id] ??= {})[line] ??= []).push(buf)))
            .catch(() => {});
        }
      }
    }
  } catch {
    /* no recorded clips: synth voices only */
  }
}

/**
 * Say a fight line for a fighter.
 * @param side 0/1, used so the two fighters can talk over each other but not over themselves
 * @param opts {force?:boolean, rng?:()=>number}
 */
export function fighterSay(fighterId, line, side = 0, { force = false, rng = Math.random } = {}) {
  const ctx = getContext();
  const out = getOutput();
  const voice = VOICES[fighterId];
  if (!ctx || !out || ctx.state !== 'running' || !voice || !LINES[line]) return false;
  if (!force && rng() > CHANCE[line]) return false;
  const now = ctx.currentTime;
  const cur = speaking.get(side);
  if (cur && now < cur.until) {
    if (PRIORITY[line] < cur.priority) return false;
    if (PRIORITY[line] === cur.priority && now < cur.start + MIN_GAP[line]) return false;
    for (const n of cur.nodes) {
      try {
        n.stop(now + 0.01);
      } catch {
        /* already stopped */
      }
    }
  }
  // stereo: P1 a little left, P2 a little right
  const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (pan) {
    pan.pan.value = side === 0 ? -0.3 : 0.3;
    pan.connect(out);
  }
  const dest = pan ?? out;
  const recorded = clips[fighterId]?.[line];
  let result;
  if (recorded?.length) result = playClip(ctx, dest, recorded[Math.floor(rng() * recorded.length)], now);
  else result = synthLine(ctx, dest, voice, LINES[line][Math.floor(rng() * LINES[line].length)], now, rng);
  speaking.set(side, { start: now, until: now + result.length, priority: PRIORITY[line], nodes: result.nodes });
  return true;
}

function playClip(ctx, dest, buffer, t) {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const g = ctx.createGain();
  g.gain.value = 1.2;
  src.connect(g).connect(dest);
  src.start(t);
  return { length: buffer.duration, nodes: [src] };
}

let noiseBuf = null;
function noise(ctx) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  return s;
}

/** One syllable (or two for 'twice'): glottal source -> two formant filters -> envelope. */
function synthLine(ctx, dest, voice, shape, t0, rng) {
  const nodes = [];
  const parts = shape.twice ? [[0, shape.len * 0.45], [shape.len * 0.5, shape.len * 0.5]] : [[0, shape.len]];
  const jitter = 0.94 + rng() * 0.12; // never exactly the same twice
  const f0 = voice.f0 * jitter;
  for (const [offset, len] of parts) {
    const t = t0 + offset;
    const end = t + len;
    const [p0, p1, p2] = shape.pitch;
    const osc = ctx.createOscillator();
    osc.type = voice.wave;
    osc.frequency.setValueAtTime(f0 * p0, t);
    if (voice.meow) {
      // cat bend: dip, then a quick rise ("nya")
      osc.frequency.linearRampToValueAtTime(f0 * p0 * 0.8, t + len * 0.15);
      osc.frequency.exponentialRampToValueAtTime(f0 * p1 * 1.1, t + len * 0.45);
    } else {
      osc.frequency.exponentialRampToValueAtTime(f0 * p1, t + len * 0.3);
    }
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, f0 * p2), end);
    if (voice.vibrato) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = voice.vibrato;
      depth.gain.value = f0 * 0.03;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t);
      lfo.stop(end + 0.05);
      nodes.push(lfo);
    }

    // source mix: voiced tone + breath noise
    const src = ctx.createGain();
    src.gain.value = 1;
    let voiced = osc;
    if (voice.robot) {
      // ring modulation gives the metallic robot timbre
      const ring = ctx.createGain();
      ring.gain.value = 0;
      const mod = ctx.createOscillator();
      mod.type = 'square';
      mod.frequency.value = 60;
      mod.connect(ring.gain);
      osc.connect(ring);
      mod.start(t);
      mod.stop(end + 0.05);
      nodes.push(mod);
      voiced = ring;
    }
    if (voice.growl) {
      // slow amplitude wobble = gravelly bear growl
      const wob = ctx.createGain();
      const lfo = ctx.createOscillator();
      const d = ctx.createGain();
      lfo.frequency.value = 28;
      d.gain.value = 0.45;
      wob.gain.value = 0.6;
      lfo.connect(d).connect(wob.gain);
      voiced.connect(wob);
      lfo.start(t);
      lfo.stop(end + 0.05);
      nodes.push(lfo);
      voiced = wob;
    }
    voiced.connect(src);
    const breathAmt = voice.breath + (shape.noisy ? 0.15 : 0);
    if (breathAmt > 0) {
      const n = noise(ctx);
      const ng = ctx.createGain();
      ng.gain.value = breathAmt;
      n.connect(ng).connect(src);
      n.start(t, rng());
      n.stop(end + 0.05);
      nodes.push(n);
    }

    // vowel formants (with an optional quick lead-in vowel, e.g. "e-YAH")
    const [fa, fb] = voice.formants[shape.v];
    const pre = shape.pre ? voice.formants[shape.pre] : null;
    const env = ctx.createGain();
    for (const [i, base] of [fa, fb].entries()) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = i === 0 ? 6 : 9;
      if (pre) {
        bp.frequency.setValueAtTime(pre[i], t);
        bp.frequency.linearRampToValueAtTime(base, t + len * 0.25);
      } else bp.frequency.setValueAtTime(base, t);
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 2.4 : 1.3;
      src.connect(bp).connect(g).connect(env);
    }
    const peak = voice.gain * shape.amp;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(peak, t + 0.015);
    env.gain.setValueAtTime(peak, t + len * 0.55);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    env.connect(dest);
    osc.start(t);
    osc.stop(end + 0.05);
    nodes.push(osc);
  }
  return { length: shape.len + 0.05, nodes };
}
