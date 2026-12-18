// Looping background music (CC0 chiptunes in assets/music, see LICENSE.txt there).
// Plays through the shared sfx output, so the mute button silences it too.
// The music dips while FOXY's announcer voice is talking.

import { getContext, getOutput, onAudioUnlocked } from './sfx.js';

export const TRACKS = Object.freeze({
  menu: ['menu.mp3'],
  fight: ['fight-1.mp3', 'fight-2.mp3', 'fight-3.mp3'],
});

const VOLUME = 0.32;
const buffers = new Map();
let gain = null;
let playing = null; // { kind, src }
let wanted = null;
let wantedTrack = null;
let fightIndex = 0;
let musicEnabled = true;
let musicPaused = false;

function load(file) {
  if (!buffers.has(file)) {
    const ctx = getContext();
    buffers.set(
      file,
      fetch(new URL(`../../assets/music/${file}`, import.meta.url))
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
        .then((d) => ctx.decodeAudioData(d))
        .catch(() => null),
    );
  }
  return buffers.get(file);
}

function out() {
  const ctx = getContext();
  const master = getOutput();
  if (!ctx || !master) return null;
  if (!gain) {
    gain = ctx.createGain();
    gain.gain.value = VOLUME;
    gain.connect(master);
  }
  return gain;
}

/**
 * Switch to the menu or fight music. track picks a fight loop (arena theme mood);
 * without it each new fight takes the next fight track.
 */
export async function playMusic(kind, track = null) {
  if (!musicEnabled) { wanted = kind; wantedTrack = track; return; }
  if (wanted === kind && playing?.kind === kind && (!track || playing.file === track)) return;
  wanted = kind;
  wantedTrack = track;
  const ctx = getContext();
  const node = out();
  if (!ctx || !node) return; // starts once audio is unlocked
  const list = TRACKS[kind];
  const file = kind === 'fight' ? (list.includes(track) ? track : list[fightIndex++ % list.length]) : list[0];
  const buffer = await load(file);
  if (!buffer || wanted !== kind) return;
  stopMusic(0.4);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const fade = ctx.createGain();
  fade.gain.setValueAtTime(0, ctx.currentTime);
  fade.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.6);
  src.connect(fade).connect(node);
  src.start();
  playing = { kind, file, src, fade };
}

export function stopMusic(fadeSeconds = 0.3) {
  const ctx = getContext();
  if (!playing || !ctx) return;
  const { src, fade } = playing;
  fade.gain.cancelScheduledValues(ctx.currentTime);
  fade.gain.setValueAtTime(fade.gain.value, ctx.currentTime);
  fade.gain.linearRampToValueAtTime(0, ctx.currentTime + fadeSeconds);
  try {
    src.stop(ctx.currentTime + fadeSeconds + 0.05);
  } catch {
    /* already stopped */
  }
  playing = null;
}

/** Lower the music for a few seconds (announcer talking). */
export function duckMusic(seconds) {
  const ctx = getContext();
  if (!ctx || !gain || !musicEnabled) return;
  const t = ctx.currentTime;
  gain.gain.cancelScheduledValues(t);
  gain.gain.setValueAtTime(gain.gain.value, t);
  gain.gain.linearRampToValueAtTime(VOLUME * 0.4, t + 0.08);
  gain.gain.setValueAtTime(VOLUME * 0.4, t + seconds);
  gain.gain.linearRampToValueAtTime(VOLUME, t + seconds + 0.4);
}

/** Quieter while paused. */
export function setMusicPaused(paused) {
  musicPaused = Boolean(paused);
  const ctx = getContext();
  if (!ctx || !gain) return;
  gain.gain.cancelScheduledValues(ctx.currentTime);
  gain.gain.setTargetAtTime(!musicEnabled ? 0 : musicPaused ? VOLUME * 0.3 : VOLUME, ctx.currentTime, 0.1);
}

/** Booth audio split: music can stop while SFX/announcer stay on. */
export function setMusicEnabled(enabled) {
  musicEnabled = Boolean(enabled);
  if (!musicEnabled) {
    stopMusic(0.15);
    return;
  }
  const ctx = getContext();
  if (ctx && gain) {
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setTargetAtTime(musicPaused ? VOLUME * 0.3 : VOLUME, ctx.currentTime, 0.1);
  }
  if (wanted && !playing) {
    const kind = wanted;
    wanted = null;
    playMusic(kind, wantedTrack);
  }
}

export function isMusicEnabled() {
  return musicEnabled;
}

// Start whatever was requested before the first tap/click unlocked audio.
onAudioUnlocked(() => {
  if (wanted) {
    const k = wanted;
    wanted = null;
    playMusic(k, wantedTrack);
  }
});

/** For debugging and tests: which loop is on. */
export function musicState() {
  return { wanted, playing: playing?.kind ?? null, enabled: musicEnabled };
}
