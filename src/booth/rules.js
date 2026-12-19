// Fair-play rules for the booth (DOM-free, unit tested). The operator changes them
// on the operator screen; the game enforces them.

import { RULES, normalizeBoothTiming } from '../core/config.js';

export const DEFAULT_RULES = Object.freeze({
  roundSeconds: RULES.booth.roundSeconds,
  maxMatchSeconds: RULES.booth.maxMatchSeconds,
  maxStreak: 5, // champion steps down after this many wins in a row (0 = no limit)
  cooldownMin: 0, // minutes a player waits before joining the line again (0 = off)
  blockOnDq: true, // a disqualified player cannot join again until the operator allows it
  cardBase: '', // public address for ONLINE QR cards (empty = use this page's address when public)
});

const clampInt = (v, lo, hi, fallback) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};

export function normalizeRules(raw = {}) {
  const timing = normalizeBoothTiming(raw);
  return {
    roundSeconds: timing.roundSeconds,
    maxMatchSeconds: timing.maxMatchSeconds,
    maxStreak: clampInt(raw.maxStreak, 0, 50, DEFAULT_RULES.maxStreak),
    cooldownMin: clampInt(raw.cooldownMin, 0, 120, DEFAULT_RULES.cooldownMin),
    blockOnDq: raw.blockOnDq === undefined ? DEFAULT_RULES.blockOnDq : Boolean(raw.blockOnDq),
    cardBase: /^https?:\/\/[^\s]{3,200}$/.test(String(raw.cardBase ?? '').trim()) ? String(raw.cardBase).trim() : '',
  };
}

/** Minutes (rounded up) a player still has to wait, or 0. */
export function cooldownLeft(booth, name, rules, now) {
  if (!rules.cooldownMin) return 0;
  const last = booth.lastPlayed?.[name];
  if (!last) return 0;
  const left = last + rules.cooldownMin * 60000 - now;
  return left > 0 ? Math.ceil(left / 60000) : 0;
}
