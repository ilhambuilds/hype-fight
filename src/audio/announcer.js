// FOXY announcer: plays recorded voice lines in order (e.g. "FOXY!" "versus" "BRUNO!").
// Files are optional. assets/voice/manifest.json lists the ones that exist, so
// missing recordings are skipped without network errors.

import { getContext, getOutput, onAudioUnlocked } from './sfx.js';
import { duckMusic } from './music.js';

const GAP = 0.06; // seconds between joined lines
let manifest = null;
const buffers = new Map(); // line -> AudioBuffer | Promise | null
let queue = [];
let busyUntil = 0;
let current = null;

async function loadManifest() {
  if (manifest) return manifest;
  try {
    const res = await fetch(new URL('../../assets/voice/manifest.json', import.meta.url), { cache: 'no-cache' });
    manifest = res.ok ? (await res.json()).lines ?? {} : {};
  } catch {
    manifest = {};
  }
  return manifest;
}
const manifestReady = loadManifest();
onAudioUnlocked(() => preloadVoice());

async function buffer(line) {
  if (buffers.has(line)) return buffers.get(line);
  const ctx = getContext();
  const file = manifest?.[line];
  if (!ctx || !file) return null;
  const p = fetch(new URL(`../../assets/voice/${file}`, import.meta.url))
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
    .then((data) => ctx.decodeAudioData(data))
    .then((b) => (buffers.set(line, b), b))
    .catch(() => (buffers.set(line, null), null));
  buffers.set(line, p);
  return p;
}

/** Decode every listed line in the background (call after audio is unlocked). */
export async function preloadVoice() {
  await manifestReady;
  await Promise.all(Object.keys(manifest).map(buffer));
}

export function hasVoice(line) {
  return Boolean(manifest?.[line]);
}

/**
 * Play lines one after another. interrupt=true cuts off whatever is playing
 * (used for big moments like K.O.).
 */
export async function say(lines, { interrupt = false } = {}) {
  await manifestReady;
  const ctx = getContext();
  const out = getOutput();
  if (!ctx || !out || !lines?.length) return;
  const wanted = lines.filter(hasVoice);
  if (!wanted.length) return;
  if (interrupt) {
    queue = [];
    try {
      current?.stop();
    } catch {
      /* already stopped */
    }
    busyUntil = 0;
  }
  queue.push(...wanted);
  pump(ctx, out);
}

let pumping = false;
async function pump(ctx, out) {
  if (pumping) return;
  pumping = true;
  while (queue.length) {
    const line = queue.shift();
    const b = await buffer(line);
    if (!b) continue;
    const src = ctx.createBufferSource();
    src.buffer = b;
    const g = ctx.createGain();
    g.gain.value = 1.6; // voice sits above the effects
    src.connect(g).connect(out);
    const at = Math.max(ctx.currentTime + 0.01, busyUntil);
    src.start(at);
    current = src;
    busyUntil = at + b.duration + GAP;
    duckMusic(busyUntil - ctx.currentTime);
  }
  pumping = false;
}
