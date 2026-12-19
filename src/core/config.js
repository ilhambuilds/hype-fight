// Global tuning constants for HYPE FIGHT.
// Everything in src/core is DOM-free so it can be unit tested with `node --test`.

export const FPS = 60;

/** Logical stage size. The renderer scales this box to fit the screen. */
export const STAGE = Object.freeze({
  width: 960,
  height: 540,
  floorY: 470, // y of the floor line in logical pixels (feet rest here)
  minX: 72,
  maxX: 888,
  startOffset: 150, // distance from center where fighters start a round
});

export const ROUND_SECONDS = 60;
export const ROUNDS_TO_WIN = 2; // best of three

/** Match timing presets. Arcade defaults stay untouched; booth KOTH is capped. */
export const RULES = Object.freeze({
  arcade: Object.freeze({ roundSeconds: ROUND_SECONDS, roundsToWin: ROUNDS_TO_WIN, maxMatchSeconds: 0, suddenDeathSeconds: 0, lobbyReadySeconds: 0 }),
  booth: Object.freeze({ roundSeconds: 35, roundsToWin: 2, maxMatchSeconds: 120, suddenDeathSeconds: 10, lobbyReadySeconds: 20 }),
});

const clampTiming = (v, lo, hi, fallback) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};

/** Operator-adjustable booth timing, clamped to the event-safe ranges. */
export function normalizeBoothTiming(raw = {}) {
  return {
    roundSeconds: clampTiming(raw.roundSeconds, 20, 60, RULES.booth.roundSeconds),
    roundsToWin: RULES.booth.roundsToWin,
    maxMatchSeconds: clampTiming(raw.maxMatchSeconds, 60, 180, RULES.booth.maxMatchSeconds),
    suddenDeathSeconds: RULES.booth.suddenDeathSeconds,
    lobbyReadySeconds: RULES.booth.lobbyReadySeconds,
  };
}
export const MAX_HP = 100;

export const PHYSICS = Object.freeze({
  gravity: 0.85,
  jumpVelocity: 15.5,
  walkSpeed: 4.2,
  backWalkFactor: 0.8,
  airSpeed: 4.4,
  groundFriction: 0.82,
  pushWidth: 64, // minimum distance between two fighters' centers
});

/** Phase lengths in frames (60 per second). */
export const PHASE_FRAMES = Object.freeze({
  introVs: 150, // round 1 only: "FOXY VS BRUNO" on the arena screen before the round banner
  intro: 100, // "ROUND 1" banner before FIGHT
  roundOver: 170, // KO / TIME banner + fall + win pose
  slowMotion: 45, // frames of slow motion right after a KO
  matchOver: 150, // final victory celebration before the winner screen
});
