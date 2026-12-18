// Synthesized arcade sound effects with Web Audio (no audio files).
// Music can be added later as another module that shares getContext().

let ctx = null;
let master = null;
let muted = false;
let stopWatchdog = null;

export function getContext() {
  return ctx;
}

/** Shared output node (respects mute). Null until audio is unlocked. */
export function getOutput() {
  return master;
}

/** Must be called from a user gesture the first time (browser autoplay rules). */
const unlockListeners = [];
/** Run fn once the AudioContext exists. */
export function onAudioUnlocked(fn) {
  if (ctx) fn();
  else unlockListeners.push(fn);
}

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    stopWatchdog = recoverStalledAudio(ctx);
    unlockListeners.splice(0).forEach((fn) => fn());
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}

export function isMuted() {
  return muted;
}

export function disposeAudio() {
  stopWatchdog?.();
}

// Safari can freeze an AudioContext's clock after backgrounding; restart it.
function recoverStalledAudio(context) {
  let last = -1;
  let restarting = false;
  let resuming = false;
  const timer = setInterval(async () => {
    if (context.state === 'closed') {
      clearInterval(timer);
      return;
    }
    if (document.hidden) {
      last = -1;
      return;
    }
    if (restarting) {
      if (resuming) return;
      resuming = true;
      last = -1;
      try {
        await context.resume();
        restarting = false;
      } catch {
        /* try again next tick */
      } finally {
        resuming = false;
      }
      return;
    }
    if (context.state !== 'running') {
      last = -1;
      return;
    }
    if (context.currentTime === last) {
      restarting = true;
      await context.suspend();
      return;
    }
    last = context.currentTime;
  }, 1000);
  return () => clearInterval(timer);
}

function tone({ type = 'square', from, to = from, dur = 0.12, vol = 0.3, delay = 0 }) {
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise({ dur = 0.1, vol = 0.3, freq = 1800, delay = 0 }) {
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t);
}

const SOUNDS = {
  hit: () => {
    noise({ dur: 0.08, vol: 0.5, freq: 2200 });
    tone({ type: 'square', from: 320, to: 90, dur: 0.08, vol: 0.18 });
  },
  heavy: () => {
    noise({ dur: 0.16, vol: 0.6, freq: 900 });
    tone({ type: 'sawtooth', from: 180, to: 40, dur: 0.2, vol: 0.28 });
  },
  block: () => {
    tone({ type: 'triangle', from: 900, to: 700, dur: 0.06, vol: 0.25 });
    noise({ dur: 0.04, vol: 0.2, freq: 4000 });
  },
  whiff: () => noise({ dur: 0.07, vol: 0.12, freq: 3000 }),
  skill: () => {
    tone({ type: 'sawtooth', from: 220, to: 1320, dur: 0.22, vol: 0.2 });
    tone({ type: 'square', from: 440, to: 1760, dur: 0.18, vol: 0.1, delay: 0.04 });
    noise({ dur: 0.18, vol: 0.18, freq: 2600, delay: 0.03 });
  },
  skillHit: () => {
    noise({ dur: 0.22, vol: 0.65, freq: 1100 });
    tone({ type: 'sawtooth', from: 520, to: 60, dur: 0.28, vol: 0.3 });
    tone({ type: 'square', from: 1040, to: 180, dur: 0.2, vol: 0.14, delay: 0.02 });
  },
  jump: () => tone({ type: 'square', from: 260, to: 520, dur: 0.1, vol: 0.08 }),
  round: () => {
    tone({ type: 'square', from: 440, dur: 0.12, vol: 0.18 });
    tone({ type: 'square', from: 660, dur: 0.2, vol: 0.18, delay: 0.14 });
  },
  fight: () => {
    tone({ type: 'sawtooth', from: 330, to: 880, dur: 0.25, vol: 0.2 });
    noise({ dur: 0.2, vol: 0.2, freq: 1500, delay: 0.05 });
  },
  ko: () => {
    tone({ type: 'sawtooth', from: 600, to: 60, dur: 0.7, vol: 0.3 });
    noise({ dur: 0.4, vol: 0.4, freq: 600 });
  },
  time: () => {
    tone({ type: 'square', from: 520, dur: 0.15, vol: 0.2 });
    tone({ type: 'square', from: 390, dur: 0.3, vol: 0.2, delay: 0.18 });
  },
  win: () => {
    [523, 659, 784, 1046].forEach((f, i) => tone({ type: 'square', from: f, dur: 0.16, vol: 0.16, delay: i * 0.12 }));
  },
  move: () => tone({ type: 'square', from: 700, dur: 0.04, vol: 0.08 }),
  confirm: () => {
    tone({ type: 'square', from: 520, dur: 0.06, vol: 0.14 });
    tone({ type: 'square', from: 1040, dur: 0.1, vol: 0.14, delay: 0.06 });
  },
  back: () => tone({ type: 'square', from: 400, to: 200, dur: 0.1, vol: 0.12 }),
};

export function playSfx(name) {
  if (!ctx || muted || ctx.state !== 'running') return;
  SOUNDS[name]?.();
}
